/**
 * «پرونده لاله‌زار»: a suspect as the clues describe them, in a 100×100 box. Everything a clue may ask about must be
 * readable at 56 px: hair never looks like a cap, a scarf has dots and a knot, the thing in the hand is the same
 * picture as in the notebook. `edge` = x of the right side of the photo in box units (wide photos have room beside the coat).
 */
import { portrait, poly, seg, INK } from '../cine-kit.js';
import { icon } from './props.js';

const shape = (g, fill, w, f) => { g.beginPath(); f(g); g.fillStyle = fill; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); } };

export function mug(g, p, { sad = false, edge = 100, item = true } = {}) {
	portrait(g, { ...p, bg: null, item: 'none', stache: false, sad });
	if (p.hat === 'none') {
		shape(g, p.hair, 3, (c) => { c.moveTo(28, 44); c.bezierCurveTo(22, 20, 36, 12, 50, 17); c.bezierCurveTo(60, 8, 80, 20, 72, 44); c.lineTo(67, 35); c.bezierCurveTo(60, 36, 53, 32, 50, 26); c.bezierCurveTo(46, 33, 39, 36, 33, 35); c.closePath(); });
		seg(g, [35, 27, 41, 21, 47, 20], 'rgba(255,255,255,.4)', 2.4);
		seg(g, [57, 20, 63, 21, 68, 27], 'rgba(255,255,255,.4)', 2.4);
	}
	if (p.hat === 'scarf') {
		for (const [x, y] of [[36, 27], [50, 23], [64, 27], [28, 41], [72, 41], [27, 56], [73, 56]]) { g.beginPath(); g.arc(x, y, 2.3, 0, 7); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); }
		poly(g, [50, 73, 37, 79, 41, 86, 50, 77, 59, 86, 63, 79], p.hatC, 2.6);
	}
	if (p.stache) {
		// thin enough to leave the mouth and chin free: never a beard
		const c = p.hair === '#8b8b93' ? '#6b6b75' : '#3a2016';
		shape(g, c, 1.8, (q) => { q.moveTo(50, 54.5); q.bezierCurveTo(45, 51.5, 40, 56, 32, 52.5); q.bezierCurveTo(34, 59.5, 45, 60.5, 50, 57.5); q.bezierCurveTo(55, 60.5, 66, 59.5, 68, 52.5); q.bezierCurveTo(60, 56, 55, 51.5, 50, 54.5); });
	}
	if (item && p.item !== 'none') {
		const z = p.item === 'flower' ? 1.05 : 1.15;
		g.save();
		g.translate(Math.min(edge, 122) - 40 * z - 1, 99 - 40 * z);
		g.scale(z, z);
		icon(g, p.item);
		g.restore();
	}
}
