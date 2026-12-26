/* ---------- panels of the films: menu, message, list of steps, and what the stop and the day on the grid show beside it ---------- */
$('films').innerHTML=Object.entries(FILMS).map(([k,f])=>`<button data-film="${k}"><b>${f.name}</b><small>${f.say}. ${lasts(f)[0].toUpperCase()+lasts(f).slice(1)} in about ${watch(f)}.</small></button>`).join('');
const priceNote=()=>costs.sent?"the link's":costs.own[costs.cur]?'your':'example';
/* the step and why it is done, at the end what the film has shown */
function filmNotice(){
 const {n,area,text}=film.steps[film.n],p=prices(),{k,end,made,gas,sold,hot}=film;
 if(!filmDone())return[C.blue,k=='day'?n:`Step ${film.n+1} of ${film.steps.length}: ${n}`,text,'',area];
 return[C.teal,...k=='start'?[`Plant started: ${mw(total())} after ${end/60} hours`,`Until now it burned gas for ${cash(gas[end]*p[1])} and made power for ${cash(made[end]*p[0])}, at ${priceNote()} prices.`]
  :k=='stop'?[`Plant stopped after ${end} minutes`,`The gas in the turbine had cooled from ${fmt(hot[0])} to ${fmt(hot[59])} °C before the flame went out. In a trip it goes out at full heat.`]
  :[`The day: ${fmt(made[end])} MWh made`,`Sold for ${cash(sold[end]*p[0])}, gas for ${cash(gas[end]*p[1])}, at ${priceNote()} prices. CO₂: ${fmt(gas[end]*CO2)} t.`],'go','','Back to normal']}
/* list of steps */
const stepList=()=>{setText($('steps').firstElementChild,film.head);$('steps').children[1].innerHTML=film.steps.map((s,i)=>`<li><button data-step="${i}"><i class="dot"></i><span>${s.n}</span><small>${Math.floor(s.at/60)}:${String(s.at%60).padStart(2,'0')}</small></button></li>`).join('')};
const stepMarks=()=>[...$('steps').children[1].children].forEach((e,i)=>{const b=e.firstChild,now=i==film.n&&!filmDone();if(now)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.firstChild.style.setProperty('--k',now?C.blue:i<=film.n?C.teal:'#77828e')});

/* ---------- box beside the stop and the day: a chart over the whole film with a line at the time shown ---------- */
let peekF=-1; // minute under the finger, -1 for none
const TOPS={stop:1500,day:4300},plot=(x,v)=>`${(x/film.end*270).toFixed(1)} ${(90-v/TOPS[film.k]*90).toFixed(1)}`,times=n=>Array.from({length:n+1},(_,i)=>i/n*film.end);
const chart=(label,paths,marks,axis)=>`<div class="fore"><svg viewBox="0 0 270 90" preserveAspectRatio="none" role="img" aria-label="${label}">${paths}<path class="now"/></svg>${marks.map(([v,t])=>`<small style="top:${(100-v/TOPS[film.k]*100).toFixed(1)}%">${t}</small>`).join('')}</div><div class="axis">${axis.map(t=>`<small>${t}</small>`).join('')}</div>`;
const tripAt=x=>tripFire(x,film.hot[0]);
/* power for the grid at minute x: this plant, the other plants, solar power */
const madeBy=x=>{const own=minute(film.mw,x)+minute(film.st,x),sun=solarAt(x);return[own,demandAt(x)-sun-own,sun]};
const MAKERS=[['This plant',C.teal],['Other plants','#8a96a3'],['Solar power',C.power]];
function moreBox(){
 const box=$('more'),key=(n,c)=>`<div class="key" style="--k:${c}"><i></i><span>${n}</span><b></b></div>`,row=(n,c='')=>`<div class="row ${c}"><span>${n}</span><b></b></div>`;peekF=-1;
 if(film.k=='stop'){
  const line=(f,c)=>`<path d="M${film.hot.map((_,x)=>plot(x,f(x))).join('L')}" class="curve" style="stroke:${c}"/>`,{hot,mw:out}=film,big=v=>fmt(Math.round(v/10)*10);
  box.innerHTML=`<h2>Planned stop and trip</h2><p>Gas temperature in the turbine, °C</p>`+chart('Gas temperature in the turbine during a planned stop and after a trip',[500,1000].map(v=>`<path d="M${plot(0,v)}L${plot(film.end,v)}" class="grid"/>`).join('')+line(tripAt,C.red)+line(x=>hot[x],C.teal),[[500,'500'],[1000,'1,000']],['0:00','0:55','1:50'])
   +`<table><tr><th></th><th style="--k:${C.teal}"><i></i>Planned</th><th style="--k:${C.red}"><i></i>Trip</th></tr>${[['','',''],['Cools at once by',big(hot[59]-hot[60])+' °C',big(hot[0]-hot[60])+' °C'],['Loses at once',mw(out[53]-out[54]),mw(out[0])],['Time for the grid','54 min','none']].map(([a,b,c])=>`<tr><th>${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}</table><p class="est">Hot metal cracks when its temperature jumps. Each trip wears the turbine more than a planned stop.</p>`}
 if(film.k=='day'){
  const T=times(144),sums=T.map(x=>{const [a,b,c]=madeBy(x);return[0,a,a+b,a+b+c]}),band=i=>`<path d="M${T.map((x,n)=>plot(x,sums[n][i+1])).join('L')}L${T.map((x,n)=>plot(x,sums[n][i])).reverse().join('L')}Z" style="fill:${MAKERS[i][1]}${i==1?'66':'cc'}"/>`;
  box.innerHTML=`<h2>The grid</h2>`+row('People need')+chart('Power for the grid over the day: this plant, other plants and solar power',[1,2,0].map(band).join('')+`<path d="M${T.map((x,n)=>plot(x,sums[n][3])).join('L')}" class="curve"/>`,[],['0:00','6:00','12:00','18:00','24:00'])+MAKERS.map(m=>key(...m)).join('')
   +`<h3>This plant since midnight</h3>`+['Gas burned','CO₂ made','Power sold','Gas bought'].map(n=>row(n)).join('')+row('Earned','sum')+`<p class="est"></p><p class="fine"><small></small></p>`}}
function morePanel(){
 const box=$('more'),m=recT/60,x=peekF<0?m:peekF,q=s=>[...box.querySelectorAll(s)],line=x=>`M${(x/film.end*270).toFixed(1)} 0V90`,p=prices();
 q('.now')[0].setAttribute('d',line(x));
 const at=clock(x*60).slice(0,5);
 if(film.k=='stop'){const [a,b,c]=q('tr')[1].children;setText(a,`At ${at.slice(1)}`);setText(b,fmt(minute(film.hot,x))+' °C');setText(c,fmt(tripAt(x))+' °C')}
 else{const v=madeBy(x),rows=q('.row'),mwh=n=>minute(film[n],m),g=mwh('gas'),s=mwh('sold')*p[0],set=(i,t)=>setText(rows[i].lastChild,t);setText(rows[0].firstChild,`People need at ${at}`);set(0,fmt(v[0]+v[1]+v[2])+' MW');v.forEach((w,i)=>setText(q('.key b')[i],fmt(w)+' MW'));
  set(1,fmt(g*3.6/49)+' t');set(2,fmt(g*CO2)+' t');set(3,cash(s));set(4,cash(g*p[1]));set(5,cash(s-g*p[1]));
  const hour=(S.mw+S.st)*priceAt(m)*p[0]-heat()*p[1];setText(q('.est')[0],`Power now brings ${cash(priceAt(m)*p[0])} per MWh. The plant ${hour<0?'loses':'earns'} ${cash(Math.abs(hour))} an hour.`);
  setText(q('.fine small')[0],`Made-up day at ${priceNote()} prices. Wages, repairs and fees for CO₂ cost extra.`)}}
{const at=e=>{const s=e.target.closest('.fore');if(!s)return;const r=s.getBoundingClientRect();peekF=clamp((e.clientX-r.left)/r.width,0,1)*film.end;panels()},off=()=>{if(peekF>=0){peekF=-1;if(film)panels()}};
 $('more').addEventListener('pointermove',at);$('more').addEventListener('pointerdown',at);for(const n of ['pointerleave','pointercancel'])$('more').addEventListener(n,off)}

/* ---------- light: follows the time on the page, or always day or night ---------- */
const LIGHTS={'':['Auto light','The light follows the clock.','<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>'],day:['Day','Always day.','<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>'],night:['Night','Always night.','<path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/>']};
const setLight=k=>{lightBy=k;const [n,,d]=LIGHTS[k],b=$('light');b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;b.title=`Light: ${k?'always '+n.toLowerCase():'by the clock'}`;b.setAttribute('aria-label',b.title)};setLight('');
