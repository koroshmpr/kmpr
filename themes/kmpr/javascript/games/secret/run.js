/**
 * One level (or one endless walk) of «بادیگارد بیبو»: rules, timing and what flies through the air. Lengths are pixels of the
 * small picture (view.js), 10 of them a metre. Time is counted in beats of the music: s.W beats walked, and every hazard belongs
 * to one of them. When he stops (somebody touched him, he stumbled) W stands still, and with it everything that could hurt him.
 */
import { clamp, fa, lerp, pick, rand } from '../lib/util.js';
import { art, COL, sprite, ART } from './sprites.js';
import { HUM } from './bibo.js';
import { blit, fill, memo, prop, WIDE } from './props.js';
import { closing, ENDLESS, FINALE, HINTS, LEVELS, NAMES, opening, POUR, ROAD, route, TOOL } from './story.js';

const M = 10, WIDTH = { hole: 26, puddle: 30, dog: 34, crab: 24 };
const FLY = ['bat', 'melon', 'rain'];
const CLOSE = { crate: 1.15, branch: 1.15 }; // beats before it meets him: saved in the last moment

export function run({ level, view: v, him, snd, calm, fine, seen, on }) {
	const E = level === ENDLESS, L = E ? ROAD : LEVELS[level], ppb = L.ppb, known = new Set(seen), fresh = level === 0 && !known.has('hole'), next = route(level, seen);
	const s = { phase: 'open', t: 0, pt: 0, B: 0, W: 0, x: 0, hold: 0, inv: 0, hearts: E ? 1 : 3, max: E ? 1 : 3, saved: 0, close: 0, streak: 0, over: 0, fall: 0, y: 0, dx: 0, place: E ? 0 : level, track: level, log: [], shake: 0, pan: 0, cards: false };
	let hz = [], bits = [], hand = null, more = true, end = 0, line = '', lineT = 0, anchor = 0, pad = 8, beat = -1, count = 0, fallAt = null, loaded = -1, bird = 0, gift = null, wide = 0, memos = [];
	const p = { x: -99, y: -99, mouse: false, key: false, down: new Map() };
	him.tempo(snd.bpm(level));
	const bit = (o) => bits.length < 90 && bits.push({ vx: 0, vy: 0, g: 0, life: 1, size: 2, ...o });
	const burst = (x, y, n, cols, pow = 50) => { for (let i = 0; i < n; i++) bit({ x, y, vx: rand(-pow, pow), vy: rand(-pow * 1.5, -pow * 0.2), g: 200, life: rand(0.4, 0.9), col: pick(cols) }); };
	const tell = (text, sec = 3) => { if (text === line) return; line = text; lineT = sec; on.line(text); };
	const ahead = () => v.w - anchor;
	const placeAt = (x) => (E ? Math.floor(Math.max(0, x) / (ROAD.stage * ppb)) : level);

	/* ---------- hazards ---------- */
	const add = (k, n, first = false) => { const h = { k, n, first, x: Math.round(n * ppb), st: 'wait', seed: Math.random() * 9, ot: 0, exp: 0, um: 0 }; hz.push(h); return h; };
	const left = (h) => h.n - s.W; // beats until it meets him
	const spawn = () => { while (more && end < s.W + 26) { const q = next(); if (!q) { more = false; break; } q.forEach((h) => add(h.k, h.n, h.first)); end = q[q.length - 1].n; } };
	const save = (h) => {
		if (h.done) return;
		h.done = true;
		s.saved++;
		s.streak++;
		s.log.push(h.k);
		known.add(h.k);
		snd.streak(s.streak >= 5 ? 1 : 0);
		if (h.k !== 'rain') {
			const [x, y] = mid(h), close = left(h) < (CLOSE[h.k] || 0.8);
			if (close) s.close++;
			burst(v.cam + x, y, close ? 16 : 8, [COL.Y, COL.W, COL.T], close ? 85 : 55);
			snd.play('coin', close ? 0.1 : 0.06, { rate: 1 + Math.min(s.streak, 12) * 0.045 });
			if (close) on.word('لب مرز!', x, y); else if (s.streak % 5 === 0) on.word(`${fa(s.streak)} تا پشت هم!`, x, y);
		}
		if (h.hint && line === h.hint) tell('');
		on.score();
	};
	const hurt = (h, how) => {
		if (s.inv > 0 || s.phase !== 'walk') return;
		h.done = true;
		h.st = { bat: 'gone', melon: 'gone', rain: 'gone1', crate: 'drop', dog: 'up' }[h.k] || 'gone0';
		s.hearts--;
		s.streak = 0;
		snd.streak(0);
		s.inv = 5;
		s.shake = calm ? 0 : 0.3;
		snd.play(how === 'wet' ? 'splash' : h.k === 'dog' ? 'growl' : 'hit', 0.3);
		burst(s.x, v.g - 14, 9, how === 'wet' ? [COL.S, COL.W] : [COL.A, COL.W, COL.R]);
		on.hearts(s.hearts);
		him.ouch();
		if (how === 'fall') { fallAt = h; s.fall = s.t; }
		if (!s.hearts) return lose();
		s.hold = Math.max(s.hold, 2);
	};
	const reach = (x, y) => { hand = { x, y, t: 0 }; };
	/** Our hand at it: a plank, a prop, a pillow, a bucket, or a slap. */
	const act = (h) => {
		if (h.st !== 'wait' || s.phase !== 'walk' || !seenNow(h)) return false;
		reach(...mid(h));
		save(h);
		h.ot = 0;
		if (h.k === 'bat') { const [x, y] = batAt(h); Object.assign(h, { st: 'off', bx: x, by: y, vx: 110, vy: -80 }); snd.play('flip', 0.3); snd.play('body', 0.16); } else if (h.k === 'melon') { const x = melonAt(h); h.st = 'gone'; snd.play('squish', 0.3); for (const d of [-1, 1]) bit({ x, y: v.g - 8, vx: d * 34, vy: -60, g: 210, life: 1.4, spr: ART.half, floor: true }); burst(x, v.g - 8, 10, [COL.R, COL.G, COL.K]); } else { h.st = 'ok'; snd.play('wood', 0.26); }
		return true;
	};

	/* ---------- where things are ---------- */
	const melonAt = (h) => s.x + left(h) * ppb * 1.5 + 6;
	const batAt = (h) => {
		const d = left(h), far = [ahead() + 16, -100], hover = [40 + Math.sin(s.t * 1.9 + h.seed) * 12, -60 + Math.sin(s.t * 3.4) * 8], hit = [2, -12];
		const [a, b, u] = d > 3.6 ? [far, hover, clamp((5.2 - d) / 1.6, 0, 1)] : d > 1 ? [hover, hover, 0] : [hover, hit, clamp(1 - d, 0, 1) ** 2];
		return [s.x + lerp(a[0], b[0], u), v.g + lerp(a[1], b[1], u)];
	};
	const cloudAt = (h) => { const d = left(h), e = -POUR - d; return s.x + (e > 0 ? -e * 45 : lerp(2, ahead() + 34, clamp((d - 1) / 3, 0, 1))); };
	const live = (h) => (h.k === 'rain' ? left(h) < 4.2 : h.k === 'bat' ? left(h) < 5.2 : h.k === 'melon' ? left(h) * ppb * 1.5 < ahead() + 12 : true);
	const rect = (h) => {
		const X = h.x - v.cam, g = v.g;
		if (h.k === 'hole') return [X, g - 4, 26, 26];
		if (h.k === 'puddle') return [X, g - 6, 30, 16];
		if (h.k === 'crate') return [X - 12, g - 66, 24, 24];
		if (h.k === 'branch') return [X - 4, g - 32, 42, 26];
		if (h.k === 'dog') return [X - 1, g - 16, 34, 18];
		if (h.k === 'crab') return [X, g - 17, 24, 18];
		if (h.k === 'melon') return [melonAt(h) - v.cam - 9, g - 20, 18, 20];
		if (h.k === 'bat') { const [a, b] = batAt(h); return [a - v.cam - 13, b - 8, 26, 16]; }
		return [cloudAt(h) - v.cam - 21, g - 104, 42, 18];
	};
	const mid = (h) => { const [a, b, w, q] = rect(h); return [a + w / 2, b + q / 2]; };
	const seenNow = (h) => { if (!live(h)) return false; const r = rect(h); return r[0] < v.w - 5 && r[0] + r[2] > 0; };
	const me = () => [anchor - 11, v.g - 24 - Math.max(0, s.y), 22, 24];
	const near = (r, x, y) => Math.hypot(Math.max(r[0] - x, 0, x - r[0] - r[2]), Math.max(r[1] - y, 0, y - r[1] - r[3]));
	const target = (x, y) => {
		let best = null, d = pad;
		for (const h of hz) if (h.st === 'wait' && h.k !== 'rain' && seenNow(h)) { const q = near(rect(h), x, y) * (TOOL[h.k] === 3 ? 0.6 : 1); if (q < d) { d = q; best = h; } }
		return near(me(), x, y) < d && !(best && d < 2) ? 'me' : best;
	};
	const rain = () => hz.find((h) => h.k === 'rain' && h.st === 'wait' && live(h));
	const over = (q) => Math.hypot(q.x - anchor, q.y - (v.g - 26)) < 50;
	const shade = () => p.key || (p.mouse && over(p)) || [...p.down.values()].some((q) => q.hold && over(q));
	/** Touched. He is cross, does something about it, and everything waits for him. */
	const poke = () => {
		if (s.phase !== 'walk' || fallAt) return;
		reach(anchor - 1, v.g + 1); // from below, so it does not cover him
		const n = him.tap();
		if (!n) return;
		s.hold = Math.ceil(s.hold) + n;
		s.taps = (s.taps || 0) + 1;
		snd.play('body', 0.12);
	};

	/** The very first hole of a new player: he likes this part of his song and dances on the spot until somebody helps. */
	const lesson = () => (fresh && s.phase === 'walk' && s.saved === 0 && hz.find((h) => h.k === 'hole' && h.first && h.st === 'wait' && left(h) < 1.3)) || null;

	const moveHazard = (h, T, dW) => {
		const d = left(h), px = d * ppb;
		h.ot += T;
		if (h.first && !h.hint && h.st === 'wait' && !known.has(h.k) && seenNow(h) && !hz.some((q) => q !== h && q.st === 'wait' && q.n < h.n && q.n > s.W - 1)) { h.hint = h.k === 'rain' && (fine || p.mouse) ? HINTS.rainMouse : HINTS[h.k]; tell(h.hint, 7); }
		if (h.st === 'off') { h.bx += h.vx * T; h.by += h.vy * T; h.vy -= 40 * T; if (h.by < -20) h.st = 'gone'; return; }
		if (h.k === 'crate' && h.st === 'drop') { h.vy = (h.vy || 0) + 520 * T; h.y = (h.y || 0) + h.vy * T; if (h.y > 42) { h.st = 'gone0'; h.y = 0; burst(h.x, v.g - 10, 14, [COL.B, COL.b, COL.Y], 60); snd.play('wood', 0.2); } }
		if (h.k === 'rain') {
			h.pour = h.st === 'wait' && d <= 0 && d > -POUR;
			const sh = h.st === 'wait' && live(h) && d > -POUR && shade() && !him.busy;
			h.um = clamp(h.um + (sh ? T : -T) * 8, 0, 1);
			h.dry = sh;
			if (h.pour) { h.exp = Math.max(0, h.exp + (sh ? -dW * 0.6 : dW)); if (h.exp > (h.first ? 5 : 3.2)) hurt(h, 'wet'); }
			if (h.st === 'wait' && d <= -POUR) { h.st = 'gone1'; if (s.inv <= 0) save(h); }
			if (d < -POUR - 7) h.st = 'gone';
			return;
		}
		if (h.st !== 'wait') { if (h.k !== 'melon' && px < -anchor - 100) h.st = 'gone'; return; }
		const hit = { hole: px < -6, puddle: px < -6, dog: px < -2, crab: px < -2, crate: px < 9, branch: px < 9, melon: d < 0.12, bat: d < 0.02 }[h.k];
		if (!hit) return;
		if (s.inv > 0) { h.st = h.k === 'crate' ? 'drop' : FLY.includes(h.k) ? 'gone' : 'gone0'; return; }
		if (h.k === 'melon') burst(s.x + 8, v.g - 8, 10, [COL.R, COL.G]);
		hurt(h, h.k === 'hole' ? 'fall' : h.k === 'puddle' ? 'wet' : 'bonk');
	};

	/* ---------- beginning and end ---------- */
	const intro = () => {
		s.phase = 'open';
		him.cone(false);
		him.pose(level && !E ? 'hm' : 'front', { joy: !level || E });
		tell(opening(level), 4.5);
	};
	const start = () => { s.phase = 'walk'; s.pt = 0; him.walk(); snd.music(level, () => s.B); };
	const lose = () => {
		s.phase = 'lost';
		s.pt = 0;
		s.over = 1;
		snd.dip(0.18, 0.8);
		snd.rain(0);
		tell('');
	};
	const win = () => {
		s.phase = 'end';
		s.pt = 0;
		s.over = 1;
		hz = [];
		snd.rain(0);
		snd.streak(0);
		snd.dip(0.22, 0.6);
		// the last things we did for him, close together, the way he comes back to them
		const ks = s.log.filter((k, i) => k !== s.log[i - 1]).slice(-24), some = ks.length > 9 ? [...new Set(ks), ...ks].slice(0, 9) : ks;
		let x = -30;
		memos = some.map((k) => { x -= WIDE[k]; const q = { k, x }; x -= 8; return q; });
		wide = Math.max(0, -x - anchor * 0.5);
		him.pose('front');
		on.end('soon');
	};
	const cue = (name, at, fn) => { if (s.pt >= at && !s['c_' + name]) { s['c_' + name] = true; fn(); } };
	const PAN = () => 1.7 + clamp(wide / 210, 0.9, 2.3);
	const ending = (T) => {
		const back = PAN(), home = back + 0.35, t = s.pt, fin = level === 4;
		cue('off', 0.35, () => { him.cone(false); him.pose('front'); snd.play('flip', 0.24); });
		cue('huh', 0.8, () => him.bubble('ask', 'mako', 500));
		cue('turn', 1.35, () => him.pose('', { how: 'scaleX(-1)', lips: true }));
		const u = t < 1.7 ? 0 : t < back ? (t - 1.7) / (back - 1.7) : t < home ? 1 : Math.max(0, 1 - (t - home) / 0.7), ease = u * u * (3 - 2 * u), steps = Math.max(1, memos.length);
		s.pan = wide * (calm ? Math.round(ease * steps) / steps : ease);
		cue('wow', home + 0.45, () => { him.pose('front', { wow: true }); him.act(['none', 'translateY(-10px)', 'none'], 260); him.bubble('ask', 'mita ma', 700); tell(fin ? FINALE[0] : closing(), 9); });
		cue('blush', home + 1.35, () => { him.pose('blush'); snd.dip(0.8, 0.8); gift = { t: 0 }; });
		cue('hug', home + 2.1, () => { him.pose('front', { joy: true, how: 'translateX(9px) rotate(9deg)' }); him.shift(0, 10, 260); him.bubble('glad', 'bitu loli', 800); snd.play('level', 0.16); });
		cue('gift', home + 3.1, () => { if (fin) { gift.phones = true; tell(FINALE[1], 9); snd.play('ach', 0.16); } him.pose('front', { joy: true }); him.shift(10, 0, 260); });
		cue('dance', home + 3.5, () => { him.pose('front', { joy: true }); him.dancing(true); });
		if (gift) gift.t += T;
		const y = v.g - 30, from = home + 2.1;
		if (t > from && Math.random() < T * (fin ? 14 : 5)) bit({ x: s.x + rand(-26, 34), y: y + rand(-8, 14), vx: rand(-8, 8), vy: rand(-26, -12), life: 1.3, spr: Math.random() < 0.6 ? ART.heart : ART.petal });
		if (fin && t > home + 3.1 && !calm) { if (Math.random() < T * 9) bit({ x: v.cam + rand(0, v.w), y: -4, vx: rand(-9, 9), vy: rand(16, 30), life: 5, spr: ART.petal }); if (Math.random() < T * 1.6) { burst(v.cam + rand(0.1, 0.9) * v.w, rand(0.12, 0.4) * v.g, 16, pick([[COL.A, COL.Y], [COL.T, COL.W], [COL.R, COL.P], [COL.U, COL.S]]), 70); snd.play('stones', 0.05); } }
		if (t > home + (fin ? 5.2 : 4)) finish('won');
	};
	const finish = (how) => { if (s.cards) return; s.cards = true; on.end(how); };

	/* ---------- one step ---------- */
	const step = (T) => {
		s.t += T;
		s.pt += T;
		s.shake = Math.max(0, s.shake - T);
		if (hand && (hand.t += T) > 0.4) hand = null;
		if (lineT > 0 && (lineT -= T) <= 0) tell('');
		if (bits.length) bits = bits.filter((b) => { b.life -= T; b.vy += b.g * T; b.x += b.vx * T; b.y += b.vy * T; if (b.floor && b.y > v.g - 5) { b.y = v.g - 5; b.vy *= -0.4; b.vx *= 0.6; } return b.life > 0; });
		if (s.phase === 'open') {
			const t = s.t;
			cue('look', 0.45, () => { if (level && !E) him.bubble('ask', 'mako', 350); });
			cue('cone', 1.1, () => { him.cone(true); him.pose('front', { joy: true }); snd.play('flip', 0.26); him.act(['none', 'translateY(-8px)', 'none'], 240); });
			if (t > 1.6) start();
			return;
		}
		// the beat follows the music that is really heard, gently
		const bpm = snd.bpm(s.track), sb = snd.beat();
		let dB = (T * bpm) / 60;
		if (sb !== null) { const e = sb - s.B, off = e - Math.round(e); dB += clamp(off * 0.06, -0.12 * dB, 0.12 * dB); }
		s.B += dB;
		const n = Math.floor(s.B);
		if (n !== beat) { beat = n; onBeat(count++); }
		if (s.phase === 'end') return ending(T);
		if (s.phase === 'lost') {
			const t = s.pt;
			if (fallAt) { him.shiftY(-24); s.y = -24; }
			cue('sit', 1.5, () => { fallAt = null; s.y = 0; him.cone(false); him.pose('back', { how: 'translateY(2px) scaleY(.94)' }); him.bubble('sad', 'bibo tepu', 900); });
			cue('peek', 4.5, () => him.pose('peek', { how: 'translateY(2px) scaleY(.94)' }));
			if (t > 2.3) finish('lost');
			return;
		}
		let dW = dB;
		const wait = lesson();
		if (wait) { dW = 0; if (!s.wait) { s.wait = true; him.pose('front', { joy: true }); him.bubble('glad', 'lalila', 900); } if (!line) tell(HINTS.hole, 7); } else if (s.wait) { s.wait = false; if (!him.busy) { him.walk(); him.happy(); } }
		if (s.hold > 0) { const q = Math.min(dW, s.hold); s.hold -= q; dW -= q; if (s.hold <= 1e-9) { s.hold = 0; him.walk(); if (!fallAt) him.happy(); } }
		s.W += dW;
		s.x = s.W * ppb;
		s.inv = Math.max(0, s.inv - dW);
		him.blink(s.inv > 0 && s.inv < 3.5);
		spawn();
		for (const h of hz) moveHazard(h, T, dW);
		if (hz.some((h) => h.st === 'gone')) hz = hz.filter((h) => h.st !== 'gone');
		if (s.phase !== 'walk') return;
		const wet = hz.some((h) => h.pour);
		if (wet !== s.wet) { s.wet = wet; snd.rain(wet ? 0.1 : 0); v.dark.classList.toggle('is-on', wet); }
		// into the hole, and out of it
		if (fallAt) {
			const d = s.x - fallAt.x, sec = s.t - s.fall;
			if (s.hold > 0) { s.y = -Math.min(1, (sec / 0.25) ** 2) * 25; s.dx = Math.min(1, sec / 0.2) * (13 - d); } else { const u = clamp((d - 6) / 30, 0, 1); s.y = lerp(-25, 0, u) + Math.sin(u * Math.PI) * 24; s.dx = lerp(7, 0, u); if (u >= 1) { fallAt = null; s.y = s.dx = 0; } }
		} else { const up = hz.find((h) => h.st === 'ok' && (h.k === 'dog' || h.k === 'crab') && s.x > h.x - 8 && s.x < h.x + WIDTH[h.k] + 8); s.y = up ? Math.sin(clamp((s.x - up.x + 8) / (WIDTH[up.k] + 16), 0, 1) * Math.PI) * 19 : 0; }
		him.shiftY(s.y, s.dx);
		const q = placeAt(s.x);
		if (E) {
			// a new place brings its own song, on the bar
			const near = Math.floor((s.W + 14) / ROAD.stage), song = (k) => (k % 6 === 0 ? ENDLESS : (k % 6) - 1);
			if (near !== loaded) { loaded = near; snd.load(song(near)); v.soon([near % 5]); }
			if (q !== s.place) { s.place = q; s.track = song(q); him.tempo(snd.bpm(s.track)); s.B = s.W - q * ROAD.stage; beat = 0; snd.music(s.track, () => s.B); snd.streak(s.streak >= 5 ? 1 : 0); tell(NAMES[q % 5], 2.5); }
		} else if (s.W >= L.beats) return win();
		on.score();
	};
	const onBeat = (n) => {
		if (s.phase === 'lost') return;
		if (s.wait) { if (!him.busy && !calm) him.act(['none', 'translateY(-5px)', 'none'], 300); return; }
		if (s.phase === 'walk') him.beat(n, !(rain() || fallAt));
		else him.beat(n);
		if (s.phase !== 'walk' || calm) return;
		if (!him.busy && n % 14 === 5 && !hz.some((h) => h.st === 'wait' && left(h) < 3 && seenNow(h))) { // his bubble never covers what the player has to see
			 const [m, w] = pick(HUM); him.bubble(m, w, 500); }
		// the world as he sees it
		if (n % 2 === 0) bit({ x: s.x + rand(-16, 22), y: v.g - rand(24, 40), vx: rand(4, 26), vy: rand(-14, -6), life: 1.2, spr: pick([ART.petal, ART.petal, ART.note, ART.heart]) });
		if (s.streak >= 5) bit({ x: s.x - 12, y: v.g - 26, vx: rand(-8, 8), vy: -20, life: 0.9, spr: ART.note });
	};

	/* ---------- drawing ---------- */
	/** Only what comes next is marked, and what follows it at once: two or three marks on one picture are none. */
	const marked = () => { const q = hz.filter((h) => h.st === 'wait' && seenNow(h) && left(h) > -1 - (h.k === 'rain' ? POUR : 0)), to = Math.min(...q.map(left)); return q.filter((h) => left(h) - to < 2.2); };
	const mark = (x, h) => {
		if (h.st !== 'wait' || !seenNow(h) || (h.k === 'rain' && (h.dry || left(h) < -POUR))) return;
		const r = h.k === 'rain' ? [me()[0] - 8, me()[1] - 24, 38, 50] : rect(h), o = beat % 2 ? 2 : 4, [a, b, w, q] = r;
		x.fillStyle = h.k !== 'rain' && left(h) < 1.6 && !s.wait ? COL.R : COL.A;
		for (const i of [0, 1]) for (const j of [0, 1]) { const X = i ? a + w + o - 6 : a - o, Y = j ? b + q + o - 2 : b - o; x.fillRect(X, Y, 6, 2); x.fillRect(i ? X + 4 : X, j ? Y - 4 : Y, 2, 6); }
		const c = h.k === 'rain' ? cloudAt(h) - v.cam : a + w / 2;
		x.drawImage(art('warn'), clamp(c - 8, 2, v.w - 18), Math.max(20, (h.k === 'rain' ? v.g - 104 : b) - 20 - o));
		if (fine) x.drawImage(sprite(ART['k' + TOOL[h.k]], 1), a + w + o + 2, b - o);
	};
	const spin = (x, c, X, Y, r) => { x.save(); x.translate(X, Y); x.rotate(r); x.drawImage(c, -c.width / 2, -c.height / 2); x.restore(); };
	const drawRain = (x, h) => {
		if (!live(h)) return;
		const X = cloudAt(h) - v.cam, top = v.g - 104;
		x.drawImage(art('cloud'), X - 21, top);
		if (h.um) {
			const y = v.g - 46 - Math.max(0, s.y) - (1 - h.um) * 10;
			x.globalAlpha = h.um;
			fill(x, COL.K, anchor + 11, y + 10, 4, 28); fill(x, COL.Y, anchor + 12, y + 10, 2, 27);
			blit(x, art('umb'), anchor - 14, y);
			blit(x, art('fist'), anchor + 3, y + 28);
			x.globalAlpha = 1;
		}
		if (!h.pour) return;
		const cover = h.um > 0.5, head = v.g - 22 - (cover ? 20 : 0), w = cover ? 17 : 10;
		for (const c of [COL.S, COL.W]) {
			x.fillStyle = c;
			for (let i = c === COL.W ? 0 : 1; i < 40; i += c === COL.W ? 4 : 1) { if (c === COL.S && i % 4 === 0) continue; const a = X - 19 + ((i * 17 + (i % 3) * 5) % 39), stop = Math.abs(a - anchor) < w ? head : v.g, len = stop - top - 14, y = (s.t * 150 + i * 61) % (len + 20); if (y < len) x.fillRect(a, top + 14 + y, 1, 5); else x.fillRect(a - 2 + (i % 2) * 4, stop - 2, 1, 1); }
		}
		if (h.exp > 0.3 && !h.dry) { fill(x, COL.K, anchor - 12, v.g + 5, 24, 5); fill(x, COL.S, anchor - 11, v.g + 6, 22 * Math.min(1, h.exp / (h.first ? 5 : 3.2)), 3); }
	};
	const draw = () => {
		const cam = s.x - anchor - s.pan, b = placeAt(cam + v.w), a = placeAt(cam), edge = b * ROAD.stage * ppb, at = edge - cam;
		if (E) v.move(cam, a % 5, b % 5, a === b ? 1 : clamp((v.w - at) / (v.w * 0.7), 0, 1), a === b ? 0 : edge); else v.move(cam, level, level, 1, 0);
		v.jolt(s.shake > 0 ? Math.round(Math.sin(s.t * 70) * 2) : 0);
		him.slide(s.pan);
		v.clear();
		const x = v.wx, f = v.fx;
		for (const h of hz) if (!FLY.includes(h.k)) { const X = h.x - v.base; if (X < v.w + 20 && X > -90) prop(x, h, X, v.g, s.t, placeAt(h.x) % 5, left(h) < 2.5); }
		for (const m of memos) { const X = Math.round(s.x) + m.x - v.base; if (X < v.w + 20 && X > -100 && s.pt > 1.3) memo(x, m.k, X, v.g, s.t, level % 5); }
		for (const h of hz) {
			if (h.k === 'melon' && live(h) && h.st === 'wait') spin(f, art('melon'), melonAt(h) - v.cam, v.g - 9 - Math.abs(Math.sin(s.W * Math.PI)) * 5, -s.W * 2.6);
			else if (h.k === 'rain') drawRain(f, h);
			else if (h.k === 'bat' && live(h)) { const [X, Y] = h.st === 'off' ? [h.bx, h.by] : batAt(h), c = art(Math.floor(s.t * 9) % 2 ? 'bat0' : 'bat1'); if (h.st === 'off') spin(f, c, X - v.cam, Y, h.ot * 12); else f.drawImage(c, X - v.cam - 13, Y - 8); }
		}
		// a bird that is there for him only
		if (s.phase === 'walk' && !calm) { bird = s.hold ? bird * 0.9 : Math.min(1, bird + 0.01); if (bird > 0.05) f.drawImage(art(Math.floor(s.t * 7) % 2 ? 'bird0' : 'bird1'), anchor - 30 + Math.sin(s.t * 1.1) * 12 - (1 - bird) * 60, v.g - 48 + Math.sin(s.t * 2.3) * 5 - (1 - bird) * 30); }
		for (const o of bits) { if (o.life < 0.25 && Math.floor(o.life * 40) % 2) continue; const X = o.x - v.cam; if (o.spr) { const c = sprite(o.spr); f.drawImage(c, X - c.width / 2, o.y - c.height / 2); } else { f.fillStyle = o.col; f.fillRect(X, o.y, o.size, o.size); } }
		if (gift) { const u = Math.min(1, gift.t * 2.4), X = anchor + s.pan + lerp(70, 13, 1 - (1 - u) ** 3), c = art('hand'); if (!(gift.t > 2.2 && !gift.phones)) { f.drawImage(c, X, v.g - 20, 20, 20); if (gift.phones) f.drawImage(sprite(ART.coneFront), X - 3, v.g - 38); } }
		for (const h of marked()) mark(f, h);
		// how it is done, shown once
		if (s.wait && !hand) { const h = lesson(), u = (s.t * 1.4) % 1; if (h && !(fine && p.x > -50 && near(rect(h), p.x, p.y) < 20)) { const [X, Y] = mid(h); f.drawImage(art('hand'), X - 8, Y + (u < 0.5 ? 10 - u * 20 : (u - 0.5) * 20)); } }
		if (hand) f.drawImage(art('hand'), hand.x - 8, hand.y + (hand.t < 0.1 ? (0.1 - hand.t) * 80 : 0));
		else if (p.mouse && fine && p.x > -50 && !hz.some((h) => h.um > 0.3) && !s.cards) f.drawImage(art('hand'), p.x - 8, him.busy && over(p) ? Math.max(p.y - 1, v.g + 1) : p.y - 1);
	};

	spawn();
	intro();
	return {
		s, p, draw, target, rect, add, marked,
		step,
		get hazards() { return hz; },
		get line() { return line; },
		/** for tests: where the road is on the screen, in css pixels */
		screenX: () => -v.cam * v.k,
		/** for tests: goes on at this beat with a clear road */
		skip(n) { hz = []; end = Math.max(end, n + 6); s.W = n; s.x = n * ppb; },
		/** for tests: no more hazards; keep: those already there stay */
		empty(keep) { if (!keep) hz = []; more = false; },
		poke, act,
		size(a, d) { anchor = a; pad = d; him.place(a); },
		/** Tapped at the end: on to the card. */
		hurry() { if (s.phase === 'end' && s.pt > 1.2 && !s.cards) { s.pt = Math.max(s.pt, PAN() + 0.35 + 3.4); if (s.c_dance) finish('won'); } else if (s.phase === 'lost' && s.pt > 0.8) s.pt = Math.max(s.pt, 2.3); else if (s.phase === 'open') s.t = Math.max(s.t, 1.1); },
		down(id, x, y, mouse) {
			Object.assign(p, { x, y, mouse });
			if (s.phase !== 'walk') return this.hurry();
			const h = target(x, y), q = { x, y, hold: !mouse, t: s.t, me: false };
			p.down.set(id, q);
			if (h === 'me') { if (!mouse && rain()) q.me = true; else { q.hold = false; poke(); } } else if (h) { q.hold = false; act(h); } else if (!rain()) reach(x, y);
		},
		move(id, x, y, mouse) { p.x = x; p.y = y; p.mouse = mouse; const q = p.down.get(id); if (!q) return; q.x = x; q.y = y; if (s.phase === 'walk') { const h = target(x, y); if (h && h !== 'me' && TOOL[h.k] === 3) act(h); } },
		up(id) { const q = p.down.get(id); p.down.delete(id); if (q && q.me && s.t - q.t < 0.24) poke(); },
		leave() { p.x = p.y = -99; },
		release() { p.down.clear(); p.key = false; },
		key(k, on2) {
			if (k === 2) { p.key = on2; return; }
			if (!on2) return;
			if (s.phase !== 'walk') return;
			const h = hz.filter((q) => q.st === 'wait' && TOOL[q.k] === k && seenNow(q) && left(q) > -1).sort((a, b) => left(a) - left(b))[0];
			if (h) act(h);
		},
		seen: () => [...known],
		progress: () => (E ? 0 : clamp(s.W / L.beats, 0, 1)),
		result: () => { const m = Math.max(0, Math.floor(s.x / M)); return { m, saved: s.saved, close: s.close, score: m + s.saved + s.close * 2 }; },
	};
}
