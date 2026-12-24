/**
 * «بی‌صدا» — an original stealth game. Nika restores old pottery; the museum's buyer has hidden the pieces of the real
 * turquoise bowls and shows copies. She walks in at night, collects the three pieces of each hall and leaves unseen.
 * Seen from above. Drag = walk (a long drag runs, and running is heard); guards and cameras see a cone.
 */
import { cine, box, disc, seg, poly, text, TAU, INK, clamp } from './cine-kit.js';
import { fa } from '../lib/util.js';

const T = 48;
/* # wall · B showcase (blocks sight) · S start · E door · * piece · a→A, b→B2 … guard and the end of its round ·
   C camera · | - laser that blinks */
const HALLS = [
	{ name: 'تالار سفال', map: [
		'###################',
		'#S..#.....#......*#',
		'#...#.....#.......#',
		'#...#..B..#..BB...#',
		'#.........#.......#',
		'#...#.............#',
		'##.##.....####.####',
		'#...#..a..#.......#',
		'#.*.....B....B..*.#',
		'#...#.....#.......#',
		'#...#..A..#..B....#',
		'#...#.....#......E#',
		'###################'] },
	{ name: 'تالار فرش', map: [
		'###################',
		'#*....#.......#..*#',
		'#..B..#..BBB..#...#',
		'#.....#.......#...#',
		'#..........a......#',
		'###.####...####.###',
		'#..b....BBB......B#',
		'#.................#',
		'###.####...####.###',
		'#.....#.......#...#',
		'#..B..#A..B...#.*.#',
		'#S....#.......#..E#',
		'###################'], ends: { b: [15, 6] } },
	{ name: 'تالار سکه', map: [
		'###################',
		'#S...#..C..#.....*#',
		'#....#.....#..B...#',
		'#..B.#..B..#......#',
		'#....|.....|......#',
		'#....#.....#..a...#',
		'##.######.####.####',
		'#.....b..........*#',
		'#..B....BB....B...#',
		'#.................#',
		'##.#####..####.####',
		'#*.....#..#A.....E#',
		'###################'], ends: { b: [16, 9] } },
	{ name: 'تالار آینه', map: [
		'###################',
		'#*..#...a...#....*#',
		'#...#.B...B.#..B..#',
		'#...|.......|.....#',
		'#.B.#.B...B.#.....#',
		'#...#.......#..b..#',
		'###-####.####.#####',
		'#......C.........C#',
		'#..B.....B....B...#',
		'#....c............#',
		'###.####.#####-####',
		'#S.....#.#*......E#',
		'###################'], ends: { a: [8, 8], b: [13, 8], c: [16, 9] } },
	{ name: 'انبار پایین', map: [
		'#####################',
		'#S.#....a....#.....*#',
		'#..#..BB..B..#..B...#',
		'#..|.........|......#',
		'#..#..B..BB..#..b...#',
		'#..#.........#......#',
		'#.####.###.#####-####',
		'#..C.......#...C....#',
		'#.BB..BB...|...B..*.#',
		'#........c.#........#',
		'####.#########.####.#',
		'#*......B.........#.#',
		'#...B........B..d...E',
		'#####################'], ends: { a: [10, 5], b: [18, 1], c: [1, 9], d: [3, 11] } },
	{ name: 'دفتر خریدار', map: [
		'#####################',
		'#*...#.....C.....#.*#',
		'#..B.|..B.....B..|..#',
		'#....#.....a.....#..#',
		'##.######.###.####.##',
		'#....b.......#...c..#',
		'#.BB...B..B..|..B...#',
		'#............#......#',
		'##.####-########.####',
		'#...C......#.......*#',
		'#..B...B...|..B..B..#',
		'#....d.....#........#',
		'#S.........#...B...E#',
		'#####################'], ends: { a: [6, 3], b: [12, 7], c: [14, 5], d: [3, 9] } },
];

export const { achievements, mount, destroy } = cine('bi-seda', (k) => {
	let s = null;
	const key = (x, y) => x + ',' + y;
	const solidAt = (m, x, y) => { const c = (m.rows[y] || '')[x]; return !c || c === '#' || c === 'B'; };
	const bfs = (m, a, b) => {
		const from = new Map([[key(...a), null]]), q = [a];
		while (q.length) {
			const [x, y] = q.shift();
			if (x === b[0] && y === b[1]) break;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				const n = [x + dx, y + dy];
				if (from.has(key(...n)) || solidAt(m, ...n)) continue;
				from.set(key(...n), [x, y]);
				q.push(n);
			}
		}
		if (!from.has(key(...b))) return null;
		const out = [];
		for (let p = b; p; p = from.get(key(...p))) out.unshift(p);
		return out;
	};
	const mid = (c) => (c + 0.5) * T;
	const build = (i) => {
		const H = HALLS[i % HALLS.length], hard = Math.floor(i / HALLS.length);
		const m = { rows: H.map, w: H.map[0].length, h: H.map.length, name: H.name, pieces: [], guards: [], cams: [], beams: [], start: null, exit: null };
		const ends = { ...(H.ends || {}) };
		H.map.forEach((r, y) => [...r].forEach((c, x) => { if (/[A]/.test(c) && !ends.a) ends.a = [x, y]; }));
		H.map.forEach((r, y) => [...r].forEach((c, x) => {
			if (c === 'S') m.start = [x, y];
			else if (c === 'E') m.exit = [x, y];
			else if (c === '*') m.pieces.push({ x: mid(x), y: mid(y), got: false });
			else if (/[a-d]/.test(c)) {
				const path = bfs(m, [x, y], ends[c]) || [[x, y]];
				m.guards.push({ path: path.map(([a, b]) => [mid(a), mid(b)]), i: 0, dir: 1, x: mid(x), y: mid(y), a: 0, wait: 0, see: 0, v: 48 + i * 4 + hard * 12, look: 0, hear: null });
			} else if (c === 'C') m.cams.push({ x: mid(x), y: mid(y), base: H.map[y - 1][x] === '#' ? Math.PI / 2 : -Math.PI / 2, a: 0, see: 0 });
			else if (c === '|' || c === '-') m.beams.push({ x: mid(x), y: mid(y), v: c === '|', ph: (x * 7 + y * 3) % 4 });
		}));
		return m;
	};
	const wallAt = (x, y) => solidAt(s.m, Math.floor(x / T), Math.floor(y / T));
	const clear = (x0, y0, x1, y1) => {
		const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 10);
		for (let i = 1; i < n; i++) if (wallAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
		return true;
	};
	const ray = (x, y, a, max) => { let d = 8; while (d < max && !wallAt(x + Math.cos(a) * d, y + Math.sin(a) * d)) d += 7; return d; };
	const turn = (a, b, step) => { let d = ((b - a + Math.PI * 3) % TAU) - Math.PI; if (d < -Math.PI) d += TAU; return a + clamp(d, -step, step); };
	const gap = (a, b) => Math.abs((((a - b) % TAU) + TAU * 1.5) % TAU - Math.PI);
	const beamOn = (b) => (k.t + b.ph) % 4 < 2.3;
	const hud = () => k.api.hud({ level: s.hall + 1, levelLabel: 'تالار', lives: s.lives, extra: `${fa(s.m.pieces.filter((p) => p.got).length)} از ${fa(s.m.pieces.length)}`, extraLabel: 'تکه کاسه' });

	const enter = (i) => {
		s.hall = i;
		s.m = build(i);
		s.x = mid(s.m.start[0]);
		s.y = mid(s.m.start[1]);
		s.time = 0;
		s.seen = false;
		s.inv = 1.5;
		s.a = 0;
		hud();
		k.tip(`${s.m.name}: ${i ? 'سه تکه را بردار و از در سبز بیرون برو' : k.touch ? 'انگشتت را بکش؛ کشیدن کوتاه پاورچین، بلند دویدن' : 'جهت‌نماها: پاورچین. با Shift می‌دوی، ولی صدایت می‌پیچد'}`, 5);
	};
	const caught = (x, y) => {
		if (s.inv > 0) return;
		s.lives--;
		s.caught++;
		s.seen = true;
		k.fx('alarm');
		k.shake.add(7, 0.3);
		k.burst(s.x, s.y, '#ff5470', 16);
		hud();
		if (s.lives <= 0) return k.end(false, `در «${s.m.name}» نگهبان پیدایت کرد؛ ${fa(s.total)} تکه کاسه را برداشتی. مسیر نگهبان را یک دور نگاه کن، بعد راه بیفت.`, { level: s.hall + 1 });
		k.tip('پیدایت کردند! از اول تالار؛ تکه‌ها پیش تو می‌مانند.');
		s.x = mid(s.m.start[0]);
		s.y = mid(s.m.start[1]);
		s.inv = 2;
		s.m.guards.forEach((g) => { g.see = 0; g.hear = null; });
		s.m.cams.forEach((c) => (c.see = 0));
		if (k.ptr) { k.ptr.sx = k.ptr.x; k.ptr.sy = k.ptr.y; }
	};
	const done = () => {
		const bonus = Math.max(0, Math.round(900 - s.time * 12)), clean = s.seen ? 0 : 500;
		k.score += 800 + bonus + clean;
		k.fx('good');
		if (!s.seen) k.unlock('ghost');
		k.unlock('first');
		if (s.hall + 1 === 3) k.unlock('three');
		if (s.time < 35) k.unlock('swift');
		if (s.hall + 1 >= HALLS.length) {
			k.unlock('all');
			return k.end(true, `همه تکه‌ها جمع شد و نیکا کاسه‌های اصلی را به موزه برگرداند. ${s.caught ? `${fa(s.caught)} بار دیده شدی.` : 'هیچ‌کس تو را ندید!'}`, { level: s.hall + 1 });
		}
		s.wait = true;
		k.panel(`<h3>${s.m.name} تمام شد</h3><p class="cn__note">${clean ? 'هیچ‌کس تو را ندید: <b>۵۰۰</b> امتیاز اضافه' : 'این بار دیده شدی.'}<br>سرعت: <b>${fa(bonus)}</b> امتیاز${s.lives < 5 ? '<br>یک جان هم گرفتی' : ''}</p><button type="button" class="cn__go" data-do="next" data-main>تالار بعدی</button>`, () => { k.close(); s.wait = false; if (s.lives < 5) s.lives++; enter(s.hall + 1); });
	};

	const cone = (g, x, y, a, len, w, color) => {
		g.beginPath();
		g.moveTo(x, y);
		for (let i = -9; i <= 9; i++) { const b = a + (i / 9) * w, d = ray(x, y, b, len); g.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d); }
		g.closePath();
		g.fillStyle = color;
		g.fill();
	};
	const person = (g, x, y, a, coat, hair, step, extra) => {
		g.save();
		g.translate(x, y);
		disc(g, 0, 5, 15, 12, 'rgba(0,0,0,.3)', 0);
		g.rotate(a);
		const w = Math.sin(step) * 6;
		disc(g, w, -8, 6, 4, INK, 0);
		disc(g, -w, 8, 6, 4, INK, 0);
		disc(g, 0, 0, 10, 15, coat, 2.5);
		disc(g, 1, 0, 9, 9, hair, 2.5);
		extra && extra(g);
		g.restore();
	};

	return {
		get s() { return s; }, HALLS, build, bfs, enter, caught,
		reset() { s = { lives: 4, total: 0, caught: 0, hall: 0, step: 0 }; enter(0); },
		update(dt) {
			if (s.wait) return;
			s.time += dt;
			s.inv -= dt;
			let dx = 0, dy = 0, run = k.keys.has('fast');
			if (k.keys.has('left')) dx--;
			if (k.keys.has('right')) dx++;
			if (k.keys.has('up')) dy--;
			if (k.keys.has('down')) dy++;
			if (!dx && !dy && k.ptr) {
				dx = k.ptr.x - k.ptr.sx;
				dy = k.ptr.y - k.ptr.sy;
				const d = Math.hypot(dx, dy);
				if (d < 12) dx = dy = 0;
				run = d > 82;
				if (d > 120) { k.ptr.sx = k.ptr.x - (dx / d) * 120; k.ptr.sy = k.ptr.y - (dy / d) * 120; }
			}
			const d = Math.hypot(dx, dy);
			s.run = !!d && run;
			if (d) {
				const v = (run ? 168 : 96) * dt, R = 13;
				s.a = turn(s.a, Math.atan2(dy, dx), dt * 14);
				const nx = s.x + (dx / d) * v, ny = s.y + (dy / d) * v;
				const free = (x, y) => !wallAt(x - R, y - R) && !wallAt(x + R, y - R) && !wallAt(x - R, y + R) && !wallAt(x + R, y + R);
				if (free(nx, s.y)) s.x = nx;
				if (free(s.x, ny)) s.y = ny;
				const old = s.step;
				s.step += dt * (run ? 15 : 9);
				if (run && Math.floor(old / Math.PI) !== Math.floor(s.step / Math.PI)) {
					k.fx('step');
					for (const g of s.m.guards) if (Math.hypot(g.x - s.x, g.y - s.y) < 170) { g.hear = Math.atan2(s.y - g.y, s.x - g.x); g.wait = Math.max(g.wait, 1.1); }
				}
			}
			for (const p of s.m.pieces) if (!p.got && Math.hypot(p.x - s.x, p.y - s.y) < 30) {
				p.got = true;
				s.total++;
				k.score += 150;
				k.fx('pick');
				k.burst(p.x, p.y, '#2dd4bf', 14);
				k.float(p.x, p.y - 20, '+۱۵۰', '#7ff5e4');
				hud();
				if (s.m.pieces.every((q) => q.got)) k.tip('همه تکه‌ها پیش توست؛ برو به طرف در سبز');
			}
			const sees = (o, a, len, w, dt2) => {
				const dd = Math.hypot(s.x - o.x, s.y - o.y);
				const hit = s.inv <= 0 && dd < len && gap(Math.atan2(s.y - o.y, s.x - o.x), a) < w && clear(o.x, o.y, s.x, s.y);
				if (hit && !o.see) k.fx('tick');
				o.see = clamp(o.see + (hit ? dt2 * (0.7 + 2 * (1 - dd / len)) : -dt2 * 0.7), 0, 1);
				if (o.see > 0.45) s.seen = true;
				return o.see >= 1;
			};
			for (const g of s.m.guards) {
				if (g.wait > 0) {
					g.wait -= dt;
					g.a = turn(g.a, g.hear !== null ? g.hear : g.look + Math.sin(g.wait * 3) * 0.7, dt * 4);
					if (g.wait <= 0) g.hear = null;
				} else if (g.see < 0.25 && g.path.length > 1) {
					const n = g.path[g.i + g.dir];
					if (!n) { g.dir *= -1; g.wait = 1.1; g.look = g.a; } else {
						const a = Math.atan2(n[1] - g.y, n[0] - g.x), dd = Math.hypot(n[0] - g.x, n[1] - g.y), v = g.v * dt;
						g.a = turn(g.a, a, dt * 5);
						if (dd <= v) { g.x = n[0]; g.y = n[1]; g.i += g.dir; } else { g.x += Math.cos(a) * v; g.y += Math.sin(a) * v; }
					}
				} else g.a = turn(g.a, Math.atan2(s.y - g.y, s.x - g.x), dt * 3);
				if (sees(g, g.a, 185, 0.5, dt) || (s.inv <= 0 && Math.hypot(g.x - s.x, g.y - s.y) < 24)) return caught();
			}
			for (const c of s.m.cams) {
				c.a = c.base + Math.sin(k.t * 0.75 + c.x) * 0.95;
				if (sees(c, c.a, 210, 0.3, dt)) return caught();
			}
			for (const b of s.m.beams) if (beamOn(b) && Math.abs(b.x - s.x) < (b.v ? 13 : T / 2 + 6) && Math.abs(b.y - s.y) < (b.v ? T / 2 + 6 : 13)) return caught();
			if (s.m.pieces.every((p) => p.got) && Math.hypot(mid(s.m.exit[0]) - s.x, mid(s.m.exit[1]) - s.y) < 32) done();
		},
		draw(g) {
			const W = k.W, m = s.m, mw = m.w * T, mh = m.h * T;
			g.fillStyle = '#0b1024';
			g.fillRect(0, 0, W, 600);
			g.save();
			const cx = mw < W ? (mw - W) / 2 : clamp(s.x - W / 2, 0, mw - W), cy = mh < 600 ? (mh - 600) / 2 : clamp(s.y - 300, 0, mh - 600);
			g.translate(-cx, -cy);
			k.shake.apply(g);
			m.rows.forEach((r, y) => [...r].forEach((c, x) => {
				const X = x * T, Y = y * T;
				if (X > cx + W || X + T < cx) return;
				if (c === '#') {
					g.fillStyle = '#2b3566';
					g.fillRect(X, Y, T + 0.5, T + 0.5);
					if ((m.rows[y + 1] || '')[x] && m.rows[y + 1][x] !== '#') { g.fillStyle = '#4a5696'; g.fillRect(X, Y + T - 12, T + 0.5, 12); }
				} else {
					g.fillStyle = (x + y) % 2 ? '#1a2248' : '#1d264f';
					g.fillRect(X, Y, T + 0.5, T + 0.5);
				}
			}));
			// moonlight on the floor
			for (let i = 1; i < m.w - 3; i += 6) { g.fillStyle = 'rgba(148,170,255,.06)'; g.beginPath(); g.moveTo(i * T, T); g.lineTo((i + 1.6) * T, T); g.lineTo((i + 3) * T, mh - T); g.lineTo((i + 0.8) * T, mh - T); g.fill(); }
			const open = m.pieces.every((p) => p.got), ex = mid(m.exit[0]), ey = mid(m.exit[1]);
			box(g, ex - 19, ey - 21, 38, 42, 6, open ? '#22c55e' : '#475569');
			disc(g, ex + 10, ey + 2, 2.5, 2.5, INK, 0);
			if (open) { g.globalAlpha = 0.25 + 0.2 * Math.sin(k.t * 5); disc(g, ex, ey, 38, 38, '#4ade80', 0); g.globalAlpha = 1; }
			for (const q of m.guards) cone(g, q.x, q.y, q.a, 185, 0.5, `rgba(255,${Math.round(214 - q.see * 160)},90,${0.2 + q.see * 0.3})`);
			for (const c of m.cams) cone(g, c.x, c.y, c.a, 210, 0.3, `rgba(255,90,110,${0.18 + c.see * 0.35})`);
			m.rows.forEach((r, y) => [...r].forEach((c, x) => {
				if (c !== 'B') return;
				const X = x * T, Y = y * T;
				box(g, X + 4, Y + 12, T - 8, T - 14, 4, '#8a5a34', 2.5);
				box(g, X + 7, Y + 2, T - 14, T - 20, 4, 'rgba(173,226,255,.5)', 2.5);
				const v = (x * 5 + y * 3) % 3, col = ['#f59e0b', '#e879a5', '#93c5fd'][v];
				if (v === 1) disc(g, X + T / 2, Y + 17, 8, 7, col, 2);
				else poly(g, [X + 17, Y + 10, X + 31, Y + 10, X + 28, Y + 25, X + 20, Y + 25], col, 2);
			}));
			for (const b of m.beams) {
				const on = beamOn(b), e = T / 2;
				const p = b.v ? [b.x, b.y - e, b.x, b.y + e] : [b.x - e, b.y, b.x + e, b.y];
				if (on) { seg(g, p, 'rgba(255,70,100,.35)', 10); seg(g, p, '#ff6b81', 3); } else seg(g, p, 'rgba(255,107,129,.16)', 2);
				disc(g, p[0], p[1], 5, 5, '#64748b', 2);
				disc(g, p[2], p[3], 5, 5, '#64748b', 2);
			}
			for (const p of m.pieces) if (!p.got) {
				const y = p.y + Math.sin(k.t * 3 + p.x) * 3;
				g.globalAlpha = 0.25;
				disc(g, p.x, y, 22, 22, '#2dd4bf', 0);
				g.globalAlpha = 1;
				poly(g, [p.x - 12, y - 6, p.x - 3, y - 10, p.x + 3, y - 5, p.x + 12, y - 8, p.x + 7, y + 8, p.x - 6, y + 9], '#19c2b2', 2.5);
				seg(g, [p.x - 5, y + 2, p.x + 5, y + 1], '#e8fffb', 2);
			}
			for (const c of m.cams) { disc(g, c.x, c.y, 10, 10, '#cbd5e1', 2.5); disc(g, c.x + Math.cos(c.a) * 6, c.y + Math.sin(c.a) * 6, 4.5, 4.5, '#ef4444', 2); }
			for (const q of m.guards) {
				person(g, q.x, q.y, q.a, '#3b6fd4', '#1e3a8a', q.wait > 0 ? 0 : k.t * 7, (z) => { box(z, 6, -5, 6, 10, 2, '#fbbf24', 1.5); seg(z, [10, 12, 20, 9], '#94a3b8', 5); });
				if (q.see > 0.02 || q.hear !== null) { box(g, q.x - 16, q.y - 36, 32, 8, 4, '#0f172a', 2); g.fillStyle = q.see > 0.5 ? '#ff4d5e' : '#ffd23f'; g.fillRect(q.x - 14, q.y - 34, 28 * Math.max(q.see, q.hear !== null ? 0.12 : 0), 4); }
			}
			if (s.run) { g.globalAlpha = 0.3; disc(g, s.x, s.y, 40 + ((k.t * 260) % 130), 40 + ((k.t * 260) % 130), null, 0); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; }
			if (s.inv <= 0 || Math.floor(k.t * 10) % 2 || k.calm) {
				g.globalAlpha = 0.18;
				disc(g, s.x, s.y, 27, 27, '#fff', 0);
				g.globalAlpha = 1;
				person(g, s.x, s.y, s.a, '#e8596b', '#3b1f2b', s.step, (z) => { disc(z, -7, 0, 5, 5, '#3b1f2b', 2.5); box(z, -11, 7, 9, 8, 2, '#f3c26b', 2); });
			}
			k.parts.draw(g);
			k.floats.draw(g);
			g.restore();
			if (k.ptr) {
				const dx = k.ptr.x - k.ptr.sx, dy = k.ptr.y - k.ptr.sy;
				g.globalAlpha = 0.35;
				disc(g, k.ptr.sx, k.ptr.sy, 46, 46, 'rgba(255,255,255,.15)', 0);
				g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(k.ptr.sx, k.ptr.sy, 82, 0, TAU); g.stroke();
				disc(g, k.ptr.sx + dx, k.ptr.sy + dy, 20, 20, s.run ? '#ff8a5c' : '#fff', 0);
				g.globalAlpha = 1;
			}
		},
		save() { return s.hall ? { hall: s.hall, lives: s.lives, total: s.total, caught: s.caught } : null; },
		load(d) { if (!HALLS[d.hall]) throw new Error('bad'); s.lives = d.lives; s.total = d.total; s.caught = d.caught; enter(d.hall); },
	};
}, {
	label: 'تالار موزه در شب از بالا',
	music: { bpm: 92, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], drum: 'k..tk..t', bassOn: [0, 3, 6], bass: [0, 0, 5, 4, 0, 3, 5, 4], form: [0, 1, 0, 2, 3, 1, 3, 2], hold: 1, echo: true, vol: 0.06, lead: [[0, null, 2, null, 4, null, null, null], [null, 4, null, 3, null, 2, null, null], [1, null, null, 2, null, -1, null, null], [7, null, null, 6, null, 4, null, 2]] },
});
