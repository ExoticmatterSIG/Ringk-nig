import {simulate} from '../src/fight.js';
import {STYLES} from '../src/data.js';
const mk=(v,style)=>{const s={};for(const k of ['pow','spd','sta','chin','def','ref','iq','heart'])s[k]=v+(STYLES[style].bonus[k]||0);return {name:'x',style,stats:s};};
function run(va,vb,sa,sb,n=200,rounds=10,rt=60){
  const r={a:0,b:0,d:0,ko:0,tko:0,dec:0,rsum:0,kd:0}; const t0=Date.now();
  for(let i=0;i<n;i++){const res=simulate({a:mk(va,sa),b:mk(vb,sb),rounds,roundTime:rt,cutmanA:0.6,cutmanB:0.6}); r[res.note]=(r[res.note]||0)+1;
    if(res.winner==='a')r.a++;else if(res.winner==='b')r.b++;else r.d++;
    if(res.method==='KO')r.ko++;else if(res.method==='TKO')r.tko++;else r.dec++; r.rsum+=res.round; r.kd+=res.a.kdTotal+res.b.kdTotal;}
  console.log(va,vb,sa,sb,JSON.stringify(r),'avgRound',(r.rsum/n).toFixed(1),'ms/fight',((Date.now()-t0)/n).toFixed(1));
}
run(50,50,'allround','allround');
run(60,50,'allround','allround');
run(70,50,'allround','allround');
run(50,50,'slugger','outboxer');
run(50,50,'swarmer','counter');
run(40,80,'allround','allround');
