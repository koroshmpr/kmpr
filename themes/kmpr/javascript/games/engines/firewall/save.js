/** «فایروال» — what this player has reached (stars and points per stage, the record of the endless night) and what they chose: sight and clothes. */
import { STAGES } from './rules.js';

const KEY = 'kmpr_firewall_v1', N = STAGES.length;
/** Shapes of the sight and clothes: what opens them. Colour and size are open for everybody from the start, because not everybody sees every colour. */
export const SHAPES = [{ name: 'دایره' }, { name: 'به‌علاوه', how: 'یک مرحله با دقت ۹۰٪', got: (r) => r.acc >= 0.9 }, { name: 'لوزی', how: '۱۰ جاخالی در یک مرحله', got: (r) => r.dodged >= 10 }, { name: 'نقطه', how: 'یک مرحله بدون تیر خوردن', got: (r) => !r.hurts }];
export const WEAR = { hoodie: { name: 'هودی شب' }, coat: { name: 'پالتوی کارآگاه', how: 'با تمام کردن شهر باز می‌شود' } };
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(+v) || 0));
export function createSave() {
	let d = {};
	try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* a new start */ }
	const st = Array.from({ length: N }, (_, i) => int((d.st || [])[i], 7)), sc = Array.from({ length: N }, (_, i) => int((d.sc || [])[i], 1e6)), lost = Array.from({ length: N }, (_, i) => int((d.lost || [])[i], 99)), count = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
	const all = /[?&]alle=1/.test(location.search) && /localhost|\.local/.test(location.hostname); // the lab: every stage open
	const write = () => { Object.assign(d, { st, sc, lost }); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* only for now */ } };
	const me = {
		st, sc, write, count,
		can: (n) => n === 0 || (st[n - 1] & 1) > 0 || all,
		/** The first stage that is not won yet, else the last. */
		get next() { const i = st.findIndex((m) => !(m & 1)); return i < 0 ? N - 1 : i; },
		get stars() { return st.reduce((a, m) => a + count(m), 0); }, get done() { return (st[N - 1] & 1) > 0; }, get fresh() { return !st[0] && !lost[0]; },
		/** A stage is won: r = { goals: [bool × 3], score, acc, dodged, hurts } → what became open by it. */
		win(n, r) {
			const had = me.done, news = []; st[n] |= r.goals.reduce((m, g, i) => m | (g ? 1 << i : 0), 0); const more = r.score > sc[n]; sc[n] = Math.max(sc[n], r.score); lost[n] = 0;
			SHAPES.forEach((s, i) => { if (s.got && !me.shape(i) && s.got(r)) { d.shapes = (d.shapes || 0) | (1 << i); news.push({ kind: 'shape', i, name: `نشانهٔ «${s.name}»` }); } });
			if (!had && me.done) news.push({ kind: 'wear', name: WEAR.coat.name });
			write(); return { news, more };
		},
		lose(n) { lost[n]++; write(); },
		/** Whoever loses a stage gets a little more time before a shot, more after every loss. */
		ease: (n) => 1 + Math.min(5, lost[n]) * 0.13,
		shape: (i) => i === 0 || ((d.shapes || 0) & (1 << i)) > 0 || all, has: (w) => w === 'hoodie' || me.done || all,
		get mine() { return { colour: int(d.colour, 5), size: d.size === undefined ? 1 : int(d.size, 2), shape: me.shape(int(d.shape, 3)) ? int(d.shape, 3) : 0, wear: WEAR[d.wear] && me.has(d.wear) ? d.wear : 'hoodie' }; },
		choose(k, v) { d[k] = v; write(); },
		get best() { return int(d.free, 1e7); }, free(score, wave) { const more = score > me.best; if (more) d.free = score; d.wave = Math.max(int(d.wave, 999), wave); write(); return more; }, get wave() { return int(d.wave, 999); },
		/** Short advice is given once. → true the first time */
		tip(k) { const t = (d.tips ||= {}); if (t[k]) return false; t[k] = 1; write(); return true; },
	};
	return me;
}
