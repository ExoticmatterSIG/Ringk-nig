import {Fight} from '../src/fight.js';
const mk=(v,style)=>({name:'x',style,stats:{pow:v,spd:v,sta:v,chin:v,def:v,ref:v,iq:v,heart:v}});
const f=new Fight({a:mk(50,process.argv[2]),b:mk(50,process.argv[3]),rounds:10,roundTime:60,human:false});
f.start(); const hits={a:{},b:{}}; let dist=[];
for(let i=0;i<60*30*12 && f.state!=='over';i++){
  if(f.state==='break'){ f.corner('none',0.6,0.6); f.doctorCheck()||f.nextRound(); continue;}
  f.step(1/30,null); if(i%15==0) dist.push((f.b.x-f.a.x).toFixed(2));
  for(const e of f.events){ if(e.type==='hit'){const k=e.att===f.a?'a':'b'; const key=e.A.type+(e.body?'B':'')+(e.counter?'C':''); hits[k][key]=(hits[k][key]||0)+1;} if(e.type==='knockdown') console.log('KD',e.f===f.a?'a':'b',e.cause,'r',f.round);} f.events.length=0;
}
console.log(f.result.method, f.result.winner, f.round, JSON.stringify(hits));
console.log('a',JSON.stringify(f.result.stats.a)); console.log('b',JSON.stringify(f.result.stats.b));
console.log(dist.slice(0,80).join(' '));
