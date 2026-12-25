/**
 * Flowers of «گل‌چین»: hand-drawn SVG heads (box -32…32, centre 0,0), their names and one true line for the flower book.
 * Every flower has its own silhouette (rosette, star with a cup, side cup, spike, fan …), so the kinds stay apart without colour.
 * The order is fixed: a level names a kind by its letter (a = 0, b = 1 …), the server (inc/games-golchin.php) uses the same letters.
 */
const ring = (n, d, a, off = 0) => Array.from({ length: n }, (_, i) => `<path d="${d}" transform="rotate(${(off + (i * 360) / n).toFixed(1)})" ${typeof a === 'function' ? a(i) : a}/>`).join('');
const dots = (n, r, s, fill, off = 0) => Array.from({ length: n }, (_, i) => { const t = ((off + (i * 360) / n) * Math.PI) / 180; return `<circle cx="${(Math.sin(t) * r).toFixed(1)}" cy="${(-Math.cos(t) * r).toFixed(1)}" r="${s}" fill="${fill}"/>`; }).join('');
const st = (c, w = 1.4) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const line = (d, c, w = 1.4) => `<path d="${d}" fill="none" ${st(c, w)}/>`;
const at = (x, y, s, r, body) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
const LEAF = 'M0 0C-9 -5 -10 -16 0 -24C10 -16 9 -5 0 0Z';

const jas = `${ring(5, 'M0 -2C-6 -6 -6.5 -15 0 -19C6.5 -15 6 -6 0 -2Z', `fill="#fffefa" ${st('#a9b08f', 1.5)}`)}<circle r="3.2" fill="#f3d36b"/>`;
const bell = (c, d) => `<path d="M-6 -5C-6 -10 6 -10 6 -5L8.500 4L4 2.500L0 7L-4 2.500L-8.500 4Z" fill="${c}" ${st(d, 1.3)}/>`;
const fringe = 'L-24 -10L-20 -12L-20 -18L-15 -17L-13 -23L-8 -20.500L-4 -26L0 -22L4 -26L8 -20.500L13 -23L15 -17L20 -18L20 -12L24 -10';
const fall = `<path d="M0 0C-9 3 -13 15 -5 24C0 28 5 26 8 21C12 13 8 3 0 0Z" fill="#5b46c9" ${st('#2c1f78')}/>${line('M0 3C-1 9 -0.500 13 0.500 17', '#ffd35a', 3.2)}`;

export const FLOWERS = [
	{
		id: 'mohammadi', name: 'گل محمدی', c: '#e0688a',
		say: 'گلاب قمصر از همین گل است. سحر می‌چینندش، پیش از آنکه آفتاب عطرش را ببرد.',
		svg: ring(5, 'M0 -2C-17 -5 -20 -24 -8 -29.500C-3 -31.500 1 -29 4 -30C15 -29 18 -9 0 -2Z', `fill="#cf5277" ${st('#7d2542')}`) + ring(5, 'M0 -1C-13 -4 -15 -18 -5 -22.500C6 -25 13 -9 0 -1Z', `fill="#e8809e" ${st('#a13a5c', 1.2)}`, 36) + `<circle r="9.500" fill="#d8597f" ${st('#8e2f4f', 1.2)}/>` + line('M-5.500 1.500C-6 -5 2 -7.500 5 -2.500C7 2 1 6 -2 3C-4 0 0 -2.500 1.500 -0.500', '#8e2f4f', 1.5),
	},
	{
		id: 'narges', name: 'نرگس', c: '#ffd76a',
		say: 'گل روزهای سرد است. دشت‌های بهبهان زمستان‌ها از نرگس سفید می‌شود.',
		svg: ring(6, 'M0 -4C-11 -11 -10.500 -22 0 -30.500C10.500 -22 11 -11 0 -4Z', `fill="#fffcf0" ${st('#a89a6c')}`) + ring(6, 'M0 -11V-22', `fill="none" ${st('#dcd2ae', 1.1)}`) + `<path d="${Array.from({ length: 10 }, (_, i) => { const a = (i * 36 * Math.PI) / 180, b = ((i * 36 + 18) * Math.PI) / 180; return `${i ? 'L' : 'M'}${(Math.sin(a) * 12.5).toFixed(1)} ${(-Math.cos(a) * 12.5).toFixed(1)}L${(Math.sin(b) * 10).toFixed(1)} ${(-Math.cos(b) * 10).toFixed(1)}`; }).join('')}Z" fill="#f7a81b" ${st('#a35a08')}/><circle r="6.300" fill="#d97a0c"/>` + dots(3, 2.6, 1.5, '#ffe28a'),
	},
	{
		id: 'laleh', name: 'لاله', c: '#f39a3d',
		say: 'چیده هم که بشود، توی گلدان باز قد می‌کشد و سرش را سمت نور می‌چرخاند.',
		svg: `<path d="M-12 -20C-7 -30 -3 -30 0 -24C3 -30 7 -30 12 -20L10 14H-10Z" fill="#d9691f" ${st('#7f3308')}/><path d="M-19 -24C-27 0 -20 24 0 26C-1 8 -5 -12 -19 -24Z" fill="#f28b34" ${st('#7f3308')}/><path d="M19 -24C27 0 20 24 0 26C1 8 5 -12 19 -24Z" fill="#f28b34" ${st('#7f3308')}/><path d="M0 -17C-14 -4 -14 18 0 26C14 18 14 -4 0 -17Z" fill="#ffb556" ${st('#7f3308')}/>${line('M0 -6V16M-5 4V15M5 4V15', '#e48a2c', 1.3)}`,
	},
	{
		id: 'shaghayegh', name: 'شقایق', c: '#e23b2e',
		say: 'بهار، دشت‌ها را سرخ می‌کند، ولی چیدن را دوست ندارد و زود گلبرگ می‌ریزد.',
		svg: ring(4, 'M0 0C-17 -3 -28 -14 -21 -24C-17 -29 -11 -26 -6 -29.500C-2 -31 2 -27 7 -30C13 -31 20 -28 22 -22C26 -12 15 -3 0 0Z', (i) => `fill="${i % 2 ? '#e8452f' : '#cf2c22'}" ${st('#75110d')}`) + ring(4, 'M0 -4C-7 -7 -6 -15 0 -16.500C6 -15 7 -7 0 -4Z', 'fill="#1f1418"') + dots(14, 8.6, 1.3, '#efe0b0') + `<circle r="5.600" fill="#8fa352" ${st('#1f1418')}/>` + line('M-3.500 0H3.500M0 -3.500V3.500', '#1f1418', 1.1),
	},
	{
		id: 'yas', name: 'یاس', c: '#f4f3e6',
		say: 'عصرها عطرش بیشتر می‌شود. چند تایش در یک پیاله آب، برای کل خانه بس است.',
		svg: at(-8, 8, 1.05, -128, `<path d="${LEAF}" fill="#5f9150" ${st('#2c4c26')}/>${line('M0 -2V-20', '#3c6a33', 1)}`) + at(9, 9, 1.05, 122, `<path d="${LEAF}" fill="#6fa35c" ${st('#2c4c26')}/>${line('M0 -2V-20', '#3c6a33', 1)}`) + at(2, -6, 1, 8, `<path d="${LEAF}" fill="#5f9150" ${st('#2c4c26')}/>`) + at(-12.5, -7, 0.92, -14, jas) + at(12.5, -10, 0.92, 20, jas) + at(1, 13, 1, 4, jas),
	},
	{
		id: 'banafsheh', name: 'بنفشه', c: '#8a5bd0',
		say: 'مهمان باغچه‌های آخر زمستان است و سرما را از خیلی گل‌ها بهتر تاب می‌آورد.',
		svg: `<path d="M-1 0C-20 2 -28 -13 -20 -24C-13 -32 0 -28 2 -14Z" fill="#5c2f9e" ${st('#2b1156')}/><path d="M1 0C20 2 28 -13 20 -24C13 -32 0 -28 -2 -14Z" fill="#6b3ab3" ${st('#2b1156')}/><path d="M0 -2C-10 -12 -27 -8 -27 4C-27 15 -12 18 0 3Z" fill="#b58ae6" ${st('#2b1156')}/><path d="M0 -2C10 -12 27 -8 27 4C27 15 12 18 0 3Z" fill="#b58ae6" ${st('#2b1156')}/><path d="M0 -1C-16 5 -20 25 -7 28C-3 29 -2 26 0 26C2 26 3 29 7 28C20 25 16 5 0 -1Z" fill="#ffcf45" ${st('#8a5a06')}/>${line('M-3 5L-7.500 15M0 5V17M3 5L7.500 15M-6 1L-15 4M6 1L15 4', '#3a1560', 1.8)}<circle cy="0.500" r="3.200" fill="#f58b1f" ${st('#7a3c05', 1.1)}/>`,
	},
	{
		id: 'aftab', name: 'آفتابگردان', c: '#f6bd22',
		say: 'تا جوان است، از صبح تا غروب سرش را دنبال خورشید می‌چرخاند.',
		svg: ring(12, 'M0 -9C-7 -15 -6 -25 0 -31.500C6 -25 7 -15 0 -9Z', `fill="#e39a10" ${st('#7d4a04', 1.2)}`, 15) + ring(12, 'M0 -9C-7 -14 -6 -24 0 -30C6 -24 7 -14 0 -9Z', `fill="#fcca34" ${st('#8f5a06', 1.2)}`) + `<circle r="14" fill="#5b3417" ${st('#2e1707')}/><circle r="7.500" fill="#7c4a22"/>` + dots(14, 10.8, 1.3, '#a8713a') + dots(8, 5, 1.1, '#3c200c', 10),
	},
	{
		id: 'zanbagh', name: 'زنبق', c: '#6f5be0',
		say: 'اسم فرنگی‌اش ایریس است، یعنی رنگین‌کمان؛ چون تقریباً به هر رنگی پیدا می‌شود.',
		svg: at(-5, 1, 1, 62, fall) + at(5, 1, 1, -62, `<g transform="scale(-1 1)">${fall}</g>`) + `<path d="M-2 4C-20 0 -19 -20 -9 -28C-4 -22 0 -10 -2 4Z" fill="#8f82ee" ${st('#2c1f78')}/><path d="M2 4C20 0 19 -20 9 -28C4 -22 0 -10 2 4Z" fill="#8f82ee" ${st('#2c1f78')}/><path d="M0 4C-10 -4 -8 -20 0 -27C8 -20 10 -4 0 4Z" fill="#b3a9f7" ${st('#2c1f78')}/>` + at(0, 1, 1.02, 0, fall),
	},
	{
		id: 'mikhak', name: 'میخک', c: '#f7c3b2',
		say: 'عطرش کمی به میخک آشپزخانه می‌ماند و در گلدان از خیلی گل‌ها بیشتر دوام می‌آورد.',
		svg: `<path d="M-6 12L-7 27C-3 30 3 30 7 27L6 12Z" fill="#7fa564" ${st('#37532a')}/><path d="M0 16C-14 12 -22 2 ${fringe.slice(1)}C22 2 14 12 0 16Z" fill="#ffe3d6" ${st('#b3372c', 2)}/>` + at(0, 5, 0.72, 0, `<path d="M0 16C-14 12 -22 2 ${fringe.slice(1)}C22 2 14 12 0 16Z" fill="#fff1e8" ${st('#c9483a', 2.2)}/>`) + at(0, 9, 0.4, 0, `<path d="M0 16C-14 12 -22 2 ${fringe.slice(1)}C22 2 14 12 0 16Z" fill="#ffd2c2" ${st('#c9483a', 3)}/>`),
	},
	{
		id: 'sonbol', name: 'سنبل', c: '#7db4ef',
		say: 'پای ثابت سفره هفت‌سین است؛ یک گلدانش بس است تا خانه بوی عید بگیرد.',
		svg: at(-4, 29, 1, -48, `<path d="${LEAF}" fill="#6fa35c" ${st('#2c4c26')}/>`) + at(4, 29, 1, 48, `<path d="${LEAF}" fill="#5f9150" ${st('#2c4c26')}/>`) + `<path d="M0 -26V28" ${st('#4c7a3f', 5)}/>` + [[0, -25, 0], [-6, -17, 20], [6, -17, -20], [-10, -7, 32], [10, -7, -32], [0, -10, 0], [-12, 4, 36], [12, 4, -36], [0, 1, 0], [-9, 15, 28], [9, 15, -28], [0, 12, 0]].map(([x, y, r], i) => at(x, y, 0.98, r, bell(i % 3 ? '#8ec0f5' : '#6aa3e6', '#24508c'))).join(''),
	},
	{
		id: 'niloofar', name: 'نیلوفر آبی', c: '#f3a9c4',
		say: 'شب‌ها گلبرگ‌هایش را می‌بندد و صبح دوباره باز می‌شود. روی سنگ‌های تخت جمشید هم هست.',
		svg: `<ellipse cy="17" rx="30" ry="9" fill="#4f8656" ${st('#22472a')}/>` + [-80, 80, -54, 54, -28, 28].map((r, i) => `<path d="M0 0C-9 -8 -9 -24 0 -34C9 -24 9 -8 0 0Z" transform="translate(0 16) rotate(${r})" fill="${['#ef9dbd', '#ef9dbd', '#f6b7cf', '#f6b7cf', '#fbd0df', '#fbd0df'][i]}" ${st('#96406a')}/>`).join('') + `<path d="M0 16C-9 8 -9 -14 0 -24C9 -14 9 8 0 16Z" fill="#fff0f5" ${st('#96406a')}/>${line('M-7 13L-9 5M7 13L9 5M-3.500 14L-4 4M3.500 14L4 4', '#f0b022', 2.4)}`,
	},
	{
		id: 'kokab', name: 'کوکب', c: '#a5284f',
		say: 'تابستان و پاییز پشت سر هم گل می‌دهد؛ هر چه بیشتر بچینی، بیشتر گل می‌کند.',
		svg: ring(12, 'M0 -14C-6.500 -18 -7.500 -25 0 -31C7.500 -25 6.500 -18 0 -14Z', `fill="#7c1838" ${st('#3e0718', 1.2)}`) + ring(12, 'M0 -8C-6.500 -13 -7 -20 0 -25C7 -20 6.500 -13 0 -8Z', `fill="#a5284f" ${st('#3e0718', 1.2)}`, 15) + ring(10, 'M0 -3C-6 -8 -6 -14 0 -18C6 -14 6 -8 0 -3Z', `fill="#cb4a72" ${st('#4d0a20', 1.2)}`) + ring(6, 'M0 0C-5 -4 -4.500 -8 0 -11C4.500 -8 5 -4 0 0Z', `fill="#e67f9d" ${st('#6b1431', 1.1)}`),
	},
];
/** A closed bud: shows nothing about its kind. */
export const BUD = `<path d="M0 -17C-13 -7 -13 12 0 17C13 12 13 -7 0 -17Z" fill="#dfe3bd" ${st('#4b6138')}/>${line('M0 -15C-4 -5 -4 3 -2 10M0 -15C5 -6 5 2 3 9', '#b3bd87', 1.3)}<path d="M-12 4C-12 16 -4 20 0 20C4 20 12 16 12 4C8 7 6 10 4 13C3 8 2 5 0 1C-2 5 -3 8 -4 13C-6 10 -8 7 -12 4Z" fill="#7a9d5c" ${st('#3a5229')}/>`;

export const symbols = () => `<svg width="0" height="0" class="gl-defs" aria-hidden="true">${FLOWERS.map((f, i) => `<symbol id="gl-f${i}" viewBox="-33 -33 66 66" overflow="visible">${f.svg}</symbol>`).join('')}<symbol id="gl-bud" viewBox="-33 -33 66 66">${BUD}</symbol></svg>`;
/** An own copy of the drawing (for a picture outside the game's page). */
export const flowerSvg = (i, size = 64) => `<svg viewBox="-33 -33 66 66" width="${size}" height="${size}" aria-hidden="true">${FLOWERS[i].svg}</svg>`;
