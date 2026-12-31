<?php
/**
 * Visitor accounts: sign up / log in with a password, one identity on every device.
 *
 * - WordPress users (role subscriber, flagged with user meta `kmpr_acct`), never wp-admin, no admin bar.
 * - Own REST endpoints kmpr/v1/account/* (registered only when the master switch is on → otherwise 404).
 * - One small JSON per user (user meta `kmpr_acct_data`) holds the synced browser data; merge rules are
 *   monotonic (max / union) so any order of syncs converges and nothing is ever lowered.
 * - The arcade player uuid of the first device becomes the account's canonical player id (`kmpr_pid`);
 *   other devices' uuids are merged into it on login (scores, XP, subscription) and recorded as aliases.
 *
 * Design notes: inc/ACCOUNTS.md. Front-end: javascript/account/* → public/js/account.js; styles: tailwind/custom/account.css (in style.css).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_ACCT_DATA_MAX = 65536;   // bytes of synced JSON per user
const KMPR_ACCT_ALIAS    = 'kmpr_acct_alias'; // option: old device uuid => user id

/* =========================================================================
 * Settings (ACF options page «حساب کاربران»)
 * ====================================================================== */

/** Read an ACF option without needing ACF loaded (ACF stores options as options_{name}). */
function kmpr_acct_opt($name, $default = '')
{
    $v = get_option('options_' . $name, null);
    return ($v === null || $v === '') ? $default : $v;
}

function kmpr_acct_on()
{
    return (bool) kmpr_acct_opt('acct_on', 1); // on unless the owner switched it off
}

function kmpr_acct_session_days()
{
    return max(1, min(365, (int) kmpr_acct_opt('acct_session_days', 60)));
}

add_action('acf/init', function () {
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }
    if (function_exists('acf_add_options_sub_page')) {
        acf_add_options_sub_page(array(
            'page_title'  => 'حساب کاربری بازدیدکننده‌ها',
            'menu_title'  => 'حساب کاربران',
            'menu_slug'   => 'acf-options-accounts',
            'parent_slug' => 'acf-options-theme-settings',
        ));
    }
    acf_add_local_field_group(array(
        'key'      => 'group_kmpr_accounts',
        'title'    => 'حساب کاربران و دوستان',
        'fields'   => array(
            array('key' => 'field_kmpr_acct_on', 'name' => 'acct_on', 'label' => 'حساب کاربری فعال باشد', 'type' => 'true_false', 'ui' => 1, 'default_value' => 1,
                'instructions' => 'خاموش: هیچ دکمه یا صفحه‌ای نمایش داده نمی‌شود، /account/ و API حساب 404 می‌دهند و همه‌چیز مثل قبل ناشناس روی هر دستگاه کار می‌کند.'),
            array('key' => 'field_kmpr_acct_notify', 'name' => 'acct_notify_signup', 'label' => 'اعلان تلگرام برای ثبت‌نام جدید', 'type' => 'true_false', 'ui' => 1, 'default_value' => 1, 'wrapper' => array('width' => '33')),
            array('key' => 'field_kmpr_acct_days', 'name' => 'acct_session_days', 'label' => 'ماندگاری ورود با «مرا به خاطر بسپار» (روز)', 'type' => 'number', 'min' => 1, 'max' => 365, 'default_value' => 60, 'wrapper' => array('width' => '33')),
            array('key' => 'field_kmpr_friends_on', 'name' => 'friends_on', 'label' => 'فهرست دوستان فعال باشد', 'type' => 'true_false', 'ui' => 1, 'default_value' => 1, 'wrapper' => array('width' => '33'),
                'instructions' => 'فقط وقتی حساب کاربری روشن است کار می‌کند.'),
            array('key' => 'field_kmpr_push_note', 'name' => '', 'label' => 'خبر دعوت روی گوشی دوستان', 'type' => 'message', 'message' => ''), // filled in inc/accounts-push.php
        ),
        'location' => array(array(array('param' => 'options_page', 'operator' => '==', 'value' => 'acf-options-accounts'))),
    ));
});

/* =========================================================================
 * Helpers
 * ====================================================================== */

/** A visitor account created by this module (and nothing more privileged). */
function kmpr_acct_is_visitor($user)
{
    $user = $user instanceof WP_User ? $user : get_userdata((int) $user);
    return $user && $user->exists() && get_user_meta($user->ID, 'kmpr_acct', true) && !user_can($user, 'edit_posts');
}

function kmpr_acct_ip_key()
{
    $ip = isset($_SERVER['REMOTE_ADDR']) ? (string) $_SERVER['REMOTE_ADDR'] : '0.0.0.0'; // never trust X-Forwarded-For here
    return substr(hash_hmac('sha256', $ip, wp_salt('auth') . 'kmpr-acct'), 0, 24);
}

/**
 * Fixed-window counter. Returns the count after the hit (or the current count when $hit = false).
 */
function kmpr_acct_count($bucket, $key, $window, $hit = true)
{
    $k   = 'kmpr_ar_' . $bucket . '_' . substr(md5($key), 0, 20);
    $row = get_transient($k);
    $row = is_array($row) && ($row['e'] ?? 0) > time() ? $row : array('c' => 0, 'e' => time() + $window);
    if ($hit) {
        $row['c']++;
        set_transient($k, $row, max(1, $row['e'] - time()));
    }
    return (int) $row['c'];
}

function kmpr_acct_reset_count($bucket, $key)
{
    delete_transient('kmpr_ar_' . $bucket . '_' . substr(md5($key), 0, 20));
}

function kmpr_acct_err($message, $status = 400, $code = 'acct')
{
    return new WP_REST_Response(array('ok' => false, 'code' => $code, 'message' => $message), $status);
}

function kmpr_acct_clean_name($name)
{
    $name = wp_strip_all_tags((string) $name);
    $name = preg_replace('~https?://\S+|www\.\S+~i', '', $name);
    $name = trim(preg_replace('/\s+/u', ' ', sanitize_text_field($name)));
    return mb_substr($name, 0, 24);
}

/** Normalise the login identifier: email | Iranian mobile (09xxxxxxxxx) | username. Returns [type, value] or null. */
function kmpr_acct_parse_login($raw)
{
    $v = trim(function_exists('kmpr_latin_digits') ? kmpr_latin_digits((string) $raw) : (string) $raw);
    if ($v === '' || strlen($v) > 100) {
        return null;
    }
    if (strpos($v, '@') !== false) {
        $e = sanitize_email($v);
        return is_email($e) ? array('email', strtolower($e)) : null;
    }
    $digits = preg_replace('/[\s\-()]/', '', $v);
    if (preg_match('/^(?:\+98|0098|98|0)?(9\d{9})$/', $digits, $m)) {
        return array('mobile', '0' . $m[1]);
    }
    $u = strtolower($v);
    return preg_match('/^[a-z][a-z0-9_.]{2,29}$/', $u) ? array('username', $u) : null;
}

function kmpr_acct_find_user($parsed)
{
    if (!$parsed) {
        return null;
    }
    $u = $parsed[0] === 'email' ? get_user_by('email', $parsed[1]) : get_user_by('login', $parsed[1]);
    return $u ?: null;
}

/**
 * Passwords are compared after turning Persian/Arabic digits into Latin ones: a phone keyboard that types «۱۲۳»
 * on one device and «123» on another must still be the same password.
 */
function kmpr_acct_pw_norm($pw)
{
    return strtr((string) $pw, array(
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ));
}

/** Check a typed password (normalised first, then as typed for passwords saved before normalisation). */
function kmpr_acct_pw_check($pw, $user)
{
    $pw = (string) $pw;
    if ($pw === '' || strlen($pw) > 200) {
        return false;
    }
    $norm = kmpr_acct_pw_norm($pw);
    if (wp_check_password($norm, $user->user_pass, $user->ID)) {
        return $norm;
    }
    if ($norm !== $pw && wp_check_password($pw, $user->user_pass, $user->ID)) {
        wp_set_password($norm, $user->ID); // upgrade to the normalised form (also ends other sessions — rare, once)
        return $norm;
    }
    return false;
}

/** Password policy: kept simple on purpose — 6–128 chars, not one of the most common passwords. */
function kmpr_acct_password_problem($pw, $ident = '')
{
    $pw  = kmpr_acct_pw_norm($pw);
    $len = mb_strlen($pw);
    if ($len < 6) {
        return 'رمز عبور باید دست‌کم ۶ کاراکتر باشد.';
    }
    if ($len > 128) {
        return 'رمز عبور خیلی طولانی است.';
    }
    $low = strtolower($pw);
    if (count(array_unique(preg_split('//u', $pw, -1, PREG_SPLIT_NO_EMPTY))) < 2
        || in_array($low, array('123456', '1234567', '12345678', '123456789', '1234567890', '654321', 'password', 'password1', 'qwerty', 'qwerty123', 'iloveyou', 'abc123', 'abcd1234', 'a123456', '87654321', '123123', '111111'), true)) {
        return 'این رمز خیلی رایج است؛ یک رمز دیگر انتخاب کن.';
    }
    return '';
}

function kmpr_acct_uuid_ok($pid)
{
    return is_string($pid) && preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $pid);
}

/** Who owns a player uuid (canonical or alias)? 0 = nobody. */
function kmpr_acct_pid_owner($pid)
{
    $alias = get_option(KMPR_ACCT_ALIAS, array());
    if (is_array($alias) && isset($alias[$pid])) {
        return (int) $alias[$pid];
    }
    $ids = get_users(array('meta_key' => 'kmpr_pid', 'meta_value' => $pid, 'number' => 1, 'fields' => 'ID', 'count_total' => false));
    return $ids ? (int) $ids[0] : 0;
}

function kmpr_acct_pid($uid)
{
    $pid = (string) get_user_meta($uid, 'kmpr_pid', true);
    return kmpr_acct_uuid_ok($pid) ? $pid : '';
}

/** Public, non-reversible id (same as leaderboards). */
function kmpr_acct_public_id($pid)
{
    return $pid ? substr(hash('sha256', $pid), 0, 10) : '';
}

function kmpr_acct_initials($name)
{
    $name  = trim((string) $name);
    $parts = preg_split('/\s+/u', $name);
    $i     = mb_substr($parts[0] ?? '', 0, 1) . (isset($parts[1]) ? mb_substr($parts[1], 0, 1) : '');
    return $i !== '' ? $i : '؟';
}

/** The name a member plays with: their own nickname, else the account's name. Changing it never touches display_name (= author name on the site). */
function kmpr_acct_game_name($user)
{
    $user = is_object($user) ? $user : get_userdata((int) $user);
    if (!$user) {
        return '';
    }
    $nick = trim((string) get_user_meta($user->ID, 'kmpr_game_nick', true));
    return mb_substr($nick !== '' ? $nick : $user->display_name, 0, 24);
}

function kmpr_acct_user_public($user)
{
    return array(
        'id'       => (int) $user->ID,
        'name'     => $user->display_name,
        'nick'     => kmpr_acct_game_name($user),
        'initials' => kmpr_acct_initials($user->display_name),
        'handle'   => (string) get_user_meta($user->ID, 'kmpr_handle', true),
        'findable' => get_user_meta($user->ID, 'kmpr_findable', true) !== '0',
        'hasEmail' => $user->user_email !== '',
        'email'    => $user->user_email,
        'mobile'   => (string) get_user_meta($user->ID, 'kmpr_mobile', true),
        'joined'   => function_exists('shamsi_date') ? shamsi_date('j F Y', strtotime($user->user_registered)) : '',
        'login'    => $user->user_login,
        'light'    => kmpr_acct_is_light($user->ID), // several devices, no e-mail yet (inc/player-link.php)
    );
}

/* =========================================================================
 * Synced data: one small JSON per user, monotonic merge
 * ====================================================================== */

/**
 * Which localStorage keys travel with the account (besides the arcade profile).
 * 'keys' + 'prefixes': plain values and lists, merged by the generic rule (kmpr_acct_merge_val).
 * 'rules': saved objects where that rule would break something (a star row is not a list, today's guesses are not a maximum):
 *   only   = the fields that travel; the others (sound, names, key map…) stay on the device
 *   pos    = rows merged place by place: numbers max, texts: the device's own unless empty
 *   groups = [[by…], [take…]]: the fields `take` come together from the side that is further by `by` (list = its length); a tie = the device
 * The same rules run in the browser: javascript/account/sync.js.
 */
function kmpr_acct_sync_keys()
{
    return apply_filters('kmpr_acct_sync_keys', array(
        'keys'     => array(
            'kmpr_lessons_done', 'kmpr_gc_days', 'kmpr_fav', 'kmpr_merge_tile', 'kmpr_pxr_best', 'kmpr_sping_best', 'kmpr_ch_suits',
            // Bibo and the secret games
            'kmpr_secrets', 'kmpr_secrets_sent', 'kmpr_gapo_found', 'kmpr_gapo_dreamt', 'kmpr_gapo_heard', 'kmpr_bibo_abc', 'kmpr_bibo_free',
            'kmpr_gapo_guard', 'kmpr_gapo_story', 'kmpr_gapo_dream', 'kmpr_gapo_versus', 'kmpr_gapo_maestro', 'kmpr_gapo_dance',
        ),
        'prefixes' => array('kmpr_kr_'),
        'rules'    => array(
            'kmpr_gapo_dream_p'   => array('only' => array('stars', 'day', 'run', 'met'), 'pos' => array('stars'), 'groups' => array(array(array('day', 'run'), array('day', 'run')))),
            'kmpr_gapo_versus_p'  => array('only' => array('open', 'mem'), 'groups' => array(array(array('open'), array('mem')))),
            'kmpr_gapo_maestro_p' => array('only' => array('stars', 'songs', 'seen'), 'pos' => array('stars', 'songs')),
            'kmpr_gapo_dance_p'   => array('only' => array('stars', 'seen'), 'pos' => array('stars')),
            'kmpr_bibo_tree'      => array('only' => array('n', 'day'), 'groups' => array(array(array('n'), array('n', 'day')))),
            'kmpr_golchin_v1'     => array('only' => array('lvl', 'book', 'cur', 'ord'), 'groups' => array(array(array('lvl'), array('cur')))),
            'kmpr_kashi_v1'       => array('only' => array('cur', 'max', 'st', 'nh'), 'groups' => array(array(array('max'), array('cur', 'nh')))),
            'kmpr_vazhe_v1'       => array(
                'only'   => array('day', 'g', 'end', 'sub', 'streak', 'max', 'last', 'dist', 'lost', 'train', 'seen'),
                'pos'    => array('dist'),
                'groups' => array(array(array('day', 'end', 'g'), array('day', 'g', 'end', 'sub')), array(array('last', 'streak'), array('last', 'streak'))),
            ),
            'kmpr_piano_v1'       => array('only' => array('songs', 'free')),
            'kmpr_fd_v1'          => array('only' => array('won')),
            'kmpr_rafigh_v1'      => array('only' => array('done')),
            'kmpr_style_v1'       => array('only' => array('days', 'votes')),
            'kmpr_ah_league'      => array('only' => array('max', 'clean', 'n', 'cups', 'run'), 'groups' => array(array(array('max', 'n'), array('n', 'run')))),
        ),
    ));
}

function kmpr_acct_kv_allowed($k)
{
    if (!is_string($k) || strlen($k) > 64 || !preg_match('/^[a-z0-9_\-]+$/i', $k)) {
        return false;
    }
    $s = kmpr_acct_sync_keys();
    if (in_array($k, $s['keys'], true) || isset($s['rules'][$k])) {
        return true;
    }
    foreach ($s['prefixes'] as $p) {
        if (strpos($k, $p) === 0) {
            return true;
        }
    }
    return false;
}

/** A saved object with a rule keeps only the fields that travel; null = nothing usable in it. */
function kmpr_acct_kv_strip($k, $v)
{
    $rule = kmpr_acct_sync_keys()['rules'][$k] ?? null;
    if (!$rule) {
        return $v;
    }
    $o   = json_decode($v, false);
    $out = new stdClass();
    foreach ($rule['only'] as $f) {
        if (is_object($o) && property_exists($o, $f)) {
            $out->$f = $o->$f;
        }
    }
    return get_object_vars($out) ? wp_json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;
}

function kmpr_acct_clean_blob($in)
{
    $in  = is_array($in) ? $in : array();
    $out = array('v' => 1, 'games' => array(), 'kv' => array());
    foreach (array_slice((array) ($in['games'] ?? array()), 0, 200, true) as $eng => $g) {
        $eng = sanitize_key((string) $eng);
        if ($eng === '' || !is_array($g)) {
            continue;
        }
        $ach = array();
        foreach (array_slice((array) ($g['ach'] ?? array()), 0, 100) as $a) {
            $a = substr(sanitize_key((string) $a), 0, 40);
            if ($a !== '') {
                $ach[] = $a;
            }
        }
        $out['games'][$eng] = array(
            'best'  => max(0, (int) ($g['best'] ?? 0)),
            'plays' => max(0, (int) ($g['plays'] ?? 0)),
            'time'  => max(0, (int) ($g['time'] ?? 0)),
            'ach'   => array_values(array_unique($ach)),
            'last'  => max(0, (int) ($g['last'] ?? 0)),
            'at'    => max(0, (int) ($g['at'] ?? 0)),
        );
    }
    foreach (array_slice((array) ($in['kv'] ?? array()), 0, 100, true) as $k => $v) {
        if (kmpr_acct_kv_allowed($k) && is_scalar($v) && strlen((string) $v) <= 8000) {
            $v = kmpr_acct_kv_strip($k, (string) $v);
            if ($v !== null) {
                $out['kv'][$k] = $v;
            }
        }
    }
    if (!empty($in['avatar']) && is_array($in['avatar'])) {
        $av = array();
        foreach (array_slice($in['avatar'], 0, 6, true) as $k => $v) {
            if (is_scalar($v)) {
                $av[sanitize_key((string) $k)] = is_numeric($v) ? (int) $v : substr(sanitize_key((string) $v), 0, 24);
            }
        }
        if (isset($av['at'])) { // when it was chosen (ms, stamped by the server): never in the future
            $av['at'] = max(0, min((int) $av['at'], (int) (microtime(true) * 1000)));
        }
        $out['avatar'] = $av;
    }
    return $out;
}

/**
 * Generic monotonic merge on json_decode(..., false) values: numbers = max, lists = union, objects (maps) = per key,
 * booleans = or, anything else keeps $a. Objects stay objects, so maps with numeric keys ({"0":2}) survive.
 */
function kmpr_acct_merge_val($a, $b)
{
    if ($a === null) {
        return $b;
    }
    if ($b === null) {
        return $a;
    }
    if (is_bool($a) || is_bool($b)) {
        return (bool) $a || (bool) $b;
    }
    if ((is_int($a) || is_float($a)) && (is_int($b) || is_float($b))) {
        return max($a, $b);
    }
    if (is_array($a) && is_array($b)) {
        $seen = array();
        $out  = array();
        foreach (array_merge($a, $b) as $x) {
            $h = is_scalar($x) ? gettype($x) . ':' . $x : md5(wp_json_encode($x));
            if (!isset($seen[$h])) {
                $seen[$h] = 1;
                $out[]    = $x;
            }
        }
        return array_slice($out, 0, 500);
    }
    if (is_object($a) && is_object($b)) {
        $out = clone $a;
        foreach (get_object_vars($b) as $k => $v) {
            $out->$k = kmpr_acct_merge_val($a->$k ?? null, $v);
        }
        return $out;
    }
    return $a;
}

/** Two saved objects by their rule (see kmpr_acct_sync_keys): $a = the account's, $b = the device's. Mirror of mergeRule() in sync.js. */
function kmpr_acct_merge_rule($a, $b, $rule)
{
    $out = new stdClass();
    foreach ($rule['only'] as $f) {
        $x = $a->$f ?? null;
        $y = $b->$f ?? null;
        if (in_array($f, $rule['pos'] ?? array(), true) && is_array($x) && is_array($y)) {
            $m = array();
            for ($i = 0, $n = min(500, max(count($x), count($y))); $i < $n; $i++) {
                $p   = $x[$i] ?? null;
                $q   = $y[$i] ?? null;
                $m[] = is_string($p) && is_string($q) ? ($q !== '' ? $q : $p) : kmpr_acct_merge_val($p, $q);
            }
            $out->$f = $m;
        } elseif ($x !== null || $y !== null) {
            $out->$f = kmpr_acct_merge_val($x, $y);
        }
    }
    $size = function ($v) {
        return is_array($v) ? count($v) : (is_int($v) || is_float($v) ? $v : 0);
    };
    foreach ($rule['groups'] ?? array() as $g) {
        $from = $b;
        foreach ($g[0] as $f) {
            $d = $size($a->$f ?? null) - $size($b->$f ?? null);
            if ($d) {
                $from = $d > 0 ? $a : $b;
                break;
            }
        }
        foreach ($g[1] as $f) {
            if (isset($from->$f)) {
                $out->$f = $from->$f;
            } else {
                unset($out->$f);
            }
        }
    }
    return $out;
}

function kmpr_acct_merge_kv($a, $b, $k = '')
{
    $da   = json_decode($a, false);
    $db   = json_decode($b, false);
    $rule = kmpr_acct_sync_keys()['rules'][$k] ?? null;
    if ($rule && is_object($da) && is_object($db)) {
        return wp_json_encode(kmpr_acct_merge_rule($da, $db, $rule), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    if (($da === null && $a !== 'null') || ($db === null && $b !== 'null')) {
        return $a !== '' ? $a : $b; // opaque strings: first (server) wins
    }
    $m = kmpr_acct_merge_val($da, $db);
    return is_string($m) ? $a : wp_json_encode($m);
}

function kmpr_acct_merge($a, $b)
{
    $a = kmpr_acct_clean_blob($a);
    $b = kmpr_acct_clean_blob($b);
    foreach ($b['games'] as $eng => $g) {
        $x = $a['games'][$eng] ?? null;
        if (!$x) {
            $a['games'][$eng] = $g;
            continue;
        }
        $a['games'][$eng] = array(
            'best'  => max($x['best'], $g['best']),
            'plays' => max($x['plays'], $g['plays']),
            'time'  => max($x['time'], $g['time']),
            'ach'   => array_values(array_unique(array_merge($x['ach'], $g['ach']))),
            'last'  => $g['at'] > $x['at'] ? $g['last'] : $x['last'],
            'at'    => max($x['at'], $g['at']),
        );
    }
    foreach ($b['kv'] as $k => $v) {
        $a['kv'][$k] = isset($a['kv'][$k]) ? kmpr_acct_merge_kv($a['kv'][$k], $v, $k) : $v;
    }
    // The picture chosen last wins: another device or an open tab that still holds the old one must not bring it back.
    if (!empty($b['avatar']) && (int) ($b['avatar']['at'] ?? 0) >= (int) ($a['avatar']['at'] ?? 0)) {
        $a['avatar'] = $b['avatar'];
    }
    return $a;
}

function kmpr_acct_get_data($uid)
{
    $raw = get_user_meta($uid, 'kmpr_acct_data', true);
    return kmpr_acct_clean_blob(is_string($raw) ? json_decode($raw, true) : array());
}

function kmpr_acct_save_data($uid, $blob)
{
    $json = wp_json_encode(kmpr_acct_clean_blob($blob));
    if (strlen($json) > KMPR_ACCT_DATA_MAX) {
        return false;
    }
    update_user_meta($uid, 'kmpr_acct_data', wp_slash($json));
    return true;
}

/** A member saved a new picture: into the account at once, so that a page opened right after it already has it. */
function kmpr_acct_set_avatar($uid, $avatar, $at)
{
    $data           = kmpr_acct_get_data($uid);
    $data['avatar'] = kmpr_game_avatar_clean($avatar) + array('at' => (int) $at);
    return kmpr_acct_save_data($uid, $data);
}

/* =========================================================================
 * Linking a device's anonymous player uuid into the account
 * ====================================================================== */

function kmpr_acct_link($uid, $device_pid)
{
    global $wpdb;
    $user       = get_userdata($uid);
    $device_pid = strtolower((string) $device_pid);
    $device_ok  = kmpr_acct_uuid_ok($device_pid);
    $acc        = kmpr_acct_pid($uid);

    if (!$acc) {
        $owner = $device_ok ? kmpr_acct_pid_owner($device_pid) : 0;
        $acc   = ($device_ok && (!$owner || $owner === $uid)) ? $device_pid : wp_generate_uuid4();
        update_user_meta($uid, 'kmpr_pid', $acc);
    } elseif ($device_ok && $device_pid !== $acc) {
        $owner = kmpr_acct_pid_owner($device_pid);
        if (!$owner || $owner === $uid) {
            kmpr_acct_move_player($device_pid, $acc, $uid);
        }
    }

    // Leaderboards / profile show the member's nickname; rows carry the user id.
    $name = function_exists('kmpr_games_players_table') ? kmpr_name_of_member($uid, $acc) : kmpr_acct_game_name($user);
    if (function_exists('kmpr_games_table')) {
        $wpdb->query($wpdb->prepare('UPDATE ' . kmpr_games_table() . ' SET nickname = %s, user_id = %d WHERE player_id = %s', $name, $uid, $acc)); // phpcs:ignore
    }
    if (function_exists('kmpr_games_players_table')) {
        $wpdb->query($wpdb->prepare('UPDATE ' . kmpr_games_players_table() . ' SET nickname = %s, user_id = %d WHERE player_id = %s', $name, $uid, $acc)); // phpcs:ignore
    }
    if ($device_ok) {
        do_action('kmpr_acct_linked', $uid, $device_pid);
    }
    return $acc;
}

/** A new nickname for a member: kept on the user, copied to every row of theirs. */
function kmpr_acct_set_game_nick($uid, $nick)
{
    global $wpdb;
    if ($nick === kmpr_acct_game_name($uid)) {
        return;
    }
    update_user_meta($uid, 'kmpr_game_nick', $nick);
    foreach (array('kmpr_games_table', 'kmpr_games_players_table') as $t) {
        if (function_exists($t)) {
            $wpdb->update($t(), array('nickname' => $nick), array('user_id' => $uid));
        }
    }
    delete_transient('kmpr_games_top_players');
}

/** Fold everything stored under $old into $new (scores = best, plays/XP summed, subscription kept). */
function kmpr_acct_move_player($old, $new, $uid)
{
    global $wpdb;
    if ($uid) {
        $alias       = get_option(KMPR_ACCT_ALIAS, array());
        $alias       = is_array($alias) ? $alias : array();
        $alias[$old] = (int) $uid;
        update_option(KMPR_ACCT_ALIAS, $alias, false);
    } else {
        $map       = get_option('kmpr_player_merged', array());
        $map       = is_array($map) ? $map : array();
        $map[$old] = $new;
        update_option('kmpr_player_merged', $map, false);
    }

    if (function_exists('kmpr_games_table')) {
        $t = kmpr_games_table();
        $rows = $wpdb->get_results($wpdb->prepare("SELECT * FROM {$t} WHERE player_id = %s", $old), ARRAY_A); // phpcs:ignore
        $ok   = true;
        foreach ((array) $rows as $r) {
            $done = $wpdb->query($wpdb->prepare(
                "INSERT INTO {$t} (game_id, player_id, nickname, score, duration_ms, plays, user_id, created_at, last_played_at) VALUES (%d, %s, %s, %d, %d, %d, %d, %s, %s)
                ON DUPLICATE KEY UPDATE
                    duration_ms = IF(VALUES(score) > score, VALUES(duration_ms), duration_ms),
                    created_at = IF(VALUES(score) > score, VALUES(created_at), created_at),
                    score = GREATEST(score, VALUES(score)),
                    plays = plays + VALUES(plays),
                    last_played_at = GREATEST(last_played_at, VALUES(last_played_at)),
                    user_id = COALESCE(VALUES(user_id), user_id)", // phpcs:ignore
                $r['game_id'], $new, $r['nickname'], $r['score'], $r['duration_ms'], $r['plays'], $uid ?: $r['user_id'], $r['created_at'], $r['last_played_at']
            ));
            $ok = $ok && $done !== false;
        }
        if (!$ok) {
            return; // keep the old rows (and no alias side effects beyond the map) rather than lose scores
        }
        $wpdb->delete($t, array('player_id' => $old));
        delete_transient('kmpr_games_top_players');
    }
    if (function_exists('kmpr_games_players_table')) {
        $pt  = kmpr_games_players_table();
        $row = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$pt} WHERE player_id = %s", $old), ARRAY_A); // phpcs:ignore
        if ($row) {
            $has = $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$pt} WHERE player_id = %s", $new)); // phpcs:ignore
            if ($has) {
                $wpdb->query($wpdb->prepare(
                    "UPDATE {$pt} SET xp = xp + %d, wins = wins + %d, losses = losses + %d, draws = draws + %d, plays_total = plays_total + %d, ach_count = GREATEST(ach_count, %d),
                        first_seen = IF(first_seen < '2000-01-02' OR %s < first_seen, %s, first_seen), last_seen_at = GREATEST(last_seen_at, %s) WHERE player_id = %s", // phpcs:ignore
                    $row['xp'], $row['wins'], $row['losses'], $row['draws'], $row['plays_total'], $row['ach_count'], $row['first_seen'], $row['first_seen'], $row['last_seen_at'], $new
                ));
                $wpdb->delete($pt, array('player_id' => $old));
            } else {
                $wpdb->update($pt, array('player_id' => $new), array('player_id' => $old));
            }
        }
    }
    do_action('kmpr_player_moved', $old, $new);
    // Subscription: pending/paid requests follow the account; the members option is re-keyed by the filter below.
    $wpdb->query($wpdb->prepare("UPDATE {$wpdb->postmeta} SET meta_value = %s WHERE meta_key = '_s_player' AND meta_value = %s", $new, $old)); // phpcs:ignore
    $members = get_option('kmpr_sub_members', null);
    if (is_array($members) && isset($members[$old])) {
        update_option('kmpr_sub_members', $members, false);
    }
}

/** Where an anonymous player id was merged to by the owner (follows chains, max 5 hops). '' = not merged. */
function kmpr_player_merged_to($pid)
{
    // Device id folded into a site user's player (a browser that played before signing in, still signed out).
    $alias = get_option(KMPR_ACCT_ALIAS, array());
    if (is_array($alias) && !empty($alias[$pid])) {
        return kmpr_acct_pid((int) $alias[$pid]);
    }
    $map = get_option('kmpr_player_merged', array());
    if (!is_array($map) || !isset($map[$pid])) {
        return '';
    }
    for ($i = 0; $i < 5 && isset($map[$pid]); $i++) {
        $pid = $map[$pid];
    }
    return $pid;
}

/**
 * Fold several player ids into one (owner's «ادغام» in the players screen, and the one-time clean-up below).
 * Target = the id already linked to a site user (one only), else the one with the most plays.
 * Returns the target id, or a WP_Error when the ids belong to different site users.
 */
function kmpr_players_merge($ids)
{
    global $wpdb;
    $ids = array_values(array_unique(array_filter(array_map('strtolower', (array) $ids), 'kmpr_acct_uuid_ok')));
    if (count($ids) < 2 || !function_exists('kmpr_games_players_table')) {
        return new WP_Error('few', 'دست‌کم دو بازیکن انتخاب کن.');
    }
    $pt   = kmpr_games_players_table();
    $st   = kmpr_games_table();
    $in   = implode(',', array_fill(0, count($ids), '%s'));
    $rows = $wpdb->get_results($wpdb->prepare("SELECT player_id, user_id, plays_total FROM {$pt} WHERE player_id IN ({$in})", $ids), OBJECT_K); // phpcs:ignore
    $uids = array();
    foreach ($ids as $id) {
        $u = (int) ($rows[$id]->user_id ?? 0) ?: kmpr_acct_pid_owner($id);
        if (!$u) {
            $u = (int) $wpdb->get_var($wpdb->prepare("SELECT MAX(user_id) FROM {$st} WHERE player_id = %s", $id)); // phpcs:ignore
        }
        if ($u) {
            $uids[$u] = true;
        }
    }
    if (count($uids) > 1) {
        return new WP_Error('users', 'این بازیکن‌ها به حساب‌های مختلفی وصل‌اند و ادغام نمی‌شوند.');
    }
    $uid = $uids ? (int) key($uids) : 0;
    $to  = $uid ? kmpr_acct_pid($uid) : '';
    if (!$to) {
        usort($ids, fn($a, $b) => (int) ($rows[$b]->plays_total ?? 0) <=> (int) ($rows[$a]->plays_total ?? 0));
        $to = $ids[0];
    }
    if ($uid && !kmpr_acct_pid($uid)) {
        update_user_meta($uid, 'kmpr_pid', $to);
    }
    foreach ($ids as $id) {
        if ($id !== $to) {
            kmpr_acct_move_player($id, $to, $uid);
        }
    }
    if ($uid) {
        kmpr_acct_link($uid, $to); // name + user id on every row
    }
    delete_transient('kmpr_games_stats');
    delete_transient('kmpr_games_top_players');
    return $to;
}

/**
 * One-time clean-up (and re-runnable from the players screen): every site user that ended up with several player
 * ids (each browser made its own before the owner could sign in to the Game Center) becomes one player.
 */
function kmpr_players_unify_users()
{
    global $wpdb;
    if (!function_exists('kmpr_games_players_table')) {
        return 0;
    }
    $pt  = kmpr_games_players_table();
    $st  = kmpr_games_table();
    $map = array();
    foreach ((array) $wpdb->get_results("SELECT user_id, player_id FROM {$pt} WHERE user_id > 0 UNION SELECT DISTINCT user_id, player_id FROM {$st} WHERE user_id > 0") as $r) { // phpcs:ignore
        $map[(int) $r->user_id][strtolower($r->player_id)] = true;
    }
    $n = 0;
    foreach ($map as $uid => $pids) {
        if (!get_userdata($uid)) {
            continue;
        }
        $pids = array_keys($pids);
        if ($own = kmpr_acct_pid($uid)) {
            $pids[] = $own;
        }
        $pids = array_values(array_unique(array_filter($pids, fn($p) => in_array(kmpr_acct_pid_owner($p), array(0, $uid), true))));
        if (count($pids) > 1 && !is_wp_error(kmpr_players_merge($pids))) {
            $n++;
        } elseif (count($pids) === 1 && !kmpr_acct_pid($uid)) {
            kmpr_acct_link($uid, $pids[0]);
        }
    }
    return $n;
}

add_action('admin_init', function () {
    if (get_option('kmpr_players_unified') === '1' || !current_user_can('manage_options') || wp_doing_ajax()) {
        return;
    }
    update_option('kmpr_players_unified', '1', false);
    kmpr_players_unify_users();
});

/**
 * One-time (owner's request, 2026-12-03): everything the owner played as «oRoD» or «کوروش محمدپور» — on any
 * browser, signed in or not — becomes the owner's single account player. Rows linked to another user are untouched.
 */
function kmpr_players_merge_owner()
{
    global $wpdb;
    if (!function_exists('kmpr_games_players_table')) {
        return 0;
    }
    $names = array('orod', 'کوروش محمدپور');
    $owner = 0;
    foreach (get_users(array('role' => 'administrator', 'fields' => array('ID', 'display_name'))) as $u) {
        if (in_array(mb_strtolower(trim($u->display_name)), $names, true)) {
            $owner = (int) $u->ID;
            break;
        }
    }
    if (!$owner) {
        $admins = get_users(array('role' => 'administrator', 'number' => 1, 'orderby' => 'ID', 'fields' => 'ID'));
        $owner  = $admins ? (int) $admins[0] : 0;
    }
    if (!$owner) {
        return 0;
    }
    $pt  = kmpr_games_players_table();
    $in  = implode(',', array_fill(0, count($names), '%s'));
    $ids = $wpdb->get_col($wpdb->prepare("SELECT player_id FROM {$pt} WHERE LOWER(TRIM(nickname)) IN ({$in}) AND (user_id IS NULL OR user_id = 0 OR user_id = %d)", array_merge($names, array($owner)))); // phpcs:ignore
    $ids = array_merge($ids, $wpdb->get_col($wpdb->prepare("SELECT player_id FROM {$pt} WHERE user_id = %d", $owner))); // phpcs:ignore
    $ids = array_values(array_unique(array_filter(array_map('strtolower', $ids), fn($p) => kmpr_acct_uuid_ok($p) && in_array(kmpr_acct_pid_owner($p), array(0, $owner), true))));
    if (!$ids) {
        return 0;
    }
    $to = kmpr_acct_pid($owner);
    if (!$to) {
        usort($ids, fn($a, $b) => (int) $wpdb->get_var($wpdb->prepare("SELECT plays_total FROM {$pt} WHERE player_id = %s", $b)) <=> (int) $wpdb->get_var($wpdb->prepare("SELECT plays_total FROM {$pt} WHERE player_id = %s", $a))); // phpcs:ignore
        $to = $ids[0];
        update_user_meta($owner, 'kmpr_pid', $to);
    }
    $n = 0;
    foreach ($ids as $id) {
        if ($id !== $to) {
            kmpr_acct_move_player($id, $to, $owner);
            $n++;
        }
    }
    kmpr_acct_link($owner, $to);
    delete_transient('kmpr_games_stats');
    delete_transient('kmpr_games_top_players');
    return $n;
}

add_action('admin_init', function () {
    if (get_option('kmpr_owner_players_merged') === '1' || !current_user_can('manage_options') || wp_doing_ajax()) {
        return;
    }
    update_option('kmpr_owner_players_merged', '1', false);
    kmpr_players_merge_owner();
}, 20);

/**
 * Never lose a paid subscription: any write to the members list re-keys aliased device uuids to the account's
 * player id, adding the remaining time of both (also covers a Zarinpal payment that completes after linking).
 */
add_filter('pre_update_option_kmpr_sub_members', function ($value) {
    $alias = get_option(KMPR_ACCT_ALIAS, array());
    if (!is_array($value) || !is_array($alias) || !$alias) {
        return $value;
    }
    $now = time();
    foreach (array_keys($value) as $pid) {
        if (!isset($alias[$pid])) {
            continue;
        }
        $to = kmpr_acct_pid((int) $alias[$pid]);
        if (!$to || $to === $pid) {
            continue;
        }
        $old  = $value[$pid];
        $cur  = $value[$to] ?? null;
        $left = max(0, (int) ($old['until'] ?? 0) - $now);
        if ($cur) {
            $cur['until'] = max($now, (int) $cur['until']) + $left;
            $cur['since'] = min((int) ($cur['since'] ?? $now), (int) ($old['since'] ?? $now));
        } else {
            $cur = $old;
        }
        $value[$to] = $cur;
        unset($value[$pid]);
    }
    return $value;
});

/* =========================================================================
 * Logged-in game requests always act as the account's player
 * ====================================================================== */
add_filter('rest_request_before_callbacks', function ($response, $handler, $request) {
    if (!preg_match('#^/kmpr/v1/(games|arcade)/#', $request->get_route())) {
        return $response;
    }
    $sent = strtolower((string) $request->get_param('player_id'));
    if (!kmpr_acct_on() || !is_user_logged_in()) {
        // A device whose player the owner merged into another one keeps playing as the merged player.
        $to = kmpr_acct_uuid_ok($sent) ? kmpr_player_merged_to($sent) : '';
        if ($to) {
            $request->set_param('player_id', $to);
        }
        return $response;
    }
    $uid = get_current_user_id();
    $pid = kmpr_acct_pid($uid);
    if (!$pid && kmpr_acct_uuid_ok($sent)) {
        $pid = kmpr_acct_link($uid, $sent); // first game request of this user: this device's id becomes theirs
    }
    if (!$pid) {
        return $response;
    }
    if ($request->get_param('player_id') !== null) {
        $request->set_param('player_id', $pid);
    }
    if ($request->get_param('nickname') !== null && $request->get_route() !== '/kmpr/v1/games/profile') { // the profile form is the only place that changes it
        $request->set_param('nickname', kmpr_acct_game_name($uid));
    }
    return $response;
}, 10, 3);

/* =========================================================================
 * Sessions, wp-admin lock-out, admin bar (visitor accounts only)
 * ====================================================================== */
add_filter('auth_cookie_expiration', function ($expiration, $user_id, $remember) {
    if (!kmpr_acct_is_visitor($user_id)) {
        return $expiration; // owner / editors keep their own policy
    }
    return $remember ? kmpr_acct_session_days() * DAY_IN_SECONDS : 2 * DAY_IN_SECONDS;
}, 20, 3);

add_action('admin_init', function () {
    if (wp_doing_ajax() || !is_user_logged_in() || !kmpr_acct_is_visitor(wp_get_current_user())) {
        return;
    }
    wp_safe_redirect(home_url('/account/'));
    exit;
}, 1);

add_filter('show_admin_bar', function ($show) {
    return (is_user_logged_in() && kmpr_acct_is_visitor(wp_get_current_user())) ? false : $show;
}, 20);

/* =========================================================================
 * REST API kmpr/v1/account/*
 * ====================================================================== */

/** CSRF guard for every account call: custom header (forces CORS preflight) + same-origin Origin/Referer. */
function kmpr_acct_guard(WP_REST_Request $req)
{
    if ($req->get_header('x_kmpr_acct') !== '1') {
        return false;
    }
    $origin = (string) ($req->get_header('origin') ?: $req->get_header('referer'));
    if ($origin === '') {
        return true; // same-origin GET/POST from old browsers; the custom header already blocks cross-site
    }
    return wp_parse_url($origin, PHP_URL_HOST) === wp_parse_url(home_url(), PHP_URL_HOST);
}

function kmpr_acct_perm_public(WP_REST_Request $req)
{
    return kmpr_acct_guard($req) ? true : new WP_Error('forbidden', 'درخواست نامعتبر.', array('status' => 403));
}

function kmpr_acct_perm_user(WP_REST_Request $req)
{
    if (!kmpr_acct_guard($req)) {
        return new WP_Error('forbidden', 'درخواست نامعتبر.', array('status' => 403));
    }
    if (!is_user_logged_in()) {
        return new WP_Error('login', 'ابتدا وارد حساب شو.', array('status' => 401));
    }
    return true; // owner / editors too: one site user = one player everywhere
}

add_action('rest_api_init', function () {
    if (!kmpr_acct_on()) {
        return; // master switch off → every account route is a 404
    }
    $ns  = 'kmpr/v1';
    $pub = 'kmpr_acct_perm_public';
    $usr = 'kmpr_acct_perm_user';
    $r   = function ($path, $method, $cb, $perm) use ($ns) {
        register_rest_route($ns, '/account/' . $path, array('methods' => $method, 'callback' => $cb, 'permission_callback' => $perm));
    };
    $r('register', 'POST', 'kmpr_acct_rest_register', $pub);
    $r('login', 'POST', 'kmpr_acct_rest_login', $pub);
    $r('reset/request', 'POST', 'kmpr_acct_rest_reset_request', $pub);
    $r('reset/confirm', 'POST', 'kmpr_acct_rest_reset_confirm', $pub);
    $r('logout', 'POST', 'kmpr_acct_rest_logout', $usr);
    $r('me', 'GET', 'kmpr_acct_rest_me', $usr);
    $r('sync', 'POST', 'kmpr_acct_rest_sync', $usr);
    $r('profile', 'POST', 'kmpr_acct_rest_profile', $usr);
    $r('password', 'POST', 'kmpr_acct_rest_password', $usr);
});

function kmpr_acct_no_store($data, $status = 200)
{
    $res = new WP_REST_Response($data, $status);
    $res->header('Cache-Control', 'no-store, private');
    return $res;
}

/** Shared tail of register + login: cookie, device link, merged data. */
function kmpr_acct_session_start($user, WP_REST_Request $req, $remember)
{
    wp_set_current_user($user->ID);
    wp_set_auth_cookie($user->ID, (bool) $remember, is_ssl());
    do_action('kmpr_acct_session', $user);
    $pid  = kmpr_acct_link($user->ID, (string) $req->get_param('pid'));
    $data = kmpr_acct_merge(kmpr_acct_get_data($user->ID), $req->get_param('data'));
    kmpr_acct_save_data($user->ID, $data);
    update_user_meta($user->ID, 'kmpr_last_login', time());
    return kmpr_acct_no_store(array('ok' => true, 'user' => kmpr_acct_user_public($user), 'pid' => $pid, 'data' => $data));
}

function kmpr_acct_rest_register(WP_REST_Request $req)
{
    if (trim((string) $req->get_param('website')) !== '') {
        return kmpr_acct_no_store(array('ok' => true, 'pending' => true)); // honeypot: pretend, store nothing
    }
    $ip = kmpr_acct_ip_key();
    if (kmpr_acct_count('reg', $ip, HOUR_IN_SECONDS) > 5) {
        return kmpr_acct_err('ثبت‌نام‌های زیادی از این شبکه انجام شده؛ کمی بعد دوباره تلاش کن.', 429, 'rate');
    }
    // Only three things: name + e-mail (= login, never changes) + password. Mobile is no longer asked.
    $name  = kmpr_acct_clean_name($req->get_param('name'));
    $pw    = kmpr_acct_pw_norm((string) $req->get_param('password'));
    $email = strtolower(sanitize_email(trim(function_exists('kmpr_latin_digits') ? kmpr_latin_digits((string) $req->get_param('email')) : (string) $req->get_param('email'))));
    if (mb_strlen($name) < 2) {
        return kmpr_acct_err('نامت را بنویس (دست‌کم ۲ حرف).', 400, 'name');
    }
    if (!is_email($email)) {
        return kmpr_acct_err('ایمیل درست نیست؛ مثل name@gmail.com بنویس.', 400, 'email');
    }
    if ($problem = kmpr_acct_password_problem($pw)) {
        return kmpr_acct_err($problem, 400, 'password');
    }
    $device = strtolower((string) $req->get_param('pid'));
    $held   = kmpr_name_holder(kmpr_name_key($name)); // the name in the games is one of a kind; this device's own name is fine
    if (kmpr_name_reserved(kmpr_name_key($name)) || ($held && $held['player_id'] !== (kmpr_player_merged_to($device) ?: $device) && !kmpr_name_lapsed($held))) {
        return kmpr_name_error_response(kmpr_name_taken_error($name));
    }
    // Clear message (registration is IP rate-limited, so this is not a cheap way to probe e-mails).
    if (email_exists($email)) {
        return kmpr_acct_err('با این ایمیل قبلاً حساب ساخته شده؛ از «ورود» وارد شو یا رمز را بازیابی کن.', 409, 'taken');
    }
    if (($now = get_current_user_id()) && kmpr_acct_is_light($now)) {
        return kmpr_link_rest_secure($req); // connected without an e-mail address: the same account gets one
    }
    $user_login = 'p' . strtolower(wp_generate_password(9, false, false)); // internal only; people log in with the e-mail
    while (username_exists($user_login)) {
        $user_login = 'p' . strtolower(wp_generate_password(9, false, false));
    }
    $uid = wp_insert_user(array(
        'user_login'   => $user_login,
        'user_pass'    => $pw,
        'user_email'   => $email,
        'display_name' => $name,
        'nickname'     => $name,
        'first_name'   => $name,
        'role'         => 'subscriber',
    ));
    if (is_wp_error($uid)) {
        return kmpr_acct_err('ساخت حساب ممکن نشد. دوباره تلاش کن.', 400, 'insert');
    }
    update_user_meta($uid, 'kmpr_acct', time());
    update_user_meta($uid, 'show_admin_bar_front', 'false');
    do_action('kmpr_acct_registered', $uid);
    kmpr_owner_news('signup', 'حساب تازه: ' . $name, 'در سایت ثبت‌نام کرد.', 'players/');

    if (kmpr_acct_opt('acct_notify_signup', 1) && function_exists('kmpr_tg_token') && kmpr_tg_token() && function_exists('kmpr_tg_send')) {
        $total = count_users()['avail_roles']['subscriber'] ?? 0;
        kmpr_tg_send('👤 <b>ثبت‌نام جدید در سایت</b>' . "\n" . 'نام: ' . esc_html($name) . "\n" . 'ایمیل: ' . esc_html($email) . "\n" . 'تعداد حساب‌ها: ' . (int) $total);
    }
    return kmpr_acct_session_start(get_userdata($uid), $req, $req->get_param('remember') !== false);
}

function kmpr_acct_rest_login(WP_REST_Request $req)
{
    if (trim((string) $req->get_param('website')) !== '') {
        return kmpr_acct_err('نام کاربری یا رمز عبور درست نیست.', 401, 'invalid');
    }
    $generic = 'نام کاربری یا رمز عبور درست نیست.';
    $ip      = kmpr_acct_ip_key();
    $parsed  = kmpr_acct_parse_login($req->get_param('login'));
    $acctkey = $parsed ? $parsed[1] : strtolower(trim((string) $req->get_param('login')));
    // Limits are checked before the password, so a locked account never reveals a correct guess.
    if (kmpr_acct_count('lip', $ip, 15 * MINUTE_IN_SECONDS, false) >= 20 || kmpr_acct_count('lac', $acctkey, 15 * MINUTE_IN_SECONDS, false) >= 6) {
        return kmpr_acct_err('تلاش‌های ناموفق زیاد بود؛ ۱۵ دقیقه بعد دوباره امتحان کن یا رمز را بازیابی کن.', 429, 'rate');
    }
    $pw   = (string) $req->get_param('password');
    $user = kmpr_acct_find_user($parsed);
    $ok   = false;
    // Any site user may sign in here (the owner too, so their games are one player as well); visitor-only
    // policies (session length, wp-admin lock-out) still apply to visitor accounts only.
    if ($user) {
        $ok = kmpr_acct_pw_check($pw, $user) !== false;
    } else {
        wp_hash_password(wp_generate_password(12, false)); // same hashing cost on the miss path (no user enumeration)
    }
    if (!$ok) {
        kmpr_acct_count('lip', $ip, 15 * MINUTE_IN_SECONDS);
        kmpr_acct_count('lac', $acctkey, 15 * MINUTE_IN_SECONDS);
        return kmpr_acct_err($generic, 401, 'invalid');
    }
    kmpr_acct_reset_count('lac', $acctkey);
    $user = get_userdata($user->ID); // fresh hash after a possible upgrade
    if (function_exists('wp_password_needs_rehash') && wp_password_needs_rehash($user->user_pass, $user->ID)) {
        wp_set_password(kmpr_acct_pw_norm($pw), $user->ID);
    }
    // This device was connected without an e-mail address: what it had goes into the account that was just opened.
    if (get_current_user_id()) {
        kmpr_link_fold(get_current_user_id(), $user->ID);
    }
    do_action('wp_login', $user->user_login, $user);
    return kmpr_acct_session_start($user, $req, (bool) $req->get_param('remember'));
}

function kmpr_acct_rest_logout(WP_REST_Request $req)
{
    wp_logout();
    return kmpr_acct_no_store(array('ok' => true));
}

function kmpr_acct_rest_me(WP_REST_Request $req)
{
    $u = wp_get_current_user();
    return kmpr_acct_no_store(array('ok' => true, 'user' => kmpr_acct_user_public($u), 'pid' => kmpr_acct_pid($u->ID), 'data' => kmpr_acct_get_data($u->ID)));
}

function kmpr_acct_rest_sync(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    if (kmpr_acct_count('sync', (string) $uid, MINUTE_IN_SECONDS) > 30) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    $in = $req->get_param('data');
    if (strlen((string) wp_json_encode($in)) > KMPR_ACCT_DATA_MAX) {
        return kmpr_acct_err('داده‌ها بیش از حد بزرگ است.', 413, 'size');
    }
    $device = strtolower((string) $req->get_param('pid'));
    $pid    = kmpr_acct_pid($uid);
    if (!$pid || ($device !== '' && $device !== $pid)) {
        $pid = kmpr_acct_link($uid, $device); // device id changed (e.g. recovery code import) → fold it in
    }
    $data = kmpr_acct_merge(kmpr_acct_get_data($uid), $in);
    if (!kmpr_acct_save_data($uid, $data)) {
        return kmpr_acct_err('داده‌ها بیش از حد بزرگ است.', 413, 'size');
    }
    return kmpr_acct_no_store(array('ok' => true, 'pid' => $pid, 'data' => $data));
}

function kmpr_acct_rest_profile(WP_REST_Request $req)
{
    global $wpdb;
    $u = wp_get_current_user();
    if (kmpr_acct_count('prof', (string) $u->ID, HOUR_IN_SECONDS) > 30) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    if ($req->get_param('name') !== null) {
        $name = kmpr_acct_clean_name($req->get_param('name'));
        if (mb_strlen($name) < 2) {
            return kmpr_acct_err('نام باید دست‌کم ۲ حرف باشد.', 400, 'name');
        }
        $pid   = kmpr_acct_pid($u->ID) ?: kmpr_acct_link($u->ID, '');
        $named = $name === kmpr_acct_game_name($u) ? true : kmpr_name_choose($pid, $name);
        if (is_wp_error($named)) {
            return kmpr_name_error_response($named);
        }
        wp_update_user(array('ID' => $u->ID, 'display_name' => $name, 'nickname' => $name));
        delete_user_meta($u->ID, 'kmpr_game_nick'); // one name again: the one just written
        if (function_exists('kmpr_games_table')) {
            $wpdb->update(kmpr_games_table(), array('nickname' => $name), array('user_id' => $u->ID));
        }
        if (function_exists('kmpr_games_players_table')) {
            $wpdb->update(kmpr_games_players_table(), array('nickname' => $name), array('user_id' => $u->ID));
        }
        delete_transient('kmpr_games_top_players');
    }
    if ($req->get_param('email') !== null) {
        $email = sanitize_email((string) $req->get_param('email'));
        if ($email !== '' && !is_email($email)) {
            return kmpr_acct_err('ایمیل معتبر نیست.', 400, 'email');
        }
        if ($u->user_email !== '') {
            return kmpr_acct_err('ایمیل حساب قابل تغییر نیست.', 400, 'email_locked');
        }
        $other = $email !== '' ? email_exists($email) : false;
        if ($email === '' || ($other && (int) $other !== $u->ID)) {
            return kmpr_acct_err('این ایمیل قابل استفاده نیست.', 400, 'email');
        }
        if (kmpr_acct_pw_check((string) $req->get_param('password'), $u) === false) {
            return kmpr_acct_err('برای تغییر ایمیل، رمز فعلی را درست وارد کن.', 403, 'password');
        }
        wp_update_user(array('ID' => $u->ID, 'user_email' => $email));
    }
    do_action('kmpr_acct_profile_update', $u->ID, $req);
    return kmpr_acct_no_store(array('ok' => true, 'user' => kmpr_acct_user_public(get_userdata($u->ID))));
}

function kmpr_acct_rest_password(WP_REST_Request $req)
{
    $u = wp_get_current_user();
    if (kmpr_acct_count('pwc', (string) $u->ID, 15 * MINUTE_IN_SECONDS) > 6) {
        return kmpr_acct_err('تلاش‌های زیاد؛ کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    if (kmpr_acct_pw_check((string) $req->get_param('current'), $u) === false) {
        return kmpr_acct_err('رمز فعلی درست نیست.', 403, 'password');
    }
    $new = kmpr_acct_pw_norm((string) $req->get_param('password'));
    if ($problem = kmpr_acct_password_problem($new)) {
        return kmpr_acct_err($problem, 400, 'weak');
    }
    wp_set_password($new, $u->ID);                       // also logs out every other device
    WP_Session_Tokens::get_instance($u->ID)->destroy_all();
    wp_set_current_user($u->ID);
    wp_set_auth_cookie($u->ID, true, is_ssl());
    return kmpr_acct_no_store(array('ok' => true));
}

function kmpr_acct_rest_reset_request(WP_REST_Request $req)
{
    $done = kmpr_acct_no_store(array('ok' => true, 'message' => 'اگر حسابی با این مشخصات و یک ایمیل ثبت‌شده وجود داشته باشد، لینک تغییر رمز به آن ایمیل فرستاده شد.'));
    if (trim((string) $req->get_param('website')) !== '') {
        return $done;
    }
    if (kmpr_acct_count('rip', kmpr_acct_ip_key(), HOUR_IN_SECONDS) > 5) {
        return kmpr_acct_err('درخواست‌های زیادی فرستادی؛ کمی بعد دوباره تلاش کن.', 429, 'rate');
    }
    $parsed = kmpr_acct_parse_login($req->get_param('login'));
    $user   = kmpr_acct_find_user($parsed);
    if (!$user || !kmpr_acct_is_visitor($user) || !$user->user_email || kmpr_acct_count('rac', (string) $user->ID, HOUR_IN_SECONDS) > 3) {
        return $done;
    }
    $key = get_password_reset_key($user);
    if (is_wp_error($key)) {
        return $done;
    }
    $url = add_query_arg(array('reset' => $key, 'u' => $user->ID), home_url('/account/'));
    wp_mail(
        $user->user_email,
        'تغییر رمز حساب — ' . wp_specialchars_decode(get_bloginfo('name'), ENT_QUOTES),
        "سلام {$user->display_name}،\n\nبرای انتخاب رمز تازه روی لینک زیر بزن (تا ۲۴ ساعت معتبر است):\n{$url}\n\nاگر این درخواست از طرف تو نبوده، این ایمیل را نادیده بگیر؛ رمزت عوض نمی‌شود."
    );
    do_action('kmpr_acct_reset_sent', $user->ID, $url); // hook for an SMS provider later
    return $done;
}

function kmpr_acct_rest_reset_confirm(WP_REST_Request $req)
{
    if (kmpr_acct_count('rcf', kmpr_acct_ip_key(), HOUR_IN_SECONDS) > 20) {
        return kmpr_acct_err('تلاش‌های زیاد؛ کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    $user = get_userdata((int) $req->get_param('u'));
    $bad  = kmpr_acct_err('این لینک معتبر نیست یا منقضی شده؛ دوباره درخواست بده.', 400, 'key');
    if (!$user || !kmpr_acct_is_visitor($user)) {
        return $bad;
    }
    $check = check_password_reset_key((string) $req->get_param('key'), $user->user_login);
    if (is_wp_error($check)) {
        return $bad;
    }
    $new = kmpr_acct_pw_norm((string) $req->get_param('password'));
    if ($problem = kmpr_acct_password_problem($new)) {
        return kmpr_acct_err($problem, 400, 'weak');
    }
    reset_password($user, $new);
    WP_Session_Tokens::get_instance($user->ID)->destroy_all();
    kmpr_acct_reset_count('lac', $user->user_login);
    kmpr_acct_reset_count('lac', strtolower($user->user_email));
    return kmpr_acct_no_store(array('ok' => true));
}

/* =========================================================================
 * /account/ page, header button, assets
 * ====================================================================== */
add_action('init', function () {
    add_rewrite_rule('^account/?$', 'index.php?kmpr_account=1', 'top');
    if (get_option('kmpr_acct_rewrite') !== '1') {
        flush_rewrite_rules(false);
        update_option('kmpr_acct_rewrite', '1', true);
    }
});
add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_account';
    return $vars;
});

function kmpr_is_account_page()
{
    return (bool) get_query_var('kmpr_account');
}

add_action('template_redirect', function () {
    if (!kmpr_is_account_page()) {
        return;
    }
    if (!kmpr_acct_on()) {
        global $wp_query;
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
        return;
    }
    nocache_headers();
});

add_filter('template_include', function ($template) {
    if (kmpr_is_account_page() && kmpr_acct_on()) {
        return get_template_directory() . '/template-parts/account/page.php';
    }
    return $template;
});

add_filter('wp_robots', function ($robots) {
    if (kmpr_is_account_page()) {
        $robots['noindex']  = true;
        $robots['nofollow'] = true;
    }
    return $robots;
});

/** Header entry point: `do_action('kmpr_account_button', 'site'|'games')`. */
add_action('kmpr_account_button', function ($where = 'site') {
    // Owner's choice: the login button lives only in the Game Center header, not the main site header.
    if (!kmpr_acct_on() || $where !== 'games') {
        return;
    }
    $user  = wp_get_current_user();
    $in    = $user->exists();
    $class = $where === 'games' ? 'ka-hbtn ka-hbtn--games' : 'ka-hbtn';
    if ($in) {
        printf(
            '<a href="%s" class="%s is-in" data-acct-btn aria-label="%s"><span class="ka-hbtn__av" aria-hidden="true">%s</span></a>',
            esc_url(home_url('/account/')),
            esc_attr($class),
            esc_attr('حساب کاربری: ' . $user->display_name),
            esc_html(kmpr_acct_initials($user->display_name))
        );
        return;
    }
    printf(
        '<a href="%s" class="%s" data-acct-open data-acct-btn aria-label="ورود یا ثبت‌نام"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span class="ka-hbtn__t">ورود</span></a>',
        esc_url(home_url('/account/')),
        esc_attr($class)
    );
});

add_action('wp_enqueue_scripts', function () {
    if (!kmpr_acct_on()) {
        return;
    }
    $dir  = get_template_directory();
    $uri  = get_template_directory_uri();
    $ver  = function ($f) use ($dir) {
        return file_exists($dir . $f) ? (string) filemtime($dir . $f) : KMPR_VERSION;
    };
    // In <head> + defer: runs before the (footer, deferred) games module, so the server copy is merged into
    // localStorage before any game reads the profile.
    wp_enqueue_script('kmpr-account', $uri . '/public/js/account.js', array(), $ver('/public/js/account.js'), array('in_footer' => false, 'strategy' => 'defer'));

    $user = wp_get_current_user();
    $cfg  = array(
        'rest'    => esc_url_raw(rest_url('kmpr/v1/account')),
        'ajax'    => esc_url_raw(admin_url('admin-ajax.php')),
        'page'    => esc_url_raw(home_url('/account/')),
        'friendsPage' => function_exists('kmpr_me_url') ? esc_url_raw(kmpr_me_url('friends')) : '',
        'games'   => esc_url_raw(get_post_type_archive_link('game') ?: home_url('/games/')),
        'keys'    => kmpr_acct_sync_keys(),
        'friends' => function_exists('kmpr_friends_on') && kmpr_friends_on(),
        'user'    => null,
    );
    if ($user->exists()) {
        $cfg['user']  = kmpr_acct_user_public($user);
        $cfg['nonce'] = wp_create_nonce('wp_rest');
        $cfg['pid']   = kmpr_acct_pid($user->ID);
        $cfg['data']  = kmpr_acct_get_data($user->ID);
        $cfg['invOff']  = function_exists('kmpr_inv_set') && kmpr_inv_set($user->ID)['off']; // wants no invitations: is not asked about notifications
        $cfg['visitor'] = true; // every signed-in user (owner included) has one synced player
        $cfg['owner']   = !kmpr_acct_is_visitor($user);
    }
    wp_add_inline_script('kmpr-account', 'window.kmprAccount=' . wp_json_encode($cfg) . ';', 'before');
}, 5);

/* =========================================================================
 * wp-admin › Users: mobile + games columns for visitor accounts
 * ====================================================================== */
add_filter('manage_users_columns', function ($cols) {
    if (!kmpr_acct_on()) {
        return $cols;
    }
    $cols['kmpr_mobile'] = 'موبایل';
    $cols['kmpr_games']  = 'بازی‌ها';
    return $cols;
});
add_filter('manage_users_custom_column', function ($out, $col, $uid) {
    if ($col === 'kmpr_mobile') {
        return esc_html((string) get_user_meta($uid, 'kmpr_mobile', true));
    }
    if ($col === 'kmpr_games') {
        if (!get_user_meta($uid, 'kmpr_acct', true)) {
            return '—';
        }
        $games = (array) (kmpr_acct_get_data($uid)['games'] ?? array());
        $plays = 0;
        foreach ($games as $g) {
            $plays += (int) ($g['plays'] ?? 0);
        }
        return esc_html(count($games) . ' بازی · ' . $plays . ' دست');
    }
    return $out;
}, 10, 3);
