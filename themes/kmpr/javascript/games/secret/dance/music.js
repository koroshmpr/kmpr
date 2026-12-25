/**
 * What they dance to, pure: the song this player made in «استاد بیبو» (kmpr_gapo_maestro_p), or the same song as he wrote it, over a floor
 * of drums and bass that never stops. phrase() returns notes in beats: { b, i (instrument of maestro/sound.js), m, v, len }.
 */
import { CHORD, lay, midi, unpack } from '../maestro/rules.js';
import { LESSONS } from '../maestro/songs.js';

/** songs: the saved strings of the eight lessons. A list of tunes, eight beats each: { ch, notes: [{ m, t, d, mine }] } */
export function tunes(n, songs = []) {
	const L = LESSONS[Math.min(n, LESSONS.length - 1)], own = unpack(songs[Math.min(n, LESSONS.length - 1)] || '');
	return L.parts.map((P, i) => {
		const o = lay(P, L.keys), mine = own && own.length === L.parts.length && own[i].length ? own[i] : o.ask;
		return { ch: o.ch, own: mine !== o.ask, notes: [...mine.map((q) => ({ m: midi(q.k, o.low), t: q.t, d: q.d, v: 0.5 })), ...o.his.map((q) => ({ m: midi(q.k), t: q.t, d: q.d, v: 0.42 }))].sort((a, b) => a.t - b.t) };
	}).filter((q) => q.notes.length);
}

/** One phrase and its break. heat 0 … 3: how well it goes; more of the band joins in. */
export function phrase(tune, style, heat = 0, { quiet = false, end = false } = {}) {
	const out = [], put = (b, i, m, v, len = 1) => out.push({ b, i, m, v, len });
	const beat = (b, chord, full = true) => {
		const [r, x, y, z] = chord;
		if (full) put(b, 'kick', 0, 0.5);
		if (style === 'persian') { // six light strokes to two beats, the way a tombak would
			put(b + 1 / 3, 'tap', 0, 0.1); put(b + 2 / 3, 'tap', 0, b % 2 ? 0.26 : 0.16);
			for (let q = 0; q < 3; q++) put(b + q / 3, 'brush', 0, q ? 0.09 : 0.16);
			put(b, 'bass', b % 2 ? r + 7 : r, 0.42, 0.6);
			if (b % 2) [x, y, z].forEach((m) => put(b + 2 / 3, 'key', m, 0.1, 0.3));
			return;
		}
		if (b % 2) put(b, 'tap', 0, 0.3); // the step lands here
		put(b, 'brush', 0, 0.12); put(b + 0.5, 'brush', 0, 0.2);
		if (style === 'slow') { put(b, 'bass', b % 2 ? r + 7 : r, 0.46, 0.8); if (b % 2) [x, y, z].forEach((m) => put(b, 'key', m, 0.11, 0.7)); return; }
		put(b, 'bass', r, 0.46, 0.45); put(b + 0.5, 'bass', r + 12, 0.24, 0.35);
		[x, y, z].forEach((m) => put(b + 0.5, 'key', m, 0.095, 0.35));
	};
	for (let b = 0; b < 8; b++) beat(b, CHORD[tune.ch[b >> 1]], !(quiet && b % 2 === 0));
	if (!quiet) tune.notes.forEach((q) => { put(q.t, 'key', q.m, q.v, Math.max(0.4, q.d)); if (heat > 1) put(q.t, 'string', q.m + 12, 0.1); });
	if (end) return out;
	const a = CHORD[tune.ch[3]], home = CHORD.G;
	beat(8, a); beat(9, a); beat(10, home); put(11, 'kick', 0, 0.5);
	[11, 11.5, 11.75].forEach((b, i) => put(b, 'tap', 0, 0.2 + i * 0.06));
	if (heat) [0, 0.5, 1, 1.5].forEach((b, i) => put(8 + b, 'string', a[1] + [12, 16, 19, 24][i] - (a[2] - a[1] === 3 && i === 1 ? 1 : 0), 0.13, 1));
	return out;
}
/** Four beats before it starts. */
export const count = () => [0, 1, 2, 3].map((b) => ({ b, i: 'tap', m: 0, v: 0.34, len: 0 }));
/** The very last chord. */
export const last = () => [36, 48, 55, 60, 64, 72].map((m, i) => ({ b: i * 0.09, i: i ? 'key' : 'bass', m, v: i ? 0.26 : 0.5, len: 5 }));
