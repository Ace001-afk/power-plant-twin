/* ---------- Blender models ----------
   loadModel(url, sort) gives {part: [meshes]} or null when there is no usable file, so the placeholder shapes stay.
   Mesh matrices are relative to the model origin. The page always works without any file in models/ */
const glbCode='https://cdn.jsdelivr.net/npm/three@0.159.0/examples/jsm/';

// Blender object names: case, spaces, dots, underscores and .001 endings do not matter
const plainName=n=>n.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace(/[._]\d{3}$/,'').replace(/[^a-z0-9]+/g,' ');

// object name -> part of the gas turbine
function gtPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/\bframe|\bstands?\b|\bskid/)&&!has(/generator/))return'frame';
 if(has(/\bduct/)&&has(/intake|inlet|exhaust/))return has(/exhaust/)?'exhaust':'intake';
 if(has(/exciter/))return'exciter';
 if(has(/bearing/)){const n=s.match(/bearings? ?0*(\d+)/);return n?n[1]=='2'?'bearing2':'bearing1':'bearings'}
 if(has(/generator|\bgen\b/))return has(/rotor|shaft/)?'genRotor':has(/casing|housing|stator/)?has(/lower|bottom/)?'genLower':'genUpper':null;
 if(has(/casing|housing/)&&has(/upper|top/))return'upper';
 if(has(/casing|housing/)&&has(/lower|bottom/))return'lower';
 if(has(/combust|\bcans?\b/))return has(/upper|top/)?'cansUpper':has(/lower|bottom/)?'cansLower':'cans';
 return has(/shaft|rotor|blade/)?'shaft':null}

// object name -> part of the steam turbine, the same keys as its placeholders in scene.js
function stPart(name){
 const s=plainName(name),has=r=>r.test(s),half=has(/lower|bottom/)?'Lower':has(/upper|top/)?'Upper':'';
 if(has(/condenser/))return'stCondenser';
 if(has(/valve/))return'stValves';
 if(has(/crossover/))return'stCross';
 if(has(/exciter/))return'stExciter';
 if(has(/\bframe|\bstands?\b|\bskid/)&&!has(/generator/))return'stFrame';
 if(has(/bearing/)){const n=s.match(/bearings? ?0*(\d+)/);return'stBearing'+(n?n[1]:'s')}
 if(has(/generator|\bgen\b/))return has(/rotor|shaft/)?'stGenRotor':half?'stGen'+half:null;
 if(has(/casing|housing/)&&half)return has(/\blp\b|low pressure/)?'stLp'+half:has(/\b[hi]p\b|(high|intermediate) pressure/)?'stHp'+half:null;
 return has(/shaft|rotor|blade/)?'stShaft':null}

// object name -> part of the boiler
function hrPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/\bframe|platform|stair|railing/)&&!has(/stack/))return'hrFrame';
 if(has(/stack|chimney/))return'hrStack';
 if(has(/\bducts?\b/))return'hrDucts';
 if(has(/casing/))return has(/front/)?'hrFront':'hrCasing';
 if(has(/\bdrums?\b/))return'hrDrums';
 if(has(/pump/))return'hrPumps';
 if(has(/tubes?\b|evaporator|economi|superheater|preheater/))return'hrTubes';
 return has(/pipe/)?'hrPipes':null}

// object name -> part of the cooling towers and their pumps
function ctPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/pump/)){const n=s.match(/pumps? ?0*(\d+)/);return n?n[1]=='1'?'ctPump1':'ctPump2':'ctPumpBase'}
 if(has(/stair|ladder|platform|railing/))return'ctAccess';
 if(has(/shell/))return has(/front/)?'ctFront':'ctShell';
 if(has(/\bfill|spray|eliminator/))return'ctFill';
 if(has(/column/))return'ctColumns';
 if(has(/basin/))return'ctBasin';
 return has(/pipe/)?'ctPipes':null}

// object name -> part of the switchyard
function ydPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/pylon|earth wire/))return'ydPylon';
 if(has(/station transformer|switchgear/))return'ydStation';
 if(has(/transformer/)&&!has(/current|sign/))return has(/tank/)?'ydTank':'ydTrafo';
 if(has(/\bducts?\b/))return'ydDucts';
 if(has(/gantry/))return'ydGantry';
 if(has(/bus ?bar/))return'ydBus';
 if(has(/\bbay\b|breaker|disconnector|arrester|current transformer/))return'ydBay';
 if(has(/\bhouse\b/))return'ydHouse';
 if(has(/fence|gate\b/))return'ydFence';
 return has(/ground|trench|\bsigns?\b/)?'ydGround':null}

// object name -> part of the gas supply
function gsPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/fence|gate\b/))return'gsFence';
 if(has(/ground|\bsigns?\b/))return'gsGround';
 if(has(/house/))return'gsHouse';
 if(has(/filter/))return has(/shell/)?'gsVessels':'gsFilters';
 if(has(/heater/))return has(/shell/)?'gsShell':'gsHeater';
 if(has(/meter/))return'gsMeters';
 if(has(/vent|drain|tank/))return'gsVent';
 return has(/valve|regulator|pipe|skid/)?'gsLines':null}

// object name -> part of the water area
function wtPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/ground|\bsigns?\b|reservoir/))return'wtGround';
 if(has(/clarifier/)){const n=s.match(/clarifier 0*(\d+)/);return n&&has(/bridge|scraper/)?'wtBridge'+n[1]:has(/wall/)?'wtClar':'wtClarParts'}
 if(has(/intake/))return'wtIntake';
 if(has(/chemical/))return'wtChem';
 if(has(/basin/))return'wtBasin';
 if(has(/sand filter/))return has(/shell/)?'wtVessels':'wtFilters';
 if(has(/ion exchanger/))return has(/shell/)?'wtIonShell':'wtIon';
 if(has(/osmosis|\bhall\b/))return has(/shell/)?'wtHall':'wtRo';
 if(has(/\btanks?\b|pure water level/))return has(/shell/)?'wtTanks':'wtTankParts';
 if(has(/pumps?\b|cabinet/))return'wtPumps';
 return has(/valve|pipe/)?'wtPipes':null}

// object name -> part of the control building
function rmPart(name){
 const s=plainName(name),has=r=>r.test(s);
 if(has(/ground|garden|\bsigns?\b/))return'rmGround';
 if(has(/control room (front|roof)/))return'rmFront';
 if(has(/generator/))return'rmGen';
 if(has(/mast/))return'rmMast';
 if(has(/\bcars?\b/))return'rmCars';
 if(has(/equipment|batter|lobby/))return'rmEquip';
 if(has(/roof units/))return'rmUnits';
 if(has(/control building/))return has(/walls/)?'rmWalls':has(/stairs/)?'rmDesk':'rmFloor';
 return has(/control room/)?'rmDesk':null}

// one mesh -> two that share the vertices, by the centre of each triangle. first(v) says which side
function splitMesh(mesh,first){
 const g=mesh.geometry,p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count,out=[[],[]],v=new THREE.Vector3(),c=new THREE.Vector3();
 for(let i=0;i<n;i+=3){const t=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);c.set(0,0,0);for(const j of t)c.add(v.fromBufferAttribute(p,j));
  out[first(c.divideScalar(3).applyMatrix4(mesh.matrix))?0:1].push(...t)}
 return out.map(a=>{if(!a.length)return null;const h=g.clone();h.setIndex(a);const o=mesh.clone();o.geometry=h;return o})}

async function loadModel(url,sort){
 let buf;
 try{const r=await fetch(url);if(!r.ok)throw 0;buf=await r.arrayBuffer();
  if(new TextDecoder().decode(buf.slice(0,4))!='glTF')throw 0}catch{console.info(url+' not found, using the placeholder shapes');return null}
 try{
  const [{GLTFLoader},{MeshoptDecoder}]=await Promise.all(['loaders/GLTFLoader.js','libs/meshopt_decoder.module.js'].map(f=>import(glbCode+f)));
  const root=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buf,'')).scene,parts={},other=new Set();
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh)return;
   // userData.name is the untouched Blender object name. A mesh without a known name takes the one of its parent
   let k=null,label='';for(let q=o;q&&!k;q=q.parent){const n=q.userData.name;if(n){label||=n;k=sort(n)}}
   if(!k){other.add(label);k='other'}
   // an object with several materials arrives as a group of meshes that holds the custom properties
   const m=o.clone(false),u=m.userData={};for(let q=o;q;q=q.parent)for(const n in q.userData)u[n]??=q.userData[n];m.matrix.copy(o.matrixWorld);m.matrixAutoUpdate=false;(parts[k]||=[]).push(m)});
  if(Object.keys(parts).every(k=>k=='other')){console.warn(url+' has no part names the page knows, using the placeholder shapes. Names found: '+[...other].join(', '));return null}
  if(other.size)console.warn(url+': these objects match no part name and will not move or fade: '+[...other].join(', '));
  return parts}
 catch(e){console.warn(url+' could not be loaded, using the placeholder shapes',e);return null}}
