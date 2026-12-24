/* ---------- panels ---------- */
const fmt=(v,d=0)=>v.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const bar=(n,v,w,k)=>`<div class="bar" style="--k:${k}"><div class="row"><span>${n}</span><b>${v}</b></div><u><i style="width:${w}%"></i></u></div>`;
const G=[['Vibration, mm/s',20,()=>S.vib,1,()=>S.vib>9.3?C.red:C.teal],['Condenser, mbar',250,()=>S.vac,0,()=>S.vac>120?C.red:C.blue],['Bearing, °C',140,()=>S.temp,0,()=>S.temp>107?C.red:C.amber]];
const arc='M14 62A32 32 0 1 1 62 62';
$('gauges').innerHTML=G.map(g=>`<div><svg viewBox="0 0 76 70"><path d="${arc}" fill="none" stroke="#30363e" stroke-width="6"/><path class="v" d="${arc}" pathLength="100" fill="none" stroke-width="6"/></svg><b></b><small>${g[0]}</small></div>`).join('');
const gv=[...document.querySelectorAll('#gauges .v')],gb=[...document.querySelectorAll('#gauges b')];
function log(t,k){const li=document.createElement('li'),tm=document.createElement('time'),s=document.createElement('span');tm.textContent=new Date().toLocaleTimeString('en-GB');s.textContent=t;s.className=k;li.append(tm,s);$('log').prepend(li);while($('log').children.length>20)$('log').lastChild.remove()}
log('Plant running normally','g');
const hist=Array.from({length:61},(_,i)=>total()+Math.sin(i*.35)*2.2+Math.sin(i*.9)*1.2);let ht=0;
const mw=v=>fmt(v)+' MW';
/* v: camera target, distance, turn, tilt */
const PARTS={
 all:{n:'Whole plant',d:'Gas is burned once and used twice: first in a gas turbine, then its hot exhaust makes steam for a second turbine.',r:()=>[['Efficiency',on()?(total()/heat()*100).toFixed(1)+'%':'0%'],['Fuel gas',fuel().toFixed(1)+' kg/s'],['CO₂',total()>1?fmt(fuel()*2.75*3600/total())+' kg/MWh':'0 kg/MWh']],v:[[9,3,-17],126,.5,1.03]},
 gas:{n:'Gas supply',p:[26,7.5,27],d:'Natural gas is filtered, heated and set to the right pressure before it reaches the turbine.',r:()=>[['Gas flow',fuel().toFixed(1)+' kg/s'],['Heat in fuel',mw(heat())],['Pressure','32 bar']],v:[[25,3,27],30,.5,1.12]},
 gt:{n:'Gas turbine',p:[1,14,0],d:'Burns the gas and drives its own generator.',r:()=>[['Output',mw(S.mw)],['Shaft speed',fmt(S.rpm)+' rpm'],['Own efficiency',on()?(eff()*100).toFixed(1)+'%':'0%']],v:[[-1,4,0],27,.5,1.12]},
 hrsg:{n:'Boiler',p:[27,22,0],d:'Exhaust at 600 °C flows across tubes full of water and turns it into steam. No extra fuel is needed.',r:()=>[['Steam made',fmt(steam())+' kg/s'],['Heat recovered',mw(S.q)],['Stack gas',(on()?110:fmt(lerp(30,80,S.rpm/3000)))+' °C']],v:[[27,10,0],50,.55,1.14]},
 st:{n:'Steam turbine',p:[0,14,-26],d:'Steam from the boiler spins a second shaft and generator.',r:()=>[['Output',mw(S.st)],['Shaft speed',fmt(S.srpm)+' rpm'],['Condenser',fmt(S.vac)+' mbar']],v:[[-1,5,-26],30,.42,.98]},
 cool:{n:'Cooling towers',p:[38,40,-56],d:'Used steam turns back to water, and the towers release the leftover heat as vapour.',r:()=>[['Heat released',mw(rejected())],['Cooling water',fmt(5400*S.cw/100)+' kg/s'],['Pump flow',fmt(S.cw)+'%']],v:[[36,15,-52],78,.45,1.17]},
 yard:{n:'Switchyard',p:[-47,14,-14],d:'Transformers raise the voltage so power can travel a long way with little loss.',r:()=>[['To the grid',mw(total()*.98)],['Line voltage','400 kV'],['Used on site',mw(total()*.02)]],v:[[-44,4,-14],50,-.5,1.1]},
 water:{n:'Water',p:[58,8,-3],d:'Raw water is settled and purified. Boiler water must be almost free of minerals.',r:()=>[['Make-up water',fmt(rejected()/2.45*1.25)+' kg/s'],['Pure water tanks','2 of 2 full'],['Clarifiers','2 running']],v:[[56,2,-6],42,.4,1.05]},
 ctl:{n:'Control room',p:[-7,9,27],d:'Operators watch every reading and start or stop units from here.',r:()=>[['Units online',(+on()+(S.st>1))+' of 2'],['Plant output',mw(total())],['Load set point',Math.round(S.load*100)+'%']],v:[[-7,3,26],32,-.35,1.15]},
 com:{n:'Compressor',u:'gt',p:[1.4,4.9,0],d:'Fourteen rows of blades here squeeze the incoming air.',r:()=>[['Pressure ratio',lerp(1,18,(S.rpm/3000)**2*(on()?.75+.25*S.mw/288:.3)).toFixed(1)],['Exit air',fmt(comp())+' °C'],['Air flow',fmt(690*(S.rpm/3000)*(on()?.65+.35*S.mw/288:.4))+' kg/s']],v:[[1.4,3,0],10,.45,1.12]},
 bur:{n:'Combustor',u:'gt',p:[3.9,5.7,0],d:'Fuel gas burns inside a ring of cans.',r:()=>[['Firing temperature',on()?fmt(fire())+' °C':'Flame out'],['Fuel gas',fuel().toFixed(1)+' kg/s'],['Cans lit',on()?'14 of 14':'0 of 14']],v:[[3.9,3,0],9.5,.75,1.08]},
 tur:{n:'Turbine',u:'gt',p:[5.6,5.1,0],d:'Hot gas expands through four rows of blades and spins the shaft.',r:()=>[['Inlet gas',fmt(fire())+' °C'],['Exhaust gas',fmt(exh())+' °C'],['Blade rows','4']],v:[[5.8,3,0],10,.8,1.1]},
 gen:{n:'Generator',u:'gt',p:[-6.7,5.1,0],d:'Turns shaft rotation into electricity for the grid.',r:()=>[['Output',mw(S.mw)],['Frequency',(S.rpm/60).toFixed(1)+' Hz'],['Cooling','Hydrogen']],v:[[-6.4,3,0],12,-.4,1.15]},
 brg:{n:'Bearing 2',u:'gt',p:[-3.05,4.05,.3],d:'Carries the shaft on a thin film of oil.',r:()=>[['Vibration',S.vib.toFixed(1)+' mm/s'],['Metal temperature',fmt(S.temp)+' °C'],['Oil flow',fmt(S.oil)+'%']],v:[[-3,3,0],8.5,-.55,1.12]}};
const TOUR=['gas','bur','gen','hrsg','st','cool','yard','all'];let tour=-1,tt=0;
let sel='all',xr=0,xrT=0,op=0,opT=0;const area=()=>PARTS[sel].u||sel;
const btns=f=>Object.entries(PARTS).filter(([,p])=>f(p)).map(([k,p])=>`<button data-k="${k}">${p.n}</button>`).join('');
$('tabs').innerHTML=btns(p=>!p.u);
$('pins').innerHTML=Object.entries(PARTS).filter(([,p])=>p.p).map(([k,p])=>`<button class="pin" data-k="${k}" aria-label="${p.n}"><i></i><span>${p.n}</span></button>`).join('');
$('areas').innerHTML=['gt','hrsg','st','cool','yard'].map(k=>`<button data-k="${k}"><i></i><span>${PARTS[k].n}</span><b></b></button>`).join('');
const pins=[...document.querySelectorAll('.pin')];
function ui(){
 const a=area();$('sub').innerHTML=a=='gt'?btns(p=>p.u=='gt'):'';
 document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==sel||b.dataset.k==a));
 const act=$('tabs').querySelector('[aria-pressed=true]'),tb=$('tabs');if(act)tb.scrollLeft=act.offsetLeft-tb.offsetLeft-tb.clientWidth/2+act.offsetWidth/2;
 const b1=S.mode=='fault'||S.mode=='trip',b2=S.sm=='fault'||S.sm=='trip';
 pins.forEach(b=>{const k=b.dataset.k,p=PARTS[k];b.hidden=a=='gt'?p.u!='gt':!!p.u;b.classList.toggle('on',k==sel);b.classList.toggle('bad',b1&&(k=='brg'||k=='gt')||b2&&(k=='st'||k=='cool'&&S.sm=='fault'))});
 $('xray').setAttribute('aria-pressed',!!xrT);$('open').setAttribute('aria-pressed',!!opT);$('open').textContent=opT?'Close turbines':'Open turbines';
 $('tour').setAttribute('aria-pressed',tour>=0);$('tour').textContent=tour>=0?'Stop tour':'Follow the energy';
 $('fault').textContent={run:'Bearing fault',fault:'Stop bearing fault',trip:'Restart gas turbine',start:'Gas turbine starting…'}[S.mode];$('fault').disabled=S.mode=='start';
 $('fault2').textContent={run:'Cooling pump fault',fault:'Stop pump fault',trip:'Restart steam turbine',start:'Steam turbine starting…'}[S.sm];$('fault2').disabled=S.sm=='start'||S.mode!='run'&&S.sm=='run';
 const [t,k]=S.mode=='trip'?['Gas turbine tripped',C.red]:S.sm=='trip'?['Steam turbine tripped',C.red]:b1||b2?['Fault developing',C.amber]:S.mode=='start'||S.sm=='start'?['Starting up',C.blue]:['Running',C.teal];$('state').textContent=t;$('state').style.color=k;
 $('loadv').textContent=Math.round(S.load*100)+'%';panels()}
function panels(){
 const p=PARTS[sel],h=heat();$('part').innerHTML=`<h2 style="font-size:19px;color:#fff">${p.n}</h2><p>${p.d}</p>`+p.r().map(r=>`<div class="row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
 $('mw').textContent=fmt(total());$('split').textContent=`Gas turbine ${fmt(S.mw)}, steam turbine ${fmt(S.st)}`;
 const g=h?S.mw/h*100:0,s=h?Math.min(S.st/h*100,98.5-10-g):0,k=h?10:0,l=h?1.5:0,c=h?100-g-s-k-l:0;
 $('energy').innerHTML=[['Gas turbine power',g,C.amber],['Steam turbine power',s,C.teal],['Cooling towers',c,C.blue],['Stack',k,'#98a3af'],['Other losses',l,C.red]].map(([n,v,q])=>bar(n,v.toFixed(1)+'%',v,q)).join('');
 const tv=[['Compressed',comp(),C.teal],['Firing',fire(),C.red],['Exhaust',exh(),C.amber],['Stack',on()?110:lerp(30,80,S.rpm/3000),C.blue]];
 $('temps').innerHTML=tv.map(([n,v,k],i)=>{const h=Math.max(2,v/1400*74),X=13+i*65;return `<rect x="${X+16}" y="${96-h}" width="24" height="${h}" fill="${k}"/><text x="${X+28}" y="${90-h}" fill="#eef2f5" font-size="14" text-anchor="middle">${fmt(v)}</text><text x="${X+28}" y="114" fill="#98a3af" font-size="13" text-anchor="middle">${n}</text>`}).join('');
 G.forEach((g,i)=>{const v=g[2]();gb[i].textContent=g[3]?v.toFixed(1):fmt(v);gv[i].setAttribute('stroke',g[4]());gv[i].setAttribute('stroke-dasharray',clamp(v/g[1]*100,0,100)+' 200')});
 const A={gt:[mw(S.mw),S.mode=='run'?C.teal:S.mode=='trip'?C.red:C.amber],hrsg:[fmt(steam())+' kg/s',S.q>45?C.teal:C.red],st:[mw(S.st),S.sm=='trip'?C.red:S.sm=='run'&&S.st>1?C.teal:C.amber],cool:[fmt(S.cw)+'% flow',S.cw>90?C.teal:C.amber],yard:[mw(total()*.98),total()>1?C.teal:C.red]};
 for(const b of $('areas').children){const [v,k]=A[b.dataset.k];b.lastChild.textContent=v;b.firstChild.style.setProperty('--k',k)}
 $('odo').innerHTML=[...S.mwh.toFixed(2).padStart(7,'0')].map(d=>`<span${d=='.'?' class="d"':''}>${d}</span>`).join('');
 const P=hist.map((v,i)=>`${(i*4.5).toFixed(1)} ${(60-v/450*54).toFixed(1)}`).join('L'),[a,b]=$('trend').children;a.setAttribute('d',`M0 64L${P}L270 64Z`);b.setAttribute('d','M'+P);
 $('clock').textContent=new Date().toLocaleTimeString('en-GB')}
