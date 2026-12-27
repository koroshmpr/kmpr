<?php
/**
 * One player on several devices without an e-mail address (needs inc/accounts.php).
 *
 *  1. Connect by code: device A asks for a ticket (8 digits + a long token for the QR code / link, ten minutes, once). Device B
 *     looks who it is, says yes, and gets A's player. Was A a guest, a «light» account is made from its player: no e-mail, no
 *     password, everything else like any member (sync, friends, name).
 *     ONE DIRECTION ONLY: whoever shows the code gives access, whoever types it receives. The account of a device that types a
 *     code is never opened on the other one (somebody could send a link and get into your account). So B with an e-mail
 *     account is refused and told to do it the other way round; a light account of B goes into A's.
 *  2. Hand-over: the same ticket travels in the address (?carry=) from Instagram's browser to the phone's own one, or in the
 *     start address of an iPhone app. There too nothing happens before «بله، خودمم».
 *  3. Cookie `kmpr_dev` (HttpOnly, only sent to the REST API) holds the player id: Safari throws away what scripts stored after
 *     seven days without a visit, a cookie of the server stays. `account/device` gives a guest their player back.
 *  For guests the player id is the only key there is; a light account keeps this rule: its id (from the page or the cookie)
 *  opens the session again. As soon as there is an e-mail address and a password, only these do.
 *
 * An account with rights on the site (owner, editors) is never handed out this way: password only.
 * Front-end: javascript/account/link.js. Design notes: inc/ACCOUNTS.md › «یک نفر، یک بازیکن».
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_LINK_TTL    = 600;    // code and QR
const KMPR_CARRY_TTL   = 604800; // hand-over: an app may be opened days after it was put on the home screen
const KMPR_DEV_COOKIE  = 'kmpr_dev';
const KMPR_LIGHT_DAYS  = 400;    // what browsers allow at most

function kmpr_acct_is_light($uid)
{
    return (bool) get_user_meta((int) $uid, 'kmpr_acct_light', true);
}

/* ------------------------------------------------------------- sessions that last */

add_filter('auth_cookie_expiration', function ($expiration, $user_id) {
    return kmpr_acct_is_light($user_id) && kmpr_acct_is_visitor($user_id) ? KMPR_LIGHT_DAYS * DAY_IN_SECONDS : $expiration;
}, 21, 2);

/** Whoever keeps coming stays signed in: after a quarter of its time the session starts again (same token, so nonces stay valid). */
add_action('template_redirect', function () {
    if (!is_user_logged_in() || headers_sent() || !kmpr_acct_is_visitor(get_current_user_id())) {
        return;
    }
    $uid   = get_current_user_id();
    $token = wp_get_session_token();
    $all   = WP_Session_Tokens::get_instance($uid);
    $s     = $token ? $all->get($token) : null;
    $life  = $s ? (int) $s['expiration'] - (int) ($s['login'] ?? 0) : 0;
    if ($life < 3 * DAY_IN_SECONDS || time() - (int) $s['login'] < $life / 4) {
        return; // «مرا به خاطر بسپار» was off, or still fresh
    }
    $s['login']      = time();
    $s['expiration'] = time() + (int) apply_filters('auth_cookie_expiration', 14 * DAY_IN_SECONDS, $uid, true);
    $all->update($token, $s);
    wp_set_auth_cookie($uid, true, is_ssl(), $token);
}, 1);

/* ------------------------------------------------------------- the device cookie */

function kmpr_dev_set($value)
{
    if (headers_sent()) {
        return;
    }
    setcookie(KMPR_DEV_COOKIE, $value, array(
        'expires'  => $value === '' ? time() - YEAR_IN_SECONDS : time() + KMPR_LIGHT_DAYS * DAY_IN_SECONDS,
        'path'     => (string) wp_parse_url(rest_url(), PHP_URL_PATH) ?: '/',
        'secure'   => is_ssl(),
        'httponly' => true,
        'samesite' => 'Lax',
    ));
    $_COOKIE[KMPR_DEV_COOKIE] = $value;
}

function kmpr_dev_mac($s)
{
    return substr(hash_hmac('sha256', 'kmpr-dev|' . $s, wp_salt('auth')), 0, 32);
}

/** The player this browser had, or ''. The second value: written this month. */
function kmpr_dev_read()
{
    $p = explode('.', (string) ($_COOKIE[KMPR_DEV_COOKIE] ?? ''));
    $ok = count($p) === 4 && $p[0] === 'g' && kmpr_acct_uuid_ok($p[1]) && hash_equals(kmpr_dev_mac("g.{$p[1]}.{$p[2]}"), $p[3]);
    return $ok ? array($p[1], $p[2] === gmdate('Ym')) : array('', false);
}

function kmpr_dev_mark($pid)
{
    if (kmpr_dev_read() !== array($pid, true)) {
        $s = "g.{$pid}." . gmdate('Ym');
        kmpr_dev_set($s . '.' . kmpr_dev_mac($s));
    }
}

/** Signing in: a light account leaves its player's id, an e-mail account nothing (and takes away what an earlier guest left). */
add_action('kmpr_acct_session', function ($user) {
    $pid = kmpr_acct_is_light($user->ID) ? kmpr_acct_pid($user->ID) : '';
    if ($pid) {
        kmpr_dev_mark($pid);
    } elseif (isset($_COOKIE[KMPR_DEV_COOKIE])) {
        kmpr_dev_set('');
    }
});
add_action('wp_logout', function () {
    if (isset($_COOKIE[KMPR_DEV_COOKIE])) {
        kmpr_dev_set('');
    }
});

/** Guests: the cookie is written with the heartbeat, which runs on every page of the game center. */
add_filter('rest_post_dispatch', function ($res, $server, $request) {
    if (is_user_logged_in() || !kmpr_acct_on() || !in_array($request->get_route(), array('/kmpr/v1/games/presence', '/kmpr/v1/games/profile'), true)) {
        return $res;
    }
    $pid = strtolower((string) $request->get_param('player_id'));
    if ($res instanceof WP_REST_Response && !$res->is_error() && !$request->get_param('bye') && kmpr_acct_uuid_ok($pid) && kmpr_dev_read() !== array($pid, true)
        && !kmpr_acct_pid_owner($pid) && ($row = kmpr_game_profile_row($pid)) && $row['name_key'] !== null) {
        kmpr_dev_mark($pid);
    }
    return $res;
}, 10, 3);

/* ------------------------------------------------------------- tickets */

function kmpr_link_key($token)
{
    return 'kmpr_lt_' . substr(hash('sha256', 'link|' . $token), 0, 40);
}

/** Find a ticket by what the other device has: eight digits, or the token of the QR code. @return array [key, ticket] or [] */
function kmpr_link_find(WP_REST_Request $req)
{
    $token = strtolower((string) $req->get_param('token'));
    $code  = preg_replace('/\D/', '', kmpr_acct_pw_norm((string) $req->get_param('code')));
    $key   = preg_match('/^[0-9a-f]{40}$/', $token) ? kmpr_link_key($token) : (strlen($code) === 8 ? (string) get_transient('kmpr_lc_' . $code) : '');
    $t     = $key !== '' ? get_transient($key) : null;
    return is_array($t) && $t['until'] > time() ? array($key, $t) : array();
}

/** Guessing: few wrong codes per network, and few in all (then nobody can type one for ten minutes; the QR code still works). */
function kmpr_link_too_many($hit = false)
{
    $ip = kmpr_acct_count('lkip', kmpr_acct_ip_key(), 10 * MINUTE_IN_SECONDS, $hit);
    $n  = kmpr_acct_count('lkall', 'all', 10 * MINUTE_IN_SECONDS, $hit);
    return $ip > 12 || $n > 400;
}

add_action('rest_api_init', function () {
    if (!kmpr_acct_on()) {
        return;
    }
    foreach (array(
        'device'     => 'kmpr_link_rest_device',
        'link/new'   => 'kmpr_link_rest_new',
        'link/look'  => 'kmpr_link_rest_look',
        'link/join'  => 'kmpr_link_rest_join',
        'link/state' => 'kmpr_link_rest_state',
    ) as $path => $cb) {
        register_rest_route('kmpr/v1', '/account/' . $path, array('methods' => 'POST', 'callback' => $cb, 'permission_callback' => 'kmpr_acct_perm_public'));
    }
    register_rest_route('kmpr/v1', '/account/secure', array('methods' => 'POST', 'callback' => 'kmpr_link_rest_secure', 'permission_callback' => 'kmpr_acct_perm_user'));
});

/**
 * POST account/device {pid?}: a browser that knows nobody, lost its session or showed a code asks whether the server knows it.
 * → {signed: true} a light account's session is open · {player: {...}} a guest's own player · nothing
 */
function kmpr_link_rest_device(WP_REST_Request $req)
{
    if (kmpr_acct_count('dev', kmpr_acct_ip_key(), 10 * MINUTE_IN_SECONDS) > 300) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    $sent = strtolower((string) $req->get_param('pid'));
    $pid  = kmpr_acct_uuid_ok($sent) ? $sent : kmpr_dev_read()[0];
    if ($pid === '' || is_user_logged_in()) {
        return kmpr_acct_no_store(array('ok' => true));
    }
    $owner = kmpr_acct_pid_owner($pid);
    if ($owner) {
        if (!kmpr_acct_is_light($owner) || !kmpr_acct_is_visitor($owner)) {
            return kmpr_acct_no_store(array('ok' => true, 'member' => $pid === $sent)); // has an e-mail address: sign in with it
        }
        wp_set_current_user($owner);
        wp_set_auth_cookie($owner, true, is_ssl());
        do_action('kmpr_acct_session', get_userdata($owner));
        return kmpr_acct_no_store(array('ok' => true, 'signed' => true));
    }
    $row = kmpr_game_profile_row(kmpr_player_merged_to($pid) ?: $pid);
    if (!$row || (int) $row['user_id'] || $row['nickname'] === '') {
        return kmpr_acct_no_store(array('ok' => true));
    }
    return kmpr_acct_no_store(array('ok' => true, 'player' => array('id' => $row['player_id'], 'nickname' => $row['nickname'], 'avatar' => kmpr_game_avatar_clean($row['avatar']))));
}

/** POST account/link/new {pid, data, carry?} → {code, token, until}. */
function kmpr_link_rest_new(WP_REST_Request $req)
{
    if (kmpr_acct_count('lknew', kmpr_acct_ip_key(), HOUR_IN_SECONDS) > 40) {
        return kmpr_acct_err('کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    $uid = get_current_user_id();
    if ($uid && !kmpr_acct_is_visitor($uid)) {
        return kmpr_acct_err('این حساب به بخش مدیریت سایت راه دارد؛ برای امنیت، روی دستگاه دیگر فقط با ایمیل و رمز وارد شو.', 403, 'rights');
    }
    $pid  = strtolower((string) $req->get_param('pid'));
    $data = $req->get_param('data');
    $row  = null;
    if (!$uid) {
        $pid = kmpr_acct_uuid_ok($pid) ? (kmpr_player_merged_to($pid) ?: $pid) : '';
        $row = $pid !== '' ? kmpr_game_profile_row($pid) : null;
        if (!$row || $row['nickname'] === '' || (int) $row['user_id']) {
            return kmpr_acct_err('اول یک اسم برای خودت بگذار، بعد دستگاه دیگرت را وصل کن.', 400, 'nobody');
        }
        if (strlen((string) wp_json_encode($data)) > KMPR_ACCT_DATA_MAX) {
            return kmpr_acct_err('داده‌ها بیش از حد بزرگ است.', 413, 'size');
        }
    }
    $carry = (bool) $req->get_param('carry');
    $token = bin2hex(random_bytes(20));
    $until = time() + ($carry ? KMPR_CARRY_TTL : KMPR_LINK_TTL);
    $key   = kmpr_link_key($token);
    $code  = '';
    if (!$carry) {
        do {
            $code = str_pad((string) random_int(0, 99999999), 8, '0', STR_PAD_LEFT);
        } while (get_transient('kmpr_lc_' . $code));
        set_transient('kmpr_lc_' . $code, $key, KMPR_LINK_TTL);
    }
    set_transient($key, array(
        'uid'    => $uid,
        'pid'    => $uid ? '' : $pid,
        'data'   => $uid ? null : kmpr_acct_clean_blob($data),
        'code'   => $code,
        'until'  => $until,
        'done'   => 0,
    ), $until - time() + 60);
    return kmpr_acct_no_store(array('ok' => true, 'code' => $code, 'token' => $token, 'until' => $until));
}

/** Who stands behind a code: the other device shows it before anything happens. */
function kmpr_link_rest_look(WP_REST_Request $req)
{
    if (kmpr_link_too_many()) {
        return kmpr_acct_err('کدهای اشتباه زیاد شد؛ ده دقیقه بعد دوباره امتحان کن، یا QR را با دوربین بخوان.', 429, 'rate');
    }
    $f = kmpr_link_find($req);
    if (!$f || $f[1]['done']) {
        kmpr_link_too_many(true);
        return kmpr_acct_err('این کد پیدا نشد؛ شاید ده دقیقه‌اش تمام شده. در آن دستگاه یک کد تازه بگیر.', 404, 'code');
    }
    $t   = $f[1];
    $pid = $t['uid'] ? kmpr_acct_pid($t['uid']) : $t['pid'];
    $row = $pid ? kmpr_game_profile_row($pid) : null;
    $me  = get_current_user_id();
    $mine = strtolower((string) $req->get_param('pid'));
    return kmpr_acct_no_store(array('ok' => true, 'who' => array(
        'nickname' => $t['uid'] ? kmpr_acct_game_name($t['uid']) : (string) ($row['nickname'] ?? ''),
        'avatar'   => kmpr_game_avatar_clean($row['avatar'] ?? ''),
        'player'   => kmpr_acct_public_id($pid),
        'plays'    => (int) ($row['plays_total'] ?? 0),
    ), 'same' => ($me && $me === (int) $t['uid']) || (!$t['uid'] && $mine === $t['pid'])));
}

/** A member without e-mail and password, made from a guest's player. */
function kmpr_link_make_light($t)
{
    $row  = kmpr_game_profile_row($t['pid']);
    $name = mb_substr((string) ($row['nickname'] ?? ''), 0, 24) ?: 'بازیکن';
    do {
        $login = 'g' . strtolower(wp_generate_password(11, false, false));
    } while (username_exists($login));
    $uid = wp_insert_user(array('user_login' => $login, 'user_pass' => wp_generate_password(40, true, true), 'display_name' => $name, 'nickname' => $name, 'role' => 'subscriber'));
    if (is_wp_error($uid)) {
        return 0;
    }
    update_user_meta($uid, 'kmpr_acct', time());
    update_user_meta($uid, 'kmpr_acct_light', '1');
    update_user_meta($uid, 'show_admin_bar_front', 'false');
    kmpr_acct_link($uid, $t['pid']);
    kmpr_link_add_data($uid, $t['data']);
    return $uid;
}

function kmpr_link_add_data($uid, $data)
{
    if ($data) {
        kmpr_acct_save_data($uid, kmpr_acct_merge(kmpr_acct_get_data($uid), $data));
    }
}

/** A light account goes into another account: player, records, synced data, friends. The empty account is deleted. */
function kmpr_link_fold($from, $to)
{
    if ($from === $to || !kmpr_acct_is_light($from) || !kmpr_acct_is_visitor($from)) {
        return false;
    }
    $old = kmpr_acct_pid($from);
    $new = kmpr_acct_pid($to) ?: kmpr_acct_link($to, '');
    if ($old) {
        kmpr_acct_move_player($old, $new, $to);
        if (kmpr_game_profile_row($old)) {
            return false; // could not be moved: everything stays as it is
        }
    }
    $alias = get_option(KMPR_ACCT_ALIAS, array());
    if (is_array($alias) && in_array($from, array_map('intval', $alias), true)) {
        update_option(KMPR_ACCT_ALIAS, array_map(fn($u) => (int) $u === $from ? $to : $u, $alias), false);
    }
    kmpr_link_add_data($to, kmpr_acct_get_data($from));
    if (function_exists('kmpr_fr_friends')) {
        foreach (kmpr_fr_friends($from) as $f) {
            kmpr_fr_unlink($from, $f);
            if ($f !== $to && get_userdata($f) && !kmpr_fr_full($to)) {
                kmpr_fr_link($to, $f);
            }
        }
    }
    kmpr_acct_link($to, ''); // name and user id on every row that came along
    require_once ABSPATH . 'wp-admin/includes/user.php';
    wp_delete_user($from);
    return true;
}

/** POST account/link/join {code | token, pid, data}: this device and the one with the ticket become one player. */
function kmpr_link_rest_join(WP_REST_Request $req)
{
    global $wpdb;
    if (kmpr_link_too_many()) {
        return kmpr_acct_err('کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    if (strlen((string) wp_json_encode($req->get_param('data'))) > KMPR_ACCT_DATA_MAX) {
        return kmpr_acct_err('داده‌ها بیش از حد بزرگ است.', 413, 'size');
    }
    $f    = kmpr_link_find($req);
    $lock = $f ? 'kmpr_lk_' . substr($f[0], -30) : '';
    if (!$f || !$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 5)', $lock))) {
        kmpr_link_too_many(true);
        return kmpr_acct_err('این کد پیدا نشد؛ شاید وقتش تمام شده. در آن دستگاه یک کد تازه بگیر.', 404, 'code');
    }
    try {
        wp_cache_delete('_transient_' . $f[0], 'options');
        $t  = get_transient($f[0]);
        $me = get_current_user_id();
        if (!is_array($t) || $t['done']) {
            return kmpr_acct_err('این کد یک بار استفاده شده است؛ یک کد تازه بگیر.', 404, 'code');
        }
        if ($me && !kmpr_acct_is_visitor($me)) {
            return kmpr_acct_err('این حساب به بخش مدیریت سایت راه دارد؛ روی دستگاه دیگر فقط با ایمیل و رمز وارد شو.', 403, 'rights');
        }
        $to = (int) $t['uid'];
        if (!$to && ($o = kmpr_acct_pid_owner($t['pid']))) { // that guest was connected with another ticket meanwhile
            $to = $o;
        }
        if ($to && !kmpr_acct_is_visitor($to)) {
            return kmpr_acct_err('این کد پیدا نشد؛ یک کد تازه بگیر.', 404, 'code');
        }
        if ($me && $me !== $to && !kmpr_acct_is_light($me)) {
            return kmpr_acct_err($t['uid'] && !kmpr_acct_is_light($t['uid'])
                ? 'روی هر دو دستگاه حسابی با ایمیل باز است. روی یکی از حساب بیرون بیا، بعد دوباره وصل کن.'
                : 'این دستگاه حساب با ایمیل دارد؛ برعکس انجامش بده: همین‌جا کد بگیر و در آن دستگاه بنویس.', 409, $t['uid'] && !kmpr_acct_is_light($t['uid']) ? 'two' : 'turn');
        }
        $to = $to ?: kmpr_link_make_light($t);
        if ($to && $me && $me !== $to && !kmpr_link_fold($me, $to)) {
            return kmpr_acct_err('وصل نشد؛ دوباره امتحان کن.', 500, 'fold');
        }
        if (!$to) {
            return kmpr_acct_err('وصل نشد؛ دوباره امتحان کن.', 500, 'make');
        }
        $t['done'] = $to;
        $t['data'] = null;
        if ($t['code'] !== '') {
            delete_transient('kmpr_lc_' . $t['code']);
        }
        set_transient($f[0], $t, KMPR_LINK_TTL); // the first device is still asking
    } finally {
        $wpdb->query($wpdb->prepare('DO RELEASE_LOCK(%s)', $lock));
    }
    return kmpr_acct_session_start(get_userdata($to), $req, true);
}

/** POST account/link/state {token}: did somebody come? The guest who showed the code then opens the new account with account/device. */
function kmpr_link_rest_state(WP_REST_Request $req)
{
    if (kmpr_acct_count('lkst', kmpr_acct_ip_key(), 10 * MINUTE_IN_SECONDS) > 600) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    $f = kmpr_link_find($req);
    return kmpr_acct_no_store(array('ok' => true, 'state' => !$f ? 'gone' : ($f[1]['done'] ? 'done' : 'waiting')));
}

/** POST account/secure {email, password}: a light account gets an e-mail address and a password. */
function kmpr_link_rest_secure(WP_REST_Request $req)
{
    $u = wp_get_current_user();
    if (!kmpr_acct_is_light($u->ID)) {
        return kmpr_acct_err('این حساب ایمیل دارد.', 400, 'has');
    }
    if (kmpr_acct_count('sec', (string) $u->ID, HOUR_IN_SECONDS) > 10) {
        return kmpr_acct_err('کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    $email = strtolower(sanitize_email(trim(function_exists('kmpr_latin_digits') ? kmpr_latin_digits((string) $req->get_param('email')) : (string) $req->get_param('email'))));
    $pw    = kmpr_acct_pw_norm((string) $req->get_param('password'));
    if (!is_email($email)) {
        return kmpr_acct_err('ایمیل درست نیست؛ مثل name@gmail.com بنویس.', 400, 'email');
    }
    if ($problem = kmpr_acct_password_problem($pw)) {
        return kmpr_acct_err($problem, 400, 'password');
    }
    if (email_exists($email)) {
        return kmpr_acct_err('با این ایمیل قبلاً حساب ساخته‌ای. با همان وارد شو؛ رکوردهای این‌جا هم به آن اضافه می‌شود.', 409, 'taken');
    }
    add_filter('send_password_change_email', '__return_false');
    add_filter('send_email_change_email', '__return_false');
    $ok = wp_update_user(array('ID' => $u->ID, 'user_email' => $email, 'user_pass' => $pw));
    if (is_wp_error($ok)) {
        return kmpr_acct_err('ذخیره نشد؛ دوباره امتحان کن.', 400, 'save');
    }
    wp_set_current_user($u->ID);
    wp_set_auth_cookie($u->ID, true, is_ssl()); // a new password ended every session: the other devices sign in with it from now on
    delete_user_meta($u->ID, 'kmpr_acct_light');
    kmpr_dev_set('');
    return kmpr_acct_no_store(array('ok' => true, 'user' => kmpr_acct_user_public(get_userdata($u->ID))));
}

/** The home screen of an iPhone: the ticket stands in the start address of the app (?carry= at the address of the manifest). */
function kmpr_link_manifest($m)
{
    $c = strtolower((string) ($_GET['carry'] ?? '')); // phpcs:ignore
    if (preg_match('/^[0-9a-f]{40}$/', $c)) {
        $m['start_url'] = add_query_arg('carry', $c, $m['start_url']);
    }
    return $m;
}
