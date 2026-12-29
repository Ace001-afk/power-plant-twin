// Made-up sensors: runs the simulation of the page (js/simulation.js) here and sends its readings over MQTT, one topic for each sensor.
// Real sensors can take its place: whatever sends the same topics is shown the same way
import {readFileSync} from 'node:fs';
import mqtt from 'mqtt';

const TAKES=240; // seconds from the beginning of a fault to the trip
export function startSensors(url,say=console.log){
 const top={},hooks={followSimulation(){},followLoss(){},drillStep(){},ui(){},trail:{v:{vac:[]}},document:{},matchMedia:()=>({matches:false}),
  log(text){top.vib=Math.max(top.vib||0,plant.S.vib+.1);top.vac=Math.max(top.vac||0,plant.S.vac+.5);say('  '+text)}}; // a trip lasts an instant, its reading must be sent too
 const code=readFileSync(new URL('../js/simulation.js',import.meta.url),'utf8');
 const plant=new Function(...Object.keys(hooks),code+'\nreturn{S,step,setAir,fuel,steam}')(...Object.values(hooks)),{S}=plant;S.pace=12/TAKES;
 const peaks=[0,0,0]; // like a real vibration monitor: the highest value of the last 3 seconds
 const near=(v,by)=>v+(Math.random()+Math.random()-1)*by;
 // the readings that can trip a turbine go first, so they are never behind the output. Columns and units: data/README.md
 const readings=()=>({bearing2_vibration_mm_s:[Math.max(...peaks),2],condenser_mbar:[Math.max(S.vac,top.vac||0),1],gt_mw:[S.mw>1?near(S.mw,.4):0,1],st_mw:[S.st>1?near(S.st,.2):0,1],gt_rpm:[S.rpm,0],st_rpm:[S.srpm,0],
  fuel_kg_s:[plant.fuel(),2],steam_kg_s:[plant.steam(),1],bearing2_temp_c:[S.temp,1],bearing2_oil_pct:[S.oil,1],cooling_flow_pct:[S.cw,1],load_setpoint_pct:[S.load*100,1],air_temp_c:[S.air,1]});
 const client=mqtt.connect(url,{clientId:'made-up-sensors'});let silent=false,n=0;
 // retained, so a page that connects later knows it too
 client.on('connect',()=>client.publish('plant/about',JSON.stringify({made:true}),{retain:true}));client.on('error',e=>say('Sensors: '+e.message));
 const timer=setInterval(()=>{
  n++;S.load=.92+.04*Math.sin(n/300);plant.setAir(18+3*Math.sin(n/900));top.vib=top.vac=0;let high=0;for(let i=0;i<20;i++){plant.step(.05);high=Math.max(high,S.vib)}peaks.shift();peaks.push(Math.max(high,top.vib));
  const now=readings();if(silent)delete now.bearing2_vibration_mm_s;if(client.connected)for(const k in now)client.publish('plant/'+k,now[k][0].toFixed(now[k][1]))},1000);
 const acts={
  b(){if(S.mode!='run')return'The gas turbine is not running normally. Type n first.';S.mode='fault';S.f=0;return`Bearing fault begins. Alarm in about 3 minutes, trip in about ${TAKES/60}.`},
  p(){if(S.sm!='run'||S.mode!='run')return'The steam turbine is not running normally. Type n first.';S.sm='fault';S.g=0;return`Cooling pump begins to fail. Alarm in about 3 minutes, trip in about ${TAKES/60}.`},
  s(){silent=!silent;return silent?'The vibration sensor is silent now. Type s again to bring it back.':'The vibration sensor sends again.'},
  n(){silent=false;S.alarm=S.alarm2=false;if(S.mode!='run'&&S.mode!='start')S.mode=S.mode=='trip'?'start':'run';if(S.sm!='run'&&S.sm!='start')S.sm=S.sm=='trip'?'start':'run';return'Back to normal. A turbine that has tripped starts again.'}};
 return{act:k=>Object.hasOwn(acts,k)?acts[k]():undefined,stop(){clearInterval(timer);client.end(true)}}}
