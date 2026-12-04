import * as C from '../src/career.js';
import {simulate} from '../src/fight.js';
import {TRAINERS, GYMS} from '../src/data.js';
const order=['kraft','speed','cardio','defense','technik','sparring'];
for (const start of ['pro','amateur']) for (let run=0; run<3; run++){
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start,look:{skin:2},points:{pow:4,chin:4,sta:3,spd:3}});
const S=C.S; let ti=0; const marks={}; const yearly=[];
for(let w=0;w<520 && !S.forced;w++){
  if(S.event){ const ev=S.event; let i=0; if(ev.crit){ i=Math.max(0, ev.keys.findIndex(k=>k.startsWith('loan:bank')||k.startsWith('move:wg'))); } C.resolveEvent(i); }
  if(S.amateur&&S.am.w>=10) C.turnPro();
  for(const t of TRAINERS.slice().reverse()) if(!C.canHire('trainer',t) && S.money>t.wk*30){ if(S.team.trainer!==t.id) C.hire('trainer',t.id); break; }
  for(const g of GYMS.slice().reverse()) if(!C.canJoinGym(g) && S.money>g.fee*40){ C.joinGym(g.id); break; }
  if(S.next&&S.next.weeks===0){const nx=S.next; nx.weighMiss=!C.weighIn().ok; const r=simulate({a:C.playerDef(),b:C.oppDef(nx.opp),rounds:nx.rounds,roundTime:60,amateur:S.amateur,cutmanA:.8,cutmanB:.7}); r.winner='a'; if(r.method==='Unentschieden') r.method='UD'; C.applyFight(r); C.endWeek(); continue;}
  if(!S.next&&S.offers.length&&S.boxer.susp<S.offers[0].weeks){ const o=S.offers.filter(o=>C.oppOverall(o.opp)<=C.myOverall()+3).sort((a,b)=>b.weeks-a.weeks||b.opp.rating-a.opp.rating)[0]; if(o) C.acceptOffer(o.id); }
  if(S.next){ C.setDiet(C.weightForecast()&&!C.weightForecast().ok?'cut':'hold'); }
  if(S.boxer.brain-S.boxer.brainPerm>6 && S.money>3000 && !(S.next&&S.next.weeks<2)) C.doReha();
  else if(S.boxer.energy<40) C.doRest(); else C.doTraining(order[ti++%order.length]);
  C.endWeek();
  const r=C.myRank();
  if(r&&r<=20&&!marks.t20) marks.t20=(S.week/52).toFixed(1); if(r&&r<=10&&!marks.t10) marks.t10=(S.week/52).toFixed(1); if(r&&r<=3&&!marks.t3) marks.t3=(S.week/52).toFixed(1); if(C.myBelts().length&&!marks.champ) marks.champ=(S.week/52).toFixed(1);
  if(S.week%52===0) yearly.push(`${C.age()}J ovr${C.myOverall()} #${r||'-'} ${S.amateur?'AM'+S.am.w+'-'+S.am.l:C.recStr()} br${Math.round(S.boxer.brain)}/${Math.round(S.boxer.brainPerm)}`);
}
console.log(start, run, JSON.stringify(marks)); console.log('   ', yearly.join(' | '));
}
