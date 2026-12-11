const HUB169=[['カンクルー','レイレイ大神殿','ルシス','ラムルル'],['帝都ラーグ','北方要塞都市','極寒山脈鉱山都市','極北調査拠点']];
const LINKS169={};function link169(a,b){(LINKS169[a]??=[]).push(b);(LINKS169[b]??=[]).push(a)}
for(let j=0;j<2;j++){let p=j?'R':'K';for(let i=1;i<=15;i++){let id=p+String(i).padStart(2,'0');if(i<15)link169(id,p+String(i+1).padStart(2,'0'))}for(let i=0;i<4;i++){let id=p+'H'+(i+1);FIELD_MAPS[id]={name:HUB169[j][i],lv:1,size:256,walls:[],hub:true};terrain153[id]={ground:['#aaa49a','#b8b1a6','#99958c','#b0aba1'],detail:['#d5cec0','#77746c','#c2b9aa'],road:'#d1c4ae'};MOB155[id]=[];link169(id,p+String([1,6,10,13][i]).padStart(2,'0'))}}
link169('KH4','RH1');link169('KH3','mine');
function busy169(f){return f.hp<=0||!!f.motion||!!f.cast162||(f.clock-(f.lastFight169??-100)<10)||f.mobs.some(m=>m.hp>0&&m.victim===f&&['追跡','接近'].includes(m.state))}
function visit169(c,id){if(c&&FIELD_MAPS[id].hub){c.visited169??=[];if(!c.visited169.includes(id))c.visited169.push(id);c.home169=id}}
function canTravel169(f,c,id){if(!FIELD_MAPS[id]||busy169(f))return false;return (LINKS169[f.id]||[]).includes(id)||(FIELD_MAPS[id].hub&&c?.visited169?.includes(id))}
function return169(f){let c=e.s.chars.find(c=>c.id===f.charId),id=c?.home169||(f.id.startsWith('R')?'RH1':'KH1');f.enter(id,c?.level||1);f.mobs=[];f.cpus=[];f.party=null;visit169(c,id);reset156(f);f.log='拠点へ帰還'}
