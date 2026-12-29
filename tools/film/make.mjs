// Makes the whole film: starts the app if needed, records what is missing or changed, joins it. Safe to stop and start again.
// node make.mjs             everything        node make.mjs --redo 07a,12   record these again, for example after the app changed
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { load, serve, stop } from './plan.mjs';

const here = import.meta.dirname, { film, shots, missing, work, end } = await load(), redo = process.argv[process.argv.indexOf('--redo') + 1], has = s => { try { return fs.readFileSync(path.join(work, s.id + '.done'), 'utf8') === `${s.sign} ${s.count}`; } catch { return false; } };
if (missing.length) { console.log('These voice recordings are missing:', missing.join(', ')); process.exit(1); }
fs.mkdirSync(work, { recursive: true }); if (process.argv.includes('--redo')) for (const s of shots) if (redo.split(',').some(i => i === 'all' || s.id === i || s.id.slice(0, -1) === i)) for (const e of ['done', 'joined']) fs.rmSync(path.join(work, `${s.id}.${e}`), { force: true });
const node = (f, a, env) => new Promise(ok => spawn(process.execPath, [path.join(here, f), ...a], { stdio: 'inherit', env: { ...process.env, ...env } }).on('close', ok));
await serve(film);
const total = shots.reduce((a, s) => a + s.count, 0), now = () => shots.reduce((a, s) => { if (has(s)) return a + s.count; try { return a + +fs.readFileSync(path.join(work, s.id + '.now'), 'utf8'); } catch { return a; } }, 0);
for (const s of shots) fs.rmSync(path.join(work, s.id + '.now'), { force: true });
const first = now(), began = Date.now(), free = () => { const d = fs.statfsSync(work); return d.bavail * d.bsize / 1e9; }; console.log(`The film is ${end.toFixed(0)} seconds long, in ${shots.length} shots. It records in the background: no window opens. Keep the computer awake.`);
if (free() < 8) console.log(`Only ${free().toFixed(0)} GB is free on this drive. Free up some space if it stops.`);
const show = setInterval(() => { const n = now(), m = (Date.now() - began) / 60000 * (total - n) / Math.max(1, n - first); process.stdout.write(`\r${Math.floor(100 * n / total)}% done, ${shots.filter(has).length} of ${shots.length} shots${n - first > 60 ? `, about ${m < 1.5 ? 'a minute' : Math.round(m) + ' minutes'} left` : ''}          `); }, process.stdout.isTTY ? 3000 : 60000);
for (let i = 0; i < 3; i++) { const L = shots.filter(s => !has(s)).map(s => s.id); if (!L.length) break; const n = i ? 1 : Math.min(film.parallel, L.length); await Promise.all(Array.from({ length: n }, (_, k) => node('record.mjs', [L.filter((_, j) => j % n === k).join(',')], { FILM_QUIET: '1' }))); } // any that failed are tried again, one at a time
clearInterval(show); stop(); const bad = shots.filter(s => !has(s)).map(s => s.id);
if (bad.length) { console.log('\nThese shots did not work:', bad.join(', '), '\nSend a picture of this window to Claude.'); process.exitCode = 1; }
else { console.log('\nAll shots are recorded. Joining them with the voice and music. This takes a few minutes.'); if (await node('join.mjs', [])) { console.log('Joining did not work. Send a picture of this window to Claude.'); process.exitCode = 1; } else console.log('The film is ready.'); }
