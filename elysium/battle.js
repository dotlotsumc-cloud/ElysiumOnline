const BATTLE_LIMIT = 180;
const battleGroups = Object.entries(MOB155)
  .filter(([, enemies])=>enemies.length)
  .map(([id, enemies])=>({id, label:FIELD_MAPS[id].name, enemies}));
battleGroups.push({
  id:'story',label:'ストーリー試練',
  enemies:CH178.flatMap((_,i)=>[storyMobType(i+1,2),storyMobType(i+1,3)])
});
for (const id of DUN182) {
  const enemies = ['N','H'].flatMap(diff=>mobs182(id,diff).filter(m=>m.id!==1).map(m=>{
    const type=m.t.slice();
    type[0]+='（'+(diff==='N'?'Normal':'Hard')+'）';
    return type;
  }));
  battleGroups.push({id,label:CONTENTS[id][1],enemies});
}

const battleUI = {run:null, preview:null, speed:1, carry:0, lastPaint:-Infinity};

function createBattle(config, enemy, seed) {
  const name=config.name.trim() || HEROES[config.hero]?.[0];
  const {hero,style,level,alloc,weapon,weaponLevel,armor,tactic}=config;
  check(name && name.length<=40,'名前は40文字までです');
  check(enemy && enemy[2]>0,'対戦する敵を選択してください');
  stats(level,hero,style,alloc);
  check(weaponLevel===0 || weaponLevel<=level && EQ_LEVELS.includes(weaponLevel) && Object.hasOwn(EQ_WEAPONS,weapon),
    '武器を装備できるレベルを指定してください');
  check(armor===0 || armor<=level && EQ_LEVELS.includes(armor),'鎧を装備できるレベルを指定してください');

  const profile={id:'battle-character',name,hero,style,level,alloc:[...alloc],accountIndex:0,gear:Array(10).fill(null)};
  if(weaponLevel) equip176(profile,grant176(profile,{l:weaponLevel,slot:0,type:weapon,name:'Lv'+weaponLevel+' '+weapon}).id);
  if(armor) equip176(profile,grant176(profile,{l:armor,slot:3,name:'Lv'+armor+' 鎧'}).id);
  const player=new Field151();
  player.profile=profile;
  player.x=21;
  player.y=37;
  player.label=name;
  player.angle=-Math.PI/4;
  player.valid=(x,y)=>x>=7&&y>=7&&x<=57&&y<=57;
  const target={t:enemy.slice(),x:42,y:22,hx:42,hy:22,hp:mobSpec({t:enemy}).hp,state:'追跡',phase:0,victim:player};
  player.mobs=[target];
  reset156(player);
  const engine=new Engine({rng:seed>>>0 || 1});
  const damage={out:0,in:0};
  return {
    player,target,tactic,steps:0,paused:false,outcome:null,events:[],damage,
    context:{time:0,roll:()=>engine.roll(),onDefeat:()=>{},onDamage:(kind,value)=>{damage[kind]+=value;}}
  };
}

function battleEvent(run, kind, text) {
  run.events.unshift({time:run.player.clock,kind,text});
  if(run.events.length>70) run.events.pop();
}

function finishBattle(run, outcome) {
  run.outcome=outcome;
  run.player.moving=false;
  const text={win:'勝利',loss:'敗北',timeout:'時間切れ',stopped:'戦闘終了'}[outcome];
  battleEvent(run,'result',text);
}

function stepBattle(run) {
  if(run.outcome || run.paused) return;
  const player=run.player, target=run.target;
  const dt=.1;
  run.context.time=++run.steps*100;
  const previousAttack=player.motion;
  const previousTurn=target.next;
  const previousDamage={...run.damage};
  const weapon=player.profile.weapon, armor=player.profile.gear[3];
  const weaponWasActive=weapon && active175(weapon), armorWasActive=armor && active175(armor);
  player.moving=false;
  if(!player.motion && !player.cast162 && !stopped177(player,player.clock)) {
    const dx=target.x-player.x,dy=target.y-player.y,range=Math.hypot(dx,dy);
    if(range>.01) player.angle=Math.atan2(dy,dx);
    if(range>playerRange(player,run.tactic==='skills'?0:-1)) {
      player.step(dx,dy,dt);
      player.moving=true;
    } else {
      const useSkill=run.tactic==='skills' && player.mp>=SK162[0].mp && player.clock>=player.ready;
      if(!useSkill || !request162(player,0)) request162(player,-1);
    }
  }
  const wasCasting=Boolean(player.cast162);
  tick155(player,dt,run.context.time,run.context.roll);
  combat156(player,dt,run.context);
  player.clock=run.context.time/1000;
  trackAttackPose(player,previousAttack);
  if(previousAttack && player.clock>=previousAttack.until-1e-7 && !player.motion) {
    const move=previousAttack.k<0 ? '通常攻撃' : SK162[previousAttack.k]?.name || 'スキル';
    const damage=run.damage.out-previousDamage.out;
    battleEvent(run,'out',player.label+'の'+move+'　'+(damage ? fmt.format(damage)+' ダメージ' : 'ミス'));
  }
  if(target.next!==previousTurn) {
    battleEvent(run,'in',target.t[0]+'の攻撃　'+fmt.format(run.damage.in-previousDamage.in)+' ダメージ');
    if(wasCasting && !player.cast162 && !player.motion && player.log==='詠唱中断') {
      battleEvent(run,'in',player.label+'の詠唱が中断された');
    }
  }
  if((weaponWasActive && !active175(weapon)) || (armorWasActive && !active175(armor))) sync161(player);
  if(player.hp>0) player.mp=Math.min(player.maxMP,player.mp+player.maxMP*.002*dt);
  if(target.hp===0) finishBattle(run,'win');
  else if(player.hp===0) finishBattle(run,'loss');
  else if(run.steps>=BATTLE_LIMIT*10) finishBattle(run,'timeout');
}

function formatBattleTime(seconds) {
  const tenths=Math.round(seconds*10);
  return String(Math.floor(tenths/600)).padStart(2,'0')+':'
    +String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}

function selectedBattleEnemy() {
  const group=battleGroups.find(item=>item.id===$('battle-region').value);
  return group?.enemies[Number($('battle-target').value)];
}

function readBattleConfig() {
  return {
    name:$('battle-name').value,hero:Number($('battle-hero').value),style:Number($('battle-style').value),
    level:Number($('battle-level').value),alloc:STAT.map((_,i)=>Number($('battle-bp-'+i).value)),
    weapon:$('battle-weapon').value,weaponLevel:Number($('battle-weapon-level').value),
    armor:Number($('battle-armor').value),tactic:$('battle-tactic').value
  };
}

function refreshBattlePreview() {
  const config=readBattleConfig();
  try {
    const points=stats(config.level,config.hero,config.style,config.alloc);
    $('battle-bp-total').textContent='残り '+points.remaining+' BP';
    battleUI.preview=createBattle(config,selectedBattleEnemy(),1);
    $('battle-error').textContent='';
  } catch (error) {
    $('battle-bp-total').textContent='';
    $('battle-error').textContent=error.message==='上限またはBP超過' ? 'ステータス配分が上限またはBPを超えています。' : error.message;
  }
  paintBattleHUD();
}

function battleOptions(id, options, selected) {
  const field=$(id);
  field.replaceChildren(...options.map(([text,value])=>new Option(text,value)));
  if(options.some(([,value])=>String(value)===String(selected))) field.value=selected;
}

function updateBattleEquipment(auto = false) {
  const level=Number($('battle-level').value);
  const tiers=EQ_LEVELS.filter(value=>value<=level);
  const options=[['なし',0],...tiers.map(value=>['Lv.'+value,value])];
  for(const id of ['battle-weapon-level','battle-armor']) {
    const previous=$(id).value;
    const useHighest=(auto && id==='battle-weapon-level') || Number(previous)>level;
    const selected=useHighest ? tiers.at(-1)||0 : previous;
    battleOptions(id,options,selected);
  }
}

function updateBattleEnemies(selected = 0) {
  const group=battleGroups.find(item=>item.id===$('battle-region').value);
  battleOptions('battle-target',group.enemies.map((enemy,i)=>['Lv.'+enemy[1]+' '+enemy[0],i]),selected);
}

function startBattle() {
  try {
    const seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const run=createBattle(readBattleConfig(),selectedBattleEnemy(),seed);
    battleEvent(run,'result',run.player.label+'と'+run.target.t[0]+'の戦闘開始');
    battleUI.run=run;
    battleUI.carry=0;
    $('battle-error').textContent='';
    paintBattleHUD();
    if(matchMedia('(max-width: 800px)').matches) $('battle-title').scrollIntoView({block:'start'});
  } catch (error) {
    $('battle-error').textContent=error.message;
  }
}

function paintBattleHUD() {
  const run=battleUI.run, displayed=run||battleUI.preview;
  if(!displayed) return;
  const {player,target}=displayed;
  $('battle-player').innerHTML=portrait(player.profile,true)
    +'<div><div class="combatant-name"><strong>'+safeText(player.label)+'</strong><small>Lv.'+player.profile.level+'</small></div>'
    +meter('HP',player.hp,player.maxHP,'#a7c790')+meter('MP',player.mp,player.maxMP,'#83b3c9')+'</div>';
  $('battle-enemy').innerHTML='<div><div class="combatant-name"><strong>'+safeText(target.t[0])+'</strong><small>Lv.'+target.t[1]+'</small></div>'
    +meter('HP',target.hp,mobSpec(target).hp,'#e69078')+'</div>';
  const status=run?.outcome;
  const running=Boolean(run&&!status);
  const labels={win:'勝利',loss:'敗北',timeout:'時間切れ',stopped:'終了'};
  $('battle-status').textContent=status ? labels[status] : run?.paused ? '一時停止中' : running ? '交戦中' : '準備中';
  $('battle-clock').textContent=formatBattleTime(player.clock);
  $('battle-pause').disabled=!running;
  $('battle-pause').textContent=run?.paused?'再開':'一時停止';
  $('battle-stop').disabled=!running;
  $('battle-start').disabled=running;
  $('battle-start').textContent=status ? '再戦' : running ? '戦闘中' : '戦闘開始';
  $('battle-config').disabled=running;
  $('battle-result').hidden=!status;
  if(status) {
    $('battle-result').dataset.outcome=status;
    $('result-title').textContent=labels[status];
    $('result-detail').textContent='経過 '+formatBattleTime(player.clock)+'　残りHP '+fmt.format(player.hp)+' / '+fmt.format(player.maxHP);
  }
  $('battle-damage').textContent=run ? '与ダメージ '+fmt.format(run.damage.out)+' ／ 被ダメージ '+fmt.format(run.damage.in) : '';
  if(run && battleUI.paintedEvent!==run.events[0]) {
    battleUI.paintedEvent=run.events[0];
    $('battle-events').innerHTML=run.events.map(event=>'<div data-kind="'+event.kind+'"><time>'
      +formatBattleTime(event.time)+'</time><span>'+safeText(event.text)+'</span></div>').join('');
  }
}

function drawBattle(now) {
  const canvas=$('battle-canvas'), width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height) return;
  const dpi=Math.min(window.devicePixelRatio||1,2);
  const w=Math.round(width*dpi),h=Math.round(height*dpi);
  if(canvas.width!==w||canvas.height!==h) {
    canvas.width=w;
    canvas.height=h;
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(dpi,0,0,dpi,0,0);
  const backdrop=ctx.createRadialGradient(width*.5,height*.54,8,width*.5,height*.54,width*.67);
  backdrop.addColorStop(0,'#353d31');
  backdrop.addColorStop(1,'#121d18');
  ctx.fillStyle=backdrop;
  ctx.fillRect(0,0,width,height);
  const z=Math.min(width/132,height/70),size=56;
  const g={z,sy:z*.5,ox:width/2,oy:height*.52-size*z*.5,size};
  drawMapEdge(ctx,g,{edge:'#514c39',dark:'#343829'});
  function tile(x,y,span,fill) {
    const points=[[0,0],[span,0],[span,span],[0,span]].map(([dx,dy])=>{
      const p=projectPoint(x+dx,y+dy,g);
      return [p.x,p.y];
    });
    polygon(ctx,points,fill);
    ctx.strokeStyle='#526048';
    ctx.lineWidth=1;
    ctx.stroke();
  }
  for(let y=0;y<size;y+=7) for(let x=0;x<size;x+=7) {
    tile(x,y,7,(x+y)%14 ? '#4a5544' : '#455140');
  }
  for(const [x,y] of [[0,0],[49,0],[0,49],[49,49]]) tile(x,y,7,'#78806a');
  const center=projectPoint(size/2,size/2,g);
  ctx.beginPath();
  ctx.ellipse(center.x,center.y,17*z,8.5*z,0,0,Math.PI*2);
  ctx.strokeStyle='#c1a86b9c';
  ctx.lineWidth=1.4;
  ctx.stroke();
  const run=battleUI.run||battleUI.preview;
  if(!run) return;
  const {player,target}=run;
  const self=projectPoint(player.x,player.y,g),opponent=projectPoint(target.x,target.y,g);
  const drawSelf=()=>drawActor(ctx,player,self.x,self.y,z*1.04,false,false);
  const drawTarget=()=>{
    ctx.save();
    if(target.hp<=0) ctx.globalAlpha=.26;
    drawEnemy(ctx,target,opponent.x,opponent.y,z*1.38,now);
    ctx.restore();
  };
  if(self.y>opponent.y) { drawTarget(); drawSelf(); }
  else { drawSelf(); drawTarget(); }
  ctx.font='700 13px system-ui';
  ctx.textAlign='center';
  for(const fx of player.fx.slice(-8)) {
    const hit=projectPoint(fx.x,fx.y,g);
    hit.y-=30+(player.clock+.8-fx.until)*27;
    ctx.fillStyle=fx.text.startsWith('-')?'#ffb49d':'#fff1bc';
    ctx.lineWidth=3;
    ctx.strokeStyle='#172119';
    ctx.strokeText(fx.text,hit.x,hit.y);
    ctx.fillText(fx.text,hit.x,hit.y);
  }
}

function frameBattle(now, dt) {
  const run=battleUI.run;
  if(run && !run.outcome && !run.paused && !document.hidden) {
    battleUI.carry+=dt*battleUI.speed;
    while(battleUI.carry>=100 && !run.outcome) {
      stepBattle(run);
      battleUI.carry-=100;
    }
  }
  drawBattle(now);
  if(now-battleUI.lastPaint>=125 || run?.outcome && $('battle-result').hidden) {
    battleUI.lastPaint=now;
    paintBattleHUD();
  }
}

function wireBattle() {
  battleOptions('battle-hero',HEROES.map(([name],i)=>[name,i]),0);
  battleOptions('battle-region',battleGroups.map(group=>[group.label,group.id]),'K01');
  battleOptions('battle-weapon',Object.keys(EQ_WEAPONS).map(type=>[type,type]),CAST[0][3]);
  $('battle-bp-fields').replaceChildren(...STAT.map((name,i)=>{
    const label=document.createElement('label');
    label.textContent=name;
    const input=document.createElement('input');
    Object.assign(input,{type:'number',min:0,max:255,step:1,value:0,id:'battle-bp-'+i});
    label.append(input);
    return label;
  }));
  function updateHero() {
    const idx=Number($('battle-hero').value);
    battleOptions('battle-style',HEROES[idx][1].map((style,i)=>[style,i]),0);
    $('battle-weapon').value=CAST[idx][3];
  }
  updateHero();
  updateBattleEquipment(true);
  updateBattleEnemies(1);
  $('battle-form').oninput=event=>{
    if(event.target.id==='battle-level') updateBattleEquipment();
    if(event.target.id==='battle-hero') updateHero();
    if(event.target.id==='battle-region') updateBattleEnemies();
    refreshBattlePreview();
  };
  $('battle-form').onsubmit=event=>{
    event.preventDefault();
    if(!battleUI.run || battleUI.run.outcome) startBattle();
  };
  $('battle-pause').onclick=()=>{
    battleUI.run.paused=!battleUI.run.paused;
    battleUI.carry=0;
    paintBattleHUD();
  };
  $('battle-stop').onclick=()=>{
    finishBattle(battleUI.run,'stopped');
    paintBattleHUD();
  };
  $('battle-speed').onchange=()=>{
    battleUI.speed=Number($('battle-speed').value);
    battleUI.carry=0;
  };
  refreshBattlePreview();
}
