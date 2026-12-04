import * as C from '../src/career.js';
import { TRAINING } from '../src/data.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S; const T=TRAINING[0];
S.money=-500; console.log('minus:', C.canTrain(T), '|', C.doTraining('kraft')[0]);
C.takeLoan(Object.keys(C.LOANS||{bank:1})[0]||'bank', 1000); console.log('after loan money', S.money, 'canTrain:', C.canTrain(T));
// energy cycle: how many sessions in 10 weeks if you train whenever possible
S.money=5000; S.boxer.energy=100; let n=0, r=0;
for(let w=0;w<20;w++){ S.event=null; S.next=null; if(!C.canTrain(TRAINING[2])){C.doTraining('cardio');n++;} else {C.doRest();r++;} C.endWeek(); S.money=5000; }
console.log('20 weeks cardio-when-possible: trainings', n, 'rests', r);
