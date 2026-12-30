/* ---------- playback: a recording fills S in place of step() ---------- */
const SPEEDS=[1,10,60,600,3600];
let playing=false,speed=600,shown='',told=-1;
$('speed').innerHTML=SPEEDS.map(v=>`<option value="${v}">${v>1?fmt(v)+'×':'Real time'}</option>`).join('');
const rated=()=>clamp(S.mw/cap(),0,1);
/* all readings at time x. A sensor that is not in the file gets a normal value for the 3D view only, the panels then say No data */
function fill(from,x){
 const r={},i=find(from.t,x);S.no.clear();
 for(const [k] of Object.values(COLUMNS)){const c=from.ch[k];if(!c){S.no.add(k);continue}const q=valueAt(c,x);r[k]=q.v;if(!q.ok)S.no.add(k)}
 S.air=r.air<=60?r.air:15;if(!(r.air<=60))S.no.add('air');S.mw=r.mw;S.st=r.st;S.rpm=r.rpm??(on()?3000:0);S.srpm=r.srpm??(S.st>1?3000:0);S.vib=r.vib??2.1*S.rpm/3000;S.temp=r.temp??78;S.oil=r.oil??100;S.cw=r.cw??100;S.vac=r.vac??45;S.load=r.load??rated();
 S.fuel=r.fuel??null;for(const k of ['bar','level','trafo'])S.no.add(k); // no columns for these
 S.q=r.q??heat()*(1-eff()-.115);
 S.mode=from.gt[i];S.sm=from.st[i];S.hot=from.hot[i];S.alarm=S.mode=='fault';S.alarm2=S.sm=='fault';S.gap=S.no.has('mw')&&S.no.has('st');return i}
/* the page shows time x of the recording */
function setTime(x){
 recT=clamp(x,rec.t0,rec.t1);const i=fill(rec,recT),tripped=u=>rec.faults.some(f=>f.unit==u&&f.trip<=recT);S.brgDue=tripped('gt');S.pumpDue=tripped('st');
 S.early={};for(const k in rec.early)if(!S.no.has(k))S.early[k]=ahead(rec.early[k],recT);
 S.slow=lossSeen(rec.grid,recT);
 S.f=12*Math.sqrt(clamp((S.vib-2.1)/13,0,1)); // makes the bearing glow as strongly as the vibration asks for
 {const j=Math.min(i+1,rec.t.length-1),d=rec.t[j]-rec.t[i];S.mwh=lerp(rec.mwh[i],rec.mwh[j],d?(recT-rec.t[i])/d:0)}
 // output chart: the last 6 hours, or the time since the recording started
 histT=Math.max(rec.t0,recT-(rec.live?600:21600));hist.forEach((h,n)=>{const at=lerp(histT,recT,n/60);h[0]=valueAt(rec.ch.mw,at).v;h[1]=valueAt(rec.ch.st,at).v});
 const n=rec.events.filter(e=>e.t<=recT).length;if(n!=told){told=n;$('log').replaceChildren();for(const e of rec.events.slice(Math.max(0,n-20),n))log(e.text,e.k,clock(e.t),e.note)}
 const key=[S.mode,S.sm,S.hot,S.gap,soonest()?.[0],S.slow?.k].join();if(key!=shown){shown=key;ui()}
 timeline()}
/* the next warning, alarm, trip, stop, start or note, shown from a few seconds before it happens */
const lead=()=>Math.min(3600,speed*3),nextEvent=()=>rec.events.find(e=>e.k&&e.t-lead()>recT+1e-3);
function timeline(){
 if(document.activeElement!=$('seek')||playing)$('seek').value=recT-(rec?rec.t0:0);$('seek').setAttribute('aria-valuetext',rec?`${clock()} ${day(recT)}`:`${clock()}, ${film.steps[film.n].n}`);
 const [b,s]=$('when').children;setText(b,clock());setText(s,rec?day(recT)||'since the start':film.since);$('next').disabled=rec?!nextEvent():filmDone();if(noting&&rec)noteLabel()}
function setPlaying(v){playing=v;$('run').setAttribute('aria-label',v?'Pause':'Play');$('run').innerHTML=`<svg viewBox="0 0 24 24"><path d="${v?'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z':'M8 5l11 7-11 7z'}"/></svg>`}
function replay(dt){S.t+=dt;if(!playing)return;setTime(recT+dt*speed);if(recT>=rec.t1){setPlaying(false);panels()}}

/* ---------- choosing the source ---------- */
const about=(lines,bad)=>{const p=$('about');p.classList.toggle('bad',!!bad);if(bad)showSource(true);saidNotes('');p.replaceChildren(...lines.map(l=>{const s=document.createElement('span');s.append(...[l].flat());return s}))};
/* ---------- films (js/films.js) use the same play bar, recT is the time since the film began ---------- */
function filmTo(x){
 recT=clamp(x,0,film.end*60);const m=recT/60,n=stepAt(m),old=film.steps[film.n],s=film.steps[n];Object.assign(S,film.at(m),{mwh:minute(film.made,m)});
 hist.forEach((h,i)=>{h[0]=minute(film.mw,m*i/60);h[1]=minute(film.st,m*i/60)});film.n=n;
 const key=[n,S.mode,S.sm,filmDone()].join();
 // the view goes along with the steps as long as the area of the step is selected
 const along=old!=s&&(!old||s.area&&sel==old.area);if(old!=s)offXray();if(along&&s.xray){film.had=xrT;xrT=1}if(along)(old?follow:pick)(s.area||'all');else if(key!=film.key)ui();film.key=key;
 timeline()}
/* X-ray that a step has switched on goes back to what it was before */
const offXray=()=>{if(film&&film.had>=0){xrT=film.had;film.had=-1}};
/* k: which film, x: seconds since it began */
function showFilm(k,x=0,run=true){
 useSource(null);costOn=serviceOn=washOn=false;histT=0;makeFilm(k);const {end,steps,mw,st}=film;$('seek').max=end*60;$('seek').step=60;stepList();moreBox();
 const px=x=>(x/end*1000).toFixed(1),pts=mw.map((v,x)=>`${px(x)} ${(39-(v+st[x])/TOP*36).toFixed(1)}`).join('L');
 $('line').firstElementChild.innerHTML=`<path d="M0 40L${pts}L1000 40Z" fill="${C.teal}" fill-opacity=".16"/><path d="M${pts}" fill="none" stroke="${C.teal}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`+steps.slice(1).map(s=>`<path d="M${px(s.at)} 0V40" stroke="${C.blue}" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('');
 setText($('energy'),'Energy made, MWh');setText($('next'),k=='day'?'Next part':'Next step');$('play').classList.add('steps');
 about([`Simulated: ${film.about}. ${lasts(film)} in about ${watch(film)}. Times and values are examples.`]);
 setPlaying(run);filmTo(x);panels()}
function filmStep(dt){S.t+=dt;if(!playing)return;filmTo(recT+dt*filmSpeed());if(filmDone()){setPlaying(false);panels()}}
$('steps').onclick=e=>{const b=e.target.closest('[data-step]');if(b){const s=film.steps[b.dataset.step],ended=filmDone();if(s.area&&sel!=s.area)sel=film.steps[film.n].area;filmTo(s.at*60);if(s.area&&sel!=s.area)pick(s.area);if(ended)setPlaying(true);panels()}}; // after the end a step plays from there, while paused it stays paused
/* the two made-up days: name in a link, file */
const EXAMPLES={example:'example-day.csv',later:'example-later.csv'};
const template=(f=EXAMPLES.example,t='Get the example file')=>{const a=document.createElement('a');a.href='data/'+f;a.download=f;a.textContent=t;return a};
const intro=()=>about([['Open a CSV file to play back your own readings. It stays on this device. ',template(),' to see the columns.']]);
/* what differs between a simulation and a recording on the page. r: the recording or null, made: it is a made-up example, two: both days when they are compared (js/compare-panel.js) */
function useSource(r,made,two=null){
 if(live&&r!=live.r)endLive();$('liveform').hidden=!r?.live;endNote();endDrill();offXray();film=null;if(r&&!r.live)loadNotes(r);duo=two;S.boot=S.dirty=false;S.dirt=S.foul=0;S.slow=null;washes.ago=null;rec=r;look=-1;told=-1;shown='';S.no.clear();
 for(const b of document.querySelectorAll('[data-s]'))b.setAttribute('aria-pressed',b.dataset.s==(r?.live?'live':two?'two':r?made?'example':'file':'sim'));
 setText($('next'),'Next event');$('play').classList.remove('steps');
 setText($('kind'),r?made?'Example data':two?'Two files':r.name:'Simulated data');$('from').title='Where the readings come from'+(r&&!made&&!two?': '+r.name:'');setText($('energy'),r?r.live?'Energy since connecting, MWh':'Energy recorded, MWh':'Energy today, MWh');
 setText($('foot'),(r?`${r.live?made?'Made-up live demo':'Live readings':made?'Made-up example data':'Readings from '+r.name}. Gas temperatures, air and water flows and forecasts are estimates. `:'All readings are simulated. ')+'Limits are examples and the layout is simplified.');
 if(r?.live){noteButtons();liveSay();playing=false;setTime(r.t1)}
 else if(r){const long=r.t1-r.t0;speed=SPEEDS.find(v=>long/v<=300)||3600;$('speed').value=speed;$('seek').max=long;$('seek').step=long>7200?60:1;
  const top=Math.max(450,...Array.from({length:401},(_,i)=>{const x=lerp(r.t0,r.t1,i/400);return valueAt(r.ch.mw,x).v+valueAt(r.ch.st,x).v})),pts=Array.from({length:401},(_,i)=>{const x=lerp(r.t0,r.t1,i/400);return`${i*2.5} ${(39-(valueAt(r.ch.mw,x).v+valueAt(r.ch.st,x).v)/top*36).toFixed(1)}`}).join('L');
  $('line').firstElementChild.innerHTML=`<path d="M0 40L${pts}L1000 40Z" fill="${C.teal}" fill-opacity=".16"/><path d="M${pts}" fill="none" stroke="${C.teal}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`+r.events.filter(e=>'wars'.includes(e.k||'-')).map(e=>`<path d="M${((e.t-r.t0)/long*1000).toFixed(1)} 0V40" stroke="${e.k=='r'?C.red:C.amber}" stroke-width="2"${'ws'.includes(e.k)?' stroke-dasharray="4 3"':''} vector-effect="non-scaling-stroke"/>`).join('');
  noteDots();const time=r.date?`${day(r.t0)}, ${clock(r.t0).slice(0,5)} to ${day(r.t1)==day(r.t0)?'':day(r.t1)+', '}${clock(r.t1).slice(0,5)}.`:`${clock(r.t1)} long.`;
  about(two?made?['Two made-up days. On the first a pump and a bearing fail. On the second both are repaired and it is warmer, but the compressor is dirty.',[template(),' and ',template(EXAMPLES.later,'the second day'),'.']]:[...two.days.map(q=>`${q.name}: ${two.names[two.days.indexOf(q)]}.`),...new Set(two.days.flatMap(q=>q.notes))]
   :made?[r.name==EXAMPLES.later?'Made up, not from a real plant. A warm day on which nothing fails. But the compressor is dirty, so the gas turbine burns more gas than expected.':'Made up, not from a real plant. A cooling pump fails in the morning, a bearing trips the gas turbine in the afternoon.',[template(r.name),' as a pattern.']]:[`${r.name}: ${time}`,...r.notes]);
  setPlaying(true);setTime(r.t0)}
 else{noteButtons();clearTrail();clearDrift();Object.assign(S,NORMAL,{no:S.no,early:{},t:S.t,load:$('load').value/100,air:+$('air').value,mwh:(new Date().getHours()+new Date().getMinutes()/60)*395});S.vac=vac0();flat();playing=false;$('log').replaceChildren();forgetMessages();log('Plant running normally','g');intro()}
 showSource(!!r&&!made&&(!!two||r.notes.length>0));ui()} // what an own file does not hold is told at once
const oops=(e,made)=>{if(!e.plain)console.error(e);const t=e.plain?e.message:made?'The example file could not be loaded. Check the connection and try again.':'This file could not be read.';about([t,...made?[]:[[template(),' to see the columns.']]],true);if(duo){duo.oops=t;panels()}};
async function openText(get,name,made){try{const text=await get();useSource(readRecording(text,name,made),made)}catch(e){oops(e,made)}}
/* Excel can save text as UTF-16, everything else is read as UTF-8 */
const fileText=async f=>{if(f.size>1e8)fail('This file is larger than 100 MB. Export a shorter time.');const b=await f.arrayBuffer(),[x,y]=new Uint8Array(b);return new TextDecoder(x==255&&y==254?'utf-16le':x==254&&y==255?'utf-16be':'utf-8').decode(b)};
const load=async f=>{const r=await fetch('data/'+f);if(!r.ok)throw Error(r.status);return r.text()};
const example=(k='example')=>openText(()=>load(EXAMPLES[k]),EXAMPLES[k],true);
/* own files: one is shown, two are compared. into: what one file is for. 'add' puts it beside the recording that is open, 0 or 1 takes the place of that day, 'pair' waits for a second one */
let into='';const pickFile=v=>{into=v;$('file').click()};
async function openFiles(files,into){
 try{const list=[],notes=[];if(files.length>9)fail('Choose one recording, or two to compare them.');for(const f of files){const text=await fileText(f),table=readTable(text);if(isNotes(table))notes.push({name:f.name,table});else if(list.length>1)fail('Choose one recording, or two to compare them.');else list.push(readRecording(text,f.name,false,table))}
  if(!list[0]);else if(list[1])showTwo(...list);else if(into==='add'&&rec&&!rec.made&&!rec.live)showTwo(rec,list[0],list[0]);else if(duo&&!rec.made&&typeof into=='number')showTwo(duo.days[1-into],list[0],list[0]);
  else{useSource(list[0]);if(into==='pair'){about(['This is the first day. Press Compare two days again to open the second one.',...list[0].notes]);showSource(true)}}
  if(notes[0])openNotes(notes)}
 catch(e){oops(e)}}
document.querySelector('.three').onclick=e=>{const k=e.target.closest('button')?.dataset.s;
 if(k=='live')showLive();
 if(k=='sim'){if(rec||film||live)useSource(null);else{intro();showSource(false)}}
 if(k=='example')example();
 if(k=='file')pickFile('');
 if(k=='two'){if(duo)endTwo();else if(rec&&!rec.made&&!rec.live)pickFile('add');else twoExamples()}};
$('file').onchange=e=>{const f=[...e.target.files],to=into;into='';e.target.value='';if(f.length)openFiles(f,to)};
$('run').onclick=()=>{if(!playing&&film&&filmDone())filmTo(0);else if(!playing&&rec&&recT>=rec.t1)setTime(rec.t0);setPlaying(!playing)};
$('seek').oninput=e=>{if(rec)setTime(rec.t0+ +e.target.value);else filmTo(+e.target.value);panels()};
$('next').onclick=()=>{if(film){filmTo((film.steps[film.n+1]?.at??film.end)*60);panels();return}const e=nextEvent();if(e){setTime(e.t-lead());panels()}};
$('speed').onchange=e=>{speed=+e.target.value;timeline()};
intro();
