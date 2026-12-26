/* ---------- expected and actual ----------
   What a reading should be at this output, so that a loss shows long before an alarm. No page code, so it can be tested in Node.
   For the simulation and the example days a clean plant is worked out with the formulas of js/simulation.js. Nobody knows that for an opened file, so it is
   learned from the file: what the plant did in the first hour it ran at about this output. Warm air changes gas, steam and condenser pressure too. When the file holds the air
   temperature that is taken into account, without it a hot day cannot be told from a loss */
/* unit, decimals, what must run (g: gas turbine, c: steam turbine, s: both, and the steam has settled after a change of load), side that is a loss,
   how far off is still normal: part of the value, or a number in its unit */
const NORMS={mw:[' MW',0,'g',-1,.025],fuel:[' kg/s',1,'g',1,.02],heat:[' MW',0,'g',1,.02],eff:['%',1,'g',-1,.02],plant:['%',1,'s',-1,.009],co2:[' kg/MWh',0,'s',1,.009],
 steam:[' kg/s',0,'s',-1,.04],q:[' MW',0,'s',-1,.04],st:[' MW',0,'s',-1,.04],grid:[' MW',0,'s',-1,.03],vac:[' mbar',0,'c',1,0,12],cw:['%',0,'c',-1,0,8],flow:[' kg/s',0,'c',-1,.08],
 vib:[' mm/s',1,'g',1,0,1.2],temp:[' °C',0,'g',1,0,6],oil:['%',0,'g',-1,0,8],rpm:[' rpm',0,'g',-1,.02],srpm:[' rpm',0,'c',-1,.02],hz:[' Hz',1,'g',-1,.02],
 bar:[' bar',1,'g',-1,.05],level:['%',0,'g',-1,0,8],trafo:[' °C',0,'g',1,0,8],ratio:['',1,'g',-1,.02],intake:[' kg/s',0,'g',-1,.02]};
/* room: how many degrees the air is away from that at which the value was learned. The change with the weather is an estimate, so the normal range is half as wide again when that is 20 °C */
const roomy=(room=0)=>1+room/40,slack=(k,v)=>NORMS[k][4]*v+(NORMS[k][5]||0),worse=(k,now,v,room)=>(now-v)*NORMS[k][3]>slack(k,v)*roomy(room);

/* a clean plant when the gas turbine makes mw, a: degrees above 15 °C. gas, q (heat into steam) and st in MW */
const clean=(mw,a=0)=>{const gas=mw/(best(a)*(1-.4*(1-clamp(mw/cap(a),.4,1)))),q=gas*.885-mw;return{gas,q,st:q*stEff(a)}};
/* readings that follow from others. o: mw, st, fuel, q, cw, rpm */
const derived=o=>{const heat=o.fuel*49,out=o.mw+o.st;return{...o,heat,eff:o.mw/heat*100,plant:out/heat*100,co2:o.fuel*2.75*3600/out,steam:o.q/3.3,flow:54*o.cw,hz:o.rpm/60,grid:out*.98}};
/* what the readings o should be. book: what was learned from the file, x: the time, only what was known then counts */
function wanted(o,book,x){
 const w={rpm:3000,srpm:3000,hz:50};
 if(book){let e=atLoad(book.filter(p=>p.at<=x),o.warm>-99?atAir({mw:o.mw},o.warm,0).mw:o.mw);if(!e)return{};e=atAir(e,e.warm,o.warm);const{mw,at,secs,warm,was,air,...rest}=e,d=derived({...rest,mw:o.mw});return{...w,room:was===undefined?0:Math.abs(o.warm-was),...rest,heat:d.heat,eff:d.eff,plant:d.plant,co2:d.co2,steam:d.steam,flow:d.flow}}
 // each unit is measured against what it is given: the boiler against the gas that was burned, the steam turbine against its steam
 const a=o.warm??0,c=clean(o.mw,a),d=derived({mw:o.mw,st:c.st,fuel:c.gas/49}),q=(o.fuel===undefined?c.gas:o.fuel*49)*.885-o.mw;
 Object.assign(w,{fuel:d.fuel,heat:d.heat,eff:d.eff,plant:d.plant,co2:d.co2,q,steam:q/3.3,st:o.q===undefined?c.st:o.q*stEff(a),vac:vac0(a),cw:100,flow:5400,vib:2.1,temp:78,oil:100});
 if(o.load!==undefined){w.mw=cap(a)*o.load;w.grid=(w.mw+clean(w.mw,a).st)*.98}
 if(o.bar!==undefined)Object.assign(w,{bar:32,level:100,trafo:a+25+40*((o.mw+o.st)/432)**2,ratio:lerp(1,18,.75+.25*o.load),intake:airFlow(o.load,0)});
 return w}
/* readings o at the air temperature from as they would be at the temperature to, for the same part of the most the gas turbine can make, so the output changes too. Both in degrees above 15 °C.
   undefined: not in the file, then nothing changes. NaN: the sensor was silent, then nobody knows. By how much they change is taken from the plant of this page */
function atAir(o,from,to){
 if(from===undefined||to===undefined||from===to)return o;
 const k=cap(to)/cap(from),p=clean(o.mw,from),c=clean(o.mw*k,to),by={mw:k,fuel:k*best(from)/best(to),q:c.q/p.q,st:c.st/p.st,vac:vac0(to)/vac0(from)},out={...o,warm:to};for(const f in by)if(f in o)out[f]=o[f]*by[f];return out}
/* averages for some outputs, list of {mw, …}: the values for output mw. Entries that are far apart are not joined */
function atLoad(list,mw){
 let a,b;for(const p of list)if(p.mw<=mw){if(!a||p.mw>a.mw)a=p}else if(!b||p.mw<b.mw)b=p;
 if(a&&b&&b.mw-a.mw<=.11*b.mw){const k=(mw-a.mw)/(b.mw-a.mw),o={};for(const f in a)if(f in b)o[f]=lerp(a[f],b[f],k);return o}
 const p=!b||a&&mw-a.mw<b.mw-mw?a:b;if(!p||Math.abs(p.mw-mw)>.03*p.mw)return;
 const o={...p};for(const f of ['mw','fuel','q','st'])if(f in o)o[f]*=mw/p.mw;return o}

/* the readings of the page now, a reading without data is left out */
function readings(){
 const o={mw:S.mw,st:S.st,fuel:fuel(),q:S.q,vac:S.vac,cw:S.cw,vib:S.vib,temp:S.temp,oil:S.oil,rpm:S.rpm,srpm:S.srpm,load:S.load};
 if(rec?.ch.air)o.warm=S.no.has('air')?NaN:warm();if(!rec)Object.assign(o,{warm:warm(),bar:S.bar,level:S.level,trafo:S.trafo,ratio:ratio(),intake:airFlow()});
 for(const k of S.no)delete o[k];return o}
/* {field: [what it should be, true when it is off by more than normal]}. Nothing for a unit that stands still. Straight after a change of load or a start the value is given, but not judged */
function expected(){
 const out={};if(S.drill||S.boot||S.gap)return out;
 const g=rec?.grid,i=g?spot(g,recT):0,gt=runs(S.mode),st=runs(S.sm),o=readings();if(!gt||o.mw===undefined)return out;
 const w=wanted(o,g?.book,recT),now=derived(o),can={g:gt,c:st,s:gt&&st},sure=rec?{g:sureGas(g,i),c:g.st[i],s:g.even[i]}:{g:1,c:1,s:settled()};
 for(const k in NORMS){const v=w[k],n=now[k],need=NORMS[k][2];if(can[need]&&v>=0&&n===n&&n!==undefined)out[k]=[v,!!sure[need]&&worse(k,n,v,w.room)]}
 return out}

/* ---------- losses that last: a reading that stays off for half an hour ----------
   The first of the list that is found counts. Text before and after the number, what may be the cause, part to look at */
const LOSS={vib:['Bearing 2 vibration','above expected','It is not near an alarm. Look at its oil at the next stop.','brg'],temp:['Bearing 2 temperature','above expected','It is not near an alarm. Look at its oil at the next stop.','brg'],
 vac:['Condenser pressure','above expected','Check the cooling water and look for air leaks.','st'],mw:['Gas turbine makes','less than expected','The compressor may be dirty.','com'],fuel:['Gas turbine burns','more gas than expected','The compressor may be dirty.','com'],
 q:['Boiler makes','less steam than expected','Its tubes may be dirty.','hrsg'],st:['Steam turbine makes','less than expected','Check its valves.','st']};
/* in % where the normal range is a part of the value, else in the unit of the reading */
const inPct=k=>!NORMS[k][5],bound=k=>inPct(k)?NORMS[k][4]*100:NORMS[k][5],gapOf=(k,now,v)=>(now-v)*NORMS[k][3]/(inPct(k)?v/100:1);
const lossText=({k,by})=>`${LOSS[k][0]} ${by.toFixed(inPct(k)?by<9.95?1:0:NORMS[k][1])}${inPct(k)?'%':NORMS[k][0]} ${LOSS[k][1]}`;
/* power that is not made and gas that is not burned (as in js/cost.js) because of these losses, in MW. by: {field: how far off in %}, w: what the readings should be.
   Extra heat of the gas turbine still becomes some steam power. When it cannot reach its output that power is sold, else the plant is taken to make the same power as a clean one.
   Bearing and condenser are not counted */
function lossRate(by,w,a=warm()){
 const at=k=>Math.max(0,by[k]||0)/100,less={mwh:at('q')?at('q')*w.q*stEff(a):at('st')*w.st,gas:0};
 if(at('mw')&&w.mw){const p=clean(w.mw,a),q=clean(w.mw*(1-at('mw')),a);less.mwh+=w.mw*at('mw')+p.st-q.st;less.gas+=p.gas-q.gas}
 const more=at('fuel')*w.heat,kept=more*.885*stEff(a);if(at('mw')){less.mwh-=kept;less.gas-=more}else less.gas-=more-kept/(w.plant/100);
 return less}

/* a recording at even steps of a minute or more: readings, which unit runs (not in the first hour after a start), even: load steady for half an hour, book: what was learned,
   and for every loss: on, by (average of the last half hour). say(x, text, kind) adds an event */
const FIELDS=['mw','st','fuel','q','vac','cw','vib','temp','oil','load','air'];
/* whether the gas turbine is judged at step i. What was learned from a file holds only for a steady load */
const sureGas=(g,i)=>g.gt[i]&&(!g.book||g.even[i]);
const spot=(g,x)=>clamp(Math.floor((x-g.t0)/g.step),0,g.n-1);
function survey(r,learn,say){
 const step=Math.max(60,(r.t1-r.t0)/20000),n=Math.floor((r.t1-r.t0)/step)+1,win=Math.max(3,Math.ceil(1800/step)),g={t0:r.t0,step,n,o:[],gt:new Uint8Array(n),st:new Uint8Array(n),even:new Uint8Array(n),calm:new Uint8Array(n),slow:{},by:{}};
 let gtFrom=-Infinity,stFrom=-Infinity;
 for(let i=0;i<n;i++){const x=r.t0+i*step,j=find(r.t,x),o=g.o[i]={};for(const k of FIELDS){const c=r.ch[k];if(c){const q=valueAt(c,x);if(q.ok)o[k]=q.v}}if(r.ch.air)o.warm=o.air<=60?o.air-15:NaN;
  if(!runs(r.gt[j]))gtFrom=x+SETTLE;if(!runs(r.st[j]))stFrom=x+SETTLE;g.gt[i]=o.mw!==undefined&&runs(r.gt[j])&&x>=gtFrom;g.st[i]=o.st!==undefined&&runs(r.st[j])&&x>=stFrom;
  if(g.gt[i]&&g.st[i]){let lo=Infinity,hi=-Infinity;for(let q=Math.max(0,i-win);q<=i;q++){const v=g.o[q].mw;if(v===undefined)hi=Infinity;else{lo=Math.min(lo,v);hi=Math.max(hi,v)}}g.even[i]=hi-lo<=.055*hi}
  g.calm[i]=g.even[i]&&r.gt[j]=='run'&&r.st[j]=='run'&&!(o.warm!==o.warm&&r.ch.air)}
 if(learn)g.book=averages(g,3600,at15);
 // rolling averages, so noise does not switch a loss on and off
 const roll=()=>{const q=[];let sum=0;return{q,add(v){q.push(v);sum+=v;if(q.length>win)sum-=q.shift();return sum/q.length},clear(){q.length=0;sum=0}}};
 const R={};for(const k in LOSS){g.slow[k]=new Uint8Array(n);g.by[k]=new Float32Array(n).fill(NaN);R[k]=Object.assign(roll(),{on:false,said:false})}
 for(let i=0;i<n;i++){const x=r.t0+i*step,o=g.o[i],ok={g:sureGas(g,i),c:g.st[i],s:g.even[i]},w=g.gt[i]||g.st[i]?wanted(o,g.book,x):{};
  for(const k in LOSS){const c=R[k],need=NORMS[k][2],v=w[k],now=o[k];if(!g[need=='g'?'gt':'st'][i]||now===undefined){c.clear();c.on=false;continue}
   if(ok[need]&&v>0){const by=c.add(gapOf(k,now,v)),L=bound(k)*roomy(w.room);
    if(c.q.length>=win){if(!c.on&&by>L){c.on=true;if(c.said=!(now>=LIMIT[k]?.[0]))say(x,`${LOSS[k][0]} ${LOSS[k][1]}`,'s')}else if(c.on&&by<L*.4){c.on=false;if(c.said)say(x,`${LOSS[k][0].replace(/ (makes|burns)$/,'')} as expected again`,'g')}}}
   if(c.q.length)g.by[k][i]=c.q.reduce((a,b)=>a+b,0)/c.q.length;g.slow[k][i]=c.on}}
 return g}
/* the same at 15 °C, was: what the air had been */
const at15=o=>o.warm===undefined?o:{...atAir(o,o.warm,0),was:o.warm};
/* averages of the calm times for every output, in steps of 5%. first: only the first so many seconds of each count, and only once they are full. as: changes the readings before they are added */
function averages(g,first,as=o=>o){
 const bin={},list=[];
 for(let i=0;i<g.n;i++){if(!g.calm[i])continue;const o=as(g.o[i]),k=Math.floor(Math.log(o.mw)/Math.log(1.05)),b=bin[k]||={n:0,sum:{},count:{},at:0};if(first&&b.at)continue;b.n++;for(const f in o){b.sum[f]=(b.sum[f]||0)+o[f];b.count[f]=(b.count[f]||0)+1}if(first&&b.n>=4&&b.n*g.step>=first)b.at=g.t0+i*g.step}
 for(const b of Object.values(bin)){if(first?!b.at:b.n*g.step<900)continue;const p={at:b.at,secs:b.n*g.step};for(const f in b.sum)if(b.count[f]>b.n/2)p[f]=b.sum[f]/b.count[f];list.push(p)}
 return list}
/* the loss that counts at time x: {k, by, all: every loss there is then} or null */
const lossSeen=(g,x)=>{const i=spot(g,x),on=Object.keys(LOSS).filter(k=>g.slow[k][i]);return on.length?{k:on[0],by:g.by[on[0]][i],all:Object.fromEntries(on.map(k=>[k,g.by[k][i]]))}:null};
/* what the loss of the page takes now, {mwh, gas} for an hour */
const lossNow=()=>lossRate(S.slow.all,wanted(readings(),rec?.grid.book,recT));

/* ---------- the simulation: a compressor gets dirty within half a minute, in a real plant that takes weeks ---------- */
const DIRT=.3,DIRTY=30; // the most, and the seconds until then
/* the last minute of the simulation: how far output and gas flow are off, in % */
const drift={t:[],mw:[],fuel:[],was:0,set:0,for:0};
const clearDrift=()=>{for(const k of ['t','mw','fuel'])drift[k].length=0;drift.for=0};
const settled=()=>Math.abs(heat()*(1-eff()-.115)-S.q)<6&&Math.abs(S.q*stEff()-S.st)<4;
function followLoss(){
 const d=drift,last=d.t.at(-1);if(S.t-last<.25)return;
 if(S.drill||S.mode!='run'||S.sm!='run'){S.slow=null;clearDrift();return}
 const o=readings(),w=wanted(o),now=derived(o),calm=Math.abs(S.mw-d.was)<.5&&Math.abs(w.mw-d.set)<.5;d.was=S.mw;d.set=w.mw; // while the load or its set point changes nothing is judged
 d.t.push(S.t);for(const k of ['mw','fuel'])d[k].push(calm||!d[k].length?gapOf(k,now[k],w[k]):d[k].at(-1));if(d.t.length>240)for(const k of ['t','mw','fuel'])d[k].shift();
 const k=['mw','fuel'].find(k=>d[k].at(-1)>bound(k)*(S.slow?.7:1));if(calm)d.for=k?d.for+.25:0;
 if(d.for>1.5&&k){if(!S.slow)log(`${LOSS[k][0]} ${LOSS[k][1]}`,'s');S.slow={k,by:d[k].at(-1),all:{mw:d.mw.at(-1),fuel:d.fuel.at(-1)}}}else if(!k)S.slow=null;
 if(d.k!=S.slow?.k){d.k=S.slow?.k;ui()}}
