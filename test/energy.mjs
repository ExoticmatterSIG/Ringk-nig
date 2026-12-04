import * as C from '../src/career.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S; const tr=[];
for(let w=0;w<20;w++){ S.event=null; const e0=S.boxer.energy; C.doTraining(['kraft','speed','cardio','sparring'][w%4]); const e1=S.boxer.energy; C.endWeek(); tr.push(`${Math.round(e0)}→${Math.round(e1)}→${Math.round(S.boxer.energy)}`); }
console.log(tr.join('  '));
