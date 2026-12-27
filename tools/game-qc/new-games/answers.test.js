/**
 * A message of a player → the desk (tools/feedback/fb.py) → the answer in the game center, read once. Also the owner panel's rules.
 * Run: NODE_PATH=../../korosh-qc/node_modules node answers.test.js [p360|p390|d1280]. Local site only; removes what it made.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const T = require('./_lib');
const { sleep } = T;
const [name = 'p360'] = process.argv.slice(2);
const [, W, H, touch] = T.SIZES.find((s) => s[0] === name);
const wp = (code) => execFileSync(path.join(__dirname, '../../accounts-qc/wp.sh'), [code], { encoding: 'utf8' }).trim();
const file = path.join(os.tmpdir(), `kmpr-fb-key-${process.pid}`);
const desk = (...a) => {
	const r = spawnSync('python3', ['-I', path.join(__dirname, '../../feedback/fb.py'), ...a], { encoding: 'utf8', env: { ...process.env, KMPR_FB_BASE: T.BASE, KMPR_FB_KEY_FILE: file } });
	return (r.stdout + r.stderr).trim();
};

(async () => {
	const R = T.reporter(`answers ${name}`);
	const was = wp(`echo base64_encode(serialize(get_option('kmpr_gfb_desk', '')));`);
	wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr_gfbd_%'");`);
	fs.writeFileSync(file, wp('echo kmpr_gfb_desk_new();'), { mode: 0o600 });
	const pid = 'aaaaaaaa-5555-4555-8555-' + crypto.randomBytes(6).toString('hex'), mark = 'QCANS' + Date.now().toString(36);
	let b = null;
	try {
		b = await T.launch();
		const page = await b.newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument((id) => {
			localStorage.kmpr_pwa = JSON.stringify({ snooze: Date.now() + 9e8 });
			if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify({ id, nickname: 'QC جواب', hash: '', sound: false, games: {} });
		}, pid);
		const go = (u) => page.goto(T.BASE + u, { waitUntil: 'load', timeout: 90000 });
		const has = (s, ms = 20000) => page.waitForSelector(s, { visible: true, timeout: ms }).then(() => true, () => false);
		const shot = (n) => page.screenshot({ path: path.join(T.OUT, `answers-${name}-${n}.png`) });
		await go('/games/');
		await page.click('[data-say-kind="bug"]');
		await has('.gfb textarea');
		await sleep(500);
		const fit = await page.evaluate(() => { const d = document.querySelector('.gfb'), r = d.getBoundingClientRect(); return [d.scrollWidth - d.clientWidth, Math.round(r.left), innerWidth - Math.round(r.right)]; });
		ok('form fits', fit[0] <= 0 && fit[1] >= 0 && fit[2] >= 0, fit.join());
		await shot('form');
		await page.type('.gfb textarea', `${mark} لابی باز نشد a < b & «ی»`);
		await page.click('.gfb [type=submit]');
		ok('message sent', await has('.gfb .fbx-done'));
		await page.click('.gfb .fbx-done button');
		const seen = desk();
		const id = (seen.match(new RegExp(`#(\\d+)[^#]*${mark}`)) || [])[1];
		ok('the desk lists it, with its text as written', !!id && seen.includes('a < b & «ی»') && !/no answer in the game center/.test(seen.split('#' + id)[1].split('\n#')[0]), seen.slice(0, 200));
		ok('ratings', /votes, average/.test(desk('ratings')));
		ok('status and note', /\| plan \|/.test(desk('status', id, 'plan')) && /note: دیدم/.test(desk('note', id, 'دیدم')));
		ok('a wrong status is refused', /HTTP 400/.test(desk('status', id, 'nope')));
		// during a game nothing is said
		await go('/games/piano/');
		await page.evaluate(() => (window.kmprFriends.playing = () => true));
		desk('reply', id, `درست شد ${mark}.\nمرسی که گفتی: a < b`);
		await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
		ok('not during a game', !(await has('.ka-toast', 16000)));
		await go('/games/');
		ok('toast in the game center', await has('.ka-toast .ka-btn'), await page.$eval('.ka-toasts', (e) => e.textContent).catch(() => ''));
		await sleep(300);
		await shot('toast');
		await page.click('.ka-toast .ka-btn');
		ok('the answer, and what was asked', (await has('.gfb--re')) && (await page.$eval('.gfb--re', (e, m) => e.querySelector('.gfb__a').textContent.includes(`درست شد ${m}`) && e.querySelector('.gfb__a').textContent.includes('a < b') && e.querySelector('.gfb__q').textContent.includes('لابی باز نشد') && !e.querySelector('i'), mark)));
		ok('answer fits, targets 44 px', await page.evaluate(() => { const r = document.querySelector('.gfb--re').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && [...document.querySelectorAll('.gfb--re button')].every((x) => x.offsetHeight >= 44 && x.offsetWidth >= 44); }));
		await shot('answer');
		await page.click('.gfb--re .kc-btn');
		await sleep(700);
		ok('the desk knows it was read', /answered \(read\)/.test(desk('list', 'plan')));
		await go('/games/');
		ok('told once', !(await has('.ka-toast', 9000)));
		// a stranger learns nothing
		const other = await page.evaluate(async (u) => (await (await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player_id: 'aaaaaaaa-5555-4555-8555-00000000dead', nickname: 'x', where: 'hub' }) })).json()).replies, `${T.BASE}/wp-json/kmpr/v1/games/presence`);
		ok('nobody else gets it', Array.isArray(other) && !other.length);
		// device → account
		wp(`kmpr_gfb_reply(${id}, 'again'); do_action('kmpr_player_moved', '${pid}', 'aaaaaaaa-5555-4555-8555-0000000000aa');`);
		ok('moves along with the account', wp(`echo count(kmpr_gfb_replies_for(kmpr_gfb_pub('aaaaaaaa-5555-4555-8555-0000000000aa'))), count(kmpr_gfb_replies_for(kmpr_gfb_pub('${pid}')));`) === '10');
		wp(`kmpr_gfb_out_set(kmpr_gfb_pub('aaaaaaaa-5555-4555-8555-0000000000aa'), ${id}, false); wp_delete_post(${id}, true);`);
		// keys
		fs.writeFileSync(file, 'kfb_wrong');
		ok('a wrong key: 401', /HTTP 401/.test(desk()));
		ok('no key: 401', (await fetch(`${T.BASE}/wp-json/kmpr/v1/desk/feedback`)).status === 401);
		ok('no script errors', !errors.length, errors.join(' | '));
	} catch (e) {
		R.ok(false, 'ran to the end', String(e.stack).slice(0, 400));
	}
	function ok(label, c, x = '') { R.ok(!!c, label, x); }
	fs.rmSync(file, { force: true });
	wp(`global $wpdb; $o = unserialize(base64_decode('${was}')); $o ? update_option('kmpr_gfb_desk', $o, false) : delete_option('kmpr_gfb_desk'); foreach (get_posts(array('post_type' => 'game_feedback', 'post_status' => 'any', 's' => 'QCANS', 'numberposts' => -1, 'fields' => 'ids')) as $i) wp_delete_post($i, true); $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr_gfbd_%'");`);
	R.done();
	b && b.process().kill("SIGKILL");
	process.exit();
})();
