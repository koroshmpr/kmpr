#!/usr/bin/env node
/**
 * «بدلکار»: physics.js against inc/games-badal.php, take by take, and the rules of the duel on the server (no database needed).
 *   PHP=/path/to/php node badal.php.mjs [takes per scene, default 12] [seed]
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const T = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../themes/kmpr/'), E = path.join(T, 'javascript/games/engines/badal/');
const { replay, rate } = await import(E + 'physics.js');
const { POOL, sceneOf } = { ...(await import(E + 'pool.js')), ...(await import(E + 'duel.js').catch(() => ({}))) };
const N = +process.argv[2] || 12;
let seed = +process.argv[3] || 77;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, r3 = (x) => Math.floor(x * 1000 + 0.5) / 1000;
const list = [];
POOL.forEach((p, i) => {
	for (let k = 0; k < N; k++) {
		let v, keys;
		if (k === 0) ({ v, keys } = p.solve);
		else if (k % 3) { // a shaking hand
			const q = k % 3 === 1 ? 1 : 3;
			v = p.solve.v.map((x) => r3(x * (1 + (rnd() - 0.5) * 0.08 * q)));
			let last = 0;
			keys = p.solve.keys.map(([t, h]) => [(last = Math.max(last, Math.round(t + (rnd() - 0.5) * 14 * q))), h]);
		} else { // anything at all
			const a = rnd() * 6.3, s = 200 + rnd() * 650;
			v = [r3(Math.cos(a) * s), r3(Math.sin(a) * s)];
			keys = [];
			for (let t = 0, h = true; t < 900; t += 5 + Math.floor(rnd() * 160), h = !h) keys.push([t, h]);
		}
		const sim = replay({ ...p, start: [170, 470] }, { v, keys }), r = rate(sim, p.wish, p.lv);
		list.push([i, v, keys, r.pts, r.stars, r.ok ? 1 : 0, sim.s.n, sim.s.x, sim.s.y, sim.log.filter((e) => e.what !== 'leap' && e.what !== 'over').length]);
	}
});
const f = path.join(os.tmpdir(), `badal-${process.pid}.json`);
fs.writeFileSync(f, JSON.stringify({ list, days: sceneOf ? Array.from({ length: 400 }, (_, i) => sceneOf(20000 + i, POOL.length)) : null }));
const code = `
define('ABSPATH', '/'); define('DAY_IN_SECONDS', 86400);
function add_action() {} function add_filter() {} function wp_json_encode($x) { return json_encode($x); } function wp_rand($a, $b) { return random_int($a, $b); }
$GLOBALS['now'] = 1000000; function kmpr_st_now() { return $GLOBALS['now']; }
class WP_Error { public $c; function __construct($c, $m = '') { $this->c = $c; } }
require $argv[1];
$bad = 0; $j = json_decode(file_get_contents($argv[2]), true); $most = 0;
foreach ($j['list'] as list($i, $v, $keys, $pts, $stars, $ok, $n, $x, $y, $log)) {
	$in = kmpr_bd_input($v, $keys); $t0 = microtime(true);
	$t = (new Kmpr_Bd_Take(kmpr_bd_pool()[$i]))->play($in[0], $in[1]); $most = max($most, microtime(true) - $t0);
	$r = $t->rate(kmpr_bd_pool()[$i]['wish'], kmpr_bd_pool()[$i]['lv']);
	if ($r !== array($pts, $stars, (bool) $ok) || $t->n !== $n || $t->x != $x || $t->y != $y || count($t->log) !== $log) { if ($bad++ < 5) echo "DIFF scene $i ", json_encode(array($v, $keys, $r, $pts, $stars, $t->n, $n, $t->x, $x)), "\\n"; }
}
printf("%s %d takes, %d differ, slowest %.1f ms\\n", $bad ? 'FAIL' : 'ok', count($j['list']), $bad, $most * 1000);
foreach ((array) $j['days'] as $k => $sc) if (kmpr_bd_scene(20000 + $k) !== $sc) { echo "FAIL day $k\\n"; $bad++; break; }
if ($j['days']) { $s = array_slice($j['days'], 0, count(kmpr_bd_pool())); $u = count(array_unique($s)) === count($s); $two = 0; foreach ($s as $k => $c) if ($k && kmpr_bd_pool()[$c]['f'] === kmpr_bd_pool()[$s[$k - 1]]['f']) $two++; echo $u && !$two ? 'ok' : 'FAIL', ' every scene once in ', count($s), " days, the same director never twice in a row\\n"; $bad += $u && !$two ? 0 : 1; }
$say = function ($c, $t) use (&$bad) { echo $c ? 'ok ' : 'FAIL ', $t, "\\n"; $bad += $c ? 0 : 1; };
foreach (array(array(array('a', 1), array()), array(array(1, 2, 3), array()), array(array(5000, 0), array()), array(array(1, 2), array(array(9, 1), array(4, 0))), array(array(1, 2), array('x')), array(null, null)) as $x) $say(kmpr_bd_input($x[0], $x[1]) === null, 'refused: ' . json_encode($x));
// a duel: the good one against the clumsy one
$sol = array(); foreach ($j['list'] as $l) $sol[$l[0]] ??= $l;
$s = kmpr_room_bd_init(array()); $lv = array_map(fn($i) => kmpr_bd_pool()[$i]['lv'], $s['sc']);
$say(count(array_unique($s['sc'])) === 3 && $lv[2] === 3 && $lv[0] < 3, 'three scenes, levels ' . join(',', $lv));
$take = fn($s, $seat, $k, $good) => kmpr_room_bd_move($s, $seat, array('a' => 'take', 'r' => $s['round'], 'k' => $k, 'v' => $good ? $sol[$s['sc'][$s['round']]][1] : array(-100, -50), 'keys' => $good ? $sol[$s['sc'][$s['round']]][2] : array()));
$s = $take($s, 0, 0, true); $v = kmpr_room_bd_view($s, 1);
$say($v['n'] === array(1, 0) && $v['landed'] === array(1, 0) && $v['mine'] === 0 && !isset($v['best']) && !isset($v['sc']), 'the other seat sees a landing, no take and no next scenes');
$say($take($s, 0, 0, true) instanceof WP_Error, 'the same take twice counts once');
$say(kmpr_room_bd_move($s, 0, array('a' => 'take', 'r' => 1, 'k' => 1, 'v' => array(1, 1), 'keys' => array())) instanceof WP_Error, 'a take for another round is refused');
$s = kmpr_room_bd_move($s, 0, array('a' => 'done', 'r' => 0));
$say($take($s, 0, 1, true) instanceof WP_Error, 'nothing after «done»');
foreach (array(0, 1, 2) as $k) $s = $take($s, 1, $k, false);
$say($s['phase'] === 'show' && $s['wins'] === array(1, 0) && $s['hist'][0]['w'] === 0 && !$s['over'], 'three takes end the scene; the better take wins it');
$s = kmpr_room_bd_move($s, 0, array('a' => 'next', 'r' => 0)); $say($s['phase'] === 'show', 'one «next» waits');
$s = kmpr_room_bd_move($s, 1, array('a' => 'next', 'r' => 0)); $say($s['phase'] === 'shoot' && $s['round'] === 1 && $s['n'] === array(0, 0), 'both «next»: scene two');
$say(kmpr_room_bd_move($s, 1, array('a' => 'tick')) instanceof WP_Error, 'a tick before time changes nothing');
$s = $take($s, 0, 0, true); $GLOBALS['now'] = $s['until'] + 9001; $s = kmpr_room_bd_move($s, 1, array('a' => 'tick'));
$say($s['over'] && $s['winner'] === 0 && $s['wins'] === array(2, 0) && $s['hist'][1]['b'][1] === null, 'time is up: somebody without a take loses the scene, 2:0 ends the duel');
$n = kmpr_room_bd_init(array(), $s); $say($n['m'] === 2 && !array_intersect($n['sc'], $s['sc']) && $n['series'] === array(1, 0, 0), 'a new duel has other scenes');
$e = kmpr_room_bd_init(array()); foreach (array(0, 1, 2) as $r) { $GLOBALS['now'] = $e['until'] + 9001; $e = kmpr_room_bd_move($e, 0, array('a' => 'tick')); if (!$e['over']) { $GLOBALS['now'] = $e['until']; $e = kmpr_room_bd_move($e, 0, array('a' => 'tick')); } }
$say($e['over'] && $e['winner'] === 'draw', 'nobody leaps: a draw');
exit($bad ? 1 : 0);`;
try {
	console.log(execFileSync(process.env.PHP || path.join(os.homedir(), 'Library/Application Support/Local/lightning-services/php-8.2.30+1/bin/darwin-arm64/bin/php'), ['-d', 'memory_limit=1G', '-r', code, '--', path.join(T, 'inc/games-badal.php'), f], { encoding: 'utf8', maxBuffer: 1e8 }));
} catch (e) { console.log(e.stdout, e.stderr); process.exitCode = 1; } finally { fs.unlinkSync(f); }
