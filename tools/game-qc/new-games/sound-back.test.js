/**
 * Sound after the phone was locked or another app was in front. A pretended iOS: while «locked» every AudioContext says
 * «interrupted» and resume() works only inside a touch; «frozen» = says running, the clock stands, only suspend + resume in a touch helps.
 * NODE_PATH=../../korosh-qc/node_modules node sound-back.test.js hub|game <interrupted|frozen|kind>   (after a build)
 */
const T = require('./_lib');
const { sleep, BASE } = T;
const [part = 'hub', how = 'interrupted'] = process.argv.slice(2);
const R = T.reporter(`sound back ${part} ${how}`);
const ios = () => {
	const Real = window.AudioContext;
	const Q = (window.__q = { all: [], how: 'interrupted', touch: false, hidden: false });
	const set = () => { Q.touch = true; setTimeout(() => (Q.touch = false), 0); };
	['touchend', 'pointerup', 'click', 'keydown'].forEach((t) => window.addEventListener(t, set, true));
	window.AudioContext = class extends Real {
		constructor(...a) { super(...a); this.stuck = ''; this.reset = false; Q.all.push(this); }
		get state() { return this.stuck === 'interrupted' ? 'interrupted' : super.state; }
		get currentTime() { return this.stuck ? this.at : super.currentTime; }
		suspend() { if (this.stuck === 'frozen' && Q.touch) this.reset = true; return this.stuck ? Promise.resolve() : super.suspend(); }
		resume() {
			if (this.stuck === 'interrupted' && Q.how !== 'kind' && !Q.touch) return new Promise(() => {}); // waits for ever
			if (this.stuck === 'frozen' && !(this.reset && Q.touch)) return Promise.resolve();
			const was = this.stuck;
			this.stuck = '';
			return super.resume().then(() => { was && this.dispatchEvent(new Event('statechange')); });
		}
	};
	Object.defineProperty(document, 'hidden', { get: () => Q.hidden });
	Object.defineProperty(document, 'visibilityState', { get: () => (Q.hidden ? 'hidden' : 'visible') });
	Q.lock = (how) => {
		Q.how = how; Q.hidden = true;
		document.dispatchEvent(new Event('visibilitychange'));
		Q.all.forEach((c) => { if (c.state === 'running') { c.at = c.currentTime; c.stuck = how === 'frozen' ? 'frozen' : 'interrupted'; c.reset = false; c.dispatchEvent(new Event('statechange')); } });
	};
	Q.open = () => { Q.hidden = false; document.dispatchEvent(new Event('visibilitychange')); };
};
const look = (p) => p.evaluate(async () => { const c = window.__q.all, t = c.map((x) => x.currentTime); await new Promise((r) => setTimeout(r, 250)); return { state: c.map((x) => x.state), moves: c.map((x, i) => x.currentTime > t[i]), music: !!document.querySelector('.is-music') }; });

(async () => {
	const b = await T.launch(), p = await b.newPage(), errors = [];
	p.on('pageerror', (e) => errors.push(e.message));
	await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
	await p.evaluateOnNewDocument(ios);
	await p.evaluateOnNewDocument(() => localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: true, games: {}, avatar: { style: 'bot', hue: 200 } })));
	await p.goto(`${BASE}/games/${part === 'hub' ? '' : 'pasur/'}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await sleep(1500);
	await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	const tap = () => p.touchscreen.tap(12, 420);
	if (part === 'hub') {
		await p.evaluate(() => [...document.querySelectorAll('[data-kc-music]')].find((e) => e.getClientRects().length).scrollIntoView({ block: 'center' }));
		await sleep(400);
		const at = await p.evaluate(() => { const r = [...document.querySelectorAll('[data-kc-music]')].find((e) => e.getClientRects().length).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
		await p.touchscreen.tap(...at);
		await sleep(900);
	} else {
		const go = async (q) => { await p.waitForSelector(q, { visible: true, timeout: 10000 }); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), q); await sleep(200); await p.tap(q); await sleep(500); };
		for (const q of ['[data-act="play"]', '[data-mx-variant="two"]', '[data-mx-card="ai"]', '[data-mx-level="easy"]', '[data-mx="ai"]']) await go(q);
		await sleep(3500);
	}
	const a = await look(p);
	R.ok(a.moves.some(Boolean) && (part !== 'hub' || a.music), 'it sounds before', JSON.stringify(a));
	await p.evaluate((h) => window.__q.lock(h), how);
	await sleep(1500);
	await p.evaluate(() => window.__q.open());
	await sleep(1900);
	const c = await look(p);
	if (how === 'kind') R.ok(c.moves.some(Boolean) && (part !== 'hub' || c.music), 'it goes on by itself', JSON.stringify(c));
	else {
		R.ok(!c.moves.some(Boolean), 'the phone keeps it silent until a touch', JSON.stringify(c));
		await tap();
		await sleep(1200);
		const d = await look(p);
		R.ok(d.moves.some(Boolean) && (part !== 'hub' || d.music), 'the first touch brings it back', JSON.stringify(d));
	}
	if (part === 'hub') {
		// music turned off by hand stays off
		await p.evaluate(() => [...document.querySelectorAll('[data-kc-music]')].find((e) => e.getClientRects().length).click());
		await sleep(700);
		await p.evaluate((h) => { window.__q.lock(h); window.__q.open(); }, how);
		await tap();
		await sleep(1500);
		const e = await look(p);
		R.ok(!e.music, 'music that was turned off stays off', JSON.stringify(e));
	}
	R.ok(!errors.length, 'no script errors', errors.join(' | '));
	R.done();
	b.process().kill('SIGKILL');
	process.exit(process.exitCode || 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
