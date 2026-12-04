import * as C from '../src/career.js';
C.newCareer({name:'T',nick:'T',country:'GER',wc:4,style:'allround',start:'pro',look:{skin:2},points:{}});
const S=C.S;
// purse by fame
for (const f of [0,10,20,35,50,70,90]) { S.fame=f; const opp=S.pool[20]; console.log('fame',f,'purse 8rd',C.purseFor(opp,8,'regular'),'title 12rd',C.purseFor(S.pool[0],12,'title'),'ppv',C.ppvFor('title')); }
S.fame=30; S.rep=80; S.money=500000; S.rec.w=10;
C.acceptOffer(S.offers[0].id);
C.genGangOffers(); console.log('gang offers:', S.gangOffers.map(o=>o.type+':'+o.pay).join(' '));
for (let i=0;i<5;i++){ C.genGangOffers(); for (const o of S.gangOffers.slice()) { if(o.type==='clubfight') continue; const r=C.acceptGang(o.id); console.log(' ',o.type,'->',r.msgs.join(' | ').slice(0,110)); } }
console.log('fix',JSON.stringify(S.fix),'deal',JSON.stringify(S.gangDeal),'job',JSON.stringify(S.gangJob));
console.log('settle keep:', JSON.stringify(C.settleFix(true)));
// wealth
console.log(C.buyLux('auto')); console.log(C.buyLux('mutter')); console.log(C.invest('etf',100000)); console.log(C.invest('krypto',20000)); console.log(C.buyAsset('bar')); console.log(C.buyAsset('wohnung'));
const nw0=C.netWorth();
for(let w=0;w<52;w++){ S.event=null; S.next=null; C.endWeek(); }
console.log('after 1y: money',Math.round(S.money),'inv',JSON.stringify(Object.fromEntries(Object.entries(S.inv).map(([k,v])=>[k,Math.round(v)]))),'assets',JSON.stringify(S.assets.map(a=>[a.id,Math.round(a.value),a.failed])),'nw',Math.round(nw0),'->',Math.round(C.netWorth()),'gangs',JSON.stringify(S.gangs),'heat',Math.round(S.gangHeat));
console.log(C.weeklyCosts().map(([n,v])=>n+' '+Math.round(v)).join(' | '));
