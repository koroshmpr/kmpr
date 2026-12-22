/**
 * «پرتاب سه‌امتیازی» — side-view basketball, pull back anywhere and release (slingshot); arrows + Space on a keyboard.
 * Solo: 60 s that start with the first throw. Swish = 3, off the rim/board = 2, every 5th ball is golden (double).
 * 2–4 players: 6 rounds, turns alternate on one device; everybody gets the same spot and hoop in a round.
 * Physics runs in fixed 1/240 s steps, so a throw is identical at every frame rate and always follows the preview.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas } from '../lib/canvas.js';
import { fa, listeners, rand, clamp, loadFont, FONT } from '../lib/util.js';
import { Particles, FloatTexts, Shake } from '../lib/fx.js';

export const achievements = CATALOG.basket.achievements;
const VH = 540, FLOOR = VH - 64, G = 1500, BR = 16, RIM = 37, GAP = 15, BOARD_W = 9, BOARD_H = 96, RIM_Y = 215;
const STEP = 1 / 240, PULL = 6.5, V_MAX = 1700, V_MIN = 260;
const SOLO_T = 60, SHOTS = 6, RACK = 5, SCORE_CAP = 18000; // server cap: 300 points/s
const GOLD = '#fde047', ORANGE = '#f97316', AMBER = '#fbbf24';
const COLORS = ['#f59e0b', '#38bdf8', '#fb7185', '#4ade80'];
const TAU = Math.PI * 2;
const SFX = {
	rim: [['triangle', 620, 380, 0.09, 0.08]],
	board: [['sine', 170, 90, 0.1, 0.12]],
	bounce: [['sine', 120, 60, 0.09, 0.09]],
	swish: [['noise', 0, 0, 0.16, 0.05], ['triangle', 784, 1175, 0.16, 0.06, 0.03]],
	in: [['noise', 0, 0, 0.12, 0.04], ['triangle', 587, 784, 0.12, 0.06, 0.03]],
	gold: [['triangle', 784, 784, 0.08, 0.07], ['triangle', 988, 988, 0.08, 0.07, 0.07], ['triangle', 1319, 1319, 0.2, 0.07, 0.14]],
	tick: [['square', 880, 880, 0.03, 0.025]],
	horn: [['sawtooth', 196, 190, 0.5, 0.06], ['sawtooth', 247, 240, 0.5, 0.05]],
};
let current = null;

/** Pre-rendered ball: shading + seams (rotated when drawn). */
function ballSprite(color) {
	const c = document.createElement('canvas');
	const R = 48;
	c.width = c.height = R * 2 + 4;
	const x = c.getContext('2d');
	x.translate(R + 2, R + 2);
	x.beginPath();
	x.arc(0, 0, R, 0, TAU);
	x.fillStyle = color;
	x.fill();
	x.save();
	x.clip();
	x.strokeStyle = 'rgba(30,14,4,.62)';
	x.lineWidth = 5;
	x.beginPath();
	x.moveTo(-R, 0);
	x.lineTo(R, 0);
	x.moveTo(0, -R);
	x.lineTo(0, R);
	x.stroke();
	for (const s of [-1, 1]) {
		x.beginPath();
		x.arc(s * R * 1.32, 0, R * 0.92, 0, TAU);
		x.stroke();
	}
	x.restore();
	return c;
}

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = api.reducedMotion;
	const fx = new Particles(120);
	const floats = new FloatTexts();
	const shake = new Shake(!calm);
	const sprites = {};
	const ballImg = (c) => (sprites[c] ||= ballSprite(c));
	const bg = document.createElement('canvas');
	let shadeG = null;
	let s = null, raf = 0, last = 0, acc = 0, drag = null, dead = false, ready = false, lastN = 0;
	const keys = new Set();
	const kb = { on: false, a: 1.12, p: 900 };
	// Court geometry in world units, recomputed on every resize.
	const geo = { l: 0, span: 0, ball: 0, spot: 0, hoop: 0, amp: 0 };

	const layout = (view) => {
		const span = Math.min(view.vw, 760);
		const l = (view.vw - span) / 2;
		geo.l = l;
		geo.span = span;
		geo.ball = l + Math.max(50, span * 0.15);
		geo.spot = Math.max(26, span * 0.2);
		geo.hoop = l + span - 66;
		geo.amp = clamp((geo.hoop - geo.ball - geo.spot - 84) / 2, 0, 58);
	};
	const cv = createCanvas(stage, {
		vh: VH,
		onResize: (view) => {
			if (!ready) return;
			const before = geo.hoop - geo.ball;
			layout(view);
			paintBg(view);
			// The court changed under a flying ball (rotation): give the ball back instead of a random miss.
			if (s && s.ball && Math.abs(geo.hoop - geo.ball - before) > 2) {
				drag = null;
				s.old.length = 0;
				placeBall();
			}
			draw();
		},
	});
	const { ctx, view } = cv;
	cv.canvas.style.touchAction = 'none';
	cv.canvas.setAttribute('aria-label', 'زمین بسکتبال: برای پرتاب بکش و رها کن، یا با کلیدهای جهت نشانه بگیر و فاصله را بزن');

	/* --- Player-count picker + «change players» chip (replays only, until the first throw) --- */
	const pick = document.createElement('div');
	pick.className = 'bk-pick';
	pick.hidden = true;
	pick.innerHTML = `<div class="bk-pick__card">
		<p class="bk-pick__t">چند نفر بازی می‌کنید؟</p>
		<button type="button" class="bk-pick__solo" data-n="1"><b>تک‌نفره</b><span>${fa(SOLO_T)} ثانیه، هر چند سبد که بتوانی</span></button>
		<div class="bk-pick__row">${[2, 3, 4].map((n) => `<button type="button" data-n="${n}"><b>${fa(n)}</b><span>نفره</span></button>`).join('')}</div>
		<p class="bk-pick__h">چندنفره: هر نفر ${fa(SHOTS)} پرتاب، نوبتی روی همین دستگاه</p>
		<ul class="bk-pick__r"><li><i>${fa(3)}</i> توری تمیز</li><li><i>${fa(2)}</i> با حلقه یا تخته</li><li class="is-gold"><i dir="ltr">×${fa(2)}</i> توپ طلایی</li></ul>
	</div>`;
	const swap = document.createElement('button');
	swap.type = 'button';
	swap.className = 'bk-swap';
	swap.hidden = true;
	swap.textContent = 'تغییر تعداد بازیکن';
	stage.append(pick, swap);

	/* --- State --- */
	const solo = () => s.n === 1;
	const made = () => (solo() ? s.pts[0] : 0);
	const round = () => Math.min(...s.shots);
	const isGold = () => (solo() ? s.thrown % RACK === RACK - 1 : s.shots[s.turn] === SHOTS - 1);
	/** Difficulty: 0 calm → 1 new spot after every basket → 2 sliding hoop → 3 hoop height changes too. */
	const tier = () => {
		if (!solo()) return Math.min(3, Math.floor(round() / 1.5));
		const p = made();
		return p >= 36 ? 3 : p >= 20 ? 2 : p >= 9 ? 1 : 0;
	};
	const hoopX = () => geo.hoop - (s ? s.amp * geo.amp * (1 - Math.cos(s.ph)) : 0);
	const hoopY = () => (s ? s.hy : RIM_Y);
	const ballX = () => geo.ball + s.spot * geo.spot;
	const BALL_Y = FLOOR - 46;
	const placeBall = () => {
		s.ball = { x: ballX(), y: BALL_Y, vx: 0, vy: 0, r: s.ball ? s.ball.r : 0, live: false, touch: false, gold: isGold(), t: 0, pop: 0 };
		s.trail = 0;
	};
	/** Next challenge: called when a basket is made (solo) or a round starts (multi). */
	const nextSpot = () => {
		const t = tier();
		if (t >= 1) {
			let v = Math.random();
			if (Math.abs(v - s.spot) < 0.3) v = (v + 0.5) % 1;
			s.spot = v;
		}
		s.ampT = t >= 2 ? clamp(solo() ? 0.45 + (made() - 20) / 50 : 0.4 + round() * 0.1, 0, 1) : 0;
		s.hyT = t >= 3 ? RIM_Y + rand(-28, 34) : RIM_Y;
		if (solo() && t > s.tier) {
			s.tier = t;
			say(t === 1 ? 'جای توپ عوض می‌شود' : t === 2 ? 'سبد راه افتاد!' : 'ارتفاع سبد هم عوض می‌شود', '#7dd3fc', 1.6);
		}
	};
	const fresh = (n) => ({
		n, t: 0, left: SOLO_T, go: false, turn: 0, tier: 0, over: false, endT: 0,
		shots: Array(n).fill(0), pts: Array(n).fill(0), streak: Array(n).fill(0), bestStreak: 0,
		thrown: 0, baskets: 0, swishes: 0, short: 0, long: 0,
		spot: 0, ph: 0, amp: 0, ampT: 0, hy: RIM_Y, hyT: RIM_Y,
		msg: '', msgC: AMBER, msgT: 0, banner: 0, net: 0, netV: 0, flash: 0, ball: null, old: [], trail: 0,
	});
	const begin = (n, replay = false) => {
		lastN = n;
		pick.hidden = true;
		s = fresh(n);
		drag = null;
		kb.on = false;
		keys.clear();
		fx.clear();
		floats.list.length = 0;
		api.setScore(0);
		placeBall();
		if (n > 1) s.banner = 1.4;
		swap.hidden = !replay; // pointless right after the picker, and it sits where a thumb starts the first pull
		hud();
		stage.focus({ preventScroll: true });
		loop();
	};
	const openPick = () => {
		cancelAnimationFrame(raf);
		s = null;
		drag = null;
		swap.hidden = true;
		draw();
		pick.hidden = false;
		if (!api.touch) (pick.querySelector(`[data-n="${lastN || 1}"]`) || pick.querySelector('button')).focus({ preventScroll: true });
	};
	const hud = () => {
		if (solo()) api.hud({ level: s.streak[0], levelLabel: 'پیاپی', extra: fa(Math.max(0, Math.ceil(s.left))), extraLabel: 'زمان' });
		else api.hud({ level: `بازیکن ${fa(s.turn + 1)}`, levelLabel: 'نوبت', extra: `${fa(Math.min(SHOTS, s.shots[s.turn] + 1))} از ${fa(SHOTS)}`, extraLabel: 'پرتاب' });
	};
	const say = (m, c = AMBER, t = 1) => { s.msg = m; s.msgC = c; s.msgT = t; };

	/* --- Shot result --- */
	const basket = (h) => {
		const b = s.ball;
		const swish = !b.touch;
		const p = (swish ? 3 : 2) * (b.gold ? 2 : 1);
		const w = s.turn;
		s.pts[w] += p;
		s.streak[w]++;
		s.bestStreak = Math.max(s.bestStreak, s.streak[w]);
		s.baskets++;
		if (swish) s.swishes++;
		s.netV = 9;
		s.flash = 1;
		api.sfx(b.gold ? SFX.gold : swish ? SFX.swish : SFX.in);
		say(swish ? 'توری تمیز!' : s.streak[w] >= 3 ? 'دست داغ!' : 'سبد!', b.gold ? GOLD : AMBER);
		floats.add(h.x - 10, h.y - 34, `\u2066+${fa(p)}\u2069`, b.gold ? GOLD : '#fff', Math.max(28, fs(20)));
		fx.burst(h.x, h.y + 26, { n: calm ? 6 : swish ? 22 : 12, color: b.gold ? GOLD : swish ? '#fff7ed' : ORANGE, speed: 190, gravity: 420, size: 4 });
		if (swish) shake.add(2.5, 0.14);
		api.unlock('first');
		if (swish) api.unlock('swish');
		if (s.streak[w] >= 5) api.unlock('streak5');
		if (solo() && s.pts[0] >= 40) api.unlock('p40');
		api.setScore(Math.min(SCORE_CAP, Math.max(...s.pts) * 100));
		done(true);
	};
	const miss = () => {
		const b = s.ball;
		s.streak[s.turn] = 0;
		if (b.side < 0) s.short++;
		else if (b.side > 0) s.long++;
		say(b.touch ? 'خورد به حلقه!' : b.side < 0 ? 'کوتاه بود' : b.side > 0 ? 'بلند بود' : 'نشد!', '#cbd5e1');
		done(false);
	};
	/** The throw is decided: the old ball keeps bouncing as decoration, the next one is ready at once. */
	const done = (ok) => {
		const b = s.ball;
		if (s.old.length > 3) s.old.shift();
		s.old.push({ x: b.x, y: b.y, vx: ok ? b.vx * 0.35 : b.vx, vy: b.vy, r: b.r, c: ballColor(b), life: 1.1 });
		s.thrown++;
		if (!solo()) {
			s.shots[s.turn]++;
			if (s.shots.every((x) => x >= SHOTS)) return end();
			s.turn = (s.turn + 1) % s.n;
			s.banner = 1.1;
			if (s.turn === 0) nextSpot();
		} else if (s.left <= 0) return end();
		else if (ok) nextSpot();
		placeBall();
		hud();
	};
	const end = () => {
		s.over = true;
		s.ball = null;
		drag = null;
		s.endT = 0.9;
		hud();
		if (solo()) api.sfx(SFX.horn);
	};
	const finish = () => {
		cancelAnimationFrame(raf);
		const best = Math.max(...s.pts);
		if (solo()) {
			const acc = s.thrown ? s.baskets / s.thrown : 0;
			const tip = !s.baskets ? 'دفعه بعد: بیشتر رو به پایین بکش تا توپ قوس بلندتری بگیرد.'
				: s.short > s.long + 1 ? 'بیشتر توپ‌ها کوتاه بود؛ دفعه بعد کمی بیشتر بکش.'
				: s.long > s.short + 1 ? 'بیشتر توپ‌ها بلند بود؛ دفعه بعد کمی کمتر بکش.'
				: acc > 0.7 ? 'دقتت عالی است؛ سریع‌تر پرتاب کن تا توپ طلایی بیشتری بگیری.'
				: 'قوس بلندتر یعنی توری تمیز بیشتر، هر کدام ۳ امتیاز.';
			const head = s.baskets ? `${fa(s.pts[0])} امتیاز با ${fa(s.baskets)} سبد از ${fa(s.thrown)} پرتاب؛ ${s.swishes ? `${fa(s.swishes)} توری تمیز و ` : ''}بهترین زنجیره ${fa(s.bestStreak)} سبد.` : `از ${fa(s.thrown)} پرتاب، این بار سبدی نشد.`;
			return api.over({ score: Math.min(SCORE_CAP, s.pts[0] * 100), meta: { summary: `${head} ${tip}` } });
		}
		const win = s.pts.map((p, i) => (p === best ? fa(i + 1) : 0)).filter(Boolean);
		const table = s.pts.map((p, i) => `بازیکن ${fa(i + 1)}: ${fa(p)}`).join('، ');
		const head = !best ? 'این بار کسی سبد نزد.' : win.length === 1 ? `بازیکن ${win[0]} برد!` : win.length === s.n ? 'همه مساوی شدید!' : `بازیکن ${win.join(' و ')} مساوی شدند.`;
		api.over({ score: best * 100, meta: { result: best ? 'win' : 'draw', summary: `${head} ${table}. توپ آخر هر نفر طلایی است و دو برابر حساب می‌شود.` } });
	};

	/* --- Throw --- */
	const limit = (vx, vy) => {
		const m = Math.hypot(vx, vy);
		const k = m > V_MAX ? V_MAX / m : 1;
		return { vx: vx * k, vy: vy * k, ok: m >= V_MIN && vy < -120 };
	};
	const aim = () => {
		if (drag) return limit((drag.sx - drag.x) * PULL, (drag.sy - drag.y) * PULL);
		return kb.on ? limit(Math.cos(kb.a) * kb.p, -Math.sin(kb.a) * kb.p) : null;
	};
	const shoot = (v) => {
		const b = s.ball;
		if (!b || b.live || !v || !v.ok) return;
		Object.assign(b, { x: ballX(), y: BALL_Y, vx: v.vx, vy: v.vy, live: true, t: 0, side: 0 });
		s.trail = 0;
		s.go = true;
		swap.hidden = true;
		api.sfx('jump');
	};
	const bounceOff = (b, nx, ny, e) => {
		const rv = b.vx * nx + b.vy * ny;
		if (rv < 0) { b.vx -= (1 + e) * rv * nx; b.vy -= (1 + e) * rv * ny; }
		return -rv;
	};
	/** Circle vs. axis-aligned box; returns the impact speed or 0. */
	const hitBox = (b, x0, y0, x1, y1, rad, e) => {
		const px = clamp(b.x, x0, x1), py = clamp(b.y, y0, y1);
		let dx = b.x - px, dy = b.y - py;
		const d = Math.hypot(dx, dy);
		if (d >= rad) return 0;
		if (d < 0.001) { dx = -1; dy = 0; } else { dx /= d; dy /= d; }
		b.x = px + dx * rad;
		b.y = py + dy * rad;
		return Math.max(0.01, bounceOff(b, dx, dy, e));
	};
	/** One fixed physics step of the ball in play. Returns true when the throw is decided. */
	const fly = (b) => {
		const hx = hoopX(), hy = hoopY();
		const py = b.y;
		b.vy += G * STEP;
		b.x += b.vx * STEP;
		b.y += b.vy * STEP;
		b.t += STEP;
		b.r += b.vx * STEP * 0.03;
		const bx = hx + RIM + GAP;
		const rim = Math.max(hitBox(b, hx - RIM, hy, hx - RIM, hy, BR + 3, 0.55), hitBox(b, hx + RIM, hy, bx, hy, BR + 3, 0.55));
		const board = hitBox(b, bx, hy - BOARD_H, bx + BOARD_W, hy + 14, BR, 0.55);
		if (rim || board) {
			b.touch = true;
			if (rim > 60 || board > 60) api.sfx(rim > board ? SFX.rim : SFX.board);
			if (rim > 60) s.netV += 2;
		}
		if (Math.abs(b.x - hx) < RIM - 2) {
			if (py < hy && b.y >= hy && b.vy > 0) { basket({ x: hx, y: hy }); return true; }
			// The net stops a ball that comes up through the ring: no basket from below.
			if (py >= hy && b.y < hy && b.vy < 0) { b.y = hy + 1; b.vy = 120; b.touch = true; s.netV += 4; api.sfx(SFX.rim); }
		}
		if (b.vy > 0 && py < hy && b.y >= hy) b.side = b.x < hx ? -1 : 1;
		if ((b.vy > 0 && b.y > hy + 70) || b.x < -80 || b.x > view.vw + 80 || b.t > 4.5) { miss(); return true; }
		return false;
	};
	const dropOld = (dt) => {
		for (let i = s.old.length - 1; i >= 0; i--) {
			const o = s.old[i];
			o.life -= dt;
			if (o.life <= 0) { s.old.splice(i, 1); continue; }
			o.vy += G * dt;
			o.x += o.vx * dt;
			o.y += o.vy * dt;
			o.r += o.vx * dt * 0.03;
			if (o.y > FLOOR - BR + 8 && o.vy > 0) {
				o.y = FLOOR - BR + 8;
				if (o.vy > 260) api.sfx(SFX.bounce);
				o.vy *= -0.55;
				o.vx *= 0.8;
			}
		}
	};

	/* --- Update --- */
	const TR = 14;
	const trail = new Float32Array(TR * 2);
	const step = (dt) => {
		s.t += dt;
		s.msgT -= dt;
		s.banner -= dt;
		s.flash = Math.max(0, s.flash - dt * 2.5);
		s.netV += (-s.net * 260 - s.netV * 9) * dt;
		s.net = clamp(s.net + s.netV * dt, -0.6, 0.9);
		fx.update(dt);
		floats.update(dt);
		shake.update(dt);
		dropOld(dt);
		if (s.over) {
			s.endT -= dt;
			if (s.endT <= 0) finish();
			return;
		}
		if (solo() && s.go && s.left > 0) {
			const b4 = Math.ceil(s.left);
			s.left = Math.max(0, s.left - dt);
			const now = Math.ceil(s.left);
			if (now !== b4) {
				hud();
				if (now <= 5 && now > 0) api.sfx(SFX.tick);
			}
		}
		if (keys.size && !s.ball.live) {
			kb.on = true;
			const k = keys.has('Shift') ? 0.3 : 1;
			kb.a = clamp(kb.a + ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * 0.7 * k * dt, 0.5, 1.5);
			kb.p = clamp(kb.p + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * 420 * k * dt, 500, V_MAX);
		}
		s.ball.pop = Math.min(1, s.ball.pop + dt * 6);
		acc += dt;
		while (acc >= STEP) {
			acc -= STEP;
			s.amp += (s.ampT - s.amp) * STEP * 1.5;
			s.hy += (s.hyT - s.hy) * STEP * 5;
			if (s.amp > 0.001) s.ph += STEP * (0.9 + s.amp * 0.6);
			if (s.ball.live && fly(s.ball)) { acc = 0; break; }
		}
		if (s.over) return;
		if (s.ball.live) {
			const i = (s.trail++ % TR) * 2;
			trail[i] = s.ball.x;
			trail[i + 1] = s.ball.y;
		} else if (solo() && s.left <= 0) end();
	};

	/* --- Drawing --- */
	const fs = (n) => Math.max(n, 12 / view.scale); // never below 12 CSS px
	const font = (w, n) => { ctx.font = `${w} ${n}px ${FONT}`; };
	const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
	const ballColor = (b) => (b.gold ? GOLD : s.n > 1 ? COLORS[s.turn] : ORANGE);

	/** Static arena, painted once per size. */
	const paintBg = (v) => {
		const k = v.dpr * v.scale;
		bg.width = Math.max(1, Math.round(v.w * v.dpr));
		bg.height = Math.max(1, Math.round(v.h * v.dpr));
		const c = bg.getContext('2d', { alpha: false });
		c.setTransform(k, 0, 0, k, 0, 0);
		const W = v.vw, mid = W / 2;
		let g = c.createLinearGradient(0, 0, 0, FLOOR);
		g.addColorStop(0, '#0a1122');
		g.addColorStop(1, '#1b2a4a');
		c.fillStyle = g;
		c.fillRect(0, 0, W, VH);
		// stands: rows of quiet silhouettes (deterministic, so a resize does not reshuffle them)
		for (let row = 0; row < 4; row++) {
			const y = FLOOR - 112 + row * 26;
			c.fillStyle = ['#17233f', '#1a2847', '#1e2d50', '#22335a'][row];
			c.fillRect(0, y + 9, W, 40);
			for (let i = -1, x = (row % 2) * 12; x < W + 20; x += 24, i++) {
				const n = (Math.sin(i * 12.99 + row * 78.2) * 43758.5) % 1;
				if (Math.abs(n) < 0.16) continue;
				c.beginPath();
				c.arc(x + n * 5, y + n * 3, 6.5, 0, TAU);
				c.fill();
				rr(c, x - 9 + n * 5, y + 6, 18, 24, 7);
				c.fill();
			}
		}
		// barrier in front of the crowd
		c.fillStyle = '#111c33';
		c.fillRect(0, FLOOR - 22, W, 22);
		c.fillStyle = 'rgba(251,191,36,.55)';
		c.fillRect(0, FLOOR - 22, W, 2);
		// lights
		for (const x of W > 500 ? [W * 0.18, mid, W * 0.82] : [W * 0.25, W * 0.8]) {
			g = c.createRadialGradient(x, -20, 10, x, -20, 330);
			g.addColorStop(0, 'rgba(191,219,254,.2)');
			g.addColorStop(1, 'rgba(191,219,254,0)');
			c.fillStyle = g;
			c.fillRect(0, 0, W, 320);
		}
		// wooden floor with a painted key under the hoop
		g = c.createLinearGradient(0, FLOOR, 0, VH);
		g.addColorStop(0, '#b06a35');
		g.addColorStop(1, '#7a4320');
		c.fillStyle = g;
		c.fillRect(0, FLOOR, W, VH - FLOOR);
		c.strokeStyle = 'rgba(60,28,10,.35)';
		c.lineWidth = 1;
		c.beginPath();
		for (let i = -12; i <= 12; i++) { c.moveTo(mid + i * 60, FLOOR); c.lineTo(mid + i * 105, VH); }
		c.moveTo(0, FLOOR + 20);
		c.lineTo(W, FLOOR + 20);
		c.stroke();
		c.fillStyle = 'rgba(16,34,70,.55)';
		c.beginPath();
		c.ellipse(geo.hoop - 20, FLOOR + 30, 88, 20, 0, 0, TAU);
		c.fill();
		c.strokeStyle = 'rgba(255,247,237,.6)';
		c.lineWidth = 2.5;
		c.stroke();
		c.fillStyle = 'rgba(255,247,237,.7)';
		c.fillRect(0, FLOOR, W, 2);
	};
	const shadow = (x, y, k = 1) => {
		const h = clamp(1 - (FLOOR - y) / 460, 0.15, 1) * k;
		ctx.fillStyle = `rgba(20,8,2,${(0.4 * h).toFixed(2)})`;
		ctx.beginPath();
		ctx.ellipse(x, FLOOR + 10, 10 + 12 * h, 3 + 3 * h, 0, 0, TAU);
		ctx.fill();
	};
	const putBall = (x, y, r, c, k = 1) => {
		const R = BR * k;
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(r);
		ctx.drawImage(ballImg(c), -R, -R, R * 2, R * 2);
		ctx.rotate(-r);
		// light stays at the top-left while the seams turn
		shadeG ||= (() => {
			const g = ctx.createRadialGradient(-6, -7, 1, 0, 0, BR);
			g.addColorStop(0, 'rgba(255,255,255,.5)');
			g.addColorStop(0.45, 'rgba(255,255,255,0)');
			g.addColorStop(1, 'rgba(40,10,0,.4)');
			return g;
		})();
		ctx.scale(k, k);
		ctx.fillStyle = shadeG;
		ctx.beginPath();
		ctx.arc(0, 0, BR, 0, TAU);
		ctx.fill();
		ctx.restore();
	};
	const hoopBack = (x, y) => {
		const bx = x + RIM + GAP;
		// ceiling mount
		ctx.fillStyle = '#2b3b60';
		ctx.fillRect(bx + 12, 0, 8, y - 20);
		ctx.fillRect(bx + 4, y - 64, 14, 6);
		ctx.fillRect(bx + 4, y - 24, 14, 6);
		ctx.fillStyle = '#3a4e7c';
		ctx.fillRect(bx + 12, 0, 2.5, y - 20);
		// backboard, seen from the side
		rr(ctx, bx, y - BOARD_H, BOARD_W, BOARD_H + 14, 3);
		ctx.fillStyle = '#f1f5f9';
		ctx.fill();
		ctx.fillStyle = s && s.flash ? AMBER : '#94a3b8';
		ctx.fillRect(bx + BOARD_W - 3, y - BOARD_H + 3, 3, BOARD_H + 8);
		ctx.fillStyle = ORANGE;
		ctx.fillRect(bx, y - 52, 3, 34);
		// far half of the ring
		ctx.strokeStyle = '#b4430c';
		ctx.lineWidth = 4;
		ctx.beginPath();
		ctx.ellipse(x, y, RIM, 7, 0, Math.PI, TAU);
		ctx.stroke();
	};
	const hoopFront = (x, y) => {
		const n = s ? s.net : 0;
		const H = 46 + n * 16;
		ctx.strokeStyle = 'rgba(241,245,249,.88)';
		ctx.lineWidth = 1.8;
		ctx.beginPath();
		const px = (u, v) => x + (u * 2 - 1) * RIM * (1 - 0.46 * v + n * 0.22 * Math.sin(v * Math.PI));
		const py = (u, v) => y + Math.sin(u * Math.PI) * 6 * (1 - v * 0.6) + v * H;
		for (let i = 0; i < 6; i++) {
			for (let j = 0; j < 3; j++) {
				// diamond mesh: every strand zig-zags one cell per row
				const a = i / 6, b = (i + 1) / 6, v0 = j / 3, v1 = (j + 1) / 3;
				ctx.moveTo(px(j % 2 ? b : a, v0), py(j % 2 ? b : a, v0));
				ctx.lineTo(px((a + b) / 2, (v0 + v1) / 2), py((a + b) / 2, (v0 + v1) / 2));
				ctx.lineTo(px(j % 2 ? a : b, v0), py(j % 2 ? a : b, v0));
				ctx.moveTo(px((a + b) / 2, (v0 + v1) / 2), py((a + b) / 2, (v0 + v1) / 2));
				ctx.lineTo(px(a, v1), py(a, v1));
				ctx.moveTo(px((a + b) / 2, (v0 + v1) / 2), py((a + b) / 2, (v0 + v1) / 2));
				ctx.lineTo(px(b, v1), py(b, v1));
			}
		}
		ctx.stroke();
		ctx.strokeStyle = ORANGE;
		ctx.lineWidth = 5;
		ctx.lineCap = 'round';
		ctx.beginPath();
		ctx.ellipse(x, y, RIM, 7, 0, 0, Math.PI);
		ctx.moveTo(x + RIM, y);
		ctx.lineTo(x + RIM + GAP, y);
		ctx.stroke();
		ctx.lineCap = 'butt';
	};
	/** Dotted flight preview; shorter as the player gets better. */
	const preview = (v) => {
		const T = solo() ? clamp(0.62 - made() * 0.007, 0.36, 0.62) : 0.5;
		const x = ballX();
		ctx.fillStyle = '#fff';
		for (let i = 1; i <= 12; i++) {
			const t = (i / 12) * T;
			ctx.globalAlpha = 1 - (i / 12) * 0.75;
			ctx.beginPath();
			ctx.arc(x + v.vx * t, BALL_Y + v.vy * t + 0.5 * G * t * t, 4.2 - i * 0.2, 0, TAU);
			ctx.fill();
		}
		ctx.globalAlpha = 1;
	};
	const grip = (x0, y0, x1, y1) => {
		ctx.strokeStyle = 'rgba(251,191,36,.75)';
		ctx.lineWidth = 3;
		ctx.setLineDash([5, 7]);
		ctx.beginPath();
		ctx.moveTo(x0, y0);
		ctx.lineTo(x1, y1);
		ctx.stroke();
		ctx.setLineDash([]);
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(x0, y0, 8, 0, TAU);
		ctx.stroke();
		ctx.fillStyle = 'rgba(251,191,36,.3)';
		ctx.beginPath();
		ctx.arc(x1, y1, 19, 0, TAU);
		ctx.fill();
		ctx.stroke();
	};
	const text = (t, x, y, c) => { ctx.fillStyle = c; ctx.fillText(t, x, y); };
	const drawTop = () => {
		const mid = view.vw / 2;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		if (solo()) {
			// ball rack: five balls, the last one golden
			const at = s.thrown % RACK;
			const gap = 25, x0 = mid - gap * 2;
			rr(ctx, x0 - 20, 14, gap * 4 + 40, 32, 16);
			ctx.fillStyle = 'rgba(8,14,30,.6)';
			ctx.fill();
			for (let i = 0; i < RACK; i++) {
				ctx.globalAlpha = i < at ? 0.22 : 1;
				putBall(mid + (2 - i) * gap, 30, 0, i === RACK - 1 ? GOLD : ORANGE, i === at ? 0.66 : 0.46);
			}
			ctx.globalAlpha = 1;
			return;
		}
		const w = Math.min(96, (view.vw - 16) / s.n - 6), sum = s.n * (w + 6) - 6, small = w < 78;
		for (let i = 0; i < s.n; i++) {
			const x = mid + sum / 2 - (i + 1) * w - i * 6; // player 1 on the right (RTL)
			const on = i === s.turn && !s.over;
			rr(ctx, x, 12, w, 56, 13);
			ctx.fillStyle = on ? 'rgba(30,45,80,.95)' : 'rgba(8,14,30,.6)';
			ctx.fill();
			if (on) { ctx.strokeStyle = COLORS[i]; ctx.lineWidth = 2.5; ctx.stroke(); }
			font(700, fs(11));
			text(`${small ? 'نفر' : 'بازیکن'} ${fa(i + 1)}`, x + w / 2, 25, on ? '#fff' : '#a8b5cc');
			font(900, fs(19));
			text(fa(s.pts[i]), x + w / 2, 44, COLORS[i]);
			for (let j = 0; j < SHOTS; j++) {
				ctx.fillStyle = j < s.shots[i] ? COLORS[i] : 'rgba(148,163,184,.35)';
				ctx.fillRect(x + w / 2 + (2.5 - j) * 8 - 2.5, 59, 5, 3);
			}
		}
	};
	const draw = () => {
		cv.reset();
		ctx.globalAlpha = 1;
		ctx.drawImage(bg, 0, 0, view.vw, VH);
		const hx = hoopX(), hy = hoopY();
		ctx.save();
		if (s) shake.apply(ctx);
		if (s && solo()) {
			// arena clock on the back wall
			const low = s.left <= 10 && s.go;
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			font(900, 92);
			ctx.globalAlpha = low ? 0.55 : 0.13;
			text(fa(Math.ceil(s.left)), geo.l + geo.span * 0.4, 290, low ? '#fb7185' : '#bfdbfe');
			ctx.globalAlpha = 1;
		}
		hoopBack(hx, hy);
		const b = s && s.ball;
		if (s) {
			for (const o of s.old) shadow(o.x, o.y, Math.min(1, o.life * 2));
			for (const o of s.old) {
				ctx.globalAlpha = Math.min(1, o.life * 2.5);
				putBall(o.x, o.y, o.r, o.c);
			}
			ctx.globalAlpha = 1;
		}
		// ball stand
		const sx = b ? ballX() : geo.ball;
		if (!s || b) {
			shadow(sx, FLOOR);
			ctx.fillStyle = '#22335a';
			rr(ctx, sx - 6, BALL_Y + 18, 12, FLOOR - BALL_Y - 12, 3);
			ctx.fill();
			rr(ctx, sx - 19, FLOOR + 3, 38, 8, 4);
			ctx.fill();
			ctx.fillStyle = s && s.n > 1 ? COLORS[s.turn] : AMBER;
			rr(ctx, sx - 13, BALL_Y + BR - 1, 26, 5, 2.5);
			ctx.fill();
		}
		if (!s) {
			putBall(sx, BALL_Y, 0, ORANGE);
			hoopFront(hx, hy);
			ctx.restore();
			return;
		}
		if (b) {
			let v = b.live ? null : aim();
			let bx = b.x, by = b.y;
			if (!b.live && !v && !s.go && !s.thrown && s.t > 0.5) {
				// how-to: a finger pulls back and the arc appears, looped until the first throw
				const u = calm ? 0.9 : clamp(((s.t - 0.5) % 2.4) / 1.2, 0, 1);
				const e = u * u * (3 - 2 * u);
				const gx = geo.ball + (geo.hoop - geo.ball) * 0.42, gy = BALL_Y - 120;
				if (e > 0.05) {
					// the real winning throw: apex 70 above the ring
					const up = Math.sqrt(2 * G * (BALL_Y - hy + 70));
					const tv = limit(((geo.hoop - geo.ball) / (up / G + Math.sqrt(140 / G))) * e, -up * e);
					if (tv.ok) preview(tv);
					grip(gx, gy, gx - tv.vx / PULL, gy - tv.vy / PULL);
				}
			}
			if (v && v.ok) {
				preview(v);
				const m = Math.min(16, Math.hypot(v.vx, v.vy) * 0.012), n = Math.hypot(v.vx, v.vy) || 1;
				bx -= (v.vx / n) * m;
				by -= (v.vy / n) * m;
			}
			if (b.live) {
				const hot = s.streak[s.turn] >= 3;
				ctx.fillStyle = hot ? '#fb923c' : ballColor(b);
				for (let i = Math.max(0, s.trail - TR); i < s.trail; i++) {
					const k = 1 - (s.trail - i) / TR, j = (i % TR) * 2;
					ctx.globalAlpha = k * (hot ? 0.55 : 0.28);
					ctx.beginPath();
					ctx.arc(trail[j], trail[j + 1], BR * k * (hot ? 1.05 : 0.7), 0, TAU);
					ctx.fill();
				}
				ctx.globalAlpha = 1;
				shadow(bx, by);
			}
			if (b.gold && !b.live) {
				ctx.globalAlpha = 0.25 + (calm ? 0 : Math.sin(s.t * 5) * 0.1);
				ctx.fillStyle = GOLD;
				ctx.beginPath();
				ctx.arc(bx, by, BR + 9, 0, TAU);
				ctx.fill();
				ctx.globalAlpha = 1;
			}
			putBall(bx, by, b.r, ballColor(b), 0.4 + 0.6 * b.pop);
			// off the top of the screen: a marker shows where the ball is
			if (b.live && b.y < -BR) {
				ctx.fillStyle = ballColor(b);
				ctx.beginPath();
				ctx.moveTo(b.x, 4);
				ctx.lineTo(b.x - 9, 17);
				ctx.lineTo(b.x + 9, 17);
				ctx.fill();
			}
		}
		hoopFront(hx, hy);
		fx.draw(ctx);
		floats.draw(ctx);
		ctx.restore();
		drawTop();
		const mid = view.vw / 2;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		if (s.over) {
			font(900, fs(38));
			text('پایان!', mid, 118, '#fff');
		} else if (s.banner > 0) {
			ctx.globalAlpha = Math.min(1, s.banner * 4);
			font(900, fs(26));
			text(`نوبت بازیکن ${fa(s.turn + 1)}`, mid, 104, COLORS[s.turn]);
			ctx.globalAlpha = 1;
		} else if (s.msgT > 0) {
			ctx.globalAlpha = Math.min(1, s.msgT * 4);
			font(900, fs(24));
			text(s.msg, mid, s.n > 1 ? 104 : 78, s.msgC);
			ctx.globalAlpha = 1;
		}
		if (drag && !s.over) grip(drag.sx, drag.sy, drag.x, drag.y);
		if (b && !b.live) {
			let hint = '';
			if (drag && !aim().ok && Math.hypot(drag.sx - drag.x, drag.sy - drag.y) > 12) hint = 'رو به پایین بکش تا توپ بالا برود';
			else if (!s.go) hint = kb.on || !api.touch ? 'بکش و رها کن، یا با جهت‌ها و Space' : 'هر جا را بگیر، پایین بکش و رها کن';
			else if (b.gold) hint = 'توپ طلایی: دو برابر!';
			if (hint) {
				font(700, fs(13.5));
				const w = ctx.measureText(hint).width + 26, hh = fs(13.5) * 1.9;
				rr(ctx, mid - w / 2, VH - 22 - hh / 2, w, hh, hh / 2);
				ctx.fillStyle = 'rgba(8,14,30,.86)';
				ctx.fill();
				text(hint, mid, VH - 21.5, b.gold && s.go ? GOLD : '#f1f5f9');
			}
		}
	};

	/* --- Loop --- */
	const tick = (now) => {
		if (!s || dead) return;
		const run = s;
		raf = requestAnimationFrame(tick);
		const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
		last = now;
		step(dt);
		if (s === run) draw();
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		acc = 0;
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};

	/* --- Input --- */
	const playing = () => s && !s.over && api.running;
	L.on(cv.canvas, 'pointerdown', (e) => {
		// A pull may start while the last ball is still flying; it can be released once the next one is ready.
		if (!playing() || drag || e.button > 0) return;
		const w = cv.toWorld(e.clientX, e.clientY);
		drag = { sx: w.x, sy: w.y, x: w.x, y: w.y, id: e.pointerId };
		kb.on = false;
		try {
			cv.canvas.setPointerCapture(e.pointerId);
		} catch (err) {
			/* pointer already gone */
		}
	});
	L.on(cv.canvas, 'pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const w = cv.toWorld(e.clientX, e.clientY);
		drag.x = w.x;
		drag.y = w.y;
	});
	const drop = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
	L.on(cv.canvas, 'pointercancel', drop);
	L.on(cv.canvas, 'lostpointercapture', drop);
	L.on(cv.canvas, 'pointerup', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const v = aim();
		drag = null;
		if (playing()) shoot(v);
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		if (!pick.hidden) {
			const bs = [...pick.querySelectorAll('button')];
			const i = bs.indexOf(document.activeElement);
			const d = { ArrowDown: 1, ArrowLeft: 1, ArrowUp: -1, ArrowRight: -1 }[e.key];
			if (d) { e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus(); }
			else if (/^[1-4]$/.test(e.key)) begin(+e.key);
			return;
		}
		if (!playing() || (e.target.closest && e.target.closest('button, a, input'))) return;
		if (/^Arrow|^Shift$/.test(e.key)) {
			keys.add(e.key);
			if (e.key !== 'Shift') { e.preventDefault(); if (!drag) kb.on = true; }
		} else if (e.key === ' ' || e.key === 'Enter') {
			e.preventDefault();
			if (e.repeat || drag) return;
			if (kb.on) shoot(aim());
			else kb.on = true; // first press shows the aim line
		}
	});
	L.on(window, 'keyup', (e) => keys.delete(e.key));
	L.on(pick, 'click', (e) => { const b = e.target.closest('[data-n]'); if (b && api.running) begin(+b.dataset.n); });
	L.on(swap, 'click', openPick);

	ready = true;
	cv.fit();
	loadFont().then(() => !dead && draw());

	const SAVE = ['n', 'left', 'go', 'turn', 'tier', 'shots', 'pts', 'streak', 'bestStreak', 'thrown', 'baskets', 'swishes', 'short', 'long', 'spot', 'ph', 'ampT', 'hyT'];
	const inst = {
		start() {
			cancelAnimationFrame(raf);
			// «دوباره» replays the same mode at once; the chip under the court changes the number of players.
			if (lastN) begin(lastN, true);
			else openPick();
		},
		pause() {
			cancelAnimationFrame(raf);
			drag = null;
			keys.clear();
			if (s) draw();
		},
		resume() { if (s) loop(); },
		serialize: () => (s && !s.over && (s.go || s.thrown) ? Object.fromEntries(SAVE.map((k) => [k, s[k]])) : null),
		restore(d) {
			begin(clamp(d.n | 0, 1, 4));
			SAVE.forEach((k) => k !== 'n' && d[k] !== undefined && (s[k] = d[k]));
			s.amp = s.ampT;
			s.hy = s.hyT;
			swap.hidden = true;
			placeBall();
			hud();
			draw();
		},
		destroy() {
			dead = true;
			cancelAnimationFrame(raf);
			L.off();
			cv.destroy();
			pick.remove();
			swap.remove();
			bg.width = bg.height = 0;
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
		_dbg: { get s() { return s; }, geo, view, kb, hoopX, ballX, BALL_Y, G, RIM_Y, get drag() { return drag; } },
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
