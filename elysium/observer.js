const CAST = [
  ['マナ族', '万能剣士', '無・風', '長剣', '#a2c9ad'],
  ['マナ族', '技巧派剣士', '無・闇', '短刀', '#b9a2d8'],
  ['ランペル族', '双剣士', '土', '双剣', '#edbd7d'],
  ['ムートン族', '魔法使い', '火・雷・光', '魔杖', '#e79cae'],
  ['ヴァルサ族', '槍術士', '水', '槍', '#8ed2f0'],
  ['エルミィ族', '舞姫', '火', '鞭', '#ef9c78'],
  ['シフォン族', '銃術士', '雷', '物理銃', '#e0cb8d'],
  ['ガガン族', '重戦士', '無', '斧', '#cd8577'],
  ['シフォン族', '暗殺者', '闇', '短剣', '#ba9ce2'],
  ['エルミィ族', '召喚士', '土', '魔杖', '#cfb7ed']
];

const equipmentCatalog = catalog176();
const fishRecipe = REC172.findIndex(([name]) => name === '焼き魚');
const SAVE_FORMAT = 1;
const START_MAP = 'K01';
let e;
let world;

function freshWorld() {
  const engine = new Engine();
  engine.s.accounts = [];
  population184(engine);
  const spotlight = [1, 213, 215, 101, 3, 103, 217, 5, 219, 105];
  for (const c of engine.s.chars) {
    const number = Number(c.account.split('-').at(-1));
    c.activeSlot = Number(c.name.at(-1)) - 1;
    c.accountIndex = number - 1;
    c.slots = number <= 75 ? 1 : 2;
    c.home169 = c.map184;
    c.kills = 0;
    c.deaths = 0;
    const openingSlot = Math.floor(c.accountIndex*37000/3600000)%c.slots;
    if (spotlight.includes(number) && c.activeSlot === openingSlot) {
      c.hero = spotlight.indexOf(number);
      c.name = HEROES[c.hero][0];
    }
  }
  engine.s.feed = [];
  engine.s.nextEvent = 0;
  engine.s.totals = { kills: 0, deaths: 0, gathers: 0, trades: 0, chapters: 0 };
  e = engine;
  world = { maps: new Map(), actors: new Map(), nextPresence: 0, nextParty: 0 };
  updatePresence();
}

function event(type, c, text, map) {
  e.s.feed.unshift({ id: ++e.s.nextEvent, time: e.s.clock, cpu: c.id, map, type, text });
  if (e.s.feed.length > 450) e.s.feed.pop();
}

function mapRuntime(id) {
  if (!world.maps.has(id)) {
    const map = new Field151();
    map.enter(id, 210);
    map.clock = e.s.clock / 1000;
    map.mobs = spawn155(map);
    map.cpus = [];
    world.maps.set(id, map);
  }
  return world.maps.get(id);
}

function profile161(actor) {
  return actor.profile;
}

function activeSession(c, now) {
  const phase = now + c.accountIndex * 37000;
  return Math.floor(phase / 3600000) % c.slots === c.activeSlot
    && phase % 3600000 < 2400000;
}

function clearParty(actor) {
  for (const member of actor.party || []) {
    member.party = null;
    member.partyRole = null;
  }
}

function clearTargets(actor, map) {
  for (const m of map.mobs) {
    if (m.victim === actor) {
      m.victim = null;
      if (m.hp > 0) m.state = '帰還';
    }
  }
}

function enterMap(actor, id, position) {
  const prior = world.maps.get(actor.id);
  if (prior) {
    prior.cpus = prior.cpus.filter(c => c !== actor);
    clearTargets(actor, prior);
  }
  clearParty(actor);
  const map = mapRuntime(id);
  actor.id = id;
  actor.mobs = map.mobs;
  actor.clock = map.clock;
  actor.x = position?.x ?? 13 + e.roll() * 52;
  actor.y = position?.y ?? 13 + e.roll() * 52;
  actor.task = null;
  actor.motion = null;
  actor.attackStarted = null;
  actor.attackImpact = null;
  actor.attackAngle = null;
  actor.cast162 = null;
  actor.queue162 = null;
  actor.last162 = null;
  actor.combo162 = false;
  actor.target = null;
  actor.ready = actor.clock;
  map.cpus.push(actor);
  rememberPosition(actor);
}

function rememberPosition(actor) {
  const c = actor.profile;
  c.map184 = actor.id;
  c.x184 = actor.x;
  c.y184 = actor.y;
}

function login(c) {
  const actor = new Field151();
  actor.id = null;
  actor.profile = c;
  actor.isCPU = true;
  actor.label = c.name;
  reset156(actor);
  actor.nextPlan = e.s.clock + 2200 + Math.floor(e.roll() * 11000);
  actor.aiState = '狩場へ移動';
  actor.angle = Math.PI / 2;
  c.online = true;
  world.actors.set(c.id, actor);
  const id = c.visitedField ? c.map184 : zone185(c);
  const map = mapRuntime(id);
  let pos = c.visitedField && map.valid(c.x184, c.y184) ? { x: c.x184, y: c.y184 } : null;
  if (!pos && map.mobs.length) {
    const eligible = map.mobs.filter(m => m.t[6] === 'normal');
    const camp = eligible[(c.accountIndex*7 + c.activeSlot) % eligible.length];
    if (camp) {
      for (let i = 0; i < 7 && !pos; i++) {
        const angle=e.roll()*Math.PI*2, distance=8+e.roll()*14;
        const x=camp.hx+Math.cos(angle)*distance, y=camp.hy+Math.sin(angle)*distance;
        if (map.valid(x,y)) pos={x,y};
      }
    }
  }
  c.visitedField = true;
  enterMap(actor, id, pos);
  if (c.resources) {
    actor.hp = Math.min(actor.maxHP, c.resources.hp);
    actor.mp = Math.min(actor.maxMP, c.resources.mp);
    actor.sp = Math.min(actor.maxSP, c.resources.sp);
  }
  event('presence', c, 'ログインした', id);
}

function logout(actor) {
  const c = actor.profile;
  const map = mapRuntime(actor.id);
  clearTargets(actor, map);
  clearParty(actor);
  map.cpus = map.cpus.filter(x => x !== actor);
  rememberPosition(actor);
  c.resources = { hp: actor.hp, mp: actor.mp, sp: actor.sp };
  c.online = false;
  world.actors.delete(c.id);
  event('presence', c, 'ログアウトした', actor.id);
}

function updatePresence() {
  for (const actor of world.actors.values()) {
    if (!activeSession(actor.profile, e.s.clock) && !busy169(actor)) logout(actor);
  }
  const occupied = new Set(Array.from(world.actors.values(), actor => actor.profile.account));
  for (const c of e.s.chars) {
    if (!occupied.has(c.account) && activeSession(c, e.s.clock)) {
      login(c);
      occupied.add(c.account);
    }
  }
  world.nextPresence = e.s.clock + 1000;
}

function formParties() {
  for (const [id, map] of world.maps) {
    if (FIELD_MAPS[id].hub || id.startsWith('trial-')) continue;
    const willing = map.cpus.filter(a => !a.party && a.hp > 0 && !a.task && a.profile.accountIndex % 2 === 0);
    const tank = willing.find(a => a.profile.role === 'タンク');
    const healer = willing.find(a => a.profile.role === 'ヒーラー');
    const dps = willing.filter(a => a.profile.role === 'DPS' || a.profile.role === 'フレックス').slice(0, 2);
    if (!tank || !healer || dps.length < 2) continue;
    const party = [tank, healer, ...dps];
    for (const [index, member] of party.entries()) {
      member.party = party;
      member.partyRole = ['タンク', 'ヒーラー', 'DPS', 'DPS'][index];
    }
    event('party', tank.profile, party.map(a => a.label).join('、') + 'で4人PTを結成した', id);
  }
  world.nextParty = e.s.clock + 60000;
}

function return169(actor) {
  const c = actor.profile;
  death170(c);
  actor.hp = actor.maxHP;
  actor.mp = actor.maxMP;
  actor.sp = actor.maxSP;
  actor.deadAt = null;
  actor.lastFight169 = actor.clock - 10;
  sync161(actor, true);
  enterMap(actor, c.home169);
  actor.aiState = '拠点へ帰還';
  actor.task = { kind: 'town', until: e.s.clock + 7000 };
  event('journey', c, '拠点で復活した', actor.id);
}

function fieldReward157(actor, mob) {
  const profile = actor.profile;
  profile.kills++;
  e.s.totals.kills++;
  if (mob.chapter179) {
    finish179(profile, mob);
    mob.respawn = Infinity;
    actor.task = { kind: 'leaveTrial', until: e.s.clock + 2000 };
    if (mob.stage179 === 3) e.s.totals.chapters++;
    event('progress', profile, mob.t[0] + 'を攻略した', actor.id);
    return;
  }
  const recipients = (actor.party || [actor]).filter(a => a.hp > 0 && Math.hypot(a.x-mob.x, a.y-mob.y) <= 33);
  if (!recipients.includes(actor)) recipients.push(actor);
  const share = [0, 1, 1.6, 2.1, 2.6][recipients.length] / recipients.length;
  const highest = Math.max(...recipients.map(a => a.profile.level));
  const previousGold = profile.gold;
  for (const recipient of recipients) {
    const c = recipient.profile;
    const gap = highest - c.level;
    const multiplier = gap <= 15 ? 1 : gap <= 25 ? .8 : gap <= 40 ? .5 : gap <= 60 ? .2 : .05;
    const rewards = reward157(c, mob, () => e.roll(), share * multiplier, recipient === actor);
    progress178(c, mob);
    if (rewards.levels) {
      recipient.dirtyPower = true;
      event('progress', c, 'Lv.' + c.level + 'にレベルアップした', actor.id);
    }
    if (rewards.item && typeof rewards.item === 'string' && !rewards.item.endsWith('の素材')) {
      event('progress', c, rewards.item + 'を獲得した', actor.id);
    }
  }
  const gold = profile.gold - previousGold;
  profile.gold = previousGold;
  recipients.forEach((recipient, i) => {
    recipient.profile.gold += Math.floor(gold / recipients.length) + (i < gold % recipients.length ? 1 : 0);
  });
  event('combat', profile, mob.t[0] + 'を討伐した', actor.id);
}

function nextWeapon(c) {
  if ((c.gearBag176?.length || 0) >= 100) return null;
  const type = CAST[c.hero][3];
  return equipmentCatalog.findLast(item => item.slot === 0 && item.type === type
    && item.l <= c.level && item.l > (c.weapon?.l || 0) && item.price <= c.gold);
}

function atTown(actor) {
  const c = actor.profile;
  const weapon = nextWeapon(c);
  if (weapon) {
    equip176(c, buy176(c, weapon).id);
    actor.dirtyPower = true;
    event('trade', c, weapon.name + 'を購入して装備した', actor.id);
  }
  const worn = equipped175(c);
  const repairCost = Math.ceil(worn.reduce((sum, item) => sum + (item.maxDurability-item.durability)*item.l*5, 0));
  if (repairCost > 0 && c.gold >= repairCost && worn.some(item => item.durability < 60)) {
    repair170(c);
    actor.dirtyPower = true;
    event('trade', c, '装備を修理した', actor.id);
  }
  if (c.gold >= 100 && (c.items['HPポーション'] || 0) < 2 && c.weapon) {
    buy170(c, 'HPポーション', 1);
    event('trade', c, 'HPポーションを購入した', actor.id);
  }
  const market = market171(e.s);
  const seller = c.accountIndex % 2 === 0;
  if (seller && c.items['HPポーション'] >= 2 && market.orders.length < 100
    && !market.orders.some(order => order.owner === c.id)) {
    post171(e.s, c, 'sell', 'HPポーション', 1, 95);
    event('trade', c, '取引所にHPポーションを出品した', actor.id);
  } else if (!seller && (c.items['HPポーション'] || 0) < 3) {
    const order = market.orders.find(o => o.side === 'sell' && o.account !== c.account
      && o.item === 'HPポーション' && o.price <= c.gold);
    if (order) {
      fill171(e.s, c, order.id, 1);
      e.s.totals.trades++;
      event('trade', c, '取引所でHPポーションを購入した', actor.id);
    }
  }
  if (actor.hp < actor.maxHP && c.items['HPポーション'] && (c.use173?.['HPポーション'] || 0) <= e.s.clock) {
    use173(e.s, c, actor, 'HPポーション');
  }
}

function trialMap(id) {
  if (FIELD_MAPS[id]) return;
  const chapter = Number(id.split('-')[1]);
  FIELD_MAPS[id] = { name: '第' + chapter + '章の試練', lv: 1, walls: [], size: 128 };
  terrain153[id] = terrain153.K01;
}

function storyMobType(chapter, stage) {
  const level = stage===2 ? CH178[chapter-1] : BOSS179[chapter-1];
  return ['第'+chapter+'章 '+(stage===2 ? '中ボス' : '章ボス'),level,
    Math.floor(stats168(level)[0]*(stage===2?.6:1.2)),25,180,5,'story'];
}

function startTrial(actor) {
  const c = actor.profile;
  const story = story178(c);
  const chapter = story.cleared + 1;
  const id = 'trial-' + chapter + '-' + c.id;
  trialMap(id);
  const map = mapRuntime(id);
  const type = storyMobType(chapter,story.stage);
  map.mobs = [{ id: 0, t: type, x: 46, y: 29, hx: 46, hy: 29, hp: type[2],
    state: '徘徊', phase: 0, chapter179: chapter, stage179: story.stage }];
  enterMap(actor, id, {x: 22, y: 29});
  event('journey', c, '第'+chapter+'章の試練へ入った', id);
}

function planActor(actor) {
  const c = actor.profile;
  const story = story178(c);
  if (actor.task?.kind === 'leaveTrial' && e.s.clock >= actor.task.until) {
    enterMap(actor, zone185({ ...c, map184:c.home169 }));
    return;
  }
  if (actor.task?.kind === 'town' && e.s.clock >= actor.task.until) {
    atTown(actor);
    enterMap(actor, zone185(c));
    event('journey', c, FIELD_MAPS[actor.id].name + 'へ出発した', actor.id);
    return;
  }
  if (e.s.clock < actor.nextPlan || actor.task || actor.id.startsWith('trial-')) return;
  actor.nextPlan = e.s.clock + 8000 + Math.floor(e.roll() * 13000);
  if (!activeSession(c, e.s.clock) || busy169(actor)) return;
  if (actor.id !== zone185(c)) {
    enterMap(actor, zone185(c));
    event('journey', c, FIELD_MAPS[actor.id].name + 'へ移動した', actor.id);
    return;
  }
  if (story.cleared < 12 && story.stage === 0 && c.level >= CH178[story.cleared]) {
    accept178(c);
    event('progress', c, '第'+(story.cleared+1)+'章を受注した', actor.id);
  }
  if (story.stage === 2 || story.stage === 3) {
    startTrial(actor);
    return;
  }
  if (nextWeapon(c) || (c.weapon && c.gold >= 100 && !(c.items['HPポーション']))
    || (c.weapon?.durability < 45 && c.gold >= 350)) {
    actor.task = { kind: 'travel', x: 13, y: 15 };
    return;
  }
  if (!actor.party && c.accountIndex % 5 === 0) {
    const options = nodes172(actor).filter(n => (e.s.nodes172?.[actor.id+':'+n.i] || 0) <= e.s.clock
      && (c.items[n.item] || 0) < 9990);
    if (options.length) {
      const node = options[(c.accountIndex + Math.floor(e.s.clock/60000)) % options.length];
      actor.task = { kind: 'gather', ...node, until: e.s.clock + 80000 };
    }
  }
}

function actorDecision(actor) {
  if (actor.hp <= 0) {
    actor.aiState = '戦闘不能';
    return [0, 0];
  }
  const c = actor.profile;
  if (actor.motion || actor.cast162) {
    actor.aiState = actor.cast162 ? '詠唱中' : actor.motion.area ? '範囲攻撃' : '攻撃中';
    return [0, 0];
  }
  if (actor.hp < actor.maxHP * .5 && c.items['HPポーション'] && (c.use173?.['HPポーション'] || 0) <= e.s.clock) {
    use173(e.s, c, actor, 'HPポーション');
    event('combat', c, 'HPポーションを使った', actor.id);
  }
  planActor(actor);
  const task = actor.task;
  if (task?.kind === 'town' || task?.kind === 'leaveTrial') {
    actor.aiState = task.kind === 'town' ? '街で補給' : '試練クリア';
    return [0, 0];
  }
  if (!activeSession(c, e.s.clock) && !actor.mobs.some(m => m.hp > 0 && m.victim === actor)) {
    actor.aiState = 'ログアウト準備';
    return [0, 0];
  }
  if (task && !actor.mobs.some(m => m.hp > 0 && m.victim === actor) && ['gather','travel'].includes(task.kind)) {
    const dx = task.x - actor.x, dy = task.y - actor.y;
    actor.aiState = task.kind === 'gather' ? LIFE172[task.i] : '街へ移動';
    if (task.until && e.s.clock > task.until) actor.task = null;
    else if (Math.hypot(dx, dy) > 4) return [dx, dy];
    else if (task.kind === 'travel' && !busy169(actor)) {
      enterMap(actor, c.home169);
      actor.task = { kind: 'town', until: e.s.clock + 4500 };
      return [0, 0];
    } else if (task.kind === 'gather') {
      if ((e.s.nodes172?.[actor.id+':'+task.i] || 0) <= e.s.clock) {
        const count = gather172(e.s, c, actor, task.i);
        e.s.totals.gathers += count;
        event('life', c, task.item + 'を'+count+'個集めた', actor.id);
        const ingredients = REC172[fishRecipe][1];
        if (task.i === 3 && Object.entries(ingredients).every(([item,n]) => (c.items[item]||0) >= n)
          && (c.items['焼き魚']||0) < 9999 && (c.use173?.['焼き魚']||0) <= e.s.clock && !busy169(actor)) {
          craft172(c, fishRecipe + 4);
          use173(e.s, c, actor, '焼き魚');
          event('life', c, '焼き魚を作って食べた', actor.id);
        }
      }
      actor.task = null;
      return [0, 0];
    }
  }
  const targets = actor.mobs.filter(m => m.hp > 0 && m.t[0] !== 'ガーディアン');
  const closest = targets.reduce((best, m) => {
    const distance = Math.hypot(m.x-actor.x, m.y-actor.y);
    const cost = distance + (m.t[6] === 'boss' || m.t[6] === 'elite' ? 70 : 0)
      + (m.victim && m.victim !== actor && !actor.party?.includes(m.victim) ? 16 : 0)
      + Math.min(45, (m.interest || 0) * 5);
    return !best || cost < best.cost ? { m, distance, cost } : best;
  }, null);
  if (actor.party && actor.party[0] !== actor && actor.party[0].hp > 0) {
    const tank = actor.party[0];
    if (Math.hypot(tank.x-actor.x, tank.y-actor.y) > 16) {
      actor.aiState = 'PTに合流';
      return [tank.x-actor.x, tank.y-actor.y];
    }
    if (actor.partyRole === 'ヒーラー') {
      const patient = actor.party.find(a => a.hp > 0 && a.hp < a.maxHP*.67 && Math.hypot(a.x-actor.x,a.y-actor.y) <= 16.5);
      if (patient && actor.mp >= 10 && actor.clock >= actor.ready) {
        const amount = Math.min(patient.maxHP-patient.hp, Math.max(1, Math.floor(actor.power.holy*3)));
        patient.hp += amount;
        actor.mp -= 10;
        actor.ready = actor.clock + 1.5;
        actor.aiState = 'PT回復';
        actor.fx.push({x:patient.x,y:patient.y,text:'+'+amount,until:actor.clock+.8});
        return [0, 0];
      }
    }
  }
  if (!closest) {
    actor.aiState = '再出現待ち';
    return [0, 0];
  }
  const { m, distance } = closest;
  m.interest = (m.interest || 0) + 1;
  actor.angle = Math.atan2(m.y-actor.y, m.x-actor.x);
  const nearby = targets.filter(x => Math.abs(x.x-actor.x) <= 16.5 && Math.abs(x.y-actor.y) <= 16.5).length;
  if (state177(actor).gauge >= 60) activate177(actor);
  if (nearby >= 2 && distance <= 15 && actor.mp >= SK162[1].mp && attack156(actor, true)) {
    actor.aiState = '範囲攻撃';
    return [0, 0];
  }
  if (distance <= 4.7) {
    if (actor.mp > actor.maxMP * .3 && (actor.clock >= actor.ready) && e.roll() < .16) request162(actor, 0);
    else request162(actor, -1);
    actor.aiState = '交戦中';
    return [0, 0];
  }
  actor.aiState = '索敵中';
  return [m.x-actor.x, m.y-actor.y];
}

function trackAttackPose(actor, previousAttack) {
  if (actor.motion && actor.motion !== previousAttack) {
    actor.attackStarted=actor.clock;
    actor.attackAngle=actor.angle;
  } else if (previousAttack && !actor.motion && actor.clock>=previousAttack.until-1e-7) {
    actor.attackImpact=actor.clock;
  }
}

function updateMap(map) {
  const dt = .1;
  const actors = [...map.cpus];
  const valid = (x, y) => map.valid(x, y);
  for (const mob of map.mobs) mob.interest = 0;
  for (const actor of actors) {
    if (actor.id !== map.id || actor.clock >= map.clock) continue;
    actor.moving = false;
    const [dx, dy] = actorDecision(actor);
    if (actor.id !== map.id) continue;
    if (actor.hp > 0 && !actor.motion && !actor.cast162 && (dx || dy)) {
      const x = actor.x, y = actor.y;
      actor.step(...steer158(actor, [dx, dy]), dt);
      actor.moving = Math.hypot(actor.x-x, actor.y-y) > .01;
      if (actor.moving) actor.angle = Math.atan2(actor.y-y, actor.x-x);
    }
  }
  for (const mob of map.mobs) {
    if (mob.hp <= 0) {
      if (map.clock >= mob.respawn) {
        mob.x = mob.hx;
        mob.y = mob.hy;
        mob.hp = mob.t[2];
        mob.state = '徘徊';
        mob.next = map.clock + 1;
        mob.victim = null;
        mob.status177 = null;
      }
      continue;
    }
    const victim = mob.victim;
    if (victim && (victim.hp <= 0 || victim.id !== map.id || Math.hypot(victim.x-mob.hx, victim.y-mob.hy) > mob.t[4])) {
      mob.victim = null;
      mob.state = '帰還';
    }
    if (!mob.victim && mob.state !== '帰還') {
      let best = mob.t[3] ** 2;
      for (const actor of map.cpus) {
        if (actor.hp <= 0 || Math.abs(actor.x-mob.x) > mob.t[3] || Math.abs(actor.y-mob.y) > mob.t[3]) continue;
        const distance = (actor.x-mob.x)**2 + (actor.y-mob.y)**2;
        if (distance <= best) {
          best = distance;
          mob.victim = actor;
        }
      }
    }
    const { x = 1e6, y = 1e6 } = mob.victim || {};
    tick155({ clock: map.clock, x, y, mobs: [mob], valid }, dt, e.s.clock);
    if (mob.state === '帰還') mob.victim = null;
  }
  for (const actor of actors) {
    if (actor.id !== map.id || actor.clock >= map.clock) continue;
    const wasAlive = actor.hp > 0;
    const previousAttack=actor.motion;
    combat156(actor, dt);
    actor.clock = map.clock;
    trackAttackPose(actor,previousAttack);
    if (wasAlive && actor.hp <= 0) {
      actor.profile.deaths++;
      e.s.totals.deaths++;
      event('combat', actor.profile, '戦闘不能になった', actor.id);
    }
    const hasWeapon = actor.profile.weapon;
    const weaponActive = hasWeapon ? active175(hasWeapon) : false;
    if (actor.dirtyPower || actor.weaponActive !== weaponActive) {
      sync161(actor);
      actor.dirtyPower = false;
      actor.weaponActive = weaponActive;
    }
    if (actor.hp > 0) actor.mp = Math.min(actor.maxMP, actor.mp + actor.maxMP*.002*dt);
  }
}

function stepWorld() {
  e.s.clock += 100;
  if (e.s.clock >= world.nextPresence) updatePresence();
  if (e.s.clock >= world.nextParty) formParties();
  if (e.s.clock % 60000 === 0) sweep171(e.s);
  for (const [id, map] of world.maps) {
    if (id.startsWith('trial-') && !map.cpus.length) {
      world.maps.delete(id);
      delete FIELD_MAPS[id];
      delete terrain153[id];
      continue;
    }
    map.clock = e.s.clock / 1000;
    updateMap(map);
  }
}

function worldSnapshot(view) {
  for (const a of world.actors.values()) rememberPosition(a);
  return { format: SAVE_FORMAT, state: e.s, runtime: encode187(world, e.s.chars), view };
}

function restoreWorld(snapshot) {
  const s = snapshot?.state;
  check(snapshot?.format === SAVE_FORMAT && Array.isArray(s?.accounts) && s.accounts.length === 300
    && s.accounts.every(a => a.kind === 'cpu') && Array.isArray(s.chars) && s.chars.length === 525
    && Number.isSafeInteger(s.clock) && s.clock >= 0 && s.clock % 100 === 0
    && Number.isInteger(s.rng) && s.rng > 0 && Array.isArray(s.feed) && typeof s.totals?.kills === 'number',
  '観察セーブの形式が違います');
  const accounts = new Set(s.accounts.map(a => a.id));
  const profiles = new Set(s.chars);
  check(s.chars.every(c => accounts.has(c.account) && Number.isInteger(c.hero)
    && c.hero >= 0 && c.hero < 10 && Number.isInteger(c.level) && c.level >= 1 && c.level <= 210),
  'CPUデータを読み込めません');
  const runtime = decode187(snapshot.runtime, s.chars);
  check(runtime?.maps instanceof Map && runtime.actors instanceof Map && runtime.actors.size <= 300
    && Number.isFinite(runtime.nextPresence) && Number.isFinite(runtime.nextParty), 'ワールド状態を読み込めません');
  const seen = new Set();
  for (const [id, map] of runtime.maps) {
    check((FIELD_MAPS[id] || /^trial-(?:[1-9]|1[0-2])-c\d+$/.test(id)) && map instanceof Field151
      && map.id === id && Array.isArray(map.cpus) && Array.isArray(map.mobs)
      && map.mobs.every(m => Array.isArray(m.t) && Number.isFinite(m.hp) && m.hp >= 0), 'マップデータが不正です');
    for (const actor of map.cpus) {
      check(actor instanceof Field151 && profiles.has(actor.profile) && actor.id === id && actor.mobs === map.mobs
        && runtime.actors.get(actor.profile.id) === actor && actor.profile.online && !seen.has(actor.profile.account)
        && Number.isFinite(actor.x) && Number.isFinite(actor.y) && Number.isFinite(actor.hp), 'CPU活動データが不正です');
      seen.add(actor.profile.account);
    }
  }
  check(seen.size === runtime.actors.size, 'CPU活動マップが不正です');
  for (const c of s.chars) equipped175(c);
  for (const id of runtime.maps.keys()) if (id.startsWith('trial-')) trialMap(id);
  e = new Engine(s);
  world = runtime;
}
