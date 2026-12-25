/**
 * QC of «گل‌چین» (golchin). NODE_PATH=../../korosh-qc/node_modules node golchin.test.js [size|--rules|--api] …   (no argument = everything)
 *   --rules  first 300 shelves are solvable, JS and PHP rules agree on thousands of moves
 *   --api    online room over REST: wrong moves refused, nothing hidden leaks, one full race
 *   p390 …   browser: a shelf solo (undo, helper, reload, order, book), then a whole online race with two pages
 * QC_DEV=golchin tests the sources without a production build.
 */
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const T = require('./_lib');
const { sleep } = T;
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const PHP = `${os.homedir()}/Library/Application Support/Local/lightning-services/php-8.2.30+1/bin/darwin-arm64/bin/php`;
const args = process.argv.slice(2), all = !args.length, R = T.reporter('golchin');
const REST = `${T.BASE}/wp-json/kmpr/v1/games`, HEX = '0123456789ab';
const ID = { a: 'aaaaaaaa-9999-4999-8999-aaaaaaaa6001', b: 'aaaaaaaa-9999-4999-8999-aaaaaaaa6002' };
let G;
const text = (m) => m.map(([a, b]) => HEX[a] + HEX[b]).join('');

function rules() {
	const bad = [], cases = [];
	for (let n = 1; n <= 300; n++) if (!G.solve(G.open(G.level(n)), 20000)) bad.push(n);
	R.ok(!bad.length, '300 shelves solvable', bad.join(' '));
	const seen = new Set();
	for (let n = 1; n <= 13; n++) { [...G.level(n).lay.replace(/\//g, '')].forEach((c) => seen.add(c)); }
	R.ok(seen.size === 12, 'all twelve flowers appear in the first 13 shelves', String(seen.size));
	for (let n = 1; n <= 120; n++) {
		const L = { ...G.level(n), buds: [], lock: {} };
		if (L.lay.split('/').length > 12) continue;
		const S = G.open(L), size = S.v.length;
		let s = '';
		for (let i = 0; i < 60 && !G.done(S); i++) {
			const a = Math.floor(Math.random() * size), b = Math.floor(Math.random() * size), ok = !G.why(S, a, b);
			cases.push([L.lay, L.ord, s + HEX[a] + HEX[b], ok ? 1 : 0, 0]);
			if (!ok) continue;
			G.apply(S, a, b);
			s += HEX[a] + HEX[b];
			cases[cases.length - 1][4] = S.tied.length;
		}
		const sol = G.solve(G.open(L), 30000);
		if (sol) cases.push([L.lay, L.ord, text(sol), 2, L.lay.replace(/\//g, '').length / 4]);
	}
	const f = path.join(os.tmpdir(), `golchin-${process.pid}.json`);
	fs.writeFileSync(f, JSON.stringify(cases));
	const out = JSON.parse(execFileSync(PHP, ['-r', `define('ABSPATH','/');function add_filter(){} require $argv[1]; $bad=0; foreach(json_decode(file_get_contents($argv[2]),true) as $c){$r=kmpr_gl_replay(array('l'=>$c[0],'o'=>$c[1]),$c[2]); $ok=$r===null?0:($r[1]?2:1); if(min($ok,1)!==min($c[3],1)||($r&&$r[0]!==$c[4])||($c[3]===2&&$ok!==2))$bad++;} $t=microtime(true);$worst=0;$left=0; for($i=0;$i<300;$i++){$a=microtime(true);$s=kmpr_room_gl_init(array(),null);$worst=max($worst,microtime(true)-$a);foreach($s['sh'] as $k=>$x){$seen=array(); if(!kmpr_gl_solvable(array(explode('/',$x['l']),'',$x['o']),20000,$seen)||(($k===1)!==($x['o']!=='')))$left++;}} echo json_encode(array('bad'=>$bad,'left'=>$left,'worst'=>round($worst*1000),'avg'=>round((microtime(true)-$t)/300*1000)));`, path.join(THEME, 'inc/games-golchin.php'), f]).toString());
	fs.unlinkSync(f);
	R.ok(!out.bad, `PHP and JS rules agree on ${cases.length} moves`, String(out.bad));
	R.ok(!out.left, '300 server deals: all three shelves solvable, order on the second', `${out.left} bad; deal ${out.avg} ms, worst ${out.worst} ms`);
}

async function call(p, body, token) {
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	return r.json().catch(() => ({ ok: false, code: 'html' }));
}
async function api() {
	const id = Number((await (await fetch(`${T.BASE}/games/golchin/`)).text()).match(/data-game-id="(\d+)"/)[1]);
	const c = await call('/rooms', { game: id, public: false, player_id: ID.a, nickname: 'QC یک' }), j = await call(`/rooms/${c.code}/join`, { player_id: ID.b, nickname: 'QC دو' }), tk = [c.token, j.token];
	if (!c.ok || !j.ok) return R.ok(false, 'room', JSON.stringify([c, j]).slice(0, 200));
	const mv = (x, m) => call(`/rooms/${c.code}/move`, { v: 1, move: m }, tk[x]), get = (x) => call(`/rooms/${c.code}?v=0`, null, tk[x]);
	const s0 = (await get(0)).state, s1 = (await get(1)).state;
	R.ok(s0.shelf.lay === s1.shelf.lay, 'both seats get the same shelf');
	const none = await call(`/rooms/${c.code}?v=0`);
	R.ok(!none.state.shelf && !none.state.sh && !s0.sh, 'other shelves stay on the server, nothing for people without a seat', Object.keys(none.state).join());
	const sol = (st) => text(G.solve(G.open({ lay: st.shelf.lay, ord: st.shelf.ord }), 40000));
	const way = sol(s0);
	R.ok((await mv(0, { a: 'mv', k: 0, s: way })).code === 'fast', 'no move before the start');
	await sleep(s0.at - s0.now + 50);
	R.ok((await mv(0, { a: 'mv', k: 0, s: way })).code === 'fast', 'an impossibly quick solution is refused');
	await sleep(way.length * 60 + 200);
	const vs = s0.shelf.lay.split('/'), wrong = [];
	vs.forEach((a, i) => vs.forEach((b, k) => i !== k && a && b && !wrong.length && wrong.push(HEX[i] + HEX[k])));
	for (const [s, t] of [[wrong[0], 'full vase'], ['00', 'same vase'], ['0z', 'odd letters'], ['b0', 'no such vase'], ['', 'empty'], [way + way, 'moves after the end']]) R.ok(!(await mv(0, { a: 'mv', k: 0, s })).ok, `refused: ${t}`);
	R.ok((await mv(0, { a: 'mv', k: 1, s: way })).code === 'stale', 'refused: a shelf not reached yet');
	let v = await mv(0, { a: 'mv', k: 0, s: way });
	R.ok(v.ok && v.state.k[0] === 1 && v.state.shelf.ord.length === 2, 'solved shelf → next one, with an order');
	const o = (await get(1)).state;
	R.ok(o.k[0] === 1 && o.shelf.lay === s0.shelf.lay && !o.mv, 'the rival sees the progress, not the moves');
	for (let k = 1; k < 3; k++) {
		const w = sol(v.state);
		await sleep(w.length * 56 + 300);
		if (k === 1) {
			const half = await mv(0, { a: 'mv', k, s: w.slice(0, w.length - 2) });
			R.ok(half.ok && half.state.n[0] === 5 && half.state.k[0] === 1, 'progress inside a shelf is counted by the server', String(half.state && half.state.n));
		}
		v = await mv(0, { a: 'mv', k, s: w });
	}
	R.ok(v.ok && v.state.over && v.state.winner === 0, 'third shelf done = win');
	R.ok((await mv(1, { a: 'mv', k: 0, s: way })).code === 'over', 'no moves after the end');
	return null;
}

let build = null;
async function open(b, k, size, url = '/games/golchin/', lvl = 1) {
	const [name, w, hh, touch] = T.SIZES.find((s) => s[0] === size), page = await (await b.createBrowserContext()).newPage(), errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()));
	await page.setViewport({ width: w, height: hh, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
	await page.evaluateOnNewDocument((id, nickname, l) => {
		navigator.share = undefined;
		if (!localStorage.getItem('kmpr_arcade_v1')) {
			localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
			localStorage.setItem('kmpr_golchin_v1', JSON.stringify({ lvl: l, ord: 2 }));
		}
	}, ID[k], k === 'a' ? 'QC یک' : 'QC دو', lvl);
	if (process.env.QC_DEV) {
		const D = require('../dev-build');
		build = build || (await D.build('golchin'));
		await D.attach(page, build);
	}
	const p = { page, errors, name, w, h: hh, touch };
	p.go = async (u) => {
		await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.querySelector('[data-stage]')?.kmprDebug, { timeout: 60000 });
		if (build) await page.evaluate((c) => document.querySelector('link[href*="games/golchin.css"]') || document.head.insertAdjacentHTML('afterbegin', `<style>${c}</style>`), fs.readFileSync(path.join(build.dir, 'css/games/golchin.css'), 'utf8'));
		await sleep(500);
	};
	await p.go(url);
	p.click = (s) => page.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, s);
	p.until = async (s, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await p.click(s)) return true; throw new Error(`missing ${s}`); };
	p.dbg = () => page.evaluate(() => { const { plan, ...d } = document.querySelector('[data-stage]').kmprDebug.dbg; return d; });
	p.plan = () => page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.dbg.plan());
	/** One real tap on the vase (over its pot). */
	p.tap = async (i) => { const q = await page.$eval(`[data-v="${i}"]`, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 14]; }); await T.tapAt(p, ...q); };
	p.wait = async (f, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(120)) if (f(await p.dbg())) return true; return false; };
	return p;
}
/** Plays a solution by taps; buds split a lift, so a move is repeated while the same flower is still in front. */
async function solve(p, gap = 90, stop = 999) {
	const way = await p.plan(), buds = (await p.dbg()).hid > 0;
	let n = 0;
	for (const [a, b] of way || []) {
		for (let g = 0; g < 4; g++) {
			const d = await p.dbg(), x = d.v[a], y = d.v[b];
			if (!x || y === null || (g && (!buds || !x.endsWith(y.slice(-1)) || y.length > 3))) break;
			await p.tap(a);
			await p.tap(b);
			await sleep(gap);
		}
		if (++n >= stop) return;
	}
}

async function solo(b, size) {
	const p = await open(b, 'a', size, undefined, 4);
	const tag = (t) => `${size} ${t}`;
	await p.until('[data-act="play"]');
	await p.until('[data-mx-card="solo"]');
	R.ok(await p.wait((d) => d.mode === 'solo' && d.v), tag('one tap on the card opens the shop'));
	await sleep(400);
	R.ok(!(await T.layout(p, '.gl')).length, tag('layout'), (await T.layout(p, '.gl')).join('; '));
	const s0 = await p.dbg();
	await solve(p, 60, 3);
	const s1 = await p.dbg();
	await p.click('[data-do="undo"]');
	const s2 = await p.dbg();
	R.ok(s1.log.length === 6 && s2.log.length === 4, tag('moves and undo'));
	await p.page.reload({ waitUntil: 'domcontentloaded' });
	await p.go('/games/golchin/');
	await p.wait((d) => d.mode === 'solo' && d.v);
	const s3 = await p.dbg();
	R.ok(s3.log === s2.log && s3.v.join() === s2.v.join(), tag('a reload continues on the same shelf'));
	await p.click('[data-do="extra"]');
	const s4 = await p.dbg();
	R.ok(s4.v.length === s0.v.length + 1 && s4.log === s3.log, tag('helper vase'));
	await p.click('[data-do="restart"]');
	await sleep(300);
	// the order: completing another flower first must be refused
	const no = await p.page.evaluate(() => document.querySelector('.gl-order i.is-now') !== null);
	R.ok(no, tag('order slip on shelf 4'));
	await solve(p);
	R.ok(await p.wait((d) => d.over && d.lvl === 5, 6000), tag('shelf solved, card shown'));
	await T.shot(p, 'golchin', 'done');
	await p.click('.gl-over [data-do="book"]');
	await sleep(400);
	const covered = () => p.page.evaluate(() => { const r = document.querySelector('.gl-book').getBoundingClientRect(); let n = 0; for (let x = r.left + 4; x < r.right - 4; x += 14) for (let y = r.top + 4; y < r.bottom - 4; y += 14) if (!document.elementsFromPoint(x, y)[0].closest('.gl-over')) n++; const z = Math.max(...[...document.querySelectorAll('.gl-s')].map((e) => +e.style.zIndex || 0)); return [n, getComputedStyle(document.querySelector('.gl-shop')).isolation, z]; });
	const cov = await covered();
	R.ok(!cov[0] && cov[1] === 'isolate', tag('no flower of the shelf lies over the book'), cov.join()); // flowers have pointer-events: none, so the layer itself is checked too
	R.ok((await p.page.$$eval('.gl-book li:not(.is-off)', (x) => x.length)) === 5, tag('five new flowers in the book'));
	await p.click('[data-do="shutbook"]');
	await p.click('[data-do="next"]');
	await p.wait((d) => !d.over);
	// a dead end of our own making is no trap: restart always works; then close the shop
	await solve(p);
	await p.wait((d) => d.over, 6000);
	const sc = (await p.dbg()).score;
	await p.click('[data-do="shut"]');
	await sleep(2500);
	const end = await p.page.evaluate(() => document.querySelector('[data-overlay]:not([hidden])')?.innerText.replace(/\s+/g, ' ') || '');
	R.ok(/قفسه/.test(end) && !/ناموفق|ممکن نیست|معتبر نیست/.test(end), tag(`closing the shop shows the score (${sc})`), end.slice(0, 200));
	R.ok(!p.errors.length, tag('no errors'), p.errors.slice(0, 2).join(' | '));
	await p.page.close();
}
/** Shelf 7: closed buds. Nothing on the page may tell the kind of a bud; they open in front and stay open after an undo. */
async function buds(b, size) {
	const p = await open(b, 'a', size, undefined, 7);
	await p.until('[data-act="play"]');
	await p.until('[data-mx-card="solo"]');
	await p.wait((d) => d.v);
	const n = (await p.dbg()).hid, drawn = await p.page.$$eval('.gl-s use[href="#gl-bud"]', (x) => x.length);
	R.ok(n > 3 && drawn === n, `${size} shelf 7 has closed buds`, `${n} / ${drawn}`);
	await solve(p, 60, 4);
	const h = (await p.dbg()).hid;
	await p.click('[data-do="restart"]');
	R.ok(h < n && (await p.dbg()).hid === h, `${size} an opened bud stays open after a restart`, `${n} → ${h}`);
	await solve(p, 60);
	R.ok(await p.wait((d) => d.over && d.lvl === 8, 6000), `${size} shelf with buds solved by taps`);
	R.ok(!p.errors.length, `${size} buds: no errors`, p.errors.join(' | '));
	await p.page.close();
}
/** Shelf 21 without undo: the three achievements of the long run. */
async function honours(b, size) {
	const p = await open(b, 'a', size, undefined, 21);
	await p.until('[data-act="play"]');
	await p.until('[data-mx-card="solo"]');
	await p.wait((d) => d.v);
	await solve(p, 60);
	await p.wait((d) => d.over, 6000);
	const got = await p.page.evaluate(() => JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.golchin.ach);
	R.ok(['order', 'one_breath', 'shelf20', 'book_half'].every((x) => got.includes(x)), 'achievements unlock', got.join());
	await p.page.close();
}
async function race(b, sa, sb) {
	const A = await open(b, 'a', sa);
	await A.until('[data-act="play"]');
	await A.until('[data-mx-card="online"]');
	await A.until('[data-mx="create"]');
	await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
	const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url), B = await open(b, 'b', sb, link.replace(/^https?:\/\/[^/]+/, ''));
	const tag = (t) => `online ${sa}/${sb}: ${t}`;
	R.ok((await A.wait((d) => d.mode === 'online' && d.v)) && (await B.wait((d) => d.mode === 'online' && d.v)), tag('both in'));
	R.ok((await A.dbg()).v.join() === (await B.dbg()).v.join(), tag('same shelf'));
	await A.wait((d) => !d.wait, 9000);
	await B.wait((d) => !d.wait, 9000);
	await sleep(300);
	for (const p of [A, B]) R.ok(!(await T.layout(p, '.gl')).length, tag(`layout ${p.name}`), (await T.layout(p, '.gl')).join('; '));
	await solve(B, 120); // B does one shelf
	await B.wait((d) => d.k === 1, 6000);
	await sleep(1500);
	const seen = await A.page.$$eval('.gl-vine:not(.is-me) u.is-on', (x) => x.length);
	R.ok(seen === 5, tag('A sees five bouquets of B'), String(seen));
	for (let k = 0; k < 3; k++) {
		await A.wait((d) => d.k === k && d.v && !d.busy, 8000);
		await sleep(400);
		if (k === 1) await Promise.all([T.shot(A, 'golchin', 'race'), T.shot(B, 'golchin', 'race')]);
		await solve(A, 130);
	}
	const res = (p) => p.page.waitForSelector('[data-layer]:not([hidden]) [data-mx="rematch"]', { timeout: 12000 }).then(() => p.page.$eval('[data-layer]', (e) => e.innerText.replace(/\s+/g, ' ')), () => '');
	const [ra, rb] = [await res(A), await res(B)];
	R.ok(/بردی/.test(ra) && /این بار نشد/.test(rb), tag('results'), `${ra.slice(0, 90)} | ${rb.slice(0, 90)}`);
	await A.click('[data-mx="rematch"]');
	await sleep(1200);
	await B.click('[data-mx="rematch"]');
	R.ok((await A.wait((d) => d.k === 0 && d.log === '' && !d.done)) && (await B.wait((d) => d.k === 0 && d.log === '')), tag('rematch deals new shelves'));
	await B.page.close();
	R.ok(!A.errors.length && !B.errors.length, tag('no errors'), [...A.errors, ...B.errors].slice(0, 2).join(' | '));
	await A.page.goto('about:blank').catch(() => {});
}

(async () => {
	G = await import(pathToFileURL(path.join(THEME, 'javascript/games/engines/golchin-rules.js')).href);
	let b = null;
	try {
		if (all || args.includes('--rules')) rules();
		if (all || args.includes('--api')) await api();
		const sizes = all ? ['p360', 'p390', 'l844', 'd1280'] : args.filter((a) => !a.startsWith('--'));
		if (sizes.length) b = await T.launch();
		for (const s of sizes) await solo(b, s);
		if (sizes.length) await buds(b, sizes[0]);
		if (sizes.length) await honours(b, sizes[0]);
		if (sizes.length) await race(b, sizes[0], sizes[sizes.length - 1]);
		if (sizes.length > 2) await race(b, sizes[1], sizes[2]);
	} catch (e) {
		R.ok(false, 'stopped', e.stack);
	}
	R.done();
	if (b) b.process().kill('SIGKILL');
	process.exit();
})();
