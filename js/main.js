/* ---------- controls ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){costOn=washOn=false;pick(b.dataset.k)}const a=e.target.closest('[data-act]');if(a)act(a.dataset.act)});
$('xray').onclick=()=>{xrT=1-xrT;ui()};$('open').onclick=()=>{opT=1-opT;if(opT&&!['gt','st'].includes(area()))pick('gt');else ui()};
$('cost').onclick=()=>showCost(!costOn);$('service').onclick=()=>showService(!serviceOn);
$('load').oninput=e=>{S.load=e.target.value/100;$('loadv').textContent=e.target.value+'%';fillBars()};
$('air').oninput=e=>{setAir(+e.target.value);$('airv').textContent=e.target.value+' °C';panels()};
$('air').onchange=()=>log(`Air ${Math.round(S.air)} °C: up to ${fmt(most())} MW`,'');
/* training: every reading of every part is noted while the plant is normal, the panels show it beside the reading */
const train=()=>{startDrill();for(const k in PARTS)usual[k]=PARTS[k].r().map(r=>r[1]);built='';flat();$('log').replaceChildren();log('Training started','');costOn=serviceOn=washOn=false;pick('all')};
$('train').onclick=()=>{if(S.drill)useSource(null);else{if(rec||live)useSource(null);train()}};
const onward=()=>{if(film)useSource(null);else if(drill.points.length==PACE.length)train();else{nextDrill();flat();ui()}};
/* fast motion: the button opens a menu with the films (js/films.js), while one is shown it ends it */
function showFilms(v){$('films').hidden=!v;$('film').setAttribute('aria-expanded',v)}
$('film').onclick=()=>{if(film)useSource(null);else showFilms($('films').hidden)};
$('films').onclick=e=>{const b=e.target.closest('[data-film]');if(b)showFilm(b.dataset.film)};
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&!$('films').hidden){showFilms(false);$('film').focus()}});
$('tour').onclick=()=>{if(tour>=0){tour=-1;ui()}else{tour=0;tt=0;costOn=serviceOn=washOn=false;pick(TOUR[0],1)}};
$('fault').onclick=()=>{costUnit='gt';if(S.mode=='run'){S.mode='fault';S.f=0;log('Bearing 2 oil flow falling','a');follow('brg')}
 else if(S.mode=='fault'){S.mode='run';S.alarm=false;log('Bearing fault cleared','g')}
 else if(S.mode=='trip'){S.mode='start';log('Gas turbine restart begun','g')}ui()};
$('fault2').onclick=()=>{costUnit='st';if(S.sm=='run'){S.sm='fault';S.g=0;log('Cooling water pump failing','a');follow('st')}
 else if(S.sm=='fault'){S.sm='run';S.alarm2=false;log('Cooling flow restored','g')}
 else if(S.sm=='trip'){S.sm='start';S.alarm2=false;log('Steam turbine restart begun','g')}ui()};
/* a slow loss (js/expected.js): in the simulation it takes half a minute, no limit is ever passed */
$('fault3').onclick=()=>{S.dirty=!S.dirty;if(S.dirty){log('Compressor getting dirty','s');pick('com')}else{S.dirt=0;S.slow=null;clearDrift();log('Compressor washed','g')}ui()};
$('alarm').lastElementChild.onclick=e=>{const f=e.target.dataset.f;if(f=='go')onward();else if(f=='wash')showWash(true);else $(f)?.click()};
{const [a,b,c]=$('zoom').children;a.onclick=()=>zoom(.75);b.onclick=()=>zoom(1.33);c.onclick=()=>view(sel)}
const hotp=window.claude?.hot;hotp?.snapshot?.(()=>({load:S.load,xrT,opT,sel}));
const start=d=>{if(d?.load){S.load=d.load;$('load').value=d.load*100;xrT=d.xrT;opT=d.opT;sel=d.sel in PARTS?d.sel:'all'}
 // the page waits behind the loading screen (js/loader.js) until the models are in, or until the visitor does not want to wait
 loader.start();let built3d=true;const enter=()=>loader.leave(()=>{if(built3d)for(let i=0;i<3;i++)go(3)},built3d?camNow:null);
 try{buildScene();$('wait').remove()}catch(err){console.error(err);built3d=false;$('wait').textContent='This browser could not start 3D graphics. The readings still work.';$('pins').hidden=true}
 if(built3d){modelsIn.then(enter);$('skip').onclick=enter}else enter();
 view(sel);ui();addEventListener('resize',ui);document.fonts?.ready.then(ui);let seen=true;const ioStage=new IntersectionObserver(e=>seen=e[0].isIntersecting);ioStage.observe($('stage'));
 let last=performance.now(),pa=0;
 const loop=t=>{const dt=clamp((t-last)/1000,0,.06);last=t;if(loader.on)return requestAnimationFrame(loop);if(rec)replay(dt);else if(film)filmStep(dt);else step(dt);
  if(tour>=0&&(tt+=dt)>7){tt=0;tour++;const k=TOUR[tour];if(tour==TOUR.length-1)tour=-1;pick(k,1)}
  if(!rec&&!film&&(ht+=dt)>1){ht=0;hist.push([S.mw,S.st]);hist.shift()}if((pa+=dt)>.2){pa=0;panels()}if(seen)go(dt);requestAnimationFrame(loop)};requestAnimationFrame(loop);openLink()};
hotp?.ready?hotp.ready(start):start(hotp?.data??{});
