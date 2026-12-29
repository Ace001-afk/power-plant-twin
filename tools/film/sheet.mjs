// Puts test pictures on one sheet, so many shots can be checked at a glance. node sheet.mjs <folder> <out.jpg> [shot ids]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ffmpeg } from './plan.mjs';
const [dir, out, ids] = process.argv.slice(2), L = fs.readdirSync(dir).filter(f => /^\d+\w_.*\.jpg$/.test(f) && (!ids || ids.split(',').some(i => f.startsWith(i)))).sort(); if (!L.length) { console.log('no pictures'); process.exit(1); }
const w = 640, h = 360, c = 3, at = L.map((_, i) => `${i % c * w}_${Math.floor(i / c) * h}`).join('|');
execFileSync(ffmpeg(), ['-y', '-v', 'error', ...L.flatMap(f => ['-i', path.join(dir, f)]), '-filter_complex', L.map((_, i) => `[${i}]scale=${w}:${h}[p${i}]`).join(';') + (L.length > 1 ? `;${L.map((_, i) => `[p${i}]`).join('')}xstack=inputs=${L.length}:layout=${at}:fill=black[o]` : ';[p0]null[o]'), '-map', '[o]', '-frames:v', '1', '-update', '1', out]);
L.forEach((f, i) => console.log(`row ${Math.floor(i / c) + 1}, column ${i % c + 1}: ${f}`));
