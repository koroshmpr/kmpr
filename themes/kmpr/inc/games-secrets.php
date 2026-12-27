<?php
/**
 * Secret games of the hub (javascript/games/lib/secrets.js): who found one, who played it and how far.
 *  - Browser: POST kmpr/v1/games/secret {id, ev: open | play | end, player_id, nickname, stage?, score?}. Best effort: the game
 *    never waits for it. Scores are for the owner's eyes only (no public table), so they are capped, not signed.
 *  - One row per player and game in {prefix}kmpr_game_secrets.
 *  - Owner: GET kmpr/v1/panel/secrets (all games), /panel/secrets/{id}?offset= (players of one) and /panel/secrets/people?offset=
 *    (one line per player: which ones are open and how far) → /panel/games/; also on the player's own sheet and as a filter there.
 * A new secret game: one more line in kmpr_secret_games() and in LIST of secrets.js.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SECRETS_DB = '1';

/** In the order they are found (LIST of secrets.js). id => title, the names of its stages in order, highest score that is believed. */
function kmpr_secret_games()
{
    return array(
        'guard' => array('title' => 'بادیگارد بیبو', 'stages' => array('مرحله ۱', 'مرحله ۲', 'مرحله ۳', 'مرحله ۴', 'مرحله ۵', 'بی‌پایان'), 'max' => 20000),
        'dream' => array('title' => 'خواب بیبو', 'stages' => array('خواب ۱', 'خواب ۲', 'خواب ۳', 'خواب ۴', 'خواب ۵', 'خواب ۶', 'خواب ۷', 'خواب ۸', 'خواب ۹', 'خواب ۱۰', 'خواب ۱۱', 'خواب ۱۲'), 'max' => 36),
        'origin' => array('title' => 'شبی که سیب فرار کرد', 'stages' => array('نجاتش داد', 'تا آخر دید'), 'max' => 0),
        'versus' => array('title' => 'بیبو علیه تو', 'stages' => array('دست ۱', 'دست ۲', 'دست ۳', 'دست ۴', 'دست ۵', 'بی‌پایان'), 'max' => 5000),
        'maestro' => array('title' => 'استاد بیبو', 'stages' => array('درس ۱', 'درس ۲', 'درس ۳', 'درس ۴', 'درس ۵', 'درس ۶', 'درس ۷', 'درس ۸', 'آهنگ روز'), 'max' => 24),
        'dance' => array('title' => 'هم‌پای بیبو', 'stages' => array('تمرین ۱', 'تمرین ۲', 'تمرین ۳', 'تمرین ۴', 'تمرین ۵', 'تمرین ۶', 'تمرین ۷'), 'max' => 21),
    );
}

function kmpr_secrets_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_game_secrets';
}

add_action('init', function () {
    if (get_option('kmpr_secrets_db') === KMPR_SECRETS_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_secrets_table() . " (
  game varchar(16) NOT NULL,
  player_id char(36) NOT NULL,
  nickname varchar(40) NOT NULL DEFAULT '',
  plays int(10) unsigned NOT NULL DEFAULT 0,
  stage tinyint(3) unsigned NOT NULL DEFAULT 0,
  best int(10) unsigned NOT NULL DEFAULT 0,
  opened datetime NOT NULL,
  seen datetime NOT NULL,
  PRIMARY KEY  (game,player_id),
  KEY seen (game,seen)
) " . $wpdb->get_charset_collate() . ';');
    update_option('kmpr_secrets_db', KMPR_SECRETS_DB, true);
});

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/secret', array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'kmpr_secrets_rest'));
    $can = fn() => kmpr_panel_can() ? true : kmpr_panel_err('دسترسی ندارید.', rest_authorization_required_code(), 'rest_forbidden');
    register_rest_route('kmpr/v1', '/panel/secrets', array('methods' => 'GET', 'permission_callback' => $can, 'callback' => 'kmpr_secrets_panel'));
    register_rest_route('kmpr/v1', '/panel/secrets/people', array('methods' => 'GET', 'permission_callback' => $can, 'callback' => 'kmpr_secrets_panel_people')); // before {id}
    register_rest_route('kmpr/v1', '/panel/secrets/(?P<id>[a-z0-9_-]+)', array('methods' => 'GET', 'permission_callback' => $can, 'callback' => 'kmpr_secrets_panel_players'));
});

function kmpr_secrets_rest(WP_REST_Request $req)
{
    $id  = (string) $req->get_param('id');
    $ev  = (string) $req->get_param('ev');
    $pid = strtolower((string) $req->get_param('player_id'));
    $g   = kmpr_secret_games()[$id] ?? null;
    if (!$g || !in_array($ev, array('open', 'play', 'end'), true) || !kmpr_game_valid_player($pid)) {
        return kmpr_game_error('درخواست معتبر نیست.', 400, 'bad');
    }
    if (preg_match('/bot|crawl|spider/i', (string) ($_SERVER['HTTP_USER_AGENT'] ?? ''))) {
        return array('ok' => true);
    }
    global $wpdb;
    $t   = kmpr_secrets_table();
    $ip  = substr(kmpr_game_ip_hash(), 0, 20);
    $k   = 'kmpr_gsct_' . $ip;
    $n   = (int) get_transient($k);
    $new = !$wpdb->get_var($wpdb->prepare("SELECT 1 FROM {$t} WHERE game = %s AND player_id = %s", $id, $pid)); // phpcs:ignore
    // Phones on one network share an address: many events are fine, many new players in ten minutes are not.
    $n += $new ? 6 : 1;
    if ($n > 240) {
        return kmpr_game_error('کمی آهسته‌تر!', 429, 'rate');
    }
    set_transient($k, $n, 10 * MINUTE_IN_SECONDS);

    $nick  = mb_substr(trim(sanitize_text_field(wp_strip_all_tags((string) $req->get_param('nickname')))), 0, 24);
    $stage = $ev === 'end' ? max(0, min(count($g['stages']), (int) $req->get_param('stage'))) : 0;
    $score = $ev === 'end' ? max(0, min($g['max'], (int) $req->get_param('score'))) : 0;
    $now   = gmdate('Y-m-d H:i:s');
    $ok    = $wpdb->query($wpdb->prepare( // phpcs:ignore
        "INSERT INTO {$t} (game, player_id, nickname, plays, stage, best, opened, seen) VALUES (%s, %s, %s, %d, %d, %d, %s, %s)
        ON DUPLICATE KEY UPDATE nickname = IF(VALUES(nickname) <> '', VALUES(nickname), nickname), plays = plays + VALUES(plays), stage = GREATEST(stage, VALUES(stage)), best = GREATEST(best, VALUES(best)), seen = VALUES(seen)",
        $id, $pid, $nick, $ev === 'play' ? 1 : 0, $stage, $score, $now, $now
    ));
    return $ok === false ? kmpr_game_error('ثبت نشد.', 500, 'save') : array('ok' => true);
}

/* =========================================================================
 * Panel
 * ====================================================================== */

/** Numbers of every secret game; `stages` = how many players finished each stage (or went further). */
function kmpr_secrets_panel()
{
    global $wpdb;
    $t   = kmpr_secrets_table();
    $out = array();
    foreach (kmpr_secret_games() as $id => $g) {
        $r     = (array) $wpdb->get_row($wpdb->prepare("SELECT COUNT(*) opened, SUM(plays > 0) played, SUM(plays) plays, MAX(best) best, SUM(opened >= %s) week FROM {$t} WHERE game = %s", gmdate('Y-m-d H:i:s', time() - WEEK_IN_SECONDS), $id), ARRAY_A); // phpcs:ignore
        $by    = $wpdb->get_results($wpdb->prepare("SELECT stage, COUNT(*) n FROM {$t} WHERE game = %s GROUP BY stage", $id), OBJECT_K); // phpcs:ignore
        $bars  = array();
        foreach ($g['stages'] as $i => $label) {
            $n = 0;
            foreach ((array) $by as $s => $row) {
                $n += (int) $s > $i ? (int) $row->n : 0;
            }
            $bars[] = array('label' => $label, 'n' => $n);
        }
        $out[] = array('id' => $id, 'title' => $g['title'], 'opened' => (int) ($r['opened'] ?? 0), 'played' => (int) ($r['played'] ?? 0), 'plays' => (int) ($r['plays'] ?? 0), 'best' => (int) ($r['best'] ?? 0), 'week' => (int) ($r['week'] ?? 0), 'stages' => $bars);
    }
    return array('items' => $out, 'people' => (int) $wpdb->get_var("SELECT COUNT(DISTINCT player_id) FROM {$t}")); // phpcs:ignore
}

function kmpr_secrets_panel_players(WP_REST_Request $req)
{
    global $wpdb;
    $id = (string) $req['id'];
    $g  = kmpr_secret_games()[$id] ?? null;
    if (!$g) {
        return kmpr_panel_err('بازی پیدا نشد.', 404);
    }
    $per    = 30;
    $offset = max(0, (int) $req->get_param('offset'));
    $t      = kmpr_secrets_table();
    $p      = kmpr_games_players_table();
    // The name on the profile is newer than the one sent with the event.
    $rows   = (array) $wpdb->get_results($wpdb->prepare("SELECT s.*, p.nickname pn, p.player_id known FROM {$t} s LEFT JOIN {$p} p ON p.player_id = s.player_id WHERE s.game = %s ORDER BY s.seen DESC, s.player_id LIMIT %d OFFSET %d", $id, $per + 1, $offset), ARRAY_A); // phpcs:ignore
    $items  = array();
    foreach (array_slice($rows, 0, $per) as $r) {
        $items[] = array(
            'pid'    => $r['known'] ? $r['player_id'] : '',
            'name'   => ($r['pn'] ?: $r['nickname']) ?: 'مهمان',
            'plays'  => (int) $r['plays'],
            'stage'  => (int) $r['stage'] ? $g['stages'][min((int) $r['stage'], count($g['stages'])) - 1] : '',
            'best'   => (int) $r['best'],
            'opened' => kmpr_panel_when(kmpr_panel_ts($r['opened'])),
            'seen'   => kmpr_panel_when(kmpr_panel_ts($r['seen'])),
        );
    }
    return array('items' => $items, 'next' => count($rows) > $per ? $offset + $per : null);
}

/**
 * What these players opened: pid => rows in the order of the story. `at` = the furthest one, the answer to «تا کدامش».
 *
 * @param string[] $pids
 */
function kmpr_secrets_of($pids)
{
    global $wpdb;
    $pids = array_values(array_unique(array_map('strval', (array) $pids)));
    if (!$pids || get_option('kmpr_secrets_db') !== KMPR_SECRETS_DB) {
        return array();
    }
    $in  = implode(',', array_fill(0, count($pids), '%s'));
    $by  = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . kmpr_secrets_table() . " WHERE player_id IN ({$in})", $pids), ARRAY_A) as $r) { // phpcs:ignore
        $by[$r['player_id']][$r['game']] = $r;
    }
    $out = array();
    foreach ($by as $pid => $rows) {
        $list = array();
        $at   = '';
        $seen = 0;
        foreach (kmpr_secret_games() as $id => $g) {
            $r     = $rows[$id] ?? null;
            $stage = $r && (int) $r['stage'] ? $g['stages'][min((int) $r['stage'], count($g['stages'])) - 1] : '';
            if ($r) {
                $at   = $g['title'] . ($stage !== '' ? '، ' . $stage : '');
                $seen = max($seen, kmpr_panel_ts($r['seen']));
            }
            $list[] = array(
                'id'     => $id,
                'title'  => $g['title'],
                'on'     => (bool) $r,
                'stage'  => $stage,
                'plays'  => $r ? (int) $r['plays'] : 0,
                'best'   => $r ? (int) $r['best'] : 0,
                'opened' => $r ? kmpr_panel_when(kmpr_panel_ts($r['opened'])) : null,
            );
        }
        $out[$pid] = array('n' => count($rows), 'of' => count($list), 'at' => $at, 'seen' => kmpr_panel_when($seen), 'list' => $list);
    }
    return $out;
}

/** One line per player, who found the most comes first. */
function kmpr_secrets_panel_people(WP_REST_Request $req)
{
    global $wpdb;
    $per    = 30;
    $offset = max(0, (int) $req->get_param('offset'));
    $t      = kmpr_secrets_table();
    $p      = kmpr_games_players_table();
    $rows   = (array) $wpdb->get_results($wpdb->prepare("SELECT s.player_id pid, COUNT(*) n, MAX(s.seen) seen, MAX(s.nickname) nick, MAX(p.nickname) pn, MAX(p.player_id) known FROM {$t} s LEFT JOIN {$p} p ON p.player_id = s.player_id GROUP BY s.player_id ORDER BY n DESC, seen DESC, s.player_id LIMIT %d OFFSET %d", $per + 1, $offset), ARRAY_A); // phpcs:ignore
    $page   = array_slice($rows, 0, $per);
    $of     = kmpr_secrets_of(array_column($page, 'pid'));
    $items  = array();
    foreach ($page as $r) {
        $items[] = array('pid' => $r['known'] ? $r['pid'] : '', 'name' => ($r['pn'] ?: $r['nick']) ?: 'مهمان') + ($of[$r['pid']] ?? array());
    }
    $out = array('items' => $items, 'next' => count($rows) > $per ? $offset + $per : null);
    if (!$offset) {
        $out['total'] = (int) $wpdb->get_var("SELECT COUNT(DISTINCT player_id) FROM {$t}"); // phpcs:ignore
    }
    return $out;
}

/* =========================================================================
 * Players that are joined or deleted elsewhere
 * ====================================================================== */

add_action('kmpr_player_moved', function ($old, $new) {
    global $wpdb;
    if (get_option('kmpr_secrets_db') !== KMPR_SECRETS_DB) {
        return;
    }
    $t = kmpr_secrets_table();
    $wpdb->query($wpdb->prepare( // phpcs:ignore
        "INSERT INTO {$t} (game, player_id, nickname, plays, stage, best, opened, seen) SELECT o.game, %s, o.nickname, o.plays, o.stage, o.best, o.opened, o.seen FROM {$t} o WHERE o.player_id = %s
        ON DUPLICATE KEY UPDATE plays = {$t}.plays + VALUES(plays), stage = GREATEST({$t}.stage, VALUES(stage)), best = GREATEST({$t}.best, VALUES(best)), opened = LEAST({$t}.opened, VALUES(opened)), seen = GREATEST({$t}.seen, VALUES(seen))",
        $new, $old
    ));
    $wpdb->delete($t, array('player_id' => $old));
}, 10, 2);

add_action('kmpr_players_deleted', function ($ids) {
    global $wpdb;
    if (!$ids || get_option('kmpr_secrets_db') !== KMPR_SECRETS_DB) {
        return;
    }
    $in = implode(',', array_fill(0, count($ids), '%s'));
    $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_secrets_table() . " WHERE player_id IN ({$in})", $ids)); // phpcs:ignore
});
