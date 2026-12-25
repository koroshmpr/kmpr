/** A word about the whole game center: the line under every tab of the hub, the dialog, the stored message. node hub-say.test.js [size] (local only: writes one message and deletes it) */
const T = require('./_lib'), { sleep, BASE, OUT } = T, path = require('path'), { execFileSync } = require('child_process');
const size = T.SIZES.find((s) => s[0] === (process.argv[2] || 'p360')), wp = (c) => execFileSync('sh', [path.resolve(__dirname, '../../accounts-qc/wp.sh'), c], { encoding: 'utf8' }).trim();
let bad = 0;
const ok = (c, t, x = '') => { if (!c) bad++; console.log(`${c ? '  ok ' : 'FAIL '} ${t}${x !== '' ? ' — ' + x : ''}`); };
(async () => {
	const [name, w, h, touch] = size, b = await T.launch(), p = await b.newPage(), errors = [], mark = `پیام آزمایشی گیم‌سنتر ${Date.now()}`;
	p.on('pageerror', (e) => errors.push(e.message));
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
	await p.evaluateOnNewDocument(() => location.protocol !== 'about:' && localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: crypto.randomUUID(), nickname: 'QC حرف', hash: '', sound: false, games: {} })));
	for (const tab of ['', '#lobby']) {
		await p.goto('about:blank');
		await p.goto(`${BASE}/games/${tab}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await sleep(1800);
		await p.evaluate(() => document.querySelector('[data-hub-say]').scrollIntoView({ block: 'center' }));
		await sleep(500);
		const r = await p.evaluate(() => { const l = [...document.querySelectorAll('[data-say-kind]')].map((e) => e.getBoundingClientRect()); return { n: l.length, min: Math.round(Math.min(...l.map((x) => Math.min(x.width, x.height)))), wide: document.documentElement.scrollWidth - innerWidth }; });
		ok(r.n === 4 && r.min >= 44 && r.wide <= 0, `there on ${tab || 'games'}`, JSON.stringify(r));
		if (!tab || tab === '#lobby') await p.screenshot({ path: `${OUT}/hub-say-${name}${tab.slice(1)}.png` });
	}
	await p.evaluate(() => document.querySelector('[data-say-kind="love"]').click());
	await sleep(500);
	ok(await p.evaluate(() => /گیم‌سنتر/.test(document.querySelector('.gfb[open] .gfb__t').textContent) && document.querySelector('.gfb [value="love"]').checked), 'the dialog opens with the chosen kind');
	await p.screenshot({ path: `${OUT}/hub-say-${name}-open.png` });
	await p.click('.gfb [type=submit]');
	ok(/بنویس/.test(await p.$eval('.gfb [data-say]', (e) => e.textContent)), 'an empty message is refused');
	await p.type('.gfb textarea', mark);
	await p.click('.gfb [type=submit]');
	await p.waitForSelector('.gfb .fbx-done', { timeout: 9000 }).catch(() => {});
	ok(await p.$('.gfb .fbx-done'), 'sent');
	const it = JSON.parse(wp(`global $wpdb; $id = (int) $wpdb->get_var($wpdb->prepare("SELECT ID FROM {$wpdb->posts} WHERE post_type = 'game_feedback' AND post_content = %s", "${mark}")); $i = kmpr_gfb_item($id); echo wp_json_encode(array($i["kind"], $i["hub"], $i["game"], $i["nick"], kmpr_gfb_topic_of($i), strtok(kmpr_gfb_message($i), "\\n"))); if ($i) wp_delete_post($id, true);`).split('\n').pop());
	ok(it[0] === 'love' && it[1] === true && it[2].title === 'گیم‌سنتر' && it[4][0] === 'hub', 'stored as a word about the game center, with its own topic', JSON.stringify(it));
	ok(!errors.length, 'no script errors', errors.join());
	console.log(bad ? 'FAILED' : 'all pass'); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
