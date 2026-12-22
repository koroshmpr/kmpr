<?php
/**
 * «دوئل فیلم» (engine `film-duel`) — question bank, deck route and online room handler.
 *
 * Online: 2 seats, 3 rounds × 5 questions, both seats answer the SAME questions at the same time, each at its own
 * pace. Everything that decides the match lives here: the option order is shuffled per match, every question has a
 * server issue time per seat (`at`), the answer time is measured against it, late answers are wrong, and the right
 * option leaves the server only after that seat has answered (or timed out).
 *
 * Phases: pick (chooser takes 1 of 3 topics) → play → sum (round summary) → pick … → over.
 * There is no cron: any move (also the no-op `tick`) first runs kmpr_fd_tick(), which applies every deadline that
 * has passed, so a sleeping client never blocks the other one.
 *
 * Questions: inc/data/film-duel.json.php (JSON after a guard line, so the answers are not public) — [id, difficulty, question, [RIGHT, wrong, wrong, wrong]].
 * State stores ids + an option order such as "2031" only; texts are added in kmpr_room_fd_view().
 *
 * Moves: {a:'pick',t} · {a:'ans',n,c} (n = round*10+index, c = 0-3 or -1 for «time is up») · {a:'half',n} · {a:'ready'} · {a:'tick'}
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_FD_ROUNDS  = 3;
const KMPR_FD_PER     = 5;
const KMPR_FD_MIX     = '11223';  // difficulty of the five questions of a round
const KMPR_FD_Q_MS    = 15000;    // time per question
const KMPR_FD_SLACK   = 1200;     // network slack for an answer
const KMPR_FD_GRACE   = 2200;     // after this the lazy tick closes the question
const KMPR_FD_REVEAL  = 1500;     // right/wrong reveal before the next question is issued
const KMPR_FD_INTRO   = 3000;     // topic card before the first question of a round
const KMPR_FD_PICK    = 12000;
const KMPR_FD_SUM     = 10000;

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['film-duel'] = array('init' => 'kmpr_room_fd_init', 'move' => 'kmpr_room_fd_move', 'view' => 'kmpr_room_fd_view', 'concurrent' => true);
    return $handlers;
});

/* =========================================================================
 * Bank
 * ====================================================================== */
/** array('topics' => array(slug => title), 'by' => array(id => row)) — parsed once per request. */
function kmpr_fd_bank()
{
    static $bank = null;
    if ($bank === null) {
        $raw  = json_decode((string) preg_replace('/^<\?php[^\n]*\n/', '', (string) @file_get_contents(__DIR__ . '/data/film-duel.json.php')), true);
        $bank = array('topics' => (array) ($raw['topics'] ?? array()), 'by' => array());
        foreach ((array) ($raw['q'] ?? array()) as $q) {
            $bank['by'][(int) $q[0]] = $q;
        }
    }
    return $bank;
}

/**
 * Pick questions of a topic. $mix = one digit (difficulty) per question, $seen = ids the player(s) met, oldest first.
 * Never-seen questions come first, then the ones seen longest ago.
 */
function kmpr_fd_pick($topic, $mix, $seen = array())
{
    $bank = kmpr_fd_bank();
    $no   = array_search($topic, array_keys($bank['topics']), true);
    if ($no === false) {
        return array();
    }
    $rank = array_flip(array_values(array_map('intval', $seen))); // later duplicates win
    $pool = array();
    foreach ($bank['by'] as $id => $q) {
        if (intdiv($id, 100) === $no + 1) {
            $pool[] = array($id, (int) $q[1], $rank[$id] ?? -1, random_int(0, 99999));
        }
    }
    usort($pool, fn($a, $b) => $a[2] <=> $b[2] ?: $a[3] <=> $b[3]);
    $out = array();
    foreach (str_split($mix) as $d) {
        $best = null;
        foreach ($pool as $k => $p) {
            if ($p[1] === (int) $d) {
                $best = $k;
                break;
            }
        }
        if ($best === null) {
            $best = array_key_first($pool);
        }
        if ($best === null) {
            break;
        }
        $out[] = $pool[$best][0];
        unset($pool[$best]);
    }
    return $out;
}

/** Random option order as a string: position → index in the bank row (0 = right). */
function kmpr_fd_perm()
{
    $p = array(0, 1, 2, 3);
    for ($i = 3; $i > 0; $i--) {
        $j = random_int(0, $i);
        list($p[$i], $p[$j]) = array($p[$j], $p[$i]);
    }
    return implode('', $p);
}

/** Question text + options in the match order. */
function kmpr_fd_text($ref)
{
    $q = kmpr_fd_bank()['by'][(int) $ref[0]] ?? array(0, 1, '—', array('—', '—', '—', '—'));
    return array('q' => $q[2], 'o' => array_map(fn($i) => $q[3][(int) $i], str_split($ref[1])));
}

/* =========================================================================
 * Deck for the bot and side-by-side modes (answers included, lightly encoded)
 * ====================================================================== */
add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/film-duel/deck', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            if (!kmpr_room_rate('fdeck', 300, 10 * MINUTE_IN_SECONDS)) {
                return kmpr_game_error('کمی آهسته‌تر! چند دقیقه دیگر دوباره امتحان کن.', 429, 'rate');
            }
            $topic = sanitize_key((string) $req->get_param('t'));
            $mix   = (string) $req->get_param('mix');
            if (!preg_match('/^[123]{1,10}$/', $mix) || !isset(kmpr_fd_bank()['topics'][$topic])) {
                return kmpr_game_error('درخواست نامعتبر.', 400, 'bad_request');
            }
            $seen = array_slice(array_filter(array_map('intval', explode(',', substr((string) $req->get_param('seen'), 0, 600)))), -60);
            $out  = array();
            foreach (kmpr_fd_pick($topic, $mix, $seen) as $id) {
                $perm  = kmpr_fd_perm();
                $t     = kmpr_fd_text(array($id, $perm));
                $out[] = array($id, $t['q'], $t['o'], (int) strpos($perm, '0') + $id * 7 + 3 + 4 * random_int(0, 200), (int) kmpr_fd_bank()['by'][$id][1]);
            }
            $res = rest_ensure_response(array('ok' => true, 't' => $topic, 'q' => $out));
            $res->header('Cache-Control', 'no-store');
            return $res;
        },
    ));
});

/* =========================================================================
 * Online room
 * ====================================================================== */
function kmpr_fd_now()
{
    return (int) round(microtime(true) * 1000);
}

/** Recently seen ids of a player (short-lived, ~600 bytes). */
function kmpr_fd_seen_key($pid)
{
    return 'kmpr_fds_' . substr(hash('sha256', (string) $pid), 0, 20);
}

function kmpr_room_fd_init($opts, $prev = null)
{
    $first = $prev ? 1 - (int) ($prev['first'] ?? 0) : 0;
    $s     = array(
        'm'      => (int) ($prev['m'] ?? 0) + 1, // match number in this room (rematch → +1)
        'first'  => $first,
        'round'  => 0,
        'used'   => array(),
        'hist'   => array(),
        'miss'   => array(0, 0),
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
    );
    return kmpr_fd_open_pick($s, kmpr_fd_now() + 2500); // room for the VS intro
}

function kmpr_fd_chooser($s)
{
    return ((int) $s['first'] + (int) $s['round']) % 2;
}

function kmpr_fd_open_pick($s, $now)
{
    $left = array_values(array_diff(array_keys(kmpr_fd_bank()['topics']), $s['used']));
    shuffle($left);
    $s['phase'] = 'pick';
    $s['offer'] = array_slice($left, 0, 3);
    $s['until'] = $now + KMPR_FD_PICK;
    unset($s['topic'], $s['qs'], $s['idx'], $s['at'], $s['ans'], $s['half'], $s['ready']);
    return $s;
}

function kmpr_fd_open_round($s, $topic, $now, $r)
{
    $keys = array();
    $seen = array();
    foreach ((array) ($r['players'] ?? array()) as $p) {
        $k        = kmpr_fd_seen_key($p['pid']);
        $keys[$k] = array_filter(array_map('intval', explode(',', (string) get_transient($k))));
        $seen     = array_merge($seen, $keys[$k]);
    }
    $ids = kmpr_fd_pick($topic, KMPR_FD_MIX, $seen);
    foreach ($keys as $k => $list) {
        set_transient($k, implode(',', array_slice(array_merge(array_diff($list, $ids), $ids), -150)), 7 * DAY_IN_SECONDS);
    }
    $s['phase']  = 'play';
    $s['topic']  = $topic;
    $s['used'][] = $topic;
    $s['qs']     = array_map(fn($id) => array($id, kmpr_fd_perm()), $ids);
    $s['idx']    = array(0, 0);
    $s['at']     = array($now + KMPR_FD_INTRO, $now + KMPR_FD_INTRO);
    $s['ans']    = array(array(), array());
    $s['half']   = array(null, null);
    unset($s['offer'], $s['until'], $s['ready']);
    return $s;
}

/** Store an answer [chosen position, ms, state] — state: 1 right, 0 wrong, 2 time is up / too late. */
function kmpr_fd_record($s, $seat, $c, $ms, $st, $now)
{
    $s['ans'][$seat][] = array($c, $ms, $st);
    $s['idx'][$seat]++;
    $s['at'][$seat]   = $now + KMPR_FD_REVEAL;
    $s['miss'][$seat] = $st === 2 ? (int) $s['miss'][$seat] + 1 : 0;
    return $s;
}

/** Both seats finished → close the round (and the match after the last one). */
function kmpr_fd_close_round($s, $now)
{
    if ($s['idx'][0] < KMPR_FD_PER || $s['idx'][1] < KMPR_FD_PER) {
        return $s;
    }
    $sum = function ($seat) use ($s) {
        return array(count(array_filter($s['ans'][$seat], fn($a) => $a[2] === 1)), array_sum(array_column($s['ans'][$seat], 1)));
    };
    $a           = $sum(0);
    $b           = $sum(1);
    $s['hist'][] = array('t' => $s['topic'], 'q' => $s['qs'], 'a' => $s['ans'], 's' => array($a[0], $b[0]), 'ms' => array($a[1], $b[1]));
    unset($s['topic'], $s['qs'], $s['idx'], $s['at'], $s['ans'], $s['half']);
    $s['phase'] = 'sum';
    $s['until'] = $now + KMPR_FD_SUM;
    $s['ready'] = array(0, 0);
    if (count($s['hist']) >= KMPR_FD_ROUNDS) {
        $t   = kmpr_fd_totals($s);
        $cmp = $t[0][0] <=> $t[1][0] ?: $t[1][1] <=> $t[0][1]; // more right answers, then less time
        $s['winner'] = $cmp === 0 ? 'draw' : ($cmp > 0 ? 0 : 1);
        $s['over']   = true;
        $s['series'][$cmp === 0 ? 2 : $s['winner']] = (int) ($s['series'][$cmp === 0 ? 2 : $s['winner']] ?? 0) + 1;
    }
    return $s;
}

/** [[right, ms], [right, ms]] over the closed rounds. */
function kmpr_fd_totals($s)
{
    $out = array(array(0, 0), array(0, 0));
    foreach ($s['hist'] as $h) {
        foreach (array(0, 1) as $x) {
            $out[$x][0] += $h['s'][$x];
            $out[$x][1] += $h['ms'][$x];
        }
    }
    return $out;
}

/** Apply every deadline that has passed. Returns array(state, changed). */
function kmpr_fd_tick($s, $now, $r)
{
    $changed = false;
    if ($s['phase'] === 'sum' && ($now >= $s['until'] || array_sum($s['ready']) === 2)) {
        $s['round']++;
        return array(kmpr_fd_open_pick($s, $now), true);
    }
    if ($s['phase'] === 'pick' && $now >= $s['until']) {
        return array(kmpr_fd_open_round($s, $s['offer'][array_rand($s['offer'])], $now, $r), true);
    }
    if ($s['phase'] === 'play') {
        foreach (array(0, 1) as $x) {
            if ($s['idx'][$x] < KMPR_FD_PER && $now > $s['at'][$x] + KMPR_FD_Q_MS + KMPR_FD_GRACE) {
                $s       = kmpr_fd_record($s, $x, -1, KMPR_FD_Q_MS, 2, $now);
                $changed = true;
            }
        }
        foreach (array(0, 1) as $x) {
            // the other seat is done and this one looks asleep → do not make the opponent wait a minute
            // (one missed question is enough when its device has not been heard from for 12 s)
            $need = !empty($r['seen' . $x]) && time() - (int) $r['seen' . $x] > 12 ? 1 : 2;
            while ($s['idx'][1 - $x] >= KMPR_FD_PER && $s['idx'][$x] < KMPR_FD_PER && $s['miss'][$x] >= $need) {
                $s       = kmpr_fd_record($s, $x, -1, KMPR_FD_Q_MS, 2, $now);
                $changed = true;
            }
        }
        if ($changed) {
            $s = kmpr_fd_close_round($s, $now);
        }
    }
    return array($s, $changed);
}

function kmpr_room_fd_move($s, $seat, $move, $r = array())
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    $now     = kmpr_fd_now();
    // answer time ends when the request arrived, not after a slow WordPress boot
    $arrived = isset($_SERVER['REQUEST_TIME_FLOAT']) ? (int) round((float) $_SERVER['REQUEST_TIME_FLOAT'] * 1000) : $now;
    $arrived = max($now - 5000, min($now, $arrived));
    list($s, $changed) = kmpr_fd_tick($s, $arrived, $r);
    if (!empty($s['over'])) {
        return $s;
    }
    $a  = (string) ($move['a'] ?? '');
    $ok = false;
    if ($a === 'pick' && $s['phase'] === 'pick' && kmpr_fd_chooser($s) === $seat && in_array($move['t'] ?? '', $s['offer'], true)) {
        $s  = kmpr_fd_open_round($s, $move['t'], $now, $r);
        $ok = true;
    } elseif ($a === 'ready' && $s['phase'] === 'sum' && !$s['ready'][$seat]) {
        $s['ready'][$seat] = 1;
        list($s)           = kmpr_fd_tick($s, $now, $r);
        $ok                = true;
    } elseif (($a === 'ans' || $a === 'half') && $s['phase'] === 'play') {
        $i   = (int) $s['idx'][$seat];
        $el  = $arrived - (int) $s['at'][$seat];
        // the index makes a repeated request harmless; an answer before the issue time is not possible in the UI
        if ($i < KMPR_FD_PER && (int) ($move['n'] ?? -1) === $s['round'] * 10 + $i && $el >= -300) {
            $perm = $s['qs'][$i][1];
            if ($a === 'half') {
                if ($s['half'][$seat] === null && $el < KMPR_FD_Q_MS) {
                    $wrong = array_values(array_diff(array(0, 1, 2, 3), array((int) strpos($perm, '0'))));
                    unset($wrong[random_int(0, 2)]);
                    $s['half'][$seat] = array_merge(array($i), array_values($wrong));
                    $ok               = true;
                }
            } else {
                $c = (int) ($move['c'] ?? -1);
                $c = $c >= 0 && $c <= 3 ? $c : -1;
                if ($c < 0 || $el > KMPR_FD_Q_MS + KMPR_FD_SLACK) {
                    $s = kmpr_fd_record($s, $seat, $c, KMPR_FD_Q_MS, 2, $now);
                } else {
                    $s = kmpr_fd_record($s, $seat, $c, max(0, min(KMPR_FD_Q_MS, $el)), $perm[$c] === '0' ? 1 : 0, $now);
                }
                list($s) = kmpr_fd_tick($s, $now, $r); // releases a sleeping opponent as soon as this seat is done
                if ($s['phase'] === 'play') {
                    $s = kmpr_fd_close_round($s, $now);
                }
                $ok = true;
            }
        }
    }
    // «stale» = nothing to do: no version bump, the client just polls the current state.
    return $ok || $changed ? $s : new WP_Error('stale', '');
}

/** A closed round with texts and right positions (safe: both seats have answered everything in it). */
function kmpr_fd_round_detail($h)
{
    $h['q'] = array_map(function ($ref) {
        return array('id' => (int) $ref[0], 'r' => (int) strpos($ref[1], '0')) + kmpr_fd_text($ref);
    }, $h['q']);
    return $h;
}

/** What one seat may know. */
function kmpr_room_fd_view($s, $seat)
{
    $now = kmpr_fd_now();
    $out = array(
        'm'       => $s['m'],
        'now'     => $now,
        'phase'   => $s['phase'],
        'round'   => $s['round'],
        'chooser' => kmpr_fd_chooser($s),
        'series'  => $s['series'],
        'winner'  => $s['winner'],
        'over'    => $s['over'],
        'forfeit' => $s['forfeit'] ?? null,
        'total'   => kmpr_fd_totals($s),
        'due'     => (int) ($s['until'] ?? 0),
    );
    $last = count($s['hist']) - 1;
    foreach ($s['hist'] as $k => $h) {
        $out['hist'][] = $s['over'] || ($s['phase'] === 'sum' && $k === $last) ? kmpr_fd_round_detail($h) : array('t' => $h['t'], 's' => $h['s'], 'ms' => $h['ms']);
    }
    if ($s['phase'] === 'pick') {
        $out['offer'] = $s['offer'];
    } elseif ($s['phase'] === 'sum') {
        $out['ready'] = $s['ready'];
    } elseif ($s['phase'] === 'play') {
        $i   = (int) $s['idx'][$seat];
        $due = array();
        foreach (array(0, 1) as $x) {
            if ($s['idx'][$x] < KMPR_FD_PER) {
                $due[] = $s['at'][$x] + KMPR_FD_Q_MS + KMPR_FD_GRACE;
            }
        }
        $out['due']   = $due ? min($due) : 0;
        $out['topic'] = $s['topic'];
        $out['opp']   = (int) $s['idx'][1 - $seat]; // how many the opponent answered — never whether right
        $me           = array('n' => $i, 'at' => (int) $s['at'][$seat], 'half' => $s['half'][$seat], 'res' => array());
        foreach ($s['ans'][$seat] as $k => $an) { // only questions this seat has answered
            $me['res'][] = array('c' => $an[0], 'ms' => $an[1], 's' => $an[2], 'r' => (int) strpos($s['qs'][$k][1], '0'));
        }
        if ($i < KMPR_FD_PER && empty($s['over'])) {
            $me['q'] = kmpr_fd_text($s['qs'][$i]) + array('id' => (int) $s['qs'][$i][0]);
        }
        $out['me'] = $me;
    }
    return $out;
}
