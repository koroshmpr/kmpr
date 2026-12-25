/**
 * His piano and the small band. A felt piano: two strings a hair apart, the high partials nearly gone and quicker to die, the soft
 * thump of the felt before them. Every sound is computed once per pitch region and only bent by a semitone or so; no samples, no
 * oscillators. render(name, midi, rate) also runs in Node. band(ac, out) plays on any audio context (tests use an offline one).
 */
const TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
/** Adds a dying sine without calling sin() for every sample. */
function partial(d, sr, f, amp, tau, at = 0, rise = 0.004, tau2 = 0, mix = 0) {
	if (f > sr * 0.45 || f > 9000) return;
	const w = (TAU * f) / sr, c = 2 * Math.cos(w), ph = rnd(0, 0.5), s = Math.floor(at * sr), up = Math.max(1, rise * sr);
	let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = amp * (1 - mix), g = amp * mix;
	const k = Math.exp(-1 / (tau * sr)), k2 = tau2 ? Math.exp(-1 / (tau2 * sr)) : 0;
	for (let i = 0; s + i < d.length; i++) {
		const y = c * y1 - y2;
		y2 = y1; y1 = y;
		const v = i < up ? 0.5 - 0.5 * Math.cos((Math.PI * i) / up) : 1;
		d[s + i] += y * (e + g) * v;
		e *= k; g *= k2;
		if (e + g < 1e-5) break;
	}
}
function thud(d, sr, cut, tau, vol, low = 60) {
	const k = 1 - Math.exp((-TAU * cut) / sr), k0 = 1 - Math.exp((-TAU * low) / sr);
	let a = 0, b = 0, c = 0;
	for (let i = 0; i < d.length && i < tau * 7 * sr; i++) { a += (rnd(-1, 1) - a) * k; b += (a - b) * k; c += (b - c) * k0; d[i] += (b - c) * vol * Math.exp(-i / sr / tau) * Math.min(1, i / (sr * 0.002)); }
}
const MAKE = {
	key: [(m) => (m < 55 ? 3.4 : 2.7), (d, sr, m) => {
		const f = hz(m), T = 1.5 * (220 / f) ** 0.45;
		for (const det of [0.99965, 1.0004]) for (let n = 1; n < 13; n++) {
			const fn = n * f * det * Math.sqrt(1 + 0.00035 * n * n), a = (Math.abs(Math.sin(Math.PI * n * 0.13)) / n ** 0.72) * Math.exp(-((fn / 1500) ** 1.1));
			partial(d, sr, fn, a, T / (2.6 + n * 0.5), 0, 0.006, T / (0.75 + n * 0.22), 0.42);
		}
		thud(d, sr, 420, 0.022, 0.9);
		partial(d, sr, 118, 0.05, 0.03);
	}, 0.8],
	bass: [() => 1.9, (d, sr, m) => {
		const f = hz(m);
		for (let n = 1; n < 9; n++) partial(d, sr, n * f * (1 + 0.0004 * n * n), [0.9, 1, 0.55, 0.3, 0.16, 0.09, 0.05, 0.03][n - 1], 0.75 / (1 + n * 0.42), 0, 0.008);
		thud(d, sr, 900, 0.012, 0.35);
	}, 0.8],
	brush: [() => 0.22, (d, sr) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, x = rnd(-1, 1); a += (x - a) * 0.62; b += (a - b) * 0.2; d[i] = (a - b) * Math.min(1, t / 0.018) * Math.exp(-t / 0.045); } }, 0.4],
	kick: [() => 0.35, (d, sr) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; ph += (52 + 60 * Math.exp(-t / 0.02)) / sr; d[i] = Math.sin(TAU * ph) * Math.exp(-t / 0.075) * Math.min(1, t / 0.004); } thud(d, sr, 500, 0.01, 0.4); }, 0.8],
	tap: [() => 0.16, (d, sr) => { partial(d, sr, 380, 0.7, 0.018, 0, 0.001); partial(d, sr, 905, 0.3, 0.01, 0, 0.001); thud(d, sr, 2600, 0.012, 0.8, 300); }, 0.6],
	string: [() => 2, (d, sr, m) => { const f = hz(m); for (const det of [0.9994, 1.0009]) for (let n = 1; n < 9; n++) partial(d, sr, n * f * det, Math.abs(Math.sin(Math.PI * n * 0.19)) / n ** 1.1, 0.75 / (1 + n * 0.5), 0, 0.0015); thud(d, sr, 2400, 0.004, 0.5, 300); }, 0.7],
};
const REGION = 3, near = (m) => Math.round(m / REGION) * REGION;
export function render(name, m, sr) {
	const [len, fn, peak] = MAKE[name], d = new Float32Array(Math.floor(len(m) * sr));
	fn(d, sr, m);
	let p = 0;
	for (const v of d) p = Math.max(p, Math.abs(v));
	const g = peak / (p || 1), tail = Math.floor(sr * 0.08);
	for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, (d.length - i) / tail);
	return d;
}

export function band(ac, out) {
	const bank = new Map(), bus = ac.createGain(), comp = ac.createDynamicsCompressor(), room = ac.createConvolver(), wet = ac.createGain();
	comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
	const n = Math.floor(ac.sampleRate * 1.3), ir = ac.createBuffer(2, n, ac.sampleRate);
	for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (rnd(-1, 1) - y) * (0.32 - 0.24 * (i / n)); d[i] = y * Math.exp((-5.2 * i) / n) * Math.min(1, i / 300); } }
	room.buffer = ir;
	wet.gain.value = 0.34;
	bus.gain.value = 0.74; // the loudest moment of a song stays under full scale
	bus.connect(comp).connect(out);
	bus.connect(room).connect(wet).connect(out);
	const live = new Set();
	const buffer = (name, m) => {
		const r = m ? near(m) : 0, k = name + r;
		if (!bank.has(k)) { const d = render(name, r || 60, ac.sampleRate), b = ac.createBuffer(1, d.length, ac.sampleRate); b.getChannelData(0).set(d); bank.set(k, b); }
		return [bank.get(k), m ? 2 ** ((m - r) / 12) : 1];
	};
	return {
		/** at: seconds from now · len: when the damper comes down · dull: a wrong key · far: from another room. */
		play(name, m, { v = 0.5, at = 0, len = 0, dull = false, far = false } = {}) {
			const [b, rate] = buffer(name, m), s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + Math.max(0, at);
			s.buffer = b;
			s.playbackRate.value = rate * (dull ? 0.994 : 1);
			g.gain.setValueAtTime(v * rnd(0.94, 1), t);
			let tail = s;
			if (dull || far) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dull ? 520 : 900; f.Q.value = 0.3; tail = tail.connect(f); }
			tail.connect(g);
			if (far) { const w = ac.createGain(); w.gain.value = 1.5; g.connect(room); g.connect(w).connect(room); } else g.connect(bus);
			s.start(t);
			if (len) { g.gain.setTargetAtTime(0, t + len, 0.09); s.stop(t + len + 0.6); }
			live.add(s);
			s.onended = () => { live.delete(s); g.disconnect(); };
		},
		/** The hand flat on the strings. */
		stop() { live.forEach((s) => { try { s.stop(ac.currentTime + 0.03); } catch (e) { /* over already */ } }); live.clear(); },
		/** Work for quiet moments: everything a lesson needs. */
		jobs: () => [...[36, 39, 42, 45].map((m) => () => buffer('bass', m)), ...[60, 63, 66, 69, 72, 48, 51, 54, 57].map((m) => () => buffer('key', m)), ...['brush', 'kick', 'tap'].map((q) => () => buffer(q, 0)), ...[72, 75, 78, 81, 84].map((m) => () => buffer('string', m))],
	};
}
