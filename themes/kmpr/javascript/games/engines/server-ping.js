/**
 * «پینگ سرور» — one-thumb timing game.
 * A data packet orbits the server ring; tap anywhere while it is inside the open (green) port.
 * Each ping flips the packet's direction, speeds it up a little and opens a new, narrower port.
 * A tap outside the port, or a packet that slips past it, costs a connection (one spare at the start,
 * golden ports refill it, two at most); without a spare the run ends.
 * Perfect (centre) hits build a multiplier; from level 4 the ports drift.
 *
 * Everything is drawn in "design units": origin = ring centre, ring radius = 150. layout() picks the scale from
 * the stage size, so text and ring stay the same size on phones, landscape and desktop.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { rand, clamp, listeners, fa, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['server-ping'].achievements;

const TAU = Math.PI * 2;
const R = 150;
const EDGE = 164; // ring + half of the packet
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const BG = '#070d1c';
const GREEN = '#34d399';
const GOLD = '#fbbf24';
const RED = '#fb7185';
const SKY = '#7dd3fc';
const INK = '#f1f5f9';
const MUTED = '#a3b1c6';
const PER_LEVEL = 10;
const MAX_SPARE = 2;
const GRACE = 0.01; // seconds of forgiveness on both edges of a port
const BEST_KEY = 'kmpr_sping_best';
const CODES = ['HTTP/1.0', 'HTTP/1.1', 'HTTP/2', 'HTTP/3', 'WebSocket', 'gRPC', 'QUIC', 'Edge', 'CDN', 'Quantum'];
const PORTS = [':80', ':443', ':22', ':3000', ':8080', ':5432', ':6379', ':9000'];
const HEART = 'M0 4.6C-6.4.6-5.4-4.4-2.6-4.4-1.2-4.4-.4-3.6 0-2.7.4-3.6 1.2-4.4 2.6-4.4 5.4-4.4 6.4.6 0 4.6Z';

/** Keep «+۲۰» / «×۳» in reading order inside right-to-left text. */
const ltr = (t) => `\u2066${t}\u2069`;
/** Signed angle a→b in (-π, π]. */
const diff = (a, b) => {
	let d = (b - a) % TAU;
	if (d > Math.PI) d -= TAU;
	if (d <= -Math.PI) d += TAU;
	return d;
};
/* Difficulty: a quick climb that flattens near ping 60, then a slow, endless one. */
const speedAt = (h) => Math.min(5.4, 1.7 + 3 * (1 - Math.exp(-h / 36)) + Math.max(0, h - 60) * 0.01);
const halfAt = (h) => Math.max(0.12, 0.15 + 0.29 * Math.exp(-h / 26) - Math.max(0, h - 60) * 0.0005);

const readBest = () => {
	try {
		return Number(localStorage.getItem(BEST_KEY)) || 0;
	} catch (e) {
		return 0;
	}
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = !!api.reducedMotion;
	const fx = new Particles(calm ? 60 : 220);
	const shake = new Shake(!calm);
	const texts = new FloatTexts();
	const heart = new Path2D(HEART);
	const back = document.createElement('canvas'); // static layer: background, ring, server case
	const g = { k: 1, cx: 0, cy: 0, hw: 200, hh: 200, px: 0, py: 0, pw: 200 };
	let s = null;
	let loop = null;
	let gone = false;
	let best = readBest();

	const cv = createCanvas(stage, {
		vh: 600,
		onResize: () => {
			if (!loop) return; // first call comes before the engine is ready
			layout();
			if (!loop.running) draw();
		},
	});
	const { ctx, view } = cv;
	cv.canvas.setAttribute('aria-label', 'صحنه بازی پینگ سرور');
	cv.canvas.classList.add('sp-canvas');

	/* ---------- run state ---------- */
	const newRun = () => ({
		a: -Math.PI / 2,
		dir: 1,
		w: speedAt(0), // rad/s
		run: 0, // angle travelled since the last flip (trail length)
		port: null,
		hits: 0,
		perfects: 0,
		combo: 0,
		bestCombo: 0,
		score: 0,
		level: 1,
		golden: 0,
		dry: 0, // ports since the last golden one
		spare: 1,
		dead: false,
		deadT: 0,
		done: false,
		why: '',
		off: 0, // how early the last bad tap was (ms)
		t: 0,
		lock: 0.15, // taps ignored for this long (the click that started the run, double taps)
		hold: 0, // packet waits (after a lost connection / resume)
		pulse: 0,
		pulseCol: GREEN,
		rip: 0,
		started: false,
		record: false,
		msg: null,
	});
	const mult = () => Math.min(5, 1 + Math.floor(s.combo / 3));

	const openPort = () => {
		const n = s.hits;
		const hw = halfAt(n);
		const drift = s.level >= 4 ? rand(0.2, 0.2 + Math.min(0.6, (s.level - 3) * 0.1)) * (Math.random() < 0.5 ? -1 : 1) : 0;
		// Never closer than a human can react to, never so far that it wraps behind the packet.
		const near = Math.max(1.15, hw + s.w * 0.32 + Math.abs(drift) * 0.3);
		const golden = n >= 6 && (s.dry >= 13 || Math.random() < 0.12);
		s.dry = golden ? 0 : s.dry + 1;
		s.port = { c: s.a + s.dir * rand(near, Math.max(near + 0.3, 2.5)), hw, golden, drift, born: s.t };
	};

	const setHud = () => {
		api.hud({ level: s.level, levelLabel: 'مرحله', extra: ltr(`×${fa(mult())}`), extraLabel: 'ضریب' });
		api.setScore(s.score);
	};

	/** Short message in the panel next to the ring (never over the play area). */
	const say = (title, sub = '', col = INK, t = 1.9) => {
		s.msg = { title, sub, col, t };
	};

	const buzz = (p) => {
		try {
			if (api.touch && navigator.vibrate) navigator.vibrate(p);
		} catch (e) {
			/* not allowed */
		}
	};
	const float = (text, col, size) => {
		const lim = Math.max(20, g.hw - 58);
		texts.add(clamp(Math.cos(s.a) * 112, -lim, lim), Math.sin(s.a) * 112, text, col, size);
	};
	const perfectHalf = (p) => Math.max(p.hw * 0.34, s.w * 0.022);

	const hit = (d) => {
		const p = s.port;
		const perfect = d <= perfectHalf(p);
		s.hits++;
		if (perfect) {
			s.combo++;
			s.perfects++;
			s.bestCombo = Math.max(s.bestCombo, s.combo);
		} else s.combo = 0;
		let pts = (perfect ? 20 : 10) * mult();
		if (p.golden) {
			pts += 50;
			s.golden++;
			if (s.spare < MAX_SPARE) {
				s.spare++;
				say('یک اتصال پشتیبان گرفتی', 'یک اشتباه را جبران می‌کند', GOLD);
			}
			api.unlock('golden');
		}
		s.score += pts;
		const col = p.golden ? GOLD : perfect ? '#d1fae5' : GREEN;
		fx.burst(Math.cos(s.a) * R, Math.sin(s.a) * R, { n: calm ? 5 : perfect ? 18 : 9, color: col, speed: perfect ? 190 : 130, life: 0.5, size: 3.5 });
		float(`${p.golden ? 'قهوه ' : perfect ? 'دقیق ' : ''}${ltr('+' + fa(pts))}`, col, perfect || p.golden ? 19 : 17);
		// The ping climbs in pitch with the perfect streak.
		if (p.golden) api.sfx('coin');
		else {
			const f = perfect ? 660 * Math.pow(2, Math.min(12, s.combo) / 12) : 520;
			api.sfx(perfect ? [['sine', f, f, 0.14, 0.1], ['sine', f * 2, f * 2, 0.1, 0.04, 0.03]] : [['sine', f, f, 0.1, 0.09]]);
		}
		buzz(perfect ? 14 : 8);
		s.pulse = 1;
		s.pulseCol = col;
		s.rip = perfect || p.golden ? 1 : 0.6;
		s.dir *= -1;
		s.run = 0;
		s.lock = 0.11;
		s.w = speedAt(s.hits);
		if (s.hits === 1) api.unlock('first');
		if (s.combo >= 5) api.unlock('combo5');
		if (s.hits >= 50) api.unlock('p50');
		if (s.hits >= 100) api.unlock('p100');
		if (s.score >= 2000) api.unlock('s2k');
		if (s.hits % PER_LEVEL === 0) {
			s.level++;
			api.sfx('level');
			say(`مرحله ${fa(s.level)}`, s.level === 4 ? 'از حالا پورت‌ها حرکت می‌کنند' : 'سریع‌تر، با پورت‌های تنگ‌تر');
		} else if (best > 0 && s.hits > best && !s.record) {
			s.record = true;
			say('از رکورد پینگت رد شدی', 'از اینجا به بعد همه‌اش تازه است', GREEN);
		}
		openPort();
		setHud();
		api.save && api.save();
	};

	const fail = (why, off = 0) => {
		s.why = why;
		s.off = off;
		s.combo = 0;
		s.pulse = 1;
		s.pulseCol = RED;
		s.rip = 0;
		fx.burst(Math.cos(s.a) * R, Math.sin(s.a) * R, { n: calm ? 8 : 24, color: RED, speed: 220, life: 0.7, size: 4 });
		float(why === 'late' ? 'رد شد' : 'زود بود', RED, 19);
		shake.add(s.spare ? 5 : 9, 0.3);
		buzz([30, 40, 30]);
		if (s.spare > 0) {
			s.spare--;
			s.hold = 1.1;
			s.run = 0;
			api.sfx('hurt');
			say('اتصال پشتیبان وصل شد', s.spare ? 'یکی دیگر هم داری' : 'اشتباه بعدی یعنی قطعی', RED, 2.2);
			openPort();
			setHud();
			return;
		}
		s.dead = true;
		s.deadT = 0;
		api.sfx('boom');
		setHud();
	};

	const summary = () => {
		if (!s.hits) return 'هنوز پینگی نرسید. صبر کن بسته وارد نوار سبز شود، بعد بزن.';
		const out = [`${fa(s.hits)} پینگ رساندی و به مرحله ${fa(s.level)} رسیدی.`];
		if (s.bestCombo >= 2) out.push(`بهترین لحظه: ${fa(s.bestCombo)} ضربه دقیق پشت‌سرهم.`);
		else if (s.golden) out.push(`${fa(s.golden)} پورت قهوه هم گرفتی.`);
		if (s.why === 'late') out.push('آخری از پورت رد شد؛ دفعه بعد کمی زودتر بزن.');
		else if (s.off && s.off <= 120) out.push(`آخری فقط ${fa(s.off)} هزارم ثانیه زود بود!`);
		else if (s.perfects < s.hits * 0.35) out.push('وسط روشن پورت را بزن تا ضریب امتیاز تا ۵ برابر برود.');
		else out.push('آخری را زود زدی؛ بگذار بسته وارد سبز شود.');
		return out.join(' ');
	};

	const finish = () => {
		if (s.hits > best) {
			best = s.hits;
			try {
				localStorage.setItem(BEST_KEY, String(best));
			} catch (e) {
				/* storage blocked: the run still ends normally */
			}
		}
		api.over({ score: s.score, meta: { hits: s.hits, level: s.level, result: s.hits > 0 ? 'win' : 'loss', summary: summary() } });
	};

	const tap = () => {
		if (!s || !api.running || s.dead || s.hold > 0) return;
		if (!s.started) {
			if (s.lock > 0) return;
			s.started = true;
			api.sfx('click');
			return;
		}
		const d = diff(s.a, s.port.c) * s.dir; // > 0 = port still ahead
		const reach = s.port.hw + s.w * GRACE;
		if (Math.abs(d) <= reach) hit(Math.abs(d));
		else if (s.lock <= 0) fail('early', Math.max(1, Math.round(((d - reach) / Math.max(0.5, s.w - s.port.drift * s.dir)) * 1000)));
	};

	const update = (dt) => {
		s.t += dt;
		s.lock = Math.max(0, s.lock - dt);
		s.pulse = Math.max(0, s.pulse - dt * 3);
		s.rip = Math.max(0, s.rip - dt * 1.6);
		if (s.msg && (s.msg.t -= dt) <= 0) s.msg = null;
		fx.update(dt);
		texts.update(dt);
		shake.update(dt);
		if (s.dead) {
			s.deadT += dt;
			if (s.deadT > 0.9 && !s.done) {
				s.done = true;
				finish();
			}
			return;
		}
		if (!s.started) return;
		if (s.hold > 0) {
			s.hold -= dt;
			return;
		}
		s.a = (s.a + s.dir * s.w * dt) % TAU;
		s.run += s.w * dt;
		s.port.c += s.port.drift * dt;
		const d = diff(s.a, s.port.c) * s.dir;
		if (d < -(s.port.hw + s.w * GRACE) && d > -Math.PI / 2) fail('late');
	};

	/* ---------- drawing ---------- */
	const rr = (c, x, y, w, h, r) => {
		c.beginPath();
		if (c.roundRect) c.roundRect(x, y, w, h, r);
		else c.rect(x, y, w, h);
	};
	const text = (t, x, y, font, col, dir = 'rtl', align = 'center') => {
		ctx.font = font;
		ctx.fillStyle = col;
		ctx.direction = dir;
		ctx.textAlign = align;
		ctx.textBaseline = 'middle';
		ctx.fillText(t, x, y);
	};
	const arc = (from, to, width, col) => {
		ctx.lineWidth = width;
		ctx.strokeStyle = col;
		ctx.beginPath();
		ctx.arc(0, 0, R, Math.min(from, to), Math.max(from, to));
		ctx.stroke();
	};

	/** Scale + panel place for this stage size, and the cached static layer. */
	const layout = () => {
		const { w, h } = view;
		if (!w) return;
		const fit = (foot) => Math.min(1.67, (w - 16) / 2 / EDGE, (h - 16 - foot) / 2 / EDGE);
		g.k = fit(0);
		const side = w / 2 / g.k - EDGE - 24;
		const under = side < 140; // no room beside the ring: keep a strip under it
		if (under) g.k = fit(96);
		g.cx = w / 2;
		g.cy = h / 2 - (under ? 40 : 0);
		g.hw = w / 2 / g.k;
		g.hh = h / 2 / g.k;
		g.pw = under ? g.hw * 2 - 32 : Math.min(230, side);
		g.px = under ? 0 : EDGE + 16 + g.pw / 2;
		g.py = under ? EDGE + Math.min(58, ((h - g.cy) / g.k - EDGE) / 2) : 0;

		const c = back.getContext('2d', { alpha: false });
		back.width = cv.canvas.width;
		back.height = cv.canvas.height;
		c.fillStyle = BG;
		c.fillRect(0, 0, back.width, back.height);
		const k = g.k * view.dpr;
		c.setTransform(k, 0, 0, k, g.cx * view.dpr, g.cy * view.dpr);
		const far = Math.hypot(g.hw, g.hh + 60);
		const glow = c.createRadialGradient(0, 0, 20, 0, 0, Math.min(far, 420));
		glow.addColorStop(0, '#14244a');
		glow.addColorStop(1, BG);
		c.fillStyle = glow;
		c.fillRect(-g.hw, -g.hh - 60, g.hw * 2, g.hh * 2 + 120);
		c.strokeStyle = 'rgba(148,184,255,0.055)';
		c.lineWidth = 1;
		for (let r = R + 56; r < far; r += 56) {
			c.beginPath();
			c.arc(0, 0, r, 0, TAU);
			c.stroke();
		}
		// ring: cable + dial marks
		c.beginPath();
		c.arc(0, 0, R, 0, TAU);
		c.strokeStyle = '#2a3c60';
		c.lineWidth = 22;
		c.stroke();
		c.strokeStyle = '#131f3a';
		c.lineWidth = 19;
		c.stroke();
		c.strokeStyle = 'rgba(163,177,198,0.28)';
		c.lineWidth = 1.5;
		c.beginPath();
		for (let i = 0; i < 60; i++) {
			const a = (i / 60) * TAU;
			const l = i % 5 ? 2 : 4.5;
			c.moveTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l));
			c.lineTo(Math.cos(a) * (R + l), Math.sin(a) * (R + l));
		}
		c.stroke();
		// server case: status bar, screen, progress lights
		rr(c, -64, -57, 128, 114, 16);
		c.fillStyle = '#1b2a4a';
		c.fill();
		c.strokeStyle = '#334a75';
		c.lineWidth = 1.5;
		c.stroke();
		rr(c, -56, -31, 112, 60, 10);
		c.fillStyle = '#0a1226';
		c.fill();
	};

	const drawServer = () => {
		const col = s.dead ? RED : s.pulseCol;
		if (s.pulse > 0) {
			ctx.globalAlpha = s.pulse;
			ctx.strokeStyle = col;
			ctx.lineWidth = 3;
			rr(ctx, -64, -57, 128, 114, 16);
			ctx.stroke();
			ctx.globalAlpha = 1;
		}
		text(CODES[Math.min(CODES.length - 1, s.level - 1)], -54, -43.5, `700 12.5px ${MONO}`, '#c3d0e6', 'ltr', 'left');
		for (let i = 0; i < MAX_SPARE; i++) {
			ctx.save();
			ctx.translate(51 - i * 15, -43.5);
			ctx.scale(1.15, 1.15);
			ctx.fillStyle = i < s.spare ? RED : '#3a4d74';
			ctx.fill(heart);
			ctx.restore();
		}
		const wait = s.hold > 0 && s.started;
		const size = 44 * (calm ? 1 : 1 + s.pulse * 0.1);
		text(wait ? fa(Math.ceil(s.hold / 0.4)) : fa(s.hits), 0, 3, `900 ${size.toFixed(1)}px ${FONT}`, s.dead ? RED : wait ? SKY : INK);
		// one light per ping until the next level
		const lit = s.hits % PER_LEVEL;
		for (let i = 0; i < PER_LEVEL; i++) {
			ctx.fillStyle = s.dead ? '#5b2b3f' : i < lit ? GREEN : '#33476e';
			ctx.fillRect(-55 + i * 11.2, 39, 8.4, 6);
		}
	};

	const drawPort = () => {
		const p = s.port;
		const col = p.golden ? GOLD : GREEN;
		const grow = calm ? 1 : Math.min(1, (s.t - p.born) * 7);
		const d = diff(s.a, p.c) * s.dir;
		const inside = !s.dead && Math.abs(d) <= p.hw;
		// faint route from the packet to the port: shows at a glance which way it is heading
		if (!s.dead && d > p.hw) {
			ctx.globalAlpha = 0.3;
			arc(s.a, s.a + s.dir * (d - p.hw), 3, col);
			ctx.globalAlpha = 1;
		}
		// Round caps stick out by half the width: pull the ends in so what you see is what counts.
		const cap = (n) => n / 2 / R;
		const hw = Math.max(0.01, (p.hw - cap(16)) * grow);
		ctx.lineCap = 'round';
		if (inside) {
			ctx.globalAlpha = 0.35;
			arc(p.c - hw, p.c + hw, 28, col);
			ctx.globalAlpha = 1;
		}
		arc(p.c - hw, p.c + hw, 16, col);
		const ph = Math.max(0.004, (perfectHalf(p) - cap(6)) * grow);
		arc(p.c - ph, p.c + ph, 6, '#ffffff');
		ctx.lineCap = 'butt';
		const x = Math.cos(p.c) * 116;
		const y = Math.sin(p.c) * 116;
		if (!p.golden) return text(PORTS[s.hits % PORTS.length], x, y, `700 13px ${MONO}`, col, 'ltr');
		// coffee cup
		ctx.strokeStyle = ctx.fillStyle = GOLD;
		ctx.lineWidth = 2;
		rr(ctx, x - 9, y - 4, 14, 12, [1, 1, 5, 5]);
		ctx.fill();
		ctx.beginPath();
		ctx.arc(x + 6, y + 1, 3.6, -1.4, 1.4);
		ctx.moveTo(x - 5, y - 7);
		ctx.lineTo(x - 5, y - 11);
		ctx.moveTo(x + 1, y - 7);
		ctx.lineTo(x + 1, y - 11);
		ctx.stroke();
	};

	const drawPacket = () => {
		const len = Math.min(s.run, s.w * 0.2);
		ctx.globalAlpha = 0.11; // overlapping arcs add up to a soft tail
		for (let i = 1; i <= 8 && len > 0.02; i++) arc(s.a, s.a - (s.dir * len * i) / 8, 15 - i * 1.4, SKY);
		ctx.save();
		ctx.translate(Math.cos(s.a) * R, Math.sin(s.a) * R);
		ctx.globalAlpha = 0.2;
		ctx.fillStyle = SKY;
		ctx.beginPath();
		ctx.arc(0, 0, 21, 0, TAU);
		ctx.fill();
		ctx.globalAlpha = 1;
		if (s.hold > 0) {
			ctx.strokeStyle = SKY;
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, s.hold / 1.1));
			ctx.stroke();
		}
		ctx.rotate(s.a + Math.PI / 2);
		ctx.fillStyle = s.dead ? RED : INK;
		rr(ctx, -13, -10, 26, 20, 5);
		ctx.fill();
		ctx.strokeStyle = '#16305e';
		ctx.lineWidth = 2;
		ctx.lineJoin = 'round';
		ctx.beginPath();
		ctx.moveTo(-9, -6);
		ctx.lineTo(0, 2);
		ctx.lineTo(9, -6);
		ctx.stroke();
		ctx.restore();
	};

	const drawPanel = () => {
		let m = s.msg;
		if (!s.started) m = api.running ? HINT_START : null;
		else if (!m && s.hits < 2 && !s.dead) m = HINT_PLAY;
		if (!m) {
			if (best > 0 && s.started && !s.dead && !s.record) text(`رکورد تو: ${fa(best)} پینگ`, g.px, g.py, `700 14px ${FONT}`, MUTED);
			return;
		}
		ctx.globalAlpha = m.t === undefined ? 1 : Math.min(1, m.t * 4);
		text(m.title, g.px, g.py - (m.sub ? 13 : 0), `900 18px ${FONT}`, m.col);
		if (m.sub) text(m.sub, g.px, g.py + 14, `700 14px ${FONT}`, MUTED);
		ctx.globalAlpha = 1;
	};
	const HINT_START = { title: 'بزن تا بسته راه بیفتد', sub: api.touch ? 'هر جای صفحه' : 'کلیک یا کلید Space', col: INK };
	const HINT_PLAY = { title: 'روی نوار سبز بزن', sub: 'وسط روشنش امتیاز بیشتر دارد', col: GREEN };

	const draw = () => {
		if (gone || !s || !view.w) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		if (shake.t) {
			ctx.fillStyle = BG;
			ctx.fillRect(0, 0, back.width, back.height);
			ctx.scale(view.dpr, view.dpr);
			shake.apply(ctx);
			ctx.drawImage(back, 0, 0, view.w, view.h);
		} else {
			ctx.drawImage(back, 0, 0);
			ctx.scale(view.dpr, view.dpr);
		}
		ctx.translate(g.cx, g.cy);
		ctx.scale(g.k, g.k);
		if (s.rip > 0 && !calm) {
			ctx.globalAlpha = s.rip * 0.4;
			ctx.strokeStyle = s.pulseCol;
			ctx.lineWidth = 2 + s.rip * 3;
			ctx.beginPath();
			ctx.arc(0, 0, R + 14 + (1 - s.rip) * 110, 0, TAU);
			ctx.stroke();
			ctx.globalAlpha = 1;
		}
		drawServer();
		drawPort();
		drawPacket();
		fx.draw(ctx);
		ctx.direction = 'rtl';
		texts.draw(ctx);
		drawPanel();
	};

	loop = createLoop((dt) => {
		update(dt);
		draw();
	});

	/* ---------- input ---------- */
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (e.button > 0) return;
		e.preventDefault();
		tap();
	});
	L.on(cv.canvas, 'contextmenu', (e) => e.preventDefault());
	let tabbed = false; // focus was moved with Tab, not by a click
	L.on(window, 'pointerdown', () => (tabbed = false), true);
	L.on(window, 'keydown', (e) => {
		if (e.key === 'Tab') tabbed = true;
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
		const el = e.target;
		if (el.closest && el.closest('input, textarea, dialog')) return;
		// A toolbar button reached with Tab keeps its own Space / Enter; one that was only clicked does not steal the ping.
		if ((e.key === ' ' || e.key === 'Enter') && tabbed && el.closest && el.closest('button, a')) return;
		e.preventDefault();
		if (!e.repeat) tap();
	});

	s = newRun();
	openPort();
	layout();
	draw();
	loadFont().then(() => !loop.running && draw());

	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		/** test hook: signed angular distance packet → port centre and the half width */
		_probe() {
			return { d: diff(s.a, s.port.c) * s.dir, hw: s.port.hw, started: s.started, dead: s.dead, hold: s.hold };
		},
		serialize() {
			if (s.dead || (!s.started && !s.hits)) return null;
			return { hits: s.hits, score: s.score, level: s.level, combo: s.combo, perfects: s.perfects, bestCombo: s.bestCombo, golden: s.golden, spare: s.spare };
		},
		restore(d) {
			if (!d || !(d.hits >= 0)) return;
			s = newRun();
			for (const k of ['hits', 'score', 'combo', 'perfects', 'bestCombo', 'golden']) s[k] = Math.max(0, Math.floor(Number(d[k]) || 0));
			s.level = 1 + Math.floor(s.hits / PER_LEVEL);
			s.spare = clamp(Math.floor(Number(d.spare) || 0), 0, MAX_SPARE);
			s.w = speedAt(s.hits);
			s.record = best > 0 && s.hits > best;
			s.started = true; // goes on after the resume countdown
			openPort();
			setHud();
			draw();
		},
		start() {
			s = newRun();
			best = readBest();
			fx.clear();
			texts.list.length = 0;
			shake.t = 0;
			openPort();
			setHud();
			loop.start();
		},
		pause() {
			loop.stop();
			draw();
		},
		resume() {
			if (s.started && !s.dead) s.hold = 1.1; // short countdown: never drop the player straight into a fast packet
			loop.start();
		},
		destroy() {
			gone = true;
			loop.stop();
			L.off();
			cv.destroy();
			back.width = back.height = 0;
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
			if (current === inst) current = null;
		},
	};
	stage.kmprDebug = inst; // QC hook (tools/game-qc/new-games)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
}
