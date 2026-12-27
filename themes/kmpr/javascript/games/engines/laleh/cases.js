/**
 * «معماهای خاله ریزبین»: the cases. Pure logic, no DOM. A case = people + witnesses + clues; `solve()` lists every answer that
 * fits, `makeCase()` only returns cases with exactly one. Modes:
 *   plain  every clue is true about the culprit
 *   liar   one witness (nobody says who) lies in everything
 *   mask   the culprit changed one visible thing after the theft; the clues describe the look before
 *   duo    two culprits; the clues say how many of them it is true for
 */
import { fa, pick, shuffle } from '../../lib/util.js';
import { crowd, COATS } from '../cine-people.js';

export const PLACES = { cinema: 'سینما', cafe: 'کافه', stage: 'تئاتر', garage: 'گاراژ' };
const HOURS = [7, 8, 9, 10];
export const TOPICS = { look: 'سر و صورت', wear: 'لباس و وسیله', where: 'کجا و کی' };
export const ROLES = ['constable', 'coach', 'cafe', 'ticket', 'photo', 'flower', 'shoe', 'singer', 'news', 'sweeper'];

/* ---------- atoms: one plain fact about one person ---------- */
const has = (id, n, f) => ({ id, n, v: 'has', f });
export const ATOMS = {
	look: [has('brim', 'کلاه لبه‌دار', (p) => p.hat === 'brim'), has('cap', 'کلاه کپ', (p) => p.hat === 'cap'), has('scarf', 'روسری', (p) => p.hat === 'scarf'), has('glasses', 'عینک', (p) => p.glasses), has('stache', 'سبیل', (p) => p.stache)],
	wear: [...Object.keys(COATS).map((c) => has(c, `پالتوی ${COATS[c][1]}`, (p) => p.coatK === c)), has('flower', 'گل', (p) => p.item === 'flower'), has('umbrella', 'چتر', (p) => p.item === 'umbrella'), has('bag', 'کیف', (p) => p.item === 'bag')],
	where: Object.keys(PLACES).map((k) => ({ id: k, n: PLACES[k], v: 'at', f: (p) => p.place === k })),
};
const TIMES = [7, 8, 9].map((x) => ({ id: `after${x}`, v: 'time', h: x, n: `بعد از ساعت ${fa(x)}`, f: (p) => p.hour > x })).concat([8, 9, 10].map((x) => ({ id: `before${x}`, v: 'time', h: x, n: `قبل از ساعت ${fa(x)}`, f: (p) => p.hour < x })));
const say = (a, yes) => (a.v === 'has' ? `${a.n} ${yes ? 'داشت' : 'نداشت'}` : a.v === 'at' ? `توی ${a.n} ${yes ? 'بود' : 'نبود'}` : `${a.n} دیده شد`);
const many = (a, yes) => (a.v === 'has' ? `${a.n} ${yes ? 'داشتند' : 'نداشتند'}` : `توی ${a.n} ${yes ? 'بودند' : 'نبودند'}`);

/** Every clue of the given kinds in one topic: { q, kind, t, pics: [[atom id, true|false]], f(suspects[]) }. */
function clues(q, kinds, people) {
	const out = [], A = ATOMS[q], on = (k) => kinds.includes(k);
	const add = (kind, t, pics, f) => out.push({ q, kind, t, pics, f, key: pics.map((x) => x[0]).sort().join() });
	for (const a of A) {
		const y = [[a.id, true]], n = [[a.id, false]];
		if (on('is')) add('is', say(a, true), y, ([p]) => a.f(p));
		if (on('not')) add('not', say(a, false), n, ([p]) => !a.f(p));
		if (on('any')) {
			add('any', `دست‌کم یکی‌شان ${say(a, true)}`, y, (g) => g.some(a.f));
			add('none', `هیچ‌کدام ${many(a, false)}`, n, (g) => !g.some(a.f));
			add('both', `هر دو ${many(a, true)}`, y, (g) => g.every(a.f));
			add('one', `فقط یکی‌شان ${say(a, true)}`, y, (g) => g.filter(a.f).length === 1);
		}
		if (on('with') && q === 'wear') add('with', `همان‌جا یک نفر دیگر هم بود که ${say(a, true)}`, y, ([p]) => people.some((o) => o.i !== p.i && o.place === p.place && a.f(o)));
		for (const b of A) {
			if (A.indexOf(b) <= A.indexOf(a)) continue;
			// «یا» may be read as one or both: true for exactly one in the real story, counted as «at least one» by the solver
			if (on('or')) { add('or', a.v === 'has' ? `یا ${a.n} یا ${b.n} داشت` : `یا توی ${a.n} بود یا ${b.n}`, [[a.id, true], [b.id, true]], ([p]) => a.f(p) || b.f(p)); out[out.length - 1].strict = ([p]) => a.f(p) !== b.f(p); }
			if (on('nor')) add('nor', a.v === 'has' ? `نه ${a.n} داشت نه ${b.n}` : `نه توی ${a.n} بود نه ${b.n}`, [[a.id, false], [b.id, false]], ([p]) => !a.f(p) && !b.f(p));
			if (on('mix')) for (const [x, z] of [[true, true], [true, false], [false, true]]) add('mix', `یکی درست، یکی غلط: ${say(a, x)}، ${say(b, z)}`, [[a.id, x], [b.id, z]], ([p]) => (a.f(p) === x) !== (b.f(p) === z));
		}
	}
	if (q === 'where') {
		if (on('is')) TIMES.forEach((a) => add('is', say(a), [[a.id, true]], ([p]) => a.f(p)));
		if (on('than')) people.forEach((o) => { add('than', `زودتر از ${o.name} دیده شد`, [['early', true]], ([p]) => p.hour < o.hour); add('than', `دیرتر از ${o.name} دیده شد`, [['late', true]], ([p]) => p.hour > o.hour); });
	}
	return out;
}

/* ---------- the solver ---------- */
const CHANGES = { hat: ['none', 'brim', 'cap', 'scarf'], glasses: [true, false], stache: [true, false], coatK: Object.keys(COATS), item: ['none', 'flower', 'umbrella', 'bag'] };
const masks = (p) => Object.entries(CHANGES).flatMap(([k, all]) => all.filter((v) => v !== p[k]).map((v) => ({ ...p, [k]: v })));

/** All answers that fit the given clues (default: all of the case): [{ who: [i…], liar? }]. `cleared` = arrested by mistake. */
export function solve(c, known = c.clues, cleared = []) {
	const out = [], P = c.people.filter((p) => !cleared.includes(p.i)), every = (g) => known.every((q) => q.f(g));
	if (c.mode === 'duo') P.forEach((a, i) => P.slice(i + 1).forEach((b) => every([a, b]) && out.push({ who: [a.i, b.i] })));
	else if (c.mode === 'liar') P.forEach((p) => c.witnesses.forEach((_, l) => known.every((q) => q.f([p]) === (q.w !== l)) && out.push({ who: [p.i], liar: l })));
	else if (c.mode === 'mask') P.forEach((p) => masks(p).some((m) => every([m])) && out.push({ who: [p.i] }));
	else P.forEach((p) => every([p]) && out.push({ who: [p.i] }));
	return out;
}

/* ---------- how the cases grow ---------- */
const FIRST = [
	{ size: 6, wit: 3, total: 3, kinds: ['is', 'not'], qs: ['look', 'wear'] },
	{ size: 6, wit: 3, total: 5, kinds: ['is', 'not', 'not'], qs: ['look', 'wear'], news: 'ask' },
	{ size: 8, wit: 3, total: 5, kinds: ['is', 'not', 'or'], qs: ['look', 'wear'], news: 'or' },
	{ size: 8, wit: 4, total: 6, kinds: ['is', 'not', 'or', 'nor'], news: 'where' },
	{ size: 8, wit: 4, total: 6, kinds: ['is', 'not', 'nor'], mode: 'mask' },
	{ size: 8, wit: 4, total: 6, kinds: ['not', 'or', 'nor', 'with', 'than'], news: 'with' },
	{ size: 8, wit: 4, total: 6, kinds: ['is', 'not', 'nor'], mode: 'liar' },
	{ size: 12, wit: 4, total: 7, kinds: ['is', 'not', 'or', 'nor', 'mix'], news: 'mix' },
	{ size: 12, wit: 5, total: 7, kinds: ['is', 'not', 'nor', 'or'], mode: 'liar' },
	{ size: 8, wit: 4, total: 6, kinds: ['any'], mode: 'duo' },
];
/** Rules of case n (0-based). After the tenth: liars every other case, a special one every fifth, a little less time. */
export function plan(n) {
	const c = { mode: 'plain', qs: ['look', 'wear', 'where'], ...(FIRST[n] || { size: 12, wit: 5, total: 7, kinds: ['not', 'or', 'nor', 'with', 'than', 'mix'] }) };
	if (n >= 10) {
		if (n % 5 === 4) { c.mode = n % 10 === 4 ? 'mask' : 'duo'; c.kinds = c.mode === 'duo' ? ['any'] : ['is', 'not', 'or', 'nor']; c.total = 8; }
		else if (n % 2 === 0) { c.mode = 'liar'; c.kinds = ['is', 'not', 'or', 'nor', 'than']; }
	}
	c.special = n % 5 === 4;
	c.time = Math.max(120, 70 + c.total * 10 + (c.mode === 'plain' ? 0 : 30) - Math.max(0, n - 10) * 2);
	if (n < 2) c.time = 100;
	return c;
}

/**
 * One answer is not enough: the player has learned «who fits everything is the culprit», so nobody innocent may fit every
 * clue. The first two liars: every innocent is contradicted by two witnesses at least. The first changed face: the culprit
 * misses fewer clues than anybody else.
 */
export function fair(c) {
	if (c.mode === 'duo' || c.mode === 'plain') return true;
	const miss = (p) => c.clues.filter((q) => !q.f([p])), own = miss(c.people[c.who[0]]).length;
	return c.people.every((p) => {
		if (p.i === c.who[0]) return true;
		const m = miss(p);
		if (c.mode === 'liar' && c.n < 10) return new Set(m.map((q) => q.w)).size > 1;
		return c.n === 4 ? m.length > own : m.length > 0;
	});
}

function story(c) {
	const people = crowd(c.size).map((p, i) => ({ ...p, i, place: pick(Object.keys(PLACES)), hour: pick(HOURS) }));
	const order = shuffle(people.map((p) => p.i)), who = order.slice(0, c.mode === 'duo' ? 2 : 1).sort((a, b) => a - b);
	let was = null;
	if (c.mode === 'mask') {
		const p = people[who[0]], k = pick(['hat', 'glasses', 'coatK', 'item']);
		was = { ...p, [k]: pick(CHANGES[k].filter((v) => v !== p[k] && v !== (p.woman ? 'cap' : 'scarf'))), changed: k };
	}
	return { people, who, was, truth: was ? [was] : who.map((i) => people[i]), liar: c.mode === 'liar' ? Math.floor(Math.random() * c.wit) : -1 };
}

export function makeCase(n) {
	const c = plan(n);
	for (let tries = 0; tries < 9000; tries++) {
		if (tries % 30 === 0) c.s = story(c), c.pool = Object.fromEntries(c.qs.map((q) => [q, clues(q, c.kinds, c.s.people)]));
		const { people, who, was, truth, liar } = c.s, set = [], used = new Set();
		// who can be asked about what: everybody has one topic, some have more
		const slots = [];
		for (let w = 0; w < c.wit; w++) shuffle(c.qs).forEach((q, j) => slots.push({ w, q, j: j + Math.random() * 0.9 }));
		slots.sort((a, b) => a.j - b.j);
		for (const { w, q } of slots.slice(0, c.total)) {
			const lie = w === liar, hard = set.filter((x) => ['or', 'nor', 'mix', 'with', 'than'].includes(x.kind)).length;
			const kind = pick(c.mode === 'duo' ? ['any', 'none', 'both', 'one'] : c.kinds.filter((k) => c.mode !== 'liar' || !hard || ['is', 'not'].includes(k)));
			const fits = c.pool[q].filter((x) => x.kind === kind && !used.has(c.mode === 'liar' ? x.t : x.key) && x.f(truth) !== lie && (lie || !x.strict || x.strict(truth)));
			if (!fits.length) break;
			const x = pick(fits);
			used.add(c.mode === 'liar' ? x.t : x.key);
			// a clue true for everybody or giving the name away at once is no clue
			const all = c.mode === 'duo' ? people.flatMap((a, i) => people.slice(i + 1).map((b) => [a, b])) : people.map((p) => [p]);
			const m = all.filter((g) => x.f(g)).length / all.length;
			if (m > 0.93 || m < (c.mode === 'plain' && n > 1 ? 0.34 : c.mode === 'duo' ? 0.12 : 0.2)) break;
			set.push({ ...x, w });
		}
		if (set.length < c.total) continue;
		if (was && set.every((x) => x.f([people[who[0]]]))) continue; // the changed thing must be noticed
		const made = { n, mode: c.mode, people, who, was, liar, time: c.time, special: c.special, news: c.news, tags: c.qs.includes('where'), witnesses: shuffle(ROLES).slice(0, c.wit), clues: set.sort((a, b) => a.w - b.w) };
		if (solve(made).length !== 1 || !fair(made)) continue;
		// a good choice of questions pays: one of them can be saved (after the first case, where everybody is heard)
		if (n && c.mode === 'plain' && tries < 6000 && !set.some((x) => solve(made, set.filter((y) => y !== x)).length === 1)) continue;
		return made;
	}
	return null;
}
