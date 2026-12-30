/** «ایرهاکی» — the pictures: table (one static layer), mallets with faces, pucks. World units as in rules.js; `z` = device pixels per unit. */
import { CX, H, MR, PR, W } from './rules.js';

export const RAIL = 16, TAU = Math.PI * 2;
/** Team colours: mine and my mate's are always amber at the lower (right) end, the others' blue. */
export const COL = ['#f5a524', '#38bdf8'];
const RIM = [['#ffd685', '#f5a524', '#8a5206'], ['#a5e3ff', '#38bdf8', '#0b5a86']];
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const grad = (g, list) => { list.forEach(([o, f]) => g.addColorStop(o, f)); return g; };
export { disc };

/* ---------- tables ---------- */
const stars = (c, n, f) => { let q = 5; for (let i = 0; i < n; i++) { q = (q * 73 + 19) % 997; const x = q % W, y = (q * 31) % H; disc(c, x, y, 0.5 + (q % 5) * 0.28, f); } };
const T = {
	night: { back: '#0a1120', rail: '#1d2b47', slot: '#0a1326', ice: [[0, '#123250'], [0.3, '#14233f'], [0.7, '#14233f'], [1, '#332a2c']], dot: 'rgba(255,255,255,.07)', line: 'rgba(203,213,225,.3)' },
	city: {
		back: '#170d26', rail: '#43285c', slot: '#1a0f2b', ice: [[0, '#28406f'], [0.35, '#4b2f6b'], [0.65, '#6b2f5c'], [1, '#8a4038']], dot: 'rgba(255,214,170,.1)', line: 'rgba(255,226,196,.4)',
		deco(c) { // two skylines, one looking from each end
			for (const e of [0, 1]) { c.save(); if (e) { c.translate(W, H); c.rotate(Math.PI); } [[0, 34, 52], [30, 26, 84], [54, 36, 62], [216, 30, 74], [242, 24, 98], [264, 36, 58]].forEach(([x, w, h], i) => { c.fillStyle = 'rgba(16,8,34,.42)'; c.fillRect(x, 0, w, h); c.fillStyle = 'rgba(255,214,120,.3)'; for (let y = h - 10; y > 8; y -= 12) for (let q = x + 5; q < x + w - 6; q += 9) if ((q + y + i) % 3) c.fillRect(q, y, 3.5, 5); }); c.restore(); }
		},
	},
	ice: {
		back: '#0d2538', rail: '#e6f3fb', slot: '#0d3350', ice: [[0, '#8cc8e8'], [0.5, '#cdeafa'], [1, '#a9cfe6']], dot: 'rgba(12,60,95,.13)', line: 'rgba(16,84,130,.5)',
		deco(c) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.2; c.beginPath(); [[40, 96, 96, 128], [96, 128, 120, 176], [96, 128, 150, 110], [250, 200, 214, 236], [214, 236, 226, 286], [214, 236, 172, 246], [52, 372, 98, 402], [98, 402, 92, 452], [98, 402, 142, 398], [262, 420, 226, 446]].forEach(([a, b, x, y]) => { c.moveTo(a, b); c.lineTo(x, y); }); c.stroke(); },
	},
	space: {
		back: '#05030f', rail: '#2c1f5e', slot: '#0a0620', ice: [[0, '#0f1c4a'], [0.45, '#1c0f45'], [1, '#3a1247']], dot: 'rgba(255,255,255,0)', line: 'rgba(196,181,253,.42)',
		deco(c) {
			for (const [x, y, r, f] of [[70, 150, 120, '88,80,236'], [240, 380, 130, '217,70,160'], [230, 90, 70, '56,189,248']]) { c.fillStyle = grad(c.createRadialGradient(x, y, 0, x, y, r), [[0, `rgba(${f},.3)`], [1, `rgba(${f},0)`]]); c.fillRect(0, 0, W, H); }
			stars(c, 120, 'rgba(255,255,255,.55)');
			disc(c, 58, 400, 20, 'rgba(255,170,110,.32)');
			c.strokeStyle = 'rgba(255,220,170,.36)'; c.lineWidth = 3; c.beginPath(); c.ellipse(58, 400, 33, 8, -0.35, 0, TAU); c.stroke();
			disc(c, 246, 128, 11, 'rgba(165,243,252,.28)');
		},
	},
};
export const theme = (id) => T[id] || T.night;
/** Rails, ice, lines and goals; `c` is in table space. */
export function drawTable(c, g, id) {
	const t = theme(id), box = (o, r) => { c.beginPath(); c.roundRect(-o, -o, W + o * 2, H + o * 2, r); };
	box(RAIL, 30); c.fillStyle = t.rail; c.fill();
	box(RAIL - 0.75, 29); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.5; c.stroke();
	box(1.5, 17); c.fillStyle = t.slot; c.fill();
	box(0, 16);
	c.fillStyle = grad(c.createLinearGradient(0, 0, 0, H), t.ice);
	c.fill();
	if (t.deco) { c.save(); box(0, 16); c.clip(); t.deco(c); c.restore(); }
	c.fillStyle = t.dot;
	c.beginPath();
	for (let y = 20; y < H; y += 20) for (let x = 15; x < W; x += 18) { c.moveTo(x + 1.1, y); c.arc(x, y, 1.1, 0, TAU); }
	c.fill();
	c.lineWidth = 2;
	c.strokeStyle = t.line;
	c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.moveTo(CX + 48, H / 2); c.arc(CX, H / 2, 48, 0, TAU); c.stroke();
	if (g.four) { // whose side of the half it is
		c.save(); c.setLineDash([7, 9]); c.beginPath(); c.moveTo(CX, 16); c.lineTo(CX, H / 2 - 54); c.moveTo(CX, H / 2 + 54); c.lineTo(CX, H - 16); c.stroke(); c.restore();
	}
	disc(c, CX, H / 2, 4, t.line);
	const area = g.goal / 2 + 24;
	[H, 0].forEach((y, i) => {
		const d = i ? 1 : -1;
		c.save();
		c.beginPath(); c.arc(CX, y, area, i ? 0 : Math.PI, i ? Math.PI : TAU);
		c.globalAlpha = 0.12; c.fillStyle = COL[i]; c.fill();
		c.globalAlpha = 0.65; c.strokeStyle = COL[i]; c.stroke();
		c.restore();
		c.fillStyle = '#050a16'; c.fillRect(g.g0, i ? -RAIL : H - 1, g.goal, RAIL + 1);
		c.fillStyle = COL[i]; c.fillRect(g.g0, i ? -RAIL : H + RAIL - 4, g.goal, 4);
		disc(c, g.g0, y - d * 2, 4, '#dbe4f0'); disc(c, g.g1, y - d * 2, 4, '#dbe4f0');
	});
}

/* ---------- mallets and pucks, drawn once (soft shadow included) ---------- */
const sprite = (r, z, art) => {
	const c = document.createElement('canvas'), box = r * 2.9;
	c.width = c.height = Math.ceil(box * z);
	const g = c.getContext('2d');
	g.scale(z, z);
	g.translate(box / 2, box / 2);
	disc(g, 0, r * 0.18, r * 1.42, grad(g.createRadialGradient(0, r * 0.18, r * 0.7, 0, r * 0.18, r * 1.42), [[0, 'rgba(2,6,16,.75)'], [1, 'rgba(2,6,16,0)']]));
	art(g, r);
	return { c, box };
};
/** side: 0 amber, 1 blue · pic: a loaded picture of the face, or null = the plain knob · mine: white ring. */
export const malletSprite = (z, side, pic, mine) => sprite(MR, z, (g, r) => {
	const [hi, mid, lo] = RIM[side];
	if (mine) disc(g, 0, 0, r + 2.6, '#fff');
	disc(g, 0, 0, r, lo);
	disc(g, 0, -0.8, r - 1.2, grad(g.createLinearGradient(0, -r, 0, r), [[0, hi], [0.55, mid], [1, lo]]));
	if (pic) {
		const q = r * 0.8;
		disc(g, 0, 0.3, q + 1.3, '#1d1626');
		g.save();
		g.beginPath(); g.arc(0, 0, q, 0, TAU); g.clip();
		g.drawImage(pic, -q, -q, q * 2, q * 2);
		g.restore();
		return;
	}
	disc(g, 0, 0, r * 0.74, lo);
	disc(g, 0, 0.8, r * 0.7, grad(g.createLinearGradient(0, -r, 0, r), [[0, lo], [1, mid]]));
	disc(g, 0, 1.6, r * 0.44, 'rgba(2,6,16,.35)');
	disc(g, 0, 0, r * 0.42, grad(g.createRadialGradient(-r * 0.12, -r * 0.16, 1, 0, 0, r * 0.45), [[0, '#fff'], [0.35, hi], [1, mid]]));
});
const PUCK = {
	white(g, r) {
		disc(g, 0, 0, r, '#94a3b8');
		disc(g, 0, -0.7, r - 0.9, '#f8fafc');
		g.strokeStyle = 'rgba(71,85,105,.5)'; g.lineWidth = 1.4;
		g.beginPath(); g.arc(0, -0.4, r * 0.56, 0, TAU); g.stroke();
	},
	orange(g, r) {
		disc(g, 0, 0, r, '#c2540a'); disc(g, 0, -0.5, r - 0.8, '#ff9b21'); disc(g, 0, -0.3, r * 0.76, '#fff1d6'); disc(g, 0, -0.3, r * 0.69, '#ffb648');
		g.strokeStyle = '#fff1d6'; g.lineWidth = 1.3; g.beginPath();
		for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; g.moveTo(0, -0.3); g.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7 - 0.3); }
		g.stroke();
	},
	coin(g, r) {
		disc(g, 0, 0, r, '#9a6a08'); disc(g, 0, -0.7, r - 0.9, '#ffd34d'); disc(g, 0, -0.4, r * 0.7, '#e3a91b'); disc(g, 0, 0, r * 0.64, '#ffdc6b');
		g.fillStyle = '#b57d0c';
		g.beginPath(); // a sun
		for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16, q = i % 2 ? r * 0.26 : r * 0.5; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
		g.fill();
	},
	star(g, r) {
		disc(g, 0, 0, r, '#3b1d86'); disc(g, 0, -0.6, r - 0.9, '#7c4dff');
		g.fillStyle = '#ffe680';
		g.beginPath();
		for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * TAU) / 10, q = i % 2 ? r * 0.33 : r * 0.74; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
		g.fill();
	},
};
/** Colour of the way a puck leaves behind (null = that of whoever hit it). */
export const TRAIL = { orange: '#ffa53a', coin: '#ffd34d', star: '#c9a8ff' };
export const puckSprite = (z, id) => sprite(PR, z, PUCK[id] || PUCK.white);

/** An SVG (inner part, 64×64) as a picture for the canvas; answers when it is ready, null when it cannot be drawn. */
const pics = new Map();
export function picture(svg) {
	if (!pics.has(svg)) pics.set(svg, new Promise((ok) => {
		const i = new Image();
		i.onload = () => ok(i);
		i.onerror = () => ok(null);
		const full = svg.startsWith('<svg') ? svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ width="\d+" height="\d+"/, ' width="192" height="192"') : `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 64 64">${svg}</svg>`;
		i.src = `data:image/svg+xml,${encodeURIComponent(full)}`;
	}));
	return pics.get(svg);
}
/** Small picture of a puck or a table for the showcase. */
export function thumb(kind, id, g) {
	const c = document.createElement('canvas'), x = c.getContext('2d');
	if (kind === 'p') {
		const s = puckSprite(5, id);
		c.width = c.height = 128;
		x.drawImage(s.c, 0, 0, 128, 128);
	} else {
		c.width = 168; c.height = 128;
		x.fillStyle = theme(id).back; x.fillRect(0, 0, 168, 128);
		x.setTransform(0, -0.3, 0.3, 0, 6, 109); // on its side
		drawTable(x, g, id);
	}
	return c;
}
