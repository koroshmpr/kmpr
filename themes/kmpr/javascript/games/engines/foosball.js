/**
 * «فوتبال دستی» — table football vs the bot (3 levels) or two players on one device.
 * One control slides all rods of a side, one action (tap / flick forward / click / key) kicks. First to N goals.
 *
 * World = table space 300×500, player 1 (red) defends y = H, player 2 / the bot y = 0. Wide stages show the same
 * table turned 90° (player 1 on the right), so only sx()/sy() and toTable() know about the orientation.
 * A side's men stop a ball coming at them and push it on (a clean shot can graze past the edge of a standing man); while the rod swings they shoot. A ball that comes from
 * behind passes under them (the rod lifts by itself) unless the player kicks it on.
 * All speeds are units per second; the ball moves in sub-steps, so 60 and 120 Hz screens play the same.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { createCanvas } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { fa, listeners, clamp, loadFont, FONT } from '../lib/util.js';

export const achievements = CATALOG.foosball.achievements;
const W = 300, H = 500, GOAL = 100, BR = 7, HW = 12, HD = 5;
const SIDE = 12, END = 20, GRIP = 16; // side rail, end rail (with the goal slot), room for the handles
const CX = W / 2, G0 = CX - GOAL / 2, G1 = CX + GOAL / 2;
const TRAVEL = 46, ROD_V = 1100, KEY_V = 340;
const SWING = 0.16, REST = 0.3; // strike time, time until the next kick
const SHOT = 540, CLEAN = 720;
const COL = ['#ff6b5e', '#3ba7ff'], NAME = ['قرمز', 'آبی'];
// t = how far the rod can slide before a man touches the side wall
const RODS = [
	{ seat: 1, y: 34, men: [0], t: 46 },
	{ seat: 0, y: 118, men: [-92, 0, 92], t: 46 },
	{ seat: 1, y: 206, men: [-108, -36, 36, 108], t: 30 },
	{ seat: 0, y: 294, men: [-108, -36, 36, 108], t: 30 },
	{ seat: 1, y: 382, men: [-92, 0, 92], t: 46 },
	{ seat: 0, y: 466, men: [0], t: 46 },
];
const LEVELS = [
	{ id: 'easy', label: 'آسان', hint: 'کند و کم‌دقت؛ برای گرم کردن' },
	{ id: 'medium', label: 'متوسط', hint: 'چالشی ولی شکست‌پذیر' },
	{ id: 'hard', label: 'حرفه‌ای', hint: 'سریع، دقیق و اهل شوت گوشه' },
];
// v = slide speed, lag = reaction (s), err = read error (units), kick = chance to shoot, aim = chance to pick a corner
const AI = {
	easy: { v: 85, lag: 0.34, err: 24, kick: 0.35, aim: 0 },
	medium: { v: 135, lag: 0.24, err: 17, kick: 0.6, aim: 0.3 },
	hard: { v: 200, lag: 0.16, err: 11, kick: 0.85, aim: 0.75 },
};
const TAU = Math.PI * 2;
const rnd = (n) => (Math.random() * 2 - 1) * n;
/** x after more sideways travel, bouncing between the side walls. */
const fold = (x) => {
	const w = W - 2 * BR, m = (((x - BR) % (2 * w)) + 2 * w) % (2 * w);
	return BR + (m > w ? 2 * w - m : m);
};
let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = !!api.reducedMotion;
	let mode = null, raf = 0, last = 0, running = false, dead = false;
	let s = null; // current match, null = table on show behind the menu
	const keys = new Set();
	const ptr = new Map(); // pointerId → { seat, x, y, f, t, armed }
	const parts = new Particles(110), shake = new Shake(!calm), floats = new FloatTexts();
	const trail = Array.from({ length: 14 }, () => ({ x: 0, y: 0 }));
	const lift = RODS.map(() => 0); // 0 = men upright, 1 = lifted for a ball from behind
	let trailN = 0, trailT = 0, wallT = 0, touchT = 0;

	const ui = createMatchUI(stage, api, {
		localDesc: 'هم‌زمان؛ هر نفر در نیمه خودش',
		ai: LEVELS,
		local: true,
		options: [{ key: 'to', label: 'تا چند گل؟', choices: [[3, '۳'], [5, '۵'], [7, '۷']], value: 5 }],
		onStart: (m) => { mode = m; startMatch(); },
		onMenu: () => { stop(); mode = null; s = null; draw(); },
	});
	const local = () => !!mode && mode.type === 'local';

	/* ---------------- layout ---------------- */
	const host = document.createElement('div');
	host.style.cssText = 'position:absolute;inset:0';
	ui.board.appendChild(host);
	const bar = ui.root.querySelector('[data-bar]'), foot = ui.root.querySelector('[data-status]').parentElement;
	const table = document.createElement('canvas'); // static layer: rails, pitch, lines, goals
	let wide = false, short = false, k = 1, ox = 0, oy = 0, spr = null, cv = null;
	const sx = (x, y) => (wide ? y : x), sy = (x, y) => (wide ? W - x : y);

	const players = () => {
		const two = local(), dot = (c) => `<i style="display:inline-block;width:.55rem;height:.55rem;border-radius:9px;background:${c};margin-inline-end:.3rem"></i>`, pad = '&nbsp;'; // keeps the last letter's tail inside the clipped line
		const lvl = mode && mode.type === 'ai' && LEVELS.find((l) => l.id === mode.level);
		ui.players(
			[
				{ name: two ? 'بازیکن ۱' : 'شما', avatar: playerAvatar('me'), sub: dot(COL[0]) + NAME[0] + pad, seat: 0 },
				{ name: two ? 'بازیکن ۲' : 'ربات', avatar: playerAvatar({ player: 'fb-bot', avatar: { style: 'bot', hue: 210 } }), sub: dot(COL[1]) + (lvl ? lvl.label : NAME[1]) + pad, seat: 1 },
			],
			null,
			s ? s.score : null
		);
		[...bar.children].forEach((c) => {
			if (c.tagName === 'SPAN') c.style.fontSize = '1.6rem';
			else if (short) c.style.maxWidth = 'none';
		});
	};
	/** Phones on their side: bar and menu become side columns, the table gets the full height. */
	const arrange = () => {
		const now = stage.clientHeight < 460 && stage.clientWidth > stage.clientHeight * 1.5;
		if (now === short) return;
		short = now;
		ui.root.style.flexDirection = short ? 'row' : '';
		bar.style.cssText = short ? 'flex-direction:column;justify-content:center;align-items:stretch;text-align:center;width:9rem;flex:none;padding:.5rem' : '';
		foot.style.cssText = short ? 'flex-direction:column;justify-content:center;width:7.5rem;flex:none;padding:.5rem;text-align:center' : '';
		foot.firstElementChild.style.whiteSpace = short ? 'normal' : '';
	};
	const fit = (view) => {
		arrange();
		const tw = W + (SIDE + GRIP) * 2, th = H + END * 2 + 6;
		const kp = Math.min(view.w / tw, view.h / th), kw = Math.min(view.w / th, view.h / tw);
		const was = wide;
		wide = kw > kp;
		k = wide ? kw : kp;
		ox = (view.w - (wide ? H : W) * k) / 2;
		oy = (view.h - (wide ? W : H) * k) / 2;
		if (was !== wide) { ptr.clear(); keys.clear(); }
		if (cv) paint();
		if (was !== wide || !cv) players();
	};
	cv = createCanvas(host, { vh: 500, onResize: fit });
	const { ctx, view, canvas } = cv;
	ui.root.style.background = '#0a1120'; // same as the canvas, no seams
	canvas.style.touchAction = 'none';
	canvas.setAttribute('aria-label', 'میز فوتبال دستی');

	/* ---------------- drawing ---------------- */
	const base = (c) => c.setTransform(view.dpr * k, 0, 0, view.dpr * k, ox * view.dpr, oy * view.dpr);
	const turn = (c) => wide && c.transform(0, -1, 1, 0, 0, W); // table space → screen space
	const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
	const rr = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
	const grad = (g, list) => { list.forEach(([o, col]) => g.addColorStop(o, col)); return g; };

	/** Pre-rendered men and ball (soft shadow included), so a frame is only a few drawImage calls. */
	const sprite = (box, art) => {
		const c = document.createElement('canvas'), z = view.dpr * k;
		c.width = c.height = Math.ceil(box * z);
		const g = c.getContext('2d');
		g.scale(z, z);
		g.translate(box / 2, box / 2);
		art(g);
		return { c, box };
	};
	const manArt = (hi, mid, lo, d) => (g) => {
		// seen from above: shoulders across the rod, head in the middle
		g.shadowColor = 'rgba(2,8,18,.6)'; g.shadowBlur = 5 * view.dpr * k; g.shadowOffsetY = 2 * view.dpr * k;
		rr(g, -HW, -5.5, HW * 2, 11, 5.5, lo);
		g.shadowColor = 'transparent';
		rr(g, -HW + 0.8, -5, HW * 2 - 1.6, 9.4, 4.7, grad(g.createLinearGradient(0, -5, 0, 5), [[0, hi], [0.5, mid], [1, lo]]));
		rr(g, -HW + 3, -5, 2.2, 9.4, 1, 'rgba(255,255,255,.55)');
		rr(g, HW - 5.2, -5, 2.2, 9.4, 1, 'rgba(255,255,255,.55)');
		disc(g, 0, 0, 5.6, 'rgba(2,8,18,.35)');
		disc(g, 0, 0, 4.9, '#f0c39c');
		g.fillStyle = '#2b1f1c'; // hair at the back of the head = facing direction
		g.beginPath(); g.arc(0, 0, 4.9, d > 0 ? Math.PI : 0, d > 0 ? TAU : Math.PI); g.fill();
	};
	const ballArt = (g) => {
		disc(g, 0, 1.6, BR * 1.5, grad(g.createRadialGradient(0, 1.6, BR * 0.6, 0, 1.6, BR * 1.5), [[0, 'rgba(2,8,18,.7)'], [1, 'rgba(2,8,18,0)']]));
		disc(g, 0, 0, BR, '#a8b4c6');
		disc(g, 0, -0.4, BR - 0.6, grad(g.createRadialGradient(-2, -2.6, 1, 0, 0, BR), [[0, '#fff'], [0.6, '#f4f7fb'], [1, '#c6d0de']]));
	};
	const paint = () => {
		table.width = canvas.width;
		table.height = canvas.height;
		const c = table.getContext('2d');
		c.fillStyle = '#0a1120';
		c.fillRect(0, 0, table.width, table.height);
		base(c);
		turn(c);
		// cabinet
		rr(c, -SIDE, -END, W + SIDE * 2, H + END * 2, 18, '#22314f');
		c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.5;
		c.beginPath(); c.roundRect(-SIDE + 0.75, -END + 0.75, W + SIDE * 2 - 1.5, H + END * 2 - 1.5, 17); c.stroke();
		rr(c, -2, -2, W + 4, H + 4, 7, '#081a1f');
		// pitch
		c.save();
		c.beginPath(); c.roundRect(0, 0, W, H, 5); c.clip();
		c.fillStyle = grad(c.createLinearGradient(0, 0, 0, H), [[0, '#125049'], [0.5, '#17614f'], [1, '#125049']]);
		c.fillRect(0, 0, W, H);
		c.fillStyle = 'rgba(255,255,255,.035)';
		for (let i = 0; i < 10; i += 2) c.fillRect(0, i * 50, W, 50);
		c.strokeStyle = 'rgba(226,246,238,.34)'; c.lineWidth = 1.8;
		c.beginPath();
		c.rect(6, 6, W - 12, H - 12);
		c.moveTo(6, H / 2); c.lineTo(W - 6, H / 2);
		c.moveTo(CX + 42, H / 2); c.arc(CX, H / 2, 42, 0, TAU);
		c.rect(CX - 76, 6, 152, 66); c.rect(CX - 76, H - 72, 152, 66);
		c.moveTo(CX + 28, 72); c.arc(CX, 72, 28, 0, Math.PI);
		c.moveTo(CX - 28, H - 72); c.arc(CX, H - 72, 28, Math.PI, TAU);
		c.stroke();
		disc(c, CX, H / 2, 3, 'rgba(226,246,238,.5)');
		// soft shade along the walls
		for (const [x0, y0, x1, y1] of [[0, 0, 14, 0], [W, 0, W - 14, 0], [0, 0, 0, 14], [0, H, 0, H - 14]]) {
			c.fillStyle = grad(c.createLinearGradient(x0, y0, x1, y1), [[0, 'rgba(4,16,20,.45)'], [1, 'rgba(4,16,20,0)']]);
			c.fillRect(0, 0, W, H);
		}
		c.restore();
		// goals: a dark slot with a net and a rim in the owner's colour
		[H, 0].forEach((y, i) => {
			const t = i ? -END + 5 : H - 1;
			c.fillStyle = '#050d14'; c.fillRect(G0, t, GOAL, END - 4);
			c.strokeStyle = 'rgba(226,232,240,.16)'; c.lineWidth = 0.8;
			c.beginPath();
			for (let x = G0 + 7; x < G1; x += 7) { c.moveTo(x, t); c.lineTo(x, t + END - 4); }
			for (let q = 5; q < END - 4; q += 5) { c.moveTo(G0, t + q); c.lineTo(G1, t + q); }
			c.stroke();
			c.fillStyle = COL[i]; c.fillRect(G0, i ? -END + 2 : H + END - 5, GOAL, 3);
			disc(c, G0, y, 3.6, '#e8eef6'); disc(c, G1, y, 3.6, '#e8eef6');
		});
		spr = [
			sprite(40, manArt('#ff9c8f', '#f4574a', '#a62a24', -1)),
			sprite(40, manArt('#8ccfff', '#2f94f0', '#1657a0', 1)),
			sprite(BR * 3.6, ballArt),
		];
		draw();
	};
	const put = (i, x, y, z = 1) => { const p = spr[i], b = p.box * z; ctx.drawImage(p.c, x - b / 2, y - b / 2, b, b); };
	const slide = (rod) => clamp(s ? s.off[rod.seat] : 0, -rod.t, rod.t);
	/** Foot position in front of (+) or behind (−) the rod: back-swing, strike, follow-through. */
	const footAt = (seat, i) => {
		const t = s ? s.sw[seat] : 9;
		if (t < 0.04) return -6 + t * 500;
		if (t < SWING) return 14;
		if (t < REST) return 14 * (1 - (t - SWING) / (REST - SWING));
		return lift[i] * 13;
	};
	const drawRods = () => {
		// rods and handles
		ctx.lineCap = 'butt';
		for (const [w, col] of [[4.4, 'rgba(4,16,20,.55)'], [3.4, '#8fa0b8'], [1.2, '#e6edf6']]) {
			ctx.lineWidth = w; ctx.strokeStyle = col;
			ctx.beginPath();
			for (const r of RODS) { ctx.moveTo(-SIDE - (r.seat ? 6 : 3), r.y); ctx.lineTo(W + SIDE + (r.seat ? 3 : 6), r.y); }
			ctx.stroke();
		}
		RODS.forEach((r, i) => {
			const d = r.seat ? 1 : -1, off = slide(r), f = footAt(r.seat, i) * d;
			const hx = r.seat ? -SIDE - 13 + off * 0.05 : W + SIDE + 1 + off * 0.05;
			rr(ctx, hx, r.y - 7, 12, 14, 4, r.seat ? '#1657a0' : '#a62a24');
			rr(ctx, hx + 1, r.y - 6, 10, 6, 3, COL[r.seat]);
			// feet
			ctx.fillStyle = r.seat ? '#1657a0' : '#a62a24';
			ctx.beginPath();
			for (const m of r.men) {
				const x = CX + m + off;
				ctx.rect(x - 4, Math.min(r.y, r.y + f), 8, Math.abs(f));
			}
			ctx.fill();
			ctx.fillStyle = '#eef3f9';
			ctx.beginPath();
			for (const m of r.men) ctx.roundRect(CX + m + off - 6, r.y + f - 3.5, 12, 7, 3);
			ctx.fill();
			for (const m of r.men) put(r.seat, CX + m + off, r.y);
		});
	};
	const write = (t, x, y, size, color, flip) => {
		ctx.save();
		ctx.translate(x, y);
		if (flip) ctx.rotate(Math.PI);
		ctx.font = `900 ${size}px ${FONT}`;
		ctx.lineJoin = 'round';
		ctx.lineWidth = Math.max(4, size * 0.18);
		ctx.strokeStyle = 'rgba(6,14,24,.9)';
		ctx.strokeText(t, 0, 0);
		ctx.fillStyle = color;
		ctx.fillText(t, 0, 0);
		ctx.restore();
	};
	/** Message in player 1's half; face to face on a phone, player 2 gets an upside-down copy. */
	const say = (t, size, color, off = 0) => {
		if (!local() || !api.touch) return write(t, sx(CX, H / 2), sy(CX, H / 2) + off, size, color);
		const lead = wide ? 60 : 119; // on a phone: the free strip between two rods
		write(t, sx(CX, H * 0.75), sy(CX, H * 0.75) + off - lead, size, color);
		write(t, sx(CX, H * 0.25), sy(CX, H * 0.25) + (wide ? off - lead : lead - off), size, color, !wide);
	};
	const draw = () => {
		if (!spr || dead) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(table, 0, 0);
		base(ctx);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.save();
		if (s) shake.apply(ctx);
		turn(ctx);
		if (!s) { put(2, CX, H / 2); drawRods(); ctx.restore(); return; }
		// score beads on the end rails, each player's on their own right-hand side
		for (let seat = 0; seat < 2; seat++) {
			for (let i = 0; i < s.to; i++) disc(ctx, seat ? G0 - 16 - i * 12 : G1 + 16 + i * 12, seat ? -END / 2 : H + END / 2, 4, i < s.score[seat] ? COL[seat] : '#0f1a30');
		}
		const b = s.ball, sp = Math.hypot(b.vx, b.vy), goalK = s.phase === 'play' ? 0 : clamp(s.t / 1.1, 0, 1);
		if (goalK) { // the scored-on goal lights up
			ctx.save();
			ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
			ctx.globalAlpha = goalK * 0.3;
			disc(ctx, CX, s.scorer ? H : 0, 80 + (1 - goalK) * (calm ? 0 : 110), COL[s.scorer]);
			ctx.restore();
		}
		if (s.phase === 'play' && !s.wait && sp > 260) {
			ctx.strokeStyle = s.by < 0 ? '#e2e8f0' : COL[s.by];
			ctx.lineCap = 'butt';
			let a = b;
			for (let i = 0; i < Math.min(trailN, trail.length); i++) {
				const q = 1 - i / trail.length, c = trail[(trailN - 1 - i) % trail.length];
				ctx.globalAlpha = q * q * Math.min(0.6, sp / 1000);
				ctx.lineWidth = BR * 1.7 * q;
				ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
				a = c;
			}
			ctx.globalAlpha = 1;
		}
		if (s.phase === 'play' && s.wait && !s.count) { // serve: a ring closes on the ball
			ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
			ctx.beginPath(); ctx.arc(b.x, b.y, BR + 5 + s.wait * (calm ? 0 : 26), 0, TAU); ctx.stroke();
		}
		put(2, b.x, b.y);
		drawRods();
		parts.draw(ctx);
		ctx.restore();
		if (s.phase === 'end' || s.phase === 'done') {
			const mine = local() ? `${NAME[s.scorer]} برد!` : s.scorer ? 'این بار ربات برد' : 'بردی!';
			write(mine, sx(CX, H / 2), sy(CX, H / 2), 40, s.scorer && !local() ? '#e8edf5' : COL[s.scorer]);
		} else if (s.phase === 'goal') {
			write(s.scorer && !local() ? 'گل خوردی' : 'گل!', sx(CX, H / 2), sy(CX, H / 2), s.scorer && !local() ? 34 : 58, COL[s.scorer]);
		} else if (s.count && !s.paused) {
			write(fa(Math.max(1, Math.ceil(s.wait / 0.6))), sx(CX, H / 2), sy(CX, H / 2), 64, '#f8fafc');
			if (s.intro) hints();
		}
		if (!s.paused) floats.draw(ctx);
		if (s.paused && !ui.layerOpen) {
			ctx.fillStyle = 'rgba(8,14,28,.72)';
			ctx.fillRect(-ox / k, -oy / k, view.w / k, view.h / k);
			write('مکث', sx(CX, H / 2), sy(CX, H / 2) - 18, 40, '#f8fafc');
			write(api.touch ? 'برای ادامه ضربه بزن' : 'برای ادامه کلیک کن یا Space بزن', sx(CX, H / 2), sy(CX, H / 2) + 24, 17, '#cbd5e1');
		}
	};
	const hints = () => {
		const one = !local();
		if (api.touch) {
			say(one ? 'انگشتت را بکش: میله‌ها می‌لغزند' : 'در نیمه خودت انگشت بکش', 17, '#f8fafc', 70);
			say('ضربه بزن: شوت!', 17, '#ffd1cb', 95);
		} else if (one) {
			say(wide ? 'موس یا کلیدهای بالا و پایین: لغزاندن میله‌ها' : 'موس یا جهت‌نماها: لغزاندن میله‌ها', 16, '#f8fafc', 62);
			say('کلیک یا Space: شوت!', 16, '#ffd1cb', 86);
		} else {
			say('قرمز: جهت‌نماها و Enter', 16, '#ffd1cb', 62);
			say(wide ? 'آبی: W و S و شوت با F' : 'آبی: A و D و شوت با F', 16, '#c5e4ff', 86);
		}
	};

	/* ---------------- match flow ---------------- */
	const stop = () => { running = false; cancelAnimationFrame(raf); };
	const go = () => {
		if (running || dead) return;
		running = true;
		last = performance.now();
		raf = requestAnimationFrame(loop);
	};
	const live = () => !!s && s.phase !== 'done';
	const hold = () => {
		keys.clear();
		ptr.clear();
		if (!live() || s.paused) return;
		s.paused = true;
		stop();
		draw();
	};
	const unhold = () => {
		if (!live() || !s.paused || ui.layerOpen) return;
		s.paused = false;
		if (s.phase === 'play') { s.wait = 1.2; s.count = 3; } // the ball keeps its speed, the player gets a countdown
		s.tgt[0] = s.off[0]; s.tgt[1] = s.off[1];
		go();
	};
	const mind = () => ({ rod: -1, seenT: 0, plan: 0, will: false, aim: null, err: 0 }); // what a bot has read so far
	/** Ball from the centre spot, rolling towards `seat`. */
	const serve = (seat) => {
		s.ball = { x: CX + rnd(14), y: H / 2, vx: rnd(60), vy: seat ? -135 : 135 };
		s.phase = 'play';
		s.wait = 0.7;
		s.count = 0;
		s.by = -1;
		s.shot = false;
		s.past = -1;
		s.mind = [mind(), mind()];
		trailN = 0;
	};
	const startMatch = () => {
		stop();
		parts.clear(); floats.list.length = 0; keys.clear(); ptr.clear(); lift.fill(0);
		s = {
			score: [0, 0], to: Number(mode.options && mode.options.to) || 5, bot: [null, local() ? null : AI[mode.level] || AI.medium],
			off: [0, 0], tgt: [0, 0], vel: [0, 0], sw: [9, 9], ramp: [0, 0], hit: [0, 0], paused: false, intro: true, scorer: 0, t: 0, time: 0,
			shots: 0, clean: 0, saves: 0, down: 0, tips: 0, mind: null,
		};
		serve(local() && Math.random() < 0.5 ? 1 : 0); // the human gets the first ball against the bot
		s.wait = 1.8;
		s.count = 3;
		players();
		status();
		go();
	};
	const status = (t) => {
		const [a, b] = s.score, pt = s.to - 1;
		const tail = a === pt && b === pt ? 'گل آخر!' : a === pt || b === pt ? `یک گل تا برد ${a === pt ? (local() ? NAME[0] : 'تو') : local() ? NAME[1] : 'ربات'}` : `تا ${fa(s.to)} گل`;
		ui.status(t || `${fa(a)} بر ${fa(b)}، ${tail}`, 'turn');
	};
	const goal = (seat) => {
		const b = s.ball, won = ++s.score[seat] >= s.to;
		s.scorer = seat;
		s.phase = won ? 'end' : 'goal';
		s.t = won ? 1.5 : 1.1;
		s.intro = false;
		s.down = Math.max(s.down, s.score[1] - s.score[0]);
		b.y = seat ? H + 8 : -8; // rests in the net
		b.vx = b.vy = 0;
		shake.add(4, 0.22);
		parts.burst(b.x, seat ? H - 6 : 6, { n: calm ? 8 : 34, color: COL[seat], speed: 330, life: 0.8, size: 5, angle: seat ? -Math.PI / 2 : Math.PI / 2, spread: 2.4 });
		const nice = seat === 0 || local();
		api.sfx(won ? (nice ? 'level' : 'over') : nice ? 'coin' : 'hurt');
		if (mode.type === 'ai') {
			api.setScore(s.score[0] * 400);
			if (seat === 0) api.unlock('first_goal');
		}
		players();
		status(won ? (local() ? `${NAME[seat]} برد!` : seat ? 'ربات برد' : 'بردی!') : '');
		api.save && api.save();
	};
	const finish = () => {
		const [a, b] = s.score, w = s.scorer;
		s.phase = 'done';
		stop();
		draw();
		if (local()) {
			const [hi, lo] = w ? [b, a] : [a, b];
			return ui.result({ title: `بازیکن ${NAME[w]} برد!`, text: `نتیجه: ${fa(hi)} بر ${fa(lo)}.${hi - lo < 3 ? ' چه بازی نزدیکی! یک دست دیگر؟' : ' وقت انتقام است!'}`, tone: 'win', onPrimary: () => ui.enter(mode) });
		}
		const best = s.saves > 1 ? ` دروازه‌بانت ${fa(s.saves)} شوت را گرفت.` : s.clean > 1 ? ` ${fa(s.clean)} شوت تمیز زدی.` : '';
		if (w === 0) {
			api.unlock('first_win');
			if (b === 0) api.unlock('clean');
			if (mode.level === 'hard') api.unlock('pro');
			// second term: the server refuses more than 400 points per second of play
			const pts = Math.floor(Math.min(20000, s.time * 390, a * 400 + (a - b) * 300 + { easy: 0, medium: 1500, hard: 3500 }[mode.level]));
			const how = b === 0 ? ' دروازه‌ات بسته ماند!' : s.down > 1 ? ` ${fa(s.down)} گل عقب بودی و برگشتی!` : '';
			const tip = s.clean < 2 ? ' دفعه بعد وقتی توپ درست جلوی پای بازیکن است شوت کن تا محکم‌تر برود.' : mode.level !== 'hard' ? ' برای امتیاز بیشتر سطح سخت‌تر را امتحان کن.' : '';
			return api.over({ score: pts, meta: { mode: mode.level, result: 'win', summary: `${fa(a)} بر ${fa(b)} ربات را بردی.${how}${best}${tip}` } });
		}
		api.setScore(0); // no points for a loss; also puts the real record back in the HUD
		const tip = s.shots < 4 ? 'فقط جلوی توپ نایست؛ وقتی توپ به بازیکنت رسید شوت کن.' : b - a <= 2 ? 'خیلی نزدیک بود! با لبه پا شوت کن تا توپ به گوشه برود.' : 'وقتی توپ سمت دروازه‌ات می‌آید، اول دروازه‌بان را جلوی توپ بیاور و بعد شوت کن.';
		ui.status('ربات برد', 'loss');
		ui.result({ title: 'ربات برد', text: `نتیجه: ${fa(b)} بر ${fa(a)}.${best} ${tip}`, tone: 'loss', onPrimary: () => ui.enter(mode) });
	};

	/* ---------------- physics ---------------- */
	const kick = (seat) => {
		if (!live() || s.paused || s.phase !== 'play' || s.sw[seat] < REST) return;
		s.sw[seat] = 0;
		s.hit[seat] = 0;
		if (!s.bot[seat]) api.sfx([['triangle', 240, 150, 0.04, 0.02]]);
	};
	const bounce = (nx, ny, e) => {
		const b = s.ball, v = b.vx * nx + b.vy * ny;
		if (v >= 0) return;
		b.vx -= (1 + e) * v * nx;
		b.vy -= (1 + e) * v * ny;
		if (v < -110 && wallT <= 0) {
			wallT = 0.07;
			api.sfx([['sine', 200 - v * 0.15, 120, 0.05, clamp(-v / 9000, 0.015, 0.06)]]);
			if (v < -260) parts.burst(b.x - nx * BR, b.y - ny * BR, { n: calm ? 2 : 6, color: '#cbd5e1', speed: 120, life: 0.3, size: 2.5, angle: Math.atan2(ny, nx), spread: 2 });
		}
	};
	const ENDS = [[0, 1], [H, -1]];
	const walls = () => {
		const b = s.ball;
		if (b.y < 0 || b.y > H) { // inside the goal slot
			if (b.x < G0 + BR) { b.x = G0 + BR; bounce(1, 0, 0.4); } else if (b.x > G1 - BR) { b.x = G1 - BR; bounce(-1, 0, 0.4); }
			return;
		}
		if (b.x < BR) { b.x = BR; bounce(1, 0, 0.85); } else if (b.x > W - BR) { b.x = W - BR; bounce(-1, 0, 0.85); }
		for (const [y, ny] of ENDS) {
			const gap = (b.y - y) * ny;
			if (gap >= BR) continue;
			if (b.x <= G0 || b.x >= G1) { b.y = y + ny * BR; bounce(0, ny, 0.7); continue; }
			const gx = b.x < CX ? G0 : G1, dx = b.x - gx, dy = b.y - y, d = Math.hypot(dx, dy); // goal post
			if (d < BR && d > 0) { b.x = gx + (dx / d) * BR; b.y = y + (dy / d) * BR; bounce(dx / d, dy / d, 0.7); }
		}
	};
	const contact = (rod, i) => {
		const b = s.ball, d = rod.seat ? 1 : -1, rel = (b.y - rod.y) * d, at = b.vy * d; // > 0 = in front / moving forward
		if (i === s.past || rel > HD + BR + 10 || rel < -HD - BR) return;
		const t = s.sw[rod.seat], strike = t < SWING && !(s.hit[rod.seat] & (1 << i));
		if (!strike && (at > 0 || rel > HD + BR || rel < -HD)) return;
		const off = slide(rod);
		for (const m of rod.men) {
			const dx = b.x - (CX + m + off);
			if (Math.abs(dx) >= HW + BR - 2) continue;
			const seat = rod.seat, was = s.shot;
			if (!strike && at < -600 && Math.abs(dx) > 10) { // a clean shot only grazed by a standing man goes on
				s.past = i;
				b.vx += Math.sign(dx) * 110;
				b.vy *= 0.85;
				return;
			}
			s.shot = false;
			s.past = -1;
			if (strike) {
				const clean = t < 0.05 && Math.abs(dx) < 6;
				s.hit[seat] |= 1 << i;
				b.vy = d * (clean ? CLEAN : SHOT);
				b.vx = clamp(b.vx * 0.15 + s.vel[seat] * 0.35 + dx * 15 + rnd(35), -400, 400);
				struck(seat, clean);
			} else {
				b.vy = d * Math.max(170, -at * 0.55);
				b.vx = clamp(b.vx * 0.5 + s.vel[seat] * 0.3 + dx * 7 + rnd(12), -300, 300);
				if (touchT <= 0) { touchT = 0.06; api.sfx([['triangle', 330, 210, 0.05, 0.035]]); }
				if (!calm) parts.burst(b.x, b.y - d * BR, { n: 3, color: '#dbe7f3', speed: 70, life: 0.25, size: 2 });
			}
			s.by = seat;
			if (i === 5 && was) {
				s.saves++;
				api.sfx('flip');
				if (!local()) floats.add(sx(b.x, b.y), sy(b.x, b.y) - 30, 'گرفتی!', '#86efac', 18);
			}
			return;
		}
	};
	const struck = (seat, clean) => {
		const b = s.ball, d = seat ? 1 : -1;
		api.sfx(clean ? [['triangle', 620, 200, 0.09, 0.09], ['noise', 0, 0, 0.05, 0.05]] : [['triangle', 460, 190, 0.07, 0.07]]);
		parts.burst(b.x, b.y, { n: calm ? 3 : clean ? 14 : 7, color: COL[seat], speed: clean ? 230 : 150, life: 0.35, size: 3, angle: (d * Math.PI) / 2, spread: 1.6 });
		if (seat === 0) {
			if (++s.shots === 10) api.unlock('striker');
			if (clean) {
				s.clean++;
				if (!local() && s.tips++ < 3) floats.add(sx(b.x, b.y), sy(b.x, b.y) - 26, 'شوت تمیز!', '#fff', 17);
			}
		} else s.shot = Math.abs(fold(b.x + (b.vx * (H - b.y)) / b.vy) - CX) < GOAL / 2; // on target → a stop by the keeper counts as a save
		if (clean) shake.add(2, 0.1);
	};
	/** Bot: reads the ball with a delay, brings the nearest man of the next rod in front of it and (often) shoots. */
	const think = (seat, dt) => {
		const A = s.bot[seat], M = s.mind[seat], b = s.ball, d = seat ? 1 : -1, fwd = b.vy * d > 0;
		let next = -1, gap = 1e9;
		RODS.forEach((r, i) => {
			if (r.seat !== seat) return;
			const g = (b.y - r.y) * d * (fwd ? -1 : 1); // way to go until the ball reaches this rod
			if (g > -4 && g < gap) { gap = g; next = i; }
		});
		const id = next * 2 + (fwd ? 1 : 0);
		if (id !== M.rod) { // a new situation: decide once, not once per frame
			M.rod = id;
			M.seenT = A.lag * (0.6 + Math.random() * 0.6);
			M.err = rnd(1) * A.err;
			M.will = Math.random() < A.kick;
			M.aim = Math.random() < A.aim ? (Math.random() < 0.5 ? -1 : 1) * GOAL * 0.32 : null;
		}
		if ((M.seenT -= dt) <= 0) {
			M.seenT = 0.05;
			if (next < 0) M.plan = clamp((b.x - CX) * 0.5, -TRAVEL, TRAVEL);
			else {
				const r = RODS[next], x = fold(b.x + (b.vx * Math.max(0, gap - 10)) / Math.max(120, Math.abs(b.vy)));
				let want = x + M.err;
				if (M.aim !== null) want -= clamp(((CX + M.aim - x) / Math.abs((seat ? H : 0) - r.y)) * (SHOT / 15), -9, 9); // hit the ball off-centre
				let bd = 1e9;
				for (const m of r.men) { const o = want - CX - m, q = Math.abs(o - s.off[seat]) + Math.max(0, Math.abs(o) - r.t) * 4; if (q < bd) { bd = q; M.plan = clamp(o, -r.t, r.t); } }
			}
		}
		s.tgt[seat] = s.off[seat] + clamp(M.plan - s.off[seat], -A.v * dt, A.v * dt);
		if (!s.wait && M.will && next >= 0 && gap < HD + BR + 8) {
			const r = RODS[next], off = slide(r);
			if (r.men.some((m) => Math.abs(b.x - CX - m - off) < HW + BR - 4)) { kick(seat); M.will = false; }
		}
	};
	/** Keyboard: slide direction (−1 … 1 along table x) for a seat. In the turned table up = +x. */
	const steer = (seat) => {
		let v = 0;
		const add = (neg, pos, up, down) => { v += (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0); if (wide) v += (keys.has(up) ? 1 : 0) - (keys.has(down) ? 1 : 0); };
		if (seat === 0) add('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
		if (seat === 1 || !local()) add('KeyA', 'KeyD', 'KeyW', 'KeyS');
		return Math.sign(v);
	};
	const step = (dt) => {
		const b = s.ball;
		s.time += dt;
		for (let i = 0; i < 2; i++) {
			if (s.bot[i]) s.phase === 'play' && think(i, dt);
			else {
				const v = steer(i);
				s.ramp[i] = v ? Math.min(1, (s.ramp[i] || 0.4) + dt * 7) : 0; // a short press is a small, exact move
				if (v) s.tgt[i] = s.off[i] + v * KEY_V * s.ramp[i] * dt;
			}
			s.tgt[i] = clamp(s.tgt[i], -TRAVEL, TRAVEL);
			const mv = clamp(s.tgt[i] - s.off[i], -ROD_V * dt, ROD_V * dt);
			s.off[i] += mv;
			// contact speed is smoothed: pointer events and frames do not arrive in step
			s.vel[i] += (clamp(mv / dt, -600, 600) - s.vel[i]) * (1 - Math.exp(-dt / 0.03));
			s.sw[i] += dt;
		}
		RODS.forEach((r, i) => {
			const d = r.seat ? 1 : -1, rel = (b.y - r.y) * d;
			const up = s.phase === 'play' && b.vy * d > 0 && rel > -44 && rel < 6;
			lift[i] += ((up ? 1 : 0) - lift[i]) * (1 - Math.exp(-dt / 0.05));
		});
		if (s.phase !== 'play') {
			s.t -= dt;
			if (s.t <= 0) s.phase === 'end' ? finish() : serve(s.scorer ? 0 : 1);
			return;
		}
		if (s.wait) {
			s.wait = Math.max(0, s.wait - dt);
			const n = Math.ceil(s.wait / 0.6);
			if (s.count && n < s.count) { api.sfx(n ? 'type' : 'flip'); s.count = n; if (!n) s.intro = false; }
			return;
		}
		const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
		for (let j = 0; j < n; j++) {
			b.x += b.vx * h;
			b.y += b.vy * h;
			walls();
			RODS.forEach(contact);
			if (b.y < -BR) return goal(0);
			if (b.y > H + BR) return goal(1);
		}
		// felt drag, but the ball never dies between two rods
		const drag = Math.exp(-0.25 * dt), dir = b.vy < 0 ? -1 : 1;
		b.vx *= drag;
		b.vy *= drag;
		if (Math.abs(b.vy) < 130) b.vy = dir * Math.min(130, Math.abs(b.vy) + 260 * dt);
		if ((trailT += dt) > 1 / 90) { trailT = 0; const t = trail[trailN++ % trail.length]; t.x = b.x; t.y = b.y; }
	};
	const loop = (now) => {
		if (!running) return;
		const dt = Math.min(1 / 25, (now - last) / 1000);
		raf = requestAnimationFrame(loop);
		if (dt < 0.001) return; // the first frame can carry a time stamp from before start()
		last = now;
		wallT -= dt;
		touchT -= dt;
		shake.update(dt);
		parts.update(dt);
		floats.update(dt);
		step(dt);
		if (running) draw();
	};

	/* ---------------- input ---------------- */
	const toTable = (e) => {
		const w = cv.toWorld(e.clientX, e.clientY), X = (w.x * view.scale - ox) / k, Y = (w.y * view.scale - oy) / k;
		return wide ? { x: W - Y, y: X } : { x: X, y: Y };
	};
	L.on(canvas, 'pointerdown', (e) => {
		if (!live()) return;
		if (s.paused) return unhold();
		if (e.pointerType === 'mouse') return kick(0);
		const t = toTable(e), seat = local() && t.y < H / 2 ? 1 : 0;
		ptr.set(e.pointerId, { seat, x: t.x, y: t.y, f: 0, t: e.timeStamp, armed: true });
		try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
		kick(seat);
	});
	L.on(window, 'pointermove', (e) => {
		if (!live() || s.paused) return;
		const t = toTable(e);
		if (e.pointerType === 'mouse') { s.tgt[0] = clamp(t.x - CX, -TRAVEL, TRAVEL); return; }
		const p = ptr.get(e.pointerId);
		if (!p) return;
		// Touch is relative: the rods move with the finger wherever it is, so a tap never makes them jump.
		s.tgt[p.seat] = clamp(s.tgt[p.seat] + (t.x - p.x) * 1.25, -TRAVEL, TRAVEL);
		// A quick flick towards the other goal kicks too (no need to lift the finger).
		p.f = p.f * Math.exp(-(e.timeStamp - p.t) / 60) + (t.y - p.y) * (p.seat ? 1 : -1);
		if (p.armed && p.f > 17) { p.armed = false; kick(p.seat); } else if (p.f < 4) p.armed = true;
		p.x = t.x; p.y = t.y; p.t = e.timeStamp;
	});
	['pointerup', 'pointercancel'].forEach((t) => L.on(window, t, (e) => ptr.delete(e.pointerId)));
	L.on(window, 'keydown', (e) => {
		if (!live() || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,button,a,dialog'))) return;
		const c = e.code;
		if (c === 'KeyP' && !e.repeat) return s.paused ? unhold() : hold();
		if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
		if (s.paused) { if ((c === 'Space' || c === 'Enter') && !e.repeat) unhold(); return; }
		keys.add(c);
		if (e.repeat) return;
		if (c === 'Space' || c === 'Enter' || (!wide && c === 'ArrowUp')) kick(0);
		else if (c === 'KeyF' || (!wide && (c === 'KeyS' || c === 'KeyW'))) kick(local() ? 1 : 0);
	});
	L.on(window, 'keyup', (e) => keys.delete(e.code));
	// The shell does not auto-pause match engines, so this one looks after itself.
	L.on(window, 'blur', hold);
	L.on(document, 'visibilitychange', () => document.hidden && hold());
	const menuWatch = new MutationObserver(() => { // only a menu that was really open resumes the match when it closes
		if (!s) return;
		if (ui.layerOpen) { hold(); s.menu = true; } else if (s.menu) { s.menu = false; unhold(); }
	});
	menuWatch.observe(ui.root.querySelector('[data-layer]'), { attributes: true, attributeFilter: ['hidden'] });

	fit(view);
	loadFont().then(() => !running && draw());

	const inst = {
		noAutoPause: true,
		get state() { return s; }, // read by the QC tests
		start(opts = {}) { stop(); s = null; ui.start(opts); },
		pause: hold,
		resume: unhold,
		serialize: () => (live() && s.phase !== 'end' ? { v: 1, score: s.score, time: s.time, shots: s.shots, clean: s.clean, saves: s.saves, down: s.down } : null),
		restore(d) {
			if (!s || !d || d.v !== 1 || !Array.isArray(d.score)) return;
			const num = (x) => Math.max(0, Number(x) || 0), n = d.score.map((x) => clamp(Math.floor(num(x)), 0, s.to - 1));
			Object.assign(s, { score: [n[0] || 0, n[1] || 0], time: num(d.time), shots: num(d.shots), clean: num(d.clean), saves: num(d.saves), down: num(d.down), intro: false });
			players();
			status();
			hold(); // after a reload the player says when to go on
		},
		destroy() { dead = true; stop(); L.off(); menuWatch.disconnect(); cv.destroy(); ui.destroy(); },
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
