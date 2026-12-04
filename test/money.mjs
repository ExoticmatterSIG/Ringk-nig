import * as C from '../src/career.js';
import {simulate} from '../src/fight.js';
import {TRAINING} from '../src/data.js';
const pick=a=>a[Math.floor(Math.random()*a.length)];
for (const start of ['amateur','pro']) {
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start,look:{skin:2},points:{}});
const S=C.S; const trace=[];
for(let w=0;w<260;w++){
  if(S.event){ const ev=S.event; const i = ev.crit ? 0 : Math.floor(Math.random()*ev.o.length); if(ev.crit) trace.push(`W${S.week} EVENT ${ev.id}: ${ev.o[i]}`); C.resolveEvent(i); }
  if(S.amateur&&S.am.w>=10) C.turnPro();
  if(S.next&&S.next.weeks===0){const nx=S.next; nx.weighMiss=!C.weighIn().ok; const r=simulate({a:C.playerDef(),b:C.oppDef(nx.opp),rounds:nx.rounds,roundTime:60,amateur:S.amateur,cutmanA:.8,cutmanB:.7}); C.applyFight(r); C.endWeek(); continue;}
  if(!S.next&&S.offers.length&&S.boxer.susp<=S.offers[0].weeks) C.acceptOffer(S.offers[0].id);
  if(w%15===3 && S.street.length && S.money>S.street[0].stake){const off=S.street[0]; C.applyStreet(simulate({a:C.playerDef(true),b:C.oppDef(off.opp),rounds:1,roundTime:240,street:true}),off); C.endWeek(); continue;}
  if(S.boxer.energy<40) C.doRest(); else C.doTraining(pick(TRAINING).id);
  C.endWeek();
  if(w%26===0) trace.push(`W${S.week} age ${C.age()} ${S.amateur?'AM':'PRO '+C.recStr()} money ${Math.round(S.money)} home ${S.home} loans ${S.loans.map(l=>l.type+':'+Math.round(l.rest)).join(',')} schufa ${!!S.flags.schufa}`);
}
console.log('=== '+start); console.log(trace.join('\n'));
}
