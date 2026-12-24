/**
 * «نمای پرش» — an original stunt game. Parisa does the bike jumps of a small film crew. Hold to give gas on the run-up, let go
 * when the needle is in the green, hold again in the air to turn back, land flat on the mat. Farther and stranger every scene.
 */
import { cine, box, disc, seg, poly, text, TAU, INK, clamp } from './cine-kit.js';
import { fa, lerp } from '../lib/util.js';

const G = 900, ANG = Math.PI / 6, RUN = 760, ACC = 430, FLOOR = 470, LIP = 74;
const SETS = [
	{ name: 'کوچه قدیمی', sky: ['#ffd9a0', '#ff9e7a'], far: '#c96f5b', near: '#8d4a4a', road: '#5b4a57', what: 'crates' },
	{ name: 'کنار رودخانه', sky: ['#a8e6ff', '#e9fbff'], far: '#6dbb8a', near: '#3f8f6b', road: '#6b6154', what: 'river' },
	{ name: 'ایستگاه اتوبوس', sky: ['#b9c6ff', '#f3d9ff'], far: '#8a86c9', near: '#5c5aa0', road: '#474d66', what: 'bus' },
	{ name: 'کویر', sky: ['#ffe5a8', '#ffc48a'], far: '#dba25c', near: '#b97a3d', road: '#8c5f3c', what: 'cactus' },
	{ name: 'شب بارانی', sky: ['#1c2450', '#4b3f7e'], far: '#2b2f63', near: '#1d2049', road: '#30344f', what: 'neon' },
];

export const { achievements, mount, destroy } = cine('jump-scene', (k) => {
	let s = null;
	const range = (v) => (v * v * Math.sin(2 * ANG)) / G;
	const speedFor = (r) => Math.sqrt((r * G) / Math.sin(2 * ANG));
	const plan = (n) => {
		const gap = Math.min(180 + n * 27 + (n % 3) * 16, 470), pad = Math.max(200 - n * 8, 104);
		return { n, set: SETS[n % SETS.length], gap, pad, wind: n >= 5 ? Math.round(((n * 37) % 5) - 2) * 14 : 0 };
	};
	const hud = () => k.api.hud({ level: s.n + 1, levelLabel: 'صحنه', lives: s.lives, extra: s.streak > 1 ? `×${fa(s.streak)}` : '—', extraLabel: 'پشت‌سرهم' });
	const scene = (n) => {
		Object.assign(s, { n, p: plan(n), mode: 'ready', x: -RUN, y: 0, v: 0, vx: 0, vy: 0, rot: 0, spun: 0, flips: 0, hold: false, wait: 0, note: '' });
		s.vmin = speedFor(s.p.gap + 26) + (s.p.wind < 0 ? -s.p.wind * 0.35 : 0);
		s.vmax = speedFor(s.p.gap + s.p.pad - 18) - (s.p.wind > 0 ? s.p.wind * 0.35 : 0);
		hud();
		k.tip(n ? `صحنه ${fa(n + 1)}، ${s.p.set.name}${s.p.wind ? `؛ باد ${s.p.wind > 0 ? 'از پشت' : 'از روبه‌رو'}` : ''}` : k.touch ? 'نگه دار تا گاز بدهی؛ عقربه که سبز شد رها کن' : 'Space را نگه دار تا گاز بدهی؛ عقربه که سبز شد رها کن', 4.5);
	};
	const finish = (ok, why) => {
		s.mode = 'done';
		s.wait = ok ? 1.5 : 1.7;
		s.ok = ok;
		if (ok) {
			const off = Math.abs(s.x - (s.p.gap + s.p.pad / 2)) / (s.p.pad / 2), sharp = off < 0.28;
			s.streak++;
			const pts = Math.round((200 + s.n * 30 + (sharp ? 150 : 0) + s.flips * 220) * (1 + Math.min(s.streak - 1, 5) * 0.15));
			k.score += pts;
			s.landed++;
			s.flipsAll += s.flips;
			s.note = sharp ? 'عالی! درست وسط تشک' : s.flips ? 'چه چرخشی!' : 'قبول شد!';
			k.float(k.W / 2, 210, `+${fa(pts)}`, '#fff3b0', 30);
			k.fx('good');
			k.burst(k.W * 0.5, FLOOR - 30, '#fde68a', 22, 220);
			k.unlock('first');
			if (sharp) k.unlock('mark');
			if (s.flips) k.unlock('flip');
			if (s.flipsAll > 2) k.unlock('double');
			if (s.streak === 5) k.unlock('five');
			if (s.n + 1 === 10) k.unlock('ten');
		} else {
			s.lives--;
			s.streak = 0;
			s.note = why;
			k.fx('thud');
			k.shake.add(9, 0.35);
			k.burst(k.W * 0.5, FLOOR - 20, '#e5e7eb', 26, 200, 7);
		}
		hud();
	};
	const press = () => {
		if (s.mode === 'ready') { s.mode = 'run'; k.fx('clap'); }
		s.hold = true;
	};
	const bike = (g, dust) => {
		// 0,0 = between the wheels on the ground
		for (const x of [-24, 24]) { disc(g, x, -13, 13, 13, '#2b2b33', 3); g.save(); g.translate(x, -13); g.rotate(s.x / 13); seg(g, [-8, 0, 8, 0], '#cbd5e1', 2); seg(g, [0, -8, 0, 8], '#cbd5e1', 2); g.restore(); disc(g, x, -13, 4, 4, '#cbd5e1', 2); }
		seg(g, [-24, -13, -6, -20, 12, -20, 24, -13], INK, 9);
		seg(g, [-24, -13, -6, -20, 12, -20, 24, -13], '#9aa4b5', 4);
		poly(g, [-26, -34, -4, -30, 16, -38, 22, -28, 6, -20, -14, -22], '#f43f5e');
		seg(g, [18, -34, 24, -13], INK, 5);
		seg(g, [16, -42, 24, -46], INK, 4);
		// Parisa
		const lean = clamp(s.v / 900, 0, 0.5) * 8;
		seg(g, [-8, -34, 4, -26, 0, -16], INK, 11);
		seg(g, [-8, -34, 4, -26, 0, -16], '#334155', 6);
		poly(g, [-14, -36, -2, -36, 8 + lean, -62, -6 + lean, -66], '#fbbf24');
		seg(g, [4 + lean, -58, 14, -48, 20, -44], INK, 9);
		seg(g, [4 + lean, -58, 14, -48, 20, -44], '#fbbf24', 4.5);
		disc(g, 4 + lean, -76, 13, 13, '#38bdf8');
		box(g, 5 + lean, -82, 14, 10, 4, '#0f172a', 2.5);
		seg(g, [-7 + lean, -74, -20, -70 + Math.sin(k.t * 14) * 3, -28, -74], '#7c2d12', 5);
		if (dust && !k.calm) for (let i = 0; i < 3; i++) { g.globalAlpha = 0.35; disc(g, -40 - ((k.t * 160 + i * 22) % 60), -6 - i * 3, 6 + i * 2, 5 + i, '#fff', 0); g.globalAlpha = 1; }
	};
	const hazard = (g, p) => {
		const w = p.gap - 24, x0 = 12;
		if (p.set.what === 'river') {
			g.fillStyle = '#38a5e0';
			g.fillRect(x0 - 12, FLOOR + 8, p.gap, 140);
			for (let i = 0; i < 6; i++) seg(g, [x0 + ((i * 83 + k.t * 30) % w), FLOOR + 26 + i * 13, x0 + ((i * 83 + k.t * 30) % w) + 26, FLOOR + 26 + i * 13], '#c9f0ff', 3);
			return;
		}
		const n = Math.max(1, Math.floor(w / 92)), step = w / n;
		for (let i = 0; i < n; i++) {
			const x = x0 + i * step + step / 2;
			if (p.set.what === 'bus') { box(g, x - 42, FLOOR - 52, 84, 46, 9, ['#ef4444', '#f59e0b', '#22c55e'][i % 3]); for (let j = 0; j < 3; j++) box(g, x - 35 + j * 25, FLOOR - 45, 20, 15, 3, '#d8f3ff', 2.5); disc(g, x - 24, FLOOR - 5, 8, 8, '#2b2b33'); disc(g, x + 24, FLOOR - 5, 8, 8, '#2b2b33'); }
			else if (p.set.what === 'cactus') { box(g, x - 9, FLOOR - 58, 18, 58, 9, '#3fa85f'); seg(g, [x - 9, FLOOR - 24, x - 24, FLOOR - 28, x - 24, FLOOR - 42], INK, 13); seg(g, [x - 9, FLOOR - 24, x - 24, FLOOR - 28, x - 24, FLOOR - 42], '#3fa85f', 7); disc(g, x, FLOOR - 60, 6, 5, '#ff7aa2', 2.5); }
			else if (p.set.what === 'neon') { box(g, x - 36, FLOOR - 48, 72, 40, 8, '#2a1e52'); g.shadowColor = '#f0f'; g.shadowBlur = k.calm ? 0 : 12; text(g, ['سینما', 'کافه', 'باز'][i % 3], x, FLOOR - 28, 20, i % 2 ? '#7df9ff' : '#ff8adf'); g.shadowBlur = 0; }
			else { box(g, x - 30, FLOOR - 30, 30, 30, 4, '#d29a55'); box(g, x + 1, FLOOR - 30, 30, 30, 4, '#c0853f'); box(g, x - 15, FLOOR - 58, 30, 28, 4, '#e0ac68'); seg(g, [x - 10, FLOOR - 44, x + 10, FLOOR - 44], INK, 2.5); }
		}
	};
	return {
		get s() { return s; }, plan, scene, speedFor,
		reset() { s = { lives: 3, streak: 0, landed: 0, flipsAll: 0 }; scene(0); },
		down: press,
		up() { s.hold = false; },
		key(c) { if (c === 'go' || c === 'up' || c === 'right') press(); },
		keyup(c) { if (c === 'go' || c === 'up' || c === 'right') s.hold = false; },
		update(dt) {
			if (s.mode === 'run') {
				s.v = clamp(s.v + (s.hold ? ACC : -95) * dt, 0, 760);
				s.x += s.v * dt * (s.x > -128 ? Math.cos(ANG) : 1);
				const lipX = -LIP / Math.tan(ANG);
				if (s.x > lipX) { s.y = Math.min(LIP, (s.x - lipX) * Math.tan(ANG)); s.rot = -ANG; } else { s.y = 0; s.rot = 0; }
				if (s.v <= 0 && !s.hold && s.x > -RUN + 5) return finish(false, 'موتور وسط راه خاموش شد');
				if (s.x >= 0) {
					s.mode = 'air';
					s.vx = s.v * Math.cos(ANG);
					s.vy = s.v * Math.sin(ANG);
					s.y = LIP;
					s.hold = false;
					k.fx('jump');
					k.fx('whoosh');
				}
			} else if (s.mode === 'air') {
				s.vx += s.p.wind * dt;
				s.vy -= G * dt;
				s.x += s.vx * dt;
				s.y += s.vy * dt;
				const w = s.hold ? -11 : s.spun < -0.6 ? -1.1 : 0.95;
				s.rot += w * dt;
				if (w < 0) s.spun += w * dt;
				const f = Math.floor((-s.spun + 1) / TAU);
				if (f > s.flips) { s.flips = f; k.fx('pick'); k.float(k.W / 2, 160, 'یک دور کامل!', '#7df9ff', 26); }
				const p = s.p, inPad = s.x > p.gap - 8 && s.x < p.gap + p.pad + 8;
				if (s.y <= LIP && s.vy < 0 && inPad) {
					s.y = LIP;
					const r = ((((s.rot + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
					if (Math.abs(r) < 0.75) { s.rot = 0; finish(true); } else finish(false, 'کج فرود آمدی؛ در هوا کوتاه‌تر نگه دار');
				} else if (s.y <= LIP - 6 && s.vy < 0 && s.x >= p.gap + p.pad + 8) finish(false, 'از تشک رد شدی؛ زودتر گاز را رها کن');
				else if (s.y <= 34 && s.vy < 0) { s.y = Math.max(0, s.y); finish(false, 'به تشک نرسیدی؛ کمی بیشتر گاز بده'); }
			} else if (s.mode === 'done') {
				if (s.ok) { s.x += Math.max(0, s.wait - 0.9) * 90 * dt; }
				s.wait -= dt;
				if (s.wait <= 0) {
					if (s.lives <= 0) return k.end(s.landed >= 10, `${fa(s.landed)} صحنه گرفته شد${s.flipsAll ? ` و پریسا ${fa(s.flipsAll)} دور در هوا چرخید` : ''}. ${s.note}.`, { level: s.n + 1 });
					scene(s.ok ? s.n + 1 : s.n);
				}
			}
		},
		draw(g) {
			const W = k.W, p = s.p, S = p.set;
			// the camera pulls back so that both ramps fit
			const inAir = s.mode === 'air' || s.mode === 'done', want = Math.min(1, W / (p.gap + p.pad + 330));
			const z = inAir || s.x > -260 ? want : Math.min(1, W / 620);
			s.z = s.z ? lerp(s.z, z, 0.08) : z;
			const focus = clamp(s.x + 120, -RUN + 180, p.gap / 2 + p.pad / 2);
			s.cx = s.cx === undefined || Math.abs(s.cx - focus) > 900 ? focus : lerp(s.cx, focus, 0.14);
			const sky = g.createLinearGradient(0, 0, 0, 520);
			sky.addColorStop(0, S.sky[0]);
			sky.addColorStop(1, S.sky[1]);
			g.fillStyle = sky;
			g.fillRect(0, 0, W, 600);
			disc(g, W * 0.8, 120, 38, 38, S.what === 'neon' ? '#f6f1d1' : '#fff6cf', 0);
			for (let i = -1; i < 9; i++) {
				const x = (((i * 170 - s.cx * 0.15) % 1360) + 1360) % 1360 - 170, hh = 90 + ((i * 53 + 300) % 90);
				if (S.what === 'cactus') { g.fillStyle = S.far; g.beginPath(); g.ellipse(x + 80, 440, 150, hh * 0.8, 0, Math.PI, 0); g.fill(); }
				else { g.fillStyle = S.far; g.fillRect(x, 440 - hh, 120, hh + 60); g.fillStyle = S.what === 'neon' ? '#ffd76a' : 'rgba(255,255,255,.28)'; for (let j = 0; j < 6; j++) g.fillRect(x + 16 + (j % 3) * 34, 456 - hh + Math.floor(j / 3) * 34, 16, 18); }
			}
			g.fillStyle = S.near;
			g.fillRect(0, 432, W, 60);
			g.save();
			g.translate(W / 2, FLOOR);
			g.scale(s.z, s.z);
			g.translate(-s.cx, -FLOOR);
			k.shake.apply(g);
			const L = s.cx - W / s.z, R = s.cx + W / s.z;
			g.fillStyle = S.road;
			g.fillRect(L, FLOOR, R - L, 700);
			seg(g, [L, FLOOR, R, FLOOR], INK, 4);
			for (let x = Math.floor(L / 80) * 80; x < R; x += 80) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x, FLOOR + 38, 42, 6); }
			hazard(g, p);
			const lx = -LIP / Math.tan(ANG);
			poly(g, [lx, FLOOR, 0, FLOOR - LIP, 0, FLOOR], '#f59e0b');
			for (let i = 1; i < 4; i++) seg(g, [lx * (1 - i / 4), FLOOR, lx * (1 - i / 4), FLOOR - (LIP * i) / 4], INK, 3);
			// landing deck with a mat
			box(g, p.gap, FLOOR - LIP + 16, p.pad, LIP - 16, 4, '#7c5cff');
			box(g, p.gap - 4, FLOOR - LIP, p.pad + 8, 20, 9, '#ff7a59');
			const mx = p.gap + p.pad / 2;
			seg(g, [mx - 13, FLOOR - LIP + 4, mx + 13, FLOOR - LIP + 16], '#fff', 5);
			seg(g, [mx + 13, FLOOR - LIP + 4, mx - 13, FLOOR - LIP + 16], '#fff', 5);
			// camera crew
			const kx = p.gap + p.pad + 70;
			seg(g, [kx, FLOOR - 44, kx - 16, FLOOR, kx, FLOOR - 44, kx + 16, FLOOR], INK, 4);
			box(g, kx - 20, FLOOR - 66, 36, 24, 4, '#475569');
			poly(g, [kx - 20, FLOOR - 60, kx - 34, FLOOR - 66, kx - 34, FLOOR - 44, kx - 20, FLOOR - 50], '#334155');
			disc(g, kx - 10, FLOOR - 72, 8, 8, '#334155');
			disc(g, kx + 8, FLOOR - 72, 8, 8, '#334155');
			g.save();
			g.translate(s.x, FLOOR - s.y);
			if (s.mode === 'air' || (s.mode === 'done' && !s.ok)) { g.translate(0, -30); g.rotate(s.rot); g.translate(0, 30); } else g.rotate(s.rot);
			bike(g, s.mode === 'run' && s.hold);
			g.restore();
			g.restore();
			// speed gauge
			const gw = Math.min(320, W - 60), gx = (W - gw) / 2, gy = 548, f = (v) => gx + clamp(v / 760, 0, 1) * gw;
			box(g, gx - 8, gy - 13, gw + 16, 32, 14, 'rgba(15,18,32,.86)', 0);
			g.fillStyle = '#334155';
			g.fillRect(gx, gy - 4, gw, 14);
			g.fillStyle = '#22c55e';
			g.fillRect(f(s.vmin), gy - 4, Math.max(5, f(s.vmax) - f(s.vmin)), 14);
			box(g, f(s.v) - 4, gy - 11, 8, 28, 3, '#fff', 2);
			if (p.wind) { const d = Math.sign(p.wind); for (let i = 0; i < 4; i++) { const x = ((k.t * 90 * d + i * 130) % W + W) % W; seg(g, [x, 96 + i * 26, x + 34 * d, 96 + i * 26], 'rgba(255,255,255,.6)', 3); } }
			if (s.mode === 'done') { const w = Math.min(W - 40, 420); box(g, W / 2 - w / 2, 252, w, 54, 16, s.ok ? '#16a34a' : '#be123c'); text(g, s.note, W / 2, 280, W < 500 ? 18 : 21); }
			k.parts.draw(g);
			k.floats.draw(g);
		},
		save() { return s.n ? { n: s.n, lives: s.lives, streak: s.streak, landed: s.landed, flipsAll: s.flipsAll } : null; },
		load(d) { Object.assign(s, d); scene(d.n); },
	};
}, {
	ratio: ['16/10', '1/1'], label: 'صحنه پرش با موتور از پهلو',
	music: { bpm: 138, root: 50, scale: [0, 2, 4, 5, 7, 9, 10], drum: 'D.t.D.tk', bassOn: [0, 2, 4, 6], bass: [0, 0, 3, 0, 4, 3, 0, 4], form: [0, 1, 2, 1, 0, 3, 2, 3], wave: 'square', vol: 0.028, hold: 1.1, lead: [[0, null, 2, 4, null, 2, 4, null], [5, null, 4, null, 2, null, null, 1], [3, 5, null, 5, 7, null, 5, null], [4, null, 6, 4, null, 2, 1, null]] },
});
