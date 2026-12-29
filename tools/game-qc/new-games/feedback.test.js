/**
 * Stars, criticism / suggestions (game page, pause, end screen) and «بازی بعدی را تو بگو» (hub), on phone + desktop.
 *   node tools/game-qc/new-games/feedback.test.js [--base=http://localhost:10039] [--sizes=360,390,768,1440]
 * Writes real rows on the tested site (nickname «QC فیدبک»): local only.
 */
const path = require('path');
const fs = require('fs');
const pp = require('puppeteer-core');
const BASE = (process.argv.find((a) => a.startsWith('--base=')) || '--base=http://localhost:10039').slice(7);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { 360: [360, 740, 1], 390: [390, 844, 1], 768: [768, 1024, 1], 1440: [1440, 900, 0] };
const only = (process.argv.find((a) => a.startsWith('--sizes=')) || `--sizes=${Object.keys(SIZES)}`).slice(8).split(',');
let bad = 0;
const ok = (c, m) => {
	if (!c) bad++;
	console.log(c ? '  ok  ' : '  FAIL', m);
};

(async () => {
	const browser = await pp.launch({ executablePath: CHROME, headless: 'new', args: ['--disable-features=Prerender2'] });
	for (const [name, [width, height, touch]] of Object.entries(SIZES).filter(([k]) => only.includes(k))) {
		console.log(name);
		const run = Date.now() % 1e6; // the server drops an identical message sent twice
		const ctx = await browser.createBrowserContext();
		const page = await ctx.newPage();
		await page.setViewport({ width, height, isMobile: !!touch, hasTouch: !!touch, deviceScaleFactor: touch ? 2 : 1 });
		const errs = [];
		page.on('pageerror', (e) => errs.push(e.message));
		await page.evaluateOnNewDocument(() => {
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: crypto.randomUUID(), nickname: 'QC فیدبک', hash: '', sound: false, games: {} }));
		});
		const shot = (n) => page.screenshot({ path: path.join(OUT, `feedback-${name}-${n}.png`) });
		const text = (s) => page.$eval(s, (e) => e.textContent.trim());
		const click = (s) => page.$eval(s, (e) => e.click());
		const small = (root) => page.$$eval(`${root} :is(button, a, textarea, input:not([type=radio]):not(.game-hp), label:has([type=radio]))`, (l) => l.filter((e) => e.offsetWidth && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => e.outerHTML.slice(0, 60)));
		const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

		// ---- game page
		await page.goto(`${BASE}/games/piano/`, { waitUntil: 'networkidle2' });
		await page.$eval('#feedback', (e) => e.scrollIntoView({ block: 'center' }));
		await sleep(400);
		await shot('card');
		ok((await wide()) <= 0, 'no horizontal scroll');
		ok(!(await small('#feedback')).length, 'touch targets ≥ 44 ' + (await small('#feedback')));
		ok((await page.$$eval('#feedback [data-star] small', (l) => l.map((x) => x.textContent).join('|'))) === '۱ بد|۲|۳|۴|۵ عالی', 'a number under every star');
		await click('#feedback [data-star="4"]');
		await page.waitForFunction(() => /ثبت شد/.test(document.querySelector('[data-rate-say]').textContent), { timeout: 8000 }).catch(() => {});
		ok((await page.$$('#feedback .is-on')).length === 4, '4 stars saved: ' + (await text('[data-rate-say]')));
		await click('#feedback [data-star="2"]');
		await page.waitForFunction(() => /۲ از ۵ ثبت شد.*چه چیزی بهترش/.test(document.querySelector('[data-rate-say]').textContent), { timeout: 8000 }).catch(() => {});
		ok((await page.$$('#feedback .is-on')).length === 2 && (await page.$eval('#feedback [value=crit]', (e) => e.checked)), 'vote changed to 2, criticism preselected');
		await click('#feedback [type=submit]');
		ok(/بنویس/.test(await text('#feedback [data-say]')), 'empty message refused');
		await page.setOfflineMode(true);
		await page.type('#feedback textarea', `پیام آزمایشی ${name}-${run} <b>x</b> & "q"`);
		await click('#feedback [type=submit]');
		await sleep(500);
		ok(/اینترنت/.test(await text('#feedback [data-say]')) && (await page.$eval('#feedback textarea', (e) => e.value.length > 5)), 'offline: message kept + explained');
		await shot('offline');
		await page.setOfflineMode(false);
		await click('#feedback [type=submit]');
		await page.waitForSelector('.fbx-done', { timeout: 8000 });
		await shot('done');
		await click('.fbx-done button');
		ok(await page.$eval('#feedback textarea', (e) => e.value === '' && document.activeElement === e), '«یک پیام دیگر» gives a clean form');
		await page.reload({ waitUntil: 'networkidle2' });
		await sleep(500);
		ok((await page.$$('#feedback .is-on')).length === 2, 'my vote survives a reload');

		// typing while the piano listens on window (capture)
		if (!touch) {
			await click('[data-act="play"]');
			await sleep(1500);
			await page.$eval('#feedback textarea', (e) => { e.scrollIntoView({ block: 'center' }); e.focus(); });
			await page.keyboard.type('asdf p m jkl');
			ok((await page.$eval('#feedback textarea', (e) => e.value)) === 'asdf p m jkl', 'typing is not eaten by a running game');
		}

		// ---- pause dialog
		await page.goto(`${BASE}/games/neon-snake/`, { waitUntil: 'networkidle2' });
		await click('[data-act="play"]');
		await sleep(1200);
		await click('[data-act="pause"]');
		await page.waitForSelector('.game-shell [data-feedback]', { visible: true, timeout: 5000 });
		await sleep(300);
		await shot('pause');
		await click('.game-shell [data-feedback]');
		await page.waitForSelector('.gfb[open]');
		await sleep(200);
		ok(await page.$eval('.gfb [value=bug]', (e) => e.checked), 'pause dialog opens on «مشکل فنی»');
		const box = await page.$eval('.gfb', (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
		ok(box.every((v) => v >= 0), 'dialog inside the screen ' + box);
		await page.type('.gfb textarea', `از مکث ${name}-${run}`);
		await shot('dialog');
		await click('.gfb [type=submit]');
		await page.waitForSelector('.gfb .fbx-done', { timeout: 8000 });
		await click('.gfb .fbx-done button');
		await sleep(350);
		ok(!(await page.$('.gfb')), 'dialog closes');

		await page.goto(`${BASE}/games/tehran-taxi/`, { waitUntil: 'networkidle2' });
		// ---- end screen: an idle round ends by itself, twice
		for (let i = 0; i < 2; i++) {
			await page.evaluate(() => (document.querySelector('.game-shell [data-act="again"]') || document.querySelector('.game-shell__overlay [data-act="play"]')).click());
			await sleep(300);
			await page.waitForFunction(() => document.querySelector('[data-game-shell]').dataset.state === 'over', { timeout: 40000 });
			await sleep(500);
		}
		const stars = await page.$('[data-rate-end] [data-star]');
		ok(!!stars, 'stars on the second end screen');
		await shot('end');
		if (stars) {
			await click('[data-rate-end] [data-star="5"]');
			await page.waitForFunction(() => /دمت گرم/.test(document.querySelector('[data-rate-end]').textContent), { timeout: 8000 }).catch(() => {});
			ok((await page.$$('#feedback .is-on')).length === 5, 'card on the page follows the end-screen vote');
			await shot('end-voted');
			await click('[data-rate-redo]');
			ok((await page.$$('[data-rate-end] [data-star].is-on')).length === 5, 'a wrong tap on the end screen can be changed');
			await click('[data-rate-end] [data-star="4"]');
			await page.waitForFunction(() => /۴ از ۵/.test(document.querySelector('[data-rate-end]').textContent), { timeout: 8000 }).catch(() => {});
			ok((await page.$$('#feedback .is-on')).length === 4, 'the changed vote is the one that counts');
		}

		// ---- hub
		await page.goto(`${BASE}/games/#suggest`, { waitUntil: 'networkidle2' });
		const top = () => page.$eval('#suggest', (e) => Math.round(e.getBoundingClientRect().top));
		let y = await top(), still = 0;
		for (let i = 0; i < 25 && still < 3; i++) { await sleep(400); const n = await top(); still = n === y ? still + 1 : 0; y = n; } // until the smooth scroll stands still
		ok(y > -5 && y < height, `#suggest link lands on the form (${y})`);
		await shot('hub');
		ok((await wide()) <= 0, 'no horizontal scroll (hub)');
		ok(!(await small('#suggest')).length, 'touch targets ≥ 44 (hub) ' + (await small('#suggest')));
		await click('#suggest [type=submit]');
		ok(/اسم بازی/.test(await text('#suggest [data-say]')), 'empty suggestion refused');
		await page.type('#suggest [name=title]', `دبرنا ${name}-${run}`);
		await click('#suggest [value=group]');
		await page.type('#suggest textarea', 'با کارت و مهره');
		await page.type('#suggest [name=contact]', '@qc_test');
		await click('#suggest [type=submit]');
		await page.waitForSelector('#suggest .fbx-done, #suggest .is-bad', { timeout: 8000 });
		ok(!!(await page.$('#suggest .fbx-done')), 'suggestion stored');
		await shot('hub-done');
		ok(!errs.length, 'no JS errors ' + errs.join(' | '));
		await ctx.close();
	}
	await browser.close();
	console.log(bad ? `${bad} FAILED` : 'all ok');
	process.exit(bad ? 1 : 0);
})().catch((e) => {
	console.error(e);
	process.exit(2);
});
