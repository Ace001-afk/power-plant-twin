/* ---------- planned stop of the plant ----------
   Not quite two hours, shown in fast motion (js/films.js). Round example values. The steps are written like those in js/startup.js.
   Every reading comes from the time alone. No page code, so it can be tested in Node */
const STOP_STEPS=[
 {at:0,show:8,n:'Full power',area:'all',text:'Both turbines run. A trip would take the power away within seconds. A planned stop takes almost two hours.'},
 {at:4,show:12,n:'Lower the load',area:'gt',text:'Both turbines go down together, slowly. The grid has time to bring up another plant.'},
 {at:26,show:10,n:'Take the steam away',area:'st',text:'The valves of the steam turbine close bit by bit. The steam goes past it into the condenser.'},
 {at:39,show:8,n:'Steam turbine off the grid',area:'st',text:'Its switch opens when almost no power flows. The shaft rolls on and slows down for half an hour.'},
 {at:44,show:10,n:'Gas turbine off the grid',area:'gen',text:'The gas turbine goes down to almost nothing. Then its switch opens too, without a jolt.'},
 {at:54,show:9,n:'Cool with a small flame',area:'bur',xray:true,text:'The shaft still turns at full speed, with a small flame. The hot parts lose their heat evenly.'},
 {at:60,show:12,n:'Put out the flame',area:'brg',text:'The gas valves close and the shaft slows down. Near 1,500 rpm it shakes more for a moment. That is normal.'},
 {at:84,show:9,n:'Keep the heat in',area:'hrsg',text:'A flap closes the stack, so the boiler stays warm. That makes the next start quicker.'},
 {at:95,show:9,n:'Rest',area:'all',text:'Air is let into the condenser and the cooling pumps stop. The shafts keep turning slowly, so they stay straight.'}];
const PARTLY=.45; // load of the gas turbine while the steam turbine is taken off
const STOP={
 down:[[4,1],[26,0]],off:[[44,1],[54,.04]],valve:[[26,1],[39,0]],rpm:[[60,3000],[84,4]],srpm:[[39,3000],[70,4]],left:[[60,1],[80,0]], // left: steam that the hot boiler still makes without a flame
 flow:[[97,100],[103,0]],air:[[95,0],[108,1]],oil:[[60,1],[110,.2]],own:[[4,1],[54,0]],motor:[[84,7],[95,6],[103,2]]};
function stopAt(x){
 const c=k=>course(STOP[k],x),low=Math.min(PARTLY,S.load),load=x<54?lerp(low,S.load,c('down'))*c('off'):0,mw=load*cap(),gas=x<60?burnAt(load):0,rpm=c('rpm');
 const q=x<60?gas*.885-mw:idle()*.885*c('left'),st=q*stEff()*c('valve'),out=mw+st;
 return{mw,st,q,rpm,srpm:c('srpm'),fuel:gas/49,cw:c('flow'),vac:lerp(vac0(),1000,c('air')),oil:100,temp:lerp(S.air+20,78,c('oil')),vib:shake(rpm),
  trafo:trafoAt(out),use:x<54?lerp(7,out*.02,c('own')):c('motor'),mode:x<54?'run':x<84?'stop':'off',sm:x<39?'run':x<70?'stop':'off'}}
/* gas temperature in the turbine when it trips at minute 0 instead: the flame is gone at once and air at the temperature of the compressor follows */
const tripFire=(x,from)=>x<=0?from:Math.min(from,lerp(S.air+10,300,Math.exp(-x/5)));
