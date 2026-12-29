/* ---------- live readings: a recording that grows while the sensors send ----------
   Every sensor has a topic of its own, plant/ and the name of its column (COLUMNS in js/recording.js), the message is the number. Once a second the newest readings become a line,
   and analyse() looks at all lines as it does with a file. So alarms, warnings, losses and cost need no rules of their own. No page code, so it can be tested in Node */
const LIVE={topic:'plant/',most:7200,drop:1800,quiet:15}; // most: lines that are kept (two hours), drop: how many go at once, quiet: seconds without a message until a sensor counts as silent
const liveRecording=name=>({name,live:true,made:false,date:true,t:[],t0:0,t1:0,ch:{},events:[],notes:[],fixed:[],mine:[],hold:{},now:{},before:0});
/* takes a message. True when it is a reading that can be used */
function takeReading(r,topic,text){
 const n=topic.slice(LIVE.topic.length);if(!topic.startsWith(LIVE.topic)||!Object.hasOwn(COLUMNS,n))return false;
 let v=String(text).trim();if(v[0]=='{')try{const o=JSON.parse(v);v=o.value??o.v}catch{return false}
 if(typeof v=='string'&&!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(v)||!Number.isFinite(v=+(v??NaN)))return false;
 const [k,,top]=COLUMNS[n];if(v>top)return false; // another unit or a broken sensor
 r.now[k]=Math.max(LEAST[k]||0,v*(PER[k]||1));return true}
/* writes a line at time x with what has arrived since the last one. False until both outputs are known */
function addLine(r,x){
 const {t,ch,hold,now}=r;if(!t.length&&NEEDED.some(n=>now[COLUMNS[n][0]]===undefined)||x<=r.t1)return false;t.push(x);
 for(const k in now){const c=ch[k]??={t:[],v:[],gap:LIVE.quiet};c.t.push(x);c.v.push(now[k]);hold[k]??=Array(t.length-1).fill(now[k]);
  // a sensor that sends less often may be quiet for longer. This is learned once, from its first readings
  if(c.t.length>2&&c.t.length<8){const d=c.t.slice(1).map((v,i)=>v-c.t[i]).sort((a,b)=>a-b);c.gap=Math.max(LIVE.quiet,4*d[d.length>>1])}}
 for(const k in hold)hold[k].push(now[k]??hold[k].at(-1));r.now={};
 if(t.length>LIVE.most){r.before+=r.mwh[LIVE.drop];t.splice(0,LIVE.drop);for(const k in hold)hold[k].splice(0,LIVE.drop);for(const c of Object.values(ch)){const n=Math.min(find(c.t,t[0]),c.t.length-1);c.t.splice(0,n);c.v.splice(0,n)}}
 r.t0=t[0];r.t1=x;analyse(r,hold);return true}
