/**
 * The time of a turn in xo and dice-poker (`clock` of a room handler, inc/games-online.php).
 *   node online-clock.test.js --php                     bots and clock on the server, without a browser
 *   node online-clock.test.js xo|dice-poker [size] [size]   two players, one of them silent   (NODE_PATH=../../korosh-qc/node_modules)
 */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const [slug, sa = 'p360', sb = 'p390'] = process.argv.slice(2);
let bad = 0;
const ok = (c, t, x = '') => { if (!c) bad++; console.log(`${c ? '  ok ' : 'FAIL '} ${t}${x !== '' ? ' — ' + x : ''}`); };
if (slug === '--php') {
	const out = JSON.parse(execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), `
$r = array();
foreach (array("xo" => 300, "dice-poker" => 300) as $e => $games) {
	$h = kmpr_game_room_handlers()[$e]; $w = array(0, 0, "draw" => 0); $err = 0; $slow = 0; $silent = 0;
	for ($g = 0; $g < $games; $g++) {
		$s = ($h["init"])(array("best_of" => 3), $g % 2 ? array("starter" => 0, "first" => 0) : null);
		if (($h["tick"])($s) !== null || $s["dl"] - time() < 20) $err++;
		for ($k = 0; !$s["over"] && $k < 400; $k++) {
			$seat = $s["turn"];
			if ($seat === 0 || $g % 10 === 0) { // the late one; every tenth game nobody plays
				$s["dl"] = time() - 1; $t = microtime(true); $n = ($h["tick"])($s); $slow = max($slow, microtime(true) - $t);
				if (!$n || $n["auto"]["s"] !== $seat || !$n["slow"][$seat]) { $err++; break; }
				$s = $n;
			} else {
				if ($e === "xo") { $f = array(); foreach (str_split($s["board"]) as $i => $c) if ($c === ".") $f[] = $i; $m = array("cell" => $f[array_rand($f)]); }
				else $m = $s["rolls"][1] && mt_rand(0, 2) === 0 ? array("a" => "stand") : array("a" => "roll", "hold" => array_map(fn() => mt_rand(0, 1), range(0, 4)));
				$n = ($h["move"])($s, 1, $m); if (is_wp_error($n) || $n["slow"][1]) { $err++; break; } $s = $n;
			}
		}
		if (!$s["over"]) $err++;
		if ($g % 10 === 0) { $silent++; continue; }
		$w[$s["winner"]]++;
	}
	$old = $s; unset($old["dl"], $old["slow"]); $old["over"] = false; $o = ($h["tick"])($old);
	$r[$e] = array("w" => $w, "err" => $err, "ms" => round($slow * 1000), "silent" => $silent, "old" => $o["dl"] - time(), "after" => ($h["tick"])($s));
}
echo wp_json_encode($r);`], { encoding: 'utf8' }).trim().split('\n').pop());
	for (const [e, r] of Object.entries(out)) {
		ok(!r.err && r.after === null && r.old > 20, `${e}: one legal move when the time is up, never early, always to the end`, JSON.stringify(r));
		ok(e === 'xo' ? !r.w[1] && r.w[0] > 200 : r.w[0] > r.w[1] * 1.5, `${e}: sensible moves beat random ones`, JSON.stringify(r.w));
		ok(r.ms < 400, `${e}: quick`, r.ms + ' ms');
	}
	console.log(bad ? 'FAILED' : 'all pass');
	process.exit(bad ? 1 : 0);
}
const T = require('./_lib'), { sleep } = T;
const ID = ['aaaaaaaa-9999-4999-8999-0000000c1001', 'aaaaaaaa-9999-4999-8999-0000000c1002'];
(async () => {
	const b = await T.launch(), errors = [];
	const person = async (k, url, size) => {
		const [, w, h, touch] = T.SIZES.find((s) => s[0] === size), page = await (await b.createBrowserContext()).newPage();
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[k], ['QC سارا', 'QC مینا'][k]);
		await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(700);
		return page;
	};
	const until = async (p, q, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, q)) return; await sleep(200); } throw new Error('missing ' + q); };
	const A = await person(0, `${T.BASE}/games/${slug}/`, sa);
	await until(A, '[data-act="play"]');
	await until(A, '[data-mx-card="online"]');
	await until(A, '[data-mx="create"]');
	await A.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
	const B = await person(1, await A.$eval('[data-mx="copy"]', (e) => e.dataset.url), sb);
	for (const p of [A, B]) await p.waitForFunction(() => document.querySelector('[data-layer]')?.hidden && document.querySelector('.mx.is-timed .mx-pl.is-on'), { timeout: 20000 });
	ok(true, 'the time of the turn is on both screens');
	const seen = (p) => p.evaluate((x) => (x === 'xo' ? [...document.querySelectorAll('[data-cell]')].map((e) => e.dataset.mark).join('') : [...document.querySelectorAll('.dp-die:not(.is-blank)')].map((e) => e.getAttribute('aria-label')).sort().join()), slug);
	const was = await seen(A), t0 = Date.now(); // seat 0 starts and says nothing
	let warned = '', told = false;
	while (Date.now() - t0 < 60000 && (await seen(A)) === was) {
		if (!warned && (await A.$('.mx.is-late'))) { await sleep(2500); warned = await A.$eval('[data-status]', (e) => e.textContent); await T.shot({ page: A, name: sa }, slug, 'clock-late').catch(() => {}); await A.screenshot({ path: `${T.OUT}/${slug}-clock-a.png` }); await B.screenshot({ path: `${T.OUT}/${slug}-clock-b.png` }); }
		await sleep(250);
	}
	for (let k = 0; k < 12 && !told; k++) { told = await A.evaluate(() => document.body.innerText.includes('وقتت تمام شد')); await sleep(200); }
	await sleep(2500);
	const [x, y] = [await seen(A), await seen(B)];
	ok(/ثانیه وقت داری/.test(warned) && told, 'warned before, told after', `${warned} · ${Math.round((Date.now() - t0) / 1000)} s`);
	ok(x !== was && (slug === 'xo' ? x === y : x.length > 0 && y.length > 0), 'the move is on both screens', `${x} | ${y}`);
	// the late one comes back and plays; then the other one moves
	if (slug === 'xo') {
		await until(B, '[data-cell="0"][data-mark="."]');
		await A.waitForFunction(() => document.querySelector('[data-cell="0"]').dataset.mark === 'O', { timeout: 8000 });
		await until(A, '[data-cell="1"][data-mark="."]');
		await B.waitForFunction(() => document.querySelector('[data-cell="1"]').dataset.mark === 'X', { timeout: 8000 });
		ok(true, 'and both go on by themselves');
	} else {
		await until(A, '.dp__btn--stand[aria-disabled="false"], .dp__btn--roll[aria-disabled="false"]', 9000);
		ok(true, 'and the late one goes on alone');
	}
	await A.screenshot({ path: `${T.OUT}/${slug}-clock-after.png` });
	for (const p of [A, B]) ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
	ok(!errors.length, 'no script errors', errors.join());
	console.log(bad ? 'FAILED' : 'all pass');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
