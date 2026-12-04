import * as C from '../src/career.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'amateur',look:{skin:2},points:{}});
const S=C.S; S.event=null; S.money=-3000;
C.endWeek(); console.log('amateur at parents: money',Math.round(S.money),'loans',S.loans.map(l=>l.n).join(','),'event',S.event&&S.event.id);
if(!S.loans.some(l=>l.type==='family')) throw new Error('family loan expected');
S.amateur=false; S.rec.w=1; S.money=-6000; S.event=null; C.endWeek(); console.log('pro: money',Math.round(S.money),'loans',S.loans.map(l=>l.n+' '+l.rest).join(','));
if(S.money < -C.DISPO) throw new Error('should be inside overdraft after auto loan');
S.flags.schufa=true; S.money=-9000; S.event=null; C.endWeek(); console.log('schufa: event', S.event&&S.event.id);
