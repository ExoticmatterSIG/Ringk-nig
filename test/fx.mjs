import {simulate} from '../src/fight.js';
import {STYLES} from '../src/data.js';
const mk=(v,style)=>{const s={};for(const k of ['pow','spd','sta','chin','def','ref','iq','heart'])s[k]=v+(STYLES[style].bonus[k]||0);return {name:'x',style,stats:s};};
const st=Object.keys(STYLES); let n=0, fx={nose:0,jaw:0,orbit:0,rib:0}, fights=0, doc=0, methods={};
for(let i=0;i<400;i++){ const r=simulate({a:mk(55,st[i%5]),b:mk(55,st[(i*3)%5]),rounds:10,roundTime:60,cutmanA:.6,cutmanB:.6}); fights++;
  for(const s of [r.a,r.b]) for(const k in fx) if(s.fx[k]) fx[k]++;
  methods[r.method]=(methods[r.method]||0)+1; if(/Ringarzt bricht ab \(/.test(r.note||'') && /bruch/.test(r.note)) doc++; }
console.log('fights',fights,'fractures per 100 fighters', JSON.stringify(Object.fromEntries(Object.entries(fx).map(([k,v])=>[k,(v/fights/2*100).toFixed(1)]))), 'doctor stops for fractures', doc, JSON.stringify(methods));
// IQ effect: same everything, IQ 30 vs 75
let w=0; for(let i=0;i<300;i++){ const A=mk(55,'allround'), B=mk(55,'allround'); A.stats.iq=75; B.stats.iq=35; const sw=i%2; const r=simulate({a:sw?A:B,b:sw?B:A,rounds:8,roundTime:60,cutmanA:.6,cutmanB:.6}); if((sw?r.winner==='a':r.winner==='b'))w++; else if(!r.winner)w+=.5;} console.log('IQ 75 vs 35 win%', Math.round(w/3));
w=0; for(let i=0;i<300;i++){ const A=mk(55,'allround'), B=mk(55,'allround'); A.stats.ref=75; B.stats.ref=35; const sw=i%2; const r=simulate({a:sw?A:B,b:sw?B:A,rounds:8,roundTime:60,cutmanA:.6,cutmanB:.6}); if((sw?r.winner==='a':r.winner==='b'))w++; else if(!r.winner)w+=.5;} console.log('REF 75 vs 35 win%', Math.round(w/3));
w=0; for(let i=0;i<300;i++){ const A=mk(55,'allround'), B=mk(55,'allround'); A.stats.pow=75; B.stats.pow=35; const sw=i%2; const r=simulate({a:sw?A:B,b:sw?B:A,rounds:8,roundTime:60,cutmanA:.6,cutmanB:.6}); if((sw?r.winner==='a':r.winner==='b'))w++; else if(!r.winner)w+=.5;} console.log('POW 75 vs 35 win%', Math.round(w/3));
