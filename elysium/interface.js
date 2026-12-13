const $ = id => document.getElementById(id);
const view = {
  map: START_MAP, focus: null, speed: 10, paused: false, overview: false,
  panel: 'roster', roster: 'local', feed: 'all'
};
const observerTabs = [...$('observer-tabs').querySelectorAll('[role="tab"]')];
const workspaceTabs = [...$('workspace-tabs').querySelectorAll('[role="tab"]')];
let workspace = 'observe-workspace';
const labels = {
  combat: '戦闘', progress: '成長', life: '生活', trade: '取引',
  presence: '入退場', journey: '移動', party: 'PT'
};
const fmt = new Intl.NumberFormat('ja-JP');
const perf = { carry: 0, previous: 0, hud: -1000 };
let profileIndex = new Map();
let rosterKey = '';
let feedKey = '';
let mapKey = '';
let noticeTimer;

function getProfile(id) {
  return profileIndex.get(id);
}

function setWorldView(saved) {
  profileIndex = new Map(e.s.chars.map(c => [c.id,c]));
  view.map = FIELD_MAPS[saved?.map] ? saved.map : START_MAP;
  view.focus = getProfile(saved?.focus)?.id || (!saved && e.s.chars.find(c => c.name === 'セシル')?.id) || null;
  view.speed = SPEED186.includes(saved?.speed) && saved.speed > 0 ? saved.speed : 10;
  view.paused = Boolean(saved);
  view.overview = Boolean(saved?.overview);
  scene.zoom = Number.isFinite(saved?.zoom) ? clamp(saved.zoom,.65,2.6) : 1;
  scene.x = Number.isFinite(saved?.x) ? saved.x : 54;
  scene.y = Number.isFinite(saved?.y) ? saved.y : 48;
  scene.snap = true;
  perf.carry = 0;
  rosterKey = feedKey = mapKey = '';
  $('speed').value = String(view.speed);
  setFilter('roster-tabs','roster',saved?.roster);
  setFilter('feed-tabs','feed',saved?.feed);
  $('log-scope').value = ['map','focus','world'].includes(saved?.logScope) ? saved.logScope : 'map';
  setObserverPanel(saved?.panel);
  paintHUD();
}

function safeText(value) {
  return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function mapCaption(id) {
  return FIELD_MAPS[id]?.name || id;
}

function chooseMap(id, overview = true) {
  if (!FIELD_MAPS[id]) return;
  view.map = id;
  view.focus = null;
  view.overview = overview;
  scene.snap = true;
  scene.x = scene.y = FIELD_MAPS[id].size / 2;
  paintHUD();
}

function chooseActor(id) {
  const c = getProfile(id);
  if (!c) return;
  const a = world.actors.get(id);
  if (a) view.map = a.id;
  else if (FIELD_MAPS[c.map184]) view.map = c.map184;
  view.focus = id;
  view.overview = false;
  scene.snap = true;
  if (!a) {
    scene.x = c.x184;
    scene.y = c.y184;
  }
  paintHUD();
}

function updateMapOptions() {
  const ids=Object.keys(FIELD_MAPS);
  const key=ids.join(',');
  if(key!==mapKey) {
    mapKey=key;
    const groups = [
      ['カンクルシス',ids.filter(id => id.startsWith('K'))],
      ['ラグシフォン',ids.filter(id => id.startsWith('R'))],
      ['その他',ids.filter(id => !/^[KR]/.test(id))]
    ];
    $('map-select').replaceChildren(...groups.map(([label, maps]) => {
      const group=document.createElement('optgroup');
      group.label=label;
      group.append(...maps.map(id => new Option(mapCaption(id),id)));
      return group;
    }));
  }
  $('map-select').value=view.map;
}

function portrait(c, small = false) {
  return '<span class="portrait'+(small?' small':'')+'" aria-hidden="true" style="background-position:'+(c.hero/9*100)+'% center"></span>';
}

function meter(label, current, maximum, color) {
  const value=Math.floor(Math.max(0,current||0)), max=Math.max(0,maximum||0);
  const percent=max?clamp(100*value/max,0,100):0;
  return '<div class="meter"><span>'+label+'</span><span class="meter-value">'+fmt.format(value)+' / '+fmt.format(max)+'</span><div class="track" aria-hidden="true"><i style="width:'+percent+'%;--meter-color:'+color+'"></i></div></div>';
}

function inspectActor(c, a) {
  $('focus-state').textContent=c ? (a?.aiState||'オフライン') : '';
  $('focus-state').dataset.online=String(Boolean(a));
  if(!c) {
    $('focus').innerHTML='<p class="empty">フィールドかCPU一覧から、追従するCPUを選べます。</p>';
    if (view.panel==='details') $('focus-details').innerHTML='<p class="empty">CPUを選ぶと詳細が表示されます。</p>';
    return;
  }
  const cast=CAST[c.hero];
  const [hp,mp,sp]=a?[a.maxHP,a.maxMP,a.maxSP]:resource181(c).total;
  const r=a||c.resources||{hp,mp,sp};
  $('focus').innerHTML='<div class="profile">'+portrait(c)+'<div class="profile-info"><div class="profile-name"><h3>'+safeText(c.name)
    +'</h3><span class="level">Lv.'+c.level+'</span></div><p>'+cast[0]+' / '+cast[1]+'<span class="role">'+safeText(c.role)+'</span></p>'
    +meter('HP',r.hp,hp,'#a7c790')+'</div></div>';
  if (view.panel!=='details') return;
  const details=[
    ['スタイル', HEROES[c.hero][1][c.style]],
    ['属性', cast[2]],
    ['GOLD', fmt.format(c.gold)+' G'],
    ['討伐 / 戦闘不能', fmt.format(c.kills)+' / '+fmt.format(c.deaths)],
    ['装備', c.weapon?.name||'素手'],
    ['パーティー', a?.party ? a.party.length+'人 / '+(a.partyRole||c.role) : 'ソロ']
  ];
  $('focus-details').innerHTML='<div class="meter-list">'
    +meter('HP',r.hp,hp,'#a7c790')+meter('MP',r.mp,mp,'#83b3c9')+meter('SP',r.sp,sp,'#d1b37c')
    +meter('EXP',c.xp,xpNeed157(c.level),'#c7a4d2')+'</div><dl class="details">'
    +details.map(([k,v])=>'<div><dt>'+k+'</dt><dd title="'+safeText(v)+'">'+safeText(v)+'</dd></div>').join('')+'</dl>';
}

function updateRoster() {
  const query=$('search').value.trim().toLowerCase();
  const candidates=view.roster==='local' ? (world.maps.get(view.map)?.cpus||[]).map(a=>a.profile)
    : view.roster==='online' ? Array.from(world.actors.values(),a=>a.profile) : e.s.chars;
  const available = candidates.filter(c => !query
    || [c.name,HEROES[c.hero][0],...CAST[c.hero].slice(0,3),c.role,mapCaption(c.map184)].join(' ').toLowerCase().includes(query));
  available.sort((a,b)=>Number(a.name.startsWith('冒険者'))-Number(b.name.startsWith('冒険者')) || a.accountIndex-b.accountIndex || a.activeSlot-b.activeSlot);
  $('roster-count').textContent=fmt.format(available.length)+' 人';
  const key=[view.focus,view.roster,query,...available.map(c=>c.id+':'+c.level+':'+c.online+':'+world.actors.get(c.id)?.id)].join('|');
  if (rosterKey===key) return;
  rosterKey=key;
  const root=$('roster'), previous=root.scrollTop;
  const focused=document.activeElement?.dataset.cpu;
  root.innerHTML=available.map(c=>{
    const a=world.actors.get(c.id);
    const selected=c.id===view.focus;
    return '<button class="row" type="button" data-cpu="'+safeText(c.id)+'" aria-pressed="'+selected+'">'
      +portrait(c,true)+'<span class="row-info"><strong>'+safeText(c.name)+'</strong><small>'
      +safeText(a?CAST[c.hero][1]+' / '+mapCaption(a.id):'オフライン / '+CAST[c.hero][1])+
      '</small></span><span class="row-level">Lv.'+c.level+'</span></button>';
  }).join('')||'<p class="empty">該当するCPUはいません。</p>';
  root.scrollTop=previous;
  if(focused) Array.from(root.querySelectorAll('[data-cpu]')).find(b=>b.dataset.cpu===focused)?.focus({preventScroll:true});
}

function timeOnly(ms) {
  const seconds=Math.floor(ms/1000);
  return [Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':');
}

function updateFeed() {
  const scope=$('log-scope').value;
  const available=e.s.feed.filter(item =>
    (scope==='world'||scope==='map'&&item.map===view.map||scope==='focus'&&item.cpu===view.focus)
      && (view.feed==='all'||view.feed===item.type||(view.feed==='life'&&item.type==='trade')||(view.feed==='presence'&&item.type==='journey'))
  ).slice(0,50);
  const key=[scope,view.feed,...available.map(item=>item.id)].join(':');
  if(feedKey===key) return;
  feedKey=key;
  const root=$('feed');
  const previous=root.scrollTop;
  const anchor=previous>0 ? [...root.children].find(row=>row.offsetTop+row.offsetHeight>previous) : null;
  const anchorId=anchor?.dataset.event;
  const anchorOffset=anchor ? anchor.offsetTop-previous : 0;
  const focused=document.activeElement?.closest('.log-row')?.dataset.event;
  root.innerHTML=available.map(item=>'<div class="log-row" data-event="'+safeText(item.id)+'"><time>'+timeOnly(item.time)+'</time><span class="category" data-type="'+safeText(item.type)+'">'
    +safeText(labels[item.type])+'</span><span><button type="button" class="actor-link" data-cpu="'+safeText(item.cpu)+'">'
    +safeText(getProfile(item.cpu)?.name||'CPU')+'</button> が'+safeText(item.text)+'</span></div>'
  ).join('')||'<p class="empty">この条件の行動ログはまだありません。</p>';
  if (anchorId) {
    const current=[...root.children].find(row=>row.dataset.event===anchorId);
    if (current) root.scrollTop=current.offsetTop-anchorOffset;
  }
  if (focused) [...root.children].find(row=>row.dataset.event===focused)?.querySelector('button')?.focus({preventScroll:true});
}

function updateCounts() {
  const totals=e.s.totals;
  $('counts').innerHTML=[
    ['登録アカウント',e.s.accounts.length],['総キャラクター',e.s.chars.length],
    ['モンスター討伐',totals.kills],['戦闘不能',totals.deaths],['採集した素材',totals.gathers],
    ['取引成立',totals.trades],['章クリア',totals.chapters]
  ].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+fmt.format(value)+'</dd></div>').join('');
}

function setObserverPanel(name, focus = false) {
  const current=observerTabs.find(tab=>tab.dataset.panel===name)||observerTabs[0];
  view.panel=current.dataset.panel;
  for (const tab of observerTabs) {
    const selected=tab===current;
    tab.setAttribute('aria-selected',String(selected));
    tab.tabIndex=selected?0:-1;
    $(tab.getAttribute('aria-controls')).hidden=!selected;
  }
  if (focus) current.focus();
}

function setWorkspace(current, focus = false) {
  workspace=current.getAttribute('aria-controls');
  for (const tab of workspaceTabs) {
    const selected=tab===current;
    tab.setAttribute('aria-selected',String(selected));
    tab.tabIndex=selected?0:-1;
    $(tab.getAttribute('aria-controls')).hidden=!selected;
  }
  const battling=workspace==='battle-workspace';
  $('world-summary').hidden=battling;
  $('open-save').hidden=battling;
  perf.previous=0;
  if(battling) paintBattleHUD();
  else paintHUD();
  if(focus) current.focus();
}

function setFilter(id,key,value) {
  const buttons=[...$(id).querySelectorAll('button')];
  const selected=buttons.find(button=>button.dataset[key]===value)||buttons[0];
  view[key]=selected.dataset[key];
  for (const button of buttons) button.setAttribute('aria-pressed',String(button===selected));
}

function paintHUD() {
  const actor=world.actors.get(view.focus);
  if(actor) view.map=actor.id;
  if(!FIELD_MAPS[view.map]) view.map=START_MAP;
  const map=FIELD_MAPS[view.map];
  const local=world.maps.get(view.map)?.cpus.length||0;
  $('clock').textContent=clock186(e.s);
  $('population').textContent=fmt.format(world.actors.size);
  $('field-title').textContent=map.name;
  $('map-population').textContent='CPU '+local+'人';
  $('region').textContent=view.map.startsWith('K')?'カンクルシス':view.map.startsWith('R')?'ラグシフォン':view.map==='mine'?'共有フィールド':'ソロインスタンス';
  const tier=LEVEL168.indexOf(map.lv);
  const top=LEVEL168[tier+1];
  $('level-range').textContent=map.hub?'都市':view.map.startsWith('trial-')?'試練':(top&&view.map!=='mine'?'Lv.'+map.lv+'–'+(top-1):'Lv.'+map.lv+'〜');
  $('play').textContent=view.paused?'▶':'Ⅱ';
  $('play').setAttribute('aria-label',view.paused?'再生':'一時停止');
  $('play').title=view.paused?'再生':'一時停止';
  $('overview').setAttribute('aria-pressed',String(view.overview));
  $('release').disabled=!view.focus;
  $('camera-readout').textContent=view.overview?'マップ全体':view.focus?(getProfile(view.focus)?.name||'CPU')+' を追従':'自由カメラ';
  $('rate').dataset.state=view.paused?'paused':perf.carry>1500?'delayed':'running';
  $('rate').textContent=view.paused?'一時停止中':(perf.carry>1500?'処理待ち '+Math.floor(perf.carry/1000)+' 秒':'進行中');
  updateMapOptions();
  inspectActor(getProfile(view.focus),actor);
  if (view.panel==='roster') updateRoster();
  if (view.panel==='log') updateFeed();
  if (view.panel==='stats') updateCounts();
}

function setPaused(paused) {
  view.paused=paused;
  perf.carry=0;
  paintHUD();
}

function frame(now) {
  try {
    const dt=perf.previous ? clamp(now-perf.previous,0,250) : 0;
    perf.previous=now;
    if(workspace==='battle-workspace') {
      frameBattle(now,dt);
      requestAnimationFrame(frame);
      return;
    }
    if(!view.paused&&!document.hidden) {
      perf.carry=budget186(view.speed,dt,perf.carry);
      const start=performance.now();
      let count=0;
      while(perf.carry>=100 && count<100 && performance.now()-start<12) {
        stepWorld();
        perf.carry-=100;
        count++;
      }
    }
    const actor=world.actors.get(view.focus);
    if(actor && view.map!==actor.id) {
      view.map=actor.id;
      scene.snap=true;
    }
    if(!FIELD_MAPS[view.map]) view.map=START_MAP;
    drawScene(now);
    if(now-perf.hud>=280) {
      perf.hud=now;
      paintHUD();
    }
    requestAnimationFrame(frame);
  } catch (error) {
    view.paused=true;
    console.error(error);
    notifyUser('シミュレーションを停止しました。'+error.message);
  }
}

function notifyUser(text) {
  $('notice').textContent=text;
  $('notice').hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>$('notice').hidden=true,5500);
}

function snapshot() {
  return worldSnapshot({
    map:view.map,focus:view.focus,speed:view.speed,overview:view.overview,
    x:scene.x,y:scene.y,zoom:scene.zoom,panel:view.panel,roster:view.roster,feed:view.feed,
    logScope:$('log-scope').value
  });
}

function gameDB() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('elysium-observer',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('saves');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}

async function saveOperation(write, value) {
  const db=await gameDB();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('saves',write?'readwrite':'readonly');
      const store=tx.objectStore('saves');
      const request=write?store.put(value,'latest'):store.get('latest');
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error||new Error('端末保存にアクセスできません'));
      tx.onerror=()=>reject(tx.error);
    });
  } finally {
    db.close();
  }
}

function applySave(data) {
  restoreWorld(data);
  setWorldView(data.view||{});
}

function saveAction(action) {
  return async () => {
    try { $('save-status').textContent=await action(); }
    catch(error) { $('save-status').textContent=error.message||'保存・読込に失敗しました'; }
  };
}

function overviewToggle() {
  view.overview=!view.overview;
  scene.snap=true;
  paintHUD();
}

function changeZoom(factor) {
  view.overview=false;
  scene.zoom=clamp(scene.zoom*factor,.65,2.6);
  paintHUD();
}

function relative(event,element) {
  const rect=element.getBoundingClientRect();
  return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}

function wireTabList(id,tabs,activate) {
  $(id).onclick=event=>{
    const tab=event.target.closest('[role="tab"]');
    if(tab) activate(tab);
  };
  $(id).onkeydown=event=>{
    const index=tabs.indexOf(event.target);
    if(index<0) return;
    const count=tabs.length;
    const next={ArrowLeft:(index+count-1)%count,ArrowRight:(index+1)%count,Home:0,End:count-1}[event.key];
    if(next===undefined) return;
    event.preventDefault();
    activate(tabs[next],true);
  };
}

function wireEvents() {
  $('speed').replaceChildren(...SPEED186.filter(Boolean).map(speed=>new Option(speed+'倍',speed)));
  $('speed').onchange=()=>{
    view.speed=Number($('speed').value);
    perf.carry=0;
  };
  $('play').onclick=()=>setPaused(!view.paused);
  $('overview').onclick=overviewToggle;
  $('release').onclick=()=>{
    view.focus=null;
    paintHUD();
  };
  $('zoom-in').onclick=()=>changeZoom(1.25);
  $('zoom-out').onclick=()=>changeZoom(.8);
  $('map-select').onchange=()=>chooseMap($('map-select').value);
  $('search').oninput=updateRoster;
  $('log-scope').onchange=()=>{
    $('feed').scrollTop=0;
    updateFeed();
  };
  wireTabList('observer-tabs',observerTabs,(tab,focus)=>{
    setObserverPanel(tab.dataset.panel,focus);
    paintHUD();
  });
  wireTabList('workspace-tabs',workspaceTabs,setWorkspace);
  for(const [id,key] of [['roster-tabs','roster'],['feed-tabs','feed']]) {
    $(id).onclick=event=>{
      const option=event.target.closest('button');
      if(!option) return;
      setFilter(id,key,option.dataset[key]);
      $(key).scrollTop=0;
      paintHUD();
    };
  }
  for(const id of ['roster','feed']) $(id).onclick=event=>{
    const cpu=event.target.closest('[data-cpu]');
    if(cpu) chooseActor(cpu.dataset.cpu);
  };
  scene.mini.onclick=event=>{
    if(!scene.miniGeometry) return;
    const {x,y}=relative(event,scene.mini);
    const size=FIELD_MAPS[view.map].size;
    const point=unprojectPoint(x*scene.mini.width/scene.mini.clientWidth,
      y*scene.mini.height/scene.mini.clientHeight,scene.miniGeometry);
    view.focus=null;
    view.overview=false;
    scene.x=clamp(point.x,0,size);
    scene.y=clamp(point.y,0,size);
    paintHUD();
  };
  scene.mini.onkeydown=event=>{
    if(event.key==='Enter'||event.key===' ') {
      event.preventDefault();
      overviewToggle();
    }
  };
  let drag;
  scene.canvas.onpointerdown=event=>{
    if(event.button!==0) return;
    drag={point:relative(event,scene.canvas),x:scene.x,y:scene.y,started:false};
    scene.canvas.setPointerCapture(event.pointerId);
  };
  scene.canvas.onpointermove=event=>{
    if(!drag||!scene.geometry) return;
    const point=relative(event,scene.canvas), dx=point.x-drag.point.x,dy=point.y-drag.point.y;
    if(!drag.started && Math.hypot(dx,dy)<6) return;
    if(view.overview) {
      view.overview=false;
      drag={point,x:scene.x,y:scene.y,started:true};
      return;
    }
    drag.started=true;
    view.focus=null;
    const g=scene.geometry;
    const delta=unprojectPoint(dx,dy,{...g,ox:0,oy:0});
    scene.x=clamp(drag.x-delta.x,0,g.size);
    scene.y=clamp(drag.y-delta.y,0,g.size);
  };
  scene.canvas.onpointerup=event=>{
    if(!drag) return;
    if(!drag.started) {
      const {x,y}=relative(event,scene.canvas);
      const hit=[...scene.hitboxes].reverse().find(b=>Math.abs(b.x-x)<=b.size*.36&&y>=b.y-b.size-8&&y<=b.y+6);
      if(hit) chooseActor(hit.actor.profile.id);
    }
    drag=null;
  };
  scene.canvas.onpointercancel=()=>{drag=null;};
  $('open-save').onclick=()=>{
    $('save-status').textContent='';
    $('save-dialog').showModal();
  };
  $('save-local').onclick=saveAction(async()=>{
    await saveOperation(true,JSON.stringify(snapshot()));
    return '端末に保存しました';
  });
  $('load-local').onclick=saveAction(async()=>{
    const data=await saveOperation(false);
    check(data,'この端末にセーブがありません');
    applySave(JSON.parse(data));
    return '読み込みました。ワールドは一時停止中です';
  });
  $('export').onclick=saveAction(()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='elysium-observer-day'+(Math.floor(e.s.clock/86400000)+1)+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    return '保存ファイルを書き出しました';
  });
  $('import').onclick=()=>$('import-file').click();
  $('import-file').onchange=saveAction(async()=>{
    const file=$('import-file').files[0];
    $('import-file').value='';
    if(!file) return '';
    check(file.size<=32*1024*1024,'保存ファイルが大きすぎます');
    applySave(JSON.parse(await file.text()));
    return '読み込みました。ワールドは一時停止中です';
  });
  document.addEventListener('visibilitychange',()=>{perf.previous=0;});
}

scene.canvas=$('field-canvas');
scene.ctx=scene.canvas.getContext('2d');
scene.mini=$('minimap');
freshWorld();
wireEvents();
wireBattle();
setWorldView();
requestAnimationFrame(frame);
