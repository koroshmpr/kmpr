/**
 * «ریتم کد» — 4-lane rhythm game on three original chiptunes. Code tokens fall onto the hit line in time with the
 * music; hit them with D F J K (or the arrows, or a tap on the lane). The player performs the melody: bass, drums and
 * arpeggio run by themselves, a melody note sounds only when it is hit. Long notes are held until their tail ends.
 *
 * Time: one song clock from performance.now(); input is judged by event.timeStamp, so the frame rate does not matter.
 * Audio is scheduled ~150 ms ahead against that clock: pause, restart and the sound button act at once.
 * Score: 300 / 120 per note × multiplier (×2 from combo 10, ×3 from 25) — a flawless run stays under the caps in
 * inc/games.php (max 300000, 3000 points per second).
 */
import { foley } from '../lib/foley.js';
import { CATALOG } from '../catalog.js';
import { createCanvas } from '../lib/canvas.js';
import { Particles } from '../lib/fx.js';
import { store } from '../lib/store.js';
import { fa, clamp, h, listeners, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['rhythm-code'].achievements;

const LANES = 4;
const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
const GLYPH = ['{', '(', ')', '}'];
const COL = ['#a78bfa', '#67e8f9', '#67e8f9', '#a78bfa'];
const PERFECT = 0.07;
const GOOD = 0.14;
const LEAD = 3.2; // count-in before every song (s)
const TAU = Math.PI * 2;

/* One character = one 8th note: scale degree (base 36), "." rest, "-" holds the note before it. 8 per bar.
 * bass = MIDI root per bar (loops), dbl = every n-th bar opens with a two-lane note, fall = seconds on screen. */
const SONGS = [
	{
		title: 'سلام دنیا', bpm: 100, root: 72, scale: [0, 2, 4, 5, 7, 9, 11], bass: [48, 43, 45, 41], minor: [0, 0, 1, 0], fall: 1.7, dbl: 0,
		mel: '0.2.4.2. 1.1.4... 5.4.2.0. 3.5.4--. 0.24.4.2 1.64.1.. 5.42.24. 3.5.7--. 7.7.4.2. 8.6.4... 5.54.2.0 3.2.1--. 0.24.7.4 6.54.1.. 5.42.0.2 7.4.7---',
	},
	{
		title: 'باگ نیمه‌شب', bpm: 116, root: 69, scale: [0, 2, 3, 5, 7, 8, 10], bass: [45, 41, 48, 43], minor: [1, 0, 0, 0], fall: 1.45, dbl: 0,
		mel: '0.2.4.2. 5.4.2... 2.4.6.4. 6.5.4--. 0.24.42. 5.54.2.0 24.6.4.2 1.3.4.3. 7.76.4.. 5.7.5.42 4.46.4.2 6-4-1--. 024.420. 57.54.2. 24.64.2. 6.5.41.. 0.24.79. 57.5.4.2 2.46.4.2 1.4.7---',
	},
	{
		title: 'دیپلوی جمعه', bpm: 128, root: 64, scale: [0, 2, 3, 5, 7, 8, 10], bass: [40, 48, 43, 38], minor: [1, 0, 0, 0], fall: 1.25, dbl: 2,
		mel: '0.04.4.2 5.54.2.. 4.46.4.2 3.2.1--. 0240.24. 5.75.42. 4.64.24. 6.543.1. 7.7.6.4. 5.4.2--- 4.6.8.6. 8.7.6--- 0247.420 57.54.2. 46.64.2. 34.3.1.. 7.976.4. 57.5.42. 4.68.64. 6.5.3.1. 02420.24 57542.4. 46864.2. 0.4.7---',
	},
];

/** Notes of a song: { t, len, lane, m } — lanes follow the melody's contour, so a chart is learnable. */
export function chart(song) {
	const step = 30 / song.bpm;
	const g = song.mel.replace(/ /g, '');
	const out = [];
	let lane = 1, prev = null, same = 0;
	for (let i = 0; i < g.length; i++) {
		if (g[i] === '.' || g[i] === '-') continue;
		const d = parseInt(g[i], 36);
		let n = 1;
		while (g[i + n] === '-') n++;
		if (prev !== null) {
			let v = Math.sign(d - prev) * (Math.abs(d - prev) > 3 ? 2 : 1);
			same = v ? 0 : same + 1;
			if (same > 1) { v = 1; same = 0; } // never three in a row on one lane
			if (lane + v < 0 || lane + v >= LANES) v = -v;
			lane = clamp(lane + v, 0, LANES - 1);
		}
		prev = d;
		const note = { t: i * step, len: n > 2 ? (n - 0.5) * step : 0, lane, m: song.root + song.scale[d % 7] + 12 * Math.floor(d / 7), dur: n * step, st: 0 };
		out.push(note);
		if (song.dbl && i % (8 * song.dbl) === 0) out.push({ ...note, len: 0, lane: LANES - 1 - lane, m: note.m - 12 });
	}
	return { notes: out, step, steps: g.length };
}

/* ---------- music ---------- */
function createSynth() {
	let ac = null, out = null, noise = null, fol = null;
	const ensure = () => {
		try {
			if (!ac) {
				ac = new (window.AudioContext || window.webkitAudioContext)();
				const comp = ac.createDynamicsCompressor();
				comp.connect(ac.destination);
				out = ac.createGain();
				out.connect(comp);
				noise = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate);
				const d = noise.getChannelData(0);
				for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
			}
			if (ac.state !== 'running') ac.resume().catch(() => {});
		} catch (e) {
			ac = null;
		}
		return ac;
	};
	const env = (t, v, d) => {
		const g = ac.createGain();
		g.gain.setValueAtTime(v, t);
		g.gain.exponentialRampToValueAtTime(0.0008, t + d);
		g.connect(out);
		return g;
	};
	const tone = (m, t, d, v, type, slide = 0) => {
		const o = ac.createOscillator(), g = env(t, v, d), f = 440 * Math.pow(2, (m - 69) / 12);
		o.type = type;
		o.frequency.setValueAtTime(f, t);
		if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
		o.connect(g);
		o.start(t);
		o.stop(t + d + 0.02);
		return g;
	};
	const hiss = (t, d, v, hz) => {
		const s = ac.createBufferSource(), f = ac.createBiquadFilter();
		s.buffer = noise;
		f.type = 'highpass';
		f.frequency.value = hz;
		s.connect(f).connect(env(t, v, d));
		s.start(t);
		s.stop(t + d);
	};
	return {
		ensure,
		get ready() { return !!ac && ac.state === 'running'; },
		get now() { return ac.currentTime; },
		/** Backing track for one 8th-note step of a song. */
		step(song, i, t, dt) {
			const bar = Math.floor(i / 8), k = i % 8, b = bar % song.bass.length, root = song.bass[b], lvl = SONGS.indexOf(song);
			if (k % 2 === 0 || lvl) tone(root + (k % 4 === 3 ? 12 : 0), t, dt * 1.5, 0.15, 'triangle');
			tone(root + 12 + [0, song.minor[b] ? 3 : 4, 7, 12][k % 4], t, dt * 0.9, 0.018, 'square');
			if (k % 4 === 0 || (lvl > 1 && k === 6)) tone(45, t, 0.14, 0.32, 'sine', 45);
			if (k % 4 === 2) hiss(t, 0.11, 0.09, 1600);
			else hiss(t, 0.035, 0.035, 7000);
		},
		tick: (t, hi) => (fol ||= foley(ac, ac.destination)).play('n_wood', { vol: 0.24, rate: hi ? 3 : 2, at: Math.max(0, t - ac.currentTime) }),
		/** Melody note played by the player; returns a stop function. */
		lead(m, d) {
			const t = ac.currentTime, a = tone(m, t, d + 0.1, 0.075, 'square'), b = tone(m + 0.06, t, d + 0.16, 0.11, 'triangle');
			return () => [a, b].forEach((g) => { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, 0.02); });
		},
		/** Silence everything already scheduled (≤150 ms) by swapping the output bus. */
		cut() {
			if (!ac) return;
			const old = out;
			out = ac.createGain();
			const comp = ac.createDynamicsCompressor();
			out.connect(comp).connect(ac.destination);
			old.disconnect();
		},
		suspend: () => ac && ac.state === 'running' && ac.suspend().catch(() => {}),
		close: () => ac && ac.close().catch(() => {}),
	};
}

/** Sign before the number even inside right-to-left text. */
const signed = (sign, n) => `\u2066${sign}${fa(n)}\u2069`;
let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const syn = createSynth();
	const fx = new Particles(api.reducedMotion ? 0 : 120);
	const soundOn = () => !!store.player.sound;
	const held = [null, null, null, null]; // long note being held per lane
	const beam = [0, 0, 0, 0];
	const ring = [0, 0, 0, 0];
	const eq = new Float32Array(14);
	const pointers = new Map();
	let s = null, raf = 0, last = 0, on = false, lay = null, bg = null, sprites = [];

	/* ---------- layout + cached art (CSS px) ---------- */
	const cv = createCanvas(stage, { vh: 600, onResize: () => { if (lay) { layout(); if (!on) draw(); } } });
	const { ctx, view } = cv;
	cv.canvas.setAttribute('aria-label', 'صحنه بازی ریتم کد: نت‌ها روی چهار خط پایین می‌آیند');

	const sheet = (w, hh, paint) => {
		const c = document.createElement('canvas');
		c.width = Math.ceil(w * view.dpr);
		c.height = Math.ceil(hh * view.dpr);
		const x = c.getContext('2d');
		x.scale(view.dpr, view.dpr);
		paint(x);
		return c;
	};
	function layout() {
		const W = view.w, H = view.h, short = H < 430;
		const lw = clamp((W - 20) / LANES, 44, short ? 104 : 112);
		const bw = lw * LANES, x0 = (W - bw) / 2;
		const hit = H - clamp(H * 0.15, 48, 116);
		const nh = clamp(lw * 0.36, 24, 34);
		const r = Math.min(lw * 0.36, (H - hit) - 8, 34);
		lay = { W, H, lw, bw, x0, hit, nh, r, short, top: 46, side: x0 > 150 };
		bg = sheet(W, H, (x) => {
			const g = x.createLinearGradient(0, 0, 0, H);
			g.addColorStop(0, '#0b1226');
			g.addColorStop(1, '#060a18');
			x.fillStyle = g;
			x.fillRect(0, 0, W, H);
			const b = x.createLinearGradient(0, 0, 0, H);
			b.addColorStop(0, 'rgba(30,41,75,.25)');
			b.addColorStop(1, 'rgba(49,46,110,.6)');
			x.fillStyle = b;
			x.fillRect(x0, 0, bw, H);
			x.fillStyle = 'rgba(148,163,184,.13)';
			for (let i = 0; i <= LANES; i++) x.fillRect(x0 + i * lw - 0.5, 0, 1, H);
			x.fillStyle = 'rgba(226,232,240,.5)';
			x.fillRect(x0, hit - 1, bw, 2);
			for (let i = 0; i < LANES; i++) {
				x.beginPath();
				x.arc(laneX(i), hit, r, 0, TAU);
				x.fillStyle = '#0d1530';
				x.fill();
				x.lineWidth = 2.5;
				x.strokeStyle = COL[i];
				x.stroke();
				x.fillStyle = '#e2e8f0';
				x.font = `700 ${Math.round(r * 0.72)}px ui-monospace, Menlo, Consolas, monospace`;
				x.textAlign = 'center';
				x.textBaseline = 'middle';
				x.fillText(api.touch ? GLYPH[i] : 'DFJK'[i], laneX(i), hit + 1);
			}
		});
		sprites = COL.map((c, i) => sheet(lw, nh + 16, (x) => {
			x.shadowColor = c;
			x.shadowBlur = 8 * view.dpr;
			x.fillStyle = c;
			x.beginPath();
			x.roundRect(6, 8, lw - 12, nh, nh / 2.6);
			x.fill();
			x.shadowBlur = 0;
			x.fillStyle = 'rgba(255,255,255,.32)';
			x.beginPath();
			x.roundRect(12, 11, lw - 24, 3, 1.5);
			x.fill();
			x.fillStyle = '#0b1226';
			x.font = `900 ${Math.round(nh * 0.72)}px ui-monospace, Menlo, Consolas, monospace`;
			x.textAlign = 'center';
			x.textBaseline = 'middle';
			x.fillText(GLYPH[i], lw / 2, 9 + nh / 2);
		}));
	}
	const laneX = (i) => lay.x0 + (i + 0.5) * lay.lw;

	/* ---------- song flow ---------- */
	const clock = (stamp) => (s.freeze > 0 ? s.at : (stamp || performance.now()) / 1000 - s.t0);
	const mult = () => (s.combo >= 25 ? 3 : s.combo >= 10 ? 2 : 1);
	const hud = () => {
		const m = mult();
		if (m !== s.hudM) api.hud({ extra: signed('×', m), extraLabel: 'ضریب' });
		s.hudM = m;
	};
	const load = (i) => {
		const song = SONGS[i];
		Object.assign(s, chart(song), { i, song, t0: performance.now() / 1000 + LEAD, at: -LEAD, sched: -8, hits: 0, seen: 0, err: 0, head: 0, freeze: 0 });
		s.len = s.steps * s.step;
		held.fill(null);
		api.hud({ level: i + 1, levelLabel: 'آهنگ' });
	};
	const say = (text, color, sub = '') => { s.label = text; s.labelC = color; s.labelSub = sub; s.labelT = 0.55; };
	const energy = (d) => {
		s.energy = clamp(s.energy + d, 0, 100);
		if (!s.energy && !s.end) finish('energy');
	};
	const breakCombo = () => { s.combo = 0; s.err++; hud(); };
	const finish = (why) => {
		s.end = why;
		s.endT = 1;
		if (why === 'energy') { syn.cut(); if (soundOn()) api.sfx('hurt'); }
	};

	const summary = () => {
		const total = s.allHit + s.allMiss + s.stray, acc = total ? Math.round((s.allHit / total) * 100) : 0;
		const head = s.end === 'win' ? 'هر سه آهنگ را تمام کردی!' : s.end === 'energy' ? `انرژی در آهنگ «${s.song.title}» تمام شد.` : `آهنگ «${s.song.title}» دقت ۶۰٪ می‌خواست.`;
		const bad = s.missLane.indexOf(Math.max(...s.missLane));
		let tip = 'برای رکورد بالاتر، ضریب ×۳ را با کمبوی ۲۵ نگه دار.';
		if (!s.allHit) tip = 'وقتی نت به دایره پایین رسید، همان خط را بزن.';
		else if (s.stray > total * 0.2) tip = 'ضربه‌های اضافه کمبو را می‌شکنند؛ فقط وقتی نت رسید بزن.';
		else if (s.early > s.allHit * 0.3 && s.early > s.late * 1.5) tip = 'بیشتر ضربه‌هایت کمی زود بود؛ یک لحظه صبر کن.';
		else if (s.late > s.allHit * 0.3 && s.late > s.early * 1.5) tip = 'بیشتر ضربه‌هایت کمی دیر بود؛ کمی زودتر بزن.';
		else if (s.missLane[bad] > 4) tip = `بیشترین خطا روی خط ${['اول', 'دوم', 'سوم', 'چهارم'][bad]} از چپ بود؛ حواست به آن باشد.`;
		else if (!soundOn()) tip = 'با صدای روشن، زدن ریتم خیلی راحت‌تر است.';
		return `${head} دقت ${fa(acc)}٪، بهترین کمبو ${fa(s.maxCombo)}. ${tip}`;
	};
	const songDone = () => {
		const acc = s.hits / s.notes.length;
		if (acc >= 0.9) api.unlock('acc90');
		if (!s.err) api.unlock('fc');
		if (acc < 0.6) return finish('acc');
		if (s.i === SONGS.length - 1) return finish('win');
		s.energy = Math.min(100, s.energy + 30);
		s.lastAcc = Math.round(acc * 100);
		if (soundOn()) api.sfx('level');
		load(s.i + 1);
	};

	/* ---------- judging ---------- */
	const add = (pts) => { s.score += pts * mult(); api.setScore(s.score); };
	const press = (lane, stamp) => {
		if (!on || !s || s.end || s.freeze > 0 || !api.running) return;
		const nowMs = performance.now();
		const t = clock(stamp && Math.abs(nowMs - stamp) < 250 ? stamp : nowMs);
		beam[lane] = 1;
		let n = null;
		for (let i = s.head; i < s.notes.length; i++) {
			const x = s.notes[i];
			if (x.t - t > GOOD) break;
			if (!x.st && x.lane === lane && t - x.t <= GOOD) { n = x; break; }
		}
		if (!n) {
			// a tap with nothing on the line: harmless before/after the song and right after a hit (finger bounce)
			if (t < s.notes[0].t - 0.4 || t > s.notes[s.notes.length - 1].t || t - s.lastHit[lane] < 0.12) return;
			s.stray++;
			breakCombo();
			say('نتی نبود', '#94a3b8');
			energy(-2);
			return;
		}
		const d = t - n.t, perfect = Math.abs(d) <= PERFECT;
		n.st = 1;
		s.lastHit[lane] = t;
		s.hits++;
		s.allHit++;
		s.combo++;
		s.maxCombo = Math.max(s.maxCombo, s.combo);
		if (!perfect) d < 0 ? s.early++ : s.late++;
		add(perfect ? 300 : 120);
		say(perfect ? 'عالی' : 'خوب', perfect ? '#fde68a' : '#a7f3d0', perfect ? signed('+', 300 * mult()) : d < 0 ? 'کمی زود' : 'کمی دیر');
		energy(perfect ? 3 : 2);
		ring[lane] = 1;
		for (let i = 0; i < eq.length; i++) eq[i] = Math.max(eq[i], 0.35 + 0.65 * Math.abs(Math.sin(n.m * 1.7 + i * 1.3)));
		fx.burst(laneX(lane), lay.hit, { n: perfect ? 10 : 5, color: COL[lane], speed: 190, life: 0.45, size: 4, gravity: 260, spread: 2.4, angle: -Math.PI / 2 });
		if (soundOn() && syn.ready) n.stop = syn.lead(n.m, n.len ? n.len : Math.min(0.32, n.dur));
		if (n.len) held[lane] = n;
		hud();
		if (s.combo >= 20) api.unlock('combo20');
		if (s.combo >= 50) api.unlock('combo50');
	};
	const release = (lane, stamp) => {
		const n = held[lane];
		if (!n || !s) return;
		held[lane] = null;
		if (n.t + n.len - clock(stamp) > 0.2) {
			n.st = 3;
			if (n.stop) n.stop();
			breakCombo();
			say('زود ول کردی', '#fda4af');
		} else tail(n);
	};
	const tail = (n) => {
		n.st = 2;
		add(150);
		ring[n.lane] = 1;
		say('نگه داشتی', '#fde68a', signed('+', 150 * mult()));
	};

	/* ---------- frame ---------- */
	const music = (t) => {
		if (!soundOn() || !syn.ready || s.end) return;
		const until = t + 0.15, base = syn.now;
		// steps −8…−1 are the count-in
		while (s.sched < s.steps && s.sched * s.step < until) {
			const at = s.sched * s.step - t;
			if (at > -0.03) {
				const when = base + Math.max(0, at);
				if (s.sched >= 0) syn.step(s.song, s.sched, when, s.step);
				else if (s.sched % 2 === 0) syn.tick(when, s.sched === -8);
			}
			s.sched++;
		}
	};
	const update = (dt) => {
		if (s.freeze > 0) {
			s.freeze -= dt;
			if (s.freeze <= 0) { s.freeze = 0; s.t0 = performance.now() / 1000 - s.at; }
		}
		const t = (s.at = clock());
		for (let i = 0; i < LANES; i++) {
			beam[i] = Math.max(0, beam[i] - dt * 6);
			ring[i] = Math.max(0, ring[i] - dt * 3.5);
			if (held[i]) {
				beam[i] = 0.8;
				if (t >= held[i].t + held[i].len) { tail(held[i]); held[i] = null; }
			}
		}
		const beat = Math.floor(t / (s.step * 2));
		if (beat !== s.beat) { s.beat = beat; s.pulse = 1; for (let i = 0; i < eq.length; i++) eq[i] = Math.max(eq[i], 0.2 + 0.4 * Math.abs(Math.sin(beat * 2.1 + i * 2.7))); }
		s.pulse = Math.max(0, s.pulse - dt * 3);
		for (let i = 0; i < eq.length; i++) eq[i] = Math.max(0.05, eq[i] - dt * 1.6);
		if (s.labelT > 0) s.labelT -= dt;
		fx.update(dt);
		if (s.end) {
			s.endT -= dt;
			if (s.endT <= 0) { on = false; api.over({ score: s.score, meta: { summary: summary() } }); }
			return;
		}
		music(t);
		for (let i = s.head; i < s.notes.length; i++) {
			const n = s.notes[i];
			if (n.t + GOOD >= t) break;
			if (!n.st) {
				n.st = 3;
				s.allMiss++;
				s.missLane[n.lane]++;
				breakCombo();
				say('از دست رفت', '#fda4af');
				energy(-6);
				if (s.end) return;
			}
			if (i === s.head && n.t + n.len + 0.6 < t) s.head++;
		}
		if (t > s.len + 0.7) songDone();
	};
	const tick = (now) => {
		if (!on) return;
		let dt = Math.max(0, (now - last) / 1000);
		last = now;
		// a long stall (busy phone) must not eat notes: the song waits (it still creeps on, so a very slow device never hangs)
		if (dt > 0.3 && !s.freeze) { s.t0 = performance.now() / 1000 - s.at - 0.1; dt = 0.1; }
		update(Math.min(dt, 0.1));
		draw();
		if (on) raf = requestAnimationFrame(tick);
	};

	/* ---------- drawing ---------- */
	const text = (str, x, y, size, color, weight = 900) => {
		ctx.font = `${weight} ${size}px ${FONT}`;
		ctx.fillStyle = color;
		ctx.fillText(str, x, y);
	};
	const drawNote = (n, y) => ctx.drawImage(sprites[n.lane], lay.x0 + n.lane * lay.lw, y - lay.nh / 2 - 8, lay.lw, lay.nh + 16);
	const draw = () => {
		if (!lay) return;
		const { W, H, lw, bw, x0, hit, nh, r, short, side } = lay, cx = W / 2;
		ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
		ctx.globalAlpha = 1;
		ctx.drawImage(bg, 0, 0, W, H);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		if (!s) {
			[[0, 0.2], [1, 0.36], [2, 0.5], [3, 0.64], [1, 0.76]].forEach(([lane, k]) => drawNote({ lane }, hit * k));
			return;
		}
		const t = s.at, fall = s.song.fall, v = (hit + nh) / fall, m = mult();

		// side equalizer (wide stages)
		if (side) {
			const n = eq.length, bwz = Math.min(18, (x0 - 40) / n - 5);
			ctx.fillStyle = COL[0];
			for (let i = 0; i < n; i++) {
				const hh = eq[i] * H * 0.34 * (1 - i / (n * 1.3)), off = 24 + i * (bwz + 5);
				ctx.globalAlpha = 0.34 * (1 - i / n);
				ctx.fillRect(x0 - off - bwz, H - hh, bwz, hh);
				ctx.fillRect(x0 + bw + off, H - hh, bwz, hh);
			}
			ctx.globalAlpha = 1;
		}
		// beat lines
		const bl = s.step * 2;
		for (let b = Math.max(0, Math.ceil((t - 0.2) / bl)); b * bl < Math.min(s.len, t + fall); b++) {
			ctx.fillStyle = b % 4 ? 'rgba(148,163,184,.1)' : 'rgba(148,163,184,.26)';
			ctx.fillRect(x0, hit - (b * bl - t) * v, bw, 1);
		}
		// board edge glows with the multiplier
		ctx.fillStyle = COL[0];
		ctx.globalAlpha = (m - 1) * 0.3 + 0.15 + s.pulse * 0.15;
		ctx.fillRect(x0 - 3, 0, 3, H);
		ctx.fillRect(x0 + bw, 0, 3, H);
		ctx.globalAlpha = 1;

		// combo sits behind the notes
		const mid = short ? hit * 0.42 : hit * 0.36;
		if (s.combo > 4 && t >= 0 && !s.end) {
			ctx.globalAlpha = 0.55;
			text(fa(s.combo), cx, mid, (short ? 44 : 64) * (1 + ring.reduce((a, b) => Math.max(a, b), 0) * 0.08), '#e2e8f0');
			text('کمبو', cx, mid + (short ? 32 : 46), 14, '#cbd5e1', 700);
			ctx.globalAlpha = 1;
		}
		// lane beams + receptors
		for (let i = 0; i < LANES; i++) {
			if (beam[i]) {
				ctx.globalAlpha = beam[i] * 0.2;
				ctx.fillStyle = COL[i];
				ctx.fillRect(x0 + i * lw + 1, hit * 0.35, lw - 2, H - hit * 0.35);
				ctx.globalAlpha = beam[i] * 0.55;
				ctx.beginPath();
				ctx.arc(laneX(i), hit, r, 0, TAU);
				ctx.fill();
			}
			if (ring[i]) {
				ctx.globalAlpha = ring[i];
				ctx.lineWidth = 3;
				ctx.strokeStyle = COL[i];
				ctx.beginPath();
				ctx.arc(laneX(i), hit, r + (1 - ring[i]) * (api.reducedMotion ? 4 : 22), 0, TAU);
				ctx.stroke();
			}
		}
		ctx.globalAlpha = 1;
		// notes
		for (let i = s.head; i < s.notes.length; i++) {
			const n = s.notes[i];
			if (n.t - t > fall) break;
			const y = hit - (n.t - t) * v;
			if (n.len && n.st !== 2) {
				const live = n.st === 1, y1 = live ? hit : y, y0 = Math.max(-10, hit - (n.t + n.len - t) * v);
				if (y1 > y0) {
					ctx.globalAlpha = n.st === 3 ? 0.15 : live ? 0.75 : 0.4;
					ctx.fillStyle = COL[n.lane];
					ctx.beginPath();
					ctx.roundRect(laneX(n.lane) - lw * 0.16, y0, lw * 0.32, y1 - y0, 6);
					ctx.fill();
				}
				ctx.globalAlpha = 1;
				if (live) drawNote(n, hit);
			}
			if (n.st === 0 || (n.st === 3 && y < H + nh)) {
				ctx.globalAlpha = n.st === 3 ? 0.25 : 1;
				drawNote(n, y);
				ctx.globalAlpha = 1;
			}
		}
		fx.draw(ctx);

		// header: song name, energy, progress
		ctx.fillStyle = 'rgba(7,11,26,.86)';
		ctx.fillRect(x0, 0, bw, lay.top - 6);
		const low = s.energy < 30;
		ctx.textAlign = 'right';
		text(s.song.title, x0 + bw - 10, 20, 14, '#e2e8f0', 700);
		ctx.textAlign = 'left';
		text('انرژی', x0 + 10, 20, 13, low ? '#fda4af' : '#cbd5e1', 700);
		const ex = x0 + 54, ew = Math.min(130, bw * 0.34);
		ctx.fillStyle = 'rgba(148,163,184,.22)';
		ctx.beginPath();
		ctx.roundRect(ex, 16, ew, 8, 4);
		ctx.fill();
		if (s.energy > 0) {
			ctx.fillStyle = low ? '#fb7185' : '#34d399';
			ctx.beginPath();
			ctx.roundRect(ex, 16, Math.max(8, (ew * s.energy) / 100), 8, 4);
			ctx.fill();
		}
		ctx.fillStyle = 'rgba(148,163,184,.2)';
		ctx.fillRect(x0, lay.top - 8, bw, 2);
		ctx.fillStyle = COL[0];
		const pw = bw * clamp(t / s.len, 0, 1);
		ctx.fillRect(x0 + bw - pw, lay.top - 8, pw, 2);

		ctx.textAlign = 'center';
		if (s.labelT > 0 && !s.end) {
			const y = hit - r - (short ? 34 : 58), k = Math.max(0, s.labelT - 0.45) * 10;
			ctx.globalAlpha = Math.min(1, s.labelT * 4);
			ctx.lineWidth = 5;
			ctx.lineJoin = 'round';
			ctx.strokeStyle = 'rgba(7,11,26,.85)';
			const size = 22 * (1 + (api.reducedMotion ? 0 : k * 0.18));
			ctx.font = `900 ${size}px ${FONT}`;
			ctx.strokeText(s.label, cx, y);
			text(s.label, cx, y, size, s.labelC);
			if (s.labelSub) { ctx.font = `700 14px ${FONT}`; ctx.strokeText(s.labelSub, cx, y + 23); text(s.labelSub, cx, y + 23, 14, '#e2e8f0', 700); }
			ctx.globalAlpha = 1;
		}
		if (s.end) card(s.end === 'win' ? 'همه آهنگ‌ها تمام شد!' : s.end === 'energy' ? 'انرژی تمام شد' : 'دقت به ۶۰٪ نرسید', '');
		else if (s.freeze > 0) {
			ctx.fillStyle = 'rgba(9,14,32,.85)';
			ctx.beginPath();
			ctx.arc(cx, lay.top + 38, 30, 0, TAU);
			ctx.fill();
			text(fa(Math.ceil(s.freeze / 0.5)), cx, lay.top + 40, 34, COL[0]);
		}
		else if (t < 0) {
			const n = Math.ceil(-t / (s.step * 2));
			card(s.i ? `آفرین! دقت ${fa(s.lastAcc)}٪` : `آهنگ اول: ${s.song.title}`, n <= 4 ? fa(n) : '', s.i ? `بعدی، سریع‌تر: ${s.song.title}` : 'نت که به دایره رسید، بزن');
		}
	};
	const card = (a, big, sub = '') => {
		const { W, hit, bw, short } = lay, w = Math.min(bw - 16, 300), hh = short ? 104 : 136, y = short ? 50 : hit * 0.3;
		ctx.fillStyle = 'rgba(9,14,32,.92)';
		ctx.strokeStyle = 'rgba(167,139,250,.45)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.roundRect((W - w) / 2, y, w, hh, 18);
		ctx.fill();
		ctx.stroke();
		const only = !big && !sub, dy = big || only ? 0 : hh / 2 - 39; // centre the two lines until the count shows
		text(a, W / 2, only ? y + hh / 2 : y + 26 + dy, 18, '#f1f5f9');
		if (sub) text(sub, W / 2, y + 52 + dy, 14, '#cbd5e1', 700);
		if (big) text(big, W / 2, y + hh - (short ? 26 : 38), short ? 28 : 40, COL[0]);
	};

	/* ---------- sound prompt (most visitors arrive muted) ---------- */
	const pill = h('<button type="button" class="game-btn game-btn--primary" hidden style="position:absolute;z-index:6;left:50%;transform:translateX(-50%);min-height:44px;white-space:nowrap"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg> روشن کردن صدا</button>');
	stage.appendChild(pill);
	const showPill = () => {
		const vis = on && !!s && !s.end && s.i === 0 && s.at < 0 && !soundOn();
		if (pill.hidden === vis) pill.hidden = !vis;
		// every time: entering fullscreen resizes the board during the count-in
		if (vis) pill.style.top = `${lay.short ? 162 : lay.hit * 0.3 + 150}px`;
	};
	L.on(pill, 'click', () => {
		store.set('sound', true);
		window.dispatchEvent(new CustomEvent('kmpr:sound', { detail: true }));
		window.dispatchEvent(new CustomEvent('kmpr:sound-changed'));
		stage.focus({ preventScroll: true });
		if (s && s.at < 0) load(s.i); // a fresh count-in, now with sound
	});
	const onSound = () => {
		if (!soundOn()) syn.cut();
		else if (on) syn.ensure();
		showPill();
	};
	L.on(window, 'kmpr:sound-changed', onSound);
	L.on(window, 'kmpr:sound', () => setTimeout(onSound, 0));

	/* ---------- input ---------- */
	L.on(window, 'keydown', (e) => {
		const i = KEYS[e.code];
		if (i === undefined || !api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		e.preventDefault();
		if (!e.repeat) press(i, e.timeStamp);
	});
	L.on(window, 'keyup', (e) => KEYS[e.code] !== undefined && release(KEYS[e.code], e.timeStamp));
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!api.running || (e.pointerType === 'mouse' && e.button)) return;
		// outside the board counts as the nearest outer lane (thumbs on a wide phone)
		const x = cv.toWorld(e.clientX, e.clientY).x * view.scale;
		const lane = clamp(Math.floor((x - lay.x0) / lay.lw), 0, LANES - 1);
		pointers.set(e.pointerId, lane);
		press(lane, e.timeStamp);
	});
	const up = (e) => {
		const lane = pointers.get(e.pointerId);
		if (lane === undefined) return;
		pointers.delete(e.pointerId);
		if (![...pointers.values()].includes(lane)) release(lane, e.timeStamp);
	};
	L.on(window, 'pointerup', up);
	L.on(window, 'pointercancel', up);

	layout();
	draw();
	loadFont().then(() => current === inst && !on && draw());

	const run = () => {
		cancelAnimationFrame(raf);
		on = true;
		last = performance.now();
		if (soundOn()) syn.ensure();
		raf = requestAnimationFrame(tick);
	};
	const halt = () => {
		on = false;
		cancelAnimationFrame(raf);
		pointers.clear();
		syn.cut();
		syn.suspend();
		pill.hidden = true;
	};
	const pillTimer = { id: 0 };
	const watchPill = () => {
		clearInterval(pillTimer.id);
		showPill();
		pillTimer.id = setInterval(() => { showPill(); if (pill.hidden) clearInterval(pillTimer.id); }, 200);
	};
	const inst = {
		start() {
			halt();
			fx.clear();
			beam.fill(0);
			ring.fill(0);
			s = { score: 0, combo: 0, maxCombo: 0, energy: 80, allHit: 0, allMiss: 0, stray: 0, early: 0, late: 0, missLane: [0, 0, 0, 0], lastHit: [-9, -9, -9, -9], labelT: 0, pulse: 0, end: '', endT: 0 };
			load(0);
			hud();
			run();
			watchPill();
		},
		pause() {
			clearInterval(pillTimer.id);
			// fingers leave the board while paused: a held note counts as finished
			if (on && s) held.forEach((n, i) => { if (n) { n.st = 2; held[i] = null; } });
			halt();
		},
		resume() {
			if (!s || (s.end && s.endT <= 0)) return;
			// 3-2-1 with the notes frozen in place; the count-in itself is long enough already
			s.freeze = 1.5;
			s.sched = Math.ceil(s.at / s.step);
			run();
			watchPill();
		},
		destroy() {
			clearInterval(pillTimer.id);
			halt();
			syn.close();
			L.off();
			pill.remove();
			cv.destroy();
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
			if (current === inst) current = null;
		},
		get s() { return s; },
		get lay() { return lay; },
		get on() { return on; },
		syn,
		SONGS,
	};
	stage.kmprDebug = inst; // test hook (tools/game-qc)
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
