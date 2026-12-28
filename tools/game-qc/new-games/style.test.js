/**
 * QC of «استایل روز» (style).
 *   node style.test.js --data        write inc/data/style.json from engines/style-data.js
 *   node style.test.js --rules       JS and PHP rules agree, every theme can reach 90+, duel state machine (no browser)
 *   node style.test.js --api         runway + rooms over REST: limits, own look, repeated pairs, leaks, wrong moves
 *   node style.test.js --shots       the two pictures in public/images/arcade/shots (ST_LOOK, ST_PLACE)
 *   node style.test.js [size…]       daily look, runway, bot duel, online duel with two pages, layout + screenshots
 *   node style.test.js p390 --extra  name form, yesterday's list, pause, refresh, time up, destroy (about 2 min)
 * QC_DEV=style tests the sources without a production build.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const ENG = path.join(THEME, 'javascript/games/engines');
const JSON_FILE = path.join(THEME, 'inc/data/style.json');
const wp = (code) => execFileSync('sh', [path.resolve(__dirname, '../../accounts-qc/wp.sh'), code], { maxBuffer: 1 << 28 }).toString();
let fails = 0;
const ok = (c, label, extra = '') => {
	if (!c) fails++;
	console.log(`${c ? 'PASS' : 'FAIL'} ${label}${extra !== '' ? ` — ${extra}` : ''}`);
};
const load = async () => ({ ...(await import(`${ENG}/style-rules.js`)), D: (await import(`${ENG}/style-data.js`)).DATA });
const PID = (n) => `aaaaaaaa-9999-4999-8999-5719e00000${String(n).padStart(2, '0')}`;
const CLEAN = `global $wpdb; $wpdb->query("DELETE FROM " . kmpr_st_table() . " WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-%'"); $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine = 'style' AND players LIKE '%aaaaaaaa-9999-4999-8999-%'"); foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) { $wpdb->query("DELETE FROM {$t} WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-5719e%'"); } $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%kmpr_stl_%' OR option_name LIKE '%kmpr_grl_st%'");`;

async function data() {
	const { D } = await load();
	fs.writeFileSync(JSON_FILE, JSON.stringify(D));
	console.log('wrote', JSON_FILE, fs.statSync(JSON_FILE).size, 'bytes');
}

async function rules() {
	const R = await load();
	const { D } = R;
	ok(JSON.stringify(D) === fs.readFileSync(JSON_FILE, 'utf8'), 'style.json is up to date');
	ok(D.themes.length >= 60 && new Set(D.themes.map((t) => t[0])).size === D.themes.length, 'themes: 60 or more, all different', D.themes.length);
	const ds = new Set();
	for (let d = 0; d < D.themes.length; d++) ds.add(R.themeOf(20800 + d));
	ok(ds.size === D.themes.length, 'no theme repeats before all were shown');
	const list = [];
	for (let k = 0; k < 6000; k++) list.push([R.encode(R.randomLook(Math.random, {}, k % 3 ? -1 : k % D.themes.length)), k % D.themes.length]);
	const junk = ['', 'x', null, 5, list[0][0] + '0', list[0][0].slice(1), list[0][0].toUpperCase() + ' ', `${list[0][0]}\n`];
	for (let k = 0; k < 4000; k++) {
		const c = [...list[k][0]];
		for (let n = 1 + (k % 2); n > 0; n--) c[Math.floor(Math.random() * 28)] = '0123456789abcdefghijklmnopqrstuvwxyz-'[Math.floor(Math.random() * 37)];
		junk.push(c.join(''));
	}
	const js = [list.map(([c, t]) => { const s = R.score(R.parse(c), t); return [s.total, s.theme, s.color, s.balance]; }), junk.map((c) => (R.parse(c) ? R.encode(R.parse(c)) : null))];
	const f = path.join(os.tmpdir(), `st-${process.pid}.json`);
	fs.writeFileSync(f, JSON.stringify([list, junk]));
	const out = JSON.parse(wp(`list($l, $j) = json_decode(file_get_contents('${f}'), true); echo json_encode(array(array_map(fn($x) => kmpr_st_score(kmpr_st_parse($x[0]), $x[1]), $l), array_map(function ($c) { $p = kmpr_st_parse($c); return $p ? kmpr_st_encode($p) : null; }, $j), kmpr_st_day(), kmpr_st_theme(kmpr_st_day())));`));
	fs.unlinkSync(f);
	const diff = js[0].findIndex((x, i) => x.join() !== out[0][i].join());
	ok(diff < 0, 'score: JS = PHP on 6000 looks', diff < 0 ? '' : `${list[diff]} ${js[0][diff]} / ${out[0][diff]}`);
	const d2 = js[1].findIndex((x, i) => x !== out[1][i]);
	ok(d2 < 0, `parse: JS = PHP on ${junk.length} broken codes`, d2 < 0 ? `${js[1].filter(Boolean).length} still valid` : `${junk[d2]} ${js[1][d2]} / ${out[1][d2]}`);
	// the helper of real life: own piece and colour are in every outfit, all three differ, all are allowed codes
	let bad = '';
	const pts = [];
	for (let k = 0; k < 60 && !bad; k++) {
		const s = ['T', 'O', 'B', 'D', 'S', 'G', 'H'][k % 7], must = { s, i: k % D[s].length }, fav = (k * 5) % 24, r = R.dayRow(k % R.PLACES.length, k % 5, fav);
		const o = R.outfits(r, { must, fav, tries: 300 });
		o.forEach((l) => pts.push(R.score(l, r).total));
		if (o.length !== 3 || o.some((l) => !R.parse(R.encode(l)) || !l[s] || l[s].i !== must.i || !R.SLOTS.some((x) => l[x] && l[x].c === fav) || R.lesson(l, r).length !== 4) || new Set(o.map((l) => R.encode({ ...l, skin: 0 }))).size !== 3) bad = `${k} ${JSON.stringify(must)} ${o.map(R.encode)}`;
	}
	ok(!bad, 'helper: 60 real days, three outfits each with the own piece and colour', bad || `average ${Math.round(pts.reduce((a, b) => a + b) / pts.length)}`);
	ok(js[1].every((x, i) => !x || x === junk[i]), 'a valid code has only one spelling');
	ok(out[2] === R.dayOf(Date.now()) && out[3] === R.themeOf(out[2]), 'day and theme: JS = PHP', D.themes[out[3]][0]);
	let low = [];
	let notes = true;
	D.themes.forEach((t, i) => {
		const l = R.suggest(i, 2500);
		const s = R.score(l, i);
		if (s.total < 90 || s.total > 100) low.push(`${t[0]} ${s.total}`);
		const n = R.note(R.randomLook(), i);
		if (!n.good || !n.tip || /undefined|NaN/.test(n.good + n.tip)) notes = false;
	});
	ok(!low.length, 'every theme can reach 90+', low.join('، '));
	ok(notes, 'the stylist always has something to say');
	const avg = (tr) => { let s = 0; for (let k = 0; k < 900; k++) s += R.score(R.suggest(k % 66, tr), k % 66).total; return Math.round(s / 9) / 100; };
	const lv = [1, 5, 40].map(avg);
	ok(lv[0] < lv[1] && lv[1] < lv[2], 'bots get stronger', lv.join(' < '));

	// room rules: 400 matches with random behaviour, straight on the handler
	const sim = JSON.parse(wp(`
$bad = array(); $ends = array(0, 0, 0); $rounds = 0; $rnd = fn($n) => random_int(0, $n - 1);
$err = fn($x) => is_wp_error($x) ? $x->get_error_code() : 'none';
$prev = null;
for ($g = 0; $g < 400; $g++) {
  $s = kmpr_room_st_init(array(), $prev);
  if ($prev && array_intersect($s['th'], $prev['th'])) $bad[] = 'rematch repeats a theme';
  for ($i = 0; $i < 60 && !$s['over']; $i++) {
    $r = $s['round'];
    if ($s['phase'] === 'dress') {
      $l = array(kmpr_st_encode(kmpr_st_random($rnd, $s['th'][$r])), kmpr_st_encode(kmpr_st_random($rnd, $s['th'][$r])));
      if ($err(kmpr_room_st_move($s, 0, array('a' => 'look', 'r' => $r, 'l' => 'zzz', 'ok' => 1))) !== 'look') $bad[] = 'junk look accepted';
      if ($err(kmpr_room_st_move($s, 0, array('a' => 'look', 'r' => $r + 1, 'l' => $l[0], 'ok' => 1))) !== 'stale') $bad[] = 'wrong round accepted';
      if ($err(kmpr_room_st_move($s, 1, array('a' => 'next', 'r' => $r))) !== 'stale') $bad[] = 'next while dressing';
      $s = kmpr_room_st_move($s, 0, array('a' => 'look', 'r' => $r, 'l' => $l[0], 'ok' => 0));
      $v = json_encode(kmpr_room_st_view($s, 1));
      if (strpos($v, $l[0]) !== false || isset(kmpr_room_st_view($s, 1)['th'])) $bad[] = 'leak';
      if ($g % 4 === 0) { // both asleep: only the drafts count
        if ($err(kmpr_room_st_move($s, 1, array('a' => 'tick'))) !== 'stale') $bad[] = 'closed too early';
        $s['until'] = kmpr_st_now() - KMPR_ST_GRACE - 5;
        $s = kmpr_room_st_move($s, 1, array('a' => 'tick'));
        if ($s['hist'][$r]['s'][1] !== 0 || $s['hist'][$r]['w'] !== 0) $bad[] = 'missing look must lose';
      } else {
        $s = kmpr_room_st_move($s, 0, array('a' => 'look', 'r' => $r, 'l' => $l[0], 'ok' => 1));
        if ($err(kmpr_room_st_move($s, 0, array('a' => 'look', 'r' => $r, 'l' => $l[1], 'ok' => 1))) !== 'stale') $bad[] = 'changed after ready';
        if (strpos(json_encode(kmpr_room_st_view($s, 1)), $l[0]) !== false) $bad[] = 'leak after ready';
        $s = kmpr_room_st_move($s, 1, array('a' => 'look', 'r' => $r, 'l' => $l[1], 'ok' => 1));
        $h = $s['hist'][$r];
        $a = kmpr_st_score(kmpr_st_parse($l[0]), $h['t']); $b = kmpr_st_score(kmpr_st_parse($l[1]), $h['t']);
        $w = $a[0] <=> $b[0] ?: $a[1] <=> $b[1];
        if ($h['l'] !== $l || $h['s'] !== array($a[0], $b[0]) || $h['w'] !== ($w === 0 ? null : ($w > 0 ? 0 : 1))) $bad[] = 'round result';
      }
      $rounds++;
    } else {
      $s = kmpr_room_st_move($s, 0, array('a' => 'next', 'r' => $r));
      if ($g % 2) { $s = kmpr_room_st_move($s, 1, array('a' => 'next', 'r' => $r)); }
      else { $s['until'] = kmpr_st_now() - 1; $s = kmpr_room_st_move($s, 1, array('a' => 'tick')); }
      if ($s['phase'] !== 'dress' || $s['round'] !== $r + 1) $bad[] = 'next round';
    }
    if (is_wp_error($s)) { $bad[] = $s->get_error_code(); break; }
  }
  if (!$s['over']) $bad[] = 'no end';
  $ends[$s['winner'] === 'draw' ? 2 : $s['winner']]++;
  if ($s['winner'] !== 'draw' && $s['wins'][$s['winner']] < $s['wins'][1 - $s['winner']]) $bad[] = 'winner';
  $prev = $s;
}
if (array_sum($prev['series']) !== 400) $bad[] = 'series';
foreach (range(20800, 20900) as $d) foreach (kmpr_st_shop($d) as $c) if (!kmpr_st_parse($c)) $bad[] = 'shop';
echo json_encode(array(array_values(array_unique($bad)), $ends, $rounds, strlen(json_encode($s))));`));
	ok(!sim[0].length, 'room: 400 matches on the handler', `${sim[0].join(', ')} ends ${sim[1]}, ${sim[2]} rounds, final state ${sim[3]} bytes`);
}

/* ---------- REST ---------- */
const { BASE, launch, sleep, OUT } = require('./_lib');
const REST = `${BASE}/wp-json/kmpr/v1/games`;
const post = async (p, body, token) => (await fetch(REST + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Room-Token': token } : {}) }, body: JSON.stringify(body) })).json();
const get = async (p, token) => (await fetch(REST + p, { headers: token ? { 'X-Room-Token': token } : {} })).json();
let gameId = 0;
const game = async () => gameId || (gameId = Number((await (await fetch(`${BASE}/games/style/`)).text()).match(/data-game-id="(\d+)"/)[1]));

async function api() {
	const R = await load();
	wp(CLEAN);
	const day = R.dayOf(Date.now());
	const th = R.themeOf(day);
	const looks = [1, 2, 3, 4].map(() => R.encode(R.suggest(th, 3)));
	const send = (n, look, extra = {}) => post('/style/look', { player_id: PID(n), nickname: 'QC <b>x</b> www.x.ir', look, day, ...extra });
	ok((await send(1, 'zz')).code === 'look', 'runway: broken look refused');
	ok((await send(1, looks[0], { day: day - 1 })).code === 'day', 'runway: a look for another day refused');
	ok((await post('/style/pair', { player_id: 'nope' })).code === 'bad_player', 'runway: bad player refused');
	const s1 = await send(1, looks[0]);
	ok(s1.ok && s1.mine.look === looks[0], 'runway: look sent');
	const others = Number(wp(`global $wpdb; echo (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM " . kmpr_st_table() . " WHERE day = %d AND look <> '' AND player_id NOT LIKE 'aaaaaaaa-9999-4999-8999-%%'", ${day}));`));
	if (!others) ok(s1.pair && s1.pair.a.shop && s1.pair.b.shop, 'runway: alone → only the shop window, marked as such');
	await send(2, looks[1]);
	await send(3, looks[2]);
	const again = await send(3, looks[3]);
	ok(again.mine.look === looks[3], 'runway: look replaced');
	const cnt = wp(`global $wpdb; echo $wpdb->get_var("SELECT COUNT(*) FROM " . kmpr_st_table() . " WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-5719e%' AND look <> ''");`);
	ok(cnt.trim() === '3', 'runway: one row per player', cnt.trim());

	// player 1 judges everything there is
	let r = await post('/style/pair', { player_id: PID(1) });
	const seen = new Set();
	let own = false, dup = false, realAfterShop = false, shopSeen = false, n = 0, first = null;
	while (r.pair && n < 80) {
		const { a, b, sig } = r.pair;
		first = first || r.pair;
		const k = [a.id, b.id].sort().join();
		if (seen.has(k)) dup = true;
		seen.add(k);
		if ([a, b].some((x) => x.look === looks[0] && !x.shop)) own = true;
		if (a.shop || b.shop) shopSeen = true;
		else if (shopSeen) realAfterShop = true;
		r = await post('/style/vote', { player_id: PID(1), a: a.id, b: b.id, w: n % 2, sig });
		if (!r.counted) { ok(false, 'runway: an honest vote counts', JSON.stringify(r).slice(0, 200)); break; }
		n++;
	}
	ok(n > 0 && !own && !dup && !realAfterShop, 'runway: never the own look, never a pair twice, real looks first', `${n} pairs`);
	ok(r.votes === n && !r.pair, 'runway: ends when everything was judged', r.votes);
	const total = () => wp(`global $wpdb; echo $wpdb->get_var("SELECT CONCAT(SUM(seen), '/', SUM(wins)) FROM " . kmpr_st_table() . " WHERE day = ${day}");`).trim();
	const t0 = total();
	const rep = await post('/style/vote', { player_id: PID(1), a: first.a.id, b: first.b.id, w: 0, sig: first.sig });
	ok(rep.counted === false && total() === t0, 'runway: the same vote again changes nothing', t0);
	const stolen = await post('/style/vote', { player_id: PID(2), a: first.a.id, b: first.b.id, w: 0, sig: first.sig });
	ok(stolen.counted === false && total() === t0, 'runway: a signature works only for its own player');
	const p4 = await post('/style/pair', { player_id: PID(4) });
	const v = await Promise.all([0, 1, 0, 1].map((w) => post('/style/vote', { player_id: PID(4), a: p4.pair.a.id, b: p4.pair.b.id, w, sig: p4.pair.sig })));
	ok(v.filter((x) => x.counted).length === 1, 'runway: four simultaneous votes = one');
	const nick = v.find((x) => x.names)?.names.join(' ') || '';
	ok(!/[<>]|www/.test(nick), 'runway: nickname cleaned', nick);

	// place of today and the votes of a lifetime
	const m2 = (await post('/style/pair', { player_id: PID(2) }));
	const row2 = wp(`global $wpdb; $r = kmpr_st_row(${day}, '${PID(2)}'); echo $r['wins'] . '/' . $r['seen'];`).trim();
	ok(m2.mine && `${m2.mine.wins}/${m2.mine.seen}` === row2 && m2.mine.rank >= 1 && m2.mine.rank <= m2.mine.of && m2.career === m2.mine.wins, 'runway: live place and career votes', `${m2.mine.rank} of ${m2.mine.of}, ${row2}, career ${m2.career}`);
	await send(2, looks[0]);
	const m3 = await post('/style/pair', { player_id: PID(2) });
	ok(m3.mine.wins === 0 && m3.career === m2.career, 'runway: a new look starts at zero, the career stays');
	await send(2, looks[1]);

	// results of yesterday
	wp(`global $wpdb; $t = kmpr_st_table(); $wpdb->query("UPDATE {$t} SET day = day - 1, seen = 10, wins = CASE player_id WHEN '${PID(1)}' THEN 9 WHEN '${PID(2)}' THEN 5 ELSE 2 END WHERE look <> '' AND player_id LIKE 'aaaaaaaa-9999-4999-8999-5719e%'");`);
	const top = await post('/style/top', { player_id: PID(2) });
	ok(top.ok && top.day === day - 1 && top.me && top.me.rank >= 2 && top.me.wins === 5 && !JSON.stringify(top).includes('aaaaaaaa'), 'runway: yesterday with own rank, no player ids', `${top.me && top.me.rank} of ${top.me && top.me.of}`);
	const wins = top.rows.map((x) => (x.wins + 1) / (x.seen + 2));
	ok(wins.every((x, i) => !i || wins[i - 1] >= x - 0.001), 'runway: sorted');
	wp(`global $wpdb; $t = kmpr_st_table(); $wpdb->query("UPDATE {$t} SET day = day - 2 WHERE look <> '' AND player_id LIKE 'aaaaaaaa-9999-4999-8999-5719e%'"); do_action('kmpr_games_cleanup');`);
	ok(wp(`global $wpdb; echo (int) $wpdb->get_var("SELECT COUNT(*) FROM " . kmpr_st_table() . " WHERE day > 0 AND day < ${day - 2}");`).trim() === '0', 'runway: old days are cleaned up');
	ok((await post('/style/pair', { player_id: PID(2) })).career === m2.career, 'runway: the career survives the clean-up');

	// room over REST
	const id = await game();
	const A = await post('/rooms', { game: id, player_id: PID(5), nickname: 'QC الف', public: false });
	const B = await post(`/rooms/${A.code}/join`, { player_id: PID(6), nickname: 'QC ب' });
	ok(A.ok && B.ok && B.state.phase === 'dress', 'room: created and joined');
	const mv = (t, m) => post(`/rooms/${A.code}/move`, { v: 0, move: m }, t);
	const l0 = R.encode(R.suggest(B.state.theme, 30));
	ok((await mv(A.token, { a: 'look', r: 0, l: '<x>', ok: 1 })).code === 'look', 'room: broken look refused');
	ok((await mv('nope', { a: 'look', r: 0, l: l0, ok: 1 })).code === 'auth', 'room: stranger refused');
	ok((await mv(A.token, { a: 'look', r: 0, l: l0, ok: 1 })).ok, 'room: look accepted');
	const vb = await get(`/rooms/${A.code}`, B.token);
	const vx = await get(`/rooms/${A.code}`);
	ok(!JSON.stringify(vb).includes(l0) && !JSON.stringify(vx).includes(l0) && !JSON.stringify(vx.state).includes('th'), 'room: the look stays hidden from the rival and from strangers');
	ok((await mv(A.token, { a: 'look', r: 0, l: l0, ok: 1 })).code === 'stale', 'room: no second «ready»');
	const end = await mv(B.token, { a: 'look', r: 0, l: R.encode(R.suggest(B.state.theme, 1)), ok: 1 });
	ok(end.ok && end.state.phase === 'show' && end.state.hist[0].l[0] === l0 && end.state.hist[0].s[0] === R.score(R.parse(l0), B.state.theme).total, 'room: both ready → looks and scores');
	await post(`/rooms/${A.code}/leave`, {}, A.token);
	wp(CLEAN);
}

module.exports = { ok, wp, load, PID, CLEAN, game, sleep, launch, OUT, BASE };
if (require.main === module) {
	(async () => {
		const args = process.argv.slice(2);
		if (args.includes('--data')) await data();
		else if (args.includes('--rules')) await rules();
		else if (args.includes('--api')) await api();
		else await require('./style.ui').run(args);
		console.log(fails ? `\n${fails} FAILED` : '\nall passed');
		process.exit(fails ? 1 : 0);
	})().catch((e) => {
		console.error(e);
		process.exit(1);
	});
}
