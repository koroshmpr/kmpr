/**
 * «ایرهاکی» — 2D air hockey. vs AI (3 levels) or two players on one device (each touches their own half).
 * Keyboard: P1 arrows (also W A S D vs AI), P2 W A S D; P = pause. First to N goals.
 *
 * World = table space 300×520, player 1 defends y = H, player 2 / the bot y = 0. Wide stages show the same table
 * turned 90° (player 1 on the right), so only sx()/sy() and toTable() know about the orientation.
 * Physics runs in fixed-size sub-steps, all speeds are units per second.
 * Real-table rule: 7 seconds on one side → the puck goes to the other player (also ends stalemates).
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { createCanvas } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { fa, listeners, clamp, loadFont, FONT } from '../lib/util.js';

export const achievements = CATALOG['air-hockey'].achievements;
const W = 300, H = 520, GOAL = 108, PR = 12, MR = 23, RAIL = 16;
const CX = W / 2, G0 = CX - GOAL / 2, G1 = CX + GOAL / 2, HIT = PR + MR;
const VMAX = 1150, MALLET_V = 2200, KEY_V = 540, ROCKET = 900, HOLD = 7;
const COL = ['#f5a524', '#38bdf8'];
const LEVELS = [
	{ id: 'easy', label: 'آسان', hint: 'کند و کم‌دقت؛ برای گرم کردن' },
	{ id: 'medium', label: 'متوسط', hint: 'چالشی ولی شکست‌پذیر' },
	{ id: 'hard', label: 'حرفه‌ای', hint: 'سریع، دقیق و اهل شوت دیواره‌ای' },
];
// v = travel speed, hit = strike speed, lag = reaction (s), err = aim / read error (units), cool = rest after a strike
const AI = {
	easy: { v: 185, hit: 300, lag: 0.34, err: 48, cool: 0.85, home: 58, bank: 0.05 },
	medium: { v: 226, hit: 370, lag: 0.27, err: 41, cool: 0.6, home: 62, bank: 0.2 },
	hard: { v: 262, hit: 440, lag: 0.23, err: 34, cool: 0.5, home: 65, bank: 0.35 },
};
const TAU = Math.PI * 2;
const rnd = (n) => (Math.random() * 2 - 1) * n;
/** x after `d` more units of sideways travel, bouncing between the side walls. */
const fold = (x) => {
	const w = W - 2 * PR;
	const m = (((x - PR) % (2 * w)) + 2 * w) % (2 * w);
	return PR + (m > w ? 2 * w - m : m);
};
let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = !!api.reducedMotion;
	let mode = null, raf = 0, last = 0, running = false, dead = false;
	let s = null; // current match, null = table on show behind the menu
	const keys = new Set();
	const ptr = new Map(); // pointerId → seat
	const parts = new Particles(110), shake = new Shake(!calm), floats = new FloatTexts();
	const trail = Array.from({ length: 16 }, () => ({ x: 0, y: 0 }));
	let trailN = 0, trailT = 0, hitT = 0, wallT = 0;

	const ui = createMatchUI(stage, api, {
		localDesc: 'هم‌زمان؛ هر نفر نیمه خودش را لمس کند',
		ai: LEVELS,
		local: true,
		options: [{ key: 'to', label: 'تا چند گل؟', choices: [[5, '۵'], [7, '۷'], [10, '۱۰']], value: 7 }],
		onStart: (m) => { mode = m; startMatch(); },
		onMenu: () => { stop(); mode = null; s = null; draw(); },
	});
	const local = () => !!mode && mode.type === 'local';

	/* ---------------- layout ---------------- */
	const host = document.createElement('div');
	host.style.cssText = 'position:absolute;inset:0';
	ui.board.appendChild(host);
	const bar = ui.root.querySelector('[data-bar]'), foot = ui.root.querySelector('[data-status]').parentElement;
	const table = document.createElement('canvas'); // static layer: rails, ice, lines, goals
	let wide = false, short = false, k = 1, ox = 0, oy = 0, spr = null, cv = null;
	const sx = (x, y) => (wide ? y : x), sy = (x, y) => (wide ? W - x : y);

	const players = () => {
		const two = local(), dot = (c) => `<i style="display:inline-block;width:.55rem;height:.55rem;border-radius:9px;background:${c};margin-inline-end:.3rem"></i>`;
		const where = wide ? ['راست', 'چپ'] : ['پایین', 'بالا'];
		const lvl = mode && mode.type === 'ai' && LEVELS.find((l) => l.id === mode.level);
		ui.players(
			[
				{ name: two ? 'بازیکن ۱' : 'شما', avatar: playerAvatar('me'), sub: dot(COL[0]) + (two && !api.touch ? 'جهت‌نماها' : where[0]), seat: 0 },
				{ name: two ? 'بازیکن ۲' : 'ربات', avatar: playerAvatar({ player: 'ah-bot', avatar: { style: 'blocks', hue: 200 } }), sub: dot(COL[1]) + (two && !api.touch ? '<bdi dir="ltr">W A S D</bdi>' : lvl ? lvl.label : where[1]), seat: 1 },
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
		const tw = W + RAIL * 2 + 4, th = H + RAIL * 2 + 4;
		const kp = Math.min(view.w / tw, view.h / th), kw = Math.min(view.w / th, view.h / tw);
		const was = wide;
		wide = kw > kp;
		k = wide ? kw : kp;
		ox = (view.w - (wide ? H : W) * k) / 2;
		oy = (view.h - (wide ? W : H) * k) / 2;
		if (cv) paint();
		if (was !== wide || !cv) players();
	};
	cv = createCanvas(host, { vh: 500, onResize: fit });
	const { ctx, view, canvas } = cv;
	ui.root.style.background = '#0a1120'; // same as the canvas, no seams
	canvas.style.touchAction = 'none';
	canvas.setAttribute('aria-label', 'میز ایرهاکی');

	/* ---------------- drawing ---------------- */
	const base = (c) => c.setTransform(view.dpr * k, 0, 0, view.dpr * k, ox * view.dpr, oy * view.dpr);
	const turn = (c) => wide && c.transform(0, -1, 1, 0, 0, W); // table space → screen space
	const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
	const grad = (c, list) => { list.forEach(([o, col]) => c.addColorStop(o, col)); return c; };

	/** Pre-rendered mallets and puck (soft shadow included), so a frame is only a few drawImage calls. */
	const sprite = (r, art) => {
		const c = document.createElement('canvas'), z = view.dpr * k, box = r * 2.9;
		c.width = c.height = Math.ceil(box * z);
		const g = c.getContext('2d');
		g.scale(z, z);
		g.translate(box / 2, box / 2);
		disc(g, 0, r * 0.18, r * 1.42, grad(g.createRadialGradient(0, r * 0.18, r * 0.7, 0, r * 0.18, r * 1.42), [[0, 'rgba(2,6,16,.75)'], [1, 'rgba(2,6,16,0)']]));
		art(g, r);
		return { c, box };
	};
	const malletArt = (hi, mid, lo) => (g, r) => {
		disc(g, 0, 0, r, lo);
		disc(g, 0, -0.8, r - 1.2, grad(g.createLinearGradient(0, -r, 0, r), [[0, hi], [0.55, mid], [1, lo]]));
		disc(g, 0, 0, r * 0.74, lo);
		disc(g, 0, 0.8, r * 0.7, grad(g.createLinearGradient(0, -r, 0, r), [[0, lo], [1, mid]]));
		disc(g, 0, 1.6, r * 0.44, 'rgba(2,6,16,.35)');
		disc(g, 0, 0, r * 0.42, grad(g.createRadialGradient(-r * 0.12, -r * 0.16, 1, 0, 0, r * 0.45), [[0, '#fff'], [0.35, hi], [1, mid]]));
	};
	const paint = () => {
		// static table
		table.width = canvas.width;
		table.height = canvas.height;
		const c = table.getContext('2d');
		c.fillStyle = '#0a1120';
		c.fillRect(0, 0, table.width, table.height);
		base(c);
		turn(c);
		const box = (o, r) => { c.beginPath(); c.roundRect(-o, -o, W + o * 2, H + o * 2, r); };
		box(RAIL, 30); c.fillStyle = '#1d2b47'; c.fill();
		box(RAIL - 0.75, 29); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.5; c.stroke();
		box(1.5, 17); c.fillStyle = '#0a1326'; c.fill();
		box(0, 16);
		c.fillStyle = grad(c.createLinearGradient(0, 0, 0, H), [[0, '#123250'], [0.3, '#14233f'], [0.7, '#14233f'], [1, '#332a2c']]);
		c.fill();
		c.fillStyle = 'rgba(255,255,255,.07)';
		c.beginPath();
		for (let y = 20; y < H; y += 20) for (let x = 15; x < W; x += 18) { c.moveTo(x + 1.1, y); c.arc(x, y, 1.1, 0, TAU); }
		c.fill();
		c.lineWidth = 2;
		c.strokeStyle = 'rgba(203,213,225,.3)';
		c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.moveTo(CX + 48, H / 2); c.arc(CX, H / 2, 48, 0, TAU); c.stroke();
		disc(c, CX, H / 2, 4, 'rgba(203,213,225,.4)');
		[H, 0].forEach((y, i) => {
			const d = i ? 1 : -1;
			c.save();
			c.beginPath(); c.arc(CX, y, 78, i ? 0 : Math.PI, i ? Math.PI : TAU);
			c.globalAlpha = 0.1; c.fillStyle = COL[i]; c.fill();
			c.globalAlpha = 0.55; c.strokeStyle = COL[i]; c.stroke();
			c.restore();
			c.fillStyle = '#050a16'; c.fillRect(G0, i ? -RAIL : H - 1, GOAL, RAIL + 1);
			c.fillStyle = COL[i]; c.fillRect(G0, i ? -RAIL : H + RAIL - 4, GOAL, 4);
			disc(c, G0, y - d * 2, 4, '#dbe4f0'); disc(c, G1, y - d * 2, 4, '#dbe4f0');
		});
		spr = [
			sprite(MR, malletArt('#ffd685', '#f5a524', '#8a5206')),
			sprite(MR, malletArt('#a5e3ff', '#38bdf8', '#0b5a86')),
			sprite(PR, (g, r) => {
				disc(g, 0, 0, r, '#94a3b8');
				disc(g, 0, -0.7, r - 0.9, '#f8fafc');
				g.strokeStyle = 'rgba(71,85,105,.5)'; g.lineWidth = 1.4;
				g.beginPath(); g.arc(0, -0.4, r * 0.56, 0, TAU); g.stroke();
			}),
		];
		draw();
	};
	const put = (i, x, y, z = 1) => { const p = spr[i], b = p.box * z; ctx.drawImage(p.c, sx(x, y) - b / 2, sy(x, y) - b / 2, b, b); };
	const write = (t, x, y, size, color, flip) => {
		ctx.save();
		ctx.translate(x, y);
		if (flip) ctx.rotate(Math.PI);
		ctx.font = `900 ${size}px ${FONT}`;
		ctx.lineJoin = 'round';
		ctx.lineWidth = Math.max(4, size * 0.16);
		ctx.strokeStyle = 'rgba(6,11,24,.85)';
		ctx.strokeText(t, 0, 0);
		ctx.fillStyle = color;
		ctx.fillText(t, 0, 0);
		ctx.restore();
	};
	/** Message in the middle of player 1's half; face to face on a phone, player 2 gets an upside-down copy. */
	const say = (t, size, color, off = 0) => {
		const both = local() && api.touch;
		write(t, sx(CX, H * 0.75), sy(CX, H * 0.75) + off, size, color);
		if (both) write(t, sx(CX, H * 0.25), sy(CX, H * 0.25) + (wide ? off : -off), size, color, !wide);
	};
	const draw = () => {
		if (!spr || dead) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(table, 0, 0);
		base(ctx);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		if (!s) { put(1, CX, 70); put(0, CX, H - 70); put(2, CX, H / 2); return; }
		ctx.save();
		shake.apply(ctx);
		ctx.save();
		turn(ctx);
		// goal lamps on the rails, each player's on their own right-hand side
		for (let seat = 0; seat < 2; seat++) {
			for (let i = 0; i < s.to; i++) {
				const x = seat ? -RAIL / 2 : W + RAIL / 2, y = seat ? 34 + i * 17 : H - 34 - i * 17, on = i < s.score[seat];
				if (on) { ctx.globalAlpha = 0.28; disc(ctx, x, y, 6.5, COL[seat]); ctx.globalAlpha = 1; }
				disc(ctx, x, y, 3.6, on ? COL[seat] : '#0c1630');
			}
		}
		const p = s.puck, goalK = s.phase === 'play' ? 0 : clamp(s.t / 1.1, 0, 1);
		if (goalK) {
			// the scored-on goal lights up
			ctx.globalAlpha = goalK * 0.32;
			ctx.fillStyle = COL[s.scorer];
			ctx.beginPath(); ctx.arc(CX, s.scorer ? H : 0, 78 + (1 - goalK) * (calm ? 0 : 90), 0, TAU); ctx.save(); ctx.clip(); ctx.fillRect(0, 0, W, H); ctx.restore();
			ctx.globalAlpha = 1;
		}
		const sp = Math.hypot(p.vx, p.vy);
		if (s.phase === 'play' && !s.wait && sp > 160) {
			ctx.strokeStyle = s.by < 0 ? '#e2e8f0' : COL[s.by];
			ctx.lineCap = 'butt';
			let a = p;
			for (let i = 0; i < Math.min(trailN, trail.length); i++) {
				const b = trail[(trailN - 1 - i) % trail.length], q = 1 - i / trail.length;
				ctx.globalAlpha = q * q * Math.min(0.5, sp / 1700);
				ctx.lineWidth = PR * 1.7 * q;
				ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
				a = b;
			}
			ctx.globalAlpha = 1;
		}
		parts.draw(ctx);
		ctx.lineWidth = 3;
		if (s.phase === 'play' && s.wait && !s.count) {
			// serve: a ring closes on the puck in the server's colour
			ctx.strokeStyle = COL[p.y > H / 2 ? 0 : 1];
			ctx.beginPath(); ctx.arc(p.x, p.y, PR + 6 + s.wait * (calm ? 0 : 26), 0, TAU); ctx.stroke();
		} else if (s.phase === 'play' && s.sideT > HOLD - 3) {
			// possession clock
			ctx.strokeStyle = '#fb7185';
			ctx.beginPath(); ctx.arc(p.x, p.y, PR + 7, -Math.PI / 2, -Math.PI / 2 + (TAU * (HOLD - s.sideT)) / 3); ctx.stroke();
		}
		ctx.restore();
		if (s.phase === 'play') put(2, p.x, p.y);
		else if (goalK > 0.55) put(2, p.x, p.y, (goalK - 0.55) / 0.45);
		put(1, s.m[1].x, s.m[1].y);
		put(0, s.m[0].x, s.m[0].y);
		ctx.restore();
		if (s.phase === 'end' || s.phase === 'done') {
			const mine = local() ? `بازیکن ${fa(s.scorer + 1)} برد!` : s.scorer ? 'این بار ربات برد' : 'بردی!';
			write(mine, sx(CX, H / 2), sy(CX, H / 2), 40, s.scorer && !local() ? '#e8edf5' : COL[s.scorer]);
		} else if (s.phase === 'goal') {
			write(s.scorer && !local() ? 'گل خوردی' : 'گل!', sx(CX, H / 2), sy(CX, H / 2), s.scorer && !local() ? 34 : 58, COL[s.scorer]);
		} else if (s.count && !s.paused) {
			write(fa(Math.max(1, Math.ceil(s.wait / 0.6))), sx(CX, H / 2), sy(CX, H / 2), 72, '#f8fafc');
			if (s.intro) {
				const own = local();
				say(own ? 'از نیمه خودت دفاع کن' : api.touch ? 'انگشتت را روی میز بکش' : 'با موس یا جهت‌نماها بازی کن', 17, '#f8fafc', wide ? 62 : -4);
				if (!own) say('دیسک را به دروازه آبی بزن', 15, '#bae6fd', wide ? 86 : 20);
			}
		}
		if (!s.paused) floats.draw(ctx);
		if (s.paused && !ui.layerOpen) {
			ctx.fillStyle = 'rgba(8,14,28,.72)';
			ctx.fillRect(-ox / k, -oy / k, view.w / k, view.h / k);
			write('مکث', sx(CX, H / 2), sy(CX, H / 2) - 18, 40, '#f8fafc');
			write(api.touch ? 'برای ادامه ضربه بزن' : 'برای ادامه کلیک کن یا Space بزن', sx(CX, H / 2), sy(CX, H / 2) + 24, 17, '#cbd5e1');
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
		if (s.phase === 'play') { s.wait = 1.2; s.count = 3; }
		s.m.forEach((m) => { m.tx = m.x; m.ty = m.y; m.vx = m.vy = m.hx = m.hy = 0; });
		go();
	};
	const serve = (seat) => {
		s.puck = { x: CX, y: seat === 0 ? H * 0.64 : H * 0.36, vx: 0, vy: 0 };
		s.phase = 'play';
		s.wait = 0.8;
		s.count = 0;
		s.sideT = 0;
		s.by = -1;
		s.shot = false;
		trailN = 0;
	};
	const mallet = (y) => ({ x: CX, y, tx: CX, ty: y, vx: 0, vy: 0, hx: 0, hy: 0 });
	const startMatch = () => {
		stop();
		parts.clear(); floats.list.length = 0; keys.clear(); ptr.clear();
		s = {
			score: [0, 0], to: Number(mode.options && mode.options.to) || 7, m: [mallet(H - 70), mallet(70)], paused: false, intro: true, scorer: 0, t: 0,
			top: 0, saves: 0, down: 0, seenT: 0, seen: { x: CX, vx: 0 }, err: 0, cool: 0, strike: 0, aim: 0,
		};
		serve(local() && Math.random() < 0.5 ? 1 : 0); // the human opens against the bot
		s.wait = 1.8;
		s.count = 3;
		players();
		status();
		go();
	};
	const status = (t) => {
		const [a, b] = s.score, pt = s.to - 1;
		const tail = a === pt && b === pt ? 'گل آخر!' : a === pt || b === pt ? `یک گل تا برد ${a === pt ? (local() ? 'بازیکن ۱' : 'تو') : local() ? 'بازیکن ۲' : 'ربات'}` : `تا ${fa(s.to)} گل`;
		ui.status(t || `${fa(a)} بر ${fa(b)}، ${tail}`, 'turn');
	};
	const goal = (seat) => {
		const p = s.puck, won = ++s.score[seat] >= s.to;
		s.scorer = seat;
		s.phase = won ? 'end' : 'goal';
		s.t = won ? 1.5 : 1.1;
		s.intro = false;
		s.down = Math.max(s.down, s.score[1] - s.score[0]);
		shake.add(5, 0.25);
		parts.burst(clamp(p.x, G0, G1), seat ? H - 6 : 6, { n: calm ? 8 : 34, color: COL[seat], speed: 330, life: 0.8, size: 5, angle: seat ? -Math.PI / 2 : Math.PI / 2, spread: 2.4 });
		const nice = seat === 0 || local();
		api.sfx(won ? (nice ? 'level' : 'over') : nice ? 'coin' : 'hurt');
		if (mode.type === 'ai') api.setScore(s.score[0] * 300);
		players();
		status(won ? (local() ? `بازیکن ${fa(seat + 1)} برد!` : seat ? 'ربات برد' : 'بردی!') : '');
		api.save && api.save();
	};
	const kmh = (v) => fa(v / 10);
	const finish = () => {
		const [a, b] = s.score, w = s.scorer, best = s.top > 300 ? ` تندترین ضربه‌ات ${kmh(s.top)} کیلومتر بر ساعت بود.` : '';
		s.phase = 'done';
		stop();
		draw();
		if (local()) {
			const [hi, lo] = w ? [b, a] : [a, b];
			return ui.result({ title: `بازیکن ${fa(w + 1)} برد!`, text: `نتیجه: ${fa(hi)} بر ${fa(lo)}.${hi - lo < 3 ? ' چه بازی نزدیکی! یک دست دیگر؟' : ' وقت انتقام است!'}`, tone: 'win', onPrimary: () => ui.enter(mode) });
		}
		if (w === 0) {
			api.unlock('first_win');
			if (b === 0) api.unlock('clean');
			if (mode.level === 'hard') api.unlock('pro');
			const pts = Math.min(20000, a * 300 + (a - b) * 200 + { easy: 0, medium: 1500, hard: 3500 }[mode.level]);
			const how = b === 0 ? ' دروازه‌ات بسته ماند!' : s.down > 1 ? ` ${fa(s.down)} گل عقب بودی و برگشتی!` : s.saves > 2 ? ` ${fa(s.saves)} شوت را هم گرفتی.` : '';
			const tip = b > 0 && a - b < 3 ? ' دفعه بعد بعد از هر ضربه زود برگرد جلوی دروازه تا اختلاف بیشتر شود.' : mode.level !== 'hard' ? ' برای امتیاز بیشتر سطح سخت‌تر را امتحان کن.' : '';
			return api.over({ score: pts, meta: { mode: mode.level, result: 'win', summary: `${fa(a)} بر ${fa(b)} ربات را بردی.${how}${best}${tip}` } });
		}
		api.setScore(0); // no points for a loss; also puts the real record back in the HUD
		const tip = b - a <= 2 ? 'خیلی نزدیک بود! شوت را از دیواره بزن تا ربات جا بماند.' : a === 0 ? 'دسته را وسط و کمی جلوتر از دروازه نگه دار و فقط وقتی دیسک کند شد حمله کن.' : 'بعد از هر ضربه برگرد جلوی دروازه؛ بیشتر گل‌ها از ضدحمله می‌آیند.';
		ui.status('ربات برد', 'loss');
		ui.result({ title: 'ربات برد', text: `نتیجه: ${fa(b)} بر ${fa(a)}.${best} ${tip}`, tone: 'loss', onPrimary: () => ui.enter(mode) });
	};

	/* ---------------- physics ---------------- */
	const thock = (v) => { const f = 260 + v * 0.45; api.sfx([['triangle', f, f * 0.55, 0.06, clamp(v / 9000, 0.02, 0.1)]]); };
	const confine = (m, i) => {
		m.x = clamp(m.x, MR, W - MR);
		m.y = i === 0 ? clamp(m.y, H / 2 + MR, H - MR) : clamp(m.y, MR, H / 2 - MR);
	};
	/** A mallet never overlaps the puck: used while the puck is held for a serve or squeezed against a wall. */
	const block = (m, i) => {
		const p = s.puck, dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
		if (d >= HIT) return;
		const u = d || 1;
		m.x = p.x + (dx / u) * HIT;
		m.y = p.y + (d ? dy / u : i ? -1 : 1) * HIT;
		confine(m, i);
	};
	const bounce = (nx, ny, e) => {
		const p = s.puck, v = p.vx * nx + p.vy * ny;
		if (v >= 0) return;
		p.vx -= (1 + e) * v * nx;
		p.vy -= (1 + e) * v * ny;
		if (v < -140 && wallT <= 0) {
			wallT = 0.07;
			api.sfx([['sine', 190 - v * 0.1, 120, 0.05, clamp(-v / 12000, 0.015, 0.06)]]);
			if (v < -260) parts.burst(p.x - nx * PR, p.y - ny * PR, { n: calm ? 2 : 6, color: '#cbd5e1', speed: 130, life: 0.3, size: 2.5, angle: Math.atan2(ny, nx), spread: 2 });
		}
	};
	const walls = () => {
		const p = s.puck;
		if (p.y < 0 || p.y > H) { // inside the goal slot
			if (p.x < G0 + PR) { p.x = G0 + PR; bounce(1, 0, 0.5); } else if (p.x > G1 - PR) { p.x = G1 - PR; bounce(-1, 0, 0.5); }
			return;
		}
		if (p.x < PR) { p.x = PR; bounce(1, 0, 0.9); } else if (p.x > W - PR) { p.x = W - PR; bounce(-1, 0, 0.9); }
		for (const [y, ny] of ENDS) {
			const gap = (p.y - y) * ny;
			if (gap >= PR) continue;
			if (p.x <= G0 || p.x >= G1) { p.y = y + ny * PR; bounce(0, ny, 0.9); continue; }
			const gx = p.x < CX ? G0 : G1, dx = p.x - gx, dy = p.y - y, d = Math.hypot(dx, dy); // goal post
			if (d < PR && d > 0) { p.x = gx + (dx / d) * PR; p.y = y + (dy / d) * PR; bounce(dx / d, dy / d, 0.8); }
		}
	};
	const ENDS = [[0, 1], [H, -1]];
	const collide = (m, i) => {
		const p = s.puck, dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
		if (d >= HIT) return;
		const nx = d ? dx / d : 0, ny = d ? dy / d : i ? 1 : -1;
		p.x = m.x + nx * HIT;
		p.y = m.y + ny * HIT;
		const rv = (p.vx - m.hx) * nx + (p.vy - m.hy) * ny;
		if (rv < 0) {
			p.vx -= 1.88 * rv * nx;
			p.vy -= 1.88 * rv * ny;
			const sp = Math.hypot(p.vx, p.vy);
			if (sp > VMAX) { p.vx *= VMAX / sp; p.vy *= VMAX / sp; }
			if (rv < -60 && hitT <= 0) touched(i, Math.min(sp, VMAX), nx, ny, m);
		}
		walls();
		block(m, i);
	};
	const touched = (i, sp, nx, ny, m) => {
		const human = i === 0 || local();
		hitT = 0.08;
		thock(sp);
		parts.burst(m.x + nx * MR, m.y + ny * MR, { n: calm ? 3 : 4 + Math.round(sp / 90), color: COL[i], speed: 90 + sp * 0.25, life: 0.35, size: 3, angle: Math.atan2(ny, nx), spread: 2.6 });
		if (i === 0) {
			if (s.shot) {
				s.saves++;
				if (!local()) floats.add(sx(m.x, m.y), sy(m.x, m.y) - 42, 'گرفتی!', '#86efac', 18);
			}
			s.top = Math.max(s.top, sp);
			s.err = rnd(1);
		}
		if (human && sp > ROCKET && Math.hypot(m.hx, m.hy) > 250) { // a real strike, not a rebound
			api.unlock('rocket');
			shake.add(3, 0.14);
			if (!s.shot) floats.add(sx(m.x, m.y), sy(m.x, m.y) - 42, 'موشک!', '#fff', 20);
		}
		s.by = i;
		// is this shot on player 1's goal? (counts as a save when it is stopped)
		const p = s.puck;
		s.shot = i === 1 && p.vy > 320 && Math.abs(fold(p.x + (p.vx * (H - p.y)) / p.vy) - CX) < GOAL / 2;
	};
	/** Bot: reads the puck with a delay, guards its goal, and strikes through the puck when it can get behind it. */
	const think = (m, dt) => {
		const A = AI[mode.level] || AI.medium, p = s.puck, sp = Math.hypot(p.vx, p.vy);
		let tx = CX, ty = A.home, v = A.v;
		if ((s.seenT -= dt) <= 0) { s.seenT = A.lag; s.seen.x = p.y < H / 2 || p.vy < -40 ? (p.vy < -40 ? fold(p.x + (p.vx * Math.max(0, p.y - A.home)) / -p.vy) : p.x) : CX + (p.x - CX) * 0.35; }
		s.cool -= dt;
		if (s.wait) s.strike = 0;
		else if (p.y < H / 2 + 6) {
			if (p.y < m.y - 6 && s.strike <= 0) { // the puck slipped behind: come back on the goal side
				if (Math.abs(p.x - m.x) < HIT + 4 && p.y > MR) { tx = p.x + (p.x > CX ? -1 : 1) * (HIT + 10); ty = m.y - 10; } else { tx = sp < 60 ? p.x : CX + (p.x - CX) * 0.4; ty = MR; }
			} else if (s.strike > 0 || (s.cool <= 0 && sp < A.v * 1.5)) {
				if (s.strike <= 0 && !s.aim) s.aim = clamp(CX + rnd(GOAL * 0.3) + rnd(A.err), 30, W - 30) + (Math.random() < A.bank ? (p.x < CX ? -W : W) : 0);
				const gx = s.aim > W ? 2 * W - s.aim : s.aim < 0 ? -s.aim : s.aim, bank = s.aim > W || s.aim < 0;
				const ax = bank ? (p.x < CX ? -gx : 2 * W - gx) : gx, dx = ax - p.x, dy = H - p.y, d = Math.hypot(dx, dy);
				if (s.strike > 0) {
					s.strike -= dt;
					tx = p.x + (dx / d) * 8; ty = p.y + (dy / d) * 8; v = A.hit;
					if (s.strike <= 0 || s.by === 1) { s.strike = 0; s.cool = A.cool; s.aim = 0; }
				} else {
					tx = clamp(p.x + p.vx * 0.08 - (dx / d) * (HIT + 14), MR, W - MR);
					ty = clamp(p.y + p.vy * 0.08 - (dy / d) * (HIT + 14), MR, H / 2 - MR);
					if (Math.hypot(tx - m.x, ty - m.y) < 9) { s.strike = 0.25; s.by = -1; }
				}
			} else tx = s.seen.x + s.err * A.err;
		} else {
			tx = s.seen.x + (p.vy < -40 ? s.err * A.err : 0);
			s.aim = 0;
		}
		const ex = tx - m.x, ey = ty - m.y, e = Math.hypot(ex, ey) || 1, q = Math.min(e, v * dt);
		m.tx = m.x + (ex / e) * q;
		m.ty = m.y + (ey / e) * q;
	};
	const KEYMAP = [{ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }];
	const steer = (m, i, dt) => {
		let x = 0, y = 0;
		for (const set of local() ? [KEYMAP[i]] : KEYMAP) for (const c in set) if (keys.has(c)) { x += set[c][0]; y += set[c][1]; }
		x = Math.sign(x); y = Math.sign(y);
		m.key = x || y ? Math.min(1, (m.key || 0.35) + dt * 7) : 0; // short ramp: a tap is a small, exact move
		if (!m.key) return;
		const v = (KEY_V * m.key * dt) / Math.hypot(x, y);
		m.tx = m.x + (wide ? -y : x) * v; // screen direction → table direction
		m.ty = m.y + (wide ? x : y) * v;
	};
	const step = (dt) => {
		const p = s.puck;
		s.m.forEach((m, i) => {
			if (i === 1 && !local()) think(m, dt);
			else steer(m, i, dt);
			m.tx = clamp(m.tx, MR, W - MR);
			m.ty = i === 0 ? clamp(m.ty, H / 2 + MR, H - MR) : clamp(m.ty, MR, H / 2 - MR);
			const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), v = d ? Math.min(d / dt, MALLET_V) / d : 0;
			m.vx = dx * v;
			m.vy = dy * v;
			// impact speed is smoothed: pointer events and frames do not arrive in step
			const f = 1 - Math.exp(-dt / 0.02);
			m.hx += (m.vx - m.hx) * f;
			m.hy += (m.vy - m.hy) * f;
		});
		if (s.phase !== 'play') {
			for (const m of s.m) { m.x += m.vx * dt; m.y += m.vy * dt; }
			s.t -= dt;
			if (s.t <= 0) s.phase === 'end' ? finish() : serve(s.scorer ? 0 : 1);
			return;
		}
		if (s.wait) {
			s.wait = Math.max(0, s.wait - dt);
			const n = Math.ceil(s.wait / 0.6);
			if (s.count && n < s.count) { api.sfx(n ? 'type' : 'flip'); s.count = n; if (!n) s.intro = false; }
		}
		const held = s.wait > 0, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
		for (let j = 0; j < n; j++) {
			s.m.forEach((m, i) => { m.x += m.vx * h; m.y += m.vy * h; if (held) block(m, i); });
			if (held) continue;
			p.x += p.vx * h;
			p.y += p.vy * h;
			if (p.y < PR && p.x > G0 && p.x < G1) p.vy -= 60 * h; // a puck resting on the line tips in
			else if (p.y > H - PR && p.x > G0 && p.x < G1) p.vy += 60 * h;
			walls();
			s.m.forEach(collide);
			if (p.y < -PR) return goal(0);
			if (p.y > H + PR) return goal(1);
		}
		if (held) return;
		const drag = Math.exp(-0.3 * dt);
		p.vx *= drag;
		p.vy *= drag;
		const side = p.y > H / 2 ? 0 : 1;
		if (side !== s.side) { s.side = side; s.sideT = 0; if (side) s.shot = false; }
		if ((s.sideT += dt) > HOLD) {
			serve(1 - side);
			s.wait = 1.1;
			api.sfx('wrong');
			floats.add(sx(CX, H / 2), sy(CX, H / 2), '۷ ثانیه شد؛ دیسک عوض شد', '#fecdd3', 18);
		}
		if ((trailT += dt) > 1 / 90) { trailT = 0; const t = trail[trailN++ % trail.length]; t.x = p.x; t.y = p.y; }
	};
	const loop = (now) => {
		if (!running) return;
		const dt = Math.min(1 / 25, (now - last) / 1000);
		raf = requestAnimationFrame(loop);
		if (dt < 0.001) return; // the first frame can carry a time stamp from before start()
		last = now;
		hitT -= dt;
		wallT -= dt;
		shake.update(dt);
		parts.update(dt);
		floats.update(dt);
		step(dt);
		if (running) draw();
	};

	/* ---------------- input ---------------- */
	const aimAt = (e, seat) => {
		const w = cv.toWorld(e.clientX, e.clientY), X = (w.x * view.scale - ox) / k, Y = (w.y * view.scale - oy) / k, m = s.m[seat];
		m.tx = wide ? W - Y : X;
		m.ty = (wide ? X : Y) + (e.pointerType === 'touch' ? (seat ? 26 : -26) : 0); // keep the mallet visible above the finger
	};
	L.on(canvas, 'pointerdown', (e) => {
		if (!live()) return;
		if (s.paused) return unhold();
		if (e.pointerType === 'mouse') return aimAt(e, 0);
		const w = cv.toWorld(e.clientX, e.clientY), y = wide ? (w.x * view.scale - ox) / k : (w.y * view.scale - oy) / k;
		const seat = local() && y < H / 2 ? 1 : 0;
		if ([...ptr.values()].includes(seat)) return; // one finger per player
		ptr.set(e.pointerId, seat);
		try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
		aimAt(e, seat);
	});
	L.on(window, 'pointermove', (e) => {
		if (!live() || s.paused) return;
		if (e.pointerType === 'mouse') aimAt(e, 0);
		else if (ptr.has(e.pointerId)) aimAt(e, ptr.get(e.pointerId));
	});
	['pointerup', 'pointercancel'].forEach((t) => L.on(window, t, (e) => ptr.delete(e.pointerId)));
	L.on(window, 'keydown', (e) => {
		if (!live() || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,button,a,dialog'))) return;
		const c = e.code;
		if (c === 'KeyP' && !e.repeat) return s.paused ? unhold() : hold();
		if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
		if (s.paused) { if ((c === 'Space' || c === 'Enter') && !e.repeat) unhold(); return; }
		keys.add(c);
	});
	L.on(window, 'keyup', (e) => keys.delete(e.code));
	// The shell does not auto-pause match engines, so this one looks after itself.
	L.on(window, 'blur', hold);
	L.on(document, 'visibilitychange', () => document.hidden && hold());
	const menuWatch = new MutationObserver(() => (ui.layerOpen ? hold() : unhold()));
	menuWatch.observe(ui.root.querySelector('[data-layer]'), { attributes: true, attributeFilter: ['hidden'] });

	fit(view);
	loadFont().then(() => !running && draw());

	const inst = {
		noAutoPause: true,
		get state() { return s; }, // read by the QC tests
		start(opts = {}) { stop(); s = null; ui.start(opts); },
		pause: hold,
		resume: unhold,
		serialize: () => (live() && s.phase !== 'end' ? { v: 1, score: s.score, top: s.top, saves: s.saves, down: s.down } : null),
		restore(d) {
			if (!s || !d || d.v !== 1 || !Array.isArray(d.score)) return;
			const n = d.score.map((x) => clamp(Math.floor(Number(x)) || 0, 0, s.to - 1));
			Object.assign(s, { score: [n[0] || 0, n[1] || 0], top: Number(d.top) || 0, saves: Number(d.saves) || 0, down: Number(d.down) || 0, intro: false });
			players();
			status();
			draw();
		},
		destroy() { dead = true; stop(); L.off(); menuWatch.disconnect(); cv.destroy(); ui.destroy(); },
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
