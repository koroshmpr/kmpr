/** «گشنه‌سواران» — what this player has reached: stars and points per level, the record of the free game, the chosen sky. */
import { LEVELS, SKY, opensAt } from './rules.js';
import { ARMS, ARM_IDS } from './arms.js';

const KEY = 'kmpr_sky_v1';
export function createSave() {
	let d = {};
	try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* a new start */ }
	const st = Array.from({ length: LEVELS }, (_, i) => Math.max(0, Math.min(3, +(d.st || [])[i] || 0)));
	const write = () => { d.st = st; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* only for now */ } };
	const all = /[?&]alle=1/.test(location.search) && /localhost|\.local/.test(location.hostname); // the lab: every level open
	const open = (kind) => { const at = opensAt(kind); return at < 0 || st[at] > 0 || all; };
	const me = {
		st, get data() { return d; }, write,
		can: (n) => n === 0 || st[n - 1] > 0 || all,
		/** The level that is next: the first without a star, else the last. */
		get next() { const i = st.findIndex((s) => !s); return i < 0 ? LEVELS - 1 : i; },
		get stars() { return st.reduce((a, b) => a + b, 0); },
		open, get opened() { return SKY.filter(open); },
		/** The sky of the free game and of a match: what the player picked, else everything that is open; two at least. */
		get sky() { const pick = (d.sky || []).filter((k) => SKY.includes(k) && open(k)); return pick.length > 1 ? pick : me.opened; },
		set sky(list) { d.sky = list; write(); },
		toggle(kind) { const s = new Set(me.sky); if (s.has(kind)) { if (s.size < 3) return false; s.delete(kind); } else s.add(kind); me.sky = SKY.filter((k) => s.has(k)); return true; },
		has: (arm) => ARMS[arm].at < 0 || st[ARMS[arm].at] > 0 || all, get arms() { return ARM_IDS.filter(me.has); },
		/** What they shoot with: the player's choice; a new one is in their hands as soon as it opens. */
		get arm() { return ARMS[d.arm] && me.has(d.arm) ? d.arm : 'sling'; }, set arm(id) { d.arm = id; write(); },
		/** A level is won: returns what became open by it. */
		win(n, stars, score) { const before = me.opened, kept = d.sky && d.sky.length ? d.sky : null; const more = stars > st[n]; if (!st[n]) { const arm = ARM_IDS.find((a) => ARMS[a].at === n); if (arm) d.arm = arm; } if (more) st[n] = stars; (d.sc ||= [])[n] = Math.max(+(d.sc[n] || 0), score); const fresh = me.opened.filter((k) => !before.includes(k)); if (kept) d.sky = [...kept, ...fresh]; write(); return fresh; },
		get best() { return +d.free || 0; },
		free(score) { const more = score > me.best; if (more) { d.free = score; write(); } return more; },
		/** 18 bits, the first thing is the lowest bit. */
		get mask() { return me.sky.reduce((m, k) => m | (1 << SKY.indexOf(k)), 0); },
	};
	return me;
}
export const unmask = (m) => { const l = SKY.filter((_, i) => m & (1 << i)); return l.length > 1 ? l : SKY.slice(0, 3); };
