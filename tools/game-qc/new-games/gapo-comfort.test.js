/** The real way into «استاد بیبو»: his heart is broken, somebody touches him, he shows his piano. node gapo-comfort.test.js [size]
 *  Also: without «بیبو علیه تو» solved the touch only comforts him. Shots out/comfort-<size>.png and -open.png */
const { launch, BASE, OUT, SIZES, sleep } = require('./_lib');
const [n, w, h, touch] = SIZES.find((s) => s[0] === (process.argv[2] || 'p390'));
let bad = 0; const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : x); };
(async () => {
	const b = await launch();
	for (const far of [true, false]) {
		const p = await b.newPage(), errs = [];
		p.on('pageerror', (e) => errs.push(e.message));
		await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await p.evaluateOnNewDocument((far) => { if (sessionStorage.qc) return; sessionStorage.qc = 1; localStorage.clear(); Object.assign(localStorage, { kmpr_arcade_v1: JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-0000000000d4', nickname: 'QC بیبو', games: {} }), kmpr_hub_music: '0', kmpr_secrets: JSON.stringify(far ? ['guard', 'dream', 'origin', 'versus'] : ['guard']), kmpr_gapo_story: '{"open":5,"done":1}' }); }, far);
		await p.setRequestInterception(true); p.on('request', (r) => (r.method() === 'POST' ? r.abort() : r.continue()));
		await p.goto(BASE + '/games/', { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-arm'), { timeout: 40000 });
		await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.kc-parade').scrollIntoView({ block: 'center', behavior: 'instant' }); });
		await sleep(1200);
		await p.evaluate(() => document.querySelector('[data-parade]').dispatchEvent(new CustomEvent('kmpr:gapo-nino')));
		await p.waitForFunction(() => document.querySelector('[data-gapo] .kc-px').hasAttribute('data-blue'), { timeout: 70000, polling: 100 }); await sleep(700);
		const z = await (await p.$('[data-gapo]')).boundingBox(); // a real touch, where he stands
		await (touch ? p.touchscreen.tap(z.x + z.width / 2, z.y + z.height / 2) : p.mouse.click(z.x + z.width / 2, z.y + z.height / 2));
		await sleep(600); const act = await p.$eval('[data-parade]', (e) => e.dataset.act);
		await p.screenshot({ path: `${OUT}/comfort-${n}.png`, captureBeyondViewport: false });
		await sleep(3500);
		const s = await p.evaluate(() => ({ list: JSON.parse(localStorage.kmpr_secrets || '[]'), dlg: (document.querySelector('dialog[open]') || {}).textContent || '' }));
		ok(act === 'comfort', `${far ? 'after' : 'before'} «بیبو علیه تو»: a touch comforts him`, act);
		if (!far) ok(!s.list.includes('maestro') && !s.dlg, 'and nothing is given away too early', JSON.stringify(s));
		else {
			ok(s.list.includes('maestro') && /استاد بیبو/.test(s.dlg), 'he shows his piano', JSON.stringify(s));
			await p.screenshot({ path: `${OUT}/comfort-${n}-open.png`, captureBeyondViewport: false });
			const go = await p.evaluate(() => { const g = [...document.querySelectorAll('dialog[open] button, dialog[open] a')].find((x) => /یادم بده/.test(x.textContent)); g && g.click(); return !!g; });
			await sleep(4500);
			const game = await p.evaluate(() => [...document.querySelectorAll('[class*="gm-"], [class*="maestro"]')].filter((e) => e.offsetParent || e.getClientRects().length).length);
			ok(go && game > 3, 'the button opens the lesson', JSON.stringify({ go, game }));
			await p.screenshot({ path: `${OUT}/comfort-${n}-game.png`, captureBeyondViewport: false });
		}
		ok(!errs.length, 'no script errors', errs.join('|')); await p.close();
	}
	console.log(n, bad ? `${bad} FAILED` : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
