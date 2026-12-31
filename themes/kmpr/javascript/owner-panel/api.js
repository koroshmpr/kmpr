/**
 * Owner panel — REST client (cookie auth + wp_rest nonce, refreshed transparently when it expires).
 */
export const boot = JSON.parse(document.getElementById('op-boot')?.textContent || '{}');

let nonce = boot.nonce;

let refreshing = null;

/**
 * Fetch a fresh nonce from /panel/nonce. That request also carries the /panel/-scoped trusted-device
 * cookie, so if the WP login cookie was dropped (app killed, 2-day session ended) the server signs the
 * owner back in transparently and the retried call succeeds. Only a real sign-out ends at the login page.
 * Concurrent callers share one in-flight refresh.
 */
function refreshNonce() {
	refreshing ||= (async () => {
		let r;
		try {
			r = await fetch(boot.nonceUrl, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
		} catch {
			throw new Error(navigator.onLine ? 'ارتباط با سرور برقرار نشد.' : 'اینترنت قطع است.');
		}
		let j = null;
		try {
			j = await r.json();
		} catch {
			/* 404 HTML etc. */
		}
		if (!r.ok || !j?.nonce) {
			if (r.status === 401 || r.status === 403 || r.status === 404) {
				location.href = boot.base; // signed out → the panel shows its login screen
				throw new Error('نشست شما منقضی شده است.');
			}
			throw new Error('خطای سرور (' + r.status + ')');
		}
		nonce = j.nonce;
	})().finally(() => {
		refreshing = null;
	});
	return refreshing;
}

/* ---------------- answers kept in memory ----------------
 * A screen opened again shows its last answer at once; index.js then asks the server and redraws if something changed.
 * Text is kept, not objects: screens change what they get. Any write empties the memory. */
const KEEP = 10 * 60000;
const kept = new Map(); // url → { t, text }
const onWay = new Map(); // url → promise of the text
let writes = 0;
let used = null; // urls answered from memory while a screen is being drawn (null = always ask)

const urlOf = (path, query) => {
	let url = boot.rest + path;
	const q = new URLSearchParams();
	for (const [k, v] of Object.entries(query || {})) if (v !== null && v !== undefined && v !== '') q.set(k, v);
	const s = q.toString();
	return s ? url + (url.includes('?') ? '&' : '?') + s : url;
};
if (boot.pre) for (const [path, data] of Object.entries(boot.pre)) kept.set(boot.rest + path, { t: Date.now(), text: JSON.stringify(data) });

/** Draw with what is in memory. Resolves to { value, urls }: urls = answers that were not from just now. */
export async function fromMemory(draw) {
	const mine = (used = new Set());
	try {
		return { value: await draw(), urls: [...mine] };
	} finally {
		if (used === mine) used = null;
	}
}

function ask(url) {
	if (onWay.has(url)) return onWay.get(url);
	const at = writes;
	const p = send(url, {}).then((text) => {
		if (at === writes) kept.set(url, { t: Date.now(), text });
		return text;
	}).finally(() => onWay.get(url) === p && onWay.delete(url));
	onWay.set(url, p);
	return p;
}

/** Ask again; true when an answer is different now. */
export async function changed(urls) {
	const r = await Promise.all(urls.map((u) => {
		const old = kept.get(u)?.text;
		return ask(u).then((text) => text !== old, () => false);
	}));
	return r.includes(true);
}

/** Something happened on the server: every answer in memory is old. */
export function forget() {
	kept.clear();
	onWay.clear();
}

/** Fetch ahead, one after the other: [[path, query], …]. Quiet when it fails. */
export async function warm(list) {
	for (const [path, query] of list) {
		const url = urlOf(path, query);
		if (Date.now() - (kept.get(url)?.t || 0) > 60000) await ask(url).catch(() => null);
	}
}

/**
 * api('games') · api('games/12', { method: 'POST', body: {...} }) · api('x', { form: FormData })
 */
export async function api(path, { method = 'GET', body = null, form = null, query = null } = {}) {
	const url = urlOf(path, query);
	const read = (text) => (text ? JSON.parse(text) : null);
	if (method !== 'GET') {
		const done = () => {
			writes++;
			kept.clear();
			onWay.clear(); // an answer on its way was made before this change
		};
		done();
		return send(url, { method, body, form }).then(read).finally(done);
	}
	const old = used && kept.get(url);
	if (old && Date.now() - old.t < KEEP) {
		if (Date.now() - old.t > 3000) used.add(url);
		return read(old.text);
	}
	return read(await ask(url));
}

/** One request → the text of its answer. */
async function send(url, { method = 'GET', body = null, form = null, retried = false } = {}) {
	const headers = { 'X-WP-Nonce': nonce, Accept: 'application/json' };
	let payload;
	if (form) payload = form;
	else if (body) {
		headers['Content-Type'] = 'application/json';
		payload = JSON.stringify(body);
	}
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), 30000);
	let res;
	try {
		res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin', cache: 'no-store', signal: ctrl.signal });
	} catch (e) {
		throw new Error(navigator.onLine ? 'ارتباط با سرور برقرار نشد.' : 'اینترنت قطع است.');
	} finally {
		clearTimeout(timer);
	}
	const text = await res.text().catch(() => '');
	let data = null;
	try {
		data = text ? JSON.parse(text) : null;
	} catch {
		if (res.ok) throw new Error('جواب سرور خوانده نشد. دوباره امتحان کنید.');
	}
	if (!res.ok) {
		if (!retried && (data?.code === 'rest_cookie_invalid_nonce' || data?.code === 'rest_forbidden' || res.status === 401)) {
			await refreshNonce();
			return send(url, { method, body, form, retried: true });
		}
		const err = new Error(data?.message || 'خطای سرور (' + res.status + ')');
		err.status = res.status;
		err.code = data?.code;
		throw err;
	}
	return text;
}
