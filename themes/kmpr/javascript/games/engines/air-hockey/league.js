/**
 * «لیگ» of «ایرهاکی» (pure: no page): six leagues one after another, five rivals each, everybody plays everybody once. First place wins
 * the cup, a new look and the next league; otherwise the same league starts again and nothing is lost.
 *
 * Saved in localStorage `kmpr_ah_league` (travels with the account, rule in inc/accounts.php):
 * { max: leagues won so far, clean: 1 = one of them without a defeat, n: matches played (only grows), cups, run: null | { l: league,
 *   res: [[a, b, goals a, goals b] …], team 0 = the player, 1…5 = the rivals }, pick: { m, p, t } = the chosen looks (stay on this device) }.
 */
import { LOOKS } from './faces.js';

const KEY = 'kmpr_ah_league';
/*
 * pow 0…1 = how good (speed, reading, aim), what follows changes that robot into a character (bot.js).
 * line = said before the match; the last one of a league is its «boss».
 */
const R = (id, name, line, pow, own = {}) => ({ id, name, line, pow, own });
export const LEAGUES = [
	{ id: 'kucheh', name: 'لیگ کوچه', to: 3, c: '#f59a3c', rivals: [
		R('cream', 'نون‌خامه‌ای', 'تازه از قنادی رسیده و هنوز خوابش می‌آید.', 0, { nap: [4, 1.5] }),
		R('pesteh', 'پسته خندان', 'هر چه بشود می‌خندد، حتی وقتی گل می‌خورد.', 0.06),
		R('slipper', 'دمپایی‌پوش', 'هدف‌گیری‌اش با دیسک هم مثل دمپایی است: هر جا رفت، رفت.', 0.1, { wild: 0.7 }),
		R('ghand', 'خاله قندون', 'از جلوی دروازه‌اش تکان نمی‌خورد؛ چای هم تعارف می‌کند.', 0.12, { guard: 125 }),
		R('sibil', 'آقا سیبیل', 'یواش می‌آید، ولی ضربه‌اش سیبیل آدم را هم می‌لرزاند.', 0.2, { v: 0.82, hit: 1.35 }),
	] },
	{ id: 'mahalleh', name: 'لیگ محله', to: 3, c: '#36c98f', rivals: [
		R('tokhmeh', 'تخمه‌شکن', 'یک دستش به دسته است، یک دستش به تخمه.', 0.2, { nap: [3.2, 0.7] }),
		R('ferfereh', 'فرفره', 'تند می‌چرخد و خودش هم نمی‌داند دیسک کجا می‌رود.', 0.24, { v: 1.3, wild: 0.6, cool: 0.6 }),
		R('ghofl', 'قفل‌ساز', 'دروازه را قفل می‌کند و کلیدش را گم می‌کند.', 0.32, { guard: 115, lag: 0.8 }),
		R('tooti', 'طوطی محله', 'هر طرف بروی، او هم می‌آید؛ گولش بزن.', 0.32, { copy: 0.85 }),
		R('torshi', 'عمو ترشی', 'هفت سال است جا افتاده؛ فقط از دیواره شوت می‌زند.', 0.4, { bank: 1 }),
	] },
	{ id: 'shahr', name: 'لیگ شهر', to: 4, c: '#fbbf24', rivals: [
		R('bipich', 'آقای بی‌راهنما', 'راهنما نمی‌زند و یک‌دفعه می‌پیچد.', 0.38, { bank: 0.6, wild: 0.25 }),
		R('kabutar', 'کبوتر برج', 'از بالا نگاهت می‌کند و یک‌دفعه می‌آید جلو.', 0.42, { rush: 175, nap: [5, 0.6] }),
		R('charagh', 'چراغ قرمز', 'جلویش که برسی باید بایستی.', 0.5, { guard: 120, lag: 0.75 }),
		R('peyk', 'پیک عجول', 'همیشه دیرش شده؛ ضربه‌اش هم همین‌طور تند است.', 0.5, { v: 1.2, hit: 1.15, cool: 0.6 }),
		R('mohandes', 'مهندس ترافیک', 'راه را می‌بندد و خودش از کنار رد می‌شود.', 0.58, { guard: 150, bank: 0.7 }),
	] },
	{ id: 'keshvar', name: 'لیگ کشور', to: 4, c: '#ff7a5c', rivals: [
		R('sahra', 'باد صحرا', 'یک لحظه آرام است، یک لحظه توفان.', 0.55, { nap: [3.6, 0.8], hit: 1.3, wild: 0.2 }),
		R('abshar', 'آبشار', 'فقط بلد است رو به جلو بریزد؛ پشت سرش خالی است.', 0.6, { rush: 185, hit: 1.15 }),
		R('yakh', 'کوه یخ', 'کم تکان می‌خورد، ولی از کنارش رد شدن هنر می‌خواهد.', 0.66, { guard: 105, v: 0.95, lag: 0.7 }),
		R('yooz', 'یوز تیزپا', 'تا پلک بزنی، به دیسک رسیده.', 0.66, { v: 1.35 }),
		R('panbeh', 'پهلوان پنبه', 'همه می‌گویند پنبه است؛ ضربه‌اش را که بخوری می‌فهمی.', 0.74, { hit: 1.3, v: 0.95 }),
	] },
	{ id: 'jahan', name: 'لیگ جهان', to: 5, c: '#5cc7f2', rivals: [
		R('panda', 'پاندای خوابالو', 'خواب است؛ وای از وقتی که بیدار شود.', 0.78, { nap: [4, 1], hit: 1.25 }),
		R('kaghaz', 'موشک کاغذی', 'سبک و تند؛ گاهی خودش هم مسیرش را گم می‌کند.', 0.74, { v: 1.25, hit: 1.2, cool: 0.5, wild: 0.2 }),
		R('boomerang', 'بومرنگ', 'هیچ‌وقت مستقیم نمی‌زند؛ دیواره را بپا.', 0.8, { bank: 1 }),
		R('ayeneh', 'آینه', 'خودت را روبه‌روی خودت می‌بینی.', 0.8, { copy: 1, lag: 0.85 }),
		R('ghotb', 'کاپیتان قطب', 'خونسردترین دروازه دنیا مال اوست.', 0.88, { guard: 165, lag: 0.8 }),
	] },
	{ id: 'setareh', name: 'لیگ ستاره‌ها', to: 5, c: '#b18cff', rivals: [
		R('gij', 'سیاره گیج', 'دور خودش می‌چرخد و از هر طرف شوت می‌زند.', 0.82, { wild: 0.3, cool: 0.4, bank: 0.5 }),
		R('donbaleh', 'دنباله‌دار', 'فقط دنباله‌اش را می‌بینی.', 0.8, { v: 1.3, hit: 1.15 }),
		R('kosoof', 'کسوف', 'جلوی هر کاری را می‌گیرد؛ سایه‌به‌سایه همراهت است.', 0.86, { copy: 0.7, guard: 160 }),
		R('chaleh', 'سیاه‌چاله', 'هر دیسکی را می‌بلعد و پس نمی‌دهد.', 0.88, { guard: 130, lag: 0.65 }),
		R('malakeh', 'ملکه ستاره‌ها', 'همه این‌ها را او یاد داده؛ حالا نوبت توست.', 0.94, { hit: 1.1, bank: 0.5 }),
	] },
];
const mix = (a, b, q) => a + (b - a) * q;
/** The robot of a rival. */
export function botOf({ pow: q, own: o }) {
	return {
		v: mix(158, 268, q) * (o.v || 1), hit: mix(250, 440, q) * (o.hit || 1), lag: mix(0.42, 0.22, q) * (o.lag || 1), err: mix(60, 32, q), cool: mix(1.15, 0.45, q) * (o.cool || 1), home: mix(54, 65, q),
		bank: o.bank ?? mix(0.02, 0.35, q), wild: o.wild, guard: o.guard, copy: o.copy, nap: o.nap, rush: o.rush,
	};
}

/** Round robin of six: PAIRS[round] = three pairs; the player (0) meets rival round + 1, so the boss comes last. */
export const PAIRS = [[[0, 1], [2, 5], [3, 4]], [[0, 2], [3, 1], [4, 5]], [[0, 3], [4, 2], [5, 1]], [[0, 4], [5, 3], [1, 2]], [[0, 5], [1, 4], [2, 3]]];

/** The other matches of a day: the better one usually wins, surprises happen. */
export function other(a, b, to, rnd) {
	const q = 1 / (1 + Math.exp(-(a.pow - b.pow) * 5)), win = rnd() < q, near = Math.min(0.9, 0.45 + 0.5 * (1 - Math.abs(q - 0.5) * 2));
	let lose = 0;
	while (lose < to - 1 && rnd() < near * 0.8) lose++;
	return win ? [to, lose] : [lose, to];
}
/** After a match of the player (goals for and against): the results of the whole day. */
export const playDay = (league, day, mine, his, rnd) => PAIRS[day].map(([a, b]) => (a === 0 ? [0, b, mine, his] : [a, b, ...other(league.rivals[a - 1], league.rivals[b - 1], league.to, rnd)]));

/** Table: [{ t: team, p: played, w, l, gf, ga, gd, pts }], best first; equal in everything → the player is above. */
export function standings(res) {
	const row = Array.from({ length: 6 }, (_, t) => ({ t, p: 0, w: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 }));
	for (const [a, b, x, y] of res) for (const [t, f, g] of [[a, x, y], [b, y, x]]) {
		const r = row[t];
		r.p++; r.gf += f; r.ga += g; r.gd += f - g;
		if (f > g) { r.w++; r.pts += 3; } else r.l++;
	}
	return row.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.t - b.t);
}
export const dayOf = (run) => (run ? Math.floor(run.res.length / 3) : 0);

/* ---------- saved ---------- */
const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v)) || 0));
export function load() {
	let d = null;
	try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* broken or blocked: start fresh */ }
	d = d && typeof d === 'object' ? d : {};
	const max = int(d.max, 0, LEAGUES.length), pick = d.pick || {}, r = d.run;
	const run = r && LEAGUES[r.l] && r.l <= max && Array.isArray(r.res) && r.res.length <= 15 && r.res.length % 3 === 0 && r.res.every((x) => Array.isArray(x) && x.length === 4 && x.every((n) => Number.isInteger(n) && n >= 0 && n < 11) && x[0] < 6 && x[1] < 6) ? { l: r.l, res: r.res } : null;
	const out = { max, clean: d.clean ? 1 : 0, n: int(d.n, 0, 1e6), cups: int(d.cups, 0, 1e6), run, pick: { m: int(pick.m, 0, 99), p: int(pick.p, 0, 99), t: int(pick.t, 0, 99) } };
	for (const [k, list] of [['m', LOOKS], ['p', PUCKS], ['t', TABLES]]) if (!open(out, list[out.pick[k]])) out.pick[k] = 0;
	return out;
}
export function save(d) {
	try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private window: this visit only */ }
}
/** Is this look open? `cup` = the league that gives it (1…6) or 'clean' = any league without a defeat. */
export const open = (d, x) => !!x && (!x.cup || (x.cup === 'clean' ? !!d.clean : d.max >= x.cup));
export const how = (x) => (x.cup === 'clean' ? 'یک لیگ را بدون باخت ببر' : `${LEAGUES[x.cup - 1].name} را ببر`);

/** Pucks and tables that can be won beside the faces (drawn in art.js). */
export const PUCKS = [
	{ id: 'white', name: 'دیسک سفید' },
	{ id: 'orange', name: 'پرتقال', cup: 2 },
	{ id: 'coin', name: 'سکه', cup: 4 },
	{ id: 'star', name: 'ستاره', cup: 6 },
];
export const TABLES = [
	{ id: 'night', name: 'میز شب' },
	{ id: 'city', name: 'شهر در غروب', cup: 3 },
	{ id: 'ice', name: 'یخ', cup: 5 },
	{ id: 'space', name: 'کهکشان', cup: 6 },
];
/** What winning this league (number 1…6) opens: [[kind, index] …]. */
export const prizes = (cup, before, after) => [['m', LOOKS], ['p', PUCKS], ['t', TABLES]].flatMap(([k, l]) => l.map((x, i) => [k, i, x]).filter(([, , x]) => (x.cup === cup || x.cup === 'clean') && open(after, x) && !open(before, x)).map(([a, i]) => [a, i]));

/** Counts a finished match of the running league. Returns { day, won, last, rank, champion, prizes }. */
export function report(d, mine, his, rnd = Math.random) {
	const L = LEAGUES[d.run.l], day = dayOf(d.run), before = { ...d };
	d.run = { l: d.run.l, res: [...d.run.res, ...playDay(L, day, mine, his, rnd)] };
	d.n++;
	const table = standings(d.run.res), rank = table.findIndex((r) => r.t === 0) + 1, last = day === 4, champion = last && rank === 1, out = { day, won: mine > his, last, rank, champion, table, league: d.run.l, prizes: [], first: false };
	if (champion) {
		d.cups++;
		out.first = d.max < d.run.l + 1;
		d.max = Math.max(d.max, d.run.l + 1);
		if (table[0].l === 0) d.clean = 1;
		out.prizes = prizes(d.run.l + 1, before, d);
	}
	return out;
}
