/**
 * Foley: sounds computed sample by sample from small physical models (a throat, a skin, a plate, a block of wood) — no
 * samples, no oscillator beeps. Every sound is rendered in a few random variants, so two hits are never identical.
 * foley(ac, out).play('hurt', { kind, vol, pan }); render(name, sampleRate) alone also runs in Node (tests).
 */
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

/** Two-pole resonator with a moving centre (coefficients follow every 16 samples). */
const reso = (sr) => {
	let y1 = 0, y2 = 0, n = 0, r = 0, c = 0;
	return (x, f, bw) => {
		if (n++ % 16 === 0) { r = Math.exp((-Math.PI * bw) / sr); c = 2 * r * Math.cos((TAU * Math.min(f, sr * 0.45)) / sr); }
		const y = x * (1 - r) * 2 + c * y1 - r * r * y2;
		y2 = y1;
		y1 = y;
		return y;
	};
};
const lowpass = (sr) => { let y = 0, n = 0, k = 0; return (x, f) => { if (n++ % 16 === 0) k = 1 - Math.exp((-TAU * f) / sr); return (y += (x - y) * k); }; };
/** Piecewise line through [[t, v], …], t in 0…1, eased. */
const line = (pts) => (t) => {
	let i = 1;
	while (i < pts.length - 1 && t > pts[i][0]) i++;
	const [a, va] = pts[i - 1], [b, vb] = pts[i], k = Math.min(1, Math.max(0, (t - a) / (b - a)));
	return va + (vb - va) * k * k * (3 - 2 * k);
};

/** A throat: pulses of the vocal folds with jitter and breath, through three moving resonances. */
function throat(d, sr, { at = 0, len, f0, f1, f2, f3, amp, breath = 0.12, rough = 0, vol = 1, bw = [130, 190, 280], cut = 160 }) {
	const n = Math.floor(len * sr), s = Math.floor(at * sr), R = [reso(sr), reso(sr), reso(sr)], hp = lowpass(sr);
	let ph = 0, jit = 1, sh = 1, odd = 0, c0 = 0, c1 = 0, c2 = 0, c3 = 0, am = 0, da = 0;
	for (let i = 0; i < n && s + i < d.length; i++) {
		const t = i / n;
		if (i % 16 === 0) { c0 = f0(t); c1 = f1(t); c2 = f2(t); c3 = f3(t); am = amp(t); da = (amp(Math.min(1, t + 16 / n)) - am) / 16; }
		am += da;
		ph += (c0 * jit * (1 + 0.012 * Math.sin((TAU * 6.3 * i) / sr))) / sr;
		if (ph >= 1) { ph -= 1; odd ^= 1; jit = 1 + rnd(-1, 1) * (0.008 + rough * 0.07); sh = (1 + rnd(-1, 1) * (0.05 + rough * 0.3)) * (odd ? 1 - rough * 0.55 : 1); }
		// folds open slowly and snap shut
		const g = ph < 0.62 ? Math.sin((Math.PI * ph) / 1.24) ** 2 : ph < 0.72 ? Math.cos(((ph - 0.62) / 0.1) * (Math.PI / 2)) : 0;
		const x = (g - 0.38) * sh + rnd(-1, 1) * breath * (0.35 + g);
		const y = R[0](x, c1, bw[0]) + R[1](x, c2, bw[1]) * 0.75 + R[2](x, c3, bw[2]) * 0.4;
		d[s + i] += (y - hp(y, cut)) * am * vol;
	}
}
/** Struck body: a few inharmonic partials that die at their own speed. */
function modes(d, sr, at, list, vol) {
	for (const [f, a, tau] of list) {
		const s = Math.floor(at * sr), n = Math.min(d.length - s, Math.floor(tau * 7 * sr)), p = rnd(0, 0.6);
		for (let i = 0; i < n; i++) d[s + i] += Math.sin((TAU * f * i) / sr + p) * a * vol * Math.exp(-i / sr / tau) * Math.min(1, i / (sr * 0.0006));
	}
}
/** Noise burst through a falling low-pass, with the rumble removed. */
function burst(d, sr, at, tau, hi, lo, vol, attack = 0.001) {
	const s = Math.floor(at * sr), A = lowpass(sr), B = lowpass(sr), C = lowpass(sr);
	for (let i = 0; s + i < d.length && i < tau * 8 * sr; i++) {
		const t = i / sr, e = Math.min(1, t / attack) * Math.exp(-t / tau), x = B(A(rnd(-1, 1), lo + (hi - lo) * Math.exp(-t / tau)), hi);
		d[s + i] += (x - C(x, lo * 0.4)) * e * vol;
	}
}
const hands = (d, sr, n, len) => {
	for (let i = 0; i < n; i++) {
		const beat = rnd(0.17, 0.27), hi = rnd(2400, 4300), v = rnd(0.35, 1);
		for (let t = rnd(0, 0.35); t < len; t += beat * rnd(0.92, 1.08)) burst(d, sr, t, 0.011, hi, 750, v * Math.min(1, (len - t) / (len * 0.55)) * rnd(0.7, 1));
	}
};
/** Low skin: pitch drops as the hit lands. */
function thump(d, sr, at, from, to, drop, tau, vol) {
	let ph = 0;
	const s = Math.floor(at * sr);
	for (let i = 0; s + i < d.length && i < tau * 8 * sr; i++) {
		const t = i / sr;
		ph += (to + (from - to) * Math.exp(-t / drop)) / sr;
		d[s + i] += Math.sin(TAU * ph) * Math.exp(-t / tau) * Math.min(1, t / 0.0012) * vol;
	}
}
/** Santur: two strings a hair apart, struck with a light wooden mallet. */
function santur(d, sr, at, f, vol, ring = 0.994) {
	const s = Math.floor(at * sr);
	for (const det of [0.9992, 1.0011]) {
		const T = sr / (f * det), N = Math.floor(T + 0.4) - 1, ap = T - N - 0.5, c = (1 - ap) / (1 + ap), buf = new Float32Array(N + 1), lp = lowpass(sr);
		for (let i = 0; i <= N; i++) buf[i] = lp(rnd(-1, 1), 5200) - (i > N * 0.13 ? 0 : 0.5);
		const hit = Math.floor(N * 0.17);
		for (let i = N; i > hit; i--) buf[i] -= buf[i - hit] * 0.8; // where the mallet lands
		for (let i = 0, k = 0, x1 = 0, y = 0; s + i < d.length; i++) {
			const a = buf[k], b = buf[(k + 1) % (N + 1)];
			const x = ring * (a + b) * 0.5;
			d[s + i] += a * vol * 0.55;
			y = c * (x - y) + x1; // all-pass: the fraction of a sample that keeps the string in tune
			x1 = x;
			buf[k] = y;
			k = (k + 1) % (N + 1);
		}
	}
	modes(d, sr, at, [[f * 5.4, 0.1, 0.006], [1900, 0.1, 0.004]], vol);
}
/** «ریز»: the santur's tremolo, two hands, never quite even. */
const riz = (d, sr, at, f, n, gap, vol) => { for (let i = 0; i < n; i++) santur(d, sr, at + i * gap * rnd(0.93, 1.07), f, vol * (0.55 + (0.45 * i) / n) * (i % 2 ? 0.8 : 1)); };
/** A tea glass touched with the spoon. */
const glass = (d, sr, at, f, vol, tau = 0.16) => { modes(d, sr, at, [[f, 1, tau], [f * 1.003, 0.5, tau * 0.8], [f * 2.32, 0.5, tau * 0.45], [f * 4.25, 0.3, tau * 0.22], [f * 6.63, 0.16, tau * 0.12]], vol); burst(d, sr, at, 0.0015, 9000, 3000, vol * 0.7); };
/** Tombak: «تُم» in the middle of the skin, «بَک» on its edge. */
const tom = (d, sr, at, vol) => { thump(d, sr, at, 150, 84, 0.022, 0.13, vol); burst(d, sr, at, 0.008, 1500, 300, vol * 0.5); };
const bak = (d, sr, at, vol) => { modes(d, sr, at, [[410, 0.8, 0.022], [655, 0.6, 0.017], [1010, 0.45, 0.011]], vol); burst(d, sr, at, 0.008, 4600, 900, vol * 0.7); };
const plate = (f, n, tau) => Array.from({ length: n }, (_, i) => [f * [1, 1.51, 2.32, 2.87, 3.94, 5.12, 6.7][i] * rnd(0.96, 1.05), 1 / (1 + i * 0.6), (tau * rnd(0.7, 1.2)) / (1 + i * 0.35)]);
const smack = (d, sr, k = 1) => {
	thump(d, sr, 0, rnd(150, 185), rnd(50, 60), 0.016, 0.062 * k, 0.95);
	burst(d, sr, 0, 0.011, 5200, 900, 1.9);
	burst(d, sr, 0.003, 0.045 * k, 1300, 180, 1.25);
	for (let i = 0; i < 3; i++) modes(d, sr, rnd(0.004, 0.03), [[rnd(900, 2300), 0.16, 0.0035]], 1); // knuckles
};

/**
 * A short, kind laugh, half through the nose: it starts as «hm», opens into two to four soft «heh» that get lower, quieter and
 * further apart. p = pitch, size = length of the throat (1 = a man, smaller = shorter), open = how far the mouth opens.
 */
function chuckle(d, sr, { p, size = 1, open = 1, gap = 0.17, breath = 0.3, n = 3 }) {
	const k = 1 / size, x = new Float32Array(d.length), lp = lowpass(sr), lp2 = lowpass(sr);
	let at = 0.02;
	p *= rnd(0.95, 1.06);
	n += Math.random() < 0.4 ? 1 : 0;
	throat(x, sr, { at, len: 0.12, f0: line([[0, p * 0.94], [1, p * 1.12]]), f1: () => 270 * k, f2: () => 1050 * k, f3: () => 2300 * k, amp: line([[0, 0], [0.5, 0.42], [1, 0.12]]), breath: breath * 0.5, vol: 1, bw: [90, 260, 380] });
	at += 0.13;
	for (let i = 0; i < n; i++) {
		const q = i / n, top = p * (1.2 - q * 0.3) * rnd(0.97, 1.03), last = i === n - 1, l = (last ? 0.17 : 0.112) * rnd(0.92, 1.1), v = (1 - q * 0.62) * rnd(0.9, 1);
		// the air before the voice, coloured by the same mouth
		throat(x, sr, { at: at - 0.035, len: 0.06, f0: () => p, f1: () => (480 + 120 * open) * k, f2: () => 1500 * k, f3: () => 2500 * k, amp: line([[0, 0], [0.6, 0.16 * v], [1, 0]]), breath: 2.2, vol: 1, bw: [240, 340, 460] });
		throat(x, sr, { at, len: l, f0: line([[0, top * 0.95], [0.22, top * 1.05], [1, top * (last ? 0.72 : 0.84)]]), f1: line([[0, 430 * k], [0.3, (470 + 150 * open) * k], [1, 400 * k]]), f2: line([[0, 1420 * k], [0.35, 1560 * k], [1, 1380 * k]]), f3: () => 2520 * k, amp: line([[0, 0], [0.24, v], [0.5, v * 0.7], [1, 0]]), breath, rough: 0.05, vol: 1, bw: [120, 210, 330] });
		at += gap * (1 + q * 0.28) * rnd(0.95, 1.06);
	}
	for (let i = 0; i < d.length; i++) d[i] += lp2(lp(x[i], 3000), 4200) * 1.2; // nothing sharp in it
}

const SOUNDS = {
	/** Laughs of the people of «دست پنهان»: bright, deep, small, big and old, a robot. */
	laugh_high: [1.05, (d, sr) => chuckle(d, sr, { p: 262, size: 0.86, gap: 0.158 })],
	laugh_low: [1.1, (d, sr) => chuckle(d, sr, { p: 138, size: 1, gap: 0.176, breath: 0.26 })],
	laugh_tiny: [0.95, (d, sr) => chuckle(d, sr, { p: 372, size: 0.72, gap: 0.138, open: 0.8, breath: 0.34 })],
	laugh_big: [1.25, (d, sr) => chuckle(d, sr, { p: 104, size: 1.12, gap: 0.2, open: 1.25, breath: 0.24 })],
	/** The robot has no throat: a wooden bar and a glass laugh for it. */
	laugh_bot: [0.95, (d, sr) => { const f = rnd(500, 540); [[0, 1], [0.13, 1.19], [0.25, 1.06], [0.38, 0.89]].forEach(([at, k], i) => { modes(d, sr, at * rnd(0.97, 1.03), [[f * k, 0.9, 0.05], [f * k * 3.9, 0.2, 0.014]], 0.8 - i * 0.13); modes(d, sr, at + 0.012, [[f * k * 1.005, 0.4, 0.075]], 0.5 - i * 0.08); }); }],
	/** A playing card catches fire: the flame takes a breath, then small crackles in thin cardboard. */
	card_burn: [1.25, (d, sr) => {
		const a = lowpass(sr), b = lowpass(sr), hp = lowpass(sr);
		for (let i = 0; i < 1.15 * sr; i++) { const t = i / sr, e = Math.min(1, t / 0.16) * Math.exp(-Math.max(0, t - 0.16) * 3.4) * (1 + 0.3 * Math.sin(TAU * 9 * t + 2 * Math.sin(TAU * 3.7 * t))), x = b(a(rnd(-1, 1), 900 + 1500 * Math.exp(-t * 5)), 2600); d[i] += (x - hp(x, 170)) * e * 1.1; }
		for (let i = 0; i < 20; i++) burst(d, sr, 0.1 + rnd(0, 1) ** 1.25 * 0.95, rnd(0.0012, 0.0045), rnd(2200, 5200), 700, rnd(0.12, 0.5));
	}],
	/** A person is hit: fist on a coat, then the air goes out: «اوخ». */
	body: [0.52, (d, sr) => {
		smack(d, sr);
		const p = rnd(118, 150), l = rnd(0.17, 0.25);
		throat(d, sr, { at: 0.035, len: l, f0: line([[0, p * 1.32], [0.25, p * 1.2], [1, p * 0.72]]), f1: line([[0, 640], [0.4, 560], [1, 380]]), f2: line([[0, 1180], [1, 850]]), f3: () => 2450, amp: line([[0, 0], [0.12, 1], [0.45, 0.6], [1, 0]]), breath: 0.55, rough: 0.35, vol: 1.7 });
		burst(d, sr, 0.03 + l * 0.8, 0.07, 1700, 500, 0.32, 0.03); // breath after it
	}],
	/** Dull hit without a voice. */
	hit: [0.3, (d, sr) => smack(d, sr, 0.8)],
	/** Sheet metal: a dent, then small parts on the road. */
	metal: [0.85, (d, sr) => {
		thump(d, sr, 0, 170, 48, 0.02, 0.09, 0.9);
		burst(d, sr, 0, 0.02, 6500, 700, 1.7);
		modes(d, sr, 0, plate(rnd(185, 240), 7, 0.075), 0.42);
		modes(d, sr, rnd(0.035, 0.06), plate(rnd(300, 420), 6, 0.05), 0.24);
		for (let i = 0; i < 9; i++) modes(d, sr, 0.08 + rnd(0, 1) ** 1.6 * 0.5, plate(rnd(900, 2600), 3, 0.018), rnd(0.03, 0.12));
	}],
	/** A machine shorts out: relay clack, spitting arc, power sags. */
	spark: [0.6, (d, sr) => {
		modes(d, sr, 0, plate(rnd(380, 520), 5, 0.012), 0.5);
		thump(d, sr, 0, 120, 44, 0.03, 0.1, 0.8);
		const hp = lowpass(sr), R = reso(sr);
		let gate = 0, left = 0;
		for (let i = 0; i < d.length; i++) {
			const t = i / sr;
			if (--left <= 0) { gate = Math.random() < 0.42 * Math.exp(-t * 3) ? rnd(0.4, 1) : 0; left = rnd(0.0008, 0.011) * sr; }
			const x = rnd(-1, 1) * gate;
			d[i] += ((x - hp(x, 1400)) * 0.36 + R(x, 2700, 900) * 0.4) * Math.exp(-t * 6.5);
		}
	}],
	/** Mistake on a board or in a puzzle: two knuckles on a wooden table. */
	wood: [0.34, (d, sr) => {
		const f = rnd(172, 200);
		[[0, 1], [0.105, 0.8]].forEach(([at, v], i) => { modes(d, sr, at, [[f * (i ? 0.86 : 1), 1, 0.034], [f * 2.71, 0.4, 0.015], [f * 5.1, 0.2, 0.007]], 0.6 * v); burst(d, sr, at, 0.006, 3200, 500, 0.7 * v); });
	}],
	boom: [1.3, (d, sr) => {
		thump(d, sr, 0, 125, 34, 0.05, 0.24, 1.1);
		burst(d, sr, 0, 0.02, 7000, 1200, 1.6);
		burst(d, sr, 0.004, 0.2, 2600, 90, 2.1, 0.004);
		for (let i = 0; i < 16; i++) burst(d, sr, 0.09 + rnd(0, 1) ** 1.5 * 0.75, rnd(0.004, 0.016), rnd(1200, 4200), 300, rnd(0.12, 0.45));
	}],
	/* ---- the band of the arcade: santur, tombak, tea glass, wood ---- */
	/** Prize: spoon on a tea glass, twice. */
	coin: [0.5, (d, sr) => { const f = rnd(1640, 1720); glass(d, sr, 0, f, 0.7, 0.07); glass(d, sr, 0.062, f * 1.335, 1); }],
	/** Goal reached: a run in our own mode that ends in a tremolo, with the tombak under it. */
	level: [1.25, (d, sr) => { [293.7, 311.1, 370, 440].forEach((f, i) => santur(d, sr, i * 0.075, f * 2, 0.7)); riz(d, sr, 0.32, 1174.7, 7, 0.052, 0.8); santur(d, sr, 0.32, 293.7, 0.7); tom(d, sr, 0, 0.8); bak(d, sr, 0.15, 0.4); tom(d, sr, 0.32, 0.9); }],
	/** Achievement: glass, then a high tremolo. */
	ach: [1, (d, sr) => { glass(d, sr, 0, 1760, 0.8, 0.22); riz(d, sr, 0.09, 880, 5, 0.05, 0.7); santur(d, sr, 0.36, 1318.5, 0.9); glass(d, sr, 0.36, 2637, 0.4, 0.2); }],
	/** The end: the same mode walks down and the tombak closes it. */
	over: [1.6, (d, sr) => { [440, 370, 311.1, 293.7].forEach((f, i) => santur(d, sr, i * 0.17 * rnd(0.97, 1.04), f, 0.8)); santur(d, sr, 0.7, 146.8, 0.9, 0.997); tom(d, sr, 0.52, 0.7); tom(d, sr, 0.7, 0.9); }],
	/** A finger on a wooden key. */
	click: [0.09, (d, sr) => { modes(d, sr, 0, [[rnd(820, 900), 0.8, 0.008], [2300, 0.35, 0.004]], 1); burst(d, sr, 0, 0.003, 5000, 1200, 0.5); }],
	type: [0.07, (d, sr) => { modes(d, sr, 0, [[rnd(1300, 1700), 0.6, 0.004]], 1); burst(d, sr, 0.002, 0.006, 6000, 1500, 0.9); }],
	/** A card turned between two fingers. */
	/** Playing cards on felt: slid off the pack, laid down, turned over, slammed, a trick swept together, a riffle. */
	card_deal: [0.13, (d, sr) => { burst(d, sr, 0, 0.022, rnd(4200, 5200), 1300, 0.55, 0.016); burst(d, sr, 0.055, 0.007, 2600, 500, 0.4); }],
	card_lay: [0.14, (d, sr) => { burst(d, sr, 0, 0.006, rnd(5200, 6400), 1200, 0.9); burst(d, sr, 0.001, 0.02, 1500, 260, 0.75); thump(d, sr, 0, 190, 120, 0.01, 0.018, 0.3); }],
	card_turn: [0.15, (d, sr) => { burst(d, sr, 0, 0.012, 6000, 2200, 0.55, 0.01); burst(d, sr, 0.05, 0.005, 7000, 1700, 0.9); }],
	card_ruff: [0.24, (d, sr) => { burst(d, sr, 0, 0.003, 9000, 2600, 1.5); burst(d, sr, 0.004, 0.012, 5200, 1300, 0.8); burst(d, sr, 0.004, 0.026, 1500, 240, 1); thump(d, sr, 0.003, 165, 88, 0.016, 0.04, 0.85); modes(d, sr, 0.004, [[rnd(300, 340), 0.35, 0.016], [rnd(610, 660), 0.18, 0.009]], 1); }],
	card_over: [0.32, (d, sr) => { burst(d, sr, 0, 0.003, 9500, 2800, 1.8); burst(d, sr, 0.004, 0.014, 5600, 1300, 1); burst(d, sr, 0.004, 0.034, 1500, 200, 1.2); thump(d, sr, 0.003, 150, 68, 0.02, 0.065, 1.1); modes(d, sr, 0.004, [[rnd(240, 270), 0.45, 0.024], [rnd(520, 560), 0.22, 0.012]], 1); burst(d, sr, 0.085, 0.006, 4200, 900, 0.45); }],
	card_gather: [0.34, (d, sr) => { for (let i = 0; i < 4; i++) burst(d, sr, i * 0.045 * rnd(0.85, 1.15), 0.013, 4200, 1100, 0.4, 0.008); burst(d, sr, 0.22, 0.008, 3200, 500, 0.7); }],
	card_shuffle: [1.12, (d, sr) => {
		burst(d, sr, 0.03, 0.03, 3600, 900, 0.35, 0.03);
		for (let i = 0, t = 0.29; i < 30; i++, t += 0.0135 * rnd(0.75, 1.25)) { burst(d, sr, t, 0.0028, rnd(5600, 7600), 1700, 0.28 + 0.3 * Math.sin((Math.PI * i) / 30)); if (i % 3 === 0) burst(d, sr, t, 0.007, 1700, 400, 0.22); }
		burst(d, sr, 0.72, 0.035, 4200, 1200, 0.3, 0.03);
		for (const [t, v] of [[0.86, 0.8], [0.97, 0.6]]) { burst(d, sr, t, 0.006, 3400, 700, v); modes(d, sr, t, [[rnd(380, 430), 0.4, 0.012]], v); }
	}],
	flip: [0.16, (d, sr) => { burst(d, sr, 0, 0.018, 5200, 1500, 0.7, 0.012); burst(d, sr, 0.048, 0.006, 7000, 1800, 1); modes(d, sr, 0.048, [[560, 0.3, 0.008]], 1); }],
	/** Feet leave the ground: cloth and a skin that is let go. */
	jump: [0.26, (d, sr) => { let ph = 0; const lp = lowpass(sr); for (let i = 0; i < 0.17 * sr; i++) { const t = i / sr; ph += (150 + 330 * (t / 0.17) ** 0.7) / sr; d[i] += (Math.sin(TAU * ph) + 0.35 * Math.sin(TAU * ph * 2.01)) * Math.exp(-t * 17) * Math.min(1, t / 0.003) * 0.8 + lp(rnd(-1, 1), 900 + t * 14000) * Math.sin((Math.PI * t) / 0.17) * 0.35; } }],
	/** Slingshot: rubber snaps, the stone leaves. */
	shoot: [0.2, (d, sr) => { modes(d, sr, 0, [[rnd(300, 350), 0.8, 0.02], [690, 0.4, 0.012]], 1); burst(d, sr, 0, 0.004, 5000, 900, 0.9); burst(d, sr, 0.012, 0.035, 3800, 900, 0.5, 0.01); }],
	/* ---- damage and mistakes with a character of their own ---- */
	/** Snake: dry scales are crushed, a short rattle of the tail. */
	scales: [0.55, (d, sr) => {
		thump(d, sr, 0, 140, 60, 0.02, 0.05, 0.7);
		for (let i = 0; i < 14; i++) burst(d, sr, rnd(0, 1) ** 1.5 * 0.13, rnd(0.002, 0.006), rnd(2500, 6500), 900, rnd(0.4, 1.1));
		for (let i = 0; i < 13; i++) burst(d, sr, 0.17 + i * 0.024 * rnd(0.9, 1.1), 0.004, 7500, 2600, 0.55 * (1 - i / 15));
	}],
	/** Something heavy leaves the hook: slap on the water, then the bubbles. */
	splash: [0.8, (d, sr) => {
		burst(d, sr, 0, 0.014, 4200, 700, 1.3);
		burst(d, sr, 0.012, 0.11, 2600, 350, 1.3, 0.02);
		for (let i = 0; i < 9; i++) {
			const at = 0.12 + rnd(0, 1) ** 1.3 * 0.45, f = rnd(380, 950), s = Math.floor(at * sr), T = rnd(0.02, 0.045);
			let ph = 0;
			for (let j = 0; j < T * 6 * sr && s + j < d.length; j++) { const t = j / sr; ph += (f * (1 + t * 9)) / sr; d[s + j] += Math.sin(TAU * ph) * Math.exp(-t / T) * Math.min(1, t / 0.002) * 0.26; }
		}
	}],
	/** The stand groans: «اووه…», a dozen throats that do not agree. */
	crowd: [0.95, (d, sr) => {
		for (let i = 0; i < 7; i++) {
			const p = rnd(105, 245), l = rnd(0.5, 0.72);
			throat(d, sr, { at: rnd(0, 0.09), len: l, f0: line([[0, p * 1.06], [0.3, p * 1.12], [1, p * 0.76]]), f1: line([[0, 420], [0.3, 520], [1, 360]]), f2: line([[0, 900], [1, 760]]), f3: () => 2350, amp: line([[0, 0], [0.22, 1], [0.6, 0.7], [1, 0]]), breath: 0.35, rough: 0.12, vol: 0.32 });
		}
		burst(d, sr, 0.02, 0.17, 1900, 400, 0.4, 0.1);
	}],
	/** A tea glass falls on the tiles. */
	shatter: [0.85, (d, sr) => {
		burst(d, sr, 0, 0.012, 9000, 2200, 1.3);
		for (let i = 0; i < 5; i++) modes(d, sr, rnd(0, 0.006), [[rnd(1900, 5200), 0.4, rnd(0.02, 0.06)]], 1);
		for (let i = 0; i < 17; i++) { const f = rnd(2600, 7800); modes(d, sr, 0.02 + rnd(0, 1) ** 1.8 * 0.55, [[f, 1, rnd(0.008, 0.026)], [f * 1.47, 0.5, 0.008]], rnd(0.08, 0.3)); }
	}],
	/** Bug underfoot: the shell gives way, then the wet part. */
	squish: [0.34, (d, sr) => {
		for (let i = 0; i < 4; i++) burst(d, sr, i * 0.013 * rnd(0.7, 1.3), 0.0035, 5200, 1100, 1);
		const R = reso(sr);
		for (let i = 0; i < 0.16 * sr; i++) { const t = i / sr; d[Math.floor(0.045 * sr) + i] += R(rnd(-1, 1), 1500 - 6200 * t + 260 * Math.sin(TAU * 38 * t), 260) * Math.sin((Math.PI * t) / 0.16) * 1.5; }
		thump(d, sr, 0.02, 150, 80, 0.02, 0.035, 0.5);
	}],
	/** A swarm got through: tiny jaws, then the machine coughs. */
	swarm: [0.62, (d, sr) => {
		const R = [reso(sr), reso(sr)];
		let ph = 0;
		for (let i = 0; i < 0.32 * sr; i++) { const t = i / sr; ph += (118 + 50 * Math.sin(TAU * 13 * t)) / sr; const x = Math.exp(-(ph % 1) * 7) * (0.7 + rnd(-1, 1) * 0.4) - 0.14; d[i] += (R[0](x, 1700, 500) + R[1](x, 3400, 700)) * Math.sin((Math.PI * t) / 0.32) * 1.5; }
		for (let i = 0; i < 6; i++) burst(d, sr, 0.03 + i * 0.041 * rnd(0.8, 1.2), 0.003, 5600, 1500, 0.8);
		thump(d, sr, 0.27, 130, 46, 0.03, 0.09, 0.9);
		modes(d, sr, 0.27, plate(rnd(340, 420), 4, 0.02), 0.35);
	}],
	/** Seven flat stones come down. */
	stones: [0.95, (d, sr) => { for (let i = 0; i < 9; i++) { const at = i ? 0.03 + rnd(0, 1) ** 1.2 * 0.5 : 0, f = rnd(480, 1150), v = i ? rnd(0.3, 0.8) : 1; modes(d, sr, at, [[f, 0.8, 0.014], [f * 1.83, 0.5, 0.009], [f * 3.1, 0.3, 0.005]], v); burst(d, sr, at, 0.006, 5200, 900, v * 0.8); thump(d, sr, at, 170, 85, 0.015, 0.03, v * 0.5); } }],
	/** Pencil: the word is struck out. */
	scratch: [0.34, (d, sr) => {
		const R = reso(sr), hp = lowpass(sr);
		for (const [at, l, a, b] of [[0, 0.1, 1900, 3300], [0.13, 0.15, 3400, 1700]]) {
			const s = Math.floor(at * sr);
			let grain = 1;
			for (let i = 0; i < l * sr; i++) { const t = i / (l * sr); if (i % 70 === 0) grain = rnd(0.35, 1); const x = rnd(-1, 1) * grain; d[s + i] += (R(x, a + (b - a) * t, 1500) + (x - hp(x, 3800)) * 0.25) * Math.sin(Math.PI * t) ** 0.5; }
		}
		modes(d, sr, 0, [[310, 0.4, 0.012]], 1);
	}],
	/** A relay refuses: clack, clack, a spit of current. */
	fault: [0.24, (d, sr) => {
		[0, 0.07].forEach((at, i) => { modes(d, sr, at, plate(rnd(560, 640) * (i ? 0.84 : 1), 5, 0.01), 0.7); burst(d, sr, at, 0.004, 5200, 900, 0.8); });
		for (let i = 0; i < 6; i++) burst(d, sr, 0.09 + rnd(0, 0.06), 0.0014, 9000, 2500, rnd(0.3, 0.8));
	}],
	/** Plastic puck against the rail. */
	puck: [0.3, (d, sr) => { modes(d, sr, 0, [[720, 0.9, 0.018], [1530, 0.6, 0.012], [2840, 0.35, 0.007]], 1); burst(d, sr, 0, 0.004, 6000, 1200, 0.8); thump(d, sr, 0, 190, 90, 0.012, 0.04, 0.7); modes(d, sr, 0.085, [[690, 0.4, 0.012], [1490, 0.25, 0.008]], 1); }],
	/** A big animal low in its chest. */
	growl: [0.75, (d, sr) => { const p = rnd(66, 82); throat(d, sr, { len: 0.68, f0: line([[0, p], [0.35, p * 1.3], [1, p * 0.8]]), f1: line([[0, 380], [0.4, 620], [1, 340]]), f2: line([[0, 1050], [0.4, 1350], [1, 850]]), f3: () => 2300, amp: line([[0, 0], [0.2, 1], [0.7, 0.8], [1, 0]]), breath: 0.45, rough: 0.95, vol: 1.8 }); }],
	/** Truck horn: two brass reeds in one tube. */
	horn: [0.52, (d, sr) => { for (const f of [311, 392]) for (const [at, l] of [[0, 0.11], [0.15, 0.3]]) throat(d, sr, { at, len: l, f0: line([[0, f * 0.96], [0.12, f], [1, f * 0.99]]), f1: () => 760, f2: () => 1500, f3: () => 2700, amp: line([[0, 0], [0.1, 1], [0.85, 0.9], [1, 0]]), breath: 0.05, vol: 1.1 }); }],
	/** Watchman's bell struck by a hurried hand. */
	alarm: [0.7, (d, sr) => { [0, 0.095, 0.2].forEach((at, i) => { modes(d, sr, at, [[1046, 1, 0.12], [1052, 0.6, 0.1], [2510, 0.6, 0.06], [4390, 0.35, 0.03]], 0.7 + i * 0.12); burst(d, sr, at, 0.003, 7000, 1500, 0.5); }); }],
	/** Two hands. */
	clap: [0.2, (d, sr) => { for (const at of [0, 0.009, 0.017]) burst(d, sr, at, at ? 0.02 : 0.004, 3400, 800, at ? 1.2 : 0.9); modes(d, sr, 0.009, [[1080, 0.3, 0.006]], 1); }],
	/** A hall applauds: many pairs of hands, each with its own tempo; `ovation` is fuller and lasts longer. */
	applause: [1.9, (d, sr) => hands(d, sr, 26, 1.7)],
	ovation: [2.7, (d, sr) => { hands(d, sr, 60, 2.5); for (const [at, p] of [[0.35, 620], [0.9, 760]]) throat(d, sr, { at, len: 0.42, f0: line([[0, p * 0.8], [0.5, p * 1.25], [1, p]]), f1: () => 760, f2: () => 1500, f3: () => 2700, amp: line([[0, 0], [0.2, 1], [0.7, 0.8], [1, 0]]), breath: 0.3, vol: 0.5 }); }],
	/** Camera: two small blades. */
	shutter: [0.12, (d, sr) => { burst(d, sr, 0, 0.003, 7000, 2200, 1); burst(d, sr, 0.045, 0.004, 5200, 1500, 0.8); modes(d, sr, 0.045, [[2300, 0.25, 0.006]], 1); }],
	/** Curtain: cloth passes. */
	whoosh: [0.8, (d, sr) => { burst(d, sr, 0, 0.16, 2600, 500, 1, 0.22); burst(d, sr, 0.12, 0.12, 4200, 900, 0.4, 0.2); }],
	/** Sole on a wooden stage. */
	step: [0.16, (d, sr) => { modes(d, sr, 0, [[190, 1, 0.022], [410, 0.4, 0.012]], 1); burst(d, sr, 0, 0.004, 2600, 500, 0.5); }],
	/** Ice block breaks and slides. */
	ice: [0.5, (d, sr) => { burst(d, sr, 0, 0.006, 8500, 2500, 1.2); for (let i = 0; i < 9; i++) modes(d, sr, rnd(0, 1) ** 1.6 * 0.28, [[rnd(1700, 4600), 1, rnd(0.006, 0.02)]], rnd(0.2, 0.6)); burst(d, sr, 0.05, 0.09, 6000, 1800, 0.35, 0.04); }],
	/** Diesel pushes: rumble that climbs, air behind it. */
	turbo: [0.85, (d, sr) => { let ph = 0; const lp = lowpass(sr); for (let i = 0; i < 0.75 * sr; i++) { const t = i / sr, u = t / 0.75; ph += (48 + 120 * u * u) / sr; const p = ph % 1, e = Math.sin(Math.PI * u ** 0.7); d[i] += lp(Math.exp(-p * 6) - 0.17 + rnd(-1, 1) * 0.18, 500 + 1500 * u) * e * 1.6; } burst(d, sr, 0.2, 0.16, 5200, 1500, 0.6, 0.14); }],

	/* one note at 440 Hz; sound.js bends it to any pitch */
	/** «گشنه‌سواران»: the band of a catapult, a burst balloon, a surprised duck, teeth in something crisp, torn paper. */
	twang: [0.3, (d, sr) => { thump(d, sr, 0, rnd(300, 340), 120, 0.03, 0.05, 0.8); santur(d, sr, 0.004, rnd(150, 165), 0.5, 0.982); burst(d, sr, 0, 0.012, 3800, 900, 0.5); }],
	pop: [0.2, (d, sr) => { burst(d, sr, 0, 0.011, 5600, 900, 1.2); thump(d, sr, 0, 520, 170, 0.012, 0.022, 0.7); }],
	quack: [0.26, (d, sr) => { const p = rnd(235, 290), l = rnd(0.13, 0.18); throat(d, sr, { len: l, f0: line([[0, p], [0.35, p * 1.22], [1, p * 0.72]]), f1: line([[0, 620], [0.4, 860], [1, 560]]), f2: () => 1650, f3: () => 2900, amp: line([[0, 0], [0.12, 1], [0.7, 0.8], [1, 0]]), breath: 0.14, rough: 0.5, vol: 1.4 }); }],
	munch: [0.5, (d, sr) => { for (let i = 0; i < 3; i++) { const t = i * rnd(0.125, 0.15); for (let j = 0; j < 7; j++) burst(d, sr, t + rnd(0, 0.055), rnd(0.003, 0.009), rnd(1900, 4200), 500, rnd(0.25, 0.7) * (1 - i * 0.2)); thump(d, sr, t, 170, 90, 0.02, 0.03, 0.3); } }],
	paper: [0.24, (d, sr) => { burst(d, sr, 0, 0.045, rnd(5200, 6800), 1800, 0.9, 0.004); for (let j = 0; j < 6; j++) burst(d, sr, rnd(0, 0.12), 0.004, 6000, 1500, rnd(0.3, 0.7)); }],
	n_string: [1.1, (d, sr) => santur(d, sr, 0, 440, 1)],
	n_glass: [0.8, (d, sr) => glass(d, sr, 0, 440, 1, 0.22)],
	n_wood: [0.35, (d, sr) => { modes(d, sr, 0, [[440, 1, 0.06], [1732, 0.4, 0.016], [4100, 0.14, 0.006]], 1); burst(d, sr, 0, 0.004, 3600, 800, 0.4); }],
	/** Kitten: «میو» — lips closed, open wide, close again. */
	meow: [0.85, (d, sr) => {
		const p = rnd(560, 760), l = rnd(0.48, 0.74), o = rnd(0.32, 0.46);
		throat(d, sr, { len: l, f0: line([[0, p * 0.8], [o, p * 1.24], [0.7, p * 1.08], [1, p * 0.7]]), f1: line([[0, 420], [0.14, 620], [o, 1480], [0.72, 1250], [1, 600]]), f2: line([[0, 1500], [0.2, 2700], [o, 2900], [0.75, 1900], [1, 1200]]), f3: line([[0, 3600], [o, 4400], [1, 3500]]), amp: line([[0, 0], [0.1, 0.35], [o, 1], [0.7, 0.75], [1, 0]]), breath: 0.1, rough: 0.05, vol: 1.8, bw: [220, 300, 480], cut: 1100 });
	}],
	/** Tiny question: «میـ؟» */
	mew: [0.42, (d, sr) => {
		const p = rnd(820, 1080), l = rnd(0.2, 0.32);
		throat(d, sr, { len: l, f0: line([[0, p * 0.88], [0.55, p * 1.14], [1, p * 1.02]]), f1: line([[0, 500], [0.4, 1250], [1, 820]]), f2: line([[0, 2300], [0.4, 3300], [1, 2700]]), f3: () => 4900, amp: line([[0, 0], [0.18, 0.7], [0.5, 1], [1, 0]]), breath: 0.13, vol: 1.7, bw: [240, 330, 500], cut: 1300 });
	}],
	/** Frightened by the light: spit, then a hiss from an open mouth. */
	hiss: [0.75, (d, sr) => {
		const R = [reso(sr), reso(sr), reso(sr)], hp = lowpass(sr), l = rnd(0.45, 0.62), a = rnd(0.92, 1.1);
		burst(d, sr, 0, 0.007, 6500, 1500, 1);
		for (let i = 0; i < l * sr && i < d.length; i++) {
			const t = i / (l * sr), x = rnd(-1, 1), e = Math.min(1, t / 0.09) * (1 - t) ** 1.3 * (1 + 0.22 * Math.sin((TAU * 31 * i) / sr));
			const y = R[0](x, 2300 * a, 700) * 0.7 + R[1](x, (4300 - 700 * t) * a, 1300) + R[2](x, 7600 * a, 2400) * 0.8;
			d[i] += (y - hp(y, 900)) * e * 1.3;
		}
	}],
	/** Paws out: a short, torn yowl. */
	yowl: [0.6, (d, sr) => {
		const p = rnd(520, 640);
		throat(d, sr, { len: rnd(0.36, 0.46), f0: line([[0, p * 0.9], [0.22, p * 1.6], [0.6, p * 1.25], [1, p * 0.6]]), f1: line([[0, 800], [0.25, 1650], [1, 800]]), f2: line([[0, 2400], [0.3, 2900], [1, 1500]]), f3: () => 4300, amp: line([[0, 0], [0.08, 1], [0.6, 0.8], [1, 0]]), breath: 0.35, rough: 0.8, vol: 1.7, bw: [260, 340, 520], cut: 900 });
	}],
	purr: [1.9, (d, sr) => {
		const R = [reso(sr), reso(sr)], hp = lowpass(sr), n = d.length;
		let ph = 0, a = 1;
		for (let i = 0; i < n; i++) {
			const t = i / n, inhale = t > 0.52;
			ph += (inhale ? 27.5 : 24.5) / sr;
			if (ph > 1) { ph -= 1; a = rnd(0.75, 1.15); }
			const x = (Math.exp(-ph * 9) * (0.6 + rnd(-1, 1) * 0.7)) * a, e = Math.sin(Math.PI * t) ** 0.6 * (Math.abs(t - 0.52) < 0.03 ? 0.25 : 1);
			const y = R[0](x, inhale ? 240 : 190, 150) + R[1](x, inhale ? 720 : 560, 320) * 0.9;
			d[i] += (y - hp(y, 110)) * e * 1.4;
		}
	}],
};
export const NAMES = Object.keys(SOUNDS);
const DRY = /^n_|^card_|^(click|type|flip)$/; // no room on these

/** One variant as samples: light saturation, two early reflections, peak at 0.9, faded end. */
export function render(name, sr = 44100) {
	const dry = DRY.test(name), [len, make] = SOUNDS[name], n = Math.floor((len + 0.09) * sr), d = new Float32Array(n);
	make(d, sr);
	const e1 = Math.floor(rnd(0.017, 0.023) * sr), e2 = Math.floor(rnd(0.037, 0.045) * sr);
	for (let i = n - 1; i >= 0; i--) d[i] = Math.tanh(d[i] * 1.25) + (dry ? 0 : (i > e1 ? d[i - e1] * 0.13 : 0) + (i > e2 ? d[i - e2] * 0.08 : 0));
	let peak = 0, dc = 0;
	for (let i = 0; i < n; i++) { dc += (d[i] - dc) * (180 / sr); d[i] -= dc; } // nothing under ~30 Hz
	for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; }
	const g = 0.9 / (peak || 1), f = Math.floor(sr * 0.03);
	for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, (n - i) / f);
	return d;
}

/** What is hit in each game (key = engine). Everything else is a knock on wood. */
const KIND = {
	metal: ['tehran-taxi', 'ice-caravan', 'jota', 'simorgh-station'],
	spark: ['server-ping', 'stack-memory', 'debugger', 'bug-breaker', 'rhythm-code', 'type-code'],
	body: ['pixel-runner', 'tehran-metro', 'korosh-run', 'haft-sang', 'cheragh', 'desert-train', 'jump-scene', 'bi-seda'],
	scales: ['snake'], splash: ['caspian-fishing'], crowd: ['penalty', 'foosball'], shatter: ['haft-sin', 'qahvechi'], swarm: ['bug-hunter'], puck: ['air-hockey'], hit: ['mench'], scratch: ['vazhe'],
};
export const kindOf = (engine) => Object.keys(KIND).find((k) => KIND[k].includes(engine)) || 'wood';
const WRONG = {
	fault: ['debugger', 'stack-memory', 'bits', 'server-ping', 'hex-hunter'], scratch: ['naqqash', 'vazhe', 'esm-famil', 'math-sprint', 'sudoku', 'type-code', 'iran-quiz'],
	squish: ['bug-hunter'], splash: ['caspian-fishing'], puck: ['air-hockey'],
};
export const wrongOf = (engine) => Object.keys(WRONG).find((k) => WRONG[k].includes(engine)) || 'wood';

/* ---------- «بیبو» speaks his own language (letters: lib/gapo-tongue.js) ---------- */
// The box resonates at three places; where they sit makes the vowel (Hz). Second value: how long it is held.
const BOX = { a: [[840, 1330, 2900], 1.15], e: [[520, 2050, 2900], 0.95], i: [[330, 2500, 3300], 0.85], o: [[500, 880, 2700], 1.15], u: [[330, 680, 2500], 1] };
// Every syllable has its own note: the vowel gives the step, a bright consonant lifts it by one. A word is therefore always the same small tune.
const SCALE = [-5, -3, 0, 2, 4, 7, 9], STEP = { u: 0, o: 1, a: 2, e: 4, i: 5 }, BRIGHT = 'tslh';
// How a consonant opens: [seconds, resonances the mouth comes from, voice while it is closed]
const OPEN = {
	k: [0.034, [500, 1700, 2600], 0], t: [0.032, [380, 1900, 2900], 0], p: [0.042, [380, 750, 2300], 0], s: [0.1, [380, 1900, 2900], 0], h: [0.075, null, 0],
	b: [0.046, [300, 700, 2300], 0.4], m: [0.082, [270, 800, 2200], 0.62], n: [0.08, [270, 1650, 2600], 0.55], l: [0.074, [360, 1150, 2700], 0.6], r: [0.096, [450, 1250, 2000], 0.7],
};
const SINE = Float32Array.from({ length: 2049 }, (_, i) => Math.sin((TAU * i) / 2048));
/**
 * He is a hollow wooden box, so he speaks like one somebody blows over: round, low and airy, no throat and no edge. The hole of the
 * box changes with the vowel, and every consonant has a sound of its own: k a wood block, t a tick, p a puff, b a soft skin, s and h
 * only air, m and n hummed with the lid on, l a slide, r a roll.
 * syl: ['ka', 'ri', ' bo', …], a space in front = a new word (gapo-tongue.js); mood shapes pace and melody.
 * Returns [samples, start of every syllable in seconds]. f0 fixes the pitch (he hums while he eats).
 */
export function speak(syl, { mood = 'calm', f0 = 0, sr = 44100 } = {}) {
	// pitch, slope from first to last syllable, pace, grumble (slow flutter of the air), how far the melody jumps
	const [base, rise, pace, grum, jump] = { calm: [247, 0.94, 1.05, 0, 0.8], angry: [196, 0.86, 0.88, 0.5, 0.9], ask: [252, 1.12, 1, 0, 1], sad: [220, 0.8, 1.45, 0.12, 0.6], glad: [294, 1.08, 0.88, 0, 1.15], sly: [202, 1.04, 1.2, 0.25, 0.85] }[mood];
	const N = syl.length, at = [], open = [], held = [];
	let t = 0.02;
	syl.forEach((s, i) => {
		const [c, w] = s.trim(), first = !i || s[0] === ' ', last = i === N - 1;
		if (i && first) t += 0.075 * pace; // a breath between two words
		at.push(t);
		open.push(OPEN[c][0]);
		held.push((0.098 * BOX[w][1] * (first ? 1.18 : 1) + rnd(0, 0.012) + (last ? 0.12 : 0)) * pace);
		t += open[i] + held[i];
	});
	const d = new Float32Array(Math.floor((t + 0.45) * sr)), lp1 = lowpass(sr), lp2 = lowpass(sr), A1 = reso(sr), A2 = reso(sr), hiss = reso(sr), BLOCK = 32;
	let ph = 0, from = 0, mouth = null;
	const K = 12, amp = new Float32Array(K), inc = new Float32Array(K), now = [0, 0, 0];
	syl.forEach((q, i) => {
		const [c, w] = q.trim(), first = !i || q[0] === ' ', lastOne = i === N - 1, end = lastOne || syl[i + 1][0] === ' ';
		const [, closed, hum] = OPEN[c], goal = BOX[w][0], T = at[i], tOpen = open[i], tail = end ? 0.06 : 0.012, dur = tOpen + held[i] + tail, n = Math.floor(dur * sr), s0 = Math.floor(T * sr);
		const note = SCALE[Math.min(6, STEP[w] + (BRIGHT.includes(c) ? 1 : 0))] * jump;
		const p = f0 || base * rise ** (N > 1 ? i / (N - 1) : 0) * 2 ** (note / 12) * rnd(0.99, 1.01), start = first || !from ? p * 0.93 : from;
		if (c === 'k') { modes(d, sr, T, [[470, 0.3, 0.013], [1130, 0.12, 0.007]], 1); burst(d, sr, T, 0.006, 2300, 700, 0.16); }
		else if (c === 't') { modes(d, sr, T, [[980, 0.2, 0.008], [2100, 0.08, 0.004]], 1); }
		else if (c === 'p') { thump(d, sr, T, 230, 110, 0.012, 0.02, 0.34); burst(d, sr, T + 0.004, 0.016, 1200, 300, 0.32, 0.004); }
		else if (c === 'b') thump(d, sr, T, 170, 92, 0.02, 0.032, 0.42);
		const src = closed || goal, begin = mouth && !first ? mouth : src;
		amp.fill(0);
		for (let j = 0; j < n && s0 + j < d.length; j++) {
			const u = j / sr, v = u - tOpen;
			if (j % BLOCK === 0) {
				// the mouth: from where it was to the consonant, then open to the vowel
				for (let m = 0; m < 3; m++) {
					const x = v < 0 ? Math.min(1, u / (tOpen * 0.7)) : Math.min(1, v / 0.055), k = x * x * (3 - 2 * x);
					now[m] = v < 0 ? begin[m] + (src[m] - begin[m]) * k : src[m] + (goal[m] - src[m]) * k;
				}
				const f = (ph && f0) || p;
				for (let k = 0; k < K; k++) {
					const F = f * (k + 1), g = (m, bw) => 1 / (1 + ((F - now[m]) / bw) ** 2);
					const want = F > 3800 ? 0 : (k ? 0 : 0.5) + (g(0, 170) + 0.62 * g(1, 230) + 0.16 * g(2, 320)) / (1 + k * 0.1);
					inc[k] = (want * 0.62 - amp[k]) / BLOCK;
				}
			}
			const sl = Math.max(0, Math.min(1, (v + 0.02) / 0.06)), r = Math.max(0, v) / held[i];
			const bend = lastOne ? (mood === 'ask' ? 1 + 0.24 * Math.min(1, r) ** 2 : 1 - 0.09 * Math.min(1, r) ** 2) : end ? 1 - 0.03 * Math.min(1, r) : 1;
			const f = (start + (p - start) * sl * sl * (3 - 2 * sl)) * (1 + 0.006 * Math.sin(TAU * 5.2 * u)) * bend;
			ph += f / sr;
			if (ph >= 1) ph -= 1;
			let x = 0;
			for (let k = 0; k < K; k++) { amp[k] += inc[k]; if (amp[k] > 0.002) x += SINE[((ph * (k + 1)) % 1) * 2048 | 0] * amp[k]; }
			const voiced = v < 0 ? hum * Math.min(1, u / 0.018) * (c === 'r' ? 0.5 + 0.5 * Math.cos(TAU * 31 * u) : 1) : hum + (1 - hum) * Math.min(1, v / 0.016);
			const e = voiced * Math.min(1, (dur - u) / (end ? 0.065 : 0.014)) * (first ? 1 : 0.82) * (1 - grum * 0.45 * (0.5 + 0.5 * Math.sin(TAU * 17 * u)));
			const noise = rnd(-1, 1), blow = v < 0 ? (c === 'h' ? 1.5 * Math.sin((Math.PI * u) / (tOpen * 1.15)) : 0) : 0.16;
			d[s0 + j] += x * e * 0.5 + (blow ? (A1(noise, now[0], 150) + A2(noise, now[1], 260) * 0.7) * blow * (v < 0 ? 1 : e) : 0);
			if (c === 's' && v < 0.02) d[s0 + j] += hiss(noise, 2700, 1100) * 0.4 * Math.sin((Math.PI * Math.min(1, u / (tOpen + 0.02)))) ** 1.5;
		}
		from = f0 ? 0 : p;
		mouth = end ? null : goal;
	});
	let peak = 0, dc = 0;
	for (let i = 0; i < d.length; i++) { const x = lp2(lp1(d[i], 3400), 4600); dc += (x - dc) * (200 / sr); d[i] = x - dc; }
	const e1 = Math.floor(sr * 0.029), e2 = Math.floor(sr * 0.047); // a little room, darker than the voice
	for (let i = d.length - 1; i > e2; i--) d[i] += d[i - e1] * 0.1 + d[i - e2] * 0.07;
	for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
	const g = 0.7 / (peak || 1), f = Math.floor(sr * 0.05);
	for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, (d.length - i) / f);
	return [d, at];
}

export function foley(ac, out) {
	const bank = {};
	const add = (name) => {
		const d = render(name, ac.sampleRate), b = ac.createBuffer(1, d.length, ac.sampleRate);
		b.getChannelData(0).set(d);
		(bank[name] ||= []).push(b);
	};
	// Computing a sound can take longer than a frame: only the very first one is made on the spot, the other variants when the page has nothing to do.
	const todo = [];
	let busy = false;
	const later = () => {
		if (busy || !todo.length) return;
		busy = true;
		const go = () => { busy = false; const n = todo.shift(); if (n && (bank[n] || []).length < 3) add(n); later(); };
		window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 120);
	};
	return {
		/** «بیبو» says syllables; returns when each one starts (seconds from now). */
		say(syl, { vol = 0.3, ...o } = {}) {
			const [d, at] = speak(syl, { ...o, sr: ac.sampleRate }), b = ac.createBuffer(1, d.length, ac.sampleRate), s = ac.createBufferSource(), g = ac.createGain();
			b.getChannelData(0).set(d);
			s.buffer = b;
			g.gain.value = vol;
			s.connect(g).connect(out);
			s.start();
			return at;
		},
		/** Make these ready before they are needed (while a menu or an intro is shown). */
		warm(names) {
			for (let i = 0; i < 3; i++) for (const n of names) if (SOUNDS[n] && (bank[n] || []).length + i < 3) todo.push(n);
			later();
		},
		/** rate may be [from, to]; at: seconds from now; len: cut the ring after this many seconds. */
		play(name, { vol = 0.4, pan = 0, rate = 1, at = 0, len = 0 } = {}) {
			if (!SOUNDS[name]) return;
			const list = (bank[name] ||= []);
			if (!list.length) add(name);
			else if (list.length < 3 && !todo.includes(name)) { todo.push(name); later(); }
			const s = ac.createBufferSource(), g = ac.createGain();
			s.buffer = list[Math.floor(Math.random() * list.length)];
			const t = ac.currentTime + at, tuned = name.startsWith('n_'), [a, z] = Array.isArray(rate) ? rate : [rate, rate], w = tuned ? 1 : rnd(0.965, 1.035);
			s.playbackRate.setValueAtTime(a * w, t);
			if (z !== a) s.playbackRate.exponentialRampToValueAtTime(z * w, t + (len || 0.2));
			g.gain.setValueAtTime(vol * rnd(0.88, 1), t);
			if (len) { g.gain.setValueAtTime(vol, t + len); g.gain.exponentialRampToValueAtTime(0.0005, t + len + 0.16); }
			let tail = s.connect(g);
			if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); tail = tail.connect(p); }
			tail.connect(out);
			s.start(t);
			if (len) s.stop(t + len + 0.18);
		},
	};
}
