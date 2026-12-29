/* ---------- link to a view: an address that opens the page as it is shown now ----------
   Example: #day=example&time=18:30&area=brg&cost=1. Everything stands after the #, so a browser never sends it to a server.
   day, time: moment in one of the two example days, in full seconds. compare: both days side by side. live: readings from the program of the live demo, never another address. load, air, fault: simulation. area, xray, open, camera, cost, service, wash, unit: what is shown.
   prices, off, stop: numbers of the cost, washago, washhours, washcost: numbers of the best day to wash, only when they are not the examples. An opened file cannot be in a link */
const CODES={INR:'₹',USD:'$',EUR:'€',GBP:'£'},FAULTS={bearing:'fault',pump:'fault2',dirt:'fault3'};
function viewLink(){
 const q=[],add=(k,v)=>q.push(k+'='+v),two=v=>String(v).padStart(2,'0'),time=s=>two(Math.floor(s/3600))+':'+two(Math.floor(s/60)%60)+(s%60?':'+two(s%60):''),own=costs.own[costs.cur],bad=m=>m=='fault'||m=='trip';
 if(rec?.live)add('live',1);
 else if(rec){const s=Math.floor(recT-rec.t0);if(!playing)setTime(rec.t0+s);add('day',Object.keys(EXAMPLES).find(k=>EXAMPLES[k]==rec.name));add('time',time(s));if(duo)add('compare',1)}
 else{for(const k of ['load','air'])if($(k).value!=$(k).defaultValue)add(k,$(k).value);if(film){const s=Math.floor(recT);if(!playing)filmTo(s);add(film.link,time(s))}else if(bad(S.mode))add('fault','bearing');else if(bad(S.sm))add('fault','pump');else if(S.dirty)add('fault','dirt')}
 add('area',sel);if(xrT)add('xray',1);if(opT)add('open',1);if(costOn)add('cost',1);if(serviceOn)add('service',1);if(washOn)add('wash',1);if(!rec&&costUnit=='st')add('unit','st');
 if(own||costs.cur!='₹')add('prices',[Object.keys(CODES).find(k=>CODES[k]==costs.cur),...own||[]].join('_'));for(const k in HOURS)if(costs[k]!=HOURS[k])add(k,costs[k]);
 if(washes.ago!==null)add('washago',washes.ago);if(washes.hours!=WASH.hours)add('washhours',washes.hours);if(crew()!=WASH.crew[costs.cur])add('washcost',crew());
 if(lightBy)add('light',lightBy);const c=camView();if(c)add('camera',c.join('_'));
 return location.href.replace(/[?#].*/,'')+'#'+q.join('&')}

/* opens what the address asks for. A value that makes no sense is left out */
let opened=0;
async function openLink(){
 const q=new Map(location.hash.slice(1).split('&').map(p=>p.split('='))),mine=++opened,clocked=v=>{const t=/^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(v);return t?t[1]*3600+t[2]*60+ +(t[3]||0):NaN},num=(k,a,b)=>{const v=q.get(k);return/^\d+(\.\d+)?$/.test(v)&&+v>=a&&+v<=b?+v:undefined};
 if(q.get('live')=='1'&&!q.has('area'))return void connectLive(liveHome());
 if(!q.has('area')&&!q.has('day'))return;
 // the numbers of the sender, so both see the same amounts. They are not saved
 const [code,...p]=(q.get('prices')||'INR').split('_'),known=Object.hasOwn(CODES,code),sent=known&&p.length==2&&p.every(v=>/^\d+(\.\d+)?(e[+-]?\d+)?$/.test(v)&&+v<=1e7);costs.cur=known?CODES[code]:'₹';if(sent)costs.own[costs.cur]=p.map(Number);else delete costs.own[costs.cur];costs.sent=sent;for(const k in HOURS)costs[k]=num(k,0,8760)??HOURS[k];fields();washes.hours=num('washhours',0,1000)??WASH.hours;{const v=num('washcost',0,1e9);if(v===undefined)delete washes.own[costs.cur];else washes.own[costs.cur]=v}washes.sent=['washago','washhours','washcost'].some(k=>num(k,0,1e9)!==undefined);
 if(Object.hasOwn(EXAMPLES,q.get('day'))){const k=q.get('day');await(q.get('compare')=='1'?twoExamples(k):example(k));if(mine!=opened)return;if(rec?.made){setPlaying(false);setTime(rec.t0+(clocked(q.get('time'))||0))}}
 else{$('load').value=num('load',40,100)??$('load').defaultValue;S.load=$('load').value/100;$('air').value=num('air',0,45)??$('air').defaultValue;if(rec||S.drill||film||S.dirty||S.mode!='run'||S.sm!='run')useSource(null);else if(S.air!=$('air').value)setAir(+$('air').value);const f=q.get('fault'),shown=Object.keys(FILMS).find(k=>clocked(q.get(FILMS[k].link))>=0);if(shown)showFilm(shown,clocked(q.get(FILMS[shown].link)),false);else if(Object.hasOwn(FAULTS,f))$(FAULTS[f]).click();costUnit=q.get('unit')=='st'?'st':'gt'}
 const ago=num('washago',0,3650);washes.ago=ago===undefined?null:Math.round(ago);
 xrT=+(q.get('xray')=='1');opT=+(q.get('open')=='1');const area=q.get('area');pick(Object.hasOwn(PARTS,area)?area:'all');
 const c=(q.get('camera')||'').split('_').map(Number);if(c.length==5&&c.every(Number.isFinite))camView(c);
 setLight(['day','night'].includes(q.get('light'))?q.get('light'):'');
 if(film);else if(q.get('service')=='1'&&q.get('cost')!='1')showService(true);else{serviceOn=false;if(q.get('wash')=='1'&&q.get('cost')!='1'&&q.get('area')=='com')showWash(true);else{washOn=false;showCost(q.get('cost')=='1')}}
 if(q.get('live')=='1')connectLive(liveHome())}
addEventListener('hashchange',openLink);

{const note=$('link').firstElementChild,button=$('copy');let timer;const say=t=>{note.textContent=t;clearTimeout(timer);timer=setTimeout(()=>note.textContent='',5000)};
 $('light').onclick=()=>{const k=Object.keys(LIGHTS);setLight(k[(k.indexOf(lightBy)+1)%3]);say(LIGHTS[lightBy][1])};
 button.onclick=async()=>{
  if(rec?.live){if(live.url!=liveHome())return say('A link cannot hold the address of your sensors.')}
  else if(rec&&!rec.made)return say('A link cannot hold your file. It stays on this device.');
  const url=viewLink(),mine=/[&#](prices|off|stop|wash(ago|hours|cost))=/.test(url);
  try{await navigator.clipboard.writeText(url);say(`Link copied. It opens this view${mine?' with your numbers':''}${/&fault=|#fault=/.test(url)?' and starts the fault again':''}.${rec?.mine.length?' Your notes are not in it.':''}`)}
  catch{prompt('Copy this link:',url)}}}
