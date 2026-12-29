/**
 * From the card of a secret game into the game and back: at no moment is the page behind gone while nothing covers it.
 * NODE_PATH=../../korosh-qc/node_modules node gapo-enter.test.js [p390|d1280]
 */
const { launch, BASE, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
(async () => {
	const b = await launch(), p = await b.newPage(), errs = []; let bad = 0;
	const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : JSON.stringify(x)); };
	p.on('pageerror', (e) => errs.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
	await p.setRequestInterception(true);
	p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
	await p.evaluateOnNewDocument(() => {
		const a = JSON.stringify(['guard', 'dream', 'origin', 'versus', 'maestro', 'dance']);
		Object.assign(localStorage, { kmpr_secrets: a, kmpr_secrets_sent: a, kmpr_arcade_v1: JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d5', nickname: 'QC', games: {}, avatar: { style: 'bot', hue: 200 } }) });
	});
	await p.goto(BASE + '/games/', { waitUntil: 'load', timeout: 90000 });
	await p.waitForSelector('[data-secret-box="guard"]', { timeout: 30000 });
	await sleep(1500);
	ok(!(await p.$('.kc-wall .kc-secret__art')), 'the list of all games has none of his games');
	for (const id of ['guard', 'dream', 'origin', 'versus', 'maestro', 'dance']) {
		const r = await p.evaluate(async (id) => {
			const card = document.querySelector(`[data-secret-box="${id}"]`), W = () => document.querySelector('dialog:is(.gg, .go)[open]'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
			card.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
			await wait(300);
			const holes = [], hidden = () => getComputedStyle(document.querySelector('.kc')).visibility === 'hidden', at = scrollY;
			let run = true;
			(function look() { if (hidden() && !document.querySelector('.kc-cur') && !(W() && getComputedStyle(W()).opacity === '1')) holes.push(Math.round(performance.now())); if (run) requestAnimationFrame(look); })();
			card.click();
			const up = !!document.querySelector('.kc-cur'), early = hidden();
			for (let i = 0; i < 300 && !W(); i++) await wait(50);
			const came = !!W(), cover = !!document.querySelector('.kc-cur');
			await wait(1500);
			const left = document.querySelectorAll('.kc-cur').length;
			W()?.querySelector('.gg-x, [data-x]').click();
			for (let i = 0; i < 60 && W(); i++) await wait(50);
			await wait(200);
			run = false;
			return { up, early, came, cover, left, holes: holes.length, gone: !W(), back: !hidden(), same: Math.abs(scrollY - at) < 2 };
		}, id);
		ok(r.up && !r.early && r.came && r.cover && !r.left && !r.holes && r.gone && r.back && r.same, `${id}: out of the card, no hole, softly back to the same place`, r);
	}
	ok(!errs.length, 'no script errors', errs);
	console.log(n, bad ? `${bad} FAILED` : 'all pass');
	await b.close();
	process.exit(bad ? 1 : 0);
})();
