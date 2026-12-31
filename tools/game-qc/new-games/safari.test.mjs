/**
 * Safari's engine (WebKit of Playwright) on what puppeteer cannot see: «فایروال», the first level of «بیبو», the window of all games.
 *   PW=<folder with @playwright/test> node safari.test.mjs [phone|wide|desktop] [--shots=folder]      local site only; no test for the sounds of a real iPhone
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { robot } from './firewall.sim.mjs';
import { rng } from '../../../themes/kmpr/javascript/games/engines/firewall/rules.js';
const { webkit } = createRequire(process.env.PW + '/package.json')('@playwright/test');
const BASE = 'http://localhost:10039', SIZE = { phone: [390, 664, true], wide: [750, 342, true], desktop: [1280, 800, false] };
const name = process.argv[2] || 'phone', [w, h, touch] = SIZE[name], shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
let bad = 0;
const ok = (v, t, more = '') => (console.log(`${v ? 'ok  ' : 'FAIL'} ${name}: ${t}${more ? ' — ' + more : ''}`), v || bad++);
const b = await webkit.launch();
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, locale: 'fa-IR' });
await c.addInitScript(() => { if (!localStorage.kmpr_arcade_v1) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', nickname: 'QC', hash: '', sound: true, games: {}, avatar: { style: 'bot', hue: 200 } })); });
await c.route('**/kmpr/v1/games/score', (r) => r.fulfill({ json: { ok: true } })); // no test points in the table
const p = await c.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message));
const pic = (n) => shots && p.screenshot({ path: `${shots}/safari-${name}-${n}.png` });
const hit = (l) => (touch ? l.tap() : l.click());
const D = (fn, a) => p.evaluate(([f, a]) => (0, eval)(`(${f})`)(document.querySelector('[data-stage]').kmprDebug, a), [fn.toString(), a]);
const over = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shut = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

try {
	await p.goto(BASE + '/games/firewall/'); await p.waitForTimeout(1200); await shut();
	ok((await over()) <= 0, 'firewall: the page is not wider than the screen'); await pic('fw-page');
	await hit(p.locator('[data-act="play"]:visible').first());
	await p.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?.run, null, { timeout: 20000 }); await p.waitForTimeout(1200); await pic('fw-talk');
	const box = await p.locator('.fw').boundingBox();
	const live = async () => { for (let i = 0; i < 20 && (await D((d) => !d.run.sim || d.run.waiting)); i++) { await (touch ? p.touchscreen.tap(w / 2, box.y + box.height / 4) : p.mouse.click(w / 2, box.y + box.height / 4)); await p.waitForTimeout(500); } };
	await live(); await p.waitForTimeout(1600); await pic('fw-stage');
	ok(await D((d) => d.sim.g.phase === 'play' && d.sim.g.ammo === 8), 'firewall: stage 1 runs');
	const a0 = await D((d) => d.sim.g.ammo); await (touch ? p.touchscreen.tap(w / 2, box.y + box.height / 3) : p.mouse.click(w / 2, box.y + box.height / 3)); await p.waitForTimeout(120);
	ok((await D((d) => d.sim.g.ammo)) === a0 - 1, 'firewall: a tap is a shot');
	if (touch) await p.locator('[data-do="right"]').tap(); else await p.keyboard.press('KeyD'); await p.waitForTimeout(80); ok((await D((d) => d.sim.g.lane)) === 1, 'firewall: dodge');
	if (touch) await p.locator('[data-do="duck"]').tap(); else await p.mouse.click(w / 2, h / 3, { button: 'right' }); await p.waitForTimeout(1100); ok((await D((d) => d.sim.g.ammo)) === 8, 'firewall: ducks and loads');
	ok((await D((d) => d.air && d.air.state)) === 'running', 'firewall: the sound runs after a tap', String(await D((d) => d.air && d.air.state)));
	const f = await p.evaluate(() => new Promise((done) => { const t = []; let l = performance.now(); const go = (n) => { t.push(n - l); l = n; t.length < 150 ? requestAnimationFrame(go) : done(t.slice(5).sort((a, b) => a - b)); }; requestAnimationFrame(go); }));
	ok(f[Math.floor(f.length * 0.95)] < 34, 'firewall: 95 of 100 frames under 34 ms', `middle ${f[72].toFixed(1)}, 95%: ${f[Math.floor(f.length * 0.95)].toFixed(1)}`);
	await p.evaluate(`window.__bot = (() => { const rng = ${rng.toString()}; return ${robot.toString()}; })()`);
	for (const n of [2, 5, 7, 9]) { let won = false; for (let i = 0; i < 6 && !won; i++) {
		await D((d, n) => { for (let i = 0; i < n; i++) d.save.st[i] = 1; d.act('stage', n); }, n); await p.waitForTimeout(500); await live();
		won = await D((d, s) => { const run = d.run, bot = window.__bot('plain', s); for (let t = 0; t < 400 && d.run === run && !d.pages.name; t += 1 / 60) { bot(d.sim, 1 / 60); run.step(1 / 60); } return !!document.querySelector('.fw-card.is-won'); }, i * 7 + n + 1); }
		ok(won, `firewall: stage ${n + 1} to its end`); await p.waitForTimeout(500); if (n === 9) await pic('fw-end'); }

	await p.goto(BASE + '/games/'); await p.waitForTimeout(1200); await shut();
	await p.evaluate(() => [...document.querySelectorAll('[data-gh-switch]')].find((x) => x.getClientRects().length)?.click()); await p.waitForTimeout(700);
	ok(await p.locator('.gsw__cats button').first().isVisible(), 'the window of the games opens'); await pic('window');
	const first = () => p.locator('.gsw__grid li:visible').first().innerText(); const newest = await first();
	ok(/فایروال/.test(newest), 'newest first', newest.split('\n')[0]);
	await hit(p.locator('[data-gsw-cat="fav"]')); await p.waitForTimeout(300); ok((await p.locator('.gsw__grid li:visible').count()) === 0, 'favourites: empty, with a line about the heart');
	if (await p.locator('[data-gsw-cat="hot"]').count()) { await hit(p.locator('[data-gsw-cat="hot"]')); await p.waitForTimeout(300); ok((await p.locator('.gsw__grid li:visible').count()) > 0, 'most popular'); }
	ok((await over()) <= 0, 'the Game Center is not wider than the screen');
	await p.evaluate(() => document.querySelector('[data-gsw-close]').click());

	const chunk = JSON.parse(readFileSync(new URL('../../../themes/kmpr/public/js/games/files.json', import.meta.url), 'utf8')).lazy['secret/gapo-guard'][0]; // the folder also holds the release before
	await p.evaluate(async (u) => { const m = await import(u); await m.open({ onClose() {}, report() {} }); }, `/wp-content/themes/kmpr/public/js/games/${chunk}`);
	await p.waitForTimeout(900); await pic('bibo-menu'); await hit(p.locator('.gg [data-level="0"]')); await p.waitForTimeout(3500);
	const x0 = await p.evaluate(() => document.querySelector('.gg').kmprDebug?.s.x); await p.waitForTimeout(1500); await pic('bibo-1');
	const g = await p.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; return { x: g.s.W, phase: g.s.phase }; }); ok(g.phase !== 'menu', 'bibo: level 1 runs', JSON.stringify({ x0, ...g }));
	const all = await p.evaluate(() => { const g = document.querySelector('.gg').kmprDebug; for (let i = 0; i < 200 * 30 && !g.s.cards; i++) { for (const h of g.hazards) if (h.st === 'wait' && h.k !== 'rain' && h.n - g.s.W < 2.2) g.act(h); g.step(1 / 30); g.draw(); } return !!g.s.cards; });
	ok(all, 'bibo: level 1 to its card'); await p.waitForTimeout(700); await pic('bibo-card');
	ok(!errs.length, 'no script errors', errs.slice(0, 3).join(' | '));
} catch (e) { ok(false, 'broke off', e.message.split('\n')[0]); await pic('broken'); }
await b.close(); console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
