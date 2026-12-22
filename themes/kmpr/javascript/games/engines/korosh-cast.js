/** «کوروش دیباگر» people and vehicles: caricatures shared by the comics, the mini-games and the platformer (see KOROSH-DEBUGGER.md). */
import { OL, font } from './korosh-kit.js';

/** Maedeh: side profile, long wavy hair under a loose pink shawl, lilac coat. mood: angry | happy. (x, by) bottom-centre. */
export function drawMaedeh(c, x, by, k, face, mood, t) {
	const angry = mood === 'angry', SK = '#eab48f', HR = '#3b2216';
	c.save(); c.translate(x, by); c.scale(face * k, k); c.lineJoin = 'round'; c.lineCap = 'round';
	const tap = angry ? Math.max(0, Math.sin(t * 9)) * 1.6 : 0, sway = angry ? 0 : Math.sin(t * 2.4) * 0.6;
	c.rotate(sway * 0.03);
	// hair falling behind the back
	c.fillStyle = HR; c.strokeStyle = OL; c.lineWidth = 1;
	c.beginPath(); c.moveTo(-1.5, -33); c.bezierCurveTo(-8, -32, -8, -24, -6.5, -17); c.quadraticCurveTo(-5 + Math.sin(t * 3) * 0.6, -15.5, -3, -17.5); c.lineTo(0, -26); c.closePath(); c.fill(); c.stroke();
	// legs + sneakers
	c.fillStyle = '#1e3a8a'; c.fillRect(-2.6, -10, 2.4, 9); c.fillRect(0.4, -10 - tap * 0.3, 2.4, 9);
	c.fillStyle = '#f8fafc'; c.strokeStyle = OL; c.lineWidth = 0.8;
	c.beginPath(); c.roundRect(-3, -1.6, 4.4, 1.8, 0.8); c.fill(); c.stroke();
	c.beginPath(); c.roundRect(0.2, -1.6 - tap, 4.6, 1.8, 0.8); c.fill(); c.stroke();
	// long coat
	c.fillStyle = '#a78bfa'; c.lineWidth = 1;
	c.beginPath(); c.moveTo(-3.6, -24); c.lineTo(3.4, -24); c.quadraticCurveTo(4.6, -16, 5, -9); c.lineTo(-4.6, -9); c.quadraticCurveTo(-4.4, -16, -3.6, -24); c.closePath(); c.fill(); c.stroke();
	c.strokeStyle = '#7c3aed'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-4.2, -15); c.lineTo(4.6, -15); c.stroke(); // belt
	// arms
	c.strokeStyle = OL; c.lineWidth = 1;
	if (angry) { c.fillStyle = '#8b5cf6'; c.beginPath(); c.roundRect(-3, -20.5, 8, 3, 1.4); c.fill(); c.stroke(); c.fillStyle = SK; c.beginPath(); c.arc(4.6, -19, 1.1, 0, 7); c.fill(); c.stroke(); } // crossed arms
	else { c.fillStyle = '#8b5cf6'; c.beginPath(); c.roundRect(0, -22.5, 2.6, 6.5, 1.3); c.fill(); c.stroke(); c.fillStyle = SK; c.beginPath(); c.arc(2.6, -16.2, 1.2, 0, 7); c.fill(); c.stroke(); }
	// neck + head
	c.fillStyle = SK; c.fillRect(-0.6, -26.5, 2.2, 3);
	c.beginPath(); c.moveTo(-3, -31); c.quadraticCurveTo(1, -36.5, 4.2, -32); c.lineTo(4.4, -30.6); c.quadraticCurveTo(5.6, -29.6, 4.6, -29); c.lineTo(4.6, -28.2); c.quadraticCurveTo(4.8, -26.4, 2.6, -26); c.quadraticCurveTo(-1, -25.6, -2.4, -27.6); c.closePath();
	c.fill(); c.strokeStyle = OL; c.lineWidth = 0.9; c.stroke();
	// bangs + top hair
	c.fillStyle = HR; c.beginPath(); c.moveTo(-3.4, -29); c.quadraticCurveTo(-3.6, -36, 2, -35.4); c.quadraticCurveTo(5, -34.6, 4.6, -32); c.quadraticCurveTo(2.4, -33.4, 0.6, -31.6); c.quadraticCurveTo(-1, -30, -3.4, -29); c.fill(); c.stroke();
	// loose pink shawl over the back of the head and the shoulders
	c.fillStyle = '#f9a8d4'; c.beginPath(); c.moveTo(-4.2, -24); c.quadraticCurveTo(-5.4, -33, -0.6, -35.6); c.quadraticCurveTo(-3.2, -32, -2.6, -27.4); c.quadraticCurveTo(-1, -24.2, 3.2, -24.4); c.quadraticCurveTo(0, -22.6, -4.2, -24); c.fill(); c.lineWidth = 0.8; c.stroke();
	c.beginPath(); c.moveTo(-4, -24); c.quadraticCurveTo(-6 + Math.sin(t * 3), -20, -5.4, -16.5); c.lineTo(-3.8, -17); c.quadraticCurveTo(-4, -20.5, -2.6, -23.6); c.closePath(); c.fill(); c.stroke();
	// face: eye with lashes, brow, mouth
	c.fillStyle = OL; c.beginPath(); c.ellipse(2.6, -30.6, 0.55, 0.75, 0, 0, 7); c.fill();
	c.strokeStyle = OL; c.lineWidth = 0.5; c.beginPath(); c.moveTo(2.9, -31.3); c.lineTo(3.7, -31.8); c.moveTo(2.5, -31.4); c.lineTo(3, -32.1); c.stroke();
	c.lineWidth = 0.6; c.beginPath();
	if (angry) { c.moveTo(1.6, -32.8); c.lineTo(3.8, -32); } else { c.moveTo(1.6, -32.4); c.quadraticCurveTo(2.7, -33.2, 3.8, -32.6); }
	c.stroke();
	c.strokeStyle = '#be123c'; c.lineWidth = 0.7; c.beginPath();
	if (angry) { c.moveTo(3.4, -27.4); c.quadraticCurveTo(4, -27.8, 4.5, -27.3); } else { c.moveTo(3.3, -27.8); c.quadraticCurveTo(4, -27, 4.6, -27.8); }
	c.stroke();
	if (!angry) { c.fillStyle = 'rgba(244,114,182,.45)'; c.beginPath(); c.ellipse(1.6, -28.6, 1.2, 0.7, 0, 0, 7); c.fill(); }
	c.restore();
	// emotion FX (screen-aligned)
	if (angry) {
		c.save(); c.translate(x - face * 3 * k, by - 36 * k); c.strokeStyle = '#dc2626'; c.lineWidth = 1.1 * k;
		[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a * 0.6 * k, b * 0.6 * k); c.quadraticCurveTo(a * 2.2 * k, b * 0.4 * k, a * 2.4 * k, b * 2.4 * k); c.stroke(); });
		c.restore();
	} else {
		for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; heart(c, x + (i - 1) * 6 * k + Math.sin(t * 3 + i) * 2 * k, by - (36 + u * 14) * k, 1.4 * k, 1 - u); }
	}
}
/** front-facing chibi for the party crowd. o: { skin, hair, style: short|curly|shawl, top, pants, glasses, beard, mood: smile|laugh|shock|meh, clap, name } */
export function person(c, x, by, k, o, t) {
	c.save(); c.translate(x, by); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = OL;
	const L = o.tall ? 9 : 0; // long legs (Mr. Akhgari, «بابالنگ‌دراز»)
	if (L) { c.fillStyle = o.pants || '#1f2937'; c.fillRect(-3.1, -1, 2.4, L + 1); c.fillRect(0.7, -1, 2.4, L + 1); c.translate(0, -L); }
	const jig = o.mood === 'laugh' ? Math.abs(Math.sin(t * 12)) * 1.2 : 0;
	c.translate(0, -jig);
	c.fillStyle = o.pants || '#1f2937'; c.fillRect(-3.4, -10, 3, 10); c.fillRect(0.4, -10, 3, 10);
	c.fillStyle = '#111'; c.fillRect(-3.8, -1.4, 3.6, 1.6); c.fillRect(0.2, -1.4, 3.6, 1.6);
	c.fillStyle = o.top || '#475569'; c.lineWidth = 1; c.beginPath(); c.roundRect(-5, -21, 10, 12, 3); c.fill(); c.stroke();
	// arms
	const clap = o.clap ? Math.abs(Math.sin(t * 10)) : 0;
	c.lineWidth = 2.6; c.strokeStyle = o.top || '#475569';
	if (o.clap) { [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * 4.4, -19); c.lineTo(d * (1 + clap * 2.4), -15); c.stroke(); }); c.fillStyle = o.skin; [-1, 1].forEach((d) => { c.beginPath(); c.arc(d * (0.9 + clap * 2.4), -15, 1.2, 0, 7); c.fill(); }); }
	else if (o.palm) { c.beginPath(); c.moveTo(4.4, -19); c.lineTo(2, -25); c.stroke(); c.fillStyle = o.skin; c.beginPath(); c.ellipse(1, -26.5, 2.2, 1.5, 0, 0, 7); c.fill(); }
	else if (o.point) { c.beginPath(); c.moveTo(-4.4, -19); c.lineTo(-2, -16); c.stroke(); c.fillStyle = o.skin; c.beginPath(); c.arc(-1.4, -15.6, 1.2, 0, 7); c.fill(); }
	else { [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * 4.4, -19); c.lineTo(d * 5.2, -12); c.stroke(); }); }
	c.strokeStyle = OL;
	// head
	c.fillStyle = o.skin; c.lineWidth = 1; c.beginPath(); c.arc(0, -26.5, 5.4, 0, 7); c.fill(); c.stroke();
	c.fillStyle = o.hair;
	if (o.style === 'shawl') { c.beginPath(); c.arc(0, -27.5, 6.6, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(6, -21); c.lineTo(4.4, -22); c.quadraticCurveTo(4.6, -30, 0, -30.4); c.quadraticCurveTo(-4.6, -30, -4.4, -22); c.lineTo(-6, -21); c.closePath(); c.fill(); c.stroke(); }
	else if (o.style === 'quiff') { // side-part pompadour with faded sides (Yousef)
		c.fillStyle = 'rgba(40,30,25,.45)'; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(d * 4.6, -27.6, 1.4, 3.2, 0, 0, 7); c.fill(); });
		c.fillStyle = o.hair; c.beginPath(); c.moveTo(-5.4, -28); c.quadraticCurveTo(-6.4, -35, -0.6, -35.4); c.quadraticCurveTo(6.4, -35.8, 6, -29); c.quadraticCurveTo(3, -32.4, -1.6, -31.4); c.quadraticCurveTo(-4, -30.6, -5.4, -28); c.fill(); c.stroke();
		c.strokeStyle = '#6b5a50'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-2.6, -34.6); c.quadraticCurveTo(-3.4, -32.6, -3.6, -30.8); c.stroke(); c.strokeStyle = OL;
	}
	else if (o.style === 'messy') { c.fillStyle = o.hair; for (let i = 0; i < 8; i++) { const a = Math.PI * (1.05 + i * 0.13); c.beginPath(); c.ellipse(Math.cos(a) * 4.6, -28 + Math.sin(a) * 4.8, 2.4, 1.6, a + 1.2, 0, 7); c.fill(); } c.beginPath(); c.arc(0, -28, 5.6, Math.PI * 1.05, Math.PI * 1.95); c.fill(); }
	else if (o.style === 'bald') { c.fillStyle = o.hair; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(d * 4.8, -27.4, 1.5, 2.6, 0, 0, 7); c.fill(); }); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(-1.6, -30.6, 1.8, 0.8, -0.3, 0, 7); c.fill(); }
	else if (o.style === 'curly') { for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; c.beginPath(); c.arc(Math.cos(a) * 5, -27.5 + Math.sin(a) * 5, 2.1, 0, 7); c.fill(); } }
	else { c.beginPath(); c.arc(0, -27.6, 5.6, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(3, -29.4, -5.4, -27.4); c.fill(); }
	if (o.tie) { c.fillStyle = '#f8fafc'; c.beginPath(); c.moveTo(-2.4, -21); c.lineTo(0, -18); c.lineTo(2.4, -21); c.fill(); c.fillStyle = '#b91c1c'; c.beginPath(); c.moveTo(-0.9, -19.4); c.lineTo(0.9, -19.4); c.lineTo(1.3, -13); c.lineTo(0, -11.6); c.lineTo(-1.3, -13); c.closePath(); c.fill(); c.lineWidth = 0.5; c.stroke(); c.lineWidth = 1; }
	if (o.polo) { c.fillStyle = '#111827'; c.beginPath(); c.moveTo(-3.4, -21); c.lineTo(0, -19); c.lineTo(3.4, -21); c.lineTo(2, -22); c.lineTo(0, -20.6); c.lineTo(-2, -22); c.closePath(); c.fill(); }
	if (o.goatee) { c.fillStyle = 'rgba(120,113,108,.9)'; c.beginPath(); c.ellipse(0, -22.4, 2, 1.6, 0, 0, 7); c.fill(); c.fillRect(-1.6, -24.8, 3.2, 0.8); }
	if (o.stache) { c.fillStyle = o.hair; c.beginPath(); c.ellipse(0, -25, 2.6, 0.8, 0, 0, 7); c.fill(); }
	if (o.beard) { c.fillStyle = 'rgba(40,30,25,.55)'; c.beginPath(); c.arc(0, -25.4, 4.8, 0.15, Math.PI - 0.15); c.fill(); }
	// eyes + mouth
	c.fillStyle = OL;
	if (o.mood === 'laugh') { c.lineWidth = 0.8; [-2, 2].forEach((ex) => { c.beginPath(); c.arc(ex, -27, 0.9, Math.PI, 0); c.stroke(); }); c.fillStyle = '#7f1d1d'; c.beginPath(); c.arc(0, -24.6, 2, 0, Math.PI); c.fill(); }
	else { [-2, 2].forEach((ex) => { c.beginPath(); c.arc(ex, -27, o.mood === 'shock' ? 0.9 : 0.65, 0, 7); c.fill(); }); c.lineWidth = 0.8; c.beginPath();
		if (o.mood === 'shock') c.arc(0, -24.2, 1.1, 0, 7); else if (o.mood === 'angry') { c.moveTo(-1.8, -23.4); c.quadraticCurveTo(0, -24.8, 1.8, -23.4); c.moveTo(-3.6, -29.4); c.lineTo(-1, -28.4); c.moveTo(3.6, -29.4); c.lineTo(1, -28.4); } else if (o.mood === 'meh') { c.moveTo(-1.6, -24.2); c.lineTo(1.6, -24.2); } else c.arc(0, -25.2, 1.8, 0.2, Math.PI - 0.2);
		c.stroke(); }
	if (o.glasses) { c.lineWidth = 0.6; c.strokeRect(-3.4, -28, 2.6, 1.9); c.strokeRect(0.8, -28, 2.6, 1.9); }
	if (o.q) { c.font = `900 7px ${font()}`; c.textAlign = 'center'; c.lineWidth = 2; c.strokeText('؟', 6, -33); c.fillStyle = '#fde047'; c.fillText('؟', 6, -33); }
	c.restore();
	if (o.name) { c.font = `800 ${Math.round(4.2 * k)}px ${font()}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(0,0,0,.6)'; const tw = c.measureText(o.name).width + 6; c.fillRect(x - tw / 2, by + 2, tw, 5.4 * k); c.fillStyle = '#fff'; c.fillText(o.name, x, by + 2 + 2.7 * k); }
}
export const CAST = {
	soldier: { skin: '#d9a07a', hair: '#1c1917', style: 'short', top: '#4d5d3a', pants: '#3f4a2e', name: 'مسئول پمپ' },
	ostad: { skin: '#e3b38d', hair: '#9ca3af', style: 'short', top: '#1e3a8a', glasses: true, name: 'استاد' },
	akhgari: { skin: '#e3b38d', hair: '#3f3f46', style: 'short', top: '#1e293b', pants: '#111827', tie: true, glasses: false, tall: true, name: 'آقای اخگری' },
	shayan2: { skin: '#e3b08a', hair: '#151312', style: 'messy', top: '#1f2937', beard: true, polo: true, name: 'شایان' },
	hossein: { skin: '#d9a684', hair: '#d1d5db', style: 'bald', top: '#78716c', pants: '#44403c', name: 'حسین' },
	azizi: { skin: '#e8bf9a', hair: '#9ca3af', style: 'bald', top: '#556b2f', pants: '#3f3f46', glasses: true, goatee: true, name: 'آقای عزیزی' },
	yousef: { skin: '#e6b993', hair: '#1c1917', style: 'quiff', top: '#18181b', name: 'یوسف' },
	bakhshi: { skin: '#dcae8a', hair: '#6b7280', style: 'bald', top: '#374151', pants: '#1f2937', tie: true, stache: true, name: 'آقای بخشی' },
	negar: { skin: '#e8b48f', hair: '#1e293b', style: 'shawl', top: '#0f172a', pants: '#1f2937', glasses: true, name: 'نگار' },
	shayan: { skin: '#d9a07a', hair: '#1c1917', style: 'short', top: '#065f46', beard: true, name: 'شایان' },
	mh: { skin: '#e0ac85', hair: '#3f2a1d', style: 'curly', top: '#9a3412', name: 'محمدحسین' },
};
export const drawPerson = (c, x, by, k, who, extra, t) => person(c, x, by, k, { ...CAST[who], ...extra }, t);
/** Yousef (UI/UX) caricature bust: side-part pompadour with faded sides, thick brows, round face, black tee. */
export function drawYousef(c, x, by, k, t, talk = 0) {
	const SK = '#e6b993', SKD = '#cf9c76', HR = '#1c1917';
	c.save(); c.translate(x, by); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = OL;
	c.rotate(Math.sin(t * 2.6) * 0.03);
	c.fillStyle = '#18181b'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-25, 0); c.quadraticCurveTo(-24, -15, -10, -17); c.lineTo(10, -17); c.quadraticCurveTo(24, -15, 25, 0); c.closePath(); c.fill(); c.stroke();
	c.strokeStyle = '#3f3f46'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-7, -16.6); c.quadraticCurveTo(0, -12, 7, -16.6); c.stroke(); c.strokeStyle = OL;
	c.fillStyle = SKD; c.fillRect(-4, -20, 8, 5);
	c.fillStyle = SK; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(d * 12.6, -31, 2.2, 3.2, 0, 0, 7); c.fill(); c.lineWidth = 1; c.stroke(); });
	c.beginPath(); c.moveTo(-12, -37); c.quadraticCurveTo(-13, -24, -9, -19.6); c.quadraticCurveTo(-4.6, -15.4, 0, -15.4); c.quadraticCurveTo(4.6, -15.4, 9, -19.6); c.quadraticCurveTo(13, -24, 12, -37); c.quadraticCurveTo(11, -46, 0, -46.5); c.quadraticCurveTo(-11, -46, -12, -37); c.closePath();
	c.fillStyle = SK; c.fill(); c.lineWidth = 1.3; c.stroke();
	c.fillStyle = 'rgba(40,30,25,.18)'; c.beginPath(); c.moveTo(-11, -28); c.quadraticCurveTo(-8, -17, 0, -16); c.quadraticCurveTo(8, -17, 11, -28); c.quadraticCurveTo(6, -21, 0, -21.4); c.quadraticCurveTo(-6, -21, -11, -28); c.fill(); // light stubble
	// faded sides (short, greyish) + tall pompadour swept to one side, forehead visible, side part on the left
	c.fillStyle = 'rgba(60,50,45,.45)'; [-1, 1].forEach((d) => { c.beginPath(); c.moveTo(d * 12.2, -35); c.quadraticCurveTo(d * 12.8, -42, d * 10, -45); c.lineTo(d * 7.6, -44); c.quadraticCurveTo(d * 10.4, -40.6, d * 10.8, -35.4); c.closePath(); c.fill(); });
	c.fillStyle = HR; c.beginPath();
	c.moveTo(-8.6, -44.2); c.quadraticCurveTo(-9.6, -52, -3, -55.6); c.quadraticCurveTo(5, -59, 11.4, -52.6); c.quadraticCurveTo(13.4, -49, 11.4, -44.6);
	c.quadraticCurveTo(8, -46.8, 3.2, -46.4); c.quadraticCurveTo(-2.6, -46.2, -5.6, -45.2); c.quadraticCurveTo(-7.4, -44.6, -8.6, -44.2); c.closePath(); c.fill(); c.lineWidth = 1.2; c.stroke();
	c.strokeStyle = '#a8a29e'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-5.2, -54); c.quadraticCurveTo(-6.6, -49.6, -6.4, -45.4); c.stroke(); // side part
	c.strokeStyle = '#57534e'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-3.4, -52.6); c.quadraticCurveTo(4, -56, 10.6, -50.6); c.moveTo(-2.4, -49.4); c.quadraticCurveTo(4, -52.4, 11, -47.4); c.stroke();
	c.fillStyle = HR; c.beginPath(); c.roundRect(-9.4, -37.4, 7.4, 2, 1); c.roundRect(2, -37.4, 7.4, 2, 1); c.fill(); // thick brows
	c.fillStyle = '#fff'; [-5.2, 5.2].forEach((ex) => { c.beginPath(); c.ellipse(ex, -32.6, 2, 1.1, 0, 0, 7); c.fill(); });
	c.fillStyle = '#2b1a12'; [-5, 5.4].forEach((ex) => { c.beginPath(); c.arc(ex, -32.2, 0.95, 0, 7); c.fill(); }); // looking slightly down
	c.strokeStyle = OL; c.lineWidth = 0.8; [-5.2, 5.2].forEach((ex) => { c.beginPath(); c.moveTo(ex - 2.2, -33.4); c.quadraticCurveTo(ex, -34.2, ex + 2.2, -33.4); c.stroke(); });
	c.strokeStyle = SKD; c.lineWidth = 1; c.beginPath(); c.moveTo(-0.4, -31.6); c.quadraticCurveTo(-1.6, -27.6, -2.6, -27); c.quadraticCurveTo(0, -26, 2.6, -27); c.stroke();
	c.fillStyle = '#7f1d1d';
	if (talk > 0.05) { c.beginPath(); c.ellipse(0.4, -22.6, 2.6, 0.6 + talk * 1.6, 0, 0, 7); c.fill(); }
	else { c.strokeStyle = '#7f1d1d'; c.lineWidth = 1; c.beginPath(); c.moveTo(-2.6, -23.2); c.quadraticCurveTo(0.6, -21.6, 3.2, -23.6); c.stroke(); }
	c.restore();
}
export function heart(c, x, y, k, a = 1) {
	c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(k, k);
	c.beginPath(); c.moveTo(0, 2); c.bezierCurveTo(-3, 0, -2.6, -2.6, 0, -1.2); c.bezierCurveTo(2.6, -2.6, 3, 0, 0, 2); c.fillStyle = '#f43f5e'; c.fill(); c.lineWidth = 0.5; c.strokeStyle = OL; c.stroke();
	c.restore();
}
/** Korosh's white L90 sedan (side view), Korosh at the wheel. (x, by) bottom-centre, k scale. */
export function drawL90(c, x, by, k, t, moving = true, model = 'l90') {
	if (model === '207') return draw207(c, x, by, k, t, moving);
	if (model === 'bus') return drawBus(c, x, by, k, t, moving);
	c.save(); c.translate(x, by); c.scale(k, k); c.lineJoin = 'round';
	const bob = moving ? Math.abs(Math.sin(t * 12)) * 0.5 : 0;
	c.translate(0, -bob);
	// cabin + glass
	c.fillStyle = '#e2e8f0'; c.strokeStyle = OL; c.lineWidth = 1.2;
	c.beginPath(); c.moveTo(-12, -13); c.lineTo(-8, -21); c.lineTo(6, -21); c.lineTo(11, -13); c.closePath(); c.fill(); c.stroke();
	c.fillStyle = '#1e293b'; c.beginPath(); c.moveTo(-10, -13.6); c.lineTo(-7.3, -19.6); c.lineTo(-1, -19.6); c.lineTo(-1, -13.6); c.closePath(); c.fill();
	c.beginPath(); c.moveTo(0.4, -13.6); c.lineTo(0.4, -19.6); c.lineTo(5.6, -19.6); c.lineTo(9.4, -13.6); c.closePath(); c.fill();
	// Korosh at the wheel: afro + shades
	c.save(); c.beginPath(); c.moveTo(0.4, -13.6); c.lineTo(0.4, -19.6); c.lineTo(5.6, -19.6); c.lineTo(9.4, -13.6); c.closePath(); c.clip();
	c.fillStyle = '#121016'; c.beginPath(); c.arc(3.4, -18.4, 3.6, 0, 7); c.fill();
	c.fillStyle = '#d9a07a'; c.beginPath(); c.ellipse(5, -15.6, 1.8, 2.2, 0, 0, 7); c.fill();
	c.fillStyle = '#0b0b0e'; c.fillRect(4.6, -16.8, 2.6, 1);
	c.restore();
	c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(-8, -15); c.lineTo(-6.4, -18.6); c.lineTo(-5.4, -18.6); c.lineTo(-7, -15); c.fill();
	// body
	c.fillStyle = '#f8fafc'; c.beginPath(); c.moveTo(-19, -12.5); c.quadraticCurveTo(-19.5, -5, -17, -4); c.lineTo(17.5, -4); c.quadraticCurveTo(19.5, -6, 19, -11); c.lineTo(11, -13.5); c.lineTo(-13, -13.5); c.closePath(); c.fill(); c.lineWidth = 1.3; c.stroke();
	c.strokeStyle = '#94a3b8'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-17, -9); c.lineTo(17.5, -9); c.moveTo(-0.4, -13.4); c.lineTo(-0.4, -5); c.stroke();
	c.fillStyle = '#fde047'; c.beginPath(); c.ellipse(18, -10.5, 1.2, 1.4, 0, 0, 7); c.fill(); c.strokeStyle = OL; c.lineWidth = 0.6; c.stroke(); // headlight
	c.fillStyle = '#ef4444'; c.fillRect(-19.2, -12, 1.6, 2.6); // tail light
	c.fillStyle = '#fff'; c.fillRect(-18.6, -8, 5, 2.4); c.fillStyle = '#1d4ed8'; c.fillRect(-18.6, -8, 1, 2.4); c.strokeStyle = OL; c.lineWidth = 0.4; c.strokeRect(-18.6, -8, 5, 2.4); // plate
	c.fillStyle = '#334155'; c.fillRect(1.6, -11, 2.2, 0.8); c.fillRect(-9, -11, 2.2, 0.8); // handles
	// wheels
	[-11, 11].forEach((wx) => {
		c.save(); c.translate(wx, -4.2 + bob); c.rotate(moving ? t * 18 : 0);
		c.fillStyle = '#111827'; c.beginPath(); c.arc(0, 0, 4.2, 0, 7); c.fill(); c.strokeStyle = OL; c.lineWidth = 1; c.stroke();
		c.fillStyle = '#cbd5e1'; c.beginPath(); c.arc(0, 0, 2, 0, 7); c.fill();
		c.strokeStyle = '#64748b'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-2, 0); c.lineTo(2, 0); c.moveTo(0, -2); c.lineTo(0, 2); c.stroke();
		c.restore();
	});
	if (moving) { c.fillStyle = 'rgba(203,213,225,.7)'; const u = (t * 3) % 1; c.beginPath(); c.arc(-21 - u * 6, -6 - u * 2, 1.4 + u * 1.6, 0, 7); c.fill(); }
	c.restore();
}

/** intercity bus Tehran to Maragheh, Korosh in the front window. */
function drawBus(c, x, by, k, t, moving) {
	c.save(); c.translate(x, by); c.scale(k, k); c.lineJoin = 'round';
	const bob = moving ? Math.abs(Math.sin(t * 10)) * 0.4 : 0; c.translate(0, -bob);
	c.fillStyle = '#f8fafc'; c.strokeStyle = OL; c.lineWidth = 1.3; c.beginPath(); c.roundRect(-26, -24, 52, 20, 3); c.fill(); c.stroke();
	c.fillStyle = '#1d4ed8'; c.fillRect(-26, -10, 52, 3);
	c.fillStyle = '#1e293b'; for (let i = 0; i < 5; i++) c.fillRect(-23 + i * 8.6, -21, 7, 7); c.fillRect(18.6, -21, 6, 11);
	c.fillStyle = '#121016'; c.beginPath(); c.arc(21.4, -18.4, 2.4, 0, 7); c.fill(); c.fillStyle = '#d9a07a'; c.fillRect(21.8, -17.4, 1.8, 2.2);
	c.fillStyle = '#fde047'; c.beginPath(); c.arc(25.4, -7, 1.1, 0, 7); c.fill();
	[-16, 15].forEach((wx) => { c.save(); c.translate(wx, -4 + bob); c.rotate(moving ? t * 16 : 0); c.fillStyle = '#111827'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.strokeStyle = OL; c.lineWidth = 1; c.stroke(); c.fillStyle = '#9ca3af'; c.beginPath(); c.arc(0, 0, 1.7, 0, 7); c.fill(); c.restore(); });
	c.restore();
}
/** the cousin's silver Peugeot 207 hatchback: cousin driving, Korosh in the passenger seat with the laptop bag. */
function draw207(c, x, by, k, t, moving) {
	c.save(); c.translate(x, by); c.scale(k, k); c.lineJoin = 'round';
	const bob = moving ? Math.abs(Math.sin(t * 13)) * 0.5 : 0;
	c.translate(0, -bob);
	c.fillStyle = '#cbd5e1'; c.strokeStyle = OL; c.lineWidth = 1.2;
	c.beginPath(); c.moveTo(-17, -12); c.quadraticCurveTo(-16, -21, -8, -21.5); c.lineTo(3, -21.5); c.quadraticCurveTo(9, -20, 13, -13); c.closePath(); c.fill(); c.stroke();
	c.fillStyle = '#1e293b'; c.beginPath(); c.moveTo(-14.6, -13.4); c.quadraticCurveTo(-14, -19.6, -8, -20); c.lineTo(-2, -20); c.lineTo(-2, -13.4); c.closePath(); c.fill();
	c.beginPath(); c.moveTo(-0.6, -13.4); c.lineTo(-0.6, -20); c.lineTo(2.8, -20); c.quadraticCurveTo(7.6, -18.6, 10.8, -13.4); c.closePath(); c.fill();
	c.save(); c.beginPath(); c.rect(-15, -20.4, 26, 7.2); c.clip();
	c.fillStyle = '#121016'; c.beginPath(); c.arc(-6.6, -18.2, 3.4, 0, 7); c.fill(); c.fillStyle = '#d9a07a'; c.beginPath(); c.ellipse(-5, -15.8, 1.6, 2, 0, 0, 7); c.fill(); c.fillStyle = '#0b0b0e'; c.fillRect(-5.4, -16.9, 2.4, 0.9); // Korosh
	c.fillStyle = '#1c1917'; c.beginPath(); c.arc(3.6, -18.6, 2.4, Math.PI, 0); c.fill(); c.fillStyle = '#e0ac85'; c.beginPath(); c.ellipse(4.4, -16, 1.8, 2.2, 0, 0, 7); c.fill(); // cousin
	c.restore();
	c.fillStyle = '#e2e8f0'; c.beginPath(); c.moveTo(-18, -12.5); c.quadraticCurveTo(-18.6, -5, -16.4, -4); c.lineTo(17, -4); c.quadraticCurveTo(19, -6.4, 18.4, -10); c.quadraticCurveTo(16, -13, 12, -13.4); c.lineTo(-16, -13.4); c.closePath(); c.fill(); c.lineWidth = 1.3; c.stroke();
	c.strokeStyle = '#94a3b8'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-1.3, -13.2); c.lineTo(-1.3, -5); c.moveTo(-16, -8.6); c.lineTo(17.6, -8.6); c.stroke();
	c.fillStyle = '#fde047'; c.beginPath(); c.ellipse(17.2, -10.6, 1.4, 1, -0.3, 0, 7); c.fill(); c.fillStyle = '#ef4444'; c.fillRect(-18.4, -12, 1.4, 2.4);
	c.fillStyle = '#0f172a'; c.fillRect(-12, -16, 2.4, 3); // laptop bag strap in the window
	[-10.5, 10.5].forEach((wx) => { c.save(); c.translate(wx, -4.2 + bob); c.rotate(moving ? t * 18 : 0); c.fillStyle = '#111827'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.strokeStyle = OL; c.lineWidth = 1; c.stroke(); c.fillStyle = '#9ca3af'; c.beginPath(); c.arc(0, 0, 1.9, 0, 7); c.fill(); c.strokeStyle = '#4b5563'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-1.9, 0); c.lineTo(1.9, 0); c.moveTo(0, -1.9); c.lineTo(0, 1.9); c.stroke(); c.restore(); });
	c.restore();
}

/**
 * Shayan — caricature bust (big head): swept-up dark hair with a receding hairline, thick brows,
 * dark rectangular glasses, short boxed beard + moustache, navy hoodie with drawstrings.
 * (x, by) = bottom-centre of the bust, talk 0..1 opens the mouth, wink for a cheeky moment.
 */
export function drawShayan(c, x, by, k, t, talk = 0, wink = false) {
	const SK = '#e3b38d', SKD = '#c99572', HR = '#2a1d17';
	c.save(); c.translate(x, by); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = OL;
	c.rotate(Math.sin(t * 3) * 0.03);
	// hoodie shoulders + hood
	c.fillStyle = '#1f2a44'; c.lineWidth = 1.4;
	c.beginPath(); c.moveTo(-24, 0); c.quadraticCurveTo(-23, -15, -10, -17); c.lineTo(10, -17); c.quadraticCurveTo(23, -15, 24, 0); c.closePath(); c.fill(); c.stroke();
	c.fillStyle = '#18213a'; c.beginPath(); c.moveTo(-11, -17); c.quadraticCurveTo(0, -9, 11, -17); c.quadraticCurveTo(0, -13, -11, -17); c.fill(); c.stroke();
	c.strokeStyle = '#6b7280'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-4, -13); c.quadraticCurveTo(-5, -7, -4.4, -2); c.moveTo(4, -13); c.quadraticCurveTo(5, -7, 4.6, -2); c.stroke();
	c.fillStyle = '#dc2626'; c.fillRect(-5.2, -3, 1.6, 2.4); c.fillRect(3.8, -3, 1.6, 2.4); // red aglets
	// neck
	c.fillStyle = SKD; c.strokeStyle = OL; c.lineWidth = 1; c.fillRect(-4, -20, 8, 5);
	// ears
	c.fillStyle = SK; [-1, 1].forEach((d) => { c.beginPath(); c.ellipse(d * 12.2, -31, 2.2, 3.2, 0, 0, 7); c.fill(); c.stroke(); });
	// big caricature head
	c.beginPath(); c.moveTo(-11.5, -38); c.quadraticCurveTo(-12.5, -26, -9.5, -21); c.quadraticCurveTo(-5, -15.5, 0, -15.5); c.quadraticCurveTo(5, -15.5, 9.5, -21); c.quadraticCurveTo(12.5, -26, 11.5, -38); c.quadraticCurveTo(11, -48, 0, -48.5); c.quadraticCurveTo(-11, -48, -11.5, -38); c.closePath();
	c.fillStyle = SK; c.fill(); c.lineWidth = 1.3; c.stroke();
	// short boxed beard + moustache (stubble texture)
	c.fillStyle = 'rgba(42,29,23,.62)';
	c.beginPath(); c.moveTo(-11.3, -30); c.quadraticCurveTo(-11, -22, -8, -19.5); c.quadraticCurveTo(-4, -15.8, 0, -15.8); c.quadraticCurveTo(4, -15.8, 8, -19.5); c.quadraticCurveTo(11, -22, 11.3, -30); c.quadraticCurveTo(9, -24, 5, -24.4); c.quadraticCurveTo(0, -25.6, -5, -24.4); c.quadraticCurveTo(-9, -24, -11.3, -30); c.fill();
	c.fillStyle = 'rgba(42,29,23,.8)'; c.beginPath(); c.moveTo(-5.6, -25.6); c.quadraticCurveTo(0, -28.2, 5.6, -25.6); c.quadraticCurveTo(0, -26.6, -5.6, -25.6); c.fill();
	c.fillStyle = 'rgba(30,20,15,.35)'; for (let i = 0; i < 26; i++) { const a = Math.PI * (0.1 + (i / 25) * 0.8), r = 9 + (i % 3); c.fillRect(Math.cos(a) * r - 0.3, -27 + Math.sin(a) * r * 0.9, 0.6, 0.6); }
	// mouth (smirk / talking)
	c.fillStyle = '#5b1f1a';
	if (talk > 0.05) { c.beginPath(); c.ellipse(0.6, -22.6, 2.6, 0.6 + talk * 1.6, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(-1.4, -23.4, 4, 0.7); }
	else { c.strokeStyle = '#5b1f1a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-2.4, -22.8); c.quadraticCurveTo(1, -21.6, 3.4, -23.6); c.stroke(); }
	// nose
	c.strokeStyle = SKD; c.lineWidth = 1; c.beginPath(); c.moveTo(-0.6, -33); c.quadraticCurveTo(-1.4, -28.4, -2.4, -27.6); c.quadraticCurveTo(0, -26.6, 2.4, -27.6); c.stroke();
	c.fillStyle = 'rgba(150,95,70,.5)'; c.beginPath(); c.ellipse(-1.2, -27.4, 0.8, 0.4, 0, 0, 7); c.ellipse(1.4, -27.4, 0.8, 0.4, 0, 0, 7); c.fill();
	// eyes behind dark rectangular glasses
	c.fillStyle = '#fff'; [-5, 5].forEach((ex) => { c.beginPath(); c.ellipse(ex, -33, 2.1, 1.3, 0, 0, 7); c.fill(); });
	c.fillStyle = '#2b1a12'; c.beginPath(); c.arc(-4.7, -32.9, 0.95, 0, 7); c.fill();
	if (wink) { c.fillStyle = SK; c.fillRect(2.6, -34.6, 5, 2.4); c.strokeStyle = OL; c.lineWidth = 0.9; c.beginPath(); c.moveTo(3, -32.8); c.quadraticCurveTo(5, -31.6, 7, -32.8); c.stroke(); }
	else { c.beginPath(); c.arc(5.3, -32.9, 0.95, 0, 7); c.fill(); }
	c.strokeStyle = '#3b1f24'; c.lineWidth = 1.2;
	[-5.2, 5.2].forEach((gx) => { c.beginPath(); c.roundRect(gx - 4.2, -35.6, 8.4, 5.4, 1.6); c.stroke(); });
	c.beginPath(); c.moveTo(-1, -34.2); c.quadraticCurveTo(0, -35, 1, -34.2); c.moveTo(-9.4, -34.4); c.lineTo(-11.6, -34); c.moveTo(9.4, -34.4); c.lineTo(11.6, -34); c.stroke();
	c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-8, -35, 2, 1); c.fillRect(2.4, -35, 2, 1);
	// thick straight brows
	c.fillStyle = HR; c.beginPath(); c.roundRect(-9, -38.4, 7, 1.6, 0.8); c.roundRect(2, -38.4, 7, 1.6, 0.8); c.fill();
	// swept-up quiff with a receding hairline (M shape)
	c.beginPath(); c.moveTo(-11.8, -36); c.quadraticCurveTo(-13, -46, -6, -49.5); c.quadraticCurveTo(-2, -53.5, 4, -52); c.quadraticCurveTo(9.5, -51.5, 11, -47); c.quadraticCurveTo(12.8, -43, 11.8, -36);
	c.quadraticCurveTo(10.4, -41, 7.6, -42.4); c.quadraticCurveTo(4, -40.6, 1.6, -44.2); c.quadraticCurveTo(-2, -41.6, -6.6, -42.2); c.quadraticCurveTo(-10, -41, -11.8, -36); c.closePath();
	c.fillStyle = HR; c.fill(); c.lineWidth = 1.2; c.stroke();
	c.strokeStyle = '#4a3428'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-6, -47); c.quadraticCurveTo(-1, -51, 5, -49.6); c.moveTo(-3, -45); c.quadraticCurveTo(1, -48, 6, -47); c.stroke();
	c.restore();
}

/**
 * The «bug» enemy: a side-view glitch beetle — dark carapace with glowing circuit seams, red LED eye,
 * antenna and mandibles, six scuttling legs. (x, by) = bottom-centre, dir = facing, k = scale.
 */
export function drawBeetle(c, x, by, k, dir, t, alt = false) {
	const shell = alt ? ['#5b21b6', '#2e1065'] : ['#1e3a8a', '#0b1437'], glow = alt ? '#e879f9' : '#22d3ee';
	c.save(); c.translate(x, by); c.scale(dir * k, k); c.lineJoin = 'round'; c.lineCap = 'round';
	const step = Math.sin(t * 14);
	c.strokeStyle = OL; c.lineWidth = 1.2;
	for (let i = 0; i < 3; i++) { const lx = -4 + i * 4, sw = (i % 2 ? step : -step) * 1.6; c.beginPath(); c.moveTo(lx, -3.5); c.lineTo(lx + sw - 1.2, -1.8); c.lineTo(lx + sw * 1.4 - 0.4, 0); c.stroke(); }
	// carapace
	const g = c.createLinearGradient(0, -13, 0, -2); g.addColorStop(0, shell[0]); g.addColorStop(1, shell[1]);
	c.beginPath(); c.moveTo(-8, -3.2); c.bezierCurveTo(-8.5, -11, -1, -14, 3, -11.6); c.quadraticCurveTo(5.6, -10, 5.6, -4); c.quadraticCurveTo(-1, -1.6, -8, -3.2); c.closePath();
	c.fillStyle = g; c.fill(); c.lineWidth = 1.4; c.strokeStyle = OL; c.stroke();
	// glowing circuit seams
	c.strokeStyle = glow; c.lineWidth = 0.75;
	c.beginPath(); c.moveTo(-6.4, -5); c.lineTo(-4, -8); c.lineTo(-1.2, -8); c.lineTo(0.6, -10.6); c.moveTo(-3, -4.4); c.lineTo(-1, -6.2); c.lineTo(2.4, -6.2); c.stroke();
	c.fillStyle = glow; [[-4, -8], [0.6, -10.6], [2.4, -6.2]].forEach(([px, py]) => { c.beginPath(); c.arc(px, py, 0.7, 0, 7); c.fill(); });
	c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-2.6, -10.4, 3, 1, -0.25, 0, 7); c.fill();
	// head, mandibles, antenna, LED eye
	c.beginPath(); c.arc(6.6, -5, 3, 0, 7); c.fillStyle = '#0f172a'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = OL; c.stroke();
	c.lineWidth = 1.1; c.beginPath(); c.moveTo(8.8, -3.4); c.quadraticCurveTo(10.8, -3.2, 10.6, -1.4); c.moveTo(8.6, -2.6); c.quadraticCurveTo(9.8, -1.2, 9.2, -0.4); c.stroke();
	const wig = Math.sin(t * 9) * 0.8;
	c.beginPath(); c.moveTo(6.4, -7.6); c.quadraticCurveTo(7.6, -12.4, 11 + wig, -12.4); c.stroke();
	c.fillStyle = '#f43f5e'; c.beginPath(); c.arc(11 + wig, -12.4, 1.1, 0, 7); c.fill();
	c.beginPath(); c.ellipse(7.5, -5.6, 1.5, 1, -0.35, 0, 7); c.fill();
	c.fillStyle = '#fff'; c.beginPath(); c.arc(7.9, -5.9, 0.42, 0, 7); c.fill();
	c.strokeStyle = OL; c.lineWidth = 0.9; c.beginPath(); c.moveTo(5.6, -7.4); c.lineTo(8.8, -6.5); c.stroke(); // angry brow
	c.restore();
}
