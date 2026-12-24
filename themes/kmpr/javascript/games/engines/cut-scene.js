/**
 * «کات!» — an original spot-the-mistake game. You are the script supervisor of a small film crew: look at the set, the clapper
 * snaps, and something is no longer as it was. Tap it and call «cut» before the film runs out.
 */
import { cine, box, disc, seg, poly, text, TAU, INK, clamp } from './cine-kit.js';
import { fa, pick, shuffle, rand } from '../lib/util.js';

const ROUNDS = 20;
const C = { red: '#e24b4b', blue: '#3b82f6', green: '#22a866', gold: '#f5b83d', pink: '#f17eb0', violet: '#8b5cf6' };
const cols = Object.keys(C);
/* Every object is drawn around 0,0 in about 100×100. v: variant 0–2, c: colour, tilt, off: missing. */
const OBJ = {
	lamp(g, o) { seg(g, [0, 46, 0, -12], INK, 6); disc(g, 0, 46, 20, 6, '#64748b'); poly(g, [-26, -10, -14, -42, 14, -42, 26, -10], o.v === 1 ? '#6b7280' : C[o.c]); if (o.v !== 1) { g.globalAlpha = 0.25; poly(g, [-26, -10, 26, -10, 48, 40, -48, 40], '#fff3a8', 0); g.globalAlpha = 1; } },
	clock(g, o) { disc(g, 0, 0, 38, 38, C[o.c]); disc(g, 0, 0, 28, 28, '#fffdf3'); const a = [[-0.5, 0.9], [1.6, -1.4], [2.7, 0.2]][o.v]; seg(g, [0, 0, Math.cos(a[0]) * 15, Math.sin(a[0]) * 15], INK, 5); seg(g, [0, 0, Math.cos(a[1]) * 23, Math.sin(a[1]) * 23], INK, 3); },
	picture(g, o) { box(g, -42, -34, 84, 68, 5, '#b5713a', 4); box(g, -32, -24, 64, 48, 2, '#cfeaff', 2.5); if (o.v === 0) { poly(g, [-32, 24, -10, -8, 6, 14, 18, 0, 32, 24], C[o.c], 2.5); disc(g, 18, -12, 7, 7, '#ffd23f', 2); } else if (o.v === 1) { disc(g, 0, 2, 17, 17, C[o.c], 2.5); disc(g, -6, -1, 2.5, 2.5, INK, 0); disc(g, 6, -1, 2.5, 2.5, INK, 0); } else { poly(g, [-22, 8, 22, 8, 14, 20, -14, 20], C[o.c], 2.5); poly(g, [0, 6, 0, -18, 16, 4], '#fff', 2.5); } },
	plant(g, o) { if (o.v === 1) { box(g, -11, -34, 22, 50, 11, '#3fa85f'); seg(g, [-5, -22, -5, 6], '#cdf5d8', 2.5); } else for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { g.save(); g.translate(0, 14); g.rotate(a); disc(g, 0, -30, 8, 27, '#36a35c', 2.5); g.restore(); } if (o.v === 2) for (const [x, y] of [[-20, -26], [2, -40], [22, -24]]) disc(g, x, y, 8, 8, '#ff7aa2', 2.5); poly(g, [-24, 12, 24, 12, 16, 48, -16, 48], C[o.c]); },
	cup(g, o) { if (o.v === 2) { box(g, -13, -36, 26, 76, 8, C[o.c]); box(g, -7, -50, 14, 18, 3, '#b5713a'); return; } g.beginPath(); g.arc(26, 12, 12, 0, TAU); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); box(g, -26, -12, 50, 50, 12, C[o.c]); if (o.v === 0) for (const x of [-10, 6]) seg(g, [x, -20, x + 5, -28, x - 2, -38], '#fff', 4); },
	cat(g, o) { const c = o.c; disc(g, 0, 22, 27, 23, C[c]); if (o.v === 1) { disc(g, -2, 34, 38, 14, C[c]); disc(g, -30, 24, 15, 13, C[c]); seg(g, [-38, 24, -32, 25], INK, 3); seg(g, [-28, 25, -22, 24], INK, 3); return; } seg(g, [24, 32, 42, 20, 38, 0], INK, 11); seg(g, [24, 32, 42, 20, 38, 0], C[c], 6); poly(g, [-20, -20, -17, -44, -3, -28], C[c]); poly(g, [20, -20, 17, -44, 3, -28], C[c]); disc(g, 0, -12, 23, 20, C[c]); disc(g, -8, -13, 3.4, 4.6, INK, 0); disc(g, 8, -13, 3.4, 4.6, INK, 0); seg(g, [-4, -3, 0, -1, 4, -3], INK, 2.5); if (o.v === 2) { poly(g, [-14, 6, 0, 12, -14, 19], '#fff', 2.5); poly(g, [14, 6, 0, 12, 14, 19], '#fff', 2.5); } },
	window(g, o) { box(g, -44, -46, 88, 92, 6, '#efe3cf', 4); box(g, -34, -36, 68, 72, 2, ['#8fd3ff', '#1b2559', '#ffb27a'][o.v], 3); if (o.v === 0) disc(g, 12, -14, 10, 10, '#ffe066', 2); if (o.v === 1) { disc(g, 12, -14, 10, 10, '#f5f1d6', 2); disc(g, -16, 6, 2, 2, '#fff', 0); disc(g, -4, -22, 2, 2, '#fff', 0); } seg(g, [0, -36, 0, 36], INK, 4); poly(g, [-44, -46, -20, -46, -32, 40, -44, 40], C[o.c], 3); poly(g, [44, -46, 20, -46, 32, 40, 44, 40], C[o.c], 3); },
	radio(g, o) { box(g, -42, -20, 84, 56, 10, C[o.c]); disc(g, -18, 8, 16, 16, '#2b2b33'); box(g, 6, -8, 28, 12, 3, '#ffe9b0', 2.5); disc(g, 12, 20, 5, 5, '#fff', 2); disc(g, 28, 20, 5, 5, '#fff', 2); if (o.v !== 1) seg(g, o.v ? [24, -20, 42, -48] : [-24, -20, -42, -48], INK, 4); },
	books(g, o) { const n = [3, 2, 4][o.v]; for (let i = 0; i < n; i++) box(g, -34 + (i % 2) * 7, 28 - i * 17, 62, 17, 3, i === n - 1 ? C[o.c] : ['#475569', '#d8c3a5', '#7a4a6a'][i % 3]); },
	hat(g, o) { seg(g, [0, 48, 0, -30], INK, 8); seg(g, [-18, 48, 18, 48], INK, 7); if (o.v === 1) { seg(g, [0, -26, 22, -10, 20, 24], INK, 13); seg(g, [0, -26, 22, -10, 20, 24], C[o.c], 7); return; } disc(g, 0, -26, 35, 8, C[o.c]); box(g, -20, -52, 40, 27, o.v ? 16 : 6, C[o.c]); },
};
const SETS = [
	{ name: 'کافه', wall: '#f2d3a5', wall2: '#e6bd84', floor: '#9a5f43', line: '#7d4a33' }, { name: 'اتاق مادربزرگ', wall: '#bfe0d3', wall2: '#a5cfbf', floor: '#b5784f', line: '#96603d' },
	{ name: 'دفتر روزنامه', wall: '#c9cdea', wall2: '#b3b8dd', floor: '#6d6a86', line: '#58556f' }, { name: 'پشت صحنه تئاتر', wall: '#e7b1b1', wall2: '#d99696', floor: '#7b4a5b', line: '#643949' },
];

export const { achievements, mount, destroy } = cine('cut-scene', (k) => {
	let s = null;
	const hud = () => k.api.hud({ level: `${fa(Math.min(s.n + 1, ROUNDS))} از ${fa(ROUNDS)}`, levelLabel: 'برداشت', lives: s.lives, extra: s.combo > 1 ? `×${fa(s.combo)}` : '—', extraLabel: 'پشت‌سرهم' });
	const count = (n) => Math.min(4 + Math.floor(n / 2.5), 9);
	const take = (n) => {
		const kinds = shuffle(Object.keys(OBJ)), onWall = kinds.filter((x) => ['clock', 'picture', 'window'].includes(x)), low = kinds.filter((x) => !onWall.includes(x));
		const all = count(n), w = Math.min(onWall.length, Math.max(1, Math.round(all / 3))), list = [...onWall.slice(0, w), ...low.slice(0, all - w)];
		s.items = list.map((kind, i) => ({ kind, i, v: Math.floor(rand(0, 3)), c: pick(cols), tilt: 0, off: false, wall: i < w }));
		s.slots = [...shuffle([0, 1, 2]).slice(0, w), ...shuffle([0, 1, 2, 3, 4, 5]).slice(0, all - w)];
		s.set = SETS[n % SETS.length];
		s.n = n;
		s.mode = 'look';
		s.t = Math.max(2.4, 4.6 - n * 0.06) + all * 0.16;
		s.full = Math.max(4.2, 9.5 - n * 0.26);
		s.bad = null;
		s.shut = 0;
		s.miss = 0;
		s.pop = null;
		hud();
		if (!n) k.tip('خوب به صحنه نگاه کن؛ بعد از تخته یک چیز عوض می‌شود', 4.5);
	};
	const spoil = () => {
		const o = pick(s.items), ways = ['gone', 'colour', 'variant', ...(o.kind !== 'cat' ? ['tilt'] : [])], first = s.n < 3 ? ['gone', 'colour'] : ways, w = pick(first);
		s.bad = o;
		s.way = w;
		o.was = { ...o };
		if (w === 'gone') o.off = true;
		if (w === 'colour') { const near = { red: ['blue', 'green'], blue: ['red', 'gold'], green: ['violet', 'red'], gold: ['blue', 'violet'], pink: ['green', 'blue'], violet: ['gold', 'green'] }; o.c = pick(near[o.c]); }
		if (w === 'variant') o.v = (o.v + 1 + Math.floor(rand(0, 2))) % 3;
		if (w === 'tilt') o.tilt = pick([-1, 1]) * (o.wall ? 0.32 : 0.45);
		if (o.kind === 'lamp' && w === 'colour' && o.v === 1) o.v = 0;
		if (o.kind === 'lamp' && w === 'variant' && (o.v === 1) === (o.was.v === 1)) o.v = o.was.v === 1 ? 0 : 1;
	};
	const place = (o) => {
		const W = k.W, span = Math.min(W - 40, 860), x0 = (W - span) / 2, slot = s.slots[o.i], z = W < 560 ? 0.96 : 1.24;
		if (o.wall) return { x: x0 + span * (0.18 + slot * 0.32), y: 178, z: z * 0.95 };
		return { x: x0 + span * (0.18 + (slot % 3) * 0.32) + (slot > 2 ? span * 0.02 : -span * 0.02), y: slot > 2 ? 470 : 322, z };
	};
	const guess = (x, y) => {
		if (s.mode !== 'roll') return;
		let best = null, bd = 66;
		for (const o of s.items) { const p = place(o), d = Math.hypot(p.x - x, p.y - y); if (d < bd * p.z) { bd = d / p.z; best = o; } }
		if (!best) return;
		if (best === s.bad) {
			s.combo++;
			s.found++;
			const pts = Math.round((100 + 120 * (s.t / s.full) + s.n * 8) * (1 + Math.min(s.combo - 1, 8) * 0.1)), p = place(best);
			k.score += pts;
			k.fx('good');
			k.float(p.x, p.y - 60, `+${fa(pts)}`, '#fff', 26);
			k.burst(p.x, p.y, '#ffd23f', 18);
			k.unlock('first');
			if (s.full - s.t < 1.2) k.unlock('eagle');
			if (s.combo === 5) k.unlock('five');
			if (s.combo === 10) k.unlock('ten');
			s.pop = 'کات! گرفتی';
			after(1.35, true);
		} else {
			s.miss++;
			s.combo = 0;
			s.t = Math.max(0.2, s.t - 1.6);
			k.fx('bad');
			k.shake.add(5, 0.2);
			const p = place(best);
			k.float(p.x, p.y - 50, 'این درست است', '#fff', 20);
			hud();
		}
	};
	const after = (t, ok) => { s.mode = 'after'; s.t = t; s.ok = ok; hud(); };
	const fail = () => {
		s.lives--;
		s.combo = 0;
		s.perfect = false;
		k.fx('bad');
		s.pop = { gone: 'این اینجا بود!', colour: 'رنگش عوض شده بود', variant: 'خودش عوض شده بود', tilt: 'کج شده بود' }[s.way];
		after(1.9, false);
	};
	return {
		get s() { return s; }, take, place, guess, spoil,
		reset(idle) { s = { lives: 3, combo: 0, found: 0, perfect: true, cx: 0, cy: 0, kb: false }; take(0); if (idle) s.idle = true; },
		down(x, y) { s.kb = false; guess(x, y); },
		key(c) {
			// keyboard: jump from object to object
			if (s.mode !== 'roll') return;
			const cur = place(s.items[s.cur || 0] || s.items[0]);
			if (c === 'go') { s.kb = true; return guess(cur.x, cur.y); }
			const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[c];
			if (!d) return;
			s.kb = true;
			const n = s.items.map((o) => ({ o, p: place(o) })).map(({ o, p }) => ({ o, a: (p.x - cur.x) * d[0] + (p.y - cur.y) * d[1], b: Math.abs((p.x - cur.x) * d[1]) + Math.abs((p.y - cur.y) * d[0]) })).filter((q) => q.a > 12).sort((a, b) => a.a + a.b * 1.6 - b.a - b.b * 1.6)[0];
			if (n) { s.cur = n.o.i; k.fx('click'); }
		},
		update(dt) {
			const was = s.t;
			s.t -= dt;
			if (s.mode === 'look' && s.t <= 0) { s.mode = 'clap'; s.t = 0.85; k.fx('clap'); s.swap = false; } else if (s.mode === 'clap') {
				if (!s.swap && s.t < 0.42) { s.swap = true; spoil(); s.cur = 0; }
				if (s.t <= 0) { s.mode = 'roll'; s.t = s.full; if (!s.n) k.tip('چه چیزی فرق کرده؟ روی آن بزن', 3.5); }
			} else if (s.mode === 'roll') {
				if (Math.ceil(was) !== Math.ceil(s.t) && s.t < 3) k.fx('tick');
				if (s.t <= 0) fail();
			} else if (s.mode === 'after' && s.t <= 0) {
				if (s.lives <= 0) return k.end(false, `${fa(s.found)} اشتباه صحنه را پیدا کردی. اول رنگ‌ها را حفظ کن، بعد جای چیزها را.`, { level: s.n + 1 });
				if (s.n + 1 >= ROUNDS) {
					k.unlock('wrap');
					if (s.perfect) k.unlock('perfect');
					k.score += s.lives * 300;
					return k.end(true, `فیلم تمام شد! ${fa(s.found)} اشتباه را پیدا کردی و هیچ‌کدام به پرده نرسید.`, { level: ROUNDS });
				}
				take(s.n + 1);
			}
		},
		draw(g) {
			const W = k.W, S = s.set;
			g.fillStyle = S.wall;
			g.fillRect(0, 0, W, 392);
			for (let x = 0; x < W; x += 74) { g.fillStyle = S.wall2; g.fillRect(x, 0, 37, 380); }
			g.fillStyle = S.floor;
			g.fillRect(0, 380, W, 220);
			for (let i = 1; i < 5; i++) seg(g, [0, 380 + i * 46, W, 380 + i * 46], S.line, 3);
			g.fillStyle = '#fff8ea';
			g.fillRect(0, 370, W, 12);
			seg(g, [0, 383, W, 383], INK, 3);
			g.save();
			k.shake.apply(g);
			// the table behind the front row
			const span = Math.min(W - 40, 860), tz = W < 560 ? 0.96 : 1.24, ty = 322 + 48 * tz;
			box(g, (W - span) / 2 - 2, ty, span + 4, 18, 7, '#c98a52', 4);
			for (const x of [0.06, 0.94]) box(g, (W - span) / 2 + span * x - 9, ty + 18, 18, 520 - ty, 4, '#a86d3c', 4);
			for (const o of s.items) {
				const p = place(o), reveal = s.mode === 'after' && o === s.bad;
				if (o.off && !reveal) continue;
				g.save();
				g.translate(p.x, p.y);
				g.scale(p.z, p.z);
				g.lineJoin = 'round';
				if (o.off) g.globalAlpha = 0.55 + 0.3 * Math.sin(k.t * 9);
				else if (!o.wall) disc(g, 0, 49, 30, 6, 'rgba(0,0,0,.2)', 0);
				g.rotate(o.tilt);
				OBJ[o.kind](g, o);
				g.restore();
				if (reveal || (s.mode === 'roll' && s.kb && s.cur === o.i)) { g.strokeStyle = reveal ? (s.ok ? '#16a34a' : '#e11d48') : '#fff'; g.lineWidth = 6; g.beginPath(); g.ellipse(p.x, p.y, 62 * p.z, 62 * p.z, 0, 0, TAU); g.stroke(); }
			}
			if (s.mode === 'roll' && s.kb && s.items[s.cur] && s.items[s.cur].off) { const p = place(s.items[s.cur]); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.ellipse(p.x, p.y, 62 * p.z, 62 * p.z, 0, 0, TAU); g.stroke(); }
			g.restore();
			// viewfinder
			const m = 14, q = 34;
			for (const [x, y, a, b] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, 600 - m, 1, -1], [W - m, 600 - m, -1, -1]]) { seg(g, [x + a * q, y, x, y, x, y + b * q], INK, 8); seg(g, [x + a * q, y, x, y, x, y + b * q], '#fff', 4); }
			const w = Math.min(290, W - 120), x0 = (W - w) / 2, roll = s.mode === 'roll';
			if (!s.idle) {
				box(g, x0 - 7, 548, w + 14, 30, 13, 'rgba(18,16,28,.88)', 0);
				if (roll) {
					g.fillStyle = s.t < 2.5 ? '#ff4d5e' : '#ffd23f';
					g.fillRect(x0 + 24, 558, (w - 28) * clamp(s.t / s.full, 0, 1), 10);
					if (Math.floor(k.t * 2) % 2) disc(g, x0 + 9, 563, 7, 7, '#ff3344', 0);
				} else text(g, s.mode === 'look' ? `به خاطر بسپار: ${fa(Math.max(1, Math.ceil(s.t)))}` : s.pop || '…', W / 2, 564, 17);
			}
			if (s.mode === 'clap') {
				const a = s.t > 0.42 ? clamp((0.85 - s.t) / 0.18, 0, 1) : clamp(s.t / 0.24, 0, 1);
				g.fillStyle = '#17131f';
				g.fillRect(0, 0, W, 300 * a);
				g.fillRect(0, 600 - 300 * a, W, 300 * a + 1);
				if (a > 0.9) { const z = 96; box(g, W / 2 - z, 250, z * 2, 110, 10, '#f8fafc', 4); text(g, `برداشت ${fa(s.n + 1)}`, W / 2, 310, 28, INK); g.save(); g.translate(W / 2 - z, 248); g.rotate(-0.5 * clamp((s.t - 0.5) / 0.2, 0, 1)); box(g, 0, -26, z * 2, 26, 5, '#1f2937', 4); for (let i = 0; i < 4; i++) poly(g, [16 + i * 46, -24, 38 + i * 46, -24, 26 + i * 46, -2, 4 + i * 46, -2], '#fff', 0); g.restore(); }
			}
			k.parts.draw(g);
			k.floats.draw(g);
		},
		save() { return s.n > 1 ? { n: s.n, lives: s.lives, combo: s.combo, found: s.found, perfect: s.perfect } : null; },
		load(d) { Object.assign(s, d, { idle: false }); take(d.n); },
	};
}, {
	ratio: ['16/10', '3/4'], label: 'صحنه فیلم‌برداری؛ یک چیز عوض می‌شود',
	music: { bpm: 112, root: 53, scale: [0, 2, 4, 5, 7, 9, 11], drum: 'D.t.kDt.', bassOn: [0, 3, 5], bass: [0, 5, 3, 4], form: [0, 1, 2, 3, 0, 2, 1, 3], wave: 'triangle', vol: 0.075, hold: 1.1, lead: [[4, null, 2, null, 4, 5, null, null], [7, null, 5, null, 4, null, 2, null], [3, null, 5, null, 3, 2, null, null], [1, null, 4, null, 6, null, null, null]] },
});
