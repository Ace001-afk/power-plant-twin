/* ---------- a day on the grid ----------
   Demand rises in the morning and in the evening, solar power is strong at midday. Gas plants make what is left, and this plant follows.
   Made-up numbers for a small grid, sunrise at 6, sunset at 18. Written like js/startup.js, minute 0 is midnight. No page code, so it can be tested in Node */
const DAY_STEPS=[
 {at:0,show:13,n:'Night',text:'Most people sleep and need little power. The plant runs at a little more than half load.'},
 {at:300,show:16,n:'The morning rise',text:'Homes and factories wake up, and the sun is still low. The plant goes up quickly.'},
 {at:510,show:16,n:'The sun takes over',text:'Solar power grows from minute to minute. It needs no fuel, so the gas plants make room for it.'},
 {at:690,show:16,n:'Midday',text:'Solar power is at its strongest and power is cheap. The gas can cost more than the power brings in. The plant stays on at its lowest load, because the evening will need it.'},
 {at:870,show:18,n:'The evening rise',text:'The sun goes down while people come home. The plant must make up for both within a few hours.'},
 {at:1110,show:17,n:'The evening peak',text:'It is dark, and people need the most power of the day. The plant runs at full load and earns the most.'},
 {at:1290,show:13,n:'Late evening',text:'Lights go out and demand falls. The plant lowers its load for the night.'}];
const DEMAND=[[0,2650],[240,2300],[450,3350],[540,3500],[720,3400],[900,3350],[1080,3850],[1200,4000],[1320,3300],[1440,2650]]; // MW that the whole grid needs
const sunUp=x=>Math.max(0,Math.sin((x/60-6)/12*Math.PI)),solarAt=x=>1550*sunUp(x)**1.4,demandAt=x=>course(DEMAND,x),restAt=x=>demandAt(x)-solarAt(x);
const FLOOR=.4; // below this load the flame does not burn cleanly
const dayLoad=x=>lerp(FLOOR,1,clamp((restAt(x)-2000)/1700,0,1));
/* power costs more when much is needed from the gas plants. 1 is the average of the day, so the price that is set stays the average */
const dear=x=>.45+1.2*clamp((restAt(x)-1800)/2200,0,1),DEAR=Array.from({length:288},(_,i)=>dear(i*5+2.5)).reduce((a,b)=>a+b)/288,priceAt=x=>dear(x)/DEAR;
function dayAt(x){
 const load=dayLoad(x),mw=load*cap(),gas=burnAt(load),q=gas*.885-mw,st=q*stEff();
 return{load,mw,st,q,rpm:3000,srpm:3000,fuel:null,cw:100,vac:vac0(),oil:100,temp:78,vib:2.1,trafo:trafoAt(mw+st),use:0,mode:'run',sm:'run'}}
const CO2=2.75*3.6/49; // t of CO₂ for one MWh of gas
