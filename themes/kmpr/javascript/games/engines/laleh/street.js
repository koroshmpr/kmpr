/**
 * «معماهای خاله ریزبین»: the street at night, a quiet backdrop: dark, low in contrast, the only light falls on the witnesses.
 * Signs and lamps stand in the gaps between the people, never behind them. `people` = [{ x, half }] in css pixels.
 */
import { FONT } from '../../lib/util.js';

const SIGNS = [['سینما', '#ff7a9c'], ['کافه', '#ffc169']];
const mod = (n, m) => ((n % m) + m) % m;

export function lay(w, h, people = []) {
	const u = h / 200, P = people.slice().sort((a, b) => a.x - b.x), gaps = [];
	for (let i = 0; i <= P.length; i++) { const a = i ? P[i - 1].x + P[i - 1].half : 0, b = i < P.length ? P[i].x - P[i].half : w; gaps.push({ x: (a + b) / 2, w: b - a }); }
	const wide = gaps.filter((g) => g.w > 68 * u).sort((a, b) => b.w - a.w).slice(0, 2).sort((a, b) => Math.abs(a.x - w / 2) - Math.abs(b.x - w / 2));
	const signs = wide.map((g, i) => ({ x: g.x, t: SIGNS[i][0], c: SIGNS[i][1], px: Math.min(20 * u, g.w * 0.26) }));
	const lamps = gaps.filter((g) => !wide.includes(g) && g.w > 24 * u && g.w < w).map((g) => g.x);
	return { w, h, u, ground: h * 0.86, people: P, signs, lamps };
}

export function street(L, dpr) {
	const { w, h, u, ground } = L, cv = document.createElement('canvas');
	cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
	const g = cv.getContext('2d'), R = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x, y, a, b); };
	g.setTransform(dpr, 0, 0, dpr, 0, 0);
	let q = g.createLinearGradient(0, 0, 0, ground);
	q.addColorStop(0, '#0f0c20'); q.addColorStop(1, '#2b1c3c');
	g.fillStyle = q; g.fillRect(0, 0, w, h);
	for (let i = 0; i < 18; i++) R('rgba(255,255,255,.28)', mod(i * 7919, 997) / 997 * w, (26 + mod(i * 4801, 23)) * u, 1.2, 1.2);
	// one row of houses, almost one colour
	for (let x = -20 * u, i = 0; x < w; i++) {
		const b = (74 + mod(i * 37, 34)) * u, t = (52 + mod(i * 53, 26)) * u, base = ground - 58 * u;
		R(i % 2 ? '#1d1530' : '#211837', x, t, b, ground - t);
		R('#2a2043', x - 1.5 * u, t - 3 * u, b + 3 * u, 3 * u);
		for (let j = 0; j < 3; j++) if (mod(i + j, 3) && base - t > 24 * u) R('rgba(255,196,110,.13)', x + ((j + 0.5) * b) / 3 - 5 * u, t + 9 * u, 10 * u, 13 * u);
		R('rgba(255,190,110,.09)', x + 8 * u, base + 12 * u, b * 0.55, 38 * u);
		R('rgba(255,190,110,.06)', x + b * 0.72, base + 12 * u, b * 0.18, 46 * u);
		for (let j = 0; j < 8; j++) R(j % 2 ? '#32244a' : '#281c3e', x + 4 * u + (j * (b - 8 * u)) / 8, base, (b - 8 * u) / 8 + 0.5, 10 * u);
		x += b;
	}
	q = g.createLinearGradient(0, ground, 0, h); q.addColorStop(0, '#2c2038'); q.addColorStop(1, '#1a1326'); g.fillStyle = q; g.fillRect(0, ground, w, h - ground);
	R('#3c2d49', 0, ground, w, 1.4 * u);
	for (const s of L.signs) { g.fillStyle = '#130e20'; g.fillRect(s.x - s.px * 1.75, 74 * u - s.px * 0.95, s.px * 3.5, s.px * 1.9); }
	for (const x of L.lamps) { R('#100b1a', x - 1.4 * u, 70 * u, 2.8 * u, ground - 64 * u); R('#100b1a', x - 4 * u, ground, 8 * u, 6 * u); R('#e9c98a', x - 3.6 * u, 60 * u, 7.2 * u, 10 * u); R('#100b1a', x - 5 * u, 57 * u, 10 * u, 3 * u); }
	// warm light around each witness
	for (const p of L.people) {
		const y = ground - 58 * u, r = 82 * u;
		g.save(); g.translate(p.x, y); g.scale(Math.min(0.72, (p.half * 2) / r), 1);
		q = g.createRadialGradient(0, 0, 8 * u, 0, 0, r); q.addColorStop(0, 'rgba(255,214,140,.42)'); q.addColorStop(0.6, 'rgba(255,200,120,.14)'); q.addColorStop(1, 'rgba(255,190,110,0)');
		g.fillStyle = q; g.fillRect(-r, -r, 2 * r, r + 58 * u); g.restore();
		g.fillStyle = 'rgba(255,220,150,.26)'; g.beginPath(); g.ellipse(p.x, ground + 11 * u, p.half * 1.25, 7 * u, 0, 0, 7); g.fill();
	}
	return cv;
}

/** The one or two neon signs, with a rare flicker. */
export function lights(g, L, t, calm) {
	g.textAlign = 'center'; g.textBaseline = 'middle';
	L.signs.forEach((s, i) => {
		g.font = `900 ${s.px}px ${FONT}`;
		g.globalAlpha = !calm && i && Math.sin(t * 23) * Math.sin(t * 0.7) > 0.93 ? 0.4 : 0.85;
		g.shadowColor = s.c; g.shadowBlur = calm ? 0 : 8 * L.dpr; g.fillStyle = s.c;
		g.fillText(s.t, s.x, 74 * L.u);
	});
	g.globalAlpha = 1; g.shadowBlur = 0;
}
