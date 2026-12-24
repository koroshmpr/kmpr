/**
 * «ایستگاه سیمرغ» — an original space repair game. Sahar is alone on a small station shaped like a bird; every fault leaks air.
 * Tap a flashing room, she floats there, and one of four small jobs opens: turn pipes, join wires, hold a gauge, repeat a code.
 * The rescue ship arrives after 20 repairs.
 */
import { cine, box, disc, seg, poly, text, TAU, INK, clamp } from './cine-kit.js';
import { fa, pick, shuffle, rand } from '../lib/util.js';

const ROOMS = [
	{ name: 'گلخانه', x: 0.2, y: 0.24, c: '#3fae6a' }, { name: 'فرماندهی', x: 0.5, y: 0.14, c: '#4b7be5' }, { name: 'آزمایشگاه', x: 0.8, y: 0.24, c: '#b46be0' },
	{ name: 'موتور', x: 0.2, y: 0.6, c: '#e0704a' }, { name: 'مخزن هوا', x: 0.5, y: 0.7, c: '#2bb3b3' }, { name: 'انبار', x: 0.8, y: 0.6, c: '#c99a3c' },
];
const GOAL = 20, WIRE = ['#ff5d6c', '#ffd23f', '#4ade80', '#60a5fa'];
const BITS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // left, down, right, up as [dx, dy]

export const { achievements, mount, destroy } = cine('simorgh-station', (k) => {
	let s = null;
	const hud = () => k.api.hud({ level: `${fa(s.fixed)} از ${fa(GOAL)}`, levelLabel: 'تعمیر', extra: `${fa(Math.max(0, Math.ceil(s.air)))}٪`, extraLabel: 'هوا' });
	/* layout: rooms around a hub, the job card in the middle */
	const spot = (i) => ({ x: 0.5 * k.W + (ROOMS[i].x - 0.5) * Math.min(k.W, 900), y: 60 + ROOMS[i].y * 560 });
	const card = () => { const z = Math.min(400, k.W - 24); return { x: (k.W - z) / 2, y: 300 - z / 2 + 6, z }; };

	/* ---------- four small jobs ---------- */
	const spin = (m) => m.map((v) => v).slice(-1).concat(m.slice(0, -1));
	const flow = (j) => {
		const seen = new Set(), q = [[0, j.in, 0]], N = j.n;
		if (!j.cells[j.in * N][0]) return seen;
		while (q.length) {
			const [x, y] = q.shift(), id = y * N + x;
			if (seen.has(id)) continue;
			seen.add(id);
			BITS.forEach(([dx, dy], b) => {
				if (!j.cells[id][b]) return;
				const a = x + dx, c = y + dy;
				if (a < 0 || c < 0 || a >= N || c >= N) return;
				if (j.cells[c * N + a][(b + 2) % 4]) q.push([a, c]);
			});
		}
		return seen;
	};
	const JOBS = {
		pipe(lv) {
			const N = lv > 9 ? 4 : 3, start = Math.floor(rand(0, N)), cells = Array.from({ length: N * N }, () => [0, 0, 0, 0]);
			// a real path first, then every tile is turned
			let x = 0, y = start, from = 0;
			const used = new Set();
			for (;;) {
				const id = y * N + x;
				used.add(id);
				cells[id][from] = 1;
				const opts = [[2, x + 1, y], [1, x, y + 1], [3, x, y - 1]].filter(([, a, b]) => b >= 0 && b < N && (a >= N || !used.has(b * N + a)));
				const [o, a, b] = pick(opts);
				cells[id][o] = 1;
				if (a >= N) break;
				x = a;
				y = b;
				from = (o + 2) % 4;
			}
			const out = y;
			const j = { kind: 'pipe', n: N, in: start, out, cur: 0, tip: 'لوله‌ها را بچرخان تا هوا از چپ به راست برسد', cells: cells.map((c) => (c.some(Boolean) ? c : pick([[1, 0, 1, 0], [1, 1, 0, 0]]))) };
			do j.cells = j.cells.map((c) => { let r = c; for (let i = Math.floor(rand(0, 4)); i > 0; i--) r = spin(r); return r; }); while (JOBS.ok(j));
			return j;
		},
		ok(j) { const f = flow(j), id = j.out * j.n + j.n - 1; return f.has(id) && !!j.cells[id][2]; },
		wire() { return { kind: 'wire', l: shuffle([0, 1, 2, 3]), r: shuffle([0, 1, 2, 3]), on: [], pickL: -1, cur: 0, tip: 'هر سیم را به شکل هم‌رنگ خودش وصل کن' }; },
		gauge(lv) { return { kind: 'gauge', v: 0.2, sp: 0, mid: rand(0.45, 0.72), w: lv > 9 ? 0.11 : 0.15, need: 2.2, t: 0, cur: 0, tip: 'نگه دار تا عقربه بالا برود؛ در سبز نگهش دار' }; },
		code(lv) { const n = lv > 11 ? 5 : lv > 4 ? 4 : 3; return { kind: 'code', seq: Array.from({ length: n }, () => Math.floor(rand(0, 4))), show: 0.5, i: 0, lit: -1, litT: 0, cur: 0, tip: 'خوب نگاه کن، بعد همان ترتیب را بزن' }; },
	};
	const spots = (j) => {
		const c = card(), out = [], z = c.z;
		if (j.kind === 'pipe') { const q = (z - 90) / j.n; for (let i = 0; i < j.n * j.n; i++) out.push({ x: c.x + 45 + (i % j.n) * q, y: c.y + 66 + Math.floor(i / j.n) * q, w: q, h: q, i }); }
		if (j.kind === 'wire') for (let i = 0; i < 8; i++) out.push({ x: i < 4 ? c.x + 16 : c.x + z - 84, y: c.y + 66 + (i % 4) * ((z - 80) / 4), w: 68, h: (z - 80) / 4 - 8, i });
		if (j.kind === 'code') { const q = (z - 90) / 2; for (let i = 0; i < 4; i++) out.push({ x: c.x + 40 + (i % 2) * (q + 10), y: c.y + 62 + Math.floor(i / 2) * (q + 6), w: q, h: q - 4, i }); }
		return out;
	};
	const showing = (j) => j.kind === 'code' && j.show < j.seq.length * 0.62 + 0.5;
	const hit = (i) => {
		const j = s.job;
		if (!j || j.won) return;
		j.cur = i;
		if (j.kind === 'pipe') { j.cells[i] = spin(j.cells[i]); k.fx('click'); if (JOBS.ok(j)) win(); }
		if (j.kind === 'wire') {
			if (i < 4) { if (!j.on.includes(j.l[i])) { j.pickL = i; k.fx('click'); } } else if (j.pickL >= 0) {
				if (j.l[j.pickL] === j.r[i - 4]) { j.on.push(j.l[j.pickL]); k.fx('pick'); j.pickL = -1; if (j.on.length === 4) win(); } else { j.pickL = -1; slip(); }
			}
		}
		if (j.kind === 'code' && !showing(j)) {
			j.lit = i;
			j.litT = 0.22;
			if (j.seq[j.i] === i) { k.fx('pick'); if (++j.i === j.seq.length) win(); } else { j.i = 0; j.show = 0; slip(); }
		}
	};
	const slip = () => { s.air -= 3; s.slips++; k.fx('metal'); k.shake.add(4, 0.2); hud(); };
	const win = () => {
		const j = s.job, r = s.faults[s.at];
		j.won = 0.55;
		const quick = Math.max(0, Math.round(120 - (k.t - j.t0) * 12)), pts = 150 + quick + s.fixed * 5;
		k.score += pts;
		s.fixed++;
		s.air = Math.min(100, s.air + 10);
		delete s.faults[s.at];
		s.done[j.kind] = 1;
		k.fx('good');
		k.float(k.W / 2, card().y + 30, `+${fa(pts)}`, '#fff3b0', 26);
		hud();
		k.unlock('first');
		if (Object.keys(s.done).length === 4) k.unlock('allround');
		if (k.t - j.t0 < 4) k.unlock('swift');
		if (s.fixed === 10) k.unlock('ten');
		if (s.fixed >= GOAL) {
			k.score += Math.round(s.air * 12);
			k.unlock('rescue');
			if (s.air > 60) k.unlock('fresh');
			k.end(true, `سفینه نجات رسید! سحر ${fa(s.fixed)} خرابی را درست کرد و ${fa(Math.round(s.air))} درصد هوا باقی ماند.`, { level: s.fixed });
		}
		return r;
	};
	const go = (i) => { if (s.job || !s.faults[i]) return; s.to = i; k.fx('whoosh'); };
	const fault = () => {
		const free = [0, 1, 2, 3, 4, 5].filter((i) => !s.faults[i] && i !== s.at);
		if (!free.length) return;
		const i = pick(free), kinds = ['pipe', 'wire', 'gauge', 'code'].filter((x) => x !== s.last);
		s.last = s.made < 4 ? ['wire', 'pipe', 'gauge', 'code'][s.made] : pick(kinds);
		s.faults[i] = { kind: s.last, t: 0 };
		s.made++;
		k.fx('alarm');
	};

	return {
		get s() { return s; }, JOBS, flow, hit, go, spots, showing, card,
		reset(idle) {
			s = { air: 100, fixed: 0, made: 0, slips: 0, faults: {}, next: 0.4, at: -1, to: -1, job: null, done: {}, sel: 1, x: 0, y: 0, idle };
			s.x = k.W / 2;
			s.y = 330;
			hud();
			if (!idle) k.tip(k.touch ? 'روی اتاقی که چشمک می‌زند بزن' : 'روی اتاق چشمک‌زن بزن، یا عدد ۱ تا ۶', 4.5);
		},
		down(x, y) {
			if (s.job) {
				if (s.job.kind === 'gauge') { s.job.hold = true; return; }
				const q = spots(s.job).find((r) => x >= r.x - 3 && x <= r.x + r.w + 3 && y >= r.y - 3 && y <= r.y + r.h + 3);
				if (q) hit(q.i);
				return;
			}
			let best = -1, bd = 95;
			ROOMS.forEach((r, i) => { const p = spot(i), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } });
			if (best >= 0) go(best);
		},
		up() { if (s.job) s.job.hold = false; },
		keyup(c) { if (s.job && c === 'go') s.job.hold = false; },
		key(c) {
			const j = s.job;
			if (!j) {
				if (/^[1-6]$/.test(c)) return go(+c - 1);
				const m = { left: -1, right: 1, up: -3, down: 3 }[c];
				if (m) s.sel = (s.sel + m + 6) % 6;
				s.kb = true;
				if (c === 'go') go(s.sel);
				return;
			}
			if (j.kind === 'gauge') { if (c === 'go' || c === 'up') j.hold = c === 'go'; return; }
			const sp = spots(j), cur = sp[j.cur] || sp[0];
			s.kb = true;
			if (c === 'go') return hit(j.cur);
			if (/^[1-9]$/.test(c) && sp[+c - 1]) return hit(+c - 1);
			const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[c];
			if (!d) return;
			const cand = sp.map((q) => ({ q, a: (q.x - cur.x) * d[0] + (q.y - cur.y) * d[1], b: Math.abs((q.x - cur.x) * d[1]) + Math.abs((q.y - cur.y) * d[0]) })).filter((o) => o.a > 10).sort((a, b) => a.a + a.b * 2 - b.a - b.b * 2)[0];
			if (cand) j.cur = cand.q.i;
		},
		update(dt) {
			const n = Object.keys(s.faults).length;
			s.air -= n * (0.6 + s.fixed * 0.018) * dt;
			for (const f of Object.values(s.faults)) f.t += dt;
			const old = s.hudA;
			s.hudA = Math.ceil(s.air);
			if (old !== s.hudA) hud();
			if (s.air <= 25 && !s.warned) { s.warned = true; k.fx('alarm'); k.tip('هوا کم است! هر تعمیر کمی هوا برمی‌گرداند.'); }
			if (s.air <= 0) return k.end(false, `هوای ایستگاه تمام شد؛ ${fa(s.fixed)} خرابی را درست کردی. اول اتاقی را درست کن که بیشتر چشمک زده.`, { level: s.fixed });
			s.next -= dt;
			if (s.next <= 0) { if (s.made < GOAL + 6) fault(); s.next = Math.max(3.6, 9.5 - s.fixed * 0.32); }
			if (!n && s.next > 1.2) s.next = 1.2;
			if (s.to >= 0) {
				const p = spot(s.to), dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), v = 620 * dt;
				if (d <= v) {
					s.x = p.x;
					s.y = p.y;
					s.at = s.to;
					s.to = -1;
					const f = s.faults[s.at];
					s.job = JOBS[f.kind](s.fixed);
					s.job.t0 = k.t;
					k.tip(s.job.tip, 3.5);
				} else { s.x += (dx / d) * v; s.y += (dy / d) * v; s.tilt = clamp(dx / 300, -0.5, 0.5); }
			}
			const j = s.job;
			if (!j) return;
			if (j.won) { j.won -= dt; if (j.won <= 0) s.job = null; return; }
			if (j.kind === 'gauge') {
				j.sp += ((j.hold ? 1.5 : -1.15) + Math.sin(k.t * 2.3) * 0.25) * dt;
				j.sp *= Math.pow(0.25, dt);
				j.v = clamp(j.v + j.sp * dt, 0, 1);
				if (j.v <= 0 || j.v >= 1) j.sp = 0;
				if (Math.abs(j.v - j.mid) < j.w) { j.t += dt; if (j.t >= j.need) win(); } else j.t = Math.max(0, j.t - dt * 0.6);
			}
			if (j.kind === 'code') {
				if (showing(j)) {
					const a = Math.floor((j.show - 0.5) / 0.62), z = j.show;
					j.show += dt;
					const b = Math.floor((j.show - 0.5) / 0.62);
					if (b !== a && b >= 0 && b < j.seq.length) k.fx('click');
					j.lit = b >= 0 && (j.show - 0.5) % 0.62 < 0.42 ? j.seq[b] : -1;
					if (z < 0.5) j.lit = -1;
				} else { j.litT -= dt; if (j.litT <= 0) j.lit = -1; }
			}
		},
		draw(g) {
			const W = k.W;
			g.fillStyle = '#0a0d24';
			g.fillRect(0, 0, W, 600);
			for (let i = 0; i < 70; i++) { g.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(k.t * 0.7 + i)); g.fillStyle = '#fff'; g.fillRect((i * 137.5) % W, (i * 83.3) % 600, i % 7 ? 2 : 3.5, i % 7 ? 2 : 3.5); }
			g.globalAlpha = 1;
			disc(g, W * 0.88, 560, 150, 150, '#2d5fa8', 0);
			disc(g, W * 0.86, 540, 90, 26, 'rgba(255,255,255,.18)', 0);
			g.save();
			k.shake.apply(g);
			const c = { x: W / 2, y: 330 };
			// wings and corridors
			for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const r = Math.min(W * 0.52, 470); poly(g, [c.x + d * 40, c.y - 10 + i * 8, c.x + d * r, c.y - 190 + i * 96, c.x + d * r * 0.94, c.y - 140 + i * 96], ['#28508f', '#315fa6', '#3a6fbd', '#477fd0'][i], 2.5); }
			ROOMS.forEach((r, i) => { const p = spot(i); seg(g, [c.x, c.y, p.x, p.y], INK, 27); seg(g, [c.x, c.y, p.x, p.y], '#a9b6d3', 20); seg(g, [c.x, c.y, p.x, p.y], '#7f8fb3', 5); });
			disc(g, c.x, c.y, 54, 54, '#dfe7f7', 4);
			disc(g, c.x, c.y, 34, 34, '#ffce4a', 3);
			for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + k.t * 0.2; seg(g, [c.x + Math.cos(a) * 12, c.y + Math.sin(a) * 12, c.x + Math.cos(a) * 24, c.y + Math.sin(a) * 24], '#b45309', 4); }
			ROOMS.forEach((r, i) => {
				const p = spot(i), f = s.faults[i], on = f && Math.floor(k.t * (f.t > 8 ? 7 : 4)) % 2;
				if (f) { g.globalAlpha = on ? 0.5 : 0.2; disc(g, p.x, p.y, 72, 62, '#ff4d5e', 0); g.globalAlpha = 1; }
				box(g, p.x - 54, p.y - 42, 108, 84, 24, on ? '#ff7a80' : r.c, 4);
				box(g, p.x - 40, p.y - 31, 80, 38, 14, '#101638', 3);
				text(g, r.name, p.x, p.y + 24, 17, '#fff');
				if (f) { poly(g, [p.x, p.y - 30, p.x + 15, p.y - 3, p.x - 15, p.y - 3], '#ffd23f', 3); text(g, '!', p.x, p.y - 11, 17, INK); }
				else if (i === 0) for (let q = -1; q < 2; q++) { seg(g, [p.x + q * 20, p.y + 5, p.x + q * 20, p.y - 14], '#4ade80', 4); disc(g, p.x + q * 20, p.y - 17, 6, 6, '#ff9ec4', 2); }
				else { g.fillStyle = 'rgba(160,200,255,.5)'; for (let q = 0; q < 3; q++) g.fillRect(p.x - 28, p.y - 24 + q * 10, 20 + ((q * 17 + i * 9) % 34), 4); }
				if (!k.touch) { disc(g, p.x + 47, p.y - 38, 11, 11, '#101638', 2); text(g, fa(i + 1), p.x + 47, p.y - 37, 13); }
				if (s.kb && s.sel === i && !s.job) { box(g, p.x - 60, p.y - 48, 120, 96, 28, null, 0); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
			});
			// Sahar
			g.save();
			g.translate(s.x, s.y - (s.to < 0 && s.at >= 0 ? 26 : 4) + Math.sin(k.t * 2.4) * 4);
			g.rotate(s.to >= 0 ? s.tilt || 0 : Math.sin(k.t * 1.3) * 0.07);
			box(g, -17, -6, 34, 30, 11, '#f4f6fb');
			box(g, -21, -3, 8, 20, 4, '#f59e0b', 2.5);
			seg(g, [-7, 24, -9, 35], INK, 11); seg(g, [7, 24, 9, 35], INK, 11);
			seg(g, [-7, 24, -9, 34], '#dbe2f0', 6); seg(g, [7, 24, 9, 34], '#dbe2f0', 6);
			disc(g, 0, -19, 19, 18, '#f4f6fb');
			disc(g, 2, -18, 13.5, 12, '#8b4a2f', 2.5);
			disc(g, 2, -15, 10, 9, '#efb990', 0);
			disc(g, -1.5, -16, 1.9, 2.5, INK, 0); disc(g, 6, -16, 1.9, 2.5, INK, 0);
			seg(g, [-1, -10.5, 2.5, -9.5, 6, -10.5], '#a33b35', 1.8);
			g.restore();
			// air bar
			const w = Math.min(300, W - 40), ax = (W - w) / 2;
			box(g, ax - 5, 574, w + 10, 17, 8, 'rgba(5,8,25,.85)', 0);
			g.fillStyle = s.air > 50 ? '#38d5ff' : s.air > 25 ? '#ffd23f' : '#ff4d5e';
			g.fillRect(ax, 578, w * clamp(s.air / 100, 0, 1), 9);
			if (s.job) job(g, s.job);
			g.restore();
			k.parts.draw(g);
			k.floats.draw(g);
		},
		save() { return s.fixed > 2 ? { fixed: s.fixed, air: Math.max(35, s.air), done: s.done } : null; },
		load(d) { s.fixed = d.fixed; s.made = Math.max(4, d.fixed); s.air = d.air; s.done = d.done || {}; s.idle = false; hud(); },
	};

	function job(g, j) {
		const c = card(), z = c.z, sp = spots(j);
		g.fillStyle = 'rgba(5,8,25,.55)';
		g.fillRect(-20, -20, k.W + 40, 640);
		box(g, c.x, c.y, z, z, 26, j.won ? '#14532d' : '#1a2350', 4);
		text(g, ROOMS[s.at].name, c.x + z / 2, c.y + 32, 21, '#ffd23f');
		if (j.kind === 'pipe') {
			const f = flow(j), q = sp[0].w;
			sp.forEach((r) => {
				box(g, r.x + 2, r.y + 2, q - 4, q - 4, 10, '#0f1638', 2);
				const X = r.x + q / 2, Y = r.y + q / 2;
				for (const [col, lw] of [[INK, q * 0.36], [f.has(r.i) ? '#38d5ff' : '#8290b3', q * 0.22]]) { j.cells[r.i].forEach((v, b) => v && seg(g, [X, Y, X + BITS[b][0] * (q / 2 - 4), Y + BITS[b][1] * (q / 2 - 4)], col, lw)); }
			});
			poly(g, [c.x + 14, sp[j.in * j.n].y + q / 2 - 12, c.x + 38, sp[j.in * j.n].y + q / 2, c.x + 14, sp[j.in * j.n].y + q / 2 + 12], '#38d5ff');
			poly(g, [c.x + z - 38, sp[j.out * j.n].y + q / 2 - 12, c.x + z - 14, sp[j.out * j.n].y + q / 2, c.x + z - 38, sp[j.out * j.n].y + q / 2 + 12], j.won ? '#4ade80' : '#ffd23f');
		}
		if (j.kind === 'wire') {
			for (const v of j.on) { const a = sp[j.l.indexOf(v)], b = sp[4 + j.r.indexOf(v)]; for (const [col, lw] of [[INK, 17], [WIRE[v], 10]]) { g.beginPath(); g.moveTo(a.x + 66, a.y + a.h / 2); g.bezierCurveTo(c.x + z / 2, a.y + a.h / 2, c.x + z / 2, b.y + b.h / 2, b.x + 2, b.y + b.h / 2); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); } }
			sp.forEach((r) => {
				const v = r.i < 4 ? j.l[r.i] : j.r[r.i - 4], X = r.x + r.w / 2, Y = r.y + r.h / 2;
				box(g, r.x, r.y, r.w, r.h, 12, j.pickL === r.i ? '#f8fafc' : '#0f1638', 3);
				if (v === 0) disc(g, X, Y, 15, 15, WIRE[0]); else if (v === 1) poly(g, [X, Y - 17, X + 17, Y + 13, X - 17, Y + 13], WIRE[1]); else if (v === 2) box(g, X - 14, Y - 14, 28, 28, 4, WIRE[2]); else poly(g, [X, Y - 18, X + 16, Y, X, Y + 18, X - 16, Y], WIRE[3]);
			});
		}
		if (j.kind === 'gauge') {
			const X = c.x + z / 2, Y = c.y + z * 0.66, R = z * 0.35, a = (v) => Math.PI + v * Math.PI;
			for (const [f, t, col, lw] of [[0, 1, INK, 48], [0, 1, '#46527e', 40], [j.mid - j.w, j.mid + j.w, '#22c55e', 40]]) { g.beginPath(); g.arc(X, Y, R, a(Math.max(0, f)), a(Math.min(1, t))); g.lineCap = 'butt'; g.lineWidth = lw; g.strokeStyle = col; g.stroke(); }
			seg(g, [X, Y, X + Math.cos(a(j.v)) * (R + 8), Y + Math.sin(a(j.v)) * (R + 8)], INK, 13);
			seg(g, [X, Y, X + Math.cos(a(j.v)) * (R + 6), Y + Math.sin(a(j.v)) * (R + 6)], '#ff5d6c', 6);
			disc(g, X, Y, 17, 17, '#f8fafc');
			box(g, c.x + 40, Y + 42, z - 80, 20, 10, '#0f1638');
			g.fillStyle = '#4ade80';
			g.fillRect(c.x + 45, Y + 47, (z - 90) * clamp(j.t / j.need, 0, 1), 10);
			text(g, j.hold ? 'خوب است، ادامه بده' : 'اینجا را نگه دار', X, Y + 88, 18, '#d6deee');
		}
		if (j.kind === 'code') {
			sp.forEach((r) => {
				g.globalAlpha = j.lit === r.i || !showing(j) ? 1 : 0.45;
				box(g, r.x, r.y, r.w, r.h, 18, WIRE[r.i], 4);
				if (j.lit === r.i) { g.globalAlpha = 0.65; box(g, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 14, '#fff', 0); }
				g.globalAlpha = 1;
				text(g, fa(r.i + 1), r.x + r.w / 2, r.y + r.h / 2, 34, INK);
			});
			for (let i = 0; i < j.seq.length; i++) disc(g, c.x + z / 2 + (i - (j.seq.length - 1) / 2) * 24, c.y + z - 16, 7, 7, i < j.i ? '#4ade80' : '#46527e', 2.5);
		}
		if (s.kb && !k.touch && sp[j.cur] && !j.won) { const r = sp[j.cur]; box(g, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 14, null, 0); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); }
	}
}, {
	label: 'ایستگاه فضایی با شش اتاق',
	music: { bpm: 100, root: 52, scale: [0, 2, 4, 7, 9, 11, 14], drum: 'D..kt..k', bassOn: [0, 5], bass: [0, 3, 1, 4], form: [0, 1, 2, 3, 1, 0], wave: 'sine', vol: 0.07, hold: 2.4, echo: true, lead: [[0, null, 2, null, 4, null, 3, null], [5, null, null, 4, null, 2, null, null], [1, null, 3, null, null, 5, null, 4], [6, null, 4, null, 2, null, null, null]] },
});
