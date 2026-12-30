// Messages by email: listens to the same readings as the page, works out with the same rules (js/messages.js) who must be told, and sends the emails.
// Mailbox and addresses are in a file in the home folder of the user ("npm run mail" writes it). It holds a password, so it must never be in the folder of the project, which npm start serves.
// Without the file the messages are only shown on the page
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import nodemailer from 'nodemailer';

const file=n=>new URL(n,import.meta.url),HOUR=36e5;
export const SETTINGS=process.env.TWIN_MAIL||path.join(os.homedir(),'power-plant-twin-mail.json');
const RULES=['simulation','forecast','expected','compare','cost','recording','notes','live','service','messages'];
/* the scripts of the page, without the page */
export function rules(){
 const code=RULES.map(f=>readFileSync(file(`../js/${f}.js`),'utf8')).join('\n');
 return new Function('document','matchMedia','log','ui','fmt',code+'\nreturn{liveRecording,takeReading,addLine,listener,dueMessages,known,email,TEAM,TOLD}')({getElementById:()=>({})},()=>({matches:false}),()=>{},()=>{},v=>String(Math.round(v)))}
const isMail=v=>typeof v=='string'&&/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(v);
/* reads the settings. {error} says what is wrong with them, null: there are none */
export function readSettings(){
 if(!existsSync(SETTINGS))return null;let q;try{q=JSON.parse(readFileSync(SETTINGS,'utf8').replace(/^\uFEFF/,''))}catch{return{error:SETTINGS+' cannot be read. Run npm run mail to write it again.'}}
 const people={};for(const [k,p] of Object.entries(q?.people||{}))if(p?.to){if(!isMail(p.to))return{error:`${SETTINGS}: "${p.to}" is not an email address.`};people[k]={to:p.to,name:String(p.name||'').slice(0,60)}}
 if(!isMail(q?.mailbox)||!q.host||!q.password)return{error:SETTINGS+' has no complete mailbox. Run npm run mail to write it again.'};
 return{mailbox:q.mailbox,host:String(q.host),port:+q.port||465,password:String(q.password),insecure:q.insecure===true,people}}
export const mailer=s=>nodemailer.createTransport({host:s.host,port:s.port,secure:s.port==465,requireTLS:s.port!=465&&!s.insecure,auth:{user:s.mailbox,pass:s.password},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000});
/* why an email could not be sent, in plain words */
export const whyNot=e=>e.code=='EAUTH'?'the mailbox refused the password':['EDNS','ECONNECTION','ETIMEDOUT','ESOCKET','ECONNREFUSED'].includes(e.code)?'the mail server does not answer':e.code=='EENVELOPE'?'the address was refused':'the mail server refused it';

/* show(text) sends the list to the pages. planned: also tell what maintenance is due. wait: ms in which messages for the same person become one email, most: emails in an hour, retry: ms until it is tried again */
export function startMessages({show,say=console.log,settings=readSettings(),planned=false,memory=SETTINGS.replace(/\.json$/,'')+'-told.json',wait=4000,most=20,retry=[20000,120000]}){
 const R=rules(),r=R.liveRecording('mail'),hear=R.listener(),on=!!settings&&!settings.error,post=on&&mailer(settings),list=[],seen=new Map(),waiting=new Map();let sent=[],last='';
 // seconds as the page counts them: local time
 const zone=()=>new Date().getTimezoneOffset()*60,now=()=>Math.floor(Date.now()/1000)-zone(),when=t=>new Date(t*1000).toLocaleString('en-GB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const who=k=>settings?.people?.[k]?.name||R.TEAM[k][1];
 // addresses stay here, the pages get only names or roles
 const tell=()=>{const q=JSON.stringify({on,wrong:settings?.error?true:undefined,people:Object.fromEntries(Object.keys(R.TEAM).map(k=>[k,who(k)])),list:list.slice(-50).map(({t,part,kind,text,todo,more,state,why})=>({t:t+zone(),part,kind,text,todo,more,state,why}))});if(q!=last){last=q;show(q)}};
 const mark=(ms,state,why)=>{for(const m of ms){m.state=state;m.why=why}tell()};
 async function send(to,ms,n=0){
  sent=sent.filter(t=>Date.now()-t<HOUR);if(sent.length>=most){say(`  Email not sent: ${most} in an hour is the limit.`);return mark(ms,'failed',`more than ${most} emails in an hour`)}
  sent.push(Date.now());const mail=R.email(ms,when,r.made);
  try{await post.sendMail({from:{name:'Power plant twin',address:settings.mailbox},to,...mail});mark(ms,'sent');say(`  Email sent to the ${ms.map(m=>who(m.part)).filter((v,i,a)=>a.indexOf(v)==i).join(' and ')}: ${mail.subject}`);remember(ms)}
  catch(e){const why=whyNot(e);sent.pop();if(n<retry.length&&e.code!='EAUTH'){mark(ms,'waiting',why+', trying again');setTimeout(()=>send(to,ms,n+1),retry[n]).unref?.()}else{mark(ms,'failed',why);say(`  Email not sent, ${why}.`)}}}
 function add(m){
  m.more=m.more??R.known(m,r);list.push(m);if(list.length>200)list.shift();const to=settings?.people?.[m.part]?.to;
  if(!on)m.state='off';else if(!to){m.state='failed';m.why='no address for this part'}
  else{m.state='waiting';if(waiting.has(to))waiting.get(to).push(m);else{const ms=[m];waiting.set(to,ms);setTimeout(()=>{waiting.delete(to);send(to,ms)},wait)}}}
 // planned maintenance is told once a week, also when the program is started again
 let told={};try{told=JSON.parse(readFileSync(memory,'utf8'))||{}}catch{}
 const remember=ms=>{const d=ms.filter(m=>m.kind=='due');if(!d.length)return;for(const m of d)told[m.part]=m.t;try{writeFileSync(memory,JSON.stringify(told))}catch{}};
 let due=!planned;
 const line=()=>{
  if(!R.addLine(r,now())){tell();return}
  if(!due&&r.made){due=true;for(const m of R.dueMessages(r.t1)){const t=told[m.part];if(on&&r.t1-t<7*86400)list.push({...m,t,more:'',state:'sent'});else add(m)}}
  // only what is new: older lines are dropped after two hours, and what still goes on would then look like a new event
  for(const e of r.events){if(r.t1-e.t>600)continue;const key=e.t+e.text;if(seen.has(key))continue;seen.set(key,e.t);const m=hear(e);if(m)add(m)}
  for(const [k,t] of seen)if(r.t1-t>1200)seen.delete(k);tell()};
 const timer=setInterval(()=>{try{line()}catch(e){say('Messages: '+e.message)}},1000);tell();
 return{on,problem:settings?.error,count:on?new Set(Object.values(settings.people).map(p=>p.to)).size:0,
  take(topic,data){if(topic=='plant/about'){try{if(JSON.parse(data).made===true)r.made=true}catch{}}else R.takeReading(r,topic,data)},stop(){clearInterval(timer)}}}
