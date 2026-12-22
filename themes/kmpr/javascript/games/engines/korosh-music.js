/** «کوروش دیباگر» music + effects: original chiptune (pulse, triangle, noise) on WebAudio. */
const midi = (name) => { if (name === '.') return -1; const m = /^([A-G])(#|b)?(\d)$/.exec(name); return 12 * (Number(m[3]) + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const chord = (c) => { const m = /^([A-G])(#|b)?(m)?$/.exec(c); const root = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return { root, tones: [0, m[3] ? 3 : 4, 7].map((t) => (root + t) % 12) }; };
const song = (bpm, lead, chords) => ({ bpm, lead: lead.trim().split(/\s+/).map(midi), chords: chords.trim().split(/\s+/).map(chord) });
const SONGS = {
	plains: song(176, 'C5 . E5 G5 . E5 A5 .  G5 . E5 . C5 D5 E5 .  F5 . A5 C6 . A5 D6 .  C6 . . B5 A5 . G5 .  A5 . F5 . A5 G5 . E5  F5 . D5 . F5 E5 . C5  D5 E5 F5 G5 A5 B5 C6 .  G5 . E5 . C5 . . .  E5 . E5 F5 G5 . C6 .  B5 . G5 . E5 . D5 .  A4 . C5 D5 E5 . A5 .  G5 . E5 . D5 . C5 .  F5 . F5 G5 A5 . F5 .  E5 . C5 . G4 . C5 .  D5 . G5 . F5 E5 D5 .  C5 . G4 . C5 . . .', 'C C F C F Dm G C C G Am C F C G C'),
	under: song(150, 'A4 . A5 . . G5 E5 .  . . C5 . D5 . E5 .  A4 . A5 . . G5 E5 .  . . D5 . C5 . B4 .  F4 . F5 . . E5 C5 .  . . A4 . B4 . C5 .  E5 . D5 . C5 . B4 .  A4 . . . E4 . . .', 'Am Am Am E F F E Am'),
	desert: song(160, 'D5 . F#5 G5 A5 . G5 F#5  G5 . Eb5 . D5 . . .  C5 . Eb5 F#5 G5 . F#5 Eb5  D5 . C5 . D5 . . .  A5 . Bb5 A5 G5 . F#5 G5  A5 . G5 F#5 Eb5 . D5 .  C5 D5 Eb5 F#5 G5 A5 Bb5 A5  D5 . . . D4 . . .', 'D Gm Cm D Gm D Cm D'),
	night: song(168, 'E5 . . B4 E5 . G5 .  F#5 . D5 . B4 . . .  C5 . E5 . G5 . C6 .  B5 . . . G5 . . .  A5 . G5 . F#5 . E5 .  D5 . E5 . F#5 . B4 .  E5 F#5 G5 A5 B5 . A5 G5  E5 . . . . . . .', 'Em D C G Am D Em Em'),
	boss: song(192, 'C5 . C5 D#5 . C5 F5 .  F#5 . F5 . D#5 . C5 .  C5 . C5 D#5 . C5 G5 .  F#5 . F5 . D#5 . D5 .  G#4 . C5 . D#5 . G#5 .  G5 . F5 . D#5 . D5 .  C5 D5 D#5 F5 G5 G#5 B5 C6  C5 . . . G4 . . .', 'Cm Cm Cm G G# G# G Cm'),
	room: song(184, 'C6 . G5 . E5 . G5 .  A5 . F5 . D5 . F5 .  E5 . C5 . E5 . G5 .  F5 E5 D5 C5 B4 . G4 .', 'C F C G'),
};
export function createMusic() {
	let ac = null, master = null, p25 = null, p12 = null, timer = 0, step = 0, cur = null, next = 0, on = false, speed = 1, nbuf = null;
	const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
	const wave = (duty) => { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty); return ac.createPeriodicWave(re, im); };
	const ensure = () => {
		if (ac) return true;
		try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); p25 = wave(0.25); p12 = wave(0.125); return true; } catch (e) { return false; }
	};
	const tone = (w, f, t, d, v, slide) => {
		const o = ac.createOscillator(), g = ac.createGain();
		if (w === 'p25') o.setPeriodicWave(p25); else if (w === 'p12') o.setPeriodicWave(p12); else o.type = w;
		o.frequency.setValueAtTime(f, t);
		if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
		o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.02);
	};
	const noise = (t, d, v, hp) => {
		if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate); const dd = nbuf.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1; }
		const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
		f.type = 'highpass'; f.frequency.value = hp; s.buffer = nbuf; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
		s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + d + 0.02);
	};
	const BASS = [0, -1, -1, 7, -1, 12, 7, -1];
	const tick = () => {
		const spb = 60 / (cur.bpm * speed) / 2;
		while (next < ac.currentTime + 0.15) {
			const i = step % cur.lead.length, ch = cur.chords[Math.floor(i / 8) % cur.chords.length], t = next + (i % 2 ? spb * 0.1 : 0), m = cur.lead[i];
			if (m > 0) {
				const hold = cur.lead[(i + 1) % cur.lead.length] === -1;
				tone('p25', hz(m), t, spb * (hold ? 1.3 : 0.6), 0.07);
				for (let d = 3; d <= 9; d++) if (ch.tones.includes(((m - d) % 12 + 12) % 12)) { tone('p12', hz(m - d), t, spb * (hold ? 1.2 : 0.55), 0.03); break; }
			}
			const b = BASS[i % 8];
			if (b >= 0) tone('triangle', hz(36 + ch.root + b), t, spb * 0.85, 0.24);
			if (i % 8 === 0 || i % 8 === 5) tone('sine', 140, t, 0.09, 0.3, 50);
			if (i % 8 === 2 || i % 8 === 6) noise(t, 0.09, 0.11, 1800);
			noise(t, 0.025, 0.03, 7000);
			next += spb;
			step++;
		}
	};
	const sfx = (kind) => {
		if (!on || !ensure()) return;
		const t = ac.currentTime + 0.01;
		if (kind === 'jump') return tone('p25', 300, t, 0.15, 0.06, 700);
		if (kind === 'stomp') return tone('p12', 260, t, 0.1, 0.07, 90);
		if (kind === 'bump') return tone('triangle', 130, t, 0.08, 0.15, 90);
		if (kind === 'shot') return tone('p12', 900, t, 0.08, 0.04, 400);
		if (kind === 'hit') return noise(t, 0.2, 0.2, 400);
		const seqs = { coin: [[88, 0.05], [93, 0.2]], power: [[60, 0.05], [64, 0.05], [67, 0.05], [72, 0.05], [76, 0.05], [79, 0.05], [84, 0.05], [88, 0.2]], one: [[76, 0.08], [79, 0.08], [88, 0.08], [84, 0.08], [86, 0.08], [91, 0.22]], clear: [[67, 0.1], [72, 0.1], [76, 0.1], [79, 0.2], [76, 0.1], [79, 0.5]], die: [[71, 0.12], [70, 0.12], [69, 0.12], [64, 0.45]], boss: [[48, 0.15], [51, 0.15], [54, 0.15], [57, 0.4]], down: [[72, 0.06], [67, 0.06], [64, 0.06], [60, 0.18]] }[kind];
		if (!seqs) return;
		let tt = t;
		seqs.forEach(([mm, d]) => { tone('p25', hz(mm), tt, d * 0.95, 0.08); tt += d; });
	};
	return {
		play(name, sp = 1) { clearInterval(timer); if (!on || !ensure() || !SONGS[name]) return; if (ac.resume) ac.resume(); cur = SONGS[name]; speed = sp; step = 0; next = ac.currentTime + 0.06; timer = setInterval(tick, 40); },
		setSpeed(sp) { speed = sp; },
		stop() { clearInterval(timer); },
		sfx,
		set enabled(v) { on = v; if (!v) clearInterval(timer); },
		get enabled() { return on; },
	};
}
