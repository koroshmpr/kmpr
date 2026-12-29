/**
 * «گشنه‌سواران» — the picture. Two canvases: the evening (`back`, painted once per place) and everything that moves. All that flies,
 * falls or is written has been painted ahead into small canvases (art.js, hunters.js) and is only copied here. When a device cannot
 * keep up, the moving canvas gets fewer pixels (`Q`), never fewer frames.
 * The rules (points, hearts, whose turn) live outside: run.js for one player, versus.js for two.
 */
import { VH, make, put } from './rules.js';
import { INK, bits, line, path, sprite, word, outline } from './art.js';
import { back, front } from './places.js';
import { hunter, HUNTERS, aimAt, muzzle, forget as forgetHunters } from './hunters.js';
import { ARMS, held } from './arms.js';
import { createLoop } from '../../lib/canvas.js';
import { FONT, clamp, h } from '../../lib/util.js';

const TAU = Math.PI * 2, Q = [2, 1.5, 1.2, 1], QKEY = 'kmpr_sky_q';
const easeOut = (k) => 1 - (1 - k) ** 3, RAY = ['#2fd0ff', '#ff4a72'];

export function createScene(stage, api, on) {
	const calm = api.reducedMotion;
	const el = h('<div class="sk"><canvas class="sk__back"></canvas><canvas class="sk__play" role="img" aria-label="آسمان غروب با دو کابوی گرسنه"></canvas></div>');
	stage.appendChild(el);
	const B = el.children[0], C = el.children[1], bg = B.getContext('2d', { alpha: false }), g = C.getContext('2d');
	const v = { W: 960, k: 1, w: 0, h: 0, u: 1, base: 440, z: 0.72, ts: 1 };
	let place = '', q = 0, S = 1, strip = null, mistPic = null, seen = 0, slow = 0, ready = false, now = 0, mist = 0, freeze = 0, bump = 0, flash = 0;
	try { q = clamp(+localStorage.getItem(QKEY) || 0, 0, 3); } catch (e) { /* starts sharp */ }
	const things = [], loot = [], parts = [], words = [], stars = [], shots = [], doomed = [], later = [];
	let due = 0, now1 = null; // the shot of this very moment: how long it flies, and itself
	const aim = { x: -99, y: -99, on: false };
	const R = [0, 1].map((i) => ({ i, a: -0.55, to: -0.55, pull: 1, kick: 0, cock: -1, two: 0, hold: 0, eye: null, belly: 0, mood: 0, moodT: 0, hop: 0, x: 60, dir: i ? -1 : 1, off: false, arm: 'sling' }));

	/* ---------- size ---------- */
	const dpr = () => Math.min(window.devicePixelRatio || 1, Q[q]);
	const fitPlay = () => {
		const d = dpr();
		C.width = Math.round(v.w * d); C.height = Math.round(v.h * d);
		S = v.k * d;
		// the ground is painted once too, in the pixels of this canvas
		strip = document.createElement('canvas');
		const top = v.base - 74;
		strip.width = C.width; strip.height = Math.max(1, C.height - Math.floor(top * S)); strip.y = Math.floor(top * S);
		const f = strip.getContext('2d'); f.setTransform(S, 0, 0, S, 0, -strip.y);
		front(f, v.W, place || 'lake', v.base);
		mistPic = null;
	};
	const fit = () => {
		const w = stage.clientWidth, hh = stage.clientHeight;
		if (!w || !hh) return;
		Object.assign(v, { w, h: hh, k: hh / VH, W: (w / hh) * VH });
		v.u = 1 / v.k;
		const low = hh < 470; // a phone on its side
		v.base = VH - (low ? 82 : 100);
		v.z = clamp(v.W / 900, 0.6, 0.76) * (low ? 0.9 : 1);
		v.ts = clamp(26 / (30 * v.k), 1, 1.28) * (v.W < 360 ? 0.84 : v.W < 520 ? 0.96 : 1.1); // never smaller than a fingertip
		R[0].x = 62 * v.z + 12; R[1].x = v.W - 62 * v.z - 12;
		const d = Math.min(window.devicePixelRatio || 1, 2);
		B.width = Math.round(w * d); B.height = Math.round(hh * d);
		if (place) paintBack();
		fitPlay();
		forgetHunters();
		if (ready) draw();
		on.size && on.size(v);
	};
	const paintBack = () => { bg.setTransform(B.height / VH, 0, 0, B.height / VH, 0, 0); back(bg, v.W, place, v.base); };
	const ro = new ResizeObserver(fit);

	/* ---------- small pictures ---------- */
	const pics = new Map();
	const pic = (key, w, hh, fn, ink = 0) => {
		const id = `${key}|${S.toFixed(2)}`;
		let p = pics.get(id);
		if (!p) {
			if (pics.size > 60) pics.clear();
			const c = document.createElement('canvas'), x = c.getContext('2d');
			c.width = Math.ceil(w * S); c.height = Math.ceil(hh * S); x.scale(S, S); x.translate(w / 2, hh / 2); fn(x);
			if (ink) outline(c, ink * S);
			pics.set(id, (p = { c, w, h: hh }));
		}
		return p;
	};
	const at = (x, y, rot = 0, k = 1, fx = 1) => { const c = Math.cos(rot) * k * S, s = Math.sin(rot) * k * S; g.setTransform(c * fx, s * fx, -s, c, x * S, y * S); };
	const stamp = (p) => g.drawImage(p.c, -p.w / 2, -p.h / 2, p.w, p.h);
	const FORK = (x) => { const d = 'M-14 0H10M22 -5H14Q9 -5 9 0Q9 5 14 5H22M9 0H22'; line(x, INK, 4.6, d); line(x, '#eef3fc', 2, d); };
	const ARROW = (x) => { const d = 'M-30 0H10M24 -5H16Q10 -5 10 0Q10 5 16 5H24M10 0H25'; line(x, INK, 4.6, d); line(x, '#eef3fc', 2, d); line(x, '#ff4d61', 3, 'M-32 -5L-24 0L-32 5'); };
	const CORK = (x) => { path(x, '#e8b878', 'M-6 -5H6Q8 0 6 5H-6Z'); };
	const SKEWER = (x) => { line(x, INK, 4.6, 'M-30 0H28'); line(x, '#eef3fc', 2, 'M-30 0H28'); for (const [a, c] of [[-14, '#c9543f'], [-4, '#ffb03b'], [6, '#5fbf5a'], [15, '#c9543f']]) { x.fillStyle = INK; x.beginPath(); x.arc(a, 0, 6.4, 0, TAU); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(a, 0, 4.6, 0, TAU); x.fill(); } };
	const FLASH = (x) => { for (const [c, r] of [[INK, 1.12], ['#ffb03b', 1], ['#fffbe0', 0.6]]) path(x, c, [[0, -7], [16, -22], [15, -9], [40, -11], [28, -3], [58, 0], [28, 3], [40, 11], [15, 9], [16, 22], [0, 7]].map(([a, b], i) => `${i ? 'L' : 'M'}${(a * r).toFixed(1)} ${(b * r).toFixed(1)}`).join('') + 'Z'); };
	const PEA = (x) => { for (const [c, r] of [[INK, 4.6], ['#ffd45a', 3.2]]) { x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); } };
	const CORN = (x) => { path(x, INK, 'M-10 -5H3Q12 -4 12 0Q12 4 3 5H-10Z'); path(x, '#ffd45a', 'M-8 -3.200H3Q9 -2.500 9 0Q9 2.500 3 3.200H-8Z'); };
	const SHELL = (i) => (x) => { path(x, INK, 'M-10 -5.500H10V5.500H-10Z'); path(x, i ? '#ffd98a' : '#ff4a5e', 'M-8 -3.500H8V3.500H-8Z'); path(x, '#c98a3a', 'M-8 -3.500H-3V3.500H-8Z'); };
	const SCOPE = (x) => { for (const [c, w] of [[INK, 5], ['#ffe27a', 2.2]]) line(x, c, w, 'M-30 0a30 30 0 1 0 60 0a30 30 0 1 0 -60 0M-38 0H-12M12 0H38M0 -38V-12M0 12V38'); };
	const FLY = { sling: ['fork', 50, 24, FORK], bow: ['arrow', 66, 24, ARROW], cork: ['cork', 20, 16, CORK], snipe: ['skewer', 68, 20, SKEWER], double: ['pea', 12, 12, PEA], winch: ['corn', 28, 14, CORN] };
	const STAR = (x) => { for (const [c, r] of [[INK, 38], ['#ffb03b', 34], ['#fff4c8', 23]]) { let d = ''; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, k = i % 2 ? r * 0.52 : r * (0.82 + ((i * 7) % 5) * 0.06); d += `${i ? 'L' : 'M'}${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`; } path(x, c, `${d}Z`); } };
	const PUFF = (x) => { path(x, '#fff7ea', 'M-9 4a7 7 0 0 1 2 -12a8 8 0 0 1 14 0a7 7 0 0 1 2 12a8 8 0 0 1 -9 4a8 8 0 0 1 -9 -4Z'); };
	const makeMist = () => {
		mistPic = document.createElement('canvas'); mistPic.width = Math.ceil(v.W * 1.5 * S * 0.5); mistPic.height = Math.ceil(300 * S * 0.5);
		const x = mistPic.getContext('2d'), n = 34; x.scale(S * 0.5, S * 0.25);
		for (let i = 0; i < n; i++) { const cx = v.W * 1.5 * (((i * 7) % n) / n), cy = 300 + Math.sin(i * 2.4) * 190, r = 90 + ((i * 37) % 70), m = x.createRadialGradient(cx, cy, 6, cx, cy, r); m.addColorStop(0, 'rgba(206,164,190,.62)'); m.addColorStop(0.6, 'rgba(196,150,182,.34)'); m.addColorStop(1, 'rgba(190,140,180,0)'); x.fillStyle = m; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
	};

	/* ---------- things ---------- */
	const reach = (e) => e.T.r * v.ts * (e.mini ? 0.68 : 1) * (e.T.move === 'boss' ? clamp(v.W / 420, 0.68, 1) : 1); // its radius on this screen
	const size = (e) => reach(e) / 30;
	const px = (k) => Math.min(3.2, Math.max(0.5, Math.round(k * S * 5) / 5));
	const spawn = (ev, seed, k, a = 0) => { const e = make(ev, seed, k); e.a = a; put(e, a, v.base); things.push(e); if (e.T.move === 'boss' && on.boss) on.boss(e); return e; };
	/** What the fork at x, y meets: a list, the nearest first. */
	const under = (x, y, more = 0) => things.filter((e) => { e.d = Math.hypot(e.x * v.W - x, e.y - y) / (reach(e) + 7 + more); return e.d < 1 && e.y < v.base + 8; }).sort((a, b) => a.d - b.d);
	const mouth = (i) => [R[i].x + R[i].dir * 7 * v.z, VH - 12 - (HUNTERS[i].h - 66) * v.z];
	/** The barrel turns to x, y; and where its end is at this moment. */
	const look = (i, x, y) => { R[i].to = aimAt(i, R[i].arm, ((x - R[i].x) * R[i].dir) / v.z, (y - VH + 12) / v.z); };
	const tip = (i, x, y) => { const [a, b] = muzzle(i, R[i].arm, R[i].a), sx = R[i].x + R[i].dir * HUNTERS[i].arm[0] * v.z, sy = VH - 12 + HUNTERS[i].arm[1] * v.z, X = R[i].x + R[i].dir * a * v.z, Y = VH - 12 + b * v.z, k = Math.min(1, (0.8 * Math.hypot(x - sx, y - sy)) / Math.hypot(X - sx, Y - sy)); return [sx + (X - sx) * k, sy + (Y - sy) * k]; };
	/** Between two shots each of them keeps the barrel on something: under the mouse, or what flies on that side (in a match: what is theirs). */
	const track = (r, dt) => {
		if ((r.hold -= dt) > 0 || r.off) return;
		const seat = on.seat ? on.seat() : -1;
		if (aim.on && !api.touch && (seat < 0 ? aim.x < v.W / 2 === !r.i : seat === r.i)) return look(r.i, aim.x, aim.y);
		const fits = (e) => !e.T.friend && e.y > 0 && (seat < 0 ? (e.x < 0.5) === !r.i : e.side === r.i || e.side === 2);
		if (!r.eye || !things.includes(r.eye) || !fits(r.eye)) r.eye = things.find(fits) || null;
		if (r.eye) look(r.i, r.eye.x * v.W, r.eye.y);
	};
	const piece = (x, y, c, k = 1, way = 0) => { if (parts.length > (calm ? 24 : 110)) return; const a = Math.random() * TAU, p = (60 + Math.random() * 170) * k; parts.push({ x, y, vx: Math.cos(a) * p + way, vy: Math.sin(a) * p - 70, t: 0, life: 0.5 + Math.random() * 0.45, c, r: 2.4 + Math.random() * 3.4, a, w: (Math.random() - 0.5) * 14 }); };
	const puff = (x, y, n = 3) => { for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 30, t: 0, life: 0.45, puff: true, r: 0.7 + Math.random() * 0.7, a: Math.random() * 6 }); };

	const say = (x, y, text, color = '#fff4d0', big = 1) => { if (words.length > 14) words.shift(); const s = clamp(20 * v.u, 17, 30) * big; if (/^[+−]/.test(text)) text = `\u2066${text}\u2069`; words.push({ x: clamp(x, 60, v.W - 60), y: clamp(y, 40, v.base), text, color, s, t: -due }); };
	const mood = (i, m, sec = 0.9) => { R[i].mood = m; R[i].moodT = sec; };
	/** Done when the shot of this moment arrives (at once when nothing is on its way). */
	const after = (fn) => { if (due) later.push({ t: due, fn }); else fn(); };
	const release = (p) => { const r = R[p.i]; look(p.i, p.x1, p.y1); r.a = r.to; [p.x0, p.y0] = tip(p.i, p.x1, p.y1); p.T = clamp(Math.hypot(p.x1 - p.x0, p.y1 - p.y0) / ARMS[p.arm].speed, 0.02, 0.15); due = p.T; };
	/** The rider lets go. Everything else of the shot is up to the rules: what they burst or crack now is what it flies to. */
	const shoot = (i, x, y) => {
		const r = R[i], p = { i, x0: 0, y0: 0, x1: x, y1: y, t: 0, T: 0.1, arm: r.arm, as: held(r.arm, i), es: [] }, gun = r.arm === 'snipe' || r.arm === 'west';
		release(p); shots.push(p); now1 = p;
		r.pull = 0; r.kick = calm ? 0 : ARMS[r.arm].kick; r.hold = 0.32; r.flash = gun ? 0.09 : r.arm === 'cork' ? 0.06 : 0;
		if (r.arm === 'west') { if (i) r.cock = 0; else if (++r.two > 1) { r.two = 0; r.cock = 0; } else r.cock = -1; }
		if (gun || r.arm === 'cork') for (let n = 0; n < (gun ? 4 : 2); n++) parts.push({ x: p.x0, y: p.y0, vx: (x - p.x0) * 0.16 + (Math.random() - 0.5) * 40, vy: (y - p.y0) * 0.16 - 14 - Math.random() * 22, t: 0, life: 0.4 + Math.random() * 0.2, puff: true, r: 0.45 + Math.random() * 0.5, a: Math.random() * 6 });
		if (gun) bump = Math.max(bump, r.arm === 'snipe' ? 0.16 : 0.1);
		queueMicrotask(() => { due = 0; now1 = null; });
	};
	/** Reloading, each in his own way: Joe after every shot, Billy after two. → 0..1 for the picture */
	const cocked = (r) => { const t = r.cock; if (t < 0) return 0; if (r.i) { const k = clamp((t - 0.1) / 0.36, 0, 1); return k < 1 ? k * k * (3 - 2 * k) : 0; } return clamp((t - 0.16) / 0.1, 0, 1) - clamp((t - 0.52) / 0.09, 0, 1); };
	const cocking = (r, dt) => {
		const was = r.cock, out = r.i ? 0.2 : 0.27; r.cock += dt;
		if (was < out && r.cock >= out) {
			const w = Math.cos(r.a) * r.dir, u = Math.sin(r.a), [sx, sy] = [r.x + r.dir * HUNTERS[r.i].arm[0] * v.z + w * 58 * v.z, VH - 12 + HUNTERS[r.i].arm[1] * v.z + u * 58 * v.z];
			for (let n = 0; n < (r.i ? 1 : 2); n++) parts.push({ x: sx, y: sy, vx: -r.dir * (30 + n * 55 + Math.random() * 40) * (r.i ? -1.4 : 1), vy: -230 - Math.random() * 70 - n * 30, t: 0, life: 1.05, shell: r.i + 1, a: Math.random() * 6, w: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 9) });
			if (!r.i) for (let n = 0; n < 2; n++) parts.push({ x: sx, y: sy, vx: (Math.random() - 0.5) * 30, vy: -26, t: 0, life: 0.45, puff: true, r: 0.5, a: n });
			api.sfx(r.i ? 'shell' : 'shells');
		}
		if (r.cock > 0.62) r.cock = -1;
	};
	/** The first thing that is hit is where the barrel really looks. */
	const meets = (e) => { const p = now1; if (!p || p.es.includes(e)) return; p.es.push(e); if (p.es.length === 1) { p.x1 = e.x * v.W; p.y1 = e.y; release(p); } };
	const crack = (e) => { meets(e); after(() => { e.hurt = 0.3; stars.push({ x: e.x * v.W, y: e.y, t: 0, k: 0.6 }); for (const c of bits(e.T.art || e.kind, e.side)) piece(e.x * v.W, e.y, c, 0.8); }); };
	/** Down it comes: a star, a puff, its food flies into the mouth of the rider. */
	const burst = (e, who, bite = true) => {
		meets(e);
		const i = things.indexOf(e);
		if (i >= 0) things.splice(i, 1); // for the rules it is gone now, for the eye when the shot is there
		if (!due) return boom(e, who, bite);
		doomed.push(e); later.push({ t: due, fn() { doomed.splice(doomed.indexOf(e), 1); boom(e, who, bite); } });
	};
	const boom = (e, who, bite) => {
		const x = e.x * v.W, y = e.y, boss = e.T.move === 'boss';
		stars.push({ x, y, t: 0, k: boss ? 2.6 : e.mini ? 0.8 : 1.1 });
		puff(x, y, boss ? 12 : 3);
		const cs = bits(e.T.art || e.kind, e.side); for (let n = 0; n < (boss ? 40 : calm ? 4 : 10); n++) piece(x, y, cs[n % 3], boss ? 1.8 : 1);
		if (boss) { bump = 0.5; flash = 0.16; }
		if (bite && e.T.loot && e.T.loot !== 'gold') for (let n = 0; n < (boss ? 7 : 1); n++) loot.push({ k: e.T.loot, x0: x, y0: y, t: -n * 0.13, who: boss ? n % 2 : who, spin: (Math.random() - 0.5) * 7, last: !boss || n > 4 });
		freeze = boss ? 0.12 : 0;
	};
	const lost = (e) => { const i = things.indexOf(e); if (i >= 0) things.splice(i, 1); };

	/* ---------- a frame ---------- */
	const step = (dt, stamp0) => {
		// a slow device: fewer pixels
		if (stamp0 && seen) { const d = stamp0 - seen; if (d < 200) slow = slow * 0.96 + (d > 21 ? 1 : 0) * 0.04; }
		seen = stamp0 || 0;
		if (slow > 0.55 && dpr() > 1 && q < Q.length - 1) { do q++; while (q < Q.length - 1 && Q[q] >= (window.devicePixelRatio || 1)); slow = 0; try { localStorage.setItem(QKEY, String(q)); } catch (e) { /* only for now */ } fitPlay(); }
		if (freeze > 0) { freeze -= dt; if (freeze > 0) return draw(); }
		now += dt;
		const clock = on.step(dt); // the rules put new things in and say what time it is
		for (let i = things.length - 1; i >= 0; i--) {
			const e = things[i];
			if (e.hurt > 0) e.hurt -= dt;
			e.a = clock - e.t;
			if (e.a >= e.life) { things.splice(i, 1); on.gone(e); } else put(e, e.a, v.base);
		}
		for (const e of doomed) { e.a += dt; put(e, e.a, v.base); }
		for (let i = 0; i < later.length; i++) if ((later[i].t -= dt) <= 0) later.splice(i--, 1)[0].fn();
		for (const r of R) {
			track(r, dt);
			r.a += (r.to - r.a) * Math.min(1, dt * (r.hold > 0 ? 16 : 8));
			if (r.kick > 0) r.kick = Math.max(0, r.kick - dt * (2 + r.kick * 7));
			if (r.flash > 0) r.flash -= dt;
			if (r.cock >= 0) cocking(r, dt);
			r.pull = Math.min(1, r.pull + dt * 3.4);
			if (r.moodT > 0) { r.moodT -= dt; if (r.moodT <= 0) r.mood = 0; }
		}
		for (let i = loot.length - 1; i >= 0; i--) {
			const l = loot[i];
			l.t += dt * 1.35;
			if (l.t > 0.55 && l.last) mood(l.who, 1, 0.3);
			if (l.t >= 1) { loot.splice(i, 1); mood(l.who, 2, 0.75); R[l.who].hop = 1; on.bite && on.bite(l.who); }
		}
		for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t > p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.shell) { p.vy += 760 * dt; p.a += p.w * dt; if (p.y > VH - 16 && p.vy > 0) { p.y = VH - 16; p.vy *= -0.42; p.vx *= 0.6; p.w *= 0.5; } } else if (!p.puff) { p.vy += 420 * dt; p.vx *= 1 - dt * 1.6; p.a += p.w * dt; } }
		for (let i = shots.length - 1; i >= 0; i--) { const p = shots[i]; p.t += dt; if (p.es[0]) { p.x1 = p.es[0].x * v.W; p.y1 = p.es[0].y; } if (p.t > p.T + (p.arm === 'snipe' || p.as === 'winch' ? 0.22 : p.arm === 'laser' ? 0.09 : p.es.length ? 0 : 0.2)) shots.splice(i, 1); }
		for (const [list, life] of [[words, 0.95], [stars, 0.16]]) for (let i = list.length - 1; i >= 0; i--) { list[i].t += dt; if (list[i].t > life) list.splice(i, 1); }
		for (const r of R) if (r.hop > 0) r.hop = Math.max(0, r.hop - dt * 3.6);
		bump = Math.max(0, bump - dt); flash = Math.max(0, flash - dt);
		draw();
	};
	const one = (e) => {
		const k = size(e), p = sprite(e.T.art || e.kind, e.a * (e.T.move === 'boss' ? 1.1 : 1.7) * Math.sqrt(e.k) + e.r[7], px(k), { team: e.side, hurt: e.full > e.hp });
		at(e.x * v.W, e.y, e.rot * e.flip, k * (e.hurt > 0 ? 1 + e.hurt * 0.5 : 1), e.flip);
		if (e.kind === 'gold') { g.globalAlpha = 0.28; g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.fill(); g.globalAlpha = 1; }
		g.drawImage(p.c, -p.half, -p.half, p.half * 2, p.half * 2);
		if (e.full > 2 && e.hp < e.full) { g.setTransform(S, 0, 0, S, 0, 0); const w = 92, x = e.x * v.W - w / 2, y = Math.max(60 * v.u, e.y - reach(e) - 26); g.fillStyle = INK; g.fillRect(x - 2, y - 2, w + 4, 11); g.fillStyle = '#ff5d5d'; g.fillRect(x, y, (w * e.hp) / e.full, 7); }
	};
	function draw() {
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, C.width, C.height);
		for (const e of things) one(e);
		for (const e of doomed) one(e);
		if (mist > 0) {
			if (!mistPic) makeMist();
			g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = Math.min(1, mist);
			const w = v.W * 1.5, x = -((now * 26) % (w / 3)); g.drawImage(mistPic, x - w * 0.1, 60 + Math.sin(now * 0.7) * 26, w, 300); g.globalAlpha = 1;
		}
		g.setTransform(1, 0, 0, 1, 0, bump > 0 && !calm ? Math.round(Math.sin(bump * 60) * bump * 12) : 0);
		g.drawImage(strip, 0, strip.y);
		// the ring round what the mouse would hit
		if (aim.on && !api.touch) { const e = under(aim.x, aim.y)[0]; if (R[0].arm === 'snipe') { at(aim.x, aim.y, 0, 0.9); stamp(pic('scope', 84, 84, SCOPE)); } if (e) { at(e.x * v.W, e.y, now * 1.6); g.strokeStyle = e.T.friend || on.foe?.(e) ? '#ff5d5d' : '#ffe27a'; g.lineWidth = 3; const r = reach(e) + 10; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r, i * 1.571, i * 1.571 + 0.8); g.stroke(); } } }
		for (const p of shots) {
			const k = p.t / p.T, a = Math.atan2(p.y1 - p.y0, p.x1 - p.x0), z = 1.1 * v.z + 0.3, gone = Math.max(0, p.t - p.T), pt = (n, x1 = p.x1, y1 = p.y1) => [p.x0 + (x1 - p.x0) * n, p.y0 + (y1 - p.y0) * n];
			g.lineCap = 'round';
			if (p.arm === 'laser') { // light is there at once and dies away
				const f = clamp(1 - p.t / (p.T + 0.09), 0, 1), [x0, y0] = tip(p.i, p.x1, p.y1);
				g.setTransform(S, 0, 0, S, 0, 0);
				for (const [c, w, o] of [[RAY[p.i], 15, 0.3], [RAY[p.i], 7.5, 0.9], ['#ffffff', 3, 1]]) { g.globalAlpha = o * f; g.strokeStyle = c; g.lineWidth = w * (0.5 + f * 0.5); g.beginPath(); g.moveTo(x0, y0); g.lineTo(p.x1, p.y1); g.stroke(); g.fillStyle = c; for (const [x, y, m] of [[x0, y0, 0.9], [p.x1, p.y1, 1.15]]) { g.beginPath(); g.arc(x, y, w * m, 0, TAU); g.fill(); } }
				g.globalAlpha = 1; continue;
			}
			if (p.arm === 'snipe') { // its trace stays in the air for a moment, and what the spyglass saw
				const f = clamp(1 - gone / 0.22, 0, 1), [x, y] = pt(Math.min(1, k));
				g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha = 0.75 * f; g.strokeStyle = '#fff3c4'; g.lineWidth = 1 + 4 * f; g.beginPath(); g.moveTo(p.x0, p.y0); g.lineTo(x, y); g.stroke();
				g.globalAlpha = f; at(p.x1, p.y1, 0, (1.35 - 0.35 * f) * v.ts); stamp(pic('scope', 84, 84, SCOPE));
				if (k < 1) { g.globalAlpha = 1; at(x, y, a, z); stamp(pic(...FLY.snipe)); }
				g.globalAlpha = 1; continue;
			}
			g.globalAlpha = clamp(1 - gone / 0.2, 0, 1);
			if (p.arm === 'cork') { for (const s of [0, -1, 1]) { const e = p.es[s < 0 ? 1 : s ? 2 : 0], w = 30 * v.ts * s, [x, y] = e ? pt(k, e.x * v.W, e.y) : pt(k, p.x1 - Math.sin(a) * w, p.y1 + Math.cos(a) * w); if (e && k > 1) continue; at(x, y, a + k * 6, z); stamp(pic(...FLY.cork)); } g.globalAlpha = 1; continue; }
			if (p.as === 'double') { for (let n = 0; n < 7; n++) { const e = p.es[n], far = 26 * v.ts, [x, y] = e ? pt(k, e.x * v.W, e.y) : pt(k, p.x1 + Math.cos(n * 2.4) * far * (0.4 + (n % 3) * 0.3), p.y1 + Math.sin(n * 2.4) * far * (0.4 + (n % 3) * 0.3)); if (p.es.length && k > 1) break; at(x, y, 0, z); stamp(pic(...FLY.double)); } g.globalAlpha = 1; continue; }
			if (p.as === 'winch') { const [x, y] = pt(Math.min(1, k)); g.setTransform(S, 0, 0, S, 0, 0); g.globalAlpha *= 0.6; g.strokeStyle = '#ffe9a8'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(p.x0, p.y0); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1; if (k < 1) { at(x, y, a, z); stamp(pic(...FLY.winch)); } continue; }
			const [x, y] = pt(k), [tx, ty] = pt(Math.max(0, k - 0.45));
			g.setTransform(S, 0, 0, S, 0, 0); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke();
			at(x, y, a, z); stamp(pic(...FLY[p.arm])); g.globalAlpha = 1;
		}
		for (const r of R) {
			if (r.off) g.globalAlpha = 0.45;
			g.setTransform(S, 0, 0, S, 0, 0);
			const breath = calm ? 0 : Math.sin(now * 2.2 + r.i * 1.7) * 0.8;
			hunter(g, r.i, { x: r.x, y: VH - 12, z: v.z, dir: r.dir, angle: r.a + breath * 0.012, pull: r.pull < 0.2 ? 0 : easeOut(r.pull), belly: r.belly, mood: r.mood, hop: Math.sin(r.hop * Math.PI) * 9, kick: r.kick, cock: cocked(r), px: S, arm: r.arm });
			g.globalAlpha = 1;
			if (r.flash > 0) { const f = r.a - r.kick * 0.11, m = muzzle(r.i, r.arm, f), a = m[0] - r.kick * 9 * Math.cos(f), b = m[1] - r.kick * 9 * Math.sin(f); at(r.x + r.dir * a * v.z, VH - 12 + b * v.z, r.dir > 0 ? f : Math.PI - f, (r.arm === 'cork' ? 0.7 : 1.25) * v.z + 0.15); stamp(pic('flash', 136, 60, FLASH)); }
		}
		for (const l of loot) {
			if (l.t < 0) continue;
			const [mx, my] = mouth(l.who), k = l.t, x = l.x0 + (mx - l.x0) * k, y = l.y0 + (my - l.y0) * k * k - Math.sin(k * Math.PI) * 60, z = (0.86 - 0.36 * k) * v.ts;
			const p = sprite(l.k, 0, px(0.86 * v.ts)); at(x, y, l.spin * k * 0.6, z); g.drawImage(p.c, -p.half, -p.half, p.half * 2, p.half * 2);
		}
		for (const p of parts) {
			if (p.shell) { at(p.x, p.y, p.a, 0.95 * v.z + 0.15); g.globalAlpha = clamp((p.life - p.t) * 5, 0, 1); stamp(pic(`shell${p.shell}`, 24, 15, SHELL(p.shell - 1))); g.globalAlpha = 1; continue; }
			if (p.puff) { at(p.x, p.y, p.a, p.r * (1 + p.t * 1.6)); g.globalAlpha = 1 - p.t / p.life; stamp(pic('puff', 30, 28, PUFF)); g.globalAlpha = 1; continue; }
			at(p.x, p.y, p.a); g.fillStyle = p.c; g.beginPath(); g.moveTo(-p.r, -p.r * 0.7); g.lineTo(p.r * 1.3, 0); g.lineTo(-p.r, p.r * 0.7); g.fill();
		}
		for (const s of stars) { at(s.x, s.y, s.x, s.k * (0.75 + s.t * 3) * v.ts); stamp(pic('star', 84, 84, STAR)); }
		for (const w of words) { if (w.t < 0) continue; const k = w.t / 0.95, [c, ww, hh] = word(w.text, w.s, w.color, px(1), FONT), z = k < 0.12 ? 0.6 + (k / 0.12) * 0.55 : Math.max(1, 1.15 - (k - 0.12) * 1.4); at(w.x, w.y - easeOut(k) * 40, 0, z); g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; g.drawImage(c, -ww / 2, -hh / 2, ww, hh); g.globalAlpha = 1; }
		if (flash > 0 && !calm) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = Math.min(0.55, flash * 4); g.fillStyle = '#fff'; g.fillRect(0, 0, C.width, C.height); g.globalAlpha = 1; }
	}
	const loop = createLoop((dt, t) => step(dt, t));
	ro.observe(stage);
	fit();
	ready = true;

	/* ---------- ahead of time ---------- */
	let warmT = 0;
	const spare = document.createElement('canvas').getContext('2d');
	const ahead = (r, o) => hunter(spare, r.i, { x: 0, y: 0, z: v.z, pull: 1, px: S, arm: r.arm, ...o });
	/** Paint the pictures a level needs in small bites while its first words are read. */
	const warm = (kinds, teams = [-1]) => {
		clearTimeout(warmT);
		const list = [], seenK = new Set();
		for (const e of kinds) { const t = make({ kind: e, id: 0, t: 0 }, 1).T, id = t.art || e; if (seenK.has(id)) continue; seenK.add(id); const s = px(size({ T: t })); for (const team of t.friend || e === 'gold' ? [-1] : teams) for (let f = 0; f < 8; f++) list.push(() => sprite(id, f / 8 + 0.01, s, { team })); if (t.loot && t.loot !== 'gold') list.push(() => sprite(t.loot, 0, px(0.86 * v.ts))); }
		list.push(() => pic('star', 84, 84, STAR), () => pic('puff', 30, 28, PUFF), () => pic('scope', 84, 84, SCOPE), () => pic('flash', 136, 60, FLASH), ...Object.values(FLY).map((f) => () => pic(...f)));
		// the arms and faces of both, in every position they can take
		for (const r of R) { for (const pull of [0, 0.34, 0.67, 1]) list.push(() => ahead(r, { pull })); for (const mood of [1, 2, 3, 4]) list.push(() => ahead(r, { mood })); for (const belly of [1, 2, 3, 4]) list.push(() => ahead(r, { belly })); }
		const go = () => { const end = performance.now() + 6; while (list.length && performance.now() < end) list.shift()(); if (list.length) warmT = setTimeout(go, 12); };
		warmT = setTimeout(go, 40);
	};

	return {
		el, v, things, aim, R, loop, spawn, under, shoot, after, crack, burst, lost, say, mood, warm, draw, puff,
		setPlace(id) { if (id === place) return; place = id; paintBack(); fitPlay(); },
		get place() { return place; }, get q() { return dpr(); }, get slow() { return slow; },
		set mist(m) { mist = m; }, arm(i, id) { if (R[i].arm === id) return; R[i].arm = id; R[i].cock = -1; R[i].two = 0; if (id === 'west') for (const cock of [0.25, 0.5, 0.75, 1]) ahead(R[i], { cock }); for (const pull of [0, 0.34, 0.67, 1]) ahead(R[i], { pull }); }, belly(i, b) { R[i].belly = clamp(b, 0, 4); },
		clear() { things.length = loot.length = parts.length = words.length = stars.length = shots.length = doomed.length = later.length = 0; mist = 0; for (const r of R) Object.assign(r, { eye: null, kick: 0, cock: -1, two: 0, flash: 0, to: -0.55, pull: 1, mood: 0, moodT: 0, off: false }); },
		/** Page coordinates → the world. */
		world(cx, cy) { const r = C.getBoundingClientRect(); return [((cx - r.left) / r.width) * v.W, ((cy - r.top) / r.height) * VH]; },
		destroy() { loop.stop(); clearTimeout(warmT); ro.disconnect(); el.remove(); },
	};
}
