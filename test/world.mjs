import * as C from '../src/career.js';
import { ORGS } from '../src/data.js';
C.newCareer({name:'Ali Yilmaz',nick:'Sturm',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S;
const b=C.brother(); console.log('brother', b.name, 'rank', S.pool.indexOf(b)+1, 'age', b.age, 'nick', b.nick);
const holders=[]; let stages=[], titleChanges=0;
for(let w=0;w<260;w++){
  if (S.event) { const ev=S.event; C.resolveEvent(0); if(ev.id.startsWith('bro')) stages.push(w+':'+ev.id); }
  S.money=5000; C.doRest(); C.endWeek();
  if(w===60) S.rating = S.pool[12].rating+5;  // pretend we climbed
  if(w===120) S.rating = S.pool[4].rating+5;
  if (w%26===0) holders.push(ORGS.map(o=>{const h=C.holderOf(o.id); return h? (S.pool.indexOf(h)+1):'ME';}).join(','));
}
console.log('belt holder ranks every half year:', holders.join(' | '));
const multi = S.pool.filter(p=>C.beltsOf(p).length>1).length; console.log('fighters with >1 belt now:', multi);
console.log('title log lines:', S.log.filter(l=>/Weltmeister|vakant|entthront/.test(l.t)).length, 'of', S.log.length);
console.log('story events:', stages.join(' '), 'stage', S.story.stage, 'brother offer?', S.offers.some(o=>o.kind==='brother'));
console.log('feed', S.feed.length, 'kinds', JSON.stringify(S.feed.reduce((a,p)=>(a[p.k]=(a[p.k]||0)+1,a),{})));
console.log('injured now', S.pool.filter(p=>p.inj>0).length, 'rivals', S.rivals.length, 'trend sample', S.pool.slice(0,8).map(p=>C.trendOf(p)).join(','));
console.log(S.feed.slice(0,6).map(p=>p.from+': '+p.t).join('\n'));
