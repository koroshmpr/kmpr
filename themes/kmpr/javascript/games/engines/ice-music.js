/** «کاروان یخ» sound: an original 6/8 tune (hand drum, bass, plucked lead) and an engine hum, all WebAudio. */
const SCALE = [0, 1, 4, 5, 7, 8, 10]; // bright «Phrygian dominant» colour
// two-bar phrases in scale steps, twelve eighths each; null = rest. Written for this game.
const LEAD = [
	[0, null, 2, 3, null, 2, 4, null, 3, 2, null, null],
	[4, null, 5, 4, 3, 2, 3, null, null, 1, null, null],
	[2, 3, 4, 6, null, 5, 4, null, 3, 4, null, null],
	[3, null, 2, 1, null, 2, 0, null, null, null, null, null],
	[7, null, 6, 5, null, 4, 5, null, 6, 4, null, null],
	[4, 5, 4, 3, null, 4, 2, null, null, 3, 2, 1],
];
const FORM = [0, 1, 0, 3, 2, 1, 4, 3, 4, 5, 2, 3];
const BASS = [0, 3, 0, 0, 5, 3, 4, 0, 5, 3, 4, 0];
const DRUM = 'D.tk.tD.tkt.'; // D low, t rim, k soft

export function createIceSound() {
	let ac = null, out = null, noise = null, hum = null, timer = 0, step = 0, next = 0, bpm = 1, on = false, root = 50;
	const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
	const note = (n) => root + 12 * Math.floor(n / 7) + SCALE[((n % 7) + 7) % 7];
	const ensure = () => {
		if (ac) return true;
		try {
			ac = new (window.AudioContext || window.webkitAudioContext)();
			out = ac.createGain();
			out.gain.value = 0.5;
			out.connect(ac.destination);
			noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
			const d = noise.getChannelData(0);
			for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
			return true;
		} catch (e) {
			return false;
		}
	};
	const tone = (type, f, t, len, vol, to) => {
		const o = ac.createOscillator(), g = ac.createGain();
		o.type = type;
		o.frequency.setValueAtTime(f, t);
		if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
		g.gain.setValueAtTime(0.0001, t);
		g.gain.linearRampToValueAtTime(vol, t + 0.006);
		g.gain.exponentialRampToValueAtTime(0.0006, t + len);
		o.connect(g).connect(out);
		o.start(t);
		o.stop(t + len + 0.02);
	};
	const hiss = (t, len, vol, f) => {
		const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter();
		s.buffer = noise;
		q.type = 'bandpass';
		q.frequency.value = f;
		g.gain.setValueAtTime(vol, t);
		g.gain.exponentialRampToValueAtTime(0.0006, t + len);
		s.connect(q).connect(g).connect(out);
		s.start(t);
		s.stop(t + len);
	};
	const tick = () => {
		const len = 0.158 / bpm;
		while (next < ac.currentTime + 0.18) {
			const i = step % 12, bar = Math.floor(step / 12) % FORM.length, d = DRUM[i];
			if (d === 'D') { tone('sine', 150, next, 0.22, 0.34, 52); hiss(next, 0.04, 0.06, 500); }
			else if (d === 't') hiss(next, 0.06, 0.2, 2600);
			else if (d === 'k') hiss(next, 0.04, 0.09, 1700);
			if (i % 6 === 0 || i === 4 || i === 10) tone('triangle', hz(note(BASS[bar]) - 12), next, len * 2.2, 0.2);
			const l = LEAD[FORM[bar]][i];
			if (l !== null) {
				const f = hz(note(l) + 24);
				tone('triangle', f, next, 0.34, 0.09);
				tone('sawtooth', f * 1.003, next, 0.12, 0.022);
				tone('triangle', f, next + len * 0.5, 0.2, 0.03); // plectrum repeat
			}
			next += len;
			step++;
		}
	};
	const stop = () => {
		clearInterval(timer);
		timer = 0;
		if (hum) {
			hum.g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
			hum.o.stop(ac.currentTime + 0.3);
			hum = null;
		}
	};
	return {
		play(stage = 0, speed = 1) {
			stop();
			if (!on || !ensure()) return;
			ac.resume && ac.resume();
			root = [50, 52, 48, 47][stage % 4];
			bpm = speed;
			step = 0;
			next = ac.currentTime + 0.06;
			timer = setInterval(tick, 45);
			const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
			o.type = 'sawtooth';
			o.frequency.value = 46;
			f.type = 'lowpass';
			f.frequency.value = 190;
			g.gain.value = 0.05;
			o.connect(f).connect(g).connect(out);
			o.start();
			hum = { o, g };
		},
		engine(k) {
			if (hum) hum.o.frequency.setTargetAtTime(38 + 34 * k, ac.currentTime, 0.1);
		},
		fx(kind) {
			if (!on || !ensure()) return;
			const t = ac.currentTime + 0.005;
			if (kind === 'throw') hiss(t, 0.05, 0.05, 3200);
			else if (kind === 'splat') { hiss(t, 0.09, 0.13, 1300); tone('sine', 420, t, 0.07, 0.04, 160); }
			else if (kind === 'bump') { tone('triangle', 120, t, 0.16, 0.3, 50); hiss(t, 0.12, 0.2, 700); }
			else if (kind === 'melt') { hiss(t, 0.28, 0.14, 4200); tone('sine', 700, t, 0.25, 0.06, 180); }
			else if (kind === 'turbo') { tone('sawtooth', 70, t, 0.6, 0.1, 260); hiss(t, 0.5, 0.12, 900); }
			else if (kind === 'horn') { tone('square', 392, t, 0.12, 0.035); tone('square', 494, t + 0.14, 0.2, 0.035); }
		},
		stop,
		speed(v) { bpm = v; },
		set enabled(v) { on = !!v; if (!v) stop(); },
		get enabled() { return on; },
		destroy() { stop(); on = false; if (ac) { ac.close().catch(() => {}); ac = null; } },
	};
}
