import {Fight} from '../src/fight.js';
const mk=(v,style)=>({name:'x',style,stats:{pow:v,spd:v,sta:v,chin:v,def:v,ref:v,iq:v,heart:v}});
const f=new Fight({a:mk(50,'allround'),b:mk(50,'allround'),rounds:10,roundTime:60,human:false});
f.start(); let ev={}; let last=0;
for(let i=0;i<60*30*10 && f.state!=='over';i++){
  if(f.state==='break'){console.log('R',f.round,'a',JSON.stringify(f.lastRound.a),'head',f.a.head.toFixed(0),f.a.headMax.toFixed(0),'sta',f.a.sta.toFixed(0)); f.corner('none'); f.doctorCheck()||f.nextRound(); continue;}
  f.step(1/30,null); for(const e of f.events){ev[e.type]=(ev[e.type]||0)+1; if(e.type==='knockdown')console.log('KD t',f.t.toFixed(1),'round',f.round,e.cause, 'head',e.f.head.toFixed(1));} f.events.length=0;
}
console.log(ev, f.result&&f.result.method, f.round, JSON.stringify(f.result.stats));
