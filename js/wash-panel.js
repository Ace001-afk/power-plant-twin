/* ---------- best day to wash: shown in place of the compressor (js/wash.js works out the numbers) ----------
   washes: ago: days since the last wash as typed in (null: the example), hours and own work by currency are kept in the browser, washes.sent marks the numbers of a link, which are not saved */
let peekW=-1; // part of the width of the chart under the finger, -1 for none
const washes={ago:null,hours:WASH.hours,own:{}},isNum=(v,top)=>typeof v=='number'&&v>=0&&v<=top;
try{const q=JSON.parse(localStorage.getItem('washes')||'{}');if(isNum(q.hours,1000))washes.hours=q.hours;for(const k in WASH.crew)if(isNum(q.own?.[k],1e9))washes.own[k]=q.own[k]}catch{}
const washesKept=structuredClone(washes),crew=()=>washes.own[costs.cur]??WASH.crew[costs.cur];
/* whole days since the last wash, at the time shown. An example day has a day on which it was washed, the simulation a number of days */
const washedDays=()=>washes.ago??(rec?.made&&!rec.live?Math.floor(recT/86400)-WASHED.day/86400:WASHED.ago),washedAgo=()=>washedDays()+(rec?.made&&!rec.live?recT%86400/86400:0);
const washFields=()=>{$('wago').value=washedDays();$('whours').value=washes.hours;$('wcrew').value=crew();setText($('wcur'),costs.cur)};
$('cleaning').addEventListener('input',e=>{const k=e.target.id,v=parseFloat(e.target.value);if(!(v>=0&&v<=+e.target.max))return;
 if(k=='wago')washes.ago=Math.round(v);else if(k=='whours')washes.hours=washesKept.hours=v;else washes.own[costs.cur]=washesKept.own[costs.cur]=v;washes.sent=false;
 try{localStorage.setItem('washes',JSON.stringify({hours:washesKept.hours,own:washesKept.own}))}catch{}panels()});
$('cleaning').addEventListener('change',washFields); // an empty or wrong field shows the last good number again
$('washback').onclick=()=>showWash(false);
document.addEventListener('click',e=>{if(e.target.closest('[data-wash]'))showWash(true)});
function showWash(v){washOn=v;if(v){showTab('details');costOn=serviceOn=false;if(tour>=0)tour=-1;washFields();if(sel!='com')pick('com')}ui();if(duo||matchMedia('(max-width:1079px)').matches)$(v?'cleaning':'part').scrollIntoView({behavior:calm?'auto':'smooth'})}
/* why there is no best day yet */
const washWhy=q=>({off:'The gas turbine does not run normally now. What the dirt costs can only be measured while it runs.',wait:'Not measured yet. The plant has to run steadily for half an hour first.',fuel:'This file has no gas flow (fuel_kg_s), so nobody can tell what the dirt costs.',
 short:'The page has to watch the loss for at least three days before it can tell how fast the dirt comes.',fresh:`The file shows a wash on ${rec&&day(q.since)||'day '+(Math.floor((q.since-rec?.t0)/86400)+1)}. It takes three days to see how fast the dirt comes back.`,
 clean:!rec?'The compressor is clean, so there is nothing to plan yet. Start Dirty compressor and watch what happens here.':rec.made?'The compressor was washed the day before and is clean, so there is nothing to plan yet. Look at the second day under Compare two days.':'No growing loss can be seen in this file until now, so there is nothing to plan yet.'})[q.why];
function washPanel(){
 const box=$('cleaning'),q=washDay(rec,recT,prices(),{ago:washedAgo(),hours:washes.hours,crew:crew()}),free=!q.why&&q.wash<1,shown=!q.why&&!free,own=rec&&!rec.made;
 if($('wcur').textContent!=costs.cur)washFields();if(document.activeElement!=$('wago')&&$('wago').value!=washedDays())$('wago').value=washedDays();
 setText($('washsay'),q.why?washWhy(q):free?'At these numbers a wash costs nothing, so wash as soon as you can.':'Dirt costs more every day. A wash costs money once, because the plant stands still. On the best day both together cost least.');
 $('washplan').hidden=!shown;$('wagol').hidden=!!own;$('washsum').hidden=!!q.why;if(!q.why)setText($('washsum').lastChild,cash(q.wash));
 setText($('washterms'),`Estimate at ${priceNote()} prices of power and gas, which you can change under Cost of a fault. It takes the dirt to come evenly.${own?q.why?'':` The gas turbine burns ${q.rate.toFixed(2)}% more gas every day, counted from ${q.washed?'the wash on ':'the start of the file, as if it was clean on '}${day(q.since)||'the first day'}.`:washes.ago===null?rec?' The last wash is made up.':' In the simulation the dirt comes in seconds, so the date only shows how it works.':''}`);
 if(!shown)return;
 const el=s=>[...box.querySelectorAll('#washplan '+s)],now=rec?recT*1000:Date.now(),date=x=>new Date(now+(x-q.ago)*864e5).toLocaleDateString('en-GB',{...rec?{timeZone:'UTC'}:{},day:'numeric',month:'short'}),dated=!rec||rec.date,on=x=>dated?date(x):`day ${Math.floor((recT-rec.t0)/86400+x-q.ago)+1}`;
 // whole days as in a calendar, so the numbers fit the dates
 const zone=rec?0:new Date().getTimezoneOffset()*6e4,count=x=>Math.floor((dated?(now-zone)/864e5:(recT-rec.t0)/86400)+x-q.ago+1e-6),T=Math.max(1,count(q.best)-count(0)),left=count(q.best)-count(q.ago),n=d=>`${fmt(d)} day${d==1?'':'s'}`,[sum,today,later]=el('.row'),cheap=q.from>q.ago+.5?`From ${on(q.from)} to ${on(q.to)}`:q.to>q.ago+.5?`Until ${on(q.to)}`:'';
 setText(sum.lastChild,left>0?`${on(q.best)}, in ${n(left)}`:'Now');
 setText(el('.est')[0],(left>0?`That is ${n(T)} after the last wash.`:left?`The best day was ${n(-left)} ago.`:'Today is the best day.')+(cheap?` ${cheap} a day costs at most 5% more, so choose a quiet day then.`:' Every day of waiting costs more.'));
 const X=Math.ceil(Math.max(q.best*2.2,q.ago*1.25,5)),top=aDay(q.best,q.wash,q.grow)*2.1,px=x=>(x/X*270).toFixed(1),py=v=>(90-clamp(v/top,0,1)*90).toFixed(1),xs=Array.from({length:91},(_,i)=>lerp(X/90,X,i/90)),line=xs.map(x=>px(x)+' '+py(aDay(x,q.wash,q.grow))).join('L'),s=k=>box.querySelector('#washplan svg .'+k),dot=box.querySelector('.fore i');
 s('dirt').setAttribute('d',`M0 90L${px(X)} ${py(q.grow*X/2)}V90Z`);s('water').setAttribute('d',`M0 90L${px(X)} ${py(q.grow*X/2)}L${line.split('L').reverse().join('L')}L0 0Z`);s('curve').setAttribute('d','M'+line);
 s('lt').setAttribute('d',`M${px(q.ago)} 0V90`);const mark=box.querySelector('.fore small'),far=q.ago/X;setText(mark,'Today');mark.style.left=far<.8?`calc(${far*100}% + 5px)`:'auto';mark.style.right=far<.8?'auto':`calc(${100-far*100}% + 5px)`;
 dot.style.left=q.best/X*100+'%';dot.style.top=py(aDay(q.best,q.wash,q.grow))/.9+'%';
 const at=peekW<0?q.best:Math.max(1,Math.round(peekW*X)),[title,every]=el('h3'),v=[q.grow*at/2,q.wash/at];s('peek').setAttribute('d',peekW<0?'':`M${px(at)} 0V90`);setText(title,'Cost of a day, by days between washes');setText(every,`With a wash every ${n(Math.max(1,Math.round(at)))} a day costs`);setText(el('.axis small')[1],n(X));
 el('.key b').forEach((b,i)=>setText(b,cash(i<2?v[i]:v[0]+v[1])));
 const more=(a,b)=>`+${cash(Math.max(0,aDay(a,q.wash,q.grow)-aDay(b,q.wash,q.grow)))} a day`;today.hidden=left<1;
 if(left>0){setText(today.firstChild,'Washing today instead');setText(today.lastChild,more(Math.max(q.ago,.5),q.best))}
 setText(later.firstChild,left>0?'Washing 30 days later':'Waiting 30 more days');setText(later.lastChild,left>0?more(q.best+30,q.best):more(q.ago+30,Math.max(q.ago,q.best)))}
{const box=$('cleaning').querySelector('.fore'),at=e=>{const r=box.getBoundingClientRect();peekW=clamp((e.clientX-r.left)/r.width,0,1);panels()};box.addEventListener('pointermove',at);box.addEventListener('pointerdown',at);for(const n of ['pointerleave','pointercancel'])box.addEventListener(n,()=>{peekW=-1;panels()})}
