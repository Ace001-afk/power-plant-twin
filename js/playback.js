/* ---------- playback: a recording fills S in place of step() ---------- */
const SPEEDS=[1,10,60,600,3600];
let playing=false,speed=600,shown='',told=-1;
$('speed').innerHTML=SPEEDS.map(v=>`<option value="${v}">${v>1?fmt(v)+'×':'Real time'}</option>`).join('');
const rated=()=>clamp(S.mw/288,0,1);
/* all readings at time x. A sensor that is not in the file gets a normal value for the 3D view only, the panels then say No data */
function setTime(x){
 recT=clamp(x,rec.t0,rec.t1);const r={};S.no.clear();
 for(const [k] of Object.values(COLUMNS)){const c=rec.ch[k];if(!c){S.no.add(k);continue}const q=valueAt(c,recT);r[k]=q.v;if(!q.ok)S.no.add(k)}
 const i=find(rec.t,recT);
 S.mw=r.mw;S.st=r.st;S.rpm=r.rpm??(on()?3000:0);S.srpm=r.srpm??(S.st>1?3000:0);S.vib=r.vib??2.1*S.rpm/3000;S.temp=r.temp??78;S.oil=r.oil??100;S.cw=r.cw??100;S.vac=r.vac??45;S.load=r.load??rated();
 S.fuel=r.fuel??null;S.air=15;for(const k of ['bar','level','trafo'])S.no.add(k); // no columns for these
 S.q=r.q??heat()*(1-eff()-.115);
 S.mode=rec.gt[i];S.sm=rec.st[i];S.hot=rec.hot[i];S.alarm=S.mode=='fault';S.alarm2=S.sm=='fault';S.gap=S.no.has('mw')&&S.no.has('st');const tripped=u=>rec.faults.some(f=>f.unit==u&&f.trip<=recT);S.brgDue=tripped('gt');S.pumpDue=tripped('st');
 S.early={};for(const k in rec.early)if(!S.no.has(k))S.early[k]=ahead(rec.early[k],recT);
 S.f=12*Math.sqrt(clamp((S.vib-2.1)/13,0,1)); // makes the bearing glow as strongly as the vibration asks for
 {const j=Math.min(i+1,rec.t.length-1),d=rec.t[j]-rec.t[i];S.mwh=lerp(rec.mwh[i],rec.mwh[j],d?(recT-rec.t[i])/d:0)}
 // output chart: the last 6 hours, or the time since the recording started
 histT=Math.max(rec.t0,recT-21600);hist.forEach((h,n)=>{const at=lerp(histT,recT,n/60);h[0]=valueAt(rec.ch.mw,at).v;h[1]=valueAt(rec.ch.st,at).v});
 const n=rec.events.filter(e=>e.t<=recT).length;if(n!=told){told=n;$('log').replaceChildren();for(const e of rec.events.slice(Math.max(0,n-20),n))log(e.text,e.k,clock(e.t))}
 const key=[S.mode,S.sm,S.hot,S.gap,soonest()?.[0]].join();if(key!=shown){shown=key;ui()}
 timeline()}
/* the next warning, alarm, trip, stop or start, shown from a few seconds before it happens */
const lead=()=>Math.min(3600,speed*3),nextEvent=()=>rec.events.find(e=>e.k&&e.t-lead()>recT+1e-3);
function timeline(){
 if(document.activeElement!=$('seek')||playing)$('seek').value=recT-(rec?rec.t0:0);$('seek').setAttribute('aria-valuetext',rec?`${clock()} ${day(recT)}`:`${clock()}, ${STEPS[boot.n].n}`);
 const [b,s]=$('when').children;setText(b,clock());setText(s,rec&&day(recT)||'since the start');$('next').disabled=rec?!nextEvent():bootDone()}
function setPlaying(v){playing=v;$('run').setAttribute('aria-label',v?'Pause':'Play');$('run').innerHTML=`<svg viewBox="0 0 24 24"><path d="${v?'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z':'M8 5l11 7-11 7z'}"/></svg>`}
function replay(dt){S.t+=dt;if(!playing)return;setTime(recT+dt*speed);if(recT>=rec.t1){setPlaying(false);panels()}}

/* ---------- choosing the source ---------- */
const about=(lines,bad)=>{const p=$('about');p.classList.toggle('bad',!!bad);p.replaceChildren(...lines.map(l=>{const s=document.createElement('span');s.append(...[l].flat());return s}))};
/* ---------- start of the plant (js/startup.js): it uses the same play bar, recT is the time since it began ---------- */
function bootTo(x){
 recT=clamp(x,0,DONE*60);const m=recT/60,n=stepAt(m),old=STEPS[boot.n],s=STEPS[n];Object.assign(S,bootAt(m),{mwh:minute(boot.made,m)});
 hist.forEach((h,i)=>{h[0]=minute(boot.mw,m*i/60);h[1]=minute(boot.st,m*i/60)});boot.n=n;
 const key=[n,S.mode,S.sm,bootDone()].join();
 // the view goes along with the steps as long as the area of the step is selected
 if(old!=s&&(!old||sel==old.area)){if(s.xray){boot.had=xrT;xrT=1}else if(old?.xray)xrT=boot.had;pick(s.area)}else if(key!=boot.key)ui();boot.key=key;
 timeline()}
/* x: seconds since it began */
function showStart(x=0,run=true){
 useSource(null);costOn=serviceOn=false;makeBoot();S.boot=true;$('seek').max=DONE*60;$('seek').step=60;
 $('line').firstElementChild.innerHTML=(p=>`<path d="M0 40L${p}L1000 40Z" fill="${C.teal}" fill-opacity=".16"/><path d="M${p}" fill="none" stroke="${C.teal}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`)(boot.mw.map((v,i)=>`${(i/DONE*1000).toFixed(1)} ${(39-(v+boot.st[i])/TOP*36).toFixed(1)}`).join('L'))+STEPS.slice(1).map(s=>`<path d="M${(s.at/DONE*1000).toFixed(1)} 0V40" stroke="${C.blue}" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('');
 setText($('energy'),'Energy made, MWh');setText($('next'),'Next step');$('play').classList.add('steps');
 about([`Simulated: a start two days after the plant stopped. ${DONE/60} hours in about ${Math.round(STEPS.reduce((a,s)=>a+s.show,0)/60)} minutes. Times and values are examples.`]);
 setPlaying(run);bootTo(x);panels()}
function bootStep(dt){S.t+=dt;if(!playing)return;bootTo(recT+dt*bootSpeed());if(bootDone()){setPlaying(false);panels()}}
$('steps').onclick=e=>{const b=e.target.closest('[data-step]');if(b){const s=STEPS[b.dataset.step],ended=bootDone();if(sel!=s.area)sel=STEPS[boot.n].area;bootTo(s.at*60);if(sel!=s.area)pick(s.area);if(ended)setPlaying(true);panels()}}; // after the end a step plays from there, while paused it stays paused
const template=()=>{const a=document.createElement('a');a.href='data/example-day.csv';a.download='example-day.csv';a.textContent='Get the example file';return a};
const intro=()=>about([['Open a CSV file to play back your own readings. It stays on this device. ',template(),' to see the columns.']]);
/* what differs between a simulation and a recording on the page. r: the recording or null, made: it is the made-up example */
function useSource(r,made){
 endDrill();boot=null;S.boot=false;rec=r;look=-1;told=-1;shown='';S.no.clear();
 for(const b of document.querySelectorAll('[data-s]'))b.setAttribute('aria-pressed',b.dataset.s==(r?made?'example':'file':'sim'));
 setText($('next'),'Next event');$('play').classList.remove('steps');
 setText($('kind'),r?made?'Example data':'Recorded data':'Simulated data');setText($('energy'),r?'Energy recorded, MWh':'Energy today, MWh');
 setText($('foot'),(r?`${made?'Made-up example data':'Readings from '+r.name}. Gas temperatures, air and water flows and forecasts are estimates. `:'All readings are simulated. ')+'Limits are examples and the layout is simplified.');
 if(r){r.made=!!made;const long=r.t1-r.t0;speed=SPEEDS.find(v=>long/v<=300)||3600;$('speed').value=speed;$('seek').max=long;$('seek').step=long>7200?60:1;
  const top=Math.max(450,...Array.from({length:401},(_,i)=>{const x=lerp(r.t0,r.t1,i/400);return valueAt(r.ch.mw,x).v+valueAt(r.ch.st,x).v})),pts=Array.from({length:401},(_,i)=>{const x=lerp(r.t0,r.t1,i/400);return`${i*2.5} ${(39-(valueAt(r.ch.mw,x).v+valueAt(r.ch.st,x).v)/top*36).toFixed(1)}`}).join('L');
  $('line').firstElementChild.innerHTML=`<path d="M0 40L${pts}L1000 40Z" fill="${C.teal}" fill-opacity=".16"/><path d="M${pts}" fill="none" stroke="${C.teal}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`+r.events.filter(e=>'war'.includes(e.k||'-')).map(e=>`<path d="M${((e.t-r.t0)/long*1000).toFixed(1)} 0V40" stroke="${e.k=='r'?C.red:C.amber}" stroke-width="2"${e.k=='w'?' stroke-dasharray="4 3"':''} vector-effect="non-scaling-stroke"/>`).join('');
  const time=r.date?`${day(r.t0)}, ${clock(r.t0).slice(0,5)} to ${day(r.t1)==day(r.t0)?'':day(r.t1)+', '}${clock(r.t1).slice(0,5)}.`:`${clock(r.t1)} long.`;
  about(made?['Made up, not from a real plant. A cooling pump fails in the morning, a bearing trips the gas turbine in the afternoon.',[template(),' as a pattern.']]:[`${r.name}: ${time}`,...r.notes]);
  setPlaying(true);setTime(r.t0)}
 else{clearTrail();Object.assign(S,NORMAL,{no:S.no,early:{},t:S.t,load:$('load').value/100,air:+$('air').value,mwh:(new Date().getHours()+new Date().getMinutes()/60)*395});S.vac=vac0();flat();playing=false;$('log').replaceChildren();log('Plant running normally','g');intro()}
 ui()}
async function openText(get,name,made){
 try{const text=await get();useSource(readRecording(text,name),made)}
 catch(e){if(!e.plain)console.error(e);about([e.plain?e.message:made?'The example file could not be loaded. Check the connection and try again.':'This file could not be read.',...made?[]:[[template(),' to see the columns.']]],true)}}
/* Excel can save text as UTF-16, everything else is read as UTF-8 */
const fileText=async f=>{if(f.size>1e8)fail('This file is larger than 100 MB. Export a shorter time.');const b=await f.arrayBuffer(),[x,y]=new Uint8Array(b);return new TextDecoder(x==255&&y==254?'utf-16le':x==254&&y==255?'utf-16be':'utf-8').decode(b)};
const example=()=>openText(async()=>{const r=await fetch('data/example-day.csv');if(!r.ok)throw Error(r.status);return r.text()},'example-day.csv',true);
document.querySelector('.three').onclick=e=>{const k=e.target.closest('button')?.dataset.s;
 if(k=='sim'){if(rec||S.boot)useSource(null);else intro()}
 if(k=='example')example();
 if(k=='file')$('file').click()};
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openText(()=>fileText(f),f.name)};
$('run').onclick=()=>{if(!playing&&S.boot&&bootDone())bootTo(0);else if(!playing&&rec&&recT>=rec.t1)setTime(rec.t0);setPlaying(!playing)};
$('seek').oninput=e=>{if(rec)setTime(rec.t0+ +e.target.value);else bootTo(+e.target.value);panels()};
$('next').onclick=()=>{if(S.boot){bootTo((STEPS[boot.n+1]?.at??DONE)*60);panels();return}const e=nextEvent();if(e){setTime(e.t-lead());panels()}};
$('speed').onchange=e=>{speed=+e.target.value;timeline()};
intro();
