/**
 * The language of «بیبو», without a browser: every phrase is made of dictionary words and has a meaning, and every phrase really
 * sounds different (mel frames compared with DTW: the nearest other phrase must be clearly further away than the same one said
 * again). node bibo-tongue.test.mjs
 */
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const LIB = new URL('../../../themes/kmpr/javascript/games/lib/', import.meta.url), dir = mkdtempSync(join(tmpdir(), 'bibo-')), files = ['foley', 'gapo-tongue', 'gapo-words', 'gapo-dictionary'];
files.forEach((f) => writeFileSync(join(dir, f + '.mjs'), readFileSync(new URL(f + '.js', LIB), 'utf8').replace(/from '\.\/([\w-]+)\.js'/g, "from './$1.mjs'")));
const [{ speak }, { PHRASE, SOUNDS, syllables, letter }, { MEAN }, { WORDS }] = await Promise.all(files.map((f) => import(pathToFileURL(join(dir, f + '.mjs')))));
rmSync(dir, { recursive: true });
let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t); };

const said = Object.entries(PHRASE).flatMap(([k, v]) => v.map(([mood, words]) => ({ k, mood, words })));
const odd = said.filter((p) => p.k !== 'nino' && p.words.split(' ').some((w) => !WORDS[w]));
ok(!odd.length, 'every word is in the dictionary ' + odd.map((p) => p.words));
ok(said.every((p) => syllables(p.words).join('') === p.words && syllables(p.words).length <= 9), 'spelling, at most nine syllables');
ok(Object.keys(PHRASE).every((k) => MEAN[k]), 'every phrase has a meaning');
const idle = Object.keys(WORDS).filter((w) => !said.some((p) => p.words.split(' ').includes(w)));
ok(!idle.length, 'every word can be heard somewhere ' + idle);
ok(!WORDS.nino, '«nino» stays a secret');
const twice = said.filter((p, i) => said.some((q, j) => j < i && q.words === p.words && q.k !== p.k));
ok(!twice.length, 'no two phrases use the same words ' + twice.map((p) => p.words));
ok(new Set(SOUNDS[0].map((c) => letter(c + 'a'))).size === SOUNDS[0].length, 'every letter has its own shape');

const SR = 22050, W = 1024, H = 256, B = 24, mel = (f) => 2595 * Math.log10(1 + f / 700), inv = (m) => 700 * (10 ** (m / 2595) - 1);
const edge = Array.from({ length: B + 2 }, (_, i) => (inv(mel(120) + ((mel(5000) - mel(120)) * i) / (B + 1)) / SR) * W);
const fft = (re, im) => {
	const n = re.length;
	for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
	for (let l = 2; l <= n; l <<= 1) for (let i = 0, a = (-2 * Math.PI) / l; i < n; i += l) for (let j = 0; j < l / 2; j++) {
		const p = i + j, q = p + l / 2, c = Math.cos(a * j), s = Math.sin(a * j), x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
		re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
	}
};
const hear = (syl, o = {}) => {
	const d = speak(syl, { mood: 'calm', sr: SR, ...o })[0], out = [];
	for (let s = 0; s + W < d.length; s += H) {
		const re = Float64Array.from({ length: W }, (_, i) => d[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W))), im = new Float64Array(W), v = [];
		fft(re, im);
		for (let b = 0; b < B; b++) { let e = 0; for (let k = Math.ceil(edge[b]); k < edge[b + 2]; k++) e += (k < edge[b + 1] ? (k - edge[b]) / (edge[b + 1] - edge[b]) : (edge[b + 2] - k) / (edge[b + 2] - edge[b + 1])) * (re[k] ** 2 + im[k] ** 2); v.push(Math.log10(e + 0.05)); }
		out.push(v);
	}
	return out;
};
const far = (a, b) => {
	const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(1e9));
	D[0][0] = 0;
	for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { let s = 0; for (let k = 0; k < B; k++) s += (a[i - 1][k] - b[j - 1][k]) ** 2; D[i][j] = Math.sqrt(s / B) + Math.min(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1]); }
	return D[n][m] / (n + m);
};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const compare = (list, o) => { const A = list.map((s) => hear(s, o)), again = list.map((s) => hear(s, o)); return [mean(A.map((a) => Math.min(...A.filter((b) => b !== a).map((b) => far(a, b))))), mean(A.map((a, i) => far(a, again[i])))]; };
const phrases = said.filter((p) => p.k !== 'nino').filter((_, i) => i % 3 === 0).map((p) => syllables(p.words));
// His voice stays soft, so the tune of a word carries most of the difference. The first voice, one tune for every phrase, had 1.3 and 1.0 here.
for (const [name, list, o, min] of [['phrases', phrases, {}, 2.2], ['words', Object.keys(WORDS).map(syllables), {}, 1.5], ['vowels', [...'aeiou'].map((v) => ['m' + v]), {}, 2.2]]) {
	const [near, same] = compare(list, o);
	ok(near / same >= min, `${name}: the nearest other one is ${(near / same).toFixed(1)}× as far as the same one said again (at least ${min})`);
}
const t0 = performance.now(); for (let i = 0; i < 20; i++) speak(syllables('taro rali bibo tika')); ok((performance.now() - t0) / 20 < 40, `a long phrase is ready in ${((performance.now() - t0) / 20).toFixed(0)} ms`);
console.log(bad ? `${bad} FAILED` : 'all pass'); process.exit(bad ? 1 : 0);
