// Turns the film plan (film.mjs) into a timeline: where every spoken line and every shot starts and ends.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
export const tryLoad = name => { for (const at of [import.meta.url, pathToFileURL(process.cwd() + '/').href, '/']) try { return createRequire(at)(name); } catch { /* look in the next place */ } };

let tool;
export function ffmpeg() {
  if (tool) return tool;
  const file = tryLoad('ffmpeg-static');
  if (file && !fs.existsSync(file)) spawnSync(process.execPath, [path.join(path.dirname(file), 'install.js')], { cwd: path.dirname(file), stdio: 'inherit' }); // newer npm versions skip a package's own setup
  tool = file && fs.existsSync(file) ? file : 'ffmpeg';
  try { execFileSync(tool, ['-version'], { stdio: 'ignore' }); } catch { console.log('ffmpeg is missing. Run: npm i --no-save ffmpeg-static'); process.exit(1); }
  return tool;
}
export const probe = args => spawnSync(ffmpeg(), ['-hide_banner', ...args], { encoding: 'utf8', maxBuffer: 1e8 }).stderr;
export const seconds = file => { const m = probe(['-i', file]).match(/Duration: (\d+):(\d+):([\d.]+)/); return m ? m[1] * 3600 + m[2] * 60 + +m[3] : 0; };

// Functions in a shot run inside the page, so they travel as source text.
export const source = v => typeof v === 'function' ? `(${v})` : Array.isArray(v) ? `[${v.map(source)}]` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}:${source(x)}`)}}` : JSON.stringify(v) ?? 'undefined';

export async function load() {
  const { film: own, LINES } = await import(pathToFileURL(path.join(here, 'film.mjs')).href);
  const film = { width: 1280, height: 720, scale: 3, fps: 60, lead: 1, gap: .9, fade: .35, tail: 4, parallel: 3, voiceLevel: -14.8, musicLevel: -29.5, stage: 'body', out: 'explainer-4k.mp4', frames: 'film-work', ...own };
  film.root = path.resolve(here, film.root ?? '../..');
  const voice = f => ['mp3', 'wav', 'm4a'].map(e => path.join(here, 'voice', `${f}.${e}`)).find(f => fs.existsSync(f));
  let t = film.lead; const missing = [];
  const lines = LINES.map((l, i) => {
    const n = String(i + 1).padStart(2, '0'), file = voice(n); if (!file) missing.push(n);
    const long = file ? seconds(file) : l.say.split(/\s+/).length / 2.5, q = { ...l, n, file, long, start: t }; t += long + film.gap; return q; // no recording yet: a guess, so shots can be drafted first
  });
  const end = lines.at(-1).start + lines.at(-1).long + film.tail;
  const shots = lines.flatMap((l, i) => l.shots.map((s, k) => ({ ...s, id: l.n + 'abcdefghijklmnop'[k], start: k ? l.start + s.from : i ? l.start - film.gap / 2 : 0 })));
  shots.forEach((s, i) => { s.long = (shots[i + 1]?.start ?? end) - s.start; if (!(s.long > film.fade * 2)) throw Error(`Shot ${s.id} lasts ${s.long.toFixed(2)} s. Check "from" of it and of the next shot.`); });
  const at = s => Math.round(s * film.fps); // every length comes from rounded absolute times, so rounding never adds up
  shots.forEach((s, i) => { s.keep = at(shots[i + 1]?.start ?? end) - at(s.start); s.count = s.keep + at(film.fade) + 1; });
  const engine = fs.readFileSync(path.join(here, 'record.mjs'), 'utf8'), base = source({ ...film, out: 0, voiceLevel: 0, musicLevel: 0, parallel: 0 });
  for (const s of shots) s.sign = createHash('md5').update(source({ ...s, start: 0 }) + base + engine).digest('hex');
  return { film, lines, shots, end, music: voice('music'), missing, work: path.join(film.root, film.frames) };
}

// Starts the app if it is not running yet. Only an app started here is stopped again.
let server;
export function stop() { if (!server) return; try { process.platform === 'win32' ? spawnSync('taskkill', ['/pid', server.pid, '/t', '/f'], { stdio: 'ignore' }) : process.kill(-server.pid); } catch { /* already gone */ } server = null; }
export async function serve(film) {
  const up = () => fetch(film.url).then(r => r.ok, () => false); if (await up()) return;
  if (!film.serve) { console.log('The app is not running at', film.url); process.exit(1); }
  server = spawn(film.serve, { cwd: film.root, shell: true, stdio: 'ignore', detached: process.platform !== 'win32' }); process.on('exit', stop); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
  for (let i = 0; i < 240; i++) { if (await up()) return; await new Promise(r => setTimeout(r, 250)); } console.log('The app did not start with:', film.serve); process.exit(1);
}
