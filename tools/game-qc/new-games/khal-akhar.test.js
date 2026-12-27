/**
 * «خال آخر». Run: NODE_PATH=../../korosh-qc/node_modules node khal-akhar.test.js <part> [size]
 *   --rules   PHP rules (khal-akhar-rules.php), and rules.js plays the same matches again · no browser
 *   --api     the table over REST: secrets, wrong turn, old number, late and silent players, leaving, time, manual end · no browser
 *   solo | local | online  <p360|p390|l844|d1280>   whole matches in the browser (each about a minute)
 *   people    online with two, three and four real people, no robots: join by link, play a match to its end, everybody sees the same
 *   ranked    three real minutes alone: the server has to take the score (3:30 minutes, run it in the background)
 *   shots     the pictures in public/images/arcade/shots
 * QC_DEV=khal-akhar tests the sources without a build. Test rooms and players are deleted at the end.
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('./_lib');
const { sleep } = T;
const args = process.argv.slice(2);
const part = (args.find((a) => /^--(rules|api)$|^(solo|local|online|people|ranked|shots)$/.test(a)) || '--rules').replace('--', '');
const sizeName = args.find((a) => T.SIZES.some((s) => s[0] === a)) || 'p390';
const size = T.SIZES.find((s) => s[0] === sizeName);
const other = T.SIZES.find((s) => s[0] === (sizeName === 'd1280' ? 'p360' : 'd1280'));
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const wp = (code, env = {}) => execFileSync('sh', ['../../tools/accounts-qc/wp.sh', code], { cwd: THEME, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 28 });
// own players per run: two runs side by side must not tidy up each other's rooms
const PID = `aaaaaaaa-9999-4999-8999-00000ca${String(process.pid % 1e4).padStart(4, '0')}`;
const ID = { a: PID + '1', b: PID + '2', c: PID + '3', d: PID + '4' };
const tidy = () => wp(`global $wpdb; echo $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine = 'khal-akhar' AND players LIKE '%${PID}%'"); foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) { $wpdb->query("DELETE FROM $t WHERE player_id LIKE '${PID}%'"); }`);
const freeRate = () => /localhost/.test(T.BASE) && wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'");`);
/** Changes the state of a running table in the database. */
const near = (code, state) => wp(`global $wpdb; $r = kmpr_room_get('${code}'); $s = json_decode('${JSON.stringify(state)}', true) + $r['state']; $wpdb->update(kmpr_games_rooms_table(), array('state' => wp_json_encode($s), 'version' => $r['version'] + 1), array('id' => $r['id']));`);
const raw = (code) => JSON.parse(wp(`echo wp_json_encode(kmpr_room_get('${code}'));`));
/** The theme has no package type, so node only reads the file as .mjs. */
const rulesJs = async (k) => {
	const f = path.join(T.OUT, `khal-${k}.mjs`);
	fs.copyFileSync(path.join(THEME, 'javascript/games/engines/khal-akhar/rules.js'), f);
	const m = await import(f);
	fs.unlinkSync(f);
	return m;
};
const OPEN = ['ph', 'm', 'aim', 'val', 'seats', 'turn', 'st', 'hand', 'side', 'pts', 'hit', 'tn', 'stop', 'over', 'win', 'n', 'log', 'sh', 'until', 'dl', 'left'];

const parts = {
	async rules(R) {
		const file = path.join(T.OUT, 'khal-dump.json');
		const out = wp('ini_set("memory_limit", "512M"); require WP_CONTENT_DIR . "/tools/game-qc/new-games/khal-akhar-rules.php";', { CH_DUMP: file });
		R.ok(/all passed/.test(out) && !/FAIL|Warning|Notice|Fatal/.test(out), 'PHP rules', (out.match(/^.*(FAIL|Warning|Notice|Fatal).*$/m) || [`${(out.match(/PASS/g) || []).length} checks; ${out.match(/\d+ turns.*/)}`])[0]);
		const J = await rulesJs('rules');
		const list = JSON.parse(fs.readFileSync(file, 'utf8'));
		let [bad, steps, first] = [0, 0, ''];
		for (const m of list) {
			const packs = m.packs.map((x) => x.split(',').map(Number));
			const s = J.newMatch({ seats: m.seats, aim: m.aim, val: m.val, deck: packs.shift() });
			for (const x of m.steps) {
				if (x[0] === 'stop') {
					J.stop(s);
					continue;
				}
				J.guess(s, x[0], { late: !!x[1], pack: () => packs.shift() });
				steps++;
				const got = JSON.stringify([s.log.at(-1), s.turn, s.st, s.hand, s.side, s.pts, s.hit, s.tn, s.n, s.sh, s.over, s.win]);
				if (got !== x[2]) {
					bad++;
					first ||= `${got}  ≠  ${x[2]}`;
				}
			}
			if (s.over !== m.end.over || s.win.join() !== m.end.win.join()) bad++;
		}
		R.ok(!bad && list.length === 900, 'rules.js arrives at the same state after every card', bad ? `${bad} differ: ${first}` : `${list.length} matches, ${steps} cards`);
		// how long a match takes with the times of the engine and a sensible player who thinks 1–2 seconds
		const show = [1.44, 1.58, 1.82, 2.4];
		const long = (np, aim, val) => {
			const all = [];
			for (let i = 0; i < 1500; i++) {
				const s = J.newMatch({ seats: [0, 1, 2, 3].slice(0, np), aim, val, deck: J.shuffled() });
				let t = 1;
				while (!s.over) {
					t += show[s.st] + 0.9 + s.st * 0.35;
					J.guess(s, J.sensible(s), { late: t >= val * 60 });
					if (s.log.at(-1)[4] !== 2 && !s.st) t += np > 1 ? 1.3 : 0.9;
				}
				all.push(t / 60);
			}
			all.sort((a, b) => a - b);
			return `${all[750].toFixed(1)} (${all[150].toFixed(1)}–${all[1350].toFixed(1)})`;
		};
		for (const np of [2, 3, 4]) R.note(`${np} players, minutes (middle, 10–90 %): ${J.CHOICES.pts.map((v) => `${v} pts ${long(np, 0, v)}`).join(' · ')} · 5 min ${long(np, 1, 5)}`);
		const free = [0, 0];
		const s = J.newMatch({ seats: [0], aim: 2, val: 0, deck: J.shuffled() });
		for (let i = 0; i < 200000; i++) {
			J.guess(s, J.sensible(s));
			if (!s.st && s.log.at(-1)[4] !== 2) free[s.log.at(-1)[4]]++;
		}
		R.note(`a sensible player finishes ${((free[1] / (free[0] + free[1])) * 100).toFixed(1)} % of the turns`);
		fs.unlinkSync(file);
	},

	async api(R) {
		freeRate();
		const game = Number(wp(`echo get_posts(array('post_type'=>'game','post_status'=>'any','meta_key'=>'game_engine','meta_value'=>'khal-akhar','fields'=>'ids','numberposts'=>1))[0];`));
		const seen = [];
		const call = async (method, url, body, token) => {
			const res = await (await fetch(`${T.BASE}/wp-json/kmpr/v1/games/${url}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined })).json();
			seen.push(res);
			return res;
		};
		const who = (k) => ({ player_id: ID[k], nickname: 'QC ' + k, avatar: 'bot:20' });
		const mk = async (opts = {}, two = true) => {
			const a = await call('POST', 'khal-akhar', { game, ...who('a') });
			const t = { code: a.code, a: a.token };
			if (two) t.b = (await call('POST', `khal-akhar/${a.code}/join`, who('b'))).token;
			t.mv = (k, m) => call('POST', `khal-akhar/${t.code}/move`, { move: m, v: 0 }, t[k]);
			t.get = (k = 'a', v = 0) => call('GET', `khal-akhar/${t.code}?v=${v}`, null, t[k]);
			for (const [k, v] of Object.entries(opts)) await t.mv('a', { a: 'opts', [k]: v });
			return t;
		};
		const of = (v) => (v.state.turn === 0 ? 'a' : 'b');

		/* lobby */
		let t = await mk({}, false);
		const alone = await t.mv('a', { a: 'start' });
		t.b = (await call('POST', `khal-akhar/${t.code}/join`, who('b'))).token;
		const l = await Promise.all([t.mv('b', { a: 'opts', aim: 1 }), t.mv('b', { a: 'start' }), t.mv('a', { a: 'opts', pts: 4 }), t.mv('a', { a: 'opts', size: 9 }), t.mv('a', { a: 'guess', g: 0, n: 0 })]);
		R.ok(alone.code === 'few' && l.map((x) => x.code).join() === 'host,host,move,move,move', 'lobby: only the host sets and starts, only known values, not alone', [alone.code, ...l.map((x) => x.code)].join());
		const gen = await call('GET', `rooms/${t.code}`);
		R.ok(gen.engine === 'khal-akhar' && /room=/.test(gen.share || ''), 'the general address of a room knows this table', JSON.stringify([gen.engine, gen.share]));

		/* turn, number, guess */
		let v = await t.mv('a', { a: 'start' });
		R.ok(v.ok && v.state.ph === 'play' && v.state.seats.length === 2 && v.state.left === 52 && v.state.aim === 0 && v.state.val === 2, 'the match starts: first to two points, a full pack');
		const [now, wait] = of(v) === 'a' ? ['a', 'b'] : ['b', 'a'];
		const bad = [await t.mv(wait, { a: 'guess', g: 0, n: 0 }), await t.mv(now, { a: 'guess', g: 0, n: 5 }), await t.mv(now, { a: 'guess', g: 2, n: 0 }), await t.mv(now, { a: 'guess', n: 0 }), await call('POST', `khal-akhar/${t.code}/move`, { move: { a: 'guess', g: 0, n: 0 } }, 'nope'), await t.mv(now, { a: 'end' }), await t.mv(now, { a: 'deck' })];
		R.ok(bad.map((x) => x.code).join() === 'turn,stale,move,move,auth,' + (now === 'a' ? 'move' : 'host') + ',move' && (await t.get()).state.n === 0, 'wrong turn, old number, unknown guess, wrong token, ending a match with an aim: refused, no card is turned', bad.map((x) => x.code).join());
		const next = raw(t.code).state.deck.at(-1);
		const twice = await Promise.all([t.mv(now, { a: 'guess', g: 0, n: 0 }), t.mv(now, { a: 'guess', g: 0, n: 0 })]);
		v = await t.get(now);
		R.ok(twice.filter((x) => x.ok).length === 1 && v.state.n === 1 && v.state.log[0][3] === next, 'a double tap turns one card, the top one of the pack', twice.map((x) => x.code || 'ok').join());

		/* a whole match; what the server says is enough to play it */
		freeRate();
		const J = await rulesJs('api');
		let cards = 0;
		while (!v.state.over && cards < 700) {
			const s = v.state;
			v = await t.mv(of(v), { a: 'guess', g: J.sensible(s), n: s.n });
			if (!v.ok) break;
			cards++;
		}
		R.ok(v.state && v.state.over && Math.max(...v.state.pts) >= 2 && v.state.tn[0] === v.state.tn[1] && v.state.win.join() === J.winners(v.state).join() && v.status === 'finished', 'a whole match over REST: two points, equal turns, the right winner', JSON.stringify([cards, v.state?.pts, v.state?.hit, v.state?.tn, v.state?.win]));
		R.ok((await t.mv('a', { a: 'guess', g: 0, n: v.state.n })).code === 'over', 'no card after the end');
		const again = await t.mv('b', { a: 'again' });
		R.ok(again.state.ph === 'lobby' && again.players.length === 2 && (await t.mv('a', { a: 'again' })).ok, 'rematch: both are back in the lobby with their settings');

		/* silent player */
		v = await t.mv('a', { a: 'start' });
		near(t.code, { turn: 0, seats: [0, 1], dl: 1, st: 0 });
		v = await t.get('b');
		const e1 = v.state.log.at(-1);
		R.ok(v.state.n >= 1 && e1[5] === 1 && e1[0] === 0 && !v.players[0].auto, 'time is up: the server guesses once for them', JSON.stringify(v.state.log));
		near(t.code, { turn: 0, dl: 0, st: 0, hand: [], side: [] });
		v = await t.get('b');
		const short = v.state.dl - v.now;
		near(t.code, { dl: 1 });
		v = await t.get('b');
		R.ok(short > 5 && short < 10 && v.players[0].auto, 'silent just now: only a short time; twice in a row: the house stays', `${short.toFixed(1)} s`);
		v = await t.mv('a', { a: 'back' });
		R.ok(v.ok && !v.players[0].auto, '«خودم بازی می‌کنم» gives the chair back');
		near(t.code, { turn: 0, dl: 0, st: 0, hand: [], side: [] });
		v = await t.get('a');
		R.ok(v.state.dl - v.now > 16 && v.state.dl - v.now < 20, 'a new decision has the full time', (v.state.dl - v.now).toFixed(1));

		/* leaving and coming back */
		await call('POST', `khal-akhar/${t.code}/leave`, {}, t.b);
		near(t.code, { turn: 1, dl: 0, wt: 0, st: 0, hand: [], side: [] });
		v = await t.get('a');
		R.ok(v.players[1].left && v.state.log.some((e) => e[0] === 1 && e[5] === 1) && v.state.turn === 0, 'somebody left: the house plays their turn and the match goes on');
		const back = await call('POST', `khal-akhar/${t.code}/join`, who('b'));
		R.ok(back.seat === 1 && !back.players[1].left, 'back again: the same chair');
		R.ok((await call('POST', `khal-akhar/${t.code}/join`, who('c'))).code === 'full', 'a third person has no chair in a match of two');

		/* time on the clock of the server */
		freeRate();
		t = await mk({ aim: 1, min: 3 });
		v = await t.mv('a', { a: 'start' });
		R.ok(v.state.until - v.now > 178 && v.state.until - v.now < 186, 'three minutes on the clock of the server', (v.state.until - v.now).toFixed(1));
		const w1 = v.state.seats[0];
		near(t.code, { until: 1 });
		v = await t.get();
		R.ok(!v.state.over, 'time is up before the round: the round is still played');
		for (let i = 0; i < 40 && !v.state.over; i++) v = await t.mv(of(v), { a: 'guess', g: J.sensible(v.state), n: v.state.n });
		R.ok(v.state.over && v.state.tn[0] === 1 && v.state.tn[1] === 1 && v.state.log.at(-1)[0] !== w1, 'both had their turn, then it was over', JSON.stringify(v.state.tn));

		/* manual end */
		t = await mk({ aim: 2 });
		v = await t.mv('a', { a: 'start' });
		const early = await t.mv('a', { a: 'end' });
		for (let i = 0; i < 60 && !(v.state.tn[0] && v.state.tn[1] && v.state.turn === v.state.seats[1]); i++) v = await t.mv(of(v), { a: 'guess', g: J.sensible(v.state), n: v.state.n });
		const guest = await t.mv('b', { a: 'end' });
		const stop = await t.mv('a', { a: 'end' });
		R.ok(early.code === 'move' && guest.code === 'host' && stop.ok && stop.state.stop && !stop.state.over, 'only the host ends an open match, not before the first round, and the round is finished', [early.code, guest.code].join());
		v = stop;
		for (let i = 0; i < 40 && !v.state.over; i++) v = await t.mv(of(v), { a: 'guess', g: J.sensible(v.state), n: v.state.n });
		R.ok(v.state.over && v.state.tn[0] === v.state.tn[1], 'then the result', JSON.stringify(v.state.tn));

		/* robots, a late friend, reactions */
		t = await mk({ size: 4, bots: 1 });
		v = await t.mv('a', { a: 'start' });
		near(t.code, { seats: [0, 1, 2, 3], turn: 2, dl: 0, wt: 0, st: 0, hand: [], side: [] });
		v = await t.get();
		R.ok(v.state.seats.length === 4 && v.state.log.filter((e) => e[5] === 2).length > 0, 'two robots on the empty chairs guess in their turn', JSON.stringify(v.state.log.map((e) => e.join(':'))));
		const c = await call('POST', `khal-akhar/${t.code}/join`, who('c'));
		R.ok(c.ok && c.seat === 2 && c.players.length === 3, 'a late friend takes the chair of a robot');
		const r1 = await call('POST', `khal-akhar/${t.code}/react`, { r: 'bravo' }, t.b);
		const r2 = await call('POST', `khal-akhar/${t.code}/react`, { r: 'bravo' }, t.b);
		const r3 = await t.get('a');
		R.ok(r1.ok && r2.code === 'rate' && r3.re[1][0] === 'bravo' && !r3.re[0], 'reactions: one every few seconds, the others get it', JSON.stringify(r3.re));

		/* secrets */
		const leaks = new Set();
		seen.forEach((x) => {
			if (x.state && x.state.ph === 'play') Object.keys(x.state).forEach((k) => OPEN.includes(k) || leaks.add(k));
			if (/deck|"th"|"pid"|aaaaaaaa-9999/.test(JSON.stringify(x))) leaks.add('text');
		});
		R.ok(!leaks.size, `no answer of the server tells about the pack, tokens or player ids (${seen.length} answers)`, [...leaks].join());
	},
};

/* ---------- browser ---------- */
async function browser(R) {
	const b = await T.launch();
	const all = [];
	let dev = null;
	const S = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, s = d?._s, n = d?._net; return s && JSON.parse(JSON.stringify({ ph: d._phase, turn: s.turn, st: s.st, hand: s.hand, side: s.side, seats: s.seats, pts: s.pts, hit: s.hit, tn: s.tn, over: s.over, win: s.win, n: s.n, m: s.m, aim: s.aim, val: s.val, deck: s.deck.length, ...(n ? { me: n.me, bad: n.bad, vn: n.V?.n } : {}) })); });
	const person = async (k, url, sz = size, fast = 1) => {
		const page = await (await b.createBrowserContext()).newPage();
		const [name, w, h, touch] = sz;
		const p = { page, name, w, h, touch, k, errors: [] };
		all.push(p);
		page.on('pageerror', (e) => p.errors.push(String(e.stack || e.message).slice(0, 700)));
		page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && p.errors.push(m.text()));
		page.on('dialog', (d) => d.accept().catch(() => {}));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
		await page.evaluateOnNewDocument((id, nickname, fast) => {
			if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: nickname === 'سارا' ? 200 : 20 } }));
			if (fast > 1) {
				const [st, si, now] = [window.setTimeout, window.setInterval, performance.now.bind(performance)];
				window.setTimeout = (f, ms, ...x) => st(f, (ms || 0) / fast, ...x);
				window.setInterval = (f, ms, ...x) => si(f, (ms || 0) / fast, ...x);
				performance.now = () => now() * fast;
				const an = Element.prototype.animate;
				Element.prototype.animate = function (f, o) { const a = an.call(this, f, o); a.playbackRate = fast; return a; };
			}
		}, ID[k], { a: 'سارا', b: 'بابک', c: 'نیما', d: 'مینا' }[k], fast);
		if (process.env.QC_DEV) {
			const D = require('../dev-build');
			await D.attach(page, (dev ||= await D.build('khal-akhar')));
		}
		p.go = async (u) => {
			await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 120000 });
			await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
			await sleep(500);
			await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		};
		await p.go(url);
		return p;
	};
	const has = (p, sel, ms = 12000) => p.page.waitForSelector(sel, { timeout: ms, visible: true }).then(() => true, () => false);
	const tap = async (p, sel) => {
		if (!(await has(p, sel))) throw new Error(`missing ${sel} (${p.k})`);
		await T.tapSel(p, sel);
		await sleep(220);
	};
	const text = (p, sel) => p.page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
	const until = async (p, fn, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await S(p); if (s && fn(s)) return s; await sleep(50); } return null; };
	const shot = (p, label) => T.shot(p, 'khal', label);
	const unlocked = (p) => p.page.evaluate(() => ((JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games || {})['khal-akhar']?.ach || []).join());
	const START = '[data-overlay]:not([hidden]) [data-act="play"]';
	/** Taps by itself: what a sensible player says; `win` = share of the guesses that look into the pack (only on this device). */
	const auto = (p, on = true, win = 0, gap = 90) => p.page.evaluate((on, win, gap) => {
		clearInterval(window.qcAuto);
		if (!on) return;
		window.qcAuto = setInterval(() => {
			const d = document.querySelector('[data-stage]').kmprDebug, s = d._s;
			if (!s || d._phase !== 'ask' || !document.querySelector('.ch-btns.is-on')) return;
			const r = (c) => c % 13, c = s.deck.at(-1);
			let g = Math.random() < 0.5 ? 0 : 1;
			if (s.st === 1) g = r(s.hand[0]) < 6 ? 1 : 0;
			if (s.st === 2) g = Math.abs(r(s.hand[0]) - r(s.hand[1])) - 1 > 5 ? 0 : 1;
			if (s.st === 3) g = Math.floor(Math.random() * 4);
			if (!d._net && Math.random() < win) g = [0, 1, 2, 3].find((x) => d._r.verdict(s.st, x, s.hand, c) === 1) ?? g;
			document.querySelector(`.ch-btn[data-g="${g}"]`).click();
		}, gap);
	}, on, win, gap);
	const fits = async (p, label) => {
		const f = await T.layout(p, '.ch');
		f.push(...(await p.page.evaluate(() => {
			const out = [], box = (e) => e.getBoundingClientRect(), vis = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length);
			const st = box(document.querySelector('[data-stage]')), hit = (a, b, m = 1) => a.right > b.left + m && a.left < b.right - m && a.bottom > b.top + m && a.top < b.bottom - m;
			const z = { top: box(document.querySelector('.ch-top')), ask: box(document.querySelector('.ch-ask')) };
			vis('.ch-who, .ch-spot, .ch-btn, .ch-stand, .ch-mat, .ch-sign > *, .ch-q, .mx-foot [data-status], .mx-foot button').forEach((e) => { const r = box(e); if (r.left < st.left - 1 || r.right > st.right + 1 || r.top < st.top - 1 || r.bottom > st.bottom + 1) out.push(`outside: ${e.className.slice(0, 20)}`); });
			vis('.ch-mat, .ch-stand__svg, .ch-sign > *').forEach((e) => { if (hit(box(e), z.top, 3)) out.push(`under the awning: ${e.getAttribute('class')}`); });
			vis('.ch-spot').forEach((e) => { if (hit(box(e), z.ask, 3)) out.push('place over the question'); });
			if (vis('.ch-mat')[0] && hit(box(vis('.ch-mat')[0]), box(vis('.ch-stand')[0]), 6)) out.push('mat over the box');
			vis('.ch-who').forEach((e) => { const [n, s] = [e.querySelector('b'), e.querySelector('strong')].map(box); if (hit(n, s)) out.push('points over the name'); });
			vis('.ch-who small, .ch-spot small, .ch-btn b, .ch-q').forEach((e) => { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`cut off: ${e.textContent.slice(0, 16)}`); });
			return out;
		})));
		R.ok(!f.length, `fits: ${label}`, [...new Set(f)].join(' | '));
	};
	const layerFits = async (p, label, sel = '[data-layer]:not([hidden]), [data-sheet]:not([hidden])') => {
		const f = await p.page.evaluate((sel) => {
			const l = document.querySelector(sel);
			if (!l) return ['no sheet'];
			const bad = [...l.querySelectorAll('button,a,input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 41.5 || r.right > innerWidth + 1 || r.left < -1); }).map((e) => `${e.textContent.trim().slice(0, 14)} ${Math.round(e.getBoundingClientRect().height)}`);
			return [...bad, ...(l.scrollWidth > l.clientWidth + 1 ? ['layer x-scroll'] : []), ...(document.documentElement.scrollWidth > innerWidth + 1 ? ['page x-scroll'] : [])];
		}, sel);
		R.ok(!f.length, `fits: ${label}`, f.join(' | '));
	};
	const right = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, s = d._s; return [0, 1, 2, 3].map((x) => d._r.verdict(s.st, x, s.hand, s.deck.at(-1))); });

	const todo = {
		async solo() {
			const A = await person('a', '/games/khal-akhar/', size, 5);
			await tap(A, START);
			await layerFits(A, 'first sheet');
			await shot(A, 's0modes');
			await tap(A, '[data-mx-card="solo"]');
			await layerFits(A, 'solo sheet');
			await shot(A, 's1set');
			R.ok(await A.page.$eval('[data-min="3"]', (e) => e.getAttribute('aria-pressed') === 'true'), 'three minutes is the first choice');
			await tap(A, '[data-begin]');
			let s = await until(A, (x) => x.ph === 'ask', 5000);
			R.ok(s && s.aim === 1 && s.val === 3 && s.deck === 52, 'the match starts');
			await fits(A, 'first question');
			// one full turn by real taps; every stage asks its own question
			const words = [];
			for (let i = 0; i < 30; i++) {
				s = await until(A, (x) => x.ph === 'ask', 6000);
				if (s.pts[0]) break;
				const v = await right(A);
				words[s.st] = await text(A, '.ch-q');
				if (s.st === 2 || s.st === 3) { await fits(A, `stage ${s.st + 1}`); await shot(A, `s2stage${s.st + 1}`); }
				await tap(A, `.ch-btn[data-g="${Math.max(0, v.indexOf(1))}"]`);
			}
			R.ok(s.pts[0] === 1 && s.hit[0] === 4 && s.tn[0] === 1, 'four right guesses make one point', words.join(' / '));
			R.ok(/four/.test(await unlocked(A)), 'its achievement is unlocked');
			// a wrong one ends the turn
			const v = await right(A);
			if (v.includes(0)) await tap(A, `.ch-btn[data-g="${v.indexOf(0)}"]`);
			s = await until(A, (x) => x.ph === 'ask' && x.tn[0] === 2, 5000);
			R.ok(s && s.pts[0] === 1 && s.st === 0 && !s.hand.length, 'a wrong guess ends the turn without a point');
			// the sheet in the middle of a card: time and card wait for me
			await A.page.$eval('.ch-btn[data-g="0"]', (e) => e.click());
			await A.page.$eval('[data-mx="menu"]', (e) => e.click());
			await sleep(200);
			const t0 = [await text(A, '.ch-sign'), (await S(A)).n];
			await sleep(1500);
			const t1 = [await text(A, '.ch-sign'), (await S(A)).n];
			await tap(A, '[data-mx="continue"]');
			R.ok(t0.join() === t1.join() && (await until(A, (x) => x.ph === 'ask' && x.n === t0[1] + 1, 5000)), 'under the sheet the clock and the card stand still, then both go on', JSON.stringify([t0, t1]));
			await auto(A, true, 0.25, 20);
			R.ok(await A.page.waitForFunction((q) => !!document.querySelector(q) && !!document.querySelector('[data-overlay]:not([hidden]) [data-act="share"]'), { timeout: 70000 }, '[data-overlay]:not([hidden]) [data-act="again"]').then(() => true, () => false), 'after three minutes: the end screen of the shell');
			await auto(A, false);
			s = await S(A);
			await sleep(1200);
			await shot(A, 's3over');
			R.note(`${s.pts[0]} points, ${s.hit[0]} right guesses, ${s.tn[0]} turns; ${(await text(A, '[data-overlay]')).slice(0, 170)}`);
			R.ok(s.over && s.deck > 0, 'the last turn was played to its end');
			await T.again(A.page);
			s = await until(A, (x) => x.ph === 'ask' && x.n === 0, 6000);
			R.ok(s && s.aim === 1 && s.val === 3, '«دوباره» starts the same match at once');
			// open match, ended by hand; it is not a score
			await A.page.evaluate(() => document.querySelector('[data-mx="menu"]').click());
			await tap(A, '[data-mx-card="solo"]');
			if (await A.page.$('[data-mx-confirm]:not([hidden])')) await tap(A, '[data-mx="confirm-yes"]');
			await tap(A, '[data-aim="2"]');
			await tap(A, '[data-begin]');
			await until(A, (x) => x.ph === 'ask', 5000);
			R.ok(!(await A.page.$('[data-end]')), 'open match: nothing to end before the first turn');
			await auto(A, true, 0.2, 20);
			await until(A, (x) => x.tn[0] > 4, 20000);
			await auto(A, false);
			await until(A, (x) => x.ph === 'ask', 5000);
			await fits(A, 'open match');
			await tap(A, '[data-end]');
			await auto(A, true, 0, 20);
			R.ok(await has(A, '[data-mx="r-primary"]', 12000), '«پایان بازی» shows the result', await text(A, '[data-layer]'));
			await auto(A, false);
			await layerFits(A, 'result');
			await shot(A, 's4open');
			return [A];
		},
		async local() {
			const A = await person('a', '/games/khal-akhar/', size, 4);
			await tap(A, START);
			await tap(A, '[data-mx-card="local"]');
			await tap(A, '[data-players="4"]');
			for (const [i, n] of ['سارا', 'بابک', 'مامان', 'علی‌رضا'].entries()) await A.page.$eval(`[data-name="${i}"]`, (e, n) => (e.value = n), n);
			await tap(A, '[data-pts="1"]');
			R.ok(await A.page.$eval('[data-name="3"]', (e) => e.value === 'علی‌رضا'), 'names stay when something else is chosen');
			await layerFits(A, 'names'); await shot(A, 'l1set');
			await tap(A, '[data-begin]');
			let s = await until(A, (x) => x.ph === 'ask', 5000);
			R.ok(s.seats.length === 4 && s.val === 1 && (await A.page.$$('.ch-who')).length === 4, 'four people at one device');
			await fits(A, 'four players'); await shot(A, 'l2four');
			const order = [s.turn];
			if (!A.touch) {
				// keyboard: arrows for two buttons, digits for all, Space makes the card quick
				const n0 = s.n;
				await A.page.keyboard.press('ArrowRight');
				s = await until(A, (x) => x.n === n0 + 1 && x.ph === 'ask', 6000);
				await A.page.keyboard.press('2');
				await A.page.keyboard.press('Space');
				s = await until(A, (x) => x.n === n0 + 2 && x.ph === 'ask', 6000);
				R.ok(!!s, 'the keyboard plays: arrow, digit, Space');
			}
			// a reload in the middle of a match
			await auto(A, true, 0.55, 30);
			s = await until(A, (x) => x.tn.reduce((a, b) => a + b) >= 2 && !x.over, 20000);
			await auto(A, false);
			s = await until(A, (x) => x.ph === 'ask' || x.over, 5000);
			if (!s.over) {
				await sleep(900);
				await A.go('/games/khal-akhar/');
				await A.page.evaluate(() => (document.querySelector('[data-overlay]:not([hidden]) [data-act="resume"]') || document.querySelector('[data-overlay]:not([hidden]) [data-act="play"]'))?.click());
				const t = await until(A, (x) => x.ph === 'ask', 9000);
				R.ok(t && t.n === s.n && t.pts.join() === s.pts.join() && t.hit.join() === s.hit.join() && t.turn === s.turn && t.hand.join() === s.hand.join() && t.deck === s.deck && /سارا/.test(await text(A, '.ch-top')), 'a reload brings the same cards, points and names back', JSON.stringify([t && t.n, s.n]));
			}
			await auto(A, true, 0.5, 30);
			R.ok(await has(A, '.ch-places', 60000), 'somebody has one point and the round is over');
			await auto(A, false);
			s = await S(A);
			R.ok(new Set(s.tn).size === 1 && Math.max(...s.pts) >= 1 && order.length === 1, 'everybody had the same number of turns', JSON.stringify([s.tn, s.pts, s.hit, s.win]));
			await sleep(400); await layerFits(A, 'result'); await shot(A, 'l3result');
			R.ok((await A.page.$$('.ch-places .is-first')).length === s.win.length, 'the winner is marked', await text(A, '[data-layer]'));
			await tap(A, '[data-mx="r-primary"]');
			s = await until(A, (x) => x.ph === 'ask' && x.n === 0, 6000);
			R.ok(s && s.seats.length === 4 && /علی‌رضا/.test(await text(A, '.ch-top')), 'again with the same people');
			return [A];
		},
		async online() {
			freeRate();
			const A = await person('a', '/games/khal-akhar/');
			await tap(A, START);
			await tap(A, '[data-mx-card="online"]');
			await layerFits(A, 'online sheet');
			await tap(A, '[data-mx="create"]');
			await has(A, '.ch-chairs');
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url.replace(/^https?:\/\/[^/]+/, ''));
			const code = link.match(/room=([A-Z0-9]+)/)[1];
			await layerFits(A, 'lobby, alone'); await shot(A, 'o1alone');
			const B = await person('b', link, other);
			R.ok(await has(B, '.ch-chairs') && /سارا/.test(await text(B, '.ch-chairs')) && !(await B.page.$('[data-tb="aim"]')), 'the link opens the lobby; only the host sets the match');
			await A.page.waitForFunction(() => /بابک/.test(document.querySelector('.ch-chairs').textContent), { timeout: 8000 });
			await A.page.evaluate(() => ['[data-tb="bots"][data-t="1"]', '[data-tb="aim"][data-t="2"]'].forEach((q) => document.querySelector(q).click())); // in the same moment: neither may get lost
			await A.page.waitForFunction(() => /۲ ربات/.test(document.querySelector('[data-tb="start"]')?.textContent) && document.querySelector('[data-tb="aim"][data-t="2"]').getAttribute('aria-pressed') === 'true', { timeout: 9000 });
			await layerFits(A, 'lobby, two'); await shot(A, 'o2lobby'); await layerFits(B, 'lobby, guest'); await shot(B, 'o2guest');
			await tap(A, '[data-tb="start"]');
			let s = [await until(A, (x) => x.seats.length === 4, 9000), await until(B, (x) => x.seats.length === 4, 9000)];
			R.ok(s[0] && s[1] && s[0].me === 0 && s[1].me === 1, 'two people and two robots');
			// my guess by a real tap; the other one sees it
			near(code, { seats: [0, 1, 2, 3], turn: 0, dl: 0, wt: 0, st: 2, hand: [15, 18], side: [], n: 40, log: [[0, 0, 0, 15, 1, 0], [0, 1, 1, 18, 1, 0]] });
			await until(A, (x) => x.n === 40 && x.ph === 'ask' && x.turn === 0, 9000);
			await until(B, (x) => x.n === 40 && x.ph === 'ask' && x.turn === 0, 9000);
			await fits(A, 'my turn'); await fits(B, 'the other one'); await shot(A, 'o3mine'); await shot(B, 'o3theirs');
			R.ok(!(await B.page.$('.ch-btns.is-on')) && /سارا/.test(await text(B, '.ch-q')), 'the other one cannot press and reads who is guessing', await text(B, '.ch-q'));
			await tap(A, '.ch-btn[data-g="1"]');
			R.ok(await B.page.waitForFunction(() => document.querySelector('.ch-btn.is-said')?.dataset.g === '1', { timeout: 5000 }).then(() => true, () => false), 'the other one sees my guess', await text(B, '.ch-q'));
			await shot(B, 'o4sees');
			await Promise.all([auto(A), auto(B)]);
			await until(A, (x) => x.tn.reduce((a, b) => a + b) >= 6, 45000);
			await Promise.all([auto(A, false), auto(B, false)]);
			// both pages tell the same story
			for (let i = 0; i < 90; i++) { // the robots play on; when it is a person's turn both pages rest
				s = await Promise.all([S(A), S(B)]);
				if (s.every((x) => x.ph === 'ask' && x.n === x.vn) && s[0].n === s[1].n) break;
				await sleep(300);
			}
			R.ok(s[0].n === s[1].n && s[0].pts.join() === s[1].pts.join() && s[0].hit.join() === s[1].hit.join() && s[0].hand.join() === s[1].hand.join(), 'after many turns both pages show the same table', JSON.stringify(s.map((x) => [x.n, x.hit, x.turn])));
			R.ok(!s[0].bad && !s[1].bad, 'no table had to be corrected');
			// a reaction
			await tap(B, '.ch-rx [data-rx]');
			await fits(B, 'reactions open'); await shot(B, 'o5react');
			await tap(B, '[data-rx-k="bravo"]');
			R.ok(await A.page.waitForSelector('.ch-who[data-seat="1"] .rx-say', { timeout: 6000 }).then(() => true, () => false), 'a reaction shows beside the picture of its sender');
			// B leaves, the house plays on, B comes back
			await B.page.evaluate(() => document.querySelector('[data-mx="menu"]').click());
			await sleep(400);
			await tap(B, '[data-mx="leave-room"]'); await tap(B, '[data-mx="confirm-yes"]');
			R.ok(await A.page.waitForFunction(() => document.querySelector('.ch-who.is-away'), { timeout: 9000 }).then(() => true, () => false), 'the chair says that somebody left');
			await B.go(link);
			R.ok(await until(B, (x) => x.me === 1 && x.seats.length === 4, 15000) && (await A.page.waitForFunction(() => !document.querySelector('.ch-who.is-away'), { timeout: 9000 }).then(() => true, () => false)), 'and comes back to the same chair');
			// silent twice: the house has my chair until I take it back
			for (let i = 0; i < 14 && !(await A.page.$('.ch-self:not([hidden])')); i++) { near(code, { turn: 0, dl: 1, st: 0, hand: [], side: [] }); await sleep(700); }
			R.ok(await has(A, '.ch-self', 3000), 'silent twice: the bird guesses for me and says so'); await shot(A, 'o6self');
			await tap(A, '.ch-self');
			R.ok(await A.page.waitForFunction(() => document.querySelector('.ch-self').hidden, { timeout: 6000 }).then(() => true, () => false), 'one tap and I play again');
			// the host ends the open match
			R.ok(!(await B.page.$('[data-end]')) && (await has(A, '[data-end]', 8000)), 'only the host has «پایان بازی»');
			near(code, { pts: [2, 1, 0, 1], hit: [31, 24, 22, 19] });
			await tap(A, '[data-end]');
			await Promise.all([auto(A), auto(B)]);
			R.ok(await has(A, '.ch-places', 60000) && (await has(B, '.ch-places', 15000)), 'the round is finished, both see the result');
			await Promise.all([auto(A, false), auto(B, false)]);
			await sleep(700); await layerFits(A, 'result'); await shot(A, 'o7result'); await shot(B, 'o7other');
			const e = await S(A);
			R.ok(new Set(e.tn).size === 1 || e.tn.length === 4, 'result', JSON.stringify([e.tn, e.pts, e.hit, e.win]));
			R.ok(/online_win/.test(await unlocked(A)) === e.win.includes(0) && /online_win/.test(await unlocked(B)) === e.win.includes(1), '«برد آنلاین» only for the winner');
			await tap(B, '[data-tb="again"]');
			R.ok(await has(A, '.ch-chairs', 9000), 'rematch: both are back in the lobby');
			return [A, B];
		},
		async people() {
			freeRate();
			const A = await person('a', '/games/khal-akhar/'), all4 = [A];
			await tap(A, START); await tap(A, '[data-mx-card="online"]'); await tap(A, '[data-mx="create"]');
			await has(A, '.ch-chairs');
			const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url.replace(/^https?:\/\/[^/]+/, '')), code = link.match(/room=([A-Z0-9]+)/)[1];
			for (const [i, k] of ['b', 'c', 'd'].entries()) {
				const n = i + 2, P = await person(k, link);
				all4.push(P);
				R.ok(await has(P, '.ch-chairs'), `${n} people: the link opens the lobby`);
				await A.page.waitForFunction((n) => document.querySelectorAll('.ch-chair:not(.is-free)').length === n && document.querySelector('[data-tb="start"]'), { timeout: 12000 }, n);
				if (n === 4) { await layerFits(A, 'lobby with four people'); await shot(A, 'q1lobby4'); }
				await tap(A, '[data-tb="start"]');
				const s = await Promise.all(all4.map((p) => until(p, (x) => x.seats.length === n && !x.over && x.n < 3, 12000)));
				R.ok(s.every((x, j) => x && x.me === j), `${n} people: everybody has a chair of their own`, JSON.stringify(s.map((x) => x && x.me)));
				if (n === 4) { await sleep(900); await fits(A, 'four people'); await shot(A, 'q2four'); }
				await Promise.all(all4.map((p) => auto(p)));
				const r1 = await Promise.all(all4.map((p) => until(p, (x) => x.tn.reduce((a, b) => a + b) >= n, 45000)));
				R.ok(r1.every((x) => x && !x.bad), `${n} people: a whole round, no table had to be corrected`);
				// from here on the points are changed in the database, so the pages do correct themselves
				near(code, { pts: [2, 0, 0, 0] });
				const done = await Promise.all(all4.map((p) => has(p, '.ch-places', 55000)));
				await Promise.all(all4.map((p) => auto(p, false)));
				const e = await Promise.all(all4.map((p) => S(p)));
				R.ok(done.every(Boolean) && new Set(e.map((x) => JSON.stringify([x.pts, x.hit, x.win]))).size === 1 && new Set(e[0].seats.map((q) => e[0].tn[q])).size === 1, `${n} people: the round is completed and all see the same result`, JSON.stringify([e[0].tn, e[0].pts, e[0].win]));
				if (n < 4) { for (const p of all4) await tap(p, '[data-tb="again"]').catch(() => {}); await has(A, '.ch-chairs', 9000); }
			}
			return all4;
		},
		async ranked() {
			const A = await person('a', '/games/khal-akhar/');
			const answers = [];
			A.page.on('response', async (r) => /\/games\/score/.test(r.url()) && answers.push([r.status(), (await r.text().catch(() => '')).slice(0, 160)]));
			await tap(A, START); await tap(A, '[data-mx-card="solo"]'); await tap(A, '[data-begin]');
			await auto(A, true, 0.2, 350);
			const t0 = Date.now(), ended = () => A.page.$('[data-overlay]:not([hidden]) [data-act="again"]');
			while (!(await ended()) && Date.now() - t0 < 230000) await sleep(1000); // one long wait would run into the browser's own limit
			R.ok(!!(await ended()), 'three real minutes end by themselves', `${Math.round((Date.now() - t0) / 1000)} s`);
			await sleep(2500);
			const s = await S(A), row = wp(`global $wpdb; echo wp_json_encode($wpdb->get_results("SELECT * FROM " . kmpr_games_table() . " WHERE player_id = '${ID.a}'"));`);
			R.note(`${s.pts} points, ${s.hit} right, ${s.tn} turns; ${JSON.stringify(answers)}`);
			R.ok(JSON.parse(row).some((x) => Number(x.score) === s.pts[0] * 100 + s.hit[0] * 10), 'the score is on the table of the server', row.slice(0, 300));
			await shot(A, 'r1over');
			return [A];
		},
		/** The two pictures of the game: four people, the fourth card has just been turned and it is right. */
		async shots() {
			const A = await person('a', '/games/khal-akhar/', ['shots', 1180, 738, false]);
			await tap(A, START);
			await tap(A, '[data-mx-card="local"]');
			await tap(A, '[data-players="4"]');
			for (const [i, n] of ['سارا', 'بابک', 'مامان', 'نیما'].entries()) await A.page.$eval(`[data-name="${i}"]`, (e, n) => (e.value = n), n);
			await tap(A, '[data-begin]');
			await until(A, (x) => x.ph === 'ask', 5000);
			await A.page.evaluate(() => {
				const s = document.querySelector('[data-stage]').kmprDebug._s;
				Object.assign(s, { pts: [1, 0, 1, 0], hit: [9, 6, 11, 7], tn: [3, 3, 3, 3] });
				s.deck.push(24, 32, 5, 49); // the last one is turned first: queen, seven, eight, and the king of hearts
			});
			const png = path.join(T.OUT, 'khal-wide.png');
			await A.page.addStyleTag({ content: '.game-toast,[data-toast]{display:none!important}' });
			await A.page.setViewport({ width: 1180, height: 738, deviceScaleFactor: 2 });
			const r = await A.page.$eval('.ch', (e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
			const h = Math.min(r[3], r[2] / 1.6), w = h * 1.6;
			for (let st = 0; st < 4; st++) {
				await until(A, (x) => x.ph === 'ask' && x.st === st, 9000);
				const g = (await right(A)).indexOf(1);
				R.ok(g >= 0, `stage ${st + 1}`);
				await A.page.$eval(`.ch-btn[data-g="${g}"]`, (e) => e.click());
			}
			await A.page.waitForFunction(() => document.querySelector('.ch-mark.is-shown.is-ok') && document.querySelector('[data-stage]').kmprDebug._s.n === 4, { polling: 'raf', timeout: 9000 });
			await sleep(60);
			await A.page.screenshot({ path: png, clip: { x: r[0] + (r[2] - w) / 2, y: r[1], width: w, height: h } });
			const dir = path.join(__dirname, '../../../themes/kmpr/public/images/arcade/shots');
			for (const [f, W, H] of [['khal-akhar-wide', 1600, 1000], ['khal-akhar', 800, 500]]) execFileSync('cwebp', ['-quiet', '-q', '84', '-resize', String(W), String(H), png, '-o', path.join(dir, `${f}.webp`)]);
			return [A];
		},
	};
	try {
		for (const p of await todo[part]()) R.ok(!p.errors.length, `no page errors (${p.name})`, p.errors.slice(0, 3).join(' | '));
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		for (const p of all) { R.note(`${p.k}: ${JSON.stringify(await S(p).catch(() => null))} ${p.errors.slice(0, 2).join(' | ')}`); await shot(p, `stop-${p.k}`).catch(() => {}); }
	}
	return () => b.process().kill('SIGKILL');
}

(async () => {
	const R = T.reporter(`khal-akhar ${part}${parts[part] ? '' : ' ' + sizeName}`);
	let end = null;
	const t0 = Date.now();
	try {
		if (parts[part]) await parts[part](R);
		else end = await browser(R);
	} catch (e) {
		R.ok(false, 'stopped', e.stack);
	}
	if (part !== 'rules') {
		try {
			tidy();
		} catch (e) {
			R.note('cleanup: ' + String(e.message).slice(0, 200));
		}
	}
	R.note(`${Math.round((Date.now() - t0) / 1000)} s`);
	R.done();
	if (end) end();
	process.exit();
})();
