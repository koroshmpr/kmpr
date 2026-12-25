/**
 * Sound of «پنجه آتشین»: no samples and no stock beeps. Every correct letter plucks a string (Karplus-Strong), so typing
 * plays the tune; the band (bass, hand drum, second voice) joins in as the streak grows. Each look has its own key sound,
 * instrument and room. Timing and loudness are never exactly the same twice, like a person playing.
 */
import { store } from '../../lib/store.js';
import { foley } from '../../lib/foley.js';

const KIT = {
	alley: { root: 50, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 96, room: 1.5, wet: 0.24, bright: 0.52, decay: 0.994, bass: [0, 0, 5, 4], drum: 'D.k.t.kkD.t.t.k.', key: 'type' },
	neon: { root: 45, scale: [0, 3, 5, 7, 10], bpm: 112, room: 0.8, wet: 0.2, bright: 0.8, decay: 0.99, bass: [0, 0, 3, 2], drum: 'D...t..kD.D.t...', key: 'soft' },
	paper: { root: 55, scale: [0, 2, 4, 7, 9], bpm: 104, room: 0.5, wet: 0.14, bright: 0.35, decay: 0.985, bass: [0, 2, 3, 1], drum: 'D..kt..kD.kkt..k', key: 'pencil' },
	sea: { root: 48, scale: [0, 2, 4, 6, 7, 9, 11], bpm: 78, room: 2.8, wet: 0.42, bright: 0.28, decay: 0.996, bass: [0, 4, 5, 3], drum: 'D.....k.t....k..', key: 'bubble' },
};
const wob = (a) => 1 + (Math.random() - 0.5) * a;

export function createSound() {
	let ac = null, fol = null, out = null, send = null, noise = null, kit = KIT.alley, id = 'alley', strings = {}, timer = 0, step = 0, next = 0, heat = 0, note = 0, speed = 1, on = !!store.player.sound, playing = false;

	const impulse = (sec) => {
		const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
		for (let c = 0; c < 2; c++) {
			const d = b.getChannelData(c);
			let low = 0;
			for (let i = 0; i < n; i++) { const e = Math.pow(1 - i / n, 2.6); low += ((Math.random() * 2 - 1) - low) * (0.25 + 0.5 * e); d[i] = low * e; }
		}
		return b;
	};
	const ensure = () => {
		if (ac) return true;
		try {
			ac = new (window.AudioContext || window.webkitAudioContext)();
			const comp = ac.createDynamicsCompressor();
			comp.threshold.value = -16;
			comp.ratio.value = 3.5;
			comp.connect(ac.destination);
			out = ac.createGain();
			out.gain.value = 0.85;
			out.connect(comp);
			send = ac.createConvolver();
			const wet = ac.createGain();
			send.wet = wet;
			send.connect(wet).connect(comp);
			noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
			const d = noise.getChannelData(0);
			for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
			tune();
			return true;
		} catch (e) {
			return false;
		}
	};
	const tune = () => { strings = {}; if (ac) { send.buffer = impulse(kit.room); send.wet.gain.value = kit.wet; } };
	const midi = (deg) => kit.root + 12 * Math.floor(deg / kit.scale.length) + kit.scale[((deg % kit.scale.length) + kit.scale.length) % kit.scale.length];

	/** A plucked string: a noise burst that rings through a tuned delay. Kept per note. */
	const string = (m) => {
		if (strings[m]) return strings[m];
		const f = 440 * Math.pow(2, (m - 69) / 12), sr = ac.sampleRate, per = sr / f, N = Math.floor(per), frac = per - N;
		const len = Math.floor(sr * (id === 'sea' ? 2.2 : 1.5)), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), line = new Float32Array(N + 1);
		let last = 0;
		for (let i = 0; i <= N; i++) { last += ((Math.random() * 2 - 1) - last) * kit.bright; line[i] = last; }
		for (let i = 0, k = 0; i < len; i++) {
			const a = line[k], q = line[(k + 1) % (N + 1)];
			d[i] = a;
			line[k] = kit.decay * (a * (0.5 + frac * 0.2) + q * (0.5 - frac * 0.2));
			k = (k + 1) % (N + 1);
		}
		for (let i = 0; i < 300; i++) d[len - 1 - i] *= i / 300;
		return (strings[m] = b);
	};
	const route = (node, vol, pan = 0, wet = 1) => {
		const g = ac.createGain();
		g.gain.value = vol;
		let tail = node.connect(g);
		if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; tail = tail.connect(p); }
		tail.connect(out);
		if (wet) tail.connect(send);
		return g;
	};
	const pluck = (m, t, vol, pan = 0) => {
		const s = ac.createBufferSource();
		s.buffer = string(m);
		s.playbackRate.value = wob(0.004);
		route(s, vol * wob(0.25), pan);
		s.start(t);
	};
	const hiss = (t, len, vol, f, q = 1, pan = 0, to = 0) => {
		const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
		s.buffer = noise;
		b.type = 'bandpass';
		b.Q.value = q;
		b.frequency.setValueAtTime(f * wob(0.12), t);
		if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
		g.gain.setValueAtTime(vol * wob(0.2), t);
		g.gain.exponentialRampToValueAtTime(0.0004, t + len);
		s.connect(b).connect(g);
		route(g, 1, pan, 0.6);
		s.start(t, Math.random() * 0.6);
		s.stop(t + len + 0.02);
	};
	const tone = (type, f, t, len, vol, to, pan = 0) => {
		const o = ac.createOscillator(), g = ac.createGain();
		o.type = type;
		o.frequency.setValueAtTime(f, t);
		if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
		g.gain.setValueAtTime(0.0001, t);
		g.gain.linearRampToValueAtTime(vol, t + 0.004);
		g.gain.exponentialRampToValueAtTime(0.0004, t + len);
		o.connect(g);
		route(g, 1, pan, 0.6);
		o.start(t);
		o.stop(t + len + 0.03);
	};
	/** The key itself, before any note. */
	const KEYS = {
		type: (t, p) => { hiss(t, 0.018, 0.34, 3400, 1.4, p); hiss(t + 0.006, 0.05, 0.16, 900, 2, p); tone('sine', 170 * wob(0.1), t, 0.05, 0.12, 80, p); },
		soft: (t, p) => { hiss(t, 0.012, 0.16, 5200, 0.8, p); tone('sine', 240 * wob(0.06), t, 0.04, 0.1, 120, p); },
		pencil: (t, p) => { hiss(t, 0.06, 0.2, 2600, 0.7, p, 4200); tone('sine', 320 * wob(0.1), t, 0.02, 0.08, 190, p); },
		bubble: (t, p) => tone('sine', 300 * wob(0.3), t, 0.08, 0.13, 760 * wob(0.2), p),
	};
	/** A throat: a rough buzz through two moving formants. */
	const voice = (t, f, len, vol, pan, a = [520, 980], b = [300, 760]) => {
		const o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain();
		o.type = 'sawtooth';
		o.frequency.setValueAtTime(f, t);
		o.frequency.linearRampToValueAtTime(f * 0.72, t + len);
		v.frequency.value = 5 + Math.random() * 3;
		vg.gain.value = f * 0.05;
		v.connect(vg).connect(o.frequency);
		g.gain.setValueAtTime(0.0001, t);
		g.gain.linearRampToValueAtTime(vol, t + len * 0.3);
		g.gain.exponentialRampToValueAtTime(0.0004, t + len);
		for (const i of [0, 1]) { const q = ac.createBiquadFilter(); q.type = 'bandpass'; q.Q.value = 7; q.frequency.setValueAtTime(a[i], t); q.frequency.linearRampToValueAtTime(b[i], t + len); o.connect(q).connect(g); }
		route(g, 1, pan);
		o.start(t); v.start(t); o.stop(t + len + 0.05); v.stop(t + len + 0.05);
	};

	const tick = () => {
		const len = 60 / (kit.bpm * speed) / 4;
		while (next < ac.currentTime + 0.18) {
			const i = step % 16, bar = Math.floor(step / 16) % 4, t = next + (i % 2 ? len * 0.12 : 0) + Math.random() * 0.008, c = kit.drum[i], b = kit.bass[bar];
			if (i === 0 || i === 6 || (i === 10 && heat > 0.3)) pluck(midi(b) - 12, t, 0.42);
			if (heat > 0.12) {
				if (c === 'D') { tone('sine', 118, t, 0.22, 0.4, 58); hiss(t, 0.02, 0.1, 700); }
				else if (c === 't') { hiss(t, 0.06, 0.2, 1500, 2.2, 0.15); tone('triangle', 330, t, 0.04, 0.08, 240); }
				else if (c === 'k' && heat > 0.35) hiss(t, 0.025, 0.09, 3000, 2, -0.2);
			}
			if (heat > 0.6 && i % 4 === 2) pluck(midi(b + 7 + ((step >> 2) % 3) * 2), t, 0.13, 0.35);
			next += len;
			step++;
		}
	};
	const go = (fn) => { if (on && ensure()) { ac.state === 'suspended' && ac.resume(); fn(ac.currentTime + 0.004); } };

	return {
		style(s) { id = KIT[s] ? s : 'alley'; kit = KIT[id]; tune(); },
		play() { playing = true; if (!on || !ensure()) return; ac.resume && ac.resume(); clearInterval(timer); next = ac.currentTime + 0.08; timer = setInterval(tick, 45); },
		stop() { playing = false; clearInterval(timer); timer = 0; },
		/** 0…1: how much of the band plays; v: tempo. */
		heat(h, v = 1) { heat = h; speed = v; },
		/** A correct letter: the key + the next note of a walking tune over the bar's chord. */
		key(pan = 0) {
			go((t) => {
				KEYS[kit.key](t, pan);
				note += [1, 1, -1, 2, -2, 1, -1][Math.floor(Math.random() * 7)];
				if (note > 9) note -= 5;
				if (note < 0) note += 4;
				pluck(midi(kit.bass[Math.floor(step / 16) % 4] + 7 + note) + 0, t + 0.012, 0.3 + heat * 0.12, pan * 0.6);
			});
		},
		plain() { go((t) => KEYS[kit.key](t, 0)); },
		miss() { go((t) => { hiss(t, 0.05, 0.2, 420, 3); pluck(midi(-2) - 11, t, 0.3); }); },
		word(n = 3, pan = 0) { go((t) => { const b = kit.bass[Math.floor(step / 16) % 4]; for (let i = 0; i < Math.min(5, n); i++) pluck(midi(b + 7 + i * 2), t + i * 0.045 * wob(0.3), 0.26, pan); hiss(t, 0.22, 0.12, 900, 0.8, pan, 260); }); },
		groan(pan = 0, big = false) { go((t) => (id === 'neon' ? (tone('square', big ? 55 : 110, t, 0.3, 0.03, big ? 40 : 160, pan), hiss(t, 0.3, 0.05, 500, 8, pan, 1400)) : id === 'sea' ? tone('sine', big ? 90 : 180 * wob(0.3), t, 0.7, 0.09, big ? 60 : 120, pan) : voice(t, (big ? 62 : id === 'paper' ? 170 : 98) * wob(0.3), big ? 1.1 : 0.7, big ? 0.24 : 0.12, pan))); },
		fall(pan = 0) { go((t) => { if (id === 'alley' || id === 'paper') voice(t, 150 * wob(0.3), 0.32, 0.12, pan, [700, 1150], [340, 700]); hiss(t + 0.05, 0.16, 0.2, 300, 1, pan); }); },
		hurt() { go((t) => { (fol ||= foley(ac, out)).play('body', { vol: 0.6 }); pluck(midi(0) - 23, t, 0.4); }); },
		pop(pan = 0) { go((t) => { hiss(t, 0.035, 0.45, 1700, 0.6, pan); tone('sine', 420, t, 0.06, 0.16, 900, pan); }); },
		gift() { go((t) => [0, 2, 4, 7, 9].forEach((d, i) => pluck(midi(d + 7), t + i * 0.06, 0.32))); },
		wave() { go((t) => [0, 4, 7].forEach((d, i) => { pluck(midi(d), t + i * 0.14, 0.45, (i - 1) * 0.4); tone('sine', 100, t + i * 0.14, 0.2, 0.3, 55); })); },
		end(won) { go((t) => (won ? [0, 2, 4, 7, 9, 11, 14] : [7, 5, 3, 2, 0]).forEach((d, i) => pluck(midi(d + (won ? 5 : 0)), t + i * (won ? 0.09 : 0.2), 0.42))); },
		set enabled(v) { const was = playing; on = !!v; if (!on) { clearInterval(timer); timer = 0; } else if (was) this.play(); },
		destroy() { this.stop(); on = false; ac && ac.close().catch(() => {}); ac = fol = null; },
	};
}
