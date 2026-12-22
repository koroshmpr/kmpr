/**
 * «ماهیگیری خزر» — one calm sunset trip on the Caspian Sea (90 s; the sky itself is the clock).
 *
 * Steer the hook: hold a finger / the mouse in the water and it glides there (arrows or Space on a keyboard),
 * let go and it stops. A fish that touches it bites: strike while the needle is on the green zone. The bright core
 * of the zone is a perfect strike (×1.5). Strong fish need more than one strike; two misses and it is gone.
 * «سفارش» asks for one species and pays a bonus, a boot costs 5 s, a message in a bottle gives 5 s back.
 *
 * World units: the canvas helper fixes the height, `fit()` widens narrow (portrait) stages to at least MIN_W, so
 * phones get a deeper sea instead of a keyhole. Depths are fractions of the sea (0 surface … 1 bottom): resize-safe.
 */
import { CATALOG } from '../catalog.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles } from '../lib/fx.js';
import { clamp, lerp, rand, listeners, fa, faDec, FONT, loadFont } from '../lib/util.js';

export const achievements = CATALOG['caspian-fishing'].achievements;

const VH = 320, MIN_W = 240, TIME = 90, OVERTIME = 5;
const HOOK_DOWN = 150, HOOK_SIDE = 170, REST = 0.03;
/* w length · hh half height · sp swim + needle speed · d depth range · zone half-width of the green zone (needle −1…1)
 * hits strikes needed · kg average weight · c [back, belly, fin] */
const KINDS = {
	kilka: { name: 'کیلکا', pts: 40, w: 21, hh: 0.17, sp: 1.4, d: [0.06, 0.38], zone: 0.34, hits: 1, kg: 0.1, c: ['#5f8fb0', '#e4eef5', '#86aac2'], p: 32 },
	sefid: { name: 'ماهی سفید', pts: 120, w: 34, hh: 0.2, sp: 1, d: [0.22, 0.62], zone: 0.27, hits: 1, kg: 1.4, c: ['#8594a5', '#f7f9fb', '#a9b6c4'], p: 23 },
	carp: { name: 'کپور', pts: 180, w: 38, hh: 0.27, sp: 0.8, d: [0.45, 0.84], zone: 0.26, hits: 2, kg: 3, c: ['#b8741f', '#f6cf86', '#d2602f'], p: 17 },
	trout: { name: 'قزل‌آلا', pts: 260, w: 34, hh: 0.19, sp: 1.6, d: [0.34, 0.76], zone: 0.23, hits: 1, kg: 1.8, c: ['#6f8a6d', '#fbd9d2', '#e58a86'], p: 16 },
	sturgeon: { name: 'تاس‌ماهی', pts: 900, w: 78, hh: 0.11, sp: 0.6, d: [0.8, 0.92], zone: 0.23, hits: 3, kg: 38, c: ['#4d6078', '#d9e2ec', '#6d829b'], p: 0 },
	boot: { name: 'پوتین کهنه', pts: 0, w: 22, hh: 0.4, sp: 0.35, d: [0.5, 0.92], junk: -5, p: 8 },
	bottle: { name: 'نامه در بطری', pts: 0, w: 24, hh: 0.3, sp: 0.45, d: [0.3, 0.8], junk: 5, p: 4 },
};
const FISH_KEYS = Object.keys(KINDS);
/* [species, how many, bonus] — the harder ones only come up later in the trip. */
const ORDERS = [['kilka', 2, 100], ['sefid', 2, 200], ['trout', 1, 200], ['carp', 1, 200], ['sefid', 3, 300], ['trout', 2, 350], ['carp', 2, 350], ['kilka', 3, 200]];

const SFX = {
	bite: [['sine', 520, 780, 0.09, 0.09], ['sine', 780, 1040, 0.1, 0.07, 0.08]],
	good: [['triangle', 660, 880, 0.08, 0.08]],
	perfect: [['triangle', 880, 1175, 0.08, 0.08], ['triangle', 1319, 1319, 0.14, 0.06, 0.07]],
	miss: [['triangle', 240, 150, 0.14, 0.08]],
	splash: [['noise', 0, 0, 0.16, 0.05], ['sine', 300, 120, 0.12, 0.05]],
	order: [['triangle', 587, 587, 0.09, 0.07], ['triangle', 740, 740, 0.09, 0.07, 0.09], ['triangle', 988, 988, 0.2, 0.07, 0.18]],
	tick: [['sine', 900, 900, 0.04, 0.05]],
};

/* Sky top/middle/horizon and sea surface/bottom for golden hour, dusk and night. */
const LIGHT = [
	{ sky: ['#2b5480', '#e29a78', '#ffd9a0'], sea: ['#2f8ea6', '#176084', '#0a2c4c'] },
	{ sky: ['#1b2450', '#8b4f7c', '#f39a72'], sea: ['#3d6d96', '#1c447a', '#0a1f42'] },
	{ sky: ['#070d22', '#14234a', '#34507e'], sea: ['#1f4470', '#122c57', '#061129'] },
];

/* ---- fish art: unit length, nose at +0.5, tail root at −0.4 ---- */
const P = (d) => new Path2D(d);
let ART = null;
const art = () => {
	if (ART) return ART;
	ART = {};
	for (const k of ['kilka', 'sefid', 'carp', 'trout']) {
		const h = KINDS[k].hh;
		ART[k] = {
			body: P(`M.5 .01C.38 ${-h * 0.95} .12 ${-h * 1.15} -.08 ${-h * 0.85}S-.36 -.05 -.42 -.045L-.42 .045C-.36 .05 -.28 ${h * 0.55} -.08 ${h * 0.85}S.38 ${h * 0.9} .5 .01Z`),
			back: P(`M.5 .01C.38 ${-h * 0.95} .12 ${-h * 1.15} -.08 ${-h * 0.85}S-.36 -.05 -.42 -.045L-.42 0C-.2 ${-h * 0.2} .1 ${-h * 0.35} .5 .01Z`),
			fins: P(`M.12 ${-h * 0.9}Q-.02 ${-h - 0.14} -.16 ${-h - 0.06}L-.14 ${-h * 0.6}ZM-.02 ${h * 0.7}Q-.1 ${h + 0.1} -.2 ${h + 0.05}L-.16 ${h * 0.5}Z`),
			tail: P('M0 -.04C-.08 -.08 -.13 -.19 -.21 -.2Q-.14 0 -.21 .2C-.13 .19 -.08 .08 0 .04Z'),
		};
	}
	ART.sturgeon = {
		body: P('M.52 -.005C.4 -.045 .3 -.1 .12 -.11S-.3 -.05 -.42 -.025L-.42 .025C-.3 .06 -.1 .09 .1 .085S.4 .04 .52 .01Z'),
		back: P('M.52 -.005C.4 -.045 .3 -.1 .12 -.11S-.3 -.05 -.42 -.025L-.42 0C-.2 -.01 .1 -.02 .52 .005Z'),
		fins: P('M-.2 -.07Q-.27 -.14 -.34 -.13L-.31 -.045ZM.16 .07Q.08 .16 .0 .15L.06 .08ZM-.2 .06Q-.27 .12 -.32 .11L-.29 .05Z'),
		tail: P('M0 -.025C-.07 -.06 -.13 -.16 -.2 -.19Q-.13 -.03 -.12 .08C-.08 .06 -.04 .04 0 .025Z'),
	};
	return ART;
};

/* «+» stays on the left of the number inside right-to-left text */
const plus = (n) => `\u2066+${fa(n)}\u2069`;

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = api.reducedMotion;
	const fx = new Particles(calm ? 50 : 160);
	const A = art();
	let s = null;
	let ready = false;

	/* ---- world ---- */
	const W = { w: 512, h: VH, k: 1, surf: 100, sea: 210, px: 1 }; // px = one CSS pixel in world units
	let G = null; // cached gradients and scenery paths
	const cv = createCanvas(stage, { vh: VH, onResize: () => ready && fit() });
	cv.canvas.setAttribute('aria-label', 'دریای خزر، قایق ماهیگیری و قلاب');
	cv.canvas.style.touchAction = 'none';
	const { ctx, view } = cv;

	const fit = () => {
		const old = W.w;
		W.k = Math.max(1, MIN_W / view.vw);
		W.w = view.vw * W.k;
		W.h = VH * W.k;
		W.px = W.k / view.scale;
		W.surf = clamp(W.h * 0.3, 96, 136);
		W.sea = W.h - W.surf - 20;
		if (s && Math.abs(old - W.w) > 0.5) {
			const r = W.w / old;
			s.hx *= r;
			for (const f of s.fish) f.x *= r;
			fx.clear();
			s.floats.length = 0;
		}
		scenery();
		if (!loop.running) draw();
	};
	const gradient = (y0, y1, stops) => {
		const g = ctx.createLinearGradient(0, y0, 0, y1);
		stops.forEach((c, i) => g.addColorStop([0, 0.55, 1][i], c));
		return g;
	};
	const scenery = () => {
		const { w, h, surf } = W;
		// Alborz range: rolling ridges plus Damavand with its snow cap
		const ridge = (base, amp, step, seed) => {
			const p = new Path2D();
			p.moveTo(0, surf);
			for (let x = 0; x <= w + step; x += step) p.lineTo(x, surf - base - amp * Math.abs(Math.sin(x * 0.021 + seed) + 0.5 * Math.sin(x * 0.053 + seed * 2)));
			p.lineTo(w + step, surf);
			p.closePath();
			return p;
		};
		const dx = w * 0.27, dh = Math.min(48, surf * 0.44);
		const weeds = [];
		for (let x = 12; x < w; x += rand(26, 58)) weeds.push({ x, n: 2 + (Math.random() * 3 | 0), h: rand(12, 30) });
		const stars = [];
		for (let i = 0; i < Math.min(60, w / 7); i++) stars.push([rand(0, w), rand(4, surf * 0.62), rand(0.6, 1.3)]);
		const sand = new Path2D(`M0 ${h}V${h - 13}`);
		for (let x = 0; x <= w + 20; x += 20) sand.lineTo(x, h - 13 - 4 * Math.sin(x * 0.03) - 2 * Math.sin(x * 0.09));
		sand.lineTo(w + 20, h);
		sand.closePath();
		G = {
			sky: LIGHT.map((l) => gradient(0, surf, l.sky)),
			sea: LIGHT.map((l) => gradient(surf, h, l.sea)),
			far: ridge(9, 13, 8, 1.3), near: ridge(3, 8, 11, 4.1),
			peak: new Path2D(`M${dx - dh * 1.5} ${surf}Q${dx - dh * 0.5} ${surf - dh * 0.55} ${dx - 4} ${surf - dh}L${dx + 5} ${surf - dh + 1}Q${dx + dh * 0.55} ${surf - dh * 0.5} ${dx + dh * 1.6} ${surf}Z`),
			snow: new Path2D(`M${dx - dh * 0.4} ${surf - dh * 0.6}L${dx - 4} ${surf - dh}L${dx + 5} ${surf - dh + 1}L${dx + dh * 0.42} ${surf - dh * 0.58}L${dx + dh * 0.24} ${surf - dh * 0.66}L${dx + dh * 0.12} ${surf - dh * 0.52}L${dx - dh * 0.05} ${surf - dh * 0.68}L${dx - dh * 0.2} ${surf - dh * 0.54}Z`),
			weeds, stars, sand,
		};
	};
	const seaY = (d) => W.surf + d * W.sea;

	/* ---- run state ---- */
	const newRun = () => ({
		t: 0, left: TIME, phase: 'play', endT: 0, score: 0, hx: W.w / 2, hd: REST, side: 1, sd: 1,
		fish: [], bite: null, reel: null, floats: [], msg: null, shown: 0,
		n: 0, by: {}, perfect: 0, lost: 0, boots: 0, streak: 0, bestStreak: 0, best: null,
		order: 0, got: 0, orders: 0, orderT: 0, moved: 0, bites: 0, rareAt: rand(20, 34), schoolAt: rand(9, 14),
	});
	const orderNow = () => ORDERS[s.order % ORDERS.length];
	const progress = () => clamp(s.t / TIME, 0, 1);

	const addFish = (key, opt = {}) => {
		const k = KINDS[key];
		const size = opt.size || (k.junk ? 1 : rand(0.82, 1.24));
		const dir = opt.dir || (Math.random() < 0.5 ? 1 : -1);
		let d = opt.d;
		if (d === undefined) {
			// best of three depths: keeps the shoal spread out instead of stacked
			let top = -1;
			for (let i = 0; i < 3; i++) {
				const y = rand(k.d[0], k.d[1]);
				let near = 1;
				for (const f of s.fish) near = Math.min(near, Math.abs(f.d - y));
				if (near > top) { top = near; d = y; }
			}
		}
		const x = opt.x !== undefined ? opt.x : dir > 0 ? -k.w * 0.7 : W.w + k.w * 0.7;
		s.fish.push({ key, x, d, dir, size, v: rand(0.85, 1.15), wob: rand(0, 6), flee: 0 });
	};
	const spawn = (inView) => {
		const want = orderNow()[0];
		let total = 0;
		for (const k of FISH_KEYS) total += KINDS[k].p * (k === want ? 1.7 : 1);
		let r = Math.random() * total;
		let key = 'kilka';
		for (const k of FISH_KEYS) { r -= KINDS[k].p * (k === want ? 1.7 : 1); if (r <= 0) { key = k; break; } }
		if (KINDS[key].junk && s.fish.some((f) => f.key === key)) key = 'sefid';
		addFish(key, inView ? { x: rand(0.05, 0.95) * W.w } : {});
	};
	const crowd = () => Math.round(clamp(W.w / 46, 7, 13));

	/* ---- feedback ---- */
	const say = (t, c = '#fff', life = 1.5) => { s.msg = { t, c, life, max: life }; };
	const float = (x, y, t, c, size = 17) => { if (s.floats.length > 5) s.floats.shift(); s.floats.push({ x: clamp(x, 40, W.w - 40), y, t, c, size, life: 1.1 }); };
	const bubbles = (x, y, n = 6) => fx.burst(x, y, { n, color: 'rgba(225,245,255,.75)', speed: 34, life: 0.8, size: 3, gravity: -70, drag: 0.8 });
	const hud = () => {
		const sec = Math.max(0, Math.ceil(s.left));
		if (sec !== s.shown) {
			s.shown = sec;
			api.hud({ extra: fa(sec), extraLabel: 'ثانیه' });
			if (sec <= 10 && sec > 0 && s.t > 1) api.sfx(SFX.tick);
		}
	};

	/* ---- fishing ---- */
	const zoneAt = () => (s.bites <= 2 ? 0 : rand(-0.5, 0.5)); // the first bites teach with a centred zone
	const hookFish = (f) => {
		s.fish.splice(s.fish.indexOf(f), 1);
		if (s.hd > 0.74) api.unlock('deep');
		const k = KINDS[f.key];
		if (k.junk) {
			s.left = Math.max(0, s.left + k.junk);
			if (k.junk < 0) s.boots++;
			say(k.junk < 0 ? 'پوتین کهنه! ۵ ثانیه پرید' : 'نامه در بطری! ۵ ثانیه وقت بیشتر', k.junk < 0 ? '#fca5a5' : '#a7f3d0');
			api.sfx(k.junk < 0 ? 'wrong' : SFX.order);
			startReel(f, 0);
			return;
		}
		s.bites++;
		s.bite = { f, k, zone: k.zone * (1 - Math.min(0.28, s.n * 0.012)), n: -1, dir: 1, hit: 0, perfect: 0, miss: 0, z: zoneAt(), t: 0, flash: 0, bad: 0 };
		bubbles(s.hx, seaY(s.hd), 8);
		api.sfx(SFX.bite);
	};
	const strike = () => {
		const b = s.bite;
		if (!b || b.t < 0.16) return; // a tap that was already on its way when the fish bit
		const off = Math.abs(b.n - b.z);
		if (off <= b.zone) {
			const perfect = off <= b.zone * 0.36;
			b.hit++;
			b.flash = 0.22;
			if (perfect) b.perfect++;
			if (b.hit >= b.k.hits) return land(b);
			api.sfx(perfect ? SFX.perfect : SFX.good);
			s.hd = Math.max(0.12, s.hd * 0.72);
			b.z = clamp(b.z + (b.z > 0 ? -1 : 1) * rand(0.35, 0.6), -0.6, 0.6);
			b.t = 0.05;
			bubbles(s.hx, seaY(s.hd), 5);
			return;
		}
		b.miss++;
		b.bad = 0.35;
		if (b.miss >= 2) {
			s.bite = null;
			s.lost++;
			s.streak = 0;
			b.f.x = s.hx;
			b.f.d = clamp(s.hd + 0.03, b.k.d[0], b.k.d[1]);
			b.f.flee = 1.3;
			s.fish.push(b.f);
			say(`${b.k.name} در رفت`, '#bfdbfe');
			api.sfx('hurt');
			bubbles(s.hx, seaY(s.hd), 10);
		} else {
			api.sfx(SFX.miss);
		}
	};
	const land = (b) => {
		const { f, k } = b;
		const perfect = b.perfect >= k.hits;
		s.bite = null;
		s.n++;
		s.by[f.key] = (s.by[f.key] || 0) + 1;
		s.streak++;
		s.bestStreak = Math.max(s.bestStreak, s.streak);
		if (perfect) s.perfect++;
		let pts = Math.round((k.pts * f.size * (perfect ? 1.5 : 1)) / 5) * 5 + Math.min(5, s.streak - 1) * 10;
		const y = seaY(s.hd);
		const kg = k.kg * f.size * f.size * f.size;
		if (!s.best || pts > s.best.pts) s.best = { name: k.name, pts, kg };
		float(s.hx, y - 24, plus(pts), perfect ? '#fde68a' : '#fff', perfect ? 24 : 20);
		say(perfect ? `کشش عالی! ${k.name}` : s.streak >= 3 ? `${k.name}؛ ${fa(s.streak)} صید پشت سر هم` : k.name, perfect ? '#fde68a' : '#fff');
		const o = orderNow();
		if (f.key === o[0] && ++s.got >= o[1]) {
			pts += o[2];
			s.orders++;
			s.order++;
			s.got = 0;
			s.orderT = 1.6;
			say(`سفارش کامل شد! ${plus(o[2])}`, '#a7f3d0', 1.8);
			api.sfx(SFX.order);
		} else api.sfx(f.key === 'sturgeon' ? 'level' : perfect ? SFX.perfect : 'coin');
		s.score += pts;
		api.setScore(s.score);
		fx.burst(s.hx, y, { n: perfect ? 16 : 9, color: perfect ? '#fde68a' : '#dbeafe', speed: 120, life: 0.55, size: 3 });
		api.unlock('first');
		if (f.key === 'sturgeon') api.unlock('caviar');
		if (s.n >= 15) api.unlock('fifteen');
		api.hud({ level: s.n, levelLabel: 'صید' });
		startReel(f, 1);
	};
	const startReel = (f, keep) => { s.reel = { f, keep, from: s.hd, t: 0, dur: 0.3 + s.hd * 0.42, out: false }; };

	/* ---- input ---- */
	const keys = { up: 0, down: 0, left: 0, right: 0 };
	const ptr = { id: null, x: 0, d: 0 };
	const dropInput = () => { ptr.id = null; keys.up = keys.down = keys.left = keys.right = 0; };
	const aim = (e) => {
		const p = cv.toWorld(e.clientX, e.clientY);
		// touch: the hook rides just above the fingertip so it stays visible
		ptr.x = p.x * W.k;
		ptr.d = clamp((p.y * W.k - (e.pointerType === 'touch' ? 30 * W.px : 0) - W.surf) / W.sea, REST, 0.95);
	};
	const down = (e) => {
		if (!s || !loop.running || (e.pointerType === 'mouse' && e.button)) return;
		e.preventDefault();
		if (s.bite) strike();
		if (ptr.id !== null) return;
		ptr.id = e.pointerId;
		aim(e);
	};
	L.on(cv.canvas, 'pointerdown', down);
	L.on(window, 'pointermove', (e) => e.pointerId === ptr.id && aim(e));
	const up = (e) => { if (e.pointerId === ptr.id) ptr.id = null; };
	L.on(window, 'pointerup', up);
	L.on(window, 'pointercancel', up);
	L.on(window, 'blur', dropInput);
	L.on(cv.canvas, 'contextmenu', (e) => e.preventDefault());
	const KEY = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || !loop.running || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target && e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
		const k = KEY[e.code];
		if (!k && e.code !== 'Enter') return;
		if (e.code === 'Enter' && !s.bite) return;
		e.preventDefault();
		if (e.repeat) return;
		if (s.bite && (k === 'down' || !k)) strike();
		if (k) keys[k] = 1;
	});
	L.on(window, 'keyup', (e) => { const k = KEY[e.code]; if (k) keys[k] = 0; });

	const moveHook = (dt) => {
		let vx = keys.right - keys.left;
		let vd = keys.down - keys.up;
		const stepX = Math.max(HOOK_SIDE, W.w * 0.42) * dt, stepD = (HOOK_DOWN * dt) / W.sea;
		const x0 = s.hx, d0 = s.hd;
		if (ptr.id !== null) {
			s.hx += clamp(ptr.x - s.hx, -stepX, stepX);
			s.hd += clamp(ptr.d - s.hd, -stepD, stepD);
		} else {
			if (vx && vd) { vx *= 0.8; vd *= 0.8; }
			s.hx += vx * stepX;
			s.hd += vd * stepD;
		}
		s.hx = clamp(s.hx, 14, W.w - 14);
		s.hd = clamp(s.hd, REST, 0.95);
		s.moved += Math.abs(s.hx - x0) + Math.abs(s.hd - d0) * W.sea;
	};

	/* ---- update ---- */
	const update = (dt) => {
		s.t += dt;
		fx.update(dt);
		if (s.msg && (s.msg.life -= dt) <= 0) s.msg = null;
		for (let i = s.floats.length - 1; i >= 0; i--) { const f = s.floats[i]; f.life -= dt; f.y -= 26 * dt; if (f.life <= 0) s.floats.splice(i, 1); }
		s.orderT = Math.max(0, s.orderT - dt);
		// the boat swings to the other side of the line near an edge
		if (s.hx > W.w - 80) s.side = 1; else if (s.hx < 80) s.side = -1;
		s.sd += clamp(s.side - s.sd, -5 * dt, 5 * dt);
		if (s.phase === 'end') {
			swim(dt);
			if ((s.endT -= dt) <= 0) finish();
			return;
		}
		s.left -= dt;
		hud();
		if (s.left <= 0 && !s.reel && (!s.bite || s.left < -OVERTIME)) { // a hooked fish may still be landed
			s.bite = null;
			s.phase = 'end';
			s.endT = 1.1;
			dropInput();
			api.sfx('flip');
			return;
		}
		swim(dt);
		if (s.t > s.rareAt && s.left > 8) {
			s.rareAt = s.t + rand(24, 32);
			if (!s.fish.some((f) => f.key === 'sturgeon') && !(s.bite && s.bite.f.key === 'sturgeon')) { addFish('sturgeon'); if (!s.msg) say('سایه‌ای بزرگ ته آب…', '#bae6fd', 2); }
		}
		if (s.t > s.schoolAt && s.left > 8) {
			s.schoolAt = s.t + rand(22, 30);
			const dir = Math.random() < 0.5 ? 1 : -1, d = rand(0.12, 0.3), x = dir > 0 ? -16 : W.w + 16;
			for (let i = 0; i < 5; i++) addFish('kilka', { dir, d: d + (i % 3) * 0.045 - 0.04, x: x - dir * i * 15, size: rand(0.8, 0.95) });
		}
		if (s.reel) {
			const r = s.reel;
			r.t += dt / r.dur;
			s.hd = Math.max(REST, lerp(r.from, REST, Math.min(1, r.t * 1.5)));
			if (!r.out && r.t > 0.66) { r.out = true; api.sfx(SFX.splash); fx.burst(s.hx, W.surf, { n: 10, color: '#e0f2fe', speed: 90, life: 0.5, size: 3, gravity: 260, angle: -Math.PI / 2, spread: 1.6 }); }
			if (r.t >= 1) s.reel = null;
			return;
		}
		const b = s.bite;
		if (b) {
			b.t += dt;
			b.flash = Math.max(0, b.flash - dt);
			b.bad = Math.max(0, b.bad - dt);
			b.n += b.dir * dt * (1.05 + b.k.sp * 0.75) * (1 + progress() * 0.4);
			if (b.n > 1) { b.n = 2 - b.n; b.dir = -1; } else if (b.n < -1) { b.n = -2 - b.n; b.dir = 1; }
			return;
		}
		moveHook(dt);
		if (s.hd < 0.05) return;
		const hy = seaY(s.hd);
		for (const f of s.fish) {
			if (f.flee > 0) continue;
			const k = KINDS[f.key];
			if (Math.abs(f.x - s.hx) < k.w * f.size * 0.42 + 3 && Math.abs(fishY(f) - hy) < k.w * f.size * k.hh + 5) { hookFish(f); break; }
		}
	};
	const fishY = (f) => seaY(f.d) + Math.sin(s.t * 1.6 + f.wob) * 3;
	const swim = (dt) => {
		const fast = 1 + progress() * 0.35;
		for (let i = s.fish.length - 1; i >= 0; i--) {
			const f = s.fish[i];
			f.flee = Math.max(0, f.flee - dt);
			const k = KINDS[f.key];
			f.x += f.dir * f.v * k.sp * 34 * fast * (f.flee > 0 ? 3.2 : 1) * dt;
			if (f.dir > 0 ? f.x > W.w + 100 : f.x < -100) s.fish.splice(i, 1);
		}
		const n = crowd();
		if (s.fish.length < n && s.phase === 'play') spawn(false);
	};

	const finish = () => {
		loop.stop();
		const many = `${s.n === 1 ? 'یک' : fa(s.n)} ماهی گرفتی`;
		let text;
		if (!s.n) text = s.lost ? 'ماهی‌ها نوک زدند ولی در رفتند. عجله نکن؛ درست وقتی خط سفید روی سبز است ضربه بزن.' : 'این بار تور خالی ماند. قلاب را ببر جلوی ماهی و وقتی نوک زد، روی سبز ضربه بزن.';
		else {
			const kg = s.best.kg;
			text = `${many}${s.orders ? ` و ${fa(s.orders)} سفارش رساندی` : ''}. بهترین صید: ${s.best.name}${kg >= 0.5 ? ` ${faDec(kg, kg < 10 ? 1 : 0)} کیلویی` : ''}، ${fa(s.best.pts)} امتیاز. `;
			text += s.lost > 2 && s.lost * 2 > s.n ? 'عجله نکن؛ بگذار خط به سبز برسد، بعد بزن.'
				: s.boots > 1 ? 'پوتین‌ها را دور بزن؛ هر کدام ۵ ثانیه می‌برد.'
					: !s.by.sturgeon ? 'دفعه بعد ته آب را بپا؛ تاس‌ماهی آن‌جا می‌چرخد.'
						: s.orders < 3 ? 'دنبال سفارش‌ها برو؛ جایزه‌شان از خود ماهی بیشتر است.'
							: 'ضربه وسط سبز، امتیاز را یک‌ونیم برابر می‌کند.';
		}
		api.over({ score: s.score, meta: { summary: text } });
	};

	/* ---- drawing ---- */
	const font = (px, w = 700) => { ctx.wordSpacing = `${px * W.px * 0.14}px`; ctx.font = `${w} ${px * W.px}px ${FONT}`; };
	const pill = (x, y, w, h, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };

	const drawFish = (key, x, y, len, dir, rot = 0, t = 0) => {
		const k = KINDS[key];
		ctx.save();
		ctx.translate(x, y);
		if (rot) ctx.rotate(rot);
		ctx.scale(len * dir, len);
		if (key === 'boot') {
			ctx.fillStyle = '#7a4a2b';
			ctx.beginPath(); ctx.moveTo(-0.34, -0.42); ctx.lineTo(0.06, -0.42); ctx.lineTo(0.08, 0.02); ctx.quadraticCurveTo(0.46, 0.04, 0.46, 0.3); ctx.lineTo(-0.34, 0.3); ctx.closePath(); ctx.fill();
			ctx.fillStyle = '#4a2c1a'; ctx.fillRect(-0.38, 0.28, 0.86, 0.11); ctx.fillRect(-0.36, -0.46, 0.44, 0.12);
			ctx.strokeStyle = '#d6b48c'; ctx.lineWidth = 0.05;
			ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-0.08, -0.24 + i * 0.13); ctx.lineTo(0.08, -0.2 + i * 0.13); } ctx.stroke();
		} else if (key === 'bottle') {
			ctx.rotate(-0.35);
			ctx.fillStyle = '#fdf3d3'; ctx.beginPath(); ctx.roundRect(-0.3, -0.1, 0.42, 0.2, 0.05); ctx.fill();
			ctx.fillStyle = 'rgba(134,239,172,.55)'; ctx.beginPath(); ctx.roundRect(-0.46, -0.2, 0.66, 0.4, 0.12); ctx.roundRect(0.16, -0.09, 0.24, 0.18, 0.03); ctx.fill();
			ctx.fillStyle = '#c08a55'; ctx.fillRect(0.38, -0.08, 0.12, 0.16);
			ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-0.38, -0.14, 0.42, 0.04);
		} else {
			const a = A[key];
			const wag = calm ? 0 : Math.sin(t * (4 + k.sp * 3));
			ctx.fillStyle = k.c[2];
			ctx.save(); ctx.translate(-0.4, 0); ctx.scale(1 + wag * 0.22, 1 - wag * 0.05); ctx.fill(a.tail); ctx.restore();
			ctx.fill(a.fins);
			ctx.fillStyle = k.c[1]; ctx.fill(a.body);
			ctx.fillStyle = k.c[0]; ctx.fill(a.back);
			if (key === 'trout') {
				ctx.fillStyle = '#ef8f8b'; ctx.beginPath(); ctx.ellipse(-0.02, 0.005, 0.34, 0.03, 0, 0, 7); ctx.fill();
				ctx.fillStyle = 'rgba(35,50,40,.6)'; ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.rect(-0.26 + i * 0.09, -0.1 - (i % 2) * 0.035, 0.026, 0.026); ctx.fill();
			} else if (key === 'carp') {
				ctx.strokeStyle = 'rgba(120,66,14,.4)'; ctx.lineWidth = 0.014; ctx.beginPath();
				for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) { const cx = -0.24 + i * 0.12, cy = j * 0.085 + (i % 2) * 0.03; ctx.moveTo(cx + 0.045, cy - 0.04); ctx.quadraticCurveTo(cx - 0.02, cy, cx + 0.045, cy + 0.04); }
				ctx.stroke();
			} else if (key === 'sturgeon') {
				ctx.fillStyle = '#f3dfa6'; ctx.beginPath(); for (let i = 0; i < 9; i++) { const cx = -0.3 + i * 0.068; ctx.moveTo(cx - 0.02, -0.012); ctx.lineTo(cx, -0.036); ctx.lineTo(cx + 0.02, -0.012); ctx.lineTo(cx, 0.008); } ctx.fill();
				ctx.strokeStyle = k.c[0]; ctx.lineWidth = 0.009; ctx.beginPath(); ctx.moveTo(0.42, 0.022); ctx.lineTo(0.41, 0.06); ctx.moveTo(0.39, 0.028); ctx.lineTo(0.38, 0.065); ctx.stroke();
			}
			// gill, eye
			const e = key === 'sturgeon' ? 0.6 : 1;
			ctx.strokeStyle = 'rgba(15,30,50,.25)'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.arc(0.2, 0, k.hh * 0.62, -1.1, 1.1); ctx.stroke();
			ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.345, -k.hh * 0.24, 0.043 * e, 0, 7); ctx.fill();
			ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0.353, -k.hh * 0.24, 0.027 * e, 0, 7); ctx.fill();
		}
		ctx.restore();
	};

	const drawSky = (p, t) => {
		const { w, h, surf } = W;
		// two stacked fades: golden hour → dusk → night
		const a = clamp(p * 2, 0, 1), b = clamp(p * 2 - 1, 0, 1);
		const layers = b > 0 ? [1, 2, b] : [0, 1, a];
		for (const [g, y, hh] of [[G.sky, 0, surf], [G.sea, surf, h - surf]]) {
			ctx.fillStyle = g[layers[0]]; ctx.fillRect(0, y, w, hh);
			ctx.globalAlpha = layers[2]; ctx.fillStyle = g[layers[1]]; ctx.fillRect(0, y, w, hh); ctx.globalAlpha = 1;
		}
		if (b > 0) {
			ctx.fillStyle = '#fff';
			for (const st of G.stars) { ctx.globalAlpha = b * (0.45 + 0.4 * (calm ? 0.5 : Math.sin(t * 1.5 + st[0]))); ctx.fillRect(st[0], st[1], st[2], st[2]); }
			ctx.globalAlpha = 1;
		}
		// the sun sets as the trip runs out, then a crescent moon
		const sx = w * 0.7, sy = lerp(surf * 0.5, surf + 20, clamp(p * 1.45, 0, 1));
		if (sy < surf + 18) {
			ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, surf); ctx.clip();
			ctx.fillStyle = 'rgba(255,214,150,.16)'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(sx, sy, 24, 0, 7); ctx.fill();
			ctx.fillStyle = p < 0.35 ? '#fff0cd' : '#ffcf94'; ctx.beginPath(); ctx.arc(sx, sy, 15, 0, 7); ctx.fill();
			ctx.restore();
		}
		if (b > 0.05) {
			const mx = w * 0.5, my = surf * 0.42;
			ctx.globalAlpha = b; ctx.fillStyle = '#f8f1d8'; ctx.beginPath(); ctx.arc(mx, my, 9, -1.35, 2.2); ctx.quadraticCurveTo(mx + 5, my + 2, mx + 2, my - 8.8); ctx.fill(); ctx.globalAlpha = 1;
		}
		ctx.globalAlpha = 0.92;
		ctx.fillStyle = p < 0.5 ? '#6d6690' : '#3a3f6b'; ctx.fill(G.peak);
		ctx.fillStyle = p < 0.5 ? '#ffeede' : '#a9b4d4'; ctx.fill(G.snow);
		ctx.globalAlpha = 1;
		ctx.fillStyle = p < 0.5 ? '#4f5a80' : '#28325a'; ctx.fill(G.far);
		ctx.fillStyle = p < 0.5 ? '#2f4a63' : '#17233f'; ctx.fill(G.near);
		return { sx, a: 1 - b };
	};
	const drawSea = (t, sun) => {
		const { w, h, surf } = W;
		if (sun.a > 0.02) {
			// light path under the sun
			ctx.fillStyle = '#ffdca8';
			for (let i = 0; i < 5; i++) { const ww = 30 - i * 4 + (calm ? 0 : Math.sin(t * 2 + i) * 5); ctx.globalAlpha = sun.a * (0.42 - i * 0.075); ctx.fillRect(sun.sx - ww / 2, surf + 3 + i * 5, ww, 1.6); }
			// slanted rays
			ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.045 * sun.a;
			ctx.beginPath(); for (let i = 0; i < 4; i++) { const x = w * (0.12 + i * 0.25); ctx.moveTo(x, surf); ctx.lineTo(x + 24, surf); ctx.lineTo(x - 30, h); ctx.lineTo(x - 92, h); ctx.closePath(); } ctx.fill();
			ctx.globalAlpha = 1;
		}
		ctx.strokeStyle = 'rgba(2,10,28,.42)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath();
		for (const wd of G.weeds) for (let i = 0; i < wd.n; i++) { const x = wd.x + i * 5, hh = wd.h * (1 - i * 0.18), sw = calm ? 2 : Math.sin(t * 1.1 + wd.x + i) * 5; ctx.moveTo(x, h - 11); ctx.quadraticCurveTo(x - sw, h - 11 - hh * 0.5, x + sw, h - 11 - hh); }
		ctx.stroke();
		ctx.fillStyle = '#1b2c47'; ctx.fill(G.sand);
	};
	const waveY = (x, t) => W.surf + Math.sin(x / 19 + (calm ? 0 : t * 1.7)) * 1.6;
	const drawWaves = (t) => {
		ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
		for (let x = 0; x <= W.w + 8; x += 8) ctx.lineTo(x, waveY(x, t));
		ctx.stroke();
	};

	/* Korosh in his wooden boat; drawn facing right with the rod tip at (0, −34) over the hook. */
	const drawBoat = (t, night) => {
		const bob = calm ? 0 : Math.sin(t * 1.7) * 1.4;
		const pull = s && s.bite ? 5 + (calm ? 0 : Math.sin(t * 24) * 1.2) : 0;
		const sd = s ? s.sd : 1;
		const flip = Math.abs(sd) < 0.12 ? (sd < 0 ? -0.12 : 0.12) : sd;
		ctx.save();
		ctx.translate(s ? s.hx : W.w / 2, W.surf + bob);
		ctx.scale(flip, 1);
		ctx.translate(-46, 0);
		if (night > 0) { ctx.globalAlpha = night * 0.22; ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(-31, -23, 26, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(-31, -23, 14, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
		// lantern on the stern
		ctx.strokeStyle = '#3b2a20'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(-34, -30); ctx.lineTo(-31, -30); ctx.stroke();
		ctx.fillStyle = night > 0.1 ? '#ffe29a' : '#d8c49a'; ctx.beginPath(); ctx.roundRect(-34, -28, 6, 8, 2); ctx.fill();
		// crate: fills with the catch
		const n = s ? Math.min(4, Math.ceil(s.n / 4)) : 0;
		ctx.fillStyle = '#cfdce8'; ctx.beginPath(); for (let i = 0; i < n; i++) { const x = -23 + i * 4; ctx.moveTo(x, -10); ctx.lineTo(x - 2.4, -17); ctx.lineTo(x, -15.4); ctx.lineTo(x + 2.4, -17); ctx.closePath(); } ctx.fill();
		ctx.fillStyle = '#8b5e3c'; ctx.fillRect(-26, -12, 18, 8);
		// rod
		ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, -13); ctx.quadraticCurveTo(30, -36 + pull * 0.4, 46, -34 + pull); ctx.stroke();
		// Korosh: blue overshirt, navy tee, curls, black sunglasses
		ctx.fillStyle = '#3f7fd0'; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.quadraticCurveTo(-7, -20, 1, -20.5); ctx.quadraticCurveTo(8, -20, 7, -3); ctx.closePath(); ctx.fill();
		ctx.fillStyle = '#152238'; ctx.beginPath(); ctx.moveTo(1, -20); ctx.lineTo(5.4, -18.5); ctx.lineTo(5, -4); ctx.lineTo(1.6, -4); ctx.closePath(); ctx.fill();
		ctx.strokeStyle = '#3572c0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(4, -10.5); ctx.lineTo(9, -13); ctx.stroke();
		ctx.fillStyle = '#e2ab84'; ctx.beginPath(); ctx.arc(10, -13.4, 1.9, 0, 7); ctx.fill(); ctx.fillRect(0, -23, 4, 4);
		ctx.beginPath(); ctx.ellipse(2.6, -27, 5, 5.6, 0, 0, 7); ctx.fill();
		ctx.fillStyle = '#17120f'; ctx.beginPath();
		for (const [x, y, r] of [[-2.6, -27, 3.1], [-2.4, -31, 3.5], [1, -33.4, 3.6], [4.8, -32.6, 3], [-1.6, -23.8, 2.3]]) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.fill();
		ctx.beginPath(); ctx.roundRect(3.2, -29.2, 5, 3.2, 1); ctx.fill(); ctx.fillRect(-1, -28.7, 5, 1);
		// hull
		ctx.fillStyle = '#7c4a2a'; ctx.beginPath(); ctx.moveTo(-40, -8); ctx.quadraticCurveTo(-4, 0, 34, -11); ctx.quadraticCurveTo(29, 7, 16, 8); ctx.lineTo(-26, 8); ctx.quadraticCurveTo(-37, 6, -40, -8); ctx.fill();
		ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-38.6, -4.4); ctx.quadraticCurveTo(-4, 3.6, 32, -7); ctx.stroke();
		ctx.strokeStyle = 'rgba(45,22,10,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-34, 2.6); ctx.quadraticCurveTo(-4, 6, 26, 1); ctx.stroke();
		ctx.restore();
		return W.surf + bob - 34 + pull;
	};
	const drawHook = (tip, t, night) => {
		const hx = s ? s.hx : W.w / 2;
		const tug = s && s.bite && !calm ? Math.sin(t * 19) * 2.4 : 0;
		const y = seaY(s ? s.hd : REST);
		ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(0.8, 1.1 * W.px);
		ctx.beginPath(); ctx.moveTo(hx, tip); ctx.quadraticCurveTo(hx + tug, (tip + y) / 2, hx + tug, y - 6); ctx.stroke();
		if (s && (s.bite || (s.reel && !s.reel.out))) {
			const f = (s.bite || s.reel).f, k = KINDS[f.key], len = k.w * f.size;
			drawFish(f.key, hx + tug, y + (k.junk ? 6 : len * 0.42), len, f.dir, k.junk ? 0 : -1.35 * f.dir + (calm ? 0 : Math.sin(t * 17) * 0.16), t * 3);
			return;
		}
		ctx.fillStyle = `rgba(255,236,170,${0.1 + night * 0.12})`; ctx.beginPath(); ctx.arc(hx, y, 13, 0, 7); ctx.fill();
		ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(hx, y - 6); ctx.lineTo(hx, y + 1); ctx.arc(hx - 3.4, y + 1, 3.4, 0, Math.PI * 0.95); ctx.stroke();
		ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(hx, y - 7, 2.4, 0, 7); ctx.fill();
	};
	/* a landed fish hops from the water into the crate */
	const drawHop = (t) => {
		const r = s.reel;
		if (!r || !r.out) return;
		const p = clamp((r.t - 0.66) / 0.34, 0, 1), f = r.f, len = KINDS[f.key].w * f.size * lerp(1, 0.55, p);
		drawFish(f.key, lerp(s.hx, s.hx - s.sd * 63, p), W.surf - 10 - Math.sin(p * Math.PI) * 38, len, -s.side, -s.side * lerp(-0.9, 0.9, p) * -1, t * 3);
	};

	const drawGauge = () => {
		const b = s.bite, u = W.px;
		const w = Math.min(230 * u, W.w - 16 * u), h = 62 * u;
		const x = clamp(s.hx - w / 2, 8 * u, W.w - w - 8 * u);
		const hy = seaY(s.hd);
		const y = hy - h - 20 * u > W.surf + 6 * u ? hy - h - 20 * u : Math.min(W.h - h - 8 * u, hy + b.k.w * b.f.size + 14 * u);
		pill(x, y, w, h, 14 * u, 'rgba(8,16,36,.86)');
		if (b.bad > 0) { ctx.strokeStyle = `rgba(251,113,133,${b.bad / 0.35})`; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14 * u); ctx.stroke(); }
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; font(15, 900); ctx.fillText(b.k.name, x + w - 14 * u, y + 18 * u);
		ctx.textAlign = 'left';
		if (b.miss) { ctx.fillStyle = '#fda4af'; font(13); ctx.fillText('فقط یک فرصت دیگر', x + 14 * u, y + 18 * u); }
		else if (b.k.hits > 1) for (let i = 0; i < b.k.hits; i++) { ctx.fillStyle = i < b.hit ? '#34d399' : 'rgba(255,255,255,.24)'; ctx.beginPath(); ctx.arc(x + (20 + i * 15) * u, y + 18 * u, 4.6 * u, 0, 7); ctx.fill(); }
		else { ctx.fillStyle = '#a7c5e6'; font(13); ctx.fillText('روی سبز بزن', x + 14 * u, y + 18 * u); }
		const bx = x + 14 * u, bw = w - 28 * u, by = y + 35 * u, bh = 14 * u, mid = bx + bw / 2;
		pill(bx, by, bw, bh, bh / 2, 'rgba(255,255,255,.14)');
		const zw = b.zone * bw, zx = mid + (b.z * bw) / 2;
		pill(zx - zw / 2, by, zw, bh, 5 * u, b.flash > 0 ? '#a7f3d0' : '#10b981');
		pill(zx - zw * 0.18, by, zw * 0.36, bh, 3 * u, '#bbf7d0');
		pill(mid + (b.n * bw) / 2 - 2.5 * u, by - 5 * u, 5 * u, bh + 10 * u, 2.5 * u, '#fff');
	};
	const drawOrder = () => {
		const o = orderNow(), k = KINDS[o[0]], u = W.px;
		const w = 158 * u, h = 46 * u, x = W.w - w - 10 * u, y = 10 * u;
		pill(x, y, w, h, 14 * u, s.orderT > 0 ? 'rgba(6,78,59,.88)' : 'rgba(8,16,36,.62)');
		drawFish(o[0], x + w - 25 * u, y + h / 2, 34 * u, -1);
		ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
		ctx.fillStyle = '#c3d6ec'; font(12); ctx.fillText('سفارش', x + w - 50 * u, y + 14 * u);
		ctx.fillStyle = '#fff'; font(14, 900); ctx.fillText(k.name, x + w - 50 * u, y + 32 * u);
		for (let i = 0; i < o[1]; i++) { ctx.fillStyle = i < s.got ? '#34d399' : 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x + (15 + i * 13) * u, y + 32 * u, 4.4 * u, 0, 7); ctx.fill(); }
		ctx.textAlign = 'left'; ctx.fillStyle = '#fde68a'; font(12); ctx.fillText(plus(o[2]), x + 11 * u, y + 14 * u);
	};
	/* centred text on a dark pill; breaks into two lines when the stage is narrow */
	const note = (text, y, color, px, alpha = 1) => {
		const u = W.px;
		font(px, 700);
		let lines = [text];
		const max = W.w - 44 * u;
		if (ctx.measureText(text).width > max) {
			const words = text.split(' ');
			let cut = 1;
			while (cut < words.length - 1 && ctx.measureText(words.slice(0, cut + 1).join(' ')).width < max * 0.72) cut++;
			lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
		}
		const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 28 * u, lh = px * 1.55 * u, h = lh * lines.length + 10 * u;
		ctx.globalAlpha = alpha;
		pill(W.w / 2 - w / 2, y - h / 2, w, h, 14 * u, 'rgba(8,16,36,.72)');
		ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
		lines.forEach((l, i) => ctx.fillText(l, W.w / 2, y - h / 2 + 5 * u + lh * (i + 0.5)));
		ctx.globalAlpha = 1;
	};

	const draw = () => {
		if (!G) return;
		ctx.setTransform((view.dpr * view.scale) / W.k, 0, 0, (view.dpr * view.scale) / W.k, 0, 0);
		ctx.direction = 'rtl';
		const t = s ? s.t : 0, p = s ? progress() : 0, night = clamp(p * 2.2 - 1.1, 0, 1), u = W.px;
		const sun = drawSky(p, t);
		drawSea(t, sun);
		if (s) for (const f of s.fish) drawFish(f.key, f.x, fishY(f), KINDS[f.key].w * f.size, KINDS[f.key].junk ? 1 : f.dir, KINDS[f.key].junk && !calm ? Math.sin(t + f.wob) * 0.25 : 0, t + f.wob);
		drawWaves(t);
		const tip = drawBoat(t, night);
		drawHook(tip, t, night);
		if (!s) return;
		drawHop(t);
		for (const q of fx.list) { ctx.globalAlpha = q.life / q.max; ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * 0.55, 0, 7); ctx.fill(); }
		ctx.globalAlpha = 1;
		if (s.bite) drawGauge();
		ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
		for (const f of s.floats) { ctx.globalAlpha = Math.min(1, f.life * 2.5); font(f.size, 900); ctx.lineWidth = 4 * u; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,16,36,.6)'; ctx.strokeText(f.t, f.x, f.y); ctx.fillStyle = f.c; ctx.fillText(f.t, f.x, f.y); }
		ctx.globalAlpha = 1;
		drawOrder();
		const low = W.h - 34 * u;
		if (s.phase === 'end') note('آفتاب رفت؛ وقت برگشتن است', W.surf + W.sea * 0.4, '#fde68a', 19);
		else if (s.left <= 10 && s.left > 0) {
			const fr = s.left % 1;
			ctx.globalAlpha = 0.55 + fr * 0.45; font(34 + (calm ? 0 : fr * 6), 900); ctx.textAlign = 'left'; ctx.fillStyle = '#fecdd3';
			ctx.fillText(fa(Math.ceil(s.left)), 16 * u, 34 * u); ctx.globalAlpha = 1;
		}
		if (s.phase === 'end') return;
		if (s.msg) note(s.msg.t, low, s.msg.c, 15, Math.min(1, s.msg.life * 3));
		else if (s.bite && s.bites <= 2) note(api.touch ? 'وقتی خط سفید روی سبز است، ضربه بزن' : 'وقتی خط سفید روی سبز است، کلیک کن یا Space بزن', low, '#fff', 15);
		else if (!s.n && !s.bites && s.t < 14) note(api.touch ? 'انگشتت را در آب نگه دار و قلاب را ببر جلوی ماهی' : 'موس را در آب نگه دار یا با جهت‌نماها قلاب را ببر جلوی ماهی', low, '#fff', 15);
	};

	/* ---- lifecycle ---- */
	const loop = createLoop((dt) => {
		update(dt);
		if (loop.running || s.phase === 'end') draw();
	});
	const begin = () => {
		dropInput();
		fx.clear();
		s = newRun();
		for (let i = 0, n = crowd(); i < n; i++) spawn(true);
		api.setScore(0);
		api.hud({ level: 0, levelLabel: 'صید' });
		hud();
	};
	ready = true;
	fit();
	loadFont().then(() => ready && !loop.running && draw());

	const inst = {
		start() { begin(); loop.stop(); loop.start(); },
		pause() { loop.stop(); dropInput(); },
		resume() { if (s && !(s.phase === 'end' && s.endT <= 0)) loop.start(); },
		destroy() { ready = false; loop.stop(); L.off(); fx.clear(); cv.destroy(); if (current === inst) current = null; },
		serialize() {
			if (!s) return null;
			const { t, left, score, hd, n, by, perfect, lost, boots, streak, bestStreak, best, order, got, orders, moved, bites, rareAt, schoolAt } = s;
			// a hooked fish goes back to the water: nothing is lost or won by a reload
			const fish = (s.bite ? s.fish.concat({ ...s.bite.f, x: -30, dir: 1 }) : s.fish).map((f) => [f.key, +(f.x / W.w).toFixed(3), +f.d.toFixed(3), f.dir, +f.size.toFixed(2)]);
			return { v: 1, hx: s.hx / W.w, fish, t, left, score, hd: s.reel ? REST : hd, n, by, perfect, lost, boots, streak, bestStreak, best, order, got, orders, moved, bites, rareAt, schoolAt };
		},
		restore(d) {
			if (!d || d.v !== 1 || !(d.left <= TIME * 2)) throw new Error('bad snapshot');
			const { v, fish, hx, ...rest } = d;
			s = Object.assign(newRun(), rest);
			s.hx = clamp(hx, 0, 1) * W.w;
			for (const [key, x, y, dir, size] of fish) if (KINDS[key]) addFish(key, { x: x * W.w, d: y, dir, size });
			api.hud({ level: s.n, levelLabel: 'صید' });
			hud();
			draw();
		},
		get state() { return s; }, // read-only hook for the QC scripts
		world: W,
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
