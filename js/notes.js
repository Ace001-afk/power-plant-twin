/* ---------- shift notes: a text at a moment of a recording, such as "Oil filter changed" ----------
   A note is {t, text}. r.fixed: notes from a column of the recording, r.mine: written on the page or opened from a file of notes. Both stand among the events of the recording with the kind 'n'.
   No page code, so it can be tested in Node */
const NOTE_COLUMN=['note','notes','comment','comments','remark','remarks'],NOTE_LONG=200,NOTE_MOST=2000;
const noteText=s=>[...String(s).replace(/[\s\u0000-\u001f\u007f]+/g,' ').trim()].slice(0,NOTE_LONG).join('');
/* puts the notes among the events. At the same time the readings come first, the end of the recording last */
function bringNotes(r){const rest=r.events.filter(e=>e.k!='n'),all=[...r.fixed,...r.mine].map(q=>({t:q.t,text:'Note: '+q.text,k:'n',note:q}));r.events=[...rest.slice(0,-1),...all,rest.at(-1)].sort((a,b)=>a.t-b.t);return r}
/* adds notes to a recording and gives how many are new. One that is there already is not added again, one outside the recording is left out */
function addNotes(r,list){const has=new Set([...r.fixed,...r.mine].map(q=>q.t+' '+q.text)),fresh=list.filter(q=>q.t>=r.t0&&q.t<=r.t1&&!has.has(q.t+' '+q.text)&&has.add(q.t+' '+q.text));if(r.mine.length+fresh.length>NOTE_MOST)fail(`These are too many notes. A recording can have ${fmt(NOTE_MOST)}.`);r.mine=[...r.mine,...fresh].sort((a,b)=>a.t-b.t);bringNotes(r);return fresh.length}
/* a file of notes has a time and a note in each line, and no output */
const isNotes=q=>q.col('gt_mw')<0&&q.col('st_mw')<0&&q.time>=0&&noteColumn(q)>=0,noteColumn=q=>q.head.findIndex(h=>NOTE_COLUMN.includes(h));
const unlock=s=>/^''?[=+\-@]/.test(s)?s.slice(1):s; // see notesFile()
/* q: table of the file (readTable). {date, list, lost: lines without a time or a text} */
function readNotes(q){const c=noteColumn(q),{date,t}=readTimes(q.rows.map(r=>r[q.time]||'')),list=q.rows.map((r,i)=>({t:t[i],text:noteText(unlock(r[c]||''))})).filter(n=>n.t===n.t&&n.text);if(!list.length)fail('This file holds no notes with a time that can be read.');return{date,list,lost:q.rows.length-list.length}}
/* the file with the notes of a recording, which this page and a spreadsheet can open. Times are written as in the recording, without dates as time of day or, when it is longer than a day, in seconds.
   A text that begins like a formula gets a ' in front, so that a spreadsheet does not run it */
function notesFile(r){const all=[...r.fixed,...r.mine].sort((a,b)=>a.t-b.t),short=all.every(q=>q.t<86400),two=v=>String(v).padStart(2,'0'),time=t=>r.date?new Date(t*1000).toISOString().slice(0,19).replace('T',' '):short?`${two(Math.floor(t/3600))}:${two(Math.floor(t/60)%60)}:${two(Math.floor(t%60))}`:String(+t.toFixed(3));
 return'\uFEFFtime,note\r\n'+all.map(q=>`${time(q.t)},"${(/^[=+\-@]|^'[=+\-@]/.test(q.text)?"'":'')+q.text.replace(/"/g,'""')}"\r\n`).join('')}
