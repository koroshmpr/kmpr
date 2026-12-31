/**
 * Requests this device knows, so its owner needs no code the next time: [{code, key, title}], newest first.
 */
const KEY = 'kmpr_requests_v1';
const OK = (r) => r && /^[A-Z]{2}-\d{6}-[A-Z0-9]{4}$/.test(r.code) && /^[0-9a-f]{32}$/.test(r.key);

export function savedRequests() {
	try {
		const list = JSON.parse(localStorage.getItem(KEY) || '[]');
		return Array.isArray(list) ? list.filter(OK) : [];
	} catch (e) {
		return [];
	}
}

const write = (list) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
	} catch (e) {
		/* storage unavailable: the code and the link still work */
	}
};

export function saveRequest(code, key, title = 'درخواست') {
	const r = { code, key, title: String(title).slice(0, 80) };
	if (OK(r)) write([r, ...savedRequests().filter((x) => x.code !== code)]);
}

/** From the private link the server gave: …/track/#CODE.key */
export function saveTrackLink(url, title) {
	const [code, key] = String(url || '').split('#')[1]?.split('.') || [];
	if (key) saveRequest(code, key, title);
}

export const forgetRequest = (code) => write(savedRequests().filter((x) => x.code !== code));
