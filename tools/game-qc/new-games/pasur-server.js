/**
 * The parts of pasur.test.js without a browser: rules (PHP ↔ JS), robot, time of a turn, REST for two, three and four.
 * Called by pasur.test.js. Each part of --rules is a process of its own, all at the same time:
 *   node pasur-server.js cards=2|3|4 [games] · robot · fixed · time · old (rooms of the version before, PS_OLD = its commit)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const BASE = process.env.BASE || 'http://localhost:10039';
const REST = `${BASE}/wp-json/kmpr/v1/games`;
const ID = ['aaaaaaaa-9999-4999-8999-0000000a5001', 'aaaaaaaa-9999-4999-8999-0000000a5002', 'aaaaaaaa-9999-4999-8999-0000000a5003', 'aaaaaaaa-9999-4999-8999-0000000a5004'];
let fails = 0;
const ok = (c, label, extra = '') => {
	if (!c) fails++;
	console.log(`${c ? 'PASS' : 'FAIL'} ${label}${extra !== '' ? ' — ' + extra : ''}`);
	return !!c;
};
const tmp = (name) => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), name);
const rules = async () => {
	const f = tmp('rules.mjs');
	fs.copyFileSync(path.join(ROOT, 'themes/kmpr/javascript/games/engines/pasur-rules.js'), f);
	return import(f);
};
const wp = (code) => {
	const f = tmp('run.php');
	fs.writeFileSync(f, '<?php\n' + code);
	return execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), `include "${f}";`], { encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'inherit'] });
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const norm = (x) => { const k = {}; Object.keys(x).sort().forEach((y) => (k[y] = x[y])); return k; };
const FULL = [...Array(52).keys()];
const sorted = (a) => a.slice().sort((x, y) => x - y);
const whole = (x) => sorted([...x.pile, ...x.hands.flat(), ...x.table, ...x.won.flat()]);
const clubsIn = (w) => w.filter((c) => c >= 26 && c < 39).length;

/* ---------- PHP ↔ JS, card for card ---------- */
async function cards(np, games) {
	const R = await rules();
	const file = tmp('games.jsonl');
	wp(`$f = fopen("${file}", "w"); $np = ${np}; $s = null;
$try = function ($s, $seat, $c, $t) { $x = kmpr_room_pasur_move($s, $seat, array("c" => $c, "t" => $t)); return is_wp_error($x) ? $x->get_error_code() : "-"; };
for ($g = 0; $g < ${games}; $g++) {
	$deck = kmpr_ps_deck();
	$old = $g % 6 === 5 ? $s : null; // a rematch
	$s = kmpr_ps_match($np, array("len" => $g % 3 ? 1 : 62, "help" => $g % 2), $old, $deck);
	fwrite($f, wp_json_encode(array("s" => $s, "deck" => $deck, "old" => $old)) . "\\n");
	$style = $g % 4; // 0: any card, 1–3: often the best one (more surs)
	while (!$s["over"]) {
		$seat = $s["turn"]; $h = $s["hands"][$seat]; $c = $h[mt_rand(0, count($h) - 1)]; $o = kmpr_ps_options($c, $s["table"]);
		$bot = kmpr_ps_bot($s, $seat);
		$bad = array($try($s, ($seat + 1) % $np, $s["hands"][($seat + 1) % $np][0] ?? $c, array()), $try($s, $seat, $s["pile"][0] ?? 99, array()), $try($s, $seat, "x", array()), $try($s, $seat, $c, array(99)), $o ? $try($s, $seat, $c, array_merge($o[0], $o[0])) : $try($s, $seat, $c, array($s["table"][0] ?? 5)), $o ? $try($s, $seat, $c, array()) : "", $o && count($o[0]) > 1 ? $try($s, $seat, $c, array($o[0][0])) : "");
		$t = $o ? $o[mt_rand(0, count($o) - 1)] : array();
		if ($o && !$s["help"] && mt_rand(0, 3) === 0) $t = array(); // overlooked
		if ($style && mt_rand(0, 9) < 3 * $style) { $c = $bot["c"]; $t = $bot["t"]; }
		$opt = kmpr_ps_options($c, $s["table"]);
		$q = $t; shuffle($q);
		$s = json_decode(wp_json_encode(kmpr_room_pasur_move($s, $seat, array("c" => $c, "t" => $q))), true);
		$v = array(); for ($i = 0; $i < $np; $i++) $v[] = kmpr_room_pasur_view($s, $i);
		fwrite($f, wp_json_encode(array("m" => array($seat, $c, $t), "o" => $opt, "bad" => $bad, "bot" => $bot, "s" => $s, "v" => $v)) . "\\n");
	}
}`);
	const st = { games: 0, moves: 0, hands: 0, surs: 0, gone: 0, limit: 0, third: 0, most: 0, over: 0, laid: 0, again: 0, max: 0, bytes: 0 };
	const bad = { refuse: 0, state: 0, view: 0, leak: 0, opt: 0, deck: 0, points: 0, sur: 0, bot: 0, next: 0, log: 0, win: 0 };
	let s = null;
	let surs = null; // counted here once more, on its own
	const sides = np === 3 ? 3 : 2;
	const side = (x) => (np === 4 ? x % 2 : x);
	const zero = () => Array(sides).fill(0);
	const badTable = (t) => t.some((c) => c % 13 === 9) || [10, 11].some((r) => t.filter((c) => c % 13 === r).length > 1);
	for (const line of fs.readFileSync(file, 'utf8').trim().split('\n')) {
		const L = JSON.parse(line);
		if (!L.m) {
			s = L.s;
			surs = zero();
			st.games++;
			if (!eq(whole(s), FULL) || badTable(s.table)) bad.deck++;
			if (!eq(norm(R.newMatch({ np, len: s.len, help: s.help }, s.first, L.deck, L.old)), norm(s))) bad.deck++;
			continue;
		}
		st.moves++;
		st.bytes = Math.max(st.bytes, JSON.stringify(L.s).length);
		const [seat, c, t] = L.m;
		const wrong = s.help ? 'take' : 'sum';
		// laying a card down that could take: refused with help, allowed without
		if (!eq(L.bad.slice(0, 3), ['turn', 'card', 'card']) || L.bad[3] !== wrong || L.bad[4] !== wrong || !['', s.help ? 'take' : '-'].includes(L.bad[5]) || !['', wrong].includes(L.bad[6])) bad.refuse++;
		if (!eq(R.optionsOf(c, s.table), L.o)) bad.opt++;
		if (L.o.length && !t.length) st.laid++;
		// the bot of the server = `careful` of the robot, with what that seat can know
		const bv = R.botView(s, seat);
		const known = new Set([...bv.hand, ...bv.table, ...bv.won.flat()]);
		const lastTwo = np === 2 && s.deal === R.DEALS[2];
		if (!lastTwo && !eq(R.careful(bv, FULL.filter((x) => !known.has(x))), L.bot)) bad.bot++;
		const js = JSON.parse(JSON.stringify(s));
		if (R.play(js, seat, c, t, () => FULL.slice())) bad.state++;
		const after = L.s;
		// surs by hand: the table empty, no jack, not the last deal, below 50 at the start of the hand; it takes one of a rival first
		const me = side(seat);
		const empty = t.length > 0 && t.length === s.table.length && c % 13 !== 9 && s.deal < { 2: 6, 3: 4, 4: 3 }[np];
		const low = s.len !== 62 || s.pts[me] < 50;
		if (empty && !low) st.limit++;
		if (empty && low) {
			st.surs++;
			let x = -1;
			for (let i = 1; i < np; i++) { const k = side((seat + i) % np); if (k !== me && surs[k] > (x < 0 ? 0 : surs[x])) x = k; }
			if (x < 0) surs[me]++;
			else { surs[x]--; st.gone++; }
			if (after.ev.x !== (x < 0 ? null : x)) bad.sur++;
		}
		if (after.ev.sur !== (empty && low)) bad.sur++;
		const ended = after.over || after.hand !== s.hand;
		if (ended) {
			st.hands++;
			const { r, cl, won, left, to } = after.res;
			if (!eq(sorted(to < 0 ? won.flat().concat(left) : won.flat()), FULL)) bad.deck++;
			if (!eq(r.map((x) => x[5]), surs)) bad.sur++;
			// 7 + 2 + 3 + 4 + 4 = 20, plus five per sur
			const n = won.map(clubsIn);
			const twenty = r.reduce((a, x) => a + x[6] - 5 * x[5], 0);
			if (to >= 0 && twenty !== (cl < 0 ? 13 : 20)) bad.points++;
			let want = n.findIndex((x) => x >= 7);
			if (want < 0 && np === 3) {
				const lone = [0, 1, 2].filter((x) => n.filter((y) => y === n[x]).length === 1);
				if (lone.length === 1) { want = lone[0]; st.third++; } else if (lone.length === 3) { want = n.indexOf(Math.max(...n)); st.most++; }
			}
			if (cl !== want) bad.points++;
			if (!eq(after.res.pts, s.pts.map((p, x) => p + r[x][6]))) bad.points++;
			st.max = Math.max(st.max, ...after.pts);
			const top = Math.max(...after.pts);
			const alone = after.pts.filter((p) => p === top).length === 1;
			if (after.over !== (alone && (after.len !== 62 || top >= 62)) || (after.over && after.pts[after.winner] !== top)) bad.win++;
			if (!alone) st.again++;
			surs = zero();
		} else if (!eq(whole(after), FULL) || !eq(after.sur, surs)) bad.deck++;
		if (after.hand !== s.hand) {
			// the next hand has its own random deck: compare everything except the cards
			if (!eq(whole(after), FULL) || badTable(after.table)) bad.deck++;
			if (after.dealer !== (s.dealer + 1) % np || after.turn !== (after.dealer + 1) % np) bad.next++;
			if (!eq(after.full, after.pts.map((p) => after.len === 62 && p >= 50))) bad.sur++;
			for (const k of ['pile', 'hands', 'table']) js[k] = after[k];
		} else if (!after.over && after.turn !== (seat + 1) % np) bad.next++;
		if (!eq(norm(js), norm(after))) bad.state++;
		if (!eq(after.log[after.log.length - 1], after.ev) || after.log.length !== Math.min(12, after.n) || after.log.some((e, i) => i && e.n !== after.log[i - 1].n + 1)) bad.log++;
		for (let x = 0; x < np; x++) {
			const v = L.v[x];
			if (!eq(v, R.viewOf(after, x))) bad.view++;
			leakOf(after, v, x) && bad.leak++;
		}
		s = after;
	}
	const n = `${np}: `;
	ok(st.games === games && st.surs > 0 && st.gone > 0, `${n}${st.games} matches, ${st.hands} hands, ${st.moves} moves in PHP`, `${st.surs} surs, ${st.gone} cancelled one, ${st.limit} not counted from 50 on, ${st.laid} captures left lying, equal at the top ${st.again}, most points ${st.max}, state ≤ ${st.bytes} bytes`);
	ok(!bad.refuse, `${n}wrong moves refused (turn, foreign card, garbage, wrong and double set); laying down instead of taking only without help`, bad.refuse);
	ok(!bad.opt && !bad.state && !bad.log, `${n}same capture sets, same state after every move, log = the last moves`, `${bad.opt} / ${bad.state} / ${bad.log}`);
	ok(!bad.view && !bad.leak, `${n}same views, no hidden card in any`, `${bad.view} / ${bad.leak}`);
	ok(!bad.deck && !bad.next, `${n}52 cards at all times, no jack and no two kings or queens on the first table, turn and dealer move on`, `${bad.deck} / ${bad.next}`);
	ok(!bad.points && !bad.win, `${n}20 points in every hand, clubs to the right side, the match ends when it should`, `${bad.points} / ${bad.win}${np === 3 ? `; two equal → the third ${st.third}×, single most ${st.most}×` : ''}`);
	ok(!bad.sur, `${n}surs: cancelling, no jack, not in the last deal, not from 50 on`, bad.sur);
	ok(!bad.bot, `${n}the bot of the server takes the same card as the robot`, bad.bot);
	if (np === 3) ok(st.third > 0 && st.most > 0, '3: both cases without seven clubs were played');
}
/** Every card number in a view, except what this seat may know now. The won piles of a running hand count as hidden. */
function leakOf(s, v, seat) {
	const may = new Set([...s.hands[seat], ...s.table]);
	if ([...v.me, ...v.table].some((c) => !may.has(c))) return true;
	const allowed = ['np', 'seat', 'side', 'help', 'len', 'm', 'hand', 'dealer', 'turn', 'deal', 'deals', 'pile', 'me', 'cnt', 'table', 'got', 'clubs', 'sur', 'pts', 'full', 'last', 'n', 'ev', 'log', 'res', 'winner', 'over', 'forfeit', 'series', 'dl', 'dt', 'ph', 'opp'];
	if (Object.keys(v).some((k) => !allowed.includes(k)) || typeof v.pile !== 'number' || v.cnt.some((x) => typeof x !== 'number') || v.got.some((x) => typeof x !== 'number')) return true;
	if (v.log.some((e) => Object.keys(e).some((k) => !['n', 'h', 'd', 's', 'c', 't', 'sur', 'x', 'a'].includes(k)))) return true;
	return !!(v.res && !v.over && v.res.h >= v.hand); // piles only of a hand that is over
}

/* ---------- the robot ---------- */
async function robot() {
	const R = await rules();
	const deck = () => { const d = FULL.slice(); for (let i = 51; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
	const slow = {};
	for (const np of [2, 3, 4]) {
		const sides = np === 3 ? 3 : 2;
		const fight = (a, b, n, help) => {
			let win = 0;
			for (let g = 0; g < n; g++) {
				const me = g % sides;
				const s = R.newMatch({ np, len: 1, help }, g % np, deck());
				while (!s.over) {
					const l = R.sideOf(np, s.turn) === me ? a : b;
					const t = performance.now();
					const m = R.decide(R.botView(s, s.turn), l);
					slow[np] = Math.max(slow[np] || 0, performance.now() - t);
					const why = R.play(s, s.turn, m.c, m.t, deck);
					if (why) throw new Error(`robot ${l}: ${why}`);
				}
				if (s.winner === me) win++;
			}
			return win / n;
		};
		const fair = 1 / sides;
		const [m, m0, h] = [fight('medium', 'easy', 400, 1), fight('medium', 'easy', 200, 0), fight('hard', 'medium', 300, 1)];
		ok(m > fair + 0.06 && m0 > fair + 0.06 && h > fair + 0.04, `${np}: medium beats easy, hard beats medium`, `${[m, m0, h].map((x) => Math.round(x * 100) + '%').join(' · ')}, by chance ${Math.round(fair * 100)}%`);
	}
	console.log(`     slowest decision on this computer, with everything else that runs: ${Object.values(slow).map((x) => Math.round(x) + ' ms').join(' · ')}`);
	// a phone is up to six times slower: with a clock that runs that much faster it must still answer in time
	const real = Date.now;
	const t0 = performance.now();
	Date.now = () => Math.round(1.7e12 + (performance.now() - t0) * 6);
	let max = 0;
	let stalls = 0;
	const all = [];
	for (let g = 0; g < 60; g++) {
		const np = 2 + (g % 3);
		const s = R.newMatch({ np, len: 1, help: 1 }, 0, deck());
		while (!s.over) {
			const v = R.botView(s, s.turn);
			let m = null;
			let least = Infinity;
			// a busy computer stops a program now and then: the same decision must be slow three times to count as slow
			for (let i = 0; i < 3 && least > 60; i++) { const t = performance.now(); m = R.decide(v, 'hard'); const ms = (performance.now() - t) * 6; least = Math.min(least, ms); if (ms > 100) stalls++; }
			max = Math.max(max, least);
			all.push(least);
			R.play(s, s.turn, m.c, m.t, deck);
		}
	}
	Date.now = real;
	ok(max <= 100, 'on a phone six times slower: at most 100 ms', `${Math.round(max)} ms, usually ${Math.round(all.sort((a, b) => a - b)[all.length >> 1])} ms; decisions that a busy computer held up: ${stalls}`);
	// easy without help overlooks a capture now and then, the others never
	const c = (s, r) => s * 13 + r;
	const see = (level, help) => { let n = 0; for (let i = 0; i < 400; i++) { const s = Object.assign(R.newMatch({ np: 3, len: 1, help }, 0, FULL.slice()), { turn: 0, table: [c(0, 2)] }); s.hands[0] = [c(1, 5), c(3, 5)]; if (!R.decide(R.botView(s, 0), level).t.length) n++; } return n; };
	ok(see('easy', 1) === 0 && see('easy', 0) > 20 && see('easy', 0) < 200 && see('medium', 0) === 0 && see('hard', 0) === 0, 'only the easy robot overlooks a capture, and only without help');
	// what it knows: other hands and the pile may change, its view stays the same
	const s = R.newMatch({ np: 4, len: 1, help: 1 }, 0, deck());
	const a = JSON.stringify(R.botView(s, 1));
	[s.hands[0], s.hands[2]] = [s.hands[2], s.hands[0]];
	s.pile.reverse();
	ok(JSON.stringify(R.botView(s, 1)) === a && !/pile|hands/.test(a), 'it never learns another hand or the pile');
}

/* ---------- fixed cases ---------- */
async function fixed() {
	const R = await rules();
	const c = (s, r) => s * 13 + r; // r: 0–8 = 2–10
	ok(eq(R.optionsOf(c(0, 5), [c(1, 2), c(2, 0), c(3, 0), c(0, 10)]), [[c(1, 2)], [c(2, 0), c(3, 0)]]), 'a 7 takes the 4, or 2 and 2');
	ok(eq(R.optionsOf(12, [c(0, 8), c(1, 1), c(2, 5), 25]), [[c(0, 8)], [c(1, 1), c(2, 5)]]), 'an ace takes the 10, or 3 and 7');
	ok(R.optionsOf(c(0, 9), [c(1, 10), c(1, 11)]).length === 0 && R.optionsOf(c(0, 9), [c(1, 10), c(1, 9), c(2, 3)])[0].length === 2, 'jack leaves queen and king');
	const one = (np, x, card, table, take) => {
		const s = Object.assign(R.newMatch({ np, len: 1, help: 1 }, 0, FULL.slice()), { turn: 0, table: table.slice() }, x);
		s.hands = s.hands.map((_, i) => (i ? [2, 3] : [card, 1]));
		const why = R.play(s, 0, card, take, () => FULL.slice());
		return why || s;
	};
	const sur = (np, x, card = c(0, 5)) => one(np, x, card, [c(1, 2)], [c(1, 2)]);
	ok([2, 3, 4].every((n) => sur(n, { deal: 1 }).sur[0] === 1 && sur(n, { deal: 1 }).ev.sur), 'clearing the table is a sur');
	ok([2, 3, 4].every((n) => sur(n, { deal: 1 }, c(0, 9)).sur[0] === 0), 'not with a jack');
	ok([2, 3, 4].every((n) => sur(n, { deal: R.DEALS[n] }).sur[0] === 0 && sur(n, { deal: R.DEALS[n] - 1 }).sur[0] === 1), 'not in the last deal (6, 4, 3)');
	ok(eq(sur(2, { deal: 1, sur: [0, 2] }).sur, [0, 1]) && sur(2, { deal: 1, sur: [0, 2] }).ev.x === 1, 'it cancels one of the rival instead');
	ok(eq(sur(3, { deal: 1, sur: [1, 1, 2] }).sur, [1, 1, 1]) && eq(sur(3, { deal: 1, sur: [0, 1, 1] }).sur, [0, 0, 1]), 'three: the rival with the most, equal → the next in turn');
	ok(eq(sur(4, { deal: 1, sur: [1, 0] }).sur, [2, 0]) && eq(sur(4, { deal: 1, sur: [0, 1] }).sur, [0, 0]), 'four: by team');
	const full = sur(3, { deal: 1, sur: [0, 2, 0], full: [true, false, false] });
	ok(eq(full.sur, [0, 2, 0]) && full.ev.sur === false && full.ev.x === null, 'from 50 on: neither counts nor cancels');
	ok(one(2, { help: 1 }, c(0, 5), [c(1, 2)], []) === 'take' && one(2, { help: 0 }, c(0, 5), [c(1, 2)], []).table.length === 2 && one(2, { help: 0 }, c(0, 5), [c(1, 2)], [c(1, 3)]) === 'sum', 'help on: must take · off: may lie, a wrong set is `sum`');
	ok(eq([[7, 6], [0, 13], [6, 6, 1], [5, 4, 4], [6, 5, 2], [7, 3, 3], [3, 3, 7], [3, 7, 3], [5, 3, 5], [0, 0, 0]].map(R.clubsTo), [0, 1, 2, 0, 0, 0, 2, 1, 1, -1]), 'who gets the clubs');
	ok(eq(R.countUp([26, 47, 12, 9, 27, 28, 29, 30, 31, 32], 2), [7, 1, 1, 1, 1, 2, 7 + 2 + 3 + 1 + 1 + 10]), 'points of a pile');
	const end = (np, pts, len = 62) => { const s = Object.assign(R.newMatch({ np, len, help: 1 }, 0, FULL.slice()), { turn: 0, pts, pile: [], deal: R.DEALS[np], table: [], last: -1 }); s.hands = s.hands.map((_, i) => (i ? [] : [4])); R.play(s, 0, 4, [], () => FULL.slice()); return s; };
	ok(end(2, [70, 66]).winner === 0 && end(2, [66, 70]).winner === 1 && !end(2, [66, 66]).over && !end(2, [61, 40]).over && end(2, [62, 40]).winner === 0, 'match to 62');
	ok(end(3, [40, 62, 61]).winner === 1 && !end(3, [63, 63, 10]).over && end(3, [20, 63, 64]).winner === 2 && end(4, [50, 62]).winner === 1, 'match to 62 for three and four');
	ok(eq(end(3, [50, 49, 61]).full, [true, false, true]) && eq(end(3, [50, 50, 61], 1).full, [false, false, false]), 'the 50 limit is set at the start of a hand, only in the long match');
	ok(end(3, [5, 5, 2], 1).over === false && end(3, [5, 5, 2], 1).hand === 2, 'one hand, equal at the top: another hand');
}

/* ---------- time of a turn, old rooms (PHP only) ---------- */
function time() {
	const out = JSON.parse(wp(`
$r = array("mine" => array(0, 0), "bad" => 0, "slow" => 0, "loop" => 0);
for ($g = 0; $g < 200; $g++) {
	$s = kmpr_ps_clock(kmpr_room_pasur_init(array("best_of" => 1)), 0);
	if (kmpr_room_pasur_tick($s) !== null) $r["bad"]++;
	while (!$s["over"]) {
		if ($s["turn"] === 0) {
			$s["dl"] = time() - 1; $t = microtime(true); $n = kmpr_room_pasur_tick($s); $r["slow"] = max($r["slow"], microtime(true) - $t);
			if (!$n || empty($n["ev"]["a"]) || end($n["log"]) !== $n["ev"] || $n["slow"][0] !== true || $n["n"] !== $s["n"] + 1) { $r["bad"]++; break; }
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
// a new hand: time to count first
do { $s = kmpr_room_pasur_init(array("len" => 62)); while ($s["hand"] === 1) { $w = $s; $b = kmpr_ps_bot($s, $s["turn"]); $s = kmpr_room_pasur_play($s, $s["turn"], $b); } } while ($s["over"]);
$r["count"] = $s["dl"] - time();
// a wrong sum without help: refused, nothing changes
$h = kmpr_ps_clock(kmpr_room_pasur_init(array("help" => 0)), 0); $e = kmpr_room_pasur_play($h, $h["turn"], array("c" => $h["hands"][$h["turn"]][0], "t" => $h["table"]));
$r["sum"] = array(is_wp_error($e) ? $e->get_error_code() : "-", $h["help"], kmpr_room_pasur_init(array())["help"], kmpr_room_pasur_init(array("best_of" => 62))["len"]);
echo wp_json_encode($r);`).trim().split('\n').pop());
	ok(!out.bad, 'time up: the server plays one legal card and says so; my own card gives the full time back', out.bad);
	ok(out.mine[0] > 125, 'its cards are sensible: it beats random cards', out.mine.join(' : '));
	ok(out.slow < 0.25, 'and quick', Math.round(out.slow * 1000) + ' ms');
	ok(out.end && out.after === null && out.old > 30, 'two silent players: the game ends; a room without a clock gets one', JSON.stringify([out.loop, out.old]));
	ok(out.count >= 58 && out.count <= 70, 'after a hand there are about 20 seconds more', out.count + ' s');
	ok(eq(out.sum, ['sum', 0, 1, 62]), 'room options: help, len, best_of; a wrong sum is refused', JSON.stringify(out.sum));
}

/** Rooms that were made by the version before three and four: they go on, and a match can be finished and repeated. */
function oldRooms() {
	// the two-player state of 2026-12-25, as it lies in the table now
	const v1 = tmp('v1.php');
	fs.writeFileSync(v1, execFileSync('git', ['show', `${process.env.PS_OLD || '9915d81'}:themes/kmpr/inc/games-pasur.php`], { cwd: ROOT, encoding: 'utf8' }).replace(/kmpr_ps_/g, 'v1_ps_').replace(/kmpr_room_pasur_/g, 'v1_room_pasur_').replace(/KMPR_PS_/g, 'V1_PS_').replace(/add_filter\('kmpr_game_room_handlers'[\s\S]*?\n\}\);\n/, ''));
	const out = JSON.parse(wp(`require "${v1}"; $h = kmpr_game_room_handlers()["pasur"]; $r = array("games" => 0, "bad" => 0, "moves" => 0, "long" => 0, "old" => 0);
for ($g = 0; $g < 120; $g++) {
	$s = v1_ps_clock(v1_room_pasur_init(array("best_of" => $g % 2 ? 62 : 1)), 0); $stop = $g * 2 + 1;
	for ($i = 0; $i < $stop && !$s["over"]; $i++) $s = v1_room_pasur_play($s, $s["turn"], v1_ps_bot($s, $s["turn"]));
	$s = json_decode(wp_json_encode($s), true);
	if (isset($s["np"])) { $r["bad"] = -1; break; }
	foreach (array(0, 1) as $x) { $v = call_user_func($h["view"], $s, $x); if ($v["np"] !== 2 || $v["me"] !== $s["hands"][$x] || $v["opp"] !== count($s["hands"][1 - $x]) || $v["pts"] !== $s["pts"] || $v["sur"] !== $s["sur"] || $v["help"] !== 1 || count($v["full"]) !== 2 || !is_array($v["log"]) || ($s["res"] && (!isset($v["res"]["cl"]) || count($v["res"]["won"]) !== 2))) $r["bad"]++; }
	if (!$s["over"]) {
		$r["old"]++; $late = $s; $late["dl"] = time() - 1; $t = call_user_func($h["tick"], $late);
		if (!$t || $t["n"] !== $s["n"] + 1 || empty($t["ev"]["a"])) $r["bad"]++;
	}
	for ($i = 0; !$s["over"] && $i < 900; $i++) { $s = call_user_func($h["move"], $s, $s["turn"], kmpr_ps_bot($s, $s["turn"])); if (is_wp_error($s)) { $r["bad"]++; break; } $r["moves"]++; $s = json_decode(wp_json_encode($s), true); }
	$n = call_user_func($h["init"], array("best_of" => 62), $s);
	if (!$s["over"] || $n["m"] !== 2 || $n["first"] === $s["first"] || $n["series"] !== $s["series"] || $n["len"] !== 62) $r["bad"]++;
	$r["games"]++;
}
echo wp_json_encode($r);`).trim().split('\n').pop());
	ok(!out.bad && out.old > 30, 'rooms of the version before: seen, played on, late card, rematch', JSON.stringify(out));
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
const keysOk = (st) => !st || (!('hands' in st) && !('won' in st) && typeof st.pile === 'number' && typeof st.opp === 'number' && st.cnt.every((x) => typeof x === 'number') && (!st.res || st.over || st.res.h < st.hand));
async function apiTwo() {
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
	while (!v.state.over && n < 240) {
		const t = v.state.turn;
		const views = [await get(0), await get(1)];
		views.forEach((w, x) => {
			if (!keysOk(w.state)) leak++;
			w.state.me.forEach((c) => seenBy[x].add(c));
			// the other hand may not be found in this reply
			const other = views[1 - x].state.me;
			const txt = JSON.stringify({ ...w.state, me: undefined, got: 0, clubs: 0, sur: 0, pts: 0, n: 0, res: null, ev: null, log: null, cnt: 0, table: undefined });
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
	const a2 = await call('/rooms', { game: g, public: false, player_id: ID[0], nickname: 'QC یک', options: { len: 62, help: 0 } });
	ok(a2.code, 'a second room', JSON.stringify(a2).slice(0, 160));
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
	ok(end.over && end.len === 62 && end.help === 0 && Math.max(...end.pts) >= 62 && end.hand > 1, 'a match to 62 without help over REST', JSON.stringify([k, end.hand, end.pts]));
	const r1 = await call(`/rooms/${a2.code}/rematch`, {}, tk2[0]);
	const r2 = await call(`/rooms/${a2.code}/rematch`, {}, tk2[1]);
	const f = (await call(`/rooms/${a2.code}?v=0`, null, tk2[0])).state || {};
	ok(r1.ok && r2.ok && f.m === 2 && f.len === 62 && f.help === 0 && f.me.length === 4 && f.table.length >= 4 && !f.over && f.pts.join() === '0,0', 'and a rematch to 62', JSON.stringify([f.m, f.len, f.me, f.pts, f.over]));
	await call(`/rooms/${a2.code}/leave`, {}, tk2[0]);
}

async function reactApi() {
	const g = await gameId();
	const a = await call('/rooms', { game: g, public: false, player_id: ID[2], nickname: 'QC یک' });
	const early = await call(`/rooms/${a.code}/react`, { r: 'laugh' }, a.token);
	const b = await call(`/rooms/${a.code}/join`, { player_id: ID[3], nickname: 'QC دو' });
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

/** Three or four people, no bot, over HTTP: one hand to the end, with double sends at the same moment. */
async function apiTable(np) {
	const R = await rules();
	const g = await gameId();
	const at = `/pasur${np}`;
	const id = (x) => `aaaaaaaa-9999-4999-8999-0000000a5${np}0${x}`;
	const a = await call(at, { game: g, player_id: id(0), nickname: 'QC یک', options: { len: 1, help: np === 3 ? 0 : 1 } });
	if (!ok(a.ok && a.status === 'waiting' && a.engine === `pasur${np}`, `${np}: table opened`, a.code || a.message)) return;
	const p = [a];
	for (let x = 1; x < np; x++) p.push(await call(`${at}/${a.code}/join`, { player_id: id(x), nickname: `QC ${x}` }));
	const seats = p.map((x) => x.seat);
	const by = (seat) => p[seats.indexOf(seat)].token;
	const get = (seat, v = 0) => call(`${at}/${a.code}?v=${v}`, null, by(seat));
	const mv = (seat, move) => call(`${at}/${a.code}/move`, { move }, by(seat));
	ok(new Set(seats).size === np && (await call(`${at}/${a.code}/join`, { player_id: id(9), nickname: 'QC 9' })).code === 'full', `${np}: everybody has a chair, one more is refused`, seats.join());
	ok((await call(`${at}/${a.code}?v=0`)).http === 403, `${np}: no token, no answer`);
	await mv(0, { a: 'start' });
	let v = await get(0);
	let bad = 0;
	let leak = 0;
	let n = 0;
	while (v.state && !v.state.over && n < 200) {
		const t = v.state.turn;
		const all = await Promise.all(seats.slice().sort().map((x) => get(x)));
		const held = all.flatMap((x) => x.state.me);
		if (new Set([...held, ...all[0].state.table]).size !== held.length + all[0].state.table.length) leak++;
		all.forEach((x, i) => { if (x.state.seat !== i || x.state.side !== R.sideOf(np, i) || 'hands' in x.state || 'won' in x.state || typeof x.state.pile !== 'number' || (x.state.res && !x.state.over && x.state.res.h >= x.state.hand)) leak++; });
		const s = all[t].state;
		const c = s.me[n % s.me.length];
		const m = { a: 'play', c, t: R.optionsOf(c, s.table)[0] || [] };
		if (n < 6 && (await mv((t + 1) % np, m)).ok) bad++;
		const both = n % 5 === 2 ? await Promise.all([mv(t, m), mv(t, m)]) : [await mv(t, m)];
		if (both.filter((x) => x.ok).length !== 1) bad++;
		v = both.find((x) => x.ok) || (await get(0));
		n++;
	}
	ok(!bad && !leak, `${np}: only the one in turn plays, a double send counts once, nobody sees the cards of another`, `${bad} / ${leak}`);
	const s = v.state || {};
	ok(s.over && n >= 48 && n % 48 === 0 && s.pts[s.winner] === Math.max(...s.pts) && s.res.won.flat().length === 52, `${np}: one hand to the end, ${n} cards`, JSON.stringify(s.res && [s.res.pts, s.res.cl]));
	const again = await call(`${at}/${a.code}/move`, { move: { a: 'again' } }, p[np - 1].token);
	ok(again.ok && again.state.ph === 'lobby' && again.players.length === np && again.players.every((x, i) => x.seat === seats[i]), `${np}: rematch: the same chairs`);
	for (const x of p) await call(`${at}/${a.code}/leave`, {}, x.token);
}
/** All of --api. The tables of three and four with moved clocks run in one PHP process (pasur-tables.php). */
async function api() {
	await Promise.all([reactApi(), apiTwo(), apiTable(3), apiTable(4)]);
	const text = wp('require WP_CONTENT_DIR . "/tools/game-qc/new-games/pasur-tables.php";');
	process.stdout.write(text);
	if (!/all passed/.test(text)) fails++;
	console.log('     ' + wp(`global $wpdb; $p = 'aaaaaaaa-9999-4999-8999-0000000a5%'; $r = $wpdb->query($wpdb->prepare("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine IN ('pasur', 'pasur3', 'pasur4') AND players LIKE %s", "%$p")); $s = 0; foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) $s += $wpdb->query($wpdb->prepare("DELETE FROM $t WHERE player_id LIKE %s", $p)); echo "cleaned: $r rooms, $s rows";`).trim());
	return fails;
}

/* ---------- all parts of --rules at the same time ---------- */
async function all(games = 400) {
	const run = (...a) => new Promise((done) => {
		const p = spawn(process.execPath, [__filename, ...a.map(String)], { stdio: ['ignore', 'pipe', 'pipe'] });
		let text = '';
		for (const o of [p.stdout, p.stderr]) o.on('data', (d) => (text += d));
		p.on('close', (code) => { process.stdout.write(text); if (code) fails++; done(); });
	});
	await Promise.all([run('cards=2', games), run('cards=3', games), run('cards=4', games), run('robot'), run('fixed')]);
	await Promise.all([run('time'), run('old')]);
	return fails;
}

module.exports = { all, api, rules, wp };
if (require.main === module) {
	const [k, v] = process.argv[2].split('=');
	(async () => {
		if (k === 'cards') await cards(Number(v), Number(process.argv[3] || 400));
		else if (k === 'robot') await robot();
		else if (k === 'fixed') await fixed();
		else if (k === 'time') time();
		else if (k === 'old') oldRooms();
		else if (k === 'api') await api();
	})().catch((e) => ok(false, `${k} stopped`, e.stack)).then(() => process.exit(fails ? 1 : 0));
}
