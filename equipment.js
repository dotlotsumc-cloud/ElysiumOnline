const EQ_SLOTS=['武器','サブ','兜','鎧','手','背中','足','指輪','レガリア','アーティファクト'];
const EQ_LEVELS=[1,6,12,20,28,40,52,64,75,90,105,125,145,165,190,200,210];
const EQ_WEAPONS={'刀':[1,0],'双剣':[1,0],'鞭':[1,0],'斧':[1,0],'細剣':[0,1],'槍':[0,1],'物理銃':[0,1],'短剣':[0,1],'魔杖':[2,3],'聖杖':[3,2],'扇':[3,2],'ハンマー':[3,2],'長剣':[0,1,true],'短刀':[0,1,true],'魔剣':[1,2,true],'儀礼剣':[1,3,true],'魔装銃':[0,2,true]};
function eqWeapon(l,type){if(!EQ_LEVELS.includes(l)||!EQ_WEAPONS[type])throw Error('装備不正');let [a,b,dual]=EQ_WEAPONS[type],v=Array(6).fill(0);v[a]=Math.floor(l*(dual?125/210:.8));v[b]=Math.floor(l*(dual?125/210:.2));v[4]=v[5]=Math.floor(l*.1);return v}
function eqChance(n){if(!Number.isInteger(n)||n<0)throw Error('回数不正');return Math.max(.005,.32/4**n)}
function eqEnchant(item,i,amount,cap,blessed,roll){if(![4,8,10,12,15,16,20].includes(amount)||!Number.isInteger(i)||i<0||i>5||item.base[i]<=0||item.extra[i]>=cap||roll<0||roll>=1)throw Error('強化条件不正');if(!blessed&&roll>=eqChance(item.normal))return false;item.extra[i]=Math.min(cap,item.extra[i]+amount);if(!blessed)item.normal++;return true}
function eqAttack(s,b,e,a,c,dual,k=1){return dual?4*(s[a]+s[c])+Math.floor((8*(b[a]+b[c])+14*(e[a]+e[c]))*k):5*s[a]+2*s[c]+Math.floor((10*b[a]+5*b[c]+15*e[a]+10*e[c])*k)}
function eqDefense(s,b,e){return [4*s[4]+6*(b[4]+e[4]),4*s[3]+6*(b[5]+e[5])]}
function eqCut(d){return Math.min(90,Math.floor(d/25)*.1)}
function eqTests(){return [['武器210',eqWeapon(210,'刀')[1]===168],['複合210',eqWeapon(210,'長剣')[0]===125],['確率下限',eqChance(5)===.005],['防御軽減上限',eqCut(22500)===90],['強化上限',(()=>{let i={base:[1,0,0,0,0,0],extra:[0,0,0,0,0,0],normal:0};return eqEnchant(i,0,20,12,true,0)&&i.extra[0]===12&&i.normal===0})()]].map(([n,v])=>(v?'PASS ':'FAIL ')+n)}
