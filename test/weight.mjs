import * as C from '../src/career.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S; C.setDiet('cut'); const tr=[];
for(let w=0;w<40;w++){ S.event=null; S.next=null; if(S.boxer.energy>=24) C.doTraining('cardio'); else C.doRest(); C.endWeek(); if(w%4==3) tr.push(C.weightInfo().txt.split(' /')[0]+'('+C.underweight().toFixed(2)+')'); }
console.log('cut + cardio 40 weeks:', tr.join(' '));
const pd=C.playerDef(); console.log('malus', JSON.stringify(C.underweightMalus()), 'pow', Math.round(S.boxer.stats.pow),'->',Math.round(pd.stats.pow), 'chin',Math.round(S.boxer.stats.chin),'->',Math.round(pd.stats.chin));
console.log(C.weightInfo().sub); console.log(C.weighIn().txt);
// broken save: 0.7 kg
S.boxer.kgOver=-66; C.setS(S); console.log('migrated old save:', C.weightInfo().txt);
C.setDiet('bulk'); for(let w=0;w<8;w++){S.event=null; C.doRest(); C.endWeek();} console.log('after 8 weeks bulk:', C.weightInfo().txt, JSON.stringify(C.underweightMalus()));
