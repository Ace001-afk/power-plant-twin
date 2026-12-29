// Joins the recorded shots with dissolves, mixes the voice over the music, and writes the words as subtitles.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { load, ffmpeg, probe, seconds } from './plan.mjs';

const { film, lines, shots, end, music, missing, work } = await load(), out = path.join(film.root, film.out), soft = process.argv.includes('--no-voice');
if (missing.length && !soft) { console.log('These voice recordings are missing:', missing.join(', ')); process.exit(1); }
const run = a => execFileSync(ffmpeg(), ['-y', '-v', 'error', ...a.map(String)], { stdio: ['ignore', 'inherit', 'inherit'] }), D = Math.round(film.fade * film.fps);
const code = ['-c:v', 'libx264', '-preset', 'medium', '-crf', 17, '-pix_fmt', 'yuv420p', '-r', film.fps, '-video_track_timescale', 15360, '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
shots.forEach((s, i) => { // every shot starts by dissolving out of the end of the one before, unless it says cut: true
  const to = path.join(work, s.id + '.mp4'), mine = path.join(work, s.id + '.mkv'), prev = shots[i - 1], from = prev && path.join(work, prev.id + '.mkv');
  const key = [s.sign, s.count, s.cut, prev?.sign, prev?.keep].join(' '), tag = path.join(work, s.id + '.joined'); if (fs.existsSync(to) && fs.existsSync(tag) && fs.readFileSync(tag, 'utf8') === key) return;
  if (!prev || s.cut) run(['-i', mine, '-frames:v', s.keep, ...code, to]);
  else run(['-i', from, '-i', mine, '-filter_complex', `[0]trim=start_frame=${prev.keep}:end_frame=${prev.keep + D},setpts=PTS-STARTPTS,fps=${film.fps},settb=1/${film.fps}[a];[1]fps=${film.fps},settb=1/${film.fps}[b];[a][b]xfade=duration=${(D - 1) / film.fps}:offset=0[v]`, '-map', '[v]', '-frames:v', s.keep, ...code, to]);
  fs.writeFileSync(tag, key);
});
fs.writeFileSync(path.join(work, 'list.txt'), shots.map(s => `file '${s.id}.mp4'`).join('\n'));

// ---- sound: every line is brought to the same loudness, the music sits well below it and repeats with crossfades
const loud = f => +(probe(['-i', f, '-af', 'ebur128', '-f', 'null', '-']).match(/I:\s+(-?[\d.]+) LUFS/g)?.at(-1).match(/-?[\d.]+/)[0] ?? -20), said = lines.filter(l => l.file), inputs = [], parts = [], names = [];
said.forEach((l, i) => { inputs.push('-i', l.file); parts.push(`[${i}]aresample=48000,volume=${(film.voiceLevel - loud(l.file)).toFixed(2)}dB,adelay=${Math.round(l.start * 1000)}:all=1[v${i}]`); names.push(`[v${i}]`); });
if (music) { const long = seconds(music), X = Math.min(4, long / 4), n = Math.max(1, Math.ceil((end - X) / (long - X))), at = said.length; for (let i = 0; i < n; i++) inputs.push('-i', music); let last = `[${at}]`; for (let i = 1; i < n; i++) { parts.push(`${last}[${at + i}]acrossfade=d=${X}[m${i}]`); last = `[m${i}]`; } parts.push(`${last}aresample=48000,volume=${(film.musicLevel - loud(music)).toFixed(2)}dB,afade=t=in:d=1.2,atrim=0:${end},afade=t=out:st=${end - 3.2}:d=3.2[music]`); names.push('[music]'); }
const sound = path.join(work, 'sound.m4a'); if (names.length) run([...inputs, '-filter_complex', `${parts.join(';')};${names.join('')}amix=inputs=${names.length}:normalize=0,apad=whole_dur=${end},atrim=0:${end},alimiter=limit=0.89:level=false[o]`, '-map', '[o]', '-ac', 2, '-c:a', 'aac', '-b:a', '256k', sound]);
run(['-f', 'concat', '-safe', 0, '-i', path.join(work, 'list.txt'), ...(names.length ? ['-i', sound] : []), '-c', 'copy', '-movflags', '+faststart', out]);

const at = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ','), subs = [];
for (const l of lines) { const L = l.say.split(/(?<=[.?!:])\s+/), all = L.join('').length; let t = l.start; for (const x of L) { const d = l.long * x.length / all; subs.push(`${subs.length + 1}\n${at(t)} --> ${at(t + d - .05)}\n${x}\n`); t += d; } }
fs.writeFileSync(out.replace(/\.\w+$/, '.srt'), subs.join('\n')); console.log(`\n${out}\n${end.toFixed(1)} seconds, ${(fs.statSync(out).size / 1e6).toFixed(0)} MB`);
