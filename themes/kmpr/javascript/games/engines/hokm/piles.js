/**
 * «حکم»: how somebody lays out the tricks they have won. An arrangement gives the place of trick k of n in a box of 5 × 3.2
 * card widths: { x, y = centre, r = degrees, s = scale }. The order of the list is what is saved and sent: only add at the end.
 */
const even = (n, most, room) => Math.min(most, room / Math.max(1, n - 1));
export const PILES = [
	// a neat row
	(k, n) => ({ x: 0.55 + k * even(n, 0.46, 3.9), y: 1.6, r: 0 }),
	// a fan
	(k, n) => {
		const a = (k - (n - 1) / 2) * Math.min(17, 128 / Math.max(1, n - 1));
		return { x: 2.5 + 1.45 * Math.sin((a * Math.PI) / 180), y: 2.75 - 1.45 * Math.cos((a * Math.PI) / 180), r: a };
	},
	// crosswise: every second trick lies across the one before
	(k, n) => ({ x: 0.8 + (k >> 1) * even(Math.ceil(n / 2), 0.9, 3.4), y: 1.6, r: k % 2 ? 90 : 0 }),
	// stairs
	(k, n) => ({ x: 0.55 + k * even(n, 0.5, 3.9), y: 2.45 - k * even(n, 0.27, 1.7), r: 0 }),
	// a star
	(k, n) => {
		const a = (360 / n) * k;
		const d = n < 2 ? 0 : 0.78;
		return { x: 2.5 + d * Math.sin((a * Math.PI) / 180), y: 1.6 - d * Math.cos((a * Math.PI) / 180), r: n < 2 ? 0 : a };
	},
	// a house of cards: two lean on each other, the next floor stands on them
	(k, n) => {
		let base = 1;
		while (base * (base + 1) < n) base++;
		const s = [0, 1, 0.86, 0.66, 0.52][base];
		let row = 0;
		let i = k;
		while (i >= (base - row) * 2) i -= (base - row++) * 2;
		const pair = i >> 1;
		return { x: 2.5 + ((pair - (base - row - 1) / 2) * 1.5 + (i % 2 ? 0.37 : -0.37)) * s, y: 3.2 - (0.76 + row * 1.32) * s, r: n < 2 ? 0 : i % 2 ? -19 : 19, s };
	},
];
