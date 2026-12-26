// writes two made-up days of the plant, to show how playback, expected values and the comparison work. Run: node data/make-example.js
// example-day.csv, 14 March: morning ramp, a cooling pump fault that only gives an alarm (10:05), a bearing 2 fault that trips the gas turbine (17:3x), restart in the evening
// example-later.csv, 28 March: bearing 2 is new and the pump is repaired, so nothing fails. But the compressor has become dirty: the gas turbine burns 3% more gas.
// It is also a warm day, which takes output and raises the condenser pressure without any loss
const fs=require('fs'),path=require('path'),H=3600,at=(h,m=0)=>h*H+m*60;
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const line=(p,t)=>{let i=0;while(i<p.length-2&&t>=p[i+1][0])i++;return lerp(p[i][1],p[i+1][1],clamp((t-p[i][0])/(p[i+1][0]-p[i][0]),0,1))};
/* date, seed: of the noise, load: set point in % over the day, vib: added vibration, base: vibration of the bearing without a fault, fast: times with a line every 10 s,
   pump: when pump 1 fails, dirt: part of the efficiency that is lost, air: average temperature and how far it swings to each side, coldest in the night, in °C */
const DAYS={
 'example-day.csv':{date:Date.UTC(2026,2,14),seed:11,load:[[0,62],[at(2),58],[at(5,20),60],[at(6,40),88],[at(8,30),96],[at(12),94],[at(13,30),90],[at(16),95],[at(17,14),95],[at(17,22),82],[at(24),82]],
  vib:[[0,0],[at(14),0],[at(15,30),1.1],[at(16,30),3.4],[at(17,8),7.1],[at(17,24),10.6],[at(17,34),14.6]],base:2.05,fast:[[at(10),at(10,50)],[at(17),at(18,10)],[at(20,5),at(21,40)]],pump:at(10,5),dirt:0,air:[15,4]},
 'example-later.csv':{date:Date.UTC(2026,2,28),seed:29,load:[[0,64],[at(2),59],[at(5),60],[at(6,30),86],[at(8,20),95],[at(11,30),95],[at(13,20),88],[at(15,40),94],[at(20,30),96],[at(22),80],[at(24),70]],
  vib:[[0,0],[at(24),0]],base:1.45,fast:[],pump:Infinity,dirt:.032,air:[25,6]}};
function make(file,{date,seed,load,vib,base,fast,pump,dirt,air}){
 const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647-.5};
 const s={mw:288*load[0][1]/100,q:300,st:117,rpm:3000,srpm:3000,vib:base+.05,temp:77,oil:100,cw:100,vac:42},wob={};if(!dirt)s.mw=178;let trip=0,sync=0,stSync=false,standby=0;
 const noise=(k,size,dt)=>{wob[k]=(wob[k]||0)*Math.exp(-dt/40)+rnd()*size*Math.sqrt(dt/10);return wob[k]};
 const out=['# Example data, made up by data/make-example.js to show how playback works. Not from a real plant.','time,load_setpoint_pct,gt_mw,gt_rpm,fuel_kg_s,bearing2_vibration_mm_s,bearing2_temp_c,bearing2_oil_pct,steam_kg_s,st_mw,st_rpm,cooling_flow_pct,condenser_mbar,air_temp_c'];
 const dt=5;for(let t=0;t<=86400;t+=dt){
  const again=at(20,10),down=trip&&t<again,run=!trip||sync;let set=down||trip&&!sync?0:line(load,t);if(sync)set=line([[sync,18],[sync+at(0,25),45],[sync+at(1,20),78],[at(24),70]],t);
  // weather, with the formulas of js/simulation.js: warm air is thinner, so the gas turbine makes less, and the cooling water is warmer
  const day=Math.sin((t/86400-.35)*2*Math.PI),out15=air[0]+air[1]*day-15,cap=288*(1-.0065*out15);
  // gas turbine
  const goal=cap*set/100;s.mw=run?s.mw+clamp(goal-s.mw,-14/60*dt,11/60*dt):0;
  if(down)s.rpm=Math.max(3,s.rpm*Math.exp(-dt/260));else if(trip&&!sync){const u=t-again;s.rpm=u<420?Math.min(820,3+u*4):Math.min(3000,820+(u-420)*4.6);if(s.rpm>=3000&&u>960){sync=t;s.mw=12}}else s.rpm=3000+noise('rpm',2,dt);
  const x=trip?0:line(vib,t);s.vib=(base+x)*(trip&&!sync?s.rpm/3000:1)*(trip&&down?6.6:1)+Math.abs(noise('vib',.12+x*.03,dt));
  s.oil+=((trip?100:100-x*2.7)-s.oil)*dt/90;s.temp+=((s.rpm<500?38:77+x*2.35)-s.temp)*dt/(s.rpm<500?1500:300);
  const eff=.387*(1-.0017*out15)*(1-dirt)*(1-.4*(1-clamp(s.mw/cap,.4,1))),lit=trip&&!sync&&s.rpm>900,fuel=s.mw>1?s.mw/eff/49*(1+noise('fuel',.004,dt)):lit?lerp(1.6,3.4,(s.rpm-900)/2100):0,heat=fuel*49;
  // cooling water: when pump 1 fails, the standby pump takes over once the condenser alarm comes
  if(t>=pump&&!standby)s.cw+=(61-s.cw)*dt/110;else s.cw+=(100-s.cw)*dt/80;
  s.vac+=(((38+9*s.q/350)*Math.exp(.022*out15)+(100-s.cw)*3.1)-s.vac)*dt/(s.cw<90?330:260);if(s.vac>127&&!standby)standby=t;
  // steam side follows the exhaust heat
  s.q+=(Math.max(0,heat*(1-(s.mw>1?eff:0)-.115))-s.q)*dt/(heat<5?480:380);
  if(s.q<60&&trip)stSync=false;else if(!trip)stSync=true;if(trip&&sync&&s.q>95&&s.srpm>=2999)stSync=true;
  const spin=stSync||trip&&sync&&s.q>95;s.srpm=stSync?3000+noise('srpm',2,dt):spin?Math.min(3000,s.srpm+dt*4.5):Math.max(3,s.srpm*Math.exp(-dt/420));
  const p=stSync?s.q*.39*(1-(s.vac-42)*.0011):0;s.st=stSync?s.st+clamp(p-s.st,-20/60*dt,9/60*dt):0;
  if(!trip&&s.vib>14.8&&t%10==0)trip=t; // the line with the reading that trips it is written too
  if(t%60==0||t%10==0&&fast.some(([a,b])=>t>=a&&t<=b)){const d=new Date(date+t*1000).toISOString().slice(0,19).replace('T',' '),mw=s.mw>1?s.mw+noise('mw',.5,dt):0;
   out.push([d,set.toFixed(0),mw.toFixed(1),s.rpm.toFixed(0),fuel.toFixed(2),s.vib.toFixed(2),s.temp.toFixed(1),s.oil.toFixed(1),(s.q/3.3).toFixed(1),(s.st>1?s.st+noise('st',.3,dt):0).toFixed(1),s.srpm.toFixed(0),s.cw.toFixed(1),(s.vac+noise('vac',.3,dt)).toFixed(1),(out15+15).toFixed(1)].join(','))}
 }
 fs.writeFileSync(path.join(__dirname,file),out.join('\n')+'\n')}
for(const f in DAYS)make(f,DAYS[f]);
