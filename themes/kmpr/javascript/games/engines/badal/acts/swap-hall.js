/**
 * «راهروی چرخان» — the film of the director who wants no special effects and three kinds of time, played by the rule of swap.js. On the screen:
 * a hotel corridor in a dream; the hero runs up its wall, walks on its ceiling, falls slowly into water and swims through the air.
 * The temper of this director: TIME DOES NOT RUN EVENLY. A shot in slow time crawls over the storyboard, one in fast time races: who counts
 * seconds is lost, only the storyboard tells when the cut comes.
 * Behind the scenes: the corridor is a painted disc that a crank turns; for the ceiling the camera is simply put on its head; the water is
 * a washing tub; and the spinning top of the last picture has to be kept spinning by hand.
 */
import { TAU, lerp, clamp, lin, rr, dot, path, line } from '../art.js';
import { p as P, e as E } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease } from './kit.js';
import { A, corridor, THING, spintop } from './film-art.js';
import { text, double, shy, crew, mic, hall, ladder, pair, camera, label, keep, note } from './studio.js';

const STAR = ACTORS.leo, DBL = double(STAR), SHY = shy(STAR), Q = Math.PI / 2;
const MAID = { ...crew('#fff', ['#f4f0ea', '#c3cbd8']), mouth: ['smile', 190, '#7c2f2c', 12] };
const cup = () => { P('M-13-24H13L10 4H-10Z', '#fff'); E(0, -24, 13, 4, '#c8956a'); P('M13-18Q26-16 22-6 18-2 11-4L12-9Q17-8 18-12 18-15 13-14Z', '#fff'); };
const drops = (g, x, y, r, k, n = 9, c = 'rgba(160,220,255,.9)') => { for (let i = 0; i < n; i++) { const a = -Math.PI * (0.12 + (0.76 * i) / (n - 1)), d = r * k * (0.6 + ((i * 37) % 10) / 14); dot(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 1.2 + k * k * r * 0.5, 4 + (i % 3) * 2, 5 + (i % 2) * 3, c); } };
const stars = (g, x, y, t, r = 26) => { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.26, 3.5, 3.5, '#ffe169'); } };
const tub = (g, x, y, z, full, t) => { g.save(); g.translate(x, y); g.scale(z, z); path(g, [[-46, -30], [46, -30], [36, 0], [-36, 0]], lin(g, 0, -30, 0, 0, '#ff8a7a', '#c8382c')); if (full) { dot(g, 0, -29, 44, 6, '#8fe3ff'); dot(g, -10 + Math.sin(t * 3) * 8, -30, 14, 2.4, 'rgba(255,255,255,.7)'); } else dot(g, 0, -29, 44, 6, '#8a2420'); rr(g, -50, -34, 100, 6, 3, '#ffb0a4'); g.restore(); };
const clock = (g, x, y, r, a) => { dot(g, x, y, r, r, '#fff6da'); g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = '#5e3020'; g.lineWidth = 4; g.stroke(); line(g, [[x, y], [x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74]], '#2c1a1a', 3); line(g, [[x, y], [x + Math.cos(a / 12) * r * 0.5, y + Math.sin(a / 12) * r * 0.5]], '#2c1a1a', 4); };
/** The top on its little table; k = 0 spinning well … 1 lying down. */
const table = (g, x, y, z, k, t) => { g.save(); g.translate(x, y); g.scale(z, z); rr(g, -34, 0, 68, 9, 4, '#8a4a30'); rr(g, -5, 9, 10, 60, 2, '#643322'); g.translate(k >= 1 ? 12 : Math.sin(t * 9) * 3 * k, -14); g.rotate(k >= 1 ? 1.35 : Math.sin(t * 7) * 0.5 * k); spintop(g, k >= 1 ? 0 : t * (1 - k * 0.7)); g.restore(); };

/** A close-up: [where he stands (0–1), which way he looks, arms, mood] */
const CLOSE = {
	top: [0.4, 1, [0.25, 0.25], 'cool'],
	cup: [0.42, 1, [2.2, 0.2], 'cool'],
	nap: [0.5, 1, [0.2, 0.2], 'happy'],
	wake: [0.5, 1, [2.6, 2.5], 'shout'],
	end: [0.4, 1, [0.25, 0.25], 'cool'],
};
const MIND = { nap: 0.22, cup: -0.08 }; // how he leans in a close-up

export const FILM = (n) => {
	const slow = n ? 0.42 : 0.5, fast = n ? 2 : 1.6;
	const shots = [
		['top', 0, 3, 'فرفره را نگاه کن… خودش…', n ? [['crank', 0.5], ['maid', 1, 2]] : ['crank', 0.5]],
		['wall', 1, 3.4, 'راهرو چرخید! بدل! روی دیوار بدو!'],
		['cup', 0, 3 * slow, 'زمان کند شد… قهوهٔ خودش… آهسته…', [['cam', 0.4], ['maid', 1.1, 1.7]], { rate: slow }],
		['ceil', 1, 3.4, 'سقف! بدل! روی سقف راه برو!'],
		['nap', 0, 2.3 * fast, 'زمان تند! خوابِ خودش! زود!', ['tub', 0.3], { rate: fast }],
		['kick', 1, 3.2 * slow, 'ضربه! بدل! آهسته بیفت توی آب!', null, { rate: slow }],
		['wake', 0, 2.4, 'بیدار شد. خودش. خیس.', ['mic', 0.3, 1.7]],
		['float', 1, 3.2, 'بی‌وزنی! بدل! توی هوا شنا کن!'],
		['end', 0, 3.4, 'فرفره… می‌افتد یا نه؟ … کات.', ['spin', 0.5, 1.9]],
	];
	/** The corridor seen from its end, turned by a; leaves the context in the units of the room (the caller restores). */
	const room = (g, W, H, a, s = 0.9) => { g.fillStyle = '#241412'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.save(); g.rotate(a * 0.6); for (let i = 4; i > 0; i--) { const q = A * s * (1.1 + i * 0.5); g.fillStyle = i % 2 ? '#2c1916' : '#351e1a'; g.fillRect(-q * 1.7, -q, q * 3.4, q * 2); } g.restore(); g.scale(s, s); g.rotate(a); const L = corridor(); g.drawImage(L.c, -A - 20, -A - 20, L.w, L.h); };
	const put = (g, kind, x, y, a, z = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); THING[kind](g); g.restore(); };
	const things = (g) => { put(g, 'lamp', 0, -A, Math.PI); put(g, 'vase', A * 0.62, A, 0); put(g, 'case', -A, A * 0.3, Q); put(g, 'cart', -A * 0.6, A, 0); };
	const dream = (g, W, H, rate) => { if (rate === 1) return; g.fillStyle = rate < 1 ? 'rgba(70,140,255,.17)' : 'rgba(255,80,60,.14)'; g.fillRect(0, 0, W, H); };
	return {
		boss: 'nolan', star: 'leo', shots, GOOD: ['wall', 'ceil', 'kick', 'float'], OUCH: ['notub', 'nocrank'], HEY: { maid: 'click', spin: 'tick' },
		how: 'زمان در این خواب گاهی کند است و گاهی تند: ثانیه نشمار، به نوار نگاه کن.',
		PREP: { crank: 'nocrank', cam: 'nocam', tub: 'notub' },
		TAG: { crank: 'هندل را بچرخان', cam: 'دوربین را سر و ته کن', tub: 'تشت را پر کن', spin: 'فرفره را بچرخان', maid: 'نظافت‌چی!', mic: 'میکروفون!' },
		DONE: { crank: 'راهرو می‌چرخد!', cam: 'سقف آماده!', tub: 'آب آماده!', spin: 'می‌چرخد!', maid: 'بعداً!', mic: 'میکروفون بالا!' },
		HALL: { nocrank: ['راهرو نچرخید! با کله رفت توی دیوار!', 'دیوار که صاف بود!'], nocam: ['این که روی زمین راه می‌رود!', 'سقف کو؟ من سقف ندیدم!'], notub: ['آخ! آب کو؟', 'این ضربه واقعی بود!'], spin: ['فرفره افتاد! پس خواب نبود!', 'خب، تکلیف پایانش معلوم شد!'], maid: ['نظافت‌چی هم خواب می‌بیند؟', 'ملافه‌ها را کجا می‌برد؟'] },
		SCOLD: { nocrank: ['راهرو نچرخید! هندل‌چی کجاست؟!'], nocam: ['این که کف است، سقف نیست! دوربین!'], notub: ['تشت کو؟! ضربهٔ بدون آب؟'], spin: ['فرفره افتاد! حالا همه می‌فهمند!'], maid: ['نظافت‌چی توی خوابِ من چه می‌کند؟!'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, u, sec, on, t, evs, rate }) {
			const C = CLOSE[id];
			if (C) {
				const [fx, dir, arms, mood] = C, slowly = id === 'cup';
				keep(g, `hall${id === 'nap' ? 1 : 0}${Math.round(W)}`, W, H, (c) => { c.fillStyle = '#241412'; c.fillRect(0, 0, W, H); const L = corridor(), z = id === 'nap' ? 1.9 : 2.5; c.drawImage(L.c, W / 2 - (L.w * z) / 2 - 60, H * 0.5 - (L.h * z) / 2 + (id === 'nap' ? 40 : 110), L.w * z, L.h * z); c.fillStyle = 'rgba(30,10,10,.3)'; c.fillRect(0, 0, W, H); });
				if (id === 'top' || id === 'end') table(g, W * 0.8, 196, 2.3, id === 'end' ? (evs.spin.bad ? 1 : evs.spin.p) : 0, t);
				if (id === 'nap') { clock(g, W * 0.16, 74, 34, sec * 9); for (let i = 0; i < 3; i++) { const q = (sec * 0.5 + i / 3) % 1; g.globalAlpha = 1 - q; text(g, 'z', W * 0.66 + q * 60 + i * 8, 110 - q * 70, 20 + q * 22, '#fff'); g.globalAlpha = 1; } }
				figure(g, on ? DBL : STAR, W * fx + (slowly && !on ? Math.sin(sec * 3) * 6 : 0), H + 205 + (slowly && !on ? Math.sin(sec * 2.2) * 8 : 0), 3.1, { dir, turn: on ? 4 : 12, lean: on ? 0 : MIND[id] || 0, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, arms[1]] : arms, mood: on ? 'happy' : mood, t, prop: slowly && !on ? cup : null });
				if (slowly && !on) for (let i = 0; i < 5; i++) dot(g, W * 0.66 + i * 26 + Math.sin(sec * 2 + i) * 8, 52 + ((i * 41) % 60) + Math.cos(sec * 1.6 + i * 2) * 10, 5, 6, 'rgba(200,149,106,.9)');
				if (id === 'wake' && !on) drops(g, W * fx, 84, 150, (t * 0.9) % 1, 9);
				return dream(g, W, H, rate);
			}
			const who = on ? SHY : STAR, z = 0.68;
			if (id === 'wall') {
				// the corridor turns a quarter, and what was its wall comes under his feet
				const turns = evs.crank.done >= 0, a = turns ? ease(u * 1.05) * Q : Math.sin(sec * 1.4) * 0.05, q = stride(sec * 16);
				room(g, W, H, a, 0.84); things(g); g.rotate(-a);
				if (turns) figure(g, who, -Math.sin(a * 2) * 26, A / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) - 4 - q.bounce * 0.5, z, { ...q, lean: 0.12 + Math.sin(a * 2) * 0.3, lift: 6, mood: 'shout', t });
				else if (u < 0.5) figure(g, who, lerp(-0.5 * A, A - 24, u * 2), A - q.bounce * 0.5, z, { ...q, lean: 0.15, mood: 'shout', t });
				else { figure(g, who, A - 30, A, z, { lean: -0.35, arms: [2.6, 2.4], legs: [0.9, 0.5], mood: 'dizzy', t }); stars(g, A - 30, A - 100, t); }
				g.restore();
				if (!turns && u > 0.5) note(g, W / 2 + A * 0.5, 70, 'بوم!', 20);
			} else if (id === 'ceil') {
				const flipped = evs.cam.done >= 0, q = stride(sec * 9, 0.6), x = lerp(-A * 0.5, A * 0.45, u);
				room(g, W, H, Math.sin(sec * 1.2) * 0.05, 0.84); things(g);
				g.save(); g.translate(x, flipped ? -A : A); g.rotate(flipped ? Math.PI : 0); figure(g, who, 0, -q.bounce * 0.4, z, { ...q, dir: flipped ? -1 : 1, mood: flipped ? 'cool' : 'happy', t }); g.restore();
				g.restore();
				if (!flipped) note(g, W / 2, 96, 'این که کف است!');
			} else if (id === 'kick') {
				const wet = evs.tub.done >= 0, k = clamp(u / 0.62, 0, 1), in2 = u > 0.62, sp = clamp((u - 0.62) / 0.38, 0, 1);
				room(g, W, H, 0); things(g);
				rr(g, -74, A - 62, 12, 62, 3, '#8a4a30'); rr(g, -92, A - 66, 44, 8, 3, '#b3323a');
				if (!in2) { g.save(); g.translate(lerp(-70, 0, k * k), lerp(A - 62, A - 34, k * k)); g.rotate(-k * 1.5); figure(g, who, 0, 0, z, { arms: [2.6, 2.4], legs: [0.7, 0.2], lift: 10, mood: 'shout', t, ground: false }); g.restore(); }
				else if (!wet) { figure(g, who, 10, A + 2, z, { lean: -1.5, arms: [2.6, 2.4], mood: 'dizzy', t, ground: false }); stars(g, -40, A - 40, t); }
				if (wet) { g.save(); g.translate(0, A); tub(g, 0, 0, 1.5, true, t); g.restore(); if (in2) { for (const d2 of [-1, 1]) line(g, [[d2 * 12, A - 44], [d2 * 20, A - 84 - sp * 6]], STAR.legs[1], 9); drops(g, 0, A - 46, 150, sp, 11); } }
				g.restore();
			} else {
				const a = Math.sin(sec * 0.8) * 0.12, x = Math.sin(sec * 0.9) * 30, y = Math.cos(sec * 1.1) * 16 - 10;
				room(g, W, H, a);
				put(g, 'case', -A * 0.5 + Math.sin(sec) * 10, -A * 0.3, sec * 0.7); put(g, 'vase', A * 0.56, A * 0.2 + Math.cos(sec) * 12, -sec * 0.5); put(g, 'lamp', 0, -A, Math.PI);
				g.save(); g.translate(x, y + 30); g.rotate(1.25 + Math.sin(sec * 1.3) * 0.25); figure(g, who, 0, 60, z, { arms: [2.2 + Math.sin(sec * 5) * 0.9, 2.2 - Math.sin(sec * 5) * 0.9], legs: [Math.sin(sec * 6) * 0.5, -Math.sin(sec * 6) * 0.5], lift: 8, mood: 'happy', t, ground: false }); g.restore();
				g.restore();
			}
			dream(g, W, H, rate);
		},
		/** What has come into the picture although it should not. */
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'maid') { const x = lerp(W + 110, W * 0.76, p); g.save(); g.translate(x - 76, H - 4); g.scale(2.6, 2.6); THING.cart(g); g.restore(); figure(g, MAID, x, H + 150, 2.3, { dir: -1, turn: 10, arms: [1.4, 0.3], mood: 'happy', t }); } },
		/** Where a thing is on the set (for the finger). */
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, bh = Math.min(F - 44, 240); return k === 'crank' ? [cx + 96, F - bh + 26] : k === 'cam' ? [Math.max(cx - 158, 22) + 6, F - 62] : k === 'tub' ? [cx + 84, F - 20] : k === 'spin' ? [cx + 58, F - 62] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : [lerp(W + 30, cx + 70, e.p), F - 44]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
			const ck = evs.crank, cm = evs.cam, tb = evs.tub, Z = 0.9, C = CLOSE[id];
			const flip = cm.done < 0 || past.ceil ? 0 : ease(cm.done * 2), ang = (id === 'wall' && ck.done >= 0 ? ease(u * 1.05) * Q : 0) + flip * Math.PI; // the painted corridor is a disc: the crank turns it, and for the ceiling it hangs upside down
			const L = hall(g, W, H, low, (g, bw, bh) => { g.fillStyle = '#241412'; g.fillRect(0, 0, bw, bh); const R = corridor(), z = (bh / R.h) * 1.34; g.translate(bw / 2, bh / 2); g.rotate(ang); g.drawImage(R.c, (-R.w * z) / 2, (-R.h * z) / 2, R.w * z, R.h * z); }), { F, cx, by, bh, mid } = L;
			// the crank that turns the corridor, and its belt
			const wx = cx + 96, wy = by + 26, spin = ck.done >= 0 && (id === 'wall' || id === 'top') ? (id === 'wall' ? u * 14 : t * 5) : 0.6;
			line(g, [[wx, wy], [cx + 6, by + bh / 2]], 'rgba(232,217,176,.5)', 2);
			dot(g, wx, wy, 15, 15, '#8a4a30'); dot(g, wx, wy, 5, 5, '#ffd98a'); line(g, [[wx, wy], [wx + Math.cos(spin) * 20, wy + Math.sin(spin) * 20]], '#c9ced8', 5); dot(g, wx + Math.cos(spin) * 20, wy + Math.sin(spin) * 20, 5, 5, '#d8302c');
			if (ck.done < 0 && !past.wall) text(g, 'z Z', wx + 22, wy - 20 + Math.sin(t * 2) * 3, 13, 'rgba(255,255,255,.6)');
			// the tub that is the lake
			const tx = id === 'kick' && tb.done >= 0 ? lerp(cx + 84, mid + 44, ease(sec * 3)) : cx + 84;
			if (!past.kick || id === 'kick') tub(g, tx, F, 0.72, tb.done >= 0, t);
			if (id === 'kick') { rr(g, mid - 12, F - 40, 24, 40, 3, '#b98a54'); rr(g, mid - 18, F - 44, 36, 7, 3, '#8a6a44'); }
			// the top on its stool
			if (id === 'top' || id === 'end') table(g, cx + 58, F - 60, 0.86, id === 'end' ? (evs.spin.bad ? 1 : evs.spin.p) : 0, t);
			ladder(g, L, { arms: id === 'float' ? [1.6 + Math.sin(sec * 5) * 0.5, 1.2] : [0.3, 0.3], mood: id === 'float' ? 'happy' : 'cool', t });
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) return figure(g, who, x, F, Z, { dir: C[1], turn: 12, lean: wrong ? 0 : MIND[id] || 0, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, C[2][1]] : C[2], mood: wrong ? 'happy' : C[3], t, prop: id === 'cup' && !wrong ? cup : null });
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'wall') { const q = stride(sec * 16); if (ck.done >= 0 || u < 0.5) return figure(g, who, x, F - q.bounce * 0.6, Z, { ...q, lean: ck.done >= 0 ? 0.12 + Math.sin(ease(u * 1.05) * Math.PI) * 0.3 : 0.15, mood: 'shout', t }); stars(g, x + 10, F - 110, t); return figure(g, who, x + 8, F, Z, { lean: -0.3, arms: [2.6, 2.4], mood: 'dizzy', t }); }
				if (id === 'ceil') { const q = stride(sec * 9, 0.6); return figure(g, who, x, F - q.bounce * 0.4, Z, { ...q, mood: cm.done >= 0 ? 'cool' : 'happy', t }); }
				if (id === 'kick') {
					const q = clamp(u / 0.62, 0, 1), in2 = u > 0.62;
					if (!in2) { g.save(); g.translate(lerp(x, x + 44, q * q), lerp(F - 44, F - 22, q * q)); g.rotate(q * 1.5); figure(g, who, 0, 0, Z, { arms: [2.6, 2.4], legs: [0.7, 0.2], lift: 10, mood: 'shout', t, ground: false }); g.restore(); return; }
					if (tb.done < 0) { stars(g, x + 70, F - 40, t); return figure(g, who, x + 50, F, Z, { lean: 1.5, arms: [2.6, 2.4], mood: 'dizzy', t, ground: false }); }
					for (const d of [-1, 1]) line(g, [[x + 44 + d * 8, F - 24], [x + 44 + d * 14, F - 56]], STAR.legs[1], 8);
					return drops(g, x + 44, F - 26, 70, clamp((u - 0.62) / 0.38, 0, 1), 9);
				}
				// swimming through the air: on his belly on a board with wheels
				rr(g, x - 40, F - 22, 80, 8, 4, '#b98a54'); for (const d of [-28, 28]) dot(g, x + d, F - 8, 7, 7, '#15111f'); line(g, [[x + 40, F - 18], [L.cx + 160, F - 80]], '#e8d9b0', 2);
				g.save(); g.translate(x - 46 + Math.sin(sec * 2) * 10, F - 26); g.rotate(1.45); figure(g, who, 0, 0, Z, { arms: [2.2 + Math.sin(sec * 5) * 0.9, 2.2 - Math.sin(sec * 5) * 0.9], legs: [Math.sin(sec * 6) * 0.4, -Math.sin(sec * 6) * 0.4], mood: 'happy', t, ground: false }); g.restore();
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t, flip);
			if (flip > 0.5 && id !== 'ceil') label(g, Math.max(cx - 158, 22) + 8, F - 104, 'سر و ته', -0.06, 8);
			// guests
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.maid.p > 0) { const x = lerp(W + 30, cx + 70, evs.maid.p); g.save(); g.translate(x - 26, F); g.scale(0.8, 0.8); THING.cart(g); g.restore(); figure(g, MAID, x, F, 0.62, { dir: -1, turn: 10, arms: [1.4, 0.3], mood: 'happy', t }); }
		},
	};
};
