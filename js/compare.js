/* ---------- two days compared ----------
   Two recordings, for example before and after a repair. The totals of a day depend on how much power was asked for, so the readings are also compared at the same output:
   both days are averaged for every output in steps of 5%, only from times with a steady load and no alarm, and the second day is read at the outputs of the first.
   When both files hold the air temperature, all readings, the output too, are first changed to what they would be at 15 °C, so a hot day is not called worse. warm: {a, b}, degrees above 15 °C, or null.
   No page code, so it can be tested in Node */
/* readings that are compared: name, unit, decimals, side that is worse, difference that counts, part it belongs to */
const SAME={plant:['Plant efficiency','%',1,-1,.4,'all'],eff:['Gas turbine efficiency','%',1,-1,.5,'com'],per:['Gas for each MWh',' kg',1,1,.9,'gas'],vac:['Condenser pressure',' mbar',0,1,5,'st'],vib:['Bearing 2 vibration',' mm/s',1,1,.4,'brg'],temp:['Bearing 2 temperature',' °C',0,1,3,'brg']};
function sameLoad(a,b){
 const air=a.ch.air&&b.ch.air,as=air?at15:undefined,A=averages(a.grid,0,as),B=averages(b.grid,0,as),sum={a:{},b:{},n:{}};let secs=0,lo=Infinity,hi=0;const curve=[];
 for(const p of A.sort((p,q)=>p.mw-q.mw)){const q=atLoad(B,p.mw);if(!q)continue;secs+=p.secs;lo=Math.min(lo,p.mw);hi=Math.max(hi,p.mw);
  for(const f in p)if(f in q){sum.a[f]=(sum.a[f]||0)+p[f]*p.secs;sum.b[f]=(sum.b[f]||0)+q[f]*p.secs;sum.n[f]=(sum.n[f]||0)+p.secs}
  if(p.fuel>0&&q.fuel>0)curve.push([p.mw,p.fuel*3600/(p.mw+p.st),q.fuel*3600/(q.mw+q.st)])}
 if(!secs)return null;
 const out=(s,k)=>{const v=s[k]/sum.n[k];if(k=='per')return s.fuel*3600/(s.mw+s.st);if(k=='plant')return(s.mw+s.st)/(s.fuel*49)*100;if(k=='eff')return s.mw/(s.fuel*49)*100;return v};
 const rows=Object.entries(SAME).map(([k,[name,unit,d,side,tol,part]])=>{const u=out(sum.a,k),v=out(sum.b,k),by=v-u;return{k,name,unit,d,part,a:u,b:v,by,mark:u!==u||v!==v?'':by*side>tol?'worse':by*side<-tol?'better':'same'}}).filter(r=>r.mark);
 const A1=sum.a,B1=sum.b,gas=B1.fuel*49/sum.n.fuel; // extra: gas that the second day burns more for the same power, gas: all it burns, both in MW
 return{warm:air?{a:A1.was/sum.n.was,b:B1.was/sum.n.was}:null,hours:secs/3600,lo,hi,rows,curve,gas,extra:gas*(1-(A1.fuel/(A1.mw+A1.st))/(B1.fuel/(B1.mw+B1.st)))}}
/* the whole recording: power made in MWh, gas burned in t, hours the gas turbine ran, highest vibration, alarms and trips. holes: some readings are missing, nothing is counted there */
function totals(r){
 const {grid:g,ch}=r,sum=k=>ch[k]?g.o.reduce((a,o)=>a+(o[k]||0),0)*g.step:NaN,trips=r.faults.filter(f=>f.unit).length;let vib=NaN;if(ch.vib){vib=0;for(const v of ch.vib.v)if(v>vib)vib=v}
 const holes=g.o.some(o=>o.mw===undefined||o.st===undefined||ch.fuel&&o.fuel===undefined);
 return{holes,mwh:r.mwh.at(-1),gas:sum('fuel')/1000,ran:g.o.filter(o=>o.mw>1).length*g.step/3600,vib,trips,alarms:r.faults.length-trips}}
/* n values of field k (out: both turbines) from time a to time b, NaN where nothing was recorded. high: the highest of each piece, so a short peak is not lost */
function values(r,k,a,b,n,high){
 const at=(k,x)=>{const c=r.ch[k];if(!c||x<r.t0||x>r.t1)return NaN;const q=valueAt(c,x);return q.ok?q.v:NaN};
 return Array.from({length:n},(_,i)=>{const x=lerp(a,b,i/(n-1));if(k=='out')return at('mw',x)+at('st',x);let v=at(k,x);const c=r.ch[k];
  if(high&&c&&v===v){const h=(b-a)/(n-1)/2;for(let j=find(c.t,x-h);j<c.t.length&&c.t[j]<=x+h;j++)if(c.t[j]>=x-h&&c.v[j]>v)v=c.v[j]}return v})}
/* where the time counts from: midnight of the first day when both have dates, else the start of each */
const zeros=(a,b)=>[a,b].map(r=>a.date&&b.date?Math.floor(r.t0/86400)*86400:r.t0);
/* what the comparison says in words, the second day against the first: [{good, text}]. Every line stands for a difference that counts */
function verdict(at){
 const row=k=>at.rows.find(r=>r.k==k&&r.mark!='same'),said=[],add=(r,text,why='')=>said.push({good:r.mark=='better',text:text+(r.mark=='worse'&&why?'. '+why:'')});
 const p=row('plant'),e=row('eff'),dirty='The compressor may be dirty.',by=r=>`${r.name} ${Math.abs(r.by).toFixed(r.d)}${r.unit} ${r.by>0?'higher':'lower'}`;
 if(p){const more=at.extra/at.gas*100;add(p,`${Math.abs(more).toFixed(1)}% ${more>0?'more':'less'} gas for the same power`,e?.mark=='worse'?dirty:'')}else if(e)add(e,by(e),dirty);
 for(const [k,why] of [['vac','Check the cooling water and look for air leaks.'],['vib','Look at the oil of the bearing.'],['temp','']]){const r=row(k);if(r)add(r,by(r),why)}
 return said.sort((a,b)=>b.good-a.good)}
