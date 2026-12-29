// The film: what is said and what is shown. Times inside a shot are seconds from the start of that shot, "from" is the second of the spoken line.
// Functions run inside the page. start() gives them a few helpers: orbit() moves the camera around the chosen area, hud is the CSS that hides the panels.
const hud = 'header,.side,#ctl,#pins,#zoom,#alarm,#cap{visibility:hidden!important}#stage::after{display:none!important}';
const noPins = '#pins,#zoom{visibility:hidden!important}';
const settle = 200;

export const film = {
  url: 'http://localhost:5199/', serve: 'npx --yes serve -l 5199 .', ready: `typeof rec !== 'undefined' && !document.getElementById('loader') && !document.querySelector('#wait')`,
  out: 'explainer-4k.mp4', accent: '#f2a93b', font: "'Saira Semi Condensed', sans-serif", css: '#link>span:first-child:empty{display:none}',
  // full sharpness, and nothing is drawn for frames that are not photographed. For the film only
  patch: [{ file: '**/js/scene.js', find: 'R.setPixelRatio(Math.min(devicePixelRatio,1.75));', put: 'R.setPixelRatio(devicePixelRatio);{const d=R.render;R.render=(...a)=>{if(!window.F?.quiet)d.apply(R,a)}};' }],
  start: F => {
    lightBy = 'day'; navigator.clipboard && Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } });
    // around the view of the chosen area: a, b are [turn, distance, tilt] at the start and the end
    window.orbit = (k, a, b) => { const [t, r, th, ph] = PARTS[sel].v; camView([t[0], t[2], r * F.mix(a[1], b[1], k), th + F.mix(a[0], b[0], k), ph + F.mix(a[2] ?? 0, b[2] ?? 0, k)]); };
    window.ownFile = async t => { const r = readRecording(await (await fetch('data/example-day.csv')).text(), 'sensor-readings.csv', false); useSource(r, false); showSource(false); setPlaying(false); setTime(r.t0 + t); };
    // readings go in the same way as from the broker, once a second of the film
    window.feed = s => { const f = Math.max(0, s - 40) / 240, q = { bearing2_vibration_mm_s: 2.1 + 13 * f * f + .1 * Math.sin(s * 1.3), bearing2_temp_c: 78 + 38 * f, bearing2_oil_pct: 100 - 38 * Math.min(1, f * 1.6), gt_mw: 264 + .5 * Math.sin(s * 2.1), st_mw: 139.6 + .3 * Math.sin(s * 1.7), gt_rpm: 3000, st_rpm: 3000, fuel_kg_s: 14.36, steam_kg_s: 109, cooling_flow_pct: 100, condenser_mbar: 45.5, load_setpoint_pct: 92, air_temp_c: 15 };
      for (const k in q) takeReading(live.r, 'plant/' + k, q[k].toFixed(2)); addLine(live.r, F.keep.t0 + s); };
    window.goLive = s => { F.keep.t0 = liveNow() - s; live = { r: liveRecording('Live readings'), url: 'ws://localhost:5173/mqtt', client: null, up: true, met: true, timer: 0 }; live.r.made = true;
      for (F.keep.s = 0; F.keep.s < s;) feed(++F.keep.s); $('livegate').value = live.url; useSource(live.r, true); showSource(false); pick('brg'); };
    window.liveTo = s => { while (F.keep.s < s) { feed(++F.keep.s); setTime(rec.t1); } };
  },
};

export const LINES = [
  { say: 'This is a digital twin of a gas power plant. It runs in a normal web browser, on a computer or a phone.', shots: [
    { settle, css: hud, title: { text: 'Gas power plant', sub: 'A digital twin in your browser' }, before: F => pick('all'), every: k => orbit(k, [-.55, .92, .05], [-.2, .74, .12]) },
    { settle, from: 3.3, before: F => pick('all'), every: k => orbit(k, [-.1, 1, 0], [.12, .94, 0]) },
  ] },
  { say: 'Fly to any area: the turbines, the boiler, the cooling towers, the switchyard, the gas and water supply, and the control room.', shots: [
    { settle, css: hud, before: F => pick('all'), every: k => orbit(k, [.3, .8, 0], [.1, .62, .06]) },
    { settle, from: 2.85, css: hud, before: F => pick('gt'), every: k => orbit(k, [-.2, 1.1], [.1, .95]) },
    { settle, from: 4.05, css: hud, before: F => pick('hrsg'), every: k => orbit(k, [-.15, 1.1], [.05, .98]) },
    { settle, from: 5.6, css: hud, before: F => pick('cool'), every: k => orbit(k, [-.15, 1.05], [.05, .95]) },
    { settle, from: 7.5, css: hud, before: F => pick('yard'), every: k => orbit(k, [-.15, 1.05], [.05, .92]) },
    { settle, from: 9.25, css: hud, before: F => pick('gas'), every: k => orbit(k, [-.15, 1.05], [.02, .92]) },
    { settle, from: 10.2, css: hud, before: F => pick('water'), every: k => orbit(k, [-.15, 1.05], [.05, .92]) },
    { settle, from: 11.45, css: hud, before: F => pick('ctl'), every: k => orbit(k, [-.15, 1.05], [.1, .82]) },
  ] },
  { say: 'Switch on X-ray to look through the walls, or open the turbines to see the blades inside.', shots: [
    { settle, css: noPins, before: F => pick('all'), cursor: [[.2, [760, 520]], [.9, '#xray'], [3, '#xray']], clicks: [1.1], at: [[1.1, F => F.click('#xray')]], every: k => orbit(k, [-.1, .9], [.05, .72]) },
    { settle, from: 3.05, css: noPins, before: F => pick('gt'), cursor: [[.1, [820, 540]], [.6, '#open'], [4, '#open']], clicks: [.75], at: [[.75, F => { opT = 1; ui(); }]], every: k => orbit(k, [-.05, .9], [.25, .7]) },
  ] },
  { say: 'Follow the energy from the gas pipe to the power lines, one step at a time.', shots: [
    { settle, css: noPins, before: F => pick('all'), cursor: [[.2, [760, 520]], [.8, '#tour'], [3, '#tour']], clicks: [1], at: [[1, F => F.click('#tour')]] },
    { settle, from: 2.45, css: noPins, before: F => { tour = TOUR.lastIndexOf('yard'); tt = 0; pick('yard', 1); }, every: k => orbit(k, [-.1, 1], [.08, .9]) },
  ] },
  { say: 'Change the load or the air temperature, and every reading follows.', shots: [
    { settle, zoom: [[0, 1], [.8, 1.5, 0, 200]], cursor: [[.1, [560, 480]], [.7, [286, 314]], [.8, [286, 314]], [1.8, [145, 314]], [3, [145, 314]]], every: (k, t, F) => { const e = $('load'); e.value = Math.round(92 - 40 * F.ease(Math.min(1, Math.max(0, t - .8)))); e.oninput({ target: e }); orbit(k, [0, 1], [.06, .97]); } , before: F => pick('all') },
    { settle, from: 1.45, cursor: [[0, [172, 362]], [.3, [172, 362]], [2.1, [291, 362]], [5, [291, 362]]], before: F => { pick('all'); }, zoom: [[0, 1.5, 0, 200], [5, 1.5, 0, 200]], every: (k, t, F) => { const e = $('air'); e.value = Math.round(15 + 25 * F.ease(Math.min(1, Math.max(0, (t - .3) / 1.8)))); e.oninput({ target: e }); orbit(k, [.06, .97], [.12, .94]); } },
  ] },
  { say: 'Now a bearing starts to fail. The early warning comes first, then the alarm, and then the gas turbine trips.', shots: [
    { settle: 60, css: noPins, before: async F => { pick('brg'); await F.run(3); F.click('#fault'); await F.run(1.5); }, every: k => orbit(k, [-.1, 1.05], [.05, .9]) },
    { settle: 20, from: 2.2, css: noPins, before: async F => { pick('brg'); await F.run(3); F.click('#fault'); await F.run(6.2); }, zoom: [[0, 1], [.8, 1.25, 640, 40]], every: k => orbit(k, [.05, .9], [.1, .85]) },
    { settle: 20, from: 4.1, css: noPins, before: async F => { pick('brg'); await F.run(3); F.click('#fault'); await F.run(9.4); showTab('limits'); panels(); }, zoom: [[0, 1.3, 1280, 60], [1.2, 1.5, 1280, 60]], every: k => orbit(k, [.1, .85], [.15, .82]) },
    { settle: 20, from: 5.35, css: noPins, before: async F => { pick('gt'); await F.run(3); F.click('#fault'); await F.run(11.2); pick('gt'); }, every: k => orbit(k, [-.1, .95], [.05, .85]) },
  ] },
  { say: 'The page shows what the fault costs, with prices you can change.', shots: [
    { settle, css: noPins, before: async F => { F.click('#fault'); await F.run(13); pick('gt'); showCost(true); $('R').scrollTop = 0; }, zoom: [[0, 1], [1, 1.5, 1280, 90]], every: k => orbit(k, [0, 1], [.05, .95]) },
    { settle, from: 3.1, css: noPins, before: async F => { F.click('#fault'); await F.run(13); pick('gt'); showCost(true); $('pp').scrollIntoView({ block: 'center' }); }, zoom: [[0, 1.5, 1280, 420], [5, 1.6, 1280, 440]], cursor: [[0, [1000, 300]], [.6, '#pp'], [4, '#pp']], clicks: [.7], every: (k, t) => { orbit(k, [0, 1], [.05, .95]); const e = $('pp'), v = String(t < .8 ? 5000 : Math.min(6500, 5250 + 250 * Math.floor((t - .8) / .14))); if (e.value !== v) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } } },
  ] },
  { say: 'Slow losses count too. A dirty compressor burns more gas, and the page finds the best day to wash it.', shots: [
    { settle, css: noPins, before: async F => { F.click('#fault3'); pick('com'); await F.run(32); }, zoom: [[0, 1], [1.6, 1.4, 1280, 60]], every: k => orbit(k, [-.1, 1.05], [.1, .9]) },
    { settle, from: 5.4, css: noPins, before: async F => { F.click('#fault3'); pick('com'); await F.run(32); washes.ago = 7; showWash(true); washFields(); }, zoom: [[0, 1.1, 1280, 60], [1.2, 1.5, 1280, 90]], every: k => orbit(k, [.1, .9], [.15, .85]) },
  ] },
  { say: 'The maintenance view shows which part needs attention first.', shots: [
    { settle, css: '#zoom{visibility:hidden!important}', before: async F => { pick('all'); showService(true); }, zoom: [[0, 1], [.6, 1], [1.6, 1.4, 1280, 60]], every: k => orbit(k, [.1, 1], [.2, .9]) },
  ] },
  { say: 'In training, a fault is hidden. Read the clues, and find it before the plant trips.', shots: [
    { settle, css: '#zoom{visibility:hidden!important}', before: F => pick('all'), cursor: [[.2, [760, 520]], [.8, '#train'], [3, '#train']], clicks: [1], at: [[1, F => F.click('#train')]], every: k => orbit(k, [0, 1], [.08, .95]) },
    { settle, from: 1.7, css: noPins, before: async F => { F.click('#train'); await F.run(12); pick('gas'); }, zoom: [[0, 1], [1, 1.35, 1280, 60]], every: k => orbit(k, [-.1, 1], [.1, .9]) },
  ] },
  { say: 'Watch a full start, a planned stop, or a whole day on the grid, in fast motion.', shots: [
    { settle, css: noPins, before: async F => { showFilm('start', 3600, false); pick('gt'); }, every: (k, t) => { filmTo(3600 + t * 900); orbit(k, [-.1, 1], [.05, .92]); } },
    { settle, from: 1.9, css: noPins, before: async F => { showFilm('stop', 2400, false); pick('st'); }, every: (k, t) => { filmTo(2400 + t * 500); orbit(k, [-.1, 1], [.05, .92]); } },
    { settle, from: 3.45, css: noPins, before: async F => { lightBy = ''; showFilm('day', 36000, false); pick('all'); }, zoom: [[0, 1], [1, 1.3, 1280, 60]], every: (k, t) => { filmTo(36000 + t * 7000); orbit(k, [0, 1], [.08, .95]); } },
  ] },
  { say: 'The light follows the clock, from sunrise to night.', shots: [
    { settle, css: hud, before: async F => { lightBy = ''; showFilm('day', 20000, false); pick('all'); }, every: k => { filmTo(20500 + k * 58000); orbit(k, [-.5, .85, .1], [.1, .72, .12]); } },
  ] },
  { say: 'Open your own sensor file and play it back. It never leaves your browser. You can add shift notes as you go.', shots: [
    { settle, css: noPins, before: F => { pick('all'); }, zoom: [[0, 1], [.5, 1], [1.2, 1.5, 1280, 30]], cursor: [[.1, [900, 300]], [.5, '#from'], [.8, '#from'], [1.5, '[data-s=file]'], [4, '[data-s=file]']], clicks: [.6, 1.7], at: [[.6, F => F.click('#from')]], every: k => orbit(k, [0, 1], [.05, .97]) },
    { settle, from: 2.95, css: noPins, before: async F => { await ownFile(30000); pick('all'); }, every: (k, t) => { setTime(rec.t0 + 30000 + t * 7000); orbit(k, [0, .95], [.15, .85]); } },
    { settle, from: 5.1, css: noPins, before: async F => { await ownFile(61200); pick('brg'); }, cursor: [[0, [700, 420]], [.5, '#addnote'], [3, '#addnote']], clicks: [.6], at: [[.6, F => F.click('#addnote')]], type: { into: '#notetext', text: 'Oil filter changed', start: 1, end: 2.2 }, zoom: [[0, 1], [.9, 1.45, 640, 660]], every: k => orbit(k, [0, 1], [.06, .95]) },
  ] },
  { say: 'Or put two days side by side, and see what got better and what got worse.', shots: [
    { settle, css: noPins, before: async F => { pick('all'); await twoExamples('later', 43200); setPlaying(false); }, every: (k, t) => { setTime(rec.t0 + 43200 + t * 1500); orbit(k, [0, 1], [.06, .96]); }, zoom: [[0, 1], [2.2, 1], [3.3, 1.45, 1280, 330]] },
  ] },
  { say: 'It can also show live readings. Here, a small program plays the part of the sensors.', shots: [
    { settle, css: noPins, before: async F => {
      goLive(130); },
      zoom: [[0, 1], [.6, 1], [1.4, 1.5, 1280, 0], [3, 1.5, 1280, 0], [4.4, 1]], every: (k, t, F) => { liveTo(130 + t); orbit(k, [-.1, 1], [.1, .85]); } },
  ] },
  { say: 'The readings arrive over MQTT, a common standard for industrial sensors.', shots: [
    { settle, css: noPins, before: async F => { goLive(138); liveForm(); liveSay(); }, zoom: [[0, 1], [.8, 1], [1.7, 1.6, 1280, 20]], cursor: [[.1, [900, 300]], [.6, '#from'], [1.2, '#from'], [2.4, [560, 560]], [9, [560, 560]]], clicks: [.75], at: [[.75, F => showSource(true)]], every: (k, t) => { liveTo(138 + t); orbit(k, [.1, .85], [.2, .78]); } },
  ] },
  { say: 'The plant is a demo and its data is simulated. Open the link, share any view, and explore it yourself.', shots: [
    { settle, css: '#zoom{visibility:hidden!important}', before: F => pick('all'), cursor: [[3.6, [900, 300]], [5, '#copy'], [8, '#copy']], clicks: [5.4], at: [[5.4, F => F.click('#copy')]], zoom: [[0, 1], [1.2, 1], [2.4, 1.4, 1280, 0]], every: k => orbit(k, [0, 1], [.06, .97]) },
    { settle, from: 6.6, css: hud, title: { text: 'Explore it yourself', sub: 'ace001-afk.github.io/power-plant-twin', stay: true }, before: async F => { lightBy = ''; showFilm('day', 64800, false); pick('all'); }, every: k => { filmTo(63500 + k * 4500); orbit(k, [.35, .72, .12], [-.1, .95, .05]); } },
  ] },
];
