/**
 * What plays in the headphones of «بیبو», on paper: one track for every level and one for the endless walk. Our own hooks,
 * chords and grooves, on the instruments of the hub's band (lib/hub-music.js). The game does not load this file: it plays
 * recordings, so nothing is synthesised while he walks. After a change: node tools/bibo-music/render.js (writes
 * public/audio/bibo/*.m4a and secret/playlist.js).
 *
 * Form of every track, 32 bars: I 2 (he sets off, a riser) · A 8 (drop, the hook) · B 8 · K 4 (break) · U 2 (build-up) · A 8.
 * Two recordings each: the track, and «plus», an extra layer that joins while the player has a streak.
 */
import { compose, midi, SONG } from '../lib/hub-music.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const c = (bass, ...v) => [midi(bass), ...v.map(midi)];
/** «step:interval:length» / «step:loudness» */
const each = (s) => Object.fromEntries((s || '').split(' ').filter(Boolean).map((x) => { const [i, v = 1, l = 1] = x.split(':'); return [i, [+v, +l]]; }));
const FORM = ['I', 'A', 'B', 'K', 'U', 'A'];

const HAND = {
	/** a hook that sings: round, a little bite, doubled an octave below */
	sing: (k, t, m, len, from) => { const slide = from && from !== m && Math.abs(from - m) < 5 ? hz(from) : 0; k.fm(t, hz(m), len, { vol: 0.13, ratio: 1, i0: 2, i1: 0.8, idx: 0.22, a: 0.008, hold: 0.75, rel: 0.09, vib: 12, ech: 1, slide }); k.fm(t, hz(m - 12), len, { vol: 0.07, ratio: 1, i0: 1.4, i1: 0.5, idx: 0.25, a: 0.01, hold: 0.7, rel: 0.09, det: 6 }); },
	/** plucked, dry and quick */
	pluck: (k, t, m, len) => { k.fm(t, hz(m), Math.min(len, 0.3), { vol: 0.17, ratio: 3, i0: 1.5, i1: 0.08, idx: 0.09, a: 0.002, hold: 0.2, rel: 0.2, ech: 1 }); k.fm(t, hz(m - 12), len, { vol: 0.07, ratio: 2, i0: 1.2, i1: 0.2, idx: 0.14, a: 0.003, hold: 0.45, rel: 0.12, det: -5 }); },
	/** short brass */
	brass: (k, t, m, len) => { for (const d of [-9, 0, 9]) k.fm(t, hz(m), len, { vol: 0.05, ratio: 1, i0: 0.6, i1: 1.7, idx: 0.09, a: 0.02, hold: 0.8, rel: 0.07, det: d, pan: d / 25, ech: d ? 0 : 1 }); k.fm(t, hz(m - 12), len, { vol: 0.055, ratio: 1, i0: 1.2, i1: 0.9, idx: 0.2, a: 0.015, hold: 0.7, rel: 0.07 }); },
	/** bell with a soft body */
	bell: (k, t, m, len) => { k.fm(t, hz(m), len + 0.12, { vol: 0.12, ratio: 4, i0: 0.7, i1: 0.04, idx: 0.2, a: 0.003, hold: 0.35, rel: 0.25, ech: 1 }); k.fm(t, hz(m - 12), len, { vol: 0.085, ratio: 1, i0: 1.5, i1: 0.5, idx: 0.2, a: 0.008, hold: 0.7, rel: 0.1 }); },
};

function song(o) {
	const lay = Object.fromEntries(Object.entries(o.lay).map(([k, v]) => [k, { ...v, comp: each(v.comp), bass: each(v.bass), kick: each(v.kick), clap: each(v.clap), hat: each(v.hat), open: each(v.open), skin: each(v.skin) }]));
	const up = o.up || 0, bars = compose(o.ch, o.part, FORM);
	const at = (step, t0) => { const bar = bars[Math.floor(step / 16) % bars.length], i = step % 16; return { bar, i, L: lay[bar.p] || lay.A, chord: bar.chord.map((m) => m + up), t: (st) => t0 + (i % 2 ? st * (o.swing || 0) : 0) }; };
	return {
		bpm: o.bpm, bars: bars.length, name: o.name, key: o.key,
		/** kicks in one bar, for the pump of the chords and the bass */
		pump: (n) => Object.keys((lay[bars[n % bars.length].p] || lay.A).kick).map(Number),
		drums(k, step, t0) {
			const { bar, i, L, t: T } = at(step, t0), t = T(k.STEP), hard = bar.p === 'A' || bar.p === 'B';
			if (L.kick[i]) { const v = L.kick[i][0]; k.drop(t, 190, 48, 0.055, 0.3, 0.78 * v); k.drop(t, 520, 120, 0.012, 0.03, 0.22 * v); k.hiss(t, 0.01, 0.1 * v, 'highpass', 2200); }
			if (L.clap[i]) { const v = L.clap[i][0]; for (const d of [0, 0.011, 0.022]) k.hiss(t + d, d > 0.02 ? 0.16 : 0.02, 0.24 * v, 'bandpass', 1500, 0.8, 0, 1); k.drop(t, 240, 180, 0.03, 0.1, 0.18 * v); }
			if (L.hat[i]) k.hiss(t, 0.035, 0.06 * L.hat[i][0], 'highpass', 6500, 0.7, 0.3);
			if (L.open[i]) k.hiss(t, 0.14, 0.075 * L.open[i][0], 'highpass', 5600, 0.7, -0.2);
			if (L.skin[i]) { const v = L.skin[i][0]; if (v >= 1) k.drop(t, 170, 84, 0.05, 0.26, 0.42); else { k.drop(t, 360, 300, 0.02, 0.08, 0.3 * v); k.hiss(t, 0.03, 0.13 * v, 'bandpass', 2100, 1, 0.25); } }
			// a fill at the end of every half, a roll through the build-up, a splash on the drop
			if (hard && bar.i % 8 === 7 && [10, 12, 13, 14, 15].includes(i)) k.snare(t, 0.3 + (i - 10) * 0.07);
			if (bar.p === 'U') { const s = bar.i * 16 + i; if (s < 16 ? s % 4 === 0 : s < 24 ? s % 2 === 0 : s < 30) k.snare(t, 0.16 + s * 0.013); }
			if (i === 0 && bar.i === 0 && hard) { k.hiss(t, 0.9, 0.13, 'bandpass', 4200, 0.4, 0, 1); k.drop(t, 95, 36, 0.3, 0.7, 0.4); }
		},
		music(k, step, t0) {
			const { bar, i, L, chord: [root, ...voice], t: T } = at(step, t0), t = T(k.STEP), hard = bar.p === 'A' || bar.p === 'B';
			if (i === 0 && L.pad) k.pad(t, voice, k.STEP * 15, L.pad);
			if (L.comp[i]) voice.forEach((m, j) => { k.fm(t, hz(m + 12), k.STEP * L.comp[i][1], { vol: 0.036 * L.comp[i][0], ratio: 1, i0: 1.7, i1: 0.5, idx: 0.12, a: 0.004, hold: 0.55, rel: 0.05, pan: (j - 1.5) * 0.25 }); });
			if (L.bass[i]) { const m = root + L.bass[i][0], len = k.STEP * L.bass[i][1] * 0.9; k.bass(t, m, len, 1.05); k.fm(t, hz(m + 12), len, { vol: 0.09, ratio: 2, i0: 2.2, i1: 0.3, idx: 0.08, hold: 0.5, rel: 0.03, send: 0 }); }
			if (L.arp && i % 2 === 0) { const j = L.arp[(i / 2 + (bar.i % 2) * 4) % L.arp.length]; k.fm(t, hz(voice[j % 4] + (j > 3 ? 24 : 12)), k.STEP * 1.8, { vol: L.arpVol || 0.04, ratio: 2, i0: 1, i1: 0.06, idx: 0.1, hold: 0.25, rel: 0.12, pan: i % 4 ? 0.4 : -0.4, ech: 1 }); }
			// the way up: a wind that opens, once before each drop
			const rise = bar.p === 'I' || bar.p === 'U' ? bar.i * 16 + i : -1;
			if (rise >= 0 && rise < 31) k.hiss(t, k.STEP * 1.6, 0.012 + rise * 0.0024, 'bandpass', 500 + rise * 95, 1.4, 0, 1);
			if (rise >= 0 && rise % 2 === 0 && bar.p === 'U') k.fm(t, hz(root + 24 + rise * 0.4), k.STEP * 1.5, { vol: 0.03, ratio: 1, i0: 1, i1: 1.2, idx: 0.1, hold: 0.8, rel: 0.05 });
			const n = bar.tune[i];
			if (n) { const m = n[0] + up; HAND[bar.p === 'K' ? 'bell' : o.hand](k, t, m, k.STEP * n[1] * 0.93, k.was); k.was = m; }
			if (hard && bar.i === 7 && i === 14) k.was = 0;
		},
		/** the streak: running sixteenths up high, the hook an octave up, a shaker */
		plus(k, step, t0) {
			const { bar, i, chord: [, ...voice], t: T } = at(step, t0), t = T(k.STEP);
			k.fm(t, hz(voice[[0, 1, 2, 3, 2, 1, 3, 2][(step + (bar.i % 2)) % 8]] + (i % 8 > 4 ? 24 : 12)), k.STEP * 0.9, { vol: 0.05 * (i % 4 ? 0.75 : 1), ratio: 2, i0: 1.2, i1: 0.1, idx: 0.07, a: 0.002, hold: 0.3, rel: 0.08, pan: Math.sin(step / 5) * 0.6, ech: 1 });
			k.hiss(t, 0.03, 0.05 * (i % 4 === 2 ? 1.3 : 0.7), 'bandpass', 5200, 0.8, 0.35);
			if (i % 8 === 4) k.hiss(t, 0.09, 0.12, 'bandpass', 2600, 1.2, -0.3, 1);
			const n = bar.tune[i];
			if (n) k.fm(t, hz(n[0] + up + (n[0] + up > 79 ? 0 : 12)), k.STEP * n[1] * 0.85, { vol: 0.055, ratio: 1, i0: 0.9, i1: 0.3, idx: 0.2, a: 0.006, hold: 0.6, rel: 0.1, vib: 10, ech: 1 });
		},
	};
}
/** straight four on the floor; what differs from song to song is written over it */
const FLOOR = { kick: '0 4 8 12', clap: '4 12', hat: '0:.6 1:.35 3:.5 4:.6 5:.35 7:.5 8:.6 9:.35 11:.5 12:.6 13:.35 15:.5', open: '2 6 10 14' };
const REST = { pad: 0.034, arp: [0, 2, 3, 1, 3, 2, 1, 2], arpVol: 0.06, bass: '0:0:7', open: '14:.6' };
const lays = (a, b, soft = {}) => ({ A: { ...FLOOR, ...a }, B: { ...FLOOR, ...a, ...b }, K: { ...REST, ...soft }, I: { ...REST, kick: '0:.7 4:.7 8:.7 12:.7', bass: '', ...soft }, U: { ...REST, kick: '0:.8 4:.8 8:.8 12:.8', bass: '0:0:3 4:0:3 8:0:3 12:0:3', ...soft } });

export const TRACKS = [
	song({ // 1 · dusk street
		name: 'غروب', key: 'C major', bpm: 124, swing: 0.12, hand: 'sing',
		ch: { F: c('F1', 'A3', 'C4', 'E4', 'G4'), G: c('G1', 'B3', 'D4', 'F4', 'A4'), Em: c('E1', 'G3', 'B3', 'D4', 'G4'), Am: c('A1', 'G3', 'C4', 'E4', 'G4'), C: c('C2', 'G3', 'C4', 'D4', 'E4'), Dm: c('D2', 'A3', 'C4', 'E4', 'F4') },
		part: {
			I: { ch: 'F G', tune: [] },
			A: { ch: 'F G Em Am F G C C', tune: ['0 E5 2|3 E5 1|4 G5 2|7 A5 3|12 G5 2|14 E5 2', '0 D5 3|3 E5 3|6 C5 4|12 C5 2|14 D5 2', '0 E5 2|3 E5 1|4 G5 2|7 B5 3|12 A5 2|14 G5 2', '0 E5 6|8 D5 2|10 C5 2|12 A4 3', '0 E5 2|3 E5 1|4 G5 2|7 A5 3|12 G5 2|14 E5 2', '0 D5 3|3 E5 3|6 C5 4|12 D5 2|14 E5 2', '0 C6 3|3 B5 3|6 G5 4|12 E5 2|14 G5 2', '0 G5 8'] },
			B: { ch: 'Am F C G Am F Dm G', tune: ['2 A4 2|4 C5 2|6 D5 2|8 E5 5', '0 E5 2|2 D5 2|4 C5 2|8 A4 5', '2 G4 2|4 C5 2|6 D5 2|8 E5 3|12 G5 3', '0 D5 7|10 B4 4', '2 A4 2|4 C5 2|6 D5 2|8 E5 5', '0 F5 2|2 E5 2|4 C5 2|8 A5 5', '0 F5 3|3 E5 3|6 D5 3|10 A4 2|12 D5 3', '0 G5 4|6 F5 2|8 D5 6'] },
			K: { ch: 'F Em Dm G', tune: ['4 E5 3|8 G5 3|12 A5 3', '0 G5 8', '4 D5 3|8 F5 3|12 A5 3', '0 B5 8'] },
			U: { ch: 'F G', tune: [] },
		},
		lay: lays({ pad: 0.012, comp: '2:1:1.2 5:.7:.8 10:1:1.2 13:.7:.8', bass: '0:0:1.5 3:0:1 6:0:1.4 8:12:1 10:0:1.4 12:7:1 14:12:1.4' }, { comp: '0:1:1 3:.8:1 6:1:1.6 11:.8:1', bass: '0:0:2 3:0:1 4:12:1 6:0:1 7:12:1 8:0:2 11:7:1 14:10:1.4' }),
	}),
	song({ // 2 · bazaar roofs: a skin drum under the kick, the warm mode on D
		name: 'بام‌ها', key: 'D hijaz', bpm: 132, hand: 'pluck',
		ch: { D: c('D2', 'A3', 'D4', 'F#4', 'A4'), Cm: c('C2', 'G3', 'C4', 'Eb4', 'G4'), Gm: c('G1', 'G3', 'Bb3', 'D4', 'G4'), Eb: c('Eb2', 'G3', 'Bb3', 'Eb4', 'G4') },
		part: {
			I: { ch: 'D D', tune: [] },
			A: { ch: 'D D Cm D D D Eb D', tune: ['0 D5 2|2 Eb5 1|3 F#5 2|6 G5 2|8 F#5 2|10 Eb5 2|12 D5 3', '0 F#5 3|3 G5 1|4 A5 4|10 G5 2|12 F#5 2|14 Eb5 2', '0 G5 2|2 A5 1|3 Bb5 3|6 A5 2|8 G5 2|10 F5 2|12 Eb5 3', '0 D5 3|3 Eb5 1|4 D5 6', '0 D5 2|2 Eb5 1|3 F#5 2|6 G5 2|8 F#5 2|10 Eb5 2|12 D5 3', '0 F#5 3|3 G5 1|4 A5 4|10 Bb5 2|12 A5 2|14 G5 2', '0 G5 2|2 F5 1|3 Eb5 3|6 F5 2|8 G5 2|10 F5 2|12 Eb5 3', '0 D5 2|3 D5 1|4 D5 5'] },
			B: { ch: 'Gm Eb Cm D Gm Eb Cm D', tune: ['0 Bb5 3|3 A5 1|4 G5 3|8 D5 3|12 G5 3', '0 G5 2|2 F5 2|4 Eb5 4|10 G5 2|12 Bb5 3', '0 C6 3|3 Bb5 1|4 G5 3|8 Eb5 3|12 G5 3', '0 F#5 3|3 G5 1|4 A5 6', '0 Bb5 3|3 A5 1|4 G5 3|8 D5 3|12 G5 3', '0 G5 2|2 F5 2|4 Eb5 4|10 Eb5 2|12 G5 3', '0 G5 2|2 F5 1|3 Eb5 2|6 D5 2|8 C5 3|12 Eb5 3', '0 D5 3|3 Eb5 1|4 F#5 2|6 A5 5'] },
			K: { ch: 'Gm Cm Eb D', tune: ['4 D5 3|8 G5 3|12 A5 3', '0 G5 8', '4 G5 3|8 F5 3|12 Eb5 3', '0 F#5 8'] },
			U: { ch: 'Cm D', tune: [] },
		},
		lay: lays({ pad: 0.012, comp: '3:.8:.8 7:.8:.8 11:.8:.8 14:1:1', bass: '0:0:1.6 3:0:1 6:7:1.4 8:0:1.6 11:0:1 12:1:1 14:0:1.4', skin: '0:1 3:.6 4:.35 6:.9 8:1 10:.5 11:.7 13:.35 14:.9' }, { bass: '0:0:1 2:12:1 3:0:1 6:0:1 8:0:1 10:12:1 11:0:1 14:7:1' }, { skin: '0:1 3:.5 6:.6 10:.7 12:.4 14:.5' }),
	}),
	song({ // 3 · rainy park: broken beat, drops running up high
		name: 'باران', key: 'B minor', bpm: 128, up: 2, hand: 'bell',
		ch: { F: c('F1', 'A3', 'C4', 'E4', 'G4'), G: c('G1', 'B3', 'D4', 'E4', 'A4'), Am: c('A1', 'G3', 'C4', 'E4', 'G4'), Em: c('E1', 'G3', 'B3', 'D4', 'E4'), Dm: c('D2', 'A3', 'C4', 'E4', 'F4') },
		part: {
			I: { ch: 'F G', tune: [] },
			A: { ch: 'F G Am Em F G Am Am', tune: ['0 A5 3|3 G5 3|6 E5 4|12 D5 2|14 E5 2', '0 G5 3|3 E5 3|6 D5 6', '0 C5 2|2 D5 1|3 E5 3|6 G5 4|12 A5 2|14 G5 2', '0 E5 3|3 D5 3|6 B4 6', '0 A5 3|3 G5 3|6 E5 4|12 D5 2|14 E5 2', '0 G5 3|3 A5 3|6 B5 6', '0 C6 3|3 B5 3|6 A5 4|12 G5 2|14 E5 2', '0 A5 9'] },
			B: { ch: 'Dm Am F G Dm Am F G', tune: ['0 F5 2|2 E5 2|4 D5 3|8 A4 3|12 D5 3', '0 E5 5|6 C5 2|8 E5 5', '0 F5 2|2 G5 2|4 A5 3|8 G5 3|12 E5 3', '0 D5 8', '0 F5 2|2 E5 2|4 D5 3|8 F5 3|12 A5 3', '0 G5 5|6 E5 2|8 C5 5', '0 A4 2|2 C5 2|4 F5 3|8 E5 3|12 C5 3', '0 D5 4|6 G5 2|8 B5 6'] },
			K: { ch: 'F Em F G', tune: ['4 C5 3|8 E5 3|12 G5 3', '0 B5 8', '4 A5 3|8 G5 3|12 E5 3', '0 D5 8'] },
			U: { ch: 'F G', tune: [] },
		},
		lay: lays({ pad: 0.016, kick: '0 3:.5 8 10:.8 14:.45', clap: '4 12 15:.3', open: '6 14:.7', arp: [4, 6, 5, 7, 6, 4, 7, 5], arpVol: 0.032, bass: '0:0:2.4 3:0:1 6:12:1.4 8:0:1.4 10:7:1.4 14:10:1.4' }, { kick: '0 4 8 12', open: '2 6 10 14', bass: '0:0:1.4 2:0:1 4:12:1 6:0:1 8:0:1.4 10:0:1 12:12:1 14:7:1' }, { arp: [4, 6, 5, 7, 6, 4, 7, 5], arpVol: 0.055 }),
	}),
	song({ // 4 · night bridge: lights flying by
		name: 'چراغ‌ها', key: 'E minor', bpm: 140, hand: 'brass',
		ch: { Em: c('E1', 'G3', 'B3', 'E4', 'F#4'), C: c('C2', 'G3', 'B3', 'E4', 'G4'), G: c('G1', 'G3', 'B3', 'D4', 'A4'), D: c('D2', 'A3', 'D4', 'E4', 'F#4'), Am: c('A1', 'A3', 'C4', 'E4', 'G4'), B: c('B1', 'A3', 'B3', 'D#4', 'F#4') },
		part: {
			I: { ch: 'Em Em', tune: [] },
			A: { ch: 'Em C G D Em C G B', tune: ['0 B5 1|2 B5 1|4 A5 2|6 G5 3|10 E5 2|12 G5 3', '0 G5 1|2 G5 1|4 F#5 2|6 E5 3|10 C5 2|12 E5 3', '0 D5 2|2 E5 2|4 G5 3|8 B5 3|12 A5 3', '0 F#5 3|3 G5 3|6 A5 6', '0 B5 1|2 B5 1|4 A5 2|6 G5 3|10 E5 2|12 G5 3', '0 G5 1|2 G5 1|4 A5 2|6 B5 3|10 G5 2|12 E5 3', '0 D5 2|2 G5 2|4 B5 3|8 A5 3|12 G5 3', '0 F#5 4|6 D#5 2|8 F#5 6'] },
			B: { ch: 'Am Em C D Am Em C B', tune: ['0 C6 3|3 B5 3|6 A5 3|10 E5 2|12 A5 3', '0 B5 3|3 A5 3|6 G5 6', '0 E5 3|3 G5 3|6 C6 3|10 B5 2|12 G5 3', '0 A5 8', '0 C6 3|3 B5 3|6 A5 3|10 E5 2|12 A5 3', '0 G5 3|3 F#5 3|6 E5 6', '0 E5 2|2 F#5 2|4 G5 2|6 A5 2|8 B5 3|12 G5 3', '0 F#5 4|6 A5 2|8 B5 6'] },
			K: { ch: 'C D Em Em', tune: ['4 E5 3|8 G5 3|12 B5 3', '0 A5 8', '4 G5 3|8 F#5 3|12 D5 3', '0 E5 8'] },
			U: { ch: 'C B', tune: [] },
		},
		lay: lays({ pad: 0.014, comp: '0:.9:.8 6:.9:.8 12:.8:.8', bass: '0:0:1 1:0:1 2:12:1 3:0:1 4:0:1 5:0:1 6:12:1 7:0:1 8:0:1 9:0:1 10:12:1 11:0:1 12:0:1 13:0:1 14:12:1 15:7:1' }, { comp: '0:1:3 6:.8:1 8:1:3 14:.8:1' }),
	}),
	song({ // 5 · the shore at dawn: the big one
		name: 'سحر', key: 'G major', bpm: 146, hand: 'sing',
		ch: { C: c('C2', 'G3', 'B3', 'D4', 'E4'), D: c('D2', 'A3', 'D4', 'E4', 'F#4'), Em: c('E1', 'G3', 'B3', 'D4', 'G4'), G: c('G1', 'G3', 'B3', 'D4', 'A4'), Bm: c('B1', 'F#3', 'B3', 'D4', 'A4'), Am: c('A1', 'G3', 'B3', 'C4', 'E4') },
		part: {
			I: { ch: 'C D', tune: [] },
			A: { ch: 'C D Em G C D G G', tune: ['0 G5 2|2 A5 2|4 B5 3|8 D6 3|12 B5 3', '0 A5 3|3 B5 1|4 A5 2|6 F#5 5', '0 G5 2|2 F#5 2|4 E5 3|8 G5 3|12 B5 3', '0 A5 4|6 G5 2|8 D5 6', '0 G5 2|2 A5 2|4 B5 3|8 D6 3|12 E6 2|14 D6 2', '0 B5 3|3 A5 1|4 A5 2|6 F#5 3|10 A5 2|12 D6 3', '0 B5 4|6 A5 2|8 G5 3|12 D5 2|14 E5 2', '0 G5 9'] },
			B: { ch: 'Em Bm C G Am Em C D', tune: ['0 E5 2|2 G5 2|4 B5 5|10 A5 2|12 G5 3', '0 F#5 5|6 D5 2|8 F#5 5', '0 E5 2|2 G5 2|4 C6 5|10 B5 2|12 G5 3', '0 D5 8', '0 C5 2|2 E5 2|4 A5 5|10 G5 2|12 E5 3', '0 G5 5|6 B5 2|8 E5 5', '0 E5 2|2 F#5 2|4 G5 2|6 A5 2|8 B5 3|12 C6 3', '0 D6 8|10 A5 4'] },
			K: { ch: 'C G Am D', tune: ['4 G5 3|8 B5 3|12 E5 3', '0 D5 8', '4 E5 3|8 A5 3|12 C6 3', '0 A5 8'] },
			U: { ch: 'C D', tune: [] },
		},
		lay: lays({ pad: 0.016, comp: '0:1:1 3:.8:1 6:1:1 8:.8:1 11:.8:1 14:1:1', bass: '0:0:1 2:0:1 3:12:1 4:0:1 6:0:1 7:12:1 8:0:1 10:0:1 11:12:1 12:0:1 14:7:1 15:12:1' }, { comp: '0:1:2 4:.8:2 8:1:2 12:.8:2' }),
	}),
	song({ // endless: a riff that never lands
		name: 'بی‌پایان', key: 'C# minor', bpm: 136, up: 4, swing: 0.08, hand: 'pluck',
		ch: { Am: c('A1', 'G3', 'B3', 'C4', 'E4'), F: c('F1', 'A3', 'C4', 'E4', 'G4'), G: c('G1', 'B3', 'D4', 'E4', 'A4'), Em: c('E1', 'G3', 'B3', 'D4', 'G4'), Dm: c('D2', 'A3', 'C4', 'E4', 'F4') },
		part: {
			I: { ch: 'Am Am', tune: [] },
			A: { ch: 'Am Am F G Am Am F G', tune: ['0 A4 1|2 C5 1|3 D5 1|6 E5 2|10 D5 1|11 C5 2|14 A4 2', '0 C5 2|3 D5 1|4 E5 3|10 G5 2|12 E5 3', '0 A4 1|2 C5 1|3 D5 1|6 E5 2|10 G5 1|11 A5 4', '0 G5 2|3 E5 1|4 D5 3|8 C5 2|11 D5 3', '0 A4 1|2 C5 1|3 D5 1|6 E5 2|10 D5 1|11 C5 2|14 A4 2', '0 C5 2|3 D5 1|4 E5 3|10 A5 2|12 G5 3', '0 C6 2|3 A5 1|4 G5 3|8 E5 2|11 G5 3', '0 D5 2|3 E5 1|4 B4 6'] },
			B: { ch: 'F G Am Em F G Dm G', tune: ['0 A5 5|6 G5 2|8 E5 3|12 C5 3', '0 D5 5|6 E5 2|8 G5 5', '0 E5 5|6 D5 2|8 C5 3|12 A4 3', '0 B4 8', '0 A5 5|6 G5 2|8 E5 3|12 A5 3', '0 B5 5|6 A5 2|8 G5 5', '0 F5 2|2 E5 2|4 D5 3|8 F5 2|10 A5 2|12 C6 3', '0 B5 8|12 G5 3'] },
			K: { ch: 'F Em Dm G', tune: ['4 A5 3|8 E5 3|12 C5 3', '0 D5 8', '4 F5 3|8 E5 3|12 D5 3', '0 G5 8'] },
			U: { ch: 'F G', tune: [] },
		},
		lay: lays({ pad: 0.012, kick: '0 4 7:.4 8 12 15:.3', comp: '4:.9:.8 7:.7:.8 12:.9:.8 15:.7:.8', bass: '0:0:1 2:3:1 3:5:1 6:0:1.4 8:0:1 10:5:1 11:3:1 14:-2:1.4' }, { bass: '0:0:1.4 3:0:1 4:12:1 6:0:1.4 8:0:1.4 11:0:1 12:12:1 14:7:1.4', comp: '2:1:1.2 6:1:1.2 10:1:1.2 14:1:1.2' }),
	}),
	// 7 · «خواب بیبو»: his own tune of the hub, half asleep. A music box, a harp, somebody breathing. No streak layer.
	(() => {
		const part = (p) => SONG.filter((b) => b.p === p).slice(0, 8), bars = [...part('A'), ...part('B')], up = -3;
		return {
			bpm: 66, bars: bars.length, name: 'خواب', key: 'his tune, a third lower', pump: () => [], drums() {},
			music(k, step, t0) {
				const bar = bars[Math.floor(step / 16) % bars.length], i = step % 16, n = step % (bars.length * 16), [root, ...voice] = bar.chord.map((m) => m + up), sway = Math.sin(n / 9) * 0.014, t = t0 + 0.015 + sway;
				if (i === 0) { k.pad(t, voice, k.STEP * 16, 0.03); k.fm(t, hz(root + 12), k.STEP * 14, { vol: 0.16, ratio: 1, i0: 0.5, i1: 0.15, idx: 0.6, a: 0.06, hold: 0.5, rel: 0.6, send: 0 }); }
				// the harp: up and down through the chord
				if (i % 2 === 0) k.fm(t, hz(voice[[0, 1, 2, 3, 3, 2, 1, 2][i / 2] % voice.length] + 12), k.STEP * 3, { vol: i ? 0.034 : 0.046, ratio: 1, i0: 0.7, i1: 0.05, idx: 0.3, a: 0.006, hold: 0.15, rel: 0.5, pan: Math.sin(n / 5) * 0.45, ech: 1 });
				// breathing: in for a bar, out for a bar
				if (i === 0) for (let j = 0; j < 12; j++) k.hiss(t + j * k.STEP, k.STEP * 1.6, 0.011 * Math.sin((Math.PI * (j + 0.5)) / 12), 'bandpass', bar.i % 2 ? 620 - j * 22 : 420 + j * 26, 0.8, 0, 1);
				const q = bar.tune[i];
				if (q) { const m = q[0] + up; k.fm(t, hz(m), k.STEP * q[1] + 0.5, { vol: 0.105, ratio: 3, i0: 0.34, i1: 0.02, idx: 0.3, a: 0.004, hold: 0.2, rel: 0.7, ech: 1 }); k.fm(t, hz(m - 12), k.STEP * q[1], { vol: 0.05, ratio: 1, i0: 0.6, i1: 0.2, idx: 0.4, a: 0.02, hold: 0.6, rel: 0.3 }); }
			},
		};
	})(),
	song({ // 8 · «بیبو علیه تو»: somebody grins behind the glass. Low, sly brass that stops short and waits for you.
		name: 'پشت شیشه', key: 'E minor', bpm: 126, swing: 0.14, hand: 'brass',
		ch: { Em: c('E1', 'G3', 'B3', 'D4', 'F#4'), C: c('C2', 'G3', 'B3', 'E4', 'G4'), Am: c('A1', 'G3', 'C4', 'E4', 'G4'), B: c('B1', 'A3', 'D#4', 'F#4', 'A4'), G: c('G1', 'G3', 'B3', 'D4', 'A4'), F: c('F1', 'A3', 'C4', 'E4', 'B4') },
		part: {
			I: { ch: 'Em Em', tune: [] },
			A: { ch: 'Em Em C B Em Em F B', tune: ['0 E4 2|3 G4 1|4 F#4 2|7 E4 2|12 B4 3', '2 Bb4 1|3 A4 2|6 G4 2|10 E4 4', '0 G4 2|3 B4 1|4 A4 2|7 G4 2|12 E5 3', '2 D#5 2|6 C5 2|8 B4 5', '0 E4 2|3 G4 1|4 F#4 2|7 E4 2|12 B4 3', '2 Bb4 1|3 A4 2|6 G4 2|10 B4 2|13 D5 2', '0 C5 2|3 E5 1|4 C5 2|7 A4 2|12 F4 3', '2 F#4 2|6 A4 2|8 B4 2|11 D#5 4'] },
			B: { ch: 'Am Em C G Am Em F B', tune: ['0 E5 3|4 D5 2|7 C5 3|12 A4 3', '0 B4 5|8 G4 2|11 E4 4', '0 E5 3|4 D5 2|7 C5 3|12 G4 3', '0 D5 6|10 B4 4', '0 E5 3|4 G5 2|7 E5 3|12 C5 3', '0 B4 5|8 D5 2|11 E5 4', '0 F5 3|4 E5 2|7 C5 3|12 A4 3', '0 B4 2|4 D#5 2|8 F#5 5'] },
			K: { ch: 'Em C Am B', tune: ['4 B4 3|12 B4 3', '4 C5 3|12 E5 3', '4 E5 3|12 C5 3', '0 D#5 7'] },
			U: { ch: 'F B', tune: [] },
		},
		lay: lays({ pad: 0.012, kick: '0 4 7:.4 8 12', comp: '2:.9:.7 6:.7:.7 10:.9:.7 15:.7:.8', bass: '0:0:1.5 3:0:1 4:12:1 7:10:1 8:0:1.5 11:7:1 12:10:1 14:11:1.2' }, { comp: '0:1:1 3:.8:1 6:.9:1 11:.8:1 14:.7:1', bass: '0:0:2 3:0:1 6:12:1.4 8:0:1.4 10:7:1 12:10:1.4 14:12:1' }),
	}),
];
