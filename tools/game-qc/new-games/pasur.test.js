/**
 * QC of «پاسور» (pasur).
 *   node pasur.test.js --rules [--games=400]     PHP room rules ↔ engines/pasur-rules.js: same states, views, refusals, points
 *   node pasur.test.js --time                    the time of a turn and the reactions on the server
 *   node pasur.test.js --api                     a match over REST: hidden cards, wrong moves, stale and double sends
 *   QC_DEV=pasur node pasur.test.js --bot | --extra | --online [--full] [--sizes=p360,p390,l844,d1280]   (NODE_PATH=../../korosh-qc/node_modules)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const BASE = process.env.BASE || 'http://localhost:10039';
const REST = `${BASE}/wp-json/kmpr/v1/games`;
const has = (k) => process.argv.includes(k);
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ID = ['aaaaaaaa-9999-4999-8999-0000000a5001', 'aaaaaaaa-9999-4999-8999-0000000a5002'];
let fails = 0;
const ok = (c, label, extra = '') => {
	if (!c) fails++;
	console.log(`${c ? 'PASS' : 'FAIL'} ${label}${extra !== '' ? ' — ' + extra : ''}`);
	return !!c;
};
const rules = async () => {
	const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), 'rules.mjs');
	fs.copyFileSync(path.join(ROOT, 'themes/kmpr/javascript/games/engines/pasur-rules.js'), f);
	return import(f);
};
const wp = (code) => {
	const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), 'run.php');
	fs.writeFileSync(f, '<?php\n' + code);
	// wp.sh has one temp file for everybody: another agent may be in it just now
	for (let i = 0; ; i++) {
		try {
			return execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), `include "${f}";`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
		} catch (e) {
			if (i > 30 || !/File exists/.test(String(e.stderr))) throw e;
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
		}
	}
};

/* ---------- PHP ↔ JS ---------- */
async function rulesTest() {
	const R = await rules();
	const n = Number(arg('games', 400));
	const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), 'games.jsonl');
	wp(`$f = fopen("${file}", "w"); $N = ${n};
$try = fn($s, $seat, $c, $t) => is_wp_error(kmpr_room_pasur_move($s, $seat, array("c" => $c, "t" => $t))) ? 0 : 1;
for ($g = 0; $g < $N; $g++) {
	$s = kmpr_room_pasur_init(array("best_of" => $g % 4 ? 1 : 62), $g % 5 === 1 ? $s : null);
	$deck = kmpr_ps_deck(); $x = kmpr_ps_deal_hand(array("dealer" => 1, "hands" => array(array(), array()), "deal" => 0), $deck);
	fwrite($f, wp_json_encode(array("s" => $s, "deck" => $deck, "dealt" => array($x["table"], $x["hands"], $x["pile"], $x["turn"]))) . "\\n");
	while (!$s["over"]) {
		$seat = $s["turn"]; $h = $s["hands"][$seat]; $c = $h[mt_rand(0, count($h) - 1)]; $o = kmpr_ps_options($c, $s["table"]);
		$bad = $try($s, 1 - $seat, $s["hands"][1 - $seat][0] ?? $c, array()) + $try($s, $seat, $s["pile"][0] ?? 99, array()) + $try($s, $seat, "x", array());
		$bad += $o ? $try($s, $seat, $c, array()) + $try($s, $seat, $c, array_merge($o[0], $o[0])) : $try($s, $seat, $c, array($s["table"][0] ?? 5));
		$t = $o ? $o[mt_rand(0, count($o) - 1)] : array(); $q = $t; shuffle($q);
		$s = kmpr_room_pasur_move($s, $seat, array("c" => $c, "t" => $q));
		$s = json_decode(wp_json_encode($s), true);
		fwrite($f, wp_json_encode(array("m" => array($seat, $c, $t), "o" => $o, "bad" => $bad, "s" => $s, "v" => array(kmpr_room_pasur_view($s, 0), kmpr_room_pasur_view($s, 1)))) . "\\n");
	}
}`);
	const st = { games: 0, moves: 0, hands: 0, surs: 0, bad: 0, diff: 0, view: 0, leak: 0, opt: 0, deck: 0, points: 0, jack: 0, max: 0, bytes: 0, dealer: 0 };
	let s = null;
	const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const norm = (x) => { const k = {}; Object.keys(x).sort().forEach((y) => (k[y] = x[y])); return k; };
	const whole = (x) => [...x.pile, ...x.hands.flat(), ...x.table, ...x.won.flat()].sort((a, b) => a - b);
	const FULL = [...Array(52).keys()];
	for (const line of fs.readFileSync(file, 'utf8').trim().split('\n')) {
		const L = JSON.parse(line);
		if (!L.m) {
			s = L.s;
			st.games++;
			if (!eq(whole(s), FULL)) st.deck++;
			if (s.table.some((c) => c % 13 === 9)) st.jack++;
			// the deal itself: JS must lay out the same deck the same way
			const js = R.newMatch(s.len, 1, L.deck);
			if (!eq([js.table, js.hands, js.pile, js.turn], L.dealt)) st.deck++;
			continue;
		}
		st.moves++;
		st.bad += L.bad;
		st.bytes = Math.max(st.bytes, JSON.stringify(L.s).length);
		const [seat, c, t] = L.m;
		if (!eq(R.optionsOf(c, s.table), L.o)) st.opt++;
		const hand = s.hand;
		const wonBefore = s.won;
		const js = JSON.parse(JSON.stringify(s));
		const why = R.play(js, seat, c, t, () => FULL.slice());
		if (why) st.diff++;
		if (L.s.hand !== hand) {
			// a new hand has its own random deck: compare everything except the cards
			st.hands++;
			if (!eq(whole(L.s), FULL)) st.deck++;
			if (L.s.table.some((x) => x % 13 === 9)) st.jack++;
			if (L.s.dealer !== 1 - s.dealer || L.s.turn !== s.dealer) st.dealer++;
			for (const k of ['pile', 'hands', 'table']) js[k] = L.s[k];
		} else if (L.s.over) st.hands++;
		else if (!eq(whole(L.s), FULL)) st.deck++;
		if (!eq(norm(js), norm(L.s))) st.diff++;
		if (L.s.ev.sur) st.surs++;
		if (L.s.res && L.s.res.h === hand && (L.s.over || L.s.hand !== hand)) {
			// fixed points of a hand: 7 + 2 + 3 + 4 + 4, plus five per sur
			const r = L.s.res.r;
			if (r[0][6] + r[1][6] - 5 * (r[0][5] + r[1][5]) !== 20 && L.s.res.to >= 0) st.points++;
			st.max = Math.max(st.max, ...L.s.pts);
		}
		for (const x of [0, 1]) {
			if (!eq(L.v[x], R.viewOf(L.s, x))) st.view++;
			const open = new Set([...L.s.hands[x], ...L.s.table, ...wonBefore.flat(), ...L.s.won.flat(), c, ...(L.s.res ? [L.s.res.ev.c, ...L.s.res.ev.t, ...L.s.res.left] : [])]);
			const told = [...L.v[x].me, ...L.v[x].table];
			if (told.some((k) => !open.has(k)) || ['pile', 'opp'].some((k) => typeof L.v[x][k] !== 'number') || L.v[x].hands || L.v[x].won) st.leak++;
		}
		s = L.s;
	}
	ok(st.games === n && st.moves > n * 40, `${st.games} matches, ${st.hands} hands, ${st.moves} moves, ${st.surs} surs played in PHP`, `most points ${st.max}, state ≤ ${st.bytes} bytes`);
	ok(!st.bad, 'every wrong move refused (turn, foreign card, garbage, missing set, double set, impossible set)', st.bad);
	ok(!st.opt, 'same capture sets in PHP and JS', st.opt);
	ok(!st.diff, 'same state after every move in PHP and JS', st.diff);
	ok(!st.view && !st.leak, 'same view, nothing hidden in it', `${st.view} / ${st.leak}`);
	ok(!st.deck && !st.jack && !st.dealer, '52 different cards, no jack on the first table, dealer alternates', `${st.deck} / ${st.jack} / ${st.dealer}`);
	ok(!st.points, 'points of a hand always add up', st.points);
	// fixed cases
	const c = (s, r) => s * 13 + r; // r: 0–8 = 2–10
	ok(eq(R.optionsOf(c(0, 5), [c(1, 2), c(2, 0), c(3, 0), c(0, 10)]), [[c(1, 2)], [c(2, 0), c(3, 0)]]), 'a 7 takes the 4, or 2 and 2');
	ok(R.optionsOf(c(0, 9), [c(1, 10), c(1, 11)]).length === 0 && R.optionsOf(c(0, 9), [c(1, 10), c(1, 9), c(2, 3)])[0].length === 2, 'jack leaves queen and king');
	const base = () => ({ ...R.newMatch(1, 0, FULL.slice()), turn: 0 });
	const one = (deal, card, table, take) => { const s = Object.assign(base(), { deal, table: table.slice(), hands: [[card, 1], [2, 3]] }); R.play(s, 0, card, take, () => FULL.slice()); return s; };
	ok(one(2, c(0, 5), [c(1, 2)], [c(1, 2)]).sur[0] === 1, 'clearing the table is a sur');
	ok(one(2, c(0, 9), [c(1, 2)], [c(1, 2)]).sur[0] === 0, 'not with a jack');
	ok(one(6, c(0, 5), [c(1, 2)], [c(1, 2)]).sur[0] === 0, 'not in the last deal');
	ok(eq(R.countUp([26, 47, 12, 9, 27, 28, 29, 30, 31, 32], 2), [7, 1, 1, 1, 1, 2, 7 + 2 + 3 + 1 + 1 + 10]), 'points of a pile');
	// the match to 62: both past it → the higher wins; a tie plays on
	const end = (pts) => { const s = Object.assign(base(), { len: 62, pts, pile: [], deal: 6, hands: [[4], []], table: [], won: [[], []], last: -1 }); R.play(s, 0, 4, [], () => FULL.slice()); return s; };
	ok(end([70, 66]).winner === 0 && end([66, 70]).winner === 1 && end([66, 66]).over === false && end([61, 40]).over === false && end([62, 40]).winner === 0, 'match to 62');
}

/* ---------- REST ---------- */
async function call(p, body, token) {
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	const text = await r.text();
	try {
		return { http: r.status, text, ...JSON.parse(text) };
	} catch (e) {
		return { http: r.status, ok: false, code: 'html', text: text.slice(0, 200) };
	}
}
const gameId = async () => Number((await (await fetch(`${BASE}/games/pasur/`)).text()).match(/data-game-id="(\d+)"/)[1]);
/** Cards of the other hand or the pile in a reply? `mine` = what this seat holds. */
const keysOk = (st) => !st || (!('hands' in st) && !('won' in st) && !Array.isArray(st.pile) && !Array.isArray(st.opp));
async function apiTest() {
	const R = await rules();
	const g = await gameId();
	const a = await call('/rooms', { game: g, public: false, player_id: ID[0], nickname: 'QC یک' });
	ok(a.ok && a.status === 'waiting', 'room created', a.code || a.message);
	const b = await call(`/rooms/${a.code}/join`, { player_id: ID[1], nickname: 'QC دو' });
	const tk = [a.token, b.token];
	const get = (x) => call(`/rooms/${a.code}?v=0`, null, tk[x]);
	const mv = (x, m, v) => call(`/rooms/${a.code}/move`, { v, move: m }, tk[x]);
	const anon = await call(`/rooms/${a.code}?v=0`);
	ok(!anon.state || (!anon.state.me && !anon.state.table && !anon.state.hands && !anon.state.pile), 'no seat token: no cards at all', JSON.stringify(anon.state));
	let bad = 0;
	let leak = 0;
	let n = 0;
	let tried = 0;
	let v = await get(0);
	const seenBy = [new Set(), new Set()];
	while (!v.state.over && n < 60) {
		const t = v.state.turn;
		const views = [await get(0), await get(1)];
		views.forEach((w, x) => {
			if (!keysOk(w.state)) leak++;
			w.state.me.forEach((c) => seenBy[x].add(c));
			// the other hand may not be found in this reply
			const other = views[1 - x].state.me;
			const txt = JSON.stringify({ ...w.state, me: undefined, got: 0, clubs: 0, sur: 0, pts: 0, n: 0, res: null, ev: null, table: undefined });
			if (other.some((c) => w.state.me.includes(c) || w.state.table.includes(c))) leak++;
			if (/\[\d+,\d+,\d+,\d+/.test(txt)) leak++;
		});
		const s = views[t].state;
		const m = R.decide({ hand: s.me, table: s.table, mine: [], his: [], n: s.opp, lastDeal: false, sur: [0, 0], last: -1 }, 'medium');
		const ver = views[t].v;
		if (n < 8) {
			const o = R.optionsOf(m.c, s.table);
			const other = views[1 - t].state.me;
			const list = [[1 - t, { c: other[0] ?? 0, t: [] }], [t, { c: other[0] ?? 99, t: [] }], [t, { c: 'abc' }], [t, {}], [t, { c: m.c, t: o.length ? [] : [s.table[0] ?? 3] }], [t, { c: m.c, t: { a: { b: 1 } } }]];
			for (const [x, mm] of list) {
				if (!o.length && mm.t && mm.t.a) continue;
				tried++;
				const r = await mv(x, mm, ver);
				if (r.ok || r.http >= 500 || r.code === 'html') bad++;
			}
			if ((await mv(t, m, ver - 1)).code !== 'stale') bad++;
		}
		const both = n === 3 ? await Promise.all([mv(t, m, ver), mv(t, m, ver)]) : [await mv(t, m, ver)];
		if (both.filter((r) => r.ok).length !== 1) bad++;
		v = both.find((r) => r.ok) || (await get(0));
		n++;
	}
	ok(!bad, `${tried} wrong moves and stale / double sends refused`, bad);
	ok(!leak, 'the other hand and the pile are in no reply', leak);
	ok(v.state.over && v.state.res && [0, 1].includes(v.state.winner), `match over after ${n} moves`, JSON.stringify(v.state.res && v.state.res.r));
	await call(`/rooms/${a.code}/leave`, {}, tk[0]);

	// to 62 and once more with the same rival
	const a2 = await call('/rooms', { game: g, public: false, player_id: ID[0], nickname: 'QC یک', options: { best_of: 62 } });
	const b2 = await call(`/rooms/${a2.code}/join`, { player_id: ID[1], nickname: 'QC دو' });
	const tk2 = [a2.token, b2.token];
	let w = await call(`/rooms/${a2.code}?v=0`, null, tk2[0]);
	let k = 0;
	while (w.state && !w.state.over && k++ < 900) {
		const t = w.state.turn;
		const x = await call(`/rooms/${a2.code}?v=0`, null, tk2[t]);
		const m = R.decide({ hand: x.state.me, table: x.state.table, mine: [], his: [], n: x.state.opp, lastDeal: false, sur: [0, 0], last: -1 }, 'easy');
		w = await call(`/rooms/${a2.code}/move`, { v: x.v, move: m }, tk2[t]);
	}
	const end = w.state || {};
	ok(end.over && end.len === 62 && Math.max(...end.pts) >= 62 && end.hand > 1, 'a match to 62 over REST', JSON.stringify([k, end.hand, end.pts]));
	const r1 = await call(`/rooms/${a2.code}/rematch`, {}, tk2[0]);
	const r2 = await call(`/rooms/${a2.code}/rematch`, {}, tk2[1]);
	const f = (await call(`/rooms/${a2.code}?v=0`, null, tk2[0])).state || {};
	ok(r1.ok && r2.ok && f.m === 2 && f.len === 62 && f.me.length === 4 && f.table.length >= 4 && !f.over && f.pts.join() === '0,0', 'and a rematch to 62', JSON.stringify([f.m, f.len, f.me, f.pts, f.over]));
	await call(`/rooms/${a2.code}/leave`, {}, tk2[0]);
}

/* ---------- the time of a turn and the reactions, on the server ---------- */
function timeTest() {
	const out = JSON.parse(wp(`
$r = array("mine" => array(0, 0), "bad" => 0, "slow" => 0, "loop" => 0);
for ($g = 0; $g < 200; $g++) {
	$s = kmpr_ps_clock(kmpr_room_pasur_init(array("best_of" => 1)), 0);
	if (kmpr_room_pasur_tick($s) !== null) $r["bad"]++;
	while (!$s["over"]) {
		if ($s["turn"] === 0) {
			$s["dl"] = time() - 1; $t = microtime(true); $n = kmpr_room_pasur_tick($s); $r["slow"] = max($r["slow"], microtime(true) - $t);
			if (!$n || empty($n["ev"]["a"]) || $n["slow"][0] !== true || $n["n"] !== $s["n"] + 1) { $r["bad"]++; break; }
			$s = $n;
		} else {
			$m = kmpr_ps_moves($s["hands"][1], $s["table"]); $s = kmpr_room_pasur_play($s, 1, $m[array_rand($m)]);
			if (!empty($s["slow"][1]) || !empty($s["ev"]["a"])) $r["bad"]++;
		}
	}
	$r["mine"][$s["winner"]]++;
}
// nobody at the table: the game still comes to its end
$s = kmpr_ps_clock(kmpr_room_pasur_init(array("best_of" => 1)), 0);
while (!$s["over"] && $r["loop"]++ < 400) { $s["dl"] = time() - 1; $s = kmpr_room_pasur_tick($s); }
$r["end"] = $s["over"]; $r["after"] = kmpr_room_pasur_tick($s);
$old = kmpr_room_pasur_init(array()); $r["old"] = kmpr_room_pasur_tick($old)["dl"] - time();
echo wp_json_encode($r);`).trim().split('\n').pop());
	ok(!out.bad, 'time up: the server plays one legal card and says so; my own card gives the full time back', out.bad);
	ok(out.mine[0] > 130, 'its cards are sensible: it beats random cards', out.mine.join(' : '));
	ok(out.slow < 0.25, 'and quick', Math.round(out.slow * 1000) + ' ms');
	ok(out.end && out.after === null && out.old > 30, 'two silent players: the game ends; an old room gets a clock', JSON.stringify([out.loop, out.old]));
}
async function reactApi() {
	const g = await gameId();
	const a = await call('/rooms', { game: g, public: false, player_id: ID[0], nickname: 'QC یک' });
	const early = await call(`/rooms/${a.code}/react`, { r: 'laugh' }, a.token);
	const b = await call(`/rooms/${a.code}/join`, { player_id: ID[1], nickname: 'QC دو' });
	const re = (r, tk) => call(`/rooms/${a.code}/react`, { r }, tk);
	const v0 = await call(`/rooms/${a.code}?v=0`, null, b.token);
	const one = await re('laugh', a.token);
	const two = await re('wow', a.token);
	const bad = [await re('nope', b.token), await re('laugh', 'x'), await re({ a: 1 }, b.token)];
	const seen = await call(`/rooms/${a.code}?v=${v0.v}`, null, b.token);
	ok(!early.ok && one.ok && two.code === 'rate' && bad.every((x) => !x.ok && x.http < 500), 'reactions: one at a time, only known ones, only players', JSON.stringify([early.code, two.code, bad.map((x) => x.code)]));
	ok(seen.changed === false && seen.v === v0.v && seen.re[a.seat][0] === 'laugh', 'the other one gets it without a new version of the room', JSON.stringify(seen));
	const mover = v0.state.turn === a.seat ? a : b;
	const s = (await call(`/rooms/${a.code}?v=0`, null, mover.token)).state;
	const R = await rules();
	const c = s.me[0];
	ok((await call(`/rooms/${a.code}/move`, { v: v0.v, move: { c, t: R.optionsOf(c, s.table)[0] || [] } }, mover.token)).ok, 'a card played at the same moment is not stale');
	await call(`/rooms/${a.code}/leave`, {}, a.token);
}

/* ---------- browser ---------- */
const S = '[data-stage]';
const state = (p) => p.page.evaluate((q) => { const d = document.querySelector(q).kmprDebug; return d && d.qc(); }, S);
/** Play like a person: tap a card; with several sets tap one of them; press the button of the sheet. */
async function act(T, p, pickCard) {
	const s = await state(p);
	if (!s) return 'none';
	if (s.sheet) {
		if (await p.page.$(`.ps-sheet:not([hidden]) [data-next]:not([hidden])`)) await T.tapSel(p, '.ps-sheet [data-next]');
		await sleep(250);
		return 'sheet';
	}
	if (s.tray) {
		await T.tapSel(p, '.ps-tray [data-set]');
		await sleep(200);
		return 'tray';
	}
	if (!s.can) return 'wait';
	const c = pickCard ? pickCard(s) : s.me[0];
	const pt = await p.page.evaluate((c) => { const r = document.querySelector(`.ps-card.is-mine[data-c="${c}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }, c);
	await T.tapAt(p, pt.x, pt.y);
	await sleep(150);
	return 'play';
}
const byBot = (R) => (s) => R.decide({ hand: s.me, table: s.table, mine: [], his: [], n: 4, lastDeal: false, sur: [0, 0], last: -1 }, 'medium').c;

async function botTest(T, b, size) {
	const R = await rules();
	const p = await T.open(b, 'pasur', size);
	const sel = async (q) => { await p.page.waitForSelector(q, { visible: true, timeout: 10000 }); await T.tapSel(p, q); await sleep(350); };
	await T.play(p);
	await sel('[data-mx-card="ai"]');
	await T.shot(p, 'pasur', 'menu');
	await sel('[data-mx-level="easy"]');
	await sel(`[data-opt="best_of"][data-val="${has('--full') ? 62 : 1}"]`);
	await sel('[data-mx="ai"]');
	await sleep(2200);
	const probs = new Set(await T.layout(p));
	const seen = { play: 0, tray: 0, sheet: 0 };
	const end = Date.now() + (has('--full') ? 900000 : 240000);
	let shots = 0;
	let over = false;
	let maxGap = 0;
	while (Date.now() < end && !over) {
		const now = await state(p);
		if (now && now.sheet && !seen.sshot) { seen.sshot = 1; await sleep(2600); await T.shot(p, 'pasur', 'sheet'); (await T.layout(p)).forEach((x) => probs.add(x)); }
		const r = await act(T, p, byBot(R));
		if (seen[r] !== undefined) seen[r]++;
		if (r === 'play' && [2, 9, 17].includes(seen.play)) {
			await sleep(700);
			await T.shot(p, 'pasur', `game${++shots}`);
			(await T.layout(p)).forEach((x) => probs.add(x));
		}
		if (!seen.sur && (await p.page.$('.ps-sur.is-mine:not([hidden])'))) { seen.sur = 1; await sleep(330); await T.shot(p, 'pasur', 'sur'); }
		const s = await state(p);
		if (s && s.tray && !seen.tshot) { seen.tshot = 1; await sleep(300); await T.shot(p, 'pasur', 'tray'); (await T.layout(p)).forEach((x) => probs.add(x)); }
		if (s && s.fit > maxGap) maxGap = s.fit;
		over = await p.page.evaluate(() => !!document.querySelector('[data-overlay]:not([hidden]) [data-act="again"]') || !!document.querySelector('[data-layer]:not([hidden]) [data-mx="r-primary"]'));
		await sleep(120);
	}
	ok(over && seen.play >= 24 && seen.sheet >= 1, `${p.name}: a whole match against the robot`, JSON.stringify(seen));
	ok(!probs.size, `${p.name}: layout`, [...probs].join(' | '));
	ok(maxGap <= 1, `${p.name}: every card stays inside its area`, maxGap);
	ok(!p.errors.length, `${p.name}: no page errors`, p.errors.slice(0, 3).join(' | '));
	await sleep(900);
	await T.shot(p, 'pasur', 'end');
	const ach = await p.page.evaluate(() => (JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.pasur || {}).ach || []);
	console.log('     achievements:', ach.join(', ') || '—');
	await p.page.close();
}

/** Staged hands: the opening tap never chooses, a set, drag, keys, and a refresh in the middle. */
async function extraTest(T, b, size) {
	const p = await T.open(b, 'pasur', size);
	await T.play(p);
	const stage = async (st) => {
		await p.page.evaluate((st) => {
			const d = document.querySelector('[data-stage]').kmprDebug;
			d.start({ mode: { type: 'ai', level: 'easy', options: { best_of: 62 } } });
			const s = Object.assign(d._s, { len: 62, hand: 2, dealer: 1, turn: 0, deal: 3, pts: [0, 0], sur: [0, 0], won: [[], []], n: 20, ev: null, res: null, last: 0, pile: Array.from({ length: 24 }, (_, i) => i % 9) }, st);
			d.restore({ s: JSON.parse(JSON.stringify(s)), r: 1 });
		}, st);
		await sleep(900);
	};
	const mid = (q) => p.page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q);
	const drag = async (from, to) => {
		const t = p.touch ? p.page.touchscreen : null;
		const pts = Array.from({ length: 9 }, (_, i) => from.map((v, k) => v + ((to[k] - v) * i) / 8));
		if (t) { await t.touchStart(...pts[0]); for (const x of pts.slice(1)) { await t.touchMove(...x); await sleep(20); } await t.touchEnd(); }
		else { await p.page.mouse.move(...pts[0]); await p.page.mouse.down(); for (const x of pts.slice(1)) { await p.page.mouse.move(...x); await sleep(20); } await p.page.mouse.up(); }
		await sleep(250);
	};
	const many = { table: [0, 13, 1, 14, 4, 17, 6, 21], hands: [[12, 10, 22, 35], [5, 18, 31, 44]] };
	const card = (c) => `.ps-card[data-c="${c}"]`;
	for (const c of [12, 10, 22, 35]) { // every place in the hand
		const hand = [c, ...[12, 10, 22, 35].filter((x) => x !== c)];
		await stage({ ...many, hands: [[...hand.slice(1), 12].filter((x, i, a) => a.indexOf(x) === i).concat(hand).filter((x, i, a) => a.indexOf(x) === i), many.hands[1]] });
		await T.tapAt(p, ...(await mid(card(12))));
		await sleep(450);
		const s = await state(p);
		if (!s.tray || s.me.length !== 4) { ok(false, `${p.name}: the opening tap only opens the choice`, JSON.stringify(s)); break; }
		if (c === 35) ok(true, `${p.name}: the opening tap only opens the choice`);
	}
	await T.tapSel(p, '.ps-tray [data-cancel]');
	await sleep(300);
	let s = await state(p);
	ok(!s.tray && s.me.length === 4, `${p.name}: the choice can be closed`);
	await T.tapAt(p, ...(await mid(card(12))));
	await sleep(400);
	await T.tapSel(p, '.ps-tray [data-set="1"]');
	await sleep(400);
	s = await state(p);
	ok(!s.tray && !s.me.includes(12), `${p.name}: a set is taken`);
	await stage({ table: [0, 1, 11], hands: [[7, 10, 22, 35], [5, 18, 31, 44]] });
	const rug = await mid('.ps-rug');
	const side = await mid(card(7));
	await drag(side, [side[0] + (p.w > p.h ? 0 : 30), side[1] + (p.w > p.h ? 30 : -14)]);
	s = await state(p);
	ok(s.me.length === 4, `${p.name}: a card dropped beside the carpet goes back`);
	await drag(await mid(card(7)), rug);
	s = await state(p);
	const won = await p.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._s.won[0]);
	ok(!s.me.includes(7) && won.includes(7) && won.includes(0), `${p.name}: a card dragged onto the carpet is played`, JSON.stringify([s.me, won]));
	if (!p.touch) {
		await stage(many);
		await p.page.evaluate(() => document.activeElement.blur());
		for (let i = 0; i < 5 && !(await state(p)).tray; i++) { await p.page.keyboard.press('ArrowRight'); await sleep(80); if (await p.page.$(card(12) + '.is-sel')) await p.page.keyboard.press('Enter'); await sleep(200); }
		const open = (await state(p)).tray;
		await p.page.keyboard.press('Escape');
		await sleep(150);
		const shut = !(await state(p)).tray;
		await T.tapAt(p, ...(await mid(card(12))));
		await sleep(300);
		await p.page.keyboard.press('ArrowLeft');
		await p.page.keyboard.press('Enter');
		await sleep(400);
		s = await state(p);
		ok(open && shut && !s.me.includes(12), `${p.name}: keyboard`, JSON.stringify([open, shut, s.me]));
	}
	// a match from the menu, a few cards, then a refresh
	await p.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kmpr_snap_')).forEach((k) => localStorage.removeItem(k)));
	await p.page.reload({ waitUntil: 'domcontentloaded' });
	await sleep(1500);
	await p.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	await T.play(p);
	for (const q of ['[data-mx-card="ai"]', '[data-mx-level="easy"]', '[data-mx="ai"]']) { await p.page.waitForSelector(q, { visible: true, timeout: 10000 }); await T.tapSel(p, q); await sleep(350); }
	for (let i = 0, n = 0; i < 80 && n < 3; i++) { if ((await act(T, p)) === 'play') n++; await sleep(300); }
	for (let i = 0; i < 40 && !(await state(p)).can; i++) await sleep(250);
	await sleep(600);
	const was = await state(p);
	await sleep(3200); // the shell saves every 3 s
	// open() of _lib.js empties the saved games on every load: put this one back
	const snap = await p.page.evaluate(() => localStorage.getItem('kmpr_snap_pasur'));
	await p.page.evaluateOnNewDocument((t) => t && localStorage.setItem('kmpr_snap_pasur', t), snap);
	await p.page.reload({ waitUntil: 'domcontentloaded' });
	await sleep(1500);
	await p.page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
	if (await p.page.$('[data-overlay]:not([hidden]) [data-act="play"]')) await T.tapSel(p, '[data-overlay]:not([hidden]) [data-act="play"]');
	await sleep(2000);
	s = await state(p);
	ok(s && was.n > 0 && s.n === was.n && s.me.join() === was.me.join() && s.table.sort().join() === was.table.sort().join(), `${p.name}: a refresh keeps the match`, JSON.stringify([[was.n, was.me, was.table], s && [s.n, s.me, s.table]]));
	ok(!p.errors.length, `${p.name}: no page errors`, p.errors.slice(0, 3).join(' | '));
	await p.page.close();
}

/** Reactions between two people, the switch, and one turn that runs out. */
async function reactTest(T, A, B, tag) {
	for (let k = 0; k < 60; k++) { const [x, y] = [await state(A), await state(B)]; if (x && y && (x.can || y.can)) break; await sleep(400); }
	const btn = '[data-rx]:not([hidden])';
	const box = (p, q) => p.page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth }; }, q);
	const click = (p, q) => p.page.$eval(q, (e) => e.click());
	const says = async (p, q, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.page.$(q)) return true; await sleep(70); } return false; };
	const t = [await box(A, btn), await box(B, btn)];
	ok(t.every((x) => x && x.w >= 44 && x.h >= 44), `${tag}: reaction button, big enough`, JSON.stringify(t));
	await click(A, btn);
	await sleep(350);
	const tr = await box(A, '.rx-tray');
	const keys = await A.page.$$eval('[data-rx-k]', (l) => l.map((e) => Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))));
	ok(tr.x >= 0 && tr.y >= 0 && tr.x + tr.w <= tr.vw && keys.length === 6 && Math.min(...keys) >= 44, `${tag}: tray of six faces inside the page`, JSON.stringify([tr, keys]));
	await T.shot(A, 'pasur', 'rx-tray');
	await click(A, '[data-rx-k="wow"]');
	ok(await says(B, '[data-side="op"] .rx-say .rx-wow'), `${tag}: the other one sees it beside my picture`);
	await sleep(500);
	await T.shot(B, 'pasur', 'rx-seen');
	ok(await A.page.$eval('.rx-tray', (e) => e.hidden) && (await A.page.$$eval('[data-rx-k]', (l) => l.every((e) => e.disabled))), `${tag}: then a pause`);
	await sleep(2700);
	ok(!(await B.page.$('.rx-say')), `${tag}: and it goes away`);
	// B wants quiet
	await click(B, btn);
	await click(B, '[data-rx-sw]');
	await sleep(300);
	await T.shot(B, 'pasur', 'rx-off');
	await click(B, btn);
	await sleep(5200);
	await click(A, btn);
	await click(A, '[data-rx-k="laugh"]');
	ok(!(await says(B, '.rx-say', 4500)), `${tag}: switched off: nothing is shown`);
	await click(B, btn);
	await click(B, '[data-rx-sw]');
	await click(B, btn);
	// one turn runs out
	const s0 = [await state(A), await state(B)];
	const who = s0[0].can ? [A, B] : [B, A];
	const n = s0[0].n;
	ok(await who[0].page.evaluate(() => !!document.querySelector('.ps-side--me.is-timed')) && await who[1].page.evaluate(() => !!document.querySelector('.ps-side--op.is-timed')), `${tag}: the time of the turn is on both screens`);
	let late = false;
	for (let k = 0; k < 130; k++) {
		if (!late && (await who[0].page.$('.ps-side--me.is-late'))) { late = true; await sleep(2500); await Promise.all([T.shot(who[0], 'pasur', 'late-me'), T.shot(who[1], 'pasur', 'late-op')]); }
		if ((await state(who[1])).n > n) break;
		await sleep(400);
	}
	await sleep(700);
	await T.shot(who[0], 'pasur', 'late-played');
	const toast = await who[0].page.evaluate(() => document.body.innerText.includes('وقتت تمام شد'));
	await sleep(2500);
	const s1 = [await state(A), await state(B)];
	ok(late && toast && s1.every((x) => x.n === n + 1) && s1[0].table.slice().sort().join() === s1[1].table.slice().sort().join(), `${tag}: time up: warned, a card was played, both screens agree`, JSON.stringify([late, toast, s1.map((x) => [x.n, x.me, x.table])]));
}

async function onlineTest(T, b, sizeA, sizeB) {
	const R = await rules();
	const D = process.env.QC_DEV ? require('../dev-build') : null;
	const all = [];
	const person = async (k, nick, url, [name, w, h, touch]) => {
		const page = await (await b.createBrowserContext()).newPage();
		const p = { page, errors: [], replies: [], name, w, h, touch, nick, id: ID[k] };
		page.on('pageerror', (e) => p.errors.push(e.message));
		page.on('response', async (r) => /games\/rooms\//.test(r.url()) && p.replies.push(await r.text().catch(() => '')));
		await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
		await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[k], nick);
		if (D) await D.attach(page, (T.open.b ||= await D.build(process.env.QC_DEV)));
		await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
		await sleep(700);
		await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		all.push(p);
		return p;
	};
	const until = async (p, q, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, q)) return; await sleep(200); } throw new Error(`missing ${q} (${p.nick})`); };
	const result = (p) => p.page.evaluate(() => { const l = document.querySelector('[data-layer]:not([hidden])'); return l && l.querySelector('[data-mx="rematch"]') ? l.innerText.replace(/\s+/g, ' ').slice(0, 200) : ''; });
	const tag = `${sizeA[0]} + ${sizeB[0]}`;
	try {
		const A = await person(0, 'QC سارا', `${BASE}/games/pasur/`, sizeA);
		await until(A, '[data-act="play"]');
		await until(A, '[data-mx-card="online"]');
		if (has('--full')) await until(A, '[data-opt="best_of"][data-val="62"]');
		await until(A, '[data-mx="create"]');
		await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 });
		const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url);
		const B = await person(1, 'QC مینا', link, sizeB);
		await A.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden, { timeout: 20000 });
		await B.page.waitForFunction(() => document.querySelector('[data-layer]')?.hidden, { timeout: 20000 });
		await reactTest(T, A, B, tag);
		const end = Date.now() + (has('--full') ? 1500000 : 420000);
		let i = 0;
		let both = 0;
		let leak = 0;
		let idle = 0;
		let back = null;
		while (Date.now() < end && !((await result(A)) && (await result(B)))) {
			const st = [await state(A), await state(B)];
			if (st[0] && st[1]) {
				if (st[0].can && st[1].can) both++;
				if (st[0].hand === st[1].hand && st[0].deal === st[1].deal && st[0].me.some((c) => st[1].me.includes(c))) leak++;
			}
			let did = 0;
			for (const p of [A, B]) if (!(await result(p))) { const r = await act(T, p, byBot(R)); if (r !== 'wait') did++; if (r === 'play' && ++i === 14) await Promise.all([T.shot(A, 'pasur', 'online-a'), T.shot(B, 'pasur', 'online-b')]); }
			if (i >= 8 && back === null) { // the second player refreshes in the middle
				// both pages have seen the same last move (no request on its way)
				for (let k = 0, same = 0; k < 80 && same < 3; k++) { await sleep(400); const [x, y] = [await state(A), await state(B)]; same = x.n === y.n && (x.can || y.can || x.tray || y.tray) ? same + 1 : 0; }
				const was = await state(B);
				await B.page.reload({ waitUntil: 'domcontentloaded' });
				await B.page.waitForFunction(() => document.readyState === 'complete', { timeout: 60000 }).catch(() => {});
				await sleep(1500);
				await until(B, '[data-overlay]:not([hidden]) [data-act="play"]', 3000).catch(() => {});
				await sleep(4000);
				const now = await state(B);
				back = !!now && now.me.join() === was.me.join() && now.hand === was.hand;
				ok(back, `${tag}: a refresh brings the player back to the same hand`, JSON.stringify([was.me, now && now.me]));
			}
			idle = did ? 0 : idle + 1;
			if (idle > 60) throw new Error('nobody can move ' + JSON.stringify([await state(A), await state(B)]));
			await sleep(250);
		}
		const [ra, rb] = [await result(A), await result(B)];
		ok(ra && rb && /بردی/.test(ra) !== /بردی/.test(rb), `${tag}: online match to the end, one winner`, `${ra.slice(0, 90)} | ${rb.slice(0, 90)}`);
		ok(!both && !leak, `${tag}: only one can move, hands are different`, `${both} / ${leak}`);
		// what the browser received: only own cards
		const raw = A.replies.concat(B.replies).filter((t) => /"hands"|"won"|"pile":\[/.test(t)).length;
		ok(!raw && A.replies.length > 20, `${tag}: no hidden state in ${A.replies.length + B.replies.length} replies`, raw);
		await Promise.all([T.shot(A, 'pasur', 'online-end-a'), T.shot(B, 'pasur', 'online-end-b')]);
		await until(A, '[data-mx="rematch"]');
		await sleep(1500);
		await until(B, '[data-mx="rematch"]');
		let re;
		for (let k = 0; k < 20; k++) { await sleep(1000); re = [await state(A), await state(B)]; if (re.every((s) => s && s.m === 2 && s.me.length === 4)) break; }
		ok(re.every((s) => s && s.m === 2 && s.me.length === 4 && s.table.length >= 3), `${tag}: rematch deals a fresh hand`, JSON.stringify(re.map((s) => s && [s.m, s.me.length, s.table.length])));
		await until(B, '[data-act="focus-exit"], [data-act="exit"], .gnav [data-act]', 1500).catch(() => {});
		for (const p of all) ok(!p.errors.length, `${tag}: no page errors (${p.nick})`, p.errors.slice(0, 2).join(' | '));
	} catch (e) {
		ok(false, `${tag}: stopped`, e.message);
		for (const p of all) await T.shot(p, 'pasur', `stop-${p.nick.slice(3)}`).catch(() => {});
	}
	for (const p of all) await p.page.goto('about:blank').catch(() => {});
}

/** Rows of this test (rooms, scores, players). */
const clean = () => wp(`global $wpdb; $ids = "'${ID.join("','")}'"; $r = $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine = 'pasur' AND (players LIKE '%${ID[0]}%' OR players LIKE '%${ID[1]}%')"); $s = $wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE player_id IN ($ids)"); $g = get_page_by_path("pasur", OBJECT, "game"); $s += $g ? $wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE game_id = {$g->ID} AND player_id = '11111111-2222-4333-8444-555555555555'") : 0; $p = $wpdb->query("DELETE FROM " . kmpr_games_players_table() . " WHERE player_id IN ($ids)"); echo "cleaned: $r rooms, $s scores, $p players";`);

(async () => {
	if (has('--rules')) await rulesTest();
	if (has('--rules') || has('--time')) timeTest();
	if (has('--api') || has('--time')) await reactApi();
	if (has('--api')) await apiTest();
	if (has('--bot') || has('--extra') || has('--online')) {
		const T = require('./_lib');
		const want = arg('sizes', 'p360,p390,l844,d1280').split(',');
		const sizes = want.map((n) => T.SIZES.find((s) => s[0] === n));
		const b = await T.launch();
		if (has('--bot')) for (const s of sizes) await botTest(T, b, s).catch((e) => ok(false, `${s[0]}: stopped`, e.message));
		if (has('--extra')) for (const s of sizes) await extraTest(T, b, s).catch((e) => ok(false, `${s[0]}: stopped`, e.message));
		if (has('--online')) for (let i = 0; i < sizes.length; i += 2) await onlineTest(T, b, sizes[i], sizes[i + 1] || sizes[0]);
		b.process().kill('SIGKILL');
	}
	if (has('--api') || has('--bot') || has('--extra') || has('--online') || has('--clean')) console.log('     ' + clean().trim());
	console.log(fails ? `\n${fails} FAILED` : '\nall passed');
	process.exit(fails ? 1 : 0);
})();
