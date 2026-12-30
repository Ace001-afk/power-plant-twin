/* ---------- live readings on the page: connects to an MQTT broker over a WebSocket (npm run live starts one) ----------
   live: null, or {r: the recording that grows (js/live.js), url, client, up: connected now, met: was connected before, timer}. The page only listens, it never sends anything to the plant */
let live=null;
const MQTT_JS=['https://cdn.jsdelivr.net/npm/mqtt@5.18.1/dist/mqtt.min.js','sha384-gf4djWDygxMaQPbjYqXMQ5debULwSwvKASjpxbwePfeJXOWp/h4naSWT4LEX5FwM'];
/* the program of the demo serves the page and the readings at the same address. From the public page it is the visitor's own computer */
const onSite=()=>location.protocol=='https:'||location.protocol=='file:',liveHome=()=>onSite()?'ws://localhost:5173/mqtt':`ws://${location.host}/mqtt`;
const liveNow=()=>{const d=new Date();return Math.floor(d/1000)-d.getTimezoneOffset()*60};
const mqttCode=()=>window.mqtt?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');[s.src,s.integrity]=MQTT_JS;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
function liveForm(){const on=!!live;$('liveform').hidden=false;$('livegate').disabled=on;setText($('livego'),on?'Disconnect':'Connect')}
function endLive(){if(!live)return;const q=live;live=null;clearInterval(q.timer);q.client?.end(true);liveForm()}
/* what the page says about the source */
function liveSay(){const {r,url,up}=live,where=new URL(url).host;setText($('kind'),!up?'Connection lost':r.made?'Live demo':'Live data');
 about([!up?'The connection was lost. Trying again.':r.made?'Live demo: a program makes up these readings and sends them every second over MQTT. They are not from a real plant.':`Live readings from ${where}.`,'The page only listens. It keeps the last two hours, until you close it or choose another source.'],false)}
function liveFail(text){endLive();liveForm();about([text],true)}
async function connectLive(url){
 let u;try{u=new URL(url)}catch{}if(!u||!/^wss?:$/.test(u.protocol))return liveFail('The address must begin with ws:// or wss://, for example '+liveHome());
 if(location.protocol=='https:'&&u.protocol=='ws:'&&!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))return liveFail('This page is encrypted, so the address must begin with wss://. Only this computer itself can be reached with ws://.');
 endLive();const q=live={r:liveRecording('Live readings'),url:u.href,client:null,up:false,met:false,timer:0};$('livegate').value=url;liveForm();about(['Connecting to '+u.host+' …']);
 try{await mqttCode()}catch{if(live==q)liveFail('The code for live readings could not be loaded. Check the connection to the internet and try again.');return}if(live!=q)return;
 const c=q.client=mqtt.connect(q.url,{reconnectPeriod:3000,connectTimeout:8000}),{r}=q,line=()=>{if(!loader.on&&live==q&&addLine(r,liveNow())){if(rec!=r){useSource(r,r.made);showSource(false)}else setTime(r.t1)}};
 c.on('connect',()=>{if(live!=q)return;q.up=q.met=true;c.subscribe(LIVE.topic+'+');if(rec==r)liveSay();else about(['Connected. Waiting for readings of gt_mw and st_mw.'])});
 c.on('close',()=>{if(live!=q)return;if(!q.met)return liveFail(`Nothing answers at ${u.host}. Start the live demo with "npm run live" in the folder of the project, then connect again.${location.protocol=='https:'&&u.protocol=='ws:'?' If it is running, the browser may have blocked it: allow access to the local network for this page, or open http://localhost:5173/#live=1 instead.':''}`);if(q.up){q.up=false;if(rec==r)liveSay();else about(['The connection was lost. Trying again.'])}});
 c.on('error',()=>{}); // close follows
 c.on('message',(topic,data,packet)=>{if(live!=q)return;
  if(topic==LIVE.topic+'about'){let made=false;try{made=JSON.parse(data).made===true}catch{}if(made&&!r.made){r.made=true;if(rec==r)useSource(r,true)}return} // once made up, always called so
  if(topic==LIVE.topic+'messages')return takeMessages(r,data);
  if(packet.retain)return; // an old reading that the broker has kept, not a new one
  takeReading(r,topic,data);if(liveNow()-r.t1>2&&r.t1)line()}); // a browser slows the timer down while the page is in the background
 q.timer=setInterval(line,1000)}
$('liveform').onsubmit=e=>{e.preventDefault();if(!live)connectLive($('livegate').value.trim());else if(rec==live.r)useSource(null);else{endLive();intro()}};
/* the button among the sources shows the address first */
function showLive(){if(live)return;$('livegate').value||=liveHome();liveForm();about(['Shows readings from sensors as they arrive. To try it, start the made-up sensors with "npm run live" in the folder of the project.',[Object.assign(document.createElement('a'),{href:'https://github.com/ace001-afk/power-plant-twin/blob/main/live/README.md',target:'_blank',rel:'noopener',textContent:'How to connect sensors'})]])}
