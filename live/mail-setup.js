// Asks for the mailbox and the addresses and saves them in the home folder. Run: npm run mail. The file stays on this computer and is not in the folder of the project
import {createInterface} from 'node:readline';
import {writeFileSync,chmodSync} from 'node:fs';
import {SETTINGS,rules,mailer,readSettings,whyNot} from './messages.js';

if(+process.versions.node.split('.')[0]<22){console.error(`This needs Node.js 22.19 or newer, here is ${process.versions.node}. Get it from https://nodejs.org`);process.exit(1)}
const HOSTS={'gmail.com':['smtp.gmail.com',465],'googlemail.com':['smtp.gmail.com',465],'yahoo.com':['smtp.mail.yahoo.com',465],'icloud.com':['smtp.mail.me.com',587],'me.com':['smtp.mail.me.com',587],'zoho.com':['smtp.zoho.com',465],'gmx.com':['mail.gmx.com',587],'gmx.net':['mail.gmx.net',587]};
const rl=createInterface({input:process.stdin,output:process.stdout,terminal:process.stdin.isTTY}),lines=[],asking=[];let hide=false,over=false;
if(process.stdin.isTTY){const write=rl._writeToOutput.bind(rl);rl._writeToOutput=s=>{if(!hide||/^\r?\n$/.test(s))write(s)}}
rl.on('line',l=>{asking.length?asking.shift()(l):lines.push(l)});rl.on('close',()=>{over=true;while(asking.length)asking.shift()(null)});rl.on('SIGINT',()=>{console.log('\nStopped. Nothing was saved.');process.exit(1)});
const ask=async(q,secret)=>{rl.setPrompt(q);if(!over)rl.prompt();hide=!!secret;const a=lines.length?lines.shift():over?null:await new Promise(ok=>asking.push(ok));hide=false;if(secret)console.log();if(a===null){console.log('\nStopped. Nothing was saved.');process.exit(1)}return a.trim()};
const isMail=v=>/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(v);
const address=async(q,def)=>{for(;;){const a=await ask(q)||def;if(a&&isMail(a))return a;console.log('  That is not an email address. Try again.')}};

const {TEAM}=rules(),old=readSettings();
console.log('\nEmails of the live program\n\nThe emails are sent from a mailbox of yours. It needs an app password, not your normal password.\nGmail: switch on 2-Step Verification, then make one at https://myaccount.google.com/apppasswords\n');
if(old)console.log('There are settings already. They are replaced at the end.\n');
const mailbox=await address('Mailbox that sends (your email address): '),site=mailbox.split('@')[1].toLowerCase();
if(/^(outlook|hotmail|live|msn)\./.test(site)){console.log('\nOutlook and Hotmail no longer allow app passwords for programs. Use another mailbox, for example Gmail.');process.exit(1)}
let [host,port]=HOSTS[site]||[];
if(!host){host=await ask('Outgoing mail server (SMTP), for example smtp.gmail.com: ');if(!host){console.log('Without a mail server nothing can be sent.');process.exit(1)}port=+(await ask('Its port (Enter: 465): '))||465}
let password=await ask('App password (nothing is shown while you type or paste): ',true);if(host.includes('gmail'))password=password.replace(/\s/g,'');
if(!password){console.log('Without a password nothing can be sent. Nothing was saved.');process.exit(1)}
console.log('\nWho gets the messages?');
const all=await address(`Address for everyone (Enter: ${mailbox}): `,mailbox),roles=Map.groupBy(Object.keys(TEAM),k=>TEAM[k][1]),people={};
const each=/^y/i.test(await ask('Different addresses for different people? (y or Enter for no): '));
for(const [role,parts] of roles){const to=each?await address(`  ${role} (${parts.map(k=>TEAM[k][0]).join(', ')}). Enter: ${all}: `,all):all;for(const k of parts)people[k]={name:role,to}}
const s={mailbox,host,port,password,people};
if(!/^n/i.test(await ask('\nSend one test email to '+mailbox+' now? (Enter for yes, n for no): '))){
 try{await mailer(s).sendMail({from:{name:'Power plant twin',address:mailbox},to:mailbox,subject:'Test: the power plant twin can send emails',text:'This is a test. The live program can send emails from this mailbox.\n'});console.log('Sent. Look in the inbox, also under spam.')}
 catch(e){console.log(`The test email could not be sent: ${whyNot(e)}.`);if(!/^y/i.test(await ask('Save the settings all the same? (y or Enter for no): '))){console.log('Nothing was saved. Run npm run mail to try again.');process.exit(1)}}}
writeFileSync(SETTINGS,JSON.stringify(s,null,1)+'\n',{mode:0o600});try{chmodSync(SETTINGS,0o600)}catch{}
console.log('\nSaved in '+SETTINGS+'\nIt holds the app password, so do not share this file.\nNames and addresses can be changed there. To stop the emails, delete it.\nNow start with: npm run live\n');rl.close();process.exit(0);
