/**
 * «راه رفتن بی‌ریتم» — the film of the director who wants everything slow, large and exact, played by the rule of swap.js. On the screen: a very
 * small man, a very large desert, and something under it. The temper of this director: THE SHOTS ARE LONG AND CALM, AND BEHIND THEM NOTHING IS.
 * While the star looks at the horizon for seconds on end, two things at a time have to be done behind the scenes.
 * Behind the scenes: a sandbox, a fan, a vacuum cleaner with a sock (the worm), a rolled carpet (its back), two coat hangers (the hooks),
 * and the child of the neighbours, who would like to play in the sand.
 */
import { TAU, lerp, clamp, lin, rad, rr, dot, path, line } from '../art.js';
import { p as P, l as Lp } from '../brick.js';
import { ACTORS } from '../people.js';
import { figure, stride, ease, streaks } from './kit.js';
import { SAND, desert, band } from './film-art.js';
import { text, double, shy, crew, cat, mic, hall, ladder, pair, camera, label, keep, note } from './studio.js';

const STAR = ACTORS.timothee, DBL = double(STAR), SHY = shy(STAR);
const KID = { ...crew('#ff7a9a', ['#ffd23f', '#d9a23c']), mouth: ['smile', 190, '#7c2f2c', 13], eye: { k: 'white', w: 14, h: 14, r: 7 } };
const spade = () => { P('M-3-52H3V-8H-3Z', '#c98a44'); P('M-11-8H11L8 18Q0 26-8 18Z', '#e8483c'); };
const hanger = () => { Lp('M0-6L-26 12H26Z', '#c9ced8', 5); Lp('M0-6Q0-18 9-16', '#c9ced8', 4); };
/** The walk of somebody who must not have a beat. */
const funny = (sec) => { const f = sec * 5.5 + Math.sin(sec * 2.3) * 2.2, q = Math.sin(f), hop = Math.max(0, Math.sin(sec * 2.9)) ** 6; return { legs: [q * 0.9, -q * 0.5 - hop * 0.6], arms: [1.2 + Math.sin(sec * 4.1) * 1.2, -0.6 + Math.cos(sec * 3.3) * 1.1], lean: Math.sin(sec * 1.7) * 0.22, up: hop * 16 }; };
/** The worm from the front: a tube out of the sand, all mouth. (x, y) = where it leaves the sand, h = how far it is out, R = half its width. */
const wormUp = (g, x, y, h, R, a) => {
	g.save(); g.translate(x, y); g.rotate(a);
	g.fillStyle = lin(g, -R, 0, R, 0, '#5e3a2a', '#b07850', '#4a2a22'); g.beginPath(); g.moveTo(-R * 1.12, 30); g.lineTo(-R, -h); g.lineTo(R, -h); g.lineTo(R * 1.12, 30); g.closePath(); g.fill();
	for (let i = 1; i * 32 < h; i++) { g.beginPath(); g.ellipse(0, -h + i * 32, R * 1.04, R * 0.2, 0, 0.1, Math.PI - 0.1); g.strokeStyle = 'rgba(40,18,14,.4)'; g.lineWidth = 5; g.stroke(); }
	const ry = R * 0.36; dot(g, 0, -h, R, ry, '#c98a5e'); dot(g, 0, -h, R * 0.9, ry * 0.88, '#8f3a34'); dot(g, 0, -h + 3, R * 0.6, ry * 0.58, '#4a141c'); dot(g, 0, -h + 5, R * 0.34, ry * 0.3, '#1c060c');
	for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 22; i++) { const q = (i / 22) * TAU + ring * 0.14, d = ring ? 0.64 : 0.9; line(g, [[Math.cos(q) * R * d, -h + Math.sin(q) * ry * d], [Math.cos(q) * R * (d - 0.2), -h + 4 + Math.sin(q) * ry * (d - 0.2)]], '#fff1d6', ring ? 3 : 4.5); }
	g.restore();
};
/** Its back, as long as the picture is wide; the rings run backwards under whoever rides it. */
const wormBack = (g, W, y, h, sec) => { g.fillStyle = lin(g, 0, y - 10, 0, y + h, '#c08a5c', '#5e3a2a'); g.beginPath(); g.moveTo(-20, y + 14); g.quadraticCurveTo(W * 0.5, y - 18, W + 20, y + 4); g.lineTo(W + 20, y + h + 90); g.lineTo(-20, y + h + 90); g.closePath(); g.fill(); for (let i = 0; i < 12; i++) { const x = W + 40 - ((sec * 260 + i * 70) % (W + 140)); g.beginPath(); g.ellipse(x, y + h * 0.55, 10, h * 0.6, 0, -Math.PI / 2, Math.PI / 2); g.strokeStyle = 'rgba(40,18,14,.32)'; g.lineWidth = 5; g.stroke(); } };
const puffs = (g, x, y, t, n = 7, w = 150, c = '255,226,176') => { for (let i = 0; i < n; i++) { const q = (t * 1.5 + i / n) % 1; dot(g, x - q * w + ((i * 37) % 40) - 20, y - q * (20 + (i % 3) * 22), 10 + q * 26, 8 + q * 18, `rgba(${c},${0.5 * (1 - q)})`); } };
/** The worm of the crew: a vacuum cleaner; with the sock on its hose it bites. */
const vacuum = (g, x, y, sock, t) => { rr(g, x - 26, y - 24, 52, 22, 10, lin(g, 0, y - 24, 0, y, '#ff7a6a', '#c8382c')); dot(g, x - 14, y - 2, 6, 6, '#15111f'); dot(g, x + 14, y - 2, 6, 6, '#15111f'); rr(g, x - 8, y - 30, 16, 8, 3, '#15111f'); if (!sock) { line(g, [[x + 20, y - 18], [x + 40, y - 30], [x + 52, y - 12], [x + 66, y - 6]], '#3a3350', 6); rr(g, x + 60, y - 9, 18, 7, 3, '#8a8f9e'); rr(g, x + 34, y - 46, 22, 9, 4, '#b07850'); path(g, [[x + 34, y - 46], [x + 30, y - 34], [x + 40, y - 37]], '#b07850'); text(g, 'z Z', x + 8, y - 44 + Math.sin(t * 2) * 3, 12, 'rgba(255,255,255,.6)'); } };
const sock = (g, x, y, a, t) => { g.save(); g.translate(x, y); g.rotate(a); rr(g, -13, -8, 26, 44, 11, lin(g, -13, 0, 13, 0, '#c08a5c', '#8a5a3a')); rr(g, -13, 6, 26, 5, 2, '#fff1d6'); const o = 5 + Math.abs(Math.sin(t * 9)) * 7; dot(g, 0, 34, 12, o, '#4a141c'); for (let i = -2; i <= 2; i++) path(g, [[i * 4.5 - 2, 34 - o], [i * 4.5 + 2, 34 - o], [i * 4.5, 34 - o + 5]], '#fff'); dot(g, -6, 14, 4, 4, '#fff'); dot(g, 6, 14, 4, 4, '#fff'); dot(g, -6, 15, 2, 2, '#15111f'); dot(g, 6, 15, 2, 2, '#15111f'); g.restore(); };
const carpet = (g, x, y, a, w = 92) => { g.save(); g.translate(x, y); g.rotate(a); rr(g, -w / 2, -12, w, 24, 12, lin(g, 0, -12, 0, 12, '#c8382c', '#8a2420')); for (let i = -2; i <= 2; i++) rr(g, i * (w / 6) - 3, -12, 6, 24, 2, i % 2 ? '#ffd23f' : '#2f6f8f'); for (const d of [-1, 1]) { dot(g, (d * w) / 2, 0, 5, 12, '#f4ead0'); for (let i = -2; i <= 2; i++) line(g, [[(d * w) / 2, i * 4], [(d * w) / 2 + d * 7, i * 5]], '#f4ead0', 1.6); } g.restore(); };
const fan = (g, x, y, on, t) => { line(g, [[x, y], [x, y - 62]], '#8a8f9e', 5); rr(g, x - 16, y - 5, 32, 6, 3, '#6a6f7e'); dot(g, x, y - 74, 25, 25, 'rgba(255,255,255,.08)'); g.save(); g.translate(x, y - 74); g.rotate(on ? t * 26 : 0.4); for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); dot(g, 11, 0, 12, 5.5, on ? 'rgba(143,227,255,.55)' : '#8fe3ff'); } g.restore(); g.beginPath(); g.arc(x, y - 74, 25, 0, TAU); g.strokeStyle = '#c9ced8'; g.lineWidth = 3; g.stroke(); dot(g, x, y - 74, 4, 4, '#15111f'); };

/** A close-up: [zoom, where he stands (0–1), which way he looks, arms, mood] */
const CLOSE = {
	gaze: [3.1, 0.52, 1, [0.25, 0.25], 'cool'],
	ear: [3.3, 0.48, -1, [2.9, 0.2], 'cool'],
	eyes: [7.4, 0.5, 1, [0.2, 0.2], 'cool'],
	end: [3.1, 0.5, 1, [0.3, 0.3], 'happy'],
};

export const FILM = (n) => {
	const m = SAND[n], k = n ? 0.92 : 1;
	const shots = [
		['gaze', 0, 4.4 * k, 'آرام… فقط افق را نگاه کن… آرام‌تر…', [['fan', 0.7], ['kid', 1.7, 2]]],
		['walk', 1, 4.4 * k, 'بدل! توی طوفان! بی‌ریتم راه برو!'],
		['ear', 0, 3.6 * k, 'گوش کن… خودش… صدای کرم می‌آید…', [['worm', 0.5], ['mic', 1.5, 1.8]]],
		['worm', 1, 4.2 * k, 'کرم! بدل! بدو! بزرگ بدو!'],
		['eyes', 0, 3.3 * k, 'چشم‌های آبیِ خودش. نزدیک. نزدیک‌تر.', [['carpet', 0.4], ['hooks', 1.2]]],
		['ride', 1, 4.4 * k, 'بدل! سوارِ کرم شو! باشکوه!'],
		['end', 0, 3.4 * k, 'باشکوه بود. خودش، رو به غروب. کات.', n ? [['kid', 0.3, 1.6], ['cat', 1.2, 1.7]] : ['kid', 0.4, 1.8]],
	];
	/** The desert s times as large; `top` of its 600 lies at the upper edge, x = how far the camera has gone. */
	const land = (g, W, s, top, x = 0) => { const [sky, mid, low] = desert(n); g.save(); g.translate(0, -top * s); g.scale(s, s); g.drawImage(sky.c, -120 - x * 0.04, 0, 1400, 600); band(g, mid, 400 + x * 0.16, 300, W / s); band(g, low, 200 + x * 0.46, 356, W / s); g.fillStyle = lin(g, 0, 410, 0, 640, ...m.c); g.fillRect(0, 418, W / s + 2, 320); for (let i = 1; i < 7; i++) { const y = 418 + i * i * 4.6; g.beginPath(); for (let X = 0; X <= W / s; X += 24) { const Y = y + Math.sin((X + x) * 0.03 + i * 2) * (2 + i * 0.6); X ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.strokeStyle = m.line; g.lineWidth = 1.6 + i * 0.5; g.stroke(); } g.restore(); };
	const wind = (g, W, t, a = 1) => { g.fillStyle = n ? `rgba(120,110,170,${0.24 * a})` : `rgba(255,206,140,${0.34 * a})`; g.fillRect(0, 0, W, 262); streaks(g, W, t, 1100, `rgba(255,244,222,${0.8 * a})`, 34, 16, 250); for (let i = 0; i < 6; i++) { const q = (t * 0.8 + i / 6) % 1; dot(g, W * (1.1 - q * 1.2), 60 + ((i * 53) % 170), 70, 26, `rgba(255,226,176,${0.3 * a * Math.sin(q * Math.PI)})`); } };
	return {
		boss: 'denis', star: 'timothee', shots, GOOD: ['walk', 'worm', 'ride'], OUCH: ['nohooks'], HEY: { kid: 'mew', cat: 'mew' },
		how: 'نماها بلند و آرام‌اند، ولی پشت صحنه نه: تا ستاره نگاه می‌کند، هر دو دایره را بزن.',
		PREP: { fan: 'nofan', worm: 'noworm', carpet: 'nocarpet', hooks: 'nohooks' },
		TAG: { fan: 'پنکه را روشن کن', worm: 'جوراب را بکش سر جاروبرقی', carpet: 'قالی را پایین بیاور', hooks: 'چوب‌لباسی‌ها را بده', kid: 'بچهٔ همسایه!', mic: 'میکروفون!', cat: 'گربه!' },
		DONE: { fan: 'طوفان آماده!', worm: 'کرم آماده!', carpet: 'پشتِ کرم آماده!', hooks: 'قلاب‌ها آماده!', kid: 'برو خانه!', mic: 'میکروفون بالا!', cat: 'پیشته!' },
		HALL: { nofan: ['طوفان کو؟ یک دانه شن هم تکان نخورد!', 'این که هوای خوبی است!'], noworm: ['از چی فرار می‌کند؟!', 'کرم کو؟ پولمان را پس بدهید!'], nocarpet: ['سوارِ چی شده؟ سوارِ شن؟', 'کرم کجا رفت؟!'], nohooks: ['افتاد! کرم بی‌راننده رفت!', 'آخ! این یکی واقعی بود!'], kid: ['آن بچه با بیلچه کیست؟!', 'بچه از همه بهتر بازی کرد!'] },
		SCOLD: { nofan: ['طوفانِ من کو؟! پنکه خاموش است!'], noworm: ['کرم کو؟! از هوا فرار می‌کند؟'], nocarpet: ['روی چی سوار شد؟! پشتِ کرم کو؟'], nohooks: ['بی‌قلاب؟! معلوم است که می‌افتد!'], kid: ['بچهٔ همسایه توی صحرای من چه می‌کند؟!'] },
		/** What the audience sees; a box W wide and 262 high. */
		film(g, W, H, { id, u, sec, on, t, evs }) {
			const C = CLOSE[id];
			if (C) {
				const [z, fx, dir, arms, mood] = C, eye = z > 6, zoom = 1 + clamp(sec / 5, 0, 1) * 0.05;
				keep(g, `sand${n}${id}${Math.round(W)}`, W, H, (c) => { land(c, W, eye ? 2.2 : 1.25, eye ? 250 : id === 'end' ? 150 : 190, 300); if (id === 'end' && !n) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rad(c, W * 0.82, 60, 260, 'rgba(255,190,120,.26)', 'rgba(255,190,120,0)'); c.fillRect(0, 0, W, H); } });
				const y = eye ? H * 0.42 + (394 - 150) * 0.4 * z * zoom : H + 205 * (z / 3.1);
				figure(g, on ? DBL : STAR, W * fx, y, z * zoom, { dir, turn: eye ? 0 : on ? 4 : 12, lean: id === 'ear' && !on ? -0.12 : 0, arms: on ? [2.7 + Math.sin(t * 12) * 0.25, arms[1]] : arms, mood: on ? 'happy' : mood, t });
				if (eye && !on) { g.save(); g.globalCompositeOperation = 'lighter'; for (const d of [-1, 1]) { const ex = W * fx + d * 0.4 * z * zoom * 30, ey = H * 0.42, r = 70 + Math.sin(t * 3) * 8; g.fillStyle = rad(g, ex, ey, r, 'rgba(90,170,255,.55)', 'rgba(90,170,255,0)'); g.fillRect(ex - r, ey - r, r * 2, r * 2); } g.restore(); }
				if (id === 'ear' && !on) for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1; g.beginPath(); g.ellipse(W * 0.2, H - 20, 20 + q * 90, 6 + q * 22, 0, Math.PI, TAU); g.strokeStyle = `rgba(255,248,220,${0.6 * (1 - q)})`; g.lineWidth = 4; g.stroke(); }
				streaks(g, W, t, 240, n ? 'rgba(220,220,255,.25)' : 'rgba(255,248,226,.4)', 8, 20, 250);
				return;
			}
			const G = 204, z = 0.56, who = on ? SHY : STAR;
			const shadow = (x, y = G) => { g.save(); g.translate(x, y); g.transform(1, 0, -2, 0.2, 0, 0); dot(g, 0, 30, 9, 34, n ? 'rgba(12,10,40,.36)' : 'rgba(96,40,24,.3)'); g.restore(); };
			if (id === 'walk') {
				const x = lerp(W * 0.24, W * 0.62, u), f = funny(sec), storm = evs.fan.done >= 0;
				land(g, W, 0.6, 163, sec * 40);
				shadow(x);
				figure(g, who, x, G - f.up, z, { legs: f.legs, arms: f.arms, lean: f.lean + (storm ? 0.15 : 0), mood: 'cool', t, ground: !f.up });
				if (storm) { wind(g, W, t); puffs(g, x + 60, G + 4, t, 6, 240); } else note(g, W * 0.5, 44, 'هوا صاف و آفتابی', 14);
			} else if (id === 'worm') {
				const x = lerp(W * 0.36, W * 0.8, ease(u)), q = stride(sec * 17), there = evs.worm.done >= 0, up = ease((sec - 1) / 1.1), wx = W * 0.2 + sec * 14;
				land(g, W, 0.6, 163, sec * 120);
				if (there) { if (up <= 0) { g.beginPath(); g.ellipse(wx, G - 26, 70, 16 + sec * 12, 0, Math.PI, TAU); g.fillStyle = m.b[0]; g.fill(); } else { puffs(g, wx + 70, G - 20, t, 9, 190); wormUp(g, wx, G - 10, 30 + up * 150, 62 + up * 22, 0.2 + Math.sin(sec * 5) * 0.05); puffs(g, wx - 20, G + 6, t + 0.4, 6, 130); } }
				shadow(x);
				figure(g, who, x, G - q.bounce * 0.5, z, { ...q, lean: 0.2, mood: there ? 'shout' : 'cool', t });
				if (!there) note(g, x - 34, G - 106, 'از چی؟', 15); else if (up > 0.2) wind(g, W, t, 0.5);
			} else {
				const back = evs.carpet.done >= 0, hooks = evs.hooks.done >= 0, x = W * 0.46, fall = back && !hooks ? clamp((sec - 1.3) / 0.9, 0, 1) : 0, y = back ? 150 : G;
				land(g, W, 0.6, 163, sec * 260);
				if (back) { wormBack(g, W, y, 60, sec); puffs(g, W * 0.3, y + 62, t, 9, 260); puffs(g, W * 0.9, y + 66, t + 0.3, 7, 220); }
				if (!back) { shadow(x, G); figure(g, who, x, G + 8, z, { legs: [1.3, 1.2], arms: [1.4, 1.2], lean: -0.3, mood: 'dizzy', t, ground: false }); for (const d of [0, 1]) line(g, [[x + 16, G - 44 + d * 6], [x + 90, G - 30 + d * 12]], '#e8d9b0', 2); puffs(g, x - 10, G + 8, t, 4, 90); note(g, x + 20, G - 106, 'کرم کو؟', 15); }
				else if (fall >= 1) text(g, 'آآآآ…', W * 0.14, y - 30, 16, '#fff');
				else { const fx = x - fall * W * 0.5, fy = y + 6 - Math.sin(fall * 2.4) * 40; if (hooks) for (const d of [0, 1]) line(g, [[x + 18, y - 44 + d * 5], [x + 70 + d * 14, y + 8]], '#e8d9b0', 2); figure(g, who, fx, fy - Math.abs(Math.sin(sec * 13)) * 3, z, fall ? { lean: -fall * 2.4, arms: [2.6, 2.4], legs: [0.8, -0.6], mood: 'shout', t, ground: false } : { legs: [0.5, -0.5], arms: hooks ? [1.4, 1.2] : [2.6 + Math.sin(t * 15) * 0.3, 2.4 + Math.cos(t * 13) * 0.3], lean: hooks ? -0.25 : Math.sin(t * 9) * 0.3, mood: hooks ? 'happy' : 'shout', t, prop: hooks ? hanger : null, behind: hooks ? hanger : null }); }
				wind(g, W, t, 0.6);
			}
		},
		/** What has come into the picture although it should not. */
		stray(g, W, H, k, p, t) { if (k === 'mic') mic(g, W * 0.3, lerp(-40, 86, p), 2, W * 0.1, -30); else if (k === 'cat') cat(g, lerp(W + 70, W * 0.74, p), H - 16, 2.3, t); else if (k === 'kid') figure(g, KID, lerp(W + 90, W * 0.8, p), H + 96, 1.9, { dir: -1, turn: 8, arms: [2.6 + Math.sin(t * 9) * 0.3, 0.3], mood: 'happy', t, prop: spade }); },
		/** Where a thing is on the set (for the finger). */
		where(k, e, W, H, low) { const F = H - low, cx = W / 2 + 6, x0 = Math.max(cx - 196, 44), bh = Math.min(F - 44, 240); return k === 'fan' ? [x0 + 14, F - 74] : k === 'hooks' ? [x0 + 14, F - bh + 34] : k === 'worm' ? [cx + 92, F - 24] : k === 'carpet' ? [cx + 78, F - bh + 30] : k === 'mic' ? [cx + 8, lerp(0, F - 168, e.p) + 4] : k === 'cat' ? [lerp(W + 30, cx + 64, e.p), F - 22] : [lerp(W + 30, cx + 62, e.p), F - 34]; },
		/** The set; W × H in its own units, the lowest `low` of them are under the button. */
		set(g, W, H, { id, u, sec, k, on, need, t, low, evs, past, hit }) {
			const L = hall(g, W, H, low, (g, bw, bh) => { if (need) land(g, bw, bh / 430, 160, sec * 60); else keep(g, `sandset${n}${Math.round(bh)}`, bw, bh, (c) => land(c, bw, bh / 430, 160)); }), { F, cx, by, mid } = L;
			const x0 = Math.max(cx - 196, 44), C = CLOSE[id], Z = 0.9, fn = evs.fan, wm = evs.worm, cp = evs.carpet, hk = evs.hooks, blow = fn.done >= 0 && (id === 'walk' || id === 'gaze');
			// the sandbox he stands in
			rr(g, mid - 66, F - 12, 132, 14, 4, '#b98a54'); rr(g, mid - 60, F - 16, 120, 9, 4, lin(g, 0, F - 16, 0, F - 7, '#ffd9a0', '#e2b06a')); label(g, mid - 40, F + 9, 'جعبهٔ شن', 0, 8, '#5a3a1c');
			// the fan that is the storm
			if (!past.walk || id === 'walk') { fan(g, x0 + 14, F, fn.done >= 0, t); if (fn.done < 0) text(g, 'z Z', x0 + 44, F - 96 + Math.sin(t * 2) * 3, 13, 'rgba(255,255,255,.6)'); }
			if (blow) for (let i = 0; i < 12; i++) { const q = (t * 1.3 + i / 12) % 1; dot(g, lerp(x0 + 44, mid + 70, q), F - 74 + Math.sin(q * 7 + i) * 26 + q * 30, 2.4, 2.4, `rgba(255,226,176,${0.8 * (1 - q)})`); }
			// the coat hangers on their nail
			if (hk.done < 0 || !(id === 'ride' || past.ride)) { const hx = x0 + 14, hy = by + 26; dot(g, hx, hy - 12, 3, 3, '#15111f'); for (const d of [0, 1]) { g.save(); g.translate(hx + d * 5, hy + d * 4); g.rotate(hk.done >= 0 ? Math.sin(t * 6 + d) * 0.3 : 0.06 * d); g.scale(0.8, 0.8); line(g, [[0, -6], [-26, 12], [26, 12], [0, -6]], '#c9ced8', 3); line(g, [[0, -6], [0, -14]], '#c9ced8', 3); g.restore(); } }
			// the rolled carpet on its ropes
			const down = cp.done < 0 ? 0 : ease(cp.done * 2), riding = id === 'ride' && cp.done >= 0, rx = riding ? mid : cx + 78, ry = riding ? F - 26 : lerp(by + 30, by + 74, down);
			if (!past.ride || id === 'ride') { if (!riding) for (const d of [-1, 1]) line(g, [[rx + d * 30, 10], [rx + d * 30, ry - 10]], '#e8d9b0', 2.5); if (id !== 'ride' || cp.done >= 0) carpet(g, rx, ry, riding ? Math.sin(sec * 9) * 0.06 : cp.done < 0 ? 0.12 + Math.sin(t * 2) * 0.03 : 0); }
			// the vacuum cleaner; the helper on his ladder holds its hose over the one who runs
			const bite = id === 'worm' && wm.done >= 0;
			if (!past.worm || id === 'worm') vacuum(g, cx + 92, F, wm.done >= 0, t);
			const lx = ladder(g, L, { arms: bite ? [2.2 + Math.sin(sec * 9) * 0.3, 0.3] : id === 'ride' && cp.done >= 0 ? [1.6 + Math.sin(sec * 9) * 0.5, 1.2] : [0.3, 0.3], mood: bite || id === 'ride' ? 'happy' : 'cool', t });
			if (wm.done >= 0 && (!past.worm || id === 'worm')) { const sx = bite ? mid + 26 + Math.sin(sec * 7) * 10 : cx + 128, sy = bite ? F - 150 + Math.abs(Math.sin(sec * 7)) * 22 : F - 40; line(g, [[cx + 110, F - 16], [bite ? lx - 16 : cx + 122, bite ? F - 132 : F - 30], [sx, sy - 6]], '#3a3350', 6); sock(g, sx, sy, bite ? 0.5 : 0.2, t); }
			const act = (who, x) => {
				const wrong = (who === DBL) !== !!need;
				if (C) return figure(g, who, x, F - 9, Z, { dir: C[2], turn: 12, arms: wrong ? [2.7 + Math.sin(t * 12) * 0.25, C[3][1]] : C[3], mood: wrong ? 'happy' : C[4], t });
				if (wrong) return figure(g, who, x + Math.sin(t * 40) * 2, F - 9, Z, { arms: [2.7, 2.6], lift: 18, mood: hit ? 'dizzy' : 'shout', t });
				if (id === 'walk') { const f = funny(sec); return figure(g, who, x, F - 9 - f.up, Z, { legs: f.legs, arms: f.arms, lean: f.lean + (fn.done >= 0 ? 0.15 : 0), mood: 'cool', t, ground: !f.up }); }
				if (id === 'worm') { const q = stride(sec * 17); return figure(g, who, x, F - 9 - q.bounce * 0.6, Z, { ...q, lean: 0.18, mood: wm.done >= 0 ? 'shout' : 'cool', t }); }
				if (cp.done < 0) return figure(g, who, x, F - 2, Z, { legs: [1.3, 1.2], arms: [1.4, 1.2], lean: -0.3, mood: 'dizzy', t, ground: false });
				const fall = hk.done < 0 ? clamp((sec - 1.3) / 0.7, 0, 1) : 0;
				if (fall >= 1) { for (let i = 0; i < 5; i++) { const w = t * 5 + (i / 5) * TAU; dot(g, x - 58 + Math.cos(w) * 26, F - 50 + Math.sin(w) * 7, 4, 4, '#ffe169'); } return figure(g, who, x - 62, F - 4, Z, { lean: -1.5, arms: [2.6, 2.4], mood: 'dizzy', t, ground: false }); }
				return figure(g, who, x - fall * 62, F - 34 - Math.abs(Math.sin(sec * 9)) * 5 + fall * 30, Z, { legs: [0.95, -0.95], arms: hk.done >= 0 ? [1.4, 1.2] : [2.6 + Math.sin(t * 15) * 0.3, 2.4], lean: hk.done >= 0 ? -0.2 : -fall * 1.5 + Math.sin(t * 9) * 0.25, mood: hk.done >= 0 ? 'happy' : 'shout', t, ground: false, prop: hk.done >= 0 ? hanger : null, behind: hk.done >= 0 ? hanger : null });
			};
			pair(g, L, { k, on, t, STAR, DBL, act });
			camera(g, L, t);
			// guests
			if (evs.mic.p > 0) mic(g, cx + 8, lerp(0, F - 168, evs.mic.p), 1, cx - 90, -10);
			if (evs.cat.p > 0) cat(g, lerp(W + 30, cx + 64, evs.cat.p), F, 1, t);
			if (evs.kid.p > 0) figure(g, KID, lerp(W + 30, cx + 62, evs.kid.p), F, 0.5, { dir: -1, turn: 8, arms: [2.4 + Math.sin(t * 9) * 0.3, 0.3], mood: 'happy', t, prop: spade });
		},
	};
};
