/**
 * «پیانو» — a real playable piano + guided lessons.
 * Free play: on-screen keys (multi-touch chords, glissando), mouse and computer keyboard (user-mappable with
 * KeyboardEvent.code, saved in localStorage), sustain pedal, mini piano (drag the bright window anywhere), volume, Persian solfège / letter names.
 * Learn: falling notes onto the keys — «قدم‌به‌قدم» waits for the right key, «با ریتم» is scored on timing,
 * «گوش بده» plays the song by itself. Tempo 60/80/100 %. Per-song stars in localStorage; scores via api.over().
 * Sound: synthesized with WebAudio (custom harmonic wave × 2 detuned oscillators, brightness-decaying low-pass,
 * hammer noise, two-stage decay, damper release, small generated room reverb, compressor). No audio files.
 * Plays only while the Game Center sound is on — the game shows a big «روشن کردن صدا» prompt when it is off.
 * Songs: traditional / public-domain melodies + two tunes written for this game.
 */
import { CATALOG } from '../catalog.js';
import { store } from '../lib/store.js';
import { fa, esc, listeners } from '../lib/util.js';

export const achievements = CATALOG.piano.achievements;

const LS = 'kmpr_piano_v1';
const FA_N = ['دو', 'دو♯', 'ر', 'ر♯', 'می', 'فا', 'فا♯', 'سل', 'سل♯', 'لا', 'لا♯', 'سی'];
const EN_N = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const W_OF = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const W_PC = [0, 2, 4, 5, 7, 9, 11];
const wIdx = (m) => Math.floor(m / 12) * 7 + W_OF[m % 12];
const wMidi = (i) => Math.floor(i / 7) * 12 + W_PC[((i % 7) + 7) % 7];
const octOf = (m) => Math.floor(m / 12) - 1;
const LOW = 12, HIGH = 63; // white-key index of A0 and C8: the 88 keys of a real piano
const RESERVED = new Set(['Escape', 'Tab', 'Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
// Default layout (offsets from the lowest C on screen): Z-row + home row = lower octave, Q-row + digits = upper.
const DEF_MAP = {
	KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
	Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
	KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23,
	KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28, BracketLeft: 29, Equal: 30, BracketRight: 31,
};
const SYM = { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\', IntlBackslash: '\\' };
const keyLabel = (c) => (c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? 'N' + c.slice(6, 9) : SYM[c] || c.slice(0, 4));

/* ---------- songs: "Note[:beats]" tokens (default 1 beat), b = flat ---------- */
const SONGS = [
	{ id: 'scale', t: 'گام دو ماژور', s: 'تمرین انگشت‌ها', bpm: 90, bar: 4, lv: 1,
		n: 'C4 D4 E4 F4 G4 A4 B4 C5:2 C5 B4 A4 G4 F4 E4 D4 C4:2' },
	{ id: 'mary', t: 'مری و بره کوچولو', s: 'ترانه سنتی کودکانه', bpm: 100, bar: 4, lv: 1,
		n: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4' },
	{ id: 'twinkle', t: 'چشمک بزن ستاره کوچولو', s: 'ملودی سنتی فرانسوی', bpm: 100, bar: 4, lv: 1,
		n: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
	{ id: 'ode', t: 'سرود شادی', s: 'بتهوون، سمفونی ۹', bpm: 108, bar: 4, lv: 2,
		n: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2' },
	{ id: 'bahar', t: 'بهار آمد', s: 'ساخته ما، در حال ماهور', bpm: 104, bar: 2, lv: 2,
		n: 'C4 E4 G4 G4 A4:0.5 G4:0.5 F4 E4:2 D4 F4 A4 A4 B4:0.5 A4:0.5 G4 G4:2 C5 B4 A4 G4 F4:0.5 E4:0.5 D4 E4:2 G4 F4:0.5 E4:0.5 D4 C4 D4 E4 C4:2' },
	{ id: 'jingle', t: 'زنگوله‌ها (جینگل بلز)', s: 'ترانه قدیمی ۱۸۵۷', bpm: 120, bar: 4, lv: 2,
		n: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4 F4 F4 E4 E4 E4:0.5 E4:0.5 G4 G4 F4 D4 C4:4' },
	{ id: 'birthday', t: 'تولدت مبارک', s: 'ملودی قدیمی ۱۸۹۳', bpm: 96, bar: 3, pu: 1, lv: 3,
		n: 'G4:0.75 G4:0.25 A4 G4 C5 B4:2 G4:0.75 G4:0.25 A4 G4 D5 C5:2 G4:0.75 G4:0.25 G5 E5 C5 B4 A4:2 F5:0.75 F5:0.25 E5 C5 D5 C5:3' },
	{ id: 'lalayi', t: 'لالایی ماه', s: 'ساخته ما، در حال اصفهان', bpm: 84, bar: 3, lv: 3,
		n: 'D4 Eb4 F#4 G4:2 F#4 Eb4 F#4 G4 A4:3 Bb4 A4 G4 F#4:2 G4 F#4 Eb4 F#4 D4:3 A4 Bb4 C5 D5:2 C5 Bb4 A4 G4 A4:3 G4 F#4 Eb4 F#4:2 G4 F#4 Eb4 Eb4 D4:3' },
];
const NOTE_RE = /^([A-G])(#|b)?(\d)$/;
const parseSong = (song) => {
	let beat = 0;
	const out = [];
	song.n.split(/\s+/).forEach((tok) => {
		const [nm, d] = tok.split(':');
		const dur = d ? parseFloat(d) : 1;
		const mm = NOTE_RE.exec(nm);
		if (mm) out.push({ m: 12 * (+mm[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[mm[1]] + (mm[2] === '#' ? 1 : mm[2] === 'b' ? -1 : 0), b: beat, d: dur });
		beat += dur;
	});
	return { notes: out, beats: beat };
};

/* ---------- sampled grand ---------- */
// Salamander Grand Piano (Yamaha C5) by Alexander Holm, CC-BY 3.0 — one recording every 3 semitones (A0…C8),
// trimmed + faded in public/audio/piano/. Loaded lazily around the notes on screen; the synth below plays a note
// whose recording has not arrived yet.
const SMP_URL = new URL('../../../audio/piano/', import.meta.url).href;
const SMP_PC = { 0: 'c', 3: 'ds', 6: 'fs', 9: 'a' };
const anchorOf = (m) => Math.max(21, Math.min(108, 21 + Math.round((m - 21) / 3) * 3));
const smpFile = (a) => `${SMP_URL}${SMP_PC[a % 12]}${Math.floor(a / 12) - 1}.mp3`;

/* ---------- synth ---------- */
function createSynth() {
	let ac = null, master = null, bus = null, waves = null, noise = null, vol = 0.8;
	const voices = [];
	const tCount = { n: 0 };
	const raw = new Map(); // anchor -> Promise<ArrayBuffer>
	const smp = new Map(); // anchor -> { b: AudioBuffer, off: seconds } | 'pending'
	const fetchRaw = (a) => {
		if (!raw.has(a)) raw.set(a, fetch(smpFile(a)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).catch(() => null));
		return raw.get(a);
	};
	const decode = (a) => {
		if (smp.has(a) || !ac) return;
		smp.set(a, 'pending');
		fetchRaw(a).then((ab) => {
			if (!ab || !ac) { smp.delete(a); raw.delete(a); return; }
			const done = (b) => {
				// skip the mp3 encoder padding: start where the hammer hits
				const d = b.getChannelData(0);
				let i = 0;
				while (i < d.length && Math.abs(d[i]) < 0.004) i++;
				smp.set(a, { b, off: Math.max(0, i / b.sampleRate - 0.002) });
			};
			try {
				const pr = ac.decodeAudioData(ab.slice(0), done, () => smp.delete(a));
				if (pr && pr.catch) pr.catch(() => smp.delete(a));
			} catch (e) { smp.delete(a); }
		});
	};
	const prefetch = (lo, hi) => {
		for (let a = anchorOf(lo); a <= anchorOf(hi); a += 3) { fetchRaw(a); decode(a); }
	};
	const ensure = () => {
		if (!ac) {
			const AC = window.AudioContext || window.webkitAudioContext;
			if (!AC) return null;
			try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { ac = new AC(); }
			const comp = ac.createDynamicsCompressor();
			comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.25;
			master = ac.createGain(); master.gain.value = vol;
			bus = ac.createGain(); bus.gain.value = 1;
			// small room: generated stereo impulse response
			const len = Math.floor(ac.sampleRate * 1.5), ir = ac.createBuffer(2, len, ac.sampleRate);
			for (let c = 0; c < 2; c++) {
				const d = ir.getChannelData(c);
				let lp = 0;
				for (let i = 0; i < len; i++) { lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = lp * Math.pow(1 - i / len, 3.2); }
			}
			const conv = ac.createConvolver(); conv.buffer = ir;
			const wet = ac.createGain(); wet.gain.value = 0.14;
			bus.connect(master); bus.connect(conv); conv.connect(wet); wet.connect(master);
			master.connect(comp); comp.connect(ac.destination);
			const mk = (amps) => { const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1); amps.forEach((a, i) => (im[i + 1] = a)); return ac.createPeriodicWave(re, im); };
			waves = [
				mk([1, 0.75, 0.5, 0.42, 0.3, 0.22, 0.16, 0.12, 0.09, 0.07, 0.05, 0.04]), // low register
				mk([1, 0.55, 0.3, 0.2, 0.12, 0.08, 0.05, 0.03]), // middle
				mk([1, 0.3, 0.1, 0.05, 0.02]), // high
			];
			noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.06), ac.sampleRate);
			const nd = noise.getChannelData(0);
			for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
		}
		if (ac.state !== 'running') ac.resume().catch(() => {});
		raw.forEach((_, a) => decode(a));
		return ac;
	};
	const playSample = (m, vel, s, a) => {
		const t = ac.currentTime + 0.002;
		const src = ac.createBufferSource();
		src.buffer = s.b;
		src.playbackRate.value = Math.pow(2, (m - a) / 12);
		// one recorded dynamic: softer touch = quieter and darker
		const lp = ac.createBiquadFilter();
		lp.type = 'lowpass'; lp.Q.value = 0.5;
		lp.frequency.value = Math.min(18000, 1800 + 16000 * vel * vel);
		const g = ac.createGain();
		g.gain.value = 1.5 * (0.35 + 0.65 * Math.pow(vel, 1.5)) * (m > 96 ? 1.25 : 1);
		src.connect(lp); lp.connect(g); g.connect(bus);
		src.start(t, s.off);
		const v = { m, g, oscs: [src], dead: false };
		src.onended = () => { v.dead = true; const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { g.disconnect(); } catch (e) { /* ignore */ } };
		voices.push(v);
		return v;
	};
	const hold = (p, t) => {
		if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
		else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
	};
	const kill = (v, tau = 0.07) => {
		if (v.dead) return;
		v.dead = true;
		const t = ac.currentTime;
		hold(v.g.gain, t);
		v.g.gain.setTargetAtTime(0, t, tau);
		v.oscs.forEach((o) => { try { o.stop(t + tau * 8); } catch (e) { /* already stopped */ } });
		const i = voices.indexOf(v);
		if (i >= 0) voices.splice(i, 1);
	};
	return {
		get ctx() { return ac; },
		get count() { return tCount.n; },
		get active() { return voices.length; },
		ensure,
		prefetch,
		get samples() { let n = 0; smp.forEach((x) => x !== 'pending' && n++); return n; },
		setVol(v) { vol = v; if (master) master.gain.setTargetAtTime(v, ac.currentTime, 0.03); },
		on(m, vel = 0.8) {
			if (!ensure()) return null;
			tCount.n++;
			voices.filter((v) => v.m === m).forEach((v) => kill(v, 0.03));
			while (voices.length > 30) kill(voices[0], 0.03);
			const a = anchorOf(m), s = smp.get(a);
			if (s && s !== 'pending') return playSample(m, vel, s, a);
			decode(a);
			const t = ac.currentTime + 0.002;
			const f = 440 * Math.pow(2, (m - 69) / 12);
			const reg = m < 52 ? 0 : m < 74 ? 1 : 2;
			const lvl = 0.26 * vel * (m < 48 ? 1.15 : m > 84 ? 0.75 : 1);
			const T = Math.max(1.1, Math.min(7, 7 - (m - 36) * 0.11)); // ring time, longer in the bass
			const g = ac.createGain();
			g.gain.setValueAtTime(0, t);
			g.gain.linearRampToValueAtTime(lvl, t + 0.005);
			g.gain.setTargetAtTime(lvl * 0.42, t + 0.006, 0.09 + (reg === 0 ? 0.08 : 0));
			g.gain.setTargetAtTime(0.0001, t + 0.3, T / 5);
			const lp = ac.createBiquadFilter();
			lp.type = 'lowpass'; lp.Q.value = 0.4;
			const top = Math.min(16000, f * (5 + 9 * vel));
			lp.frequency.setValueAtTime(top, t);
			lp.frequency.setTargetAtTime(Math.max(f * 2.2, 500), t + 0.01, 0.25 + T * 0.06);
			lp.connect(g); g.connect(bus);
			const oscs = [];
			[-1.2, 1.4].forEach((det) => {
				const o = ac.createOscillator();
				o.setPeriodicWave(waves[reg]);
				o.frequency.value = f; o.detune.value = det;
				const og = ac.createGain(); og.gain.value = 0.5;
				o.connect(og); og.connect(lp);
				o.start(t); o.stop(t + T * 1.6);
				oscs.push(o);
			});
			// hammer: short band-passed noise
			const nsrc = ac.createBufferSource(); nsrc.buffer = noise;
			const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(5000, Math.max(900, f * 3)); bp.Q.value = 1.2;
			const ng = ac.createGain(); ng.gain.value = 0.05 * vel;
			nsrc.connect(bp); bp.connect(ng); ng.connect(bus); nsrc.start(t);
			const v = { m, g, oscs, dead: false };
			oscs[0].onended = () => { v.dead = true; const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { g.disconnect(); } catch (e) { /* ignore */ } };
			voices.push(v);
			return v;
		},
		off(v) { if (v && ac) kill(v, v.oscs[0] instanceof AudioBufferSourceNode ? 0.11 : 0.08); },
		allOff() { if (ac) voices.slice().forEach((v) => kill(v, 0.05)); },
		tick(acc) {
			if (!ensure()) return;
			const t = ac.currentTime + 0.002, o = ac.createOscillator(), g = ac.createGain();
			o.frequency.value = acc ? 1760 : 1320;
			g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(acc ? 0.12 : 0.07, t + 0.002); g.gain.setTargetAtTime(0, t + 0.004, 0.012);
			o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08);
		},
		suspend() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); },
		close() { if (ac) { try { ac.close(); } catch (e) { /* ignore */ } } ac = null; },
	};
}

/* ---------- prefs / progress ---------- */
// key width: «باریک» shows more keys, «خیلی پهن» fewer and wider (bigger fingers)
const KSIZES = [['s', 'باریک', 0.78], ['m', 'معمولی', 1], ['l', 'پهن', 1.3], ['xl', 'خیلی پهن', 1.65]];
const ksOf = (id) => KSIZES.find((k) => k[0] === id) || KSIZES[1];
const loadPrefs = () => {
	let p = null;
	try { p = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { p = null; }
	return Object.assign({ map: null, labels: null, names: 'fa', vol: 0.85, tab: 'free', lmode: 'wait', tempo: 0.8, songs: {}, free: 0 }, p || {});
};

export function mount(stage, api) {
	api.setRatio('16/9', '3/4');
	const L = listeners();
	const P = loadPrefs();
	if (P.labels === null) P.labels = !api.touch;
	const save = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) { /* private mode */ } };
	const getMap = () => P.map || DEF_MAP;
	const syn = createSynth();
	syn.setVol(P.vol);
	const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

	// Karcade: SVG icons only (no emoji / symbol fonts in the UI).
	const svg = (d, w = 18) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
	const IC = {
		piano: svg('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M8 4v9M12 4v9M16 4v9M8 13v7M12 13v7M16 13v7"/>', 16),
		learn: svg('<path d="M3 9l9-5 9 5-9 5-9-5Z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>', 16),
		keys: svg('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h1M10.5 10h1M14.5 10h1M8 14h8"/>', 16),
		mute: svg('<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>', 20),
		vol: (n) => svg('<path d="M11 5 6 9H3v6h3l5 4V5Z"/>' + (n > 0 ? '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/>' : '') + (n > 1 ? '<path d="M18.5 6.5a8 8 0 0 1 0 11"/>' : '')),
		ksize: svg('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>', 16),
		full: svg('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/><path d="M8 12h8"/>', 16),
		tools: svg('<path d="M6 15l6-6 6 6"/>', 16),
		back: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-2"/>', 14),
	};
	const STAR = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9Z"/></svg>';

	// The whole piano, drawn once: 52 white keys (10 units each) and the black ones between them.
	const MINI = (() => {
		let b = '', l = '';
		for (let i = LOW; i <= HIGH; i++) {
			const x = (i - LOW) * 10;
			if (i > LOW) l += `M${x} 0V40`;
			if (i < HIGH && BLACK[(wMidi(i) + 1) % 12]) b += `M${x + 7} 0h6v24h-6z`;
		}
		return `<svg viewBox="0 0 520 40" preserveAspectRatio="none" aria-hidden="true"><path fill="#eef2f8" d="M0 0h520v40H0z"/><path stroke="#5f6b80" d="${l}"/><path fill="#0a1120" d="${b}"/></svg>`;
	})();

	// The shell's bar is gone in the full view, so «خروج» stands here (same icon, same place: the start of the bar).
	const OUT = `<button type="button" class="pn__ib pn__out" data-act="exit" aria-label="خروج از بازی"><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h9"/></svg></button>`;
	const root = document.createElement('div');
	root.className = 'pn';
	root.innerHTML = `
		<div class="pn__bar">
			${OUT}
			<div class="pn__tabs" role="tablist" aria-label="حالت پیانو">
				<button type="button" role="tab" class="pn__tab" data-tab="free">${IC.piano}نواختن آزاد</button>
				<button type="button" role="tab" class="pn__tab" data-tab="learn">${IC.learn}یادگیری</button>
			</div>
			<div class="pn__map" data-map dir="ltr" role="slider" tabindex="0" aria-label="جای صفحه روی پیانو" aria-valuemin="1">${MINI}<span class="pn__map-on">${MINI}</span><i></i></div>
			<div class="pn__tools">
				<button type="button" class="pn__ib pn__ib--txt" data-pedal aria-pressed="false" title="پدال (نگه‌داشتن Space)">پدال</button>
				<button type="button" class="pn__ib pn__ib--txt" data-names title="نام نت‌ها"></button>
				<button type="button" class="pn__ib" data-vol title="بلندی صدا"></button>
				<button type="button" class="pn__ib pn__ib--txt" data-ksize title="پهنای کلیدها"></button>
				<button type="button" class="pn__ib pn__ib--txt" data-full data-fulltxt title="فقط پیانو، تمام صفحه"></button>
				${fine ? `<button type="button" class="pn__ib pn__ib--txt" data-keys aria-pressed="false" title="تنظیم کلیدهای کیبورد">${IC.keys}کلیدها</button>` : ''}
			</div>
		</div>
		<div class="pn__mid" data-mid>
			<canvas class="pn__cv" aria-hidden="true"></canvas>
			<div class="pn__hint" data-hint></div>
			<div class="pn__panel" data-panel hidden></div>
			<div class="pn__mute" data-mute hidden>
				<span class="pn__mute-ic">${IC.mute}</span>
				<p>صدای Karcade خاموش است</p>
				<button type="button" class="pn__btn pn__btn--go" data-soundon>${IC.vol(2)}روشن کردن صدا</button>
				<button type="button" class="pn__btn" data-soundskip>بی‌صدا ادامه بده</button>
			</div>
		</div>
		${OUT.replace('pn__out', 'pn__out pn__out--song')}
		<button type="button" class="pn__unfull" data-full aria-label="نمایش ابزارها">${IC.tools}ابزارها</button>
		<div class="pn__kb" data-kb dir="ltr" role="group" aria-label="صفحه‌کلید پیانو"></div>`;
	stage.appendChild(root);
	const $ = (s) => root.querySelector(s);
	const mid = $('[data-mid]'), kb = $('[data-kb]'), cv = $('.pn__cv'), ctx = cv.getContext('2d');
	const panel = $('[data-panel]'), hint = $('[data-hint]'), mute = $('[data-mute]');
	const rotated = () => document.documentElement.classList.contains('game-rotate');
	// Full piano: toolbar + the shell's top bar slide away, the keyboard takes the screen. Default on for touch.
	const frame = stage.closest('[data-frame]');
	const setFull = (on) => {
		root.classList.toggle('is-full', on);
		if (frame) frame.classList.toggle('pn-full', on);
		root.querySelectorAll('[data-full]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
		$('[data-fulltxt]').innerHTML = on ? `${IC.tools}ابزارها` : `${IC.full}تمام‌صفحه`;
	};
	// Long press / double tap on the keys: no loupe, callout, text selection or zoom (pointer events still fire).
	const noTouch = (e) => e.cancelable && e.preventDefault();
	L.on(kb, 'touchstart', noTouch, { passive: false });
	L.on(kb, 'touchmove', noTouch, { passive: false });
	L.on(kb, 'touchend', noTouch, { passive: false });

	let tab = P.tab === 'learn' ? 'learn' : 'free';
	let started = false, paused = false, raf = 0, lastT = 0;
	let pos = 28; // free mode: white-key index of the left edge (a fraction while the mini piano is dragged)
	let span = 14; // white keys on screen
	const lowC = () => Math.min(84, wMidi(Math.ceil(Math.round(pos) / 7) * 7)); // the computer keyboard starts here
	let rows = false;
	let keyEls = new Map(); // midi -> element
	let geo = new Map(); // midi -> {x, w}
	let pedal = false, spaceHeld = false;
	const held = new Map(); // source id -> {m, v}
	const sustained = new Set(); // voices kept by the pedal
	let trails = [];
	let bind = { open: false, sel: null, msg: '' };
	let L2 = null; // learn run state
	let replay = null; // song id that «دوباره» / restart plays again
	let played = 0; // notes played in this free session
	let muteOff = false; // player chose to go on without sound
	let cw = 0, ch = 0, dpr = 1;

	const soundOn = () => !!store.player.sound;
	const name = (m, oct = false) => (P.names === 'off' ? '' : (P.names === 'en' ? EN_N : FA_N)[m % 12] + (oct ? (P.names === 'en' ? octOf(m) : fa(octOf(m))) : ''));

	/* ---------- keyboard layout ---------- */
	const learnRange = () => {
		const ns = L2.notes;
		let lo = Math.min(...ns.map((n) => n.m)), hi = Math.max(...ns.map((n) => n.m));
		let a = wIdx(lo), b = wIdx(hi) + (BLACK[hi % 12] ? 1 : 0);
		const avail = Math.max(8, Math.min(22, Math.floor(kb.clientWidth / (56 * ksOf(P.ksize)[2]))));
		let need = b - a + 1;
		if (need < avail) { const pad = avail - need; a -= Math.floor(pad / 2); b += Math.ceil(pad / 2); }
		return [a, b];
	};
	const layout = () => {
		const w = kb.clientWidth || stage.clientWidth || 360, hgt = stage.clientHeight || 500;
		// short stage: phones in landscape, also when the shell rotates a portrait phone (media queries miss that)
		root.classList.toggle('is-short', hgt < 460);
		let rowsWant = false, ranges, free = false;
		if (tab === 'learn' && L2) ranges = [learnRange()];
		else {
			rowsWant = w < 560 && hgt > w * 1.15;
			const ks = ksOf(P.ksize)[2];
			const per = rowsWant ? Math.max(4, Math.min(10, Math.round(7 / ks))) : Math.max(5, Math.min(40, Math.floor(w / ((w < 900 ? 50 : 54) * ks))));
			span = rowsWant ? per * 2 : per;
			pos = clampPos(pos);
			const a = Math.round(pos);
			free = !rowsWant;
			// one row: all 88 keys on a track that slides under the window; two rows: only the keys on screen
			ranges = rowsWant ? [[a + per, a + 2 * per - 1], [a, a + per - 1]] : [[LOW, HIGH]];
		}
		paintMap();
		if (free) kb.style.setProperty('--x', `${((LOW - pos) / (HIGH - LOW + 1)) * 100}%`);
		const sig = JSON.stringify([ranges, free && span, P.ksize, P.names, P.labels || bind.open, getMap(), P.labels || bind.open ? mapBase() : 0]);
		if (sig === kb.dataset.sig) return measure();
		kb.dataset.sig = sig;
		rows = rowsWant;
		root.classList.toggle('is-rows', rows);
		keyEls = new Map();
		const labels = labelMap();
		kb.innerHTML = ranges.map(([a, b]) => {
			const nW = b - a + 1;
			let html = `<div class="pn__row${free ? ' pn__row--all' : ''}" style="--nw:${nW}${free ? `;width:${(nW / span) * 100}%` : ''}">`;
			for (let i = a; i <= b; i++) {
				const m = wMidi(i);
				html += keyHtml(m, 'w', labels, '');
				if (i < b && BLACK[(m + 1) % 12]) html += keyHtml(m + 1, 'b', labels, `left:${((i - a + 1) / nW) * 100}%`);
			}
			return html + '</div>';
		}).join('');
		kb.querySelectorAll('[data-m]').forEach((el) => keyEls.set(+el.dataset.m, el));
		paintNext();
		measure();
	};
	const keyHtml = (m, k, labels, style) => {
		const lab = (P.labels || bind.open) && labels[m] ? `<span class="pn-k__kb">${esc(labels[m])}</span>` : '';
		const nm = k === 'w' || P.names !== 'off' ? name(m, k === 'w' && m % 12 === 0) : '';
		return `<div class="pn-k pn-k--${k}${bind.sel === m ? ' is-sel' : ''}" data-m="${m}"${style ? ` style="${style}"` : ''}>${lab}<span class="pn-k__n">${k === 'b' ? '' : nm}</span></div>`;
	};
	const mapBase = () => (tab === 'learn' && L2 ? 12 * Math.floor(Math.min(...L2.notes.map((n) => n.m)) / 12) : lowC());
	const labelMap = () => {
		const out = {}, mb = mapBase();
		Object.entries(getMap()).forEach(([code, off]) => { const m = mb + off; if (!out[m]) out[m] = keyLabel(code); });
		return out;
	};
	const clampPos = (p) => Math.max(LOW, Math.min(HIGH - span + 1, p));
	/** Notes on screen, low to high. */
	const visible = () => {
		const ks = [...keyEls.keys()].sort((a, b) => a - b);
		if (tab === 'learn' && L2) return ks;
		const a = wMidi(Math.round(pos)), b = wMidi(Math.round(pos) + span - 1);
		return ks.filter((m) => m >= a && m <= b);
	};
	/* ---------- mini piano: the bright part is what is on screen ---------- */
	const map = $('[data-map]');
	let drag = null; // { id, off } while a finger moves the window
	const paintMap = () => {
		const n = HIGH - LOW + 1;
		map.style.setProperty('--a', `${((pos - LOW) / n) * 100}%`);
		map.style.setProperty('--b', `${((HIGH + 1 - pos - span) / n) * 100}%`);
		const p = Math.round(pos);
		map.setAttribute('aria-valuemax', n - span + 1);
		map.setAttribute('aria-valuenow', p - LOW + 1);
		map.setAttribute('aria-valuetext', `از ${FA_N[wMidi(p) % 12]} اکتاو ${fa(octOf(wMidi(p)))} تا ${FA_N[wMidi(p + span - 1) % 12]} اکتاو ${fa(octOf(wMidi(p + span - 1)))}`);
	};
	const moveTo = (p, done = true) => {
		p = clampPos(p);
		if (done) p = Math.round(p);
		if (held.size) releaseAll();
		trails = [];
		pos = p;
		layout();
		if (done) { P.pos = pos; save(); }
	};
	/** White-key index under the pointer (the shell may have turned the frame 90°). */
	const mapAt = (e) => { const r = map.getBoundingClientRect(); return LOW + (rotated() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width) * (HIGH - LOW + 1); };
	L.on(map, 'pointerdown', (e) => {
		if (drag || e.button > 0) return;
		e.preventDefault();
		try { map.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
		const at = mapAt(e);
		const inside = at >= pos && at <= pos + span;
		drag = { id: e.pointerId, off: inside ? at - pos : span / 2 };
		map.classList.add('is-drag');
		if (!inside) moveTo(at - drag.off, false);
	});
	let mapRaf = 0;
	L.on(map, 'pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const to = mapAt(e) - drag.off;
		cancelAnimationFrame(mapRaf);
		mapRaf = requestAnimationFrame(() => drag && moveTo(to, false));
	});
	const mapUp = (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		cancelAnimationFrame(mapRaf);
		const to = e.type === 'pointerup' ? mapAt(e) - drag.off : pos;
		drag = null;
		map.classList.remove('is-drag');
		moveTo(to);
	};
	['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => L.on(map, t, mapUp));

	const measure = () => {
		const r = cv.getBoundingClientRect();
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		cw = cv.clientWidth; ch = cv.clientHeight; // layout size: unaffected by the shell's CSS rotation
		if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
		geo = new Map();
		const rot = rotated();
		keyEls.forEach((el, m) => { const k = el.getBoundingClientRect(); geo.set(m, rot ? { x: k.top - r.top, w: k.height } : { x: k.left - r.left, w: k.width }); });
		if (started && soundOn() && keyEls.size && !drag) { const ks = visible(); syn.prefetch(ks[0], ks[ks.length - 1]); }
		draw();
	};
	const ro = new ResizeObserver(() => layout());
	ro.observe(stage);
	ro.observe(kb);

	/* ---------- tools ---------- */
	const VOLS = [0.35, 0.6, 0.85, 1];
	const paintTools = () => {
		root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
		root.dataset.tab = tab;
		map.hidden = tab === 'learn';
		const pb = $('[data-pedal]');
		pb.setAttribute('aria-pressed', String(pedal || spaceHeld));
		$('[data-names]').textContent = P.names === 'fa' ? 'دو ر می' : P.names === 'en' ? 'C D E' : 'بی‌نام';
		$('[data-ksize]').innerHTML = `${IC.ksize}${ksOf(P.ksize)[1]}`;
		$('[data-ksize]').setAttribute('aria-label', `پهنای کلیدها: ${ksOf(P.ksize)[1]}`);
		const vi = VOLS.indexOf(P.vol);
		$('[data-vol]').innerHTML = IC.vol(vi <= 0 ? 0 : vi < 3 ? 1 : 2);
		$('[data-vol]').setAttribute('aria-label', `بلندی صدا ${fa(Math.round(P.vol * 100))}٪`);
		const kbtn = $('[data-keys]');
		if (kbtn) kbtn.setAttribute('aria-pressed', String(bind.open));
		mute.hidden = !started || muteOff || soundOn();
	};
	const setPedal = () => {
		if (!(pedal || spaceHeld)) { sustained.forEach((v) => syn.off(v)); sustained.clear(); }
		paintTools();
	};

	/* ---------- notes in/out ---------- */
	const press = (src, m, vel = 0.8, slide = false) => {
		if (held.has(src)) release(src);
		const v = soundOn() && started ? syn.on(m, vel) : null;
		if (!soundOn() && started) { mute.classList.remove('is-pulse'); void mute.offsetWidth; mute.classList.add('is-pulse'); }
		held.set(src, { m, v });
		const el = keyEls.get(m);
		if (el) el.classList.add('is-down');
		if (started && tab === 'free') {
			const g = geo.get(m);
			if (g) trails.push({ m, x: g.x, w: g.w, y0: ch, born: performance.now(), up: 0 });
			P.free = (P.free || 0) + 1;
			if (P.free % 10 === 0) save();
			if (P.free >= 100 && P.free < 120) api.unlock('free100');
			api.hud({ extra: fa(++played), extraLabel: 'نت' });
			if (held.size >= 3 && new Set([...held.values()].map((h) => h.m)).size >= 3) api.unlock('chord');
		}
		if (bind.open) { bind.sel = m; bind.msg = ''; kb.dataset.sig = ''; layout(); paintPanel(); }
		if (started && L2 && !slide) learnPress(m); // a finger sliding onto a neighbour key is heard, not judged
		kick();
	};
	const release = (src) => {
		const hd = held.get(src);
		if (!hd) return;
		held.delete(src);
		if (hd.v) { if (pedal || spaceHeld) { sustained.forEach((v) => v.dead && sustained.delete(v)); sustained.add(hd.v); } else syn.off(hd.v); }
		if (![...held.values()].some((x) => x.m === hd.m)) { const el = keyEls.get(hd.m); if (el) el.classList.remove('is-down'); }
		trails.forEach((t) => { if (t.m === hd.m && !t.up) t.up = performance.now(); });
	};
	const releaseAll = () => {
		[...held.keys()].forEach(release);
		sustained.clear();
		syn.allOff();
		keyEls.forEach((el) => el.classList.remove('is-down'));
	};

	/* ---------- pointer ---------- */
	const ptr = new Map();
	const NEAR = [[0, 0], [3, 0], [0, 3], [-3, 0], [0, -3], [0, -8], [8, 0]];
	const keyAt = (x, y) => {
		// a tap in the hairline between two keys still belongs to a key
		for (const [dx, dy] of NEAR) {
			const el = document.elementFromPoint(x + dx, y + dy);
			if (!el || !el.closest || !kb.contains(el)) continue;
			const k = el.closest('[data-m]');
			if (k) return k;
		}
		return null;
	};
	// rotate(90deg): the key's local "down" runs right → left on screen
	const velOf = (k, e) => { const r = k.getBoundingClientRect(); const t = rotated() ? (r.right - e.clientX) / r.width : (e.clientY - r.top) / r.height; return Math.max(0.5, Math.min(1, 0.5 + t * 0.55)); };
	L.on(kb, 'pointerdown', (e) => {
		const k = keyAt(e.clientX, e.clientY);
		if (!k) return;
		e.preventDefault();
		try { kb.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
		if (soundOn()) syn.ensure();
		ptr.set(e.pointerId, +k.dataset.m);
		press('p' + e.pointerId, +k.dataset.m, velOf(k, e));
	});
	L.on(kb, 'pointermove', (e) => {
		if (!ptr.has(e.pointerId) || bind.open) return;
		const k = keyAt(e.clientX, e.clientY);
		const m = k ? +k.dataset.m : null;
		if (m === ptr.get(e.pointerId)) return;
		release('p' + e.pointerId);
		ptr.set(e.pointerId, m);
		if (m !== null) press('p' + e.pointerId, m, velOf(k, e) * 0.9, true);
	});
	const pUp = (e) => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); release('p' + e.pointerId); };
	L.on(kb, 'pointerup', pUp);
	L.on(kb, 'pointercancel', pUp);
	L.on(kb, 'lostpointercapture', pUp);
	L.on(kb, 'contextmenu', (e) => e.preventDefault());

	/* ---------- computer keyboard ---------- */
	const codeDown = new Map();
	L.on(window, 'keydown', (e) => {
		if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (bind.open && !api.running) return; // paused: the keys belong to the pause screen
		if (bind.open && bind.sel !== null && e.code !== 'Escape') {
			e.preventDefault(); e.stopPropagation();
			if (RESERVED.has(e.code)) { bind.msg = `کلید «${esc(e.code)}» برای کار دیگری رزرو است.`; return paintPanel(); }
			const off = bind.sel - mapBase();
			if (off < -12 || off > 48) { bind.msg = 'این نت از محدوده کیبورد دور است؛ پیانوی کوچک بالا را جابه‌جا کن.'; return paintPanel(); }
			const map = { ...getMap() };
			const prev = map[e.code];
			bind.msg = prev !== undefined && prev !== off ? `«${esc(keyLabel(e.code))}» قبلاً برای ${esc(name(mapBase() + prev, true) || 'نت دیگری')} بود؛ حالا برای این نت است.` : `«${esc(keyLabel(e.code))}» برای ${esc(name(bind.sel, true))} ذخیره شد.`;
			map[e.code] = off;
			P.map = map; save();
			kb.dataset.sig = ''; layout(); paintPanel();
			return;
		}
		if (bind.open && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); return closeBind(); }
		if (!started || !api.running) return;
		if (e.code === 'Space' && tab === 'learn' && !L2 && e.target.closest && e.target.closest('button')) return; // Space presses the focused song
		if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!spaceHeld) { spaceHeld = true; paintTools(); } return; }
		if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && tab === 'free') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) shiftOct(e.code === 'ArrowLeft' ? -1 : 1); return; }
		const off = getMap()[e.code];
		if (off === undefined) return;
		e.preventDefault(); e.stopPropagation();
		if (e.repeat || codeDown.has(e.code)) return;
		const m = mapBase() + off;
		if (m < 21 || m > 108) return;
		codeDown.set(e.code, m);
		press('k' + e.code, m, 0.8);
	}, true);
	L.on(window, 'keyup', (e) => {
		if (e.code === 'Space' && spaceHeld) { spaceHeld = false; setPedal(); return; }
		if (codeDown.has(e.code)) { codeDown.delete(e.code); release('k' + e.code); }
	}, true);
	L.on(window, 'blur', () => { codeDown.clear(); spaceHeld = false; releaseAll(); paintTools(); });

	const shiftOct = (d) => moveTo(Math.round(pos) + d * 7);

	/* ---------- sound prompt ---------- */
	const turnSoundOn = () => {
		store.set('sound', true);
		window.dispatchEvent(new CustomEvent('kmpr:sound', { detail: true }));
		window.dispatchEvent(new CustomEvent('kmpr:sound-changed'));
		syn.ensure();
		measure(); // loads the recordings for the keys on screen
		paintTools();
		api.toast('<span>صدا روشن شد؛ بزن ببینیم!</span>');
	};
	const onSound = () => { if (!soundOn()) releaseAll(); else if (started) { syn.ensure(); measure(); } paintTools(); };
	L.on(window, 'kmpr:sound-changed', onSound);
	L.on(window, 'kmpr:sound', () => setTimeout(onSound, 0));

	/* ---------- binding panel ---------- */
	const paintPanel = () => {
		root.classList.remove('is-menu');
		root.classList.toggle('is-song', !!L2);
		if (bind.open) {
			const sel = bind.sel;
			const codes = sel === null ? [] : Object.entries(getMap()).filter(([, o]) => mapBase() + o === sel).map(([c]) => c);
			panel.hidden = false;
			panel.innerHTML = `<div class="pn-set">
				<p class="pn-set__t">${IC.keys}تنظیم کلیدهای کیبورد</p>
				<p class="pn-set__d">${sel === null ? 'روی یک کلید پیانو کلیک کن، بعد دکمه دلخواهت را روی کیبورد بزن. (زبان کیبورد فارسی یا انگلیسی فرقی ندارد.)' : `نت انتخاب‌شده: <b>${esc(name(sel, true) || EN_N[sel % 12] + octOf(sel))}</b> · کلیدها: <b dir="ltr">${codes.length ? codes.map((c) => esc(keyLabel(c))).join('  ') : '—'}</b><br>حالا یک دکمه روی کیبورد بزن.`}</p>
				${bind.msg ? `<p class="pn-set__msg" role="status">${bind.msg}</p>` : ''}
				<div class="pn-set__row">
					${sel !== null && codes.length ? '<button type="button" class="pn__btn" data-bclear>پاک کردن کلیدِ این نت</button>' : ''}
					<button type="button" class="pn__btn" data-breset>بازگشت به پیش‌فرض</button>
					<button type="button" class="pn__btn" data-blabels aria-pressed="${P.labels}">برچسب روی کلیدها: ${P.labels ? 'روشن' : 'خاموش'}</button>
					<button type="button" class="pn__btn pn__btn--go" data-bdone>تمام</button>
				</div>
			</div>`;
		} else if (tab === 'learn' && !L2) {
			root.classList.add('is-menu');
			panel.hidden = false;
			panel.innerHTML = learnMenu();
		} else {
			panel.hidden = true;
			panel.innerHTML = '';
		}
	};
	const openBind = () => { bind = { open: true, sel: null, msg: '' }; releaseAll(); kb.dataset.sig = ''; layout(); paintPanel(); paintTools(); };
	const closeBind = () => { bind = { open: false, sel: null, msg: '' }; kb.dataset.sig = ''; layout(); paintPanel(); paintTools(); };

	/* ---------- learn ---------- */
	const TEMPOS = [0.6, 0.8, 1];
	const MODES = { wait: 'قدم‌به‌قدم', rhythm: 'با ریتم (امتیازی)', demo: 'گوش بده' };
	const stars = (n) => `<span class="pn-stars" aria-label="${fa(n)} ستاره">${STAR.repeat(n)}<i>${STAR.repeat(3 - n)}</i></span>`;
	const learnMenu = () => {
		const done = doneCount();
		const nextUp = SONGS.find((s) => !(P.songs[s.id] && P.songs[s.id].done));
		return `<div class="pn-learn">
			<div class="pn-learn__head">
				<div class="pn-seg" role="radiogroup" aria-label="روش تمرین">${Object.entries(MODES).map(([k, v]) => `<button type="button" role="radio" aria-checked="${P.lmode === k}" data-lmode="${k}">${v}</button>`).join('')}</div>
				<div class="pn-seg" role="radiogroup" aria-label="سرعت">${TEMPOS.map((t) => `<button type="button" role="radio" aria-checked="${P.tempo === t}" data-tempo="${t}">${fa(t * 100)}٪</button>`).join('')}</div>
			</div>
			<p class="pn-learn__tip">${P.lmode === 'wait' ? 'نت‌ها پایین می‌آیند و منتظر می‌مانند تا کلید روشن را بزنی.' : P.lmode === 'rhythm' ? 'درست وقتی نت به کلید رسید بزن؛ دقت = امتیاز و ستاره.' : 'آهنگ خودش نواخته می‌شود؛ گوش بده و کلیدها را ببین.'} · ${fa(done)} از ${fa(SONGS.length)} آهنگ کامل شده</p>
			<ul class="pn-songs">${SONGS.map((s) => {
				const pr = P.songs[s.id] || {};
				return `<li><button type="button" class="pn-song${pr.done ? ' is-done' : s === nextUp ? ' is-up' : ''}" data-song="${s.id}">
					<span class="pn-song__lv" aria-label="سطح ${fa(s.lv)}">${'<b></b>'.repeat(s.lv)}${'<b class="is-off"></b>'.repeat(3 - s.lv)}</span>
					<span class="pn-song__t">${esc(s.t)}</span><span class="pn-song__s">${esc(s.s)}</span>
					${stars(pr.stars || 0)}</button></li>`;
			}).join('')}</ul>
			<p class="pn-credit">صدای پیانو: <a href="https://archive.org/details/SalamanderGrandPianoV3" target="_blank" rel="noopener">Salamander Grand Piano</a>، الکساندر هولم (CC-BY 3.0)</p></div>`;
	};
	const startSong = (id) => {
		const song = SONGS.find((s) => s.id === id);
		if (!song) return;
		releaseAll();
		const { notes, beats } = parseSong(song);
		const spb = 60 / (song.bpm * P.tempo);
		const mode = P.lmode;
		L2 = {
			song, mode, spb,
			notes: notes.map((n) => ({ m: n.m, t: n.b * spb, d: n.d * spb, st: 0, on: null })),
			end: beats * spb + 0.8,
			s: mode === 'rhythm' ? -song.bar * spb : -1.2,
			idx: 0, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0, wrong: 0, wrongSince: 0, lastTick: -99, fx: [],
			el: 0, endAt: 0, catchUp: -9, bias: 0, hits: 0,
		};
		replay = id;
		api.setScore(0);
		api.hud({ extra: mode === 'demo' ? 'نمایش' : `۰ از ${fa(notes.length)}`, extraLabel: 'نت' });
		if (soundOn()) syn.ensure();
		kb.dataset.sig = '';
		paintPanel(); layout(); paintNext(); kick();
	};
	const paintNext = () => {
		keyEls.forEach((el) => el.classList.remove('is-next'));
		if (!L2 || L2.mode === 'demo') { hint.innerHTML = L2 ? `<span>${esc(L2.song.t)}</span> <button type="button" class="pn__btn pn__btn--sm" data-lexit>${IC.back}آهنگ‌ها</button>` : ''; return; }
		const n = L2.notes[L2.idx];
		if (n) { const el = keyEls.get(n.m); if (el) el.classList.add('is-next'); }
		const pct = Math.round((L2.idx / L2.notes.length) * 100);
		hint.innerHTML = `<span class="pn-prog"><i style="width:${pct}%"></i></span><span>${esc(L2.song.t)}</span>${n && L2.mode === 'wait' && P.names !== 'off' ? `<b class="pn-next">بعدی: ${esc(name(n.m))}</b>` : ''}${L2.mode === 'rhythm' && L2.combo > 2 ? `<b class="pn-next">کمبو ${fa(L2.combo)}</b>` : ''} <button type="button" class="pn__btn pn__btn--sm" data-lexit>${IC.back}آهنگ‌ها</button>`;
	};
	const tf = () => (P.tempo >= 1 ? 1 : P.tempo >= 0.8 ? 0.85 : 0.7);
	const fx = (txt, c, m) => { const g = geo.get(m); L2.fx.push({ txt, c, x: g ? g.x + g.w / 2 : cw / 2, life: 0.6, m }); };
	const doneCount = () => SONGS.filter((s) => P.songs[s.id] && P.songs[s.id].done).length;
	const hudIdle = () => api.hud(tab === 'learn' ? { extra: `${fa(doneCount())} از ${fa(SONGS.length)}`, extraLabel: 'آهنگ' } : { extra: fa(played), extraLabel: 'نت' });
	const leaveSong = () => { L2 = null; replay = null; releaseAll(); api.setScore(0); hudIdle(); };
	const flashBad = (m) => { const el = keyEls.get(m); if (el) { el.classList.remove('is-bad'); void el.offsetWidth; el.classList.add('is-bad'); } };
	const learnPress = (m) => {
		const R = L2;
		if (!R || R.mode === 'demo' || !mute.hidden) return;
		if (R.mode === 'wait') {
			const n = R.notes[R.idx];
			if (!n) return;
			if (n.m === m) {
				n.st = 1;
				R.score += R.wrongSince ? 10 : 30;
				R.wrongSince = 0;
				R.idx++;
				R.catchUp = n.t; // pressed early: the notes glide down quickly instead of jumping
				R.hits++;
				fx('درست', '#86efac', m);
			} else {
				R.wrong++; R.wrongSince++;
				flashBad(m);
			}
		} else {
			const s = R.s + (performance.now() - lastT) / 1000;
			let best = null;
			for (let i = R.idx; i < R.notes.length; i++) {
				const n = R.notes[i];
				if (n.t - s > 0.3) break;
				if (!n.st && n.m === m && Math.abs(n.t - s) <= 0.16 && (!best || Math.abs(n.t - s) < Math.abs(best.t - s))) best = n;
			}
			if (best) {
				const p = Math.abs(best.t - s) <= 0.07;
				best.st = 1;
				R.hits++; R.bias += s - best.t;
				R.combo++; R.maxCombo = Math.max(R.maxCombo, R.combo);
				p ? R.perfect++ : R.good++;
				R.score += Math.round((p ? 100 : 60) * (1 + Math.min(R.combo, 20) / 20) * tf());
				fx(p ? 'عالی!' : 'خوب', p ? '#fde047' : '#86efac', m);
			} else if (s > R.notes[0].t - 0.5) { // before that it is just warming up
				R.wrong++;
				if (R.notes.some((n) => !n.st && Math.abs(n.t - s) < 0.3)) R.combo = 0;
				flashBad(m);
			}
			while (R.idx < R.notes.length && R.notes[R.idx].st) R.idx++;
		}
		api.setScore(R.score);
		api.hud({ extra: `${fa(R.hits)} از ${fa(R.notes.length)}` });
		paintNext();
	};
	const learnStep = (dt) => {
		const R = L2;
		if (!mute.hidden) return; // the song waits until the player picks sound or silence
		R.el += dt;
		if (R.mode === 'wait') {
			const n = R.notes[R.idx];
			const to = R.s + dt * (R.s < R.catchUp ? 6 : 1);
			R.s = n ? Math.min(to, n.t) : to;
			// runs shorter than 5 s are refused by the score server: a very fast player waits a breath
			if (!n && !R.endAt) R.endAt = Math.max(R.el + 0.7, 5.2);
			if (R.endAt && R.el >= R.endAt) return finishSong();
		} else {
			R.s += dt;
			if (R.mode === 'rhythm' && R.s < 0 && soundOn()) {
				const b = Math.floor(R.s / R.spb);
				if (b !== R.lastTick && b >= -R.song.bar) { R.lastTick = b; syn.tick(b === -R.song.bar); }
			}
			if (R.mode === 'demo') {
				R.notes.forEach((n) => {
					if (!n.st && R.s >= n.t) { n.st = 1; n.on = soundOn() ? syn.on(n.m, 0.75) : null; const el = keyEls.get(n.m); if (el) el.classList.add('is-down'); }
					if (n.st === 1 && R.s >= n.t + n.d * 0.92) { n.st = 3; if (n.on) syn.off(n.on); const el = keyEls.get(n.m); if (el && ![...held.values()].some((x) => x.m === n.m)) el.classList.remove('is-down'); }
				});
			} else {
				let changed = false;
				R.notes.forEach((n) => { if (!n.st && R.s - n.t > 0.18) { n.st = 2; R.miss++; R.combo = 0; changed = true; fx('از دست رفت', '#fca5a5', n.m); } });
				if (changed) { while (R.idx < R.notes.length && R.notes[R.idx].st) R.idx++; paintNext(); }
			}
			if (R.s > R.end) return finishSong();
		}
		R.fx.forEach((f) => (f.life -= dt));
		R.fx = R.fx.filter((f) => f.life > 0);
	};
	const finishSong = () => {
		const R = L2;
		L2 = null;
		releaseAll();
		if (R.mode === 'demo') {
			replay = null; hudIdle();
			kb.dataset.sig = ''; layout(); paintPanel(); paintNext();
			api.toast('<span>حالا نوبت توست! «قدم‌به‌قدم» را امتحان کن.</span>');
			return;
		}
		const total = R.notes.length;
		let st, acc;
		if (R.mode === 'wait') {
			acc = total / (total + R.wrong);
			st = R.wrong <= 1 ? 3 : R.wrong <= Math.max(3, total * 0.12) ? 2 : 1;
		} else {
			acc = (R.perfect + R.good * 0.6) / total;
			st = acc >= 0.92 ? 3 : acc >= 0.75 ? 2 : acc >= 0.45 ? 1 : 0;
		}
		const bonus = st * (R.mode === 'rhythm' ? 200 : 100);
		const score = R.score + bonus;
		const pr = P.songs[R.song.id] || {};
		if (st) pr.done = 1; // letting the notes fall past is not playing the song
		pr.stars = Math.max(pr.stars || 0, st); pr.best = Math.max(pr.best || 0, score);
		P.songs[R.song.id] = pr; save();
		if (st) api.unlock('first_song');
		if (st && R.song.id === 'lalayi') api.unlock('black');
		if (R.mode === 'rhythm' && st === 3) api.unlock('stars3');
		if (R.mode === 'rhythm' && R.miss === 0 && R.wrong === 0) api.unlock('perfect');
		if (SONGS.every((s) => P.songs[s.id] && P.songs[s.id].done)) api.unlock('all_songs');
		kb.dataset.sig = ''; layout(); paintPanel(); paintNext();
		const starTxt = st ? `${fa(st)} ستاره` : 'بدون ستاره';
		const bias = R.hits ? R.bias / R.hits : 0;
		const at = SONGS.indexOf(R.song);
		const nx = SONGS.slice(at + 1).concat(SONGS.slice(0, at)).find((x) => !(P.songs[x.id] && P.songs[x.id].done));
		const onward = nx ? `آهنگ بعدی: «${nx.t}».` : 'همه آهنگ‌ها را زده‌ای؛ سه‌ستاره‌شان کن.';
		let sum;
		if (R.mode === 'wait') {
			sum = `«${R.song.t}» را کامل زدی: ${starTxt}، ${R.wrong ? `${fa(R.wrong)} کلید اشتباه` : 'بدون اشتباه'}. `
				+ (st === 3 ? 'حالا همین آهنگ را «با ریتم» بزن؛ امتیازش خیلی بیشتر است.' : 'یک بار دیگر آرام‌تر بزن و کلید روشن را دنبال کن.');
		} else {
			sum = `«${R.song.t}» با سرعت ${fa(P.tempo * 100)}٪: ${starTxt}، دقت ${fa(Math.round(acc * 100))}٪، ${fa(R.maxCombo)} نت پشت هم. `
				+ (st === 0 ? 'اول «قدم‌به‌قدم» یادش بگیر یا سرعت را ۶۰٪ بگذار.'
					: st === 3 ? (P.tempo < 1 ? `حالا سرعت را ${P.tempo < 0.8 ? '۸۰' : '۱۰۰'}٪ کن.` : onward)
					: bias < -0.025 ? 'کمی زود می‌زنی؛ صبر کن نت به خط برسد.'
					: bias > 0.025 ? 'کمی دیر می‌زنی؛ چشمت به نت بعدی باشد.'
					: 'ضربت خوب است؛ فقط نت‌های کمتری جا بینداز.');
		}
		api.over({ score, meta: { summary: sum, result: st > 0 ? 'win' : 'lose', song: R.song.id, mode: R.mode } });
	};

	/* ---------- drawing ---------- */
	// one accent: amber = white key, sky = black key
	const INK = '#1a1204', COL = ['#f5a524', '#38bdf8'], TOP = ['#ffd27a', '#a5e3ff'];
	const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
	const font = (px, w = 900) => (ctx.font = `${w} ${px}px yekanBakh, Tahoma`);
	// vertical fades, painted once and stretched (no gradient objects per frame)
	const fade = COL.map((c) => {
		const f = document.createElement('canvas');
		f.width = 1; f.height = 64;
		const x = f.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
		g.addColorStop(0, c + '00'); g.addColorStop(1, c);
		x.fillStyle = g; x.fillRect(0, 0, 1, 64);
		return f;
	});
	const drawSong = (R) => {
		const pps = ch / (R.mode === 'rhythm' ? 2.2 : 2.6), lineY = ch - 2;
		// bar lines fall with the music
		const bar = R.song.bar * R.spb, first = (R.song.pu || 0) * R.spb;
		ctx.fillStyle = 'rgba(255,255,255,.07)';
		for (let t = first + Math.ceil((R.s - first) / bar) * bar, y; (y = lineY - (t - R.s) * pps) > 0; t += bar) if (t >= 0 && t < R.end) ctx.fillRect(0, y - 1, cw, 1);
		ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
		// the lane of the next key glows softly
		const nx = R.mode === 'demo' ? null : R.notes[R.idx], ng = nx && geo.get(nx.m);
		if (ng) { ctx.globalAlpha = 0.16; ctx.drawImage(fade[BLACK[nx.m % 12]], ng.x, 0, ng.w, ch); ctx.globalAlpha = 1; }
		for (const n of R.notes) {
			const g = geo.get(n.m);
			if (!g) continue;
			const yb = lineY - (n.t - R.s) * pps, yt = yb - Math.max(16, n.d * pps - 4);
			if (yb < -4 || yt > ch) continue;
			const b = BLACK[n.m % 12], x = g.x + (b ? 1 : 3), w = g.w - (b ? 2 : 6), hit = n.st === 1 || n.st === 3, miss = n.st === 2;
			ctx.globalAlpha = miss ? 0.4 : hit ? 0.55 : 1;
			ctx.fillStyle = miss ? '#f87171' : hit && R.mode !== 'demo' ? '#4ade80' : COL[b];
			rr(x, yt, w, yb - yt, 8); ctx.fill();
			if (!miss && !hit) {
				ctx.fillStyle = TOP[b]; rr(x + 3, yb - 6, w - 6, 3, 1.5); ctx.fill(); // the edge that meets the line
				if (n === nx) { ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; rr(x, yt, w, yb - yt, 8); ctx.stroke(); }
			}
			if (P.names !== 'off' && yb - yt > 24 && g.w > 18) { ctx.fillStyle = INK; font(Math.min(15, g.w * 0.42)); ctx.fillText(name(n.m), g.x + g.w / 2, yb - 17); }
		}
		ctx.globalAlpha = 1;
		for (const f of R.fx) {
			const k = 1 - f.life / 0.6, good = f.c !== '#fca5a5';
			ctx.fillStyle = f.c;
			if (good && !api.reducedMotion) {
				// light column + sparks from the key; everything comes from `life`, nothing is allocated
				const g = geo.get(f.m), h = Math.min(ch, 110) * (1 - k * 0.5);
				if (g) { ctx.globalAlpha = (1 - k) * 0.5; ctx.drawImage(fade[BLACK[f.m % 12]], g.x, ch - h, g.w, h); }
				ctx.globalAlpha = 1 - k;
				for (let i = 0; i < 6; i++) { const a = -0.35 - i * 0.49, d = 12 + 46 * k * (1 + (i % 3) * 0.25); ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * d, lineY + Math.sin(a) * d, 2.6 * (1 - k * 0.6), 0, 7); ctx.fill(); }
			}
			ctx.globalAlpha = Math.min(1, f.life * 3);
			font(16); ctx.lineWidth = 4; ctx.strokeStyle = '#0a1120'; ctx.lineJoin = 'round';
			const y = lineY - 34 - (api.reducedMotion ? 0 : k * 26), x = Math.max(34, Math.min(cw - 34, f.x));
			ctx.strokeText(f.txt, x, y); ctx.fillText(f.txt, x, y);
		}
		ctx.globalAlpha = 1;
		if (R.s < 0 && R.mode !== 'demo') {
			const y = Math.max(74, ch * 0.42);
			if (R.mode === 'rhythm') {
				ctx.fillStyle = 'rgba(10,17,32,.85)'; ctx.beginPath(); ctx.arc(cw / 2, y, 30, 0, 7); ctx.fill();
				ctx.lineWidth = 2; ctx.strokeStyle = COL[0]; ctx.stroke();
				ctx.fillStyle = '#ffd27a'; font(32); ctx.fillText(fa(Math.ceil(-R.s / R.spb)), cw / 2, y + 2);
			} else { ctx.fillStyle = '#e2e8f0'; font(15, 800); ctx.fillText('کلیدی که روشن است را بزن', cw / 2, y); }
		}
	};
	const draw = () => {
		if (!cw || !ch) { trails.length = 0; return; }
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);
		// faint lanes: one line at every «دو»
		ctx.fillStyle = 'rgba(255,255,255,.06)';
		geo.forEach((g, m) => { if (m % 12 === 0) ctx.fillRect(Math.round(g.x) - 1, 0, 1, ch); });
		if (L2) return drawSong(L2);
		// free play: light rises from the keys
		const now = performance.now(), sp = Math.max(120, ch / 1.6);
		for (const t of trails) {
			const yb = ch - (t.up ? ((now - t.up) / 1000) * sp : 0);
			if (yb < 0) { t.gone = true; continue; }
			const yt = Math.max(0, yb - Math.max(8, (((t.up || now) - t.born) / 1000) * sp)), b = BLACK[t.m % 12];
			ctx.globalAlpha = t.up ? 0.65 : 0.9;
			ctx.drawImage(fade[b], t.x + 3, yt, t.w - 6, yb - yt);
			ctx.fillStyle = TOP[b]; ctx.fillRect(t.x + 3, yb - 3, t.w - 6, 3);
		}
		ctx.globalAlpha = 1;
		if (trails.length) trails = trails.filter((t) => !t.gone);
		if (!trails.length && !held.size && ch > 60) {
			ctx.fillStyle = 'rgba(226,232,240,.6)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			font(15, 800);
			ctx.fillText(api.touch ? 'با چند انگشت آکورد بزن؛ انگشتت را روی کلیدها بکش' : 'با موس یا کیبورد بزن · Space پدال · جهت‌نماها اکتاو', cw / 2, ch / 2);
		}
	};
	const loop = (t) => {
		raf = 0;
		if (!started || paused) return;
		const dt = Math.min(0.05, (t - (lastT || t)) / 1000);
		lastT = t;
		if (L2) learnStep(dt);
		draw();
		if (L2 || trails.length || held.size) raf = requestAnimationFrame(loop);
	};
	const kick = () => { if (!raf && started && !paused) { lastT = performance.now(); raf = requestAnimationFrame(loop); } };

	/* ---------- UI clicks ---------- */
	L.on(root, 'click', (e) => {
		const b = e.target.closest('button');
		if (!b || !root.contains(b)) return;
		if (b.dataset.tab) {
			if (b.dataset.tab === tab && !L2) return;
			tab = b.dataset.tab; P.tab = tab; save();
			leaveSong(); if (bind.open && tab === 'learn') bind = { open: false, sel: null, msg: '' };
			kb.dataset.sig = ''; layout(); paintPanel(); paintNext(); paintTools(); kick();
		} else if (b.hasAttribute('data-ksize')) { const i = KSIZES.indexOf(ksOf(P.ksize)); P.ksize = KSIZES[(i + 1) % KSIZES.length][0]; save(); kb.dataset.sig = ''; layout(); paintTools(); }
		else if (b.hasAttribute('data-full')) { P.full = !root.classList.contains('is-full'); save(); setFull(P.full); }
		else if (b.hasAttribute('data-pedal')) { pedal = !pedal; setPedal(); }
		else if (b.hasAttribute('data-names')) { P.names = P.names === 'fa' ? 'en' : P.names === 'en' ? 'off' : 'fa'; save(); layout(); paintTools(); paintNext(); }
		else if (b.hasAttribute('data-vol')) { const i = VOLS.indexOf(P.vol); P.vol = VOLS[(i + 1) % VOLS.length]; save(); syn.setVol(P.vol); paintTools(); if (soundOn() && started) { const v = syn.on(60 + 7, 0.7); setTimeout(() => syn.off(v), 250); } }
		else if (b.hasAttribute('data-keys')) { if (tab !== 'free') { tab = 'free'; P.tab = tab; leaveSong(); paintTools(); } bind.open ? closeBind() : openBind(); }
		else if (b.hasAttribute('data-soundon')) turnSoundOn();
		else if (b.hasAttribute('data-soundskip')) { muteOff = true; paintTools(); }
		else if (b.hasAttribute('data-bdone')) closeBind();
		else if (b.hasAttribute('data-breset')) { P.map = null; save(); bind.msg = 'کلیدها به حالت پیش‌فرض برگشت.'; kb.dataset.sig = ''; layout(); paintPanel(); }
		else if (b.hasAttribute('data-blabels')) { P.labels = !P.labels; save(); kb.dataset.sig = ''; layout(); paintPanel(); }
		else if (b.hasAttribute('data-bclear')) {
			const map = { ...getMap() };
			Object.keys(map).forEach((c) => { if (mapBase() + map[c] === bind.sel) delete map[c]; });
			P.map = map; save(); bind.msg = 'کلیدهای این نت پاک شد.'; kb.dataset.sig = ''; layout(); paintPanel();
		} else if (b.dataset.lmode) { P.lmode = b.dataset.lmode; save(); paintPanel(); }
		else if (b.dataset.tempo) { P.tempo = +b.dataset.tempo; save(); paintPanel(); }
		else if (b.dataset.song) startSong(b.dataset.song);
		else if (b.hasAttribute('data-lexit')) { leaveSong(); kb.dataset.sig = ''; layout(); paintPanel(); paintNext(); }
	});

	// P.base = the octave saved by older versions
	pos = P.pos >= LOW && P.pos <= HIGH ? P.pos : wIdx(P.base >= 24 && P.base <= 84 ? P.base : stage.clientWidth >= 1000 ? 48 : 60);
	paintTools();
	paintPanel();
	layout();

	const inst = {
		orientation: 'landscape',
		start() {
			started = true; paused = false;
			L2 = null; releaseAll();
			if (soundOn()) syn.ensure(); // inside the «شروع» click → unlocks audio on iOS/Android
			api.setScore(0);
			setFull(P.full === undefined ? !!api.touch : !!P.full);
			played = 0;
			hudIdle();
			kb.dataset.sig = '';
			layout(); paintPanel(); paintNext(); paintTools();
			if (replay && tab === 'learn') startSong(replay); // «دوباره» = the same song again
			kick(); draw();
		},
		pause() { paused = true; save(); codeDown.clear(); ptr.clear(); if (spaceHeld) { spaceHeld = false; paintTools(); } releaseAll(); cancelAnimationFrame(raf); raf = 0; syn.suspend(); },
		resume() { paused = false; if (soundOn()) syn.ensure(); kick(); },
		destroy() { started = false; save(); if (frame) frame.classList.remove('pn-full'); cancelAnimationFrame(raf); ro.disconnect(); L.off(); syn.close(); root.remove(); },
	};
	// read-only QC hook
	inst._dbg = { syn, get tab() { return tab; }, get learn() { return L2; }, get base() { return lowC(); }, get pos() { return pos; }, get span() { return span; }, keys: visible, P, press: (m) => press('dbg', m), release: () => release('dbg') };
	stage.kmprDebug = inst;
	return inst;
}
