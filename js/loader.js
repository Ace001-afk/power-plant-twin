/* ---------- loading screen ----------
   Runs before everything else: it fetches the models at once, while Three.js is still on its way, and shows how far they are. The plant stands there as lines, at its real place and size.
   Each area grows from the ground as its model arrives, so what is seen is what has been loaded. In the end the lines glide to the view of the 3D scene and give way to the real plant.
   loader.on: the page waits (js/main.js stands still). file(url): a model as bytes. part(k, f): area k is ready to the share f. leave(): opens the page. Nothing here needs Three.js */
const loader=(()=>{
 const root=document.getElementById('loader'),cv=root.querySelector('canvas'),g=cv.getContext('2d'),q=s=>root.querySelector(s),still=matchMedia('(prefers-reduced-motion:reduce)').matches,born=performance.now();
 const mix=(a,b,t)=>a+(b-a)*t,hold=(v,a,b)=>Math.min(b,Math.max(a,v)),soft=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 // key, file, name, bytes (only for the share of each model until the server has said how large it is)
 const LIST=[['gas','gas-supply','Gas supply',1434544],['gt','gas-turbine','Gas turbine',3076960],['hrsg','boiler','Boiler',2297232],['st','steam-turbine','Steam turbine',3136120],['cool','cooling-towers','Cooling towers',961068],['yard','switchyard','Switchyard',2002280],['water','water','Water',1955796],['ctl','control-room','Control room',1002180]];
 const areas=LIST.map(([k,file,name,size])=>({k,url:`models/${file}.glb`,name,size,got:0,f:0,v:0,at:0,p:[]}));

 /* ---------- lines of the plant, in the metres of the 3D scene: x along the shafts, y up, z to the front ---------- */
 let P;const seg=(...a)=>P.push(...a),
  path=(...p)=>{for(let i=1;i<p.length;i++)seg(...p[i-1],...p[i])},
  block=(a,b,c,d,e,f)=>{for(const y of [c,d])path([a,y,e],[b,y,e],[b,y,f],[a,y,f],[a,y,e]);for(const x of [a,b])for(const z of [e,f])seg(x,c,z,x,d,z)},
  // a turned body: rings along the axis and lines between them. l: [place on the axis, radius], u and w: the other two coordinates of its middle
  turned=(ax,l,u,w,n=24,m=8)=>{const at=(s,r,a)=>{const c=Math.cos(a)*r,d=Math.sin(a)*r;return ax=='x'?[s,u+c,w+d]:ax=='y'?[u+c,s,w+d]:[u+c,w+d,s]},T=Math.PI*2;
   for(const [s,r] of l)for(let i=0;i<n;i++)seg(...at(s,r,i/n*T),...at(s,r,(i+1)/n*T));for(let j=0;j<m;j++)path(...l.map(([s,r])=>at(s,r,j/m*T)))},
  hall=(a,b,e,f,h)=>{const n=Math.round((b-a)/5.5);for(let i=0;i<=n;i++){const x=mix(a,b,i/n);path([x,0,e],[x,h,e],[x,h,f],[x,0,f])}for(const z of [e,(e+f)/2,f])seg(a,h,z,b,h,z);for(const z of [e,f])seg(a,h*.55,z,b,h*.55,z)};
 const DRAW={
  gas(){for(const y of [.1,2.1])path([14.7,y,21.8],[39.5,y,21.8],[39.5,y,36.3],[14.7,y,36.3],[14.7,y,21.8]);turned('z',[[25.1,.9],[25.6,1.2],[31,1.2],[31.5,.9]],25.2,1.8,16,8);for(const z of [28.3,30.7])turned('y',[[.7,.5],[1.1,.7],[3.4,.7],[3.8,.4]],33.9,z,14,6);block(27.8,32.2,.2,3.4,22.4,25.4);
   for(const z of [28.3,30.7])path([38.8,1.2,z],[26.4,1.2,z]);for(const z of [27.8,29.5,31.2])path([24,1.2,z],[16,1.2,z]);seg(38.5,0,23.5,38.5,9.5,23.5);path([16,1.2,29.5],[15.2,1.2,29.5],[15.2,1.2,12],[2.8,1.2,12],[2.8,1.2,4])},
  gt(){block(-12,12.4,0,.45,-3.7,3.7);turned('x',[[-.4,2.1],[1.4,1.85],[3.2,1.6],[3.3,2.2],[4.6,2.2],[4.7,1.75],[6.7,2.3],[8.3,2.5],[10,2.75]],3,0,24,10);turned('x',[[-9.6,1.5],[-9.4,1.95],[-7.6,1.95],[-5.8,1.95],[-4,1.95],[-3.8,1.5]],3,0,24,10);turned('x',[[-12,.75],[-10.6,.75],[-10.4,.4],[-.4,.4]],3,0,12,4);
   block(-2.2,-.4,3,8.6,-2.2,2.2);block(-3,.4,7.2,10.4,-7.6,-3.2);block(-5.3,2.7,6.6,11.6,-12.8,-9.2);for(const x of [-4.8,2.2])for(const z of [-9.7,-12.3])seg(x,0,z,x,6.6,z);block(10,14.8,.2,8.6,-3.2,3.2);hall(-18,9.6,-8.4,9,13)},
  hrsg(){for(const y of [0,1])for(const z of [-1,1])seg(14.8,y?8.6:.6,z*3.1,18.5,y?17.5:.9,z*4.2);block(18.5,34.6,.9,17.5,-4.2,4.2);for(let x=20.5;x<34;x+=2)seg(x,.9,4.2,x,17.5,4.2);for(const y of [5.8,11.7,17.5])for(const z of [-5.9,5.9]){path([18.2,y,z],[35,y,z]);path([18.2,y+1.1,z],[35,y+1.1,z])}
   for(const [x,r] of [[22.9,1],[27.35,.8],[31.05,1.1]])turned('z',[[-4.7,r*.6],[-4.3,r],[0,r],[4.3,r],[4.7,r*.6]],x,19.8,16,6);turned('y',[0,4,9,13.5,18,22.5,27,31.5,36.2].map(y=>[y,2.4]),38.7,0,20,8);turned('y',[[26,3],[27,3]],38.7,0,16,8);block(34.6,36.4,3.4,13.4,-2,2)},
  st(){const Y=5.6,Z=-26;block(-17.2,13.5,2.9,3.4,-30,-22);for(let x=-15;x<=12;x+=4.5)for(const z of [-3.2,3.2])seg(x,0,Z+z,x,2.9,Z+z);turned('x',[[-5.2,1.4],[-4.4,2.7],[-2.7,3],[-1,3],[.7,3],[2.4,2.7],[3.2,1.4]],Y,Z,24,10);turned('x',[[4.4,1.1],[4.8,1.8],[7,1.8],[9.3,1.8],[9.7,1.1]],Y,Z,20,8);turned('x',[[-14.4,1.5],[-14.2,2],[-11.5,2],[-8.8,2],[-8.6,1.5]],Y,Z,24,10);turned('x',[[-16.8,.7],[-15.3,.7],[-15.1,.4],[11.6,.4]],Y,Z,12,4);
   block(-4.5,2.5,0,2.9,-29.6,-22.4);path([-1,Y+3,Z],[-1,Y+4,Z],[5.4,Y+4,Z],[5.4,Y+1.8,Z]);hall(-19,15,-33.5,-18.5,13)},
  cool(){for(const x of [22,54]){const z=-57,l=[3.4,8,13,18,23,28,32,36.4].map(y=>[y,7.6*Math.sqrt(1+((y-27)/21)**2*1.05)]);turned('y',l,x,z,36,24);turned('y',[[0,13.2],[.8,13.2]],x,z,36,12);for(let i=0;i<24;i++)for(const s of [-.5,.5]){const a=i/24*6.2832,b=(i+s)/24*6.2832;seg(x+Math.cos(a)*12.6,.8,z+Math.sin(a)*12.6,x+Math.cos(b)*l[0][1],3.4,z+Math.sin(b)*l[0][1])}}
   for(const x of [2.6,5.4])turned('y',[[.3,.8],[1.6,.8],[2,.45],[4,.45]],x,-48.6,12,4)},
  yard(){for(const z of [0,-26]){block(-25.6,-22.5,0,3.4,z-2.2,z+2.2);for(const o of [-1.25,0,1.25])seg(-24.4,3.4,z+o,-24.4,5.4,z+o)}
   for(const Z of [-2.5,-24.5]){for(const x of [-36.5,-55.5]){for(const z of [Z-5.8,Z+5.8]){path([x-.5,0,z],[x-.5,12.6,z]);path([x+.5,0,z],[x+.5,12.6,z]);for(let y=0;y<11;y+=2.2)path([x-.5,y,z],[x+.5,y+2.2,z])}for(const y of [9.2,11])seg(x,y,Z-5.8,x,y,Z+5.8)}
    for(const o of [-3.2,0,3.2]){for(const x of [-37.5,-39.5,-41.5,-43.5,-48.4,-50.4,-52.4,-54.4])seg(x,0,Z+o,x,4.9,Z+o);seg(-24.4,5.4,Z<-9?-26+o/3:o/3,-36.5,9,Z+o);seg(-36.5,9,Z+o,-37.5,4.9,Z+o);seg(-37.5,4.9,Z+o,-54.4,4.9,Z+o);path([-54.4,4.9,Z+o],[-55.5,9,Z+o],[-72,17,Z+o*1.6],[-112,17,Z+o*1.6])}
    for(const x of [-72,-112]){const w=[[0,2.6],[8,1.5],[16,.8],[23.4,.3]];for(let i=1;i<w.length;i++){const [a,r]=w[i-1],[b,s]=w[i];for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){seg(x+u*r,a,Z+v*r,x+u*s,b,Z+v*s);seg(x+u*r,a,Z+v*r,x-v*s,b,Z+u*s)}}for(const y of [17,20])path([x,y+1,Z-5.4],[x,y,Z],[x,y+1,Z+5.4],[x,y+1.6,Z],[x,y+1,Z-5.4])}}
   for(const x of [-47.2,-46,-44.8]){seg(x,6,-30,x,6,3);for(const z of [-29,-18,-9,2])seg(x,0,z,x,6,z)}block(-54.5,-49.5,.2,4.3,-17,-9.6)},
  water(){for(const x of [52,62]){turned('y',[[0,4],[1.2,4],[2.2,4]],x,4.5,28,12);path([x,2.3,4],[x+4,2.3,4]);path([x,2.3,5],[x+4,2.3,5])}for(const x of [52.6,58.2])turned('y',[[.2,2.4],[2.3,2.4],[4.5,2.4],[6.3,2.4],[6.9,.4]],x,-9,24,10);for(const x of [56,58.1,60.2,62.3])turned('y',[[.5,.4],[.9,.8],[2.6,.8],[3,.4]],x,-3.7,12,6);block(62.3,73.7,.1,4.8,-13.3,-6.5);seg(62.3,4.8,-9.9,73.7,4.8,-9.9);block(47.5,50.5,0,1.7,-5.3,-1.5);block(67.6,73.2,0,1.4,-19.9,-14.9);
   for(const y of [.2,1.2]){const at=a=>[65.8+Math.cos(a)*17.9+Math.sin(a*2)*.8,y,-24.9+Math.sin(a)*9.8];path(...Array.from({length:49},(_,i)=>at(i/48*6.2832)))}},
  ctl(){block(-15.6,1.6,0,4,22.4,29.4);block(-14.6,-1,4,7.5,22.4,32.2);block(-15.1,-.5,7.5,8.2,22.1,33.3);for(let x=-14.6;x<=-1;x+=1.7)seg(x,4,32.2,x,7.5,32.2);for(const x of [-14,-9.5,-5,-1.5])seg(x,0,31.6,x,4,31.6);block(4,9.6,.2,3,26.5,29.5);for(const [a,b] of [[-.5,-.5],[.5,-.5],[0,.6]])seg(-17.3+a,0,23.1+b,-17.3,15.8,23.1);for(const y of [5,10])seg(-17.6,y,23,-17,y,23.2);for(const z of [23,26.5,30,33.4])block(-25.9,-21.3,.2,1.5,z,z+1.9)}};
 for(const a of areas){P=a.p;DRAW[a.k]();a.top=0;for(let i=1;i<P.length;i+=3)a.top=Math.max(a.top,P[i])}
 // the ground: a grid that is lost in the distance, the fence and the roads
 const ground=[],site=[];P=ground;for(let i=-10;i<=10;i++){seg(i*16+6,0,-178,i*16+6,0,142);seg(-154,0,i*16-18,166,0,i*16-18)}P=site;path([-76,0,-80],[88,0,-80],[88,0,42],[-76,0,42],[-76,0,-80]);for(const z of [15,20,-42.5,-37.5])seg(-76,0,z,88,0,z);for(const x of [-33.5,-28.5,41.5,45.5,-62,-58])seg(x,0,-37.5,x,0,15);

 /* ---------- what has arrived ---------- */
 let engine=0,shown=0,over=0,gone=false,leaving=0,own=null,mark=null;
 const sum=f=>areas.reduce((s,a)=>s+f(a),0),share=()=>.05*engine+.95*sum(a=>a.f*a.size)/sum(a=>a.size);
 function part(k,f){const a=areas.find(a=>a.k==k);if(!a)return;a.f=Math.max(a.f,f);if(a.f>=1&&!a.at)a.at=performance.now()}
 async function fetched(url){
  const a=areas.find(a=>a.url==url),r=await fetch(url);if(!r.ok)throw Error(r.status);if(!a||!r.body||!/gltf|octet/i.test(r.headers.get('content-type')||'gltf'))return r.arrayBuffer();
  if(!r.headers.get('content-encoding'))a.size=+r.headers.get('content-length')||a.size;const list=[],get=r.body.getReader();let n=0;
  for(;;){const {done,value}=await get.read();if(done)break;list.push(value);n+=value.length;a.got=Math.max(a.got,n);a.size=Math.max(a.size,n);part(a.k,.94*n/a.size)}
  const all=new Uint8Array(n);n=0;for(const v of list){all.set(v,n);n+=v.length}return all.buffer}
 const early=new Map(areas.map(a=>{const p=fetched(a.url);p.catch(()=>{});return[a.url,p]}));
 const file=url=>{const p=early.get(url)||fetched(url);early.delete(url);return p};

 /* ---------- drawing ---------- */
 let W=0,H=0,D=1;const fitTo=()=>{const w=innerWidth,h=innerHeight;D=Math.min(devicePixelRatio||1,1.75);if(W!=w||H!=h){W=w;H=h;cv.width=w*D;cv.height=h*D}};
 /* camera: middle of the view, distance, turn, tilt, middle of the picture and scale in pixels. The same way of looking as in js/scene.js */
 function idle(t){
  const wide=W/H>1.1,s=Math.min(H,W*1.6)/2/Math.tan(.31416),span=wide?Math.max(185,120*W/H):156; // span: metres that fit into the width
  return{t:[6,3,-18],r:span*s/W,th:still?.5:.5+Math.sin(t*.25+.9)*.4,ph:wide?1.04:.98,x:W/2,y:H*(wide?.43:.37),s}}
 let eye=null,fine=1;const look=c=>{fine=hold(c.s/c.r/6,.55,1); // thinner lines on a small picture
  const {t,r,th,ph}=c,sp=Math.sin(ph),d=[sp*Math.sin(th),Math.cos(ph),sp*Math.cos(th)],p=[t[0]+r*d[0],Math.max(.6,t[1]+r*d[1]),t[2]+r*d[2]],f=[p[0]-t[0],p[1]-t[1],p[2]-t[2]],l=Math.hypot(...f),n=f.map(v=>v/l),u=Math.hypot(n[0],n[2]),X=[n[2]/u,0,-n[0]/u];
  eye={p,X,Y:[n[1]*X[2],n[2]*X[0]-n[0]*X[2],-n[1]*X[0]],n,c}};
 const NEAR=1,A=[0,0,0],B=[0,0,0],see=(x,y,z,o)=>{const {p,X,Y,n}=eye;x-=p[0];y-=p[1];z-=p[2];o[0]=x*X[0]+y*X[1]+z*X[2];o[1]=x*Y[0]+y*Y[1]+z*Y[2];o[2]=-(x*n[0]+y*n[1]+z*n[2])};
 const line=(x,y,z,a,b,c)=>{see(x,y,z,A);see(a,b,c,B);if(A[2]<NEAR&&B[2]<NEAR)return;if(A[2]<NEAR||B[2]<NEAR){const [i,o]=A[2]<NEAR?[A,B]:[B,A],k=(NEAR-i[2])/(o[2]-i[2]);i[0]=mix(i[0],o[0],k);i[1]=mix(i[1],o[1],k);i[2]=NEAR}
  const {x:cx,y:cy,s}=eye.c;g.moveTo(cx+A[0]/A[2]*s,cy-A[1]/A[2]*s);g.lineTo(cx+B[0]/B[2]*s,cy-B[1]/B[2]*s)};
 /* lines between the heights a and b */
 const lines=(p,a=-9,b=1e9)=>{g.beginPath();for(let i=0;i<p.length;i+=6){let y=p[i+1],w=p[i+4];if(y!=w&&y<=a&&w<=a||y>=b&&w>=b||y==w&&y<a)continue;let x=p[i],z=p[i+2],u=p[i+3],v=p[i+5];
   if(Math.min(y,w)<a||Math.max(y,w)>b){const at=h=>(h-y)/(w-y),lo=hold(Math.min(at(a),at(b)),0,1),hi=hold(Math.max(at(a),at(b)),0,1),[x0,y0,z0]=[x,y,z];x=mix(x0,u,lo);z=mix(z0,v,lo);const e=[mix(x0,u,hi),mix(y0,w,hi),mix(z0,v,hi)];y=mix(y0,w,lo);[u,w,v]=e}
   line(x,y,z,u,w,v)}g.stroke()};
 const ink=(c,a,w=1)=>{g.strokeStyle=c;g.globalAlpha=a;g.lineWidth=w*fine};
 function draw(now){
  fitTo();const t=(now-born)/1000,dt=still?1:.12;let c=idle(t),lit=1,sky=1;
  if(leaving){const k=soft((now-leaving)/1150),to=own?.();if(to){const th=c.th+((to.th-c.th+Math.PI)%6.28318+6.28318)%6.28318-Math.PI,m=n=>mix(c[n],to[n],k);c={t:c.t.map((v,i)=>mix(v,to.t[i],k)),r:m('r'),th:mix(c.th,th,k),ph:m('ph'),x:m('x'),y:m('y'),s:m('s')}}
   sky=1-soft((now-leaving-560)/640);lit=1-soft((now-leaving-900)/560)}
  look(c);g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);
  g.globalAlpha=sky;g.fillStyle='#070a0e';g.fillRect(0,0,W,H);if(sky>.02){const s=g.createRadialGradient(c.x,c.y+H*.05,0,c.x,c.y+H*.05,Math.max(W,H)*.62);s.addColorStop(0,'#16202a');s.addColorStop(.55,'#0c1218');s.addColorStop(1,'#070a0e');g.fillStyle=s;g.fillRect(0,0,W,H)}
  ink('#5d7386',.2*sky);lines(ground);ink('#7d93a5',.3*lit);lines(site);
  let best=null;for(const a of areas){
   a.v=a.f>=1&&a.v>.995?1:mix(a.v,a.f,dt);const top=a.top,h=a.v*top+.02,since=a.at&&a.v>=1?(a.done??=now,now-a.done):0,flash=a.v>=1?Math.exp(-since/420):0;
   if(a.v<1){ink('#6f8596',.22*lit);lines(a.p,h);ink('#dbe7ef',.78*lit);lines(a.p,-9,h)}else{ink('#dbe7ef',(.55+.45*flash)*lit,1+flash*.8);lines(a.p);if(flash>.03){ink('#41d9b5',flash*.8*lit,1.6);lines(a.p)}}
   if(a.v<1&&a.v>.004&&!leaving){ink('#f2a93b',.95,1.8);lines(a.p,h-top*.05-.25,h)} // the edge that grows
   if(a.v<1&&a.f>0&&(!best||a.v>best.v))best=a}
  if(!leaving)frame(best,now);g.globalAlpha=1}
 /* four corners around the area that arrives next, with its name */
 function frame(a,now){
  if(a){let l=1e9,r=-1e9,u=1e9,d=-1e9;const {x:cx,y:cy,s}=eye.c;for(let i=0;i<a.p.length;i+=3){if(a.p[i]<-62)continue;see(a.p[i],a.p[i+1],a.p[i+2],A);const X=cx+A[0]/A[2]*s,Y=cy-A[1]/A[2]*s;l=Math.min(l,X);r=Math.max(r,X);u=Math.min(u,Y);d=Math.max(d,Y)}
   const to=[hold(l-14,12,W-60),hold(u-14,58,H),hold(r+14,60,W-12),Math.min(d+14,H*.86)];if(!mark||!mark.b)mark={a,b:to,o:0};else mark.b=mark.b.map((v,i)=>mix(v,to[i],still?1:.1));mark.a=a}
  if(!mark)return;mark.o=mix(mark.o,a?1:0,still?1:.12);const [l,u,r,d]=mark.b,k=Math.min(22,(r-l)/3);ink('#f2a93b',mark.o,2/fine);g.beginPath();for(const [x,y,sx,sy] of [[l,u,1,1],[r,u,-1,1],[r,d,-1,-1],[l,d,1,-1]]){g.moveTo(x+sx*k,y);g.lineTo(x,y);g.lineTo(x,y+sy*k)}g.stroke();
  const text=`${mark.a.name}  ${Math.round(mark.a.v*100)}%`;g.font='500 16px "Saira Semi Condensed","Arial Narrow",sans-serif';const w=g.measureText(text).width,x=hold(l,12,W-w-24);g.globalAlpha=mark.o*.92;g.fillStyle='#0b0f14';g.fillRect(x-6,u-31,w+12,24);g.globalAlpha=mark.o;g.fillStyle='#ffd9a0';g.fillText(text,x,u-14)}

 /* ---------- words: the share, the amount, a mark for every area ---------- */
 const num=q('b'),said=q('.said'),bar=q('[role]'),marks=q('ol');marks.innerHTML=areas.map(a=>`<li><i></i><span>${a.name}</span></li>`).join('');
 let ticks=0;function words(){
  const s=share();shown=s>=1?1:mix(shown,s,still?1:.3);const n=Math.floor(shown*100+.001),mb=v=>(v/1048576).toFixed(1);num.textContent=n;bar.setAttribute('aria-valuenow',n);
  said.textContent=s>=1?'Starting the plant':!sum(a=>a.got)?'Connecting':areas.every(a=>a.got>=a.size||a.at)?'Putting the models in place':`${mb(sum(a=>a.got))} of ${mb(sum(a=>a.size))} MB`;
  areas.forEach((a,i)=>{const e=marks.children[i];e.style.setProperty('--w',a.f);e.classList.toggle('in',a.f>=1)});
  if(++ticks>40&&s<.9)q('.early').hidden=false}
 const timer=setInterval(words,100);words();
 const turn=now=>{if(gone)return;draw(now);requestAnimationFrame(turn)};fitTo();draw(performance.now());requestAnimationFrame(turn);

 /* ---------- the way out ----------
    before(): draws the scene once, so that the first picture is ready. camera(): the view of the scene. Timers and not frames, so a page in the background opens too */
 function leave(before,camera){
  if(over++)return;const end=()=>{gone=true;api.on=false;clearInterval(timer);root.remove()};
  setTimeout(()=>{try{before?.()}catch(e){console.error(e)}
   own=camera;leaving=performance.now();api.on=false;clearInterval(timer);root.classList.add('out');const app=document.getElementById('app');app.inert=false;app.classList.remove('wait');if(!still)app.classList.add('come');setTimeout(()=>app.classList.remove('come'),1900);setTimeout(end,still||!camera?250:1500)},60)}
 const api={on:true,file,part,leave,start(){engine=1},share};
 // a script that could not be loaded must not leave the visitor here
 addEventListener('load',()=>setTimeout(()=>{if(!engine)leave()},6000));
 return api})();
