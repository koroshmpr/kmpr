/**
 * Freshness: a kept tab, an installed app and a page left open take the new version by themselves; a running game and a
 * half-written form are left alone. Run against the lab / the local site: node tools/game-qc/new-games/fresh.test.js
 */
const { execFileSync } = require('child_process');
const path = require('path');
const { launch } = require('./_lib.js');
const ROOT = path.join(__dirname, '../../..'), B = 'http://localhost:10039';
const wp = (php) => execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), php], { encoding: 'utf8' }).trim();
const change = () => wp('kpc_purge(); clearstatcache(); echo "ok";');
const now = async () => (await (await fetch(`${B}/games/ver.json`)).json()).s;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (c, t) => { console.log(c ? 'ok  ' : 'FAIL', t); if (!c) bad++; };
const stamp = (p) => p.evaluate(() => window.jsData && window.jsData.stamp).catch(() => '');
const until = async (f, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(150)) if (await f()) return true; return false; };
/** As if somebody comes back after ten minutes. */
const back = (p) => p.evaluate(() => { const d = Date.now; Date.now = () => d() + 6e5; document.dispatchEvent(new Event('visibilitychange')); });

(async () => {
	const b = await launch();
	const c = await b.createBrowserContext(), p = await c.newPage();
	await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
	await p.evaluateOnNewDocument(() => localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-aaaaaaaaaaaa', nickname: 'QC fresh' })));
	await p.goto(`${B}/games/`, { waitUntil: 'load' });
	await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
	await wait(3500); // the worker takes over and keeps the tabs
	await p.goto(`${B}/games/`, { waitUntil: 'load' });
	const kept = await p.evaluate(() => caches.open('arcade-pages-v1').then((x) => x.keys()).then((k) => k.map((r) => new URL(r.url).pathname)));
	ok(kept.includes('/games/'), `the hub is kept on the device (${kept.join(' ')})`);
	const shell = await p.evaluate(async () => { const n = (await caches.keys()).find((k) => k.startsWith('arcade-shell-')); return n ? (await (await caches.open(n)).keys()).length : 0; });
	ok(shell > 5 && shell < 25, `the worker fetched ${shell} files at its start`);

	const s0 = await stamp(p);
	change();
	const s1 = await now();
	ok(s0 && s1 !== s0, 'a change on the site gives a new stamp');
	await p.goto(`${B}/games/`, { waitUntil: 'domcontentloaded' });
	ok(await until(async () => (await stamp(p)) === s1), 'kept hub: the new page came by itself');
	await wait(1500);
	const n = await p.evaluate(() => performance.getEntriesByType('navigation')[0].type);
	ok((await stamp(p)) === s1, `and it stays (${n})`);

	change();
	const s2 = await now();
	await back(p);
	ok(await until(async () => (await stamp(p)) === s2), 'installed app opened again: new version by itself');

	await p.goto(`${B}/games/ranks/`, { waitUntil: 'load' });
	require('fs').utimesSync(path.join(ROOT, 'themes/kmpr/public/css/style.css'), new Date(), new Date()); // = a deploy
	const s3 = await now();
	await p.goto(`${B}/games/`, { waitUntil: 'domcontentloaded' });
	ok(s3 !== s2 && (await until(async () => (await stamp(p)) === s3)), 'after a deploy the kept hub is replaced');
	const css = await p.evaluate(() => document.getElementById('style-css').href);
	ok(css.includes('ver=' + Math.floor(require('fs').statSync(path.join(ROOT, 'themes/kmpr/public/css/style.css')).mtimeMs / 1000)), 'with the new files');

	const g = await c.newPage();
	await g.goto(`${B}/games/hex-hunter/`, { waitUntil: 'load' });
	await wait(1200);
	await g.evaluate(() => (document.querySelector('[data-game-shell]').dataset.state = 'playing'));
	const g0 = await stamp(g);
	change();
	await back(g);
	await wait(1500);
	ok((await stamp(g)) === g0, 'a running game is not interrupted');
	await g.evaluate(() => (document.querySelector('[data-game-shell]').dataset.state = 'idle'));
	await back(g);
	ok(await until(async () => (await stamp(g)) !== g0), 'but it is new the next time, when nobody plays');

	await g.goto(`${B}/contact-us/`, { waitUntil: 'load' });
	const f0 = await stamp(g);
	await g.evaluate(() => { const i = [...document.querySelectorAll('input[type=text], textarea')].find((x) => !x.closest('[role=search]')); i.value = 'سلام'; });
	change();
	await back(g);
	await wait(1500);
	ok((await stamp(g)) === f0, 'a half-written form is not lost');
	console.log(bad ? `${bad} failed` : 'all passed');
	b.process().kill('SIGKILL');
	process.exit(bad ? 1 : 0);
})();
