<?php
/**
 * «خال آخر»: the PHP rules and the table without a browser. Run by khal-akhar.test.js --rules (inside WordPress).
 * CH_DUMP=file writes whole matches (pack, every guess, the state after it) for rules.js to play again.
 */
$fail = 0;
$ok   = function ($c, $t, $x = '') use (&$fail) {
    $fail += $c ? 0 : 1;
    echo $c ? 'PASS ' : 'FAIL ', $t, $x !== '' ? " — $x" : '', "\n";
};
$c = fn($suit, $rank) => $suit * 13 + $rank - 2; // rank 2–14
$v = 'kmpr_chd_verdict';

/* single guesses */
$ok($v(0, 0, array(), $c(1, 5)) === 1 && $v(0, 0, array(), $c(3, 14)) === 1 && $v(0, 0, array(), $c(0, 5)) === 0 && $v(0, 1, array(), $c(2, 5)) === 1, 'colour: hearts and diamonds are red');
$ok($v(1, 1, array($c(0, 13)), $c(1, 14)) === 1 && $v(1, 0, array($c(0, 2)), $c(1, 14)) === 0 && $v(1, 0, array($c(0, 14)), $c(1, 13)) === 1, 'the ace is the highest');
$ok($v(1, 0, array($c(0, 7)), $c(1, 7)) === 2 && $v(1, 1, array($c(0, 7)), $c(1, 7)) === 2, 'equal in stage two: neither right nor wrong');
$h = array($c(0, 4), $c(1, 7));
$ok($v(2, 0, $h, $c(2, 5)) === 1 && $v(2, 1, $h, $c(2, 8)) === 1 && $v(2, 0, $h, $c(2, 8)) === 0 && $v(2, 1, $h, $c(2, 5)) === 0 && $v(2, 1, $h, $c(2, 3)) === 1, 'four and seven: five is inside, eight and three are outside');
$ok($v(2, 0, array_reverse($h), $c(2, 5)) === 1 && $v(2, 1, array_reverse($h), $c(2, 3)) === 1, 'the order of the two cards does not matter');
$ok($v(2, 0, $h, $c(2, 4)) === 2 && $v(2, 1, $h, $c(2, 7)) === 2, 'equal to a border: neither right nor wrong');
$ok($v(3, 2, $h, $c(2, 7)) === 1 && $v(3, 0, $h, $c(2, 7)) === 0, 'the suit');

/* whole matches */
$dump  = array();
$count = array('turns' => 0, 'eq' => 0, 'full' => 0, 'shuffles' => 0, 'shared' => 0, 'min' => 99);
$bad   = array('turns' => 0, 'goal' => 0, 'pack' => 0, 'hand' => 0, 'win' => 0, 'log' => 0);
for ($i = 0; $i < 900; $i++) {
    $np  = 1 + $i % 4;
    $aim = intdiv($i, 4) % 3;
    $val = $aim === 0 ? array(1, 2, 3, 5)[$i % 5 % 4] : ($aim === 1 ? 3 : 0);
    $s   = kmpr_chd_new(array_slice(array(2, 0, 3, 1), 0, $np), $aim, $val);
    $end = random_int(3, 90); // events after which the time is up, or the host ends it
    $rec = array('seats' => $s['seats'], 'aim' => $aim, 'val' => $val, 'packs' => array(implode(',', $s['deck'])), 'steps' => array());
    $all = array($s['deck']);
    $out = array();
    while (!$s['over']) {
        $late = $s['n'] >= $end;
        if ($aim === 2 && $late && $s['tn'][$s['seats'][0]] && !$s['stop']) {
            $s                 = kmpr_chd_stop($s);
            $rec['steps'][]    = array('stop');
            if ($s['over']) {
                break;
            }
        }
        $b = $s;
        $g = random_int(0, 3) ? kmpr_chd_sensible($s) : random_int(0, $s['st'] === 3 ? 3 : 1);
        $s = kmpr_chd_guess($s, $g, 0, $late);
        $e = end($s['log']);
        $out[] = $e[3];
        $bad['pack'] += $e[3] !== end($b['deck']) ? 1 : 0;
        $bad['log']  += $e !== array($b['turn'], $b['st'], $g, $e[3], $e[4], 0) || $s['n'] !== $b['n'] + 1 ? 1 : 0;
        $count['eq'] += $e[4] === 2 ? 1 : 0;
        $ended = $e[4] === 0 || ($e[4] === 1 && $b['st'] === 3);
        $count['turns'] += $ended ? 1 : 0;
        $count['full']  += $e[4] === 1 && $b['st'] === 3 ? 1 : 0;
        $bad['hand']    += $ended ? ($s['hand'] || $s['side'] || $s['st'] ? 1 : 0) : ($e[4] === 2 ? count($s['side']) - count($b['side']) !== 1 : count($s['hand']) !== $s['st']) ;
        if ($s['sh'] === $s['n']) {
            $count['shuffles']++;
            $count['min']    = min($count['min'], count($b['deck']) - 1);
            $rec['packs'][]  = implode(',', $s['deck']);
            $all[]           = $s['deck'];
            $bad['pack']    += count(array_unique($out)) !== count($out) || count($out) + count($b['deck']) - 1 !== 52 ? 1 : 0;
            $out             = array();
            sort($all[count($all) - 1]);
            $bad['pack']    += $all[count($all) - 1] !== range(0, 51) ? 1 : 0;
        }
        $rec['steps'][] = array($g, $late ? 1 : 0, wp_json_encode(array($e, $s['turn'], $s['st'], $s['hand'], $s['side'], $s['pts'], $s['hit'], $s['tn'], $s['n'], $s['sh'], $s['over'], $s['win'])));
        if ($s['over'] && ($aim === 1 ? !$late : $aim === 0 && max($s['pts']) < $val)) {
            $bad['goal']++;
        }
    }
    $tn = array_map(fn($x) => $s['tn'][$x], $s['seats']);
    $bad['turns'] += count(array_unique($tn)) !== 1 ? 1 : 0;
    $rank = array_map(fn($x) => $s['pts'][$x] * 1000 + $s['hit'][$x], array_combine($s['seats'], $s['seats']));
    $want = array_keys($rank, max($rank), true);
    sort($want);
    $bad['win'] += $want !== $s['win'] ? 1 : 0;
    $count['shared'] += count($s['win']) > 1 ? 1 : 0;
    if (getenv('CH_DUMP')) {
        $dump[] = wp_json_encode($rec + array('end' => array('win' => $s['win'], 'over' => $s['over'])));
    }
}
$ok(!$bad['turns'], 'everybody had the same number of turns in 900 matches');
$ok(!$bad['goal'], 'a match ends when its aim is reached, never before');
$ok(!$bad['pack'], 'every card comes from the end of one pack of 52, none twice before a shuffle', "{$count['shuffles']} shuffles, at least {$count['min']} cards were left");
$ok(!$bad['hand'] && !$bad['log'], 'cards of the turn and the story fit the guesses');
$ok(!$bad['win'], 'most points, then most right guesses, else shared', "{$count['shared']} shared");
$ok($count['turns'] > 4000 && $count['eq'] > 200 && $count['full'] > 100, 'enough was played', "{$count['turns']} turns, {$count['eq']} equal cards, {$count['full']} full turns");

/* the longest turn there can be: all equal cards first */
$s         = kmpr_chd_new(array(0, 1), 2, 0);
$s['deck'] = array_merge(range(39, 50), array($c(0, 8), $c(3, 5), $c(2, 5), $c(1, 5), $c(0, 5)));
foreach (array(1, 1, 1, 1, 1) as $g) {
    $s = kmpr_chd_guess($s, $g, 0, false);
}
$ok(count($s['side']) === 3 && $s['st'] === 2, 'three equal cards in stage two are laid aside, the turn goes on', json_encode(array($s['st'], $s['hand'], $s['side'])));

/* a sensible player never needs the pack */
$s = kmpr_chd_new(array(0, 1), 0, 2);
$s['deck'] = null;
$s['st']   = 1;
$s['hand'] = array($c(0, 3));
$x = kmpr_chd_sensible($s);
$s['hand'] = array($c(0, 13));
$ok($x === 1 && kmpr_chd_sensible($s) === 0, 'the guess for a silent player comes from the open cards only');

if (getenv('CH_DUMP')) {
    file_put_contents(getenv('CH_DUMP'), '[' . implode(',', $dump) . ']');
}
echo $fail ? "\n$fail FAILED\n" : "\nall passed\n";
