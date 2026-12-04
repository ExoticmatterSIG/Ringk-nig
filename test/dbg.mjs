import {Fight} from '../src/fight.js';
import {STYLES} from '../src/data.js';
const mk=(v,style)=>{const s={};for(const k of ['pow','spd','sta','chin','def','ref','iq','heart'])s[k]=v+(STYLES[style].bonus[k]||0);return {name:'x',style,stats:s};};
const [sa,sb]=[process.argv[2],process.argv[3]];
let agg={a:{sta:0,n:0,dist:0,blockT:0,dodgeT:0,hit:0,dmg:0,thrown:0,whiff:0,blocked:0,dodged:0},b:{sta:0,n:0,dist:0,blockT:0,dodgeT:0,hit:0,dmg:0,thrown:0,whiff:0,blocked:0,dodged:0}};
for(let r=0;r<20;r++){
const f=new Fight({a:mk(50,sa),b:mk(50,sb),rounds:6,roundTime:60,human:false}); f.start();
for(let i=0;i<60*30*6 && f.state!=='over';i++){
  if(f.state==='break'){f.corner('none',.6,.6); f.doctorCheck()||f.nextRound(); continue;}
  f.step(1/30,null);
  for(const [k,F] of [['a',f.a],['b',f.b]]){const A=agg[k];A.sta+=F.sta;A.n++;A.dist+=f.b.x-f.a.x;if(F.block)A.blockT++;if(F.dodge)A.dodgeT++;}
  for(const e of f.events){ if(e.type==='swing'){agg[e.f===f.a?'a':'b'].thrown++} if(e.type==='hit'){const k=e.att===f.a?'a':'b';agg[k].hit++;agg[k].dmg+=e.dmg} if(e.type==='whiff')agg[e.att===f.a?'a':'b'].whiff++; if(e.type==='block')agg[e.att===f.a?'a':'b'].blocked++; if(e.type==='dodge')agg[e.att===f.a?'a':'b'].dodged++;}
  f.events.length=0;
}}
for(const k of ['a','b']){const A=agg[k]; console.log(k, 'sta',(A.sta/A.n).toFixed(0),'dist',(A.dist/A.n).toFixed(2),'block%',(A.blockT/A.n*100).toFixed(0),'dodge%',(A.dodgeT/A.n*100).toFixed(0),'thrown',A.thrown,'hit',A.hit,'whiff',A.whiff,'blocked',A.blocked,'dodged',A.dodged,'dmg/hit',(A.dmg/A.hit).toFixed(2));}
