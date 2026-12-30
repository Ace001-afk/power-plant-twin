/* ---------- panels ---------- */
const fmt=(v,d=0)=>v.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const setText=(e,t)=>{if(e.textContent!=t)e.textContent=t};
/* text of a reading, or No data when the recording has nothing for one of its fields */
const rd=(fields,t)=>fields.split(' ').some(f=>S.no.has(f))?'No data':t;
/* time on the page: now, the time in the recording, or the time since the film began */
const clock=(x=recT)=>!rec&&!film?new Date().toLocaleTimeString('en-GB'):rec?.date?new Date(x*1000).toISOString().slice(11,19):[x/3600,x/60%60,x%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');
/* hour of the day for the light. lightBy: '' follows the time on the page, else day or night */
let lightBy='';const hourNow=()=>{const d=new Date();return lightBy=='day'?NOON:lightBy?0:film?(film.from+recT/3600)%24:rec?rec.date?recT/3600%24:NOON:d.getHours()+d.getMinutes()/60};
const day=x=>rec.date?new Date(x*1000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'';
/* limits: name, unit, end of the scale, value, decimals, marks, field. Teal is healthy, red means a limit is passed */
const G=[['Bearing 2 vibration','mm/s',17,()=>S.vib,1,[['Alarm',LIMIT.vib[0]],['Trip',LIMIT.vib[1]]],'vib'],['Condenser pressure','mbar',230,()=>S.vac,0,[['Alarm',LIMIT.vac[0]],['Trip',LIMIT.vac[1]]],'vac'],['Bearing 2 temperature','°C',140,()=>S.temp,0,[['Alarm',LIMIT.temp[0]]],'temp']];
$('gauges').innerHTML=G.map(([n,u,m,,,k])=>`<div class="lim"><div class="row"><span>${n}</span><b><span></span><small>${u}</small></b></div><div class="trk"><i></i>${k.map(q=>`<u style="left:${q[1]/m*100}%"></u>`).join('')}</div><div class="tks"><em></em>${k.map(q=>`<small style="left:${q[1]/m*100}%">${q[0]} ${q[1]}</small>`).join('')}</div></div>`).join('');
/* colour of a limit bar. While the plant starts or stops, a limit can be passed only because it is not in use: air is in the condenser */
const tone=(g,v)=>v>g[5][0][1]?S.boot?'#77828e':C.red:C.teal;
const lims=[...$('gauges').children].map(e=>[e,e.querySelector('b span'),e.querySelector('i'),e.querySelector('em'),e.querySelectorAll('.tks small')]);
/* note: a shift note, which can be pressed */
function log(t,k,at=clock(),note){const li=document.createElement('li'),tm=document.createElement('time'),s=document.createElement(note?'button':'span');if(note)s.note=note;tm.textContent=at;s.textContent=t;s.className=k;li.append(tm,s);$('log').prepend(li);while($('log').children.length>20)$('log').lastChild.remove();if(!rec&&!film)window.heard?.({t:Date.now()/1000,text:t,k})}
log('Plant running normally','g');
/* output of the last minute, one [gas turbine, steam turbine] pair a second. With a recording: 61 pairs from histT to the time shown */
const hist=Array.from({length:61},()=>[S.mw,S.st]);const flat=()=>hist.forEach(h=>{h[0]=S.mw;h[1]=S.st});const TOP=500; // end of the scale of the output charts, MW
let ht=0,histT=0,look=-1,safeTop=60,safeEnd=50; // labels stay between safeTop (title or alarm message) and safeEnd (control bar, desktop)
{const svg=$('trend'),at=e=>{const r=svg.getBoundingClientRect();look=Math.round(clamp((e.clientX-r.left)/r.width,0,1)*60);panels()};
 svg.addEventListener('pointermove',at);svg.addEventListener('pointerdown',at);for(const n of ['pointerleave','pointercancel'])svg.addEventListener(n,()=>{look=-1;panels()});
 svg.firstElementChild.innerHTML=[0,200,400].map(v=>`<path d="M0 ${83.5-v/TOP*84}H270" stroke="#39424c" fill="none" vector-effect="non-scaling-stroke"/>`).join('');
 [[C.amber,'fill'],[C.teal,'fill'],[C.amber,'stroke'],[C.teal,'stroke']].forEach(([c,k],i)=>{const e=svg.children[i+1];e.setAttribute('fill',k=='fill'?c:'none');if(k=='fill')e.setAttribute('fill-opacity','.16');else{e.setAttribute('stroke',c);e.setAttribute('stroke-width',2);e.setAttribute('stroke-linejoin','round');e.setAttribute('vector-effect','non-scaling-stroke')}});
 svg.lastElementChild.setAttribute('stroke','#dfe6ec');svg.lastElementChild.setAttribute('vector-effect','non-scaling-stroke');
 $('split').innerHTML=[['Gas turbine',C.amber],['Steam turbine',C.teal]].map(([n,c])=>`<div class="key" style="--k:${c}"><i></i><span>${n}</span><b></b></div>`).join('')}
const mw=v=>fmt(v)+' MW';
/* r: readings as [name, text, field in NORMS (js/expected.js) when it is known what the reading should be]. v: camera target, distance, turn, tilt */
const PARTS={
 all:{n:'Whole plant',d:'Gas is burned once and used twice: first in a gas turbine, then its hot exhaust makes steam for a second turbine.',r:()=>[['Efficiency',rd('mw st fuel',on()?(total()/heat()*100).toFixed(1)+'%':'0%'),'plant'],['Fuel gas',rd('fuel',fuel().toFixed(1)+' kg/s'),'fuel'],['CO₂',rd('mw st fuel',total()>1?fmt(fuel()*2.75*3600/total())+' kg/MWh':'0 kg/MWh'),'co2']],v:[[9,3,-17],126,.5,1.03]},
 gas:{n:'Gas supply',p:[27.5,5.5,27],d:'Natural gas arrives by pipeline. It is filtered, measured, heated and set to the right pressure for the turbine.',r:()=>[['Gas flow',rd('fuel',fuel().toFixed(1)+' kg/s'),'fuel'],['Heat in fuel',rd('fuel',mw(heat())),'heat'],['Pressure',rd('bar',S.bar.toFixed(1)+' bar'),'bar']],v:[[27.3,1.2,27.6],28.5,.42,1.02]},
 gt:{n:'Gas turbine',p:[1,14,0],d:'Burns the gas and drives its own generator.',r:()=>[['Output',rd('mw',mw(S.mw)),'mw'],['Shaft speed',rd('rpm',fmt(S.rpm)+' rpm'),'rpm'],['Own efficiency',rd('mw fuel',on()?(eff()*100).toFixed(1)+'%':'0%'),'eff']],v:[[.2,4,0],26,.5,1.12]},
 hrsg:{n:'Boiler',p:[27,23,0],d:'Exhaust at 600 °C flows across tubes full of water and turns it into steam. No extra fuel is needed.',r:()=>[['Steam made',rd('q',fmt(steam())+' kg/s'),'steam'],['Heat recovered',rd('q',mw(S.q)),'q'],['Water level',rd('level',fmt(S.level)+'%'),'level'],['Stack gas',fmt(stackT())+' °C']],v:[[28.5,12,0],54,.55,1.14]},
 st:{n:'Steam turbine',p:[-1,8.6,-26],d:'Steam from the boiler spins a second shaft and generator.',r:()=>[['Output',rd('st',mw(S.st)),'st'],['Shaft speed',rd('srpm',fmt(S.srpm)+' rpm'),'srpm'],['Condenser',rd('vac',fmt(S.vac)+' mbar'),'vac']],v:[[-1.4,4.6,-26],28.5,.34,.86]},
 cool:{n:'Cooling towers',p:[38,40,-56],d:'Used steam turns back to water, and the towers release the leftover heat as vapour.',r:()=>[['Heat released',rd('q st',mw(rejected()))],['Cooling water',rd('cw',fmt(5400*S.cw/100)+' kg/s'),'flow'],['Pump flow',rd('cw',fmt(S.cw)+'%'),'cw']],v:[[36,15,-54],78,.7,1.19]},
 yard:{n:'Switchyard',p:[-47,14,-14],d:'Transformers raise the voltage so power can travel a long way with little loss.',r:()=>[[toGrid()<0?'From the grid':'To the grid',rd('mw st',mw(Math.abs(toGrid()))),'grid'],['Transformer',rd('trafo',fmt(S.trafo)+' °C'),'trafo'],['Line voltage','400 kV'],['Used on site',rd('mw st',mw(siteUse()))]],v:[[-44,4,-14],50,-.5,1.1]},
 water:{n:'Water',p:[58.2,8.6,-9],d:'Water from the reservoir is cleaned here. Most goes to the cooling towers, and a little is purified for the boiler.',r:()=>[['Water used',rd('q st',fmt(rejected()/2.45*1.25)+' kg/s')],['Pure water to boiler',rd('q',(steam()*.015).toFixed(1)+' kg/s')],['Pure water tanks','2 of 2 full']],v:[[61.5,1.4,-3.5],36,.42,1.02]},
 ctl:{n:'Control room',p:[-7.8,9,23.4],d:'Operators watch the plant and start or stop units from here. Their screens show the same readings as this page.',r:()=>[['Units online',rd('mw st',(+on()+(S.st>1))+' of 2')],['Active alarms',(S.alarm||S.mode=='trip')+(S.alarm2||S.sm=='trip')+S.hot+S.alarm3||'None'],['Load set point',rd('load',Math.round(S.load*100)+'%')]],v:[[-7.2,4.6,27],18,.2,1.0]},
 com:{n:'Compressor',u:'gt',p:[1.4,4.9,0],d:'Fourteen rows of blades here squeeze the incoming air.',r:()=>[['Pressure ratio',ratio().toFixed(1),'ratio'],['Exit air',fmt(comp())+' °C'],['Air flow',fmt(airFlow())+' kg/s','intake'],['Outside air',rd('air',fmt(S.air)+' °C')]],v:[[1.4,3,0],10,.45,1.12]},
 bur:{n:'Combustor',u:'gt',p:[3.9,5.7,0],d:'Fuel gas burns inside a ring of cans.',r:()=>[['Firing temperature',flame()?fmt(fire())+' °C':S.boot?'No flame':'Flame out'],['Fuel gas',rd('fuel',fuel().toFixed(1)+' kg/s'),'fuel'],['Cans lit',flame()?'14 of 14':'0 of 14']],v:[[3.9,3,0],9.5,.75,1.08]},
 tur:{n:'Turbine',u:'gt',p:[5.6,5.1,0],d:'Hot gas expands through four rows of blades and spins the shaft.',r:()=>[['Inlet gas',fmt(fire())+' °C'],['Exhaust gas',fmt(exh())+' °C'],['Blade rows','4']],v:[[5.8,3,0],10,.8,1.1]},
 gen:{n:'Generator',u:'gt',p:[-6.7,5.1,0],d:'Turns shaft rotation into electricity for the grid.',r:()=>[['Output',rd('mw',mw(S.mw)),'mw'],['Frequency',rd('rpm',(S.rpm/60).toFixed(1)+' Hz'),'hz'],['Cooling','Hydrogen']],v:[[-6.4,3,0],12,-.4,1.15]},
 brg:{n:'Bearing 2',u:'gt',p:[-3.05,4.05,.3],d:'Carries the shaft on a thin film of oil.',r:()=>[['Vibration',rd('vib',S.vib.toFixed(1)+' mm/s'),'vib'],['Metal temperature',rd('temp',fmt(S.temp)+' °C'),'temp'],['Oil flow',rd('oil',fmt(S.oil)+'%'),'oil']],v:[[-3,3,0],8.5,-.55,1.12]}};
const TOUR=['gas','bur','gen','hrsg','st','cool','yard','all'];let tour=-1,tt=0;
let sel='all',xr=0,xrT=0,op=0,opT=0;const area=()=>PARTS[sel].u||sel;
const btns=f=>Object.entries(PARTS).filter(([,p])=>f(p)).map(([k,p])=>`<button data-k="${k}">${p.n}</button>`).join('');
$('tabs').innerHTML=Object.entries(PARTS).filter(([,p])=>!p.u).map(([k,p])=>`<button data-k="${k}"><i class="dot"></i><span>${p.n}</span><b></b></button>`).join('');
$('pins').innerHTML=Object.entries(PARTS).filter(([,p])=>p.p).map(([k,p])=>`<button class="pin" data-k="${k}" aria-label="${p.n}"><i></i><span>${p.n}</span></button>`).join('');
const pins=[...document.querySelectorAll('.pin')];
/* what the message over the 3D view says: colour, title, text, the fault button that its button presses, or the area that its button shows */
function notice(){
 if(S.drill)return drillNotice();
 if(film)return filmNotice();
 const so=()=>{const f=faults().at(-1);return f?` Cost so far ${cash(cost(lossAt(f,recT),prices()))}.`:''},trip=k=>S.early[k]?.limit==LIMIT[k][1]&&S.early[k],e=soonest();
 if(rec){const [a,b]=LIMIT.vib,[c,d]=LIMIT.vac,high=(k,n,v,t)=>S.no.has(k)?[C.red,n+' alarm',`The sensor is silent. Its last reading was ${v}.`]:[C.red,n+' '+v,trip(k)?`Above the alarm limit of ${LIMIT[k][0]}. Trip limit ${LIMIT[k][1]} expected ${span(trip(k))}.`:t,'',WATCH[k][4]];
  if(S.gap&&rec.live)return[C.amber,'No readings now','The sensors have sent nothing for a while. The 3D view keeps the last state.'];
  if(S.gap)return[C.amber,'No readings at this time','The recording has a gap here. The 3D view keeps the last state.'];
  if(S.mode=='trip')return[C.red,'Gas turbine tripped',`Bearing 2 vibration had passed the trip limit of ${b} mm/s.${so()}`,'cost'];
  if(S.sm=='trip')return[C.red,'Steam turbine tripped',`Condenser pressure had passed the trip limit of ${d} mbar.${so()}`,'cost'];
  if(S.mode=='fault')return high('vib','Bearing 2 vibration',S.vib.toFixed(1)+' mm/s',`Alarm at ${a}, trip at ${b}.`);
  if(S.hot)return high('temp','Bearing 2 temperature',fmt(S.temp)+' °C',`Alarm at ${LIMIT.temp[0]}.`);
  if(S.sm=='fault')return high('vac','Condenser pressure',fmt(S.vac)+' mbar',`Alarm at ${c}, trip at ${d}.`);
  if(e){const [n,u,p,,area]=WATCH[e[0]];return[C.amber,warnText(e[0]).replace(' is rising',''),`${S[e[0]].toFixed(p)} ${u} and rising. Alarm limit ${e[1].limit} expected ${span(e[1])}.`,'',area]}
  if(S.slow)return lossNotice()}
 if(S.mode=='trip')return[C.red,'Gas turbine tripped',`Fuel is shut off and steam falls. Each hour costs ${cash(cost(lossFor(S.base,'gt',1),prices()))}.`,'fault'];
 if(S.sm=='trip')return[C.red,'Steam turbine tripped',`Steam now bypasses it. Each hour costs ${cash(cost(lossFor(S.base,'st',1),prices()))}.`,'fault2'];
 if(S.mode=='fault')return[S.alarm?C.red:C.amber,`Bearing 2 vibration ${S.vib.toFixed(1)} mm/s`,S.alarm?`Above the alarm limit. The gas turbine trips at 14.7${trip('vib')?', expected '+span(trip('vib')):''}.`:'Oil flow is falling. '+(S.early.vib?`Alarm limit 9.3 expected ${span(S.early.vib)}.`:'Alarm at 9.3, trip at 14.7.'),'fault'];
 if(S.sm=='fault')return[S.alarm2?C.red:C.amber,`Condenser pressure ${fmt(S.vac)} mbar`,S.alarm2?`Above the alarm limit. The steam turbine trips at 200${trip('vac')?', expected '+span(trip('vac')):''}.`:'Cooling flow is falling. '+(S.early.vac?`Alarm limit 120 expected ${span(S.early.vac)}.`:'Alarm at 120, trip at 200.'),'fault2'];
 if(S.mode=='start')return[C.blue,'Gas turbine starting',`${fmt(S.rpm)} of 3,000 rpm`];
 if(S.sm=='start')return[C.blue,'Steam turbine starting',`${fmt(S.srpm)} of 3,000 rpm`];
 if(S.slow)return lossNotice();
 if(S.dirty)return[C.amber,'The compressor is getting dirty','In a real plant this takes weeks. Compare the output with the expected one.','fault3']}
/* a loss that lasts (js/expected.js), and what it costs */
function lossNotice(){const {k}=S.slow,[,,why,part]=LOSS[k],a=cost(lossNow(),prices())*24,less=k=='mw';return[C.amber,lossText(S.slow),(S.dirty?'The compressor is dirty. No limit is near.':why+(k=='vac'&&rec&&!rec.ch.air?' A hot day does this too.':''))+(a>=1e3?less?` It costs ${cash(a)} a day.`:k=='fuel'?` The extra gas costs ${cash(a)} a day.`:` It costs ${cash(a)} a day.`:''),S.dirty?'fault3':part=='com'?'wash':'',S.dirty?'':part]}
function ui(){
 const a=area(),label=(id,t)=>setText($(id).querySelector('span')||$(id),t);
 const sub=a=='gt'?btns(p=>p.u=='gt'):'';if($('sub').dataset.a!=a){$('sub').dataset.a=a;$('sub').innerHTML=sub}
 document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==sel||b.dataset.k==a));
 for(const tb of [$('tabs'),$('sub')]){const act=tb.querySelector('[aria-pressed=true]');if(act)tb.scrollLeft=act.offsetLeft-tb.offsetLeft-tb.clientWidth/2+act.offsetWidth/2}
 const b1=!S.hush&&(S.mode=='fault'||S.mode=='trip'),b2=!S.hush&&(S.sm=='fault'||S.sm=='trip'),bad3=S.alarm3?DRILLS[S.wrong].area:'',old=serviceOn?dueSoon():[],lost=S.slow?LOSS[S.slow.k][3]:'';
 const warned=soonest()?.[0];
 $('pins').classList.toggle('quiet',a!='all'&&a!='gt'); // inside an area the names of the others would only be in the way
 pins.forEach(b=>{const k=b.dataset.k,p=PARTS[k];b.hidden=a=='gt'?p.u!='gt':!!p.u;b.classList.toggle('on',k==sel);b.classList.toggle('bad',b1&&(k=='brg'||k=='gt')||b2&&(k=='st'||k=='cool'&&S.sm=='fault'&&!S.drill)||!!bad3&&(k==bad3||k==PARTS[bad3].u));b.classList.toggle('warn',!!warned&&(k==WATCH[warned][4]||k=='gt'&&WATCH[warned][5]=='gt')||!!lost&&(k==lost||k==PARTS[lost].u)||old.includes(k));b.w=b.lastChild.offsetWidth});
 $('xray').setAttribute('aria-pressed',!!xrT);$('open').setAttribute('aria-pressed',!!opT);$('cost').setAttribute('aria-pressed',costOn);label('cost',costOn?'Hide the cost':'Cost of a fault');$('service').setAttribute('aria-pressed',serviceOn);$('train').setAttribute('aria-pressed',S.drill);label('train',S.drill?'Stop training':'Training');$('film').setAttribute('aria-pressed',!!film);label('film',film?'Back to normal':'Fast motion');if(film||S.drill)showFilms(false);
 const few=S.drill||!!film;$('acts').classList.toggle('few',few);for(const i of ['tour','cost','service'])$(i).hidden=few;$('copy').hidden=$('film').hidden=S.drill;$('train').hidden=$('events').hidden=!!film;$('steps').hidden=!film;$('more').hidden=!film||film.k=='start';$('limits').hidden=film?.k=='day'||!!duo;$('play').hidden=!film&&(!rec||!!rec.live);$('try').hidden=$('loadl').hidden=$('airl').hidden=!!rec||few;
 $('both').hidden=!duo;$('app').classList.toggle('two-days',!!duo);fitView();tabMarks();toolRow();
 $('money').hidden=!costOn;$('cleaning').hidden=!washOn;$('part').hidden=costOn||washOn;$('part').classList.toggle('first',serviceOn||few);label('open',opT?'Close turbines':'Open turbines');
 $('tour').setAttribute('aria-pressed',tour>=0);label('tour',tour>=0?'Stop tour':'Follow the energy');
 $('cap').hidden=tour<0;if(tour>=0){const [n,t,d]=$('cap').children;n.textContent=`${tour+1} of ${TOUR.length}`;t.textContent=PARTS[sel].n;d.textContent=PARTS[sel].d}
 label('fault',{run:'Bearing fault',fault:'Stop bearing fault',trip:'Restart gas turbine',start:'Gas turbine starting…'}[S.mode]);$('fault').disabled=S.mode=='start';
 label('fault2',{run:'Cooling pump fault',fault:'Stop pump fault',trip:'Restart steam turbine',start:'Steam turbine starting…'}[S.sm]);$('fault2').disabled=S.sm=='start'||S.mode!='run'&&S.sm=='run';
 label('fault3',S.dirty?'Wash compressor':'Dirty compressor');$('fault3').disabled=!S.dirty&&S.mode!='run';
 const off=[S.mode,S.sm].map(m=>m=='off'),[t,k]=S.boot?resting()?['Plant stopped','#98a3af']:film.k=='start'?filmDone()?['Running',C.teal]:['Starting up',C.blue]:film.n?['Stopping',C.blue]:['Running',C.teal]:S.drill&&drill.phase!='done'?S.hush?['Training',C.blue]:['Alarm',C.red]:S.gap?['No data',C.amber]:S.mode=='trip'?['Gas turbine tripped',C.red]:S.sm=='trip'?['Steam turbine tripped',C.red]:rec&&(b1||b2||S.hot)?['Alarm',C.red]:b1||b2?['Fault developing',C.amber]:S.mode=='run'&&S.sm!='start'&&(soonest()||S.slow||S.dirty)?[soonest()?'Early warning':S.slow&&WATCH[S.slow.k]?'Above expected':'Slow loss',C.amber]:S.mode=='start'||S.sm=='start'?['Starting up',C.blue]:off[0]||off[1]?[(off[0]&&off[1]?'Plant':off[0]?'Gas turbine':'Steam turbine')+' stopped','#98a3af']:['Running',C.teal];label('state',t);$('state').style.setProperty('--k',k);$('state').classList.toggle('pulse',k!=C.teal&&k!='#98a3af');
 $('loadv').textContent=Math.round(S.load*100)+'%';$('airv').textContent=Math.round(S.air)+' °C';panels()}
/* forecast chart: the readings up to the middle, then the time in which the next limit is expected. It shows 2 hours to each side, less when the limit is near, more when there are few readings (simulation: 8 seconds) */
const CURVE={brg:'vib',st:'vac'},SPANS=[900,1800,3600,7200,21600,86400],far=(e,gap)=>!rec?8:rec.live&&(!e||e.b<800)?900:e&&SPANS.find(h=>h>e.b*1.15&&h>=gap*.6)||SPANS.find(h=>h>=7200&&h>=gap)||86400;let peek=-1,peekL=-1;
const curveBox=k=>{const [n,u]=WATCH[k],m=G.find(g=>g[6]==k);return`<h3>${n.replace('Bearing 2 v','V')} and forecast, ${u}</h3><div class="fore"><svg viewBox="0 0 270 90" preserveAspectRatio="none" role="img" aria-label="${n} over time with its limits and the forecast"><path d="M135 0V90" class="now"/>${LIMIT[k].map(L=>`<path d="M0 ${90-L/m[2]*90}H270" class="lt"/>`).join('')}<path class="wedge"/><path class="curve"/><path class="peek"/></svg>${m[5].map(q=>`<small style="top:${100-q[1]/m[2]*100}%">${q[0]} ${q[1]}</small>`).join('')}<i></i></div><div class="axis"><small></small><small>now</small><small></small></div><p class="est"></p>`};
function curve(k){
 const box=$('part').querySelector('.fore:not(.loss)'),e=S.early[k],H=far(e,rec?.ch[k]?.gap||0),reach=H<60?H+' s':H<3600?H/60+' min':H/3600+' h',top=G.find(g=>g[6]==k)[2],none=S.no.has(k),x=t=>(135+t/H*135).toFixed(1),y=v=>(90-clamp(v/top,0,1)*90).toFixed(1);
 const now=rec?recT:S.t,c=rec?rec.early[k]:{t:trail.t,v:trail.v[k],gap:9},pts=[];
 if(c&&!none){const i=find(c.t,now),step=Math.max(1,Math.floor((i-find(c.t,now-H))/90));for(let j=i;j>=0&&c.t[j]>=now-H;j-=step)if(c.t[j]<=now)pts.unshift([c.t[j],c.v[j]]);if(rec||S.t)pts.push([now,S[k]])}
 const q=s=>box.querySelector(s);q('.curve').setAttribute('d',pts.map(([t,v],i)=>(i&&t-pts[i-1][0]<=Math.max(c.gap,H/20)?'L':'M')+x(t-now)+' '+y(v)).join(''));
 q('.wedge').setAttribute('d',e&&!none?`M135 ${y(S[k])}L${x(e.a)} ${y(e.limit)}H${x(Math.max(e.b,e.a+H/90))}Z`:'');q('i').hidden=none;q('i').style.top=y(S[k])/.9+'%';q('i').style.setProperty('--k',S[k]>LIMIT[k][0]?C.red:C.teal);
 const p=pts[Math.round(clamp(peek*2,0,1)*(pts.length-1))],on=peek>=0&&!!p,ax=box.nextElementSibling.children;q('.peek').setAttribute('d',on?`M${x(p[0]-now)} 0V90`:'');
 setText(ax[0],on?`${rec?clock(p[0]).slice(0,5):Math.round(now-p[0])+' s ago'}: ${p[1].toFixed(WATCH[k][2])} ${WATCH[k][1]}`:reach+' ago');setText(ax[2],on?'':'in '+reach);
 const m=S[WATCH[k][3]],over=S[k]>=LIMIT[k][0];
 setText(box.parentNode.querySelector('.est'),none?'No data':!runs(m)?'No forecast until the unit runs again.':S.drill?'No forecast in the training.':e?`${e.limit==LIMIT[k][0]?'Alarm':'Trip'} limit expected ${span(e)} if it goes on like this.`:rec&&c.from[find(c.t,now)]>now-1?'No forecast in the first hour after a start.':over?'Above the alarm limit, but not rising.':'Not rising towards a limit.')}
$('part').addEventListener('pointermove',e=>{const s=e.target.closest('.fore');if(!s)return;const r=s.getBoundingClientRect(),at=clamp((e.clientX-r.left)/r.width,0,1);if(s.classList.contains('loss'))peekL=at;else peek=Math.min(at,.5);panels()});$('part').addEventListener('pointerleave',()=>{if(peek>=0||peekL>=0){peek=peekL=-1;panels()}});
/* chart under the readings of the chosen area: energy split for the whole plant, gas temperature along the hot path, forecast for bearing 2 and the steam turbine */
const PATH=['gt','com','bur','tur','hrsg'];let built='';
const energyRows=[['Gas turbine power',C.amber],['Steam turbine power',C.teal],['Cooling towers',C.blue],['Stack','#98a3af'],['Other losses','#5f6a76']];
function build(){const p=PARTS[sel];
 $('part').innerHTML=`<h2>${p.n}</h2>${S.drill||film||duo?'':`<p>${p.d}</p>`}<div class="vals"><div class="heads"><small></small><small></small><small></small></div>`+p.r().map((r,i)=>`<div class="row"><span>${r[0]}${S.drill?`<small>normal ${usual[sel][i]}</small>`:''}</span><em></em><b></b></div>`).join('')+'</div><p class="fine base"></p>'+(lossHere()?lossBox():'')+(sel=='com'&&!S.drill&&!film?washButton:'')+(S.drill?ACTS[sel]?`<button class="act" data-act="${sel}">${ACTS[sel]}</button><p class="told" role="status"></p>`:`<p class="est">${sel=='ctl'?'Nothing can be done from here.':'Choose an area or a part to act there.'}</p>`:'')
 +(duo?'':sel=='all'?`<h3>Where the fuel energy goes</h3><div class="stack">${energyRows.map(r=>`<i style="--k:${r[1]}"></i>`).join('')}</div>${energyRows.map((r,i)=>`<div class="key" style="--k:${r[1]}"><i></i><span>${r[0]}${film?.k=='start'&&i==3?' and warming up':''}</span><b></b></div>`).join('')}`
 :PATH.includes(sel)?`<h3>Gas temperature along the way, °C</h3><div class="temps">${[['Compressed','com gt'],['Firing','bur gt'],['Exhaust','tur gt'],['Stack','hrsg gt']].map(t=>`<div class="${t[1].split(' ').includes(sel)?'hi':''}"><b></b><i></i><small>${t[0]}</small></div>`).join('')}</div>`:CURVE[sel]&&!film?curveBox(CURVE[sel]):'')}
/* the numbers of the readings. Beside them stands what they should be, or with two days (js/compare-panel.js) there is a column for each day */
function beside(part){
 const r=PARTS[sel].r(),e=duo||film?{}:expected(),now=r.map(q=>q[1]),other=duo?theirs():r.map(q=>e[q[2]]?fmt(e[q[2]][0],NORMS[q[2]][1])+NORMS[q[2]][0]:''),any=other.some(t=>t),box=part.querySelector('.vals'),[,a,b]=box.firstElementChild.children;
 const [left,right]=duo&&!duo.n?[now,other]:[other,now];box.classList.toggle('days',!!duo);box.firstElementChild.hidden=!any;if(any){setText(a,duo?duo.names[0]:'expected');setText(b,duo?duo.names[1]:'now')}
 box.querySelectorAll('.row').forEach((row,i)=>{setText(row.children[1],left[i]);setText(row.lastChild,right[i]);row.classList.toggle('amiss',!!e[r[i][2]]?.[1])});
 setText(part.querySelector('.base'),duo||film||S.drill||!r.some(q=>q[2])?'':any?!rec?'Expected: a clean plant at this load and air.':rec.made?'Expected: a clean plant at this load and air.':`Expected: what this plant did in its first hour at this load${rec.ch.air?', changed for the air temperature':''}.`:rec&&!rec.made&&runs(S.mode)?`No expected values yet. The ${rec.live?'plant must first run':'file must first show'} an hour at this load.`:'')}
/* chart of a loss: how far the reading has been off since the recording began, in the simulation over the last minute */
const washButton='<button class="own" data-wash>Best day to wash</button>';
const lossHere=()=>S.slow&&inPct(S.slow.k)&&!duo&&(sel==LOSS[S.slow.k][3]||sel==PARTS[LOSS[S.slow.k][3]].u)?S.slow.k:'';
const lossBox=()=>`<h3>${{mw:'Output below expected',fuel:'Gas above expected',q:'Steam below expected',st:'Output below expected'}[S.slow.k]}, %</h3><div class="fore loss"><svg viewBox="0 0 270 64" preserveAspectRatio="none" role="img" aria-label="How far the reading is off over time"><path class="lt"/><path class="wedge"/><path class="curve"/><path class="peek"/></svg><small></small></div><div class="axis"><small></small><small>now</small></div>`;
function lossCurve(k){
 const box=$('part').querySelector('.loss'),q=s=>box.querySelector(s),g=rec?.grid,end=g?spot(g,recT):drift.t.length-1,list=g?g.by[k]:drift[k],step=Math.max(1,Math.floor(end/200)),pts=[];for(let i=end;i>=0;i-=step)if(list[i]===list[i])pts.unshift([i/Math.max(end,1)*270,list[i]]);
 const L=bound(k),top=Math.max(L*2,...pts.map(p=>p[1]*1.15)),y=v=>(64-clamp(v/top,0,1)*62).toFixed(1),d=pts.map(([x,v])=>x.toFixed(1)+' '+y(v)).join('L');
 q('.curve').setAttribute('d',pts.length>1?'M'+d:'');q('.wedge').setAttribute('d',pts.length>1?`M${pts[0][0]} 64L${d}L270 64Z`:'');q('.lt').setAttribute('d',`M0 ${y(L)}H270`);const s=q('small');setText(s,`Normal up to ${+L.toFixed(1)}%`);s.style.top=y(L)/.64+'%';
 const ax=box.nextElementSibling.children,p=peekL<0?null:pts.reduce((a,b)=>Math.abs(b[0]-peekL*270)<Math.abs(a[0]-peekL*270)?b:a,pts[0]),n=p&&Math.round(p[0]/270*end),when=n=>rec?(day(rec.t0)!=day(recT)?day(g.t0+n*g.step)+', ':'')+clock(g.t0+n*g.step).slice(0,5):`${Math.round(S.t-drift.t[n])} s ago`;
 q('.peek').setAttribute('d',p?`M${p[0].toFixed(1)} 0V64`:'');setText(ax[0],p?`${when(n)}: ${p[1].toFixed(1)}%`:when(0));setText(ax[1],p?'':'now')}
/* a film of a start or a stop: nothing runs yet, or everything has stopped */
const resting=()=>film.k=='start'?!film.n:S.mode=='off'&&S.sm=='off';
/* short reading and colour of every area, for the list and for the screens in the control room */
const states=()=>{const no='#77828e',A={all:[mw(total()),S.mode=='run'&&S.sm=='run'&&!soonest()?C.teal:S.mode=='trip'||S.sm=='trip'?C.red:C.amber],gas:[fuel().toFixed(1)+' kg/s',on()?C.teal:no],gt:[mw(S.mw),S.mode=='run'&&!S.early.vib&&!S.early.temp?C.teal:S.mode=='trip'?C.red:S.mode=='off'?no:C.amber],hrsg:[fmt(steam())+' kg/s',S.q>45?C.teal:C.amber],st:[mw(S.st),S.sm=='trip'?C.red:S.sm=='run'&&S.st>1&&!S.early.vac?C.teal:S.sm=='off'?no:C.amber],cool:[fmt(S.cw)+'% flow',S.cw>90?C.teal:C.amber],yard:[mw(Math.abs(toGrid())),total()>1?C.teal:C.amber],water:[fmt(rejected()/2.45*1.25)+' kg/s',C.teal],ctl:[`${+on()+(S.st>1)} of 2 units`,C.teal]};
 if(S.no.size)for(const [k,f] of Object.entries({all:'mw st',gas:'fuel',gt:'mw',hrsg:'q',st:'st',cool:'cw',yard:'mw st',water:'q st',ctl:'mw st'}))if(rd(f,'')) A[k]=['No data',no];
 if(S.boot){const b=(k,off,ready)=>A[k][1]=off?no:ready?C.teal:C.blue,up=film.k=='start';b('all',resting(),up?filmDone():!film.n);b('gas',!flame(),1);b('gt',S.mode=='off',S.mode=='run');b('hrsg',S.q<1,up?S.sm!='off':S.mode=='run');b('st',S.sm=='off',S.sm=='run');b('cool',S.cw<1,S.cw>90);b('water',rejected()<1,1);b('yard',0,1);if(toGrid()<0)A.yard[0]=mw(-toGrid())+' in'}
 if(S.slow){const k=LOSS[S.slow.k][3];for(const q of [PARTS[k].u||k,'all'])if(A[q][1]==C.teal)A[q][1]=C.amber}
 if(S.hush)for(const k in A)A[k][1]=C.teal;else if(S.alarm3){const k=DRILLS[S.wrong].area;A[PARTS[k].u||k][1]=A.all[1]=C.red}
 return A};
/* cost of a fault: shown in place of the area. A recording is measured, the simulation is worked out for a number of hours.
   costs: currency, own prices by currency, hours off after a trip, hours of a planned stop. Kept in the browser */
let costOn=false,washOn=false,costUnit='gt',peekC=-1; // washOn: the best day to wash is shown (js/wash-panel.js)
const costs={cur:'₹',own:{},...HOURS};try{const q=JSON.parse(localStorage.getItem('costs')||'{}'),num=v=>typeof v=='number'&&v>=0&&v<=1e7;if(q.cur in MONEY)costs.cur=q.cur;for(const k of ['off','stop'])if(num(q[k]))costs[k]=q[k];for(const k in MONEY)if(q.own?.[k]?.length==2&&q.own[k].every(num))costs.own[k]=q.own[k]}catch{}
const kept=structuredClone(costs); // what is saved. The numbers of a link (js/link.js) are shown but not saved, costs.sent marks them
const prices=()=>costs.own[costs.cur]||MONEY[costs.cur].slice(1),cash=v=>money(v,costs.cur);
$('cur').innerHTML=Object.keys(MONEY).map(k=>`<option>${k}</option>`).join('');
const fields=()=>{$('cur').value=costs.cur;[$('pp').value,$('pg').value]=prices();$('off').value=costs.off;$('stop').value=costs.stop};fields();
$('money').addEventListener('input',e=>{const k=e.target.id,v=parseFloat(e.target.value);if(k=='cur'){costs.cur=kept.cur=e.target.value;costs.sent=false;fields()}else{if(!(v>=0&&v<=+e.target.max))return;if(k=='pp'||k=='pg'){costs.own[costs.cur]=kept.own[costs.cur]=k=='pp'?[v,prices()[1]]:[prices()[0],v];costs.sent=false}else costs[k]=kept[k]=v}
 try{localStorage.setItem('costs',JSON.stringify(kept))}catch{}panels()});
$('money').addEventListener('change',fields); // an empty or wrong field shows the last good number again
$('which').onclick=e=>{const u=e.target.dataset.u;if(u){costUnit=u;panels()}};
/* faults of the recording up to the time shown, the last one is the one that counts now */
const faults=()=>rec?rec.faults.filter(f=>f.t[0]<=recT):[];
function costPanel(){
 const q=s=>$('money').querySelector(s),f=faults().at(-1),shown=!rec||!!f,p=prices(),at=x=>(day(x)!=day(recT)?day(x)+', ':'')+clock(x).slice(0,5),name=u=>u=='gt'?'Gas turbine':'Steam turbine';
 const unit=!rec?costUnit:f&&f.trip<=recT?f.unit:'',base=rec?f?.base:S.base,loss=!shown?null:rec?lossAt(f,recT):lossFor(base,unit,costs.off),gas=shown&&loss.gas===loss.gas;
 setText($('what'),!rec?`${name(unit)} trip at ${mw(base.mw+base.st)}. ${unit=='gt'?'Without it there is no steam, so both turbines stop.':'The gas turbine keeps burning gas, but its steam is not used.'}`:!f?rec.faults.length?'No fault so far. The cost is counted from the first alarm.':rec.live?'No alarm since the readings began, so nothing is counted. A stop without an alarm may be planned.':'No alarm in this recording, so nothing is counted. A stop without an alarm may be planned.'
  :`${unit?name(unit)+' trip':WATCH[f.sensor][0]+' alarm'+(loss.over?', no trip':'')}. Counted from ${f.alarm?'the alarm at ':''}${at(f.t[0])}${loss.over?unit?` until ${at(f.t.at(-1))}, when the plant was back`:` to ${at(f.t.at(-1))}`:recT>=rec.t1&&!rec.live?'. The recording ends before the plant is back':', still counting'}.`);
 $('which').hidden=$('offl').hidden=!!rec;for(const b of $('which').children)b.setAttribute('aria-pressed',b.dataset.u==unit);
 $('lost').hidden=!rec||!f;for(const e of $('money').querySelectorAll(':scope>.row:not(#offl),:scope>.trk'))e.hidden=!shown;$('plan').hidden=!shown||!unit;
 const never=base&&(base.mw+base.st)*p[0]<(base.gas||0)*p[1];
 setText($('terms'),`Estimate at ${priceNote()} prices. Repairs cost extra.${never?' At these prices the gas costs more than the power brings in.':''}${f?.holes?' Times without readings are not counted.':''}`);
 if(!shown)return;
 const sum=cost(loss,p),[a,b]=$('money').querySelectorAll(':scope>.row:not(#offl)'),made=Math.max(0,loss.mwh);setText(a.firstChild,`Sales lost, ${fmt(made,made<10?1:0)} MWh`);setText(a.lastChild,cash(made*p[0]));setText(b.lastChild,gas?cash(-loss.gas*p[1]):'No data');
 const s=q('.sum');setText(s.firstChild,gas?rec&&!loss.over?'Cost so far':'Cost':'Cost without the gas');setText(s.lastChild,cash(sum));
 const other=unit?lossFor(base,unit,costs.stop):null,plan=other?cost(gas?other:{mwh:other.mwh},p):0,top=Math.max(sum,plan,1),w=v=>clamp(v/top*100,0,100)+'%';q(':scope>.trk i').style.width=w(sum);
 if(unit){setText(q('#plan .sum b'),cash(plan));q('#plan .trk i').style.width=w(plan);const d=sum-plan,m=f&&f.warned?Math.round((f.trip-f.warned)/60):0;
  setText(q('.est'),(d>0?`The planned stop costs ${cash(d)} less.`:rec&&!loss.over?'The trip has not cost more than this yet.':'The planned stop saves nothing here.')+(m?` The early warning came ${m<120?m+' min':(m/60).toFixed(1)+' h'} before the trip.`:''))}
 if(rec)lostChart(f,loss)}
/* output during the fault against the level before. The red part was not made */
function lostChart(f,loss){
 const e=loss.over?f.t.at(-1):recT,len=Math.max(1800,e-f.t[0]),a=Math.max(rec.t0,f.t[0]-len*.1),b=Math.max(a+1,Math.min(recT,e+len*.1)),level=f.base.mw+f.base.st,x=t=>((t-a)/(b-a)*270).toFixed(1),y=v=>(70-clamp(v/level/1.35,0,1)*70).toFixed(1),out=t=>{const p=valueAt(rec.ch.mw,t),q=valueAt(rec.ch.st,t);return p.ok&&q.ok?p.v+q.v:NaN};
 const ts=[...Array.from({length:121},(_,i)=>lerp(a,b,i/120)),f.t[0],e].filter(t=>t<=b).sort((p,q)=>p-q),pts=ts.map(t=>[t,out(t)]),box=$('lost').firstElementChild,q=s=>box.querySelector(s);let d='',g='',run=[];
 const close=()=>{if(run.length>1)g+=`M${x(run[0][0])} ${y(level)}L${run.map(([t,v])=>x(t)+' '+y(Math.min(v,level))).join('L')}L${x(run.at(-1)[0])} ${y(level)}Z`;run=[]};
 pts.forEach(([t,v],i)=>{if(v!==v){close();return}d+=(i&&pts[i-1][1]===pts[i-1][1]?'L':'M')+x(t)+' '+y(v);if(t>=f.t[0]&&t<=e)run.push([t,v])});close();
 q('.curve').setAttribute('d',d);q('.gone').setAttribute('d',g);q('.lt').setAttribute('d',`M0 ${y(level)}H270`);setText(q('small'),`Before the fault ${mw(level)}`);q('small').style.top=y(level)/.7+'%';
 const on=peekC>=0,t=lerp(a,b,peekC),v=on?out(t):0,[l,r]=$('lost').lastElementChild.children;q('.peek').setAttribute('d',on?`M${x(t)} 0V70`:'');setText(l,on?`${clock(t).slice(0,5)}: ${v===v?mw(v):'No data'}`:clock(a).slice(0,5));setText(r,on?'':clock(b).slice(0,5))}
{const box=$('lost').firstElementChild,at=e=>{const r=box.getBoundingClientRect();peekC=clamp((e.clientX-r.left)/r.width,0,1);panels()};box.addEventListener('pointermove',at);box.addEventListener('pointerdown',at);for(const n of ['pointerleave','pointercancel'])box.addEventListener(n,()=>{peekC=-1;panels()})}
function showCost(v){costOn=v;if(v){showTab('details');serviceOn=washOn=false;if(tour>=0)tour=-1}ui();if(v&&(duo||matchMedia('(max-width:1079px)').matches))$('money').scrollIntoView({behavior:calm?'auto':'smooth'})}
/* maintenance (js/service.js): shown in place of the readings. Dates count from the day shown, in a recording from its day */
let serviceOn=false,jobsNow='';
const usual={},inside=k=>k=='all'?Object.keys(SERVICE):k=='gt'?Object.keys(SERVICE).filter(q=>PARTS[q].u=='gt'):[k];
const dueStates=()=>Object.fromEntries(Object.keys(PARTS).filter(k=>!PARTS[k].u).map(k=>{const q=plan(inside(k))[0];return[k,[q.wear?.now?'now':q.wear?'next stop':inDays(q.days),q.wear?.now?C.red:q.wear||q.days<SOON?C.amber:C.teal]]}));
const dueSoon=()=>plan(inside('all')).filter(q=>q.wear||q.days<SOON).flatMap(q=>[q.k,PARTS[q.k].u]);
function servicePanel(){
 const date=d=>new Date((rec?.date?recT*1000:Date.now())+d*864e5).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}),row=(a,b)=>`<div class="row"><span>${a}</span><b>${b}</b></div>`,bar=q=>{const s=SERVICE[q.k];return`<div class="trk"><i style="--k:${q.wear||q.days<SOON?C.amber:C.teal};width:${s.since/s.every*100}%"></i></div>`};
 const note=`<p class="fine"><small>Made-up service data${rec&&!rec.made?', not from your file':''}.</small></p>`,many=inside(sel).length>1;let h=`<h2>${many&&sel=='all'?'Maintenance':PARTS[sel].n}</h2>`;
 if(many)h+=`<p>${sel=='all'?'What comes next':'Its parts, the most urgent first'}. Choose a part to see its hours.</p><div class="jobs">${plan(inside(sel)).slice(0,6).map(q=>`<button data-k="${q.k}"><span>${PARTS[q.k].n}<small>${q.wear?.now?'Check now':q.wear?'Check at the next stop':SERVICE[q.k].next}</small></span><b>${q.wear?.now?'now':q.wear?'soon':inDays(q.days)}</b>${bar(q)}</button>`).join('')}</div>`;
 else{const s=SERVICE[sel],[q]=plan([sel]);h+=(q.wear?`<p class="warn${q.wear.now?' now':''}">${q.wear.text}</p>`:'')+`<p>${s.next}.</p>`+row('Running hours',fmt(s.h)+' h')+row('Last service',date(-s.since/RUN))+row('Work done',s.did)+(sel=='com'&&(!rec||rec.made)?row('Last wash',date(-washedAgo())):'')+row('Next inspection',date(q.days))+row('Responsible',plain(nameOf(sel)))
  +`<div class="hours">${bar(q)}<div class="axis"><small>${fmt(s.since)} h since service</small><small>due at ${fmt(s.every)} h</small></div></div><p class="est">${fmt(hoursLeft(sel))} running hours left, about ${inDays(q.days)}. ${s.stop?`The ${s.stop=='gt'?'gas':'steam'} turbine must stand still for ${s.days} days.`:'The plant can run on during the work.'}</p>`+(sel=='com'?washButton:'')}
 h+=note;if(h!=jobsNow||!$('part').querySelector('.fine')){jobsNow=h;$('part').innerHTML=h}}
function showService(v){serviceOn=v;if(v){showTab('details');costOn=washOn=false;if(tour>=0)tour=-1}ui();if(v&&(duo||matchMedia('(max-width:1079px)').matches))$('part').scrollIntoView({behavior:calm?'auto':'smooth'})}
function panels(){
 const p=PARTS[sel],h=heat(),part=$('part'),mode=sel+(duo?' two':'')+(serviceOn?' service':S.drill?' drill':film?' '+film.k+(toGrid()<0):' '+lossHere());if(built!=mode){built=mode;serviceOn||build()}if(costOn)costPanel();if(washOn)washPanel();
 if(serviceOn)servicePanel();else{beside(part);if(!S.drill&&!film&&lossHere())lossCurve(S.slow.k)}
 if(duo)bothPanel();
 if(S.drill&&ACTS[sel]){part.querySelector('.act').disabled=drill.phase=='done';setText(part.querySelector('.told'),drill.note?.k==sel?drill.note.text:'')}
 if(serviceOn||duo);else if(sel=='all'){const none=!!rd('mw st fuel',''),g=h?S.mw/h*100:0,s=h?Math.min(S.st/h*100,98.5-10-g):0,l=h?1.5:0,k=h?S.boot?Math.max(10,98.5-g-S.q/h*100):10:0,v=none?[0,0,0,0,0]:[g,s,h?100-g-s-k-l:0,k,l];
  part.querySelectorAll('.stack i').forEach((e,i)=>e.style.width=`calc(${v[i].toFixed(1)}% - 2px)`);part.querySelectorAll('.key b').forEach((e,i)=>setText(e,none?'No data':v[i].toFixed(1)+'%'))}
 else if(PATH.includes(sel)){const v=[comp(),fire(),exh(),stackT()];part.querySelectorAll('.temps div').forEach((e,i)=>{setText(e.children[0],fmt(v[i]));e.children[1].style.height=Math.max(2,v[i]/1400*56)+'px'})}
 if(CURVE[sel]&&!serviceOn&&!film&&!duo)curve(CURVE[sel]);
 setText($('most'),rec&&!rec.made&&!S.no.has('air')?`air ${fmt(S.air)} °C`:S.no.has('air')||Math.round(S.air)==15?'rated 432 MW':`up to ${fmt(most())} MW at ${fmt(S.air)} °C`);
 setText($('mw'),rd('mw st','')?'–':fmt(total()));
 const y=v=>(83.5-v/TOP*84).toFixed(1),L=f=>hist.map((v,i)=>`${i*4.5} ${y(f(v))}`),a=L(v=>v[0]),b=L(v=>v[0]+v[1]),tr=$('trend').children;
 tr[1].setAttribute('d',`M0 84L${a.join('L')}L270 84Z`);tr[2].setAttribute('d',`M${a.join('L')}L${[...b].reverse().join('L')}Z`);tr[3].setAttribute('d','M'+a.join('L'));tr[4].setAttribute('d','M'+b.join('L'));
 const at=look<0?[S.mw,S.st]:hist[look];tr[5].toggleAttribute('hidden',look<0);if(look>=0){tr[5].setAttribute('x1',look*4.5);tr[5].setAttribute('x2',look*4.5)}
 setText($('ago'),rec||film?clock(look<0?histT:lerp(histT,recT,look/60))+(look<0?'':': '+mw(at[0]+at[1])):look<0?'1 minute ago':look==60?'Now':`${60-look} s ago: ${mw(at[0]+at[1])}`);setText($('now'),rec||film?clock():'now');$('split').querySelectorAll('b').forEach((e,i)=>setText(e,mw(at[i])));
 G.forEach((g,i)=>{const none=S.no.has(g[6]),v=none?0:g[3](),hot=v>g[5][0][1]&&!S.boot,[e,t,f]=lims[i];setText(t,none?'No data':v.toFixed(g[4]));e.classList.toggle('none',none);e.classList.toggle('hot',hot);f.style.width=clamp(v/g[2]*100,none?0:1,100)+'%';f.style.setProperty('--k',tone(g,v));
  const w=S.early[g[6]],[,,,m,marks]=lims[i];setText(m,w?span(w,'–'):S.boot&&v>g[5][0][1]?'not in use'+(film.k=='start'?' yet':''):'');m.classList.toggle('idle',S.boot);marks.forEach((q,n)=>q.classList.toggle('next',!!w&&w.limit==g[5][n][1]))});
 const A=serviceOn?dueStates():states();
 for(const e of $('tabs').children){const [v,k]=A[e.dataset.k];setText(e.lastChild,v);e.firstChild.style.setProperty('--k',k)}
 if(film){stepMarks();if(film.k!='start')morePanel()}
 const n=notice(),al=$('alarm');al.hidden=!n;if(n){al.style.setProperty('--k',n[0]);setText(al.querySelector('b'),n[1]);setText(al.querySelector('span'),n[2]);const q=al.lastElementChild,k=n[4]&&n[4]!=sel?n[4]:'';q.hidden=!k&&(!n[3]||n[3]=='cost'&&costOn||n[3]=='wash'&&washOn);q.dataset.f=k?'':n[3]||'';if(k)q.dataset.k=k;else delete q.dataset.k;if(n[3]||k)setText(q,k?'Show '+PARTS[k].n.toLowerCase():n[3]=='cost'?'Show cost':n[3]=='wash'?'Best day to wash':n[5]||$(n[3]).textContent)}
 safeTop=n?al.offsetTop+al.offsetHeight+4:60;limitDot();fillBars();
 messagePanel();
 $('tour').style.setProperty('--p',tour<0?'0%':(tour+tt/7)/(TOUR.length-1)*100+'%');
 $('odo').innerHTML=[...S.mwh.toFixed(1).padStart(6,'0')].map(d=>`<span${d=='.'?' class="d"':''}>${d}</span>`).join('');
 {const q=$('sub').offsetHeight;safeEnd=$('ctl').offsetHeight-(q&&q+8)-12}
 setText($('clock').lastElementChild,(rec?day(recT)+' ':'')+clock())}
