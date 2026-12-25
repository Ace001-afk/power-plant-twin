/* ---------- cost of a fault: power that was not sold, less the gas that was not burned ----------
   No page code, so it can be tested in Node.
   The average of the hour before is taken as what the plant would have gone on making. Counted from the first alarm until every turbine
   that ran before is back and the output has stopped rising. Repairs, damage and penalties are not in it */
const MONEY={'₹':['en-IN',5000,2000],'$':['en-US',50,12],'€':['en-IE',90,30],'£':['en-GB',80,28]}; // number format, example prices for a MWh of power and a MWh of gas
const HOURS={off:6,stop:2}; // example hours: off after a trip (simulation), planned stop

/* whether the output was measured between line i-1 and line i */
const measured=r=>{const gap=Math.max(r.ch.mw.gap,r.ch.st.gap),ok=i=>valueAt(r.ch.mw,r.t[i]).ok&&valueAt(r.ch.st,r.t[i]).ok;return i=>r.t[i]-r.t[i-1]<=gap&&ok(i)&&ok(i-1)};
/* all faults of a recording: {t, mwh, gas: loss up to each time in MWh, base: level before in MW, sensor, alarm, trip, unit, warned, open, holes}.
   gas is NaN from where the gas flow is not known. hold: readings at each line of the file */
function findFaults(r,hold){
 const {t,gt,st}=r,n=t.length,list=[],known=measured(r),out=i=>hold.mw[i]+hold.st[i],bad=i=>[gt[i],st[i]].some(s=>s=='fault'||s=='trip');
 const heat=i=>r.ch.fuel&&valueAt(r.ch.fuel,t[i]).ok?hold.fuel[i]*49:NaN;
 for(let i=0;i<n;i++){if(!bad(i))continue;
  const p=Math.max(0,i-1),was=[runs(gt[p]),runs(st[p])],trips=j=>gt[j]=='trip'||st[j]=='trip',from=trips(i)?p:i; // was: which turbines ran before
  const base={mw:0,st:0,gas:0};let h=0;
  for(let j=p;j>0&&t[i]-t[j-1]<=3600&&runs(gt[j-1])==was[0]&&runs(st[j-1])==was[1];j--){const d=t[j]-t[j-1];if(!known(j))continue;h+=d;base.mw+=(hold.mw[j]+hold.mw[j-1])/2*d;base.st+=(hold.st[j]+hold.st[j-1])/2*d;base.gas+=(heat(j)+heat(j-1))/2*d}
  if(h)for(const k in base)base[k]/=h;else Object.assign(base,{mw:hold.mw[p],st:hold.st[p],gas:heat(p)});
  // the end: all turbines back, and no higher output in the next half hour
  const level=base.mw+base.st,back=j=>!bad(j)&&(!was[0]||gt[j]=='run')&&(!was[1]||st[j]=='run');
  const rises=j=>{if(out(j)>=level*.98)return false;const z=Math.max(find(t,t[j]+1800),Math.min(n-1,j+1)),s=Math.max(1,Math.floor((z-j)/60)),more=level*.02*Math.min(1,(t[z]-t[j])/1800);for(let k=z;k>j;k-=s)if(out(k)>out(j)+more)return true;return false}; // near the end of the file a smaller rise counts
  let e=i;while(e<n-1&&(!back(e)||rises(e)))e++;
  const mwh=new Float64Array(e-from+1),gas=new Float64Array(e-from+1);let holes=false,g=heat(from);
  for(let k=1;k<mwh.length;k++){const b=from+k,d=t[b]-t[b-1],ok=known(b),g0=g;g=heat(b);if(!ok)holes=true;
   mwh[k]=mwh[k-1]+(ok?(level-(out(b)+out(b-1))/2)*d/3600:0);gas[k]=gas[k-1]+(ok?(base.gas-(g+g0)/2)*d/3600:0)}
  let c=from;while(c<=e&&!trips(c))c++;
  const unit=c<=e?gt[c]=='trip'?'gt':'st':'',sensor=(unit||(gt[i]=='fault'?'gt':'st'))=='gt'?'vib':'vac',since=list.length?list[list.length-1].t.at(-1):r.t0;
  const warned=unit&&r.events.filter(q=>q.key==sensor&&q.t>=since&&q.t<t[c]).pop()?.t;
  list.push({t:t.subarray(from,e+1),mwh,gas,base,sensor,alarm:!trips(i),trip:unit?t[c]:Infinity,unit,warned,open:e==n-1,holes});i=e}
 return list}
/* loss of one fault up to time x: {mwh, gas, over}. over: nothing is added any more */
const lossAt=(f,x)=>{const n=f.t.length-1,i=find(f.t,x),j=Math.min(i+1,n),d=f.t[j]-f.t[i],k=d?clamp((x-f.t[i])/d,0,1):0;return{mwh:lerp(f.mwh[i],f.mwh[j],k),gas:lerp(f.gas[i],f.gas[j],k),over:!f.open&&x>=f.t[n]}};
/* loss when a unit makes nothing for some hours. Without the gas turbine there is no steam either. Without the steam turbine the gas burns on */
const lossFor=(base,unit,hours)=>unit=='gt'?{mwh:(base.mw+base.st)*hours,gas:base.gas*hours}:{mwh:base.st*hours,gas:0};
/* what a loss costs. Gas that is not known counts as nothing */
const cost=({mwh,gas},[power,fuel])=>mwh*power-(gas||0)*fuel;
/* an amount with three figures that count, more would look exact */
const money=(v,cur)=>{const a=Math.abs(v),d=10**Math.max(0,Math.floor(Math.log10(a||1))-2),x=Math.round(a/d)*d;return(v<0&&x?'−':'')+cur+x.toLocaleString(MONEY[cur][0],{maximumFractionDigits:0})};
