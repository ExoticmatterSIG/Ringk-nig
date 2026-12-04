import {Fight} from '../src/fight.js';
import {STYLES} from '../src/data.js';
const mk=(v,style)=>{const s={};for(const k of ['pow','spd','sta','chin','def','ref','iq','heart'])s[k]=v+(STYLES[style].bonus[k]||0);return {name:'x',style,stats:s};};
let ev={}, res={}, getupFail=0, kds=0, Rs=[];
for(let r=0;r<40;r++){const f=new Fight({a:mk(50,'allround'),b:mk(50,'allround'),rounds:8,roundTime:60,human:false}); f.start();
for(let i=0;i<60*30*9&&f.state!=='over';i++){ if(f.state==='break'){f.corner('none',.6,.6);f.doctorCheck()||f.nextRound();continue;}
 f.step(1/30,null); for(const e of f.events){ev[e.type]=(ev[e.type]||0)+1; if(e.type==='knockdown'){kds++; Rs.push(e.f.R.toFixed(2)+'/'+Math.round(e.f.headMax)+'/'+e.cause+'/'+e.f.getupAt)}} f.events.length=0;}
 res[f.result.method]=(res[f.result.method]||0)+1;}
console.log(JSON.stringify(res)); console.log(JSON.stringify(ev)); console.log(Rs.slice(0,30).join(' '));
