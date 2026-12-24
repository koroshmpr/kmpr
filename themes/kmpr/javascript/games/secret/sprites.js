/**
 * Pixel art of «بادیگارد بیبو»: small grids of letters, one letter a colour. He himself is the
 * figure of the hub (symbols kc-gapo-a …, see bibo.js); everything else is drawn for this game.
 */
export const COL = {
	R: '#ff4d5a', D: '#b3202f', W: '#ffffff', K: '#05070f', T: '#38e0c8', t: '#1d9c8d', M: '#3b0a12', A: '#f5a524', Y: '#ffd98a', a: '#a8650f',
	B: '#a86b35', b: '#6b3f1e', N: '#2a3560', n: '#6f7fbd', G: '#2f9e6e', g: '#1a6248', P: '#ffb0a8', C: '#aab6de', c: '#6e7cae', U: '#a584ff', u: '#6546c4', S: '#7fb6ff',
};
const FRONT = '....TT....|....TT....|RRRRRRRRRR|', FEET = '|DDDDDDDDDD|.TT....TT.';
/** faces the hub does not have */
export const FACE = {
	back: FRONT + 'RRRRRRRRRR|RRRDDDDRRR|RRRDTTDRRR|RRRDDDDRRR|RRRRRRRRRR' + FEET,
	peek: FRONT + 'RWWRRRRRRR|RKWRDDDRRR|RWWRDTDRRR|RRRRDDDRRR|RRRRRRRRRR' + FEET,
	blush: FRONT + 'RRRRRRRRRR|RWWWRRWWWR|RKWWRRKWWR|RPPRRRRPPR|RRRRDDRRRR' + FEET,
	hm: FRONT + 'RRRRRRKKKR|RWWWRRWWWR|RWWKRRWWKR|RRRRRRRRRR|RRRRDDDDRR' + FEET,
	wow: FRONT + 'WWWWRRWWWW|WKKWRRWKKW|WKKWRRWKKW|WWWWRRWWWW|RRRRMMRRRR' + FEET,
};
export const ART = {
	crate: 'bbbbbbbbbbb|bBBBBBBBBBb|bBbBBBBBbBb|bBBbBBBbBBb|bBBBbbbBBBb|bBBbBBBbBBb|bBbBBBBBbBb|bBBBBBBBBBb|bbbbbbbbbbb',
	bat0: 'U.........U.|UU..K.K..UU.|UUU.UUU.UUU.|uUUUUUUUUUu.|.uUUAUAUUu..|..u.UUU.u...|.....W......',
	bat1: '............|....K.K.....|....UUU.....|..UUUUUUU...|.UUUAUAUUU..|uUU.UUU.UUu.|uu...W...uu.',
	dog: '..........BBBB..|.BBBB..BBBBBBBB.|BBBbbBBBBBBBBBBB|BKKbbBBBBBbBBBBB|WWBbbBBBBBBbBBBb|KWWBBBBBBBBBbBb.|.WWYYYYBBBYYYBBB',
	dogup: '.bb...........|bBBb.........B|BBKB........B.|KBBBBBBBBBBBB.|MMWBBBBBBBBBB.|MMMBBBBBBBBBB.|.BBBYYYBYYYBB.|..B.B....B.B..|..Y.Y....Y.Y..',
	pillow: '.CCCCCCCC.|WWWWWWWWWW|WWCWWWWCWW|WWWWWWWWWW|.CCCCCCCC.',
	umb: '.......A.......|....AAATTTT....|..AAAAATTTTTT..|.AAAAAATTTTTTT.|AAAAAAATTTTTTTT|a.aaa.aat.ttt.t',
	melon: '..gGGg..|.GgGGgG.|GGgGGgGG|GGgGGgGG|GGgGGgGG|GGgGGgGG|.GgGGgG.|..gGGg..',
	half: 'gGGGGGGg|WRRRRRRW|.WRKRKW.|..WWWW..',
	cloud: '.......cccc.........|.....ccccccc.cccc...|...cccccccccccccccc.|.cccNcccccccccNccccc|ccccccccNNcccccccccc|cNNNNcccccccNNNNcccc|.NNNNNNNNNNNNNNNNNN.|...NNNN.NNNNN..NN...',
	hand: '...WW.....|...WW.....|...WW.....|...WWCWCW.|.W.WWWWWW.|.WWWWWWWW.|..WWWWWWW.|...WWWWC..|...AAAAA..|...AAAAA..',
	fist: '..........|..........|.WWWWWWW..|WWCWCWCWW.|WWCWCWCWW.|WWWWWWWWW.|.WWWWWWW..|..AAAAA...|..AAAAA...|..........',
	warn: '...A...|..AAA..|..AKA..|.AAKAA.|.AAAAA.|AAAKAAA|AAAAAAA',
	heart: '.RR.RR.|RWRRRRR|RRRRRRR|.RRRRR.|..RRR..|...R...',
	note: '..WW|..W.|..W.|WWW.|WW..',
	k1: '.W.|WW.|.W.|.W.|WWW', k2: 'WW.|..W|.W.|W..|WWW', k3: 'WW.|..W|WW.|..W|WW.', ks: 'W...W|W...W|WWWWW',
	what: '.WWW.|W...W|...WW|..W..|.....|..W..',
	bang: 'WW|WW|WW|..|WW',
	petal: '.P.|PYP|.P.',
	crab: 'R..........R|RR........RR|.R.W....W.R.|.RRKRRRRKRR.|..RRRRRRRR..|.RRDRRRRDRR.|R..RDDDDR..R|..R.R..R.R..',
	bucket: '..AAAAAA..|.AYAAAAAaA.|.AYAAAAAaA.|.AYAAAAAaA.|AAYAAAAAaAA|aaaaaaaaaaa',
	bird0: '..PP....|PPPPP.PP|.PKPPPP.|A.PWWP..|...PP...',
	bird1: '........|PP.PP...|PKPPPPPP|A.PWWP..|..PP....',
	coneSide: '..........|..AA......|..AA......|.UUUU.....|.UYYU.....|.UYYU.....|.uuuu.....', // on the grid of his body
	coneFront: '............|..AAAAAAAA..|.AA......AA.|UU........UU|UY........YU|UY........YU|uu........uu', // one letter wider on both sides
};

const cache = new Map();
/** Grid → a small canvas, `px` screen pixels to a letter, with a dark outline so it stands out on every background. */
export function sprite(grid, px = 2, line = true) {
	const key = grid + px + line;
	let c = cache.get(key);
	if (c) return c;
	const rows = grid.split('|'), w = Math.max(...rows.map((r) => r.length)), o = line ? 1 : 0;
	c = document.createElement('canvas');
	c.width = w * px + o * 2;
	c.height = rows.length * px + o * 2;
	const x = c.getContext('2d');
	const run = (fn) => rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== '.' && fn(ch, i * px + o, j * px + o)));
	if (o) { x.fillStyle = COL.K; run((_, i, j) => { x.fillRect(i - 1, j, px + 2, px); x.fillRect(i, j - 1, px, px + 2); }); }
	run((ch, i, j) => { x.fillStyle = COL[ch]; x.fillRect(i, j, px, px); });
	cache.set(key, c);
	return c;
}
export const art = (n) => sprite(ART[n]);
/** Grid → inline SVG (hearts of the score line, faces, headphones). */
export const svg = (grid, w, cls = '') => {
	const rows = (ART[grid] || grid).split('|'), by = {};
	rows.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && (by[c] = (by[c] || '') + `M${x} ${y}h1v1h-1z`)));
	return `<svg class="${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}"${w ? ` width="${w}"` : ''} shape-rendering="crispEdges" aria-hidden="true">${Object.entries(by).map(([c, d]) => `<path fill="${COL[c]}" d="${d}"/>`).join('')}</svg>`;
};
