/* ---------- recorded sensor data: reads a CSV file, finds alarms, trips and stops in it ---------- */
/* column in the file: field in S, name on the page, highest value that makes sense in this unit. data/README.md explains the columns */
const COLUMNS={gt_mw:['mw','gas turbine output',600],st_mw:['st','steam turbine output',400],gt_rpm:['rpm','gas turbine speed',4000],st_rpm:['srpm','steam turbine speed',4000],fuel_kg_s:['fuel','gas flow',60],steam_kg_s:['q','steam flow',400],
 bearing2_vibration_mm_s:['vib','bearing 2 vibration',60],bearing2_temp_c:['temp','bearing 2 temperature',250],bearing2_oil_pct:['oil','bearing 2 oil flow',150],cooling_flow_pct:['cw','cooling water flow',150],condenser_mbar:['vac','condenser pressure',1100],load_setpoint_pct:['load','load set point',150],
 air_temp_c:['air','air temperature',60]};
const NEEDED=['gt_mw','st_mw'],PER={q:3.3,load:.01},LEAST={air:-60}; // PER: steam flow becomes heat in MW, per cent becomes a part of 1. LEAST: lowest value, for all others 0. Air above its highest value has another unit and is not used
const fail=t=>{throw Object.assign(new Error(t),{plain:true})};
/* index of the last time that is not after x, 0 before the first one */
const find=(t,x)=>{let a=0,b=t.length-1;if(x>=t[b])return b;while(b-a>1){const m=a+b>>1;if(t[m]<=x)a=m;else b=m}return a};
/* reading of one sensor at time x. ok is false where the sensor sent nothing for a long time, v is then the last value */
const valueAt=(c,x)=>{const i=find(c.t,x),a=c.t[i],b=c.t[i+1];if(x<a)return{v:c.v[i],ok:a-x<=c.gap};if(b===undefined)return{v:c.v[i],ok:x-a<=c.gap};const ok=b-a<=c.gap;return{v:ok?lerp(c.v[i],c.v[i+1],(x-a)/(b-a)):c.v[i],ok:ok||x==a}};
/* the longest pause between two readings that still counts as normal */
const pause=t=>{const d=[],n=Math.ceil(t.length/2000);for(let i=n;i<t.length;i+=n)d.push((t[i]-t[i-n])/n);d.sort((a,b)=>a-b);return Math.max(300,10*(d[d.length>>1]||0))};

/* times in seconds. date: true when the file gives dates. The clock shows the time as it is written in the file */
function readTimes(list){
 const num=list.map(s=>/^\d+(\.\d+)?$/.test(s)?+s:NaN),seen=list.find(s=>s);
 if(/^\d+(\.\d+)?$/.test(seen)){const big=num.find(v=>v===v),k=big>1e11?1e-3:1,date=big>1e8;return{date,t:num.map(v=>date?v*k-new Date(v*k*1000).getTimezoneOffset()*60:v)}}
 const hms=(h,m,s,ap)=>((ap?h%12+(/p/i.test(ap)?12:0):+h)*60+ +m)*60+parseFloat((s||'0').replace(',','.')),clock='(\\d{1,2}):(\\d{2})(?::(\\d{2}(?:[.,]\\d+)?))?\\s*([ap]m)?';
 const only=new RegExp(`^${clock}$`,'i');if(only.test(seen)){let day=0,last=-1;return{date:false,t:list.map(s=>{const q=only.exec(s);if(!q)return NaN;const v=hms(...q.slice(1));if(v<last-43200)day+=86400;last=v;return v+day})}}
 const ymd=new RegExp(`^(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})(?:[T,\\s]+${clock})?\\s*(?:z|[+-]\\d{2}:?\\d{2})?$`,'i'),dmy=new RegExp(`^(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4})(?:[,\\s]+${clock})?$`,'i');
 const at=(y,m,d,q)=>m<1||m>12||d<1||d>31?NaN:Date.UTC(y,m-1,d)/1000+(q[4]===undefined?0:hms(...q.slice(4)));
 // 03/04/2026 is 3 April, except when another line of the file proves that the month comes first
 const us=!list.some(s=>+dmy.exec(s)?.[1]>12)&&list.some(s=>+dmy.exec(s)?.[2]>12);
 return{date:true,t:list.map(s=>{let q=ymd.exec(s);if(q)return at(+q[1],+q[2],+q[3],q);q=dmy.exec(s);return q?us?at(+q[3],+q[1],+q[2],q):at(+q[3],+q[2],+q[1],q):NaN})}}

/* the lines and columns of a file. head: names in small letters, col(name): which column, -1 when there is none, time: the column with the time */
function readTable(text){
 if(text.startsWith('PK'))fail('This is an Excel workbook. Save it as CSV and open that file.');
 const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).filter(l=>l.trim()&&l[0]!='#');if(!lines.length)fail('This file is empty.');
 const by=[';','\t',','].map(d=>[lines[0].split(d).length,d]).sort((a,b)=>b[0]-a[0])[0][1];
 // quotes count only at the beginning of a cell. open: the last cell has no quote at its end, so it goes on in the next line
 const cells=l=>{if(!l.includes('"'))return l.split(by).map(c=>c.trim());const r=[];let c='',q=false;for(let i=0;i<l.length;i++){const x=l[i];if(q){if(x!='"')c+=x;else if(l[i+1]=='"'){c+=x;i++}else q=false}else if(x=='"'&&!c.trim())q=true;else if(x==by){r.push(c.trim());c=''}else c+=x}r.push(c.trim());r.open=q;return r};
 const rows=[];for(let i=1;i<lines.length;i++){let r=cells(lines[i]);if(r.open)for(let l=lines[i],j=i+1;j<lines.length&&j<i+10;j++){const m=cells(l+=' '+lines[j]);if(!m.open){r=m;i=j;break}}rows.push(r)}
 const raw=cells(lines[0]),head=raw.map(h=>h.toLowerCase().replace(/[\[(].*?[\])]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')),col=n=>head.indexOf(n);
 return{by,raw,head,col,rows,time:['time','timestamp','datetime','date_time','date'].map(col).find(i=>i>=0)??-1}}
/* made: one of the example days, its plant is known. For any other file the expected values are learned (js/expected.js). table: the file when it has been read before */
function readRecording(text,name,made,table=readTable(text)){
 const{by,raw,head,col,rows:body,time:tc}=table,lack=[...tc<0?['time']:[],...NEEDED.filter(n=>col(n)<0)];
 // 1,234.5 and 1,23,456 have commas between groups, 265,3 has a decimal comma. In a file with semicolons a comma is always a decimal comma
 const number=s=>{if(!s)return NaN;if(s.includes(',')){if(s.includes('.')||by!=';'&&/^-?\d{1,3}(,\d{2,3})*,\d{3}$/.test(s))s=s.replace(/,/g,'');else s=s.replace(',','.')}return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)?+s:NaN};
 if(lack.length)fail(`This file has no column named ${lack.join(' or ')}. The first line must hold the column names, at least time, gt_mw and st_mw.`);
 const{t:at,date}=readTimes(body.map(r=>r[tc]||'')),notes=[];
 let ix=at.map((_,i)=>i).filter(i=>at[i]===at[i]);const lost=body.length-ix.length;if(ix.length<2)fail(`A recording needs at least 2 lines with a time that can be read, this file has ${ix.length}. Write times like 2026-03-14 17:30:00.`);
 ix.sort((a,b)=>at[a]-at[b]||a-b);ix=ix.filter((i,n)=>n==ix.length-1||at[ix[n+1]]!=at[i]);if(ix.length<2)fail('All lines have the same time.');
 const t=Float64Array.from(ix,i=>at[i]),r={name,made:!!made,date,t,t0:t[0],t1:t[t.length-1],ch:{},events:[],notes,fixed:[],mine:[]},hold={};
 for(const n in COLUMNS){const c=col(n),[k,label,top]=COLUMNS[n];if(c<0)continue;
  const v=ix.map(i=>number(body[i][c])),good=v.map((x,i)=>x===x?i:-1).filter(i=>i>=0);if(!good.length){if(NEEDED.includes(n))fail(`The column ${n} holds no numbers.`);continue}
  let hi=-Infinity;for(const i of good)hi=Math.max(hi,v[i]);if(hi>top)notes.push(`${n} goes up to ${fmt(hi)}. Check its unit.`);
  const p=PER[k]||1,least=LEAST[k]||0,ct=Float64Array.from(good,i=>t[i]);r.ch[k]={t:ct,v:Float64Array.from(good,i=>Math.max(least,v[i]*p)),gap:pause(ct)};
  let last=Math.max(least,v[good[0]]*p);hold[k]=Float64Array.from(v,x=>x===x?last=Math.max(least,x*p):last)}
 const none=Object.values(COLUMNS).filter(([k])=>!r.ch[k]&&k!='air').map(c=>c[1]),noted=noteColumn(table),extra=raw.filter((h,i)=>h&&i!=tc&&i!=noted&&!(head[i] in COLUMNS));
 if(!r.ch.air)notes.unshift('No air temperature in the file, so a hot day can look like a loss.');if(none.length)notes.unshift(`Not in the file: ${none.join(', ')}.`);if(extra.length)notes.push(`Columns not used: ${extra.slice(0,6).join(', ')}${extra.length>6?` and ${extra.length-6} more`:''}.`);if(lost)notes.push(`${fmt(lost)} ${lost>1?'lines':'line'} without a readable time left out.`);
 // a column with shift notes (js/notes.js). A text that stands in many lines one after the other is one note
 if(noted>=0){let last='';ix.forEach((i,n)=>{const text=noteText(unlock(body[i][noted]||''));if(text&&text!=last)r.fixed.push({t:t[n],text});last=text})}
 analyse(r,hold);return r}
/* what happened: fills in states, events, early warnings, faults, losses and energy. hold: readings at each line. Live readings (js/live.js) are looked at again after every line */
function analyse(r,hold){
 const {t}=r;r.events=[];
 // what each unit does: run, fault (above the alarm limit), trip (stopped after passing the trip limit), off, start
 const say=(i,text,k)=>r.events.push({t:t[i],text,k});
 const unit=(name,power,speed,sensor,what,u,[alarm,trip])=>{let s='',low=0,over=false;return Array.from(t,(_,i)=>{
  const x=hold[sensor]?.[i]??0,rpm=hold[speed]?.[i]??0;let n=s;
  if(hold[power][i]>1){const high=x>(s=='fault'?alarm*.95:alarm);n=high?'fault':'run';
   if(['off','trip','start'].includes(s))say(i,name+' back on the grid','g');if(high&&s!='fault'){over=false;say(i,`${what} above ${alarm} ${u}`,'a')}if(!high&&s=='fault')say(i,`${what} back below ${alarm} ${u}`,'g');
   if(high&&x>trip&&!over){over=true;say(i,`${what} above ${trip} ${u}`,'r')}}
  else if(!s)n='off',low=rpm;
  else if(s=='run'||s=='fault'){n=s=='fault'&&over||x>trip?'trip':'off';low=rpm;say(i,name+(n=='trip'?' tripped':' stopped'),n=='trip'?'r':'a')}
  else{low=Math.min(low,rpm);if(s!='start'&&rpm>300&&rpm>low+150){n='start';say(i,name+' start begun','g')}else if(s=='start'&&rpm<300){n='off';low=rpm}}
  return s=n})};
 r.gt=unit('Gas turbine','mw','rpm','vib','Bearing 2 vibration','mm/s',LIMIT.vib);r.st=unit('Steam turbine','st','srpm','vac','Condenser pressure','mbar',LIMIT.vac);
 {const [a]=LIMIT.temp;let h=false;r.hot=Array.from(t,(_,i)=>{const x=hold.temp?.[i]??0,n=x>(h?a*.95:a);if(n!=h)say(i,`Bearing 2 temperature ${n?'above':'back below'} ${a} °C`,n?'a':'g');return h=n})}
 // early warnings: what a watcher would have known at each time, from the readings before it
 r.early={};for(const k in WATCH)if(r.ch[k])r.early[k]=followRecording(r.ch[k],k,x=>r[WATCH[k][5]][find(t,x)],(x,text,kind)=>r.events.push({t:x,text,k:kind,...kind=='w'?{key:k}:{}}),r.live?[60,...LOOK]:LOOK);
 r.faults=findFaults(r,hold);
 r.grid=survey(r,!r.made,(t,text,k)=>r.events.push({t,text,k}));
 r.events.sort((a,b)=>a.t-b.t);if(r.live)r.events.unshift({t:r.t0,text:r.before?'Older readings are no longer kept':'Live readings begin',k:''});else{r.events.unshift({t:r.t0,text:'Recording starts',k:''});r.events.push({t:r.t1,text:'Recording ends',k:''});bringNotes(r)}
 // energy up to each line, MWh. Nothing is counted where the data has a gap or the output is silent
 const known=measured(r);let e=r.before||0;r.mwh=Float64Array.from(t,(x,i)=>{const d=i?x-t[i-1]:0;return e+=d&&known(i)?(hold.mw[i]+hold.st[i]+hold.mw[i-1]+hold.st[i-1])/2*d/3600:0})}
