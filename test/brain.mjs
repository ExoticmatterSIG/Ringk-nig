import * as C from '../src/career.js';
import {simulate} from '../src/fight.js';
import {TRAINING} from '../src/data.js';
const pick=a=>a[Math.floor(Math.random()*a.length)];
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'amateur',look:{skin:2},points:{}});
const S=C.S; const src={fight:0,amfight:0,street:0,train:0,other:0}; let nf=0; const lows=[];
for(let w=0;w<400&&!S.forced;w++){
  if(S.event) {const b=S.boxer.brain; C.resolveEvent(0); src.other+=S.boxer.brain-b;}
  if(S.amateur&&S.am.w>=14) C.turnPro();
  if(S.next&&S.next.weeks===0){const b=S.boxer.brain; const am=S.amateur; const nx=S.next; const res=simulate({a:C.playerDef(),b:C.oppDef(nx.opp),rounds:nx.rounds,roundTime:60,amateur:S.amateur,cutmanA:.8,cutmanB:.7}); lows.push(Math.round(res.a.lowest)+'/'+res.a.kdTotal+(res.winner==='b'?'L':'W')+res.method); C.applyFight(res); nf++; src[am?'amfight':'fight']+=S.boxer.brain-b; C.endWeek(); continue;}
  if(!S.next&&S.offers.length&&S.boxer.susp<=S.offers[0].weeks) C.acceptOffer(S.offers[0].id);
  const b=S.boxer.brain; if(S.boxer.energy<40) C.doRest(); else C.doTraining(pick(TRAINING).id); src.train+=S.boxer.brain-b;
  const b2=S.boxer.brain; C.endWeek(); src.other+=S.boxer.brain-b2;
}
console.log(JSON.stringify(src), 'fights', nf, 'brain', S.boxer.brain.toFixed(1)); console.log(lows.join(' '));
