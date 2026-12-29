/**
 * «سنگ غلتان» — the pictures of the first film played by the rule of swap.js: what the screen shows (grand) and what stands on the set (cheap).
 * A shot is [id, who (0 the star, 1 the double), seconds, what the director calls, [thing, after how many seconds, how long]?]. Things are either
 * tricks that have to be made ready while the star is on (PREP), or guests that have to be chased away before they are in the picture.
 */
import { TAU, lerp, clamp, lin, rad, rr, dot, path, line, studs } from '../art.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease } from './kit.js';
import { FLOOR, LOOK, strip, idol, gold, gfx, boulder, ground } from './temple-art.js';
import { text, double, shy, CREW, cat, mic, hall, treadmill, ladder, pair, camera, label } from './studio.js';

const STAR = ACTORS.ford, DBL = double(STAR), SHY = shy(STAR); // on the screen his face is in the shade of the hat

const SHOTS = [
	['idol', 0, 3.2, 'نمای نزدیک! فقط نگاهش کن…'],
	['take', 0, 2.6, 'بردار… آرام… خودش!', ['stone', 0.5]],
	['run', 1, 4, 'سنگ آمد! بدل! بدو!'],
	['face', 0, 2.2, 'نمای نزدیک! ترسِ خودش را می‌خواهم!', ['mat', 0.35]],
	['pit', 1, 3, 'چاله! بدل! بپر!'],
	['smile', 0, 2.1, 'لبخندِ قهرمان! خودش!', ['cat', 0.2, 1.6]],
	['darts', 1, 3, 'تیرها! بدل! سرت را بدزد!'],
	['hat', 0, 2.1, 'کلاه! فقط دستِ خودش!', ['rope', 0.3]],
	['door', 1, 3.2, 'در! بدل! سُر بخور!'],
	['end', 0, 3, 'و… خودش! لبخند! کات!', ['mic', 0.3, 1.7]],
];
const MORE = { idol: ['mic', 1, 1.5], run: null, pit: null }; // the second time more guests come

/** The wall of the temple z times as large, its ground at `floor`. The caller restores. */
const wall = (g, W, H, z, x, floor, n) => { g.save(); g.scale(z, z); g.translate(-x, floor / z - FLOOR); g.drawImage(strip(n).c, 0, 0); ground(g, n, x - 20, x + W / z + 20, FLOOR + (H - floor) / z + 40); };
/** A close-up: [where on the wall, where he stands (0–1), which way he looks, arms, mood, what he holds, lift of the hat] */
const CLOSE = {
	idol: [250, 0.67, -1, [0.35, 0.3], 'cool'],
	take: [300, 0.52, 1, [2, 0.2], 'happy', idol],
	face: [1420, 0.5, 1, [2.6, 2.5], 'shout', null, 16],
	smile: [820, 0.44, 1, [0.25, 0.25], 'cool'],
	hat: [1880, 0.5, 1, [2.95, 0.3], 'cool', null, 9],
	end: [0, 0.5, 1, [2.6, 0.4], 'happy', idol],
};
const SPEED = { run: 80, pit: 150, darts: 110, door: 0 }, START = { run: 520, pit: 300, darts: 1150, door: 1500 }, DOOR = 2140, PIT = 1000;

export const FILM = (n) => ({
	boss: 'spiel', star: 'ford', teach: true, GOOD: ['run', 'pit', 'door'], TEACH: 'بزن روی سنگ', HEY: { cat: 'mew' }, OUCH: ['nomat'],
	HALL: { nostone: ['از چی فرار می‌کند؟!', 'سنگ کو؟ پولمان را پس بدهید!'], nomat: ['آخ! این یکی واقعی بود!', 'افتاد توی چاله؟ فیلم تمام شد؟'], norope: ['در چرا بسته نشد؟', 'خب، سنگ هم می‌آید بیرون دیگر!'] },
	SCOLD: { nostone: ['سنگ کو؟! از هوا فرار می‌کند؟'], nomat: ['تشک کو؟! بدل هم آدم است!'], norope: ['در نیفتاد! کی طناب را نبست؟'] },
	shots: SHOTS.map(([id, who, len, call, ev]) => [id, who, n ? len * 0.84 : len, call, n && MORE[id] ? MORE[id] : ev]),
	PREP: { stone: 'nostone', mat: 'nomat', rope: 'norope' },
	TAG: { stone: 'سنگ را سر سراشیبی بگذار', mat: 'تشک را باد کن', rope: 'درِ مقوایی را ببند', mic: 'میکروفون!', cat: 'گربه!' },
	DONE: { stone: 'سنگ آماده!', mat: 'تشک آماده!', rope: 'در آماده!', mic: 'میکروفون بالا!', cat: 'پیشته!' },
	/** What the audience sees; a box W wide and 262 high. */
	film(g, W, H, { id, u, sec, on, t, evs }) {
		const c = LOOK[n], C = CLOSE[id];
		if (C) {
			const [wx, fx, dir, arms, mood, prop, lift = 0] = C, who = on ? DBL : STAR, wave = on ? [2.7 + Math.sin(t * 12) * 0.25, arms[1]] : arms;
			if (id === 'end') {
				g.fillStyle = lin(g, 0, 0, 0, H, '#6fc8f2', '#d6f4ff', '#fff6cf'); g.fillRect(0, 0, W, H); dot(g, W * 0.8, 70, 44, 44, '#fff7c2');
				g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = t * 0.2 + (i / 9) * TAU; path(g, [[W * 0.8, 70], [W * 0.8 + Math.cos(a) * 500, 70 + Math.sin(a) * 500], [W * 0.8 + Math.cos(a + 0.12) * 500, 70 + Math.sin(a + 0.12) * 500]], 'rgba(255,250,210,.16)'); } g.restore();
				for (let i = 0; i < 8; i++) dot(g, i * (W / 7), H - 24 - (i % 3) * 22, 70, 62, i % 2 ? '#4f9a4a' : '#7cc65a');
			} else { wall(g, W, H, 1.05, wx, H + 230, n); g.restore(); }
			if (id === 'idol' || id === 'take') { // the pedestal
				const px = W * 0.2;
				if (id === 'idol') dot(g, px, 110, 96, 96, rad(g, px, 110, 96, 'rgba(255,226,120,.6)', 'rgba(255,226,120,0)'));
				rr(g, px - 44, 186, 88, 120, 5, lin(g, px - 44, 0, px + 44, 0, ...c.face)); rr(g, px - 58, 176, 116, 24, 6, c.face[0]); studs(g, px - 54, px + 54, 177, c.face[0], c.face[1], 1.3); rr(g, px - 58, 194, 116, 6, 3, 'rgba(0,0,0,.2)');
				g.save(); g.translate(px, 172);
				if (id === 'idol') { g.scale(1.12, 1.12); gfx(g, gold); } else { g.beginPath(); g.moveTo(-10, -52); g.bezierCurveTo(-48, -40, -44, 0, 0, 0); g.bezierCurveTo(44, 0, 48, -40, 10, -52); g.fillStyle = lin(g, 0, -52, 0, 0, '#e2c391', '#a37a4a'); g.fill(); rr(g, -12, -60, 24, 12, 3, '#c9a46c'); line(g, [[-10, -50], [10, -50]], '#7a4a2a', 4); }
				g.restore();
			}
			if (mood === 'shout' && !on) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2, k = (t * 3 + i * 0.37) % 1; line(g, [[W / 2 + Math.cos(a) * (150 + k * 60), 130 + Math.sin(a) * (110 + k * 50)], [W / 2 + Math.cos(a) * (210 + k * 60), 130 + Math.sin(a) * (150 + k * 50)]], 'rgba(255,255,255,.5)', 4); }
			figure(g, who, W * fx + (mood === 'shout' && !on ? Math.sin(t * 40) * 3 : 0), H + 205, 3.1, { dir, turn: on ? 4 : 12, arms: wave, mood: on ? 'happy' : mood, lift: on ? 0 : lift + (id === 'hat' ? Math.sin(t * 6) * 5 : 0), t, prop });
			if (id === 'smile' && !on && Math.sin(t * 5) > 0.5) { const x = W * fx + 30, y = 199; path(g, [[x, y - 11], [x + 3, y - 3], [x + 11, y], [x + 3, y + 3], [x, y + 11], [x - 3, y + 3], [x - 11, y], [x - 3, y - 3]], '#fff'); }
			return;
		}
		// a wide shot of the danger: on the screen it is always «him», his face in the shade of the hat
		const z = 0.62, cx = START[id] + sec * SPEED[id], who = on ? SHY : STAR, base = FLOOR;
		let fx = cx + (W / z) * 0.6, fy = base, o = { ...stride(sec * 15), lean: 0.15, turn: 14, lift: 5, mood: 'shout', t, prop: idol };
		wall(g, W, H, z, cx, H - 34, n);
		if (id === 'run') {
			if (evs.stone.done >= 0) { const bx = cx + 150 + Math.sin(sec * 3) * 26; dot(g, bx, base + 4, 135, 12, 'rgba(20,8,16,.45)'); boulder(g, n, bx, base - 148, sec * 4.2, 1); for (let i = 0; i < 8; i++) { const k = (t * 1.7 + i / 8) % 1; dot(g, bx + 120 + i * 11 - k * 150, base - 8 - k * (36 + (i % 3) * 26), 12 + k * 26, 10 + k * 20, `rgba(255,236,196,${0.42 * (1 - k)})`); } } else o.mood = 'cool';
			for (let i = 0; i < 7; i++) { g.save(); g.translate(cx + ((i * 263 + 90) % 740), base - 560 + ((t * 300 + i * 190) % 560)); g.rotate(t * 3 + i); rr(g, -9, -6, 18, 12, 2, c.face[i % 2]); g.restore(); }
		} else if (id === 'pit') {
			g.fillStyle = lin(g, 0, base, 0, base + 170, c.dark, '#0a0a12'); g.fillRect(PIT, base, 150, 300);
			for (let i = 0; i < 3; i++) { const sx = PIT + 30 + i * 45, sy = base + 30 + Math.sin(t * 2.4 + i * 2) * 7, col = i % 2 ? '#9ed04a' : '#e8c83c'; line(g, [[sx - 8, base + 120], [sx + 9, base + 80], [sx - 7, sy + 30], [sx, sy]], col, 15); rr(g, sx - 15, sy - 13, 30, 23, 9, col); dot(g, sx - 6, sy - 5, 4.4, 5, '#fff'); dot(g, sx + 6, sy - 5, 4.4, 5, '#fff'); dot(g, sx - 6, sy - 4, 2.2, 2.6, '#1a1010'); dot(g, sx + 6, sy - 4, 2.2, 2.6, '#1a1010'); }
			const a = clamp((fx - (PIT - 150)) / 450, 0, 1), fell = evs.mat.bad && fx > PIT + 20;
			if (fell) { fx = PIT + 75; fy = base + Math.min(300, (cx + (W / z) * 0.6 - PIT - 20) * 1.6); o = { arms: [2.8, 2.8], legs: [0.5, -0.5], lift: 24, mood: 'shout', t, ground: false }; } else if (a > 0 && a < 1) { fy = base - Math.sin(a * Math.PI) * 105; o = { arms: [1.8, -1.2], legs: a < 0.5 ? [1.05, -0.95] : [0.7, -0.6], lean: 0.1, turn: 14, lift: 12, mood: 'shout', t, prop: idol, ground: false }; }
		} else if (id === 'darts') {
			g.fillStyle = 'rgba(255,70,50,.14)'; g.fillRect(cx, base - 236, W / z, 70);
			for (let i = 0; i < 5; i++) { const dx = cx + W / z + 60 - ((sec * 640 + i * 190) % (W / z + 160)), dy = base - 222 + (i % 3) * 21; line(g, [[dx, dy], [dx + 44, dy]], '#f3e0b0', 5); path(g, [[dx, dy - 8], [dx - 18, dy], [dx, dy + 8]], '#ff5a48'); path(g, [[dx + 38, dy], [dx + 54, dy - 9], [dx + 54, dy + 9]], '#7fe0c8'); }
			o = { ...stride(sec * 13, 0.6), lean: 0.62, turn: 14, lift: 2, mood: 'shout', t, prop: idol };
		} else {
			const ready = evs.rope.done >= 0, k = ready ? clamp((u - 0.62) / 0.22, 0, 1) : 0, dy = lerp(-250, -6, k * k);
			g.fillStyle = lin(g, 0, 0, 0, base, '#7fd3f7', '#d6f4ff', '#fff6cf'); g.fillRect(DOOR, -200, 1200, base + 200); dot(g, DOOR + 330, 260, 62, 62, '#fff7c2');
			for (let i = 0; i < 9; i++) dot(g, DOOR + 90 + i * 110, base - 40 - (i % 3) * 34, 110, 104, i % 2 ? '#4f9a4a' : '#7cc65a');
			g.fillStyle = lin(g, 0, base, 0, base + 200, '#8fd05a', '#3f7a3a'); g.fillRect(DOOR, base, 1200, 400); studs(g, DOOR + 50, DOOR + 900, base + 1, '#a8e070', '#5f9a44', 1.5);
			g.save(); g.globalCompositeOperation = 'lighter'; path(g, [[DOOR, base - 250], [DOOR, base], [DOOR - 480, base]], `rgba(255,236,170,${0.34 * (1 - k)})`); g.restore();
			rr(g, DOOR - 48, base - 252 + dy, 88, 252, 6, lin(g, DOOR - 48, 0, DOOR + 40, 0, ...c.face)); for (let i = 0; i < 5; i++) rr(g, DOOR - 38, base - 234 + dy + i * 48, 68, 34, 5, 'rgba(0,0,0,.14)');
			rr(g, DOOR - 62, -200, 118, base - 50, 8, lin(g, DOOR - 62, 0, DOOR + 56, 0, ...c.face));
			fx = lerp(cx + 250, DOOR + 150, ease(u * 1.15)); const low = clamp((u - 0.3) * 6, 0, 1) * clamp((0.72 - u) * 6, 0, 1);
			fy = base - 8 * low; o = low > 0.2 ? { lean: -1.12 * low, turn: 12, arms: [1.4, 2.4], legs: [1.32, 1.05], mood: 'shout', t, prop: idol, ground: false } : u > 0.7 ? { arms: [2.6, 0.4], mood: 'happy', t, prop: idol } : o;
		}
		dot(g, fx, base + 4, 46, 7, 'rgba(20,8,16,.35)');
		figure(g, who, fx, fy, 1.75, o);
		g.restore();
	},
	/** What has come into the picture although it should not. */
	stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'cat') cat(g, lerp(W + 70, W * 0.74, p), H - 16, 2.3, t); },
	/** Where a thing is on the set (for the finger). */
	where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, x0 = Math.max(cx - 196, 44); return k === 'stone' ? [x0 + 20, F - 230] : k === 'mat' ? [cx + 84, F - 14] : k === 'rope' ? [cx + 78, F - Math.min(F - 44, 240) + 34] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : [lerp(W + 30, cx + 64, e.p), F - 22]; },
	/** The set; W × H in its own units, the lowest `low` of them are under the button. */
	set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
		const L = hall(g, W, H, low, (g, bw, bh) => { wall(g, bw, bh, bh / 600, 640 + (need ? sec * 60 : 0), bh + 4, n); g.restore(); }), { F, cx, by, mid } = L;
		// the slope with the foam stone
		const x0 = Math.max(cx - 196, 44), y0 = F - 190, x1 = x0 + 130, y1 = F - 8, st = evs.stone;
		line(g, [[x0 - 30, y0 - 4], [x0 + 12, y0 - 4], [x1, y1]], '#b98a54', 9); for (const q of [0.05, 0.5]) line(g, [[lerp(x0, x1, q), lerp(y0, y1, q) + 4], [lerp(x0, x1, q), F]], '#8a6a44', 5);
		if (!past.run || id === 'run') {
			const go = id === 'run' && st.done >= 0 ? ease(sec / 0.7) : 0, sx = lerp(x0 + 20, mid - 78, go), sy = lerp(y0 - 44, F - 40, go), wob = st.done >= 0 && !go ? Math.sin(t * 9) * 0.05 : 0;
			if (st.done < 0) { path(g, [[x0 + 44, y0 + 12], [x0 + 68, y0 + 34], [x0 + 46, y0 + 40]], '#8a6a44'); text(g, 'z Z', x0 + 62, y0 - 78 + Math.sin(t * 2) * 3, 15, 'rgba(255,255,255,.6)'); }
			boulder(g, n, sx, sy, go ? sec * 6 : wob, 0.27);
			label(g, sx + 14, sy - 6, 'یونولیت', -0.12 + (go ? sec * 6 : wob));
		}
		// the door of cardboard on its rope
		const dr = evs.rope, drop = id === 'door' && dr.done >= 0 ? ease((u - 0.62) / 0.22) : 0, dx = cx + 78, dy = lerp(by + 8, F - 76, drop), sag = dr.done < 0 ? 10 : 0;
		line(g, [[dx, 10], [dx + sag, (10 + dy) / 2], [dx, dy]], '#e8d9b0', 3);
		if (!past.door || id === 'door') { g.save(); g.translate(dx, dy); g.rotate(dr.done < 0 ? 0.18 + Math.sin(t * 2) * 0.03 : 0); rr(g, -27, 0, 54, 74, 4, '#c9a46c'); for (let i = 0; i < 3; i++) rr(g, -21, 8 + i * 22, 42, 16, 3, 'rgba(90,60,30,.25)'); text(g, 'در', 0, 38, 17, '#5a3a1c'); g.restore(); }
		// the mattress
		const mt = evs.mat, puff = mt.done < 0 ? 0 : ease(mt.done * 3), mx = id === 'pit' && mt.done >= 0 ? lerp(cx + 84, mid, ease(sec * 2.5)) : cx + 84;
		if (!past.pit || id === 'pit') { rr(g, mx - 34, F - 7 - puff * 19, 68, 8 + puff * 19, 4 + puff * 6, lin(g, 0, F - 28, 0, F, '#ff9b7d', '#d8413f')); if (puff) rr(g, mx - 28, F - 23, 56, 4, 2, 'rgba(255,255,255,.45)'); else { rr(g, mx + 36, F - 16, 14, 16, 3, '#3a3350'); line(g, [[mx + 43, F - 16], [mx + 43, F - 26]], '#8a7fae', 3); } }
		// the helper on his ladder: darts with rubber tips
		const lx = ladder(g, L, { arms: id === 'darts' ? [1.6 + Math.sin(sec * 14) * 0.9, 0.3] : [0.3, 0.3], mood: id === 'darts' ? 'happy' : 'cool', t });
		if (id === 'darts') for (let i = 0; i < 3; i++) { const q = (sec * 1.5 + i / 3) % 1, ax = lerp(lx - 20, mid - 30, q), ay = F - 112 - Math.sin(q * Math.PI) * 14 - i * 6; line(g, [[ax, ay], [ax + 18, ay]], '#f3e0b0', 3); dot(g, ax - 2, ay, 4, 5, '#ff5a48'); }
		// the treadmill and the mark
		treadmill(g, L, need, sec);
		const Z = 0.9, C = CLOSE[id];
		const act = (who, x) => { // what the one in the middle does
			const wrong = (who === DBL) !== !!need;
			if (C) return figure(g, who, x, F, Z, { dir: C[2], turn: 12, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, C[3][1]] : C[3], mood: wrong ? 'happy' : C[4], lift: C[6] || 0, t, prop: C[5] });
			if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
			if (id === 'run') { const q = stride(sec * 15); return figure(g, who, x, F - 9 - q.bounce * 0.6, Z, { ...q, lean: 0.15, lift: 4, mood: 'shout', t, prop: idol }); }
			if (id === 'pit') { const a = clamp((u - 0.3) / 0.36, 0, 1), up = a > 0 && a < 1 ? Math.sin(a * Math.PI) * 74 : 0; if (up) line(g, [[x, 10], [x - 4, F - up - 96]], '#e8d9b0', 2); if (a >= 1 && evs.mat.bad) for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * 36, F - 110 + Math.sin(w) * 9, 4, 4, '#ffe169'); } return figure(g, who, x, F - up - (a >= 1 && evs.mat.done >= 0 ? 22 : 9), Z, up ? { arms: [1.8, -1.2], legs: [1, -0.9], lift: 10, mood: 'shout', t, prop: idol, ground: false } : a >= 1 ? { arms: [2.6, 0.4], mood: evs.mat.bad ? 'dizzy' : 'happy', t, prop: idol } : { ...stride(sec * 15), lean: 0.15, mood: 'shout', t, prop: idol }); }
			if (id === 'darts') return figure(g, who, x, F - 9, Z, { ...stride(sec * 13, 0.6), lean: 0.62, lift: 2, mood: 'shout', t, prop: idol });
			const lowK = clamp((u - 0.3) * 6, 0, 1) * clamp((0.72 - u) * 6, 0, 1);
			return figure(g, who, x - 30 + ease(u * 1.15) * 60, F - 9 - 6 * lowK, Z, lowK > 0.2 ? { lean: -1.12 * lowK, arms: [1.4, 2.4], legs: [1.32, 1.05], mood: 'shout', t, prop: idol, ground: false } : u > 0.7 ? { arms: [2.6, 0.4], mood: 'happy', t, prop: idol } : { ...stride(sec * 15), lean: 0.15, mood: 'shout', t, prop: idol });
		};
		pair(g, L, { k, on, t, STAR, DBL, act });
		camera(g, L, t);
		// guests
		if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
		if (evs.cat.p > 0) cat(g, lerp(W + 30, cx + 64, evs.cat.p), F, 1, t);
	},
});
