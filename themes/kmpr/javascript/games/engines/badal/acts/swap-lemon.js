/**
 * «دوئل لیمو» — the film of the director who has time, played by the rule of swap.js. Two men in the sun, and nobody moves: the star only looks
 * (and looks, and looks), and when the bell of the church rings the double is the one who is hit by the lemon. The temper of this director:
 * HE CUTS WHEN HE FEELS LIKE IT. The storyboard does not say how long a look lasts; only the bell does. What is not the bell (a crow, a bicycle)
 * is a trap: who sends the double in too early has a moustache in the most famous close-up of cinema.
 * Behind the scenes: a hook that pulls the double off his feet, a cart of hay under the box that is the balcony, a rocking horse from the ceiling.
 */
import { TAU, lerp, clamp, lin, rr, dot, path, line } from '../art.js';
import { p as P, e as E, l as Lp } from '../brick.js';
import { ACTORS, DIRECTORS } from '../people.js';
import { figure, stride, ease } from './kit.js';
import { town } from './film-art.js';
import { text, double, shy, crew, mic, hall, ladder, pair, camera, label, keep, note } from './studio.js';

const STAR = ACTORS.clint, DBL = double(STAR), SHY = shy(STAR), HAND = crew('#f08a3c');
const FOES = [{ ...ACTORS.al, hat: DIRECTORS.leone.hat, hair: 0, hi: 1 }, { ...ACTORS.sly, hat: STAR.hat, hi: 1 }];
const TEA = { ...crew('#fff', ['#e9e4da', '#b8b0a2']), mouth: ['smile', 190, '#7c2f2c', 12] };
const lemon = () => { P('M-24-14C-24-34 24-34 24-14 24 6-24 6-24-14Z', ['#fff07a', '#e8b818', -32, 4]); E(26, -14, 6, 5, '#e8b818'); Lp('M-14-20Q-6-27 6-26', 'rgba(255,255,255,.8)', 5); P('M-22-16Q-36-30-24-36-14-30-22-16Z', '#5fae44'); };
const tray = () => { E(0, -6, 30, 7, '#c9ced8'); for (const x of [-13, 5]) { P(`M${x - 7}-30H${x + 7}L${x + 5}-8H${x - 5}Z`, 'rgba(255,255,255,.85)'); P(`M${x - 6}-22H${x + 6}L${x + 5}-9H${x - 5}Z`, '#c8542a'); } };
const fruit = (g, x, y, r, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); dot(g, 0, 0, r * 1.25, r, lin(g, 0, -r, 0, r, '#fff07a', '#e8b818')); dot(g, r * 1.25, 0, r * 0.3, r * 0.26, '#e8b818'); dot(g, -r * 0.3, -r * 0.35, r * 0.4, r * 0.2, 'rgba(255,255,255,.7)'); g.restore(); };
const splat = (g, x, y, z) => { for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3; line(g, [[x, y], [x + Math.cos(a) * 26 * z, y + Math.sin(a) * 20 * z]], '#ffe45c', 7 * z); } dot(g, x, y, 16 * z, 16 * z, '#ffe45c'); dot(g, x, y, 11 * z, 11 * z, '#fffbe0'); };
const stars = (g, x, y, t, r = 30) => { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.26, 4, 4, '#ffe169'); } };
const hay = (g, x, y, w, h) => { dot(g, x, y, w, h, lin(g, 0, y - h, 0, y + h, '#ffe08a', '#d9a23c')); for (let i = 0; i < 9; i++) line(g, [[x - w + (i * w) / 4.4, y - 2], [x - w * 0.9 + (i * w) / 4.4 + (i % 3) * 5 - 5, y - h - 5 - (i % 2) * 5]], '#f0c45a', 2.4); };
const cart = (g, x, y, z, full) => { g.save(); g.translate(x, y); g.scale(z, z); if (full) hay(g, 0, -30, 34, 20); path(g, [[-38, -30], [38, -30], [30, -8], [-30, -8]], '#8a5a34'); for (let i = -1; i < 2; i++) line(g, [[i * 20, -29], [i * 16, -9]], '#6b4326', 2.5); line(g, [[38, -28], [60, -36]], '#6b4326', 4); for (const wx of [-18, 18]) { dot(g, wx, -5, 9, 9, '#3a2a22'); dot(g, wx, -5, 3.4, 3.4, '#c9a46c'); } g.restore(); };
/** A horse of bricks: f = phase of the gallop, wood = the rocking horse of the crew. */
const horse = (g, x, y, z, f, wood) => {
	g.save(); g.translate(x, y); g.scale(z, z);
	const c = wood ? ['#e2b06a', '#b9803e'] : ['#9a6238', '#6b3f22'], q = Math.sin(f);
	if (wood) { g.beginPath(); g.moveTo(-58, -8); g.quadraticCurveTo(0, 14, 58, -8); g.strokeStyle = '#d8302c'; g.lineWidth = 7; g.lineCap = 'round'; g.stroke(); for (const lx of [-30, 30]) line(g, [[lx, -44], [lx * 1.2, -2]], c[1], 7); } else for (const [lx, a] of [[-32, q], [-22, -q], [24, -q], [34, q]]) line(g, [[lx, -46], [lx + a * 22, -22], [lx + a * 30, 0]], c[1], 7);
	line(g, [[-40, -58], [-58, -40 + q * 6]], wood ? '#d8302c' : '#3a2418', 6);
	rr(g, -42, -70, 84, 30, 14, lin(g, 0, -70, 0, -40, ...c));
	path(g, [[26, -64], [44, -100], [58, -96], [48, -52]], c[0]);
	rr(g, 40, -112, 34, 20, 8, lin(g, 0, -112, 0, -92, ...c)); path(g, [[44, -110], [48, -122], [54, -110]], c[1]); dot(g, 60, -104, 2.6, 3, '#1a1010');
	line(g, [[30, -70], [44, -102]], wood ? '#d8302c' : '#3a2418', 6);
	rr(g, -14, -74, 30, 8, 4, wood ? '#d8302c' : '#5a2a1c');
	g.restore();
};
const weed = (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(0, 0, 17, 8, i * 0.52, 0, TAU); g.strokeStyle = '#8f5a30'; g.lineWidth = 2.2; g.stroke(); } g.restore(); };
const crow = (g, x, y, f) => { line(g, [[x - 20, y - f], [x, y], [x + 20, y - f]], '#241a24', 6); dot(g, x, y, 10, 5, '#241a24'); };
const fly = (g, x, y, z, t) => { const w = Math.sin(t * 50) * 0.5; dot(g, x - 5 * z, y - 4 * z, 7 * z, 3 * z, 'rgba(220,240,255,.75)', -0.6 + w); dot(g, x + 5 * z, y - 4 * z, 7 * z, 3 * z, 'rgba(220,240,255,.75)', 0.6 - w); dot(g, x, y, 5 * z, 4 * z, '#1c1a26'); dot(g, x + 3 * z, y - 1 * z, 1.6 * z, 1.6 * z, '#e8483c'); };

/** A close-up: [zoom, where he stands (0–1), which way he looks, arms, mood, lift of the hat] */
const CLOSE = {
	eyes: [7, 0.5, 1, [0.2, 0.2], 'cool'],
	sweat: [3.4, 0.46, 1, [0.25, 0.25], 'cool'],
	squint: [4.6, 0.52, -1, [0.2, 0.2], 'cool'],
	smile: [3.1, 0.5, 1, [0.25, 0.25], 'happy'],
	stare: [8.6, 0.5, -1, [0.2, 0.2], 'cool'],
	end: [3.1, 0.5, 1, [2.95, 0.3], 'happy', 10],
};
const FAKE = { crow: [1.2, 'قار!', 'flutter', 'crow'], bike: [1.5, 'دینگ!', 'pick', 'bike'], weed: [1.1, 'هووو…', 'whoosh', 'weed'], shop: [2.3, 'لیموووو…', 'meow', 'shop'] };

export const FILM = (n, r) => {
	const wait = (a, b) => a + r() * b; // nobody knows how long he looks
	const shots = [
		['town', 0, 3, 'میدان. آفتاب. هیچ‌کس تکان نمی‌خورد…'],
		['eyes', 0, wait(2.7, 1.7), 'نگاه کن… نه، بیشتر نگاه کن…', n ? [['rope', 0.5], ['fly', 0.9, 2]] : ['rope', 0.5], { cue: true, fakes: [FAKE.crow] }],
		['draw', 1, 3, 'دنگ! بدل! لیمو خورد، پرت شو!'],
		['sweat', 0, 2.4, 'عرقِ خودش را می‌خواهم. از نزدیک.', ['fly', 0.3, 1.7]],
		['squint', 0, wait(2.5, 1.8), 'صبر… صبر… هنوز نه…', ['hay', 0.4], { cue: true, fakes: n ? [FAKE.weed, FAKE.shop] : [FAKE.bike] }],
		['roof', 1, 3.2, 'دنگ! بدل! از بالکن بیفت!'],
		['smile', 0, 2.3, 'نیشخندِ خودش. فقط خودش بلد است.', ['tea', 0.3, 1.7]],
		['stare', 0, wait(2.3, 1.9), 'آخرین نگاه. طولانی…', ['horse', 0.4], { cue: true, fakes: n ? [FAKE.crow, FAKE.bike] : [FAKE.weed] }],
		['ride', 1, 3.2, 'دنگ! بدل! بپر روی اسب!'],
		['end', 0, 3, 'و… کلاه. کات! عالی بود. دوباره می‌گیریم.', ['mic', 0.3, 1.7]],
	];
	const tint = (g, W, H) => { if (n) { g.fillStyle = lin(g, 0, 0, 0, H, 'rgba(150,40,90,.3)', 'rgba(255,120,40,.2)'); g.fillRect(0, 0, W, H); } };
	const back = (g, W, H, z, line0, at, dx = 0) => { const T = town(); g.drawImage(T.c, W / 2 - 550 * z + dx, H * at - line0 * z, 1100 * z, 600 * z); tint(g, W, H); };
	return {
		boss: 'leone', star: 'clint', shots, GOOD: ['draw', 'roof', 'ride'], OUCH: ['nohay'], HEY: { fly: 'tick', tea: 'click' },
		how: 'فقط نگاه کن. زنگ کلیسا که خورد، نگه دار تا بدل برود. قار و دینگ زنگ نیست!',
		PREP: { rope: 'norope', hay: 'nohay', horse: 'nohorse' },
		TAG: { rope: 'قلاب را به کمرش ببند', hay: 'گاری کاه را هل بده', horse: 'اسب چوبی را پایین بیاور', fly: 'مگس!', tea: 'چای‌چی!', mic: 'میکروفون!' },
		DONE: { rope: 'قلاب بسته شد!', hay: 'کاه آماده!', horse: 'اسب آماده!', fly: 'کیش!', tea: 'بعداً!', mic: 'میکروفون بالا!' },
		HALL: { norope: ['لیمو خورد و تکان هم نخورد!', 'این که هنوز ایستاده!'], nohay: ['آخ! این یکی واقعی بود!', 'کاه کجا بود؟!'], nohorse: ['اسب کو؟ سوارِ هوا شد؟', 'تق‌تق تق‌تق… با پای خودش!'], fly: ['مگس از همه بهتر بازی کرد!', 'روی دماغ قهرمان مگس نشسته!'], tea: ['چای‌چی وسط وسترن؟!', 'یک چای هم برای ما!'] },
		SCOLD: { norope: ['لیمو خورد و ایستاده؟! قلاب کو؟'], nohay: ['کاه کو؟! بدل هم آدم است!'], nohorse: ['اسب کو؟! قهرمانِ من پیاده نمی‌رود!'], fly: ['مگس! توی نگاهِ من مگس؟!'], tea: ['چای را بعد از کات بیاور!'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, sec, on, t, evs, fake }) {
			const C = CLOSE[id];
			if (C) {
				const [z, fx, dir, arms, mood, lift = 0] = C, zoom = 1 + clamp(sec / 5, 0, 1) * 0.06; // he comes nearer, slowly
				keep(g, `lemon${n}${id}${Math.round(W)}`, W, H, (c) => { back(c, W, H, z > 6 ? 2.4 : 1.5, 330, 0.62, -dir * 60); c.fillStyle = 'rgba(80,24,10,.2)'; c.fillRect(0, 0, W, H); });
				// soles far below the picture: the eyes lie on its upper third
				const eye = z > 6, y = eye ? H * 0.42 + (394 - 152) * 0.4 * z * zoom : H + 205 * (z / 3.1);
				figure(g, on ? DBL : STAR, W * fx, y, z * zoom, { dir, turn: eye ? 0 : on ? 4 : 12, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, arms[1]] : arms, mood: on ? 'happy' : mood, lift: on ? 0 : lift + (id === 'end' ? Math.sin(t * 6) * 4 : 0), t });
				if (id === 'sweat' && !on) { const k = (sec * 0.55) % 1, X = W * fx + 64, Y = 96 + k * 120; path(g, [[X - 6, Y], [X, Y - 17], [X + 6, Y]], 'rgba(214,246,255,.92)'); dot(g, X, Y + 2, 7, 8, 'rgba(214,246,255,.92)'); }
			} else {
				const G = 236, z = 1.12, hit = sec > 0.8, who = on ? SHY : STAR, foe = FOES[0];
				back(g, W, H, 0.62, 404, 150 / 262);
				if (id === 'town') {
					figure(g, on ? DBL : STAR, W * 0.24, G, z, { arms: on ? [2.7 + Math.sin(t * 12) * 0.25, 0.3] : [0.45, 0.2], mood: on ? 'happy' : 'cool', t, prop: lemon });
					figure(g, foe, W * 0.78, G, z, { dir: -1, arms: [0.45, 0.2], t, prop: lemon });
					if (n) figure(g, FOES[1], W * 0.53, G - 26, z * 0.8, { dir: -1, arms: [0.45, 0.2], t, prop: lemon });
				} else if (id === 'draw') {
					const me = W * 0.34, fx = W * 0.8, tied = evs.rope.done >= 0, k = clamp((sec - 0.8) / 0.7, 0, 1);
					rr(g, -8, 122, 46, 118, 3, '#7a4a30'); for (const dy of [0, 58]) rr(g, -2, 132 + dy, 34 - (hit && tied ? Math.abs(Math.sin(sec * 9)) * 16 * (1 - clamp(sec - 2, 0, 1)) : 0), 46, 3, '#a8703c');
					figure(g, foe, fx, G, z, { dir: -1, arms: sec < 0.42 ? [0.45, 0.2] : [2.5, 0.3], mood: hit && !tied ? 'cool' : hit ? 'happy' : 'shout', t, prop: sec < 0.5 ? lemon : null });
					if (sec > 0.5 && !hit) fruit(g, lerp(fx - 30, me + 12, (sec - 0.5) / 0.3), G - 98 - Math.sin(((sec - 0.5) / 0.3) * Math.PI) * 16, 9, sec * 20);
					if (!hit) figure(g, who, me, G, z, { arms: [0.5 + Math.sin(t * 19) * 0.04, 0.2], t, prop: lemon });
					else if (tied) { if (k < 1) { const x = me - ease(k) * (me + 60), y = G - Math.sin(k * 2.6) * 62; figure(g, who, x, y, z, { lean: -0.7 - k * 1.3, arms: [2.6, 2.4], legs: [0.9, -0.5], lift: 16, mood: 'shout', t, ground: false }); splat(g, x + 6, y - 92, 0.8); for (let i = 0; i < 5; i++) dot(g, x + 60 + i * 24, G - 6 - (i % 2) * 8, 16 - i * 2, 9, `rgba(255,236,196,${0.4 - i * 0.07})`); } else if (sec < 2.2) stars(g, 30, 150, t, 34); }
					else { figure(g, who, me, G, z, { arms: [0.9, 0.9], mood: 'cool', t }); splat(g, me + 6, G - 92, 0.8); note(g, fx - 6, G - 186, 'چرا نیفتاد؟', 14); }
				} else if (id === 'roof') {
					const bx = W * 0.24, by = 122, ready = evs.hay.done >= 0, k = clamp((sec - 0.85) / 0.7, 0, 1), cx = bx + 96;
					rr(g, -10, 22, W * 0.44, G - 20, 4, lin(g, 0, 22, 0, G, '#b87448', '#74402c')); for (let i = 1; i < 12; i++) line(g, [[-10, 22 + i * 18], [W * 0.44 - 10, 22 + i * 18]], 'rgba(60,24,20,.22)', 2);
					rr(g, 14, 34, W * 0.3, 30, 4, '#f4ead0'); text(g, 'کافه لیمو', 14 + W * 0.15, 50, 17, '#8f3f2c'); rr(g, bx - 34, by + 30, 54, G - by - 30, 4, '#4a2a20');
					if (ready) cart(g, cx, G + 4, 1.25, true);
					if (sec > 0.5 && !hit) fruit(g, lerp(W + 20, bx + 30, (sec - 0.5) / 0.3), by - 86, 9, sec * 20);
					if (k <= 0) figure(g, who, bx + 16, by, 0.95, { arms: hit ? [2.6, 2.4] : [0.45, 0.2], lean: hit ? 0.3 : 0, mood: hit ? 'shout' : 'cool', lift: hit ? 14 : 0, t, prop: hit ? null : lemon });
					else if (k < 1) figure(g, who, bx + 16 + k * 80, lerp(by, G - (ready ? 30 : 0), k * k), 0.95, { lean: 0.3 + k * 2.6, arms: [2.6, 2.4], legs: [0.8, -0.6], lift: 18, mood: 'shout', t, ground: false });
					else if (ready) { for (const d of [-1, 1]) line(g, [[cx + d * 9, G - 44], [cx + d * 15, G - 86 - Math.abs(Math.sin(t * 7 + d)) * 8]], STAR.legs[1], 9); for (let i = 0; i < 6; i++) { const q = clamp(sec - 1.55, 0, 1); dot(g, cx + Math.cos(i * 1.1) * 60 * q, G - 60 - Math.abs(Math.sin(i * 1.7)) * 70 * q + q * q * 60, 5, 2, '#f0c45a', i); } }
					else { figure(g, who, cx, G + 4, 0.95, { lean: 1.5, arms: [2.6, 2.4], mood: 'dizzy', t, ground: false }); stars(g, cx + 40, G - 44, t); }
					rr(g, -10, by, W * 0.46, 9, 3, '#8f5a34'); for (let i = 0; i < 7; i++) rr(g, i * (W * 0.07), by - 30, 5, 32, 2, '#a8703c'); rr(g, -10, by - 34, W * 0.46, 6, 3, '#a8703c');
					if (hit && k < 1) splat(g, bx + 22 + k * 80, lerp(by, G, k * k) - 78, 0.7);
				} else {
					const ready = evs.horse.done >= 0, a = clamp(sec / 0.9, 0, 1), b = clamp((sec - 0.9) / 0.5, 0, 1), go = Math.max(0, sec - 1.4), hx = W * 0.42 + go * W * 0.3, top = 150;
					rr(g, -10, top, W * 0.3, G - top, 3, lin(g, 0, top, 0, G, '#b87448', '#74402c')); path(g, [[-10, top], [W * 0.3 + 14, top], [W * 0.3 + 30, top + 16], [-10, top + 16]], '#8f3f2c');
					for (let i = 0; i < 5; i++) dot(g, hx - 70 - i * 26, G - 4 - (i % 2) * 7, (18 - i * 3) * Math.min(1, go * 3), 9, `rgba(255,236,196,${0.45 - i * 0.08})`);
					if (ready) horse(g, hx, G + 2, 0.92, sec * 17);
					if (b <= 0) { const q = stride(sec * 16); figure(g, who, 16 + a * W * 0.24, top - q.bounce * 0.5, 0.9, { ...q, lean: 0.15, mood: 'shout', t }); }
					else if (b < 1) figure(g, who, lerp(16 + W * 0.24, W * 0.42, b), lerp(top, G - (ready ? 60 : 0), b) - Math.sin(b * Math.PI) * 46, 0.9, { arms: [2.4, -1], legs: [1, -0.9], lift: 12, mood: 'shout', t, ground: false });
					else if (ready) figure(g, who, hx - 2, G - 58 - Math.abs(Math.sin(sec * 17)) * 7, 0.9, { arms: [1.3, 1.1], legs: [0.95, -0.95], lean: 0.12, lift: 8, mood: 'happy', t, ground: false });
					else { const q = stride(sec * 13, 0.5); figure(g, who, hx, G - q.bounce * 2.2, 0.9, { legs: q.legs, arms: [1.3, 1.2], mood: 'dizzy', t }); note(g, hx - 10, G - 172, 'تق‌تق تق‌تق', 14); }
				}
			}
			if (fake) { const [k, a] = fake; if (k === 'crow') crow(g, W * 0.1 + a * W * 0.7, 54 - a * 16, Math.sin(a * 22) * 12); if (k === 'weed') weed(g, W * 1.05 - a * W * 0.9, H - 30 - Math.abs(Math.sin(a * 7)) * 18, -a * 7); }
		},
		/** What has come into the picture although it should not. */
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'fly') fly(g, W * 0.5 + Math.sin(t * 3) * 10 + (1 - p) * 90, 150 - (1 - p) * 70, 3.2, t); else if (k === 'tea') figure(g, TEA, lerp(W + 90, W * 0.78, p), H + 150, 2.3, { dir: -1, turn: 10, arms: [1.5, 0.3], mood: 'happy', t, prop: tray }); },
		/** Where a thing is on the set (for the finger). */
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, x0 = Math.max(cx - 196, 44); return k === 'rope' ? [x0 + 22, F - 38] : k === 'hay' ? [cx + 84, F - 22] : k === 'horse' ? [cx + 78, F - Math.min(F - 44, 240) + 40] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : k === 'fly' ? [lerp(cx - 96, cx + 14, e.p), F - 150 - Math.sin(e.p * 9) * 12] : [lerp(W + 30, cx + 70, e.p), F - 44]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
			const L = hall(g, W, H, low, (g, bw, bh) => { const T = town(), z = bh / 430; g.drawImage(T.c, bw / 2 - 550 * z, bh - 520 * z, 1100 * z, 600 * z); }), { F, cx, by, mid } = L;
			const x0 = Math.max(cx - 196, 44), C = CLOSE[id], rp = evs.rope, hy = evs.hay, hs = evs.horse, struck = sec > 0.8, Z = 0.9;
			// the hook that pulls him off his feet, and the cartons he lands on
			for (const [bx, bw, bh] of [[x0 - 26, 44, 30], [x0 + 12, 40, 26], [x0 - 12, 42, 24]]) { const y = bx === x0 - 12 ? F - 56 : F - bh; rr(g, bx, y, bw, bx === x0 - 12 ? 26 : bh, 3, '#c9a46c'); line(g, [[bx + 4, y + 9], [bx + bw - 4, y + 9]], 'rgba(90,60,30,.3)', 2); }
			dot(g, x0 - 6, by + 4, 9, 9, '#8a8f9e'); dot(g, x0 - 6, by + 4, 3, 3, '#15111f');
			const pulled = id === 'draw' && rp.done >= 0 && struck ? ease((sec - 0.8) / 0.5) : 0, px = lerp(mid, x0 + 34, pulled);
			if (id === 'draw' && rp.done >= 0) line(g, [[x0 - 6, by + 4], [px - 6, F - 60 - Math.sin(pulled * Math.PI) * 24]], '#e8d9b0', 3);
			else if (!past.draw) { const sw = rp.done >= 0 ? Math.sin(t * 3) * 8 : 0, hx = rp.done >= 0 ? x0 + 16 + sw : x0 + 22, hy2 = rp.done >= 0 ? F - 92 : F - 12; line(g, rp.done >= 0 ? [[x0 - 6, by + 4], [hx, hy2 - 8]] : [[x0 - 6, by + 4], [x0 - 2, F - 70], [x0 + 6, F - 8], [hx - 8, hy2]], '#e8d9b0', 3); g.beginPath(); g.arc(hx, hy2, 7, -0.6, Math.PI); g.strokeStyle = '#c9ced8'; g.lineWidth = 4; g.stroke(); if (rp.done < 0) text(g, 'z Z', x0 + 44, F - 26 + Math.sin(t * 2) * 3, 13, 'rgba(255,255,255,.6)'); }
			label(g, x0 + 4, F - 12, 'کارتن', -0.06, 8);
			// the box that is the balcony, and the cart of hay
			if (id === 'roof') rr(g, mid - 26, F - 50, 52, 50, 4, '#b98a54');
			if (id === 'roof') label(g, mid, F - 24, 'بالکن', 0, 9, '#5a3a1c');
			const hx = id === 'roof' && hy.done >= 0 ? lerp(cx + 84, mid + 58, ease(sec * 2.5)) : cx + 84;
			if (!past.roof || id === 'roof') { cart(g, hx, F + 2, 0.72, hy.done >= 0); if (hy.done < 0) { hay(g, cx + 84, F - 46, 18, 9); text(g, 'z Z', cx + 100, F - 62 + Math.sin(t * 2) * 3, 12, 'rgba(255,255,255,.6)'); } }
			// the rocking horse under the ceiling
			const down = hs.done < 0 ? 0 : ease(hs.done * 2.2), rx = id === 'ride' && hs.done >= 0 ? mid : cx + 78, ry = id === 'ride' && hs.done >= 0 ? F : lerp(by + 62, F, down * (past.stare ? 1 : 0.5));
			if (!past.ride || id === 'ride') { if (ry < F - 4) line(g, [[rx, 10], [rx, ry - 62]], '#e8d9b0', 3); if (id !== 'ride' || hs.done >= 0) { g.save(); g.translate(rx, ry); g.rotate(id === 'ride' ? Math.sin(sec * 11) * 0.2 : hs.done < 0 ? Math.sin(t * 2) * 0.05 : 0); horse(g, 0, 0, 0.56, 0, true); g.restore(); } }
			// the helper on his ladder throws the lemons
			const lx = ladder(g, L, { arms: (id === 'draw' || id === 'roof') && sec > 0.3 && sec < 0.9 ? [2.5, 0.3] : [0.3, 0.3], mood: 'happy', t, prop: (id === 'draw' || id === 'roof') && sec < 0.5 ? lemon : null }, HAND);
			if ((id === 'draw' || id === 'roof') && sec > 0.5 && !struck) fruit(g, lerp(lx - 16, mid + 8, (sec - 0.5) / 0.3), F - (id === 'roof' ? 128 : 84) - Math.sin(((sec - 0.5) / 0.3) * Math.PI) * 14, 5, sec * 20);
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) return figure(g, who, x, F, Z, { dir: C[2], turn: 12, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, C[3][1]] : C[3], mood: wrong ? 'happy' : C[4], lift: C[5] || 0, t });
				if (id === 'town') return figure(g, who, x, F, Z, { arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, 0.3] : [0.45, 0.2], mood: wrong ? 'happy' : 'cool', t, prop: lemon });
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, id === 'roof' ? F - 50 : F, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'draw') {
					if (!struck) return figure(g, who, x, F, Z, { arms: [0.5, 0.2], t, prop: lemon });
					if (rp.done < 0) { splat(g, x + 4, F - 74, 0.5); return figure(g, who, x, F, Z, { arms: [0.9, 0.9], mood: 'cool', t }); }
					return figure(g, who, px, F - 8 - Math.sin(pulled * Math.PI) * 30 - (pulled >= 1 ? 22 : 0), Z, pulled < 1 ? { lean: -0.7 - pulled, arms: [2.6, 2.4], legs: [0.9, -0.5], lift: 12, mood: 'shout', t, ground: false } : { lean: -1.2, arms: [2.6, 0.4], legs: [0.9, 0.4], mood: 'happy', t, ground: false });
				}
				if (id === 'roof') {
					const q = clamp((sec - 0.85) / 0.7, 0, 1), soft = hy.done >= 0;
					if (q <= 0) return figure(g, who, x, F - 50, Z, { arms: struck ? [2.6, 2.4] : [0.45, 0.2], lean: struck ? 0.3 : 0, mood: struck ? 'shout' : 'cool', t, prop: struck ? null : lemon });
					if (q < 1) return figure(g, who, x + q * 54, lerp(F - 50, F - (soft ? 26 : 0), q * q), Z, { lean: 0.3 + q * 2.2, arms: [2.6, 2.4], legs: [0.8, -0.6], lift: 14, mood: 'shout', t, ground: false });
					if (!soft) stars(g, x + 70, F - 40, t, 24);
					return figure(g, who, x + 54, F - (soft ? 30 : 0), Z, soft ? { arms: [2.6, 0.4], mood: 'happy', t, ground: false } : { lean: 1.5, arms: [2.6, 2.4], mood: 'dizzy', t, ground: false });
				}
				if (hs.done < 0) { const q = stride(sec * 13, 0.5); return figure(g, who, x, F - q.bounce * 2, Z, { legs: q.legs, arms: [1.3, 1.2], mood: 'dizzy', t }); }
				return figure(g, who, x - 2, F - 36 - Math.abs(Math.sin(sec * 11)) * 5, Z, { arms: [1.3, 1.1], legs: [0.95, -0.95], lean: Math.sin(sec * 11) * 0.2, lift: 6, mood: 'happy', t, ground: false });
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t);
			// guests
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.fly.p > 0) fly(g, lerp(cx - 96, cx + 14, evs.fly.p), F - 150 - Math.sin(evs.fly.p * 9) * 12, 1.5, t);
			if (evs.tea.p > 0) figure(g, TEA, lerp(W + 30, cx + 70, evs.tea.p), F, 0.62, { dir: -1, turn: 10, arms: [1.5, 0.3], mood: 'happy', t, prop: tray });
		},
	};
};
