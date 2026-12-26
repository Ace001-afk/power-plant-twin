/* ---------- best day to wash the compressor ----------
   Dirt costs more every day, a wash costs money once, because the plant stands still for it. Washing often wastes standstill, washing late wastes gas and power.
   When the compressor is washed every x days, a day costs on average: wash / x + grow * x / 2. This is lowest at x = square root of (2 * wash / grow).
   wash: cost of one wash, grow: how much more the dirt costs a day with every day, both in money. It takes the dirt to come evenly.
   No page code, so it can be tested in Node */
const WASH={hours:12,crew:{'₹':200000,'$':2500,'€':2300,'£':2000}}; // example numbers: how long the plant stands still, the work and the cleaner
const WASHED={ago:15,day:Date.UTC(2026,2,13)/1000}; // last wash: days ago in the simulation, day for the two example days. Made up
/* less output counts from 1%, below that it is noise */
const lessOut=mw=>mw>1?{mw}:{};
const aDay=(x,wash,grow)=>wash/x+grow*x/2;
/* {best: days from one wash to the next, from, to: between these a day costs at most 5% more than on the best one} */
function bestWash(wash,grow){if(!(grow>0))return null;const best=Math.sqrt(2*Math.max(wash,0)/grow),k=1.05;return{best,from:best*(k-Math.sqrt(k*k-1)),to:best*(k+Math.sqrt(k*k-1))}}

/* what a recording says about the dirt, worked out once: for even steps the sums up to there of the loss, of the loss for 1% more gas, and of what the plant makes, all in MW times steps */
function dirtOf(r){
 if(r.dirt)return r.dirt;
 const g=r.grid,n=g.n,sum=k=>new Float64Array(n+1),d=r.dirt={n:sum(),mwh:sum(),gas:sum(),umwh:sum(),ugas:sum(),mw:sum(),st:sum(),heat:sum(),bins:[]},part=Math.max(1,Math.round(21600/g.step));let bin=null;
 for(let i=0;i<n;i++){const o=g.o[i],fuel=g.by.fuel[i],ok=fuel===fuel&&g.gt[i]&&o.fuel>0;for(const k in d)if(k!='bins')d[k][i+1]=d[k][i];
  if(i%part==0){if(bin?.n)d.bins.push(bin);bin={n:0,v:0,x:0,end:0}}
  if(!ok)continue;const x=g.t0+i*g.step,w=wanted(o,g.book,x),a=o.warm??0,mw=g.by.mw[i],lost=lossRate({fuel,...lessOut(mw)},w,a),one=lossRate({fuel:1},w,a);if(!(one.gas<0)||lost.gas!==lost.gas)continue;
  const add=(k,v)=>d[k][i+1]+=v;add('n',1);add('mwh',lost.mwh);add('gas',lost.gas);add('umwh',one.mwh);add('ugas',one.gas);add('mw',o.mw);add('st',o.st||0);add('heat',o.fuel*49);
  bin.n++;bin.v+=fuel;bin.x+=x;bin.end=x}
 if(bin?.n)d.bins.push(bin);
 for(const b of d.bins){b.v/=b.n;b.x/=b.n}
 return d}
/* averages of the last day before x: loss {mwh, gas}, one (for 1% more gas), base (what the plant makes), all in MW. null without readings */
function lastDay(r,x){const d=dirtOf(r),g=r.grid,b=spot(g,x)+1,a=Math.max(0,b-Math.round(86400/g.step)),n=d.n[b]-d.n[a];if(!n)return null;const q=k=>(d[k][b]-d[k][a])/n;return{loss:{mwh:q('mwh'),gas:q('gas')},one:{mwh:q('umwh'),gas:q('ugas')},base:{mw:q('mw'),st:q('st'),gas:q('heat')}}}
/* how fast the extra gas grows in an opened file, from the readings before x: {rate: % a day, since: time of the last wash (or the start of the file), washed: a wash was seen, now: the loss in %}.
   A wash is a sudden fall of the loss that lasts. Without three days of readings or a clear rise {why} */
function dirtTrend(r,x){
 const b=dirtOf(r).bins.filter(q=>q.end<=x),mean=l=>l.reduce((s,q)=>s+q.v,0)/l.length;let s=0;
 for(let j=2;j<b.length;j++){const old=b.slice(Math.max(s,j-4),j),next=b.slice(j,j+2);if(old.length<2)continue;const was=mean(old),fall=was-mean(next);if(fall>Math.max(.6,.35*was)&&was-b[j].v>.6&&next.length>1)s=j}
 const p=b.slice(s),washed=s>0,since=washed?p[0].x:r.t0;if(p.length<6||p.at(-1).x-p[0].x<2.5*86400)return{why:washed?'fresh':'short',since,washed};
 const mx=p.reduce((a,q)=>a+q.x,0)/p.length,mv=mean(p);let xx=0,xv=0,vv=0;for(const q of p){xx+=(q.x-mx)**2;xv+=(q.x-mx)*(q.v-mv);vv+=(q.v-mv)**2}
 const rate=xv/xx,now=mv+rate*(x-mx);if(!(rate>0)||rate*(p.at(-1).x-p[0].x)<.4||xv*xv<.5*xx*vv)return{why:'clean',since,washed};
 return{rate:rate*86400,since,washed,now}}
/* everything the page needs at time x of a recording, or now in the simulation. prices: for a MWh of power and of gas, ago: days since the last wash (example days and simulation), hours, crew: of one wash.
   {ago, now: what the dirt costs a day now, grow, wash, best, from, to} or {why}: 'off' the gas turbine does not run, 'wait' not measured yet, 'clean', 'short' or 'fresh' (see dirtTrend) */
function washDay(r,x,prices,{ago,hours,crew}){
 let now,grow,base,seen={};
 if(r){const d=lastDay(r,x);if(!runs(r.gt[find(r.t,x)]))return{why:'off'};if(!d)return{why:r.ch.fuel?'wait':'fuel'};base=d.base;
  if(r.made){now=24*cost(d.loss,prices);grow=now/Math.max(ago,.5)}
  else{seen=dirtTrend(r,x);if(seen.why)return seen;ago=(x-seen.since)/86400;grow=seen.rate*24*cost(d.one,prices);now=grow*ago}}
 else{if(S.mode!='run'||S.sm!='run')return{why:'off'};const l=k=>Math.max(0,drift[k].at(-1)||0),mw=l('mw'),fuel=l('fuel');base=S.base;if(!S.dirty||mw<.5&&fuel<.5)return{why:'clean'};now=24*cost(lossRate({fuel,...lessOut(mw)},wanted(readings())),prices);grow=now/Math.max(ago,.5)}
 // a loss that small may be noise
 if(r?.made&&lastDay(r,x).loss.gas>-.005*base.gas)return{why:'clean'};
 const wash=Math.max(0,hours*cost(lossFor(base,'gt',1),prices))+crew;return{...seen,ago,now,grow,wash,...grow>0?bestWash(wash,grow):{why:'clean'}}}
