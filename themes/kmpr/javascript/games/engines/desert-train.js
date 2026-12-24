/**
 * «آخرین قطار کویر» — an original roof runner. The night mail crosses the desert and its last cars are coming loose; Atash, the
 * young guard, runs over the roofs to the engine with the letters. Jump gaps and chimneys, lie flat under signal arms.
 */
import { cine, box, disc, seg, poly, text, TAU, INK, clamp } from './cine-kit.js';
import { fa, rand, pick } from '../lib/util.js';

const ROOF = 392, X = 150, GR = 2300;
const LEGS = [
	{ name: 'غروب', cars: 10, v: 300, sky: ['#ff9966', '#ffd6a0'], sun: '#fff0b8', dune: ['#d98a4e', '#b5683a'] },
	{ name: 'شب', cars: 13, v: 340, sky: ['#141a45', '#4a4389'], sun: '#f2f0dc', dune: ['#3a3b78', '#272a5b'] },
	{ name: 'سپیده', cars: 16, v: 380, sky: ['#7bb8f0', '#ffd9d0'], sun: '#fff', dune: ['#e3a878', '#c6825a'] },
];
const COL = ['#b23a48', '#2a7f86', '#c98a2b', '#5b4b9a', '#3f7d4f'];

export const { achievements, mount, destroy } = cine('desert-train', (k) => {
	let s = null;
	const hud = () => k.api.hud({ level: `${LEGS[s.leg % 3].name}`, levelLabel: 'راه', lives: s.lives, extra: fa(s.mail), extraLabel: 'نامه' });
	const legOf = (i) => { const l = LEGS[i % 3], r = Math.floor(i / 3); return { ...l, v: l.v + r * 45, cars: l.cars + r * 2 }; };
	const lay = (i) => {
		// a leg is one long list of cars; things on a roof keep clear of the edges so that every step is possible
		const l = legOf(i), cars = [];
		let x = -120;
		for (let c = 0; c <= l.cars; c++) {
			const last = c === l.cars, w = last ? 620 : c === 0 ? 900 : rand(560, 820) * (l.v / 320), car = { x, w, col: COL[(c + i) % COL.length], things: [], mail: [], n: c };
			if (c > 0 && !last) {
				const step = l.v * 0.95, room = w - l.v * 1.15, n = Math.max(1, Math.floor(room / step) + 1);
				for (let j = 0; j < n; j++) {
					const px = l.v * 0.62 + (n > 1 ? (room / (n - 1)) * j : room / 2);
					const kind = c === 1 ? ['box', 'arm'][j % 2] : pick(['box', 'arm', 'box', 'arm', 'stack', 'crow']);
					car.things.push({ x: px, kind, hit: false });
					const up = kind === 'box' || kind === 'stack';
					for (let q = -1; q <= 1; q++) car.mail.push({ x: px + q * 34, y: up ? 112 - Math.abs(q) * 16 : 16, got: false });
				}
			}
			cars.push(car);
			x += w + (last ? 0 : clamp(l.v * rand(0.24, 0.34), 70, 150));
		}
		return cars;
	};
	const begin = (i) => {
		Object.assign(s, { leg: i, L: legOf(i), cars: lay(i), x: 0, y: 0, vy: 0, down: 0, ground: true, buf: 0, coy: 0, inv: 1, loose: -900, wait: 0, spin: 0 });
		hud();
		k.tip(i ? `${LEGS[i % 3].name}: ${fa(s.L.cars)} واگن تا لوکوموتیو` : k.touch ? 'بالا بکش: پرش. پایین بکش: دراز بکش' : '↑ یا Space: پرش. ↓: دراز بکش', 4.5);
	};
	const carAt = (x) => s.cars.find((c) => x >= c.x && x <= c.x + c.w);
	const jump = () => { s.buf = 0.13; };
	const duck = (t = 0.62) => { if (s.ground) { s.down = t; k.fx('slide'); } else { s.vy = Math.min(s.vy, -760); s.dive = true; } };
	const hurt = (kind) => {
		if (s.inv > 0) return;
		s.lives--;
		s.by = kind;
		s.clean = false;
		s.inv = 1.6;
		k.fx('hurt');
		k.shake.add(8, 0.3);
		k.burst(X, ROOF - s.y - 40, '#fff', 14);
		hud();
		if (s.lives <= 0) k.end(false, `${fa(s.passed)} واگن را رد کردی و ${fa(s.mail)} نامه رساندی. ${{ arm: 'زیر میله‌های سیگنال زودتر دراز بکش.', crow: 'زیر کلاغ‌ها دراز بکش.', gap: 'نزدیک لبه بپر، نه زودتر.' }[kind] || 'برای دودکش و صندوق کمی زودتر بپر.'}`, { level: s.leg + 1 });
	};
	const arrive = () => {
		s.wait = 99;
		k.score += 600 + s.lives * 150;
		k.fx('good');
		k.unlock(['dusk', 'night', 'dawn'][s.leg % 3]);
		if (s.clean) k.unlock('clean');
		if (s.leg === 2) {
			k.unlock('all');
			return k.end(true, `آتش به لوکوموتیو رسید و همه ${fa(s.mail)} نامه سر وقت پخش شد.`, { level: 3 });
		}
		k.panel(`<h3>به لوکوموتیو رسیدی!</h3><p class="cn__note">${fa(s.mail)} نامه در کیف توست.<br>راه بعدی: <b>${LEGS[(s.leg + 1) % 3].name}</b>، تندتر و درازتر.</p><button type="button" class="cn__go" data-do="n" data-main>ادامه راه</button>`, () => { k.close(); s.clean = true; begin(s.leg + 1); });
	};
	const wheels = (g, x) => { disc(g, x, ROOF + 128, 17, 17, '#3a3f52'); g.save(); g.translate(x, ROOF + 128); g.rotate(s.spin); seg(g, [-11, 0, 11, 0], '#94a3b8', 3); seg(g, [0, -11, 0, 11], '#94a3b8', 3); g.restore(); };
	const drawCar = (g, c, x, last) => {
		if (last) {
			box(g, x, ROOF, 210, 112, 12, '#30384f');
			box(g, x + 26, ROOF + 22, 70, 42, 8, '#ffe39a');
			box(g, x + 200, ROOF + 30, 330, 82, 30, '#c0392b');
			for (let i = 0; i < 3; i++) box(g, x + 250 + i * 86, ROOF + 28, 14, 86, 3, '#f1b24a', 2.5);
			poly(g, [x + 450, ROOF + 32, x + 444, ROOF - 34, x + 492, ROOF - 34, x + 486, ROOF + 32], '#30384f');
			disc(g, x + 532, ROOF + 66, 16, 16, '#fff3b0');
			for (let i = 0; i < 5; i++) { const a = (k.t * 0.8 + i / 5) % 1; g.globalAlpha = 0.5 * (1 - a); disc(g, x + 468 - a * 190, ROOF - 50 - a * 130, 14 + a * 34, 14 + a * 30, '#fff', 0); g.globalAlpha = 1; }
			[60, 150, 270, 370, 470].forEach((w) => wheels(g, x + w));
			return;
		}
		box(g, x, ROOF + 8, c.w, 104, 8, c.col);
		box(g, x - 7, ROOF, c.w + 14, 16, 8, '#e9dcc6');
		for (let i = 0; i < Math.floor((c.w - 50) / 74); i++) box(g, x + 32 + i * 74, ROOF + 32, 42, 34, 6, s.L.name === 'شب' ? '#ffd873' : '#dff3ff', 2.5);
		g.fillStyle = 'rgba(0,0,0,.18)';
		g.fillRect(x + 4, ROOF + 84, c.w - 8, 8);
		[46, 92, c.w - 92, c.w - 46].forEach((w) => wheels(g, x + w));
	};
	const guard = (g) => {
		const low = s.down > 0 && s.ground, run = k.t * 13, a = s.ground ? Math.sin(run) : 0.7;
		if (low) {
			box(g, -34, -21, 52, 18, 9, '#274690');
			disc(g, 26, -15, 12, 12, '#eab98f');
			box(g, 15, -29, 24, 9, 4, '#16213e', 2.5);
			seg(g, [-32, -10, -52, -7], INK, 9);
			box(g, -20, -30, 22, 14, 4, '#c98a2b');
			return;
		}
		seg(g, [0, -28, a * 13, -14, a * 19 - 3, -2], INK, 10);
		seg(g, [0, -28, -a * 13, -14, -a * 19 - 3, -2], INK, 10);
		seg(g, [0, -28, a * 13, -14, a * 19 - 3, -4], '#1f2a4d', 5);
		box(g, -12, -62, 25, 38, 9, '#274690');
		disc(g, 0, -40, 2, 2, '#ffd23f', 0);
		disc(g, 0, -50, 2, 2, '#ffd23f', 0);
		box(g, -24, -56, 16, 22, 4, '#c98a2b');
		seg(g, [3, -56, 14, -44 - a * 6, 24, -48 - a * 8], INK, 8);
		seg(g, [3, -56, 14, -44 - a * 6, 24, -48 - a * 8], '#274690', 4);
		disc(g, 4, -74, 13, 13, '#eab98f');
		disc(g, 10, -75, 1.9, 2.6, INK, 0);
		seg(g, [8, -68, 13, -69], INK, 2);
		box(g, -9, -89, 26, 10, 4, '#16213e', 2.5);
		seg(g, [14, -80, 23, -80], INK, 4);
		seg(g, [-7, -64, -22, -60 + Math.sin(k.t * 16) * 4, -34, -66], '#e24b4b', 6);
	};
	return {
		get s() { return s; }, begin, jump, duck, X, carAt,
		reset() { s = { lives: 3, mail: 0, passed: 0, clean: true }; begin(0); },
		down() { s.swiped = false; },
		move(x, y) {
			if (s.swiped || !k.ptr) return;
			const d = y - k.ptr.sy;
			if (d < -22) { s.swiped = true; jump(); } else if (d > 22) { s.swiped = true; duck(); }
		},
		up(x, y, p) { if (!s.swiped && !p.cancel) jump(); },
		key(c) { if (c === 'up' || c === 'go') jump(); if (c === 'down') duck(); },
		update(dt) {
			const L = s.L, before = carAt(s.x);
			if (s.wait) return;
			s.x += L.v * dt;
			s.spin += L.v * 0.06 * dt;
			s.inv -= dt;
			s.buf -= dt;
			s.down = k.keys.has('down') && s.ground ? Math.max(s.down, 0.1) : s.down - dt;
			k.score += L.v * dt * 0.06;
			const c = carAt(s.x);
			if (c && c !== before && c.n) s.passed++;
			if (s.ground && !c) { s.ground = false; s.coy = 0.09; s.vy = 0; }
			s.coy -= dt;
			if (s.buf > 0 && (s.ground || s.coy > 0)) { s.vy = 800; s.y = Math.max(s.y, 0.1); s.ground = false; s.buf = s.coy = 0; s.down = 0; k.fx('jump'); }
			if (!s.ground) {
				if (s.coy <= 0 || s.vy > 0) { s.vy -= GR * dt; s.y += s.vy * dt; }
				if (s.y <= 0 && s.vy <= 0 && c && s.y > -46) { s.y = 0; s.vy = 0; s.ground = true; k.fx('step'); if (s.dive) { s.dive = false; s.down = 0.45; } }
				if (s.y < -150) {
					// fell between two cars: pulled up on the next one
					s.inv = 0;
					hurt('gap');
					const n = s.cars.find((q) => q.x > s.x - 40) || s.cars[s.cars.length - 1];
					s.x = n.x + 26;
					s.y = 60;
					s.vy = 0;
				}
			}
			if (!c) return;
			const low = s.down > 0 && s.ground;
			for (const t of c.things) {
				const d = c.x + t.x - s.x;
				if (Math.abs(d) > 40 || t.hit) continue;
				const up = t.kind === 'box' ? 38 : t.kind === 'stack' ? 52 : 0;
				if (up ? Math.abs(d) < 24 && s.y < up : Math.abs(d) < 20 && !low && s.y < 150) { t.hit = true; hurt(t.kind); if (k.ended) return; }
			}
			for (const m of c.mail) if (!m.got && Math.abs(c.x + m.x - s.x) < 26 && m.y > s.y - 14 && m.y < s.y + (low ? 34 : 88)) {
				m.got = true;
				s.mail++;
				k.score += 15;
				k.fx('pick');
				if (s.mail === 50) k.unlock('mail50');
				hud();
			}
			if (c.n === L.cars && s.x > c.x + 60) arrive();
		},
		draw(g) {
			let W = k.W;
			const L = s.L, off = s.x;
			const sky = g.createLinearGradient(0, 0, 0, 460);
			sky.addColorStop(0, L.sky[0]);
			sky.addColorStop(1, L.sky[1]);
			g.fillStyle = sky;
			g.fillRect(0, 0, W, 600);
			if (L.name === 'شب') for (let i = 0; i < 40; i++) { g.globalAlpha = 0.4 + 0.4 * Math.sin(k.t * 2 + i); g.fillStyle = '#fff'; g.fillRect((i * 97) % W, (i * 61) % 270, 2.5, 2.5); g.globalAlpha = 1; }
			disc(g, W * 0.76, L.name === 'شب' ? 95 : 175, 44, 44, L.sun, 0);
			for (const [z, y, r] of [[0.08, 390, 0], [0.2, 450, 1]]) for (let i = -1; i < 7; i++) {
				const x = (((i * 260 - off * z) % 1560) + 1560) % 1560 - 260;
				g.fillStyle = L.dune[r];
				g.beginPath();
				g.ellipse(x + 130, y, 210, 74 + ((i * 41 + 99) % 40), 0, Math.PI, 0);
				g.fill();
				g.fillRect(x - 80, y - 1, 420, 180);
			}
			g.fillStyle = L.dune[1];
			g.fillRect(0, 450, W, 150);
			// phones held upright: the train is drawn smaller, so the player sees as far ahead as on a wide screen
			const z = clamp(k.W / 620, 0.56, 1);
			W = k.W / z;
			g.save();
			g.translate(0, ROOF * (1 - z));
			g.scale(z, z);
			g.save();
			k.shake.apply(g);
			const bob = k.calm ? 0 : Math.sin(k.t * 11) * 1.2;
			g.fillStyle = '#4b3a3a';
			g.fillRect(0, ROOF + 145, W, 8);
			for (let i = 0; i * 46 < W + 60; i++) { g.fillStyle = '#6d4c3a'; g.fillRect(i * 46 - (off % 46), ROOF + 153, 26, 8); }
			g.translate(X - off, bob);
			for (const c of s.cars) {
				if (c.x > off + W || c.x + c.w < off - X - 60) continue;
				if (c.n) seg(g, [c.x - 160, ROOF + 104, c.x + 10, ROOF + 104], '#2b2f3f', 9);
				drawCar(g, c, c.x, c.n === L.cars);
				for (const t of c.things) {
					const x = c.x + t.x;
					if (t.kind === 'box') { box(g, x - 22, ROOF - 36, 44, 36, 5, '#c08447'); seg(g, [x - 18, ROOF - 32, x + 18, ROOF - 4], INK, 2.5); seg(g, [x + 18, ROOF - 32, x - 18, ROOF - 4], INK, 2.5); }
					else if (t.kind === 'stack') { box(g, x - 13, ROOF - 48, 26, 48, 4, '#56607a'); box(g, x - 19, ROOF - 56, 38, 12, 5, '#8792ad'); g.globalAlpha = 0.4; disc(g, x - 8, ROOF - 70, 11, 9, '#fff', 0); disc(g, x - 24, ROOF - 82, 14, 11, '#fff', 0); g.globalAlpha = 1; }
					else if (t.kind === 'arm') { seg(g, [x + 32, ROOF + 180, x + 32, ROOF - 120], INK, 13); seg(g, [x + 32, ROOF + 180, x + 32, ROOF - 120], '#8792ad', 7); box(g, x - 26, ROOF - 72, 66, 18, 5, '#f8f1e4'); g.fillStyle = '#e24b4b'; g.fillRect(x - 20, ROOF - 69, 14, 12); g.fillRect(x + 8, ROOF - 69, 14, 12); disc(g, x + 32, ROOF - 124, 9, 9, '#ff5a4d'); }
					else { const f = Math.sin(k.t * 12 + t.x) * 13; disc(g, x, ROOF - 62, 18, 11, '#2d3145'); poly(g, [x - 4, ROOF - 66, x + 14, ROOF - 82 - f, x + 18, ROOF - 62], '#3d425c'); disc(g, x - 17, ROOF - 68, 9, 8, '#2d3145'); poly(g, [x - 25, ROOF - 70, x - 38, ROOF - 65, x - 25, ROOF - 63], '#f5a524', 2); disc(g, x - 19, ROOF - 70, 2, 2, '#fff', 0); }
				}
				for (const m of c.mail) if (!m.got) { const x = c.x + m.x, y = ROOF - m.y - 14 + Math.sin(k.t * 4 + m.x) * 2; box(g, x - 12, y - 8, 24, 17, 3, '#fffdf3', 2.5); seg(g, [x - 10, y - 6, x, y + 2, x + 10, y - 6], '#e24b4b', 2.5); }
			}
			g.restore();
			g.save();
			g.translate(X, ROOF - s.y + bob);
			if (s.inv <= 0 || Math.floor(k.t * 12) % 2) guard(g);
			g.restore();
			k.parts.draw(g);
			g.restore();
			W = k.W;
			// how far to the engine
			const w = Math.min(260, W - 60), end = s.cars[s.cars.length - 1].x, q = clamp(off / end, 0, 1), px = (W - w) / 2;
			box(g, px - 6, 566, w + 12, 14, 7, 'rgba(15,18,32,.6)', 0);
			g.fillStyle = '#ffd23f';
			g.fillRect(px, 570, w * q, 6);
			disc(g, px + w * q, 573, 8, 8, '#fff', 2.5);
			k.floats.draw(g);
		},
		save() { return s.leg ? { leg: s.leg, lives: s.lives, mail: s.mail, passed: s.passed } : null; },
		load(d) { Object.assign(s, { lives: d.lives, mail: d.mail, passed: d.passed, clean: false }); begin(d.leg); },
	};
}, {
	ratio: ['16/10', '1/1'], label: 'سقف قطار از پهلو',
	music: { bpm: 152, root: 45, scale: [0, 2, 3, 5, 7, 9, 10], drum: 'DkttDktt', bassOn: [0, 4], bass: [0, 0, 6, 0, 3, 6, 4, 0], form: [0, 1, 0, 2, 3, 1, 3, 2], wave: 'triangle', vol: 0.085, hold: 1.2, lead: [[0, null, 4, null, 3, 2, null, null], [2, null, 3, 4, null, 6, null, null], [4, 3, null, 2, null, 0, null, null], [7, null, 7, 6, 4, null, 3, null]] },
});
