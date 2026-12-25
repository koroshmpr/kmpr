/**
 * QC of online «تخته‌نرد» (takhte). NODE_PATH=../../korosh-qc/node_modules node takhte.test.js [--rules|--api|play|late|reload] [sizeA] [sizeB]
 *   --rules   PHP and JS agree on every end of a turn in thousands of positions; the server's own turn, the time of a turn
 *   --api     a match over REST: wrong dice, wrong turn, old events and half turns refused; mars, next hand, match to 3
 *   play      two pages play by touch: both boards the same after every turn, reactions, reload, result, rematch
 *   late      one player says nothing: warning, the turn is played, short times after that
 * QC_DEV=takhte tests the sources without a production build. Pages use `kmprDebug` only to look and to find a checker.
 */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), md5 = (t) => require('crypto').createHash('md5').update(t).digest('hex'), { pathToFileURL } = require('url');
const T = require('./_lib'), { sleep } = T;
const ROOT = path.resolve(__dirname, '../../..'), THEME = path.join(ROOT, 'themes/kmpr');
const [what = '--rules', sa = 'p360', sb = 'p390'] = process.argv.slice(2);
const R = T.reporter(`takhte ${what}`), REST = `${T.BASE}/wp-json/kmpr/v1/games`;
const ID = { a: 'aaaaaaaa-9999-4999-8999-aaaaaaaa7001', b: 'aaaaaaaa-9999-4999-8999-aaaaaaaa7002' };
const wp = (code) => JSON.parse(execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), code], { encoding: 'utf8', maxBuffer: 1e8 }).trim().split('\n').pop());
const load = async () => {
	const f = path.join(os.tmpdir(), `tk-${process.pid}.mjs`);
	fs.copyFileSync(path.join(THEME, 'javascript/games/engines/takhte-rules.js'), f);
	const m = await import(pathToFileURL(f));
	fs.unlinkSync(f);
	return m;
};
const d6 = () => 1 + Math.floor(Math.random() * 6), roll = () => { const a = d6(), b = d6(); return a === b ? [a, a, a, a] : [Math.max(a, b), Math.min(a, b)]; };
const pick = (a) => a[Math.floor(Math.random() * a.length)], swap = (b) => [...b.slice(26), ...b.slice(0, 26)];

async function rules() {
	const G = await load(), cases = [];
	let doubles = 0, stuck = 0, one = 0;
	for (let g = 0; g < 40; g++) {
		let b = G.startBoard(), s = g % 2;
		for (let k = 0; k < 400 && !G.outcome(b, 0) && !G.outcome(b, 1); k++, s = 1 - s) {
			const dice = roll(), all = G.allPlays(b, s, dice), n = all[0].m.length;
			cases.push([[...b], s, dice, n, md5(n ? all.map((p) => [...p.b].join()).sort().join('|') : '')]);
			if (dice.length > 2) doubles++;
			if (!n) stuck++;
			if (n === 1) one++;
			// the way a person moves: one legal step after the other
			let left = dice.slice(), c = b;
			const m = [];
			for (let o = G.nextMoves(c, s, left); left.length && o.length; o = G.nextMoves(c, s, left)) { const x = pick(o); m.push([x.from, x.d]); left.splice(left.indexOf(x.d), 1); c = G.applyMove(c, s, x.from, x.d); }
			cases[cases.length - 1].push(m, [...c], G.outcome(c, s));
			b = c;
		}
	}
	const f = path.join(os.tmpdir(), `tk-${process.pid}.json`);
	fs.writeFileSync(f, JSON.stringify(cases));
	const o = wp(`
ini_set('memory_limit', '512M'); $bad = 0; $step = 0; $loose = 0; $worst = 0; $why = null;
foreach (json_decode(file_get_contents('${f}'), true) as $c) {
	list($b, $s, $dice, $n, $keys, $m, $end, $w) = $c; $t = microtime(true);
	$r = kmpr_tk_plays(kmpr_tk_pack($b), $s, $dice); $worst = max($worst, microtime(true) - $t);
	$k = $r[0] ? array_map(fn($x) => implode(',', unpack('c*', (string) $x)), array_keys($r[1])) : array(); sort($k, SORT_STRING);
	if ($r[0] !== $n || md5(implode('|', $k)) !== $keys) { $bad++; $why = $why ?: $c; }
	$st = array('b' => $b, 'dice' => $dice); $e = kmpr_tk_check($st, $s, $m);
	if ($e === null || array_values(unpack('C*', $e)) !== $end || kmpr_tk_outcome($e, $s) !== $w) $step++;
	if ($m) { // half a turn, a die that was not thrown, somebody else's checker
		$x = $m; array_pop($x); if (kmpr_tk_check($st, $s, $x) !== null) $loose++;
		$x = $m; $x[0][1] = $dice[0] % 6 + 1; if (!in_array($x[0][1], $dice, true) && kmpr_tk_check($st, $s, $x) !== null) $loose++;
		$x = $m; foreach (range(1, 25) as $i) if (!$b[$s * 26 + $i]) { $x[0][0] = $i; break; } if (kmpr_tk_check($st, $s, $x) !== null && $x[0][0] !== $m[0][0]) $loose++;
	}
}
$h = kmpr_game_room_handlers()['takhte']; $w = array(0, 0); $mars = 0; $err = 0; $slow = 0; $len = 0;
for ($g = 0; $g < 40; $g++) { // the server's turn against a random one
	$s = ($h['init'])(array('target' => 1)); if ($s['dl'] - time() < 50 || ($h['tick'])($s) !== null) $err++;
	for ($k = 0; !$s['over'] && $k < 900; $k++) {
		$seat = $s['turn']; $was = $s['n'];
		if ($seat === 0) { $s['dl'] = time() - 1; $t = microtime(true); $n = ($h['tick'])($s); $slow = max($slow, microtime(true) - $t); }
		elseif ($s['ph'] === 'roll') $n = ($h['move'])($s, 1, array('a' => 'roll', 'n' => $s['n']));
		else { $all = kmpr_tk_plays(kmpr_tk_pack($s['b']), 1, $s['dice'])[1]; $n = ($h['move'])($s, 1, array('a' => 'play', 'n' => $s['n'], 'm' => $all[array_rand($all)])); }
		if (!$n || is_wp_error($n) || $n['n'] !== $was + 1 || array_sum(array_slice($n['b'], 0, 26)) !== 15 || array_sum(array_slice($n['b'], 26)) !== 15) { $err++; break; }
		if ($seat === 0 && $s['ph'] === 'move' && (!$n['slow'][0] || $n['auto']['s'] !== 0)) $err++;
		if ($seat === 0 && $s['ph'] === 'roll' && $n['ph'] === 'move' && $n['turn'] === 0 && $n['slow'][0] && $n['tt'] !== 10) $err++;
		$s = $n; $len++;
	}
	if (!$s['over'] || ($h['tick'])($s) !== null) $err++; else { $w[$s['winner']]++; $mars += $s['last']['w'] > 1; }
}
$first = array(0, 0); for ($i = 0; $i < 2000; $i++) { $s = ($h['init'])(array('target' => 9)); $first[$s['turn']]++; if ($s['open'][0] === $s['open'][1] || $s['target'] !== 1) $err++; }
echo wp_json_encode(compact('bad', 'step', 'loose', 'w', 'mars', 'err', 'first', 'why') + array('worst' => round($worst * 1000), 'slow' => round($slow * 1000), 'len' => round($len / 40), 'bytes' => strlen(wp_json_encode($s))));`);
	fs.unlinkSync(f);
	R.ok(!o.bad && cases.length > 3000, `PHP and JS: the same ends in ${cases.length} turns`, `${doubles} doubles, ${stuck} without a move, ${one} with one die; ${o.bad} differ ${JSON.stringify(o.why)}`);
	R.ok(!o.step, 'every turn made step by step is accepted, with the same end and points', String(o.step));
	R.ok(!o.loose, 'half turns, wrong dice and empty points are refused', String(o.loose));
	R.ok(!o.err, 'the time of a turn: never early, always to the end, 15 checkers each', String(o.err));
	R.ok(o.w[0] > 34, "the server's turns are sensible (against random ones)", `${o.w.join(':')}, ${o.mars} mars, ${o.len} events a hand`);
	R.ok(o.worst < 400 && o.slow < 500, 'quick', `ends ${o.worst} ms, own turn ${o.slow} ms, state ${o.bytes} bytes`);
	R.ok(Math.abs(o.first[0] - 1000) < 110, 'both seats begin equally often', o.first.join(':'));
}

async function call(p, body, token) {
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	return r.json().catch(() => ({ ok: false, code: 'html' }));
}
async function api() {
	const G = await load(), id = Number((await (await fetch(`${T.BASE}/games/takhte/`)).text()).match(/data-game-id="(\d+)"/)[1]);
	const c = await call('/rooms', { game: id, public: false, player_id: ID.a, nickname: 'QC یک', options: { target: 3 } }), j = await call(`/rooms/${c.code}/join`, { player_id: ID.b, nickname: 'QC دو' }), tk = [c.token, j.token];
	if (!c.ok || !j.ok) return R.ok(false, 'room', JSON.stringify([c, j]).slice(0, 300));
	R.ok(j.state.target === 3 && Array.isArray(j.re), 'the host chose a match to 3; reactions are there');
	const mv = (k, move) => call(`/rooms/${c.code}/move`, { move }, tk[k]);
	const plan = (s) => G.allPlays(Int8Array.from(s.b), s.turn, s.dice);
	let s = j.state, hands = 0, turns = 0, bad = [];
	const t = s.turn;
	const no = [await mv(1 - t, { a: 'play', n: s.n, m: plan(s)[0].m }), await mv(t, { a: 'roll', n: s.n }), await mv(t, { a: 'play', n: s.n, m: plan(s)[0].m.slice(1) }), await mv(t, { a: 'play', n: s.n + 1, m: plan(s)[0].m }), await mv(t, { a: 'play', n: s.n, m: [[24, 6], [24, 6], [24, 6]] }), await call(`/rooms/${c.code}/move`, { move: { a: 'play', n: s.n, m: plan(s)[0].m } }, 'nobody')];
	R.ok(no.every((r) => r.ok === false), 'refused: the other one, dice twice, half a turn, a wrong event, invented dice, a stranger', no.map((r) => r.code).join());
	for (; !s.over && turns < 900; turns++) {
		const m = s.ph === 'roll' ? { a: 'roll', n: s.n } : { a: 'play', n: s.n, m: pick(plan(s)).m };
		const r = await mv(s.turn, m);
		if (!r.ok) { bad.push(r.code); break; }
		if (r.state.last && r.state.last.w && r.state.last.n === r.state.n) hands++;
		if (turns === 3) { const again = await mv(s.turn, m); if (again.ok) bad.push('twice'); }
		s = r.state;
	}
	R.ok(!bad.length && s.over && Math.max(...s.score) >= 3, 'a whole match to 3 over REST', `${turns} steps, ${hands} hands, ${s.score.join(':')} ${bad}`);
	R.ok(hands > 1 ? s.on > 1 : true, 'the next hand began by itself', String(s.on));
	const a = await call(`/rooms/${c.code}/rematch`, {}, tk[0]), b = await call(`/rooms/${c.code}/rematch`, {}, tk[1]);
	R.ok(a.ok && b.ok && !b.state.over && b.state.n === 1 && b.state.score.join() === '0,0' && b.state.target === 3, 'rematch: a new board, the same length');
	const l = await call(`/rooms/${c.code}/leave`, {}, tk[0]);
	R.ok(l.state.over && l.state.winner === 1, 'whoever leaves loses');
}

async function pages() {
	const b = await T.launch(), all = [];
	const dev = process.env.QC_DEV ? require('../dev-build') : null, bundle = dev && (await dev.build('takhte'));
	const person = async (k, nick, url, size) => {
		const [name, w, h, touch] = T.SIZES.find((x) => x[0] === size), page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[k], nick);
		if (dev) await dev.attach(page, bundle);
		await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(700);
		const p = { page, errors, name, w, h, touch, nick, k };
		all.push(p);
		return p;
	};
	const until = async (p, q, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, q)) return; await sleep(200); } throw new Error('missing ' + q); };
	const look = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, s = d && d._s, n = d && d._net && d._net(); return s && { b: [...s.b], turn: s.turn, phase: s.phase, left: s.left.length, dice: s.dice.join(), n: n && n.n, busy: n && n.busy, seat: n && n.seat, on: n && n.v.on, opts: d._opts().opts.length, status: document.querySelector('[data-status]').textContent, score: s.score.join(), layer: !document.querySelector('[data-layer]').hidden }; });
	const say = (label, x = '') => R.note(`${label} ${x}`);
	try {
		const A = await person('a', 'QC سارا', `${T.BASE}/games/takhte/`, sa);
		await until(A, '[data-act="play"]');
		await until(A, '[data-mx-card="online"]');
		await A.page.waitForSelector('[data-mx="create"]');
		await T.shot(A, 'takhte', 'ways');
		await until(A, '[data-mx="create"]');
		await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
		const B = await person('b', 'QC مینا', await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url), sb), two = [A, B];
		for (const p of two) await p.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden && document.querySelector('.mx.is-timed .mx-pl') && document.querySelector('[data-stage]').kmprDebug?._net?.(), { timeout: 20000 });
		R.ok(true, 'the invitation starts the match for both');
		await sleep(1600);
		await Promise.all(two.map((p) => T.shot(p, 'takhte', 'open')));
		await sleep(2500);
		const [x, y] = [await look(A), await look(B)];
		R.ok(x.seat === 0 && y.seat === 1 && x.turn === 1 - y.turn, 'one of them begins', `${x.status} | ${y.status}`);
		R.ok(await B.page.$eval('.tk-man', (e) => e.classList.contains('tk-man--1')) && (await A.page.$eval('.tk-man', (e) => e.classList.contains('tk-man--0'))), 'the first has the white checkers, the second the dark ones');
		for (const p of two) { const l = await T.layout(p); R.ok(!l.length, `${p.name}: layout`, l.join(' · ')); }
		const tapTurn = async (p) => { // one step of whoever may: throw, move by touch, confirm
			const v = await look(p);
			if (!v || v.busy || v.layer || v.turn !== 0) return false;
			if (v.phase === 'roll') { await T.tapSel(p, '[data-tk-main]'); return true; }
			if (v.phase !== 'move') return false;
			if (!v.opts) { await T.tapSel(p, '[data-tk-main]'); return true; }
			const go = await p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, { opts, sel } = d._opts(), o = opts[Math.floor(Math.random() * opts.length)], n = d._s.b[o.from]; return { from: d._xy(o.from, Math.max(0, n - 1)), to: d._xy(o.to, 1), sel: sel === o.from }; });
			if (!go.sel) await T.tapAt(p, ...go.from);
			await sleep(60);
			await T.tapAt(p, ...go.to);
			return true;
		};
		if (what === 'late') {
			const me = x.turn === 0 ? A : B, he = me === A ? B : A, t0 = Date.now(), was = (await look(me)).n;
			await T.shot(me, 'takhte', 'turn');
			let warned = '', told = false;
			while (Date.now() - t0 < 75000 && (await look(me)).n === was) { if (!warned && (await me.page.$('.mx.is-late'))) { await sleep(2500); warned = (await look(me)).status; await T.shot(me, 'takhte', 'late'); } told = told || (await me.page.evaluate(() => document.body.innerText.includes('وقتت تمام شد'))); await sleep(200); }
			for (let k = 0; k < 10 && !told; k++) { told = await me.page.evaluate(() => document.body.innerText.includes('وقتت تمام شد')); await sleep(200); }
			R.ok(/ثانیه وقت داری/.test(warned) && told, 'warned before, told after', `${warned} · ${Math.round((Date.now() - t0) / 1000)} s`);
			await sleep(3500);
			let [p, q] = [await look(me), await look(he)];
			R.ok(p.n === q.n && p.b.join() === swap(q.b).join(), 'the turn is on both boards', `${p.status} | ${q.status}`);
			for (const end = Date.now() + 25000; Date.now() < end && (await look(he)).turn === 0; ) { await tapTurn(he); await sleep(350); }
			const t1 = Date.now();
			for (; Date.now() - t1 < 40000 && (await look(he)).turn === 1; ) await sleep(250);
			R.ok(Date.now() - t1 < 26000, 'the next silence is short', `${Math.round((Date.now() - t1) / 1000)} s`);
			// moved, but forgot to confirm
			for (const end = Date.now() + 30000; Date.now() < end; await sleep(300)) { const v = await look(me); if (v.turn === 0 && v.phase === 'move' && v.opts) break; if (v.turn === 0 && v.phase === 'roll') await tapTurn(me); else if ((await look(he)).turn === 0) await tapTurn(he); }
			await tapTurn(me);
			await sleep(400);
			p = await look(me);
			const mine = await me.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._net().v.tt);
			R.ok(mine === 50, 'whoever answers has the whole time again', `${mine} s`);
			R.ok(p.phase === 'move' && p.left < 4, 'half a turn lies there', p.status);
			const t2 = Date.now(), n2 = p.n;
			while (Date.now() - t2 < 70000 && (await look(me)).n === n2) await sleep(300);
			const last = await me.page.evaluate(() => { const v = document.querySelector('[data-stage]').kmprDebug._net().v; return { auto: v.auto, slow: v.slow, m: v.last.m.length }; });
			R.ok(last.auto.n === 2 || !last.slow[me === A ? 0 : 1], 'what I had moved was kept and finished', JSON.stringify(last));
		} else {
			let differ = 0, turns = 0, reload = 0, reacted = false, near = false, lastN = 0;
			const end = Date.now() + 200000;
			while (Date.now() < end) {
				const v = [await look(A), await look(B)];
				if (v.every((q) => q && q.layer)) break;
				if (v[0] && v[1] && !v[0].busy && !v[1].busy && v[0].n === v[1].n && v[0].n > lastN && v.every((q) => q.phase !== 'move' && q.phase !== 'anim' && q.phase !== 'rolling')) { lastN = v[0].n; turns++; if (v[0].b.join() !== swap(v[1].b).join() || v[0].score !== v[1].score.split(',').reverse().join()) { differ++; say('differ', JSON.stringify(v)); } }
				if (turns === 3 && !reacted) {
					reacted = true;
					await until(A, '[data-rx]');
					await sleep(300);
					await T.shot(A, 'takhte', 'tray');
					const box = await A.page.$eval('.rx-tray', (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
					R.ok(box.every((q) => q >= 0), 'the six faces are inside the screen', box.join());
					await until(A, '[data-rx-k="bravo"]');
					const seen = await B.page.waitForSelector('.tk-say .rx-say', { timeout: 5000 }).then(() => true, () => false);
					await T.shot(B, 'takhte', 'react');
					R.ok(seen, 'the reaction is seen on the other phone');
				}
				if (turns === 6 && !reload) {
					reload = 1;
					await sleep(1500);
					const was = await look(B);
					await B.page.reload({ waitUntil: 'domcontentloaded' });
					const back = await B.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?._net?.() && document.querySelector('[data-layer]').hidden, { timeout: 20000 }).then(() => true, () => false);
					await sleep(900);
					const now = await look(B);
					R.ok(back && now.seat === 1 && (now.n > was.n || was.phase === 'move' || now.b.join() === was.b.join()), 'after a reload the same board and chair');
				}
				if (turns === 8) { turns++; await Promise.all(two.map((p) => T.shot(p, 'takhte', 'mid'))); }
				if (turns > 9 && !near) { // to the end quickly: the server puts almost everything outside
					near = true;
					const code = await A.page.evaluate(() => JSON.parse(sessionStorage.getItem('kmpr_room_tokens'))), c = Object.keys(code).pop();
					wp(`$r = kmpr_room_mutate('${c}', function ($r) { $h = array_fill(0, 26, 0); $h[0] = 11; $h[1] = 1; $h[2] = 1; $h[5] = 2; $s = $r['state']; $s['b'] = array_merge($h, $h); $s['n']++; $s['last'] = null; $s['ph'] = 'roll'; $s['dice'] = array(); $s['dl'] = time() + 25; $r['state'] = $s; return $r; }); echo is_wp_error($r) ? 0 : 1;`);
				}
				const did = [await tapTurn(A), await tapTurn(B)];
				if (!did[0] && !did[1]) await sleep(120);
				else await sleep(50);
			}
			R.ok(!differ && turns > 9, 'both boards are the same after every turn', `${turns} looked at`);
			{
				const text = (p) => p.page.evaluate(() => { const l = document.querySelector('[data-layer]:not([hidden])'); return l ? l.innerText.replace(/\s+/g, ' ').slice(0, 130) : ''; });
				const [ra, rb] = [await text(A), await text(B)];
				await Promise.all(two.map((p) => T.shot(p, 'takhte', 'end')));
				R.ok(/بردی/.test(ra) !== /بردی/.test(rb) && !!ra && !!rb, 'one won, the other lost', `${ra} | ${rb}`);
				await until(A, '[data-mx="rematch"]');
				await sleep(1500);
				await until(B, '[data-mx="rematch"]');
				await sleep(5200);
				const v = [await look(A), await look(B)];
				R.ok(v[0].turn === 1 - v[1].turn && v[0].b[24] === 2 && v[1].b[24] === 2 && !v[0].layer && !v[1].layer, 'rematch: a new board for both', `${v[0].status} | ${v[1].status}`);
				await B.page.evaluate(() => document.querySelector('[data-mx="menu"]').click());
				await until(B, '[data-mx="leave-room"]');
				await until(B, '[data-mx="confirm-yes"]');
				await A.page.waitForFunction(() => !document.querySelector('[data-layer]').hidden, { timeout: 12000 });
				await sleep(300);
				R.ok(/حریف از بازی بیرون رفت/.test(await text(A)), 'somebody leaves: the other one is told and wins', await text(A));
				await until(B, '[data-mx-card="ai"]');
				await until(B, '[data-mx="ai"]');
				await sleep(2500);
				const r = await B.page.evaluate(() => ({ net: document.querySelector('[data-stage]').kmprDebug._net(), rx: document.querySelector('[data-rx]').hidden, white: document.querySelector('.tk-man').classList.contains('tk-man--0') }));
				R.ok(!r.net && r.rx && r.white, 'then a robot game: white again, no reactions');
			}
		}
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		for (const p of all) await T.shot(p, 'takhte', `stop-${p.k}`).catch(() => {});
	}
	for (const p of all) R.ok(!p.errors.length, `no page errors (${p.nick})`, p.errors.slice(0, 2).join(' | '));
	await Promise.all(all.map((p) => p.page.goto('about:blank').catch(() => {})));
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
}
(async () => {
	if (what === '--rules' || what === '--api') {
		await (what === '--rules' ? rules() : api());
		return R.done();
	}
	await pages();
})();
