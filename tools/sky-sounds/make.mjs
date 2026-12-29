#!/usr/bin/env node
/**
 * Sounds of «گشنه‌سواران»: real recordings, cut and levelled into one file.
 *   node make.mjs [folder for the downloads]   → themes/kmpr/public/audio/sky/hunt.mp3 + javascript/games/engines/sky/sounds.js
 * Recordings: Joseph Sardin, BigSoundBank.com (CC0, https://bigsoundbank.com/licenses.html). The saloon piano is played with the
 * piano recordings that are already in public/audio/piano (Salamander Grand Piano, CC-BY 3.0, credit in games/CLAUDE.md).
 * Needs ffmpeg. A piece: [recording, from, length, { rate, vol, mix }] — rate < 1 = lower and slower; mix = more pieces at the same time.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const T = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../themes/kmpr/'), DIR = process.argv[2] || path.join(os.tmpdir(), 'sky-sounds'), SR = 32000;
fs.mkdirSync(DIR, { recursive: true });
const pcm = (file, hp = 0) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-t', '40', '-ac', '1', '-ar', String(SR), ...(hp ? ['-af', `highpass=f=${hp}`] : []), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const got = new Map();
const rec = async (id) => {
	if (got.has(id)) return got.get(id);
	const f = path.join(DIR, `${id}.mp3`);
	if (!fs.existsSync(f)) { const r = await fetch(`https://bigsoundbank.com/UPLOAD/mp3/${id}.mp3`); if (!r.ok) throw new Error(`${id}: ${r.status}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
	got.set(id, pcm(f, 90));
	return got.get(id);
};
const bend = (d, rate) => { const o = new Float32Array(Math.floor(d.length / rate) - 1); for (let i = 0; i < o.length; i++) { const p = i * rate, k = Math.floor(p); o[i] = d[k] + ((d[k + 1] ?? 0) - d[k]) * (p - k); } return o; };
const add = (o, d, at, vol) => { for (let i = 0; i < d.length && i + at < o.length; i++) o[i + at] += d[i] * vol; };
/** Loudest 50 ms → the same for all; a short way in and a soft end. */
const level = (d, out = 0.05) => {
	const w = Math.floor(SR * 0.05); let top = 1e-6;
	for (let i = 0; i < d.length; i += w >> 2) { let s = 0; for (let j = i; j < Math.min(d.length, i + w); j++) s += d[j] * d[j]; top = Math.max(top, Math.sqrt(s / w)); }
	const g = 0.24 / top, n = Math.floor(SR * out);
	return d.map((x, i) => Math.tanh(x * g * 1.05) * Math.min(1, i / 40, (d.length - i) / n));
};
const cut = async ([id, from, len, o = {}]) => {
	const src = await rec(id), a = Math.floor(from * SR), one = level(bend(src.slice(a, a + Math.floor(len * (o.rate || 1) * SR)), o.rate || 1), o.out);
	if (!o.mix) return one;
	const all = await Promise.all(o.mix.map(async ([m, at = 0, vol = 1]) => [await cut(m), Math.floor(at * SR), vol])), sum = new Float32Array(Math.max(one.length, ...all.map(([d, at]) => d.length + at)));
	add(sum, one, 0, o.vol ?? 1); all.forEach(([d, at, v]) => add(sum, d, at, v));
	return level(sum, 0.03);
};

/* ---------- a saloon piano: two strings that do not quite agree ---------- */
const KEYS = { c: 0, ds: 3, fs: 6, a: 9 }, files = fs.readdirSync(path.join(T, 'public/audio/piano')).filter((f) => /^(c|ds|fs|a)\d\.mp3$/.test(f)).map((f) => { const [, k, o] = f.match(/^([a-z]+)(\d)/); return { m: 12 * (+o + 1) + KEYS[k], f }; });
const NAME = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = (s) => NAME[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12 * (+s.slice(-1) + 1), strings = new Map();
const key = (m) => { const s = files.reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a)); if (!strings.has(s.f)) strings.set(s.f, pcm(path.join(T, 'public/audio/piano', s.f))); const d = strings.get(s.f), r = 2 ** ((m - s.m) / 12), a = bend(d.slice(0, SR * 3), r * 1.0035), b = bend(d.slice(0, SR * 3), r * 0.9965); return a.map((x, i) => x + (b[i] || 0)); };
/** notes: 'E5+C5 1' = a chord for one beat, '- 1' = rest; voices play together. */
const tune = (bpm, voices, tail = 0.5) => {
	const beat = 60 / bpm, long = Math.max(...voices.map((v) => v.split(',').reduce((n, x) => n + +x.trim().split(' ')[1], 0))) * beat + tail, o = new Float32Array(Math.floor(long * SR));
	voices.forEach((v, i) => { let t = 0; for (const x of v.split(',')) { const [ns, len] = x.trim().split(' '); if (ns !== '-') for (const n of ns.split('+')) { const d = key(midi(n)), hold = Math.floor((+len * beat * 0.92 + 0.05) * SR), rel = Math.floor(0.09 * SR); add(o, d.slice(0, hold + rel).map((s, j) => s * (j < hold ? 1 : 1 - (j - hold) / rel)), Math.floor((t + (Math.random() - 0.5) * 0.008) * SR + 160), i ? 0.55 : 0.9); } t += +len * beat; } });
	return level(o, 0.25);
};

const BOING = [['2280', 0.165], ['2283', 0.165], ['2284', 0.065], ['2278', 0.205]];
/** name → { vol, as = the arcade's own sound until this file is here, pieces } */
const LIST = {
	twang: { vol: 0.42, pieces: BOING.map(([id, at], i) => ['0549', 0.145, 0.1, { rate: 1.25, vol: 0.9, mix: [[[id, at, 0.3, { rate: 1.12 + i * 0.04, out: 0.2 }], 0, 0.5]] }]) },
	bow: { vol: 0.5, as: 'twang', pieces: [['0549', 0.145, 0.2, { rate: 0.8, mix: [[['0573', 1.41, 0.2, { rate: 1.1, out: 0.12 }], 0.01, 0.45]] }], ['0549', 0.145, 0.2, { rate: 0.88, mix: [[['0572', 1.17, 0.2, { rate: 1.1, out: 0.12 }], 0.01, 0.45]] }]] },
	cork: { vol: 0.52, as: 'pop', pieces: [['0211', 0.015, 0.2], ['0648', 0.255, 0.2], ['0274', 0.025, 0.2], ['0211', 1.425, 0.2]] },
	snipe: { vol: 0.62, as: 'pop', pieces: [['2854', 0.066, 0.95, { out: 0.7, mix: [[['1991', 0.245, 0.34, { out: 0.05 }], 0.46, 0.26]] }], ['2853', 0.056, 0.95, { out: 0.7, mix: [[['1990', 0.37, 0.16, { out: 0.05 }], 0.5, 0.26]] }]] },
	double: { vol: 0.6, as: 'pop', pieces: [['0532', 0.075, 0.7, { out: 0.5 }], ['0532', 1.315, 0.7, { out: 0.5 }], ['0532', 3.545, 0.7, { out: 0.5 }]] },
	winch: { vol: 0.58, as: 'pop', pieces: [['0397', 1.015, 0.8, { rate: 1.08, out: 0.6, mix: [[['1988', 0.32, 0.12, { out: 0.04 }], 0.2, 0.3], [['1989', 0.35, 0.12, { out: 0.04 }], 0.42, 0.34]] }]] }, // once round the hand: open, shut
	shells: { vol: 0.4, as: 'flip', pieces: [['1990', 0.37, 0.2, { out: 0.05, mix: [[['1357', 0.065, 0.5, { out: 0.2 }], 0.44, 0.7]] }], ['1990', 0.37, 0.2, { out: 0.05, mix: [[['1359', 0.065, 0.5, { out: 0.2 }], 0.44, 0.7]] }]] },
	shell: { vol: 0.22, as: 'flip', pieces: [['1356', 0.055, 0.5, { out: 0.2 }], ['1358', 0.045, 0.6, { out: 0.2 }]] },
	bolt: { vol: 0.4, as: 'flip', pieces: [['1991', 0.245, 0.36, { out: 0.06 }]] }, // the long one is loaded
	laser: { vol: 0.34, as: 'zap', pieces: [['1758', 0.018, 0.24, { out: 0.12 }], ['1759', 0.026, 0.24, { out: 0.12 }], ['1760', 0.026, 0.24, { out: 0.12 }], ['1761', 0.026, 0.24, { out: 0.12 }]] }, // a long steel spring, struck
	quack: { vol: 0.42, pieces: [['0276', 18.975, 0.16], ['0276', 19.205, 0.16], ['0276', 19.445, 0.15], ['0276', 1.395, 0.27], ['0276', 2.895, 0.18]] },
	honk: { vol: 0.46, as: 'quack', pieces: [['0276', 18.975, 0.24, { rate: 0.68 }], ['0276', 19.445, 0.22, { rate: 0.64 }], ['0276', 1.395, 0.36, { rate: 0.72 }]] },
	caw: { vol: 0.4, as: 'quack', pieces: [['2764', 0.07, 0.3], ['2765', 0.055, 0.32], ['2766', 0.065, 0.36], ['2767', 0.065, 0.32]] },
	squawk: { vol: 0.32, as: 'quack', pieces: [['2778', 2.575, 0.27], ['2778', 3.955, 0.2], ['2778', 4.685, 0.32]] },
	pop: { vol: 0.5, pieces: [['0551', 0.035, 0.24], ['0551', 0.725, 0.24], ['0551', 1.485, 0.24]] },
	paper: { vol: 0.42, pieces: [['0671', 10.9, 0.26], ['1221', 1.965, 0.16], ['0671', 12.6, 0.26]] },
	metal: { vol: 0.4, pieces: [['1382', 0.125, 0.22], ['1382', 2.005, 0.24], ['1382', 2.955, 0.2], ['1771', 0.065, 0.34]] },
	stones: { vol: 0.46, pieces: [['1022', 1.715, 0.2], ['1022', 4.645, 0.2], ['1022', 11.695, 0.24], ['1022', 0.195, 0.2]] },
	hit: { vol: 0.4, pieces: [['1382', 6.775, 0.14, { rate: 1.3 }], ['1382', 4.855, 0.14, { rate: 1.2 }]] },
	munch: { vol: 0.46, pieces: [['1113', 0.575, 0.3], ['3081', 0.925, 0.36], ['3082', 0.355, 0.32], ['1114', 0.415, 0.36], ['3083', 0.69, 0.4]] },
	coin: { vol: 0.42, pieces: [['0193', 0.27, 0.62, { out: 0.2 }], ['0193', 4.035, 0.5, { out: 0.2 }]] },
	wrong: { vol: 0.44, pieces: [['2281', 0.195, 0.62, { rate: 0.62, out: 0.3 }], ['2282', 0.155, 0.6, { rate: 0.66, out: 0.3 }]] },
	hurt: { vol: 0.42, pieces: [['0476', 0.685, 0.5, { out: 0.2 }], ['2891', 0.955, 0.42, { out: 0.2 }]] }, // it got away: only wings are left
	flip: { vol: 0.34, pieces: [['1193', 5.365, 0.12], ['1193', 9.055, 0.12], ['1193', 7.025, 0.12]] }, // forks
	neigh: { vol: 0.5, as: 'whoosh', pieces: [['0863', 0.17, 2.1, { out: 0.5 }]] }, // the big one comes: the horse has seen it
	bell: { vol: 0.42, as: 'coin', pieces: [['1927', 0.005, 1.3, { out: 0.7 }]] },
	burp: { vol: 0.4, as: 'munch', pieces: [['1709', 0.005, 0.42], ['1710', 0.005, 0.33], ['1708', 0.005, 0.29]] },
	level: { vol: 0.42, pieces: [() => tune(216, ['C5+E5 1, G4 .5, G4 .5, A4+C5 1, G4+B4 1, - 1, B4+G5 1, C5+E5+C6 1.4', 'C3+G3 1, E3 1, F3+A3 1, G2+G3 1, - 1, G2+G3 1, C2+C3+G3 1.4'], 0.45)] },
	end: { vol: 0.44, as: 'level', pieces: [() => tune(232, ['C5 .5, D5 .5, E5+C5 1, G5+E5 1, G5+E5 1.5, A5 .5, G5+E5 1, E5+C5 1, C5 1.5, D5 .5, E5+C5 1, E5+C5 1, D5+B4 1, C5 1, D5+B4 1, G5+B4+D5 1, C5+E5+C6 1.6', '- 1, C3 1, G3+E4 1, G2 1, G3+E4 1, C3 1, G3+E4 1, G2 1, G3+E4 1, C3 1, G3+E4 1, G2 1, G3+F4 1, G2 1, G2+G3 1, C2+C3+G3 1.6'], 0.5)] },
	over: { vol: 0.42, pieces: [() => tune(150, ['G4+E4 1, F#4+D#4 1, F4+D4 1, E4+C#4 .33, F4 .33, E4 .34, E4+C4 1.4', 'C3+G3 1, B2+F#3 1, Bb2+F3 1, A2+E3 1, C2+C3 1.4'], 0.4)] },
};
const map = {}, parts = [], gap = Math.floor(SR * 0.16);
let at = gap;
for (const [name, { vol, as, pieces }] of Object.entries(LIST)) {
	map[name] = { vol, ...(as ? { as } : {}), at: [] };
	for (const p of pieces) { const d = typeof p === 'function' ? p() : await cut(p); parts.push([at, d]); map[name].at.push([+(at / SR).toFixed(3), +(d.length / SR).toFixed(3)]); at += d.length + gap; }
}
const all = new Float32Array(at); parts.forEach(([a, d]) => all.set(d, a));
const dir = path.join(T, 'public/audio/sky'), raw = path.join(DIR, 'all.f32'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(raw, Buffer.from(all.buffer));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '64k', path.join(dir, 'hunt.mp3')]);
fs.writeFileSync(path.join(T, 'javascript/games/engines/sky/sounds.js'), `/** Written by tools/sky-sounds/make.mjs: where each sound is in public/audio/sky/hunt.mp3 ([from, length] in seconds), how loud, and what is played until the file is here. */\nexport const SOUNDS = {\n${Object.entries(map).map(([k, v]) => `\t${k}: ${JSON.stringify(v).replace(/"(\w+)":/g, ' $1: ').replace(/"/g, "'").replace(/^\{ /, '{ ').replace(/\}$/, ' }')},`).join('\n')}\n};\n`);
console.log(`${(at / SR).toFixed(1)} s, ${Math.round(fs.statSync(path.join(dir, 'hunt.mp3')).size / 1024)} KB, ${parts.length} pieces`);
