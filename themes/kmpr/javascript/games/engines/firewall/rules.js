/**
 * «فایروال» — the rules, without pixels, sounds or a clock of their own: a sim is fed with seconds and with what the player does, and tells
 * what happened (`on(name, data)`). The same seed gives the same arrivals. tools/game-qc/new-games/firewall.sim.mjs plays it in node.
 * World units: a place is a picture 1920 wide (it repeats) and 1080 high, the kerb of the far side at 742; people are 300 high at s = 1, `y` = their feet.
 */
export const TILE = 1920, KERB = 742, ROUNDS = 8, HEARTS = 3, FLY = 0.62;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - t) ** 3;
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/**
 * Where somebody can come out: [x, feet, size, how, cut, over]. how: `up` = from below the line `cut` (roof, crate, counter), `door` = out of the dark
 * of an alley or a door, `side` = from behind the edge at `cut` (a column; negative = he comes out to the left). `over` = a drawing that lies in front.
 */
const s = (x, y, k, how, cut, over) => ({ x, y, s: k, how, cut, over });
export const PLACES = {
	street: { name: 'خیابان آرکید', rain: 1, road: true, cover: 'car', spots: [s(150, 776, 0.88, 'door'), s(296, 338, 0.52, 'up', 340, 'rail'), s(462, 228, 0.55, 'up', 228), s(486, 776, 0.86, 'door'), s(786, 776, 0.84, 'door'), s(970, 338, 0.58, 'up', 338), s(1016, 768, 0.8, 'door'), s(1190, 776, 0.95, 'up', 790, 'taxi'), s(1270, 338, 0.58, 'up', 338), s(1590, 206, 0.56, 'up', 206), s(1700, 834, 1.02, 'door'), s(1840, 206, 0.56, 'up', 206)] },
	roofs: { name: 'پشت‌بام‌ها', rain: 1, cover: 'wall', spots: [s(118, 424, 0.6, 'up', 424), s(330, 424, 0.6, 'up', 424), s(236, 790, 0.9, 'door'), s(500, 850, 0.86, 'up', 690), s(662, 470, 0.66, 'up', 470), s(884, 430, 0.6, 'up', 430), s(790, 850, 0.86, 'up', 690), s(1010, 812, 0.94, 'side', 940), s(1220, 300, 0.56, 'up', 300), s(1470, 300, 0.56, 'up', 300), s(1345, 790, 0.86, 'door'), s(1604, 860, 0.98, 'up', 716), s(1770, 330, 0.58, 'up', 330), s(1836, 800, 0.9, 'door')] },
	metro: { name: 'ایستگاه مترو', rain: 0, cover: 'wall', spots: [s(170, 300, 0.56, 'up', 248), s(200, 860, 0.96, 'up', 700), s(388, 776, 0.86, 'door'), s(560, 300, 0.56, 'up', 248), s(760, 806, 0.94, 'side', 690), s(968, 776, 0.86, 'door'), s(940, 300, 0.56, 'up', 248), s(1150, 806, 0.94, 'side', -1230), s(1330, 300, 0.56, 'up', 248), s(1548, 776, 0.86, 'door'), s(1420, 860, 0.96, 'up', 700), s(1740, 300, 0.56, 'up', 248), s(1800, 822, 0.98, 'door')] },
	harbour: { name: 'بندر', rain: 1, road: true, cover: 'car', spots: [s(120, 482, 0.62, 'up', 482), s(330, 482, 0.62, 'up', 482), s(210, 780, 0.88, 'door'), s(560, 612, 0.72, 'up', 612), s(742, 612, 0.72, 'up', 612), s(858, 782, 0.86, 'door'), s(1100, 360, 0.56, 'up', 312), s(1062, 850, 0.94, 'up', 694), s(1330, 790, 0.9, 'door'), s(1500, 352, 0.58, 'up', 352), s(1620, 780, 0.88, 'door'), s(1770, 482, 0.62, 'up', 482), s(1850, 836, 1, 'door')] },
	tower: { name: 'برج سرور', rain: 0, cover: 'wall', spots: [s(140, 306, 0.58, 'up', 252), s(400, 306, 0.58, 'up', 252), s(276, 782, 0.88, 'door'), s(560, 806, 0.92, 'side', 498), s(720, 850, 0.96, 'up', 694), s(960, 622, 0.8, 'door'), s(790, 306, 0.56, 'up', 252), s(1130, 306, 0.56, 'up', 252), s(1200, 850, 0.96, 'up', 694), s(1360, 806, 0.92, 'side', -1422), s(1520, 306, 0.58, 'up', 252), s(1644, 782, 0.88, 'door'), s(1790, 306, 0.58, 'up', 252)], boss: [s(960, 640, 1.04, 'door'), s(720, 850, 1.12, 'up', 694), s(1200, 850, 1.12, 'up', 694)] },
};
/** Who can also come running (there is a drawing of it). */
const RUNS = ['agent', 'gangster', 'shield'];
/** The boss anywhere else (endless game), as parts of the picture; and how far right of the player his middle place is. */
const BOSS_AT = [0.22, 0.52, 0.78], MID = 0.25;

/**
 * What of the world is on the screen. Wide: the whole street; upright: a narrow piece with more sky, so that people stay as large as a fingertip.
 * `lane` = one step of a dodge, `near` = a bullet that lands closer than this hits.
 */
export function makeView(w, h) {
	const a = w / h, wide = a >= 1.5, H = wide ? clamp(1960 / a, 950, 1080) : Math.max(1080, 660 / a), W = H * a, bottom = wide ? H : 1080 + Math.min(90, (H - 1080) * 0.4);
	const hs = wide ? 0.78 * (H / 1080) ** 1.2 : 0.72, lane = wide ? 200 : clamp(W * 0.2, 128, 200);
	return { w, h, k: h / H, W, H, top: bottom - H, bottom, wide, hs, hx: wide ? W * 0.28 : W / 2, lane, near: lane * 0.46, chest: bottom - 295 * hs };
}
/** Everything that can be used while the picture stands at `cam`, with x along the street. Whoever would hide behind the player's own hat is left out, and sideways also whose gun would be behind the player's raised arm. */
export function spotsAt(place, cam, v) {
	const out = [], hat = v.bottom - 588 * v.hs;
	PLACES[place].spots.forEach((p, i) => {
		for (let x = p.x + TILE * Math.ceil((cam - p.x) / TILE); x < cam + v.W; x += TILE) {
			const at = x - cam, m = 74 * p.s + 14 + (p.how === 'side' ? 20 : 0);
			if (at < m || at > v.W - m || (at - v.hx > -165 * v.hs && at - v.hx < (v.wide ? 400 : 165) * v.hs && hat < p.y - 40 * p.s)) continue;
			out.push({ ...p, i, id: `${i}.${Math.round(x)}`, x, edge: p.how === 'side' ? Math.sign(p.cut) * (Math.abs(p.cut) + x - p.x) : 0 });
		}
	});
	return out;
}
/** Where the picture stands at the i-th stop: near the plan, but where enough people can come out. */
export function camAt(place, i, v, from = 0) {
	const step = v.wide ? 960 : clamp(v.W * 0.96, 620, 960), want = from + i * step, r = v.wide ? 120 : 260;
	let best = want, top = -1;
	for (let o = -r; o <= r; o += 20) { const n = Math.min(v.wide ? 9 : 6, spotsAt(place, want + o, v).length) - Math.abs(o) / 400; if (n > top) { top = n; best = want + o; } }
	return Math.max(0, best);
}

/** who = how many of whom; `aim` = seconds from raising the gun to the shot, `aimers` = how many may aim at once, `max` = how many are out at once. */
const stop = (max, aimers, who, more = {}) => ({ max, aimers, who, ...more });
export const STAGES = [
	{ place: 'street', from: 0, name: 'سر خیابان', aim: 2.3, news: 'agent', stops: [stop(1, 1, { agent: 5 }), stop(2, 1, { agent: 7 }), stop(2, 2, { agent: 9 })] },
	{ place: 'street', from: 960, name: 'تاکسی زرد', aim: 1.95, news: 'gangster', stops: [stop(2, 1, { gangster: 3, agent: 4 }), stop(2, 2, { gangster: 4, agent: 5 }), stop(3, 2, { gangster: 5, agent: 6 })] },
	{ place: 'roofs', from: 0, name: 'بالای شهر', aim: 1.65, news: 'courier', stops: [stop(2, 2, { agent: 5, gangster: 3 }, { courier: 1 }), stop(3, 2, { agent: 6, gangster: 4 }), stop(3, 3, { agent: 7, gangster: 4 }, { courier: 1 })] },
	{ place: 'roofs', from: 960, name: 'زیر آنتن‌ها', aim: 1.6, news: 'bomber', run: 1, stops: [stop(2, 2, { bomber: 2, agent: 6 }), stop(3, 3, { bomber: 3, gangster: 4, agent: 4 }), stop(3, 3, { bomber: 3, gangster: 4, agent: 5 }, { courier: 1 })] },
	{ place: 'metro', from: 0, name: 'سکوی چهار', aim: 1.55, news: 'shield', stops: [stop(2, 2, { shield: 3, agent: 5 }), stop(3, 3, { shield: 3, gangster: 4, agent: 3 }, { courier: 1 }), stop(3, 3, { shield: 4, gangster: 3, agent: 5 })] },
	{ place: 'metro', from: 960, name: 'آخرین قطار', aim: 1.55, run: 1, stops: [stop(3, 2, { agent: 6, gangster: 4 }), stop(3, 2, { shield: 2, bomber: 3, agent: 5 }, { courier: 1 }), stop(3, 3, { shield: 3, bomber: 2, gangster: 4, agent: 3 })] },
	{ place: 'harbour', from: 0, name: 'بارانداز', aim: 1.52, news: 'rider', stops: [stop(3, 2, { rider: 2, agent: 7 }), stop(3, 2, { rider: 2, gangster: 4, agent: 4 }, { courier: 1 }), stop(3, 3, { rider: 2, gangster: 4, bomber: 3, agent: 4 })] },
	{ place: 'harbour', from: 960, name: 'زیر جرثقیل', aim: 1.5, run: 1, stops: [stop(3, 3, { gangster: 5, agent: 5 }), stop(3, 2, { rider: 2, shield: 2, bomber: 2, agent: 5 }, { courier: 1 }), stop(3, 3, { rider: 2, gangster: 3, bomber: 2, agent: 5 })] },
	{ place: 'tower', from: 0, name: 'طبقهٔ سرورها', aim: 1.45, run: 1, stops: [stop(3, 3, { agent: 8, shield: 2 }), stop(3, 3, { shield: 3, bomber: 2, agent: 6 }, { courier: 1 }), stop(3, 3, { shield: 3, bomber: 2, gangster: 4, agent: 4 })] },
	{ place: 'tower', from: 0, name: 'رئیس', aim: 1.4, news: 'boss', stops: [stop(3, 3, { agent: 5, shield: 2, gangster: 3 }, { courier: 1 }), stop(2, 2, { boss: 1 }, { hp: 36, mid: 960 })] },
];
const ORDER = ['street', 'roofs', 'metro', 'harbour', 'tower'];
/** The n-th wave (from 0) of the endless game: every second wave another place, every sixth the boss. */
export function wave(n) {
	const r = rng(n * 7919 + 13), place = ORDER[Math.floor(n / 2) % 5], who = {}, open = ['agent', 'gangster', n > 1 && 'bomber', n > 3 && 'shield', n > 2 && PLACES[place].road && 'rider'].filter(Boolean), total = Math.min(16, 6 + Math.floor(n * 0.8));
	const base = { place, aim: Math.max(0.6, 2.1 * 0.945 ** n), run: n > 2 ? 1 : 0, max: Math.min(5, 2 + Math.floor(n / 3)), aimers: Math.min(4, 1 + Math.floor((n + 1) / 2)), courier: n % 3 === 2 ? 1 : 0, wave: n + 1 };
	if (n % 6 === 5) return { ...base, who: { boss: 1 }, hp: 12 + n, max: 2, courier: 0 };
	for (let i = 0; i < total; i++) { let k = open[Math.floor(r() * open.length)]; if (k !== 'agent' && who[k] >= (k === 'gangster' ? 5 : 2)) k = 'agent'; who[k] = (who[k] || 0) + 1; }
	return { ...base, who };
}
export const LIMIT = 24; // so many waves are different; from there on they stay as hard as this one

/** plan = a stage, or { free: true, wave } for the endless game from that wave on. on(name, data) hears what happens. o.ease > 1: they aim longer, for whoever lost a stage more than once. */
export function createSim(plan, view, seed, on = () => {}, o = {}) {
	const r = rng(seed), between = (a, b) => a + (b - a) * r(), pick = (l) => l[Math.floor(r() * l.length)];
	let v = view, nr = 0;
	const stopAt = (i) => { if (plan.free) { const S = wave(Math.min(LIMIT, i) === LIMIT ? 18 + (i % 6) : i); return { ...S, wave: i + 1, cam: camAt(S.place, (i % 2) + (v.wide ? 0 : i % 4 > 1 ? 1 : 0), v) }; } const S = plan.stops[i]; return S && { place: plan.place, aim: plan.aim * (o.ease || 1), run: plan.run, ...S, cam: S.mid ? S.mid - v.hx - (v.wide ? v.W * MID : 0) : camAt(plan.place, i, v, plan.from) }; };
	const g = { t: 0, i: plan.free ? plan.wave || 0 : 0, S: null, phase: 'play', move: 0, was: 0, cam: 0, queue: [], wait: 1, foes: [], shots: [], bombs: [], car: null, courier: 0, ammo: ROUNDS, lives: o.lives ?? HEARTS, score: o.score || 0, combo: 0, top: 0, lane: 0, hx: v.hx, lean: 0, duck: 0, down: false, held: false, downT: 0, tired: 0, slow: 0, safe: 0, fired: 0, hits: 0, heads: 0, dodged: o.dodged || 0, hurts: 0, all: 0, done: 0, killed: o.killed || 0, boss: null, first: true };
	const mult = () => 1 + Math.min(10, g.combo) * 0.1;
	const win = (n) => { g.score += n; return n; };

	function open(i) {
		const S = stopAt(i); g.i = i; g.S = S; g.queue = [];
		for (const [k, n] of Object.entries(S.who)) for (let j = 0; j < n; j++) g.queue.push(k);
		for (let j = g.queue.length - 1; j > 0; j--) { const q = Math.floor(r() * (j + 1)); [g.queue[j], g.queue[q]] = [g.queue[q], g.queue[j]]; }
		if (plan.news && i === 0) g.queue.sort((a, b) => (b === plan.news) - (a === plan.news)); // the new one shows himself first
		g.all = S.hp || g.queue.length; g.done = 0; g.courier = S.courier ? between(3, 7) : 0; g.wait = i === (plan.wave || 0) && g.first ? 0.7 : 0.35;
	}
	open(g.i); g.cam = g.S.cam; g.first = false;

	/* ---------- the player ---------- */
	const rest = () => g.phase !== 'play';
	const me = {
		g, get view() { return v; }, get mult() { return mult(); },
		dodge(d) { if (rest()) return false; const to = clamp(g.lane + d, -1, 1); if (to === g.lane) return false; g.lane = to; g.lean = d; if (g.shots.length || g.bombs.length) { g.slow = 0.42; } on('dodge', d); return true; },
		/** Down behind the cover while held, at least until the gun is loaded; nobody can stay there for ever. */
		duck(down) { g.held = down; if (!down || g.down || g.tired > 0 || g.phase === 'won' || g.phase === 'lost') return; g.down = true; g.downT = 0; g.loaded = g.ammo === ROUNDS; on('duck', !g.loaded); },
		/** slack = how far beside somebody a finger may land. → true when a bullet left the gun */
		shoot(x, y, slack = 0) {
			if (g.phase !== 'play' || g.duck > 0.35) return false;
			if (!g.ammo) { on('empty', { x, y }); return false; }
			g.ammo--; g.fired++; on('shoot', { x, y });
			const b = g.bombs.find((q) => { const p = bombAt(q); return Math.hypot(p.x - x, p.y - y) < 54 + slack; });
			if (b) { g.bombs.splice(g.bombs.indexOf(b), 1); g.hits++; on('bombshot', { ...bombAt(b), pts: win(150) }); return true; }
			let f = null, best = 9;
			for (const q of g.foes) { const p = foeAt(q); if (p.a < 0.4) continue; const top = p.y - 348 * p.s, low = Math.min(p.y, p.cut); if (y > low + slack * 0.7 || y < top - slack * 0.7) continue; if (q.spot.how === 'side' && q.in < 0.45) continue; const d = Math.abs(x - p.x) / (62 * p.s + slack); if (d < 1 && d - p.s * 0.3 < best) { best = d - p.s * 0.3; f = q; } }
			if (!f) { g.combo = 0; on('miss', { x, y }); return true; }
			const p = foeAt(f), head = y < p.y - 258 * p.s && Math.abs(x - p.x) < 44 * p.s + slack * 0.5;
			if (f.kind === 'shield' && f.st !== 'aim' && f.st !== 'fire' && f.st !== 'hold') { g.hits++; on('clang', { x, y, f }); return true; }
			g.hits++; g.combo++; g.top = Math.max(g.top, g.combo); if (head) g.heads++;
			if (f.kind === 'boss' && --f.hp > 0) { f.sore = 0.25; f.took++; g.done = g.all - f.hp; on('bosshit', { f, p, head, pts: win(Math.round(((head ? 150 : 80) * mult()) / 10) * 10) }); return true; }
			drop(f, p, head);
			return true;
		},
		/** A phone was turned, a window made smaller: the same moment in another cut of the picture. */
		resize(nv) {
			v = nv; const S = g.S, cam = stopAt(g.i).cam; S.cam = cam; g.hx = v.hx + g.lane * v.lane; if (g.phase === 'play') g.cam = cam;
			const back = g.foes.filter((f) => f.kind !== 'courier' && f.kind !== 'boss').map((f) => f.kind), boss = g.foes.find((f) => f.kind === 'boss');
			g.foes = []; g.shots = []; g.bombs = []; g.car = null; g.queue.unshift(...back); g.wait = 0.4;
			if (boss) { boss.spot = null; boss.st = 'gone'; boss.t = 0; g.foes.push(boss); }
		},
		step, state: () => ({ wave: g.i, score: g.mark?.score ?? 0, lives: g.mark?.lives ?? HEARTS, dodged: g.mark?.dodged ?? 0, killed: g.mark?.killed ?? 0 }),
	};
	const mark = () => { g.mark = { score: g.score, lives: g.lives, dodged: g.dodged, killed: g.killed }; };
	mark();

	function drop(f, p, head) {
		g.foes.splice(g.foes.indexOf(f), 1);
		if (f.kind === 'courier') { if (g.lives < HEARTS) { g.lives++; on('heart', { f, p }); } else on('case', { f, p, pts: win(300) }); return; }
		if (f.kind === 'boss') { g.boss = null; g.done = g.all; g.killed++; const rest = g.foes.splice(0); g.queue = []; g.shots = []; g.bombs = []; on('bossdown', { f, p, pts: win(2000), rest: rest.map((x) => ({ f: x, p: foeAt(x) })) }); return; }
		if (!f.extra) g.done++; g.killed++;
		if (f.kind === 'rider' && g.car) g.car.empty = true;
		on('down', { f, p, head, pts: win(Math.round(((head ? 200 : 100) * mult()) / 10) * 10) });
	}

	/* ---------- the others ---------- */
	const foeAt = (f) => {
		const p = f.spot; if (!p) return { x: -999, y: 0, s: 1, a: 0, cut: 9999, dir: 1 };
		const e = ease(clamp(f.in, 0, 1)), up = p.how === 'up', side = p.how === 'side'; let x = f.x - g.cam;
		if (side) x -= Math.sign(p.edge) * (1 - e) * 130 * p.s;
		return { x, y: up ? p.y + (1 - e) * 340 * p.s : p.how === 'door' && !f.run ? p.y - (1 - e) * 30 : p.y, s: p.how === 'door' && !f.run && !f.walks ? p.s * (0.8 + 0.2 * e) : p.s, a: p.how === 'door' && !f.walks ? (f.run ? 1 : e) : 1, cut: up ? p.cut : 9999, edge: side && f.in < 1 ? p.edge - Math.sign(p.edge) * g.cam : 0, dir: x < g.hx ? -1 : 1 };
	};
	const bombAt = (b) => { const t = b.t / b.T; return { x: b.x + (b.tx - b.x) * t, y: b.y + (v.chest + 60 - b.y) * t - Math.sin(t * Math.PI) * 240, k: t }; };
	me.foeAt = foeAt; me.bombAt = bombAt;
	const crowd = () => g.foes.filter((f) => f.kind !== 'courier').length;
	const aiming = () => g.foes.filter((f) => f.st === 'aim' || f.st === 'fire').length;

	function come(kind, extra) {
		const f = { id: ++nr, kind, extra, spot: null, x: 0, in: 0, st: 'in', t: 0, n: 0, need: 0, shots: 0 };
		if (kind === 'rider') {
			if (g.car) return false;
			const dir = r() < 0.5 ? 1 : -1, V = (v.W + 640) / 6; g.car = { x: g.cam + (dir > 0 ? -560 : v.W + 80), v: dir * V, dir };
			Object.assign(f, { walks: true, in: 1, st: 'wait', spot: { x: 0, y: 866, s: 0.95, how: 'up', cut: 880, over: 'car' } }); f.x = g.car.x + 226; g.foes.push(f); on('car', g.car); return true;
		}
		if (kind === 'courier') { const dir = r() < 0.5 ? 1 : -1; Object.assign(f, { walks: true, run: dir, in: 1, st: 'pass', spot: { x: 0, y: 806, s: 0.84, how: 'door' }, x: g.cam + (dir > 0 ? -90 : v.W + 90), v: (dir * (v.W + 180)) / (v.wide ? 5 : 4) }); g.foes.push(f); on('courier', f); return true; }
		if (kind === 'boss') { f.hp = g.S.hp; f.took = 0; f.st = 'gone'; f.t = 0; g.boss = f; g.foes.push(f); on('boss', f); return true; }
		const taken = g.foes.filter((q) => q.spot && q.kind !== 'courier'), all = spotsAt(g.S.place, g.cam, v).filter((p) => !taken.some((q) => q.spot.id === p.id || (Math.abs(q.x - p.x) < 105 && Math.abs(q.spot.y - p.y) < 420)));
		let free = all.filter((p) => p.id !== g.last && (kind !== 'shield' || p.how !== 'up')); if (!free.length) free = all.filter((p) => kind !== 'shield' || p.how !== 'up'); if (!free.length) free = all; if (!free.length) return false;
		const p = pick(free); g.last = p.id; f.spot = p; f.x = p.x;
		if (g.S.run && RUNS.includes(kind) && p.how === 'door' && p.y > 700 && r() < 0.55) { const left = p.x - g.cam < v.W / 2; f.run = left ? 1 : -1; f.to = p.x; f.x = g.cam + (left ? -80 : v.W + 80); f.in = 1; }
		g.foes.push(f); on('come', f); return true;
	}
	const fire = (f, tx, first) => { const b = { id: ++nr, f, tx, t: 0, T: FLY, first, vol: f.vol, seen: false }; g.shots.push(b); on('fire', { f, b }); };
	const hurt = (why) => { if (g.safe > 0) return; g.lives--; g.hurts++; g.combo = 0; g.safe = 1.1; on('hurt', why); if (g.lives <= 0) { g.phase = 'lost'; g.end = 1.1; on('lost'); } };

	function live(f, dt) {
		f.t += dt; if (f.sore > 0) f.sore -= dt;
		if (f.kind === 'courier') { f.x += f.v * dt; if (Math.abs(f.x - g.cam - v.W / 2) > v.W / 2 + 120) f.gone = true; return; }
		if (f.kind === 'rider') { f.x = g.car.x + 226; const at = f.x - g.cam, out = at < 90 || at > v.W - 90; if (f.st === 'wait' && !out && f.t > 0.3 && aiming() < g.S.aimers + 1) { f.st = 'aim'; f.t = 0; f.need = g.S.aim * 0.85; on('aim', f); } if (f.st !== 'wait' && out && f.st !== 'done') f.st = 'done'; }
		if (f.kind === 'boss') return boss(f, dt);
		if (f.run && f.st === 'in') { const d = f.run * 430 * dt; f.x += d; if ((f.to - f.x) * f.run <= 0) { f.x = f.to; f.run = 0; f.st = 'wait'; f.t = 0; f.rest = 0.25; } return; }
		if (f.st === 'in') { f.in += dt * 2.6; if (f.in >= 1) { f.in = 1; f.st = 'wait'; f.t = 0; f.rest = between(0.1, 0.3); } }
		else if (f.st === 'wait' && f.kind !== 'rider') { if (f.t > f.rest && aiming() < g.S.aimers) { f.st = 'aim'; f.t = 0; f.need = g.S.aim * between(0.8, 1.15) * (f.kind === 'bomber' ? 0.8 : f.kind === 'shield' ? 1.1 : 1); on('aim', f); } else if (f.t > 5) f.st = 'out'; }
		else if (f.st === 'aim' && f.t > f.need) { f.st = 'fire'; f.t = 0; f.vol = ++nr; f.shots = 0; f.n++; }
		else if (f.st === 'fire') {
			if (f.kind === 'bomber') { const p = foeAt(f); g.bombs.push({ id: ++nr, x: p.x - p.dir * 6 * p.s, y: p.y - 350 * p.s, tx: g.hx, t: 0, T: 1.75 }); on('throw', { f, p }); f.st = 'hold'; f.t = 0; return; }
			const n = f.kind === 'gangster' || f.kind === 'rider' ? 3 : 1;
			if (f.shots < n && f.t >= f.shots * 0.24) { f.at = g.hx; fire(f, g.hx, !f.shots); f.shots++; }
			if (f.shots >= n && f.t > n * 0.24) { f.st = 'hold'; f.t = 0; }
		} else if (f.st === 'hold' && f.t > 0.5) { if (f.kind === 'rider') { f.st = 'wait'; f.t = -0.6; } else if (f.n > 1) f.st = 'out'; else { f.st = 'wait'; f.t = 0; f.rest = between(0.5, 1); } }
		else if (f.st === 'out') { f.in -= dt * 2.4; if (f.in <= 0) { f.gone = true; if (!f.extra) g.queue.push(f.kind); } }
	}

	/** Three attacks: aimed shots one after the other (dodge each or duck), a sweep over all three places (only ducking helps), a bomb (only dodging or shooting it helps). */
	function boss(f, dt) {
		if (f.st === 'gone') {
			if (f.t < (f.met ? 1 : 0.9)) return;
			const list = PLACES[g.S.place].boss ? PLACES[g.S.place].boss.map((p) => ({ ...p, x: p.x + TILE * Math.round((g.cam + v.hx + (v.wide ? v.W * MID : 0) - 960) / TILE) })) : BOSS_AT.map((q, i) => ({ x: g.cam + v.W * q, y: 840, s: 1.08, how: 'door', i }));
			const can = list.filter((p) => p !== f.spot && p.x !== f.last && p.x - g.cam > 84 && p.x - g.cam < v.W - 84); f.spot = { ...(f.met ? pick(can.length ? can : list) : list[0]), id: 'boss' }; f.last = f.spot.x; f.x = f.spot.x; f.in = 0; f.st = 'in'; f.took = 0; f.n = 0; f.met = true; return;
		}
		const late = f.hp < g.S.hp / 2;
		if (f.st === 'in') { f.in += dt * 2.2; if (f.in >= 1) { f.in = 1; f.st = 'wait'; f.t = 0; } }
		else if (f.st === 'wait') { if (f.t > 0.45) { const w = ['burst', 'sweep', 'bomb'].filter((x) => x !== f.way); f.way = f.first ? pick(w) : 'burst'; f.first = true; f.st = 'aim'; f.t = 0; f.need = (g.S.aim + 0.1) * (f.way === 'sweep' ? 1.05 : 1) * (late ? 0.88 : 1); on('aim', f); } }
		else if (f.st === 'aim') { if (f.t > f.need) { f.st = 'fire'; f.t = 0; f.shots = 0; f.vol = ++nr; f.n++; } }
		else if (f.st === 'fire') {
			const gap = f.way === 'sweep' ? 0.12 : 0.34, n = f.way === 'bomb' ? 1 : f.way === 'sweep' ? 5 : late ? 5 : 4;
			if (f.shots < n && f.t >= f.shots * gap) { if (f.way === 'bomb') { const p = foeAt(f); g.bombs.push({ id: ++nr, x: p.x, y: p.y - 340 * p.s, tx: g.hx, t: 0, T: 1.7 }); on('throw', { f, p }); } else { f.at = f.way === 'sweep' ? v.hx + v.lane * (-1 + f.shots * 0.5) : g.hx; fire(f, f.at, !f.shots); } f.shots++; }
			if (f.shots >= n && f.t > n * gap) { f.st = 'hold'; f.t = 0; }
		} else if (f.st === 'hold') { if (f.t > 1.15) { if (f.took >= 4 || f.n > 1) { f.st = 'out'; } else { f.st = 'wait'; f.t = 0; } } }
		else if (f.st === 'out') { f.in -= dt * 2.4; if (f.in <= 0) { f.in = 0; f.st = 'gone'; f.t = 0; f.spot = null; if (crowd() < 2) { come('agent', true); if (late) come('gangster', true); } } }
	}

	function step(real) {
		g.slow = Math.max(0, g.slow - real); const dt = real * (g.slow > 0 ? 0.35 : 1); g.t += dt; g.dt = dt;
		// ducking and dodging follow the hand, not the slowed time
		if (g.down) { g.downT += real; if (!g.loaded && g.downT > 0.6) { g.loaded = true; g.ammo = ROUNDS; on('loaded'); } if ((!g.held && g.downT > (g.loaded ? 0.42 : 0.62)) || g.downT > 2.4) { if (g.downT > 2.4) g.tired = 0.6; g.down = false; } }
		else g.tired = Math.max(0, g.tired - real);
		g.duck = clamp(g.duck + (g.down ? 1 : -1) * real * 6.5, 0, 1); g.hx += (v.hx + g.lane * v.lane - g.hx) * (1 - Math.exp(-real * 13)); g.lean *= Math.exp(-real * 5); g.safe = Math.max(0, g.safe - dt);
		if (g.phase === 'move') { g.move = Math.max(0, g.move - real / 2.1); const t = 1 - g.move, e = t * t * (3 - 2 * t); g.cam = g.was + (g.S.cam - g.was) * e; g.lane = 0; if (!g.move) { g.cam = g.S.cam; g.phase = 'play'; on('stop', g.S); } return; }
		if (g.phase !== 'play') { if (g.end > 0 && (g.end -= real) <= 0) on(g.phase === 'won' ? 'wonover' : 'lostover'); for (const f of g.foes) { f.t += dt; if (f.kind === 'courier') f.x += f.v * dt; } g.shots = g.shots.filter((b) => (b.t += dt / b.T) < 1); return; }
		g.wait -= dt;
		if (g.courier > 0 && (g.courier -= dt) <= 0) come('courier');
		if (g.wait < 0 && g.queue.length && crowd() < g.S.max) { const i = g.queue[0] === 'rider' && g.car ? g.queue.findIndex((k) => k !== 'rider') : 0; if (i >= 0 && come(g.queue[i])) g.queue.splice(i, 1); g.wait = between(0.25, 0.65); }
		if (g.car) { g.car.x += g.car.v * dt; const at = g.car.x - g.cam; if ((g.car.dir > 0 && at > v.W + 60) || (g.car.dir < 0 && at < -580)) { const f = g.foes.find((q) => q.kind === 'rider'); if (f) { f.gone = true; g.queue.push('rider'); } g.car = null; } }
		for (const f of [...g.foes]) if (g.phase === 'play' && !f.gone) live(f, dt);
		g.foes = g.foes.filter((f) => !f.gone);
		for (const b of g.shots) {
			b.t += dt / b.T; if (b.t < 1) continue;
			if (g.duck > 0.5) on('cover', b);
			else if (Math.abs(g.hx - b.tx) > v.near) { if (g.vol !== b.vol) { g.vol = b.vol; if (g.lean || g.lane) g.dodged++; on('near', { b, pts: win(50) }); } else on('near', { b, pts: 0 }); }
			else hurt('shot');
			if (g.phase !== 'play') break;
		}
		g.shots = g.shots.filter((b) => b.t < 1);
		for (const b of g.bombs) { b.t += dt; if (b.t < b.T) continue; const hit = Math.abs(g.hx - b.tx) < v.lane * 0.7; on('boom', { x: b.tx, hit }); if (hit) hurt('bomb'); else { g.dodged++; on('near', { b, pts: win(50) }); } }
		g.bombs = g.bombs.filter((b) => b.t < b.T);
		if (g.phase === 'play' && !g.queue.length && !g.foes.some((f) => f.kind !== 'courier') && !g.shots.length && !g.bombs.length) next();
	}
	function next() {
		if (!plan.free && g.i === plan.stops.length - 1) { g.phase = 'won'; g.end = g.S.hp ? 2.6 : 1.3; g.bonus = g.lives * 200 + (acc() >= 0.7 ? 300 : 0); win(g.bonus); on('won'); return; }
		const place = g.S.place; g.was = g.cam; open(g.i + 1); g.car = null; g.foes = []; g.down = g.held = false;
		if (plan.free && g.S.wave % 4 === 1 && g.lives < HEARTS) { g.lives++; on('heart', {}); }
		mark();
		g.phase = 'move'; g.move = 1; g.cut = place !== g.S.place; if (g.cut) g.was = g.S.cam - 500; on('move', { S: g.S, cut: g.cut });
	}
	const acc = () => (g.fired ? g.hits / g.fired : 0);
	Object.defineProperty(me, 'acc', { get: acc });
	/** Three separate goals: won, never hit, seven of ten shots hit. */
	me.stars = () => (g.phase === 'won' ? [true, !g.hurts, acc() >= 0.7] : [false, false, false]);
	return me;
}
