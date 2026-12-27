/**
 * QC of «پوکر پنج‌دست» (panj-dast). NODE_PATH=../../korosh-qc/node_modules node panj-dast.test.js [--rules|--api|bot|play|late|layout] [sizeA] [sizeB]
 *   --rules   the value of five cards against all 2,598,960 hands and a plain comparison; PHP = JS; robots; the server's own card; nothing secret in a view
 *   --api     a match over REST: wrong turn, wrong card, full slot, second burning, old event refused; every answer searched for secrets
 *   bot       one size: a whole round against the robot by touch (tap and drag) or keys, reload in the middle, result
 *   play      two pages play a whole round by touch: both tables the same after every card, burning and laugh, reactions, reload, result, rematch, leaving
 *   late      one player says nothing: warning, a card is put, short time after that; then the end of a round of a match to 3
 *   layout    all sizes: start, middle, card chosen, full table, sheet, burning, comparison
 * QC_DEV=panj-dast tests the sources without a production build. Pages use `kmprDebug` only to look and to find a card.
 */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'), { pathToFileURL } = require('url');
const T = require('./_lib'), { sleep } = T;
const ROOT = path.resolve(__dirname, '../../..'), THEME = path.join(ROOT, 'themes/kmpr'), SLUG = 'panj-dast';
const [what = '--rules', sa = 'p360', sb = 'p390'] = process.argv.slice(2);
const R = T.reporter(`${SLUG} ${what}`), REST = `${T.BASE}/wp-json/kmpr/v1/games`;
const ID = { a: 'aaaaaaaa-9999-4999-8999-aaaaaaaa8001', b: 'aaaaaaaa-9999-4999-8999-aaaaaaaa8002' };
const wp = (code) => JSON.parse(execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), code], { encoding: 'utf8', maxBuffer: 1e8 }).trim().split('\n').pop());
const load = async () => {
	const f = path.join(os.tmpdir(), `pd-${process.pid}.mjs`);
	fs.copyFileSync(path.join(THEME, 'javascript/games/engines/panj-dast/rules.js'), f);
	const m = await import(pathToFileURL(f));
	fs.unlinkSync(f);
	return m;
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Another way to compare, written plainly: [kind, tie breakers…]. */
const plain = (a) => {
	const rank = a.map((c) => (c % 13) + 2).sort((x, y) => y - x), by = {};
	rank.forEach((r) => (by[r] = (by[r] || 0) + 1));
	const g = Object.entries(by).map(([r, n]) => [n, Number(r)]).sort((x, y) => y[0] - x[0] || y[1] - x[1]), shape = g.map((x) => x[0]).join('');
	const flush = new Set(a.map((c) => Math.floor(c / 13))).size === 1;
	let line = g.length === 5 && rank[0] - rank[4] === 4 ? rank[0] : 0;
	if (rank.join() === '14,5,4,3,2') line = 5;
	if (line) return [flush ? 8 : 4, line];
	return [shape === '41' ? 7 : shape === '32' ? 6 : flush ? 5 : shape === '311' ? 3 : shape === '221' ? 2 : shape === '2111' ? 1 : 0, ...g.map((x) => x[1])];
};
const versus = (a, b) => { for (let i = 0; i < 6; i++) if ((a[i] || 0) !== (b[i] || 0)) return Math.sign((a[i] || 0) - (b[i] || 0)); return 0; };

async function rules() {
	const G = await load(), n = new Array(9).fill(0), all = new Set();
	for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++) for (let e = d + 1; e < 52; e++) { const v = G.value([a, b, c, d, e]); n[G.kindOf(v)]++; all.add(v); }
	R.ok(n.join() === '1302540,1098240,123552,54912,10200,5108,3744,624,40' && all.size === 7462, 'all 2,598,960 hands: every kind as often as it must be, 7462 different values', `${n.join()} · ${all.size}`);
	const deal = (k) => G.shuffled().slice(0, k);
	const near = () => { const s = Math.floor(Math.random() * 4), r = Math.floor(Math.random() * 9); return Math.random() < 0.5 ? [0, 1, 2, 3, 4].map((i) => (Math.random() < 0.8 ? s : (s + 1) % 4) * 13 + ((r + i + 12) % 13)) : [0, 1, 2, 3, 4].map((i) => (i % 4) * 13 + ((r + (i > 2 ? 1 : 0)) % 13)); };
	const pairs = [];
	for (let i = 0; i < 20000; i++) { const x = deal(10); pairs.push([x.slice(0, 5), x.slice(5)]); }
	for (let i = 0; i < 6000; i++) { const x = [near(), near()]; if (x.every((h) => new Set(h).size === 5)) pairs.push(x); }
	R.ok(pairs.every(([a, b]) => Math.sign(G.value(a) - G.value(b)) === versus(plain(a), plain(b))), 'the better hand is the better hand (compared the plain way)', `${pairs.length} pairs`);
	// rounds: the careful card, whole games between the robots
	const cases = [], who = { careful: (r, s) => G.careful(r, s), random: (r, s) => pick(G.options(r, s)), easy: (r, s) => G.robot(r, s, 'easy'), medium: (r, s) => G.robot(r, s, 'medium'), hard: (r, s) => G.robot(r, s, 'hard') };
	let odd = 0;
	const game = (a, b, keep) => {
		const r = G.newRound(G.shuffled(), Math.random() < 0.5 ? 0 : 1);
		for (let k = 0, end = false; !end; k++) {
			const s = r.turn;
			if (keep) cases.push([JSON.parse(JSON.stringify(r)), s, G.careful(r, s), r.s[s].map(G.worth)]);
			if (r.h[s].length !== 6 || r.h[1 - s].length !== 5 || k > 41) odd++;
			const [c, p] = (s ? b : a)(r, s);
			if (!G.allowed(r, s, c, p)) odd++;
			end = G.put(r, s, c, p);
			if (end && k !== 41) odd++;
		}
		const flat = [...r.h.flat(), ...r.s.flat(2), ...r.b];
		if (new Set(flat).size !== 52 || flat.includes(null) || r.s.flat().some((x) => x.length !== 5)) odd++;
		const o = G.outcome(r.s, r.h);
		if (keep) ends.push([r.s, r.h, [o.w, o.n, o.winner]]);
		return o.winner;
	};
	const ends = [];
	for (let i = 0; i < 60; i++) game(who.random, i % 2 ? who.careful : who.random, true);
	const duel = (a, b, k) => { const w = [0, 0, 0]; for (let i = 0; i < k; i++) w[(game(who[a], who[b]) + 3) % 3]++; return w; };
	const e = duel('easy', 'random', 300), m = duel('medium', 'easy', 400), t0 = Date.now(), h = duel('hard', 'medium', 60);
	R.ok(!odd, 'every round: 42 cards put, 5 on each slot, 5 in each hand, one burnt each, none lost', String(odd));
	R.ok(e[0] > 260 && m[0] > m[1] * 1.4 && h[0] > h[1] * 2, 'each robot is better than the one before', `easy:random ${e.slice(0, 2).join(':')} · medium:easy ${m.slice(0, 2).join(':')} · hard:medium ${h.slice(0, 2).join(':')} (${Math.round((Date.now() - t0) / 60 / 21)} ms a card)`);
	const f = path.join(os.tmpdir(), `pd-${process.pid}.json`);
	fs.writeFileSync(f, JSON.stringify({ hands: pairs.slice(0, 9000).concat(pairs.slice(-3000)).flat().map((x) => [x, G.value(x)]), cases, ends }));
	const o = wp(`
$d = json_decode(file_get_contents('${f}'), true); $val = 0; $car = 0; $wor = 0; $end = 0; $why = null;
foreach ($d['hands'] as $c) if (kmpr_pd_value($c[0]) !== $c[1]) $val++;
foreach ($d['cases'] as $c) { $x = kmpr_pd_careful($c[0], $c[1]); if (array_slice($x, 0, 3) !== $c[2]) { $car++; $why = $why ?: array($x, $c); } if (array_map('kmpr_pd_worth', $c[0]['s'][$c[1]]) !== $c[3]) $wor++; }
foreach ($d['ends'] as $c) if (kmpr_pd_outcome($c[0], $c[1]) !== $c[2]) $end++;
$h = kmpr_game_room_handlers()['panj-dast']; $w = array(0, 0, 0); $err = array(); $leak = 0; $slow = 0; $views = 0;
$secret = function ($s, $seat) { // cards this seat may not know
	$he = 1 - $seat; $x = array_merge($s['pk'], $s['h'][$he], $s['b'][$he] === null ? array() : array($s['b'][$he])); return $x; };
$cards = function ($v) { $o = array(); foreach (array('h', 's', 'b') as $k) array_walk_recursive($v[$k], function ($c) use (&$o) { if (is_int($c)) $o[] = $c; }); if ($v['dr'] !== null) $o[] = $v['dr']; if ($v['last'] && $v['last']['c'] !== null) $o[] = $v['last']['c']; return $o; };
for ($g = 0; $g < 60; $g++) { // the server's card against a random one, seat 0 always late
	$s = ($h['init'])(array('target' => $g % 3 ? 1 : 3));
	if (($h['tick'])($s) !== null) $err[] = 'early';
	for ($k = 0; !$s['over'] && $k < 900; $k++) {
		$seat = $s['turn']; $was = $s['n']; $rd = $s['round'];
		foreach (array(0, 1) as $me) { // what each one sees
			$v = ($h['view'])($s, $me); $views++; $no = $secret($s, $me); $he = 1 - $me;
			if (!is_int($v['pk']) || !is_int($v['h'][$he]) || !is_bool($v['b'][$he]) || ($s['turn'] !== $me && $v['dr'] !== null)) $leak++;
			$see = $v; $see['h'][$he] = null; $see['b'][$he] = null; if ($s['last'] && $s['last']['n'] === $s['on']) $see['last'] = null; /* a card of the round before */ if (array_intersect($cards($see), $no)) $leak++;
			if (array_diff(array_keys($v), array('n','round','target','score','last','lr','winner','over','slow','auto','series','pk','h','s','b','dealer','turn','on','dr','tt','dl'))) $leak++;
		}
		if ($seat === 0) { $s['dl'] = time() - 1; $t = microtime(true); $n = ($h['tick'])($s); $slow = max($slow, microtime(true) - $t); if (!$n['slow'][0] || $n['auto']['s'] !== 0) $err[] = 'slow'; }
		else { do { $c = $s['h'][1][array_rand($s['h'][1])]; $p = random_int(0, 4); $n = ($h['move'])($s, 1, array('c' => $c, 'k' => $p, 'y' => 9, 'n' => $was)); } while (is_wp_error($n)); if ($n['last']['y'] !== 0) $err[] = 'way'; }
		if ($n['n'] !== $was + 1 || $n['last']['s'] !== $seat) $err[] = 'n';
		if (!$n['over'] && $n['turn'] === 0 && $n['round'] === $rd && $k > 2 && $n['tt'] !== 12 && $n['slow'][0]) $err[] = 'short';
		if ($n['round'] !== $rd && ($n['dealer'] === $s['dealer'] || $n['on'] !== $n['n'] || $n['lr']['n'] !== $n['n'])) $err[] = 'round';
		$u = array(); if (!$n['over']) { array_walk_recursive($n['pk'], function ($c) use (&$u) { $u[] = $c; }); foreach (array('h', 's', 'b') as $q) array_walk_recursive($n[$q], function ($c) use (&$u) { if ($c !== null) $u[] = $c; }); if (count($u) !== 52 || count(array_unique($u)) !== 52) $err[] = 'cards'; }
		$s = $n;
	}
	if (!$s['over'] || ($h['tick'])($s) !== null || max($s['score']) !== $s['target']) $err[] = 'end'; else $w[$s['winner']]++;
}
$first = array(0, 0); $seen = array(); for ($i = 0; $i < 2000; $i++) { $s = ($h['init'])(array('target' => 7)); $first[$s['turn']]++; $seen[$s['h'][0][0]] = 1; if ($s['target'] !== 1) $err[] = 'target'; }
$re = ($h['init'])(array('target' => 3), array('dealer' => 1, 'series' => array(1, 2, 0)));
echo wp_json_encode(array('val' => $val, 'car' => $car, 'wor' => $wor, 'end' => $end, 'why' => $why, 'w' => $w, 'err' => array_count_values($err), 'leak' => $leak, 'views' => $views, 'slow' => round($slow * 1000), 'first' => $first, 'seen' => count($seen), 're' => array($re['dealer'], $re['series']), 'bytes' => strlen(wp_json_encode($s))));`);
	fs.unlinkSync(f);
	R.ok(!o.val && !o.end, 'PHP and JS: the same value of 24,000 hands and the same end of every round', `${o.val} ${o.end}`);
	R.ok(!o.car && !o.wor, `PHP and JS: the same careful card in ${cases.length} positions`, `${o.car} ${o.wor} ${JSON.stringify(o.why)}`);
	R.ok(!Object.keys(o.err).length, 'the time of a turn: never early, short after silence, always to the end, 52 cards', JSON.stringify(o.err));
	R.ok(!o.leak, `nothing secret in ${o.views} views`, String(o.leak));
	R.ok(o.w[0] > 52, "the server's cards are sensible (against random ones)", o.w.slice(0, 2).join(':'));
	R.ok(Math.abs(o.first[0] - 1000) < 110 && o.seen === 52, 'both seats begin equally often, every card can come', `${o.first.join(':')} ${o.seen}`);
	R.ok(o.re[0] === 0 && o.re[1].join() === '1,2,0', 'a rematch: the other one deals');
	R.ok(o.slow < 100, 'quick', `own card ${o.slow} ms, state ${o.bytes} bytes`);
}

async function call(p, body, token) {
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	return r.json().catch(() => ({ ok: false, code: 'html' }));
}
async function api() {
	const G = await load(), id = Number((await (await fetch(`${T.BASE}/games/${SLUG}/`)).text()).match(/data-game-id="(\d+)"/)[1]);
	const c = await call('/rooms', { game: id, public: false, player_id: ID.a, nickname: 'QC یک', options: { target: 3 } }), j = await call(`/rooms/${c.code}/join`, { player_id: ID.b, nickname: 'QC دو' }), tk = [c.token, j.token];
	if (!c.ok || !j.ok) return R.ok(false, 'room', JSON.stringify([c, j]).slice(0, 300));
	R.ok(j.state.target === 3 && Array.isArray(j.re), 'the host chose a match to 3; reactions are there');
	const mv = (k, move) => call(`/rooms/${c.code}/move`, { move }, tk[k]), get = async (k) => (await call(`/rooms/${c.code}?since=0`, null, tk[k])).state;
	let v = [await get(0), await get(1)], bad = [], steps = 0, rounds = 0, burnt = [null, null], no = [], full = null, twice = null, hid = 0, lastRound = 1;
	const stranger = await call(`/rooms/${c.code}?since=0`, null, 'nobody');
	R.ok(!['h', 's', 'b', 'dr', 'last', 'pk', 'lr'].some((x) => x in (stranger.state || {})), 'a stranger sees no cards', Object.keys(stranger.state || {}).join());
	for (; !v[0].over && steps < 900; steps++) {
		const t = v[0].turn, s = v[t], o = v[1 - t];
		if (s.round !== lastRound) { lastRound = s.round; burnt = [null, null]; }
		if (typeof o.h[t] !== 'number' || typeof s.h[1 - t] !== 'number' || o.dr !== null || !s.h[t].includes(s.dr) || typeof o.pk !== 'number') bad.push('leak');
		if (!steps) no = [await mv(1 - t, { c: s.h[t][0], k: 0, n: s.n }), await mv(t, { c: (s.h[t][0] + 1) % 52 === s.h[t][1] ? 60 : [...Array(52).keys()].find((x) => !s.h[t].includes(x)), k: 0, n: s.n }), await mv(t, { c: s.h[t][0], k: 5, n: s.n }), await mv(t, { c: s.h[t][0], k: -1, n: s.n }), await mv(t, { c: s.h[t][0], k: 0, n: s.n + 1 }), await mv(t, { k: 0, n: s.n }), await call(`/rooms/${c.code}/move`, { move: { c: s.h[t][0], k: 0, n: s.n } }, 'nobody')];
		const col = s.s[t].findIndex((a) => a.length === 5);
		if (col >= 0 && !full) full = await mv(t, { c: s.h[t][0], k: col, n: s.n });
		if (burnt[t] !== null && !twice) twice = await mv(t, { c: s.h[t][0], k: G.BURN, n: s.n });
		const r = { h: [], s: s.s, b: [null, null], turn: t, pk: Array(s.pk) };
		r.h[t] = s.h[t]; r.h[1 - t] = []; r.b[t] = s.b[t];
		const m = steps === 5 && r.b[t] === null ? [s.h[t][2], G.BURN] : t ? G.careful(r, t) : pick(G.options(r, t));
		const a = await mv(t, { c: m[0], k: m[1], y: steps % 5, n: s.n });
		if (!a.ok) { bad.push(a.code); break; }
		if (steps === 4 && (await mv(t, { c: m[0], k: m[1], n: s.n })).ok) bad.push('twice');
		v[t] = a.state; v[1 - t] = await get(1 - t);
		if (m[1] === G.BURN) { burnt[t] = m[0]; hid++; const x = v[1 - t]; if (x.last.n === s.n + 1 && (x.last.c !== null || x.b[t] !== true && x.round === s.round)) bad.push('burnt card seen'); }
		if (a.state.lr && a.state.lr.n === a.state.n) { rounds++; if (JSON.stringify(v[1 - t]).includes('"b":[') && a.state.round === s.round && !a.state.over) bad.push('round'); }
		if (v[0].last.y !== steps % 5 || v[1].last.y !== steps % 5) bad.push('way');
	}
	R.ok(no.every((r) => r.ok === false) && full && !full.ok && twice && !twice.ok, 'refused: the other one, a card I do not have, wrong places, a wrong event, a stranger, a full slot, a second burning', [...no, full, twice].map((r) => r && r.code).join());
	R.ok(!bad.length && v[0].over && Math.max(...v[0].score) === 3, 'a whole match to 3 over REST, nothing secret in any answer', `${steps} cards, ${rounds} rounds, ${hid} burnt, ${v[0].score.join(':')} ${[...new Set(bad)]}`);
	const a = await call(`/rooms/${c.code}/rematch`, {}, tk[0]), b = await call(`/rooms/${c.code}/rematch`, {}, tk[1]);
	R.ok(a.ok && b.ok && !b.state.over && b.state.n === 1 && b.state.score.join() === '0,0' && b.state.target === 3, 'rematch: a new round, the same length');
	const l = await call(`/rooms/${c.code}/leave`, {}, tk[0]);
	R.ok(l.state.over && l.state.winner === 1, 'whoever leaves loses');
}

/* ---------- pages ---------- */
const look = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug, s = d && d._s, n = d && d._net && d._net(), r = s && s.r; return s && { r: r && { h: r.h, s: r.s, b: r.b, dr: r.dr, turn: r.turn, dealer: r.dealer, pk: Array.isArray(r.pk) ? r.pk.length : r.pk }, phase: s.phase, score: s.score, round: s.round, n: n && n.n, busy: n && n.busy, seat: n && n.seat, vn: n && n.v.n, slow: n && n.v.slow, tt: n && n.v.tt, auto: n && n.v.auto, status: document.querySelector('[data-status]').textContent, layer: !document.querySelector('[data-layer]').hidden }; });
/** A card of mine to a place, the way a person does it. how: tap | drag | keys */
const move = async (p, c, k, how = 'tap') => {
	const at = await p.page.evaluate((c, k) => { const d = document.querySelector('[data-stage]').kmprDebug; return [d._card(c), d._place(k)]; }, c, k);
	if (how === 'drag') {
		const cdp = p.cdp || (p.cdp = await p.page.createCDPSession()), go = (type, x, y) => (p.touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints: type === 'End' ? [] : [{ x, y }] }) : p.page.mouse[{ Start: 'down', Move: 'move', End: 'up' }[type]](...(type === 'Move' ? [x, y] : [])));
		if (!p.touch) await p.page.mouse.move(...at[0]);
		await go('Start', ...at[0]);
		const [dx, dy] = [at[1][0] - at[0][0], at[1][1] + (p.touch ? 36 : 0) - at[0][1]];
		for (let i = 1; i <= 6; i++) { await go('Move', at[0][0] + (dx * i) / 6, at[0][1] + (dy * i) / 6); await sleep(16); }
		if (p.onHold) { await sleep(120); await p.onHold(); p.onHold = null; }
		return go('End');
	}
	if (how === 'keys') {
		for (let i = 0; i < 8; i++) { await p.page.keyboard.press('ArrowRight'); const s = await p.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._sel?.()); if (s === c) break; }
		return p.page.keyboard.press(k === 4 ? 'KeyB' : `Digit${k + 1}`);
	}
	await T.tapAt(p, ...at[0]);
	await sleep(50);
	await T.tapAt(p, ...at[1]);
};
const nextOf = (G, v, wise) => { const r = { h: [v.r.h[0], []], s: v.r.s, b: [v.r.b[0], null], turn: 0, pk: Array(v.r.pk) }; return wise ? G.careful(r, 0) : pick(G.options(r, 0)); };
const layer = (p) => p.page.evaluate(() => { const l = document.querySelector('[data-layer]:not([hidden])') || document.querySelector('[data-overlay]:not([hidden])'); return l ? l.innerText.replace(/\s+/g, ' ').slice(0, 220) : ''; });

async function bot() {
	const G = await load(), b = await T.launch(), p = await T.open(b, SLUG, T.SIZES.find((x) => x[0] === sa));
	const until = async (q) => { await p.page.waitForSelector(q, { timeout: 15000 }); await p.page.evaluate((q) => document.querySelector(q).click(), q); };
	try {
		await T.play(p);
		await until('[data-mx-card="ai"]');
		await until('[data-mx="ai"]');
		let cards = 0, again = false, wrong = 0, burnt = 0;
		const t0 = Date.now();
		while (Date.now() - t0 < 240000) {
			const v = await look(p);
			if (!v || v.phase === 'show' || v.phase === 'over') break;
			if (v.phase !== 'mine') { await sleep(80); continue; }
			if (cards === 7 && !again) {
				again = true;
				const was = v.r;
				// _lib.open empties the snapshots of every new page: carry this one over
				await p.page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); sessionStorage.setItem('qc', localStorage.getItem('kmpr_snap_panj-dast')); });
				await p.page.evaluateOnNewDocument(() => { const s = sessionStorage.getItem('qc'); if (s) localStorage.setItem('kmpr_snap_panj-dast', s); });
				await p.page.reload({ waitUntil: 'domcontentloaded' });
				await sleep(2500);
				const btn = await p.page.evaluate(() => { const o = document.querySelector('[data-overlay]:not([hidden])'); const e = o && (o.querySelector('[data-act="resume"]') || o.querySelector('[data-act="play"]')); return e ? e.dataset.act : ''; });
				if (btn) await T.tapSel(p, `[data-overlay] [data-act="${btn}"]`);
				await p.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?._s?.r, { timeout: 15000 }).catch(() => {});
				await sleep(500);
				const now = await look(p);
				R.ok(now && now.r && JSON.stringify(now.r.s) === JSON.stringify(was.s) && now.r.h[0].slice().sort().join() === was.h[0].slice().sort().join(), 'after a reload the same table', btn);
				continue;
			}
			const [c, k] = cards === 3 ? [v.r.h[0][1], 4] : nextOf(G, v, true), left = v.r.pk;
			const how = sa === 'd1280' ? ['tap', 'drag', 'keys'][cards % 3] : ['tap', 'drag'][cards % 2];
			await move(p, c, k, how);
			await sleep(60);
			const w = await look(p);
			if (k === 4) burnt++;
			if (!(w.phase !== 'mine' || w.r.pk < left)) { wrong++; R.note(`${how} card ${c} to ${k} did nothing: ${w.status}`); if (wrong > 4) break; }
			else cards++;
		}
		R.ok(cards === 21 && !wrong, 'a whole round by hand: 21 cards', `${cards}, ${wrong} missed, ${burnt} burnt, ${Math.round((Date.now() - t0) / 1000)} s`);
		await p.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug._s?.phase === 'over' || document.querySelector('[data-pdnext]') || document.querySelector('[data-overlay]:not([hidden])') || !document.querySelector('[data-layer]').hidden, { timeout: 30000 });
		await sleep(1500);
		const t = await layer(p);
		R.ok(/دست/.test(t) || !!(await p.page.$('[data-pdnext]')), 'the result is told', t);
		await T.shot(p, SLUG, 'result');
		const l = await T.layout(p);
		R.ok(!l.length, 'layout', l.join(' · '));
	} catch (e) { R.ok(false, 'stopped', e.message); await T.shot(p, SLUG, 'stop'); }
	R.ok(!p.errors.length, 'no page errors', p.errors.join(' | '));
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
}

async function pages() {
	const G = await load(), b = await T.launch(), all = [];
	const dev = process.env.QC_DEV ? require('../dev-build') : null, bundle = dev && (await dev.build(SLUG));
	const person = async (k, nick, url, size, style) => {
		const [name, w, h, touch] = T.SIZES.find((x) => x[0] === size), page = await (await b.createBrowserContext()).newPage(), errors = [];
		page.on('pageerror', (e) => errors.push(e.message));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 2 });
		await page.evaluateOnNewDocument((id, nickname, style) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style, hue: style === 'girl' ? 330 : 200 } })), ID[k], nick, style);
		if (dev) await dev.attach(page, bundle);
		await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(700);
		const p = { page, errors, name, w, h, touch, nick, k };
		all.push(p);
		return p;
	};
	const until = async (p, q, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, q)) return; await sleep(200); } throw new Error('missing ' + q); };
	const same = (x, y) => JSON.stringify(x.r.s) === JSON.stringify([y.r.s[1], y.r.s[0]]) && x.score.join() === y.score.slice().reverse().join() && x.r.pk === y.r.pk;
	try {
		const A = await person('a', 'QC سارا', `${T.BASE}/games/${SLUG}/`, sa, 'girl');
		await until(A, '[data-act="play"]');
		await until(A, '[data-mx-card="online"]');
		await A.page.waitForSelector('[data-mx="create"]');
		await T.shot(A, SLUG, 'ways');
		if (what === 'late') await A.page.evaluate(() => { const o = [...document.querySelectorAll('[data-layer] button')].find((x) => /۳ امتیاز/.test(x.textContent)); o && o.click(); });
		await until(A, '[data-mx="create"]');
		await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
		const B = await person('b', 'QC مهدی', await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url), sb, 'boy'), two = [A, B];
		for (const p of two) await p.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden && document.querySelector('.mx.is-timed') && document.querySelector('[data-stage]').kmprDebug?._net?.(), { timeout: 20000 });
		R.ok(true, 'the invitation starts the match for both');
		await sleep(1900);
		await Promise.all(two.map((p) => T.shot(p, SLUG, 'dealing')));
		const ready = async (ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = [await look(A), await look(B)]; if (v.every((q) => q && !q.busy && q.n === q.vn && ['mine', 'rival', 'over'].includes(q.phase)) && v[0].n === v[1].n) return v; if (Date.now() > end) return v; await sleep(90); } };
		let v = await ready();
		R.ok(v[0].seat === 0 && v[1].seat === 1 && v[0].r.turn === 1 - v[1].r.turn && typeof v[0].r.h[1] === 'number' && typeof v[1].r.h[1] === 'number', 'one of them begins, nobody has the cards of the other', `${v[0].status} | ${v[1].status}`);
		for (const p of two) { const l = await T.layout(p); R.ok(!l.length, `${p.name}: layout`, l.join(' · ')); }
		const code = await A.page.evaluate(() => Object.keys(JSON.parse(sessionStorage.getItem('kmpr_room_tokens'))).pop());
		if (what === 'late') {
			const i = v[0].r.turn, me = two[i], he = two[1 - i], t0 = Date.now(), was = v[0].n;
			let warned = '', told = false;
			while (Date.now() - t0 < 75000 && (await look(me)).vn === was) { if (!warned && (await me.page.$('.mx.is-late'))) { await sleep(1500); warned = (await look(me)).status; await T.shot(me, SLUG, 'late'); } await sleep(200); }
			const took = Math.round((Date.now() - t0) / 1000);
			for (let k = 0; k < 12 && !told; k++) { told = await me.page.evaluate(() => document.body.innerText.includes('وقتت تمام شد')); await sleep(150); }
			R.ok(/ثانیه وقت داری/.test(warned) && told && took > 30, 'warned before, told after', `${warned} · ${took} s`);
			v = await ready();
			R.ok(same(v[0], v[1]) && v[0].n === was + 1 && v[i].slow[v[i].seat], 'a card was put for the silent one, on both tables');
			const m = nextOf(G, v[1 - i], true);
			await move(he, m[0], m[1]);
			await sleep(900);
			v = await ready();
			R.ok(v[i].tt === 12 && v[1 - i].n === was + 2, 'the next time is short', `${v[i].tt} s`);
			const w = nextOf(G, v[i], true);
			await move(me, w[0], w[1], 'drag');
			await sleep(900);
			v = await ready();
			R.ok(!v[i].slow[v[i].seat] && v[i].n === was + 3, 'whoever answers has the whole time again');
			// not reached: the card comes back
			const o = v[1 - i], c = nextOf(G, o, true);
			await he.page.setOfflineMode(true);
			await move(he, c[0], c[1]);
			await sleep(6500);
			const back = await look(he);
			await he.page.setOfflineMode(false);
			await sleep(4500);
			const now = await look(he);
			R.ok(back.r.h[0].length === 6 && now.r.h[0].length === 6 && now.phase === 'mine', 'without a connection the card comes back into the hand', `${back.status} | ${now.status}`);
			// to the last two cards of a round of a match to 3
			const set = (n) => wp(`$r = kmpr_room_mutate('${code}', function ($r) { $s = $r['state']; $p = kmpr_pd_pack(); $s['s'] = array(array(), array()); foreach (array(0, 1) as $k) { $s['h'][$k] = array_splice($p, 0, 5); $s['b'][$k] = null; for ($j = 0; $j < 4; $j++) $s['s'][$k][$j] = array_splice($p, 0, $j ? 5 : 4); } $s['turn'] = 0; $s['b'][1] = array_pop($p); $s['pk'] = array_splice($p, 0, 3); $s['last'] = null; $s['n'] += 2; $s = kmpr_pd_clock(kmpr_pd_draw($s), 4); $r['state'] = $s; return $r; }); echo is_wp_error($r) ? 0 : 1;`);
			set();
			await sleep(3500);
			v = await ready();
			R.ok(v[0].r.pk === 2 && same(v[0], v[1]), 'a phone that missed something stands right at once', `${v[0].status} | ${v[1].status}`);
			for (let k = 0; k < 3; k++) { v = await ready(); const q = v[0].r.turn ? 1 : 0, z = nextOf(G, v[q], true); await move(two[q], z[0], z[1]); await sleep(1300); }
			await sleep(2500);
			await Promise.all(two.map((p) => T.shot(p, SLUG, 'near')));
			await A.page.waitForSelector('.pd-end', { timeout: 20000 });
			await sleep(900);
			await Promise.all(two.map((p) => T.shot(p, SLUG, 'told')));
			await Promise.all(two.map((p) => p.page.waitForFunction(() => { const s = document.querySelector('[data-stage]').kmprDebug._s; return s.round === 2 && ['mine', 'rival'].includes(s.phase); }, { timeout: 30000 }).catch(() => {})));
			v = await ready();
			const sum = v[0].score[0] + v[0].score[1];
			R.ok(v[0].round === 2 && same(v[0], v[1]) && v[0].r.pk === 41 && sum < 2 && !(await A.page.$('.pd-end')), 'the next round of a match to 3 begins by itself on both', `${v[0].score.join(':')} | ${v[0].status} | ${v[1].status}`);
		} else {
			let differ = 0, seenN = 0, cards = 0, laughed = null, leak = 0, reload = false, reacted = false;
			const end = Date.now() + 260000;
			while (Date.now() < end && cards < 42) {
				v = await ready(20000);
				if (v[0].n > seenN) { seenN = v[0].n; if (!same(v[0], v[1])) { differ++; R.note('differ ' + JSON.stringify(v.map((x) => [x.n, x.r.s]))); } }
				if (v[0].phase === 'show' || v[0].phase === 'over') break;
				const i = v[0].r.turn, me = two[i], he = two[1 - i], mine = v[i];
				if (mine.phase !== 'mine') { R.note(`waiting: ${JSON.stringify(v.map((x) => [x.phase, x.n, x.vn, x.busy]))}`); await sleep(400); continue; }
				if (cards === 6 && !reacted) {
					reacted = true;
					await until(A, '[data-rx]');
					await sleep(300);
					await T.shot(A, SLUG, 'tray');
					const box = await A.page.$eval('.rx-tray', (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
					R.ok(box.every((q) => q >= 0), 'the six faces are inside the screen', box.join());
					await until(A, '[data-rx-k="bravo"]');
					const seen = await B.page.waitForSelector('.pd-who .rx-say', { timeout: 5000 }).then(() => true, () => false);
					await T.shot(B, SLUG, 'react');
					R.ok(seen, 'the reaction is seen on the other phone');
				}
				if (cards === 12 && !reload) {
					reload = true;
					await B.page.reload({ waitUntil: 'domcontentloaded' });
					const back = await B.page.waitForFunction(() => document.querySelector('[data-stage]').kmprDebug?._net?.() && document.querySelector('[data-layer]').hidden, { timeout: 20000 }).then(() => true, () => false);
					await sleep(700);
					v = await ready();
					R.ok(back && v[1].seat === 1 && same(v[0], v[1]) && v[1].r.b[0] === mine.r.b[0] | (i === 0), 'after a reload the same table and chair');
				}
				const m = cards === 9 ? [mine.r.h[0][2], 4] : nextOf(G, mine, i === 0), way = cards % 5;
				if (cards < 12) await me.page.evaluate((w) => { document.querySelector('[data-way-btn]').click(); document.querySelector(`[data-way="${w}"]`).click(); }, way);
				await move(me, m[0], m[1], cards % 3 === 1 ? 'drag' : 'tap');
				cards++;
				if (m[1] === 4 && !laughed) {
					const got = await he.page.waitForSelector('.pd-laugh', { timeout: 6000 }).then(() => true, () => false);
					laughed = { got, name: await he.page.$eval('.pd-laugh', (e) => e.innerText).catch(() => '') }; // it stays two seconds: read first
					await sleep(300);
					await Promise.all(two.map((p) => T.shot(p, SLUG, `burn-${p === me ? 'me' : 'he'}`)));
				}
				if (m[1] === 4) { await he.page.waitForFunction((n) => document.querySelector('[data-stage]').kmprDebug._net().v.n > n, { timeout: 8000 }, mine.n); const x = await he.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._net().v); if (x.last.k === 4 && x.last.c !== null) leak++; if (JSON.stringify(x.b[i]) !== 'true') leak++; }
				if (cards === 24) await Promise.all(two.map((p) => T.shot(p, SLUG, 'mid')));
				await sleep(120);
			}
			R.ok(!differ && cards === 42, 'both tables are the same after every card of the round', `${cards} cards, ${differ} differ`);
			R.ok(laughed && laughed.got && laughed.name.includes(two[0].nick) | laughed?.name.includes(two[1].nick), 'the face of the one who burnt a card comes up, with the name', laughed && laughed.name);
			R.ok(!leak, 'the other one never gets the burnt card', String(leak));
			await sleep(2500);
			await Promise.all(two.map((p) => T.shot(p, SLUG, 'compare')));
			await sleep(5600);
			await Promise.all(two.map((p) => T.shot(p, SLUG, 'hidden')));
			await Promise.all(two.map((p) => p.page.waitForFunction(() => !document.querySelector('[data-layer]').hidden, { timeout: 30000 })));
			await sleep(900);
			const [ra, rb] = [await layer(A), await layer(B)];
			await Promise.all(two.map((p) => T.shot(p, SLUG, 'end')));
			const draw = (await look(A)).phase !== 'over';
			R.ok(draw || (/بردی/.test(ra) !== /بردی/.test(rb) && !!ra && !!rb), 'one won, the other lost', `${ra} | ${rb}`);
			await until(A, '[data-mx="rematch"]');
			await sleep(1200);
			await until(B, '[data-mx="rematch"]');
			await sleep(3000);
			v = await ready();
			R.ok(v[0].r.pk === 41 && same(v[0], v[1]) && !v[0].layer && !v[1].layer && v[0].r.s.flat(2).length === 0, 'rematch: a new round for both', `${v[0].status} | ${v[1].status}`);
			await B.page.evaluate(() => document.querySelector('[data-mx="menu"]').click());
			await until(B, '[data-mx="leave-room"]');
			await until(B, '[data-mx="confirm-yes"]');
			await A.page.waitForFunction(() => !document.querySelector('[data-layer]').hidden, { timeout: 12000 });
			await sleep(300);
			R.ok(/حریف از بازی بیرون رفت/.test(await layer(A)), 'somebody leaves: the other one is told and wins', await layer(A));
			await until(B, '[data-mx-card="ai"]');
			await until(B, '[data-mx="ai"]');
			await sleep(3000);
			const r = await B.page.evaluate(() => ({ net: document.querySelector('[data-stage]').kmprDebug._net(), rx: document.querySelector('[data-rx]').hidden }));
			R.ok(!r.net && r.rx, 'then a robot game: no reactions');
		}
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		for (const p of all) await T.shot(p, SLUG, `stop-${p.k}`).catch(() => {});
	}
	for (const p of all) R.ok(!p.errors.length, `no page errors (${p.nick})`, p.errors.slice(0, 2).join(' | '));
	await Promise.all(all.map((p) => p.page.goto('about:blank').catch(() => {})));
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
}

/** Looks at the table in every state; no card is chosen by chance. */
async function layouts() {
	const b = await T.launch();
	for (const size of T.SIZES) {
		const p = await T.open(b, SLUG, size), dbg = (f, ...a) => p.page.evaluate(f, ...a);
		try {
			await T.play(p);
			await dbg(() => document.querySelector('[data-mx-card="ai"]').click());
			await sleep(250);
			await dbg(() => document.querySelector('[data-mx="ai"]').click());
			await sleep(4600);
			const set = (n) => dbg((n) => { const d = document.querySelector('[data-stage]').kmprDebug, P = [...Array(52).keys()].sort((a, b) => ((a * 7919 + 13) % 53) - ((b * 7919 + 13) % 53)), r = { pk: P, h: [[], []], s: [[[], [], [], []], [[], [], [], []]], b: [null, null], dealer: 1, turn: 0, dr: null }; for (let i = 0; i < 10; i++) r.h[i % 2].push(P.pop()); for (let i = 0; i <= n; i++) { r.dr = P.pop(); r.h[r.turn].push(r.dr); if (i === n) break; const s = r.turn; r.s[s][(i >> 1) % 4].push(r.h[s].splice(i % 5, 1)[0]); r.turn = 1 - s; } d._set(r); return r.h[0]; }, n);
			const bad = [];
			const see = async (label) => { await sleep(450); (await T.layout(p)).forEach((x) => bad.push(`${label}: ${x}`)); };
			const h = await set(24);
			await see('mid');
			const at = await dbg((c) => document.querySelector('[data-stage]').kmprDebug._card(c), h[1]);
			await T.tapAt(p, ...at);
			await see('chosen');
			const o = await dbg(() => ({ sel: document.querySelectorAll('.pd-c.is-sel').length, open: document.querySelectorAll('.pd-lane.is-open').length, maybe: document.querySelectorAll('.pd-tag.is-maybe').length, clip: [...document.querySelectorAll('.pd-tag')].filter((t) => t.scrollWidth > t.clientWidth + 1).length }));
			if (o.sel !== 1 || o.open !== 4 || o.clip) bad.push('chosen ' + JSON.stringify(o));
			await set(38);
			await see('full');
			await dbg(() => document.querySelector('[data-way-btn]').click());
			await see('sheet');
			const box = await dbg(() => { const r = document.querySelector('[data-ways]').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
			if (box.some((x) => x < 0)) bad.push('sheet ' + box);
			await dbg(() => document.querySelector('[data-way-btn]').click());
			R.ok(!bad.length, `${size[0]}: every state fits`, bad.join(' · ') + (p.errors.length ? ' ERR ' + p.errors.join() : ''));
			R.ok(!p.errors.length, `${size[0]}: no page errors`, p.errors.join());
		} catch (e) { R.ok(false, `${size[0]} stopped`, e.message); await T.shot(p, SLUG, 'stop'); }
		await p.page.close();
	}
	R.done();
	b.process().kill('SIGKILL');
	process.exit();
}
(async () => {
	if (what === '--rules' || what === '--api') {
		await (what === '--rules' ? rules() : api());
		return R.done();
	}
	await ({ bot, layout: layouts }[what] || pages)();
})();
