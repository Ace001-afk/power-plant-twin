/* ---------- what is on show ----------
   Not everything at once: the right column has tabs (on a phone also for the output), the sources stand in a menu under the header, and a phone keeps the less used buttons behind More tools.
   shownTab: 'details' (readings, cost, maintenance, washing, two days, films), 'limits', 'output' or 'events' */
let shownTab='details',toolsOn=false;
function showTab(k){shownTab=k;tabMarks()}
/* a tab without its panel is hidden: no limits on the grid day and with two days, no events in a film. ui() calls this */
function tabMarks(){
 for(const b of $('views').children){const k=b.dataset.v;b.hidden=k!='details'&&$(k).hidden;if(b.hidden&&k==shownTab)shownTab='details'}
 for(const b of $('views').children)b.setAttribute('aria-pressed',b.dataset.v==shownTab);$('app').dataset.tab=shownTab;
 $('views').classList.toggle('one',$('limits').hidden&&$('events').hidden)} // a single tab is not worth a row
$('views').onclick=e=>{const b=e.target.closest('[data-v]');if(b){showTab(b.dataset.v);panels()}};
/* a dot on the tab with the limits: red when one is passed, amber with an early warning. Nothing else, so it cannot give away a hidden fault */
function limitDot(){const d=$('views').querySelector('.dot'),hot=G.some(g=>!S.no.has(g[6])&&tone(g,g[3]())==C.red),k=hot?C.red:soonest()?C.amber:'';d.hidden=!k;d.style.setProperty('--k',k)}
/* moves the view to an area, but leaves the tab as it is: for faults and films, which go on while something else is read */
function follow(k){const t=shownTab;pick(k);showTab(t)}

/* menu with the sources */
function showSource(v){$('source').hidden=!v;$('from').setAttribute('aria-expanded',!!v)}
$('from').onclick=()=>showSource($('source').hidden);
document.addEventListener('pointerdown',e=>{if(!$('source').hidden&&!e.target.closest('#source,#from'))showSource(false)});
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&!$('source').hidden){showSource(false);$('from').focus()}});

/* what became of the notes is told where they are: over the events */
function saidNotes(t){$('notesaid').textContent=t;$('notesaid').hidden=!t;if(t){mailsOn=false;showTab('events')}}

/* phone: four buttons, the others follow with More tools or when one of them is in use */
function toolRow(){const used=costOn||serviceOn||S.drill||!!film;$('acts').classList.toggle('all',toolsOn||used);$('tools').hidden=S.drill||!!film;$('tools').setAttribute('aria-expanded',toolsOn||used)}
$('tools').onclick=()=>{const v=!$('acts').classList.contains('all');toolsOn=v;if(!v){showFilms(false);if(costOn||serviceOn){costOn=serviceOn=false;ui();return}}toolRow()};

/* the filled part of the sliders */
function fillBars(){for(const k of ['load','air']){const e=$(k);e.style.setProperty('--v',(e.value-e.min)/(e.max-e.min))}}
