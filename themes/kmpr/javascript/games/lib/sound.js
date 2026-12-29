/**
 * Sound of the games — no audio files, unless a game brings its own recordings (`load`). Off by default. Named sounds and single notes are the arcade's own instruments
 * (foley.js: santur, tea glass, tombak, wood, real-sounding hits), never oscillator beeps.
 */
import { foley, kindOf, wrongOf } from './foley.js';

export function createSound(initial = false, engine = '') {
	/** name → [foley sound, loudness]; «hurt» depends on what is hit in this game. */
	const NAMED = {
		click: ['click', 0.16], type: ['type', 0.1], flip: ['flip', 0.2], jump: ['jump', 0.2], shoot: ['shoot', 0.13], coin: ['coin', 0.17],
		card_deal: ['card_deal', 0.13], card_lay: ['card_lay', 0.24], card_turn: ['card_turn', 0.17], card_ruff: ['card_ruff', 0.36], card_over: ['card_over', 0.42], card_gather: ['card_gather', 0.18], card_shuffle: ['card_shuffle', 0.2], card_burn: ['card_burn', 0.2],
		laugh_high: ['laugh_high', 0.2], laugh_low: ['laugh_low', 0.26], laugh_tiny: ['laugh_tiny', 0.17], laugh_big: ['laugh_big', 0.28], laugh_bot: ['laugh_bot', 0.17],
		clap: ['clap', 0.2], step: ['step', 0.16], applause: ['applause', 0.3], ovation: ['ovation', 0.38], shutter: ['shutter', 0.13], whoosh: ['whoosh', 0.2],
		twang: ['twang', 0.22], pop: ['pop', 0.34], quack: ['quack', 0.2], munch: ['munch', 0.24], paper: ['paper', 0.26], metal: ['metal', 0.22], stones: ['stones', 0.28], splat: ['squish', 0.3],
		level: ['level', 0.36], ach: ['ach', 0.32], over: ['over', 0.4],
		hurt: [kindOf(engine), kindOf(engine) === 'crowd' ? 0.3 : 0.42], hit: ['hit', 0.36], boom: [{ 'haft-sang': 'stones', 'korosh-run': 'stones', 'color-race': 'clap' }[engine] || 'boom', 0.42], wrong: [wrongOf(engine), wrongOf(engine) === 'fault' ? 0.42 : 0.26],
	};
	const NOTE = { triangle: 'n_string', sawtooth: 'n_string', sine: 'n_glass', square: 'n_wood' };
	let fol = null;
	let ctx = null;
	let on = initial;
	let noiseBuf = null;
	let own = null; // recordings of this game: name → { vol, as, at, bufs, last }
	let wanted = null;

	const ensure = () => {
		if (!ctx) {
			const AC = window.AudioContext || window.webkitAudioContext;
			if (!AC) return null;
			ctx = new AC();
			noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
			const d = noiseBuf.getChannelData(0);
			for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
		}
		if (ctx.state !== 'running') ctx.resume();
		return ctx;
	};

	const voice = ([type, f1, f2, dur, vol, delay = 0]) => {
		if (type !== 'noise') {
			// under 180 Hz only the skin of a drum sounds right
			if (f1 < 180 && type === 'sine') return fol.play('hit', { vol: vol * 1.6, rate: f1 / 130, at: delay });
			return fol.play(NOTE[type] || 'n_string', { vol: Math.min(0.5, vol * 2.4), rate: [f1 / 440, Math.max(20, f2) / 440], at: delay, len: dur });
		}
		const t0 = ctx.currentTime + delay, g = ctx.createGain(), q = ctx.createBiquadFilter(), src = ctx.createBufferSource();
		q.type = 'bandpass';
		q.Q.value = 0.6;
		q.frequency.setValueAtTime(3200 * (0.85 + Math.random() * 0.3), t0);
		q.frequency.exponentialRampToValueAtTime(700, t0 + dur);
		g.gain.setValueAtTime(0.0001, t0);
		g.gain.linearRampToValueAtTime(vol * 1.8, t0 + Math.min(0.012, dur / 4));
		g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
		src.buffer = noiseBuf;
		src.connect(q).connect(g).connect(ctx.destination);
		src.start(t0, Math.random() * 0.05);
		src.stop(t0 + dur);
	};

	/** One file with many sounds → a buffer for each. Decoded off the page's clock, so the game does not stop for it. */
	const fetchOwn = async () => {
		if (!wanted || !on) return;
		const [url, map] = wanted, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
		wanted = null;
		own = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, { ...v, bufs: [], last: -1 }]));
		try {
			const raw = await (await fetch(url)).arrayBuffer(), off = new OAC(1, 1, 44100);
			const whole = await new Promise((ok, no) => { const p = off.decodeAudioData(raw, ok, no); if (p && p.then) p.then(ok, no); });
			const sr = whole.sampleRate, d = whole.getChannelData(0);
			for (const o of Object.values(own)) for (const [from, len] of o.at) {
				// browsers disagree by some ms about where an mp3 begins: from the quiet before the sound on, wait for its first beat
				let a = Math.max(0, Math.floor((from - 0.06) * sr));
				const stop = Math.floor((from + 0.08) * sr), end = Math.min(d.length, Math.floor((from + len + 0.06) * sr));
				while (a < stop && Math.abs(d[a]) < 0.012) a++;
				const b = off.createBuffer(1, Math.max(1, end - a), sr);
				b.getChannelData(0).set(d.subarray(a, end));
				o.bufs.push(b);
			}
		} catch (e) {
			own = null; // the arcade's own sounds stay
			wanted = [url, map];
		}
	};
	const playOwn = (o) => {
		let i = Math.floor(Math.random() * o.bufs.length);
		if (i === o.last) i = (i + 1) % o.bufs.length;
		o.last = i;
		const s = ctx.createBufferSource(), g = ctx.createGain();
		s.buffer = o.bufs[i];
		s.playbackRate.value = o.bufs.length > 1 ? 0.96 + Math.random() * 0.08 : 1;
		g.gain.value = o.vol * (0.9 + Math.random() * 0.1);
		s.connect(g).connect(ctx.destination);
		s.start();
	};

	return {
		get on() {
			return on;
		},
		set(v) {
			on = !!v;
			if (on) { ensure(); fetchOwn(); }
		},
		/** Recordings of a game: one file and where each sound is in it: { name: { vol, as, at: [[from, length], …] } }. Fetched only while sound is on. */
		load(url, map) {
			wanted = [url, map];
			fetchOwn();
		},
		get own() {
			return own;
		},
		/** Compute these sounds ahead (menu, intro), so that the first shot does not stop the picture. */
		warm(names) {
			if (!on || !ensure()) return;
			fol ||= foley(ctx, ctx.destination);
			fol.warm(names.map((n) => (NAMED[n] ? NAMED[n][0] : n)));
		},
		/** play('coin') or play([[type, f1, f2, dur, vol, delay], ...]) — type: sine|square|triangle|sawtooth|noise */
		play(name) {
			const voices = Array.isArray(name) ? name : null, o = !voices && own && own[name];
			if (o && on) {
				if (o.bufs.length === o.at.length && ensure()) { try { playOwn(o); } catch (e) { /* best effort */ } return; }
				if (o.as) name = o.as;
			}
			if (!on || (!voices && !NAMED[name]) || !ensure()) return;
			try {
				fol ||= foley(ctx, ctx.destination);
				if (voices) voices.forEach(voice);
				else fol.play(NAMED[name][0], { vol: NAMED[name][1] });
			} catch (e) {
				/* audio is best-effort */
			}
		},
	};
}
