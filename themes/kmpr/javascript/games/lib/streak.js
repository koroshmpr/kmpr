/**
 * Days with a finished game on this device (own key: store.recent keeps only 12 entries).
 * → { day(t) = its key, has = Set of days, today, n = days in a row; the row stays alive until the end of today }
 */
import { store } from './store.js';

const K = 'kmpr_gc_days';
const day = (t) => new Date(t).toLocaleDateString('en-CA');

export function playDays() {
	let days = [];
	try {
		days = JSON.parse(localStorage.getItem(K) || '[]');
	} catch (e) {
		days = [];
	}
	const p = store.player;
	(p.recent || []).forEach((r) => r.t && days.push(day(r.t)));
	Object.values(p.games || {}).forEach((g) => g && g.at && days.push(day(g.at)));
	days = [...new Set(days)].sort().slice(-60);
	try {
		localStorage.setItem(K, JSON.stringify(days));
	} catch (e) {
		/* private mode */
	}
	const has = new Set(days);
	const today = day(Date.now());
	const cur = new Date();
	let n = 0;
	if (!has.has(today)) cur.setDate(cur.getDate() - 1);
	while (has.has(day(cur))) {
		n++;
		cur.setDate(cur.getDate() - 1);
	}
	return { day, has, today, n };
}
