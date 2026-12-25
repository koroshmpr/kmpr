/** Unfinished games of this device (localStorage `kmpr_snap_<engine>`): written by shell.js, listed in the profile. */
const SNAP = 'kmpr_snap_';
const ttlMs = (online) => {
	if (online) return 30 * 60 * 1000;
	const h = Number((window.kmprGames || {}).snapTtl ?? 12);
	return h > 0 ? h * 3600 * 1000 : Infinity;
};
export const snapRead = (engine) => {
	try {
		const s = JSON.parse(localStorage.getItem(SNAP + engine) || 'null');
		if (!s || !s.t) return null;
		if (Date.now() - s.t > ttlMs(s.mode && s.mode.type === 'online')) {
			localStorage.removeItem(SNAP + engine);
			return null;
		}
		return s;
	} catch (e) {
		return null;
	}
};
export const snapWrite = (engine, s) => {
	try {
		if (s) localStorage.setItem(SNAP + engine, JSON.stringify(s));
		else localStorage.removeItem(SNAP + engine);
	} catch (e) {
		/* quota / private mode — resume is best-effort */
	}
};
/** Runs that can really go on (saved state, or an online room to go back to), newest first. Drops the expired ones. */
export const unfinished = () => {
	try {
		return Object.keys(localStorage)
			.filter((k) => k.startsWith(SNAP))
			.map((k) => ({ engine: k.slice(SNAP.length), snap: snapRead(k.slice(SNAP.length)) }))
			.filter(({ snap: s }) => s && (s.data || (s.mode && s.mode.type === 'online')))
			.map(({ engine, snap: s }) => ({ engine, t: s.t, online: !!(s.mode && s.mode.type === 'online') }))
			.sort((a, b) => b.t - a.t);
	} catch (e) {
		return [];
	}
};
