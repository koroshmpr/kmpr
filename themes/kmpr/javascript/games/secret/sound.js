/**
 * Sound of his secret games: his voice, quiet foley, rain, and the music (recordings, see tracks.js).
 * One switch for all of it. Everything is made or decoded before it is needed, nothing while he walks.
 * There is one music player and it holds one track: a new one always stops the old one first.
 */
import { foley, speak } from '../lib/foley.js';
import { syllables } from '../lib/gapo-tongue.js';
import { HEAD, SONGS, VER } from './playlist.js';

const LOUD = 0.5; // the music stays under his voice and the hits
export function sound(on, base) {
	let ac = null, fol = null, out = null, rain = null, held = false, dead = false;
	let want = -1, beatOf = () => 0, now = null, level = 1, extra = 0, warmT = 0;
	const files = new Map(), voices = new Map();
	const safe = (fn) => { if (!on || held || dead) return null; try { return fn(); } catch (e) { return null; } };
	const ready = () => {
		if (!ac) {
			ac = new (window.AudioContext || window.webkitAudioContext)();
			out = ac.createGain();
			out.connect(ac.destination);
			fol = foley(ac, out);
		}
		if (ac.state !== 'running' && !held) ac.resume().catch(() => {});
		return ac;
	};
	const file = (name) => {
		if (!files.has(name)) files.set(name, fetch(`${base}${name}.m4a?v=${VER}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ready().decodeAudioData(b)).catch(() => { files.delete(name); return null; }));
		return files.get(name);
	};
	const both = (i) => [file(`${i + 1}`), SONGS[i].plus ? file(`${i + 1}-plus`) : null];
	/** The only place where music ends. */
	const silence = (sec = 0.05) => {
		if (!now) return;
		const { g, src } = now, t = ac.currentTime;
		now = null;
		g.gain.cancelScheduledValues(t);
		g.gain.setTargetAtTime(0, t, sec / 4);
		src.forEach((s) => { try { s.stop(t + sec); } catch (e) { /* never started */ } });
		setTimeout(() => g.disconnect(), sec * 1000 + 100);
	};
	/** The only place where music begins. Joins at the beat the walk is at, however late the file came. */
	const begin = async () => {
		const i = want;
		if (i < 0 || !on || dead) return;
		const [main, plus] = await Promise.all(both(i));
		if (!main || i !== want || !on || held || dead || now) return;
		ready();
		const S = SONGS[i], spb = 60 / S.bpm, loop = S.beats * spb, g = ac.createGain(), p = ac.createGain(), t = ac.currentTime + 0.04, beat = beatOf() + 0.04 / spb, from = HEAD + ((((beat * spb) % loop) + loop) % loop);
		g.gain.setValueAtTime(0, t);
		g.gain.linearRampToValueAtTime(level * LOUD, t + 0.03);
		p.gain.value = extra;
		p.connect(g);
		g.connect(out);
		const src = [[main, g], [plus, p]].filter(([b]) => b).map(([b, to]) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = HEAD; s.loopEnd = HEAD + loop; s.connect(to); s.start(t, from); return s; });
		now = { g, p, src, i, t, beat, spb };
		for (const k of files.keys()) if (k !== `${i + 1}` && k !== `${i + 1}-plus`) files.delete(k); // a decoded song is some 30 MB
	};
	const voice = (words, mood) => { const k = mood + words; if (!voices.has(k)) { const [d, at] = speak(syllables(words), { mood, sr: ac.sampleRate }), b = ac.createBuffer(1, d.length, ac.sampleRate); b.getChannelData(0).set(d); voices.set(k, [b, at]); } return voices.get(k); };
	const api = {
		get on() { return on; },
		get track() { return now ? now.i : -1; },
		/** for tests: how many tracks can be heard now (0 or 1) */
		get tracks() { return now ? 1 : 0; },
		get context() { return ac; },
		bpm: (i = want) => SONGS[Math.max(0, i)].bpm,
		load: (i) => (on ? Promise.all(both(i)) : Promise.resolve()),
		/** Voices and noises made ahead, one short piece of work at a time. */
		warm(says, names) {
			clearTimeout(warmT);
			const jobs = [...says.map(([mood, words]) => () => voice(words, mood)), ...names.flatMap((n) => [1, 2, 3].map(() => () => fol.play(n, { vol: 0.0001 })))];
			const work = () => { const j = jobs.shift(); if (!j || dead || !on) return; try { ready(); j(); } catch (e) { /* best-effort */ } warmT = setTimeout(work, 24); };
			work();
		},
		set(v) {
			on = v;
			if (dead) return;
			try { if (on) { held = false; ready(); begin(); } else { silence(); if (ac) setTimeout(() => !on && ac && ac.suspend().catch(() => {}), 80); } } catch (e) { /* best-effort */ }
		},
		/** i: which track (-1: none), beat(): where the walk is, in beats of that track */
		music(i, beat = () => 0) { silence(); want = i; beatOf = beat; level = 1; extra = 0; if (!held) begin(); },
		/** 1 = headphones on, less = the world is louder than the music */
		dip(v, sec = 0.5) { level = v; if (now) now.g.gain.setTargetAtTime(v * LOUD, ac.currentTime, sec / 3); },
		/** The extra layer of a streak. */
		streak(v) { if (extra === v) return; extra = v; if (now) now.p.gain.setTargetAtTime(v, ac.currentTime, 0.12); },
		/** Bends the song for a moment, up (1) or down (-1), and lets it settle. */
		bend(dir) { if (!now) return; const t = ac.currentTime; now.src.forEach(({ playbackRate: r }) => { r.cancelScheduledValues(t); r.setTargetAtTime(1 + dir * 0.055, t, 0.07); r.setTargetAtTime(1, t + 0.26, 0.22); }); },
		/** Beats of the music that can be heard now, or null. */
		beat: () => (now && !held && ac.state === 'running' ? now.beat + (ac.currentTime - (ac.outputLatency || 0) - now.t) / now.spb : null),
		play: (name, vol = 0.2, o = {}) => safe(() => { ready(); fol.play(name, { vol, ...o }); }),
		/** Other instruments on the same context and behind the same switch (maestro/sound.js): fn(ac, out). */
		raw: (fn) => safe(() => { ready(); return fn(ac, out); }),
		say: (words, mood) => safe(() => { ready(); const [b, at] = voice(words, mood), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = 0.4; s.connect(g).connect(out); s.start(); return at; }),
		rain(v) {
			safe(() => {
				if (!rain) {
					if (!v) return;
					ready();
					const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0), s = ac.createBufferSource(), f = ac.createBiquadFilter();
					let y = 0;
					for (let i = 0; i < d.length; i++) { y += (Math.random() * 2 - 1 - y) * 0.5; d[i] = y * 0.5 + (Math.random() < 0.0012 ? Math.random() * 0.8 : 0); }
					f.type = 'lowpass';
					f.frequency.value = 2400;
					rain = ac.createGain();
					rain.gain.value = 0;
					s.buffer = b;
					s.loop = true;
					s.connect(f).connect(rain).connect(out);
					s.start();
				}
				rain.gain.setTargetAtTime(v, ac.currentTime, 0.3);
			});
		},
		hush() { if (held) return; held = true; silence(0.03); if (ac) setTimeout(() => held && ac && ac.suspend().catch(() => {}), 60); },
		wake() { if (!held) return; held = false; if (on && !dead) { try { ready(); } catch (e) { return; } begin(); } },
		end() { silence(0.03); dead = true; on = false; want = -1; clearTimeout(warmT); const a = ac; ac = null; if (a) setTimeout(() => a.close().catch(() => {}), 80); },
	};
	return api;
}
