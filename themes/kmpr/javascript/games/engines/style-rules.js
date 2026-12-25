/**
 * «استایل روز» — outfit codes, scoring, suggestions. Pure and integer only: inc/games-style.php has the same functions
 * (kmpr_st_parse / kmpr_st_score) and style.test.js compares both on thousands of looks. Change both or none.
 *
 * Code, 28 characters: skin hair hairColour · T O B D H (item colour pattern) · S G (item colour) · 3 × accessory (item colour).
 * Every character is a position in base 36, items start at 1; «-» = nothing in that place.
 */
import { DATA as D } from './style-data.js';

export const CLOTH = ['T', 'O', 'B', 'D', 'H'];
export const SLOTS = [...CLOTH, 'S', 'G'];
const c36 = (n) => n.toString(36);
const n36 = (c) => (/^[0-9a-z]$/.test(c) ? parseInt(c, 36) : -1);

/** What may be worn with the long garment (or without one): [top, bottom, coat]. */
export const needs = (look) => (look.D ? D.long[look.D.i] : [1, 1, 1]);

export function encode(l) {
	const p = (s, n) => (l[s] ? c36(l[s].i + 1) + c36(l[s].c) + (n === 3 ? c36(l[s].p || 0) : '') : '-'.repeat(n));
	const acc = [...(l.A || [])].sort((a, b) => a.i - b.i);
	return c36(l.skin) + c36(l.hair) + c36(l.hc) + CLOTH.map((s) => p(s, 3)).join('') + p('S', 2) + p('G', 2) + [0, 1, 2].map((k) => (acc[k] ? c36(acc[k].i + 1) + c36(acc[k].c) : '--')).join('');
}

/** Code → look, or null when anything about it is not allowed. */
export function parse(code) {
	if (typeof code !== 'string' || !/^[0-9a-z-]{28}$/.test(code)) return null;
	const l = { skin: n36(code[0]), hair: n36(code[1]), hc: n36(code[2]), A: [] };
	if (l.skin < 0 || l.skin >= D.skins.length || l.hair < 0 || l.hair >= D.hairs.length || l.hc < 0 || l.hc >= D.hairColors.length) return null;
	let at = 3;
	for (const s of SLOTS) {
		const n = CLOTH.includes(s) ? 3 : 2;
		const t = code.slice(at, at + n);
		at += n;
		if (t === '-'.repeat(n)) {
			l[s] = null;
			continue;
		}
		const x = { i: n36(t[0]) - 1, c: n36(t[1]) };
		if (n === 3) x.p = n36(t[2]);
		if (x.i < 0 || x.i >= D[s].length || x.c < 0 || x.c >= D.colors.length || (n === 3 && (x.p < 0 || x.p >= D.patterns.length))) return null;
		l[s] = x;
	}
	let last = -1;
	let end = false;
	const zones = [];
	for (let k = 0; k < 3; k++, at += 2) {
		const t = code.slice(at, at + 2);
		if (t === '--') {
			end = true;
			continue;
		}
		const x = { i: n36(t[0]) - 1, c: n36(t[1]) };
		if (end || x.i <= last || x.i >= D.A.length || x.c < 0 || x.c >= D.colors.length || zones.includes(D.zones[x.i])) return null;
		last = x.i;
		zones.push(D.zones[x.i]);
		l.A.push(x);
	}
	const [t, b, o] = needs(l);
	if (!l.H || !l.S || !!l.T !== !!t || !!l.B !== !!b || (l.O && !o)) return null;
	return l;
}

/** Everything worn, as [slot, item row, choice]. */
export const worn = (l) => [...SLOTS.filter((s) => l[s]).map((s) => [s, D[s][l[s].i], l[s]]), ...l.A.map((a) => ['A', D.A[a.i], a])];

const WARM = [[0, 2], [1, 4], [4, 6], [6, 99]];
const hueGap = (a, b) => Math.min((a - b + 12) % 12, (b - a + 12) % 12);

/** { theme 0-45, color 0-35, balance 0-20, total, why } — `why` holds the facts the stylist talks about. */
export function score(l, themeNo) {
	const [, form, wx, tags, pal] = D.themes[themeNo];
	const all = worn(l);
	const why = {};

	// how well it fits the theme
	const body = all.filter(([s]) => s !== 'A');
	const f10 = Math.floor((body.reduce((n, x) => n + x[1][2], 0) * 10) / body.length);
	why.form = f10 - form * 10;
	const offF = Math.max(0, Math.abs(why.form) - 4);
	const pF = Math.max(0, 16 - Math.floor((offF * 3) / 2));
	const warm = all.reduce((n, x) => n + x[1][3], 0);
	const [lo, hi] = WARM[wx];
	why.warm = warm < lo ? warm - lo : warm > hi ? warm - hi : 0;
	const pW = Math.max(0, 13 - 4 * Math.abs(why.warm));
	why.tags = all.filter((x) => [...tags].some((t) => x[1][4].includes(t))).length;
	const pT = Math.min(10, why.tags * 2);
	why.pal = all.filter((x) => pal.includes(x[2].c)).length;
	const pP = Math.min(6, why.pal * 3);
	const theme = pF + pW + pT + pP;

	// colours
	const count = {};
	body.forEach((x) => (count[x[2].c] = (count[x[2].c] || 0) + 1));
	const hues = [...new Set(Object.keys(count).map((c) => D.colors[c][2]).filter((x) => x >= 0))].sort((a, b) => a - b);
	const groups = [];
	hues.forEach((x) => groups.some((g) => hueGap(g, x) <= 1) || groups.push(x));
	why.hues = groups.length;
	why.gap = groups.length === 2 ? hueGap(groups[0], groups[1]) : 0;
	let color = groups.length === 0 ? 22 : groups.length === 1 ? 30 : groups.length === 2 ? (why.gap >= 4 ? 29 : 20) : groups.length === 3 ? 12 : 5;
	why.echo = Object.values(count).some((n) => n > 1) ? 1 : 0;
	why.many = Object.keys(count).length;
	color += why.echo * 5 - (why.many > 4 ? 5 : 0);

	// balance
	const pats = CLOTH.filter((s) => l[s] && l[s].p > 0).map((s) => l[s].p);
	why.pats = pats.length;
	const same = pats.length === 2 && pats[0] === pats[1];
	const pPat = pats.length === 0 ? 6 : pats.length === 1 ? 10 : pats.length === 2 ? (same ? 7 : 4) : pats.length === 3 ? 1 : 0;
	const extra = l.A.length + (l.G ? 1 : 0);
	why.extra = extra;
	const pE = extra === 0 ? 1 : extra <= 3 ? 5 : 3;
	const lights = CLOTH.filter((s) => l[s]).map((s) => D.colors[l[s].c][3]);
	why.light = Math.max(...lights) - Math.min(...lights);
	const pL = why.light >= 2 ? 5 : why.light === 1 ? 3 : 1;
	const balance = pPat + pE + pL;
	return { theme, color, balance, total: theme + color + balance, why, parts: { pF, pW, pT, pP, pPat, pE, pL } };
}

/* ---------- the day: Tehran date, the same theme for everybody ---------- */
/** Days since 1970 in Tehran (fixed +03:30 since 2022). */
export const dayOf = (ms) => Math.floor((ms + 12600000) / 86400000);
export const themeOf = (day) => (((day * 37 + 11) % D.themes.length) + D.themes.length) % D.themes.length;

/* ---------- random looks ---------- */
/** One look that keeps the rules, with a bias towards calm colours and few patterns. keep = { skin, hair, hc }. */
export function randomLook(rnd = Math.random, keep = {}, themeNo = -1) {
	const int = (n) => Math.floor(rnd() * n);
	const th = themeNo >= 0 ? D.themes[themeNo] : null;
	const pool = [...(th ? [...th[4], ...th[4]] : []), int(8), int(8), int(24)];
	const col = () => pool[int(pool.length)];
	let pats = 0;
	const cloth = (s) => {
		const p = rnd() < 0.3 && pats < 2 ? 1 + int(D.patterns.length - 1) : 0;
		if (p) pats++;
		return { i: int(D[s].length), c: col(), p };
	};
	const l = { skin: keep.skin ?? int(D.skins.length), hair: keep.hair ?? int(D.hairs.length), hc: keep.hc ?? int(D.hairColors.length), A: [], T: null, O: null, B: null, D: null };
	if (rnd() < 0.5) l.D = cloth('D');
	const [t, b, o] = needs(l);
	if (t) l.T = cloth('T');
	if (b) l.B = cloth('B');
	if (o && rnd() < 0.55) l.O = cloth('O');
	l.H = cloth('H');
	l.S = { i: int(D.S.length), c: col() };
	l.G = rnd() < 0.85 ? { i: int(D.G.length), c: col() } : null;
	const n = int(3);
	for (let k = 0; k < 6 && l.A.length < n; k++) {
		const i = int(D.A.length);
		if (!l.A.some((a) => D.zones[a.i] === D.zones[i])) l.A.push({ i, c: rnd() < 0.5 ? 12 : col() });
	}
	l.A.sort((x, y) => x.i - y.i);
	return l;
}
/** The best of `tries` random looks for a theme. */
export function suggest(themeNo, tries = 60, keep = {}, rnd = Math.random) {
	let best = null;
	let top = -1;
	for (let k = 0; k < tries; k++) {
		const l = randomLook(rnd, keep, themeNo);
		const s = score(l, themeNo).total;
		if (s > top) [best, top] = [l, s];
	}
	return best;
}

/* ---------- the stylist ---------- */
const name = (s, l) => D[s][l[s].i][1];
/** Two short sentences: what works, and the one thing to learn. */
export function note(l, themeNo, r = score(l, themeNo)) {
	const w = r.why;
	const p = r.parts;
	const cName = (c) => D.colors[c][0];
	const good = [];
	good.push([p.pF / 16 + 0.02, 'اندازه رسمی بودنش دقیقاً به این موقعیت می‌خورد.']);
	good.push([p.pW / 13, 'برای هوای این روز هم فکر شده.']);
	if (p.pP === 6) good.push([1.03, `رنگ ${cName(D.themes[themeNo][4].find((c) => worn(l).some((x) => x[2].c === c)))} حال‌وهوای موضوع را آورده.`]);
	if (w.hues === 1) good.push([r.color / 35 + 0.01, 'یک خانواده رنگ کنار رنگ‌های آرام، یک‌دست نشسته.']);
	if (w.hues === 2 && w.gap >= 4) good.push([r.color / 35 + 0.04, 'دو رنگ روبه‌روی هم، به استایلت جان داده‌اند.']);
	if (w.pats === 1) good.push([1.02, 'یک طرح کنار پارچه‌های ساده، درست همان‌قدر که باید.']);
	good.sort((a, b) => b[0] - a[0]);

	const tips = [];
	if (p.pF < 14) tips.push([p.pF / 16, w.form > 0 ? `کمی رسمی‌تر از موقعیت است؛ مثلاً ${l.S.i === 3 ? 'کفش تخت به‌جای پاشنه‌بلند' : 'یک تکه ساده‌تر'} سبکش می‌کند.` : `کمی راحت‌تر از موقعیت است؛ ${l.S.i === 0 ? 'عوض کردن کتانی' : 'یک کت یا کیف مرتب'} زود رسمی‌ترش می‌کند.`]);
	if (p.pW < 13) tips.push([p.pW / 13, w.warm > 0 ? `برای این هوا گرم است؛ ${l.O ? `${name('O', l)} را در بیاور` : 'یک تکه سبک‌تر بردار'}.` : 'برای این هوا کم است؛ لایه رو یا کلاه بافت کمک می‌کند.']);
	if (w.hues >= 3) tips.push([r.color / 35, 'رنگ‌ها زیادند؛ دو رنگ نگه دار و بقیه را به کرم، طوسی یا مشکی بسپار.']);
	else if (w.hues === 0) tips.push([0.72, 'همه‌چیز خنثی است؛ فقط یک رنگ زنده روی شال یا کیف، زنده‌اش می‌کند.']);
	else if (w.hues === 2 && w.gap < 4) tips.push([0.74, 'دو رنگ نه نزدیک هم‌اند نه روبه‌روی هم؛ یکی را خنثی کن تا دعوا نکنند.']);
	if (w.many > 4) tips.push([0.7, 'هر تکه یک رنگ دارد؛ با سه یا چهار رنگ، همه‌چیز آرام‌تر و مرتب‌تر دیده می‌شود.']);
	else if (!w.echo) tips.push([0.83, 'یک رنگ را دو جا تکرار کن، مثلاً کیف و کفش؛ همه‌چیز به هم وصل می‌شود.']);
	if (w.pats > 1) tips.push([p.pPat / 10, 'طرح‌ها با هم رقابت می‌کنند؛ یکی حرف بزند و بقیه ساده بمانند.']);
	if (w.light < 2) tips.push([p.pL / 6, 'روشنی رنگ‌ها نزدیک هم است؛ یک تکه تیره یا روشن، خط‌ها را پیدا می‌کند.']);
	if (w.extra === 0) tips.push([0.6, 'یک کیف یا یک زیور کوچک، کار را تمام می‌کند.']);
	if (w.extra > 3) tips.push([0.65, 'زیورها کمی زیادند؛ قبل از بیرون رفتن یکی را بردار.']);
	if (p.pT < 8) tips.push([p.pT / 12 + 0.1, 'تکه‌ها قشنگ‌اند، ولی کمتر به این موضوع ربط دارند.']);
	if (p.pP < 6) tips.push([0.88, `رنگ‌های پیشنهادی این موضوع را هم امتحان کن، مثل ${cName(D.themes[themeNo][4][0])}.`]);
	tips.sort((a, b) => a[0] - b[0]);
	return { good: good[0][1], tip: tips.length ? tips[0][1] : 'چیزی برای عوض کردن ندارم؛ همین را بپوش و برو.' };
}
