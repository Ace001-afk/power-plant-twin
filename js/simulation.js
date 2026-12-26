const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const C={amber:'#f2a93b',teal:'#41d9b5',blue:'#4fa8ea',red:'#ff5a52',steam:'#e9eef3',power:'#ffd97a'};

/* ---------- simulation: step() makes the readings, or a recording does (js/playback.js) ----------
   Gas turbine: mw, rpm, vib, temp, oil. Steam side: q (heat into steam, MW), st (MW), srpm, cw (cooling flow %), vac (condenser, mbar).
   Only with a recording: fuel (kg/s), hot (bearing 2 temperature alarm), gap (nothing recorded now), no (fields without a reading now).
   Weather: air (temperature in °C, from the slider or the recording. 15 when a recording does not say). Only in the training: drill, hush (nothing on the page may give the fault away),
   pace (how fast a fault grows), wrong and w (which of the four extra faults, and how far), foul (dirt in the compressor, 0 to 1), alarm3.
   bar (gas pressure), level (boiler water, %), trafo (transformer, °C): simulated only, a recording has no column for them.
   brgDue, pumpDue: the part has tripped a turbine and must be checked (js/service.js)
   boot: a start or a planned stop of the plant is shown (js/films.js). Only then: use (power the site needs, MW), and fuel is set too
   base: output of both turbines and heat in the gas in MW, before the fault of the simulation (js/cost.js).
   early: early warnings by field, {limit, a, b}: the limit is expected in a to b seconds (js/forecast.js)
   slow: a loss that lasts, {k, by, all}: which reading is off and how much (js/expected.js). dirty: the compressor gets dirty now, dirt: how far (only without a training) */
let rec=null,recT=0; // the recording that is played back (null while the page simulates) and the time shown
const LIMIT={vib:[9.3,14.7],vac:[120,200],temp:[107]}; // alarm, trip
const S={mode:'run',t:0,load:.92,mw:265,rpm:3000,vib:2.1,temp:78,oil:100,mwh:0,alarm:false,q:352,st:137,srpm:3000,sm:'run',g:0,cw:100,vac:45,alarm2:false,fuel:null,hot:false,gap:false,air:15,boot:false,use:0,drill:false,hush:false,pace:1,wrong:'',w:0,foul:0,alarm3:false,bar:32,level:100,trafo:60,brgDue:false,pumpDue:false,no:new Set(),early:{},slow:null,dirty:false,dirt:0};
const now0=new Date();S.mwh=(now0.getHours()+now0.getMinutes()/60)*395;
/* weather. Hot air is thinner: the gas turbine takes in less of it, makes less power and burns a little more gas for each MWh. The cooling water is warmer too,
   so the condenser pressure is higher. 15 °C is what the plant is rated at. Round example values: 0.65% power and 0.17% efficiency for each °C */
const warm=()=>S.air-15,cap=(a=warm())=>288*(1-.0065*a),best=(a=warm())=>.387*(1-.0017*a),share=()=>S.mw/cap(); // most the gas turbine can make, its efficiency then, its load
const vac0=(a=warm())=>45*Math.exp(.022*a),stEff=(a=warm())=>.39*(1-.0012*(vac0(a)-45)); // normal condenser pressure, part of the steam heat that becomes power
const most=()=>cap()+cap()/best()*(1-best()-.115)*stEff(); // both turbines at full load
const eff=()=>S.fuel>0?clamp(S.mw/S.fuel/49,0,.6):best()*(1-.4*(1-clamp(share(),.4,1)))*(1-.08*S.foul);
const on=()=>S.mw>1,flame=()=>on()||S.boot&&S.fuel>.1,heat=()=>S.fuel!=null?S.fuel*49:on()?S.mw/eff():0,fuel=()=>heat()/49;
const low=()=>S.boot&&flame()&&share()<.4?share()/.4:1; // below 40% load the gas is cooler, only a start or a planned stop shows this
const fire=()=>flame()?low()<1?lerp(lerp(650,900,S.rpm/3000),1180,low()):lerp(1180,1400,clamp((share()-.4)/.6,0,1)):S.boot?blown(300):lerp(30,300,S.rpm/3000);
const blown=t=>lerp(S.air+10,t,(S.rpm/3000)**2); // air without a flame: the compressor warms it, the more the faster it turns
const exh=()=>flame()?low()<1?lerp(lerp(300,420,S.rpm/3000),600,low()):600:S.boot?blown(240):lerp(30,240,S.rpm/3000);
const stackT=()=>S.boot?lerp(S.air+10,110,clamp(S.q/120,0,1)):on()?110:lerp(30,80,S.rpm/3000);
const siteUse=()=>S.boot?S.use:total()*.02,toGrid=()=>total()-siteUse();
const comp=()=>lerp(20+warm(),410+2.3*warm(),(S.rpm/3000)**2),ratio=()=>lerp(1,18,(S.rpm/3000)**2*(flame()?.75+.25*share():.3)*(1-.22*S.foul));
const airFlow=(k=share(),foul=S.foul)=>690*(S.rpm/3000)*(flame()?.65+.35*k:.4)*288/(S.air+273)*(1-.15*foul); // kg/s, k: load
const trafo0=()=>S.air+10+40*(total()/432)**2;
const total=()=>S.mw+S.st,steam=()=>S.q/3.3,rejected=()=>Math.max(0,S.q-S.st);
S.q=heat()*(1-eff()-.115);S.st=S.q*.39;S.trafo=trafo0();S.base={mw:S.mw,st:S.st,gas:heat()};
const NORMAL={...S};
/* the air changes at once, and the condenser with it. The early warning must not take that for a fault, so its readings move along */
function setAir(v){const old=vac0();S.air=v;const d=vac0()-old;S.vac+=d;trail.v.vac=trail.v.vac.map(x=>x+d)}
function tripGT(text){S.mode='trip';S.mw=0;log(text,'r');ui()}
function step(dt){
 const T=S.t+=dt,n=Math.sin(T*2.3)*.12+Math.sin(T*5.1)*.07;
 S.mwh+=total()*dt/3600;
 if(S.mode=='run'){S.mw+=clamp(cap()*S.load*(1-.22*S.foul)*clamp((S.bar-8)/20,0,1)-S.mw,-25*dt,25*dt);S.vib+=(2.1+n-S.vib)*dt*3;S.temp+=(78+n*3-S.temp)*dt;S.oil+=(100-S.oil)*dt}
 if(S.mode=='fault'){S.f+=dt*S.pace;const k=S.f/12;S.vib=2.1+13*k*k+n*(1+k*4);S.temp=78+38*k;S.oil=100-38*Math.min(1,k*1.6);
  if(S.vib>LIMIT.vib[0]&&!S.alarm){S.alarm=true;log('Bearing 2 vibration above 9.3 mm/s','a')}
  if(S.vib>LIMIT.vib[1]){S.brgDue=true;tripGT('Gas turbine tripped. Fuel shut off, steam will fall')}}
 if(S.mode=='trip'){S.rpm*=Math.exp(-dt/5);if(S.rpm<15)S.rpm=0;S.vib=14.7*(S.rpm/3000);S.temp+=(35-S.temp)*dt*.12}
 if(S.mode=='start'){S.rpm=Math.min(3000,S.rpm+dt*420);S.oil+=(100-S.oil)*dt;S.temp+=(78-S.temp)*dt*.4;S.vib+=(2.1*S.rpm/3000+n-S.vib)*dt*3;
  if(S.rpm>=3000){S.mode='run';S.alarm=false;log('Gas turbine back on the grid','g');ui()}}
 S.vib=Math.max(0,S.vib);
 // the four faults of the training. Without them these readings stay normal
 {const w=S.wrong,k=w?((S.w+=dt*S.pace)/12)**2:0,to=(f,v)=>S[f]+=(v-S[f])*Math.min(1,dt*.8);to('bar',w=='gas'?32-14*k:32);to('foul',w=='com'?Math.min(k,1.1):S.dirt=S.dirty?Math.min(DIRT,S.dirt+dt*DIRT/DIRTY):0);to('level',w=='hrsg'?100-55*k:100);to('trafo',trafo0()+(w=='yard'?60*k:0))}
 // steam side follows the exhaust heat with a delay
 S.q+=(heat()*(1-eff()-.115)*(.5+S.level/200)-S.q)*dt/4;if(S.q<.5)S.q=0;
 const spin=S.sm!='trip'&&S.q>45;
 if(spin)S.srpm=Math.min(3000,S.srpm+dt*500);else{S.srpm*=Math.exp(-dt/6);if(S.srpm<15)S.srpm=0}
 const goal=spin&&S.srpm>=2999?S.q*stEff():0;S.st=goal?S.st+clamp(goal-S.st,-40*dt,30*dt):Math.max(0,S.st-(S.sm=='trip'?1e4:60)*dt);
 if(S.sm=='start'&&(goal||S.q<45)){S.sm='run';log(goal?'Steam turbine back on the grid':'Steam turbine ready, waiting for steam','g');ui()}
 if(S.sm=='fault'){S.g+=dt*S.pace;const k=S.g/12;S.cw=100-65*Math.min(1,k*1.6);S.vac=vac0()+160*k*k;
  if(S.vac>LIMIT.vac[0]&&!S.alarm2){S.alarm2=true;log('Condenser pressure above 120 mbar','a')}
  if(S.vac>LIMIT.vac[1]){S.sm='trip';S.pumpDue=true;log('Steam turbine tripped at 200 mbar','r');log('Standby pump started, steam bypasses the turbine','a');ui()}}
 else{S.cw+=(100-S.cw)*dt*.3;S.vac+=(vac0()+n*2-S.vac)*dt*.35}
 if(S.mode=='run'&&S.sm=='run')S.base={mw:S.mw,st:S.st,gas:heat()};
 if(S.drill)drillStep(dt);followSimulation();followLoss()}
