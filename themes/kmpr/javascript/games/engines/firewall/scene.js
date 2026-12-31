/**
 * «فایروال» — the picture. Two canvases: the town (`back`, painted once per stop, only while the street moves in every frame) and everything that
 * moves. All drawings are ready pictures (atlas.js, written by tools/firewall-art/make.mjs); a frame only copies them. When a device cannot keep up,
 * the moving canvas gets fewer pixels (`Q`), never fewer frames. Whatever the rules decide lives in rules.js; `sim` is the game that is shown.
 */
import { TILE, PLACES, makeView } from './rules.js';
import { AT, GLYPHS, MUZZLES, OVER, REV, STEPS } from './atlas.js';
import { createLoop } from '../../lib/canvas.js';
import { FONT, clamp, h, rand } from '../../lib/util.js';

const TAU = Math.PI * 2, Q = [1.75, 1.4, 1.15, 0.9], QKEY = 'kmpr_firewall_q', DARK = 'rgb(5 9 18 / 0.85)', AMBER = '#ffcf73', RED = '#ff6a5e';
export const COLOURS = [['#f5a524', 'کهربایی'], ['#ffffff', 'سفید'], ['#3df5ff', 'فیروزه‌ای'], ['#7dff4f', 'سبز روشن'], ['#ff5ce1', 'صورتی'], ['#ff4b3e', 'قرمز']], SIZES = [[0.7, 'کوچک'], [1, 'معمولی'], [1.4, 'بزرگ']];
/** The player's sight with a dark edge, so that it is seen on light and on dark. r = size of the ring. */
export function drawSight(c, x, y, r, mine) {
	const z = r * SIZES[mine.size][0], col = COLOURS[mine.colour][0], thin = Math.max(2.2, r / 9), s = mine.shape;
	c.save(); c.translate(x, y); c.lineCap = 'round';
	for (const [w, st] of [[thin * 2.3, DARK], [thin, col]]) {
		c.lineWidth = w; c.strokeStyle = st; c.beginPath();
		if (s === 0) c.arc(0, 0, z, 0, TAU);
		if (s === 2) { c.moveTo(0, -z * 1.2); c.lineTo(z * 1.2, 0); c.lineTo(0, z * 1.2); c.lineTo(-z * 1.2, 0); c.closePath(); }
		if (s < 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = s ? 0.34 : 0.74; c.moveTo(a * z * q, b * z * q); c.lineTo(a * z * 1.36, b * z * 1.36); }
		c.stroke();
	}
	for (const [q, st] of [[thin * 0.7, DARK], [0, col]]) { c.fillStyle = st; c.beginPath(); c.arc(0, 0, (s === 3 ? z * 0.3 : thin * 0.9) + q, 0, TAU); c.fill(); }
	c.restore();
}
const url = (n) => new URL(`../../../images/firewall/${n}.webp`, import.meta.url).href + `?v=${REV}`;
export const picture = url;

export function createScene(stage, api, mine, on) {
	const calm = api.reducedMotion;
	const el = h('<div class="fw"><div class="fw__view"><canvas class="fw__back"></canvas><canvas class="fw__play" role="img" aria-label="شهر در شب؛ دشمن‌ها از پشت‌بام‌ها و کوچه‌ها بیرون می‌آیند"></canvas></div><i class="fw__hurt" aria-hidden="true"></i><i class="fw__night" aria-hidden="true"></i></div>');
	stage.appendChild(el);
	const V = el.firstChild, B = V.children[0], C = V.children[1], bg = B.getContext('2d', { alpha: false }), g = C.getContext('2d');
	const scene = { el, v: makeView(1280, 720), sim: null, aim: { x: 960, y: 480, seen: 0, mouse: false } };
	let q = 0, S = 1, place = '', painted = null, seen = 0, slow = 0, now = 0, dead = false;
	try { q = clamp(+localStorage.getItem(QKEY) || 0, 0, 3); } catch (e) { /* starts sharp */ }
	const IM = {}, asked = {}, bits = [], words = [], dying = [], flashes = [];
	let kick = 0, drops = [];

	/* ---------- pictures ---------- */
	const need = (n) => (asked[n] ||= new Promise((ok) => {
		const i = new Image(); i.decoding = 'async';
		i.onload = () => { const done = () => { IM[n] = i; ok(true); }; i.decode ? i.decode().then(done, done) : done(); };
		i.onerror = () => { delete asked[n]; ok(false); };
		i.src = url(n);
	}));
	const files = (p) => (p === 'metro' ? [p] : [p, `${p}-far`]);
	/** Everything for this place is there → true. The two pictures of an older place are let go. */
	scene.prepare = async (p, boss) => {
		const all = await Promise.all(['people', 'hero', ...(boss ? ['boss'] : []), ...files(p)].map(need));
		return all.every(Boolean);
	};
	scene.forget = (keep) => { for (const p of Object.keys(PLACES)) if (!keep.includes(p)) for (const f of files(p)) { delete IM[f]; delete asked[f]; } };
	scene.setPlace = (p) => { if (p !== place) { place = p; painted = null; } };

	/* ---------- size ---------- */
	const pixels = () => { const { w, h: hh } = scene.v; return Math.min(window.devicePixelRatio || 1, Q[q], Math.sqrt(2.4e6 / (w * hh))); };
	const fitPlay = () => { const d = pixels(); C.width = Math.round(scene.v.w * d); C.height = Math.round(scene.v.h * d); S = scene.v.k * d; };
	const fit = () => {
		const w = stage.clientWidth, hh = stage.clientHeight; if (!w || !hh || dead) return;
		const same = scene.v.w === w && scene.v.h === hh && painted; scene.v = makeView(w, hh); if (same) return;
		const d = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (w * hh))); B.width = Math.round(w * d); B.height = Math.round(hh * d); painted = null;
		fitPlay(); drops = Array.from({ length: calm ? 0 : scene.v.wide ? 70 : 46 }, () => ({ x: rand(0, scene.v.W), y: rand(0, scene.v.H), l: rand(18, 42) }));
		if (scene.sim) scene.sim.resize(scene.v); on.size && on.size(scene.v); draw();
	};
	const ro = new ResizeObserver(fit);

	/* ---------- the town ---------- */
	const strip = (im, cam) => {
		const v = scene.v, from = Math.floor(cam / TILE) * TILE;
		for (let x = from - cam; x < v.W; x += TILE) {
			if (v.top < 0) bg.drawImage(im, 0, 0, TILE, 2, x, v.top - 1, TILE + 1, -v.top + 2);
			if (v.bottom > 1080) bg.drawImage(im, 0, 1066, TILE, 14, x, 1079, TILE + 1, v.bottom - 1078);
			bg.drawImage(im, x, 0, TILE + 1, 1080);
		}
	};
	const paint = (cam) => {
		const key = `${place}|${cam.toFixed(1)}|${B.width}`; if (painted === key) return;
		if (!IM[place]) { bg.setTransform(1, 0, 0, 1, 0, 0); bg.fillStyle = '#0a1024'; bg.fillRect(0, 0, B.width, B.height); return; }
		const v = scene.v, k = B.height / v.H; bg.setTransform(k, 0, 0, k, 0, -v.top * k);
		if (place !== 'metro') { if (IM[`${place}-far`]) strip(IM[`${place}-far`], calm ? cam : cam * 0.3); } strip(IM[place], cam);
		painted = key;
	};

	/* ---------- small helpers ---------- */
	const put = (n, x = g) => { const a = AT[n]; if (a && IM[a[0]]) x.drawImage(IM[a[0]], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]); };
	const tints = new Map();
	/** The same drawing in one colour: for the fall into code and for the boss when he is hit. */
	const tint = (n, col) => {
		const id = n + col; let c = tints.get(id); if (c) return c;
		const a = AT[n]; if (!a || !IM[a[0]]) return null; if (tints.size > 14) tints.delete(tints.keys().next().value);
		c = document.createElement('canvas'); c.width = Math.ceil(a[3] / 2); c.height = Math.ceil(a[4] / 2); const x = c.getContext('2d'); x.drawImage(IM[a[0]], a[1], a[2], a[3], a[4], 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); tints.set(id, c); return c;
	};
	const least = (px, units) => Math.max(units, px / scene.v.k); // never smaller than so many pixels of the page
	const text = (t, x, y, size, col, a = 1) => { g.globalAlpha = a; g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * 0.26; g.strokeStyle = 'rgb(5 9 18 / 0.88)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); g.globalAlpha = 1; };
	const star = (x, y, r) => { g.fillStyle = '#ffd15c'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, z = i % 2 ? r * 0.4 : r; g.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 0.34, 0, TAU); g.fill(); };
	const body = (kind) => (kind === 'rider' ? 'gangster' : kind === 'shield' ? 'agent' : kind);
	const guns = (kind) => MUZZLES[kind === 'agent' || kind === 'shield' ? 'agent' : 'gangster'];
	const armed = (f) => f.st === 'aim' || f.st === 'fire' || f.st === 'hold';
	const chest = () => scene.v.chest + (scene.sim ? scene.sim.g.duck * 60 : 0);
	/** The arm turns with the player: the drawing whose barrel lies nearest to the line from this enemy to the hero. */
	const turn = (p, f) => { const tx = f.st === 'fire' || f.st === 'hold' ? f.at ?? scene.sim.g.hx : scene.sim.g.hx, a = Math.atan2(scene.v.chest - (p.y - 205 * p.s), Math.max(30, Math.abs(tx - p.x) - 60 * p.s)) * 57.3; let b = 0; STEPS.forEach((d, i) => { if (Math.abs(d - a) < Math.abs(STEPS[b] - a)) b = i; }); return b; };
	const muzzle = (p, f) => { if (f.kind === 'bomber') return [p.x - p.dir * 6 * p.s, p.y - 352 * p.s]; const m = guns(f.kind)[turn(p, f)]; return [p.x + p.dir * m[0] * p.s, p.y + m[1] * p.s]; };
	const pose = (p, f) => {
		const b = body(f.kind);
		if (f.kind === 'courier' || (f.run && f.st === 'in')) return `${b}_run${Math.floor(f.t * 7) % 2}`;
		if (f.kind === 'bomber') return f.st === 'aim' || f.st === 'fire' ? 'bomber_up' : 'bomber_low';
		return armed(f) ? `${b}_aim${turn(p, f)}` : `${b}_low`;
	};
	const clip = (p) => { const v = scene.v, x0 = p.edge > 0 ? p.edge : -400, x1 = p.edge < 0 ? -p.edge : v.W + 400; if (p.cut > 2000 && !p.edge) return; g.beginPath(); g.rect(x0, v.top - 400, x1 - x0, Math.min(p.cut, 3000) - v.top + 400); g.clip(); };

	/* ---------- people ---------- */
	const one = (f) => {
		const p = scene.sim.foeAt(f), n = pose(p, f), runs = f.run && (f.st === 'in' || f.kind === 'courier'), hop = runs ? -Math.abs(Math.sin(f.t * 11)) * 12 : 0, dir = runs ? -f.run : p.dir; // every drawing looks to the left
		g.save(); clip(p); g.globalAlpha = p.a; g.translate(p.x, p.y + hop * p.s); g.scale(p.s * dir, p.s);
		if (f.kind === 'shield') { f.plate = clamp((f.plate ?? 1) + (f.st === 'aim' || f.st === 'fire' || f.st === 'hold' ? -0.16 : 0.16), 0, 1); if (f.plate < 0.5) plate(f.plate); }
		put(n);
		if (f.sore > 0) { const c = tint(n, 'rgb(255 236 220 / 0.85)'), a = AT[n]; if (c) { g.globalAlpha = f.sore * 3; g.drawImage(c, a[5], a[6], a[7], a[8]); } }
		if (f.kind === 'shield' && f.plate >= 0.5) plate(f.plate);
		g.restore();
	};
	/** 1 = held up before him, 0 = lowered at his side: now he can be hit. */
	const plate = (k) => { g.save(); g.translate(-92 + 104 * k, -112 - 84 * k); g.rotate(-0.3 + 0.3 * k); g.scale(1.1, 1.1); put('plate'); g.restore(); };
	const over = (n) => { const o = OVER[n], cam = scene.sim.g.cam, a = AT[n]; if (!a || !IM[a[0]]) return; for (let x = o[0] + TILE * Math.floor((cam - o[0]) / TILE); x < cam + scene.v.W; x += TILE) { const kx = o[2] / BOX[n][2], ky = o[3] / BOX[n][3]; g.drawImage(IM[a[0]], a[1], a[2], a[3], a[4], x - cam + (a[5] - BOX[n][0]) * kx, o[1] + (a[6] - BOX[n][1]) * ky, a[7] * kx, a[8] * ky); } };
	const BOX = { taxi: [-40, -270, 620, 300], rail: [190, 290, 190, 60] };
	/** Whoever is hit falls apart into code: strips turn green, slide aside and are gone, from the head down. */
	const fall = (d) => {
		const a = AT[d.n], c = tint(d.n, 'rgb(38 214 146 / 0.92)'), im = a && IM[a[0]]; if (!im || !c) return;
		const N = 16, k = d.t / 0.62; g.save(); clip(d); g.translate(d.x, d.y); g.scale(d.s * d.dir, d.s);
		for (let i = 0; i < N; i++) { const t = clamp(k * 1.7 - (i / N) * 0.7, 0, 1); if (t >= 1) continue; const dx = calm ? 0 : t * t * (((d.r * (i + 3) * 7) % 1) - 0.4) * 190, y = a[6] + (a[8] / N) * i, hh = a[8] / N; if (t < 0.4) { g.globalAlpha = (1 - t / 0.4) * d.a; g.drawImage(im, a[1], a[2] + (a[4] / N) * i, a[3], a[4] / N, a[5] + dx, y, a[7], hh + 0.6); } g.globalAlpha = Math.min(1, t * 4) * (1 - t); g.drawImage(c, 0, (c.height / N) * i, c.width, c.height / N, a[5] + dx, y, a[7], hh + 0.6); }
		g.restore();
	};

	/* ---------- the hero ---------- */
	const hero = () => {
		const G = scene.sim.g, v = scene.v, z = v.hs, wear = mine.wear || 'hoodie', run = G.phase === 'move' && !calm ? Math.abs(Math.sin(now * 11)) * 16 : 0, y = v.bottom + G.duck * 430 * z - run, tilt = calm ? 0 : G.lean * 0.3;
		if (G.safe > 0 && !calm && Math.floor(now * 14) % 2 && G.phase === 'play') g.globalAlpha = 0.55;
		g.save(); g.translate(G.hx, y); g.rotate(tilt); g.scale(z, z); put(`body_${wear}`); g.restore();
		const a = scene.aim, sd = a.x < G.hx ? -1 : 1, sx = G.hx + sd * 128 * z, sy = y - 285 * z, dx = (a.x - sx) * sd, dy = a.y - sy, len = clamp(Math.hypot(dx, dy) / (510 * z), 0.5, 1), rot = clamp(Math.atan2(dy, dx), -1.9, 0.35);
		g.save(); g.translate(G.hx, y); g.rotate(tilt); g.scale(z * sd, z); g.translate(128, -285); g.rotate(rot - tilt * sd - kick * 0.12); g.scale(len, 1); g.translate(-kick * 18, 0); put(`arm_${wear}`); if (kick > 0.55) star(456, -34, 42); g.restore(); g.globalAlpha = 1;
	};
	const wallAt = (cam) => { const v = scene.v, G = scene.sim.g, z = v.hs / 0.78, x = cam + v.hx - G.cam; if (x < -700 || x > v.W + 700) return; g.save(); g.translate(x, v.bottom - 24 * z); g.scale(z, z); put(PLACES[place] && PLACES[place].cover === 'wall' ? 'cover_wall' : 'cover_car'); g.restore(); };

	/* ---------- a frame ---------- */
	function draw() {
		const sim = scene.sim, v = scene.v; if (!sim || !C.width) return;
		const G = sim.g, still = calm && G.phase === 'move', cam = still ? G.S.cam : G.cam; paint(cam);
		g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, C.width, C.height); if (!IM.hero || !IM.people) return;
		g.setTransform(S, 0, 0, S, 0, -v.top * S);
		const foes = [...G.foes].filter((f) => f.spot).sort((a, b) => a.spot.y - b.spot.y), low = (f) => (f.spot.over === 'rail' ? 0 : f.spot.y < 700 ? 0 : f.spot.over === 'taxi' ? 1 : f.kind === 'rider' ? 3 : f.spot.y < 800 ? 1 : 2);
		const gone = (n) => { for (const d of dying) if (d.o === n) fall(d); };
		for (let i = 0; i < 4; i++) {
			if (i === 3 && G.car) { for (const f of foes) if (low(f) === 3) one(f); gone(3); g.save(); g.translate(G.car.x - G.cam + (G.car.dir < 0 ? 540 : 0), 944); g.scale(G.car.dir < 0 ? -1 : 1, 1); put('sedan'); g.restore(); continue; }
			let n = 0; for (const f of foes) if (low(f) === i) { one(f); n += f.spot.over ? 1 : 0; } gone(i); if (place === 'street' && i < 2 && (n || dying.some((d) => d.o === i && d.over))) over(i ? 'taxi' : 'rail');
		}
		// what is about to be fired: a dotted line and a ring that closes
		if (G.phase === 'play') for (const f of foes) {
			if (f.st !== 'aim') continue;
			const p = sim.foeAt(f), [x, y] = muzzle(p, f), t = clamp(f.t / f.need, 0, 1), hot = t > 0.62, z = Math.max(0.72, p.s), to = f.way === 'sweep' ? [-1, 0, 1].map((l) => v.hx + l * v.lane) : [G.hx];
			g.lineCap = 'round';
			for (const X of to) { g.globalAlpha = 0.4 + t * 0.6; g.setLineDash([least(2, 3), least(7, 13)]); g.lineDashOffset = calm ? 0 : -now * 40; g.lineWidth = least(2, 3.4); g.strokeStyle = hot ? RED : AMBER; g.beginPath(); g.moveTo(x, y); g.lineTo(X, v.chest); g.stroke(); }
			g.setLineDash([]); g.globalAlpha = 1; for (const [w, st] of [[least(5, 9), DARK], [least(2.4, 5), hot ? RED : AMBER]]) { g.lineWidth = w; g.strokeStyle = st; g.beginPath(); g.arc(x, y, (18 + (1 - t) * 56) * z, 0, TAU); g.stroke(); }
			if (f.way && t < 0.75) text(f.way === 'sweep' ? 'پناه بگیر!' : f.way === 'bomb' ? 'بمب!' : 'رگبار!', clamp(p.x, 140, v.W - 140), Math.max(v.top + least(60, 90), p.y - 372 * p.s), least(19, 40), f.way === 'sweep' ? '#8ff5cd' : AMBER);
		}
		for (const f of flashes) star(f.x, f.y, f.r * (1 - f.t * 4));
		if (drops.length && PLACES[place] && PLACES[place].rain) { g.strokeStyle = 'rgb(188 211 245 / 0.24)'; g.lineWidth = least(1, 1.6); g.beginPath(); for (const d of drops) { g.moveTo(d.x, d.y + v.top); g.lineTo(d.x - d.l * 0.16, d.y + d.l + v.top); } g.stroke(); }
		if (IM.hero) for (const b of bits) { g.globalAlpha = clamp(b.a, 0, 1); if (b.dot) { g.fillStyle = b.dot; g.fillRect(b.x, b.y, b.z, b.z); } else { const a = AT[`glyph${b.k}`]; if (a) g.drawImage(IM.hero, a[1], a[2], a[3], a[4], b.x, b.y, b.z * (a[3] / 40), b.z * (a[4] / 40)); } } g.globalAlpha = 1;
		hero();
		if (G.phase === 'move' && !G.cut && !still) wallAt(G.was); wallAt(G.S.cam);
		// bullets on their way, and bombs with the place where they come down
		for (const b of G.shots) { const f = b.from || { x: v.W / 2, y: 300 }, ty = b.tall ? v.bottom - 60 : v.chest, t = Math.min(1, b.t) ** 1.5, X = f.x + (b.tx - f.x) * t, Y = f.y + (ty - f.y) * t, u = Math.max(0, b.t - 0.16) ** 1.5; g.lineCap = 'round'; for (const [w, st] of [[7 + t * 12, 'rgb(5 9 18 / 0.5)'], [3 + t * 9, 'rgb(255 224 138 / 0.9)']]) { g.strokeStyle = st; g.lineWidth = w; g.beginPath(); g.moveTo(f.x + (b.tx - f.x) * u, f.y + (ty - f.y) * u); g.lineTo(X, Y); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, 5 + t * 11, 0, TAU); g.fill(); }
		for (const b of G.bombs) { const p = sim.bombAt(b), z = 0.7 + p.k * 0.6; g.lineWidth = least(2, 4); g.strokeStyle = RED; g.setLineDash([12, 10]); g.globalAlpha = 0.5 + p.k * 0.5; g.beginPath(); g.ellipse(b.tx, v.bottom - 74 * v.hs, v.lane * 0.66, 26, 0, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.save(); g.translate(p.x, p.y); g.scale(z, z); g.save(); if (!calm) g.rotate(p.k * 7); put('bomb'); g.restore(); g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 40 + (1 - p.k) * 46, 0, TAU); g.stroke(); g.restore(); }
		for (const w of words) { const s = least(17, w.big ? 54 : 34); text(w.t, clamp(w.x, least(74, 110), v.W - least(74, 110)), Math.max(v.top + least(62, 80), w.y), s, w.c, clamp(w.a * 2, 0, 1)); }
		if (G.phase === 'play' || G.phase === 'move') { const a = scene.aim, k = a.mouse ? 1 : api.touch ? clamp(a.seen * 2, 0, 1) : 0.4; if (k) { g.globalAlpha = k; drawSight(g, a.x, a.y, least(15, 44), mine); g.globalAlpha = 1; } }
	}
	const step = (dt, stamp) => {
		if (stamp && seen) { const d = stamp - seen; if (d < 200) slow = slow * 0.96 + (d > 21 ? 0.04 : 0); } seen = stamp || 0;
		if (slow > 0.55 && q < Q.length - 1 && pixels() > 0.9) { q++; slow = 0; try { localStorage.setItem(QKEY, String(q)); } catch (e) { /* only for now */ } fitPlay(); }
		now += dt; on.step(dt); const sim = scene.sim, soft = sim && sim.g.slow > 0 ? dt * 0.35 : dt, v = scene.v;
		kick = Math.max(0, kick - dt * 7); scene.aim.seen = Math.max(0, scene.aim.seen - dt);
		for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.x += b.vx * soft; b.y += b.vy * soft; b.vy += 90 * soft; b.a -= soft * (b.f || 1.1); if (b.a <= 0) bits.splice(i, 1); }
		for (let i = words.length - 1; i >= 0; i--) { const w = words[i]; w.y -= dt * 46; w.a -= dt * (w.big ? 0.62 : 0.95); if (w.a <= 0) words.splice(i, 1); }
		for (let i = dying.length - 1; i >= 0; i--) if ((dying[i].t += soft) > 0.62) dying.splice(i, 1);
		for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].t += soft) > 0.11) flashes.splice(i, 1);
		if (PLACES[place] && PLACES[place].rain) for (const d of drops) { d.y += 1250 * soft; d.x -= 200 * soft; if (d.y > v.H) { d.y = -44; d.x = rand(0, v.W + 200); } }
		draw();
	};
	const dust = (x, y, n, c = '#ffe2ab') => { for (let i = 0; i < (calm ? 2 : n); i++) bits.push({ x, y, vx: rand(-130, 130), vy: rand(-170, 40), a: 0.6, z: rand(3, 6), dot: c }); };
	const code = (x, y, w, hh, n, z) => { if (bits.length > 110) bits.splice(0, bits.length - 110); for (let i = 0; i < (calm ? n / 4 : n); i++) bits.push({ x: x + rand(-w, w), y: y - rand(0, hh), vx: rand(-80, 120), vy: rand(-140, 60), a: rand(0.7, 1.25), z: least(8, rand(14, 30) * z + 5), k: Math.floor(rand(0, GLYPHS)) }); };

	Object.assign(scene, {
		draw, dust, code,
		words, bits, dying, muzzle, pose,
		say(x, y, t, c = AMBER, big = false) { if (words.length > 7) words.shift(); words.push({ x, y, t, c, big, a: 1 }); },
		/** Somebody at p (as the rules gave it) falls into code. */
		drop(f, p, big) { const f2 = { ...f }, n = pose(p, f2); dying.push({ n, x: p.x, y: p.y, s: p.s, dir: f.run && (f.st === 'in' || f.kind === 'courier') ? -f.run : p.dir, cut: p.cut, edge: p.edge, a: p.a, t: big ? -0.12 : 0, r: Math.random() + 0.1, o: f.spot.over === 'rail' || p.y < 700 ? 0 : f.kind === 'rider' ? (scene.sim.g.car ? 3 : 2) : f.spot.over === 'taxi' || p.y < 800 ? 1 : 2, over: f.spot.over }); code(p.x, Math.min(p.cut, p.y), 55 * p.s, 330 * p.s, big ? 60 : 24, p.s); },
		shoot() { kick = 1; }, flash(x, y, s) { flashes.push({ x, y, t: 0, r: Math.max(26, 40 * s) }); },
		hurt() { el.classList.remove('is-hurt'); void el.offsetWidth; el.classList.add('is-hurt'); }, jolt() { if (calm) return; el.classList.remove('is-jolt'); void el.offsetWidth; el.classList.add('is-jolt'); }, night() { el.classList.remove('is-night'); void el.offsetWidth; el.classList.add('is-night'); },
		clear() { bits.length = words.length = dying.length = flashes.length = 0; kick = 0; painted = null; },
		world(cx, cy) { const r = C.getBoundingClientRect(), v = scene.v; if (document.documentElement.classList.contains('game-rotate')) return [((cy - r.top) / r.height) * v.W, ((r.right - cx) / r.width) * v.H + v.top]; return [((cx - r.left) / r.width) * v.W, ((cy - r.top) / r.height) * v.H + v.top]; },
		/** A drawing on a canvas of the page (clothes, faces of the new ones). */
		async show(cv, n, zoom = 1) { const a = AT[n]; if (!a || !(await need(a[0])) || !cv.isConnected) return; const d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, hh = cv.clientHeight; if (!w) return; cv.width = w * d; cv.height = hh * d; const x = cv.getContext('2d'), k = Math.min(cv.width / a[3], cv.height / a[4]) * zoom; x.drawImage(IM[a[0]], a[1], a[2], a[3], a[4], (cv.width - a[3] * k) / 2, zoom > 1 ? 0 : cv.height - a[4] * k, a[3] * k, a[4] * k); },
		loop: createLoop(step), destroy() { dead = true; scene.loop.stop(); ro.disconnect(); el.remove(); },
	});
	Object.defineProperties(scene, { place: { get: () => place }, q: { get: pixels }, slow: { get: () => slow }, calm: { value: calm } }); // for the tests
	fit(); ro.observe(stage);
	return scene;
}
