/** «خال آخر»: a calm little tune of its own (santur, six to a bar), silent while a card turns, and the signs of the table. */
const N = { d: 146.8, a: 220, b: 233.1, c: 261.6, D: 293.7, E: 329.6, F: 349.2, G: 392, A: 440, B: 466.2, C: 523.3 };
// Two phrases and their answers; a capital is the upper octave, «.» a rest. Below: the open string under each bar.
const TUNE = 'A..G.F|G..E..|F.ED.E|D.....|F..G.A|B..A.G|A..E.F|D.....|c..D.F|E..D.c|D.FG.F|E.....|A.GF.G|E.FD.E|c.DE.c|D.....';
const BASS = ['d', 'c', 'b', 'd', 'b', 'c', 'a', 'd', 'a', 'c', 'b', 'a', 'd', 'c', 'a', 'd'];
const NOTES = TUNE.replace(/\|/g, '');

export function tune(api, quiet) {
	let i = 0;
	const t = setInterval(() => {
		if (!api.soundOn || quiet()) return;
		const k = NOTES[i];
		const v = [];
		if (k !== '.') v.push(['triangle', N[k], N[k], 0.5, i % 6 ? 0.026 : 0.034, 0]);
		if (i % 6 === 0) v.push(['triangle', N[BASS[i / 6]], N[BASS[i / 6]], 0.7, 0.03, 0]);
		else if (i % 6 === 3) v.push(['triangle', N[BASS[(i - 3) / 6]] * 1.5, N[BASS[(i - 3) / 6]] * 1.5, 0.4, 0.014, 0]);
		if (v.length) api.sfx(v);
		i = (i + 1) % NOTES.length;
	}, 268);
	return () => clearInterval(t);
}

const drum = (at, vol = 0.1, f = 120) => ['sine', f, f, 0.12, vol, at];
/** The skin of a tombak under the card that has not turned yet: one beat for the first, a roll for the last. */
export const HOLD = [[drum(0.05)], [drum(0, 0.09), drum(0.2, 0.12)], [drum(0, 0.08), drum(0.18, 0.1), drum(0.32, 0.13)], [0, 0.17, 0.32, 0.45, 0.56, 0.66, 0.75, 0.83, 0.9].map((t, i) => drum(t, 0.05 + i * 0.013, 110 + i * 4))];
/** Right: one step higher at every stage. */
export const RIGHT = [['D', 'F'], ['F', 'A'], ['A', 'C'], ['D', 'F', 'A', 'C']].map((l, s) => l.map((k, i) => ['triangle', N[k] * 2, N[k] * 2, 0.4, 0.09, i * (s === 3 ? 0.08 : 0.09)]));
export const CHIRP = [['sine', 1760, 2300, 0.07, 0.03, 0], ['sine', 2100, 2650, 0.07, 0.03, 0.1]];
export const FULL = ['D', 'F', 'A', 'C', 'A', 'C'].map((k, i) => ['triangle', N[k] * 2, N[k] * 2, 0.5, 0.1, i * 0.09]).concat([['triangle', 1174.700, 1174.700, 0.9, 0.12, 0.56]], CHIRP.map((v) => [...v.slice(0, 5), v[5] + 0.7]));
export const EQ = [['square', 420, 420, 0.06, 0.05, 0], ['square', 420, 420, 0.06, 0.05, 0.13]];
