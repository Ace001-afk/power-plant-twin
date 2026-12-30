/* ---------- messages: who is told when a part is going to fail or needs maintenance ----------
   The page uses this to show who is told, the live program (live/messages.js) to send the emails. No page code, so it can be tested in Node.
   TEAM: name of the part, who is responsible for it. These are roles, not people. The user can put names in their place */
const TEAM={gas:['Gas supply','Gas supply technician'],hrsg:['Boiler','Boiler engineer'],st:['Steam turbine','Steam turbine engineer'],cool:['Cooling towers','Cooling water technician'],yard:['Switchyard','Electrical engineer'],water:['Water','Water chemist'],ctl:['Control room','Control systems engineer'],
 com:['Compressor','Gas turbine engineer'],bur:['Combustor','Gas turbine engineer'],tur:['Turbine','Gas turbine engineer'],gen:['Generator','Electrical engineer'],brg:['Bearing 2','Vibration engineer']};
/* kinds: name, colour of the dot, how serious */
const TOLD={due:['Maintenance due','amber',0],loss:['Slow loss','amber',1],early:['Early warning','amber',2],alarm:['Alarm','red',3],limit:['Trip limit passed','red',4],trip:['Trip','red',5]};
const AGAIN=600; // seconds in which the same message is not sent a second time. A trip always is
/* what to do, by part and kind */
const TODO={brg:{early:'Check its oil pump and its readings now. Plan a stop before the alarm limit is reached.',alarm:'Reduce the load or stop the gas turbine, and check the bearing and its oil flow.',limit:'The gas turbine must stop now. Do not start it before the bearing has been opened and checked.',trip:'Open and check bearing 2 before the next start.'},
 cool:{early:'Check the cooling water pumps now. The steam turbine trips if the pressure goes on rising.',alarm:'The condenser gets too little cooling. Check the pumps now.',limit:'The steam turbine must stop now. Check the cooling water pumps.',trip:'Check the cooling water pumps before the steam turbine starts again.'}};
/* the events of the page and of a recording: text, part, kind (empty: the trouble is over), reading in S that belongs to it */
const MEANS=[[/^Early warning: bearing 2 (vibration|temperature)/,'brg','early'],[/^Early warning: condenser/,'cool','early'],
 [/^Bearing 2 (vibration|temperature) above \d/,'brg','alarm'],[/^Condenser pressure above \d/,'cool','alarm'],[/^Gas turbine tripped/,'brg','trip'],[/^Steam turbine tripped/,'cool','trip'],
 [/^(Bearing 2 .*(back below|no longer|as expected)|Bearing fault cleared|Gas turbine (back on|restart))/,'brg',''],[/^(Condenser .*(back below|no longer|as expected)|Cooling flow restored|Steam turbine (back on|restart))/,'cool',''],
 [/^Gas turbine as expected|^Compressor washed/,'com',''],[/^Boiler as expected/,'hrsg',''],[/^Steam turbine as expected/,'st','']];
function meaning({text,k}){
 if(k=='s'){const q=Object.entries(LOSS).find(([,l])=>text==`${l[0]} ${l[1]}`);return q&&{part:q[0]=='vac'?'cool':q[1][3],kind:'loss',field:q[0],todo:q[1][2]}}
 if(!k||!'wargs'.includes(k))return;const m=MEANS.find(q=>q[0].test(text));if(!m)return;
 const kind=m[2]=='alarm'&&k=='r'?'limit':m[2];return{part:m[1],kind,field:/temperature/.test(text)?'temp':m[1]=='brg'?'vib':'vac',todo:TODO[m[1]]?.[kind]}}
/* listens to events in the order in which they happen. An event becomes a message {t, part, kind, text, todo, field} when it is worse than what this person has been told already,
   so one fault does not send the same thing again and again. quiet: see AGAIN */
function listener(quiet=AGAIN){
 const level={},last={};
 return e=>{const m=meaning(e);if(!m)return;const {part,kind}=m;if(!kind){delete level[part];return}
  const n=TOLD[kind][2];if(n<=(level[part]??-1))return;level[part]=n;const key=part+kind;if(kind!='trip'&&e.t-last[key]<quiet)return;last[key]=e.t;
  return{t:e.t,part,kind,text:e.text.replace(/^Early warning: (.)/,(_,c)=>c.toUpperCase()),todo:m.todo||'Check it soon.',field:m.field}}}
/* maintenance that is due soon (js/service.js), by its date alone. What the readings ask for has messages of its own */
const dueMessages=t=>Object.keys(SERVICE).map(k=>[k,daysLeft(k)]).filter(q=>q[1]<SOON).sort((a,b)=>a[1]-b[1]).map(([part,d])=>({t,part,kind:'due',text:`${TEAM[part][0]}: service due in ${inDays(d)}`,todo:SERVICE[part].next+'.'+(SERVICE[part].stop?` The ${SERVICE[part].stop=='gt'?'gas':'steam'} turbine must stand still for ${SERVICE[part].days} days.`:' The plant can run on during the work.')}));
/* all messages of a recording. With made-up readings also the made-up service data */
function messagesOf(r){const hear=listener();return[...r.made?dueMessages(r.t0):[],...r.events.map(hear).filter(Boolean)]}
/* what was known at the time of the message: the reading, and with an early warning when the next limit is expected */
function known(m,r){
 if(!r||!WATCH[m.field]||!r.ch[m.field]||m.kind=='loss')return'';const [n,u,p]=WATCH[m.field],q=valueAt(r.ch[m.field],m.t);if(!q.ok)return'';
 const f=m.kind=='early'&&r.early[m.field]&&ahead(r.early[m.field],m.t);return`${n}: ${q.v.toFixed(p)} ${u}.${f?` ${f.limit==LIMIT[m.field][0]?'Alarm':'Trip'} limit ${f.limit} expected ${span(f)}.`:''}`}
/* the email for one person. list: messages with .more (known()), when(t): the time as text, made: the readings are made up */
function email(list,when,made){
 const top=[...list].sort((a,b)=>TOLD[b.kind][2]-TOLD[a.kind][2])[0],s=list.length-1;
 return{subject:`${made?'[Live demo] ':''}${TOLD[top.kind][0]}: ${top.text}${s?` and ${s} more`:''}`,
  text:[...made?['This comes from the live demo of the power plant twin. The readings and the service data are made up. No real plant is in trouble.']:[],
   ...list.map(m=>`${TOLD[m.kind][0].toUpperCase()}\n${m.text}\n${when(m.t)}\n${m.more?m.more+'\n':''}\nWhat to do: ${m.todo}`),
   'Sent automatically by the power plant twin, because you are responsible for '+[...new Set(list.map(m=>TEAM[m.part][0]))].join(' and ')+'.'+(made?'':' The limits are examples until a plant engineer has checked them. This message does not replace the alarms of the plant.')].join('\n\n')+'\n'}}
