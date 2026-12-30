/** REST client for kmpr/v1/games (URL + nonce localized by WordPress as window.kmprGames). */
const cfg = () => window.kmprGames || {};

async function req(path, { method = 'GET', body, query } = {}) {
	const base = (cfg().rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '');
	const url = new URL(base + path, window.location.origin);
	if (query) Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v));
	const headers = { Accept: 'application/json' };
	if (body) headers['Content-Type'] = 'application/json';
	if (cfg().nonce) headers['X-WP-Nonce'] = cfg().nonce;
	const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
	let data = null;
	try {
		data = await res.json();
	} catch (e) {
		data = { ok: false, message: 'پاسخ نامعتبر از سرور' };
	}
	if (!res.ok && data) data.ok = false;
	return data || { ok: false };
}

/** The shell and the hub both ask for the player when a page opens: one request answers both. */
const asking = new Map();
function player(player_id) {
	let p = asking.get(player_id);
	if (!p) {
		p = req('/player', { query: { player_id } });
		asking.set(player_id, p);
		const done = () => asking.delete(player_id);
		p.then(done, done);
	}
	return p;
}

export const api = {
	/** Run token; also counts a play for the player (extra: { player_id, nickname, online }). */
	start: (game, extra = {}) => req('/start', { method: 'POST', body: { game, ...extra } }),
	submit: (payload) => req('/score', { method: 'POST', body: payload }),
	/** A secret game was found / started / finished (inc/games-secrets.php). */
	secret: (body) => req('/secret', { method: 'POST', body }),
	leaderboard: (game, period = 'all') => req('/leaderboard', { query: { game, period } }),
	player,
	get userName() {
		return cfg().userName || '';
	},
};

/* ---------- profiles & rooms ---------- */
async function roomReq(path, { method = 'GET', body, query, token, wait } = {}) {
	const base = (cfg().rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '');
	const url = new URL(base + path, window.location.origin);
	if (query) Object.entries(query).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, v));
	if (method === 'GET' && token && window.kmprFriends?.asks?.(path.slice(-6))) url.searchParams.set('inv', '1'); // how my invitations into this room stand
	if (method === 'GET' && token && window.kmprAsk?.asks(path.slice(-6))) url.searchParams.set('ask', '1'); // … and my «درخواست بازی» (lib/ask.js)
	const headers = { Accept: 'application/json' };
	if (body) headers['Content-Type'] = 'application/json';
	if (cfg().nonce) headers['X-WP-Nonce'] = cfg().nonce;
	if (token) headers['X-Room-Token'] = token;
	const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store', signal: wait && AbortSignal.timeout ? AbortSignal.timeout(wait) : undefined });
	let data = null;
	try {
		data = await res.json();
	} catch (e) {
		data = { ok: false, message: 'پاسخ نامعتبر از سرور' };
	}
	if (!res.ok && data) data.ok = false;
	if (data && data.inv) window.dispatchEvent(new CustomEvent('kmpr:invite-state', { detail: { code: data.code || path.slice(-6), list: data.inv } }));
	if (data && data.ask) window.dispatchEvent(new CustomEvent('kmpr:ask-state', { detail: { code: data.code || path.slice(-6), ask: data.ask } }));
	return data || { ok: false };
}

export const online = {
	profile: (body) => roomReq('/profile', { method: 'POST', body }),
	presence: (body) => roomReq('/presence', { method: 'POST', body }),
	bye: (body) => navigator.sendBeacon && navigator.sendBeacon((cfg().rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '') + '/presence', new Blob([JSON.stringify(body)], { type: 'application/json' })),
	/** Everything of «پروفایل من» in one answer (inc/games-me.php). */
	me: (player_id) => roomReq('/me', { method: 'POST', body: { player_id } }),
	/** My place on one board (inc/games-ranks.php). */
	myPlace: (body) => roomReq('/ranks/me', { method: 'POST', body }),
	lobby: (game) => roomReq('/rooms/lobby', { query: { game } }),
	/** «درخواست بازی» (inc/games-asks.php, lib/ask.js). */
	ask: (body) => roomReq('/ask', { method: 'POST', body }),
	askAnswer: (body) => roomReq('/ask/answer', { method: 'POST', body }),
	askOpen: (code, token) => roomReq('/ask/open', { method: 'POST', body: { code }, token }),
	chat: (after) => roomReq('/chat', { query: { after } }),
	chatSend: (body) => roomReq('/chat', { method: 'POST', body }),
	chatReport: (body) => roomReq('/chat/report', { method: 'POST', body }),
	chatAdmin: (body) => roomReq('/chat/admin', { method: 'POST', body }),
	/** The same calls for rooms with their own routes, e.g. roomsAt('/hokm4') (inc/games-hokm-table.php). */
	roomsAt: (at) => ({
		create: (body) => roomReq(at, { method: 'POST', body }),
		quick: (body) => roomReq(`${at}/quick`, { method: 'POST', body }),
		join: (code, body) => roomReq(`${at}/${code}/join`, { method: 'POST', body }),
		state: (code, token, v) => roomReq(`${at}/${code}`, { token, query: { v }, wait: 9000 }),
		move: (code, token, v, move, wait) => roomReq(`${at}/${code}/move`, { method: 'POST', token, body: { v, move }, wait }),
		react: (code, token, r) => roomReq(`${at}/${code}/react`, { method: 'POST', token, body: { r } }),
		leave: (code, token) => roomReq(`${at}/${code}/leave`, { method: 'POST', token, body: {} }),
	}),
	create: (body) => roomReq('/rooms', { method: 'POST', body }),
	quick: (body) => roomReq('/rooms/quick', { method: 'POST', body }),
	join: (code, body) => roomReq(`/rooms/${code}/join`, { method: 'POST', body }),
	state: (code, token, v) => roomReq(`/rooms/${code}`, { token, query: { v }, wait: 9000 }), // a look that hangs must not hold up the next one
	move: (code, token, v, move, wait) => roomReq(`/rooms/${code}/move`, { method: 'POST', token, body: { v, move }, wait }),
	react: (code, token, r) => roomReq(`/rooms/${code}/react`, { method: 'POST', token, body: { r } }),
	rematch: (code, token) => roomReq(`/rooms/${code}/rematch`, { method: 'POST', token, body: {} }),
	leave: (code, token) => roomReq(`/rooms/${code}/leave`, { method: 'POST', token, body: {} }),
	/** «ایرهاکی»: my newest packet up, those of the others down (engines/air-hockey/wire.js). */
	wire: (code, token, body) => roomReq(`/air-hockey/${code}/wire`, { method: 'POST', token, body, wait: 5000 }),
};
