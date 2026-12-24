/* ---------- panels ---------- */
const fmt=(v,d=0)=>v.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const setText=(e,t)=>{if(e.textContent!=t)e.textContent=t};
/* text of a reading, or No data when the recording has nothing for one of its fields */
const rd=(fields,t)=>fields.split(' ').some(f=>S.no.has(f))?'No data':t;
/* time on the page: now, or the time in the recording */
const clock=(x=recT)=>!rec?new Date().toLocaleTimeString('en-GB'):rec.date?new Date(x*1000).toISOString().slice(11,19):[x/3600,x/60%60,x%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');
const day=x=>rec.date?new Date(x*1000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'';
/* limits: name, unit, end of the scale, value, decimals, marks, field. Teal is healthy, red means a limit is passed */
const G=[['Bearing 2 vibration','mm/s',17,()=>S.vib,1,[['Alarm',LIMIT.vib[0]],['Trip',LIMIT.vib[1]]],'vib'],['Condenser pressure','mbar',230,()=>S.vac,0,[['Alarm',LIMIT.vac[0]],['Trip',LIMIT.vac[1]]],'vac'],['Bearing 2 temperature','°C',140,()=>S.temp,0,[['Alarm',LIMIT.temp[0]]],'temp']];
$('gauges').innerHTML=G.map(([n,u,m,,,k])=>`<div class="lim"><div class="row"><span>${n}</span><b><span></span><small>${u}</small></b></div><div class="trk"><i></i>${k.map(q=>`<u style="left:${q[1]/m*100}%"></u>`).join('')}</div><div class="tks">${k.map(q=>`<small style="left:${q[1]/m*100}%">${q[0]} ${q[1]}</small>`).join('')}</div></div>`).join('');
const lims=[...$('gauges').children].map(e=>[e,e.querySelector('b span'),e.querySelector('i')]);
function log(t,k,at=clock()){const li=document.createElement('li'),tm=document.createElement('time'),s=document.createElement('span');tm.textContent=at;s.textContent=t;s.className=k;li.append(tm,s);$('log').prepend(li);while($('log').children.length>20)$('log').lastChild.remove()}
log('Plant running normally','g');
/* output of the last minute, one [gas turbine, steam turbine] pair a second. With a recording: 61 pairs from histT to the time shown */
const hist=Array.from({length:61},()=>[S.mw,S.st]);let ht=0,histT=0,look=-1,safeTop=46,safeEnd=50; // labels stay between safeTop (title or alarm message) and safeEnd (control bar, desktop)
{const svg=$('trend'),at=e=>{const r=svg.getBoundingClientRect();look=Math.round(clamp((e.clientX-r.left)/r.width,0,1)*60);panels()};
 svg.addEventListener('pointermove',at);svg.addEventListener('pointerdown',at);for(const n of ['pointerleave','pointercancel'])svg.addEventListener(n,()=>{look=-1;panels()});
 svg.firstElementChild.innerHTML=[0,200,400].map(v=>`<path d="M0 ${83.5-v/450*84}H270" stroke="#39424c" fill="none" vector-effect="non-scaling-stroke"/>`).join('');
 [[C.amber,'fill'],[C.teal,'fill'],[C.amber,'stroke'],[C.teal,'stroke']].forEach(([c,k],i)=>{const e=svg.children[i+1];e.setAttribute('fill',k=='fill'?c:'none');if(k=='fill')e.setAttribute('fill-opacity','.16');else{e.setAttribute('stroke',c);e.setAttribute('stroke-width',2);e.setAttribute('stroke-linejoin','round');e.setAttribute('vector-effect','non-scaling-stroke')}});
 svg.lastElementChild.setAttribute('stroke','#dfe6ec');svg.lastElementChild.setAttribute('vector-effect','non-scaling-stroke');
 $('split').innerHTML=[['Gas turbine',C.amber],['Steam turbine',C.teal]].map(([n,c])=>`<div class="key" style="--k:${c}"><i></i><span>${n}</span><b></b></div>`).join('')}
const mw=v=>fmt(v)+' MW';
/* v: camera target, distance, turn, tilt */
const PARTS={
 all:{n:'Whole plant',d:'Gas is burned once and used twice: first in a gas turbine, then its hot exhaust makes steam for a second turbine.',r:()=>[['Efficiency',rd('mw st fuel',on()?(total()/heat()*100).toFixed(1)+'%':'0%')],['Fuel gas',rd('fuel',fuel().toFixed(1)+' kg/s')],['CO₂',rd('mw st fuel',total()>1?fmt(fuel()*2.75*3600/total())+' kg/MWh':'0 kg/MWh')]],v:[[9,3,-17],126,.5,1.03]},
 gas:{n:'Gas supply',p:[27.5,5.5,27],d:'Natural gas arrives by pipeline. It is filtered, measured, heated and set to the right pressure for the turbine.',r:()=>[['Gas flow',rd('fuel',fuel().toFixed(1)+' kg/s')],['Heat in fuel',rd('fuel',mw(heat()))],['Pressure','32 bar']],v:[[27.3,1.2,27.6],28.5,.42,1.02]},
 gt:{n:'Gas turbine',p:[1,14,0],d:'Burns the gas and drives its own generator.',r:()=>[['Output',rd('mw',mw(S.mw))],['Shaft speed',rd('rpm',fmt(S.rpm)+' rpm')],['Own efficiency',rd('mw fuel',on()?(eff()*100).toFixed(1)+'%':'0%')]],v:[[.2,4,0],26,.5,1.12]},
 hrsg:{n:'Boiler',p:[27,23,0],d:'Exhaust at 600 °C flows across tubes full of water and turns it into steam. No extra fuel is needed.',r:()=>[['Steam made',rd('q',fmt(steam())+' kg/s')],['Heat recovered',rd('q',mw(S.q))],['Stack gas',(on()?110:fmt(lerp(30,80,S.rpm/3000)))+' °C']],v:[[28.5,12,0],54,.55,1.14]},
 st:{n:'Steam turbine',p:[-1,8.6,-26],d:'Steam from the boiler spins a second shaft and generator.',r:()=>[['Output',rd('st',mw(S.st))],['Shaft speed',rd('srpm',fmt(S.srpm)+' rpm')],['Condenser',rd('vac',fmt(S.vac)+' mbar')]],v:[[-1.4,4.6,-26],28.5,.34,.86]},
 cool:{n:'Cooling towers',p:[38,40,-56],d:'Used steam turns back to water, and the towers release the leftover heat as vapour.',r:()=>[['Heat released',rd('q st',mw(rejected()))],['Cooling water',rd('cw',fmt(5400*S.cw/100)+' kg/s')],['Pump flow',rd('cw',fmt(S.cw)+'%')]],v:[[36,15,-54],78,.7,1.19]},
 yard:{n:'Switchyard',p:[-47,14,-14],d:'Transformers raise the voltage so power can travel a long way with little loss.',r:()=>[['To the grid',rd('mw st',mw(total()*.98))],['Line voltage','400 kV'],['Used on site',rd('mw st',mw(total()*.02))]],v:[[-44,4,-14],50,-.5,1.1]},
 water:{n:'Water',p:[58.2,8.6,-9],d:'Water from the reservoir is cleaned here. Most goes to the cooling towers, and a little is purified for the boiler.',r:()=>[['Water used',rd('q st',fmt(rejected()/2.45*1.25)+' kg/s')],['Pure water to boiler',rd('q',(steam()*.015).toFixed(1)+' kg/s')],['Pure water tanks','2 of 2 full']],v:[[61.5,1.4,-3.5],36,.42,1.02]},
 ctl:{n:'Control room',p:[-7.8,9,23.4],d:'Operators watch the plant and start or stop units from here. Their screens show the same readings as this page.',r:()=>[['Units online',rd('mw st',(+on()+(S.st>1))+' of 2')],['Active alarms',(S.alarm||S.mode=='trip')+(S.alarm2||S.sm=='trip')+S.hot||'None'],['Load set point',rd('load',Math.round(S.load*100)+'%')]],v:[[-7.2,4.6,27],18,.2,1.0]},
 com:{n:'Compressor',u:'gt',p:[1.4,4.9,0],d:'Fourteen rows of blades here squeeze the incoming air.',r:()=>[['Pressure ratio',lerp(1,18,(S.rpm/3000)**2*(on()?.75+.25*S.mw/288:.3)).toFixed(1)],['Exit air',fmt(comp())+' °C'],['Air flow',fmt(690*(S.rpm/3000)*(on()?.65+.35*S.mw/288:.4))+' kg/s']],v:[[1.4,3,0],10,.45,1.12]},
 bur:{n:'Combustor',u:'gt',p:[3.9,5.7,0],d:'Fuel gas burns inside a ring of cans.',r:()=>[['Firing temperature',on()?fmt(fire())+' °C':'Flame out'],['Fuel gas',rd('fuel',fuel().toFixed(1)+' kg/s')],['Cans lit',on()?'14 of 14':'0 of 14']],v:[[3.9,3,0],9.5,.75,1.08]},
 tur:{n:'Turbine',u:'gt',p:[5.6,5.1,0],d:'Hot gas expands through four rows of blades and spins the shaft.',r:()=>[['Inlet gas',fmt(fire())+' °C'],['Exhaust gas',fmt(exh())+' °C'],['Blade rows','4']],v:[[5.8,3,0],10,.8,1.1]},
 gen:{n:'Generator',u:'gt',p:[-6.7,5.1,0],d:'Turns shaft rotation into electricity for the grid.',r:()=>[['Output',rd('mw',mw(S.mw))],['Frequency',rd('rpm',(S.rpm/60).toFixed(1)+' Hz')],['Cooling','Hydrogen']],v:[[-6.4,3,0],12,-.4,1.15]},
 brg:{n:'Bearing 2',u:'gt',p:[-3.05,4.05,.3],d:'Carries the shaft on a thin film of oil.',r:()=>[['Vibration',rd('vib',S.vib.toFixed(1)+' mm/s')],['Metal temperature',rd('temp',fmt(S.temp)+' °C')],['Oil flow',rd('oil',fmt(S.oil)+'%')]],v:[[-3,3,0],8.5,-.55,1.12]}};
const TOUR=['gas','bur','gen','hrsg','st','cool','yard','all'];let tour=-1,tt=0;
let sel='all',xr=0,xrT=0,op=0,opT=0;const area=()=>PARTS[sel].u||sel;
const btns=f=>Object.entries(PARTS).filter(([,p])=>f(p)).map(([k,p])=>`<button data-k="${k}">${p.n}</button>`).join('');
$('tabs').innerHTML=Object.entries(PARTS).filter(([,p])=>!p.u).map(([k,p])=>`<button data-k="${k}"><i class="dot"></i><span>${p.n}</span><b></b></button>`).join('');
$('pins').innerHTML=Object.entries(PARTS).filter(([,p])=>p.p).map(([k,p])=>`<button class="pin" data-k="${k}" aria-label="${p.n}"><i></i><span>${p.n}</span></button>`).join('');
const pins=[...document.querySelectorAll('.pin')];
/* what the message over the 3D view says: colour, title, text, and the button that does the same as the fault button */
function notice(){
 if(rec){const [a,b]=LIMIT.vib,[c,d]=LIMIT.vac,high=(k,n,v,t)=>S.no.has(k)?[C.red,n+' alarm',`The sensor is silent. Its last reading was ${v}.`]:[C.red,n+' '+v,t];
  if(S.gap)return[C.amber,'No readings at this time','The recording has a gap here. The 3D view keeps the last state.'];
  if(S.mode=='trip')return[C.red,'Gas turbine tripped',`Bearing 2 vibration had passed the trip limit of ${b} mm/s.`];
  if(S.sm=='trip')return[C.red,'Steam turbine tripped',`Condenser pressure had passed the trip limit of ${d} mbar.`];
  if(S.mode=='fault')return high('vib','Bearing 2 vibration',S.vib.toFixed(1)+' mm/s',`Alarm at ${a}, trip at ${b}.`);
  if(S.hot)return high('temp','Bearing 2 temperature',fmt(S.temp)+' °C',`Alarm at ${LIMIT.temp[0]}.`);
  if(S.sm=='fault')return high('vac','Condenser pressure',fmt(S.vac)+' mbar',`Alarm at ${c}, trip at ${d}.`)}
 if(S.mode=='trip')return[C.red,'Gas turbine tripped','Fuel is shut off. Steam falls and the steam turbine stops.','fault'];
 if(S.sm=='trip')return[C.red,'Steam turbine tripped','Steam now bypasses it. The gas turbine keeps running.','fault2'];
 if(S.mode=='fault')return[S.alarm?C.red:C.amber,`Bearing 2 vibration ${S.vib.toFixed(1)} mm/s`,S.alarm?'Above the alarm limit. The gas turbine trips at 14.7.':'Oil flow is falling. Alarm at 9.3, trip at 14.7.','fault'];
 if(S.sm=='fault')return[S.alarm2?C.red:C.amber,`Condenser pressure ${fmt(S.vac)} mbar`,S.alarm2?'Above the alarm limit. The steam turbine trips at 200.':'Cooling flow is falling. Alarm at 120, trip at 200.','fault2'];
 if(S.mode=='start')return[C.blue,'Gas turbine starting',`${fmt(S.rpm)} of 3,000 rpm`];
 if(S.sm=='start')return[C.blue,'Steam turbine starting',`${fmt(S.srpm)} of 3,000 rpm`]}
function ui(){
 const a=area(),label=(id,t)=>setText($(id).querySelector('span')||$(id),t);
 const sub=a=='gt'?btns(p=>p.u=='gt'):'';if($('sub').dataset.a!=a){$('sub').dataset.a=a;$('sub').innerHTML=sub}
 document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==sel||b.dataset.k==a));
 for(const tb of [$('tabs'),$('sub')]){const act=tb.querySelector('[aria-pressed=true]');if(act)tb.scrollLeft=act.offsetLeft-tb.offsetLeft-tb.clientWidth/2+act.offsetWidth/2}
 const b1=S.mode=='fault'||S.mode=='trip',b2=S.sm=='fault'||S.sm=='trip';
 pins.forEach(b=>{const k=b.dataset.k,p=PARTS[k];b.hidden=a=='gt'?p.u!='gt':!!p.u;b.classList.toggle('on',k==sel);b.classList.toggle('bad',b1&&(k=='brg'||k=='gt')||b2&&(k=='st'||k=='cool'&&S.sm=='fault'));b.w=b.lastChild.offsetWidth});
 $('xray').setAttribute('aria-pressed',!!xrT);$('open').setAttribute('aria-pressed',!!opT);label('open',opT?'Close turbines':'Open turbines');
 $('tour').setAttribute('aria-pressed',tour>=0);label('tour',tour>=0?'Stop tour':'Follow the energy');
 $('cap').hidden=tour<0;if(tour>=0){const [n,t,d]=$('cap').children;n.textContent=`${tour+1} of ${TOUR.length}`;t.textContent=PARTS[sel].n;d.textContent=PARTS[sel].d}
 label('fault',{run:'Bearing fault',fault:'Stop bearing fault',trip:'Restart gas turbine',start:'Gas turbine starting…'}[S.mode]);$('fault').disabled=S.mode=='start';
 label('fault2',{run:'Cooling pump fault',fault:'Stop pump fault',trip:'Restart steam turbine',start:'Steam turbine starting…'}[S.sm]);$('fault2').disabled=S.sm=='start'||S.mode!='run'&&S.sm=='run';
 const off=[S.mode,S.sm].map(m=>m=='off'),[t,k]=S.gap?['No data',C.amber]:S.mode=='trip'?['Gas turbine tripped',C.red]:S.sm=='trip'?['Steam turbine tripped',C.red]:rec&&(b1||b2||S.hot)?['Alarm',C.red]:b1||b2?['Fault developing',C.amber]:S.mode=='start'||S.sm=='start'?['Starting up',C.blue]:off[0]||off[1]?[(off[0]&&off[1]?'Plant':off[0]?'Gas turbine':'Steam turbine')+' stopped','#98a3af']:['Running',C.teal];label('state',t);$('state').style.setProperty('--k',k);$('state').classList.toggle('pulse',k!=C.teal&&k!='#98a3af');
 $('loadv').textContent=Math.round(S.load*100)+'%';panels()}
/* chart under the readings of the chosen area: energy split for the whole plant, gas temperature along the hot path */
const PATH=['gt','com','bur','tur','hrsg'];let built='';
const energyRows=[['Gas turbine power',C.amber],['Steam turbine power',C.teal],['Cooling towers',C.blue],['Stack','#98a3af'],['Other losses','#5f6a76']];
function build(){built=sel;const p=PARTS[sel];
 $('part').innerHTML=`<h2>${p.n}</h2><p>${p.d}</p>`+p.r().map(r=>`<div class="row"><span>${r[0]}</span><b></b></div>`).join('')
 +(sel=='all'?`<h3>Where the fuel energy goes</h3><div class="stack">${energyRows.map(r=>`<i style="--k:${r[1]}"></i>`).join('')}</div>${energyRows.map(r=>`<div class="key" style="--k:${r[1]}"><i></i><span>${r[0]}</span><b></b></div>`).join('')}`
 :PATH.includes(sel)?`<h3>Gas temperature along the way, °C</h3><div class="temps">${[['Compressed','com gt'],['Firing','bur gt'],['Exhaust','tur gt'],['Stack','hrsg gt']].map(t=>`<div class="${t[1].split(' ').includes(sel)?'hi':''}"><b></b><i></i><small>${t[0]}</small></div>`).join('')}</div>`:'')}
/* short reading and colour of every area, for the list and for the screens in the control room */
const states=()=>{const no='#77828e',A={all:[mw(total()),S.mode=='run'&&S.sm=='run'?C.teal:S.mode=='trip'||S.sm=='trip'?C.red:C.amber],gas:[fuel().toFixed(1)+' kg/s',on()?C.teal:no],gt:[mw(S.mw),S.mode=='run'?C.teal:S.mode=='trip'?C.red:S.mode=='off'?no:C.amber],hrsg:[fmt(steam())+' kg/s',S.q>45?C.teal:C.amber],st:[mw(S.st),S.sm=='trip'?C.red:S.sm=='run'&&S.st>1?C.teal:S.sm=='off'?no:C.amber],cool:[fmt(S.cw)+'% flow',S.cw>90?C.teal:C.amber],yard:[mw(total()*.98),total()>1?C.teal:C.amber],water:[fmt(rejected()/2.45*1.25)+' kg/s',C.teal],ctl:[`${+on()+(S.st>1)} of 2 units`,C.teal]};
 if(S.no.size)for(const [k,f] of Object.entries({all:'mw st',gas:'fuel',gt:'mw',hrsg:'q',st:'st',cool:'cw',yard:'mw st',water:'q st',ctl:'mw st'}))if(rd(f,'')) A[k]=['No data',no];
 return A};
function panels(){
 if(built!=sel)build();
 const p=PARTS[sel],h=heat(),part=$('part');p.r().forEach((r,i)=>setText(part.querySelectorAll('.row b')[i],r[1]));
 if(sel=='all'){const none=!!rd('mw st fuel',''),g=h?S.mw/h*100:0,s=h?Math.min(S.st/h*100,98.5-10-g):0,k=h?10:0,l=h?1.5:0,v=none?[0,0,0,0,0]:[g,s,h?100-g-s-k-l:0,k,l];
  part.querySelectorAll('.stack i').forEach((e,i)=>e.style.width=`calc(${v[i].toFixed(1)}% - 2px)`);part.querySelectorAll('.key b').forEach((e,i)=>setText(e,none?'No data':v[i].toFixed(1)+'%'))}
 else if(PATH.includes(sel)){const v=[comp(),fire(),exh(),on()?110:lerp(30,80,S.rpm/3000)];part.querySelectorAll('.temps div').forEach((e,i)=>{setText(e.children[0],fmt(v[i]));e.children[1].style.height=Math.max(2,v[i]/1400*56)+'px'})}
 setText($('mw'),rd('mw st','')?'–':fmt(total()));
 const y=v=>(83.5-v/450*84).toFixed(1),L=f=>hist.map((v,i)=>`${i*4.5} ${y(f(v))}`),a=L(v=>v[0]),b=L(v=>v[0]+v[1]),tr=$('trend').children;
 tr[1].setAttribute('d',`M0 84L${a.join('L')}L270 84Z`);tr[2].setAttribute('d',`M${a.join('L')}L${[...b].reverse().join('L')}Z`);tr[3].setAttribute('d','M'+a.join('L'));tr[4].setAttribute('d','M'+b.join('L'));
 const at=look<0?[S.mw,S.st]:hist[look];tr[5].toggleAttribute('hidden',look<0);if(look>=0){tr[5].setAttribute('x1',look*4.5);tr[5].setAttribute('x2',look*4.5)}
 setText($('ago'),rec?clock(look<0?histT:lerp(histT,recT,look/60))+(look<0?'':': '+mw(at[0]+at[1])):look<0?'1 minute ago':look==60?'Now':`${60-look} s ago: ${mw(at[0]+at[1])}`);setText($('now'),rec?clock():'now');$('split').querySelectorAll('b').forEach((e,i)=>setText(e,mw(at[i])));
 G.forEach((g,i)=>{const none=S.no.has(g[6]),v=none?0:g[3](),hot=v>g[5][0][1],[e,t,f]=lims[i];setText(t,none?'No data':v.toFixed(g[4]));e.classList.toggle('none',none);e.classList.toggle('hot',hot);f.style.width=clamp(v/g[2]*100,none?0:1,100)+'%';f.style.setProperty('--k',hot?C.red:C.teal)});
 const A=states();
 for(const e of $('tabs').children){const [v,k]=A[e.dataset.k];setText(e.lastChild,v);e.firstChild.style.setProperty('--k',k)}
 const n=notice(),al=$('alarm');al.hidden=!n;if(n){al.style.setProperty('--k',n[0]);setText(al.querySelector('b'),n[1]);setText(al.querySelector('span'),n[2]);const q=al.lastElementChild;q.hidden=!n[3];if(n[3]){q.dataset.f=n[3];setText(q,$(n[3]).textContent)}}
 safeTop=n?al.offsetTop+al.offsetHeight+4:46;
 $('tour').style.setProperty('--p',tour<0?'0%':(tour+tt/7)/(TOUR.length-1)*100+'%');
 $('odo').innerHTML=[...S.mwh.toFixed(1).padStart(6,'0')].map(d=>`<span${d=='.'?' class="d"':''}>${d}</span>`).join('');
 {const q=$('sub').offsetHeight;safeEnd=$('ctl').offsetHeight-(q&&q+8)-12}
 setText($('clock').lastElementChild,(rec?day(recT)+' ':'')+clock())}
