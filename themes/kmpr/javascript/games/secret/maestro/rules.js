/**
 * Rules of «استاد بیبو», pure (no page, no sound; tools/game-qc/new-games/gapo-maestro.test.js runs them in Node).
 * A phrase is eight beats (two bars) with one chord for every two beats. Notes: { k, t, d } = key (0 … 7 = do … high do), beat, length.
 */
const NAME = 'cdefgabC';
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
export const LEN = 8;
export const midi = (k, low) => (low ? 48 : 60) + SCALE[k];
/** 'e1 g.5 -2' → notes; «-» is silence. */
export const parse = (s) => { let t = 0; const out = []; (s || '').split(' ').filter(Boolean).forEach((q) => { const k = NAME.indexOf(q[0]), d = parseFloat(q.slice(1)); if (k >= 0) out.push({ k, t, d }); t += d; }); return out; };
export const beats = (s) => (s || '').split(' ').filter(Boolean).reduce((n, q) => n + parseFloat(q.slice(1)), 0);

/**
 * What a phrase means for the two of them. show: what he plays first (at: the key he points at, gap: he forgot it) · ask: what the player
 * has to play · his: what he plays meanwhile · free: [from, to] in beats, anything goes.
 */
export function lay(P, keys) {
	const all = parse(P.n), mode = P.mode || 'plain', o = { mode, low: !!P.low, ch: P.ch.split(' '), show: all, ask: all, his: [], free: null };
	if (mode === 'free') Object.assign(o, { show: [], ask: [], free: [0, LEN] });
	if (mode === 'forget') o.show = all.map((n, i) => (P.gap.includes(i) ? { ...n, gap: true } : n));
	if (mode === 'blind') o.show = all.map((n) => ({ ...n, at: keys[keys.indexOf(n.k) + P.off] }));
	if (mode === 'duo') { o.his = all.filter((n) => n.t < 4); o.ask = all.filter((n) => n.t >= 4); if (P.open) Object.assign(o, { ask: [], show: [], free: [4, LEN] }); }
	if (mode === 'left') o.his = parse(P.m);
	if (mode === 'back') o.show = [...all].reverse().map((n, i, a) => ({ k: n.k, t: i, d: i === a.length - 1 ? 2 : 1 }));
	return o;
}

/** Follows the player through the notes that are asked for. Two touches of one finger that trembled count once. */
export function ear(ask) {
	let i = 0, times = [], last = -9;
	return {
		get i() { return i; }, get times() { return times; }, get next() { return ask[i]; },
		hear(k, t) {
			if (i && t - last < 0.14 && k === ask[i - 1].k && !(ask[i] && ask[i].k === k)) return 'same';
			if (!ask[i] || k !== ask[i].k) return 'wrong';
			i++; times.push(t); last = t;
			return i === ask.length ? 'done' : 'right';
		},
		again() { i = 0; times = []; last = -9; },
	};
}

/**
 * The player's own time (seconds) laid on the beats: his speed is taken out, his way of playing stays.
 * err: how far a note is from its place on average, in beats. good: praised.
 */
export function fit(times, ask, spb) {
	const n = ask.length;
	if (n < 2) return { notes: ask.map((q) => ({ ...q })), err: 0, good: true };
	const u = times.map((t) => t / spb), b = ask.map((q) => q.t), mu = u.reduce((a, v) => a + v, 0) / n, mb = b.reduce((a, v) => a + v, 0) / n;
	const vb = b.reduce((a, v) => a + (v - mb) ** 2, 0), slope = Math.max(0.45, Math.min(3, b.reduce((a, v, i) => a + (v - mb) * (u[i] - mu), 0) / vb));
	const off = u.map((v, i) => (v - mu) / slope + mb - b[i]), err = off.reduce((a, v) => a + Math.abs(v), 0) / n;
	let t = -1;
	const notes = ask.map((q, i) => { t = Math.max(t + 0.08, 0, q.t + Math.max(-0.3, Math.min(0.3, off[i])) * 0.8); return { k: q.k, t, d: q.d }; });
	return { notes, err, good: err < 0.21 };
}
/** What was played in a free bar: half way to the nearest quarter of a beat, and every note rings until the next one. */
export function loose(raw, [from, to]) {
	const a = raw.filter((q) => q.t < to - from).slice(0, 24).map((q) => { const t = q.t + (Math.round(q.t * 4) / 4 - q.t) * 0.5; return { k: q.k, t: from + Math.max(0, t) }; });
	return ring(a, to);
}
const ring = (a, to = LEN) => a.map((q, i) => ({ ...q, d: Math.max(0.25, Math.min(3, (a[i + 1] ? a[i + 1].t : to) - q.t)) }));

/** One star for finishing, one for few mistakes, one for good time. */
export const LIMIT = 2;
export const stars = ({ mistakes, good, asked }) => 1 + (mistakes <= LIMIT ? 1 : 0) + (asked && good / asked >= 0.6 ? 1 : 0);

/** A song as a short string: three letters a note, «.» between the phrases. */
export const pack = (song) => song.map((p) => p.map((q) => q.k + Math.max(0, Math.min(1295, Math.round(q.t * 100))).toString(36).padStart(2, '0')).join('')).join('.');
export const unpack = (s) => (typeof s === 'string' ? s.split('.').map((p) => ring((p.match(/[0-7][0-9a-z]{2}/g) || []).map((q) => ({ k: Number(q[0]), t: parseInt(q.slice(1), 36) / 100 })))) : null);

export const CHORD = { C: [36, 48, 52, 55], Dm: [38, 50, 53, 57], Em: [40, 47, 52, 55], F: [41, 48, 53, 57], G: [43, 47, 50, 55], Am: [45, 48, 52, 57] };
/** Keys that fit a chord (they glow while the player may play anything). */
export const TONE = { C: [0, 2, 4, 7], Dm: [1, 3, 5], Em: [2, 4, 6], F: [3, 5, 7, 0], G: [1, 4, 6], Am: [0, 2, 5, 7] };
/**
 * The whole band: song = [{ P, notes (the player), keys, bpm }] → { list, bars, end } in seconds.
 * list: { t, i (instrument), m (midi), v, len } sorted; notes to see carry p (phrase) and k. style: stroll, arp or hop.
 */
export function arrange(song, style, open) {
	const list = [], bars = [];
	let T = 0;
	const put = (t, i, m, v, len = 1, more = {}) => list.push({ t, i, m, v, len, ...more });
	song.forEach(({ P, notes, bpm }, p) => {
		const s = 60 / bpm, L = lay(P, [0, 1, 2, 3, 4, 5, 6, 7]), at = (b) => T + b * s;
		bars.push({ t: T, end: T + LEN * s, s });
		notes.forEach((q) => put(at(q.t), 'key', midi(q.k, L.low), 0.62, q.d * s + 0.25, { p, k: q.k, mine: true }));
		L.his.forEach((q) => put(at(q.t), 'key', midi(q.k), 0.4, q.d * s + 0.2, { p, k: q.k }));
		L.ch.forEach((c, j) => {
			const [r, a, b, d] = CHORD[c], x = j * 2;
			put(at(x), 'bass', r, 0.5, 1.7 * s);
			if (style === 'arp') [a, b, d, b].forEach((m, i) => put(at(x + i * 0.5), 'key', m, 0.15 - (i % 2) * 0.03, s * 1.5));
			else {
				[a, b, d].forEach((m, i) => put(at(x + 1) + i * 0.012, 'key', m, 0.13, s * 0.8));
				if (style === 'hop') { [a, d].forEach((m) => put(at(x + 1.5), 'key', m, 0.09, s * 0.4)); put(at(x + 1.5), 'bass', r + 7, 0.3, 0.4 * s); }
				put(at(x), 'kick', 0, 0.42);
				put(at(x + 1), 'tap', 0, 0.2);
				for (let i = 0; i < 4; i++) put(at(x + i * 0.5 + (i % 2 ? 0.06 : 0)), 'brush', 0, i % 2 ? 0.1 : 0.16);
			}
		});
		// where the player leaves room, a santur answers with the last two notes
		const last = notes[notes.length - 1], two = notes.slice(-2);
		if (last && last.t < 5.2 && two.length === 2 && p % 2 === 0) two.forEach((q, i) => put(at(6 + i), 'string', midi(q.k) + 12, 0.16));
		T += LEN * s;
	});
	if (!open && song.length) [36, 48, 55, 60, 64, 72].forEach((m, i) => put(T + i * 0.055, i ? 'key' : 'bass', m, i ? 0.26 : 0.5, 2.6));
	return { list: list.sort((a, b) => a.t - b.t), bars, end: T + (open ? 0.6 : 2.4) };
}
