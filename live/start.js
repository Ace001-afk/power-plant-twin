// Live demo: the page, an MQTT broker and made-up sensors in one program. Run: npm run live
//   --no-sensors  only page and broker, for real sensors
//   --lan         other devices in the network can open the page and send readings. Without it only this computer can
//   --port 5173   of the page, --mqtt 1883 for the sensors
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {createReadStream,statSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

if(+process.versions.node.split('.')[0]<22){console.error(`This needs Node.js 22.19 or newer, here is ${process.versions.node}. Get it from https://nodejs.org`);process.exit(1)}
const {Aedes}=await import('aedes'),{WebSocketServer,createWebSocketStream}=await import('ws'),{startSensors}=await import('./sensors.js'),{startMessages}=await import('./messages.js');
const {values:opt}=parseArgs({options:{'no-sensors':{type:'boolean'},lan:{type:'boolean'},port:{type:'string',default:'5173'},mqtt:{type:'string',default:'1883'}}});
const host=opt.lan?'0.0.0.0':'127.0.0.1',root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

/* the page: only the files it needs */
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.csv':'text/csv','.glb':'model/gltf-binary'};
const web=http.createServer((q,a)=>{
 const none=()=>{a.writeHead(404);a.end('Not found')};let p;try{p=path.normalize(decodeURIComponent(q.url.split(/[?#]/)[0]))}catch{return none()}
 p=p.replace(/^[\\/]+/,'')||'index.html';const type=TYPES[path.extname(p)],file=path.join(root,p);
 if(!type||p!='index.html'&&!/^(css|js|data|models)[\\/]/.test(p)||!file.startsWith(root+path.sep))return none();
 try{const s=statSync(file);if(!s.isFile())return none();a.writeHead(200,{'content-type':type,'content-length':s.size,'cache-control':'no-cache'});q.method=='HEAD'?a.end():createReadStream(file).on('error',()=>a.destroy()).pipe(a)}catch{none()}});

/* the broker. Sensors connect with MQTT, pages with MQTT over a WebSocket at /mqtt. A page can only read, so nothing can be sent to the plant from it */
const broker=await Aedes.createBroker({authorizePublish:(client,packet,done)=>done(client?.page?new Error('pages can only read'):packet.topic=='plant/messages'?new Error('only this program writes the messages'):null)});
const mqttServer=net.createServer(s=>broker.handle(s));
new WebSocketServer({server:web,path:'/mqtt',maxPayload:65536}).on('error',()=>{}).on('connection',(ws,q)=>{const s=createWebSocketStream(ws);s.on('error',()=>{});broker.handle(s,q).page=true});

const listen=(server,port,what,flag)=>new Promise(ok=>{server.on('error',e=>{console.error(e.code=='EADDRINUSE'?`Port ${port} for ${what} is in use. Stop the other program or choose another port, for example ${flag} ${+port+1}`:`${what}: ${e.message}`);process.exit(1)});server.listen(+port,host,ok)});
await listen(mqttServer,opt.mqtt,'the sensors','--mqtt');await listen(web,opt.port,'the page','--port');
const sensors=opt['no-sensors']?null:startSensors(`mqtt://127.0.0.1:${opt.mqtt}`);

/* who must be told (messages.js). It gets what the sensors send, the pages get its list, kept for those that connect later */
const messages=startMessages({planned:!!sensors,show:text=>broker.publish({cmd:'publish',topic:'plant/messages',payload:Buffer.from(text),qos:0,retain:true,dup:false},()=>{})});
broker.on('publish',(packet,client)=>{if(client&&!client.page)messages.take(packet.topic,packet.payload.toString())});

const own=opt.lan?Object.values(os.networkInterfaces()).flat().filter(n=>n.family=='IPv4'&&!n.internal).map(n=>n.address):[];
console.log(`\nOpen   http://localhost:${opt.port}/#live=1`);for(const a of own)console.log(`  or   http://${a}:${opt.port}/#live=1`);
console.log(`Sensors send to mqtt://${own[0]||'localhost'}:${opt.mqtt}, topics plant/<name>`);
if(opt.lan)console.log('Every device in this network can open the page and send readings. There is no password.');
console.log(messages.on?`Emails are on, to ${messages.count} address${messages.count==1?'':'es'}.`:`Emails are off. ${messages.problem||'The page shows who would be told. To send them: npm run mail'}`);
if(sensors){
 console.log('\nThe readings are made up. Type a letter and press Enter:\n  b  bearing fault\n  p  cooling pump fault\n  s  vibration sensor silent, or back\n  n  back to normal\n  q  stop\n');
}else console.log('\nWaiting for real sensors. Type q and press Enter to stop.\n');
const stop=()=>{sensors?.stop();messages.stop();process.exit(0)};
createInterface({input:process.stdin}).on('line',l=>{const k=l.trim().toLowerCase();if(k=='q')return stop();const t=sensors?.act(k);if(t)console.log(t);else if(k)console.log('Unknown letter.')});
process.on('SIGINT',stop);process.on('SIGTERM',stop);
