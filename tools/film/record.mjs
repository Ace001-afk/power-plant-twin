// Records shots from the running app, frame by frame on a virtual clock: smooth however slow the computer is.
// node record.mjs <shot ids, comma separated | all>                 full shots at film quality, into the work folder
// node record.mjs <ids | all> --stills 0.3,2,4 [--to folder]        only test pictures at these seconds of each shot, small
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { load, serve, stop, tryLoad, source, ffmpeg } from './plan.mjs';

const [ids = 'all', ...rest] = process.argv.slice(2), opt = n => { const i = rest.indexOf('--' + n); return i < 0 ? null : rest[i + 1]; };
const stills = opt('stills')?.split(',').map(Number), { film, shots, work } = await load(), to = path.resolve(opt('to') ?? path.join(work, 'stills'));
const { chromium } = tryLoad('playwright') ?? tryLoad('playwright-core') ?? {};
if (!chromium) { console.log('Run this first: npm i --no-save playwright-core ffmpeg-static'); process.exit(1); }
fs.mkdirSync(stills ? to : work, { recursive: true });

// ---- before the app starts: its clocks and its dice are ours
const CLOCK = `{
  let a = 20261224; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const RealDate = Date, set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window), setI = window.setInterval.bind(window), clearI = window.clearInterval.bind(window), t0 = RealDate.now();
  let now = 0, n = 0, frames = new Map(), timers = new Map(); const early = new Map(); // early: started while the app was loading, on the real clock
  window.requestAnimationFrame = f => { frames.set(++n, f); return n; }; window.cancelAnimationFrame = i => frames.delete(i);
  performance.now = () => now;
  window.Date = class extends RealDate { constructor(...x) { x.length ? super(...x) : super(t0 + now); } static now() { return t0 + now; } };
  window.setTimeout = (f, ms = 0, ...r) => { if (!film$.held) { const i = set((...x) => { early.delete(i); typeof f === 'function' ? f(...x) : (0, eval)(f); }, ms, ...r); early.set(i, { ms: +ms || 0, f, r }); return i; } timers.set(-(++n), { t: now + Math.max(0, +ms || 0), f, r }); return -n; };
  window.setInterval = (f, ms = 0, ...r) => { if (!film$.held) { const i = setI(f, ms, ...r); early.set(i, { ms: Math.max(4, +ms || 0), f, r, every: true }); return i; } const e = Math.max(4, +ms || 0); timers.set(-(++n), { t: now + e, f, r, every: e }); return -n; };
  window.clearTimeout = window.clearInterval = i => { timers.delete(i); if (i > 0) { early.delete(i); clear(i); clearI(i); } };
  const moving = new WeakMap();
  window.film$ = { held: false, real: () => RealDate.now(), rest: ms => new Promise(r => set(r, ms)), quiet: false,
    hold() { film$.held = true; for (const [i, q] of early) { clear(i); clearI(i); timers.set(i, { t: now + q.ms, f: q.f, r: q.r, every: q.every && q.ms }); } early.clear(); }, // from here on every timer follows the film's clock
    tick(ms) {
      now += ms; for (const [i, q] of [...timers].sort((x, y) => x[1].t - y[1].t)) if (q.t <= now && timers.has(i)) { if (q.every) q.t += q.every; else timers.delete(i); typeof q.f === 'function' ? q.f(...q.r) : (0, eval)(q.f); }
      const L = [...frames.values()]; frames = new Map(); for (const f of L) f(now);
      if (film$.held) for (const m of document.getAnimations()) try { // CSS transitions and animations follow the same clock
        const end = m.effect?.getComputedTiming().endTime ?? 0; if (!moving.has(m)) { if (m.playState !== 'running') continue; m.pause(); moving.set(m, Math.min(+m.currentTime || 0, ms)); }
        const t = moving.get(m) + ms * (m.playbackRate || 1); moving.set(m, t); if (t >= end) { m.finish(); moving.delete(m); } else m.currentTime = t; } catch { /* one that cannot be driven */ }
    } };
}`;

// ---- in the page, once the app is ready: cursor, title, zoom, and one function that draws moment t of a shot
const STAGE = `{
  const css = document.createElement('style'), own = document.createElement('style'); css.textContent = \`*{scrollbar-width:none!important;caret-color:transparent!important}html,body{overflow:hidden!important}
    #film-cursor{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;display:none;pointer-events:none;filter:drop-shadow(0 2px 4px #000a)}#film-ring{position:fixed;width:46px;height:46px;margin:-23px;border-radius:50%;border:3px solid var(--film-accent);z-index:2147483646;display:none;pointer-events:none}
    #film-shade{position:fixed;inset:0;z-index:2147483644;opacity:0;pointer-events:none;background:linear-gradient(20deg,#080b0ee0,#080b0e00 58%)}#film-title{position:fixed;left:64px;bottom:58px;z-index:2147483645;color:#fff;font:600 58px/1.05 var(--film-font);letter-spacing:-.02em;text-shadow:0 2px 24px #0009,0 1px 3px #0008;opacity:0;pointer-events:none}
    #film-title i{display:block;font:500 25px/1.3 var(--film-font);letter-spacing:0;font-style:normal;margin-top:10px;color:#e6ebee}#film-title::before{content:"";display:block;width:54px;height:4px;border-radius:2px;background:var(--film-accent);margin-bottom:18px}
    :root{--film-accent:\${FILM.accent ?? '#1fd8ae'};--film-font:\${FILM.font ?? 'system-ui, sans-serif'}}\${FILM.css ?? ''}\`; document.head.append(css, own);
  const make = (id, h = '') => { const e = document.createElement('div'); e.id = id; e.innerHTML = h; document.documentElement.append(e); return e; };
  const shade = make('film-shade'), title = make('film-title'), ring = make('film-ring'), cur = make('film-cursor', '<svg viewBox="0 0 24 24"><path d="M4 2l0 17 4.6-4 2.9 6.6 3.1-1.4-2.9-6.4 6.1-.4z" fill="#14171a" stroke="#fff" stroke-width="1.6"/></svg>');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => t * t * t * (t * (6 * t - 15) + 10), out = t => 1 - (1 - t) ** 4, mix = (a, b, k) => a + (b - a) * k, last = {};
  const F = window.F = Object.assign(film$, { clamp, ease, mix, keep: {},
    $: q => typeof q === 'function' ? q() : [...document.querySelectorAll(q)].find(e => e.offsetWidth || e.getClientRects().length) ?? document.querySelector(q),
    text: (q, re) => [...document.querySelectorAll(q)].find(e => re.test(e.textContent) && e.getClientRects().length),
    click: q => { const e = F.$(q); if (!e) throw Error('nothing to click: ' + q); e.click(); },
    // wait for something the app works out in real time, such as a worker or a request, while its own clock runs on
    async wait(test, s = 60) { const a = F.real(); while (!await test()) { if (F.real() - a > s * 1000) throw Error('waited too long: ' + test); F.tick(33.333); await F.rest(15); } },
    async run(s) { for (let i = 0; i < s * 30; i++) { F.tick(33.333); if (i % 30 === 29) await F.rest(0); } },
    point(q) { if (Array.isArray(q)) return q; const r = F.$(q)?.getBoundingClientRect(); if (!r?.width) return last[q] ?? [FILM.width / 2, FILM.height / 2]; return last[q] = [r.left + Math.min(r.width * .5, 70), r.top + r.height * .55]; } });
  const between = (L, t) => { let i = 0; while (i < L.length - 2 && L[i + 1][0] <= t) i++; const a = L[i], b = L[Math.min(i + 1, L.length - 1)]; return [a, b, b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0])) : 1]; };
  let S, done, marks;
  F.begin = s => { S = s; done = 0; marks = {}; own.textContent = s.css ?? ''; if (s.title) title.innerHTML = s.title.text + (s.title.sub ? '<i>' + s.title.sub + '</i>' : ''); };
  F.follow = t => S.every?.(clamp(t / (S.long + FILM.fade)), t, F);
  F.draw = async (t, ms) => {
    while (S.at && done < S.at.length && S.at[done][0] <= t + 1e-6) await S.at[done++][1](F);
    if (S.type) for (const q of [S.type].flat()) if (t >= q.start && t < q.end + .1) { const e = F.$(q.into), v = q.text.slice(0, Math.ceil(clamp((t - q.start) / (q.end - q.start)) * q.text.length)); if (e.value !== v) { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); } }
    F.follow(t);
    if (S.zoom) { const W = FILM.width, H = FILM.height, [a, b, k] = between(S.zoom, t), e = ease(k), z = mix(a[1], b[1], e), c = i => { const mid = i === 2 ? W / 2 : H / 2; return a[1] === 1 ? b[i] ?? mid : b[1] === 1 ? a[i] ?? mid : mix(a[i] ?? mid, b[i] ?? mid, e); }, st = document.querySelector(FILM.stage).style; st.transformOrigin = '0 0'; st.transform = z === 1 ? '' : 'translate(' + -c(2) * (z - 1) + 'px,' + -c(3) * (z - 1) + 'px) scale(' + z + ')'; }
    const K = S.cursor; cur.style.display = K && t >= K[0][0] ? 'block' : 'none'; ring.style.display = 'none';
    if (K) { const [a, b, k] = between(K, t), e = ease(k), p = F.point(a[1]), r = F.point(b[1]), x = mix(p[0], r[0], e), y = mix(p[1], r[1], e); let z = 1;
      for (const c of S.clicks ?? []) { const d = t - c; if (Math.abs(d) < .12) z = 1 - .18 * (1 - Math.abs(d) / .12); if (d >= 0 && d < .5) { const m = marks[c] ??= [x, y]; ring.style.display = 'block'; ring.style.left = m[0] + 'px'; ring.style.top = m[1] + 'px'; ring.style.transform = 'scale(' + (.4 + out(d / .5) * 1.1) + ')'; ring.style.opacity = 1 - d / .5; } }
      cur.style.opacity = clamp((t - K[0][0]) / .3); cur.style.transform = 'translate(' + (x - 4) + 'px,' + (y - 2) + 'px) scale(' + z + ')'; }
    if (S.title) { const from = S.title.start ?? .6, e = clamp((t - from) / .9) * (S.title.stay ? 1 : 1 - clamp((t - (S.long - 1)) / .7)); title.style.opacity = shade.style.opacity = e; title.style.transform = 'translateY(' + (1 - out(e)) * 18 + 'px)'; }
    F.tick(ms); };
}`;

await serve(film);
const os = process.platform, card = os === 'win32' ? ['--use-gl=angle', '--use-angle=d3d11'] : os === 'darwin' ? ['--use-angle=metal'] : process.env.FILM_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const channel = process.env.FILM_BROWSER ?? { win32: 'msedge', darwin: 'chrome' }[os];
const browser = await chromium.launch({ ...(channel && { channel }), args: [...card, '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=4096'] });
let said = false, bad = 0;
for (const s of shots.filter(s => ids === 'all' || ids.split(',').some(i => s.id === i || s.id.slice(0, -1) === i))) {
  const file = path.join(work, s.id), sign = `${s.sign} ${s.count}`; if (!stills && fs.existsSync(file + '.done') && fs.readFileSync(file + '.done', 'utf8') === sign) continue;
  const began = Date.now(), scale = stills ? 1 : film.scale, ctx = await browser.newContext({ viewport: { width: film.width, height: film.height }, deviceScaleFactor: scale, reducedMotion: 'no-preference' }), p = await ctx.newPage(); let enc;
  p.setDefaultTimeout(300000); p.on('pageerror', e => console.log(s.id, 'page error:', e.message.slice(0, 200)));
  try {
    await p.addInitScript(CLOCK);
    for (const q of film.patch ?? []) await p.route(q.file, async r => { const a = await r.fetch(), t = await a.text(), u = t.replace(q.find, q.put); if (u === t) console.log('patch found nothing in', q.file); await r.fulfill({ response: a, body: u }); });
    await p.goto(film.url); const a = Date.now();
    while (!await p.evaluate(`(film$.tick(33.333), !!(${film.ready ?? "document.readyState === 'complete'"}))`)) { if (Date.now() - a > 120000) throw Error('the app was not ready after 2 minutes'); await new Promise(r => setTimeout(r, 30)); }
    await p.evaluate(`window.FILM=${source(film)};${STAGE};window.SHOT=${source(s)}`);
    if (!said) { said = true; console.log('drawn by', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })); }
    await p.evaluate(`(async()=>{F.quiet=true;await(${source(film.start ?? (() => {}))})(F);await SHOT.before?.(F);F.hold();F.begin(SHOT);for(let i=0;i<${s.settle ?? 45};i++){F.follow(0);F.tick(1000/60)}await F.rest(60)})()`);
    const want = stills?.filter(t => t < s.long).map(t => Math.round(t * film.fps)), N = want ? Math.max(...want) + 1 : s.count;
    if (!stills) { enc = spawn(ffmpeg(), ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', film.fps, '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 11, '-g', 30, '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', file + '.part.mkv'].map(String), { stdio: ['pipe', 'inherit', 'inherit'] }); enc.over = new Promise(r => enc.on('close', r)); enc.stdin.on('error', () => {}); }
    for (let f = 0; f < N; f++) {
      const on = !want || want.includes(f); await p.evaluate(async ([t, ms, on]) => { F.quiet = !on; await F.draw(t, ms); await F.rest(0); }, [f / film.fps, 1000 / film.fps, on]); if (!on) continue;
      const shot = await p.screenshot({ type: 'jpeg', quality: want ? 85 : 95 });
      if (want) fs.writeFileSync(path.join(to, `${s.id}_${(f / film.fps).toFixed(1).padStart(4, '0')}.jpg`), shot);
      else { if (enc.exitCode !== null) throw Error('the video could not be written. Is the drive full?'); if (!enc.stdin.write(shot)) await Promise.race([new Promise(r => enc.stdin.once('drain', r)), enc.over]); if (f % 10 === 9) fs.writeFileSync(file + '.now', String(f + 1)); }
    }
    if (enc) { enc.stdin.end(); if (await enc.over) throw Error('the video could not be written. Is the drive full?'); fs.renameSync(file + '.part.mkv', file + '.mkv'); fs.writeFileSync(file + '.done', sign); }
    if (stills || !process.env.FILM_QUIET) console.log(s.id, `${((Date.now() - began) / 1000).toFixed(0)} s`);
  } catch (e) { bad++; if (enc) { enc.stdin.destroy(); enc.kill('SIGKILL'); await enc.over; fs.rmSync(file + '.part.mkv', { force: true }); } console.log(`\n${s.id} FAILED`, e.message.slice(0, 400)); }
  fs.rmSync(file + '.now', { force: true }); await ctx.close().catch(() => {});
}
await browser.close(); stop(); process.exit(bad ? 1 : 0);
