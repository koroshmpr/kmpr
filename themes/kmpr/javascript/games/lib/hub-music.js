/**
 * Music of the game center: an original night-in-the-city groove in the sound of the early nineties consoles — FM bass, FM
 * electric piano, warm pads, a swung house beat and a wistful lead (our own chords and tune). About two minutes, made to
 * stay on. It fades in when the visitor reaches the games (#all-games); a browser lets a page sound only after
 * a first tap or key, so without one it waits for that. [data-kc-music] turns it on and off and the choice is kept (kmpr_hub_music). While it plays, `.kc` has `is-music` and the page moves on the beat (CSS, --beat).
 */
export const BPM = 102;
export const BAR = 16; // sixteenths
const STEP = 60 / BPM / 4;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => 12 * (+n.slice(-1) + 1) + NOTE[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0);
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** chord: bass note, then the voicing of the right hand */
const CH = {
	Eb: [39, 62, 65, 67, 70], F: [41, 60, 62, 65, 69], Dm: [38, 60, 62, 65, 69], Gm: [43, 58, 62, 65, 69], Cm: [36, 58, 62, 63, 67],
	D: [38, 60, 63, 66, 69], F9: [41, 57, 63, 65, 67], Bb: [46, 57, 62, 65, 69], Am: [45, 60, 63, 67, 69],
};
// tune: «step note length» in sixteenths
const PART = {
	I: { ch: 'Eb F Dm Gm Eb F Gm Gm', tune: ['', '', '', '', '', '', '8 D5 3|11 C5 3', '0 Bb4 8'] },
	A: { ch: 'Eb F Dm Gm Cm Dm Eb D', tune: ['3 D5 3|6 F5 2|8 G5 7', '0 F5 3|3 D5 4|8 C5 5|14 Bb4 2', '0 A4 6|8 C5 3|11 D5 5', '0 Bb4 10|14 A4 2', '2 G4 2|4 Bb4 2|6 D5 2|8 Eb5 6|14 D5 2', '0 C5 3|3 A4 4|8 F5 7', '0 G5 3|3 F5 3|6 D5 5|12 C5 2|14 D5 2', '0 C5 4|4 A4 5|10 F#5 5'] },
	B: { ch: 'Cm F9 Bb Eb Am D Gm Gm', tune: ['0 G5 4|4 Bb5 4|8 A5 2|10 G5 6', '0 F5 3|3 Eb5 3|6 C5 6|13 D5 3', '0 F5 6|6 D5 3|10 A5 6', '0 G5 9|11 F5 2|13 D5 3', '0 Eb5 4|4 C5 3|8 G5 4|12 F5 4', '0 F#5 6|8 A5 3|11 C6 5', '0 Bb5 3|3 A5 3|6 G5 9', '2 D5 2|4 F5 2|6 G5 8'] },
	C: { ch: 'Gm Eb Cm D', tune: ['', '10 D5 2|12 G5 4', '', '4 A4 2|6 C5 2|8 F#5 7'] },
};
const FORM = ['I', 'A', 'A', 'B', 'C', 'A', 'B'];
/** Notes on paper → a list of bars. part: name → { ch: 'chord names', tune: ['step note length|…', …] }, form: names of parts. */
export const compose = (ch, part, form) => form.flatMap((p, k) => part[p].ch.split(' ').map((c, i, all) => ({ p, k, i, chord: ch[c], last: i === all.length - 1, tune: Object.fromEntries((part[p].tune[i] || '').split('|').filter(Boolean).map((x) => { const [a, n, l] = x.split(' '); return [a, [midi(n), +l]]; })) })));
export const SONG = compose(CH, PART, FORM);

/**
 * The band on any AudioContext (also an offline one, for tests). song: { bpm, steps: sixteenths in a beat, play(kit, step, t) };
 * without one it plays the track of the hub. play(step, t) sounds one sixteenth.
 */
export function band(ac, dest, song = HUB) {
	const STEP = 60 / song.bpm / (song.steps || 4);
	const master = ac.createGain(), comp = ac.createDynamicsCompressor(), soft = ac.createBiquadFilter(), room = ac.createConvolver(), roomIn = ac.createGain(), echo = ac.createDelay(1), back = ac.createGain(), wet = ac.createGain();
	soft.type = 'lowpass';
	soft.frequency.value = 9000;
	comp.threshold.value = -18;
	comp.ratio.value = 3;
	comp.release.value = 0.18;
	master.connect(soft).connect(comp).connect(dest);
	const n = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, n, ac.sampleRate);
	for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * 0.35; d[i] = y * (1 - i / n) ** 3; } }
	room.buffer = ir;
	roomIn.gain.value = 0.22;
	roomIn.connect(room).connect(master);
	echo.delayTime.value = STEP * 3;
	back.gain.value = 0.32;
	wet.gain.value = 0.26;
	echo.connect(back).connect(echo);
	echo.connect(wet).connect(master);
	const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), nd = nb.getChannelData(0);
	for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

	const out = (g, pan, send, ech) => {
		let e = g;
		if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; e = g.connect(p); }
		e.connect(master);
		if (send) e.connect(roomIn);
		if (ech) e.connect(echo);
	};
	/** Two-operator FM, the voice of that era: one sine bends another; the bend (index) dies faster than the tone. */
	const fm = (t, f, len, { vol, ratio = 1, i0, i1 = 0, idx = 0.2, a = 0.004, hold = 0.6, rel = 0.08, det = 0, pan = 0, send = 1, ech = 0, vib = 0, slide = 0 }) => {
		const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(), end = t + len + rel;
		c.frequency.setValueAtTime(slide || f, t);
		if (slide) c.frequency.exponentialRampToValueAtTime(f, t + 0.06);
		c.detune.value = det;
		m.frequency.value = f * ratio;
		mg.gain.setValueAtTime(f * ratio * i0, t);
		mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * ratio * (i1 || 0.02)), t + idx);
		m.connect(mg).connect(c.frequency);
		if (vib && len > 0.3) { const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 5.4; vg.gain.setValueAtTime(0, t + 0.18); vg.gain.linearRampToValueAtTime(vib, t + 0.42); v.connect(vg).connect(c.detune); v.start(t); v.stop(end); }
		g.gain.setValueAtTime(0.0001, t);
		g.gain.linearRampToValueAtTime(vol, t + a);
		g.gain.exponentialRampToValueAtTime(Math.max(0.0005, vol * hold), t + Math.max(a + 0.02, len));
		g.gain.linearRampToValueAtTime(0.0001, end);
		c.connect(g);
		out(g, pan, send, ech);
		c.start(t); m.start(t); c.stop(end + 0.02); m.stop(end + 0.02);
	};
	const hiss = (t, len, vol, type, f, q = 0.7, pan = 0, send = 0) => {
		const s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter();
		s.buffer = nb;
		b.type = type;
		b.frequency.value = f;
		b.Q.value = q;
		g.gain.setValueAtTime(vol, t);
		g.gain.exponentialRampToValueAtTime(0.0004, t + len);
		s.connect(b).connect(g);
		out(g, pan, send, 0);
		s.start(t, Math.random() * 0.6);
		s.stop(t + len);
	};
	const drop = (t, f0, f1, d, len, vol) => {
		const o = ac.createOscillator(), g = ac.createGain();
		o.frequency.setValueAtTime(f0, t);
		o.frequency.exponentialRampToValueAtTime(f1, t + d);
		g.gain.setValueAtTime(vol, t);
		g.gain.exponentialRampToValueAtTime(0.0005, t + len);
		o.connect(g).connect(master);
		o.start(t);
		o.stop(t + len);
	};
	const kick = (t, v = 1) => { drop(t, 165, 47, 0.07, 0.26, 0.62 * v); hiss(t, 0.012, 0.12 * v, 'highpass', 2500); };
	const snare = (t, v = 1) => { drop(t, 235, 165, 0.05, 0.12, 0.2 * v); hiss(t, 0.17, 0.26 * v, 'bandpass', 2300, 0.5, 0, 1); hiss(t + 0.012, 0.1, 0.14 * v, 'highpass', 4200); };
	const pad = (t, notes, len, vol) => notes.forEach((m, i) => { for (const d of [-7, 7]) fm(t, hz(m), len, { vol, ratio: 1, i0: 0.35, i1: 0.8, idx: len, a: 0.35, hold: 0.9, rel: 0.5, det: d, pan: (i % 2 ? 0.4 : -0.4) * Math.sign(d) }); });
	const piano = (t, notes, len, vol) => notes.forEach((m, i) => { fm(t + i * 0.004, hz(m), len, { vol: vol * (0.85 + Math.random() * 0.3), ratio: 1, i0: 1.1, i1: 0.12, idx: 0.35, hold: 0.3, rel: 0.12, pan: (i - 1.5) * 0.18 }); fm(t, hz(m), 0.05, { vol: vol * 0.22, ratio: 7, i0: 0.6, idx: 0.05, hold: 0.05, rel: 0.05, pan: 0.2 }); });
	const bass = (t, m, len, v = 1) => fm(t, hz(m), len, { vol: 0.34 * v, ratio: 1, i0: 2.6, i1: 0.5, idx: 0.13, hold: 0.7, rel: 0.03, send: 0 });
	const lead = (t, m, len, from) => { fm(t, hz(m), len, { vol: 0.115, ratio: 1, i0: 1.7, i1: 0.75, idx: 0.3, a: 0.018, hold: 0.75, rel: 0.12, vib: 13, ech: 1, slide: from && Math.abs(from - m) < 4 && from !== m ? hz(from) : 0 }); fm(t, hz(m), len, { vol: 0.05, ratio: 2, i0: 0.5, i1: 0.2, idx: 0.4, a: 0.03, hold: 0.7, rel: 0.12, det: 8, vib: 13 }); };
	const kit = { STEP, was: 0, fm, hiss, drop, kick, snare, pad, piano, bass, lead };
	return { master, step: STEP, play: (step, t) => song.play(kit, step, t) };
}

/** The track of the hub: who plays what on every sixteenth. */
const HUB = {
	bpm: BPM,
	play(kit, step, t0) {
		const { STEP, hiss, kick, snare, pad, piano, bass, lead } = kit;
		const bar = SONG[Math.floor(step / BAR) % SONG.length], i = step % BAR, t = t0 + (i % 2 ? STEP * 0.2 : 0), [root, ...voice] = bar.chord, { p } = bar;
		const quiet = p === 'C' || (p === 'I' && bar.i < 4), full = p === 'A' || p === 'B';
		if (i === 0) pad(t, voice, STEP * 15, quiet ? 0.026 : 0.017);
		// right hand: pushes against the beat
		if (p === 'I' || p === 'C') { if (i % 2 === 0 && [0, 4, 6, 10, 12].includes(i)) piano(t, [voice[[0, 2, 3, 1, 2][[0, 4, 6, 10, 12].indexOf(i)]] + 12], STEP * 3, 0.075); }
		else if ([0, 3, 6, 10].includes(i) || (p === 'B' && i === 13)) piano(t, voice, STEP * (i === 10 ? 3 : 1.6), i ? 0.042 : 0.052);
		// bass: root, a push, the octave, a walk into the next bar
		if (!quiet) {
			const line = full ? { 0: [0, 2.4], 3: [0, 1.4], 6: [12, 1], 8: [0, 1.6], 10: [7, 1.4], 11: [10, 1], 14: [bar.i % 2 ? 7 : 12, 1.4] } : { 0: [0, 5], 8: [0, 2], 11: [7, 3] };
			if (line[i]) bass(t, root + line[i][0], STEP * line[i][1], i ? 0.85 : 1);
		} else if (i === 0) bass(t, root, STEP * 10, 0.6);
		// drums
		if (!quiet) {
			if (i === 0 || i === 8 || (full && (i === 10 || (i === 7 && bar.i % 2)))) kick(t, i % 8 ? 0.7 : 1);
			if (i === 4 || i === 12) snare(t);
			if (full && bar.i % 4 === 3 && (i === 15 || i === 9)) snare(t, 0.3);
			if (bar.last && i > 12) snare(t, 0.35 + (i - 12) * 0.12);
		}
		if (!(p === 'I' && bar.i < 2)) hiss(t, i % 4 === 2 && !quiet ? 0.13 : 0.035, (i % 4 === 2 ? 0.085 : i % 2 ? 0.028 : 0.05) * (quiet ? 0.6 : 1), 'highpass', 7600, 0.7, 0.25);
		const note = bar.tune[i];
		if (note) { lead(t, note[0], STEP * note[1] * 0.96, kit.was); kit.was = note[0]; }
	},
};

/** Somebody else is playing this very song (his headphones, lib/gapo.js leak()): take() stops them and tells the next sixteenth and when it is due. */
export const cue = { take: null };

export function hubMusic(root) {
	const btns = [...document.querySelectorAll('[data-kc-music]')];
	if (!root || !btns.length || !(window.AudioContext || window.webkitAudioContext)) return btns.forEach((b) => (b.hidden = true));
	const KEY = 'kmpr_hub_music';
	let want = false, off = false, there = false, hushed = false, ac = null, b = null, timer = 0, step = 0, next = 0;
	try { off = localStorage.getItem(KEY) === '0'; } catch (e) { /* private mode */ }
	/** user: pressed the button (not a hidden tab or a game that opened) */
	const paint = (on, user = false, at = 80) => {
		if (root.classList.contains('is-music') !== on) dispatchEvent(new CustomEvent('kmpr:hub-music', { detail: { on, user, at: performance.now() + at } }));
		root.classList.toggle('is-music', on);
		btns.forEach((x) => { x.setAttribute('aria-pressed', String(on)); x.querySelector('[data-t]').textContent = on ? 'قطع موزیک' : 'پخش موزیک'; x.title = on ? 'قطع موزیک' : 'پخش موزیک'; });
	};
	const tick = () => { while (next < ac.currentTime + 0.25) { b.play(step++, next); next += STEP; } };
	const open = () => {
		if (ac) return;
		ac = new (window.AudioContext || window.webkitAudioContext)();
		b = band(ac, ac.destination);
		ac.addEventListener('statechange', () => { if (ac.state === 'running' && want && !timer && !document.hidden) start(); });
	};
	const start = async (fade = 1.2) => {
		if (timer || hushed) return;
		try {
			open();
			timer = -1;
			// after the lock screen iOS may leave this waiting for a touch; the statechange below starts it then
			await Promise.race([ac.resume(), new Promise((ok) => setTimeout(ok, 1200))]);
			if (timer !== -1) return;
			if (ac.state !== 'running') { timer = 0; return; }
			const from = cue.take && cue.take();
			if (from) { step = from.step; fade = 0.35; } // goes on from the very note he was at
			else step -= step % BAR; // from the bar where it stopped
			next = ac.currentTime + (from ? Math.max(0.05, from.wait) : 0.08);
			const beat = (next - ac.currentTime - (step % 4) * STEP) * 1000; // when the beat it is in began
			b.master.gain.cancelScheduledValues(0);
			b.master.gain.setValueAtTime(0.0001, ac.currentTime);
			b.master.gain.linearRampToValueAtTime(0.6, ac.currentTime + fade);
			timer = setInterval(tick, 60);
			paint(true, false, beat);
		} catch (e) { timer = 0; }
	};
	const stop = (user = false) => {
		if (timer > 0) clearInterval(timer);
		timer = 0;
		paint(false, user);
		if (ac) { b.master.gain.cancelScheduledValues(0); b.master.gain.setTargetAtTime(0, ac.currentTime, 0.06); setTimeout(() => !timer && ac.suspend(), 350); }
	};
	btns.forEach((x) => x.addEventListener('click', (e) => {
		e.stopPropagation();
		want = !timer;
		off = !want;
		try { localStorage.setItem(KEY, want ? '1' : '0'); } catch (err) { /* private mode */ }
		want ? start() : stop(true);
	}));
	// reaching the games starts it, slowly; the first tap or key anywhere before that opens the sound (Safari wants it inside the event)
	const auto = () => { if (off || want || hushed || !there || !ac || ac.state !== 'running') return; want = true; start(4); };
	const unlock = async (e) => {
		if (off || (e.target.closest && e.target.closest('[data-kc-music], a'))) return;
		['pointerup', 'keydown'].forEach((t) => removeEventListener(t, unlock, true));
		try {
			open();
			await ac.resume();
			auto();
		} catch (err) { /* sound is best-effort */ }
	};
	['pointerup', 'keydown'].forEach((t) => addEventListener(t, unlock, true));
	const games = root.querySelector('[data-music-zone]') || document.getElementById('all-games');
	if (games) new IntersectionObserver((e) => { there = e[0].isIntersecting; auto(); }, { rootMargin: '0px 0px -45% 0px' }).observe(games);
	addEventListener('kmpr:hub-hush', (e) => { hushed = e.detail; if (hushed) timer && stop(); else if (want) start(); else auto(); });
	document.addEventListener('visibilitychange', () => { if (document.hidden) { if (timer) stop(); } else if (want && ac) start(); });
	addEventListener('pagehide', () => timer && stop());
	paint(false);
}
