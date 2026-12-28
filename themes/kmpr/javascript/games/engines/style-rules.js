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

/** A theme is a number of D.themes or a row of the same shape (the real-life helper makes its own). */
export const row = (t) => (typeof t === 'number' ? D.themes[t] : t);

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
	const [, form, wx, tags, pal] = row(themeNo);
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
	if (why.many === 1) color = 18; // one colour from head to toe is not a choice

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
	let balance = pPat + pE + pL;
	// nice, but for another occasion: colours cannot rescue a coat on the beach
	why.off = theme < 22 ? 1 : 0;
	if (why.off) {
		color = Math.floor((color * theme) / 22);
		balance = Math.floor((balance * theme) / 22);
	}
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
	const th = typeof themeNo === 'number' && themeNo < 0 ? null : row(themeNo);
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

/* ---------- «استایل‌یار»: outfits for a real day ---------- */
// [name, formality, tags, place]
export const PLACES = [
	['دانشگاه', 1, 'sw', 'work'], ['سر کار', 3, 'c', 'work'], ['کافه با دوستان', 1, 'sa', 'cafe'], ['قرار مهم', 2, 'rc', 'cafe'],
	['مهمانی', 3, 'pr', 'party'], ['عروسی', 4, 'p', 'party'], ['مهمانی خانوادگی', 2, 'cr', 'home'], ['خرید و گردش', 1, 'sw', 'city'],
	['سفر', 1, 'wtu', 'desert'], ['طبیعت و پیاده‌روی', 0, 'gw', 'park'], ['گالری و تئاتر', 2, 'a', 'art'], ['کنار دریا', 1, 'u', 'sea'],
];
export const SKY = [['گرم', 0], ['ملایم', 1], ['خنک', 2], ['سرد', 3], ['بارانی', 2]];
const CALM = [1, 0, 6, 7, 2, 4];
/** A theme row from the answers. fav = a colour or -1. */
export function dayRow(place, sky, fav = -1) {
	const [n, form, tags, scene] = PLACES[place];
	const rain = sky === 4;
	const pal = fav < 0 ? [1, 20, 22] : D.colors[fav][2] < 0 ? [fav, fav === 1 ? 0 : 1, 9] : [fav, D.colors[fav][3] >= 3 ? 7 : 1, 0];
	return [`${n}، هوای ${SKY[sky][0]}`, form, SKY[sky][1], tags + (rain ? 'n' : ''), pal, rain ? 'rain' : sky === 3 && !['party', 'home', 'work', 'art'].includes(scene) ? 'snow' : scene, ''];
}
/** Three different outfits that fit the row. must = { s, i } = a piece the player owns; fav = a colour that has to be in it. */
export function outfits(themeRow, { must = null, fav = -1, keep = {}, rnd = Math.random, tries = 700 } = {}) {
	const all = [];
	const basic = { T: () => ({ i: Math.floor(rnd() * D.T.length), c: CALM[Math.floor(rnd() * 3)], p: 0 }), B: () => ({ i: Math.floor(rnd() * D.B.length), c: CALM[Math.floor(rnd() * 6)], p: 0 }) };
	for (let k = 0; k < tries; k++) {
		const l = randomLook(rnd, keep, themeRow);
		if (must) {
			const at = { T: 0, B: 1, O: 2 }[must.s];
			if (at !== undefined && !needs(l)[at]) l.D = null;
			if (must.s === 'A') l.A = [{ i: must.i, c: 12 }];
			else l[must.s] = { p: 0, c: themeRow[4][Math.floor(rnd() * 3)], ...l[must.s], i: must.i };
			['S', 'G'].forEach((x) => l[x] && delete l[x].p);
		}
		if (l.H.i === 7 || l.H.i === 8) l.H.p = 0; // headphones and clips are plain in real life
		const n = needs(l);
		['T', 'B', 'O'].forEach((x, i) => {
			if (!n[i]) l[x] = null;
			else if (x !== 'O' && !l[x]) l[x] = basic[x]();
		});
		if (fav >= 0 && !SLOTS.some((x) => l[x] && l[x].c === fav)) {
			const on = SLOTS.filter((x) => l[x]);
			l[on[Math.floor(rnd() * on.length)]].c = fav;
		}
		const r = score(l, themeRow);
		all.push([r.total - (r.why.pats > 1 ? 6 : 0) - (l.A.length > 2 ? 3 : 0), l]);
	}
	all.sort((a, b) => b[0] - a[0]);
	const main = ['D', 'O', 'T', 'B', 'S'].filter((x) => !must || x !== must.s);
	const same = (a, b) => main.filter((x) => (a[x] ? a[x].i : -1) === (b[x] ? b[x].i : -1) && (a[x] || b[x])).length;
	const out = [];
	for (const most of [1, 2, 9]) for (const [, l] of all) if (out.length < 3 && !out.includes(l) && !out.some((o) => same(o, l) > most)) out.push(l);
	return out;
}
const LOOSE = { T: [0, 4, 5, 7, 8], B: [1, 2, 3, 6] };
/** Why an outfit works, in words that can be used in front of one's own wardrobe: [[heading, sentence], …]. */
export function lesson(l, themeRow) {
	const list = SLOTS.filter((s) => l[s]);
	const col = (c) => D.colors[c][0];
	const calm = [...new Set(list.map((s) => l[s].c).filter((c) => D.colors[c][2] < 0))];
	const live = [...new Set(list.map((s) => l[s].c).filter((c) => D.colors[c][2] >= 0))];
	const and = (a) => a.slice(0, 3).map(col).join('، ');
	const out = [];
	out.push(['رنگ', live.length && calm.length ? `پایه آرام است (${and(calm)}) و ${live.length === 1 ? 'یک رنگ زنده' : `${live.length === 2 ? 'دو' : 'چند'} رنگ زنده`} (${and(live)}) به آن جان می‌دهد. با لباس‌های خودت هم همین نسبت را نگه دار.` : live.length ? `همه رنگ‌ها زنده‌اند (${and(live)}). اگر برایت زیاد بود، کفش یا کیف را کرم یا مشکی کن.` : `همه‌چیز آرام است (${and(calm)}). یک کیف یا شال رنگی، خسته‌کننده بودنش را می‌گیرد.`]);
	const t = l.T && LOOSE.T.includes(l.T.i), b = l.B && LOOSE.B.includes(l.B.i);
	out.push(['فرم', l.D ? (l.D.i === 0 || l.D.i === 2 ? 'مانتوی جلوباز یک خط بلند از بالا تا پایین می‌سازد؛ زیرش را ساده بگذار تا همان خط دیده شود.' : 'یک تکه بلند خودش استایل را می‌سازد؛ کیف و کفش فقط باید همراهی کنند.')
		: t && b ? `${name('T', l)} و ${name('B', l)} هر دو آزادند؛ جلوی بلوز را کمی داخل بده تا فرم گم نشود.`
			: t ? `بالا آزاد است و پایین مرتب؛ این تعادل تقریباً با هر کمدی جواب می‌دهد.`
				: b ? 'بالا جمع‌وجور است و پایین آزاد؛ همین تضاد، استایل را امروزی نشان می‌دهد.' : 'بالا و پایین هر دو مرتب‌اند؛ برای خودمانی‌تر شدن، فقط کفش را کتانی کن.']);
	const warm = worn(l).reduce((n, x) => n + x[1][3], 0);
	out.push(['هوا', l.O ? `${name('O', l)} لایه رویی است؛ هر جا گرم شد درش می‌آوری و زیرش هنوز کامل است.` : themeRow[2] >= 2 ? (warm < WARM[themeRow[2]][0] ? 'برای این هوا یک لایه دیگر هم بردار؛ کت یا پلیور.' : 'لایه‌ها برای این هوا کافی‌اند.') : 'سبک است و لایه اضافه ندارد؛ برای این هوا همین بس است.']);
	// the closest other piece, for a wardrobe that lacks this one
	const swap = ['O', 'D', 'B', 'S', 'T'].filter((s) => l[s]).map((s) => {
		const me = D[s][l[s].i];
		const alt = D[s].map((x, i) => [i, Math.abs(x[2] - me[2]) * 2 + Math.abs(x[3] - me[3]) - [...x[4]].filter((q) => me[4].includes(q)).length]).filter(([i]) => i !== l[s].i).sort((a, b2) => a[1] - b2[1])[0];
		return [alt[1], me[1], D[s][alt[0]][1]];
	}).sort((a, b2) => a[0] - b2[0])[0];
	if (swap) out.push(['نداری؟', `به‌جای ${swap[1]}، ${swap[2]} هم همین کار را می‌کند.`]);
	return out;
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
	if (p.pP === 6) good.push([1.03, `رنگ ${cName(row(themeNo)[4].find((c) => worn(l).some((x) => x[2].c === c)))} حال‌وهوای موضوع را آورده.`]);
	if (w.hues === 1) good.push([r.color / 35 + 0.01, 'یک خانواده رنگ کنار رنگ‌های آرام، یک‌دست نشسته.']);
	if (w.hues === 2 && w.gap >= 4) good.push([r.color / 35 + 0.04, 'دو رنگ روبه‌روی هم، به استایلت جان داده‌اند.']);
	if (w.pats === 1) good.push([1.02, 'یک طرح کنار پارچه‌های ساده، درست همان‌قدر که باید.']);
	good.sort((a, b) => b[0] - a[0]);

	const tips = [];
	if (w.many === 1) tips.push([0.5, 'از سر تا پا یک رنگ است؛ یک رنگ دوم روی شال، کیف یا کفش بیاور.']);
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
	if (p.pP < 6) tips.push([0.88, `رنگ‌های پیشنهادی این موضوع را هم امتحان کن، مثل ${cName(row(themeNo)[4][0])}.`]);
	tips.sort((a, b) => a[0] - b[0]);
	return { good: good[0][1], tip: tips.length ? tips[0][1] : 'چیزی برای عوض کردن ندارم؛ همین را بپوش و برو.' };
}
