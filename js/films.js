/* ---------- films: a start, a planned stop and a day on the grid, shown in fast motion ----------
   All use the play bar (js/playback.js), recT is the time since the film began. No page code, so it can be tested in Node.
   steps, at (readings at a minute), end (minutes), from (hour of the day at which it begins, for the light), units: turbines start or stop in it,
   link: its name in an address (js/link.js), name and say: the menu, head: title of the list of steps, since: what the time counts from */
const FILMS={
 start:{steps:START_STEPS,at:startAt,end:180,from:5,units:true,link:'start',name:'Start the plant',say:'From standstill to full power',head:'Steps of the start',since:'since the start',about:'a start two days after the plant stopped'},
 stop:{steps:STOP_STEPS,at:stopAt,end:110,from:21,units:true,link:'shutdown',name:'Stop the plant',say:'Why a planned stop is gentler than a trip',head:'Steps of the stop',since:'since it began',about:'a planned stop'},
 day:{steps:DAY_STEPS,at:dayAt,end:1440,from:0,units:false,link:'grid',name:'A day on the grid',say:'The plant follows demand and the sun',head:'Parts of the day',since:'time of day',about:'one day on a small grid'}};
const lasts=f=>f.end<120?f.end+' minutes':f.end/60+' hours',watch=f=>{const s=f.steps.reduce((a,s)=>a+s.show,0);return s<100?Math.round(s/10)*10+' seconds':Math.round(s/60)+' minutes'}; // how long it takes at the plant, and on the page
/* the film that is shown: its entry above, step n, had (X-ray before a step switched it on, else -1), and for every minute the output, the power made, the gas burned and the power sold so far in MWh.
   sold counts each MWh with the price of its time (js/gridday.js). hot: gas temperature in the turbine, only for the planned stop */
let film=null;
function makeFilm(k){
 const f=FILMS[k],mw=[],st=[],made=[0],gas=[0],sold=[0],hot=[];S.boot=f.units;
 for(let x=0;x<=f.end;x++){const r=f.at(x);mw.push(r.mw);st.push(r.st);if(k=='stop'){Object.assign(S,r);hot.push(fire())}
  if(x){const h=f.at(x-.5),out=(h.mw+h.st)/60;made.push(made[x-1]+out);gas.push(gas[x-1]+(h.fuel==null?burnAt(h.load):h.fuel*49)/60);sold.push(sold[x-1]+out*(k=='day'?priceAt(x-.5):1))}}
 film={k,...f,n:-1,key:'',had:-1,mw,st,made,gas,sold,hot}}
const stepAt=x=>film.steps.findLastIndex(s=>s.at<=x);
/* value of one of these lists at minute x */
const minute=(list,x)=>{const i=Math.min(Math.floor(x),film.end-1);return lerp(list[i],list[i+1],x-i)};
const filmDone=()=>recT>=film.end*60;
/* seconds of plant time that pass in one second on the page */
const filmSpeed=()=>{const i=stepAt(recT/60);return((film.steps[i+1]?.at??film.end)-film.steps[i].at)*60/film.steps[i].show};
