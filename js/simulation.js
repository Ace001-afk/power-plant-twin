const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const C={amber:'#f2a93b',teal:'#41d9b5',blue:'#4fa8ea',red:'#ff5a52',steam:'#e9eef3',power:'#ffd97a'};

/* ---------- simulation: step() makes the readings, or a recording does (js/playback.js) ----------
   Gas turbine: mw, rpm, vib, temp, oil. Steam side: q (heat into steam, MW), st (MW), srpm, cw (cooling flow %), vac (condenser, mbar).
   Only with a recording: fuel (kg/s), hot (bearing 2 temperature alarm), gap (nothing recorded now), no (fields without a reading now).
   base: output of both turbines and heat in the gas in MW, before the fault of the simulation (js/cost.js).
   early: early warnings by field, {limit, a, b}: the limit is expected in a to b seconds (js/forecast.js) */
let rec=null,recT=0; // the recording that is played back (null while the page simulates) and the time shown
const LIMIT={vib:[9.3,14.7],vac:[120,200],temp:[107]}; // alarm, trip
const S={mode:'run',t:0,load:.92,mw:265,rpm:3000,vib:2.1,temp:78,oil:100,mwh:0,alarm:false,q:352,st:137,srpm:3000,sm:'run',g:0,cw:100,vac:45,alarm2:false,fuel:null,hot:false,gap:false,no:new Set(),early:{}};
const now0=new Date();S.mwh=(now0.getHours()+now0.getMinutes()/60)*395;
const eff=()=>S.fuel>0?clamp(S.mw/S.fuel/49,0,.6):.387*(1-.4*(1-clamp(S.mw/288,.4,1)));
const on=()=>S.mw>1,heat=()=>S.fuel!=null?S.fuel*49:on()?S.mw/eff():0,fuel=()=>heat()/49;
const fire=()=>on()?lerp(1180,1400,clamp((S.mw/288-.4)/.6,0,1)):lerp(30,300,S.rpm/3000);
const exh=()=>on()?600:lerp(30,240,S.rpm/3000);
const comp=()=>lerp(20,410,(S.rpm/3000)**2);
const total=()=>S.mw+S.st,steam=()=>S.q/3.3,rejected=()=>Math.max(0,S.q-S.st);
S.q=heat()*(1-eff()-.115);S.st=S.q*.39;S.base={mw:S.mw,st:S.st,gas:heat()};
function step(dt){
 const T=S.t+=dt,n=Math.sin(T*2.3)*.12+Math.sin(T*5.1)*.07;
 S.mwh+=total()*dt/3600;
 if(S.mode=='run'){S.mw+=clamp(288*S.load-S.mw,-25*dt,25*dt);S.vib+=(2.1+n-S.vib)*dt*3;S.temp+=(78+n*3-S.temp)*dt;S.oil+=(100-S.oil)*dt}
 if(S.mode=='fault'){S.f+=dt;const k=S.f/12;S.vib=2.1+13*k*k+n*(1+k*4);S.temp=78+38*k;S.oil=100-38*Math.min(1,k*1.6);
  if(S.vib>LIMIT.vib[0]&&!S.alarm){S.alarm=true;log('Bearing 2 vibration above 9.3 mm/s','a')}
  if(S.vib>LIMIT.vib[1]){S.mode='trip';S.mw=0;log('Gas turbine tripped. Fuel shut off, steam will fall','r');ui()}}
 if(S.mode=='trip'){S.rpm*=Math.exp(-dt/5);if(S.rpm<15)S.rpm=0;S.vib=14.7*(S.rpm/3000);S.temp+=(35-S.temp)*dt*.12}
 if(S.mode=='start'){S.rpm=Math.min(3000,S.rpm+dt*420);S.oil+=(100-S.oil)*dt;S.temp+=(78-S.temp)*dt*.4;S.vib+=(2.1*S.rpm/3000+n-S.vib)*dt*3;
  if(S.rpm>=3000){S.mode='run';S.alarm=false;log('Gas turbine back on the grid','g');ui()}}
 S.vib=Math.max(0,S.vib);
 // steam side follows the exhaust heat with a delay
 S.q+=(heat()*(1-eff()-.115)-S.q)*dt/4;if(S.q<.5)S.q=0;
 const spin=S.sm!='trip'&&S.q>45;
 if(spin)S.srpm=Math.min(3000,S.srpm+dt*500);else{S.srpm*=Math.exp(-dt/6);if(S.srpm<15)S.srpm=0}
 const goal=spin&&S.srpm>=2999?S.q*.39:0;S.st=goal?S.st+clamp(goal-S.st,-40*dt,30*dt):Math.max(0,S.st-(S.sm=='trip'?1e4:60)*dt);
 if(S.sm=='start'&&(goal||S.q<45)){S.sm='run';log(goal?'Steam turbine back on the grid':'Steam turbine ready, waiting for steam','g');ui()}
 if(S.sm=='fault'){S.g+=dt;const k=S.g/12;S.cw=100-65*Math.min(1,k*1.6);S.vac=45+160*k*k;
  if(S.vac>LIMIT.vac[0]&&!S.alarm2){S.alarm2=true;log('Condenser pressure above 120 mbar','a')}
  if(S.vac>LIMIT.vac[1]){S.sm='trip';log('Steam turbine tripped at 200 mbar','r');log('Standby pump started, steam bypasses the turbine','a');ui()}}
 else{S.cw+=(100-S.cw)*dt*.3;S.vac+=(45+n*2-S.vac)*dt*.35}
 if(S.mode=='run'&&S.sm=='run')S.base={mw:S.mw,st:S.st,gas:heat()};
 followSimulation()}
