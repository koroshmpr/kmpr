/**
 * «ضربات پنالتی» — 5 kicks each, then sudden death. The goal is split into 6 zones.
 * You shoot: the robot keeper sways on its line; shoot to the side it is moving away from (it also learns repeats).
 * You keep: the robot's gaze may lie, its body does not — it leans to the real side just before the kick.
 * Two players: P1 shoots / P2 keeps, roles swap each kick; the shooter's choice stays hidden.
 *
 * Everything runs on one dt clock (the canvas loop), so a hidden tab, the pause screen or the mode menu freezes the match.
 * Canvas = scene; the six DOM buttons on top of the goal = input (touch, mouse, Tab/arrows, 7 8 9 / 4 5 6).
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles } from '../lib/fx.js';
import { FONT, clamp, fa, lerp, listeners, randInt } from '../lib/util.js';

export const achievements = CATALOG.penalty.achievements;

// keep: base chance the AI keeper reads the shot · sway: rad/s · learn: extra chance per repeated corner
// tell: gaze is honest · run: run-up seconds · lean: seconds of body lean before the kick · tilt: how far it leans
const LEVELS = {
	easy: { keep: 0.34, sway: 1.7, learn: 0, tell: 0.62, run: 1.7, lean: 1.15, tilt: 0.34, bonus: 0 },
	medium: { keep: 0.46, sway: 2.3, learn: 0.08, tell: 0.4, run: 1.45, lean: 0.8, tilt: 0.28, bonus: 1200 },
	hard: { keep: 0.56, sway: 3.1, learn: 0.12, tell: 0.2, run: 1.2, lean: 0.55, tilt: 0.22, bonus: 2800 },
};
const TIP = 0.3; // same column, other row: fingertip save
const RUN = 0.35; // your own run-up
const FLY = 0.45;
const SHOW = 1.45; // result on screen before the next kick
const ZONES = ['بالا چپ', 'بالا وسط', 'بالا راست', 'پایین چپ', 'پایین وسط', 'پایین راست'];
const KEYS = { 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5 };
const KITS = [
	{ shirt: '#f5a524', dark: '#b9770f', shorts: '#16223a', skin: '#e8b48c', hair: '#1b1410' },
	{ shirt: '#38bdf8', dark: '#1c7fb0', shorts: '#16223a', skin: '#d9a07a', hair: '#2a1a10' },
	{ shirt: '#e2566f', dark: '#9d3247', shorts: '#2a3550', skin: '#aab6c8', hair: '#77849a', robot: true },
];
// Pose = [rotation, hip L, knee L, hip R, knee R, shoulder L, elbow L, shoulder R, elbow R] (0 = down, π = up)
const POSE = {
	ready: [0, -0.42, 0.12, 0.42, -0.12, -1.0, -2.0, 1.0, 2.0],
	stand: [0, -0.12, -0.04, 0.12, 0.04, -0.3, -0.15, 0.3, 0.15],
	run1: [0, -0.5, -0.1, 0.35, 0.05, -0.7, -1.3, 0.5, 1.4],
	run2: [0, -0.1, 0.1, 0.55, 0.1, -0.4, -1.2, 0.8, 1.3],
	kick: [-0.12, -0.12, 0.02, 0.85, 1.1, -1.5, -1.2, 0.9, 0.7],
	joy: [0, -0.25, -0.1, 0.25, 0.1, -2.6, -2.9, 2.6, 2.9],
	sad: [0, -0.1, -0.03, 0.1, 0.03, -0.55, 0.9, 0.55, -0.9],
};
const REACH = 0.7; // pelvis → gloves with the arms up, in body heights
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const sum = (m) => m.reduce((x, y) => x + y, 0);
const sideOf = (z) => (z % 3) - 1;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('pk-stage');
	const L = listeners();
	const calm = api.reducedMotion;
	let mode = null;
	let s = null;
	let queue = [];
	let paused = false;
	let clock = 0;
	const later = (fn, sec) => queue.push({ fn, t: sec });
	const lv = () => LEVELS[mode.level] || LEVELS.easy;
	const local = () => mode.type === 'local';

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'آسان', hint: 'نگاهش بیشتر وقت‌ها راست می‌گوید' },
			{ id: 'medium', label: 'متوسط', hint: 'گاهی با نگاهش گول می‌زند' },
			{ id: 'hard', label: 'حرفه‌ای', hint: 'به نگاهش اعتماد نکن؛ خم‌شدن تنش را ببین' },
		],
		local: true,
		summary: () => (s ? `${fa(sum(s.marks[0]))} بر ${fa(sum(s.marks[1]))}` : ''),
		onStart: (m) => { mode = m; paused = false; startMatch(); loop.start(); },
		onMenu: () => { queue = []; s = null; mode = null; setPhase('off'); ui.players(players()); say(''); draw(); },
	});

	const el = document.createElement('div');
	el.className = 'pk';
	el.dir = 'ltr';
	el.innerHTML = `<div class="pk__goal" data-goal>${ZONES.map((n, z) => `<button type="button" class="pk__zone" data-z="${z}" aria-label="${n}"><i aria-hidden="true">${api.touch ? '' : fa([7, 8, 9, 4, 5, 6][z])}</i></button>`).join('')}</div>
		<p class="pk__msg" data-msg dir="rtl" aria-live="polite"></p>`;
	ui.board.appendChild(el);
	const goalEl = el.querySelector('[data-goal]');
	const msgEl = el.querySelector('[data-msg]');
	const zones = [...el.querySelectorAll('.pk__zone')];
	const bar = ui.root.querySelector('[data-bar]');
	const foot = ui.root.querySelector('.mx-foot');
	const fx = new Particles(120);

	const setPhase = (p) => { if (s) s.phase = p; el.dataset.phase = p; };
	const say = (text, tone = '') => {
		msgEl.textContent = text;
		msgEl.className = `pk__msg${tone ? ` is-${tone}` : ''}`;
		if (text) { void msgEl.offsetWidth; msgEl.classList.add('is-on'); }
	};

	/* ---------------- players bar ---------------- */
	const name = (seat) => (mode && local() ? `بازیکن ${fa(seat + 1)}` : seat === 0 ? 'شما' : 'ربات');
	const pips = (seat) => {
		const m = s ? s.marks[seat] : [];
		const from = m.length > 5 ? m.length - 5 : 0; // sudden death: the last five
		let out = '';
		for (let i = 0; i < 5; i++) {
			const v = m[from + i];
			out += `<i class="${v === undefined ? '' : v ? 'is-in' : 'is-out'}"></i>`;
		}
		return `<span class="pk-pips" role="img" aria-label="${fa(sum(m))} گل از ${fa(m.length)} ضربه">${out}</span>`;
	};
	const players = () => [0, 1].map((seat) => ({ name: name(seat), avatar: seat ? playerAvatar({ player: 'pk-bot', avatar: { style: 'blocks', hue: 10 } }) : playerAvatar('me'), sub: pips(seat), seat }));
	const bars = () => ui.players(players(), s && s.phase !== 'over' ? shooter() : null, s ? [sum(s.marks[0]), sum(s.marks[1])] : null);

	/* ---------------- match flow ---------------- */
	const blank = () => ({ kick: 0, marks: [[], []], phase: 'aim', shot: -1, dive: -1, saves: 0, shots: [], look: -1, rt: 0, rd: 1, ft: -1, pt: -1, saved: false, tip: false, early: false, sway: 0 });
	const startMatch = () => {
		queue = [];
		s = blank();
		fx.clear();
		if (!local()) api.setScore(0);
		sound('whistle');
		next();
	};
	const shooter = () => s.kick % 2;
	const winner = (marks = s.marks) => {
		const a = sum(marks[0]), b = sum(marks[1]), ka = marks[0].length, kb = marks[1].length;
		if (ka <= 5 && kb <= 5) {
			if (a > b + (5 - kb)) return 0;
			if (b > a + (5 - ka)) return 1;
			return null;
		}
		return ka === kb && a !== b ? (a > b ? 0 : 1) : null;
	};
	/** What this kick can decide: 'win' = a goal ends it for the shooter, 'must' = a miss loses it. */
	const stakes = () => {
		const sh = shooter();
		const w = (v) => winner(s.marks.map((m, i) => (i === sh ? m.concat(v) : m)));
		return { win: w(1) === sh, must: w(0) === 1 - sh };
	};
	const next = (wait = 0.35) => {
		const sh = shooter(), st = stakes();
		Object.assign(s, { shot: -1, dive: -1, look: -1, rt: 0, ft: -1, pt: -1, saved: false, tip: false, early: false });
		fx.clear();
		say(s.kick === 10 ? 'گل طلایی!' : '');
		const round = s.kick >= 10 ? 'گل طلایی' : `ضربه ${fa((s.kick >> 1) + 1)} از ۵`;
		if (local()) {
			setPhase('aim');
			ui.status(`${name(sh)}: شوت بزن. ${name(1 - sh)} نگاه نکند!`, 'turn');
		} else if (sh === 0) {
			setPhase('aim');
			ui.status(st.win ? 'گل کنی، بردی!' : st.must ? 'باید گل کنی!' : `${round}: یک گوشه را بزن`, 'turn');
		} else {
			setPhase('tell');
			s.shot = randInt(0, 5);
			const look = Math.random() < lv().tell ? s.shot : randInt(0, 5);
			ui.status(st.must ? 'مهار کنی، بردی!' : 'ربات کجا را نگاه می‌کند؟', 'turn');
			later(() => { s.look = look; sound('gaze'); }, wait);
			later(() => {
				s.look = -1;
				s.rt = 0;
				s.rd = lv().run;
				setPhase('dive');
				ui.status(st.win ? 'باید مهار کنی! شیرجه بزن' : 'شیرجه بزن!', 'turn');
			}, wait + 0.9);
		}
		bars();
	};
	const pick = (z) => {
		if (!s || frozen()) return;
		if (s.phase === 'aim') {
			s.shot = z;
			api.sfx('click');
			if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur(); // never show the choice
			if (local()) {
				// Short lock: a double tap by the shooter must not become the keeper's dive.
				setPhase('lock');
				ui.status(`${name(1 - shooter())}: حالا تو! شیرجه به کدام گوشه؟`, 'turn');
				later(() => setPhase('dive'), 0.6);
				return;
			}
			s.dive = keeperDive(z);
			s.shots.push(z);
			toRun(RUN);
		} else if (s.phase === 'dive' && s.dive < 0) {
			s.dive = z;
			api.sfx('click');
			if (local()) {
				judge();
				toRun(RUN);
			} else {
				s.rd = Math.min(s.rd, s.rt + 0.25); // decided early → the kick comes at once
				setPhase('run');
				s.early = true;
			}
		}
	};
	const toRun = (d) => { s.rt = 0; s.rd = d; setPhase('run'); ui.status(''); };
	/** AI keeper: reads the shot more often when it already moves that way or you repeat a corner. */
	const keeperDive = (z) => {
		const c = lv(), lean = Math.sin(s.sway), side = sideOf(z);
		let p = c.keep * (side ? 1 + 0.75 * lean * side : 1.45 - 0.9 * Math.abs(lean));
		for (let i = s.shots.length - 1; i >= 0 && s.shots[i] === z; i--) p += c.learn;
		s.saved = Math.random() < clamp(p, 0.04, 0.85);
		s.tip = s.saved && Math.random() < 0.3;
		if (s.saved) return s.tip ? (z + 3) % 6 : z;
		const other = [0, 1, 2, 3, 4, 5].filter((d) => d !== z && d % 3 !== z % 3);
		return other[randInt(0, other.length - 1)];
	};
	/** Human keeper: right zone = save, right column = sometimes fingertips; no dive = he only covers the middle. */
	const judge = () => {
		const d = s.dive < 0 ? 4 : s.dive;
		s.tip = s.dive >= 0 && d !== s.shot && d % 3 === s.shot % 3 && Math.random() < TIP;
		s.saved = d === s.shot || s.tip;
	};
	const strike = () => {
		if (!local() && shooter() === 1) judge();
		s.ft = 0;
		setPhase('fly');
		ui.status('');
		sound('kick');
	};
	const outcome = () => {
		const sh = shooter(), ai = !local(), mine = ai && sh === 0, good = ai ? s.saved !== mine : !s.saved;
		s.pt = 0;
		setPhase('done');
		s.marks[sh].push(s.saved ? 0 : 1);
		say(s.saved ? (s.tip ? 'با نوک انگشت!' : 'مهار شد!') : 'گل!', ai ? (good ? 'good' : 'bad') : s.saved ? 'save' : 'good');
		sound(s.saved ? 'glove' : 'net');
		if (good) sound('cheer');
		else api.sfx('hurt');
		const T = ballAt(1);
		fx.burst(T.x, T.y, { n: calm ? 6 : good ? 34 : 10, color: s.saved ? '#e8edf5' : KITS[sh ? (ai ? 2 : 1) : 0].shirt, speed: G.H * 1.7, size: G.H * 0.035, gravity: G.H * 2, life: 0.9 });
		if (ai && sh === 1 && s.saved) {
			s.saves++;
			api.unlock('save');
			if (s.saves === 3) api.unlock('wall');
		}
		if (mine && !s.saved && s.shot < 3 && s.shot !== 1) api.unlock('top');
		if (ai) api.setScore(points());
		bars(); // s.kick stays until the picture is over (shooter, colours)
		later(() => {
			s.kick++;
			const w = winner();
			if (w === null) next();
			else end(w);
		}, SHOW);
	};
	const points = () => Math.min(10000, sum(s.marks[0]) * 400 + s.saves * 300);
	const hint = () => {
		const same = Math.max(...ZONES.map((_, z) => s.shots.filter((x) => x === z).length));
		if (mode.level !== 'easy' && same >= 3 && s.marks[0].includes(0)) return 'زیاد به یک گوشه زدی؛ دروازه‌بان یاد می‌گیرد.';
		if (s.saves < 2) return 'قبل از شوت ببین ربات به کدام سمت خم می‌شود؛ تنش دروغ نمی‌گوید.';
		return 'وقتی دروازه‌بان به یک سمت می‌رود، سمت دیگر را بزن.';
	};
	const end = (w) => {
		setPhase('over');
		const a = sum(s.marks[0]), b = sum(s.marks[1]), long = s.marks[0].length > 5;
		bars();
		if (local()) {
			sound('cheer');
			ui.result({ title: `${name(w)} برد!`, text: `${fa(Math.max(a, b))} بر ${fa(Math.min(a, b))}${long ? '، در گل طلایی' : ''}. وقت انتقام است؟`, tone: 'win', onPrimary: startMatch });
			return;
		}
		if (w === 0) {
			api.unlock('first_win');
			if (mode.level === 'hard') api.unlock('pro');
			api.sfx('level');
			const best = s.marks[0].length >= 3 && !s.marks[0].includes(0) ? 'همه شوت‌هایت گل شد!' : long ? 'در گل طلایی کار را تمام کردی!' : s.saves ? `${fa(s.saves)} پنالتی را گرفتی.` : 'با شوت‌هایت بردی.';
			const tip = mode.level !== 'hard' && a - b > 1 ? 'برای امتیاز بیشتر سطح سخت‌تر را بزن.' : s.saves > 1 && !s.marks[0].includes(0) ? '' : hint();
			api.over({ score: Math.min(10000, points() + lv().bonus), meta: { mode: mode.level, result: 'win', summary: `${fa(a)} بر ${fa(b)} بردی. ${best} ${tip}`.trim() } });
			return;
		}
		api.setScore(0); // only wins score
		ui.result({ title: 'ربات برد', text: `${fa(a)} بر ${fa(b)}${long ? '، در گل طلایی' : ''}. ${hint()}`, tone: 'loss', onPrimary: () => { api.begin(); startMatch(); } });
	};

	const sound = (n) => api.sfx({
		whistle: [['square', 2300, 2350, 0.09, 0.02], ['square', 2300, 2250, 0.22, 0.025, 0.13]],
		gaze: [['sine', 520, 700, 0.12, 0.05]],
		kick: [['sine', 170, 55, 0.13, 0.2], ['noise', 0, 0, 0.05, 0.07]],
		net: [['noise', 0, 0, 0.22, 0.05]],
		glove: [['sine', 240, 90, 0.1, 0.16], ['noise', 0, 0, 0.07, 0.08]],
		cheer: [['noise', 0, 0, 0.4, 0.035], ['noise', 0, 0, 0.4, 0.045, 0.15], ['noise', 0, 0, 0.4, 0.03, 0.4], ['triangle', 523, 523, 0.1, 0.06], ['triangle', 784, 784, 0.18, 0.06, 0.1]],
	}[n]);

	/* ---------------- scene geometry (CSS px) ---------------- */
	const G = { w: 0, h: 0, W: 0, H: 0, x: 0, top: 0, bot: 0, bx: 0, by: 0, r: 0 };
	let cv = null, bg = null, crowd = null, ball = null;
	const paint = (w, h, dpr, fn) => {
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round(w * dpr));
		c.height = Math.max(1, Math.round(h * dpr));
		const x = c.getContext('2d');
		x.scale(dpr, dpr);
		fn(x);
		return c;
	};
	const layout = () => {
		const { w, h, dpr } = cv.view;
		if (!w || !h) return false;
		const barH = bar.offsetHeight, footH = foot.offsetHeight, wide = h < 460 && w > h * 1.6;
		const chips = Math.max(0, ...[...bar.children].map((c) => c.offsetWidth));
		const free = h - barH - footH;
		const W = wide ? Math.min(w - chips * 2 - 72, h * 1.5) : Math.min(w * 0.92, 680, free * 1.15);
		const H = Math.min(W * (w < 600 ? 0.47 : 0.41), h * 0.55);
		const top = wide ? 22 : barH + Math.max(58, (free - H) * 0.26);
		Object.assign(G, { w, h, W, H, x: w / 2 - W / 2, top, bot: top + H, bx: w / 2, r: clamp(H * 0.115, 13, 26) });
		G.by = Math.min(G.bot + Math.max(H * 0.95, (h - footH - G.bot) * 0.5), h - (wide ? G.r + 8 : footH + G.r + 12));
		Object.assign(goalEl.style, { left: `${G.x}px`, top: `${top}px`, width: `${W}px`, height: `${H}px` });
		// Result text: in the stand above the goal; short landscape has no room there → beside the ball.
		Object.assign(msgEl.style, { left: wide ? '56%' : '0', top: `${wide ? (G.bot + h) / 2 : (barH + top) / 2}px` });
		bg = paint(w, h, dpr, drawBg);
		crowd = [0, 1].map((k) => paint(w, standBottom(), dpr, (x) => drawCrowd(x, k)));
		ball = paint(G.r * 2 + 4, G.r * 2 + 4, dpr, drawBall);
		return true;
	};
	const grass = () => G.bot - G.H * 0.2;
	const standBottom = () => Math.max(4, grass() - G.H * 0.24);
	const zoneAt = (z) => ({ x: G.x + (G.W * ((z % 3) * 2 + 1)) / 6, y: G.top + G.H * (z < 3 ? 0.24 : 0.76) });

	const drawBg = (x) => {
		const { w, h } = G, y0 = grass(), sb = standBottom();
		let g = x.createLinearGradient(0, 0, 0, sb);
		g.addColorStop(0, '#0a1120');
		g.addColorStop(1, '#16223a');
		x.fillStyle = g;
		x.fillRect(0, 0, w, h);
		// Floodlight glow
		[0.12, 0.88].forEach((k) => {
			g = x.createRadialGradient(w * k, 0, 0, w * k, 0, Math.max(w, h) * 0.55);
			g.addColorStop(0, 'rgba(186,214,255,.2)');
			g.addColorStop(1, 'rgba(186,214,255,0)');
			x.fillStyle = g;
			x.fillRect(0, 0, w, y0);
		});
		// Ad boards
		x.fillStyle = '#101a2c';
		x.fillRect(0, sb, w, y0 - sb);
		x.fillStyle = 'rgba(255,255,255,.12)';
		x.fillRect(0, sb, w, 1);
		const bh = y0 - sb, bw = bh * 5;
		x.font = `900 ${bh * 0.5}px ${FONT}`;
		x.textAlign = 'center';
		x.textBaseline = 'middle';
		for (let i = -Math.ceil(w / bw / 2); i <= w / bw / 2; i++) {
			x.fillStyle = i & 1 ? 'rgba(52,211,153,.55)' : 'rgba(232,237,245,.4)';
			x.fillText('KMPR.IR', w / 2 + (i + 0.5) * bw, sb + bh * 0.54);
		}
		// Pitch with mown stripes that grow towards the camera
		g = x.createLinearGradient(0, y0, 0, h);
		g.addColorStop(0, '#176b45');
		g.addColorStop(1, '#0c4330');
		x.fillStyle = g;
		x.fillRect(0, y0, w, h - y0);
		x.fillStyle = 'rgba(255,255,255,.045)';
		for (let y = y0, d = G.H * 0.1, i = 0; y < h; y += d, d *= 1.3, i++) if (i & 1) x.fillRect(0, y, w, d);
		// Goal line, six-yard box, spot
		x.strokeStyle = 'rgba(255,255,255,.6)';
		x.lineWidth = 2;
		x.beginPath();
		x.moveTo(0, G.bot);
		x.lineTo(w, G.bot);
		const o = G.W * 0.12, by = G.bot + (G.by - G.bot) * 0.45;
		x.moveTo(G.x - o, G.bot);
		x.lineTo(G.x - o * 2.6, by);
		x.lineTo(G.x + G.W + o * 2.6, by);
		x.lineTo(G.x + G.W + o, G.bot);
		x.stroke();
		x.fillStyle = 'rgba(255,255,255,.75)';
		x.beginPath();
		x.ellipse(G.bx, G.by + G.r * 0.95, G.r * 0.7, G.r * 0.2, 0, 0, 7);
		x.fill();
	};
	const drawCrowd = (x, odd) => {
		const r = clamp(G.H * 0.04, 4, 8), cols = ['#22304d', '#2a3a5c', '#1c2842', '#31456b', '#22304d', '#2a3a5c', '#6d5430', '#2a5a58'], sb = standBottom();
		for (let y = sb - r * 0.4, i = 0; y > 0; y -= r * 2.3, i++) {
			if ((i & 1) !== odd) continue;
			x.globalAlpha = clamp((y / sb) * 0.75, 0.08, 0.7);
			for (let cx = i % 4 < 2 ? 0 : r * 1.5, j = 0; cx < G.w + r; cx += r * 3, j++) {
				const q = (i * 7 + j * 13 + ((i * j) % 11)) % cols.length;
				if ((i * 5 + j * 3) % 17 === 0) continue; // an empty seat
				x.fillStyle = cols[q];
				x.beginPath();
				x.arc(cx, y - r * 0.9, r * 0.75, 0, 7);
				x.fill();
				x.fillRect(cx - r, y - r * 0.2, r * 2, r * 1.6);
			}
		}
	};
	const drawBall = (x) => {
		const r = G.r;
		x.translate(r + 2, r + 2);
		const g = x.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
		g.addColorStop(0, '#fff');
		g.addColorStop(0.7, '#e6ebf3');
		g.addColorStop(1, '#a9b4c6');
		x.fillStyle = g;
		x.beginPath();
		x.arc(0, 0, r, 0, 7);
		x.fill();
		x.clip();
		x.fillStyle = x.strokeStyle = '#1a2438';
		x.lineWidth = r * 0.08;
		const penta = (cx, cy, q, a) => {
			x.beginPath();
			for (let i = 0; i < 5; i++) x.lineTo(cx + Math.cos(a + i * 1.2566) * q, cy + Math.sin(a + i * 1.2566) * q);
			x.closePath();
			x.fill();
		};
		penta(0, 0, r * 0.36, -1.5708);
		for (let i = 0; i < 5; i++) {
			const a = -1.5708 + i * 1.2566;
			x.beginPath();
			x.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
			x.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
			x.stroke();
			penta(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, r * 0.32, a + 3.1416);
		}
	};

	/* ---------------- live drawing ---------------- */
	/** Ball position, k 0 → 1 = spot → goal; slight arc. */
	const ballAt = (k) => {
		const T = zoneAt(s.shot < 0 ? 4 : s.shot);
		return { x: lerp(G.bx, T.x, k), y: lerp(G.by, T.y, k) - Math.sin(k * Math.PI) * G.H * 0.16, m: lerp(1, 0.6, k) };
	};
	const drawNet = (c) => {
		const { x, top, W, H, bot } = G;
		const hit = s && s.pt >= 0 && !s.saved, T = hit ? zoneAt(s.shot) : null;
		const amp = hit ? Math.exp(-3.2 * s.pt) * Math.cos(s.pt * 13) * 0.4 : 0;
		const L0 = x + W * 0.06, W1 = W * 0.88, T0 = top + H * 0.1, H1 = H * 0.76;
		const pt = (u, v) => {
			let px = L0 + u * W1, py = T0 + v * H1;
			if (hit) {
				const dx = T.x - px, dy = T.y - py, f = amp * Math.exp(-(dx * dx + dy * dy) / (H * H * 0.18));
				px += dx * f;
				py += dy * f;
			}
			c.lineTo(px, py);
		};
		c.fillStyle = 'rgba(8,14,27,.42)';
		c.fillRect(x, top, W, H * 0.86);
		c.strokeStyle = 'rgba(226,234,246,.24)';
		c.lineWidth = 1;
		c.beginPath();
		for (let i = 0; i <= 20; i++) {
			c.moveTo(x + (W * i) / 20, top);
			for (let j = 0; j <= 8; j++) pt(i / 20, j / 8);
		}
		for (let j = 0; j <= 8; j++) {
			c.moveTo(x, top + (H * j) / 8);
			for (let i = 0; i <= 20; i++) pt(i / 20, j / 8);
			c.lineTo(x + W, top + (H * j) / 8);
		}
		c.stroke();
		// Frame
		const p = clamp(H * 0.045, 5, 10);
		c.lineJoin = 'round';
		c.lineCap = 'butt';
		for (const [col, lw, o] of [['#8c99b0', p, 0], ['#f4f7fb', p * 0.68, -p * 0.12]]) {
			c.strokeStyle = col;
			c.lineWidth = lw;
			c.beginPath();
			c.moveTo(x - p / 2 + o, bot);
			c.lineTo(x - p / 2 + o, top - p / 2 + o);
			c.lineTo(x + W + p / 2 + o, top - p / 2 + o);
			c.lineTo(x + W + p / 2 + o, bot);
			c.stroke();
		}
	};

	const P = new Array(9).fill(0); // scratch pose
	const mix = (a, b, k) => { for (let i = 0; i < 9; i++) P[i] = a[i] + (b[i] - a[i]) * k; return P; };
	const limb = (c, x, y, a1, l1, a2, l2, w, col, col2, end) => {
		const mx = x + Math.sin(a1) * l1, my = y + Math.cos(a1) * l1, ex = mx + Math.sin(a2) * l2, ey = my + Math.cos(a2) * l2;
		c.lineWidth = w;
		c.strokeStyle = col2;
		c.beginPath();
		c.moveTo(mx, my);
		c.lineTo(ex, ey);
		c.stroke();
		c.strokeStyle = col;
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(mx, my);
		c.stroke();
		c.fillStyle = end[0];
		c.beginPath();
		c.arc(ex, ey, end[1], 0, 7);
		c.fill();
	};
	/** Flat footballer, (x, y) = pelvis, S = body height. keeper → facing us with gloves, else seen from behind. */
	const figure = (c, x, y, S, p, kit, keeper, no) => {
		c.save();
		c.translate(x, y);
		c.rotate(p[0]);
		c.lineCap = 'round';
		c.lineJoin = 'round';
		const boot = [keeper ? '#e8edf5' : '#0a1120', S * 0.042];
		limb(c, -S * 0.055, 0, p[1], S * 0.22, p[2], S * 0.22, S * 0.075, kit.skin, kit.dark, boot);
		limb(c, S * 0.055, 0, p[3], S * 0.22, p[4], S * 0.22, S * 0.075, kit.skin, kit.dark, boot);
		c.strokeStyle = kit.shorts;
		c.lineWidth = S * 0.115;
		c.beginPath();
		c.moveTo(-S * 0.055 + Math.sin(p[1]) * S * 0.1, Math.cos(p[1]) * S * 0.1);
		c.lineTo(-S * 0.03, -S * 0.02);
		c.lineTo(S * 0.03, -S * 0.02);
		c.lineTo(S * 0.055 + Math.sin(p[3]) * S * 0.1, Math.cos(p[3]) * S * 0.1);
		c.stroke();
		const hand = keeper ? ['#f4f7fb', S * 0.052] : [kit.skin, S * 0.033];
		limb(c, -S * 0.115, -S * 0.265, p[5], S * 0.16, p[6], S * 0.17, S * 0.062, kit.shirt, keeper ? kit.shirt : kit.skin, hand);
		limb(c, S * 0.115, -S * 0.265, p[7], S * 0.16, p[8], S * 0.17, S * 0.062, kit.shirt, keeper ? kit.shirt : kit.skin, hand);
		c.fillStyle = kit.shirt;
		c.beginPath();
		c.moveTo(-S * 0.075, S * 0.01);
		c.lineTo(-S * 0.145, -S * 0.27);
		c.quadraticCurveTo(-S * 0.12, -S * 0.325, -S * 0.05, -S * 0.325);
		c.lineTo(S * 0.05, -S * 0.325);
		c.quadraticCurveTo(S * 0.12, -S * 0.325, S * 0.145, -S * 0.27);
		c.lineTo(S * 0.075, S * 0.01);
		c.closePath();
		c.fill();
		c.fillStyle = kit.dark;
		c.fillRect(-S * 0.08, -S * 0.02, S * 0.16, S * 0.03);
		c.fillStyle = kit.robot ? '#fff' : '#101a2c';
		c.font = `900 ${S * 0.13}px ${FONT}`;
		c.textAlign = 'center';
		c.textBaseline = 'middle';
		c.fillText(no, 0, -S * 0.16);
		const hy = -S * 0.41, r = S * 0.082;
		if (kit.robot) {
			c.strokeStyle = kit.hair;
			c.lineWidth = S * 0.018;
			c.beginPath();
			c.moveTo(0, hy - r);
			c.lineTo(0, hy - r * 1.7);
			c.stroke();
			c.fillStyle = kit.shirt;
			c.beginPath();
			c.arc(0, hy - r * 1.8, S * 0.02, 0, 7);
			c.fill();
			c.fillStyle = kit.skin;
			c.beginPath();
			c.roundRect(-r * 1.1, hy - r, r * 2.2, r * 1.95, r * 0.55);
			c.fill();
			c.fillStyle = keeper ? '#101a2c' : kit.hair;
			c.beginPath();
			c.roundRect(-r * 0.8, hy - r * 0.55, r * 1.6, r * 0.8, r * 0.35);
			c.fill();
			if (keeper) {
				c.fillStyle = '#5eead4';
				c.fillRect(-r * 0.5, hy - r * 0.32, r * 0.3, r * 0.34);
				c.fillRect(r * 0.2, hy - r * 0.32, r * 0.3, r * 0.34);
			}
		} else {
			c.fillStyle = kit.skin;
			c.fillRect(-S * 0.03, hy + r * 0.6, S * 0.06, S * 0.05);
			c.beginPath();
			c.arc(0, hy, r, 0, 7);
			c.fill();
			c.fillStyle = kit.hair;
			c.beginPath();
			if (keeper) c.arc(0, hy - r * 0.12, r * 1.04, Math.PI * 1.02, Math.PI * 1.98);
			else c.arc(0, hy - r * 0.1, r * 1.05, Math.PI * 0.9, Math.PI * 2.1);
			c.fill();
			if (keeper) {
				c.beginPath();
				c.arc(-r * 0.36, hy + r * 0.12, r * 0.12, 0, 7);
				c.arc(r * 0.36, hy + r * 0.12, r * 0.12, 0, 7);
				c.fill();
			}
		}
		c.restore();
	};
	const shadow = (c, x, y, rx, a = 0.28) => {
		c.fillStyle = `rgba(4,12,16,${a})`;
		c.beginPath();
		c.ellipse(x, y, rx, rx * 0.2, 0, 0, 7);
		c.fill();
	};

	const drawKeeper = (c) => {
		const S = G.H * 0.86, seat = s ? 1 - shooter() : 1, kit = KITS[seat ? (mode && local() ? 1 : 2) : 0];
		const idle = !s || s.ft < 0, aiSway = s && !local() && shooter() === 0;
		const lean = s ? Math.sin(s.sway) : 0;
		const bob = calm ? 0 : Math.sin(clock * 5) * S * 0.012;
		const x0 = G.x + G.W / 2 + (aiSway ? lean * G.W * 0.1 : 0), y0 = G.bot - S * 0.4;
		if (idle) {
			mix(POSE.ready, POSE.ready, 0);
			P[0] = aiSway ? lean * 0.16 : 0;
			shadow(c, x0, G.bot + 2, S * 0.24);
			figure(c, x0, y0 + bob, S, P, kit, true, '۱');
			return;
		}
		const t = s.ft * FLY + Math.max(0, s.pt), d = s.dive < 0 ? 4 : s.dive, side = sideOf(d), high = d < 3;
		const k = easeOut(clamp((t - 0.05) / 0.36, 0, 1));
		const Z = zoneAt(d), B = zoneAt(s.shot), q = s.saved ? 0.9 : 0;
		const hx = lerp(Z.x, B.x, q), hy = lerp(Z.y, B.y, q); // the gloves end here
		if (!side && !high && s.dive < 0) mix(POSE.ready, s.saved ? POSE.ready : POSE.sad, clamp(s.pt * 2, 0, 1));
		else {
			const rot = side * (high ? 0.95 : 1.35);
			mix(POSE.ready, [rot, -0.18, -0.1, 0.3, -0.35, -2.9, 3.05 - 6.2832, 2.9, -3.05 + 6.2832], k);
			if (!side && !high) { P[5] = lerp(-1, -0.35, k); P[6] = lerp(-2, 0.35, k); P[7] = -P[5]; P[8] = -P[6]; P[1] = lerp(-0.42, -1.1, k); P[2] = lerp(0.12, 0.55, k); P[3] = -P[1]; P[4] = -P[2]; }
		}
		let x = x0, y = y0;
		if (side) {
			x = lerp(x0, hx - Math.sin(P[0]) * S * REACH, k);
			y = lerp(y0, hy + Math.cos(P[0]) * S * REACH, k);
		} else if (high) y = lerp(y0, Math.min(y0, hy + S * REACH), k);
		else if (s.dive >= 0) y = lerp(y0, G.bot - S * 0.3, k);
		// Land after the save / goal
		const f = clamp((s.pt - 0.12) / 0.32, 0, 1), e = f * f;
		if (side) { y = lerp(y, G.bot - S * 0.07, e); P[0] = lerp(P[0], side * 1.52, e); }
		else if (high) y = lerp(y, y0, e);
		shadow(c, x, G.bot + 2, S * lerp(0.24, side ? 0.4 : 0.24, k));
		figure(c, x, y, S, P, kit, true, '۱');
		s.hx = x + Math.sin(P[0]) * S * REACH;
		s.hy = y - Math.cos(P[0]) * S * REACH;
	};

	const drawStriker = (c) => {
		const sh = shooter(), kit = KITS[sh ? (local() ? 1 : 2) : 0], ai = !local() && sh === 1;
		const S = Math.min(G.H * 1.02, (G.h - G.bot) * 0.95);
		const k = s.ft >= 0 ? 1 : s.phase === 'run' || (s.phase === 'dive' && ai) ? clamp(s.rt / s.rd, 0, 1) : 0;
		const e = ai && s.ft < 0 ? clamp((k - 0.45) / 0.55, 0, 1) : k; // the robot waits, then runs
		const sx = Math.max(S * 0.2, G.bx - G.W * 0.36), x = lerp(sx, G.bx - S * 0.2, e);
		const fy = Math.min(lerp(G.by + S * 0.3, G.by + S * 0.1, e), G.h - 4), y = fy - S * 0.44;
		let A = POSE.stand;
		if (s.pt >= 0) mix(POSE.kick, s.saved ? POSE.sad : POSE.joy, clamp(s.pt * 3, 0, 1));
		else if (s.ft >= 0) mix(POSE.run2, POSE.kick, clamp(s.ft * 4, 0, 1));
		else if (e > 0 && e < 1) mix(POSE.run1, POSE.run2, (Math.sin(s.rt * 20) + 1) / 2);
		else mix(A, A, 0);
		if (ai && s.ft < 0 && (s.phase === 'dive' || s.phase === 'run')) {
			// The honest tell: the body leans to the real side.
			const cfg = lv(), l = clamp((s.rt - (cfg.run - cfg.lean)) / 0.2, 0, 1);
			P[0] = sideOf(s.shot) * cfg.tilt * l;
		}
		const hop = s.pt >= 0 && !s.saved && !calm ? Math.abs(Math.sin(s.pt * 7)) * S * 0.07 : 0;
		shadow(c, x, fy, S * 0.2);
		if (s.look >= 0) {
			const Z = zoneAt(s.look), hx = x + S * 0.02, hy = y - S * 0.42, r = G.H * 0.12;
			c.strokeStyle = 'rgba(251,113,133,.85)';
			c.lineWidth = 2.5;
			c.setLineDash([5, 7]);
			c.lineDashOffset = calm ? 0 : -clock * 40;
			c.beginPath();
			c.moveTo(hx, hy);
			c.lineTo(Z.x, Z.y);
			c.stroke();
			c.setLineDash([]);
			c.fillStyle = 'rgba(16,26,44,.92)';
			c.beginPath();
			c.arc(Z.x, Z.y, r * 1.35, 0, 7);
			c.fill();
			c.stroke();
			// Eye
			c.beginPath();
			c.moveTo(Z.x - r * 0.85, Z.y);
			c.quadraticCurveTo(Z.x, Z.y - r * 0.95, Z.x + r * 0.85, Z.y);
			c.quadraticCurveTo(Z.x, Z.y + r * 0.95, Z.x - r * 0.85, Z.y);
			c.stroke();
			c.fillStyle = '#fb7185';
			c.beginPath();
			c.arc(Z.x, Z.y, r * 0.27, 0, 7);
			c.fill();
		}
		figure(c, x, y - hop, S, P, kit, false, sh ? '۷' : '۱۰');
	};

	const putBall = (c, x, y, m, a) => {
		c.save();
		c.translate(x, y);
		c.rotate(a);
		c.scale(m, m);
		c.drawImage(ball, -G.r - 2, -G.r - 2, G.r * 2 + 4, G.r * 2 + 4);
		c.restore();
	};
	const drawLiveBall = (c) => {
		if (!s || s.ft < 0) {
			shadow(c, G.bx, G.by + G.r * 0.95, G.r);
			putBall(c, G.bx, G.by, 1, 0);
			return;
		}
		const spin = (s.ft + Math.max(0, s.pt) * 0.3) * 9;
		if (s.pt < 0) {
			const k = s.ft;
			if (!calm) for (let i = 4; i > 0; i--) {
				const b = ballAt(Math.max(0, k - i * 0.05));
				c.fillStyle = `rgba(255,255,255,${0.16 - i * 0.03})`;
				c.beginPath();
				c.arc(b.x, b.y, G.r * b.m * 0.85, 0, 7);
				c.fill();
			}
			const b = ballAt(k);
			shadow(c, b.x, lerp(G.by + G.r, G.bot, k), G.r * b.m * 0.9, 0.22);
			putBall(c, b.x, b.y, b.m, spin);
			return;
		}
		const T = ballAt(1), t = s.pt, floor = s.saved ? G.bot + G.H * 0.12 : G.bot - G.H * 0.12 - G.r * 0.3;
		if (s.saved && !s.tip && s.dive >= 0) { putBall(c, s.hx, s.hy, 0.6, 0); return; } // held
		// Net / fingertips: a small bounce, then it drops to the grass
		const vx = s.saved ? (sideOf(s.shot) || 1) * G.H * 1.1 : 0, drop = Math.max(0, floor - T.y);
		const g = G.H * 5, v0 = s.saved ? -G.H * 0.9 : 0, land = (-v0 + Math.sqrt(v0 * v0 + 2 * g * drop)) / g;
		let y = T.y + v0 * t + (g * t * t) / 2;
		if (t > land) y = floor - Math.abs(Math.sin((t - land) * 9)) * drop * 0.16 * Math.exp(-3 * (t - land));
		putBall(c, T.x + vx * Math.min(t, 0.9), y, s.saved ? 0.7 : 0.55, t < land + 0.3 ? spin : 0);
	};

	const draw = () => {
		if (!cv) return;
		if (!bg && !layout()) return;
		const c = cv.ctx, d = cv.view.dpr;
		c.setTransform(d, 0, 0, d, 0, 0);
		c.drawImage(bg, 0, 0, G.w, G.h);
		const joy = s && s.pt >= 0 && !calm ? Math.max(0, 1 - s.pt / 1.3) : 0, sb = standBottom();
		c.save();
		c.beginPath();
		c.rect(0, 0, G.w, sb);
		c.clip();
		crowd.forEach((im, i) => c.drawImage(im, 0, joy ? -Math.abs(Math.sin(clock * 11 + i * 1.6)) * G.H * 0.05 * joy : 0, G.w, sb));
		c.restore();
		drawNet(c);
		const inNet = s && s.pt >= 0 && !s.saved;
		if (inNet) drawLiveBall(c);
		drawKeeper(c);
		if (!inNet) drawLiveBall(c);
		if (s) drawStriker(c);
		fx.draw(c);
	};

	/* ---------------- loop ---------------- */
	const frozen = () => paused || ui.layerOpen;
	const loop = createLoop((dt) => {
		if (!s || s.phase === 'over' || frozen()) return;
		clock += dt;
		if (s.ft < 0 && !local() && s.phase === 'aim') s.sway += dt * lv().sway;
		if (s.phase === 'run' || (s.phase === 'dive' && !local())) {
			s.rt += dt;
			if (s.rt >= s.rd) strike();
		} else if (s.phase === 'fly') {
			s.ft = Math.min(1, s.ft + dt / FLY);
			if (s.ft === 1) outcome();
		} else if (s.pt >= 0) s.pt += dt;
		fx.update(dt);
		for (const q of queue.slice()) {
			q.t -= dt;
			if (q.t > 0) continue;
			const i = queue.indexOf(q);
			if (i < 0) continue; // cleared by an earlier callback
			queue.splice(i, 1);
			q.fn();
		}
		draw();
	});
	cv = createCanvas(el, { onResize: () => { bg = null; draw(); } });
	cv.canvas.setAttribute('aria-label', 'دروازه و نقطه پنالتی');
	el.prepend(cv.canvas);

	/* ---------------- input ---------------- */
	L.on(el, 'pointerdown', (e) => {
		const b = e.target.closest('.pk__zone');
		if (b && e.isPrimary && !e.button) pick(+b.dataset.z);
	});
	// Keyboard / assistive clicks only: real pointers were handled on pointerdown.
	L.on(el, 'click', (e) => {
		const b = e.target.closest('.pk__zone');
		if (b && !e.detail) pick(+b.dataset.z);
	});
	L.on(window, 'keydown', (e) => {
		if (!s || frozen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, dialog')) return;
		const n = (/^(?:Digit|Numpad)(\d)$/.exec(e.code || '') || [])[1] || e.key; // works on a Persian layout too
		if (KEYS[n] !== undefined) return pick(KEYS[n]);
		const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (!dir || (s.phase !== 'aim' && s.phase !== 'dive' && s.phase !== 'tell')) return;
		e.preventDefault();
		const cur = zones.indexOf(document.activeElement), z = cur < 0 ? 4 : cur;
		zones[clamp((z % 3) + dir[0], 0, 2) + 3 * clamp((z < 3 ? 0 : 1) + dir[1], 0, 1)].focus({ preventScroll: true });
	});

	ui.players(players());
	setPhase('off');
	const inst = {
		noAutoPause: true,
		start(opts = {}) { paused = false; queue = []; ui.start(opts); loop.start(); },
		pause() { paused = true; loop.stop(); },
		resume() { paused = false; loop.start(); },
		/** Saved between kicks: a reload continues from the current kick. */
		serialize() {
			if (!s || s.phase === 'over') return null;
			return { marks: s.marks, saves: s.saves, shots: s.shots };
		},
		restore(d) {
			if (!s || !d || !Array.isArray(d.marks) || d.marks.length !== 2) return;
			const clean = d.marks.map((m) => m.slice(0, 60).map((v) => (v ? 1 : 0)));
			queue = [];
			s = Object.assign(blank(), { kick: clean[0].length + clean[1].length, marks: clean, saves: clamp(d.saves | 0, 0, clean[1].length), shots: (d.shots || []).map((z) => clamp(z | 0, 0, 5)).slice(-60) });
			const w = winner();
			if (w !== null) return void later(() => end(w), 0.3);
			next(1.3);
		},
		destroy() {
			loop.stop();
			queue = [];
			s = null;
			L.off();
			cv.destroy();
			ui.destroy();
			stage.classList.remove('pk-stage');
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
		/** Read-only QC view. */
		get state() { return s && { phase: s.phase, kick: s.kick, marks: s.marks, shot: s.shot, dive: s.dive, saves: s.saves, sway: s.sway, look: s.look, rt: s.rt, rd: s.rd, saved: s.saved, layer: ui.layerOpen, loop: loop.running, queue: queue.length }; },
	};
	stage.kmprDebug = inst;
	draw();
	return inst;
}
