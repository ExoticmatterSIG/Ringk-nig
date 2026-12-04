import {simulate} from '../src/fight.js';
import {STYLES} from '../src/data.js';
const mk=(v,style)=>{const s={};for(const k of ['pow','spd','sta','chin','def','ref','iq','heart'])s[k]=v+(STYLES[style].bonus[k]||0);return {name:'x',style,stats:s};};
const st=Object.keys(STYLES);
for(const a of st){ let row=a.padEnd(9)+' '; for(const b of st){ let w=0; const n=60; for(let i=0;i<n;i++){const r=simulate({a:mk(50,a),b:mk(50,b),rounds:8,roundTime:60,cutmanA:.6,cutmanB:.6}); if(r.winner==='a')w++; else if(!r.winner) w+=0.5;} row+=String(Math.round(w/n*100)).padStart(5);} console.log(row);}
