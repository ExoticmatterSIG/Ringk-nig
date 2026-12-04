import * as C from '../src/career.js';
import {simulate} from '../src/fight.js';
import {TRAINING, MANAGERS, TRAINERS, CUTMEN} from '../src/data.js';
const pick=a=>a[Math.floor(Math.random()*a.length)];
for (let run=0; run<3; run++){
C.newCareer({name:'Test Boxer',nick:'T',country:'GER',wc:4,style:pick(['allround','swarmer','outboxer']),start:'amateur',look:{skin:2},points:{pow:4,sta:4,chin:4,heart:2}});
let S=C.S; let fights=0, street=0;
for(let w=0; w<900 && !S.retired; w++){
  if(S.event){ C.resolveEvent(Math.floor(Math.random()*S.event.o.length)); }
  if(S.forced){ C.retire(); break; }
  if(S.amateur && S.am.w>=14) C.turnPro();
  // hire better staff when possible
  for(const [k,l] of [['manager',MANAGERS],['trainer',TRAINERS],['cutman',CUTMEN]]) for(const it of l.slice().reverse()){ if(!C.canHire(k,it) && S.money> (it.sign||0)*2+20000){ if(S.team[k]!==it.id) C.hire(k,it.id); break; } }
  if(S.next && S.next.weeks===0){
    const nx=S.next; nx.weighMiss=!C.weighIn().ok;
    const res=simulate({a:C.playerDef(),b:C.oppDef(nx.opp,nx.oppBoost),rounds:nx.rounds,roundTime:60,amateur:S.amateur,cutmanA:C.cutman().skill,cutmanB:.7});
    C.applyFight(res); fights++; C.endWeek(); continue;
  }
  if(!S.next && S.offers.length && S.boxer.susp<=S.offers[0].weeks && C.injuryActive()===0){ 
    // prefer the best-ranked opponent offer
    const o=S.offers.slice().sort((a,b)=>b.opp.rating-a.opp.rating)[Math.random()<0.5?0:S.offers.length-1]; C.acceptOffer(o.id);
  }
  if(Math.random()<0.4) C.doPromo(pick(['social','podcast','press','trash']));
  if(!S.next && S.street.length && Math.random()<0.03 && S.money>S.street[0].stake){
    const off=S.street[0]; const res=simulate({a:C.playerDef(true),b:C.oppDef(off.opp),rounds:1,roundTime:240,street:true}); C.applyStreet(res,off); street++; C.endWeek(); continue;
  }
  if(S.boxer.energy<40) C.doRest(); else if(S.money<0 && S.fame<30) C.doJob(); else C.doTraining(pick(TRAINING).id);
  C.endWeek();
  if(isNaN(S.money)||isNaN(S.fame)||isNaN(S.rating)) {console.log('NaN!', S.money,S.fame,S.rating); break;}
}
console.log(`run${run}: weeks ${S.week} age ${C.age()} am ${S.am.w}-${S.am.l} [${S.am.titles}] pro ${C.recStr()} ko ${S.rec.ko} kod ${S.rec.kod} rank ${C.myRank()} peak ${S.peakRank} belts ${C.myBelts().map(o=>o.id)} defenses ${S.defenses} fame ${S.fame.toFixed(0)} money ${Math.round(S.money)} earn ${Math.round(S.earnings)} brain ${S.boxer.brain.toFixed(0)} street ${street} rep ${S.rep} forced ${S.forced||''} legacy ${C.legacy()} team ${JSON.stringify(S.team)} ovr ${C.myOverall()}`);
console.log(' last fights:', S.history.slice(0,6).map(h=>h.res+':'+h.method+':'+h.kind+':'+Math.round(h.net)).join(' '));
}
