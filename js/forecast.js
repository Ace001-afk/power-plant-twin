/* ---------- early warning: follows a rising reading to its limits ----------
   Uses only readings up to the time shown. No page code, so it can be tested in Node.
   A line and a curve are fitted to the last 5, 15, 45 and 120 minutes, or to the last 6 readings when they come slower. The shortest time with a clear rise counts,
   nothing is forecast further ahead than three times that long, and nothing when the range would be too wide to help */
const LOOK=[300,900,2700,7200],AHEAD=3,SETTLE=3600; // SETTLE: a unit that has just started warms up, its readings do not count in this time
/* sensors that are followed: name, unit, decimals, state of the machine in S, area that shows it, field of the machine in a recording */
const WATCH={vib:['Bearing 2 vibration','mm/s',1,'mode','brg','gt'],vac:['Condenser pressure','mbar',0,'sm','st','st'],temp:['Bearing 2 temperature','°C',0,'mode','brg','gt']};
const runs=m=>m=='run'||m=='fault',warnText=k=>`Early warning: ${WATCH[k][0].replace(/^./,c=>c.toLowerCase())} is rising`;
/* least squares over the time w before reading i. Readings before from are left out. s runs from -1 to 0 (now) */
function trend(t,v,i,w,from,rise,limit){
 const x0=Math.max(t[i]-w,from);let a=0,b=i;while(a<b){const h=a+b>>1;if(t[h]>=x0)b=h;else a=h+1}
 const count=i-a+1;if(count<6||t[i]-t[a]<w*.8)return;
 const part=Math.max(1,Math.floor(count/4));let old=0,now=0;for(let k=0;k<part;k++){old+=v[a+k];now+=v[i-k]}if((now-old)/part<Math.max(rise,(limit-v[i])/AHEAD)*.5)return; // cheap test first, long files have many readings: too slow to matter
 let top=-Infinity;for(let j=a;j<=i;j++)if(v[j]>top)top=v[j];if(Math.max(v[i],v[i-1],v[i-2])<top-rise)return; // it has turned and falls again
 const step=Math.max(1,Math.floor(count/40)),per=1/w;let n=0,s1=0,s2=0,s3=0,s4=0,r0=0,r1=0,r2=0,vv=0,a1=0,n1=0,a2=0,n2=0; // sums of s, s², s³, s⁴, and of the readings y with 1, s, s²
 for(let j=i;j>=a;j-=step){const s=(t[j]-t[i])*per,y=v[j]-v[i],q=s*s;n++;s1+=s;s2+=q;s3+=q*s;s4+=q*q;r0+=y;r1+=s*y;r2+=q*y;vv+=y*y;if(s>-1/6){a1+=y;n1++}else if(s>-1/3){a2+=y;n2++}}
 const d=n*s2-s1*s1,up=(n*r1-s1*r0)/d,at=(r0-up*s1)/n,miss=Math.max(vv-at*r0-up*r1,0);
 if(up<rise||up<6*Math.sqrt(miss/(n-2)*n/d))return; // too small, or lost in the noise
 if(n1&&n2&&a1/n1-a2/n2<up/12)return; // the last part must still rise, at least half as fast as the whole
 // the curve x + y s + z s²
 const p1=d/n,p2=s3-s1*s2/n,p3=s4-s2*s2/n,q1=r1-s1*r0/n,q2=r2-s2*r0/n,z=(p1*q2-p2*q1)/(p1*p3-p2*p2),y=(q1-p2*z)/p1,x=(r0-y*s1-z*s2)/n,left=Math.max(vv-x*r0-y*r1-z*r2,1e-12),bent=(miss-left)/(left/(n-3))>8;
 if(bent&&y<.2*up)return; // was rising, but has stopped
 const line=L=>(L-v[i]-at)/up*w,curve=L=>{const g=L-v[i]-x;return(!bent?(g=>g/up)(L-v[i]-at):g<=0?0:z>0?(Math.sqrt(y*y+4*z*g)-y)/(2*z):g/y)*w};
 return L=>[line(L),curve(L)].map(s=>Math.max(0,s)).sort((a,b)=>a-b)}
/* the next limit above reading i and when it will be reached: {limit, a, b}, a to b in seconds from then. Nothing without a clear trend.
   The range is wider than the fits say, most at the early end, because faults tend to speed up. On 240 made-up faults of five shapes
   it held the real time of the alarm in more than 95 of 100 minutes. A fault that speeds up several times still comes earlier than forecast */
function forecast(t,v,i,from,limits,look=LOOK){
 const limit=limits.find(L=>v[i]<L);if(limit===undefined||i<5)return;
 for(let w of look){w=Math.max(w,t[i]-t[i-5]);const f=trend(t,v,i,w,from,limits[0]*.05,limit);if(!f)continue;const [a,b]=f(limit);if(b<=AHEAD*w&&b<=a*2+120)return{limit,a:a/2,b:b*1.35}}}

/* the last 7 forecasts decide: a warning starts with 5 of them and ends when 1 or none is left, so noise does not switch it on and off */
const enough=(on,last)=>{const n=last.filter(Boolean).length;return on?n>1:n>4};
/* middle value of the forecasts for the next limit above v: {limit, a, b}, in seconds from time x */
const soon=(last,v,x,limits)=>{const limit=limits.find(L=>v<L),f=last.filter(q=>q&&q.limit==limit);if(!f.length)return;
 const mid=k=>Math.max(0,f.map(q=>q[k]).sort((p,q)=>p-q)[f.length>>1]-x);return{limit,a:mid('a'),b:mid('b')}};
const dated=(t,v,i,from,limits,look)=>{const f=forecast(t,v,i,from,limits,look);return f&&{limit:f.limit,a:t[i]+f.a,b:t[i]+f.b}};

/* a whole recording: the readings that are used (10 s apart or more), whether the warning is on at each of them, and events.
   look: the times that are looked back, live readings also use the last minute. state(x): what the machine does at time x. say(x, text, kind) adds an event */
function followRecording(c,k,state,say,look=LOOK){
 const t=[],v=[];for(let i=0;i<c.t.length;i++)if(!t.length||c.t[i]-t[t.length-1]>=10){t.push(c.t[i]);v.push(c.v[i])}
 const limits=LIMIT[k],on=new Uint8Array(t.length),from=new Float64Array(t.length);let start=-Infinity,ran=true,was=false,last=[],calm=true;
 for(let i=0;i<t.length;i++){
  if(!runs(state(t[i]))){from[i]=Infinity;ran=was=false;last=[];continue}
  if(!ran){ran=true;start=t[i]+SETTLE}if(i&&t[i]-t[i-1]>c.gap){last=[];was=false;start=Math.max(start,t[i])}from[i]=start; // nothing from before a gap
  last.push(dated(t,v,i,start,limits,look));if(last.length>7)last.shift();const now=enough(was,last);
  if(now&&!was&&v[i]<limits[0]){calm=true;say(t[i],warnText(k),'w')}
  if(v[i]>=limits[0])calm=false;if(was&&!now&&calm&&v[i]<limits[0])say(t[i],WATCH[k][0]+' no longer rising','g');
  on[i]=was=now}
 return{t,v,on,from,limits,look,gap:c.gap}}
/* the warning at time x: {limit, a, b} or nothing. Worked out from the readings before x alone */
function ahead(e,x){const i=find(e.t,x);if(!e.on[i]||e.t[i]>x)return;const last=[];for(let j=Math.max(0,i-6);j<=i;j++)last.push(dated(e.t,e.v,j,e.from[j],e.limits,e.look));return soon(last,e.v[i],x,e.limits)}
/* the simulation runs a fault in 12 seconds, so it is followed over seconds: trail holds the readings of the last 10. In the training there is no early warning */
const trail={t:[],v:{},last:{},on:{}};
const clearTrail=()=>{trail.t=[];for(const k in WATCH){trail.v[k]=[];trail.last[k]=[];trail.on[k]=false}};clearTrail();
function followSimulation(){
 const {t,v,last,on}=trail,n=t.length;if(n&&S.t-t[n-1]<.1)return;t.push(S.t);S.early={};
 for(const k in WATCH){v[k].push(S[k]);if(t.length>100)v[k].shift()}if(t.length>100)t.shift();
 for(const k in WATCH){const m=S[WATCH[k][3]];if(!runs(m)||S.drill){last[k]=[];on[k]=false;v[k].fill(S[k]);continue} // after a restart nothing older counts
  last[k].push(dated(t,v[k],t.length-1,-Infinity,LIMIT[k],[2,4]));if(last[k].length>7)last[k].shift();const now=enough(on[k],last[k]);
  if(now&&!on[k]&&S[k]<LIMIT[k][0])log(warnText(k),'w');on[k]=now;if(now)S.early[k]=soon(last[k],S[k],S.t,LIMIT[k])}}
/* the warning that comes first of those still below the alarm limit: [field, forecast] */
const soonest=()=>Object.entries(S.early).filter(([k,e])=>e&&e.limit==LIMIT[k][0]).sort((p,q)=>p[1].a-q[1].a)[0];
/* "in 25 to 50 min". The early end is rounded down, the late end up */
const span=({a,b},to=' to ')=>{const [d,u]=b<90?[1,'s']:b<5400?[60,'min']:[3600,'h'],q=(x,r)=>{const y=x/d,s=u=='h'?.5:y<20?1:5;return r(y/s)*s},lo=q(a,Math.floor),hi=Math.max(q(b,Math.ceil),u=='h'?.5:1);return lo?lo<hi?`in ${lo<1&&to!='–'?'30 min':lo}${to}${hi} ${u}`:`in ${hi} ${u}`:`within ${hi} ${u}`};
