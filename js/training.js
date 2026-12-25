/* ---------- training: a hidden fault starts, find the area and act there before a turbine trips ----------
   Five faults, each faster than the one before. No page code, so it can be tested in Node.
   k: part where the player must act. alarm, trip: limits of the reading that shows the fault best. area: where that reading stands */
const DRILLS={
 brg:{act:'Start the spare oil pump',was:'Bearing 2 was losing oil',clue:'The oil flow fell first, then vibration and temperature rose.',name:'Bearing 2 vibration',unit:' mm/s',d:1,v:()=>S.vib,alarm:LIMIT.vib[0],trip:LIMIT.vib[1],area:'brg'},
 cool:{act:'Start the spare cooling pump',was:'A cooling water pump was failing',clue:'Less water flowed to the condenser, so the pressure there rose.',name:'Condenser pressure',unit:' mbar',d:0,v:()=>S.vac,alarm:LIMIT.vac[0],trip:LIMIT.vac[1],area:'st',steam:true},
 gas:{act:'Switch to the second filter',was:'A gas filter was blocked',clue:'The gas pressure fell, then the gas turbine made less power.',name:'Gas pressure',unit:' bar',d:1,v:()=>S.bar,alarm:24,trip:19,area:'gas'},
 com:{act:'Wash the compressor',was:'The compressor was dirty',clue:'The pressure ratio fell and so did the power, but the gas pressure stayed normal.',name:'Compressor pressure ratio',unit:'',d:1,v:()=>ratio(),alarm:15,trip:13.5,area:'com'},
 hrsg:{act:'Start the spare feed pump',was:'The feed pump of the boiler was failing',clue:'The water level fell, then the boiler made less steam.',name:'Boiler water level',unit:'%',d:0,v:()=>S.level,alarm:70,trip:50,area:'hrsg'},
 yard:{act:'Start the spare fans',was:'The fans of a transformer had stopped',clue:'It got hotter while the power stayed the same.',name:'Transformer temperature',unit:' °C',d:0,v:()=>S.trafo,alarm:95,trip:115,area:'yard'}};
/* actions that never help, so an action alone does not give the answer away */
const ACTS={st:'Open the steam bypass',water:'Start the spare water pump',bur:'Change the gas mix',tur:'Send more air to the blades',gen:'Start the spare generator cooler'};
for(const k in DRILLS)ACTS[k]=DRILLS[k].act;
const PACE=[75,65,55,48,42]; // seconds from the start of a fault to the trip
/* the training that runs: n (number of the fault, from 0), order, phase (calm: fault not started, on, done), wait, t (seconds since the fault began),
   alarm, wrong (actions that did not help), note (what the last action did), points (of each fault), fixed, top (best result before) */
let drill=null;
/* order: only for tests, else five of the six in random order */
function startDrill(order){
 if(!order){order=Object.keys(DRILLS);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}}
 drill={n:-1,order:order.slice(0,PACE.length),points:[]};nextDrill()}
function nextDrill(){
 clearTrail();Object.assign(S,NORMAL,{no:S.no,early:{},t:S.t,mwh:S.mwh,drill:true,hush:true});
 Object.assign(drill,{n:drill.n+1,phase:'calm',t:0,alarm:false,wrong:0,note:null,fixed:false});drill.wait=(drill.n?4:7)+Math.random()*7;S.pace=12/PACE[drill.n]}
function endDrill(){drill=null;Object.assign(S,{drill:false,hush:false,pace:1,wrong:'',w:0,foul:0,alarm3:false,bar:NORMAL.bar,level:NORMAL.level,trafo:NORMAL.trafo})}
/* every frame, after the readings are made */
function drillStep(dt){
 const d=drill,k=d.order[d.n],q=DRILLS[k],past=L=>q.trip>q.alarm?q.v()>L:q.v()<L;
 if(d.note)d.note.t+=dt;
 if(d.phase=='calm'&&(d.wait-=dt)<=0){d.phase='on';if(k=='brg'){S.mode='fault';S.f=0}else if(k=='cool'){S.sm='fault';S.g=0}else{S.wrong=k;S.w=0}}
 else if(d.phase=='on'){d.t+=dt;
  if(!d.alarm&&past(q.alarm)){d.alarm=true;S.hush=false;if(S.wrong){S.alarm3=true;log(`${q.name} ${q.trip>q.alarm?'above':'below'} ${q.alarm}${q.unit}`,'a')}ui()}
  if(S.wrong&&past(q.trip))tripGT('Gas turbine tripped. Fuel shut off, steam will fall');
  if(S.mode=='trip'||S.sm=='trip')score(0)}}
/* points for a fault: 100 at its start, falling to 40 at the trip, 15 less after the alarm, 20 less for each wrong action, but at least 5 */
const worth=(d=drill)=>Math.max(5,Math.round(100-60*Math.min(1,d.t/PACE[d.n])-(d.alarm?15:0)-20*d.wrong));
const sumUp=()=>drill.points.reduce((a,b)=>a+b,0);
function score(p){
 const d=drill;d.points.push(p);d.phase='done';d.note=null;S.hush=false;
 if(d.points.length==PACE.length){d.top=0;try{d.top=+localStorage.getItem('training')||0;if(sumUp()>d.top)localStorage.setItem('training',sumUp())}catch{}}
 ui()}
/* the player acts at part k. Acting before the fault has started is wrong too, and the answer does not say which it was */
function act(k){
 const d=drill;if(!d||d.phase=='done'||!ACTS[k]||d.note?.k==k&&d.note.t<2)return; // a double click counts once
 if(d.phase=='on'&&k==d.order[d.n]){const p=worth(),q=DRILLS[k];d.fixed=true;S.wrong='';S.alarm=S.alarm2=S.alarm3=false;if(S.mode=='fault')S.mode='run';if(S.sm=='fault')S.sm='run';log(q.was+'. Fixed','g');score(p);return}
 d.wrong++;d.note={k,t:0,text:'That did not help. 20 points less.'};ui()}
/* message over the 3D view: colour, title, text, and "go" with the text of its button */
function drillNotice(){
 const d=drill,q=DRILLS[d.order[d.n]],n=PACE.length,sum=sumUp(),at=`fault ${d.n+1} of ${n}`;
 if(d.phase=='done'){const p=d.points.at(-1),end=d.points.length==n,how=d.fixed?`${q.was}. ${q.clue}`:`Too late, a turbine tripped. ${q.was}. ${q.clue}`;
  return end?[d.fixed?C.teal:C.red,`Training done: ${sum} of ${n*100} points`,`Last fault ${p} points. ${how} ${sum>d.top?d.top?`New best, it was ${d.top}.`:'This is your first result.':`Your best is ${d.top}.`}`,'go','','Train again']
   :[d.fixed?C.teal:C.red,d.fixed?`Fixed after ${Math.round(d.t)} s: ${p} points`:'Turbine tripped: 0 points',how,'go','','Next fault']}
 if(d.alarm)return[C.red,`${q.name} ${q.v().toFixed(q.d)}${q.unit}`,`Past the alarm limit of ${q.alarm}. The ${q.steam?'steam':'gas'} turbine trips at ${q.trip}. Go to the cause and act.`];
 return[C.blue,`Training, ${at}${d.n?`, ${sum} points`:''}`,'A fault starts without a warning. Find the area where a reading leaves its normal value, then act there.']}
