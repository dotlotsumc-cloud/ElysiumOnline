// Elysium Online Rev.192 simulation routines used by the CPU observer.
// Source: https://github.com/dotlotsumc-cloud/ElysiumOnline/blob/1608887f6eb8532b09abd74b5ad063ab08a9c377/index.html
const STAT=['STAB','HACK','INT','MND','DEF','DEX','AGI'];
const ELEMENTS=['火','水','風','土','雷','光','闇','無'];
const ELEMENT_STATS=ELEMENTS.filter(k=>k!=='無');
function elementValues(values={},base=0){return Object.fromEntries(ELEMENT_STATS.map(k=>[k,Number.isFinite(values?.[k])?values[k]:base]));}
function playerElements(c,regaliaBonus=0){const out=elementValues({},regaliaBonus);for(const item of new Set([c.weapon,...(c.gear||[])])){if(!item||item.l>c.level||!active175(item))continue;for(const k of ELEMENT_STATS)out[k]+=Number.isFinite(item.elements?.[k])?item.elements[k]:0;}return out;}
function resolveElement(values,element='無'){if(ELEMENT_STATS.includes(element))return element;return ELEMENT_STATS.reduce((best,k)=>(values?.[k]??0)>(values?.[best]??0)?k:best,ELEMENT_STATS[0]);}
// Positive difference rule: +100 reaches 1.5. Negative differences are neutral pending design confirmation.
function elementMultiplier(attacker,defender,element='無'){const k=resolveElement(attacker,element),diff=(attacker?.[k]??0)-(defender?.[k]??0);return 1+Math.max(0,Math.min(100,diff))/200;}
function mobDamageAfterCap(damage,m){const cut=m.damageCut??mobSpec(m).damageCut??0;return Math.floor(Math.max(0,damage)*(1-Math.max(0,Math.min(100,cut))/100));}
const HEROES=[['セシル',['物理複合','斬り','魔剣'],[[.8,.8,0,0,.6,.5,.3],[.5,1,0,0,.8,.5,.2],[0,.8,.8,0,.6,.5,.3]]],['カルオス',['物理複合','斬り','突き'],[[.8,.8,0,0,.5,.5,.4],[.5,1,0,0,.7,.5,.3],[1,.5,0,0,.3,.5,.7]]],['リリアーデ',['双剣','祈りの剣'],[[.5,1,0,0,.2,.5,.8],[0,.8,0,.8,.5,.5,.4]]],['ラヴィアン',['恋魔法','愛魔法'],[[0,0,1,.5,.4,.5,.6],[0,0,.5,1,.2,.5,.8]]],['ゼロ',['槍術','水槍'],[[1,.5,0,0,.7,.5,.3],[1,.5,0,0,.2,.5,.8]]],['リオーラ',['鞭','炎舞'],[[.5,1,0,0,.2,.5,.8],[0,0,.5,1,.2,.5,.8]]],['アイ',['物理銃','魔装銃'],[[1,.5,0,0,.7,.5,.3],[.8,0,.8,0,.4,.5,.5]]],['ゾ・ラウ',['狂獣','鉄壁'],[[.5,1,0,0,.4,.5,.6],[0,0,.5,1,.8,.5,.2]]],['ノワール',['突き','物理複合'],[[1,.5,0,0,.2,.5,.8],[.8,.8,0,0,.2,.5,.7]]],['ミィ',['暴走','守護'],[[0,0,1,.5,.2,.5,.8],[0,0,.5,1,.8,.5,.2]]]];
function bp(l){let b=5;for(let i=2;i<=l;i++)b+=2+Math.ceil(i/30);return b}
function cost(p){let n=0;for(let i=0;i<p;i++)n+=1+Math.floor((i+10)/32);return n}
function stats(l,h,s,p){if(!Number.isInteger(l)||l<1||l>210||!HEROES[h]?.[2]?.[s]||!Array.isArray(p)||p.length!==7||p.some(x=>!Number.isInteger(x)||x<0||x>255))throw Error('入力不正');let natural=HEROES[h][2][s].map(r=>1+Math.floor((l-Math.floor(l/3)+2)*Math.round(r*10)/10));let base=natural.map((n,i)=>n+p[i]);let used=p.reduce((a,b)=>a+cost(b),0);if(base.some(n=>n>l+45)||used>bp(l))throw Error('上限またはBP超過');return {natural,base,used,remaining:bp(l)-used}}
function statTests(){let out=[];for(const [n,f] of [['22スタイル',()=>HEROES.reduce((a,h)=>a+h[2].length,0)===22],['Lv210 BP',()=>bp(210)===1262],['配分コスト',()=>cost(183)===669&&cost(214)===886],['DEX255',()=>stats(210,0,0,[0,0,0,0,0,183,0]).base[5]===255],['全スタイル全レベル',()=>HEROES.every((h,i)=>h[2].every((_,j)=>Array.from({length:210},(_,k)=>stats(k+1,i,j,Array(7).fill(0))).length===210))],['上限拒否',()=>{try{stats(1,0,0,[255,0,0,0,0,0,0]);return false}catch{return true}}]]){try{out.push((f()?'PASS ':'FAIL ')+n)}catch(e){out.push('FAIL '+n+' '+e.message)}}return out}
const WEEK=604800000, CONTENTS={venator:[100,'ヴェナトール',false],sky_castle:[150,'蒼穹の城',true],boss190:[190,'Lv.190ボス',true],boss200:[200,'Lv.200ボス',true],boss210:[210,'Lv.210ボス',true],awakening_raid:[210,'覚醒レイド',true],abyss_mine:[190,'深淵の採掘地',null]};
function check(ok,msg){if(!ok)throw Error(msg)}
class Engine{constructor(s){this.s=s||{version:148,clock:0,rng:148,seq:0,accounts:[{id:'test',kind:'test'}],chars:[],events:[],logs:[],usage:{}}}character(account,name){name=name.trim();check(name&&name.length<=40,'名前不正');check(this.s.accounts.some(a=>a.id===account),'アカウントなし');check(this.s.chars.filter(c=>c.account===account).length<3,'最大3人');check(!this.s.chars.some(c=>c.name===name),'名前重複');this.s.chars.push({id:'c'+(++this.s.seq),account,name,level:1,hero:0,style:0,alloc:Array(7).fill(0),xp:0,gold:0,items:{},gear:Array(10).fill(null),awakened:false,online:false})}schedule(at,payload){check(Number.isSafeInteger(at)&&at>=this.s.clock,'時刻不正');this.s.events.push({id:++this.s.seq,at,payload})}advance(ms){check(Number.isSafeInteger(ms)&&ms>=0&&Number.isSafeInteger(this.s.clock+ms),'時間不正');let end=this.s.clock+ms;this.s.events.sort((a,b)=>a.at-b.at||a.id-b.id);while(this.s.events.length&&this.s.events[0].at<=end){let v=this.s.events.shift();this.s.clock=v.at;this.s.logs.push(v)}this.s.clock=end;sweep171(this.s)}roll(){let x=this.s.rng;x^=x<<13;x^=x>>>17;x^=x<<5;this.s.rng=x>>>0;return this.s.rng/4294967296}key(c,k,d){return [c.id,k,Math.floor(this.s.clock/WEEK),d==='EX'?'EX':'NH'].join(':')}remaining(c,k,d){return 7-(this.s.usage[this.key(c,k,d)]||0)}consume(c,k,d,ex=false){check(this.s.chars.includes(c)&&CONTENTS[k],'対象不正');check(['N','H','EX'].includes(d)&&(d!=='EX'||ex),'難易度不正');check(c.level>=CONTENTS[k][0]&&(k!=='awakening_raid'||c.awakened||(c.trans===3&&c.alv>0)),'未解放');check(this.remaining(c,k,d)>0,'週間上限');let key=this.key(c,k,d);this.s.usage[key]=(this.s.usage[key]||0)+1}}
const SPEED186=[0,.1,1,10,60,360,3600];
function budget186(rate,elapsed,carry){return Math.min(3600000,carry+Math.max(0,elapsed)*rate)}
function clock186(s){let days=Math.floor(s.clock/86400000),h=Math.floor(s.clock/3600000)%24,m=Math.floor(s.clock/60000)%60,sec=Math.floor(s.clock/1000)%60;return '聖暦'+(1000+Math.floor(days/365))+'年・第'+(days%365+1)+'日 '+[h,m,sec].map(x=>String(x).padStart(2,'0')).join(':')}
function population184(engine){let s=engine.s;if(s.population184)return;let roles=Array.from({length:300},(_,i)=>i<63?'タンク':i<126?'ヒーラー':i<270?'DPS':'フレックス');for(let i=0;i<300;i++){let id='cpu184-'+(i+1);check(!s.accounts.some(a=>a.id===id),'CPU ID重複');let role=roles[i],n=i<75?1:2;s.accounts.push({id,kind:'cpu',role});for(let j=0;j<n;j++){let hero=role==='タンク'?[4,7][(i+j)%2]:role==='ヒーラー'?[3,5,9][(i+j)%3]:(i+j)%10;s.chars.push({id:'c'+(++s.seq),account:id,name:'冒険者'+String(i+1).padStart(3,'0')+'-'+(j+1),level:1,hero,style:0,role,online:false,awakened:false,xp:0,gold:0,items:{},gear:Array(10).fill(null),alloc:Array(7).fill(0),map184:i%2?'RH1':'KH1',x184:20,y184:20})}}s.population184=true}
const REWARD167={venator:['A','B','C'],boss190:['D','E'],boss200:['F','G','H'],boss210:['I','J','K'],awakening_raid:['F','G','H','I','J','K'],abyss_mine:['穿晶石','斬晶石','魔晶石','聖晶石']};
function add167(c,k){c.items=c.items||{};c.items[k]=(c.items[k]||0)+1}
function clear167(engine,c,k,d){engine.consume(c,k,d);let pool=REWARD167[k],out=[];if(pool){let item=pool[Math.floor(engine.roll()*pool.length)];add167(c,item);out.push(item)}if(k==='sky_castle'){c.sky167=c.sky167||[];let slot=['武器','サブ','兜','鎧','手','背中','足'][Math.floor(engine.roll()*7)];c.sky167.push({slot,l:150,trade:false,enhance:false});out.push('蒼穹限定 '+slot)}if(CONTENTS[k][2]===true){add167(c,'勲章:'+k);out.push('勲章:'+k)}return out}
function exchange167(c,k,item){check(CONTENTS[k]?.[2]===true&&REWARD167[k]?.includes(item),'交換対象外');let medal='勲章:'+k;check((c.items?.[medal]||0)>=3,'勲章不足');c.items[medal]-=3;add167(c,item)}
function field167(c,m,roll){if(m.t[1]>=100&&!['ガーディアン','宝石スライム'].includes(m.t[0])&&roll()<.005){let item=REWARD167.venator[Math.floor(roll()*3)];add167(c,item);return item}return null}
function encode187(root,chars){let nodes=[],seen=new Map(),ids=new Map(chars.map(c=>[c,c.id]));function enc(v){if(v===undefined)return {u:1};if(typeof v==='number'&&!Number.isFinite(v))return {n:String(v)};if(v===null||typeof v!=='object')return v;if(ids.has(v))return {c:ids.get(v)};if(seen.has(v))return {r:seen.get(v)};let i=nodes.length;seen.set(v,i);let t=v instanceof Field151?'field':v instanceof Map?'map':v instanceof Set?'set':Array.isArray(v)?'array':'object';let n={t,v:null};nodes.push(n);n.v=t==='map'?Array.from(v,([k,x])=>[enc(k),enc(x)]):t==='set'||t==='array'?Array.from(v,enc):Object.entries(v).filter(([k])=>k!=='engine').map(([k,x])=>[k,enc(x)]);return {r:i}}return {root:enc(root),nodes}}
function decode187(data,chars){check(data&&Array.isArray(data.nodes)&&data.nodes.length<200000,'ワールド保存不正');let ids=new Map(chars.map(c=>[c.id,c])),nodes=data.nodes.map(n=>{check(['field','map','set','array','object'].includes(n.t)&&Array.isArray(n.v),'保存ノード不正');return n.t==='field'?Object.create(Field151.prototype):n.t==='map'?new Map():n.t==='set'?new Set():n.t==='array'?[]:{}});function dec(v){if(v===null||typeof v!=='object')return v;if('u'in v)return undefined;if('n'in v){check(['Infinity','-Infinity','NaN'].includes(v.n),'数値不正');return Number(v.n)}if('c'in v){check(ids.has(v.c),'キャラクター参照不正');return ids.get(v.c)}check(Number.isInteger(v.r)&&v.r>=0&&v.r<nodes.length,'参照不正');return nodes[v.r]}data.nodes.forEach((n,i)=>{let x=nodes[i];if(n.t==='map')for(let [k,v] of n.v)x.set(dec(k),dec(v));else if(n.t==='set')for(let v of n.v)x.add(dec(v));else if(n.t==='array')for(let v of n.v)x.push(dec(v));else for(let [k,v] of n.v){check(typeof k==='string'&&!['__proto__','prototype','constructor'].includes(k),'属性不正');x[k]=dec(v)}});return dec(data.root)}
const EQ_SLOTS=['武器','サブ','兜','鎧','手','背中','足','指輪','レガリア','アーティファクト'];
const EQ_LEVELS=[1,6,12,20,28,40,52,64,75,90,105,125,145,165,190,200,210];
const EQ_WEAPONS={'刀':[1,0],'双剣':[1,0],'鞭':[1,0],'斧':[1,0],'細剣':[0,1],'槍':[0,1],'物理銃':[0,1],'短剣':[0,1],'魔杖':[2,3],'聖杖':[3,2],'扇':[3,2],'ハンマー':[3,2],'長剣':[0,1,true],'短刀':[0,1,true],'魔剣':[1,2,true],'儀礼剣':[1,3,true],'魔装銃':[0,2,true]};
function eqWeapon(l,type){if(!EQ_LEVELS.includes(l)||!EQ_WEAPONS[type])throw Error('装備不正');let [a,b,dual]=EQ_WEAPONS[type],v=Array(6).fill(0);v[a]=Math.floor(l*(dual?125/210:.8));v[b]=Math.floor(l*(dual?125/210:.2));v[4]=v[5]=Math.floor(l*.1);return v}
function eqChance(n){if(!Number.isInteger(n)||n<0)throw Error('回数不正');return Math.max(.005,.32/4**n)}
function eqEnchant(item,i,amount,cap,blessed,roll){if(item.enhance===false||![4,8,10,12,15,16,20].includes(amount)||!Number.isInteger(i)||i<0||i>5||item.base[i]<=0||item.extra[i]>=cap||roll<0||roll>=1)throw Error('強化条件不正');if(!blessed&&roll>=eqChance(item.normal))return false;item.extra[i]=Math.min(cap,item.extra[i]+amount);if(!blessed)item.normal++;return true}
function eqAttack(s,b,e,a,c,dual,k=1){return dual?4*(s[a]+s[c])+Math.floor((8*(b[a]+b[c])+14*(e[a]+e[c]))*k):5*s[a]+2*s[c]+Math.floor((10*b[a]+5*b[c]+15*e[a]+10*e[c])*k)}
function eqDefense(s,b,e){return [4*s[4]+6*(b[4]+e[4]),4*s[3]+6*(b[5]+e[5])]}
function eqCut(d){return Math.min(90,Math.floor(d/25)*.1)}
const FIELD_MAPS={K01:{name:'カンクルー近郊',lv:1,size:256,walls:[[80,40,24,90],[160,150,55,20]]},R01:{name:'ラーグ近郊',lv:1,size:256,walls:[[70,80,30,70],[160,35,35,80]]},mine:{name:'採掘地',lv:50,size:256,walls:[[70,30,25,110],[145,120,55,25],[110,195,25,40]]}};
class Field151{constructor(){this.enter('K01',1)}enter(id,lv){let m=FIELD_MAPS[id];if(!m||lv<m.lv)throw Error('未解放');this.id=id;this.x=20;this.y=20;this.sp=100;this.maxSP=100;this.mode='walkNormal';this.target=null}valid(x,y){let m=FIELD_MAPS[this.id];return x>=3&&y>=3&&x<=m.size-3&&y<=m.size-3&&!m.walls.some(([a,b,w,h])=>x>a-3&&x<a+w+3&&y>b-3&&y<b+h+3)}step(dx,dy,dt){if(!Number.isFinite(dt)||dt<0||dt>.1)return;let n=Math.hypot(dx,dy);if(!n)return;let speed=(this.moveStat??20)*.5*(this.mode==='walk'?.4:this.mode==='dash'&&this.sp>0?1.6:1);let d=Math.min(n,speed*dt),x=dx/n*d,y=dy/n*d;let moved=false;if(this.valid(this.x+x,this.y)){this.x+=x;moved=true}if(this.valid(this.x,this.y+y)){this.y+=y;moved=true}if(moved&&this.mode==='dash'&&this.sp>0)this.sp=Math.max(0,this.sp-(this.maxSP||100)*.05*dt)}}

const terrain153={K01:{ground:['#819959','#8ca263','#738b50','#91a76a'],detail:['#b9ca83','#496b3b','#e7dfb1'],road:'#bca77c'},R01:{ground:['#c5d4d9','#d8e3e4','#b7c9d0','#cedcde'],detail:['#f4f7f5','#819ba8','#e1edf0'],road:'#a7b6bd'},mine:{ground:['#454352','#514b5c','#3d3d4b','#585263'],detail:['#827492','#302e3b','#b5a1cc'],road:'#746b7e'}};
function terrainHash153(x,y,k=0){let n=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return n-Math.floor(n)}
const terrainTiles153={};
function tile153(id,index){let key=id+':'+index;if(terrainTiles153[key])return terrainTiles153[key];let c=document.createElement('canvas');c.width=c.height=48;let g=c.getContext('2d'),p=terrain153[id];g.fillStyle=p.ground[index];g.fillRect(0,0,48,48);for(let j=0;j<180;j++){let x=Math.floor(terrainHash153(j,index,1)*48),y=Math.floor(terrainHash153(j,index,2)*48);g.fillStyle=p.ground[Math.floor(terrainHash153(j,index,3)*4)];g.fillRect(x,y,2+Math.floor(terrainHash153(j,index,4)*4),1+Math.floor(terrainHash153(j,index,5)*3))}for(let j=0;j<12;j++){let x=3+Math.floor(terrainHash153(j,index,6)*42),y=3+Math.floor(terrainHash153(j,index,7)*42);g.fillStyle=p.detail[j%3];if(id==='K01'){g.fillRect(x,y,1,4);g.fillRect(x-2,y+1,2,1);if(j%3===2)g.fillRect(x-1,y-1,3,2)}else if(id==='mine'){g.fillRect(x,y,3,2);g.fillRect(x+1,y-1,1,1)}else g.fillRect(x,y,3,1)}return terrainTiles153[key]=c}


const MOB155={K01:[['草原スライム',1,300,8,35,5],['野生ウルフ',6,700,8,35,7]],R01:[['雪原スライム',1,300,8,35,5],['雪狼',6,700,8,35,7]],mine:[['宝石スライム',50,15000,8,35,5],['ガーディアン',210,2000000,25,100,14]]};
const ZONES168=[['カンクルー近郊','交易街道','乾燥草原','レイレイ砂漠・外縁','レイレイ砂漠・中央','レイレイ砂漠・深部','大神殿前庭','古代神殿跡','ルシス工業地帯','廃棄鉱山','地下動力施設','ラムルル地下回廊','古代文明封鎖区画','エーテル汚染区域','古代文明中枢'],['ラーグ近郊','白銀街道','針葉樹の森','北方雪原','凍結湖','氷雪渓谷','帝国国境地帯','廃棄要塞','極寒山脈・麓','極寒山脈・中腹','永久凍土','大氷河','氷封遺跡','極北禁足地','氷封文明中枢']];
const LEVEL168=[1,12,20,28,40,52,64,75,90,105,125,145,165,190,200,210];
const TABLE168=[[1,300,45,10,5,3],[6,700,90,25,12,8],[12,1500,160,60,22,15],[20,3000,260,100,35,25],[28,5500,400,160,45,35],[40,10000,650,260,60,50],[52,17000,950,400,78,65],[64,26000,1300,550,95,80],[75,38000,1700,750,110,95],[90,55000,2200,1000,130,115],[105,75000,2800,1300,150,135],[125,100000,3600,1700,175,160],[145,130000,4500,2200,200,185],[165,170000,5500,2800,225,210],[190,400000,7000,3600,420,410],[200,2000000,11000,5500,770,670],[210,6000000,17000,8500,1100,920]];
function stats168(l){let a=TABLE168.slice().reverse().find(v=>v[0]<=l)||TABLE168[0],b=TABLE168.find(v=>v[0]>l)||a,t=a===b?0:(l-a[0])/(b[0]-a[0]);return a.slice(1).map((v,i)=>Math.floor(v+(b[i+1]-v)*t))}
function init168(){for(let j=0;j<2;j++)for(let i=0;i<15;i++){let id=(j?'R':'K')+String(i+1).padStart(2,'0'),name=ZONES168[j][i],lv=LEVEL168[i],end=LEVEL168[i+1];if(i)FIELD_MAPS[id]={name,lv,size:256,walls:[[80,40,24,90],[160,150,55,20]]};terrain153[id]=terrain153[j?'R01':'K01'];let types=['スライム',j?'雪狼':'ウルフ','精霊'].map((n,k)=>{let l=Math.floor(lv+(end-lv)*k/2);return [name+'の'+n,l,stats168(l)[0],8,35,5+k,'normal']});types.push([name+'のエリート',end,stats168(end)[0]*6,15,70,7,'elite']);if([28,52,75,105,125,165,190,210].includes(end))types.push([name+'の守護者',end,stats168(end)[0]*60,25,100,8,'boss']);MOB155[id]=types}}
init168();
// Individual monster overrides: hp, base/extra equipment, hit/eva/crit, attack, ranged, passive, element, statusBoost, immune, skills.
const MOB_CONFIG=Object.create(null);
const MONSTER_NORMAL_SKILL=Object.freeze({name:'通常攻撃',mult:1,hits:1,critMult:2.5,ct:3});
function mobSpec(m){const t=m.t,k=t[6],l=t[1],v=MOB_CONFIG[t[0]]||{},[,atk,def,hit,eva]=stats168(l);const attack=v.attack??(/精霊/.test(t[0])?'INT':'STAB'),dual=attack==='HACK+INT',main=attack==='INT'?2:attack==='HACK+INT'?1:0;const base=Array(6).fill(0);base[main]=Math.max(0,Math.round((atk*(k==='boss'?1.6:k==='elite'?1.35:1)-(dual?8:7)*l)/(dual?8:10)));base[4]=base[5]=Math.max(0,Math.round((def*(k==='boss'?1.5:k==='elite'?1.3:1)-4*l)/6));return {hp:t[2],attack,ranged:/精霊/.test(t[0]),passive:false,elements:{},damageCut:0,statusBoost:0,immune:[],base,extra:Array(6).fill(0),hit:Math.max(0,Math.floor(hit*(k==='boss'?1.15:k==='elite'?1.1:1))-l),eva:Math.max(0,eva-l),crit:l>=190?12:3,...v,element:'無',elements:elementValues(v.elements,Math.floor(l/2))};}
function mobRange(m){return mobSpec(m).ranged?22:10}
function mobDetect(m){return mobSpec(m).ranged?24:18}
function playerRange(f,k=-1){const p=profile161(f),weapon=p.weapon?.type??CAST[p.hero||0]?.[3];const normal=['物理銃','魔装銃','魔杖','聖杖'].includes(weapon)?22:12;return k<0?normal:skill174(f,k)?.range??normal}
function attackDefense(type,pd,md){return type==='magic'?md:type==='mixed'?(pd+md)/2:pd}
function attackKind(a,b,dual){return dual&&((a<2)!==(b<2))?'mixed':a>=2?'magic':'physical'}
const HUB169=[['カンクルー','レイレイ大神殿','ルシス','ラムルル'],['帝都ラーグ','北方要塞都市','極寒山脈鉱山都市','極北調査拠点']];
const LINKS169={};function link169(a,b){(LINKS169[a]??=[]).push(b);(LINKS169[b]??=[]).push(a)}
for(let j=0;j<2;j++){let p=j?'R':'K';for(let i=1;i<=15;i++){let id=p+String(i).padStart(2,'0');if(i<15)link169(id,p+String(i+1).padStart(2,'0'))}for(let i=0;i<4;i++){let id=p+'H'+(i+1);FIELD_MAPS[id]={name:HUB169[j][i],lv:1,size:256,walls:[],hub:true};terrain153[id]={ground:['#aaa49a','#b8b1a6','#99958c','#b0aba1'],detail:['#d5cec0','#77746c','#c2b9aa'],road:'#d1c4ae'};MOB155[id]=[];link169(id,p+String([1,6,10,13][i]).padStart(2,'0'))}}
link169('KH4','RH1');link169('KH3','mine');
function busy169(f){return f.hp<=0||!!f.motion||!!f.cast162||(f.clock-(f.lastFight169??-100)<10)||f.mobs.some(m=>m.hp>0&&m.victim===f&&['追跡','接近'].includes(m.state))}
function visit169(c,id){if(c&&FIELD_MAPS[id].hub){c.visited169??=[];if(!c.visited169.includes(id))c.visited169.push(id);c.home169=id}}
function canTravel169(f,c,id){if(!FIELD_MAPS[id]||busy169(f))return false;return (LINKS169[f.id]||[]).includes(id)||(FIELD_MAPS[id].hub&&c?.visited169?.includes(id))}
const SHOP170={'HPポーション':100,'MPポーション':100,'SPポーション':100,'月見草':500};
function qty170(n){check(Number.isSafeInteger(n)&&n>0&&n<=999,'数量不正')}
function buy170(c,k,n){qty170(n);check(Object.hasOwn(SHOP170,k),'商品不正');let cost=SHOP170[k]*n;check((c.gold||0)>=cost,'GOLD不足');c.items??={};check((c.items[k]||0)+n<=999,'所持上限');c.gold-=cost;c.items[k]=(c.items[k]||0)+n}
function sell170(c,k,n){qty170(n);check(Object.hasOwn(SHOP170,k),'売却対象外');check((c.items?.[k]||0)>=n,'所持数不足');c.items[k]-=n;c.gold=(c.gold||0)+Math.floor(SHOP170[k]/2)*n}
function repair170(c){return repair175(c)}
function init175(x){if(!x)return x;x.maxDurability??=100;x.durability??=x.maxDurability;x.hardness??=x.l||1;return x}
function active175(x){init175(x);return x.durability>10||x.durability>x.maxDurability*.2}
function equipped175(c){if(c.equipped166==null&&c.weapon176!=null){let x=c.gearBag176?.find(x=>x.id===c.weapon176&&x.slot===0);if(x)c.weapon=x}for(let i=1;i<10;i++){let x=c.gear?.[i];if(x?.id!=null){let y=c.gearBag176?.find(y=>y.id===x.id&&y.slot===i);if(y)c.gear[i]=y}}if(c.equipped166!=null){let x=c.equipment166?.find(x=>x.id===c.equipped166);if(x)c.weapon=x}return [...new Set([c.weapon,...(c.gear||[]).slice(1)].filter(Boolean))].map(init175)}
function wear175(c,x,l,p){if(!x)return;init175(x);let hard=x.hardness*regalia180(c).hard;x.durability=Math.max(0,x.durability-Math.max(0,l+p/100-hard)/100)}
function repair175(c){let xs=equipped175(c);check(xs.length,'装備なし');let cost=Math.ceil(xs.reduce((s,x)=>s+(x.maxDurability-x.durability)*x.l*5,0));check((c.gold||0)>=cost,'GOLD不足');c.gold=(c.gold||0)-cost;for(let x of xs)x.durability=x.maxDurability;return cost}

const UNIQUE176=[{name:'コック帽',slot:2,l:18,chef:true},{name:'魔導士の帽子',slot:2,l:20,bonus:[0,0,15,0,0,0]},{name:'剣士の外套',slot:5,l:28,bonus:[0,15,0,0,0,0]},{name:'狩人の手袋',slot:4,l:28,hit:15},{name:'疾風の靴',slot:6,l:40,move:5}];
function catalog176(){let a=[];for(let l of EQ_LEVELS.filter(l=>l<=40)){for(let type of Object.keys(EQ_WEAPONS))a.push({name:'Lv'+l+' '+type,slot:0,l,type,price:500+50*l*l});for(let slot of [1,3])a.push({name:'Lv'+l+' '+(slot===1?'サブ':'鎧'),slot,l,price:500+50*l*l})}for(let slot of [2,4,5,6])for(let l of [1,20,90])a.push({name:['武器','サブ','兜','鎧','手','背中','靴'][slot]+' Lv'+l,slot,l,price:1000+100*l*l,enhance:false,weak:true});return a}
function grant176(c,d){c.gearBag176??=[];check(c.gearBag176.length<100,'装備欄満杯');let x=init175({...d,id: (c.seq176||0)+1});c.seq176=x.id;if(d.slot===0){x.base=eqWeapon(d.l,d.type);x.extra=Array(6).fill(0);x.normal=0}c.gearBag176.push(x);return x}
function buy176(c,d){check(d&&c.level>=d.l,'購入条件');check((c.gold||0)>=d.price,'GOLD不足');let x=grant176(c,d);c.gold-=d.price;return x}
function equip176(c,id){let x=c.gearBag176?.find(x=>x.id===id);check(x&&c.level>=x.l,'装備条件');if(x.slot===0){delete c.equipped166;c.weapon=x;c.weapon176=id}else{c.gear??=Array(10).fill(null);c.gear[x.slot]=x}}
function drop176(c,m,roll){if(m.t[0]==='ガーディアン'||(c.gearBag176||[]).length>=100)return null;let pool=UNIQUE176.filter(x=>x.l<=m.t[1]&&m.t[1]<=x.l+25);if(pool.length&&roll()<.005)return grant176(c,{...pool[Math.floor(roll()*pool.length)],enhance:false}).name;return null}

function death170(c){if(c)for(let x of equipped175(c))x.durability=Math.max(0,x.durability-5)}
function store170(c,world,k,n,shared,withdraw){qty170(n);check(Object.hasOwn(SHOP170,k)||['A','B','C','D','E','F','G','H','I','J','K','穿晶石','斬晶石','魔晶石','聖晶石'].includes(k)||GOODS172.includes(k),'保管対象外');c.items??={};world.storage170??={};let box=shared?(world.storage170[c.account]??={}):(c.storage170??={}),src=withdraw?box:c.items,dst=withdraw?c.items:box;check((src[k]||0)>=n,'数量不足');check((dst[k]||0)+n<=(Object.hasOwn(SHOP170,k)?999:9999),'スタック上限');check(withdraw||dst[k]>0||Object.values(dst).filter(v=>v>0).length<100,'倉庫満杯');src[k]-=n;dst[k]=(dst[k]||0)+n}
function ring170(c,k){let x=c.gear?.[7];check(x&&x.l>=50&&c.level>=50,'指輪未装備');check(['穿晶石','斬晶石','魔晶石','聖晶石'].includes(k),'宝石不正');let v=Math.floor(x.ring||0);check(v>=0&&v<30,'強化上限');let n=[1,2,3,5,8,12][Math.floor(v/5)];check((c.items?.[k]||0)>=n,'宝石不足');c.items[k]-=n;x.ring=v+1}

const DAY171=86400000, ITEMS171=['HPポーション','MPポーション','SPポーション','月見草',...'ABCDEFGHIJK','穿晶石','斬晶石','魔晶石','聖晶石'];
function market171(w){return w.market171??={seq:0,orders:[],history:[],fees:0}}
function credit171(c,k,n){c.items??={};c.items[k]=(c.items[k]||0)+n}
function refund171(w,o){let c=w.chars.find(c=>c.id===o.owner);check(c,'所有者なし');if(o.side==='sell')credit171(c,o.item,o.n);else c.gold=(c.gold||0)+o.n*o.price}
function sweep171(w){let m=market171(w);for(let o of m.orders.filter(o=>o.expires<=w.clock)){refund171(w,o);m.orders=m.orders.filter(x=>x!==o)}m.history=m.history.filter(x=>x.at>w.clock-30*DAY171)}
function post171(w,c,side,item,n,price){sweep171(w);let m=market171(w);check(['sell','buy'].includes(side)&&ITEMS171.includes(item),'注文不正');check(Number.isSafeInteger(n)&&n>=1&&n<=999&&Number.isSafeInteger(price)&&price>=1&&price<=100000000,'数量・価格不正');check(m.orders.filter(o=>o.account===c.account).length<30,'出品上限');let total=n*price;if(side==='sell'){check((c.items?.[item]||0)>=n,'素材不足');credit171(c,item,-n)}else{check((c.gold||0)>=total,'GOLD不足');c.gold-=total}m.orders.push({id:++m.seq,owner:c.id,account:c.account,side,item,n,price,expires:w.clock+7*DAY171})}
function cancel171(w,c,id){sweep171(w);let m=market171(w),o=m.orders.find(o=>o.id===id);check(o&&o.owner===c.id,'取消不可');refund171(w,o);m.orders=m.orders.filter(x=>x!==o)}
function fill171(w,c,id,n){sweep171(w);let m=market171(w),o=m.orders.find(o=>o.id===id);check(o&&o.account!==c.account,'自己取引不可');check(Number.isSafeInteger(n)&&n>0&&n<=o.n,'数量不正');let owner=w.chars.find(x=>x.id===o.owner);check(owner,'所有者なし');let total=n*o.price,fee=Math.floor(total*.05),buyer=o.side==='sell'?c:owner,seller=o.side==='sell'?owner:c;check((buyer.items?.[o.item]||0)+n<=(Object.hasOwn(SHOP170,o.item)?999:9999),'購入者所持上限');if(o.side==='sell'){check((c.gold||0)>=total,'GOLD不足');c.gold-=total}else{check((c.items?.[o.item]||0)>=n,'素材不足');credit171(c,o.item,-n)}credit171(buyer,o.item,n);seller.gold=(seller.gold||0)+total-fee;m.fees+=fee;o.n-=n;if(!o.n)m.orders=m.orders.filter(x=>x!==o);m.history.push({at:w.clock,item:o.item,n,price:o.price,fee,buyer:buyer.id,seller:seller.id})}

const LIFE172=['採掘','採取','伐採','釣り','鍛冶','工芸','裁縫','錬金術','料理'],RAW172=['鉱石','薬草','原木','魚'],REC172=[['精錬材',{鉱石:3}],['加工木材',{原木:3}],['繊維布',{薬草:3}],['HPポーション',{薬草:2}],['焼き魚',{魚:2,原木:1}]],GOODS172=[...RAW172,'精錬材','加工木材','繊維布','焼き魚'];
function life172(c,i){check(Number.isInteger(i)&&i>=0&&i<9,'技能不正');c.life172??=Array.from({length:9},()=>({lv:1,xp:0}));return c.life172[i]}
function rank172(l){return [1,15,30,45,60,75,90].filter(x=>x<=l).length}
function xp172(c,i,n){let s=life172(c,i);s.xp+=n;while(s.lv<100&&s.xp>=s.lv*10){s.xp-=s.lv*10;s.lv++}if(s.lv===100)s.xp=0}
function nodes172(f){if(FIELD_MAPS[f.id].hub||f.id==='mine')return [];return RAW172.map((item,i)=>({item,i,x:30+i*40,y:30+i*25})).filter(n=>f.valid(n.x,n.y))}
function gather172(w,c,f,i){let n=nodes172(f).find(n=>n.i===i);check(n&&Math.hypot(f.x-n.x,f.y-n.y)<=5,'資源地点へ接近してください');let s=life172(c,i),key=f.id+':'+i;w.nodes172??={};check((w.nodes172[key]??0)<=w.clock,'資源再生待ち');let count=rank172(s.lv);check((c.items?.[n.item]||0)+count<=9999,'所持上限');credit171(c,n.item,count);w.nodes172[key]=w.clock+60000;xp172(c,i,10);return count}
function craft172(c,i){check(i>=4&&i<9&&Number.isInteger(i),'技能不正');let [item,mat]=REC172[i-4];check(Object.entries(mat).every(([k,n])=>(c.items?.[k]||0)>=n),'素材不足');check((c.items?.[item]||0)<(Object.hasOwn(SHOP170,item)?999:9999),'所持上限');for(let [k,n] of Object.entries(mat))credit171(c,k,-n);credit171(c,item,1);xp172(c,i,20);return item}

const USE173={'HPポーション':['hp','maxHP'],'MPポーション':['mp','maxMP'],'SPポーション':['sp','maxSP']};
function use173(w,c,f,k){check(f.hp>0&&!f.cast162&&!f.motion,'使用不可');check((c.items?.[k]||0)>0,'所持数不足');c.use173??={};check((c.use173[k]??0)<=w.clock,'再使用待ち');if(k==='焼き魚'){check(!busy169(f),'非戦闘時のみ');c.food173=w.clock+1800000}else{let a=USE173[k];check(a,'使用対象外');let [v,m]=a,max=m?f[m]:100;check(Number.isFinite(max)&&f[v]<max,'回復不要');f[v]=Math.min(max,f[v]+Math.floor(max*.3))}c.items[k]--;c.use173[k]=w.clock+10000}

const TREES174=[['封呪','剣技','纏装剣'],['カルレイ流剣術','剣技','レイピア'],['地竜の加護','双剣技','祈りの剣'],['賢者の知恵','恋魔法','愛魔法'],['蒼神の加護','槍術','水槍'],['陽封呪','鞭','炎舞'],['ガンスミス','物理銃','魔装銃'],['狂戦士','斧','ハンマー'],['薬学','狩り','暗殺'],['パリパラ','暴走','守護']];
function tree174(c){let h=c.hero||0;if(c.tree174?.hero!==h)c.tree174={hero:h,lv:[0,0,0],skills:{},slots:Array(7).fill(null),normal:1};return c.tree174}
function catalog174(c){return TREES174[c.hero||0].flatMap((name,t)=>[1,20,61,81].map((need,j)=>({id:t*4+j,t,need,name:name+'・'+['単体技','範囲技','上位単体技','上位範囲技'][j],area:j%2===1,hits:j%2?3:6,mult:j%2?.7:1,cast:j%2?0:1,motion:j%2?.6:1.2,delay:j%2?0:.5,mp:j%2?8:12,ct:j>=2?5:0})))}
function treeCost174(l){return Math.ceil(l/20)}
function raise174(c,t){let s=tree174(c);check(Number.isInteger(t)&&t>=0&&t<3&&s.lv[t]<100,'ツリー上限');let l=s.lv[t]+1,n=treeCost174(l);check((c.items?.['スキルオーブ']||0)>=n,'オーブ不足');let blood=l===61||l===81;check(!blood||(c.items?.['エオスの血']||0)>0,'エオスの血不足');c.items['スキルオーブ']-=n;if(blood)c.items['エオスの血']--;s.lv[t]=l}
function learn174(c,id){let s=tree174(c),k=catalog174(c).find(x=>x.id===id);check(k&&s.lv[k.t]>=k.need,'未解放');let l=s.skills[id]||0;check(l<30,'強化上限');check((c.items?.['スキルオーブ']||0)>=1,'オーブ不足');c.items['スキルオーブ']--;s.skills[id]=l+1}
function slot174(c,i,id){let s=tree174(c);check(Number.isInteger(i)&&i>=0&&i<7&&(id===-1||s.skills[id]>0),'登録不可');s.slots[i]=id===-1?null:id}
function skill174(f,k){let c=profile161(f),s=tree174(c);if(k<2)return SK162[k];let id=k-2,a=catalog174(c).find(x=>x.id===id);return a&&s.skills[id]?{...a,mult:a.mult*(1+.02*(s.skills[id]-1))}:null}



// Map defaults preserve the old valid slots and 15-second interval until map-specific design is supplied.
function spawnConfig155(f){const types=MOB155[f.id];if(!types?.length)return null;const points=[],counts=Array(types.length).fill(0);for(let i=0;i<18;i++){const x=35+(i*47)%190,y=35+(i*71)%190;if(!f.valid(x,y))continue;points.push([x,y]);const j=f.id==='mine'?(i%6===0?1:0):(i===17&&types.length===5?4:i===16&&types.length>=4?3:i%Math.min(3,types.length));counts[j]++}return {points,counts,interval:15,...FIELD_MAPS[f.id].spawn};}
function newMob155(t,id,point,roll){const [x,y]=point;return {id,t,x,y,hx:x,hy:y,hp:mobSpec({t}).hp,state:'徘徊',phase:roll()*Math.PI*2};}
function spawn155(f){const cfg=spawnConfig155(f),out=[];if(!cfg?.points.length)return out;const roll=()=>e.roll();cfg.counts.forEach((n,i)=>{for(let j=0;j<n;j++)out.push(newMob155(MOB155[f.id][i],out.length,cfg.points[Math.floor(roll()*cfg.points.length)],roll))});f.nextMobId=out.length;f.nextSpawn=f.clock+cfg.interval;return out}
function refill155(f,roll){const cfg=spawnConfig155(f);if(!cfg?.points.length||!cfg.interval)return;if(f.nextSpawn==null)f.nextSpawn=f.clock+cfg.interval;if(f.clock+1e-7<f.nextSpawn)return;f.nextSpawn+=cfg.interval*Math.max(1,Math.floor((f.clock-f.nextSpawn)/cfg.interval)+1);const live=f.mobs.filter(m=>m.hp>0),types=MOB155[f.id];f.nextMobId??=Math.max(-1,...f.mobs.map(m=>m.id))+1;cfg.counts.forEach((n,i)=>{let count=live.filter(m=>m.t[0]===types[i][0]).length;for(;count<n;count++)live.push(newMob155(types[i],f.nextMobId++,cfg.points[Math.floor(roll()*cfg.points.length)],roll))});f.mobs.splice(0,f.mobs.length,...live)}
function recordMobHit(m,f,time,damage){m.damageHistory??=[];m.damageHistory.push({actor:f,time,damage});if(mobSpec(m).passive){m.attackers??=[];if(!m.attackers.includes(f))m.attackers.push(f);m.activated=true;}}
function selectMobTarget(m,actors,clock){const distance=a=>Math.hypot(a.x-m.x,a.y-m.y),eligible=actors.filter(a=>a.hp>0&&distance(a)<=64),spec=mobSpec(m);m.damageHistory=(m.damageHistory||[]).filter(h=>clock-h.time<=30);if(spec.passive&&!m.activated){m.victim=null;return}const hits=new Map();for(const h of m.damageHistory)if(eligible.includes(h.actor))hits.set(h.actor,Math.max(hits.get(h.actor)||0,h.damage));const max=Math.max(0,...hits.values());const valid=a=>(hits.get(a)||0)*3>=max&&(!spec.passive||m.attackers?.includes(a));const old=m.victim,holding=eligible.includes(old);if(old&&!holding){m.victim=null;m.approaching=false;}if(holding&&clock+1e-7<(m.nextTargetCheck??0))return;if(!holding&&m.state==='帰還'&&!spec.passive)return;const range=holding?64:mobDetect(m);const candidates=eligible.filter(a=>distance(a)<=range&&valid(a)).sort((a,b)=>distance(a)-distance(b));m.victim=candidates[0]||null;m.nextTargetCheck=clock+3;if(m.victim!==old)m.approaching=false;if(!m.victim){if(old)m.state='帰還';if(spec.passive&&!eligible.some(valid)){m.activated=false;m.attackers=[];}}}
function updateEnemy155(m,actors,valid,clock,dt,now,roll){if(m.hp<=0)return;updateStatus177(m,clock,m.t[1],roll);if(m.hp<=0)return;selectMobTarget(m,actors,clock);if(stopped177(m,clock))return;let tx=m.hx,ty=m.hy,speed=10;const a=m.victim;if(a){const d=Math.hypot(a.x-m.x,a.y-m.y);if(d>mobRange(m))m.approaching=true;if(m.approaching&&d<=7)m.approaching=false;if(!m.approaching){m.state='接近';return}m.state='追跡';tx=a.x;ty=a.y;speed=30;}else if(m.state==='帰還'){if(Math.hypot(m.x-tx,m.y-ty)<1){m.state='徘徊';if(['boss','elite','story'].includes(m.t[6]))m.hp=mobSpec(m).hp;}}else{m.state='徘徊';tx+=Math.cos(now/4000+m.phase)*10;ty+=Math.sin(now/4000+m.phase)*10;}const dx=tx-m.x,dy=ty-m.y,n=Math.hypot(dx,dy);if(n<.05)return;const step=Math.min(n,dt*speed);if(valid(m.x+dx/n*step,m.y))m.x+=dx/n*step;if(valid(m.x,m.y+dy/n*step))m.y+=dy/n*step;}
function tick155(f,dt,now,roll=worldCombatRoll){for(const m of f.mobs)updateEnemy155(m,[f],(x,y)=>f.valid(x,y),now/1000,dt,now,roll)}

function xpNeed157(l){return l>=210?0:(100*l+10*l*l+l*l*l)*(l>=200?10:1)}
function reward157(c,m,roll,share=1,loot=true){let lv=m.t[1],xp=Math.max(1,Math.floor((10+lv*3)*Math.min(1,Math.max(.05,1-Math.max(0,c.level-lv-15)*.025)))),gold=Math.floor((10+2*lv+lv*lv)*(.8+.4*roll()));xp=Math.floor(xp*share);gold=loot?gold:0;c.xp=(c.xp||0)+xp;c.gold=(c.gold||0)+gold;c.items=c.items||{};let item=null;if(m.t[0]==='宝石スライム'&&roll()<.01)item=['穿晶石','斬晶石','魔晶石','聖晶石'][Math.floor(roll()*4)];else if(m.t[0]!=='ガーディアン'&&roll()<.15)item=m.t[0]+'の素材';if(!loot)item=null;if(item)c.items[item]=(c.items[item]||0)+1;if(loot){let rare=field167(c,m,roll);if(rare)item=rare;let eq=drop176(c,m,roll);if(eq)item=eq}let before=c.level;while(c.level<210&&c.xp>=xpNeed157(c.level)){c.xp-=xpNeed157(c.level);c.level++}if(c.level===210)c.xp=0;return {xp,gold,item,levels:c.level-before}}

function cpu158(f){let live=f.mobs.filter(m=>m.hp>0),dist=m=>Math.hypot(m.x-f.x,m.y-f.y),near=live.filter(m=>Math.abs(m.x-f.x)<=16.5&&Math.abs(m.y-f.y)<=16.5),chasing=live.filter(m=>m.victim===f&&['追跡','接近'].includes(m.state));if(f.hp<=0){f.aiState='戦闘不能';return [0,0]}if(f.motion||f.cast162){f.aiState='攻撃中';return [0,0]}if(near.length>=3||(near.length&&f.hp<f.maxHP*.5)||(near.length&&chasing.length>=2&&f.clock-(f.aiSince||0)>8)){f.aiState='範囲攻撃';if(!attack156(f,true))request162(f,-1);return [0,0]}let candidates=live.filter(m=>!chasing.includes(m)&&m.t[0]!=='ガーディアン').sort((a,b)=>dist(a)-dist(b));let t=candidates[0];if(t&&chasing.length<3){f.aiState='集敵';if(!chasing.length)f.aiSince=f.clock;return [t.x-f.x,t.y-f.y]}if(near.length){f.aiState='範囲攻撃';if(!attack156(f,true)){if(dist(near[0])>playerRange(f))return [near[0].x-f.x,near[0].y-f.y];request162(f,-1)}return [0,0]}t=chasing.sort((a,b)=>dist(a)-dist(b))[0];if(t){f.aiState='敵を誘導';return [t.x-f.x,t.y-f.y]}f.aiState='再出現待ち';return [0,0]}
function steer158(f,d){let n=Math.hypot(...d);if(n<.05)return [0,0];let a=Math.atan2(d[1],d[0]);for(let off of [0,.785,-.785,1.57,-1.57,2.35,-2.35,3.14]){let x=Math.cos(a+off),y=Math.sin(a+off);if(f.valid(f.x+x*2,f.y+y*2))return [x*10,y*10]}return [0,0]}

function session185(p,t){let i=Number(p.account.split('-').pop())-1;return p.name.endsWith('-1')&&((Math.floor(t/1000)+i*37)%3600)<2400}
function zone185(p){let prefix=p.map184?.startsWith('R')?'R':'K';let i=0;while(i<14&&LEVEL168[i+1]<=p.level)i++;return prefix+String(i+1).padStart(2,'0')}


function ai160(c){if(!c.party)return cpu158(c);let tank=c.party[0];if(c.hp<=0||c.motion)return [0,0];if(c.role==='タンク')return cpu158(c);let d=[tank.x-c.x,tank.y-c.y],n=Math.hypot(...d);if(c.role==='ヒーラー'){let t=c.party.filter(x=>x.hp>0&&x.hp<x.maxHP*.7&&Math.hypot(x.x-c.x,x.y-c.y)<=16.5).sort((a,b)=>a.hp/a.maxHP-b.hp/b.maxHP)[0];if(t&&c.clock>=c.ready&&c.mp>=10){c.mp-=10;let amount=Math.min(c.power.g.damageCap,Math.max(1,Math.floor(c.power.holy*3*c.power.g.damage*(1+.02*c.power.g.b[15]))),t.maxHP-t.hp);t.hp+=amount;c.ready=c.clock+1.5;c.aiState='回復 '+t.label;c.fx.push({x:t.x,y:t.y,text:'+'+amount,until:c.clock+.8});return [0,0]}}if(n>6){c.aiState='タンク追従';return d}if(c.role==='DPS'&&c.mobs.some(m=>m.hp>0&&m.victim===tank&&Math.abs(m.x-c.x)<=16.5&&Math.abs(m.y-c.y)<=16.5)){c.aiState='PT範囲攻撃';attack156(c,true);return [0,0]}c.aiState='PT待機';return [0,0]}

const COMMON163=['オーバーパワー','オーバーガード','オーバークロック','オーバーダメージ','フォーカス','エクステンド','オーバーロード','グロース'];
function buffs163(c){let v=c.common||[],ext=Math.max(0,Math.min(5,Math.floor(Number(v[5])||0))),lv=i=>{let n=Math.max(0,Math.min(i===6?10:5,Math.floor(Number(v[i])||0)));return n&&i!==5&&i!==6?n+ext:n},g=c.seal&&c.level>=190?1+ext:0,bonus=i=>lv(i)?10+4*lv(i):0;return {atk:bonus(0),def:bonus(1),motion:bonus(2),critDamage:bonus(3),crit:10*lv(4)+(g?20+10*g:0),stat:g?20+10*g:0,move:g?20:0,out:g?10+3*g:0,cut:g?10+3*g:0,blessingCap:10+lv(6),growth:g}}
function frame163(a,b){return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,(a[k]||0)+(b[k]||0)]))}

const BLESS164=['超越','生命','魔力','活力','穿撃','斬撃','魔導','神聖','鉄壁','魔壁','精密','疾風','会心','俊敏','不滅','慈愛','神速','必殺','幸運'];
function growth164(c){let l=c.level||1,t=Math.min(Math.max(0,Math.floor(Number(c.trans)||0)),l>=210?3:l>=200?2:l>=150?1:0),a=t===3?Math.max(0,Math.min(100,Math.floor(Number(c.alv)||0))):0,cap=buffs163(c).blessingCap,left=a*2,b=BLESS164.map((_,i)=>{let n=Math.min(left,cap,Math.max(0,Math.floor(Number(c.bless?.[i])||0)));left-=n;return n});return {t,a,b,left,damageCap:[9999,15000,100000,150000][t]+3500*a,defCap:8000+40*a,statCap:1200+8*a,resource:[1,1.2,2,2.5][t],damage:1+([0,20,100,150][t]+5*b[0])/100}}

const SLOTS165=['武器','サブ','兜','鎧','手','背中','足','指輪','レガリア','アーティファクト'];
function regalia180(c){let n=Math.max(0,Math.min(12,c.story178?.cleared||0)),x=c.gear?.[8],on=!x||active175(x);return {chapter:n,bonus:on?3*Math.min(n,10)+10*Math.max(0,n-10):0,hit:on&&n>=3?8:0,pierce:on&&n>=6,hard:on&&n>=8?2:1,element:on&&n>=10?30:0,hp:on&&n>=11?15000:0,stat:on&&n>=12?10:0}}
function defense180(c,d,roll){return regalia180(c).pierce&&roll()<.1?Math.floor(d/2):d}

function gear165(c,a,b){let l=c.level||1,t=EQ_LEVELS.filter(x=>x<=l).pop(),sum=Array(6).fill(0),extra=Array(6).fill(0),stat=Array(7).fill(0),hit=0,eva=0,crit=0,agi=0,ring=0,out=0,cut=0;for(let i=1;i<10;i++){let x=c.gear?.[i];if(!x||x.l>l||x.l<1||!active175(x))continue;let n=x.l,coef=[[0,0],[.25,.1],[0,.375],[0,.55],[0,.1],[.25,.1],[0,.1],[0,0],[.125,.1],[.25,.1]][i];if(x.bonus){for(let j=0;j<6;j++)sum[j]+=x.bonus[j]||0}if(x.hit)hit+=x.hit;if(x.weak){sum[4]+=Math.floor(n*.08);sum[5]+=Math.floor(n*.08);continue}if(x.bonus||x.chef||x.hit||x.move)continue;if(i!==7&&i!==8){sum[a]+=Math.floor(n*coef[0]);sum[b]+=Math.floor(n*coef[0]);sum[4]+=Math.floor(n*coef[1]);sum[5]+=Math.floor(n*coef[1]);}if(i===7&&l>=50&&n>=50){stat[a]+=20;stat[b]+=5;ring=Math.max(0,Math.min(30,Number(x.ring)||0))}if([1,4].includes(i))hit+=Math.floor(n*.2);if([3,6].includes(i))eva+=Math.floor(n*.2);if([2,5,9].includes(i)){hit+=Math.floor(n*.05);eva+=Math.floor(n*.05)}if([4].includes(i))crit+=Math.floor(n*.025);if([3,4,6,9].includes(i))agi+=Math.floor(n*.05);if(i===9&&n>=165){out+=Math.max(0,Math.min(10,Number(x.out)||0));cut+=Math.max(0,Math.min(10,Number(x.cut)||0))}}let r=regalia180(c);sum=sum.map(v=>v+r.bonus);hit+=r.bonus;eva+=r.bonus;crit+=r.bonus;agi+=r.bonus;return {sum,extra,stat,hit,eva,crit,agi,ring,out,cut,move:r.bonus}}
function seal165(c){return Array.from({length:7},(_,i)=>c.seal&&c.level>=190?Math.max(0,Math.min(300,Math.floor(Number(c.sealStats?.[i])||0))):0)}

const REC166={105:[52,{A:2,B:2}],125:[64,{A:4,B:4}],145:[75,{A:7,B:7}],165:[90,{A:10,B:10,C:1}],190:[165,{D:10,E:2}],200:[190,{F:10,G:6,H:4}],210:[200,{I:10,J:5,K:5}]};
function bag166(c){return c.equipment166||(c.equipment166=[])}
function new166(c,l,type){let b=bag166(c);if(b.length>=100)throw Error('装備欄満杯');let base=eqWeapon(l,type),id=(c.eqSeq166||0)+1;c.eqSeq166=id;let x={id,l,type,base,extra:Array(6).fill(0),normal:0,durability:100};b.push(x);return x}
function synth166(c,id,l,hat,flowers,roll){let r=REC166[l],b=bag166(c),x=b.find(v=>v.id===id);if(!r||!x||x.l!==r[0]||c.level<l)throw Error('合成条件不一致');if(!Number.isInteger(flowers)||flowers<0||flowers>500)throw Error('月見草数不正');let items=c.items||{},req={...r[1]};if(l<190&&flowers)req['月見草']=flowers;for(let [k,n] of Object.entries(req))if((items[k]||0)<n)throw Error('素材不足 '+k);let nextBase=eqWeapon(l,x.type);let ok=l>=190||roll()<Math.min(1,.5+(hat?.1:0)+flowers*.001);for(let [k,n] of Object.entries(req))items[k]-=ok||k==='月見草'?n:Math.floor(n/2);if(!ok)return false;let i=b.indexOf(x),next={id:(c.eqSeq166||0)+1,l,type:x.type,base:nextBase,extra:Array(6).fill(0),normal:0,durability:100};c.eqSeq166=next.id;b[i]=next;if(c.equipped166===id){c.equipped166=next.id;c.weapon=next}return true}

const RESOURCE181=[
[[650,100,100],[110,6,4]],[[600,100,110],[105,6,5]],[[550,120,120],[95,8,5]],[[400,220,90],[75,16,3]],[[650,100,110],[110,6,5]],[[450,180,110],[85,12,5]],[[550,130,110],[95,9,5]],[[800,80,100],[130,5,4]],[[450,100,150],[85,6,7]],[[450,200,100],[85,14,4]]];
function resource181(c){let l=Math.max(1,Math.min(210,c.level||1)),h=c.hero||0,j=c.style||0,p=c.alloc||Array(7).fill(0);try{stats(l,h,j,p)}catch{p=Array(7).fill(0)}let [base,growth]=RESOURCE181[h]||RESOURCE181[0];let natural=growth.map(v=>Math.floor(v*(l-1))),manual=[50*p[4],10*p[2]+15*p[3],5*p[6]];return {base,natural,manual,total:base.map((v,i)=>v+natural[i]+manual[i])}}
function syncSP181(f,max,full){let old=f.maxSP||100;f.sp=full?max:Math.max(0,Math.min(max,(f.sp??old)*max/old));f.maxSP=max}

function power161(c){equipped175(c);let l=c.level||1,h=c.hero||0,j=c.style||0,s;try{s=stats(l,h,j,c.alloc||Array(7).fill(0)).base}catch{s=stats(l,h,j,Array(7).fill(0)).base}let buff=buffs163(c),g=growth164(c),z=g.b;let indices=[0,1,2,3].sort((a,b)=>HEROES[h][2][j][b]-HEROES[h][2][j][a]),[a,b]=indices,dual=HEROES[h][2][j][a]===.8;let gear=gear165(c,a,b),seal=seal165(c),reg=regalia180(c),res=resource181(c).total;s=s.map((x,i)=>Math.min(g.statCap,Math.floor((x+gear.stat[i]+seal[i])*(100+buff.stat+reg.stat)/100)));let tier=EQ_LEVELS.filter(x=>x<=l).pop(),base=Array(6).fill(0),extra=Array(6).fill(0);if(c.weapon&&c.weapon.l<=l){base=active175(c.weapon)?c.weapon.base:Array(6).fill(0);extra=active175(c.weapon)?c.weapon.extra:Array(6).fill(0)}base=base.map((v,i)=>v+5*z[i+4]+gear.sum[i]);let pd=4*s[4]+Math.floor(6*(base[4]+extra[4])*(1+buff.def/100)),md=4*s[3]+Math.floor(6*(base[5]+extra[5])*(1+buff.def/100));return {buff,g,gear,mnd:s[3],dex:s[5],attackType:attackKind(a,b,dual),atk:eqAttack(s,base,extra,a,b,dual,1+buff.atk/100),holy:eqAttack(s,base,extra,3,2,false,1+buff.atk/100),pd,md,hit:Math.floor((s[5]+(c.weapon&&c.weapon.l<=l&&active175(c.weapon)?Math.floor(c.weapon.l*.05):0)+2*z[10]+gear.hit)*(1+reg.hit/100)),element:reg.element,elements:playerElements(c,reg.element),eva:s[6]+(c.weapon&&c.weapon.l<=l&&active175(c.weapon)?Math.floor(c.weapon.l*.05):0)+2*z[11]+gear.eva,agi:s[6],crit:(c.weapon&&c.weapon.l<=l&&active175(c.weapon)?Math.floor(c.weapon.l*.025):0)+buff.crit+z[12]+gear.crit,hp:Math.floor(res[0]*g.resource*(1+.03*z[1]))+reg.hp,mp:Math.floor(res[1]*g.resource*(1+.03*z[2])),sp:Math.floor(res[2]*g.resource*(1+.03*z[3])),tier}}
function sync161(f,full=false){let p=power161(profile161(f)),old=f.maxHP||p.hp;f.power=p;f.moveStat=20+p.buff.move+p.gear.move+(profile161(f).gear?.[6]?.move&&active175(profile161(f).gear[6])?profile161(f).gear[6].move:0);f.maxHP=p.hp;f.hp=full?p.hp:Math.min(p.hp,(f.hp<=0?0:Math.max(0,f.hp+p.hp-old)));f.maxMP=p.mp;f.mp=full?p.mp:Math.min(p.mp,f.mp??p.mp);syncSP181(f,p.sp,full)}
function mob161(m){const l=m.t[1],s=STAT.map(()=>l),v=mobSpec(m),dual=v.attack==='HACK+INT',a=dual?1:v.attack==='INT'?2:0,b=dual?2:v.attack==='INT'?3:1;const [pd,md]=eqDefense(s,v.base,v.extra);return {stats:s,atk:eqAttack(s,v.base,v.extra,a,b,dual),pd,md,def:pd,hit:l+v.hit,eva:l+v.eva,agi:l,mnd:l,dex:l,crit:v.crit,attackType:attackKind(a,b,dual),element:'無',elements:v.elements,damageCut:v.damageCut}}
function chance161(h,e){return Math.max(15,Math.min(100,85+h-1.2*e))}
function crit161(c,a,b){return Math.max(0,Math.min(100,c*2*a/Math.max(1,a+b)))}
function worldCombatRoll(){return e.roll()}
function incoming161(f,m,roll=worldCombatRoll,skill=MONSTER_NORMAL_SKILL){if(m.t[0]==='ガーディアン')return 50000;const p=f.power,q=mob161(m);if(roll()*100>=chance161(q.hit,p.eva))return 0;const def=attackDefense(q.attackType,p.pd,p.md);let d=Math.floor(Math.max(0,q.atk-Math.min(p.g.defCap,def))*skill.mult*(1-eqCut(def)/100));return roll()*100<crit161(q.crit,q.agi,p.agi)?Math.floor(d*skill.critMult):d}

const HERO177=['竜封呪','剣気','双星','恋魔法','静流・激流','陽封呪','弾種切替','怒り','薬学','パリパラ'];
function state177(f){return f.hero177??={gauge:0,mode:0,until:0}}
function activate177(f){let s=state177(f),i=profile161(f).hero||0;if(f.hp<=0||f.motion||f.cast162)return false;if([4,6].includes(i)){s.mode=(s.mode+1)%(i===4?2:4);return true}if(s.gauge<60)return false;s.gauge-=60;s.until=f.clock+10;return true}
function bonus177(f){let s=state177(f),i=profile161(f).hero||0;return i===4?(s.mode?1.1:1.05):i===6?[1,.8,1.1,1.05][s.mode]:s.until>f.clock?1.15:1}
function status177(target,k,now,duration,options={}){if(target.t&&mobSpec(target).immune.includes(k))return false;const roll=options.roll??worldCombatRoll;if(roll()*100>=(options.chance??100)+(options.boost??0))return false;target.status177??={};target.status177[k]=Math.max(target.status177[k]||0,now+duration);target.resist177??={};target.resist177[k]={at:now+(target.t?1.2:.1)};if(options.damage>0){target.hp=Math.max(0,target.hp-options.damage);target.dot177??={};target.dot177[k]={damage:options.damage,interval:options.interval??Infinity,next:now+(options.interval??Infinity)};}return true}
function updateStatus177(target,now,mnd,roll=worldCombatRoll){for(const k of Object.keys(target.status177||{})){const clear=()=>{delete target.status177[k];if(target.resist177)delete target.resist177[k];if(target.dot177)delete target.dot177[k];};if(target.status177[k]<=now){clear();continue;}const resist=target.resist177?.[k];if(resist&&now+1e-7>=resist.at){delete target.resist177[k];if(roll()*100<mnd/3){clear();continue;}}const dot=target.dot177?.[k];if(dot&&now+1e-7>=dot.next){target.hp=Math.max(0,target.hp-dot.damage);dot.next+=dot.interval;}}}
function stopped177(m,now){return ['stun','freeze','sleep','paralysis'].some(k=>(m.status177?.[k]||0)>now)}
function hit177(f,m,a,d,roll=worldCombatRoll){if(d<=0)return;let s=state177(f);s.gauge=Math.min(100,s.gauge+5);if(a.k>=2&&s.until>f.clock&&!a.proc177?.has(m)){(a.proc177??=new Set()).add(m);status177(m,'stun',f.clock,2,{chance:20,boost:f.power.dex/3,roll})}}

const CH178=[10,20,35,50,65,80,95,110,130,150,170,190];
function story178(c){return c.story178??={cleared:0,stage:0,kills:0}}
function accept178(c){let s=story178(c);check(s.cleared<12&&s.stage===0&&c.level>=CH178[s.cleared],'受注条件未達');s.stage=1;s.kills=0}
function progress178(c,m){let s=story178(c);if(s.stage===1&&m.t[1]>=CH178[s.cleared]&&m.t[0]!=='ガーディアン'){s.kills=Math.min(3,s.kills+1);if(s.kills===3)s.stage=2}}

const BOSS179=[12,23,38,54,70,85,100,115,135,155,175,195];
function finish179(c,m){let s=story178(c);check(m.chapter179===s.cleared+1&&m.stage179===s.stage,'進行不一致');if(s.stage===2)s.stage=3;else if(s.stage===3){s.cleared++;s.stage=0;s.kills=0;c.gear??=Array(10).fill(null);c.gear[8]??=init175({l:1,name:'レガリア'})}else throw Error('進行不正')}

function roles183(n){return n===8?['DPS','タンク','ヒーラー','DPS','タンク','ヒーラー','DPS','DPS']:n===4?['DPS','タンク','ヒーラー','DPS']:['DPS']}

const DUN182=['venator','sky_castle','boss190','boss200','boss210','awakening_raid'];
function eligible182(engine,c,k,d){check(DUN182.includes(k)&&['N','H'].includes(d),'未実装のコンテンツ');check(c.level>=CONTENTS[k][0]&&(k!=='awakening_raid'||c.awakened||(c.trans===3&&c.alv>0)),'未解放');check(engine.remaining(c,k,d)>0,'週間上限')}
function mobs182(k,d){let l=CONTENTS[k][0],hp=stats168(l)[0],factor=d==='H'?1.5:1;return [[35,20,.5],[65,35,.5],[90,65,2]].map(([x,y,m],i)=>{let t=[CONTENTS[k][1]+(i===2?' ボス':' 守衛'),l,Math.floor(hp*m*factor),20,180,5,i===2?'boss':'normal'];return {id:i,t,x,y,hx:x,hy:y,hp:t[2],state:'徘徊',phase:i, dungeon182:true}})}
function finish182(engine,c,run,mobs){if(run.cleared||run.owner!==c.id||!mobs.length||mobs.some(m=>m.hp!==0))return null;eligible182(engine,c,run.k,run.d);let out=clear167(engine,c,run.k,run.d);run.cleared=true;return out}


function reset156(f){f.hero177=null;f.hp=f.maxHP=650;f.clock=0;f.lastFight169=-100;f.ready=0;f.motion=null;f.deadAt=null;f.kills=0;f.fx=[];f.log='戦闘待機';f.cast162=null;f.queue162=null;f.combo162=false;f.last162=null;f.cd162={};sync161(f,true);}
function hit156(atk,def,mult,hit,crit,roll=Math.random,critMult=1.5,cap=9999){if(roll()*100>=hit)return 0;let d=Math.floor(Math.max(0,atk-def)*mult);if(roll()*100<crit)d=Math.floor(d*critMult);return Math.min(cap,Math.max(1,d))}
const SK162=[{name:'単体攻撃',area:false,hits:6,mult:1,cast:1,motion:1.2,delay:.5,mp:12,ct:0},{name:'範囲攻撃',area:true,hits:3,mult:.7,cast:0,motion:.6,delay:0,mp:8,ct:0}];
function request162(f,k){if(f.hp<=0||stopped177(f,f.clock))return false;let s=k<0?{name:'通常攻撃',area:false,hits:1,mult:1,cast:0,motion:.8,delay:.5,mp:0,ct:0}:skill174(f,k);if(!s)return false;if(f.motion||f.cast162){f.queue162=k;return false}let combo=f.last162!=null&&f.clock<f.ready&&(f.last162<0||k<0)&&f.ready-f.clock>=.1;if(f.clock<f.ready&&!combo){f.queue162=k;return false}if(f.mp<s.mp||f.clock<(f.cd162[k]||0))return false;let targets=f.mobs.filter(m=>m.hp>0&&(s.area?Math.hypot(m.x-f.x,m.y-f.y)<=playerRange(f,k)&&Math.abs(m.x-f.x)<=16.5&&Math.abs(m.y-f.y)<=16.5:Math.hypot(m.x-f.x,m.y-f.y)<=playerRange(f,k))).sort((a,b)=>Math.hypot(a.x-f.x,a.y-f.y)-Math.hypot(b.x-f.x,b.y-f.y));if(!targets.length)return false;f.mp-=s.mp;f.target=null;f.combo162=combo;f.cast162={k,s,targets:s.area?targets:targets.slice(0,1),until:f.clock+.1+s.cast,damage:0};return true}
function phase162(f){if(f.hp<=0){f.cast162=null;f.queue162=null;f.combo162=false;return}if(f.cast162&&f.clock>=f.cast162.until){let a=f.cast162;f.cast162=null;f.motion={k:a.k,until:f.clock+Math.max(.2,a.s.motion*(a.k<0?1:1-(f.power.buff.motion+f.power.g.b[16])/100)*(f.combo162?.5:1)),area:a.s.area,element:a.s.element??'無',targets:a.targets,hits:a.s.hits,mult:a.s.mult*(f.combo162?1.1:1)};f.ready=f.motion.until+a.s.delay;f.last162=a.k;f.cd162[a.k]=f.clock+a.s.ct}if(!f.motion&&!f.cast162&&f.clock>=f.ready)f.combo162=false;if(!f.motion&&!f.cast162&&f.queue162!=null){let k=f.queue162;f.queue162=null;request162(f,k)}}

function attack156(f,area){return request162(f,area?1:-1)}
function combat156(f, dt, battle) {
  const roll = battle?.roll ?? worldCombatRoll;
  const defeated = battle?.onDefeat ?? fieldReward157;
  const time = battle?.time ?? e.s.clock;
  f.clock += dt;
  const beforeStatus=f.hp;
  updateStatus177(f,f.clock,f.power.mnd??0,roll);
  if(beforeStatus>0&&f.hp===0){f.deadAt=f.clock;f.motion=null;}
  if(!stopped177(f,f.clock))phase162(f);
  f.fx = f.fx.filter(x => x.until > f.clock);
  if (f.hp <= 0) {
    if (f.clock - f.deadAt >= 30) return169(f);
    return;
  }

  if (!stopped177(f,f.clock) && f.motion && f.clock >= f.motion.until) {
    const attack = f.motion;
    const c = profile161(f);
    const p = f.power;
    f.motion = null;
    f.lastFight169 = f.clock;
    for (const m of attack.targets) {
      if (m.hp <= 0) continue;
      const q = mob161(m);
      let skillDamage=0;
      for (let i = 0; i < attack.hits && m.hp > 0; i++) {
        const mult = attack.mult * bonus177(f) * (1+(p.buff.out+p.gear.out+((c.food173||0)>time?5:0))/100)
          * p.g.damage * (1+p.gear.ring/100) * elementMultiplier(p.elements,q.elements,attack.element??'無');
        const cappedDamage = hit156(p.atk,defense180(c,attackDefense(p.attackType,q.pd,q.md),roll),mult,chance161(p.hit,q.eva),
          crit161(p.crit,p.agi,q.agi),roll,1.5*(1+(p.buff.critDamage+3*p.g.b[17])/100),p.g.damageCap);
        const damage = mobDamageAfterCap(cappedDamage,m);
        hit177(f,m,attack,damage,roll);
        skillDamage+=damage;
        if (damage > 0) wear175(c,c.weapon,m.t[1],q.def);
        m.hp = Math.max(0,m.hp-damage);
        battle?.onDamage?.('out',damage);
        f.fx.push({x:m.x,y:m.y,text:damage?String(damage):'MISS',until:f.clock+.8});
        if (m.hp === 0) {
          m.respawn = Infinity;
          f.kills++;
          f.log = m.t[0] + ' 討伐';
          defeated(f,m);
        }
      }
      if(m.hp>0)recordMobHit(m,f,f.clock,skillDamage);
    }
  }

  for (const m of f.mobs) {
    if (m.hp <= 0 || stopped177(m,f.clock) || m.victim !== f || m.state !== '接近'
      || Math.hypot(f.x-m.x,f.y-m.y)>mobRange(m) || f.clock+1e-7<(m.next||0)) continue;
    const skill=MONSTER_NORMAL_SKILL;
    m.next = f.clock+skill.ct;
    f.lastFight169 = f.clock;
    const damage = Math.floor(incoming161(f,m,roll,skill)*(1-(f.power.buff.cut+f.power.g.b[14]+f.power.gear.cut)/100)
      *(f.combo162?.85:1));
    if (f.cast162) {
      f.cast162.damage += damage;
      if (f.cast162.damage >= f.maxHP*.15) {
        f.cast162 = null;
        f.queue162 = null;
        f.combo162 = false;
        f.last162 = null;
        f.log = '詠唱中断';
      }
    }
    if (damage > 0) {
      const c = profile161(f);
      for (const i of [1,3]) wear175(c,c.gear?.[i],m.t[1],mob161(m).atk);
    }
    f.hp = Math.max(0,f.hp-damage);
    battle?.onDamage?.('in',damage);
    f.fx.push({x:f.x,y:f.y,text:'-'+damage,until:f.clock+.8});
    if (f.hp === 0) {
      f.deadAt = f.clock;
      f.motion = null;
      f.target = null;
      f.log = '戦闘不能：30秒後帰還';
      break;
    }
  }
}


