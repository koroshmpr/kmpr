/**
 * «باگ‌شکن» — an original dev-themed brick breaker.
 * The paddle is a laptop, the ball is a «{ }» code ball, the bricks are bugs: plain bugs (1 hit),
 * armored bugs (2 hits), golden bugs (bonus) and «فایروال» blocks that never break.
 * Power-ups drop from broken bugs: ☕ قهوه (wider laptop), 🧵 مالتی‌ترد (ball splits into 3),
 * 🩹 هات‌فیکس (one-time safety line under the laptop).
 *
 * Physics: velocities are in px/s with the loop's clamped dt, and the ball moves in sub-steps no longer
 * than ~70% of its radius, so even a long frame can never tunnel it through a brick or the laptop
 * (the same bug that once sank «کوروش دیباگر» into flat ground). All art is drawn in code.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { clamp, rand, listeners, fa, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['bug-breaker'].achievements;

const VH = 540;
const TOP = 46; // HUD band; the ceiling is below it
const COLS = 10;
const BR_H = 20;
const BALL_R = 7;
const PAD_Y = VH - 46;
const PAD_H = 12;
const PAD_W = 86;
const PAD_WIDE = 132;
const MAX_BALLS = 6;
const POWER_CHANCE = 0.15;

/* Level patterns: '.' empty · '1' bug · '2' armored bug · 'g' golden bug · '#' firewall (unbreakable). */
const LEVELS = [
	['..........', '1111111111', '1111111111', '1111111111', '..........', '..........'],
	['1.1.1.1.1.', '.2.2.2.2.2', '1.1.1.1.1.', '.1.1.1.1.1', '2.2.2.2.2.', '..........'],
	['....gg....', '...1111...', '..122221..', '.11111111.', '1111111111', '##......##'],
	['2222222222', '1........1', '1.11gg11.1', '1.1####1.1', '1........1', '1111111111'],
	['1#1#1#1#1#', '1111111111', '2222222222', '1111111111', '#.#.gg.#.#', '..........'],
	['g........g', '22.2222.22', '11.1111.11', '##.####.##', '1111111111', '2222222222'],
];
const PTS = { 1: 50, 2: 120, g: 300 };
const POWERS = {
	coffee: { icon: '☕', color: '#f59e0b', label: 'قهوه: لپ‌تاپ پهن' },
	multi: { icon: '🧵', color: '#38bdf8', label: 'مالتی‌ترد: سه توپ' },
	hotfix: { icon: '🩹', color: '#34d399', label: 'هات‌فیکس: خط نجات' },
};
const SFX_PAD = [['triangle', 420, 520, 0.06, 0.05]];
const SFX_BRICK = [['square', 700, 900, 0.05, 0.035]];
const SFX_ARMOR = [['square', 260, 220, 0.06, 0.04]];
const SFX_WALL = [['sine', 300, 300, 0.03, 0.02]];
const SFX_LOST = [['sawtooth', 300, 90, 0.35, 0.05]];

let current = null;

export function mount(stage, api) {
	api.setRatio('4/3', '3/4');
	const L = listeners();
	const fx = new Particles(api.reducedMotion ? 120 : 500);
	const shake = new Shake(!api.reducedMotion);
	const texts = new FloatTexts();
	let s = null;
	let loop = null;
	let ready = false;
	const cv = createCanvas(stage, {
		vh: VH,
		onResize: () => {
			if (!ready) return;
			layout();
			if (!loop || !loop.running) draw();
		},
	});
	cv.canvas.setAttribute('aria-label', 'صحنه بازی باگ‌شکن');
	cv.canvas.style.touchAction = 'none';
	const { ctx, view } = cv;

	// Play field: centered, 360–560 wide, whatever the stage aspect is.
	const F = { x: 0, w: 480 };
	const layout = () => {
		const w = Math.max(220, Math.min(560, view.vw - 12)); // never wider than the stage (narrow phones)
		const dx = (view.vw - w) / 2 - F.x;
		F.w = w;
		F.x = (view.vw - w) / 2;
		if (!s) return;
		const bw = F.w / COLS;
		for (const b of s.bricks) { b.x = F.x + b.c * bw + 2; b.w = bw - 4; }
		s.pad.x = clamp(s.pad.x + dx, F.x, F.x + F.w - s.pad.w);
		for (const ball of s.balls) ball.x = clamp(ball.x + dx, F.x + BALL_R, F.x + F.w - BALL_R);
		for (const p of s.drops) p.x += dx;
	};

	const speedFor = (lvl) => Math.min(560, 330 + (lvl - 1) * 18);

	const buildLevel = (lvl) => {
		const pat = LEVELS[(lvl - 1) % LEVELS.length];
		const loopN = Math.floor((lvl - 1) / LEVELS.length); // later loops: plain bugs get armor
		const bw = F.w / COLS;
		const bricks = [];
		pat.forEach((row, r) => {
			for (let c = 0; c < COLS; c++) {
				let ch = row[c] || '.';
				if (ch === '.') continue;
				if (ch === '1' && loopN > 0 && (r + c) % 2 === 0) ch = '2';
				bricks.push({ c, r, ch, x: F.x + c * bw + 2, y: TOP + 34 + r * (BR_H + 4), w: bw - 4, h: BR_H, hp: ch === '2' ? 2 : 1, hit: 0, wob: rand(0, 6) });
			}
		});
		return bricks;
	};

	const newBall = () => ({ x: s.pad.x + s.pad.w / 2, y: PAD_Y - BALL_R - 1, vx: 0, vy: 0, stuck: true, trail: [] });

	const newRun = () => {
		const run = {
			t: 0, score: 0, level: 1, lives: 3, combo: 0, bestCombo: 0, lostThisLevel: false,
			pad: { x: F.x + F.w / 2 - PAD_W / 2, w: PAD_W, wideT: 0, flash: 0 },
			balls: [], bricks: [], drops: [], hotfix: false,
			banner: 'مرحله ۱', bannerT: 1.6, phase: 'play', overT: 0,
		};
		return run;
	};

	const startLevel = () => {
		s.bricks = buildLevel(s.level);
		s.balls = [newBall()];
		s.drops = [];
		s.combo = 0;
		s.lostThisLevel = false;
		s.banner = `مرحله ${fa(s.level)}`;
		s.bannerT = 1.4;
		api.hud({ level: s.level, levelLabel: 'مرحله', lives: s.lives, extra: s.hotfix ? '🩹' : '—', extraLabel: 'هات‌فیکس' });
	};

	const launch = () => {
		if (!s || s.phase !== 'play') return;
		const sp = speedFor(s.level);
		for (const b of s.balls) {
			if (!b.stuck) continue;
			const a = rand(-0.35, 0.35);
			b.vx = Math.sin(a) * sp;
			b.vy = -Math.cos(a) * sp;
			b.stuck = false;
		}
	};

	const addScore = (n, x, y, color) => {
		const mult = 1 + Math.min(s.combo, 10) * 0.2;
		const pts = Math.round((n * mult) / 10) * 10;
		s.score += pts;
		api.setScore(s.score);
		texts.add(x, y, `+${fa(pts)}`, color, s.combo >= 5 ? 20 : 16);
		if (s.score >= 20000) api.unlock('s20k');
	};

	const breakBrick = (b, ball) => {
		if (b.ch === '#') {
			api.sfx(SFX_WALL);
			b.hit = 0.15;
			return;
		}
		b.hp--;
		b.hit = 0.18;
		s.combo++;
		if (s.combo > s.bestCombo) s.bestCombo = s.combo;
		if (s.combo >= 10) api.unlock('combo10');
		if (b.hp > 0) {
			api.sfx(SFX_ARMOR);
			addScore(20, b.x + b.w / 2, b.y, '#cbd5e1');
			return;
		}
		b.dead = true;
		api.sfx(SFX_BRICK);
		api.unlock('first');
		const col = b.ch === 'g' ? '#fde047' : b.ch === '2' ? '#f472b6' : '#a3e635';
		fx.burst(b.x + b.w / 2, b.y + b.h / 2, { n: b.ch === 'g' ? 26 : 12, color: col, speed: 180, life: 0.5, size: 3 });
		addScore(PTS[b.ch], b.x + b.w / 2, b.y, b.ch === 'g' ? '#fde047' : '#e2e8f0');
		if (b.ch === 'g' || Math.random() < POWER_CHANCE) {
			const keys = Object.keys(POWERS);
			const kind = b.ch === 'g' ? 'multi' : keys[Math.floor(Math.random() * keys.length)];
			s.drops.push({ kind, x: b.x + b.w / 2, y: b.y + b.h / 2, vy: 130 });
		}
		if (!s.bricks.some((o) => !o.dead && o.ch !== '#')) levelClear();
	};

	const levelClear = () => {
		const bonus = 500 * s.level;
		s.score += bonus;
		api.setScore(s.score);
		texts.add(view.vw / 2, VH / 2 + 40, `پاک شد! +${fa(bonus)}`, '#86efac', 22);
		api.sfx('level');
		if (!s.lostThisLevel) api.unlock('flawless');
		s.level++;
		if (s.level >= 5) api.unlock('level5');
		if (s.level % 3 === 1 && s.lives < 5) { s.lives++; texts.add(view.vw / 2, VH / 2 + 70, '+۱ جان', '#f9a8d4', 18); }
		s.phase = 'between';
		s.overT = 1.2;
	};

	const takePower = (kind) => {
		api.sfx('coin');
		texts.add(s.pad.x + s.pad.w / 2, PAD_Y - 24, POWERS[kind].label, POWERS[kind].color, 15);
		if (kind === 'coffee') {
			const cx = s.pad.x + s.pad.w / 2;
			s.pad.w = PAD_WIDE;
			s.pad.wideT = 12;
			s.pad.x = clamp(cx - s.pad.w / 2, F.x, F.x + F.w - s.pad.w);
		} else if (kind === 'multi') {
			api.unlock('multi');
			const live = s.balls.filter((b) => !b.stuck);
			if (!live.length) launch();
			const src = s.balls.filter((b) => !b.stuck);
			const add = [];
			for (const b of src) {
				for (const da of [-0.4, 0.4]) {
					if (s.balls.length + add.length >= MAX_BALLS) break;
					const sp = Math.hypot(b.vx, b.vy);
					const a = Math.atan2(b.vy, b.vx) + da;
					add.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, stuck: false, trail: [] });
				}
			}
			s.balls.push(...add);
		} else if (kind === 'hotfix') {
			s.hotfix = true;
			api.hud({ extra: '🩹' });
		}
	};

	/* ---------- ball physics (sub-stepped) ---------- */
	const hitBrick = (ball) => {
		for (const b of s.bricks) {
			if (b.dead) continue;
			const cx = clamp(ball.x, b.x, b.x + b.w);
			const cy = clamp(ball.y, b.y, b.y + b.h);
			const dx = ball.x - cx, dy = ball.y - cy;
			if (dx * dx + dy * dy > BALL_R * BALL_R) continue;
			// Resolve along the axis of least penetration and reflect that velocity component.
			const penX = Math.min(ball.x + BALL_R - b.x, b.x + b.w - (ball.x - BALL_R));
			const penY = Math.min(ball.y + BALL_R - b.y, b.y + b.h - (ball.y - BALL_R));
			if (penX < penY) {
				ball.vx = ball.x < b.x + b.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
				ball.x += ball.vx > 0 ? penX : -penX;
			} else {
				ball.vy = ball.y < b.y + b.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
				ball.y += ball.vy > 0 ? penY : -penY;
			}
			breakBrick(b, ball);
			return true; // one brick per sub-step
		}
		return false;
	};

	const stepBall = (ball, h) => {
		ball.x += ball.vx * h;
		ball.y += ball.vy * h;
		// walls
		if (ball.x - BALL_R < F.x) { ball.x = F.x + BALL_R; ball.vx = Math.abs(ball.vx); api.sfx(SFX_WALL); }
		else if (ball.x + BALL_R > F.x + F.w) { ball.x = F.x + F.w - BALL_R; ball.vx = -Math.abs(ball.vx); api.sfx(SFX_WALL); }
		if (ball.y - BALL_R < TOP) { ball.y = TOP + BALL_R; ball.vy = Math.abs(ball.vy); api.sfx(SFX_WALL); }
		// laptop: only while falling onto its top face
		const p = s.pad;
		if (ball.vy > 0 && ball.y + BALL_R >= PAD_Y && ball.y + BALL_R <= PAD_Y + PAD_H + 6 && ball.x >= p.x - BALL_R && ball.x <= p.x + p.w + BALL_R) {
			const off = clamp((ball.x - (p.x + p.w / 2)) / (p.w / 2), -1, 1);
			const a = off * 1.05; // up to ~60° from vertical, steered by where it lands
			const sp = Math.min(speedFor(s.level) + 40, Math.hypot(ball.vx, ball.vy) + 4);
			ball.vx = Math.sin(a) * sp;
			ball.vy = -Math.cos(a) * sp;
			ball.y = PAD_Y - BALL_R;
			p.flash = 0.12;
			s.combo = 0;
			api.sfx(SFX_PAD);
		}
		// hotfix safety line
		if (s.hotfix && ball.vy > 0 && ball.y + BALL_R >= VH - 14) {
			ball.y = VH - 14 - BALL_R;
			ball.vy = -Math.abs(ball.vy);
			s.hotfix = false;
			api.hud({ extra: '—' });
			fx.burst(ball.x, VH - 14, { n: 18, color: '#34d399', speed: 160, life: 0.5 });
		}
		hitBrick(ball);
		// keep it from going flat (endless horizontal bouncing)
		const sp = Math.hypot(ball.vx, ball.vy);
		if (Math.abs(ball.vy) < sp * 0.22) ball.vy = (ball.vy < 0 ? -1 : 1) * sp * 0.22;
	};

	const moveBall = (ball, dt) => {
		const dist = Math.hypot(ball.vx, ball.vy) * dt;
		const n = Math.max(1, Math.ceil(dist / (BALL_R * 0.7)));
		for (let i = 0; i < n; i++) {
			stepBall(ball, dt / n);
			if (s.phase !== 'play') return;
		}
	};

	/* ---------- update ---------- */
	const input = { target: null, left: false, right: false };

	const update = (dt) => {
		if (!s) return;
		s.t += dt;
		fx.update(dt);
		shake.update(dt);
		texts.update(dt);
		if (s.bannerT > 0) s.bannerT -= dt;
		for (const b of s.bricks) { if (b.hit > 0) b.hit -= dt; b.wob += dt * 3; }

		if (s.phase === 'between') {
			s.overT -= dt;
			if (s.overT <= 0) { s.phase = 'play'; startLevel(); }
			return;
		}
		if (s.phase === 'over') {
			s.overT -= dt;
			if (s.overT <= 0 && !s.reported) {
				s.reported = true;
				api.over({ score: s.score, meta: { level: s.level, summary: `تا مرحله ${fa(s.level)} رسیدید؛ بهترین کمبو ${fa(s.bestCombo)}.` } });
			}
			return;
		}

		// laptop
		const p = s.pad;
		if (p.wideT > 0) {
			p.wideT -= dt;
			if (p.wideT <= 0) { const cx = p.x + p.w / 2; p.w = PAD_W; p.x = cx - p.w / 2; }
		}
		if (p.flash > 0) p.flash -= dt;
		if (input.left || input.right) {
			input.target = null;
			p.x += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 560 * dt;
		} else if (input.target !== null) {
			const want = input.target - p.w / 2;
			p.x += clamp(want - p.x, -1400 * dt, 1400 * dt);
		}
		p.x = clamp(p.x, F.x, F.x + F.w - p.w);

		// balls
		for (const ball of s.balls) {
			if (ball.stuck) { ball.x = p.x + p.w / 2; ball.y = PAD_Y - BALL_R - 1; continue; }
			moveBall(ball, dt);
			if (s.phase !== 'play') return;
			ball.trail.push(ball.x, ball.y);
			if (ball.trail.length > 12) ball.trail.splice(0, 2);
		}
		const before = s.balls.length;
		s.balls = s.balls.filter((b) => b.y - BALL_R < VH + 4);
		if (before && !s.balls.length) {
			s.lives--;
			s.lostThisLevel = true;
			s.combo = 0;
			api.sfx(SFX_LOST);
			shake.add(6, 0.3);
			api.hud({ lives: s.lives });
			if (s.lives <= 0) {
				s.phase = 'over';
				s.overT = 1.2;
				s.banner = 'سیستم کرش کرد!';
				s.bannerT = 9;
				api.sfx('over');
				return;
			}
			p.w = PAD_W; p.wideT = 0;
			s.balls = [newBall()];
			s.banner = 'یک جان از دست رفت';
			s.bannerT = 1;
		}

		// power-ups
		for (const d of s.drops) {
			d.y += d.vy * dt;
			if (d.y + 10 >= PAD_Y && d.y - 10 <= PAD_Y + PAD_H && d.x >= p.x - 8 && d.x <= p.x + p.w + 8) { d.taken = true; takePower(d.kind); }
		}
		s.drops = s.drops.filter((d) => !d.taken && d.y < VH + 20);
	};

	/* ---------- draw ---------- */
	const rr = (x, y, w, h, r) => {
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + w, y, x + w, y + h, r);
		ctx.arcTo(x + w, y + h, x, y + h, r);
		ctx.arcTo(x, y + h, x, y, r);
		ctx.arcTo(x, y, x + w, y, r);
		ctx.closePath();
	};

	const drawBug = (b) => {
		const k = b.hit > 0 ? 1.08 : 1;
		const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
		ctx.save();
		ctx.translate(cx, cy);
		ctx.scale(k, k);
		if (b.ch === '#') {
			// firewall: brick wall with a flame
			ctx.fillStyle = '#7f1d1d';
			rr(-b.w / 2, -b.h / 2, b.w, b.h, 4); ctx.fill();
			ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.moveTo(-b.w / 2, 0); ctx.lineTo(b.w / 2, 0);
			ctx.moveTo(-b.w / 6, -b.h / 2); ctx.lineTo(-b.w / 6, 0);
			ctx.moveTo(b.w / 6, 0); ctx.lineTo(b.w / 6, b.h / 2);
			ctx.stroke();
			ctx.restore();
			return;
		}
		const body = b.ch === 'g' ? '#facc15' : b.ch === '2' ? (b.hp === 2 ? '#db2777' : '#f9a8d4') : '#65a30d';
		const shell = b.ch === 'g' ? '#fef08a' : b.ch === '2' ? '#9d174d' : '#a3e635';
		// tile
		ctx.fillStyle = 'rgba(15,23,42,0.85)';
		rr(-b.w / 2, -b.h / 2, b.w, b.h, 5); ctx.fill();
		ctx.strokeStyle = shell; ctx.lineWidth = 1.2; ctx.stroke();
		// bug: legs, body, head, antennae
		const wob = Math.sin(b.wob) * 1.2;
		ctx.strokeStyle = body; ctx.lineWidth = 1.4;
		ctx.beginPath();
		for (const sx of [-1, 1]) for (const ly of [-3, 0, 3]) { ctx.moveTo(sx * 4, ly); ctx.lineTo(sx * 9, ly + (ly ? ly / 2 : wob)); }
		ctx.moveTo(-2, -6); ctx.lineTo(-4 - wob, -9); ctx.moveTo(2, -6); ctx.lineTo(4 + wob, -9);
		ctx.stroke();
		ctx.fillStyle = body;
		ctx.strokeStyle = '#16120f'; ctx.lineWidth = 1.5;
		ctx.beginPath(); ctx.ellipse(0, 1, 5, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
		ctx.beginPath(); ctx.arc(0, -5, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
		ctx.fillStyle = '#fff'; ctx.fillRect(-2, -6, 1.5, 1.5); ctx.fillRect(0.5, -6, 1.5, 1.5);
		if (b.ch === '2' && b.hp === 2) { ctx.strokeStyle = '#fbcfe8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 7); ctx.stroke(); }
		ctx.restore();
	};

	const drawPad = () => {
		const p = s.pad;
		// laptop: screen lid + base
		ctx.fillStyle = p.flash > 0 ? '#e0f2fe' : '#334155';
		rr(p.x + 6, PAD_Y - 6, p.w - 12, 7, 3); ctx.fill();
		ctx.fillStyle = '#0ea5e9';
		ctx.fillRect(p.x + 10, PAD_Y - 4, p.w - 20, 3);
		ctx.fillStyle = p.wideT > 0 ? '#f59e0b' : '#94a3b8';
		rr(p.x, PAD_Y, p.w, PAD_H, 5); ctx.fill();
		ctx.strokeStyle = '#16120f'; ctx.lineWidth = 2; ctx.stroke();
		ctx.fillStyle = 'rgba(15,23,42,0.5)';
		for (let i = 0; i < Math.floor(p.w / 10); i++) ctx.fillRect(p.x + 6 + i * 10, PAD_Y + 4, 6, 3);
	};

	const drawBall = (b) => {
		for (let i = 0; i < b.trail.length; i += 2) {
			ctx.fillStyle = `rgba(56,189,248,${0.08 + (i / b.trail.length) * 0.25})`;
			ctx.beginPath(); ctx.arc(b.trail[i], b.trail[i + 1], BALL_R * 0.7, 0, Math.PI * 2); ctx.fill();
		}
		ctx.fillStyle = '#f8fafc';
		ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
		ctx.strokeStyle = '#16120f'; ctx.lineWidth = 1.5; ctx.stroke();
		ctx.fillStyle = '#0f172a';
		ctx.font = `900 9px ${FONT}`;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText('{}', b.x, b.y + 0.5);
	};

	const draw = () => {
		ctx.save();
		cv.reset();
		ctx.fillStyle = '#020617';
		ctx.fillRect(0, 0, view.vw, VH);
		if (s) shake.apply(ctx);
		// field: editor-like background with line numbers
		ctx.fillStyle = '#0b1220';
		ctx.fillRect(F.x, TOP, F.w, VH - TOP);
		ctx.fillStyle = 'rgba(148,163,184,0.12)';
		ctx.font = `500 9px ${FONT}`;
		ctx.textAlign = 'left';
		ctx.textBaseline = 'middle';
		for (let i = 1, y = TOP + 12; y < VH; i++, y += 22) ctx.fillText(String(i), F.x + 4, y);
		ctx.strokeStyle = 'rgba(56,189,248,0.35)';
		ctx.lineWidth = 2;
		ctx.strokeRect(F.x, TOP, F.w, VH - TOP + 4);

		if (s) {
			for (const b of s.bricks) if (!b.dead) drawBug(b);
			if (s.hotfix) {
				ctx.strokeStyle = '#34d399'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2;
				ctx.beginPath(); ctx.moveTo(F.x, VH - 14); ctx.lineTo(F.x + F.w, VH - 14); ctx.stroke(); ctx.setLineDash([]);
			}
			for (const d of s.drops) {
				ctx.fillStyle = 'rgba(15,23,42,0.9)';
				ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, Math.PI * 2); ctx.fill();
				ctx.strokeStyle = POWERS[d.kind].color; ctx.lineWidth = 2; ctx.stroke();
				ctx.font = `14px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
				ctx.fillText(POWERS[d.kind].icon, d.x, d.y + 1);
			}
			drawPad();
			for (const b of s.balls) drawBall(b);
			fx.draw(ctx);
			texts.draw(ctx);

			// top band: combo + hint
			ctx.textBaseline = 'middle';
			ctx.textAlign = 'center';
			if (s.combo >= 3) {
				ctx.font = `900 16px ${FONT}`;
				ctx.fillStyle = '#fde047';
				ctx.fillText(`کمبو ×${fa(s.combo)}`, view.vw / 2, TOP / 2);
			} else if (s.balls.some((b) => b.stuck) && s.phase === 'play') {
				ctx.font = `700 14px ${FONT}`;
				ctx.fillStyle = '#cbd5e1';
				ctx.fillText(api.touch ? 'ضربه بزن تا کد پرتاب شود' : 'Space یا کلیک = پرتاب', view.vw / 2, TOP / 2);
			}
			if (s.bannerT > 0 && s.banner) {
				ctx.font = `900 28px ${FONT}`;
				const tw = ctx.measureText(s.banner).width + 48;
				ctx.fillStyle = 'rgba(2,6,23,0.7)';
				ctx.fillRect(view.vw / 2 - tw / 2, VH / 2 - 28, tw, 56);
				ctx.fillStyle = '#f8fafc';
				ctx.fillText(s.banner, view.vw / 2, VH / 2);
			}
		} else {
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.font = `900 34px ${FONT}`;
			ctx.fillStyle = '#a3e635';
			ctx.fillText('باگ‌شکن', view.vw / 2, VH / 2 - 20);
			ctx.font = `600 15px ${FONT}`;
			ctx.fillStyle = '#cbd5e1';
			ctx.fillText('با توپ کد همه باگ‌ها را بشکن', view.vw / 2, VH / 2 + 20);
		}
		ctx.restore();
	};

	// Fixed physics step (same on every device / refresh rate); the loop already caps dt at 50 ms.
	const STEP = 1 / 120;
	let acc = 0;
	loop = createLoop((dt) => {
		acc += dt;
		while (acc >= STEP) {
			update(STEP);
			acc -= STEP;
		}
		draw();
	});

	/* ---------- input ---------- */
	let downAt = null;
	L.on(cv.canvas, 'pointermove', (e) => {
		if (!s) return;
		input.target = cv.toWorld(e.clientX, e.clientY).x;
	});
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (!api.running || !s) return;
		e.preventDefault();
		input.target = cv.toWorld(e.clientX, e.clientY).x;
		downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
		if (e.pointerType === 'mouse') launch();
	});
	L.on(cv.canvas, 'pointerup', (e) => {
		// touch: a short tap (not a drag) launches
		if (downAt && e.pointerType !== 'mouse' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 14 && performance.now() - downAt.t < 350) launch();
		downAt = null;
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s) return;
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Spacebar') e.preventDefault();
		if (e.key === 'ArrowLeft') input.left = true;
		if (e.key === 'ArrowRight') input.right = true;
		if ((e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp') && !e.repeat) launch();
	});
	L.on(window, 'keyup', (e) => {
		if (e.key === 'ArrowLeft') input.left = false;
		if (e.key === 'ArrowRight') input.right = false;
	});

	ready = true;
	layout();
	draw();
	loadFont().then(() => !loop.running && draw());

	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		start() {
			fx.clear();
			input.target = null; input.left = false; input.right = false;
			layout();
			s = newRun();
			api.setScore(0);
			startLevel();
			loop.start();
		},
		pause() {
			input.left = false; input.right = false;
			loop.stop();
		},
		resume() {
			loop.start();
		},
		destroy() {
			loop.stop();
			L.off();
			cv.destroy();
		},
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
