/* ---------- shift notes on the page (js/notes.js reads and writes them) ----------
   noting: the note in the form. note: the one that is changed, null for a new one, which gets the time shown. run: the recording was playing before.
   The notes that were written here are kept in the browser, by name, start and end of the recording */
let noting=null;
const noteKey=r=>[r.name,r.t0,r.t1].join('|'),keptNotes=()=>{try{const q=JSON.parse(localStorage.getItem('notes')||'{}');return q&&typeof q=='object'?q:{}}catch{return{}}};
/* false when the browser does not keep them */
function keepNotes(r){try{const q=keptNotes();if(r.mine.length)q[noteKey(r)]=r.mine.map(n=>[n.t,n.text]);else delete q[noteKey(r)];localStorage.setItem('notes',JSON.stringify(q));return true}catch{return false}}
/* the notes of a recording that is opened */
function loadNotes(r){if(r.known)return;r.known=true;const l=keptNotes()[noteKey(r)];if(Array.isArray(l))try{addNotes(r,l.filter(n=>Array.isArray(n)&&Number.isFinite(n[0])&&typeof n[1]=='string').map(([t,s])=>({t,text:noteText(s)})).filter(n=>n.text))}catch{}}
/* a dot on the timeline for every note */
function noteDots(){const s=$('line').firstElementChild;s.querySelector('.dots')?.remove();const d=rec?rec.events.filter(e=>e.k=='n').map(e=>`M${((e.t-rec.t0)/(rec.t1-rec.t0)*1000).toFixed(1)} 7h.01`).join(''):'';if(d)s.insertAdjacentHTML('beforeend',`<path class="dots" d="${d}"/>`);noteButtons()}
const noteButtons=()=>{$('keep').hidden=!rec||!!rec.live;$('savenotes').hidden=!rec?.events.some(e=>e.k=='n')};
/* after a change: events, timeline and what is kept */
function notesNow(r){bringNotes(r);const ok=keepNotes(r);told=-1;setTime(recT);noteDots();panels();if(!ok)saidNotes('This browser does not keep notes. Save them to a file.')}
const noteTime=()=>noting.note?noting.note.t:clamp(Math.floor(recT),rec.t0,rec.t1);
function noteLabel(){const t=noteTime();setText($('noteform').querySelector('label b'),`${noting.note?'Note':'New note'} at ${clock(t).slice(0,t%60?8:5)}${day(rec.t0)!=day(rec.t1)?', '+day(t):''}`)}
function writeNote(note=null){noting={note,run:noting?noting.run:playing};setPlaying(false);const f=$('noteform');f.hidden=false;$('notetext').value=note?note.text:'';$('dropnote').hidden=!note;$('addnote').setAttribute('aria-expanded',true);noteLabel();$('notetext').focus({preventScroll:true});if(matchMedia('(max-width:1079px)').matches)f.scrollIntoView({block:'nearest',behavior:calm?'auto':'smooth'})}
function endNote(on){if(!noting)return;const run=noting.run;noting=null;$('noteform').hidden=true;$('addnote').setAttribute('aria-expanded',false);if(on){if(run&&recT<rec.t1)setPlaying(true);$('addnote').focus({preventScroll:true})}}
$('addnote').onclick=()=>noting&&!noting.note?endNote(true):writeNote();
$('noteform').onsubmit=e=>{e.preventDefault();const text=noteText($('notetext').value),r=rec,{note}=noting;if(!text)return $('notetext').focus();
 try{if(note){if(text!=note.text)r.mine=r.mine.map(n=>n==note?{t:note.t,text}:n)}else addNotes(r,[{t:noteTime(),text}])}catch(err){return saidNotes(err.message)}
 endNote(true);notesNow(r)};
$('dropnote').onclick=()=>{rec.mine=rec.mine.filter(n=>n!=noting.note);endNote(true);notesNow(rec)};
$('leavenote').onclick=()=>endNote(true);
$('noteform').onkeydown=e=>{if(e.key=='Escape'){e.stopPropagation();endNote(true)}};
/* a note among the events: shows its moment, one of the own can be changed */
$('log').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=b.note,own=rec.mine.includes(n);endNote();setPlaying(false);setTime(n.t);panels();if(own)writeNote(n)};
$('savenotes').onclick=()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([notesFile(rec)],{type:'text/csv'}));a.href=u;a.download=rec.name.replace(/\.[^.]*$/,'')+'-notes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1e4)};
$('opennotes').onclick=()=>pickFile('');
/* files of notes for the recording that is open. With two days each note goes to the day it belongs to */
function openNotes(files){
 if(!rec||rec.live)fail('This file holds shift notes. Open the recording they belong to first, or choose both files together.');const days=duo?duo.days:[rec],said=[];endNote();
 for(const {name,table} of files){const {date,list,lost}=readNotes(table);if(days.every(r=>r.date!=date))fail(date?'These notes have dates, but the recording has none, so nobody can tell where they belong.':'These notes have no dates, but the recording has, so nobody can tell where they belong.');
  let fresh=0,inside=0;for(const r of days)if(r.date==date){loadNotes(r);fresh+=addNotes(r,list);inside+=list.filter(n=>n.t>=r.t0&&n.t<=r.t1).length;if(r!=rec)keepNotes(r)}
  const n=(v,t='note')=>`${fmt(v)} ${t}${v==1?'':'s'}`,out=Math.max(0,list.length-inside);said.push(`${name}: ${fresh?n(fresh)+' added':'no new notes'}.${out?` ${n(out)} outside the time of this recording left out.`:''}${lost?` ${n(lost,'line')} without a time or a text left out.`:''}`)}
 notesNow(rec);saidNotes(said.join(' '))}
