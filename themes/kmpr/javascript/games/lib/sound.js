/**
 * Sound of the games — no audio files. Off by default. Named sounds and single notes are the arcade's own instruments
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
		level: ['level', 0.36], ach: ['ach', 0.32], over: ['over', 0.4],
		hurt: [kindOf(engine), kindOf(engine) === 'crowd' ? 0.3 : 0.42], hit: ['hit', 0.36], boom: [{ 'haft-sang': 'stones', 'korosh-run': 'stones', 'color-race': 'clap' }[engine] || 'boom', 0.42], wrong: [wrongOf(engine), wrongOf(engine) === 'fault' ? 0.42 : 0.26],
	};
	const NOTE = { triangle: 'n_string', sawtooth: 'n_string', sine: 'n_glass', square: 'n_wood' };
	let fol = null;
	let ctx = null;
	let on = initial;
	let noiseBuf = null;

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

	return {
		get on() {
			return on;
		},
		set(v) {
			on = !!v;
			if (on) ensure();
		},
		/** play('coin') or play([[type, f1, f2, dur, vol, delay], ...]) — type: sine|square|triangle|sawtooth|noise */
		play(name) {
			const voices = Array.isArray(name) ? name : null;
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
