import {simulate} from '../src/fight.js';
import {STYLES, STYLE_SIGS} from '../src/data.js';
const mk=(v,style,extra={})=>{const s={};for(const k of ['pow','spd','sta','chin','def','ref','iq','heart'])s[k]=v+(STYLES[style].bonus[k]||0);return {name:'x',style,stats:s,...extra};};
for (const st of Object.keys(STYLES)) {
  let row = st.padEnd(9);
  for (const sg of STYLE_SIGS[st]) {
    let w=0; const n=160;
    for(let i=0;i<n;i++){ const sw = i%2; const A=mk(50,st,{sig:[sg]}), B=mk(50,st); const r=simulate({a:sw?A:B,b:sw?B:A,rounds:8,roundTime:60,cutmanA:.6,cutmanB:.6}); const won = sw ? r.winner==='a' : r.winner==='b'; if(won)w++; else if(!r.winner) w+=0.5; }
    row += ` ${sg}:${Math.round(w/n*100)}`;
  }
  console.log(row);
}
// stance mismatch sanity
let w=0; for(let i=0;i<80;i++){const r=simulate({a:mk(50,'allround',{stance:'south'}),b:mk(50,'allround'),rounds:8,roundTime:60,cutmanA:.6,cutmanB:.6}); if(r.winner==='a')w++; else if(!r.winner)w+=.5;} console.log('southpaw vs orth (both get +6% cross):', Math.round(w/80*100));
