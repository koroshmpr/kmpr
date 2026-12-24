/**
 * «چراغ‌قوه» — an original, gently spooky maze. The lights of an old printing house went out; Mani looks for three fuses with
 * a torch that eats batteries. Small shadows creep up in the dark and flee from the light; they turn out to be kittens.
 */
import { cine, box, disc, seg, poly, TAU, INK, clamp } from './cine-kit.js';
import { fa, pick, shuffle, rand } from '../lib/util.js';

const T = 74, FLOORS = ['زیرزمین', 'انبار کاغذ', 'چاپخانه', 'بایگانی', 'اتاق شیروانی'];

export const { achievements, mount, destroy } = cine('cheragh', (k) => {
	let s = null, dark = null;
	const mid = (c) => (c + 0.5) * T, id = (x, y) => y * s.m.w + x;
	const maze = (n) => {
		const w = 9 + 2 * Math.min(n, 4), hh = w, m = { w, h: hh, c: new Uint8Array(w * hh).fill(1) }, st = [[1, 1]];
		m.c[w + 1] = 0;
		while (st.length) {
			const [x, y] = st[st.length - 1];
			const o = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => x + a > 0 && y + b > 0 && x + a < w - 1 && y + b < hh - 1 && m.c[(y + b) * w + x + a]);
			if (!o.length) { st.pop(); continue; }
			const [a, b] = pick(o);
			m.c[(y + b / 2) * w + x + a / 2] = 0;
			m.c[(y + b) * w + x + a] = 0;
			st.push([x + a, y + b]);
		}
		// open some walls: loops give a way round a shadow
		for (let i = 0; i < w * 1.3; i++) {
			const x = 1 + Math.floor(Math.random() * (w - 2)), y = 1 + Math.floor(Math.random() * (hh - 2)), q = y * w + x;
			if (m.c[q] && ((!m.c[q - 1] && !m.c[q + 1] && m.c[q - w] && m.c[q + w]) || (m.c[q - 1] && m.c[q + 1] && !m.c[q - w] && !m.c[q + w]))) m.c[q] = 0;
		}
		return m;
	};
	const dist = (sx, sy) => {
		const m = s.m, d = new Int16Array(m.w * m.h).fill(-1), q = [id(sx, sy)];
		d[q[0]] = 0;
		for (let i = 0; i < q.length; i++) for (const a of [1, -1, m.w, -m.w]) if (!m.c[q[i] + a] && d[q[i] + a] < 0) { d[q[i] + a] = d[q[i]] + 1; q.push(q[i] + a); }
		return d;
	};
	const wall = (x, y) => { const a = Math.floor(x / T), b = Math.floor(y / T); return a < 0 || b < 0 || a >= s.m.w || b >= s.m.h || !!s.m.c[b * s.m.w + a]; };
	const ray = (x, y, a, max) => { let d = 10; while (d < max && !wall(x + Math.cos(a) * d, y + Math.sin(a) * d)) d += 9; return Math.min(max, d + 12); };
	const clear = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) if (wall(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false; return true; };
	const turn = (a, b, st) => { const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; return a + clamp(d, -st, st); };
	const len = () => (s.power > 0 ? 170 + 120 * Math.min(1, s.power / 35) : 60);
	const hud = () => k.api.hud({ level: s.n + 1, levelLabel: 'طبقه', lives: s.lives, extra: `${fa(s.got)} از ${fa(3)}`, extraLabel: 'فیوز' });
	const enter = (n) => {
		s.n = n;
		s.m = maze(n);
		s.x = s.y = mid(1);
		s.a = 0;
		s.got = 0;
		s.power = 100;
		s.inv = 2;
		s.t = 0;
		s.lit = 0;
		s.hurt = false;
		const d = dist(1, 1), free = [];
		d.forEach((v, i) => v > 0 && free.push({ x: i % s.m.w, y: Math.floor(i / s.m.w), d: v }));
		const far = Math.max(...free.map((f) => f.d)), ends = shuffle(free.filter((f) => f.d > far * 0.35));
		const take = (min) => { const all = [...s.fuses, ...s.cells, s.box].filter(Boolean); const i = ends.findIndex((f) => all.every((q) => Math.abs(q.x - f.x) + Math.abs(q.y - f.y) >= min)); return ends.splice(Math.max(0, i), 1)[0]; };
		s.fuses = [];
		s.cells = [];
		s.box = free.reduce((a, b) => (b.d > a.d ? b : a));
		for (let i = 0; i < 3; i++) s.fuses.push(take(4));
		for (let i = 0; i < 3 + Math.floor(n / 2); i++) s.cells.push(take(3));
		s.cats = [];
		for (let i = 0; i < 2 + Math.min(n, 3); i++) { const p = pick(free.filter((f) => f.d > 6)); s.cats.push({ x: mid(p.x), y: mid(p.y), cx: p.x, cy: p.y, tx: p.x, ty: p.y, fear: 0, light: 0, pal: ['#f59e0b', '#94a3b8', '#e8dcc8', '#5b4636'][i % 4] }); }
		hud();
		k.tip(n ? `${FLOORS[n % 5]}: سه فیوز را به جعبه برق برسان` : k.touch ? 'انگشتت را بکش تا راه بروی؛ نور همان طرف می‌افتد' : 'با جهت‌نماها راه برو؛ نور همان طرف می‌افتد. سایه‌ها از نور می‌ترسند', 5);
	};
	const hurt = () => {
		if (s.inv > 0) return;
		s.lives--;
		s.hurt = true;
		s.inv = 2.4;
		k.fx('yowl');
		k.fx('hurt');
		k.shake.add(7, 0.3);
		hud();
		s.cats.forEach((c) => (c.fear = Math.max(c.fear, 2.5)));
		if (s.lives <= 0) return k.end(false, `در «${FLOORS[s.n % 5]}» سایه‌ها غافلگیرت کردند. نور را رویشان نگه دار تا فرار کنند، بعد برو.`, { level: s.n + 1 });
		k.tip('یک سایه پرید جلوی پایت! نور را رویش نگه دار.');
	};
	const pan = (c) => clamp((c.x - s.x) / 320, -0.85, 0.85);
	const lightsOn = () => {
		s.lit = 0.01;
		k.fx('good');
		s.choir = s.cats.map((c, i) => 0.45 + i * 0.32 + Math.random() * 0.2);
		const pts = 700 + s.n * 100 + Math.round(s.power * 4) + (s.hurt ? 0 : 300);
		k.score += pts;
		s.saved += s.cats.length;
		k.unlock('first');
		if (!s.hurt) k.unlock('brave');
		if (s.power > 60) k.unlock('saver');
		if (s.n === 2) k.unlock('three');
		k.tip(s.n ? 'برق آمد! باز هم بچه‌گربه بودند.' : 'برق آمد! سایه‌ها فقط بچه‌گربه بودند.', 3);
		k.after(2600, () => {
			if (s.n + 1 >= FLOORS.length) { k.unlock('all'); return k.end(true, `همه چراغ‌های چاپخانه روشن شد و مانی ${fa(s.saved)} بچه‌گربه پیدا کرد.`, { level: s.n + 1 }); }
			k.panel(`<h3>${FLOORS[s.n % 5]} روشن شد</h3><p class="cn__note">${fa(s.cats.length)} بچه‌گربه پیدا شد.<br><b>${fa(pts)}</b> امتیاز</p><button type="button" class="cn__go" data-do="n" data-main>طبقه بعدی</button>`, () => { k.close(); enter(s.n + 1); });
		});
	};
	const kitten = (g, c, dark2) => {
		g.save();
		g.translate(c.x, c.y);
		const f = c.dir || 1;
		g.scale(f, 1);
		const col = dark2 ? '#0c0a1c' : c.pal, ln = dark2 ? 0 : 2.5, w = Math.sin(k.t * 9 + c.x) * 3;
		seg(g, [-14, 4, -25, -4 + w, -23, -16 + w], dark2 ? '#0c0a1c' : INK, 8);
		if (!dark2) seg(g, [-14, 4, -25, -4 + w, -23, -16 + w], col, 4);
		disc(g, -3, 6, 16, 11, col, ln);
		poly(g, [4, -11, 6, -23, 13, -14], col, ln);
		poly(g, [15, -14, 23, -22, 23, -9], col, ln);
		disc(g, 13, -5, 12, 10.5, col, ln);
		disc(g, 9, -6, dark2 ? 3 : 2.2, dark2 ? 3.6 : 3, dark2 ? '#c4b5fd' : INK, 0);
		disc(g, 18, -6, dark2 ? 3 : 2.2, dark2 ? 3.6 : 3, dark2 ? '#c4b5fd' : INK, 0);
		g.restore();
	};
	return {
		get s() { return s; }, enter, hurt, dist, mid, clear,
		reset() { s = { lives: 3, saved: 0, step: 0 }; enter(0); },
		update(dt) {
			if (s.lit) {
				s.lit = Math.min(1, s.lit + dt * 1.6);
				// the lights are on: every kitten answers, then they purr
				s.choir = s.choir.map((c) => c - dt).filter((c, i) => c > 0 || void k.fx(Math.random() < 0.6 ? 'mew' : 'meow', { pan: (i % 2 ? 1 : -1) * 0.4, vol: 0.8 }));
				if (!s.choir.length && !s.purr) { s.purr = true; k.fx('purr'); }
				return;
			}
			s.t += dt;
			s.inv -= dt;
			let dx = 0, dy = 0;
			if (k.keys.has('left')) dx--;
			if (k.keys.has('right')) dx++;
			if (k.keys.has('up')) dy--;
			if (k.keys.has('down')) dy++;
			if (!dx && !dy && k.ptr) {
				dx = k.ptr.x - k.ptr.sx;
				dy = k.ptr.y - k.ptr.sy;
				const d = Math.hypot(dx, dy);
				if (d < 12) dx = dy = 0;
				else if (d > 70) { k.ptr.sx = k.ptr.x - (dx / d) * 70; k.ptr.sy = k.ptr.y - (dy / d) * 70; }
			}
			const d = Math.hypot(dx, dy);
			if (d) {
				s.a = turn(s.a, Math.atan2(dy, dx), dt * 8);
				const R = 17, v = 142 * dt, ux = dx / d, uy = dy / d;
				const free = (x, y) => !wall(x - R, y - R) && !wall(x + R, y - R) && !wall(x - R, y + R) && !wall(x + R, y + R);
				const mx = free(s.x + ux * v, s.y), my = free(s.x, s.y + uy * v);
				if (mx) s.x += ux * v;
				if (my) s.y += uy * v;
				// slide round corners when one axis is blocked
				if (!mx && Math.abs(ux) > 0.6) { const c = mid(Math.floor(s.y / T)), e = clamp(c - s.y, -v, v); if (free(s.x, s.y + e) && !wall(s.x + Math.sign(ux) * T * 0.7, c)) s.y += e; }
				if (!my && Math.abs(uy) > 0.6) { const c = mid(Math.floor(s.x / T)), e = clamp(c - s.x, -v, v); if (free(s.x + e, s.y) && !wall(c, s.y + Math.sign(uy) * T * 0.7)) s.x += e; }
				const o = s.step;
				s.step += dt * 11;
				if (Math.floor(o / Math.PI) !== Math.floor(s.step / Math.PI)) k.fx('step');
			}
			const was = s.power;
			s.power = Math.max(0, s.power - dt * (1.9 + s.n * 0.12));
			if (was > 20 && s.power <= 20) k.tip('باتری کم است! یک باتری پیدا کن.');
			const near = (q) => Math.hypot(mid(q.x) - s.x, mid(q.y) - s.y) < 34;
			for (const q of s.cells) if (!q.got && near(q)) { q.got = true; s.power = Math.min(100, s.power + 45); k.score += 40; k.fx('pick'); k.burst(mid(q.x), mid(q.y), '#4ade80'); }
			for (const q of s.fuses) if (!q.got && near(q)) { q.got = true; s.got++; k.score += 200; k.fx('good'); k.burst(mid(q.x), mid(q.y), '#ffd23f', 18); k.float(mid(q.x), mid(q.y) - 26, '+۲۰۰', '#ffe08a'); hud(); if (s.got === 3) k.tip('هر سه فیوز پیش توست؛ جعبه برق را پیدا کن'); }
			if (s.got === 3 && near(s.box)) return lightsOn();
			const L = len(), px = Math.floor(s.x / T), py = Math.floor(s.y / T), D = dist(px, py);
			for (const c of s.cats) {
				const dd = Math.hypot(c.x - s.x, c.y - s.y), ang = Math.atan2(c.y - s.y, c.x - s.x);
				const inLight = s.power > 0 && dd < L && Math.abs((((ang - s.a + Math.PI) % TAU) + TAU) % TAU - Math.PI) < 0.5 && clear(s.x, s.y, c.x, c.y);
				c.light = inLight ? c.light + dt : Math.max(0, c.light - dt * 2);
				if (c.light > 0.28 && c.fear <= 0) { c.fear = 3.4; k.fx('hiss', { pan: pan(c) }); }
				c.fear -= dt;
				const tx = mid(c.tx), ty = mid(c.ty), r = Math.hypot(tx - c.x, ty - c.y), hunt = D[id(c.cx, c.cy)] >= 0 && D[id(c.cx, c.cy)] < 5 + s.n && s.t > 5;
				const v = (c.fear > 0 ? 185 : inLight ? 18 : hunt ? 62 + s.n * 6 : 40) * dt;
				if (r <= v) {
					c.x = tx;
					c.y = ty;
					const px2 = c.cx, py2 = c.cy;
					c.cx = c.tx;
					c.cy = c.ty;
					let o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [c.cx + a, c.cy + b]).filter(([a, b]) => !s.m.c[id(a, b)]);
					if (c.fear > 0) o.sort((a, b) => D[id(...b)] - D[id(...a)]);
					else if (hunt) o.sort((a, b) => D[id(...a)] - D[id(...b)]);
					else { const f = o.filter(([a, b]) => a !== px2 || b !== py2); o = shuffle(f.length ? f : o); }
					[c.tx, c.ty] = o[0];
					if (c.tx !== c.cx) c.dir = Math.sign(c.tx - c.cx);
				} else { c.x += ((tx - c.x) / r) * v; c.y += ((ty - c.y) / r) * v; }
				// you hear them before you see them: from their side, louder when near
				c.say = (c.say ?? 2 + Math.random() * 6) - dt;
				if (c.say <= 0) { c.say = (dd < 260 ? 3.5 : 6) + Math.random() * 5; if (dd < 620 && c.fear <= 0) k.fx(Math.random() < 0.5 ? 'meow' : 'mew', { pan: pan(c), vol: Math.max(0.12, 1 - dd / 640) }); }
				if (dd < 29 && c.fear <= 0 && c.light < 0.1) { hurt(); if (k.ended) return; }
			}
		},
		draw(g) {
			const W = k.W, m = s.m, mw = m.w * T, mh = m.h * T;
			g.fillStyle = '#0a0817';
			g.fillRect(0, 0, W, 600);
			const cx = mw < W ? (mw - W) / 2 : clamp(s.x - W / 2, 0, mw - W), cy = mh < 600 ? (mh - 600) / 2 : clamp(s.y - 300, 0, mh - 600);
			g.save();
			g.translate(-cx, -cy);
			k.shake.apply(g);
			for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
				const X = x * T, Y = y * T;
				if (X > cx + W || X + T < cx || Y > cy + 600 || Y + T < cy) continue;
				if (m.c[y * m.w + x]) {
					g.fillStyle = '#5b4a86';
					g.fillRect(X, Y, T + 0.5, T + 0.5);
					if (y + 1 < m.h && !m.c[(y + 1) * m.w + x]) { g.fillStyle = '#8d78c4'; g.fillRect(X, Y + T - 18, T + 0.5, 18); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(X + ((x * 13) % 30) + 8, Y + T - 18, 3, 18); }
				} else {
					g.fillStyle = (x + y) % 2 ? '#c8a27a' : '#bf976d';
					g.fillRect(X, Y, T + 0.5, T + 0.5);
					g.fillStyle = 'rgba(80,45,25,.25)';
					g.fillRect(X, Y + T / 2, T, 2);
					if ((x * 7 + y * 11) % 5 === 0) { g.save(); g.translate(X + 46, Y + 28); g.rotate(x + y); box(g, -9, -12, 18, 24, 2, '#fbf6e8', 1.5); g.fillStyle = '#b8ad97'; for (let i = 0; i < 4; i++) g.fillRect(-6, -8 + i * 5, 12, 1.6); g.restore(); }
				}
			}
			for (const q of s.cells) if (!q.got) { const X = mid(q.x), Y = mid(q.y); box(g, X - 8, Y - 13, 16, 27, 4, '#22c55e'); box(g, X - 4, Y - 18, 8, 6, 2, '#e5e7eb', 2.5); }
			for (const q of s.fuses) if (!q.got) { const X = mid(q.x), Y = mid(q.y) + Math.sin(k.t * 3 + q.x) * 3; box(g, X - 17, Y - 8, 34, 16, 7, '#ffe08a'); box(g, X - 20, Y - 9, 9, 18, 3, '#94a3b8'); box(g, X + 11, Y - 9, 9, 18, 3, '#94a3b8'); }
			const bx = mid(s.box.x), by = mid(s.box.y);
			box(g, bx - 20, by - 26, 40, 48, 6, s.got === 3 ? '#22c55e' : '#64748b');
			poly(g, [bx + 3, by - 18, bx - 9, by + 1, bx - 1, by + 1, bx - 4, by + 15, bx + 9, by - 4, bx + 1, by - 4], '#ffd23f', 2.5);
			if (s.lit) s.cats.forEach((c) => kitten(g, c, false));
			g.save();
			g.translate(s.x, s.y);
			g.rotate(s.a);
			const w = Math.sin(s.step) * 7;
			disc(g, w, -9, 7, 5, INK, 0);
			disc(g, -w, 9, 7, 5, INK, 0);
			seg(g, [2, 14, 20, 9], INK, 9);
			seg(g, [2, 14, 20, 9], '#38bdf8', 5);
			box(g, 16, 3, 20, 11, 4, '#fbbf24', 2.5);
			disc(g, 0, 0, 12, 18, '#38bdf8');
			disc(g, 1, 0, 11, 11, '#4a2c1a');
			g.restore();
			if (s.lit < 1) {
				// the dark sheet with a torch-shaped hole
				const q = 0.5, w2 = Math.ceil(W * q), h2 = 300;
				if (!dark) dark = document.createElement('canvas');
				if (dark.width !== w2) { dark.width = w2; dark.height = h2; }
				const d = dark.getContext('2d');
				d.setTransform(1, 0, 0, 1, 0, 0);
				d.globalCompositeOperation = 'source-over';
				d.clearRect(0, 0, w2, h2);
				d.fillStyle = '#07051a';
				d.globalAlpha = 0.955 * (1 - s.lit);
				d.fillRect(0, 0, w2, h2);
				d.globalAlpha = 1;
				d.globalCompositeOperation = 'destination-out';
				d.setTransform(q, 0, 0, q, -cx * q, -cy * q);
				const L = len() * (s.power < 20 && Math.sin(k.t * 23) > 0.75 ? 0.7 : 1);
				let r = d.createRadialGradient(s.x, s.y, 8, s.x, s.y, 74);
				r.addColorStop(0, 'rgba(0,0,0,.85)');
				r.addColorStop(1, 'rgba(0,0,0,0)');
				d.fillStyle = r;
				d.fillRect(s.x - 80, s.y - 80, 160, 160);
				r = d.createRadialGradient(s.x, s.y, 10, s.x, s.y, L);
				r.addColorStop(0, 'rgba(0,0,0,1)');
				r.addColorStop(0.65, 'rgba(0,0,0,.9)');
				r.addColorStop(1, 'rgba(0,0,0,0)');
				d.fillStyle = r;
				d.beginPath();
				d.moveTo(s.x - Math.cos(s.a) * 6, s.y - Math.sin(s.a) * 6);
				for (let i = -14; i <= 14; i++) { const a = s.a + (i / 14) * 0.52, z = ray(s.x, s.y, a, L); d.lineTo(s.x + Math.cos(a) * z, s.y + Math.sin(a) * z); }
				d.fill();
				g.drawImage(dark, cx, cy, W, 600);
				if (s.got === 3) { g.globalAlpha = 0.45 + 0.35 * Math.sin(k.t * 4); disc(g, bx, by, 9, 9, '#4ade80', 0); g.globalAlpha = 1; }
				if (!s.lit) s.cats.forEach((c) => { if (Math.hypot(c.x - s.x, c.y - s.y) < 330) kitten(g, c, true); });
			}
			if (s.inv > 0 && Math.floor(k.t * 9) % 2) { g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(s.x, s.y, 27, 0, TAU); g.stroke(); g.globalAlpha = 1; }
			k.parts.draw(g);
			k.floats.draw(g);
			g.restore();
			const w3 = Math.min(180, W - 60), x3 = (W - w3) / 2;
			box(g, x3 - 5, 572, w3 + 10, 18, 6, 'rgba(240,240,255,.9)', 2.5);
			box(g, x3 + w3 + 5, 577, 6, 8, 2, 'rgba(240,240,255,.9)', 2);
			g.fillStyle = s.power > 35 ? '#22c55e' : s.power > 18 ? '#f59e0b' : '#ef4444';
			g.fillRect(x3 - 1, 576, (w3 + 2) * (s.power / 100), 10);
		},
		save() { return s.n ? { n: s.n, lives: s.lives, saved: s.saved } : null; },
		load(d) { s.lives = d.lives; s.saved = d.saved; enter(d.n); },
	};
}, {
	label: 'راهروهای تاریک از بالا با نور چراغ‌قوه',
	music: { bpm: 76, root: 45, scale: [0, 2, 3, 5, 7, 8, 11], drum: 'D...k...', bassOn: [0], bass: [0, 0, 3, 4, 0, 5, 4, 0], form: [0, 4, 1, 4, 2, 4, 3, 4], wave: 'sine', vol: 0.07, hold: 3, echo: true, lead: [[0, null, null, 2, null, null, 1, null], [4, null, null, 3, null, null, null, null], [2, null, null, 4, null, 5, null, null], [6, null, null, null, 4, null, null, null], [null, null, null, null, null, null, null, null]] },
});
