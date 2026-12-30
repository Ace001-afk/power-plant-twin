/* ---------- messages (js/messages.js): who is told, what and when ----------
   Under Events. This page never sends an email. With the live program (live/) the list comes from there, because the program sends the emails and knows what became of them.
   Names are kept in the browser. They are text and never page code */
let mailsOn=false,toldNow=[],hearNow=null,mailKey='';
const plain=t=>String(t).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const names={};try{const q=JSON.parse(localStorage.getItem('team')||'{}');for(const k in TEAM)if(typeof q?.[k]=='string')names[k]=q[k].slice(0,60)}catch{}
const nameOf=k=>rec?.post?.people[k]||names[k]||TEAM[k][1];
/* simulation: log() in js/panels.js tells every event. Not in a training, that would give the fault away */
function forgetMessages(){hearNow=listener(0);toldNow=dueMessages(Date.now()/1000)}
function heard(e){
 if(S.drill)return;const m=hearNow(e);if(!m)return;
 const w=WATCH[m.field];if(w&&m.kind!='loss'&&m.kind!='trip')m.more=`${w[0]}: ${S[m.field].toFixed(w[2])} ${w[1]}.`;toldNow.push(m)}
forgetMessages();
/* the list of the live program. It comes over the network, so only what makes sense is taken */
function takeMessages(r,data){
 let q;try{q=JSON.parse(data)}catch{return}if(!q||!Array.isArray(q.list))return;const zone=new Date().getTimezoneOffset()*60,str=v=>typeof v=='string'?v.slice(0,300):'';
 r.post={on:q.on===true,wrong:q.wrong===true,people:Object.fromEntries(Object.keys(TEAM).map(k=>[k,str(q.people?.[k]).slice(0,60)])),
  list:q.list.slice(-50).filter(m=>m&&Object.hasOwn(TEAM,m.part)&&Object.hasOwn(TOLD,m.kind)&&Number.isFinite(m.t)).map(m=>({t:m.t-zone,part:m.part,kind:m.kind,text:str(m.text),todo:str(m.todo),more:str(m.more),state:str(m.state),why:str(m.why)}))}}
/* the messages up to the time shown */
const listNow=()=>{
 if(!rec)return toldNow;if(rec.post)return rec.post.list;
 const last=rec.events.at(-1),key=rec.events.length+'|'+last?.t;if(rec.toldKey!=key){rec.toldKey=key;rec.told=messagesOf(rec)}return rec.told.filter(m=>m.t<=recT)};
const POSTED={sent:()=>'Email sent',waiting:m=>m.why?`Not sent yet: ${m.why}`:'Being sent',failed:m=>'Not sent: '+m.why};
function messagePanel(){
 const off=S.drill||!!film,show=mailsOn&&!off;$('sort').hidden=off;$('happened').hidden=show;$('messages').hidden=!show;if(off)return;
 const list=listNow(),post=rec?.post,count=$('sort').lastElementChild.lastElementChild;setText(count,list.length?String(list.length):'');
 for(const b of $('sort').children)b.setAttribute('aria-pressed',(b.dataset.m=='1')==mailsOn);if(!show)return;
 const key=[rec?rec.name+rec.t0:'',list.length,list[0]?.t,list.at(-1)?.t,post?JSON.stringify(post):'',JSON.stringify(names)].join('|');if(key==mailKey)return;mailKey=key;
 const how=document.createElement('a');how.href='https://github.com/ace001-afk/power-plant-twin/blob/main/live/README.md#messages-by-email';how.target='_blank';how.rel='noopener';how.textContent='How to send emails';
 $('posted').replaceChildren(post?.on?'The live program sends these emails.':post?.wrong?'Emails are off: the live program cannot use its settings. ':post?'Emails are off in the live program. These people would be told. ':rec&&!rec.live?'No email is sent for a recording. These people would have been told. ':'This page sends no email. These people would be told. ',...post?.on?[]:[how]);
 const open=new Set([...$('mails').querySelectorAll('details[open]')].map(d=>d.dataset.id)),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
 $('mails').replaceChildren(...[...list].reverse().map(m=>{
  const li=el('li'),d=el('details'),s=el('summary'),[kind,tone]=TOLD[m.kind],dot=el('i','','dot'),id=m.t+m.part+m.kind,go=el('button','Show '+(m.part=='brg'?'bearing 2':TEAM[m.part][0].toLowerCase()),'own');
  d.dataset.id=id;d.open=open.has(id);dot.style.setProperty('--k',C[tone]);go.dataset.k=m.part;
  const at=rec?`${clock(m.t).slice(0,5)}${rec.date&&m.kind=='due'?', '+day(m.t):''}`:new Date(m.t*1000).toLocaleTimeString('en-GB').slice(0,5),state=POSTED[m.state]?.(m);
  const head=el('span');head.append(el('b',m.text),el('small',`${kind}, ${at}`),el('small','To: '+nameOf(m.part)));if(state)head.append(el('small',state,m.state=='failed'?'oops':m.state));
  s.append(dot,head);d.append(s);if(m.more)d.append(el('p',m.more));d.append(el('p','What to do: '+m.todo));if(m.kind=='due')d.append(el('p','Made-up service data.'));d.append(go);li.append(d);return li}));
 if(!list.length)$('mails').append(el('li','Nobody has to be told anything.','none'));
 setText($('teamsay'),post?'These names come from the live program.':'Put in names if you like. They stay in this browser.');
 for(const i of $('team').querySelectorAll('input')){i.disabled=!!post;if(i!=document.activeElement)i.value=post?nameOf(i.dataset.part):names[i.dataset.part]||'';}}
$('team').lastElementChild.append(...Object.entries(TEAM).map(([k,[part,role]])=>{const l=document.createElement('label'),s=document.createElement('span'),i=document.createElement('input');s.textContent=part;Object.assign(i,{type:'text',maxLength:60,placeholder:role,autocomplete:'off'});i.dataset.part=k;l.append(s,i);return l}));
$('team').onchange=e=>{const k=e.target.dataset.part;if(!k)return;const v=e.target.value.trim();if(v)names[k]=v;else delete names[k];try{localStorage.setItem('team',JSON.stringify(names))}catch{}panels()};
$('sort').onclick=e=>{const b=e.target.closest('[data-m]');if(b){mailsOn=b.dataset.m=='1';panels()}};
