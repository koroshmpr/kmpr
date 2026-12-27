<?php
/**
 * Answers to players, and the desk key for the assistant on the owner's computer.
 *
 * - A message keeps the public id of its player (`_gfb_pub`, never the secret device id). An answer (`_gfb_reply`,
 *   `_gfb_reply_t`) is written in /panel/feedback/ or through the desk; the option `kmpr_gfb_out` {pub: [ids]} says for whom
 *   something waits, so the heartbeat (inc/games-lobby.php) costs no query for everybody else.
 * - The player sees a toast in the game center, not during a game, until it is read: POST kmpr/v1/games/feedback/read {player_id, id}.
 *   JS: javascript/games/lib/feedback.js. Messages from before 2026-12-27 have no player: only «راه ارتباط» is left.
 * - Desk: kmpr/v1/desk/feedback* with the header `X-KMPR-Desk`. One key, made and withdrawn in «بازی‌ها › بازخوردها › اعلان‌ها»,
 *   stored as a hash. It can list messages and ratings, set status and note, and answer. Nothing else. Client: tools/feedback/fb.py.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_GFB_REPLY_KEEP = 90; // days an unread answer waits

function kmpr_gfb_pub($player_id)
{
    $pid = strtolower((string) $player_id);
    return preg_match('/^[0-9a-f-]{36}$/', $pid) ? substr(hash('sha256', $pid), 0, 10) : '';
}

function kmpr_gfb_out()
{
    $o = get_option('kmpr_gfb_out', array());
    return is_array($o) ? $o : array();
}

/** Put $id on the list of $pub or take it off. */
function kmpr_gfb_out_set($pub, $id, $waits)
{
    $o   = kmpr_gfb_out();
    $ids = array_values(array_diff((array) ($o[$pub] ?? array()), array((int) $id)));
    if ($waits) {
        $ids[] = (int) $id;
    }
    if ($ids) {
        $o[$pub] = array_slice($ids, -10);
    } else {
        unset($o[$pub]);
    }
    update_option('kmpr_gfb_out', $o, true);
}

/** '' = done, else what is wrong. An empty text takes an answer back. */
function kmpr_gfb_reply($id, $text)
{
    $pub  = (string) get_post_meta($id, '_gfb_pub', true);
    $text = mb_substr(trim(sanitize_textarea_field((string) $text)), 0, 1200);
    if ($pub === '') {
        return 'فرستنده‌ی این پیام شناخته نیست؛ فقط از «راه ارتباط» می‌شود جواب داد.';
    }
    if ($text === '') {
        array_map(fn($k) => delete_post_meta($id, $k), array('_gfb_reply', '_gfb_reply_t', '_gfb_reply_seen'));
    } elseif (mb_strlen($text) < 2) {
        return 'جواب را بنویس.';
    } else {
        update_post_meta($id, '_gfb_reply', wp_slash($text));
        update_post_meta($id, '_gfb_reply_t', time());
        delete_post_meta($id, '_gfb_reply_seen');
    }
    kmpr_gfb_out_set($pub, $id, $text !== '');
    return '';
}

/** Unread answers of one player, for the heartbeat. */
function kmpr_gfb_replies_for($pub)
{
    $out = array();
    foreach ($pub === '' ? array() : (array) (kmpr_gfb_out()[$pub] ?? array()) as $id) {
        $it = get_post_status($id) === 'private' ? kmpr_gfb_item($id) : null;
        if (!$it || !$it['reply'] || $it['reply']['t'] < time() - KMPR_GFB_REPLY_KEEP * DAY_IN_SECONDS) {
            kmpr_gfb_out_set($pub, $id, false);
            continue;
        }
        $out[] = array('id' => $it['id'], 'about' => html_entity_decode($it['kind'] === 'game' ? $it['want'] : ($it['game']['title'] ?? 'گیم‌سنتر'), ENT_QUOTES, 'UTF-8'), 'text' => $it['text'], 'reply' => $it['reply']['text']);
    }
    return $out;
}

// A device joins an account: its messages and answers move along.
add_action('kmpr_player_moved', function ($old, $new) {
    global $wpdb;
    $a = kmpr_gfb_pub($old);
    $b = kmpr_gfb_pub($new);
    if ($a === '' || $b === '' || $a === $b) {
        return;
    }
    $ids = $wpdb->get_col($wpdb->prepare("SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_gfb_pub' AND meta_value = %s", $a));
    foreach ($ids as $id) {
        update_post_meta((int) $id, '_gfb_pub', $b);
    }
    foreach ((array) (kmpr_gfb_out()[$a] ?? array()) as $id) {
        kmpr_gfb_out_set($b, $id, true);
        kmpr_gfb_out_set($a, $id, false);
    }
}, 10, 2);

/* ---------- desk ---------- */

/** A new key; only its hash stays here. */
function kmpr_gfb_desk_new()
{
    $key = 'kfb_' . rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    update_option('kmpr_gfb_desk', array('h' => hash('sha256', $key), 'made' => time(), 'used' => 0), false);
    return $key;
}

function kmpr_gfb_desk_can(WP_REST_Request $req)
{
    $ip  = 'kmpr_gfbd_' . substr(kmpr_game_ip_hash(), 0, 20);
    $bad = (int) get_transient($ip);
    if ($bad >= 10) {
        return new WP_Error('rate', 'Too many wrong keys. Try again in an hour.', array('status' => 429));
    }
    $o = (array) get_option('kmpr_gfb_desk', array());
    if (empty($o['h']) || !hash_equals((string) $o['h'], hash('sha256', (string) $req->get_header('X-KMPR-Desk')))) {
        set_transient($ip, $bad + 1, HOUR_IN_SECONDS);
        return new WP_Error('key', 'Wrong or withdrawn key.', array('status' => 401));
    }
    if (time() - (int) $o['used'] > HOUR_IN_SECONDS) {
        update_option('kmpr_gfb_desk', array('used' => time()) + $o, false);
    }
    return true;
}

add_action('rest_api_init', function () {
    $r = function ($path, $method, $cb) {
        register_rest_route('kmpr/v1', '/desk/feedback' . $path, array(
            'methods'             => $method,
            'permission_callback' => 'kmpr_gfb_desk_can',
            'callback'            => function (WP_REST_Request $req) use ($cb) {
                $res = rest_ensure_response($cb($req));
                if (!is_wp_error($res)) {
                    $res->header('Cache-Control', 'no-store');
                }
                return $res;
            },
        ));
    };
    $r('', 'GET', fn($req) => array_diff_key(kmpr_gfb_panel_list($req), array('settings' => 1)));
    $r('/ratings', 'GET', fn($req) => kmpr_gfb_panel_ratings());
    $r('/(?P<id>\d+)', 'POST', function (WP_REST_Request $req) {
        $in = new WP_REST_Request('POST');
        $in->set_header('content-type', 'application/json');
        $in->set_body(wp_json_encode(array_intersect_key((array) $req->get_json_params(), array('status' => 1, 'note' => 1, 'reply' => 1))));
        $in->set_url_params(array('id' => (int) $req['id']));
        $res = kmpr_gfb_panel_update($in);
        return is_array($res) ? array_diff_key($res, array('badges' => 1)) : $res;
    });
    register_rest_route('kmpr/v1', '/games/feedback/read', array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => function (WP_REST_Request $req) {
        $pub = kmpr_gfb_pub($req->get_param('player_id'));
        $id  = (int) $req->get_param('id');
        if ($pub !== '' && in_array($id, (array) (kmpr_gfb_out()[$pub] ?? array()), true)) {
            update_post_meta($id, '_gfb_reply_seen', time());
            kmpr_gfb_out_set($pub, $id, false);
        }
        return array('ok' => true);
    }));
});
