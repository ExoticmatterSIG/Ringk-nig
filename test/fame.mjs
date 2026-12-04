import * as C from '../src/career.js';
import {simulate} from '../src/fight.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S; let ev={};
// two pro fights
for(let i=0;i<2;i++){ S.event=null; if(!S.next) C.acceptOffer(S.offers[0].id); S.next.weeks=0; const nx=S.next; const r=simulate({a:C.playerDef(),b:C.oppDef(nx.opp),rounds:nx.rounds,roundTime:60}); r.winner='a'; C.applyFight(r); C.endWeek(); }
console.log('after 2 fights fame', S.fame.toFixed(1), 'sponsors', S.sponsors.length);
// 30 weeks training/promo, no fights
for(let w=0;w<30;w++){ if(S.event){ev[S.event.id]=(ev[S.event.id]||0)+1; C.resolveEvent(0);} S.offers=[]; C.doPromo('social'); if(S.boxer.energy>=22) C.doTraining('kraft'); else C.doRest(); C.endWeek(); S.offers=[]; }
console.log('after 30 idle weeks fame', S.fame.toFixed(1), 'sponsors', S.sponsors.length, 'events', JSON.stringify(ev));
// showcase appears?
let shows=0; S.nextShow=S.week; C.genOffers(); console.log('offers:', S.offers.map(o=>o.kind).join(','), S.offers.find(o=>o.kind==='showcase')?.venue.sub);
