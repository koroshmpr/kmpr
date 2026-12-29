#!/usr/bin/env node
/** «گشنه‌سواران»: sky/rules.js against inc/games-sky.php (points, lifetimes) and the rules of the online game on the server; no database.  PHP=/path/to/php node --no-warnings sky.php.mjs */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const T = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../themes/kmpr/'), X = await import(T + 'javascript/games/engines/sky/rules.js');
let bad = 0;
const say = (c, t) => { console.log(c ? 'ok  ' : 'FAIL', t); bad += c ? 0 : 1; };

/* the levels: every thing can be seen long enough, stars can be reached, never too long */
const secs = [];
for (let n = 0; n < X.LEVELS; n++) {
	const L = X.level(n), end = Math.max(...L.evs.map((e) => e.t + X.make(e, L.seed, L.pace).life));
	secs.push(end);
	if (!(L.need < L.two && L.two < L.three && L.three <= L.good)) say(false, `level ${n + 1}: stars ${L.need} ${L.two} ${L.three} of ${L.good}`);
	if (JSON.stringify(L) !== JSON.stringify(X.level(n))) say(false, `level ${n + 1} is not the same twice`);
	for (const e of L.evs) {
		const m = X.make(e, L.seed, L.pace);
		let vis = 0;
		for (let a = 0; a < m.life; a += 0.05) { X.put(m, a, 458); if (!Number.isFinite(m.x + m.y + m.rot)) say(false, `level ${n + 1} ${e.kind}: no place`); if (m.x > 0.04 && m.x < 0.96 && m.y > 30 && m.y < 460) vis += 0.05; }
		if (vis < 1.1) say(false, `level ${n + 1} ${e.kind}: to be seen for ${vis.toFixed(2)} s only`);
	}
}
say(Math.min(...secs) > 15 && Math.max(...secs) < 62, `36 levels of ${Math.min(...secs).toFixed()} to ${Math.max(...secs).toFixed()} s`);
const g = X.endless(5, X.SKY), per = [];
for (let e = g.next(); e.t < 250; e = g.next()) if (!X.THINGS[e.kind].friend) per[Math.floor(e.t / 25)] = (per[Math.floor(e.t / 25)] || 0) + 1;
say(per.at(-1) > per[0] * 2, `the free game gets fuller: ${per.join(' ')}`);
say(X.SKY.every((k) => X.opensAt(k) < X.LEVELS) && X.SKY.length === 18, '18 things to collect, all within reach');

const kinds = [...X.SKY, 'gold'], life = kinds.map((k) => [0, 10, 40, 75, 200].map((t) => Math.round(1000 * X.make({ kind: k, id: 0, t }, 1, X.duelPace(t)).life)));
const f = path.join(os.tmpdir(), `sky-${process.pid}.json`);
fs.writeFileSync(f, JSON.stringify({ life, pts: kinds.map((k) => (k === 'gold' ? X.GOLD : X.THINGS[k].pts)), wrong: X.WRONG, duel: X.DUEL * 1000, block: X.BLOCK * 1000 }));
const code = `
define('ABSPATH', '/'); function add_filter() {} function wp_rand($a, $b) { return random_int($a, $b); }
$GLOBALS['now'] = 1000000; function kmpr_st_now() { return $GLOBALS['now']; }
class WP_Error { public $c; function __construct($c, $m = '') { $this->c = $c; } } function is_wp_error($x) { return $x instanceof WP_Error; }
require $argv[1]; $j = json_decode(file_get_contents($argv[2]), true); $bad = 0;
$say = function ($c, $t) use (&$bad) { echo $c ? 'ok   ' : 'FAIL ', $t, "\\n"; $bad += $c ? 0 : 1; };
$d = 0; foreach ($j['life'] as $k => $l) foreach (array(0, 10, 40, 75, 200) as $i => $t) if (abs(kmpr_sky_life($k, $t * 1000) - $l[$i]) > 1) $d++;
$say(!$d && array_column(KMPR_SKY_KINDS, 0) === $j['pts'] && -KMPR_SKY_WRONG === $j['wrong'] && KMPR_SKY_MS === $j['duel'] && KMPR_SKY_BLOCK === $j['block'], 'points and lifetimes are the same in PHP and JS');
$odd = 0; $n = array(); foreach (array(0, 1) as $duo) for ($i = 0; $i < 200; $i++) { $l = kmpr_sky_part($duo * 40000, $duo ? 20000 : 75000, array(3, 0, 17), $duo); $n[$duo][] = count($l); $c = array(0, 0, 0); $last = 0; foreach ($l as $e) { $c[$e[2]]++; if ($e[0] < $last || !in_array($e[1], array(3, 0, 17, 18), true) || ($e[1] === 18) !== ($e[2] === 2)) $odd++; $last = $e[0]; } if ($c[0] !== $c[1]) $odd++; }
$say(!$odd, 'both get the same number of the same things, in order: ' . min($n[0]) . ' to ' . max($n[0]) . ' in a match, ' . min($n[1]) . ' to ' . max($n[1]) . ' in 20 s together');
$at = function ($s, $ms) { $GLOBALS['now'] = $s['at'] + $ms; };
$find = function ($s, $side) { foreach ($s['evs'] as $i => $e) if ($e[2] === $side && $s['got'][$i] === null) return $i; };
$s = kmpr_room_sky_init(array('sky' => 1 | 1 << 17)); $a = $find($s, 0); $b = $find($s, 1); $p = KMPR_SKY_KINDS[$s['evs'][$a][1]][0];
$at($s, -1000); $say($s['kinds'] === array(0, 17) && is_wp_error(kmpr_room_sky_move($s, 0, array('a' => 'hit', 'h' => array($a), 'k' => 1))) , 'nothing can be hit before it has come');
$at($s, $s['evs'][$a][0] + 900); $s = kmpr_room_sky_move($s, 0, array('a' => 'hit', 'h' => array($a, $a), 'k' => 2)); $say($s['pts'] === array($p, 0) && $s['n'] === array(1, 0), 'a hit counts once');
$say(is_wp_error(kmpr_room_sky_move($s, 0, array('a' => 'hit', 'h' => array($a), 'k' => 3))), 'the same thing again: nothing');
$at($s, $s['evs'][$b][0] + 900); $say(is_wp_error(kmpr_room_sky_move($s, 0, array('a' => 'hit', 'h' => array($b), 'k' => 4))), 'the thing of the other one cannot be taken');
$s = kmpr_room_sky_move($s, 0, array('a' => 'hit', 'w' => array($b), 'k' => 5)); $say($s['pts'][0] === max(0, $p - 60) && $s['bad'][0] === 1 && $s['got'][$b] === null, 'the wrong colour costs 60 and stays in the sky');
$say(is_wp_error(kmpr_room_sky_move($s, 0, array('a' => 'hit', 'w' => array($b), 'k' => 5))), 'a batch sent again costs nothing');
$s = kmpr_room_sky_move($s, 0, array('a' => 'hit', 'w' => array($b, $b), 'k' => 6)); $say($s['bad'][0] === 3, 'twice in one batch counts twice');
$e = $s['evs'][$b]; $at($s, $e[0] + kmpr_sky_life($e[1], $e[0]) + 2600); $say(is_wp_error(kmpr_room_sky_move($s, 1, array('a' => 'hit', 'h' => array($b), 'k' => 1))), 'too late is too late');
foreach (array(array(), array('a' => 'x'), array('a' => 'hit', 'h' => 'x', 'w' => array(array(1))), array('a' => 'hit', 'h' => array(-5, 99999))) as $m) if (!is_wp_error(@kmpr_room_sky_move($s, 0, $m))) $say(false, 'nonsense was taken: ' . json_encode($m));
$at($s, 75000 + 1000); $say(kmpr_room_sky_tick($s) === null, 'the last hits may still arrive'); $at($s, 75000 + 2100); $o = kmpr_room_sky_tick($s); $say($o['over'] && $o['series'] !== array(0, 0, 0) && kmpr_room_sky_tick($o) === null && is_wp_error(kmpr_room_sky_move($o, 0, array())), 'then it ends, once');
$l = kmpr_room_sky_left($s, 0); $say($l['winner'] === 1 && $l['forfeit'] === 0, 'who leaves has lost');
$r = kmpr_room_sky_init(array(), $l); $say($r['m'] === 2 && $r['series'] === $l['series'] && count($r['kinds']) === 18, 'a rematch keeps the count; without a choice the whole sky');
// together: nobody shoots / both shoot everything for three minutes
$s = kmpr_room_sky_init(array('duo' => 1)); for ($t = 0; $t < 90000 && !$s['over']; $t += 850) { $at($s, $t); $s = kmpr_room_sky_tick($s) ?: $s; } $say($s['over'] && $s['winner'] === 'draw' && $s['hearts'] === 0 && $t < 40000 && $s['series'] === array(0, 0, 0), 'together without a shot: over after ' . round($t / 1000) . ' s');
$s = kmpr_room_sky_init(array('duo' => 1)); $big = 0; for ($t = 0; $t < 180000; $t += 850) { $at($s, $t); foreach (array(0, 1) as $q) { $h = array(); foreach ($s['evs'] as $i => $e) if ($s['got'][$i] === null && $e[0] < $t - 800 && ($e[2] === $q || $e[2] === 2)) $h[] = $s['base'] + $i; if ($h) { $x = kmpr_room_sky_move($s, $q, array('a' => 'hit', 'h' => $h, 'k' => $t)); if (!is_wp_error($x)) $s = $x; } } $s = kmpr_room_sky_tick($s) ?: $s; $big = max($big, strlen(json_encode(kmpr_room_sky_view($s, 0)))); }
$say(!$s['over'] && $s['hearts'] === 6 && $s['base'] > 100 && $big < 7000, 'together without a miss: goes on, the state stays small (' . $big . ' bytes), ' . array_sum($s['pts']) . ' points in 3 minutes');
exit($bad ? 1 : 0);`;
try { console.log(execFileSync(process.env.PHP || 'php', ['-r', code, '--', T + 'inc/games-sky.php', f], { encoding: 'utf8' }).trim()); } catch (e) { console.log((e.stdout || '') + (e.stderr || '')); bad++; }
fs.unlinkSync(f);
console.log(bad ? `${bad} FAILED` : 'all fine');
process.exit(bad ? 1 : 0);
