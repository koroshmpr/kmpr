#!/usr/bin/env node
/**
 * Sounds of «فایروال»: recordings and own synthesis, cut and levelled into one file.
 *   node make.mjs [folder for the downloads]   → themes/kmpr/public/audio/firewall/city.mp3 + javascript/games/engines/firewall/sounds.js
 * Recordings (guns, bolts, shells, steel, cork): Joseph Sardin, BigSoundBank.com (CC0, https://bigsoundbank.com/licenses.html). Everything else is
 * calculated here: a bullet that flies past, the fall into code, cloth, the blast, the three short tunes. Rain and the hum of the city are made by the
 * browser itself (engines/firewall/air.js). Needs ffmpeg.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const T = path.join(import.meta.dirname, '../../themes/kmpr/'), DIR = process.argv[2] || path.join(os.tmpdir(), 'sky-sounds'), SR = 32000, TAU = Math.PI * 2;
fs.mkdirSync(DIR, { recursive: true });
let s0 = 5; const rnd = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647) * 2 - 1;
const got = new Map();
const rec = async (id) => {
	if (got.has(id)) return got.get(id);
	const f = path.join(DIR, `${id}.mp3`);
	if (!fs.existsSync(f)) { const r = await fetch(`https://bigsoundbank.com/UPLOAD/mp3/${id}.mp3`); if (!r.ok) throw new Error(`${id}: ${r.status}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
	const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-t', '40', '-ac', '1', '-ar', String(SR), '-af', 'highpass=f=70', '-f', 'f32le', '-'], { maxBuffer: 1e9 }), d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
	got.set(id, d); return d;
};
const bend = (d, rate) => Float32Array.from({ length: Math.floor(d.length / rate) - 1 }, (_, i) => { const p = i * rate, k = Math.floor(p); return d[k] + ((d[k + 1] ?? 0) - d[k]) * (p - k); });
/** One pole down, so that nothing hisses or bites. */
const soft = (d, hz) => { const a = 1 - Math.exp((-TAU * hz) / SR); let y = 0, z = 0; return d.map((x) => { y += a * (x - y); z += a * (y - z); return z; }); };
/** The other half: what a phone cannot play is taken out, so that the rest gets loud enough. */
const thin = (d, hz) => { const a = 1 - Math.exp((-TAU * hz) / SR); let y = 0; return d.map((x) => { y += a * (x - y); return x - y; }); };
const level = (d, out = 0.05, to = 0.24) => { const w = Math.floor(SR * 0.05); let top = 1e-6; for (let i = 0; i < d.length; i += w >> 2) { let s = 0; for (let j = i; j < Math.min(d.length, i + w); j++) s += d[j] * d[j]; top = Math.max(top, Math.sqrt(s / w)); } const g = to / top, n = Math.floor(SR * out); return d.map((x, i) => Math.tanh(x * g) * Math.min(1, i / 40, (d.length - i) / n)); };
const mix = (...l) => { const o = new Float32Array(Math.max(...l.map(([d, at = 0]) => d.length + Math.floor(at * SR)))); for (const [d, at = 0, v = 1] of l) { const a = Math.floor(at * SR); d.forEach((x, i) => (o[a + i] += x * v)); } return o; };
const cut = async (id, from, len, { rate = 1, hz = 7000, out = 0.05 } = {}) => { const d = await rec(id), a = Math.floor(from * SR); return level(soft(bend(d.slice(a, a + Math.floor(len * rate * SR)), rate), hz), out); };
const tone = (len, f) => Float32Array.from({ length: Math.floor(len * SR) }, (_, i) => f(i / SR));
/** Noise between two frequencies that move: f(t) = the middle, q = how narrow. */
const wind = (len, f, q, a) => { let lo = 0, band = 0; return tone(len, (t) => { const k = 2 * Math.sin((Math.PI * Math.min(f(t), SR / 7)) / SR); lo += k * band; const hi = rnd() - lo - q * band; band += k * hi; return band * a(t); }); };
const thump = (from, to, len, fall) => { let p = 0; return tone(len, (t) => { p += (TAU * (to + (from - to) * Math.exp(-t * 22))) / SR; return Math.sin(p) * Math.exp(-t * fall) * Math.min(1, t * 900); }); };
/** A struck string or glass: the higher parts die sooner. */
const bell = (hz, len, parts = [[1, 1], [2, 0.35], [3.01, 0.16], [4.1, 0.07]], fall = 4) => tone(len, (t) => parts.reduce((s, [m, v], i) => s + Math.sin(TAU * hz * m * t) * v * Math.exp(-t * fall * (1 + i * 0.7)), 0) * Math.min(1, t * 500));
const note = (m) => 440 * 2 ** ((m - 69) / 12);

const shot = async (id, from, rate, hz) => level(mix([level(thin(thin(await cut(id, from, 0.5, { rate, hz, out: 0.35 }), 260), 200), 0.35), 0, 0.85], [thump(210, 80, 0.2, 20), 0, 0.2]), 0.25);
const past = (f1, f2) => level(wind(0.24, (t) => f1 + (f2 - f1) * (t / 0.24), 0.16, (t) => Math.exp(-(((t - 0.09) / 0.045) ** 2))), 0.05);
const fall = (seed) => { s0 = seed; const keys = [81, 84, 88, 91, 86, 79, 76, 72], bits = []; for (let i = 0; i < 9; i++) bits.push([bell(note(keys[(i + seed) % 8] - i * 1.5), 0.2, [[1, 1], [2.76, 0.18]], 16), i * 0.032 + Math.abs(rnd()) * 0.012, 0.5 - i * 0.035]); return level(mix(...bits, [wind(0.4, (t) => 3200 - t * 5200, 0.5, (t) => Math.exp(-t * 9)), 0, 0.12]), 0.15); };
const cloth = (seed) => { s0 = seed; return level(wind(0.2, (t) => 900 + Math.sin(t * 60) * 250, 0.9, (t) => Math.sin((Math.PI * t) / 0.2) ** 1.5), 0.05); };
const blast = () => { s0 = 77; return level(mix([soft(wind(0.95, (t) => 900 * Math.exp(-t * 4) + 90, 0.8, (t) => Math.exp(-t * 4.5) * Math.min(1, t * 300)), 2600), 0, 1], [soft(wind(0.7, (t) => 1500 * Math.exp(-t * 3) + 300, 0.9, (t) => Math.exp(-t * 7)), 3200), 0, 1.6], [thump(140, 46, 0.6, 7), 0, 0.5]), 0.4); };
/** Two-voice tunes on a plucked low string and a glass, written for this game. [start, midi, length, voice] in beats. */
const tune = (bpm, list) => level(mix(...list.map(([at, m, len, low]) => [low ? soft(bell(note(m), len + 0.5, [[1, 1], [2, 0.6], [3, 0.35], [4, 0.2], [5, 0.12]], 3.2), 1500) : bell(note(m), len + 0.4, [[1, 1], [2, 0.3], [3, 0.14], [4.2, 0.05]], 3.6), (at * 60) / bpm, low ? 0.8 : 0.5])), 0.4);
const click = async (id, from, len, rate) => cut(id, from, len, { rate, hz: 5200 });
const LIST = {
	shot: { vol: 0.42, as: 'pop', pieces: [() => shot('2854', 0.066, 1.12, 5200), () => shot('2853', 0.056, 1.16, 5200), () => shot('2854', 0.066, 1.2, 5000)] }, // the player's own
	theirs: { vol: 0.34, as: 'pop', pieces: [() => shot('0397', 1.015, 1.18, 3000), () => shot('0397', 1.015, 1.28, 3000)] }, // from the other side of the street
	burst: { vol: 0.3, as: 'pop', pieces: [() => shot('0532', 0.075, 1.5, 2600), () => shot('0532', 1.315, 1.58, 2600), () => shot('0532', 3.545, 1.46, 2600)] },
	load: { vol: 0.4, as: 'flip', pieces: [async () => level(mix([await click('1991', 0.245, 0.34, 1), 0], [await click('1988', 0.32, 0.12, 1), 0.36, 0.8]), 0.05)] },
	out: { vol: 0.34, as: 'flip', pieces: [async () => level(mix([await click('1990', 0.37, 0.18, 1), 0], [await cut('1357', 0.065, 0.45, { out: 0.2 }), 0.2, 0.35]), 0.1)] },
	empty: { vol: 0.34, as: 'click', pieces: [() => click('1988', 0.32, 0.12, 1.25), () => click('1989', 0.35, 0.12, 1.25)] },
	past: { vol: 0.34, as: 'whoosh', pieces: [() => past(2600, 900), () => past(2200, 700), () => past(3000, 1000)] },
	fall: { vol: 0.34, as: 'coin', pieces: [() => fall(11), () => fall(28), () => fall(53)] },
	cloth: { vol: 0.24, as: 'whoosh', pieces: [() => cloth(3), () => cloth(9)] },
	clang: { vol: 0.32, as: 'metal', pieces: [() => cut('1382', 0.125, 0.22), () => cut('1382', 2.005, 0.24)] },
	stone: { vol: 0.3, as: 'stones', pieces: [() => cut('1022', 1.715, 0.2), () => cut('1022', 4.645, 0.2)] },
	throw: { vol: 0.3, as: 'whoosh', pieces: [() => { s0 = 21; return level(wind(0.5, (t) => 500 + 700 * Math.sin((Math.PI * t) / 0.5), 0.4, (t) => Math.sin((Math.PI * t) / 0.5)), 0.1); }] },
	boom: { vol: 0.46, pieces: [blast] },
	car: { vol: 0.26, as: 'whoosh', pieces: [() => { s0 = 61; return level(soft(wind(1.7, (t) => 420 - 180 * Math.tanh((t - 0.85) * 4), 0.7, (t) => Math.exp(-(((t - 0.85) / 0.42) ** 2))), 1500), 0.3); }] }, // tyres on a wet road
	hurt: { vol: 0.42, as: 'hit', pieces: [() => level(mix([thump(260, 90, 0.3, 12), 0, 0.7], [soft(wind(0.18, (t) => 950 - t * 2500, 0.7, (t) => Math.exp(-t * 24)), 2400), 0, 2.2]), 0.1)] },
	heart: { vol: 0.32, as: 'coin', pieces: [() => tune(260, [[0, 76, 0.5], [0.7, 83, 1]])] },
	bell: { vol: 0.32, as: 'coin', pieces: [() => tune(200, [[0, 45, 1, 1], [0, 69, 1], [0.5, 76, 1.4]])] },
	boss: { vol: 0.44, as: 'boom', pieces: [() => tune(120, [[0, 33, 2, 1], [0, 40, 2, 1], [0.75, 34, 1, 1], [1.5, 33, 2.4, 1], [1.5, 45, 2, 1], [0, 57, 1.4], [0.75, 58, 1], [1.5, 57, 2], [1.5, 60, 2]])] },
	level: { vol: 0.4, pieces: [() => tune(150, [[0, 45, 1, 1], [0, 69, 0.5], [0.5, 72, 0.5], [1, 52, 1, 1], [1, 76, 0.5], [1.5, 81, 0.5], [2, 41, 1, 1], [2, 79, 0.5], [2.5, 84, 0.5], [3, 45, 2, 1], [3, 52, 2, 1], [3, 81, 2], [3, 88, 2]])] },
	end: { vol: 0.42, as: 'level', pieces: [() => tune(138, [[0, 45, 1, 1], [0, 69, 0.5], [0.5, 72, 0.5], [1, 52, 1, 1], [1, 76, 1], [2, 41, 1, 1], [2, 77, 0.5], [2.5, 81, 0.5], [3, 48, 1, 1], [3, 84, 1], [4, 43, 1, 1], [4, 83, 0.5], [4.5, 79, 0.5], [5, 50, 1, 1], [5, 86, 1], [6, 45, 3, 1], [6, 52, 3, 1], [6, 57, 3, 1], [6, 81, 3], [6, 85, 3], [6, 88, 3]])] },
	over: { vol: 0.4, pieces: [() => tune(104, [[0, 69, 0.6], [0.5, 68, 0.6], [1, 65, 0.8], [0, 45, 1, 1], [1, 41, 1, 1], [2, 40, 2, 1], [2, 64, 2], [2, 47, 2, 1]])] },
};
const map = {}, parts = [], gap = Math.floor(SR * 0.16); let at = gap;
for (const [name, { vol, as, pieces }] of Object.entries(LIST)) { map[name] = { vol, ...(as ? { as } : {}), at: [] }; for (const p of pieces) { const d = await p(); if (!d.every(Number.isFinite)) throw new Error(`${name}: not a number`); parts.push([at, d]); map[name].at.push([+(at / SR).toFixed(3), +(d.length / SR).toFixed(3)]); at += d.length + gap; } }
const all = new Float32Array(at); parts.forEach(([a, d]) => all.set(d, a));
const dir = path.join(T, 'public/audio/firewall'), raw = path.join(DIR, 'city.f32'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(raw, Buffer.from(all.buffer));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '64k', path.join(dir, 'city.mp3')]);
fs.writeFileSync(path.join(T, 'javascript/games/engines/firewall/sounds.js'), `/** Written by tools/firewall-sounds/make.mjs: where each sound is in public/audio/firewall/city.mp3 ([from, length] in seconds), how loud, and what is played until the file is here. */\nexport const SOUNDS = {\n${Object.entries(map).map(([k, v]) => `\t${k}: ${JSON.stringify(v).replace(/"(\w+)":/g, ' $1: ').replace(/"/g, "'").replace(/\}$/, ' }')},`).join('\n')}\n};\n`);
let peak = 0; for (const x of all) peak = Math.max(peak, Math.abs(x));
console.log(`${(at / SR).toFixed(1)} s, ${Math.round(fs.statSync(path.join(dir, 'city.mp3')).size / 1024)} KB, ${parts.length} pieces, peak ${peak.toFixed(2)}`);
