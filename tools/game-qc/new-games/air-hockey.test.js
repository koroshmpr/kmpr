/**
 * QC of «ایرهاکی». NODE_PATH=../../korosh-qc/node_modules node air-hockey.test.js <part> [size]
 *   api       over REST: rooms for two and tables for four, goals (only by whoever let them in), the wire, naps, leaving, late friends
 *   league    the league without a page: every pairing once, table, saved data, characters get stronger (Node only)
 *   solo      [p360|p390|l844|t768|d1280]  against robots 1–1 and 2–2, result, pause, reload, four hands on a wide screen
 *   cups      [size]  pages of the league, a match, a reload in the middle of it, cup, showcase
 *   two       two browsers over a slow line (QC_LAG=150-400): the same goals, corrections, requests, reload, hidden page, rematch, leaving
 *   direct    two browsers in one network: the data channel takes over, and the server again when it breaks
 *   four      four pages (two browsers) at a table: lobby, partners, match over a slow line, somebody leaves and a robot takes the mallet
 * QC_DEV=air-hockey tests the sources without a production build. How the online game behaves over bad lines in virtual time: air-hockey.sim.mjs.
 */
const path = require('path'), { execFileSync } = require('child_process'), { pathToFileURL } = require('url');
const T = require('./_lib'), { sleep } = T;
const ROOT = path.resolve(__dirname, '../../..'), ENG = path.join(ROOT, 'themes/kmpr/javascript/games/engines/air-hockey');
const [what = 'api', size = ''] = process.argv.slice(2);
const R = T.reporter(`air-hockey ${what} ${size}`), REST = `${T.BASE}/wp-json/kmpr/v1/games`;
const ID = [1, 2, 3, 4].map((n) => `aaaaaaaa-9999-4999-8999-aaaaaaaa810${n}`), NICK = ['سارا', 'رضا', 'مینا', 'کاوه'];
const wp = (code) => execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), code], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
const clean = () => wp(`global $wpdb; $t = kmpr_games_rooms_table(); foreach ($wpdb->get_col("SELECT id FROM $t WHERE players LIKE '%aaaaaaaa-9999-4999-8999-aaaaaaaa81%'") as $i) { $wpdb->delete($t, array('id' => $i)); $wpdb->delete(kmpr_ah_wire_table(), array('room_id' => $i)); $wpdb->delete(kmpr_nq_seen_table(), array('room_id' => $i)); }
$left = 0; foreach ($wpdb->get_results("SHOW TABLES LIKE '{$wpdb->prefix}kmpr%'", ARRAY_N) as $x) foreach ($wpdb->get_results("SHOW COLUMNS FROM {$x[0]}") as $c) if (in_array($c->Field, array('player_id', 'pid'), true)) $left += (int) $wpdb->query("DELETE FROM {$x[0]} WHERE {$c->Field} LIKE 'aaaaaaaa-9999-4999-8999-aaaaaaaa81%'"); echo $left;`);
async function call(p, body, token) {
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	return r.json().catch(() => ({ ok: false, code: 'html' }));
}
const gameId = async () => Number((await (await fetch(`${T.BASE}/games/air-hockey/`)).text()).match(/data-game-id="(\d+)"/)[1]);
const who = (i) => ({ player_id: ID[i], nickname: `QC ${NICK[i]}` });

async function api() {
	const game = await gameId();
	const c = await call('/rooms', { game, public: false, options: { target: 3 }, ...who(0) }), j = await call(`/rooms/${c.code}/join`, who(1)), tk = [c.token, j.token];
	if (!c.ok || !j.ok) return R.ok(false, 'room', JSON.stringify([c, j]).slice(0, 400));
	R.ok(j.state.to === 3 && j.state.run.join() === '0,1' && !JSON.stringify(j).includes(ID[0]), 'two: the match to 3 begins; no secret id in the answer');
	const mv = (k, move, code = c.code, t = tk) => call(`/rooms/${code}/move`, { move }, t[k]);
	let e = j.state.e;
	const no = [await mv(0, { a: 'goal', e, q: 0, c: 1, w: 0 }), await mv(0, { a: 'goal', e: e + 1, q: 0, c: 0, w: 1 }), await mv(0, { a: 'goal', e, q: 2, c: 0, w: 1 }), await call(`/rooms/${c.code}/move`, { move: { a: 'goal', e, q: 0, c: 0, w: 1 } }, 'nobody')];
	R.ok(no.every((r) => !r.ok), 'refused: a goal for myself, of another round, before its turn, by a stranger', no.map((r) => r.code).join());
	const w = (k, body, code = c.code, t = tk) => call(`/air-hockey/${code}/wire`, body, t[k]);
	const pk = (x) => ({ e, c: x, o: 3, m: [[0, 0, 150, 450]], l: [[1, x, 0, 0, 15000, 40000, 100, -900, 0, 0, 0, 0, 0, -1, 0]] });
	await w(0, { n: 10, p: pk(1000), k: {} });
	await w(0, { n: 9, p: pk(900), k: {} });
	const got = await w(1, { n: 5, p: pk(700), k: {}, g: { 0: { i: 7, y: 'o', d: 'v=0 test' } } }), again = await w(1, { n: 6, p: pk(701), k: { 0: [10, 0] } });
	R.ok(got.ok && got.r.length === 1 && got.r[0][1] === 10 && JSON.parse(got.r[0][2]).c === 1000 && JSON.parse(got.r[0][2]).o === 3 && again.r.length === 0, 'the wire: only the newest packet, and only once', JSON.stringify(got).slice(0, 200));
	const sig = await w(0, { n: 11, p: pk(1100), k: { 1: [6, 0] } }), odd = await w(0, { n: 12, p: { e, c: 1, o: 999, m: [['<b>', 'x']], l: [] }, k: {}, g: { 1: { d: 'hello' } } }), big = await w(0, { n: 13, p: { e, c: 1, m: [Array(5000).fill(1)], l: [] }, k: {} });
	R.ok(sig.r[0][4] && sig.r[0][4].d === 'v=0 test' && odd.ok && big.ok, 'a signal reaches the seat it is meant for');
	const own = await w(1, { k: {}, own: 1 }), seen = JSON.parse(own.r.find((x) => x[0] === 0)[2]);
	R.ok(own.r.some((x) => x[0] === 1 && x[1] === 6) && seen.o === 8 && seen.m[0].join() === '0,0' && !(await w(0, {}, c.code, ['nobody'])).ok, 'a page opened again finds its own last word; text becomes numbers; strangers get nothing', JSON.stringify(seen));
	let s = (await mv(0, { a: 'goal', e, q: 0, c: 0, w: 1 })).state;
	const twice = await mv(0, { a: 'goal', e, q: 0, c: 0, w: 1 });
	R.ok(s.score.join() === '0,1' && s.goals[1] === 1 && twice.ok && twice.state.score.join() === '0,1', 'a goal counts once, however often it is told');
	await sleep(1000);
	await mv(0, { a: 'nap' });
	s = (await mv(1, { a: 'goal', e, q: 1, c: 1, w: 1 })).state;
	R.ok(s.score.join() === '1,1' && s.nap[0] > 0 && s.goals[1] === 1, 'an own goal: for the others, on nobody’s account');
	await mv(0, { a: 'back' });
	const st1 = (await mv(0, { a: 'stuck', e })).state, st2 = (await mv(1, { a: 'stuck', e })).state;
	R.ok(st1.e === e, 'one person alone cannot start the puck anew', `${st1.e} ${st2.e}`);
	e = st2.e;
	for (let q = 2; q < 4; q++) { await sleep(950); s = (await mv(1, { a: 'goal', e, q, c: 1, w: 0 })).state; }
	R.ok(s.over && s.winner === 0 && s.score.join() === '3,1' && s.series.join() === '1,0,0', 'the third goal ends it', JSON.stringify(s.score));
	await call(`/rooms/${c.code}/rematch`, {}, tk[0]);
	const rm = await call(`/rooms/${c.code}/rematch`, {}, tk[1]);
	R.ok(rm.ok && !rm.state.over && rm.state.e > e && rm.state.m === 2 && rm.state.to === 3, 'rematch: a new round number, so old packets are void');
	await sleep(5600);
	const v1 = await mv(0, { a: 'stuck', e: rm.state.e }), v2 = await mv(1, { a: 'stuck', e: rm.state.e });
	R.ok(v1.state.e === rm.state.e && v2.state.e === rm.state.e + 1 && v2.state.score.join() === '0,0', 'nothing moves for both: the puck starts anew, same score', `${v1.state.e} ${v2.state.e}`);
	const l = await call(`/rooms/${c.code}/leave`, {}, tk[0]);
	R.ok(l.state.over && l.state.winner === 1 && l.state.forfeit === 0, 'whoever leaves loses');

	const at = '/air-hockey4', a = await call(at, { game, public: false, options: { target: 3 }, ...who(0) }), t4 = [a.token];
	const act = (k, move) => call(`${at}/${a.code}/move`, { move }, t4[k]);
	const alone = await act(0, { a: 'start' }), b = await call(`${at}/${a.code}/join`, { ...who(1), by: 0 });
	t4.push(b.token);
	R.ok(a.ok && !alone.ok && b.seat === 2 && b.state.ph === 'lobby', 'table: nobody plays alone; an invited friend sits opposite', JSON.stringify([alone.code, b.seat]));
	const go = await act(0, { a: 'start' });
	R.ok(go.state.ph === 'play' && go.state.run.join() === '0,0,2,0' && go.state.to === 3 && !JSON.stringify(go).includes(ID[0]), 'two friends against two robots', JSON.stringify(go.state && go.state.run));
	const third = await call(`${at}/${a.code}/join`, who(2));
	t4.push(third.token);
	R.ok(third.ok && third.state.e === go.state.e + 1 && third.state.run[third.seat] === third.seat, 'a late friend takes the mallet of a robot; the puck starts anew', JSON.stringify(third.state.run));
	const nap = await act(1, { a: 'nap' }), hb = await call(`/air-hockey/${a.code}/wire`, { k: {} }, t4[0]);
	R.ok(nap.state.run[2] === 0 && hb.v === nap.v, 'a hidden page: a robot of the partner plays on');
	const bk = await act(1, { a: 'back' });
	let g = await act(0, { a: 'goal', e: bk.state.e, q: 0, c: 1, w: 0 });
	R.ok(!g.ok || third.seat === 3, 'a goal is told by whoever runs that zone', g.code);
	const run = bk.state.run, e4 = bk.state.e;
	g = await act([0, 2, 1, 2][third.seat === 1 ? 1 : 0] === 2 ? 2 : 0, { a: 'goal', e: e4, q: 0, c: 1, w: 2 });
	R.ok(g.ok && g.state.score.join() === '1,0' && g.state.goals[2] === 1, 'a goal of the partner', JSON.stringify([run, g.code, g.state && g.state.score]));
	const lv = await call(`${at}/${a.code}/leave`, {}, t4[2]), after = await call(`${at}/${a.code}?v=0`, null, t4[0]);
	R.ok(lv.ok && after.state.run[third.seat] === 0 && after.state.score.join() === '1,0', 'somebody leaves: a robot goes on, the score stays');
	const lobby = await call('/rooms/lobby?game=' + game);
	R.ok(lobby.ok && !JSON.stringify(lobby).includes(ID[0].slice(0, 20)), 'the lobby lists no private table and no id');
	const q = await call(`${at}/quick`, { game, ...who(0) }), q2 = await call(`${at}/quick`, { game, ...who(3) });
	R.ok(q.ok && q2.ok && q.code === q2.code && q2.players.length === 2, 'quick: two strangers meet at one public table');
	const rate = Date.now();
	for (let i = 0; i < 10; i++) await call(`/air-hockey/${a.code}/wire`, { n: Date.now(), p: pk(2000 + i), k: {} }, t4[0]);
	R.note(`wire request on this machine: ${((Date.now() - rate) / 10).toFixed(0)} ms`);
}

async function league() {
	const mod = (f) => import(pathToFileURL(path.join(ENG, f)).href), L = await mod('league.js'), { createMatch } = await mod('relay.js'), F = await mod('faces.js');
	const mem = {};
	global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v) };
	let q = 5;
	const rnd = () => ((q = (Math.imul(q, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
	const met = new Set(L.PAIRS.flat().map(([a, b]) => [a, b].sort().join()));
	R.ok(met.size === 15 && L.PAIRS.every((d, i) => new Set(d.flat()).size === 6 && d[0][0] === 0 && d[0][1] === i + 1), 'everybody meets everybody once, the boss comes last');
	R.ok(L.LEAGUES.length === 6 && L.LEAGUES.every((x) => x.rivals.length === 5) && L.LEAGUES.flatMap((x) => x.rivals).every((r) => F.rivalFace(r.id).length > 100) && new Set(L.LEAGUES.flatMap((x) => x.rivals.map((r) => r.name))).size === 30, '30 rivals with a face and a name of their own');
	let d = L.load(), gifts = 0;
	const at = [];
	for (let l = 0; l < 6; l++) {
		d.run = { l, res: [] };
		for (let i = 0; i < 5; i++) { L.save(d); d = L.load(); const rep = L.report(d, L.LEAGUES[l].to, i % 2, rnd); if (i === 4) { at.push(rep.champion); gifts += rep.prizes.length; } }
		d.run = null;
	}
	R.ok(at.every(Boolean) && d.max === 6 && L.TABLES.concat(L.PUCKS, F.LOOKS).every((x) => L.open(d, x)), 'five wins are a cup; six cups open everything', `${gifts} prizes`);
	let first = 0, n = 400, tie = 0;
	for (let i = 0; i < n; i++) { const x = { max: 0, clean: 0, n: 0, cups: 0, run: { l: 0, res: [] }, pick: {} }; let r; for (let k = 0; k < 5; k++) r = L.report(x, k === 4 ? 1 : 3, k === 4 ? 3 : 1, rnd); if (r.champion) first++; if (r.table[0].pts === r.table[1].pts) tie++; }
	R.ok(first / n > 0.45, 'four wins of five are often enough', `${Math.round((first / n) * 100)} %, equal on top ${Math.round((tie / n) * 100)} %`);
	mem.kmpr_ah_league = '{"max":99,"run":{"l":3,"res":[[1]]},"pick":{"m":7}}';
	const odd = L.load();
	mem.kmpr_ah_league = '{"max":0,"pick":{"m":7,"t":"x"}}';
	const shut = L.load();
	R.ok(odd.max === 6 && !odd.run && shut.pick.m === 0 && shut.pick.t === 0, 'broken or invented data does no harm; a closed look cannot be worn');
	const wins = [];
	for (const l of L.LEAGUES) { let w = 0, k = 0; for (const r of l.rivals) for (let i = 0; i < 10; i++, k++) { let done = false; const M = createMatch({ to: l.to, rnd, on: { done: () => (done = true) } }); M.S.m[0].level = 'medium'; M.S.m[1].level = L.botOf(r); M.reset(1, i % 2, [0, 0]); for (let t = 0; !done && t < 36000; t++) M.frame(1 / 60); w += M.S.score[0] > M.S.score[1]; } wins.push(Math.round((w / k) * 100)); }
	R.ok(wins.every((w, i) => !i || w <= wins[i - 1] + 6) && wins[0] > 80 && wins[5] < 25, 'the leagues get harder step by step (wins of a medium robot, %)', wins.join(', '));
}

const parts = { api, league, ...require('./air-hockey.pages.js')({ T, R, ID, NICK, sleep, wp }) };
const rooms = !['league', 'solo', 'cups'].includes(what);
(async () => {
	if (rooms) clean();
	// local site only: earlier runs count for the limit of new rooms
	if (rooms && /localhost/.test(T.BASE)) wp(`global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'");`);
	try { await parts[what](size); } catch (e) { R.ok(false, 'the test itself', e.stack); }
	if (rooms) clean();
	process.exitCode = R.done() ? 1 : 0;
})();
