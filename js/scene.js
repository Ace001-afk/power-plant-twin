/* ---------- 3D ---------- */
let go=()=>{},view=()=>{},zoom=()=>{},camView=()=>{},fitView=()=>{},camNow=()=>null,modelsIn=Promise.resolve(); // camNow: the view for the loading screen, modelsIn: every model is in its place or missing
function pick(k,keep){if(!keep)tour=-1;if(k!='com')washOn=false;sel=k;shownTab='details';view(k);ui()}
const buildScene=()=>{
const T=THREE,cv=$('c'),R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
R.setPixelRatio(Math.min(devicePixelRatio,1.75));R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.32;
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
const sc=new T.Scene();sc.fog=new T.Fog('#111419',150,420);
const cam=new T.PerspectiveCamera(36,1,.4,700);
// lights reflected in the metal. By day white strips as in a studio, after dark warm lamps low around the plant. Each: x, y, z, width, height, strength
const around=(back,r,g,b,strips)=>{const e=new T.Scene();e.background=new T.Color(back);
 for(const [x,y,z,w,h,i] of strips){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i*r,i*g,i*b),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)}
 return new T.PMREMGenerator(R).fromScene(e,.03).texture};
const dayEnv=around('#14181d',1,1,1.06,[[0,12,0,26,3,9],[-14,5,9,3,9,4],[14,4,9,4,8,3],[0,6,-14,22,2,5]]),nightEnv=around('#0a0f18',1,.72,.42,[[-12,3,10,7,2.6,7],[12,3,10,7,2.6,7],[-14,3,-8,6,2.4,5],[14,3,-8,6,2.4,5],[0,14,0,7,2,4]]);sc.environment=dayEnv;
const hemi=new T.HemisphereLight('#aebccb','#15181c',.7);sc.add(hemi);
const key=new T.DirectionalLight('#fff3e2',2.6);key.position.set(9,20,13);sc.add(key.target);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-17,right:17,top:15,bottom:-13,near:1,far:260});key.shadow.bias=-.0006;key.shadow.normalBias=.04;sc.add(key);
const std=(c,m=.85,r=.42)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const M={steel:std('#8d97a2'),dark:std('#2b3037',.6,.6),mid:std('#4b535d',.75,.5),shaft:std('#cfd6dc',1,.22),block:std('#262b32',.45,.7),conc:std('#1d2126',.1,.9)};
const lineM=new T.LineBasicMaterial({color:'#8d9aa8',transparent:true,opacity:.28});
const add=(g,m,x=0,y=0,z=0,p=sc,edge)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);if(edge)o.add(new T.LineSegments(new T.EdgesGeometry(g,30),lineM));return o};
// static parts are collected and drawn in a few instanced batches, which keeps phones fast
const UG={b:new T.BoxGeometry(1,1,1),c:new T.CylinderGeometry(1,1,1,28)},bins=new Map(),lns={'':[]},q0=new T.Quaternion(),mx=new T.Matrix4();
let tag=''; // parts that a Blender model can replace are batched on their own, see tagged()
const tagged=(k,f)=>{tag=k;lns[k]||=[];f();tag=''};
const put=(g,m,p,s,q=q0)=>{const id=tag+g+m.uuid;if(!bins.has(id))bins.set(id,[UG[g],m,[],tag]);bins.get(id)[2].push(new T.Matrix4().compose(new T.Vector3(...p),q,new T.Vector3(...s)))};
const seg=(...a)=>lns[tag].push(...a);
const box=(w,h,d,x,y,z,m=M.block,edge=true)=>{put('b',m,[x,y+h/2,z],[w,h,d]);if(!edge)return;const X=[x-w/2,x+w/2],Y=[y,y+h],Z=[z-d/2,z+d/2];
 for(const i of [0,1])for(const j of [0,1]){seg(X[0],Y[i],Z[j],X[1],Y[i],Z[j]);seg(X[i],Y[0],Z[j],X[i],Y[1],Z[j]);seg(X[i],Y[j],Z[0],X[i],Y[j],Z[1])}};
const cyl=(r,h,x,y,z,m=M.steel)=>put('c',m,[x,y+h/2,z],[r,h,r]);
const qx=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2),qz=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
const lie=(r,l,x,y,z,ax,m=M.steel)=>put('c',m,[x,y,z],[r,l,r],ax=='x'?qx:qz);
const up=new T.Vector3(0,1,0);
const beam=(a,b,w,m=M.mid)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),l=d.length();put('b',m,A.add(B).multiplyScalar(.5).toArray(),[w,l,w],new T.Quaternion().setFromUnitVectors(up,d.normalize()))};
const cylX=(a,b,l,seg=48,open=false)=>new T.CylinderGeometry(b,a,l,seg,1,open).rotateZ(-Math.PI/2);
const AX=3;
// floor
{const k=document.createElement('canvas');k.width=k.height=256;const g=k.getContext('2d');g.fillStyle='#14171b';g.fillRect(0,0,256,256);g.strokeStyle='#2c333b';g.lineWidth=2;g.strokeRect(0,0,256,256);g.fillStyle='#4a5560';for(const [x,y] of [[0,0],[250,0],[0,250],[250,250]])g.fillRect(x,y,6,6);
 const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(175,175);t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;
 const f=add(new T.PlaneGeometry(700,700).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:t,metalness:.35,roughness:.6}));f.castShadow=false}
box(24.5,.45,7.4,.4,0,0,M.conc);
const glowLine=(c,o=1)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o});
for(const z of [-3.9,3.9]){const o=add(new T.BoxGeometry(24.9,.03,.06),glowLine(z>0?C.amber:'#dfe8ef',.8),.4,.02,z);o.castShadow=false}

let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const lamps=[],ghosts=[];
{ // land outside the fence: low dark blocks that fade into the haze
 for(let x=-190;x<=200;x+=9)for(let z=-190;z<=120;z+=9){if(x>-82&&x<94&&z>-86&&z<48||x<-60&&z>-34&&z<8||rnd()<.35)continue;const w=3+rnd()*4.5,d=3+rnd()*4.5,h=1+rnd()*rnd()*(z<-60?12:6);box(w,h,d,x+rnd()*3,0,z+rnd()*3,M.block,rnd()<.4);if(rnd()<.6)box(w*.55,.5,d*.55,x+rnd()*2,h,z+rnd()*2,M.dark,false)}
 const F=[[-76,-80],[88,-80],[88,42],[-76,42]];F.forEach(([x,z],i)=>{const [a,b]=F[(i+1)%4];for(const y of [.1,1.2,2.2])seg(x,y,z,a,y,b);const n=Math.round(Math.hypot(a-x,b-z)/4);for(let j=0;j<n;j++){const X=lerp(x,a,j/n),Z=lerp(z,b,j/n);seg(X,0,Z,X,2.4,Z)}});
}
const road=std('#23282e',.2,.85),edgeL=glowLine(C.amber,.75);
const flat=(w,d,x,z,y,m)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),m);o.position.set(x,y,z);o.receiveShadow=true;sc.add(o);return o};
for(const [x,z,w,d] of [[6,17.5,164,5],[6,-40,164,5],[-31,-11,5,52],[43.5,-11,4,52],[-60,-11,4,52]]){flat(w,d,x,z,.03+(w>d?.01:0),road);
 for(const s of [-1,1]){w>d?flat(w,.14,x,z+s*(d/2-.3),.07,edgeL):flat(.14,d,x+s*(w/2-.3),z,.07,edgeL)}
 const L=Math.max(w,d);for(let i=-L/2+4;i<L/2;i+=11){const X=w>d?x+i:x+w/2+.7,Z=w>d?z-d/2-.7:z+i;cyl(.07,4.6,X,0,Z,M.mid);lamps.push(X,4.7,Z)}}
// glass halls: solid frame, see-through skin that clears when you go inside
const skin=(keys,base)=>{const m=new T.MeshStandardMaterial({color:'#3d4650',emissive:'#ffc98a',emissiveIntensity:0,metalness:.6,roughness:.35,transparent:true,opacity:base,depthWrite:false});ghosts.push({m,keys,base,v:base});return m};
const hall=(x0,x1,z0,z1,h,m,keys)=>{const mF=std('#59636e',.7,.5);mF.transparent=true;ghosts.push({m:mF,keys,base:1,v:1,on:.16,x:.4});const w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;put('b',m,[cx,h/2,cz],[w,h,d]);
 const n=Math.round(w/5.5);for(let i=0;i<=n;i++){const x=lerp(x0,x1,i/n);for(const z of [z0,z1])box(.32,h,.32,x,0,z,mF);box(.22,.5,d,x,h,cz,mF)}
 for(const z of [z0,z1]){box(w,.4,.36,cx,h,z,mF);box(w,.18,.2,cx,h*.55,z,mF,false)}box(w,.3,.3,cx,h+.3,cz,mF,false);
 for(const z of [z0+.7,z1-.7])box(w,.35,.3,cx,h-2,z,mF,false);box(1,.9,d-1.4,x0+w*.78,h-1.7,cz,mF)};
const sA=skin(['gt','st'],.34),sB=skin(['st'],.34);
hall(-18,9.6,-8.4,9,13,sA,['gt','st']);hall(-19,15,-33.5,-18.5,13,sB,['st']);
// air filter house behind the gas turbine hall
box(8,5,3.6,-1.3,6.6,-11,M.mid);for(let i=0;i<8;i++)box(8.1,.09,3.7,-1.3,6.9+i*.58,-11,M.dark,false);for(const x of [-4.8,2.2])for(const z of [-9.7,-12.3])box(.35,6.6,.35,x,0,z,M.mid);
// placeholder shapes, grouped by part so a Blender model can replace them (see useModel). Keys of the steam turbine start with st, of the boiler with hr, of the cooling towers with ct, of the switchyard with yd, of the gas supply with gs, of the water area with wt, of the control building with rm
const ph={exhaust:[],frame:[]},part=(k,p)=>{const g=new T.Group();p.add(g);(ph[k]||=[]).push(g);return g};
// ---- heat recovery boiler and stack
const hot2=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);
const mH=std('#6d7782',.75,.42);mH.transparent=true;
const hrWall={m:mH,keys:['hrsg'],base:1,v:1,on:.3,x:.05},tubeM=[],CX=38.7;ghosts.push(hrWall); // tubeM glows with the heat, CX is the stack
// a wall that fades when its area is selected: w = the wall in ghosts, front = its meshes, inside = [mesh] drawn only while it is open
const cut=w=>({w,front:[],inside:[],open:false}),hrCut=cut(hrWall);
{const w=[[14.8,.6,8.6,3.1],[18.5,.9,17.5,4.2]],v=[];const c=(i,s,t)=>[w[i][0],t?w[i][2]:w[i][1],s*w[i][3]];
 const Q=(a,b,c,d)=>v.push(...a,...b,...c,...a,...c,...d);Q(c(0,1,0),c(1,1,0),c(1,1,1),c(0,1,1));Q(c(1,-1,0),c(0,-1,0),c(0,-1,1),c(1,-1,1));Q(c(0,1,1),c(1,1,1),c(1,-1,1),c(0,-1,1));
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();const m=mH;m.side=2;add(g,m,0,0,0,part('hrDucts',sc))}
tagged('hrDucts',()=>box(2.8,10,3,36,3.4,0,M.mid));
tagged('hrCasing',()=>box(16.1,16.6,8.4,26.55,.9,0,mH));
tagged('hrFrame',()=>{for(let i=0;i<=5;i++){const x=18.6+i*3.18;for(const z of [-4.5,4.5])box(.36,18.2,.36,x,0,z,M.mid);box(.3,.3,9.3,x,17.7,0,M.mid,false)}
 for(const y of [5.8,11.7,17.5])for(const z of [-5.3,5.3]){box(16.8,.12,1.2,26.6,y,z,M.dark);for(const q of [.55,1.1])seg(18.2,y+q,z+Math.sign(z)*.6,35,y+q,z+Math.sign(z)*.6);for(let x=18.2;x<=35.1;x+=1.68)seg(x,y,z+Math.sign(z)*.6,x,y+1.1,z+Math.sign(z)*.6)}});
tagged('hrDrums',()=>{for(const [x,r] of [[22.9,.95],[27.35,.75],[31.05,1.05]]){lie(r,9,x,19.8,0,'z',M.steel);for(const z of [-2,2])cyl(.16,2,x,17.5,z,M.steel)}});
tagged('hrPipes',()=>{for(const [x,r] of [[19.4,.3],[20.5,.25]]){lie(r,6.8,x,18.62,0,'z',M.steel);cyl(r,.7,x,18.5,0,M.steel);for(const z of [-2.5,2.5])cyl(.1,1.2,x,17.4,z,M.steel)}for(const x of [33.1,34.1])lie(.24,1.3,x,1,-4.8,'z',M.steel)});
{const X=[19.5,20.5,22.1,22.9,23.7,25,25.8,26.9,27.8,29.3,30.6,31.6,32.7,33.5],m=new T.MeshBasicMaterial({toneMapped:false}),im=new T.InstancedMesh(new T.CylinderGeometry(.085,.085,15.4,6),m,X.length*20);let k=0;for(const x of X)for(let i=0;i<20;i++){im.setMatrixAt(k,mx.makeTranslation(x,9.1,-3.7+i*.39));im.setColorAt(k++,x<26.5?hot2('#ff5a1a','#c2478f',(x-19.5)/7):hot2('#a04bb0','#2f8fe0',(x-26.5)/7))}part('hrTubes',sc).add(im);tubeM.push(m)}
tagged('hrStack',()=>{cyl(1.9,36.2,CX,0,0,M.steel);for(const y of [9,18,27,35.5])cyl(2.1,.35,CX,y,0,M.dark);cyl(3,.15,CX,26,0,M.dark)});
// ---- steam turbine train
const SY=5.6,SZ=-26;
box(30.7,.5,8,-1.85,2.9,SZ,M.conc);for(let x=-15;x<=12;x+=4.5)if(x!=-1.5)for(const z of [-3.2,3.2])box(.7,2.9,.7,x,0,SZ+z,M.conc);
tagged('stCondenser',()=>{box(7,2.8,6.6,-1,.1,SZ,M.mid);for(const z of [-3.5,3.5])for(const x of [-3,1])lie(.55,.8,x,1.4,SZ+z,'z',M.steel)});
// supports
tagged('frame',()=>{for(const x of [-8.6,-4.9,.6,2.9,5.6,8.4])for(const z of [-1.1,1.1])box(.5,x<-3?1:1.35,.6,x,.45,z,M.mid)});
// halves of a lathe body along X
const xrayU={k:{value:0}};
const xrayMat=c=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:2,uniforms:{k:xrayU.k,c:{value:new T.Color(c)}},
 vertexShader:'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
 fragmentShader:'varying vec3 n,v;uniform vec3 c;uniform float k;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(c*(f*.85+.035)*k,1.);}'});
const XB=xrayMat('#79c7ff'),XA=xrayMat('#ffb65c'),XT=xrayMat('#58e8c8');
const solids=[],outlines=[],inner=[],small=[],lids=new T.Group(),base=new T.Group();sc.add(lids,base);lids.position.y=base.position.y=AX;
const caseMat=c=>{const m=std(c);m.side=2;solids.push(m);return m};
const mA=caseMat('#8b95a0'),mB=caseMat('#a3885d'),mC=caseMat('#737d88'),mG=caseMat('#59636e');
const upG=part('upper',lids),loG=part('lower',base),canU=part('cans',lids),canL=part('cans',base),genU=part('gen',lids),genL=part('gen',base);
const body=(pts,m,x,L=upG,B=loG,seg=40)=>[[Math.PI,L],[0,B]].forEach(([s,g])=>{const geo=new T.LatheGeometry(pts.map(([X,r])=>new T.Vector2(r,X)),seg,s,Math.PI).rotateZ(-Math.PI/2);add(geo,m,0,0,0,g);const q=new T.Mesh(geo,x);outlines.push(q);g.add(q)});
const ribs=(a,b,n,r)=>{const o=[];for(let i=0;i<n;i++){const x=lerp(a,b,i/(n-1)),q=r(x);o.push([x-.05,q],[x-.05,q+.12],[x+.05,q+.12],[x+.05,q])}return o};
// tips and hubs of the gas path
const tip=x=>x<3.2?lerp(1.8,1.3,clamp((x+.2)/3.4,0,1)):x<4.6?1.35:lerp(1.42,2.05,clamp((x-4.6)/2,0,1));
const hub=x=>x<3.2?lerp(.85,1.1,clamp((x+.2)/3.4,0,1)):x<4.6?1:x<6.6?1.02:lerp(1,.55,clamp((x-6.6)/3,0,1));
body([[-.4,2.1],[-.2,2.1],[-.2,1.95],...ribs(.05,3,6,x=>tip(x)+.14),[3.2,1.46]],mA,XB);
body([[3.2,1.46],[3.2,2.05],[3.35,2.05],[3.5,1.92],[4.35,1.92],[4.5,2.05],[4.65,2.05],[4.65,1.62]],mB,XA);
body([[4.65,1.62],...ribs(4.9,6.4,4,x=>tip(x)+.16),[6.6,2.25],[6.6,2.42],[6.75,2.42],[6.75,2.2]],mC,XA);
body([[6.75,2.2],[8.2,2.45],[8.2,2.6],[8.35,2.6],[8.35,2.47],[10,2.75]],mC,XB);
body([[-9.35,.5],[-9.35,1.75],[-9.2,1.9],...ribs(-9,-4.4,9,()=>1.9),[-4.2,1.9],[-4.05,1.75],[-4.05,.5]],mG,XT,genU,genL);
// split-line flanges with bolts
for(const [a,b,r] of [[-.2,3.2,1.9],[4.7,6.6,2]])for(const z of [-1,1]){add(new T.BoxGeometry(b-a,.12,.2),mA,(a+b)/2,.06,z*r,upG);add(new T.BoxGeometry(b-a,.12,.2),mA,(a+b)/2,-.06,z*r,loG)}
// combustor cans and fuel ring
const canG=new T.CylinderGeometry(.26,.3,1.25,20),capG=new T.CylinderGeometry(.33,.33,.12,20),fuelM=glowLine(C.amber);
for(let i=0;i<14;i++){const a=(i+.5)/14*Math.PI*2,g=Math.sin(a)>0?canU:canL,h=new T.Group();h.rotation.x=a-Math.PI/2;
 const q=new T.Group();q.position.set(3.55,2.2,0);q.rotation.z=.85;add(canG,mB,0,0,0,q);{const o=new T.Mesh(canG,XA);outlines.push(o);q.add(o)}add(capG,mA,0,.62,0,q);add(new T.CylinderGeometry(.05,.05,.4,8),M.shaft,0,.85,0,q);h.add(q);g.add(h)}
for(const [s,g] of [[0,canU],[Math.PI,canL]]){const o=add(new T.TorusGeometry(2.88,.065,10,48,Math.PI).rotateY(Math.PI/2),M.shaft,2.75,0,0,g);if(s)o.rotation.x=Math.PI}
// intake duct, filter house, exhaust stack
const inG=part('intake',base),exG=part('exciter',base);
tagged('intake',()=>{box(1.75,1.4,5,-1.3,.45,0,M.mid);
{const m=M.mid,w=1.75;for(const z of [-2.35,2.35])box(w,2.4,.3,-1.3,1.85,z,m);box(w,.3,5,-1.3,4.95,0,m);
 for(const z of [-1.95,1.95])box(w*.96,3.1,.5,-1.3,1.85,z,M.dark);box(w,3.2,3.4,-1.3,5.25,-.6,m);box(3.6,3.2,4.4,-1.3,7.2,-5.4,M.dark);box(w,1.6,2.6,-1.3,7,-2.6,m);
 for(let i=0;i<7;i++)box(3.66,.08,4.46,-1.3,7.4+i*.42,-5.4,M.mid)}});
add(cylX(1.95,1.95,.3,40,true),M.shaft,-.55,0,0,inG);
tagged('exhaust',()=>{box(1.7,6,6.4,10.9,.2,0,M.mid);for(let i=0;i<4;i++)box(1.8,.12,6.5,10.9,1.2+i*1.35,0,M.dark);box(3.1,8,6.2,13.3,.6,0,M.mid)});
// exciter, bearings
add(cylX(.75,.75,1.2),mG,-11,0,0,exG);tagged('exciter',()=>box(1.5,1.9,1.3,-11,.45,0,M.mid));
const bMat=std('#7e8893'),faultM=[bMat]; // faultM glows red with the bearing 2 fault
const bearing=(x,m,g)=>{tagged('frame',()=>box(.75,2,1.7,x,.45,0,M.mid));add(cylX(.72,.72,.62,40),m,x,0,0,g);add(cylX(.5,.5,.8,40),M.shaft,x,0,0,g)};
const brgs=new T.Group();brgs.position.y=AX;sc.add(brgs);bearing(-9.95,M.steel,part('bearing1',brgs));bearing(-3.05,bMat,part('bearing2',brgs));
// rotor
const rot=new T.Group();rot.position.y=AX;sc.add(rot);const shaftG=part('shaft',rot),genR=part('genRotor',rot);
add(cylX(.3,.3,19.6,32),M.shaft,-1.6,0,0,shaftG);add(cylX(.55,.55,.35,32),M.shaft,-2.5,0,0,shaftG);
for(let i=0;i<8;i++){const a=i/8*Math.PI*2;add(cylX(.05,.05,.45,8),M.dark,-2.5,Math.cos(a)*.43,Math.sin(a)*.43,shaftG)}
add(cylX(1.25,1.25,4,36),std('#b0713a',.9,.4),-6.7,0,0,genR);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;add(new T.BoxGeometry(4.02,.1,.12),M.dark,-6.7,Math.cos(a)*1.24,Math.sin(a)*1.24,genR).rotation.x=a}
add(new T.LatheGeometry([[-.35,.3],[-.2,.8],[3.2,1.08],[3.3,.8],[4.6,.8],[4.7,1],[6.6,1],[7.2,.35]].map(([x,r])=>new T.Vector2(r,x)),40).rotateZ(-Math.PI/2),std('#7c8691',.9,.35),0,0,0,shaftG);
const hot=new T.MeshStandardMaterial({color:'#d18a4a',metalness:.8,roughness:.35,emissive:'#ff5a14',emissiveIntensity:.5}),hotM=[hot]; // hotM glows with the load
const blades=(xs,n,w,mat,to=shaftG,h=x=>[hub(x)-.04,tip(x)])=>{const im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,xs.length*n),o=new T.Object3D();o.rotation.order='XYZ';let k=0;
 for(const x of xs)for(let i=0;i<n;i++){const a=(i+(k%2)*.0)/n*Math.PI*2,[h0,h1]=h(x),r=(h0+h1)/2;o.position.set(x,Math.cos(a)*r,Math.sin(a)*r);o.rotation.set(a,.6,0);o.scale.set(w,h1-h0,.03);o.updateMatrix();im.setMatrixAt(k++,o.matrix)}to.add(im)};
blades(Array.from({length:14},(_,i)=>i*.225),30,.16,std('#b9cad8',.95,.25));blades([5,5.45,5.92,6.4],44,.27,hot);
// glow sprites
const gt=(()=>{const k=document.createElement('canvas');k.width=k.height=128;const g=k.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#fff');q.addColorStop(.25,'#ffffff77');q.addColorStop(1,'#fff0');g.fillStyle=q;g.fillRect(0,0,128,128);return new T.CanvasTexture(k)})();
const glow=(c,s,x,y,z)=>{const o=new T.Sprite(new T.SpriteMaterial({map:gt,color:c,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,depthTest:false}));o.scale.setScalar(s);o.position.set(x,y,z);sc.add(o);return o};
const gFire=glow('#ff7a26',6,4,AX,0),gBrg=glow('#ff3028',4.4,-3.05,AX,0);
const lamp=new T.PointLight('#ff3a2c',0,9);lamp.position.set(-3.05,AX+.4,1.9);sc.add(lamp);
const pulse=add(new T.RingGeometry(.93,1,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:C.red,transparent:true,opacity:0,side:2,depthWrite:false}),-3.05,.5,0);pulse.castShadow=false;
// pipes with moving flow
const dash=(()=>{const k=document.createElement('canvas');k.width=64;k.height=4;const g=k.getContext('2d'),q=g.createLinearGradient(0,0,64,0);q.addColorStop(0,'#333');q.addColorStop(.55,'#444');q.addColorStop(.9,'#fff');q.addColorStop(1,'#333');g.fillStyle=q;g.fillRect(0,0,64,4);return k})();
const flows=[];
// straight lines and bends through points
const route=(pts,b)=>{const v=pts.map(p=>new T.Vector3(...p)),o=[];let a=v[0];
 for(let i=1;i<v.length;i++){if(i==v.length-1){o.push(new T.LineCurve3(a,v[i]));break}const d0=v[i].clone().sub(v[i-1]),d1=v[i+1].clone().sub(v[i]),k=Math.min(b,d0.length()/2,d1.length()/2),p=v[i].clone().addScaledVector(d0.normalize(),-k),q=v[i].clone().addScaledVector(d1.normalize(),k);if(p.distanceTo(a)>1e-4)o.push(new T.LineCurve3(a,p));o.push(new T.QuadraticBezierCurve3(p,v[i],q));a=q}
 return o};
const pipe=(pts,c,r,kind)=>{const cp=new T.CurvePath();cp.curves=route(pts,Math.max(.4,r*1.5));
 const L=cp.getLength(),t=new T.CanvasTexture(dash);t.wrapS=T.RepeatWrapping;t.repeat.x=Math.round(L/1.3);const m=new T.MeshBasicMaterial({map:t,color:c});
 add(new T.TubeGeometry(cp,Math.round(L*7),r,r>.5?20:12),m);flows.push([t,m,new T.Color(c),kind])};
pipe([[-14,.75,5.2],[-3.05,.75,5.2],[-3.05,.75,2.4],[-3.05,2.2,2.4],[-3.05,2.2,.8]],C.teal,.085,'oil');
pipe([[-15,.75,4.7],[-9.95,.75,4.7],[-9.95,2.2,4.7],[-9.95,2.2,.8]],C.teal,.085,'oil');
for(const [z,x] of [[4.4,-7.6],[4.9,-5.6]])pipe([[x,.75,12.4],[x,.75,3],[x,1.6,3],[x,1.6,1.4]],C.blue,.13,'water');
box(1.6,1.5,2,-15.3,0,5,M.mid);

for(const x of [-9,-6.6,-4.2]){box(2.1,1.6,2.4,x,.2,13.2,M.mid);cyl(.85,.25,x,1.8,13.2,M.dark)}
// steam turbine shell, rotor and blades
const lid2=new T.Group(),bas2=new T.Group(),rot2=new T.Group();for(const g of [lid2,bas2,rot2]){g.position.set(0,SY,SZ);sc.add(g)}
const mL=caseMat('#7f8994'),mP=caseMat('#98826a');
const stBody=(k,...a)=>body(...a,part(k+'Upper',lid2),part(k+'Lower',bas2)),stShaft=part('stShaft',rot2),stGenR=part('stGenRotor',rot2);
stBody('stLp',[[-5.2,.7],[-5.2,2.2],[-4.7,2.75],...ribs(-4.2,2.2,6,()=>2.8),[2.7,2.75],[3.2,2.2],[3.2,.7]],mL,XB);
stBody('stHp',[[4.4,.6],[4.4,1.35],[4.7,1.55],...ribs(5.2,9.2,5,x=>1.55-(x-5.2)*.05),[9.7,1.3],[9.7,.6]],mP,XA);
stBody('stGen',[[-14.4,.5],[-14.4,1.7],[-14.2,1.85],...ribs(-13.9,-9.2,8,()=>1.85),[-8.9,1.85],[-8.7,1.7],[-8.7,.5]],mG,XT);
add(new T.TubeGeometry(new T.CatmullRomCurve3([[6,1.2,0],[6,3.6,0],[4.8,4.1,0],[.4,4.1,0],[-1,3.7,0],[-1,2.5,0]].map(p=>new T.Vector3(...p)),false,'catmullrom',.2),50,.55,18),mL,0,0,0,part('stCross',lid2));
add(cylX(.3,.3,26,28),M.shaft,-1.8,0,0,stShaft);add(cylX(1.2,1.2,4.2,32),std('#b0713a',.9,.4),-11.6,0,0,stGenR);
add(cylX(.9,.9,6.6,32),std('#7c8691',.9,.35),-1,0,0,stShaft);add(cylX(.8,.8,4.4,32),std('#7c8691',.9,.35),7.1,0,0,stShaft);
const cool=std('#b9cad8',.95,.25);
blades([.7,1.2,1.7,2.2],44,.2,cool,stShaft,x=>[.88,1.35+x*.52]);blades([-2.7,-3.2,-3.7,-4.2],44,.2,cool,stShaft,x=>[.88,1.35+(-2-x)*.52]);
blades([5.1,5.6,6.1,7.6,8.1,8.6,9.1],36,.17,std('#d9a679',.9,.3),stShaft,()=>[.78,1.25]);
[-7.7,-6,3.8,10.4].forEach((x,i)=>{tagged('stFrame',()=>box(.6,2,1.5,x,3.4,SZ,M.mid));tagged('stBearing'+(i+2),()=>lie(.62,.55,x,SY,SZ,'x',M.steel))});
// stop valves: the steam pipes end here, so they stay in place when the casings open
tagged('stValves',()=>{for(const [x,z] of [[9.1,3],[6.6,-3]]){lie(.4,2,x,4.9,SZ+z,'x',M.steel);box(1.2,1.2,.5,x,3.4,SZ+z,M.mid);for(const q of [-.5,.4])cyl(.24,1.3,x+q,4.9,SZ+z,M.dark);lie(.17,2.4,x-.8,4.9,SZ+z*.6,'z',M.steel)}});
// ---- pipe bridge and process pipes
for(let i=0;i<4;i++){const z=-8-i*4.2;for(const x of [15.5,20.2])box(.3,9.4,.3,x,0,z,M.mid);box(5,.3,.3,17.85,9.1,z,M.mid);box(5,.3,.3,17.85,7.4,z,M.mid,false)}
pipe([[19.4,19.1,0],[19.4,21,0],[19.4,21,-6.4],[17.2,21,-6.4],[17.2,10,-6.4],[17.2,10,-23],[12.6,10,-23],[12.6,4.9,-23],[10.1,4.9,-23]],C.steam,.3,'steam');
pipe([[20.5,19.1,0],[20.5,20.6,0],[20.5,20.6,-7.2],[18.6,20.6,-7.2],[18.6,8.2,-7.2],[18.6,8.2,-29],[12.6,8.2,-29],[12.6,4.9,-29],[7.7,4.9,-29]],C.steam,.24,'steam');
pipe([[-1,1,-22.6],[-1,1,-17],[33.1,1,-17],[33.1,1,-5.3]],C.blue,.22,'steam');
// cooling water: blue = cold, light = warm. It runs under the road and under the ground to the second tower
const WC='#7fd0e6',cw=(c,...p)=>pipe(p,c,.6,'cw');
cw(C.blue,[7.5,.9,-51.2],[3.4,.9,-51.2]);cw(C.blue,[-.6,-1,-51.2],[-.6,.9,-51.2],[3.4,.9,-51.2]);cw(C.blue,[39.5,.9,-51.2],[37.2,.9,-51.2],[37.2,-1,-51.2]);
cw(C.blue,[6.4,.9,-45.4],[1,.9,-45.4],[1,.9,-43.5],[1,-1,-43.5]);cw(C.blue,[1,-1,-36.2],[1,.9,-36.2],[1,1.4,-30]);
cw(WC,[-3,1.4,-30],[-3,.9,-36.2],[-3,-1,-36.2]);cw(WC,[-3,-1,-43.5],[-3,.9,-43.5],[-3,.9,-57],[7.1,.9,-57]);
cw(WC,[-1,.9,-57],[-1,.9,-60.2],[-1,-1,-60.2]);cw(WC,[36.6,-1,-57],[36.6,.9,-57],[39.1,.9,-57]);
for(const [x,z] of [[-.6,-51.2],[37.2,-51.2],[1,-43.5],[1,-36.2],[-3,-36.2],[-3,-43.5],[-1,-60.2],[36.6,-57]])box(1.6,.14,1.6,x,0,z,M.mid);
for(const z of [-46.6,-50.4,-54.2])box(1.3,.34,.4,-3,0,z,M.mid);for(const x of [1.6,4.8])box(.4,.34,1.3,x,0,-57,M.mid);
// ---- cooling towers and their pumps
const mT=std('#7a848f',.25,.75),pumpM=[std('#8d97a2')];mT.side=2;mT.transparent=true;const ctWall={m:mT,keys:[],base:1,v:1,x:.16},ctCut=cut(ctWall);ghosts.push(ctWall); // pumpM glows red with the pump fault
const towers=[[22,-57],[54,-57]],plume=[];
tagged('ctPumpBase',()=>{box(7.4,.12,8,4,0,-48.6,M.conc);for(const x of [5.4,2.6]){box(1.9,.3,1.9,x,.1,-48.6,M.conc);lie(.4,5.8,x,.9,-48.3,'z',M.steel)}lie(.66,.1,6.42,.9,-45.4,'x',M.steel)});
for(const [k,x,m] of [['ctPump1',5.4,pumpM[0]],['ctPump2',2.6,M.steel]])tagged(k,()=>{cyl(1,1.1,x,.4,-48.6,m);cyl(.3,.7,x,1.5,-48.6,m);cyl(.58,1.8,x,2.2,-48.6,m)});
for(const [x,z] of towers){const pr=[];for(let i=0;i<=26;i++){const y=3.4+i*1.27,k=(y-27)/21;pr.push(new T.Vector2(7.6*Math.sqrt(1+k*k*1.05),y))}
 add(new T.LatheGeometry(pr,56),mT,x,0,z,part('ctShell',sc));
 tagged('ctColumns',()=>{for(let i=0;i<28;i++){const a=i/28*6.283,b=(i+.5)/28*6.283,c=(i-.5)/28*6.283,r0=12.6,r1=pr[0].x;for(const q of [b,c])beam([x+Math.cos(a)*r0,0,z+Math.sin(a)*r0],[x+Math.cos(q)*r1,3.5,z+Math.sin(q)*r1],.26,mT)}});
 tagged('ctBasin',()=>cyl(13.2,.7,x,0,z,M.conc));tagged('ctFill',()=>cyl(10.3,1.2,x,4.9,z,M.mid));
 tagged('ctPipes',()=>{lie(.6,.8,x-14.5,.9,z,'x');cyl(.6,6.9,x-14.2,.6,z);lie(.6,4.2,x-12.4,7.1,z,'x');lie(.6,3.4,x-12.9,.9,z+5.8,'x')});
 const w=new T.Mesh(new T.RingGeometry(12.6,12.86,64).rotateX(-Math.PI/2),glowLine(C.blue,.95));w.position.set(x,.75,z);sc.add(w);const w2=new T.Mesh(new T.CircleGeometry(12.86,48).rotateX(-Math.PI/2),glowLine('#1c6fae',.55));w2.position.set(x,.73,z);sc.add(w2);
 tagged('ctShell',()=>{for(const i of [6,13,20,26]){const R0=pr[i].x+.05,y=pr[i].y;for(let j=0;j<56;j++){const a=j/56*6.283,b=(j+1)/56*6.283;seg(x+Math.cos(a)*R0,y,z+Math.sin(a)*R0,x+Math.cos(b)*R0,y,z+Math.sin(b)*R0)}}});
}
// rain between the fill and the basin, and the spray above the fill
const rainM=(()=>{const k=document.createElement('canvas');k.width=256;k.height=128;const g=k.getContext('2d');for(let i=0;i<150;i++){const x=rnd()*256,y=rnd()*128,h=14+rnd()*40,a=.25+rnd()*.6;for(const o of [0,-128]){const q=g.createLinearGradient(0,y+o,0,y+o+h);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(1,`rgba(255,255,255,${a})`);g.fillStyle=q;g.fillRect(x,y+o,1.6,h)}}
 const t=new T.CanvasTexture(k);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(14,1);t.anisotropy=4;return new T.MeshBasicMaterial({map:t,color:'#a9dcf2',transparent:true,depthWrite:false,side:2})})();
{const R0=[[10.7,.76,3.9],[8,.76,3.9],[5,.76,3.9],[10.2,6.3,.6]],im=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,48,1,true),rainM,R0.length*2);let k=0;for(const [x,z] of towers)for(const [r,y,h] of R0)im.setMatrixAt(k++,mx.compose(new T.Vector3(x,y+h/2,z),q0,new T.Vector3(r,h,r)));im.frustumCulled=false;im.renderOrder=1;sc.add(im)}
// ---- transformers and switchyard: two bays bring the power to the busbar, two take it to the lines, a small transformer supplies the site
const cer=std('#4a3027',.1,.5),YB=[-2.5,-24.5],YIN=-36.5,YOUT=-55.5,YBUS=-46,YH=4.4,YHB=6.3,PH3=[-3,0,3]; // middle of the bays, gantries, busbar, heights, phases
for(const z of [0,SZ]){tagged('ydTrafo',()=>{box(5.6,.3,7.9,-24,0,z,M.conc);for(const s of [-1,1])for(let i=0;i<9;i++)box(2.4,2.1,.05,-24,.9,z+s*(2.36+i*.1),M.dark,false);lie(.43,3.4,-23.3,4.42,z,'z',M.steel);
  for(const k of [-1.25,0,1.25]){cyl(.13,1.9,-24.5,3.4,z+k,cer);for(let j=0;j<5;j++)cyl(.27,.08,-24.5,3.85+j*.28,z+k,cer)}});
 tagged('ydTank',()=>box(2.3,2.8,4.2,-24,.55,z,M.steel))}
tagged('ydDucts',()=>{for(const o of [-.65,0,.65]){lie(.24,2.9+o,-21.1+o/2,2.25,o,'x',M.steel);lie(.24,3.5,-19.7+o,2.25,-1.75+o,'z',M.steel);lie(.24,13,-13.2,2.25,-3.5+o,'x',M.steel);lie(.24,1.9,-6.7+o,2.25,-2.6,'z',M.steel);lie(.24,11,-17,2.25,SZ+o,'x',M.steel);cyl(.24,1.5,-11.5,2.25,SZ+o,M.steel)}
 for(const [x,z] of [[-16,-3.5],[-12.2,-3.5],[-8.8,-3.5],[-21,SZ],[-17.2,SZ],[-13.4,SZ]])for(const q of [-1.15,1.15])box(.14,1.95,.14,x,0,z+q,M.mid)});
part('ydGround',sc).add(flat(22.7,44.8,-45.55,-13,.02,road));
for(const z of YB)for(const [X,k] of [[YIN,-1],[YOUT,1]]){
 tagged('ydGantry',()=>{for(const q of [-5.4,5.4])for(const w of [-.4,.4])beam([X+w,0,z+q],[X,9,z+q],.16);box(.5,.6,11.3,X,8.55,z,M.mid);for(const o of PH3)lie(.1,1.3,X-k*.9,8.75,z+o,'x',cer)});
 tagged('ydBay',()=>{for(const o of PH3){for(const u of [1.2,2.5,4.2,5.4,6.9]){cyl(.1,2.2,X+k*u,0,z+o,M.mid);cyl(.11,2.1,X+k*u,2.2,z+o,cer);for(let j=0;j<5;j++)cyl(.21,.07,X+k*u,2.45+j*.36,z+o,cer)}
  lie(.17,1.9,X+k*5.4,YH,z+o,'x',M.steel);lie(.29,.5,X+k*6.9,YH,z+o,'x',M.steel);box(.45,.8,.45,X+k*5.4,1.1,z+o,M.steel,false)}})}
tagged('ydBus',()=>{for(const o of PH3)lie(.07,33.4,YBUS+o/2,YHB,-13.5,'z',M.shaft);for(const z of [2.3,-8.2,-18.8,-29.3]){for(const q of [-2.1,2.1])box(.24,4.6,.24,YBUS+q,0,z,M.mid);box(4.7,.24,.24,YBUS,4.6,z,M.mid);for(const o of PH3)cyl(.12,1.4,YBUS+o/2,4.84,z,cer)}});
tagged('ydStation',()=>{box(3,.2,3.5,-40,0,-13.5,M.conc);box(1.6,1.6,2.3,-40,.2,-13.5,M.steel);for(const q of [-.65,0,.65])cyl(.1,1.3,-40.25,1.8,-13.5+q,cer);box(2.8,1.9,1.1,-40,.1,-10.15,M.mid)});
tagged('ydHouse',()=>{box(4.6,3.3,6.4,-52,0,-13.5,M.block);box(5.1,.2,6.9,-52,3.3,-13.5,M.dark)});
tagged('ydFence',()=>{for(const y of [.1,1.2,2.1])for(const [x,z,q,w] of [[-56.8,9.3,-34.3,9.3],[-56.8,-35.3,-34.3,-35.3],[-56.8,9.3,-56.8,-35.3],[-34.3,4.5,-34.3,-35.3]])seg(x,y,z,q,y,w)});
// live wires, gas and water pipes. Lines of one kind are drawn together, with light that runs on from curve to curve
const V=(...p)=>new T.Vector3(...p),lines={},wire=(kind,r,...cs)=>{let l=0;const w=lines[kind]||={p:[],u:[],i:[]},fat=/^(fuel|raw|clear|pure)$/.test(kind);
 for(const c of cs){const g=new T.TubeGeometry(c,c.isLineCurve3?1:fat?6:20,r,fat?14:6),L=c.getLength(),n=w.p.length/3,u=g.attributes.uv;for(let i=0;i<u.count;i++)w.u.push((l+u.getX(i)*L)/(fat?1.3:5),u.getY(i));w.p.push(...g.attributes.position.array);for(const i of g.index.array)w.i.push(i+n);l+=L}};
const line=(a,b)=>new T.LineCurve3(V(...a),V(...b)),hang=(a,b,sag)=>new T.QuadraticBezierCurve3(V(...a),V((a[0]+b[0])/2,(a[1]+b[1])/2-sag*2,(a[2]+b[2])/2),V(...b)),bend=(a,m,b)=>new T.QuadraticBezierCurve3(V(...a),V(...m),V(...b));
const pylonX=[-72,-112,-156];
YB.forEach((z,i)=>PH3.forEach((o,j)=>{const q=z+o,b=YBUS-o/2,kind=i?'p2':'p1',a=[YIN+1.55,8.7,q],e=[YOUT-1.55,8.7,q],zp=z+o/3*4.9; // each phase has its own bus tube
 wire(kind,.05,hang([-24.5,5.4,(i?SZ:0)+o/3*1.25],a,.5),bend(a,[YIN+1.2,5,q],[YIN-1.2,YH,q]),line([YIN-1.2,YH,q],[b,YH,q]));
 wire('p',.05,line([b,YH,q],[YOUT+1.2,YH,q]),bend([YOUT+1.2,YH,q],[YOUT-1.2,5,q],e));wire('p',.05,line([b,YH,q],[b,YHB,q]));
 wire('p',.08,hang(e,[pylonX[0],17,zp],1),hang([pylonX[0],17,zp],[pylonX[1],17,zp],2.2),hang([pylonX[1],17,zp],[pylonX[2],17,zp],2.4));
 if(!i){wire('p',.085,line([b,YHB,q],[b,YHB,YB[1]+o]));wire('p',.035,hang([b,YHB,-13.5+o/2],[-40.25,3.2,-13.5+o/3*.65],.35))}}));
const pylon=(x,z)=>{const h=23.4;for(const a of [-1,1])for(const b of [-1,1]){beam([x+a*2.5,0,z+b*2.5],[x+a*.5,18.8,z+b*.5],.2);beam([x+a*.5,18.8,z+b*.5],[x,h,z],.14)}
 for(let i=0;i<5;i++){const y=i*3.4,w=2.5-i*.36,y2=y+3.4,w2=w-.36;for(const s of [-1,1]){seg(x-w,y,z+s*w,x+w2,y2,z+s*w2);seg(x+w,y,z+s*w,x-w2,y2,z+s*w2);seg(x+s*w,y,z-w,x+s*w2,y2,z+w2);seg(x+s*w,y,z+w,x+s*w2,y2,z-w2)}}
 box(.5,.5,11,x,18.8,z,M.mid);for(const o of [-4.9,0,4.9])cyl(.1,1.7,x,17.1,z+o,cer)};
tagged('ydPylon',()=>{for(const z of YB)for(const x of pylonX)pylon(x,z)});
// ---- gas supply: pipeline inlet, two filters, two meters, heater, three pressure control lines, pipe to the gas turbine. Gas flows from right to left
const GY=1.2,two=[28.3,30.7],three=[27.8,29.5,31.2],gas=(r,...p)=>wire('fuel',r,...route(p,.4)); // height of the pipes, their lines
part('gsGround',sc).add(flat(25,14.6,27.1,29.1,.02,road));tagged('gsGround',()=>{for(const z of [21.6,13.6])box(1.4,.14,1.4,2.75,0,z,M.conc)});
tagged('gsVessels',()=>{for(const z of two){cyl(.66,2.7,33.9,.75,z);cyl(.73,.3,33.9,3.4,z,M.dark)}});
tagged('gsFilters',()=>{for(const z of two){box(1.7,.22,1.7,33.9,0,z,M.conc);cyl(.6,.6,33.9,.2,z,M.mid);lie(.17,.5,34.7,GY,z,'x');lie(.17,.5,33.1,2.2,z,'x')}
 box(1.2,.1,5.2,32.36,2.7,29.5,M.dark);for(const x of [31.85,32.9])for(const z of [27,32])box(.1,2.6,.1,x,0,z,M.mid)});
tagged('gsMeters',()=>{for(const z of two){lie(.23,.8,30.42,GY,z,'x');box(.42,.3,.24,30.42,1.65,z,M.dark)}});
tagged('gsShell',()=>lie(1.2,6.4,25.2,1.8,28.3,'z'));
tagged('gsHeater',()=>{for(const z of [26.4,30])box(2.1,.9,.3,25.2,.1,z,M.dark);cyl(.19,3.8,24.78,2.8,25.5);lie(.32,1.7,25.45,3.75,28.2,'z');box(1,1,1.3,25.62,.6,24.4,M.mid)});
tagged('gsLines',()=>{const at=(x,z,q=.28)=>{lie(q,.3,x,GY,z,'x');cyl(.05,.5,x,GY,z,M.mid);box(.12,GY,.12,x+.45,0,z,M.mid,false)};
 at(37.05,29.5,.4);box(1.4,.34,.34,37.05,1.8,29.5,M.mid);for(const z of two)for(const x of [31.75,29.2])at(x,z);for(const z of three){for(const x of [21.5,20.52,17.64])at(x,z);for(const x of [19.56,18.6]){at(x,z,.32);cyl(.4,.16,x,1.82,z,M.mid)}}
 lie(.4,.3,16.9,GY,25.75,'z');box(.34,.34,1.4,16.9,1.8,25.75,M.mid);for(const [x,z,l] of [[35.7,29.5,.8],[28.4,30.7,.6],[22.3,31.2,.6],[22.3,29.5,.6],[16.9,31.2,.6],[16.9,29.5,.6],[16.9,27.8,.6]])lie(.23,l,x,GY,z,'z')});
tagged('gsVent',()=>{cyl(.11,9.2,38.4,.3,23.4);lie(.45,2.2,34.3,.98,25,'x');for(const x of [33.6,35])box(.14,.5,.7,x,.1,25,M.mid)});
tagged('gsHouse',()=>{box(4,2.5,2.4,30,.2,23.9,M.block);box(4.4,.14,2.9,30,2.7,23.9,M.dark)});
tagged('gsFence',()=>{for(const y of [.1,1,1.9])for(const [x,z,q,w] of [[14.7,36.3,39.5,36.3],[14.7,21.9,14.7,36.3],[39.5,21.9,39.5,36.3],[14.7,21.9,18.5,21.9],[22.7,21.9,39.5,21.9]])seg(x,y,z,q,y,w)});
gas(.2,[38.4,-.6,29.5],[38.4,GY,29.5],[35.7,GY,29.5]);
for(const z of two){gas(.14,[35.7,GY,29.5],[35.7,GY,z],[34.3,GY,z]);gas(.14,[33.5,2.2,z],[32.5,2.2,z],[32.5,GY,z],[28.4,GY,z],...z==two[0]?[[28.4,GY,33],[25.85,GY,33],[25.85,2,33],[25.85,2,31.3]]:[])}
// the coil inside the heater, seen with X-ray
gas(.09,[25.85,2,31.4],...[25.85,25.42,24.98,24.55].flatMap((x,i)=>{const y=[2,2.45],q=i%2,far=[[x,y[q],25.7],[x,y[1-q],25.7]];return i?[[x,y[q],31],...far,...i<3?[[x,y[1-q],31]]:[]]:[...far,[x,y[1],31]]}),[24.55,2,31.4]);
gas(.14,[24.55,2,31.3],[24.55,2,33],[24.55,GY,33],[22.3,GY,33],[22.3,GY,27.8],[16.9,GY,27.8]);for(const z of three.slice(1))gas(.14,[22.3,GY,z],[16.9,GY,z]);
gas(.2,[16.9,GY,31.2],[16.9,GY,24.4],[16.9,.4,24.4],[2.75,.4,24.4],[2.75,.4,21.6],[2.75,-.6,21.6]);gas(.2,[2.75,-.6,13.6],[2.75,.4,13.6],[2.75,.4,4.6],[2.75,3,4.6],[2.75,3,2.9]); // under the road
// ---- water: reservoir, intake, two clarifiers, sand filters, purification hall and pure water tanks. The water runs in an S, from the front row to the back
const wet=(kind,r,...p)=>wire(kind,r,...route(p,.4)),clar=[[52,4.5],[62,4.5]],tanks=[52.6,58.2],sand=[56,58.1,60.2,62.3];
const water=glowLine('#2f8fd6',.8),deep=new T.MeshStandardMaterial({color:'#2f8fd6',emissive:'#1c6fae',emissiveIntensity:.5,transparent:true,opacity:.45,depthWrite:false,metalness:0,roughness:.3}); // deep: water inside tanks, seen with X-ray
{const im=new T.InstancedMesh(new T.CircleGeometry(1,48).rotateX(-Math.PI/2),water,4);clar.forEach(([x,z],i)=>{im.setMatrixAt(i*2,mx.compose(V(x,1.95,z),q0,V(3.46,1,3.46)));im.setMatrixAt(i*2+1,mx.compose(V(x,1.76,z),q0,V(3.76,1,3.76)))});im.frustumCulled=false;sc.add(im);flat(2.7,3.5,49,-3.4,1,water)}
{const s=new T.Shape();s.moveTo(48.7,18);s.bezierCurveTo(47.9,32,58,36,66,33);s.bezierCurveTo(74,31,82,36,83,27);s.bezierCurveTo(84,19,76,15,66,17);s.bezierCurveTo(59,18,50,13,48.7,18); // same outline as the bank in blender/water.py
 const g=new T.ShapeGeometry(s,24).rotateX(-Math.PI/2);const o=new T.Mesh(g,new T.MeshStandardMaterial({color:'#0d3552',emissive:'#0a3350',emissiveIntensity:.45,metalness:.3,roughness:.35}));o.position.y=.08;sc.add(o);
 const P=s.getPoints(24).map(p=>new T.Vector3(p.x,.16,-p.y));sc.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P,true),160,.16,6),glowLine(C.blue)))}
part('wtGround',sc).add(flat(29,25.8,61.4,-.9,.02,road));
tagged('wtClar',()=>{for(const [x,z] of clar)cyl(4,1.9,x,0,z,M.conc)});tagged('wtClarParts',()=>{for(const [x,z] of clar){cyl(.36,2.3,x,.1,z,M.mid);box(.86,1.1,.72,x,1.1,.16,M.conc)}});
const turn=clar.map(([x,z],i)=>{const g=new T.Group();g.position.set(x,0,z);g.rotation.y=i?2.5:.6;sc.add(g);const p=part('wtBridge'+(i+1),g);add(new T.BoxGeometry(4.6,.16,.86),M.steel,1.85,2.62,0,p);add(new T.CylinderGeometry(.3,.3,.8,16),M.mid,0,2.9,0,p);p.traverse(o=>o.castShadow=false);return g}); // the bridges turn, see go()
tagged('wtBasin',()=>{for(const x of [47.6,50.4])box(.16,1.24,3.6,x,0,-3.4,M.conc);for(const z of [-1.6,-5.2])box(2.96,1.24,.16,49,0,z,M.conc)});
tagged('wtPumps',()=>{for(const z of [-2.3,-3.4,-4.5]){box(2.4,.3,.7,52.4,0,z,M.dark);lie(.32,.3,51.7,.72,z,'x');lie(.3,.85,53.05,.72,z,'x',M.mid)}for(const z of [-7.7,-10.3]){box(1.9,.25,.55,48.1,0,z,M.dark);lie(.26,.25,48.7,.62,z,'x');lie(.24,.7,47.65,.62,z,'x',M.mid)}});
tagged('wtVessels',()=>{for(const x of sand)cyl(.8,2.4,x,.55,-3.7)});tagged('wtFilters',()=>{for(const x of sand){box(1.7,.16,1.7,x,0,-3.7,M.conc);cyl(.5,.4,x,.16,-3.7,M.dark)}});
tagged('wtHall',()=>{box(10.8,4.2,.1,68,.1,-13,M.block);for(const x of [62.6,73.4])box(.1,4.3,6.2,x,.1,-9.9,M.block);box(11.4,.12,7,68,4.4,-9.8,M.dark)});
tagged('wtRo',()=>{for(const x of [62.7,66.2,69.7,73.3])box(.18,4.3,.18,x,.1,-6.9,M.mid);for(const x of [67.9,71.5])for(let i=0;i<6;i++)for(const z of [-8.04,-8.4,-8.76])lie(.12,2.8,x,.78+i*.35,z,'x',M.shaft)});
tagged('wtIon',()=>{for(const x of [63.6,65])cyl(.5,2.1,x,.6,-8.4)});
tagged('wtTanks',()=>{for(const x of tanks){cyl(2.4,6,x,.2,-9);cyl(1.4,.3,x,6.2,-9)}});tagged('wtTankParts',()=>{for(const x of tanks){cyl(2.6,.2,x,0,-9,M.conc);for(const y of [1.7,3.2,4.7])cyl(2.43,.06,x,y,-9,M.dark)}});
tagged('wtIntake',()=>{box(5.6,.24,4.7,70.4,1.06,-17.25,M.conc);for(const x of [67.9,72.9])for(const z of [-15.3,-19.3])box(.36,1.2,.36,x,-.1,z,M.conc);for(const x of [69,71.4]){cyl(.3,.9,x,1.3,-17.3);cyl(.34,1.1,x,2.5,-17.3,M.mid)}});
tagged('wtChem',()=>{for(const x of [69.7,71,72.3])cyl(.55,2,x,.1,3.7,M.shaft);for(const z of [2.6,7.2])box(4.7,.6,.14,71,0,z,M.conc);for(const x of [68.7,73.3])box(.14,.6,4.6,x,0,4.9,M.conc)});
tagged('wtPipes',()=>{for(const z of [-12,-8.6,-5.2,-1.6,1.6,8.6])box(.3,.5,.3,74.7,0,z,M.mid);for(const x of [72.8,69.4,66.2,59.6,54.4])box(.3,.5,.3,x,0,10.6,M.mid);for(const x of [53.6,57.05,59.15,61.25])box(.1,2,.1,x,0,-1.7,M.mid)});
// raw water, clear water and pure water, which goes under the road to the boiler
for(const x of [71.4,69])wet('raw',.2,[x,1.75,-17],[x,1.75,-15.7],...x>70?[[70.6,1.75,-15.7]]:[[74.7,1.75,-15.7],[74.7,1.75,-14.9],[74.7,.7,-14.9],[74.7,.7,10.6],[52,.7,10.6],[52,.7,8.95],[52,-.4,8.95]]);wet('raw',.2,[62,.7,10.6],[62,.7,8.95],[62,-.4,8.95]);
wet('clear',.16,[62,1.2,-.16],[62,.7,-.16],[62,.7,-.9],[49,.7,-.9],[49,.7,-1.7]);wet('clear',.16,[52,1.2,-.16],[52,.7,-.16],[52,.7,-.9]);
for(const z of [2.3,3.4,4.5]){wet('clear',.16,[50.3,.72,-z],[51.2,.72,-z]);wet('clear',.13,[51.7,1.2,-z],[51.7,2.1,-z])}
wet('clear',.16,[51.7,2.1,-3.4],[51.7,2.1,-5.6],[47.5,2.1,-5.6],[47.5,-.4,-5.6]);wet('clear',.16,[51.7,2.1,-3.4],[51.7,2.1,-1.7],[62.3,2.1,-1.7],[62.3,2.1,-3]);for(const x of sand.slice(0,3))wet('clear',.14,[x,2.1,-1.7],[x,2.1,-3]);
for(const x of sand)wet('clear',.14,[x,.95,-3],[x,.95,-1.7]);wet('clear',.16,[56,.95,-1.7],[64.4,.95,-1.7],[64.4,.95,-7.4],[64.4,.35,-7.4],[69.7,.35,-7.4],[69.7,.35,-8.4],[69.7,2.6,-8.4]);
for(const x of [29.5,46.5]){wet('clear',.16,[x,-.4,-44.9],[x,1.4,-44.9],[x,1.4,-47],[x,.75,-47]);box(.8,.16,.8,x,0,-44.9,M.mid)} // the cooling towers get most of the water
wet('pure',.11,[73.1,.7,-8.4],[73.1,3.1,-8.4],[63.6,3.1,-8.4],[63.6,2.7,-8.4]);wet('pure',.11,[66.2,.7,-8.4],[66.2,3.1,-8.4]);wet('pure',.11,[65,3.1,-8.4],[65,2.7,-8.4]);
wet('pure',.11,[65,.7,-8.4],[65,.35,-8.4],[65,.35,-9.9],[62,.35,-9.9],[62,7.1,-9.9],[62,7.1,-9],[52.6,7.1,-9],[52.6,6.6,-9]);wet('pure',.11,[63.6,.7,-8.4],[63.6,.35,-8.4],[63.6,.35,-9.9]);wet('pure',.11,[58.2,7.1,-9],[58.2,6.6,-9]);
wet('pure',.11,[58.2,.62,-6.55],[58.2,.62,-6.1],[49.6,.62,-6.1],[49.6,.62,-10.3],[49.1,.62,-10.3]);wet('pure',.11,[52.6,.62,-6.55],[52.6,.62,-6.1]);wet('pure',.11,[49.6,.62,-7.7],[49.1,.62,-7.7]);
wet('pure',.1,[48.7,1,-7.7],[48.7,1.8,-7.7],[48.7,1.8,-9]);wet('pure',.1,[48.7,1,-10.3],[48.7,1.8,-10.3],[48.7,1.8,-9]);wet('pure',.11,[48.7,1.8,-9],[46.95,1.8,-9],[46.95,-.4,-9]);
wet('pure',.18,[40.6,-.7,-9],[40.6,1,-9],[34.1,1,-9],[34.1,1,-5.3]);box(.8,.16,.8,40.6,0,-9,M.mid);
// draw the wires and pipes that belong together
for(const k in lines){const w=lines[k],g=new T.BufferGeometry(),t=new T.CanvasTexture(dash);t.wrapS=T.RepeatWrapping;g.setAttribute('position',new T.Float32BufferAttribute(w.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(w.u,2));g.setIndex(w.i);const c={fuel:C.amber,raw:'#8ea3ae',clear:C.blue,pure:'#9ad4ff'}[k]||C.power,m=new T.MeshBasicMaterial({map:t,color:c});sc.add(new T.Mesh(g,m));flows.push([t,m,new T.Color(c),k])}
// ---- control building: the control room is upstairs, its front and roof fade when it is selected. Workshops
const win=new T.MeshBasicMaterial({color:'#ffce85'}),win2=new T.MeshBasicMaterial({color:'#6fb8e6',transparent:true}),mR=std('#343b44',.45,.7);mR.transparent=true;
const rmWall={m:mR,keys:['ctl'],base:1,v:1,on:0,x:.03},rmCut=cut(rmWall);ghosts.push(rmWall,{...rmWall,m:win2});
part('rmGround',sc).add(flat(28.7,16,-12.45,28.4,.02,road),flat(12.1,10.8,7.95,31,.02,road));
tagged('rmWalls',()=>{box(17.1,3.58,7.6,-6.95,.12,26.2);box(13.6,3.55,.2,-7.8,4,22.5);for(const x of [-14.5,-1.1])box(.2,3.55,9.5,x,4,27.2);for(let i=0;i<9;i++)box(1.15,1.4,.08,-14+i*1.75,1.2,30.02,i%4==1?M.dark:win,false)});
tagged('rmFloor',()=>{box(13.6,.3,9.6,-7.8,3.7,27.2,M.conc);box(2.6,.8,7.6,.3,3.7,26.2,M.dark);for(const x of [-14.1,-10,-5.9,-1.5])cyl(.17,3.7,x,0,31.5)});
tagged('rmFront',()=>{box(14.7,.36,11,-7.8,7.55,27.4,mR,false);box(13.4,3.5,.1,-7.8,4.03,32,mR,false);for(let i=0;i<10;i++)box(1.2,3,.08,-13.92+i*1.36,4.3,32.08,win2,false)});
tagged('rmDesk',()=>{box(9.24,2.3,.4,-8.1,4.9,22.98,M.dark);for(const [x,z] of [[-10.8,26.3],[-8.1,26.9],[-5.4,26.3],[-12.2,30.1]])box(2.3,.76,.8,x,4,z,M.mid)});
tagged('rmUnits',()=>{for(const z of [25.9,28.4])box(1.5,1.2,1.9,.3,4.1,z,M.mid)});tagged('rmMast',()=>cyl(.14,14,-17.3,0,23));
tagged('rmGen',()=>{box(5.4,2.9,2.4,6.9,.1,28);lie(.62,2.5,11.75,1.05,28,'x')});tagged('rmCars',()=>{for(const z of [23.9,26.5,29.1,34.3])box(4.3,1.3,1.8,-23.6,.1,z,z%2>1?M.mid:M.steel)});
// the video wall and the monitors show the readings of the simulation. One picture for all of them, places as in blender/control-room.py
const pic=document.createElement('canvas'),picT=new T.CanvasTexture(pic);pic.width=1536;pic.height=512;picT.colorSpace=T.SRGBColorSpace;picT.anisotropy=8;
const screens=(()=>{const p=[],u=[],ix=[],m=new T.Matrix4(),q=new T.Matrix4(),v=new T.Vector3();
 const quad=(m,w,h,x,y,W,H)=>{const n=p.length/3;for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){p.push(...v.set((a-.5)*w,(b-.5)*h,.004).applyMatrix4(m));u.push((x+a*W)/1536,1-(y+(1-b)*H)/512)}ix.push(n,n+1,n+2,n,n+2,n+3)};
 quad(m.makeTranslation(-8.1,6.05,23.2),9,2.06,0,0,1536,352);
 const desk=(x,z,a,k)=>quad(m.makeTranslation(x,5.12,z).multiply(q.makeRotationY(a)).multiply(q.makeRotationX(-.08)),.62,.36,k*256,358,256,149);
 [-.46,0,.46].forEach((a,i)=>[-1,0,1].forEach((k,j)=>{const t=a+k*.108;desk(-8.1+5.85*Math.sin(t),20.9+5.85*Math.cos(t),t,[[0,1,2],[2,5,1],[3,4,1]][i][j])}));desk(-12.55,30,0,5);desk(-11.85,30,0,2);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);
 const o=new T.Mesh(g,new T.MeshBasicMaterial({map:picT,toneMapped:false}));o.visible=false;sc.add(o);return o})();
const strip=add(new T.BoxGeometry(8.6,.07,.05),new T.MeshBasicMaterial({color:C.teal}),-8.1,7.29,23.18),ledM=[];strip.castShadow=strip.visible=false; // light above the wall in the colour of the plant's state, small lights on the cabinets
const paint=()=>{
 const g=pic.getContext('2d'),A=states(),n=notice(),ink='#eef2f5',soft='#a9b4bf',line='#33404c',font=getComputedStyle(document.body).fontFamily;
 const text=(t,x,y,px,c=ink,al='left',w=500)=>{g.font=`${w} ${px}px ${font}`;g.fillStyle=c;g.textAlign=al;g.fillText(t,x,y)};
 const card=(x,y,w,h,c)=>{g.fillStyle='#141c24';g.fillRect(x,y,w,h);if(c){g.fillStyle=c;g.fillRect(x,y,6,h)}};
 const wrap=(t,x,y,w,px,c)=>{g.font=`500 ${px}px ${font}`;let l='';for(const q of t.split(' ')){if(l&&g.measureText(l+' '+q).width>w){text(l,x,y,px,c);y+=px*1.2;l=q}else l=l?l+' '+q:q}text(l,x,y,px,c);return y+px*1.2};
 const trend=(x,y,w,h)=>{for(const v of [0,200,400]){g.fillStyle=line;g.fillRect(x,y+h-v/TOP*h,w,2)}
  for(const [f,c] of [[v=>v[0]+v[1],C.teal],[v=>v[0],C.amber]]){g.beginPath();hist.forEach((v,i)=>g.lineTo(x+i/60*w,y+h-f(v)/TOP*h));g.strokeStyle=c;g.lineWidth=5;g.lineJoin='round';g.stroke();g.lineTo(x+w,y+h);g.lineTo(x,y+h);g.globalAlpha=.16;g.fillStyle=c;g.fill();g.globalAlpha=1}};
 const bars=(x,y,w,gap,px)=>G.forEach((q,i)=>{const none=S.no.has(q[6]),v=none?0:q[3](),c=tone(q,v),Y=y+i*gap;if(px){text(q[0],x,Y,px,soft);text(none?'No data':v.toFixed(q[4])+' '+q[1],x+w,Y,px,ink,'right',600)}const b=px?Y+12:Y;g.fillStyle=line;g.fillRect(x,b,w,14);g.fillStyle=c;g.fillRect(x,b,w*clamp(v/q[2],none?0:.01,1),14);for(const k of q[5]){g.fillStyle='#dfe6ec';g.fillRect(x+w*k[1]/q[2]-2,b-4,4,22)}});
 g.fillStyle='#080c10';g.fillRect(0,0,1536,512);
 // left: output of both units over the last minute
 card(10,10,452,332);text('Plant output',30,52,32,soft);text(clock().slice(0,5),442,52,32,soft,'right');const out=rd('mw st','')?'–':fmt(total());text(out,30,140,96,ink,'left',600);const w=g.measureText(out).width;text('MW',42+w,140,40,soft);trend(30,172,412,150);
 // middle: how the areas feed each other
 const B={gas:[490,30,'Gas supply'],gt:[690,30,'Gas turbine'],yard:[890,30,'Switchyard'],hrsg:[490,214,'Boiler'],st:[690,214,'Steam turbine'],cool:[890,214,'Cooling']},go2=(c,on,...q)=>{g.beginPath();for(const a of q)g.lineTo(...a);g.strokeStyle=on?c:line;g.lineWidth=7;g.stroke()};
 card(472,10,602,332);go2(C.amber,flame(),[650,85],[690,85]);go2(C.power,S.mw>1,[850,85],[890,85]);go2('#c98a5a',flame(),[770,140],[770,176],[570,176],[570,214]);go2(C.steam,S.boot?S.srpm>100&&S.sm!='stop':S.q>45,[650,269],[690,269]);go2(C.power,S.st>1,[850,240],[868,240],[868,176],[970,176],[970,140]);go2(C.blue,S.cw>5,[850,290],[890,290]);
 for(const k in B){const [x,y,t]=B[k],[v,c]=A[k];g.fillStyle='#202b35';g.fillRect(x,y,170,110);g.fillStyle=c;g.fillRect(x,y,170,8);text(t,x+85,y+46,25,soft,'center');text(v.replace(' flow',''),x+85,y+88,34,ink,'center',600)}
 // right: the message when something is wrong, otherwise the trip limits
 card(1084,10,442,332,n?n[0]:0);if(n){g.globalAlpha=.2;g.fillStyle=n[0];g.fillRect(1084,10,442,332);g.globalAlpha=1;const y=wrap(n[1],1110,66,396,44,ink);wrap(n[2],1110,y+12,396,n[2].length>90?27:32,soft)}else{text('Trip limits',1104,52,32,soft);bars(1104,104,402,84,27)}
 // small pictures for the monitors
 const s=(i,t,k,f)=>{const x=i*256;g.fillStyle=A[k]?.[1]==C.red?'#3a1a1c':'#141c24';g.fillRect(x+3,361,250,143);text(t,x+14,390,24,soft);f(x)},big=v=>x=>{text(v[0],x+14,448,48,ink,'left',600);text(v[1],x+14,488,28,soft)};
 s(0,'Gas turbine','gt',big([rd('mw',fmt(S.mw)+' MW'),rd('rpm',fmt(S.rpm)+' rpm')]));s(1,'Output','all',x=>trend(x+14,402,228,92));s(2,'Limits','',x=>bars(x+14,410,228,32));s(3,'Steam turbine','st',big([rd('st',fmt(S.st)+' MW'),rd('srpm',fmt(S.srpm)+' rpm')]));s(4,'Boiler','hrsg',big([rd('q',fmt(steam())+' kg/s'),rd('q',mw(S.q))]));s(5,'To the grid','yard',big([rd('mw st',A.yard[0]),'400 kV']));
 picT.needsUpdate=true;strip.material.color.set(n?n[0]:C.teal)};
let picAge=9;
box(13,5,9,62,0,28,M.block);
box(9,5.4,7,-38,0,29,M.block);for(let i=0;i<3;i++)box(2.1,3.2,.08,-40.8+i*2.8,0,32.52,M.mid);for(let i=0;i<5;i++)box(1,.7,.08,-41.4+i*1.7,4,32.53,win,false);
// ---- draw the collected parts
for(const [g,m,a,k] of bins.values()){if(k)ph[k]||=[];const im=new T.InstancedMesh(g,m,a.length);a.forEach((x,i)=>im.setMatrixAt(i,x));const see=!ghosts.some(q=>q.m==m&&q.base<1);im.castShadow=im.receiveShadow=see&&m!=win&&m!=win2;im.renderOrder=see?0:2;im.frustumCulled=false;sc.add(im);if(k)ph[k].push(im)}
for(const k in lns){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lns[k],3));const o=new T.LineSegments(g,lineM);sc.add(o);if(k)(ph[k]||=[]).push(o)}
const lampM=new T.PointsMaterial({map:gt,color:'#ffd9a0',size:5,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}),poolM=new T.MeshBasicMaterial({map:gt,color:'#ffb45e',transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}); // street lamps and their light on the ground
{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lamps,3));sc.add(new T.Points(g,lampM))}
{const im=new T.InstancedMesh(new T.PlaneGeometry(13,13).rotateX(-Math.PI/2),poolM,lamps.length/3);for(let i=0;i<lamps.length/3;i++)im.setMatrixAt(i,mx.makeTranslation(lamps[i*3],.13,lamps[i*3+2]));im.frustumCulled=false;im.renderOrder=1;sc.add(im)}
const beacon=[[CX,36.8,0],[22,37,-49],[54,37,-49],[-72,20.3,-24.5],[-72,20.3,-2.5]].map(p=>glow('#ff3b30',2.6,...p));for(const b of beacon)b.material.depthTest=true;
const puff=(x,z,y0,n,h,s0,s1,o)=>{for(let i=0;i<n;i++){const m=new T.SpriteMaterial({map:gt,color:'#c9d4de',transparent:true,opacity:0,depthWrite:false,rotation:i*2.4}),p=new T.Sprite(m);sc.add(p);plume.push({p,x,z,y0,h,s0,s1,o,k:i/n,w:rnd()*6})}};
for(const [x,z] of towers)puff(x,z,34,13,38,13,34,.34);puff(CX,0,36,7,16,2.5,9,.12);
const vapour=plume.length;for(const [x,z] of towers)puff(x,z,6.6,9,24,9,11,.4); // inside the towers, seen when the front is open
const cars=[[17.5+1.1,1,0],[17.5-1.1,-1,60],[-40+1.1,1,100],[-40-1.1,-1,30]].map(([z,d,o])=>{const g=new T.Group();add(new T.BoxGeometry(4.4,1.7,1.7),M.steel,-.5,1.2,0,g);add(new T.BoxGeometry(1.3,1.4,1.7),M.mid,2.5,1,0,g);g.traverse(q=>q.castShadow=false);const l=glow('#fff1cf',3,0,0,0),r=glow('#ff4a35',1.8,0,0,0);l.material.opacity=.9;r.material.opacity=.8;l.material.depthTest=r.material.depthTest=true;l.position.set(3.4,.9,0);r.position.set(-2.8,1,0);g.add(l,r);if(d<0)g.rotation.y=Math.PI;g.position.set(0,0,z);sc.add(g);return{g,d,o,l}});
// Blender models: each named part takes the place of its placeholder, parts the file lacks keep theirs
const kit=()=>{const copies=new Map(),own=(m,k)=>{const id=k+m.uuid;if(!copies.has(id))copies.set(id,m.clone());return copies.get(id)};
 // blades and vanes are drawn only when they can be seen, small parts only while 1 m has at least that many pixels on the screen
 const place=(o,p,into=inner)=>{const u=o.userData;o.castShadow=!(u.small>15);o.receiveShadow=true;p.add(o);
  o.geometry.computeBoundingSphere();const b=o.geometry.boundingSphere.clone().applyMatrix4(o.matrix),at=[o,b.center.add(p.position),b.radius*.6,+u.small];if(u.inside)into.push(at);else if(u.small)small.push(at)};
 const rim=(o,p,x)=>{if(o.userData.outline===false)return;const q=new T.Mesh(o.geometry,dim.get(x));q.matrix.copy(o.matrix);q.matrixAutoUpdate=false;outlines.push(q);p.add(q)};
 // casings fade for X-ray and show the same glowing outline as the placeholders
 const shell=(o,p,x)=>{const m=o.material=own(o.material,'shell');m.side=2;m.transparent=false;m.depthWrite=true;if(!solids.includes(m))solids.push(m);if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals();
  place(o,p);rim(o,p,x)};
 return{own,place,shell,rim}};
const dim=new Map([[XB,xrayMat('#4678a6')],[XA,xrayMat('#a5723a')],[XT,xrayMat('#337d6b')]]); // real casings have an inside and an outside, so the outline is drawn twice
const drop=k=>{for(const g of ph[k]||[])g.removeFromParent()};
const useModel=parts=>{
 const {own,place,shell}=kit(),each=(k,f)=>{for(const o of parts[k]||[])f(o)},mid=o=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrix);
 for(const o of parts.bearings||[])splitMesh(o,c=>c.x<-6.5).forEach((q,i)=>{if(q)(parts['bearing'+(i+1)]||=[]).push(q)});
 for(const k of ['upper','lower','cans','shaft','genRotor','bearing1','bearing2','intake','exhaust','exciter','frame'])if(parts[k])drop(k);
 if(parts.cansUpper||parts.cansLower)drop('cans');
 if(parts.genUpper||parts.genLower)drop('gen');
 each('upper',o=>shell(o,lids,XB));each('lower',o=>shell(o,base,XB));each('genUpper',o=>shell(o,lids,XT));each('genLower',o=>shell(o,base,XT));
 // cans above the shaft lift with the upper casing. A single object with the whole ring is divided at shaft height
 each('cans',o=>{const b=mid(o);if(b.min.y<0&&b.max.y>0&&b.min.z<0&&b.max.z>0)splitMesh(o,c=>c.y>0).forEach((q,i)=>q&&shell(q,i?base:lids,XA));else shell(o,b.min.y+b.max.y>0?lids:base,XA)});
 each('cansUpper',o=>shell(o,lids,XA));each('cansLower',o=>shell(o,base,XA));
 // a material called "Hot blades" glows with the load
 each('shaft',o=>{if(/^hot blades/i.test(o.material.name)){const m=o.material=own(o.material,'hot');if(m.emissive){m.emissive.set('#ff5a14');hotM.push(m)}}place(o,rot)});
 each('genRotor',o=>place(o,rot));each('bearing1',o=>place(o,brgs));for(const k of ['intake','exhaust','exciter','frame','other'])each(k,o=>place(o,base));
 each('bearing2',o=>{const m=o.material=own(o.material,'fault');if(m.emissive){m.emissiveMap=null;m.emissiveIntensity=0;faultM.push(m)}place(o,brgs)});
 R.shadowMap.needsUpdate=true};
const useSteam=parts=>{
 const {place,shell}=kit(),cases={stLpUpper:[lid2,XB],stLpLower:[bas2,XB],stHpUpper:[lid2,XA],stHpLower:[bas2,XA],stGenUpper:[lid2,XT],stGenLower:[bas2,XT],stCross:[lid2,XB]};
 for(const k in parts){drop(k);if(k=='stBearings')for(const q in ph)if(/^stBearing\d/.test(q))drop(q);
  for(const o of parts[k])if(cases[k])shell(o,...cases[k]);else place(o,k=='stShaft'||k=='stGenRotor'?rot2:bas2)}
 R.shadowMap.needsUpdate=true};
// boiler: the front wall fades when the boiler is selected, the other walls only for X-ray. The tubes glow with the heat
const useBoiler=parts=>{
 const {own,place,shell,rim}=kit(),front=parts.hrFront?'hrFront':'hrCasing';
 for(const k in parts)drop(k);if(parts.hrFront)drop('hrCasing');
 for(const k in parts)for(const o of parts[k]){
  if(k==front){const m=o.material=own(o.material,'front');if(!m.transparent){m.side=2;m.transparent=true;ghosts.push({m,keys:['hrsg'],base:1,v:hrWall.v,on:.05,x:.03})}place(o,sc);o.castShadow=!hrCut.open;hrCut.front.push(o);rim(o,sc,XB)}
  else if(k=='hrCasing')shell(o,sc,XB);else if(k=='hrDucts')shell(o,sc,XA);
  else{place(o,sc,hrCut.inside);if(/ tubes$/i.test(o.material.name)&&!tubeM.includes(o.material)){o.material.emissive.copy(o.material.color);tubeM.push(o.material)}}}
 R.shadowMap.needsUpdate=true};
// cooling towers: the file holds one tower, drawn twice, and the pumps. The front panel of the shell fades when the towers are selected
const useTowers=parts=>{
 const {own,place,shell,rim}=kit(),one=/^ctPump/;if(!parts.ctShell)delete parts.ctFront;
 for(const k in parts)drop(k);if(parts.ctPumpBase)for(const k of ['ctPump1','ctPump2'])if(!parts[k])drop(k);
 towers.forEach(([x,z],i)=>{const g=new T.Group();g.position.set(x,0,z);sc.add(g);g.updateMatrixWorld();
  for(const k in parts)if(!i||!one.test(k))for(const q of parts[k]){const o=q.clone();
   if(k=='ctFront'){const m=o.material=own(o.material,'front');if(!m.transparent){m.side=2;m.transparent=true;ghosts.push(ctCut.w={m,keys:['cool'],base:1,v:1,on:.04,x:.03})}place(o,g);ctCut.front.push(o);rim(o,g,XB)}
   else if(k=='ctShell'&&o.userData.outline!==false)shell(o,g,XB);
   else{if(k=='ctPump1'){const m=o.material=own(o.material,'fault');if(m.emissive&&!pumpM.includes(m))pumpM.push(m)}place(o,g,ctCut.inside)}}});
 R.shadowMap.needsUpdate=true};
// switchyard and transformers: only the tanks fade, with X-ray, and show the core and windings
const useYard=parts=>{
 const {place,shell}=kit();for(const k in parts){drop(k);for(const o of parts[k])if(k=='ydTank'&&!o.userData.inside)shell(o,sc,XT);else place(o,sc)}
 R.shadowMap.needsUpdate=true};
// gas supply: filters and heater fade with X-ray. The fire tube in the heater glows with the load
const useGas=parts=>{
 const {own,place,shell}=kit();for(const k in parts){drop(k);for(const o of parts[k]){
  if(/^fire tube/i.test(o.material.name)){const m=o.material=own(o.material,'hot');if(m.emissive&&!hotM.includes(m)){m.emissive.set('#ff5a14');hotM.push(m)}}
  if(k=='gsVessels')shell(o,sc,XB);else if(k=='gsShell')shell(o,sc,XA);else place(o,sc)}}
 R.shadowMap.needsUpdate=true};
// water: walls of the clarifiers, filters, ion exchangers and tanks fade with X-ray, and so does the hall. The bridges of the clarifiers turn
const useWater=parts=>{
 const {place,shell}=kit(),walls=/^wt(Clar|Vessels|Hall|IonShell|Tanks)$/;
 for(const k in parts){drop(k);if(k=='wtIonShell')drop('wtIon');const n=/^wtBridge(\d)/.exec(k),g=n&&turn[n[1]-1];
  for(const o of parts[k]){if(/^water$/i.test(o.material.name))o.material=deep;
   if(g){o.matrix.premultiply(mx.makeTranslation(-g.position.x,0,-g.position.z));place(o,g);o.castShadow=false}else if(walls.test(k))shell(o,sc,XB);else place(o,sc)}}
 R.shadowMap.needsUpdate=true};
// control building: the walls fade with X-ray, the front and the roof of the control room also when it is selected
const useRoom=parts=>{
 const {own,place,shell,rim}=kit();
 for(const k in parts){drop(k);for(const o of parts[k]){
  if(k=='rmFront'){const m=o.material=own(o.material,'front');if(!m.transparent){m.side=2;m.transparent=true;ghosts.push({...rmWall,m})}place(o,sc);o.castShadow=!rmCut.open;rmCut.front.push(o)}
  else if(k=='rmWalls')shell(o,sc,XB);
  else{if(/^status light/i.test(o.material.name)){const m=o.material=own(o.material,'led');if(!ledM.includes(m))ledM.push(m)}place(o,sc,k=='rmDesk'?rmCut.inside:inner)}}}
 R.shadowMap.needsUpdate=true};
// the loading screen (js/loader.js) follows them by the key of their area
modelsIn=Promise.all([['gt','gas-turbine',gtPart,useModel],['st','steam-turbine',stPart,useSteam],['hrsg','boiler',hrPart,useBoiler],['cool','cooling-towers',ctPart,useTowers],['yard','switchyard',ydPart,useYard],['gas','gas-supply',gsPart,useGas],['water','water',wtPart,useWater],['ctl','control-room',rmPart,useRoom]]
 .map(([k,f,sort,use])=>loadModel(`models/${f}.glb`,sort).then(p=>p&&use(p)).catch(e=>console.error(e)).then(()=>loader.part(k,1))));
// gas path particles
const N=1100,pos=new Float32Array(N*3),col=new Float32Array(N*3),pt=Array.from({length:N},()=>({x:lerp(-.5,10,rnd()),a:rnd()*6.283,r:rnd()}));
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pos,3));pg.setAttribute('color',new T.BufferAttribute(col,3));
const pm=new T.PointsMaterial({size:.13,map:gt,vertexColors:true,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
const pts=new T.Points(pg,pm);pts.position.y=AX;pts.frustumCulled=false;sc.add(pts);
const cs=['#4fa8ea','#41d9b5','#ffc05a','#ff6a2a','#c9502e'].map(c=>new T.Color(c)),cx=[-.5,3.1,3.9,4.8,10],tc=new T.Color();

// camera
const cur={t:new T.Vector3(8,5,-17),r:150,th:.75,ph:.95},want={t:cur.t.clone(),r:118,th:.5,ph:1.03};let auto=!calm,W=0,H=0,fit=1;
view=k=>{const [t,r,th,ph]=PARTS[k].v;want.t.set(...t);want.r=r;want.th=th;want.ph=ph;auto=!calm&&k=='all';aim()};
// shadows: sharp when inside a hall, wide for the site
const lit3={gt:[0,0,20,1.6],st:[0,-26,20,1.6],hrsg:[28,0,30,3],cool:[37,-55,36,3.4],yard:[-41,-13,27,3],gas:[27,29,15,1.5],water:[62,-6,22,2.2],ctl:[-6,28,20,1.6],site:[6,-18,88,5]}; // x, z, half width, light distance
const sunAt=new T.Vector3(9,20,13);let aimed=1;const turnSun=()=>{key.position.copy(key.target.position).addScaledVector(sunAt,aimed);R.shadowMap.needsUpdate=true};
let ks='';const aim=()=>{const n=lit3[area()]?area():'site';if(n==ks)return;ks=n;const c=key.shadow.camera,[x,z,w,f]=lit3[n];key.target.position.set(x,0,z);aimed=f;turnSun();c.left=c.bottom=-w;c.right=c.top=w;c.updateProjectionMatrix();key.shadow.normalBias=n=='site'?.25:.04;R.shadowMap.needsUpdate=true};
let side=0,sideR=0; // width covered by the columns, left and right
const size=()=>{W=cv.clientWidth;H=cv.clientHeight;if(!W||!H)return;R.setSize(W,H,false);cam.aspect=W/H;const wide=innerWidth>=1080;side=wide?$('L').offsetWidth+16:0;sideR=wide?$('R').offsetWidth+16:0;const usable=(W-side-sideR)/H;
 if(wide)cam.setViewOffset(W,H,(sideR-side)/2,30,W,H);else cam.clearViewOffset(); // the plant stands between the columns and above the control bar
 fit=Math.max(1,(innerWidth<760?1.3:1.62)/usable);cam.updateProjectionMatrix()};
const roStage=new ResizeObserver(size);roStage.observe(cv);size();
fitView=()=>{if(innerWidth>=1080&&sideR!=$('R').offsetWidth+16)size()}; // the right column is wider while two days are compared
zoom=f=>{auto=false;want.r=clamp(want.r*f,5,170)};
/* camera for a link: gives x, z, distance, turn, tilt when it was moved away from the view of the area, or moves it there */
camView=v=>{if(v){auto=false;const [x,z,r,th,ph]=v;want.t.x=clamp(x,-90,90);want.t.z=clamp(z,-80,45);want.r=clamp(r,5,170);want.th=th%6.2832;want.ph=clamp(ph,.35,1.48);return}
 const [t,r,th,ph]=PARTS[sel].v;if(!auto&&(want.t.x!=t[0]||want.t.z!=t[2]||want.r!=r||want.th!=th||want.ph!=ph))return[want.t.x,want.t.z,want.r,want.th%6.2832,want.ph].map((x,i)=>+x.toFixed(i<3?1:3))};
/* a tap on the plant chooses the area under it, the ground around it included, and inside the hall of the gas turbine the part. Areas: x from, x to, z from, z to. Parts of the gas turbine: x from which each begins */
const LAND={gt:[-16,14,-11,11],st:[-20,17,-38,-14],hrsg:[14,52,-11,11],cool:[8,62,-85,-38.5],yard:[-75,-20,-34,9],gas:[14,41,20,37],water:[48,78,-30,16],ctl:[-19,5,21,35]},ALONG=[['tur',4.7],['bur',3.1],['com',-2.3],['brg',-3.9],['gen',-99]];
camNow=()=>{const r=cv.getBoundingClientRect(),wide=innerWidth>=1080;return{t:cur.t.toArray(),r:cur.r*fit,th:cur.th,ph:cur.ph,x:r.left+W/2-(wide?(sideR-side)/2:0),y:r.top+H/2-(wide?30:0),s:H/2/Math.tan(cam.fov*Math.PI/360)}};
const ray=new T.Raycaster(),seen=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;const m=[o.material].flat()[0];return m.visible!==false&&!(m.transparent&&m.opacity<.4)};
const tap=e=>{const r=cv.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
 const p=ray.intersectObjects(sc.children,true).find(h=>h.object.isMesh&&seen(h.object))?.point;if(!p)return;
 let k=Object.keys(LAND).find(k=>{const [a,b,c,d]=LAND[k];return p.x>a&&p.x<b&&p.z>c&&p.z<d});if(k=='gt'&&area()=='gt')k=p.y>.25?ALONG.find(q=>p.x>q[1])[0]:'';
 if(k&&k!=sel){costOn=washOn=false;pick(k)}};
const ptr=new Map();let pd=0,hit=null; // hit: where and when a single finger went down, until it moves
const pan=(dx,dy)=>{const s=cur.r*fit*.0011,c=Math.cos(cur.th),n=Math.sin(cur.th);want.t.x=clamp(want.t.x-(dx*c+dy*n)*s,-90,90);want.t.z=clamp(want.t.z+(dx*n-dy*c)*s,-80,45)};
cv.addEventListener('contextmenu',e=>e.preventDefault());let pc=null;
cv.addEventListener('pointerdown',e=>{hit=tour<0&&!ptr.size&&!e.button&&[e.clientX,e.clientY,e.timeStamp];tour>=0&&(tour=-1,ui());pc=null;ptr.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);auto=false;pd=0});
cv.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;if(hit&&Math.hypot(e.clientX-hit[0],e.clientY-hit[1])>7)hit=null;const dx=e.clientX-p[0],dy=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);
 if(ptr.size==2){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)want.r=clamp(want.r*pd/d,5,170);pd=d;const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pc)pan(m[0]-pc[0],m[1]-pc[1]);pc=m}else if(e.buttons==2||e.shiftKey)pan(dx,dy);else{want.th-=dx*.007;want.ph=clamp(want.ph-dy*.005,.35,1.48)}});
for(const n of ['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(n=='pointerup'&&hit&&ptr.size==1&&e.timeStamp-hit[2]<450)tap(e);hit=null;ptr.delete(e.pointerId);pd=0;pc=null});
cv.addEventListener('wheel',e=>{e.preventDefault();auto=false;want.r=clamp(want.r*Math.exp(e.deltaY*.001),5,170)},{passive:false});
/* day and night (js/light.js): sun or moon, sky, haze, lamps and windows go gently to the light of the time shown. The shadows are drawn again only when the sun has moved a little, that keeps phones fast */
let sky=null,skyAge=9;const c1=new T.Color(),c2=new T.Color(),blend=(a,b,t,c=c1)=>c.set(a).lerp(c2.set(b),t),sunTo=new T.Vector3(),stage=$('stage');
const relight=(dt,k)=>{
 const t=skyAt(hourNow());t.hall=+['gt','st','ctl'].includes(area());sky||={...t};let d=0;for(const n in t)if(n!='from'){const v=lerp(sky[n],t[n],k);d+=Math.abs(v-sky[n]);sky[n]=v}
 if(sunTo.set(...t.from).angleTo(sunAt)>.045){sunAt.copy(sunTo).setLength(25.5);turnSun()}
 if(d<.0005&&(skyAge+=dt)<1)return;skyAge=0;const {day,sun,moon,low,lamps:on,hall}=sky; // once a second also without a change, for models that have just loaded
 key.intensity=2.7*sun+moon*lerp(1.5,1.9,hall);key.color.copy(sun>0?blend('#fff3e2','#ff8a3c',low*.9):blend('#8fb2ee','#ffdcae',hall)); // inside a hall its lamps shine from above
 hemi.intensity=lerp(.7,.8,day);hemi.color.copy(blend('#4a628f','#b4c4d6',day));
 const night=on>.5,shine=night?(on-.5)*lerp(3,3.4,hall):lerp(.12,1,Math.min(1,day*1.15))*(1-on);sc.environment=night?nightEnv:dayEnv;
 sc.traverse(o=>{for(const m of [o.material||[]].flat())if(m.isMeshStandardMaterial){m.envMapIntensity=shine;if(/^(Lit window|Lamp)/.test(m.name))m.emissiveIntensity=(m.userData.lit??=m.emissiveIntensity)*lerp(.25,1.25,on)}});
 lampM.opacity=on;for(const c of cars)c.l.material.opacity=lerp(.2,.9,on);poolM.opacity=.42*on;win.color.copy(blend('#5d5548','#ffd694',on));win2.color.copy(blend('#5a93b8','#8fd0f5',on));for(const m of [sA,sB])m.emissiveIntensity=.2*on;
 const warmth=low*Math.min(1,day*1.6);blend(blend('#070b13','#2c353f',day).getStyle(),'#4a3428',warmth*.75);sc.fog.color.copy(c1);stage.style.setProperty('--far',c1.getStyle());stage.style.setProperty('--sky',blend(blend('#05070c','#4a5a6b',day).getStyle(),'#a85f38',warmth*.75).getStyle())};
const v3=new T.Vector3();let lastOp=-1;
go=dt=>{
 const k=calm?1:1-Math.exp(-dt*3.2);if(auto)want.th=.5+Math.sin(S.t*.1)*.3;
 cur.t.lerp(want.t,k);cur.r=lerp(cur.r,want.r,k);cur.th=lerp(cur.th,want.th,k);cur.ph=lerp(cur.ph,want.ph,k);
 const r=cur.r*fit;cam.position.set(cur.t.x+r*Math.sin(cur.ph)*Math.sin(cur.th),Math.max(.6,cur.t.y+r*Math.cos(cur.ph)),cur.t.z+r*Math.sin(cur.ph)*Math.cos(cur.th));cam.lookAt(cur.t);sc.fog.near=r+55;sc.fog.far=r+240;
 xr=lerp(xr,xrT,k);op=lerp(op,opT,k);if(Math.abs(op-opT)<.002)op=opT;
 xrayU.k.value=xr;for(const o of outlines)o.visible=xr>.01;const px=(c,q)=>H/Math.max(1,cam.position.distanceTo(c)-q);for(const [o,c,q] of inner)o.visible=(xr>.01||op>0)&&px(c,q)>7;for(const [o,c,q,n] of small){const see=px(c,q)>n;if(o.visible!=see){o.visible=see;if(o.castShadow)R.shadowMap.needsUpdate=true}}for(const m of solids){const tr=xr>.01;if(m.transparent!=tr){m.transparent=tr;m.depthWrite=!tr;m.needsUpdate=true}m.opacity=1-xr*.97}
 lids.position.y=AX+op*3.1;lid2.position.y=SY+op*4.6;
 for(const g of ghosts){const a=g.keys.includes(area()),t=Math.min(a?g.on??.03:g.base,xr>.01?lerp(g.base,g.x??.05,xr):1);g.v=lerp(g.v,t,k);g.m.opacity=g.v;g.m.visible=g.v>.01;if(g.base==1){const d=g.v>.96;if(g.m.depthWrite!=d){g.m.depthWrite=d;g.m.needsUpdate=true}}}if(op!=lastOp){R.shadowMap.needsUpdate=true;lastOp=op}
 for(const c of [hrCut,ctCut,rmCut]){const see=c.w.v<.97;if(see!=c.open){c.open=see;for(const o of c.front)o.castShadow=!see;R.shadowMap.needsUpdate=true}for(const [o] of c.inside)o.visible=see}
 {const q=clamp(S.q/350,0,1);for(const m of tubeM)m.emissive?m.emissiveIntensity=q*.26:m.color.setScalar(.25+.75*q)}
 const sp=S.rpm/3000,lit=on()?.45+.55*share():flame()?.4:0,see=Math.max(xr,op);
 const slow=calm?.6:3.2,spin=n=>dt*Math.max(n/3000*slow,Math.min(n,4)*.08);rot.rotation.x+=spin(S.rpm);rot2.rotation.x+=spin(S.srpm); // a shaft that is only turned slowly is shown a little faster than its share
 const hr=clamp(rejected()/215,0,1.2),mist=clamp(1.3-.02*S.air,.4,1.3); // vapour shows less in warm air
 for(const [i,u] of plume.entries()){const inside=i>=vapour;if(inside&&!(u.p.visible=ctCut.open))continue;if(!calm)u.k=(u.k+dt*.045)%1;const a=u.k,H=u.o>.2?hr*(inside?1:mist):lit*mist,w=inside?.6:1.5;u.p.position.set(u.x-(inside?0:a*a*14)+Math.sin(u.w+a*5)*w,u.y0+a*u.h,u.z+Math.cos(u.w+a*4)*w);u.p.scale.setScalar(lerp(u.s0,u.s1,a));u.p.material.opacity=u.o*Math.min(1,a*7)*(1-a)*H}
 relight(dt,k);
 for(const b of beacon)b.material.opacity=(calm?.7:Math.sin(S.t*2.6)>0?.9:.12)*(.35+.65*sky.lamps);
 if(!calm)for(const c of cars)c.g.position.x=c.d*(((S.t*7+c.o)%150)-75)+6;
 {const e=lerp(hot.emissiveIntensity,lit*.9,k);for(const m of hotM)m.emissiveIntensity=e}gFire.material.opacity=lerp(gFire.material.opacity,lit*see*.6,k);
 for(const f of flows){const s=f[3]=='fuel'?lit:f[3]=='oil'?S.oil/100:f[3]=='steam'?S.q/360:f[3]=='cw'?S.cw/100:f[3]=='raw'||f[3]=='clear'?Math.min(1,hr):f[3]=='pure'?S.q/360:f[3]=='p1'?S.mw/280:f[3]=='p2'?S.st/140:f[3]=='p'?total()/420:1;f[0].offset.x-=dt*s*1.1;f[1].color.copy(f[2]).multiplyScalar(s<.05?.15:.35+.65*s)}
 {const see=screens.visible=strip.visible=rmCut.open&&px(strip.position,0)>5;if(!see)picAge=9;else if((picAge+=dt)>.5){picAge=0;paint()}}
 ledM.forEach((m,i)=>m.emissiveIntensity=calm||Math.sin(S.t*(5+i*3))+Math.sin(S.t*(11-i*4))>-.4?1:.1);
 water.opacity=.8-.45*xr;if(!calm)for(const g of turn)g.rotation.y+=dt*.09;
 {const s=S.cw/100;if(!calm)rainM.map.offset.y+=dt*1.6;rainM.opacity=s<.02?0:.12+.6*s}
 pm.opacity=see*.85;pts.visible=see>.02;
 if(pts.visible){for(let i=0;i<N;i++){const p=pt[i];p.x+=dt*sp*(p.x>4.6?3.4:1.7);p.a+=dt*sp*1.4;if(p.x>10)p.x=-.5;const q=lerp(hub(p.x),tip(p.x),p.r);pos[i*3]=p.x;pos[i*3+1]=Math.cos(p.a)*q;pos[i*3+2]=Math.sin(p.a)*q;
  let j=0;while(j<3&&p.x>cx[j+1])j++;if(flame())tc.copy(cs[j]).lerp(cs[j+1],(p.x-cx[j])/(cx[j+1]-cx[j]));else tc.copy(cs[0]);tc.toArray(col,i*3)}
  pg.attributes.position.needsUpdate=pg.attributes.color.needsUpdate=true}
 const bad=S.mode=='fault'?clamp(S.f/10,.15,1):S.mode=='trip'?1:0,bl=calm?1:.7+.3*Math.sin(S.t*7);
 gBrg.material.opacity=bad*.75*bl;lamp.intensity=bad*40*bl;for(const m of faultM){m.emissive.set('#ff2a1c');m.emissiveIntensity=bad*1.3*bl}
 {const b=rec?0:S.sm=='fault'?clamp(S.g/10,.15,1):S.sm=='trip'?1:0;for(const m of pumpM){m.emissive.set('#ff2a1c');m.emissiveIntensity=b*.8*bl}}
 const w=calm?.5:(S.t*.7)%1;pulse.scale.setScalar(1+w*3.2);pulse.material.opacity=bad*(1-w)*.9;
 rot.position.y=AX+(bad&&!calm?Math.sin(S.t*60)*.012*bad*sp:0);
 R.render(sc,cam);
 // labels: hidden behind the columns and the control bar, kept inside the view, lifted when they would cover each other
 const put=[];
 for(const b of pins){if(b.hidden)continue;const P=PARTS[b.dataset.k],p=P.p,lift=P.u&&(p[0]>-.5||p[0]<-4)?op*3.1:0;v3.set(p[0],p[1]+lift,p[2]).project(cam);const x=(v3.x*.5+.5)*W,y=(-v3.y*.5+.5)*H,off=v3.z>1||x<side+6||x>W-sideR-6||y<safeTop||side>0&&y>H-safeEnd;b.classList.toggle('off',off);if(!off)put.push([b,x,y,b.w])}
 put.sort((a,b)=>b[2]-a[2]);const done=[];
 for(const [b,x,y,w] of put){b.style.transform=`translate(${x}px,${y}px)`;if(!w)continue;
  const X=clamp(x,side+w/2+6,W-sideR-w/2-6);let l=0;while(l<5&&done.some(d=>Math.abs(d[0]-X)<(d[2]+w)/2+5&&Math.abs(d[1]-y+l*31)<31))l++;done.push([X,y-l*31,w]);
  b.classList.toggle('dn',y-l*31-64<safeTop);const c=(X-x|0)+'px',v=l*31+'px';if(b.cx!=c)b.style.setProperty('--x',b.cx=c);if(b.cl!=v)b.style.setProperty('--l',b.cl=v)}
}};
