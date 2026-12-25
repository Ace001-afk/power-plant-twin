/* ---------- day and night ----------
   The light follows the time that the page shows: the clock, the time in a recording or in a film (js/films.js). The sun rises at 6 and sets at 18, all year.
   No page code, so it can be tested in Node */
const NOON=10.5; // hour of the light when no time of day is known, or when Day is chosen
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
/* light at an hour of the day, all from 0 to 1. day: brightness of the sky, sun and moon: strength of their light, low: how red the low sun is, lamps: lamps and windows.
   from: where the light comes from. The sun moves from right (east) to left, the moon stands still. They change places when both give no light */
function skyAt(h){
 const a=(h-6)/12*Math.PI,e=Math.sin(a); // e: height of the sun, 1 at noon, below 0 at night
 return{day:ease(-.24,.34,e),sun:ease(-.03,.17,e),moon:ease(-.12,-.45,e),low:Math.exp(-(((e-.03)/.22)**2)),lamps:ease(.1,-.09,e),from:e>-.07?[21*Math.cos(a),21*Math.max(.2,e),13]:[-11,20,9]}}
