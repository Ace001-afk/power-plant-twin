/* ---------- controls ---------- */
document.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){costOn=false;pick(b.dataset.k)}});
$('xray').onclick=()=>{xrT=1-xrT;ui()};$('open').onclick=()=>{opT=1-opT;if(opT&&!['gt','st'].includes(area()))pick('gt');else ui()};
$('cost').onclick=()=>showCost(!costOn);
$('load').oninput=e=>{S.load=e.target.value/100;$('loadv').textContent=e.target.value+'%'};
$('tour').onclick=()=>{if(tour>=0){tour=-1;ui()}else{tour=0;tt=0;costOn=false;pick(TOUR[0],1)}};
$('fault').onclick=()=>{costUnit='gt';if(S.mode=='run'){S.mode='fault';S.f=0;log('Bearing 2 oil flow falling','a');pick('brg')}
 else if(S.mode=='fault'){S.mode='run';S.alarm=false;log('Bearing fault cleared','g')}
 else if(S.mode=='trip'){S.mode='start';log('Gas turbine restart begun','g')}ui()};
$('fault2').onclick=()=>{costUnit='st';if(S.sm=='run'){S.sm='fault';S.g=0;log('Cooling water pump failing','a');pick('st')}
 else if(S.sm=='fault'){S.sm='run';S.alarm2=false;log('Cooling flow restored','g')}
 else if(S.sm=='trip'){S.sm='start';S.alarm2=false;log('Steam turbine restart begun','g')}ui()};
$('alarm').lastElementChild.onclick=e=>$(e.target.dataset.f)?.click();
{const [a,b,c]=$('zoom').children;a.onclick=()=>zoom(.75);b.onclick=()=>zoom(1.33);c.onclick=()=>view(sel)}
const hotp=window.claude?.hot;hotp?.snapshot?.(()=>({load:S.load,xrT,opT,sel}));
const start=d=>{if(d?.load){S.load=d.load;$('load').value=d.load*100;xrT=d.xrT;opT=d.opT;sel=d.sel in PARTS?d.sel:'all'}
 try{buildScene();$('wait').remove()}catch(err){console.error(err);$('wait').textContent='This browser could not start 3D graphics. The readings still work.';$('pins').hidden=true}
 view(sel);ui();addEventListener('resize',ui);document.fonts?.ready.then(ui);let seen=true;const ioStage=new IntersectionObserver(e=>seen=e[0].isIntersecting);ioStage.observe($('stage'));
 let last=performance.now(),pa=0;
 const loop=t=>{const dt=clamp((t-last)/1000,0,.06);last=t;if(rec)replay(dt);else step(dt);
  if(tour>=0&&(tt+=dt)>7){tt=0;tour++;const k=TOUR[tour];if(tour==TOUR.length-1)tour=-1;pick(k,1)}
  if(!rec&&(ht+=dt)>1){ht=0;hist.push([S.mw,S.st]);hist.shift()}if((pa+=dt)>.2){pa=0;panels()}if(seen)go(dt);requestAnimationFrame(loop)};requestAnimationFrame(loop);openLink()};
hotp?.ready?hotp.ready(start):start(hotp?.data??{});
