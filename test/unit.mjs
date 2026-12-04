import {Fight} from '../src/fight.js';
const st=v=>({pow:v,spd:v,sta:v,chin:v,def:v,ref:v,iq:v,heart:v});
// pivot
let f=new Fight({a:{name:'a',style:'allround',stats:st(60)},b:{name:'b',style:'allround',stats:st(50)},rounds:3,roundTime:60,human:true,diff:'dummy'});
f.start(); f.a.x=-4.5; f.b.x=-3.5;
const none={mx:0,down:false,block:false,punch:null,dodge:false,clinch:false,mash:0};
f.step(1/60,{...none}); 
f.step(1/60,{...none,mx:1,dodge:true});
console.log('pivot started:', !!f.a.pivot);
for(let i=0;i<40;i++) f.step(1/60,{...none});
console.log('after pivot a.x',f.a.x.toFixed(2),'b.x',f.b.x.toFixed(2),'a.face',f.a.face,'b.face',f.b.face);
for(let i=0;i<60;i++) f.step(1/60,{...none, mx:-1}); // move "right" toward opp? mx -1 = screen left = toward opp now
console.log('walk toward opp: a.x',f.a.x.toFixed(2),'b.x',f.b.x.toFixed(2),'dist',(f.a.x-f.b.x).toFixed(2));
// get-up at various accumulated damage levels
for (const hm of [100,75,55,35]) {
  const g=new Fight({a:{name:'a',style:'allround',stats:st(55)},b:{name:'b',style:'allround',stats:st(50)},rounds:3,roundTime:60,human:true,diff:'dummy'});
  g.start(); g.a.headMax=hm; g.a.head=-5; g.knockdown(g.a,'head');
  let t=0, stoodAt=null; 
  for(let i=0;i<60*12 && g.state==='count';i++){ const tap = (i%8===0)?1:0; g.step(1/60,{...none,mash:tap}); t+=1/60; if(g.a.stood&&stoodAt===null) stoodAt=t.toFixed(1); }
  console.log('headMax',hm,'R',g.a.R.toFixed(2),'perTap',g.getupPerTap(g.a).toFixed(1),'decay',g.getupDecay(g.a).toFixed(0),'stood at s',stoodAt,'state',g.state, g.pending?g.pending.method:'resumed');
}
