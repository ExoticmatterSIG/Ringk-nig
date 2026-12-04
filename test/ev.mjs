import * as C from '../src/career.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S; S.money=60000; S.fame=35; S.earnings=200000; const cnt={};
for(let w=0;w<520;w++){ if(S.event){ cnt[S.event.id]=(cnt[S.event.id]||0)+1; C.resolveEvent(0);} S.next=null; C.endWeek(); S.money=Math.max(S.money,60000); }
console.log(Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+':'+v).join(' '));
