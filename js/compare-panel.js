/* ---------- two days side by side: the box on the page (js/compare.js works out the numbers) ----------
   duo: null, or the two recordings that are compared. days: the earlier one first, n: the one that the 3D view and the other panels show, zero: the time from which each counts,
   names: short names, at: what both did at the same output (null without such times), sums: totals. A day keeps its colour, whichever is shown */
let duo=null,boxOf=null,peekB=null; // boxOf: the pair for which the box was built, peekB: [chart, part of its width] under the finger
const DAYC=['#dfe6ec','#a486ff'];
/* first, second: recordings, shown: the one to show (else the later one), u: time from midnight or from the start */
function showTwo(first,second,shown,u){
 const dated=first.date&&second.date,[a,b]=dated&&second.t0<first.t0?[second,first]:[first,second],year=r=>new Date(r.t0*1000).getUTCFullYear(),name=r=>new Date(r.t0*1000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',...year(a)!=year(b)?{year:'numeric'}:{}});
 let names=dated?[name(a),name(b)]:[];if(!dated||names[0]==names[1])names=['Day A','Day B'];
 const n=shown==a?0:1,two={days:[a,b],n,zero:zeros(a,b),names,at:sameLoad(a,b),sums:[totals(a),totals(b)]};
 showTab('details');useSource(two.days[n],two.days[n].made,two);if(u!==undefined)setTime(two.zero[n]+u);panels();if(matchMedia('(max-width:1079px)').matches)$('both').scrollIntoView({behavior:calm?'auto':'smooth'})}
async function twoExamples(shown='later',u){try{const [a,b]=await Promise.all(Object.values(EXAMPLES).map(async f=>readRecording(await load(f),f,true)));showTwo(a,b,shown=='later'?b:a,u)}catch(e){oops(e,true)}}
/* the day that is shown stays open */
function endTwo(){const r=rec,x=recT,run=playing;useSource(r,r.made);setPlaying(run);setTime(x);panels()}
function showDay(n){const x=recT-duo.zero[duo.n],run=playing;if(n==duo.n)return;duo.n=n;useSource(duo.days[n],duo.days[n].made,duo);setPlaying(run);setTime(duo.zero[n]+x);panels()}
/* the readings of the chosen area on the other day at the same time. S is filled with that day for a moment, then everything is put back */
function theirs(){
 const m=1-duo.n,r=duo.days[m],x=recT-duo.zero[duo.n]+duo.zero[m],mine=PARTS[sel].r();if(x<r.t0||x>r.t1)return mine.map(q=>'No data');
 const kept={...S,no:new Set(S.no)};try{fill(r,x);return PARTS[sel].r().map(q=>q[1])}finally{Object.assign(S,kept)}}

/* charts over the time: field, title, decimals, lines across (value, text) */
const LINES=[['out','Output, MW',0,[]],['vib','Vibration, mm/s',1,[[LIMIT.vib[0],'Alarm '+LIMIT.vib[0]],[LIMIT.vib[1],'Trip '+LIMIT.vib[1]]]],['vac','Condenser, mbar',0,[[LIMIT.vac[0],'Alarm '+LIMIT.vac[0]],[LIMIT.vac[1],'Trip '+LIMIT.vac[1]]]]],BW=200,BH=64,PTS=161;
/* time from midnight (or from the start) as text. Recordings of more than a day and a half get the number of the day */
const sinceZero=u=>{const {a,b}=duo.span,h=Math.floor(u/3600),m=String(Math.floor(u/60)%60).padStart(2,'0');return b-a>129600?`day ${Math.floor(h/24)+1}, ${h%24}:${m}`:`${h}:${m}`};
function buildBoth(){
 const {days,zero,names,at,sums}=duo,own=!rec.made,sw=i=>`<i class="sw" style="--k:${DAYC[i]}"></i>`,full=r=>r.date?new Date(r.t0*1000).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}):'';
 const some=(n,w)=>n?`${n} ${w}${n>1?'s':''}`:'',safe=t=>t.replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
 duo.span={a:Math.min(...days.map((r,i)=>r.t0-zero[i])),b:Math.max(...days.map((r,i)=>r.t1-zero[i]))};const {a,b}=duo.span;
 duo.charts=LINES.map(([k,title,d,marks])=>{const v=days.map((r,i)=>values(r,k,a+zero[i],b+zero[i],PTS,k!='out')),most=Math.max(1,...v.flat().filter(x=>x===x)),ten=10**Math.floor(Math.log10(most)),line=Math.floor(most/ten)*ten,on=k=='out'?[[line,fmt(line)]]:marks.filter(m=>m[0]<most*1.12);return{k,title,d,v,marks:on,low:0,top:Math.max(most*1.12,...on.map(m=>m[0]/.74))}});
 if(at?.curve.length>1){const c=at.curve,all=c.flatMap(p=>[p[1],p[2]]),lo=Math.min(...all),hi=Math.max(...all),pad=(hi-lo)*.15,from=Math.floor(lo-pad),to=Math.ceil(hi+pad),step=[1,2,5,10,20,50].find(s=>(to-from)/s<=3.5)||100,marks=[];for(let m=Math.ceil((from+.5)/step)*step;m<to;m+=step)marks.push([m,String(m)]);
  duo.charts.push({k:'per',title:'Gas for each MWh, kg',d:1,low:from,top:to,v:[c.map(p=>p[1]),c.map(p=>p[2])],x:c.map(p=>(p[0]-c[0][0])/(c.at(-1)[0]-c[0][0])),out:c.map(p=>p[0]),marks})}
 // the text of a line across stands at the end where the curves are further away
 const free=(q,m)=>{const near=(from,to)=>Math.min(...q.v.flatMap(v=>v.filter((x,n)=>x===x&&n/(v.length-1)>=from&&n/(v.length-1)<=to).map(x=>x>=m?x-m:(m-x)*1.5)));return near(0,.35)>=near(.65,1)?'left':'right'};
 const draw=(q,i)=>{const y=v=>(BH-clamp((v-q.low)/(q.top-q.low),0,1)*BH).toFixed(1),px=n=>((q.x?q.x[n]:n/(PTS-1))*BW).toFixed(1);let d='';q.v[i].forEach((v,n)=>{if(v===v)d+=(n&&q.v[i][n-1]===q.v[i][n-1]?'L':'M')+px(n)+' '+y(v)});return`<path class="curve" style="stroke:${DAYC[i]}" d="${d}"/>`};
 const chartBox=(q,i)=>`<div class="mini" data-chart="${i}"><div class="axis"><span>${q.title}</span></div><div class="fore"><svg viewBox="0 0 ${BW} ${BH}" preserveAspectRatio="none" role="img" aria-label="${q.title}: ${names.join(' and ')}">${q.marks.map(([v])=>`<path class="${q.k=='vib'||q.k=='vac'?'lt':'now'}" d="M0 ${(BH-(v-q.low)/(q.top-q.low)*BH).toFixed(1)}H${BW}"/>`).join('')}${draw(q,0)}${draw(q,1)}<path class="peek"/></svg>${q.marks.map(([v,t])=>`<small style="${free(q,v)}:0;top:${(100-(v-q.low)/(q.top-q.low)*100).toFixed(1)}%">${t}</small>`).join('')}</div><div class="axis"><small></small><small></small></div><div class="pairs">${sw(0)}<b></b>${sw(1)}<b></b></div></div>`;
 const cell=(r,v)=>v===v?fmt(v,r.d)+r.unit:'No data',line=r=>`<tr><th>${r.name}</th><td>${cell(r,r.a)}</td><td>${cell(r,r.b)}</td><td class="${r.mark||''}">${r.mark||''}</td></tr>`,tot=(name,k,unit)=>({name,unit,d:0,a:sums[0][k],b:sums[1][k]});
 const said=at?verdict(at):[];
 $('both').innerHTML=`<h2>Two days compared</h2><div class="cards">${days.map((r,i)=>`<div><b>${sw(i)}${full(r)?(names[i][0]=='D'?names[i]+', ':'')+full(r):names[i]}</b><small>${safe(r.name)}</small><small>${[some(sums[i].trips,'trip'),some(sums[i].alarms,'alarm')].filter(t=>t).join(', ')||'No alarm'}</small><button data-day="${i}">Show in 3D</button>${own?`<button data-into="${i}">Other file</button>`:''}</div>`).join('')}</div>${own?'':'<button class="own" data-into="pair">Open your own two files</button>'}<p class="oops" role="alert"></p>
 <div class="said">${!at?'<p>The plant never ran steadily at the same output on both days, so only the totals can be compared.</p>':`<h3>${names[1]} against ${names[0]}, at the same output${at.warm?' and air':''}</h3>${said.map(s=>`<p class="${s.good?'better':'worse'}"><b>${s.good?'Better':'Worse'}</b> <span>${s.text}</span></p>`).join('')||'<p>No difference that counts.</p>'}`}<p class="est"></p></div>
 <h3 class="at"></h3><div class="minis">${duo.charts.map(chartBox).join('')}</div>
 <table>${at?`<tr><th>At ${fmt(at.lo)}${at.hi-at.lo>1?` to ${fmt(at.hi)}`:''} MW${at.warm?', air 15 °C':''}</th><td>${names[0]}</td><td>${names[1]}</td><td></td></tr>${at.warm?line({name:'Outside air',unit:' °C',d:0,a:at.warm.a+15,b:at.warm.b+15}):''}${at.rows.filter(r=>r.k!='per').map(line).join('')}`:''}<tr><th>Whole recording</th>${at?'<td></td><td></td>':`<td>${names[0]}</td><td>${names[1]}</td>`}<td></td></tr>${[tot('Energy made','mwh',' MWh'),tot('Gas burned','gas',' t'),tot('Gas turbine ran','ran',' h')].map(line).join('')}</table>
 <p class="fine"><small>${own?'':'Both days are made up. '}${at?.warm?'For this, output, gas and condenser pressure are changed to air of 15 °C, so a hot day does not look worse.':`${days.some(r=>r.ch.air)?'Only one file holds the air temperature, so weather is not taken into account.':'The air temperature is not in the files.'} Hot air also takes output and raises the condenser pressure.`}${sums.some(s=>s.holes)?' Times without readings are not counted.':''}</small></p>`}
function bothPanel(){
 if(boxOf!=duo){boxOf=duo;peekB=null;buildBoth()}
 const box=$('both'),q=s=>[...box.querySelectorAll(s)],{a,b}=duo.span,shown=recT-duo.zero[duo.n],timed=peekB&&peekB[0]<LINES.length?lerp(a,b,peekB[1]):null,u=timed??shown,{at}=duo;
 q('[data-day]').forEach((e,i)=>{e.setAttribute('aria-pressed',i==duo.n);setText(e,i==duo.n?'Shown in 3D':'Show in 3D')});setText(q('.oops')[0],duo.oops||'');q('.oops')[0].hidden=!duo.oops;
 setText(q('.at')[0],`Both days at ${sinceZero(u)}`);
 if(at){const c=Math.abs(at.extra)*24*prices()[1],p=at.rows.find(r=>r.k=='plant'),est=q('.said .est')[0];setText(est,p&&p.mark!='same'&&c>=1e3?`At ${priceNote()} prices the ${at.extra>0?'extra gas costs':'gas saved is worth'} ${cash(c)} a day.`:'');est.hidden=!est.textContent}
 q('.mini').forEach((e,i)=>{
  const c=duo.charts[i],over=peekB?.[0]==i,[l,r]=e.querySelectorAll('.axis')[1].children,val=e.querySelectorAll('.pairs b');let k,n;
  if(c.x){n=over?c.x.reduce((m,x,j)=>Math.abs(x-peekB[1])<Math.abs(c.x[m]-peekB[1])?j:m,0):-1;k=n<0?NaN:c.x[n];const per=at.rows.find(r=>r.k=='per');setText(l,n<0?fmt(c.out[0])+' MW':`At ${fmt(c.out[n])} MW`);setText(r,n<0?fmt(c.out.at(-1))+' MW':'');val.forEach((v,j)=>setText(v,(n<0?j?per.b:per.a:c.v[j][n]).toFixed(c.d)))}
  else{k=(u-a)/(b-a);n=clamp(Math.round(k*(PTS-1)),0,PTS-1);setText(l,sinceZero(a));setText(r,sinceZero(b));val.forEach((v,j)=>{const t=u+duo.zero[j],w=t<duo.days[j].t0||t>duo.days[j].t1?NaN:c.v[j][n];setText(v,w===w?fmt(w,c.d):'–')})}
  e.querySelector('.peek').setAttribute('d',k===k?`M${(k*BW).toFixed(1)} 0V${BH}`:'')})}
$('both').addEventListener('click',e=>{const d=e.target.dataset;if(d.day)showDay(+d.day);if(d.into)pickFile(d.into=='pair'?'pair':+d.into)});
{const at=e=>{const s=e.target.closest('.fore');if(!s)return;const r=s.getBoundingClientRect();peekB=[+s.parentNode.dataset.chart,clamp((e.clientX-r.left)/r.width,0,1)];panels()},off=()=>{if(peekB){peekB=null;if(duo)panels()}};
 $('both').addEventListener('pointermove',at);$('both').addEventListener('pointerdown',at);for(const n of ['pointerleave','pointercancel'])$('both').addEventListener(n,off)}
