import {buildAtlas, portrait} from '../src/sprites.js';
const a = buildAtlas({skin:2, hair:'kurz', shorts:'#c8102e', trim:'#f2c230', gloves:'#c8102e'}, 0);
const b = buildAtlas({skin:5, hair:'locken', hairCol:'#1b1512', shorts:'#1f5fbf', trim:'#fff', gloves:'#1f5fbf', beard:true}, 2);
const c = buildAtlas({skin:0, hair:'iro', hairCol:'#b03a1e', bare:true, pants:'#2d3e5c'}, 1);
for (const x of [a,b,c]) { x.canvas.style.cssText='image-rendering:pixelated;width:'+(x.canvas.width*2)+'px;background:#555;display:block;margin:4px'; document.body.appendChild(x.canvas); }
