/**
 * Cards of the hub: words stay inside (also the longest names), and a tapped game says at once that it is on its way (lib/going.js).
 * NODE_PATH=../../korosh-qc/node_modules node cards.test.js [w320|p360|p390|t768|d1280] …
 */
const T = require('./_lib'), { sleep } = T;
const SIZES = { w320: [320, 640, true], p360: [360, 740, true], p390: [390, 844, true], t768: [768, 1024, true], d1280: [1280, 800, false] };
const R = T.reporter('cards'), want = process.argv.slice(2).filter((x) => SIZES[x]);
(async () => {
	const b = await T.launch();
	await Promise.all((want.length ? want : ['w320', 'p360', 'p390', 'd1280']).map(async (name) => {
		const [w, h, touch] = SIZES[name], page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await page.evaluateOnNewDocument((odd) => {
			localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
			localStorage.setItem('kmpr_secrets', JSON.stringify(['guard', 'dream', 'origin', 'versus', 'maestro', 'dance'].slice(odd))); // one less: the lucky machine has a single cell on phones
			localStorage.setItem('kmpr_secrets_sent', '["guard","dream","origin","versus","maestro","dance"]');
		}, name === 'p390' || name === 'w320' ? 1 : 0);
		await page.setBypassServiceWorker(true);
		await page.setRequestInterception(true);
		let held = false; // true = the next page does not come (204: the browser stays here), to look at the loader
		page.on('request', (r) => held && r.isNavigationRequest() ? r.respond({ status: 204 }) : held && /\/games\/[a-z0-9-]+\/$/.test(r.url()) ? r.abort() : (/\/secrets?\b|presence/.test(r.url()) && r.method() === 'POST' ? r.abort() : r.continue()));
		await page.goto(`${T.BASE}/games/`, { waitUntil: 'load', timeout: 90000 });
		await page.waitForSelector('[data-secret-box="dance"]', { timeout: 20000 });
		await sleep(900);
		const out = () => page.evaluate(() => {
			const bad = [], box = (e) => e.getBoundingClientRect();
			const inside = (sel, words) => document.querySelectorAll(sel).forEach((c) => {
				const r = box(c);
				if (!r.width) return;
				c.querySelectorAll(words).forEach((t) => {
					const g = document.createRange();
					g.selectNodeContents(t);
					const q = g.getBoundingClientRect();
					if (q.height && (q.top < r.top - 1 || q.bottom > r.bottom + 1 || q.left < r.left - 1 || q.right > r.right + 1)) bad.push(`${sel}: ${t.textContent.slice(0, 24)} [${[q.top - r.top, r.bottom - q.bottom, q.left - r.left, r.right - q.right].map(Math.round)}]`);
				});
			});
			inside('.kc-mach', 'b, small');
			inside('.kc-td', 'b, small, .kc-td__p');
			inside('.kc-bibo__c', 'small');
			inside('.kc-pick', 'b');
			if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('sideways scroll');
			return bad;
		});
		let x = await out();
		R.ok(!x.length, `${name}: words inside their cards`, x.join(' · '));
		const pic = async (sel, label) => { const e = await page.$(sel); await e.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(500); await page.screenshot({ path: `${T.OUT}/cards-${name}-${label}.png` }); };
		await pic('.kc-wall__end', 'machine');
		await pic('.kc-bibo', 'secret');
		const lists = await page.evaluate(() => [document.querySelectorAll('.kc-wall [data-secret], .kc-wall .kc-secret__art').length, document.querySelectorAll('.kc-bibo [data-secret-box]').length, document.querySelectorAll('.kc-wall__item:not([hidden])').length, document.querySelector('[data-gc-all-count]')?.textContent]);
		R.ok(lists[0] === 0 && lists[1] === (name === 'p390' || name === 'w320' ? 5 : 6), `${name}: Bibo's games only in their own row`, JSON.stringify(lists));
		await page.evaluate(() => {
			const n = [...document.querySelectorAll('.kc-wall .sr-only')].map((e) => e.textContent.split('،')[0]).sort((a, c) => c.length - a.length)[0];
			document.querySelector('.kc-mach b').textContent = n;
			document.querySelector('.kc-mach small').textContent = 'این یکی مال تو؛ برویم!';
			document.querySelectorAll('.kc-td b').forEach((e) => (e.textContent = n));
		});
		x = await out();
		R.ok(!x.length, `${name}: also with the longest name`, x.join(' · '));
		// a tap: at once on the card, and it stays there (the page is held back here to look at it)
		held = true;
		await page.evaluate(() => document.querySelectorAll('script[type="speculationrules"]').forEach((x) => x.remove())); // a page made ready in advance would come in spite of that
		const card = '.kc-wall__item:nth-child(9) a';
		await page.$eval(card, (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
		await sleep(400);
		const now = await page.evaluate((s) => { document.querySelector(s).click(); return !!document.querySelector(s + ' .gk-go'); }, card);
		await sleep(600);
		const see = await page.evaluate((s) => { const g = document.querySelector(s + ' .gk-go'), t = g && g.querySelector('.gk-go__t'); return g && { o: getComputedStyle(g).opacity, w: Math.round(g.getBoundingClientRect().width), t: t.scrollWidth <= t.clientWidth + 1, page: !!document.querySelector('.kl-page') }; }, card);
		await page.screenshot({ path: `${T.OUT}/cards-${name}-going.png` });
		R.ok(now && see && see.o === '1' && see.w > 90 && see.t && !see.page, `${name}: the card says «می‌رویم به بازی…» in the same moment`, JSON.stringify(see));
		await page.evaluate(() => { scrollTo(0, 0); (document.querySelector('.kc-feat__slide.is-active .kc-btn--p') || document.querySelector('.is-active .kc-btn--p')).click(); });
		await sleep(400);
		const s = await page.$eval('.kc-btn .gk-go', (g) => g.querySelector('.gk-go__t').getBoundingClientRect().width).catch(() => -1);
		await page.screenshot({ path: `${T.OUT}/cards-${name}-button.png` });
		R.ok(s >= 0 && s < 3, `${name}: a small button shows only the blocks`, String(s));
		R.ok((await page.$$('.gk-bar')).length === 1, `${name}: the line at the top runs`);
		// the modal «بازی‌ها»: on the tapped card, and the line inside the modal
		await page.evaluate(() => { window.dispatchEvent(new Event('pageshow')); document.getElementById('gh-switcher').showModal(); });
		await sleep(600);
		const at = await page.evaluate(() => { const r = document.querySelectorAll('.gsw__card:not(.is-current)')[4].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
		if (touch) await page.touchscreen.tap(...at);
		else await page.mouse.click(...at);
		await sleep(450);
		const m = await page.evaluate(() => { const g = document.querySelector('.gsw__card .gk-go'), l = document.querySelector('#gh-switcher > .gk-bar'), t = g && g.querySelector('.gk-go__t'); if (!g || !l) return null; const r = l.getBoundingClientRect(); return { top: Math.round(Math.min(r.top, Math.abs(r.top - document.getElementById('gh-switcher').getBoundingClientRect().top))), w: Math.round(r.width), win: document.documentElement.clientWidth, t: t.getBoundingClientRect().width > 40 && t.scrollWidth <= t.clientWidth + 1 }; });
		await page.screenshot({ path: `${T.OUT}/cards-${name}-modal.png` });
		R.ok(m && m.t && m.top < 5 && m.w >= m.win - 20, `${name}: the same in the modal of all games`, JSON.stringify(m));
		await page.evaluate(() => { window.dispatchEvent(new Event('pageshow')); document.getElementById('gh-switcher').close(); });
		// now for real: the machine leaves by itself and says it; coming back finds nothing on the cards
		held = false;
		await page.evaluate(() => { new MutationObserver(() => document.querySelector('.kc-mach .gk-go') && sessionStorage.setItem('said', '1')).observe(document.querySelector('.kc-mach'), { childList: true, subtree: true }); });
		const wait = page.waitForNavigation({ timeout: 30000 }).catch(() => null);
		await page.evaluate(() => document.querySelector('.kc-mach').click());
		await wait;
		R.ok(/\/games\/[^/]+\/$/.test(page.url()) && (await page.evaluate(() => sessionStorage.getItem('said'))) === '1', `${name}: the lucky machine says it too, and the game opens`, page.url().split('/').slice(-2)[0]);
		await page.goBack({ waitUntil: 'load' });
		await sleep(600);
		R.ok(!(await page.$('.gk-go')), `${name}: nothing left on the cards after coming back`);
		R.ok(!errors.length, `${name}: no script errors`, errors.join());
	}));
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
