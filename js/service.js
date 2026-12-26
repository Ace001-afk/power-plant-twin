/* ---------- maintenance: running hours, last service and next inspection of every part ----------
   Made-up numbers, the page always says so. No page code, so it can be tested in Node.
   h: running hours, since: hours since the last service, every: hours between two, did: what was done then, next: what comes next,
   stop: which unit must stand still for it (empty: none), days: for how long */
const SERVICE={
 gas:{h:41280,since:5900,every:8000,did:'Filters changed',next:'Change the filters and test the valves',stop:'',days:0},
 hrsg:{h:41280,since:6400,every:8000,did:'Tubes checked',next:'Check the tubes and the drums',stop:'gt',days:5},
 st:{h:40150,since:9800,every:16000,did:'Valves overhauled',next:'Overhaul the steam valves',stop:'st',days:6},
 cool:{h:39700,since:7310,every:8000,did:'Pump 1 overhauled',next:'Overhaul pump 1 while pump 2 runs',stop:'',days:0},
 yard:{h:41900,since:3100,every:8800,did:'Oil tested',next:'Test the transformer oil',stop:'',days:0},
 water:{h:41900,since:2600,every:4400,did:'Filters cleaned',next:'Clean the water filters',stop:'',days:0},
 ctl:{h:41900,since:1300,every:4400,did:'Batteries tested',next:'Test the batteries',stop:'',days:0},
 com:{h:41280,since:2150,every:4000,did:'Blades checked',next:'Check the blades',stop:'gt',days:2},
 bur:{h:41280,since:5900,every:8000,did:'Burners changed',next:'Check the burners and the lining',stop:'gt',days:7},
 tur:{h:41280,since:16600,every:24000,did:'First two blade rows changed',next:'Check all four blade rows',stop:'gt',days:24},
 gen:{h:41280,since:9400,every:16000,did:'Windings tested',next:'Test the windings',stop:'gt',days:8},
 brg:{h:41280,since:7720,every:8000,did:'Oil changed, wear measured',next:'Open the bearing and measure the wear',stop:'gt',days:2}};
const RUN=22,SOON=45; // hours a unit runs on an average day, days before the date from which a part counts as due soon
const hoursLeft=k=>SERVICE[k].every-SERVICE[k].since,daysLeft=k=>Math.floor(hoursLeft(k)/RUN);
/* what the readings say about a part: it must be checked now, whatever the plan says. {now: before the next start, text} */
function wear(k){
 if(k=='brg'){
  if(S.mode=='trip'&&S.brgDue)return{now:true,text:'It tripped the gas turbine. Open and check it before the next start.'};
  if(S.mode=='fault'||S.hot)return S.alarm||S.hot?{now:true,text:'It is above its alarm limit. Stop and check it.'}:{text:'Its oil flow is falling. Check the oil pump.'};
  if(S.brgDue)return{text:'It has tripped the gas turbine. Check it at the next stop, do not wait for the date.'};
  if(S.early.vib||S.early.temp)return{text:'Its readings are rising. Check it at the next stop, do not wait for the date.'}}
 if(S.slow&&LOSS[S.slow.k][3]==k)return{text:`${lossText(S.slow)}. ${k=='com'?'Best day to wash shows when a wash pays.':'Check it at the next stop, do not wait for the date.'}`};
 if(k=='cool'&&!S.no.has('vac')){
  if(S.sm=='fault'||S.sm=='trip'&&S.pumpDue)return{now:true,text:'The condenser gets too little cooling. Check the pumps now.'};
  if(S.pumpDue)return{text:'The cooling has failed before. Check the pumps soon, do not wait for the date.'}}}
/* the parts of an area (or of the plant), the one that needs attention first is the first. parts: names of the parts */
const plan=parts=>parts.filter(k=>SERVICE[k]).map(k=>({k,days:daysLeft(k),wear:wear(k)})).sort((a,b)=>rank(a)-rank(b)),rank=q=>q.wear?q.wear.now?-2:-1:q.days;
/* a number of days as people say it */
const inDays=d=>d<60?d+' days':Math.round(d/30.4)+' months';
