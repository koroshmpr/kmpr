/**
 * The way through a game like in an app: hub → start page → play → leave → continue → another game → back.
 * node flow.test.js <p390|p360|l844|d1280> <arcade|match>   (WP_BASE = another address)
 * «خروج», «back» and Esc lead to the start page of the same game, one more «back» to the page before; nothing covers the buttons.
 */
const puppeteer = require('puppeteer-core');
const [size = 'p390', part = 'arcade'] = process.argv.slice(2);
const BASE = process.env.WP_BASE || 'http://localhost:10039';
const VP = { p390: [390, 844], p360: [360, 640], l844: [844, 390], d1280: [1280, 800] }[size];
const phone = size[0] !== 'd';
let bad = 0;
const ok = (c, t, x = '') => (c || bad++, console.log(`${c ? 'ok  ' : 'BAD '} ${size} ${part}: ${t}${c ? '' : ` ${typeof x === 'string' ? x : JSON.stringify(x)}`}`));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
	const b = await puppeteer.launch({ headless: 'new', executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--no-sandbox', '--mute-audio', '--disable-features=Prerender2'] });
	const end = (t) => (t && ok(false, t), console.log(bad ? `${bad} BAD` : 'all ok'), b.process().kill('SIGKILL'), process.exit(bad ? 1 : 0));
	setTimeout(() => end('time is up'), 100000);
	const g = await b.newPage();
	await g.setViewport({ width: VP[0], height: VP[1], isMobile: phone, hasTouch: phone });
	await g.evaluateOnNewDocument(() => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id: 'aaaaaaaa-9999-4999-8999-aaaaaaaaaaaa', nickname: 'QC flow' })));
	const err = [];
	g.on('pageerror', (e) => err.push(e.message));
	const look = () =>
		g.evaluate(() => {
			const seen = (e) => {
				if (!e) return false;
				const r = e.getBoundingClientRect();
				return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
			};
			// the whole button can be pressed: nothing lies over its middle or its edges
			const free = (e) => {
				const r = e.getBoundingClientRect();
				return [[0.5, 0.5], [0.5, 0.08], [0.5, 0.92], [0.06, 0.5], [0.94, 0.5]].every(([x, y]) => e.contains(document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)));
			};
			const q = (s) => document.querySelector(s);
			const shell = q('[data-game-shell]');
			const o = q('[data-overlay]');
			return {
				at: location.pathname,
				state: shell ? shell.dataset.state : '',
				focus: document.documentElement.classList.contains('game-focus'),
				start: seen(o) && o.classList.contains('game-shell__overlay--start'),
				bar: seen(q('.game-shell__bar')),
				dock: seen(q('.gdock')),
				poster: seen(q('.game-shell__poster')),
				acts: o ? [...o.querySelectorAll('[data-act]')].filter(seen).map((e) => `${e.dataset.act}:${e.textContent.trim()}`) : [],
				covered: [...document.querySelectorAll(o && !o.hidden ? '[data-overlay] [data-act]' : '.gnav')].filter(seen).filter((e) => !free(e)).map((e) => e.textContent.trim()),
				bars: [...document.querySelectorAll('.gnav')].filter(seen).map((e) => e.dataset.act || 'x'),
				wide: document.documentElement.scrollWidth - innerWidth,
				y: scrollY,
			};
		});
	const until = async (f, ms = 9000) => {
		const t = Date.now();
		let s;
		while (Date.now() - t < ms) {
			s = await look().catch(() => null);
			if (s && f(s)) return s;
			await w(60);
		}
		return s || {};
	};
	const tap = async (sel) => {
		const h = await g.evaluateHandle((s) => [...document.querySelectorAll(s)].find((e) => e.getClientRects().length), sel);
		const e = h.asElement();
		if (!e) return ok(false, `nothing to press: ${sel}`);
		await e.evaluate((x) => x.scrollIntoView({ block: 'nearest' }));
		phone ? await e.tap() : await e.click();
	};
	const back = () => g.evaluate(() => void setTimeout(() => history.back(), 0)).then(() => w(80));
	const pic = (n) => (process.env.PICS ? g.screenshot({ path: `${process.env.PICS}/${size}-${part}-${n}.png` }) : 0);
	const fresh = (s) => s.state === 'idle' && s.start && !s.focus && !s.bar && s.poster && s.acts.length === 1 && s.acts[0].startsWith('play');
	const waits = (s) => s.state === 'paused' && s.start && !s.focus && !s.bar && s.poster && s.acts.map((a) => a.split(':')[0]).join() === 'resume,fresh';
	const dockOk = (s) => s.dock === (size !== 'l844');

	const A = part === 'match' ? 'hokm' : 'neon-snake';
	const B = part === 'match' ? 'xo' : 'hex-hunter';
	await g.goto(`${BASE}/games/`, { waitUntil: 'load' });
	await w(1200);
	const open = async (slug) => {
		const sel = `main a[href*="/games/${slug}/"]`;
		await g.waitForSelector(sel, { timeout: 8000 });
		await g.$eval(sel, (x) => x.scrollIntoView({ block: 'center', behavior: 'instant' }));
		await w(300);
		await tap(sel);
		return until((s) => s.at.includes(slug) && s.start && s.state && s.state !== 'loading' && !s.covered.length);
	};
	let s = await open(A);
	ok(fresh(s) && dockOk(s) && !s.covered.length, 'the start page is ready, its button is free', s);
	await tap('[data-act="play"]');
	s = await until((x) => x.state === 'running');
	ok(s.focus && s.bar && !s.dock && !s.start, 'playing: the bar is there, the dock is not', s);
	await w(500);
	await pic('play');
	if (part === 'match') ok(!s.bars.includes('mode') && !s.bars.includes('restart'), 'nothing to change or restart before a mode is chosen', s.bars);
	await tap('[data-act="exit"]');
	s = await until(fresh);
	ok(fresh(s) && dockOk(s) && s.y < 5, '«خروج» right away: the start page again, nothing kept', s);

	await tap('[data-act="play"]');
	await until((x) => x.state === 'running');
	if (part === 'match') {
		await w(400);
		await tap('[data-mx-variant]');
		await w(250);
		await tap('[data-mx-card="ai"]');
		await w(250);
		await tap('[data-mx="ai"]');
		await w(2500);
		s = await look();
		ok(s.bars.includes('mode') && s.bars.includes('restart') && !s.covered.length, 'at the table: «حالت» and «از نو» are there', s);
		await tap('.gnav[data-act="restart"]');
		s = await until((x) => x.state === 'paused');
		ok(s.focus && s.acts.map((a) => a.split(':')[0]).join() === 'again,resume', '«از نو» asks first', s);
		await pic('ask');
		await tap('[data-overlay] [data-act="resume"]');
		s = await until((x) => x.state === 'running');
		ok(s.state === 'running' && s.focus, '«نه» goes on with the same game', s);
	} else {
		// the snake waits for its first step: from there on it is a round worth keeping
		const f = await g.$eval('[data-stage]', (e) => ((r) => [r.x + r.width / 2, r.y + r.height / 2])(e.getBoundingClientRect()));
		if (phone) {
			await g.touchscreen.touchStart(f[0], f[1]);
			await g.touchscreen.touchMove(f[0] - 40, f[1]);
			await g.touchscreen.touchMove(f[0] - 90, f[1]);
			await g.touchscreen.touchEnd();
		} else await g.keyboard.press('ArrowUp');
		await w(1200);
		await tap('.gnav[data-act="pause"]');
		s = await until((x) => x.state === 'paused');
		ok(s.focus && !s.start && !s.covered.length && s.acts[0].startsWith('resume'), '«توقف» stays in the game', s);
		await pic('pause');
	}
	await tap('[data-act="exit"]');
	s = await until(waits);
	ok(waits(s) && dockOk(s) && !s.covered.length && s.wide < 1, '«خروج» in the middle: start page with «ادامه بازی»', s);
	await w(450);
	await pic('waits');
	await tap('[data-act="resume"]');
	s = await until((x) => x.state === 'running');
	ok(s.focus && s.bar && !s.start && !s.poster, '«ادامه بازی» goes on, full screen', s);
	await w(300);
	await back();
	s = await until(waits);
	ok(waits(s) && s.at.includes(A), '«back» while playing = «خروج»', s);
	if (!phone) {
		await tap('[data-act="resume"]');
		await until((x) => x.state === 'running');
		await g.keyboard.press('Escape');
		s = await until(waits);
		ok(waits(s), 'Esc = «خروج»', s);
	}
	await back();
	s = await until((x) => x.at === '/games/');
	ok(s.at === '/games/', 'one more «back»: the game center', s);
	await w(700);
	s = await open(A);
	ok(waits(s), 'opened again: the unfinished game waits on the start page', s);
	if (part === 'match') {
		await tap('[data-act="fresh"]');
		await w(500);
		s = await look();
		ok(s.state === 'running' && (await g.$('[data-mx="continue"]')), '«بازی تازه» shows the choices, the old game is still there', s);
		await tap('[data-mx="continue"]');
		await w(300);
		await g.reload({ waitUntil: 'load' });
		s = await until((x) => x.state === 'running');
		ok(s.state === 'running' && s.focus && !s.start, 'reloaded at the table: straight back to it', s);
	} else {
		await tap('[data-act="resume"]');
		await until((x) => x.state === 'running');
	}
	// another game from inside this one
	await tap('.gnav[data-gh-switch]');
	await w(600);
	await tap(`#gh-switcher a[href*="/games/${B}/"]`);
	s = await until((x) => x.at.includes(B) && x.start && x.state === 'idle' && !x.covered.length);
	ok(fresh(s), 'the next game from the bar: its start page', s);
	await back();
	s = await until((x) => x.at.includes(A) && waits(x) && !x.covered.length);
	ok(waits(s), '«back»: the first game waits where it was left', s);
	await back();
	s = await until((x) => x.at === '/games/', 5000);
	ok(s.at === '/games/', 'and one more: the game center (no dead press)', s);
	ok(!err.length, 'no script errors', err);
	end();
})();
