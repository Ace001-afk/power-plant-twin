/* ---------- start of the plant from standstill, two days after it stopped ----------
   Gas turbine first, then the boiler, then the steam turbine. Three hours, shown in fast motion. Round example values.
   Every reading comes from the time alone, so the page can jump to any moment. No page code, so it can be tested in Node.
   at: minute at which the step begins. show: seconds the page takes for it. area: where to look. xray: seen better through the casing */
const STEPS=[
 {at:0,show:8,n:'Standstill',area:'all',text:'No flame, no steam, no power. The shafts turn very slowly, so they cool evenly and stay straight.'},
 {at:5,show:9,n:'Cooling water and vacuum',area:'cool',text:'The cooling water pumps start, on power from the grid. Air is pumped out of the condenser, to make room for steam later.'},
 {at:12,show:10,n:'Blow out old gas',area:'gt',text:'The generator works as a motor and turns the gas turbine. Fresh air blows old gas out of the boiler, so nothing can explode.'},
 {at:30,show:8,n:'Light the flame',area:'bur',xray:true,text:'Gas flows in and sparks light it. All 14 cans must burn within seconds, or the start is stopped.'},
 {at:34,show:11,n:'Gas turbine to full speed',area:'brg',text:'Hot gas now turns the shaft. Near 1,500 rpm it shakes more for a moment. That is normal, and still below the alarm.'},
 {at:45,show:9,n:'First power',area:'gen',text:'At 3,000 rpm the generator is in step with the grid at 50 Hz. The switch closes and the first power flows.'},
 {at:52,show:14,n:'Warm the boiler',area:'hrsg',text:'The gas turbine waits at low load. Thick steel must warm slowly, or it cracks. The first steam goes past the steam turbine.'},
 {at:105,show:13,n:'Steam turbine to full speed',area:'st',text:'The steam is hot enough. The shaft waits at 1,000 rpm to warm through, then goes on to 3,000 rpm.'},
 {at:140,show:8,n:'Second turbine joins',area:'st',text:'The steam turbine is in step with the grid too. Bit by bit, all steam goes through it.'},
 {at:148,show:12,n:'Raise the load',area:'all',text:'The gas turbine burns more gas. The boiler makes more steam, and the steam turbine follows.'}];
const DONE=180; // minutes
const HOLD=.22; // load of the gas turbine while the boiler warms
/* [minute, value], smooth in between */
const COURSE={
 rpm:[[12,4],[16,760],[27,760],[30,500],[34,620],[44,3000]],srpm:[[107,4],[113,1000],[125,1000],[137,3000]],
 gt:[[46,0],[47,.05],[52,HOLD]],up:[[148,0],[176,1]], // load of the gas turbine: up to HOLD, then on to the load that is set
 flow:[[5,0],[9,100]],air:[[6,1],[26,.2],[45,0]],oil:[[30,0],[60,1]], // cooling water, air left in the condenser, how warm the bearing is
 warm:[[36,0],[70,.4],[105,.72],[150,.93],[174,1]],valve:[[140,0],[142,.08],[150,.3],[166,1]], // part of the exhaust heat that becomes steam, part of the steam that goes through the turbine
 motor:[[5,2],[9,6],[12,6],[16,9],[27,9],[34,12],[41,12],[44,7]]}; // power for pumps and for turning the gas turbine, MW
const course=(k,x)=>{const c=COURSE[k];let i=0;while(i<c.length&&c[i][0]<=x)i++;if(!i)return c[0][1];if(i==c.length)return c[i-1][1];const [a,p]=c[i-1],[b,q]=c[i],t=(x-a)/(b-a);return lerp(p,q,t*t*(3-2*t))};
/* all readings at minute x, for the load and the air that are set */
function bootAt(x){
 const c=k=>course(k,x),load=lerp(c('gt'),S.load,c('up')),mw=load*cap(),rpm=c('rpm'),idle=.2*cap()/best(),low=.4*cap()/(best()*.76); // gas in MW that full speed takes without load, and that 40% load takes
 const gas=x<30?0:x<44?lerp(.3*idle,idle,(rpm/3000)**2)*Math.min(1,(x-30)*4):load<.4?lerp(idle,low,load/.4):mw/(best()*(1-.4*(1-load)));
 const q=Math.max(0,gas*.885-mw)*c('warm'),st=q*stEff()*c('valve'),out=mw+st;
 return{mw,st,q,rpm,srpm:c('srpm'),fuel:gas/49,cw:c('flow'),vac:lerp(vac0(),1000,c('air')),oil:100,temp:lerp(S.air+20,78,c('oil')),vib:2.1*rpm/3000+3.2*Math.exp(-(((rpm-1500)/260)**2)),
  trafo:S.air+10+40*(out/432)**2,use:x<148?c('motor'):lerp(7,out*.02,c('up')),mode:x<12?'off':x<46?'start':'run',sm:x<107?'off':x<140?'start':'run'}}
const stepAt=x=>STEPS.findLastIndex(s=>s.at<=x);
/* the start that is shown: step, and for every minute the output, the power made and the gas burned so far in MWh */
let boot=null;
function makeBoot(){const mw=[],st=[],made=[0],gas=[0];for(let x=0;x<=DONE;x++){const r=bootAt(x);mw.push(r.mw);st.push(r.st);if(x){const h=bootAt(x-.5);made.push(made[x-1]+(h.mw+h.st)/60);gas.push(gas[x-1]+h.fuel*49/60)}}
 boot={n:-1,key:'',had:0,mw,st,made,gas}}
/* value of one of these lists at minute x */
const minute=(list,x)=>{const i=Math.min(Math.floor(x),DONE-1);return lerp(list[i],list[i+1],x-i)};
const bootDone=()=>recT>=DONE*60;
/* seconds of plant time that pass in one second on the page */
const bootSpeed=()=>{const i=stepAt(recT/60);return((STEPS[i+1]?.at??DONE)-STEPS[i].at)*60/STEPS[i].show};
