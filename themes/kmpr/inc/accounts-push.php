<?php
/**
 * Web Push of the game center, own code: VAPID (RFC 8292), encryption aes128gcm (RFC 8291 / 8188), the devices of a member and
 * the sending. It knows nothing about games: inc/accounts-invites.php decides who gets what.
 *
 *  - Keys: option `kmpr_push_keys` (not autoloaded), made on first use. The private one never leaves the server and is never printed.
 *  - Devices: table {prefix}kmpr_push_subs, one row per browser (KMPR_PUSH_DEVICES per member). `sess` = hash of the login session
 *    that switched it on: signing out there ends it. A dead address (404 / 410) is removed by the next message to it.
 *  - `place`: '' = the game center (invitations), 'panel' = the owner's panel (inc/owner-panel/notices.php). Each asks only for its own.
 *  - Addresses: only https at the push services of the known browsers (kmpr_push_endpoint_ok), no redirects.
 *  - Sending: after the answer has gone to the browser (kmpr_push_queue → shutdown), all devices at once, a few seconds at most.
 * Tests: tools/game-qc/new-games/push-crypto.test.js, invites.test.js.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PUSH_DB      = '2';
const KMPR_PUSH_DEVICES = 6;
const KMPR_PUSH_KEEP    = 180; // days without a visit until a device is forgotten

function kmpr_push_table()
{
    return $GLOBALS['wpdb']->prefix . 'kmpr_push_subs';
}

add_action('init', 'kmpr_push_install');
function kmpr_push_install()
{
    if (get_option('kmpr_push_db') === KMPR_PUSH_DB) { // also without accounts: the owner's panel keeps its devices here
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_push_table() . " (
        id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
        user_id bigint(20) unsigned NOT NULL,
        ep_hash char(64) NOT NULL,
        endpoint text NOT NULL,
        p256dh varchar(100) NOT NULL,
        auth varchar(32) NOT NULL,
        sess char(64) NOT NULL DEFAULT '',
        place varchar(8) NOT NULL DEFAULT '',
        fails tinyint(3) unsigned NOT NULL DEFAULT 0,
        seen_at datetime NOT NULL,
        PRIMARY KEY  (id),
        UNIQUE KEY ep_hash (ep_hash),
        KEY user_id (user_id)
    ) {$wpdb->get_charset_collate()};");
    update_option('kmpr_push_db', KMPR_PUSH_DB, true);
}

/* ---------------------------------------------------------------- small tools */

function kmpr_b64u($bin)
{
    return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
}

/** '' when it is not base64url (or base64) of exactly $len bytes. */
function kmpr_b64u_in($s, $len)
{
    $b = is_string($s) && strlen($s) < 200 ? base64_decode(strtr(rtrim($s, '='), '-_', '+/'), true) : false;
    return $b !== false && strlen($b) === $len ? $b : '';
}

/** Public point (65 bytes, 04 || x || y) as a key openssl can use; null when it does not lie on the curve. */
function kmpr_push_point($raw)
{
    if (strlen($raw) !== 65 || $raw[0] !== "\x04") {
        return null;
    }
    $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $raw;
    $key = openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n");
    while (openssl_error_string()) { // a refused point must not stand in the log of the next caller
        continue;
    }
    return $key ?: null;
}

/** @return array|null a new P-256 pair: key (openssl), pub (65 bytes) */
function kmpr_push_pair()
{
    $key = openssl_pkey_new(array('curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC));
    $ec  = $key ? openssl_pkey_get_details($key)['ec'] ?? null : null;
    return $ec ? array('key' => $key, 'pub' => "\x04" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT)) : null;
}

/* ---------------------------------------------------------------- VAPID */

/** @return array|null pub (base64url), pem. Made once; the first writer wins. */
function kmpr_push_keys()
{
    static $keys = null;
    if ($keys !== null) {
        return $keys;
    }
    $was = get_option('kmpr_push_keys');
    if (!is_array($was) || empty($was['pem'])) {
        $pair = kmpr_push_pair();
        if (!$pair || !openssl_pkey_export($pair['key'], $pem)) {
            return null;
        }
        global $wpdb;
        $wpdb->query($wpdb->prepare("INSERT IGNORE INTO {$wpdb->options} (option_name, option_value, autoload) VALUES ('kmpr_push_keys', %s, 'off')", maybe_serialize(array('pub' => kmpr_b64u($pair['pub']), 'pem' => $pem))));
        $was = maybe_unserialize($wpdb->get_var("SELECT option_value FROM {$wpdb->options} WHERE option_name = 'kmpr_push_keys'"));
        wp_cache_delete('kmpr_push_keys', 'options');
        wp_cache_delete('notoptions', 'options');
    }
    return $keys = is_array($was) && !empty($was['pem']) ? $was : null;
}

/** ECDSA signature of openssl (DER) → r || s, 64 bytes. */
function kmpr_push_sig($der)
{
    $at  = 2;
    $out = '';
    for ($i = 0; $i < 2; $i++) {
        $len  = ord($der[$at + 1]);
        $out .= str_pad(ltrim(substr($der, $at + 2, $len), "\0"), 32, "\0", STR_PAD_LEFT);
        $at  += 2 + $len;
    }
    return $out;
}

/** Header «Authorization» for one push service. */
function kmpr_push_vapid($endpoint)
{
    static $made = array();
    $u    = wp_parse_url($endpoint);
    $aud  = $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : '');
    $keys = kmpr_push_keys();
    if (!$keys) {
        return '';
    }
    if (!isset($made[$aud])) {
        $jwt = kmpr_b64u('{"typ":"JWT","alg":"ES256"}') . '.' . kmpr_b64u(wp_json_encode(array('aud' => $aud, 'exp' => time() + 12 * HOUR_IN_SECONDS, 'sub' => home_url('/', 'https')), JSON_UNESCAPED_SLASHES));
        if (!openssl_sign($jwt, $der, $keys['pem'], OPENSSL_ALGO_SHA256)) {
            return '';
        }
        $made[$aud] = 'vapid t=' . $jwt . '.' . kmpr_b64u(kmpr_push_sig($der)) . ', k=' . $keys['pub'];
    }
    return $made[$aud];
}

/* ---------------------------------------------------------------- encryption (RFC 8291, one record of RFC 8188) */

/**
 * @param string $text   up to 3000 bytes
 * @param string $ua     public key of the browser, 65 bytes
 * @param string $auth   its secret, 16 bytes
 * @param array  $pair   sender's pair and $salt: only the test with the vector of the RFC gives them
 * @return string|null   body of the request
 */
function kmpr_push_encrypt($text, $ua, $auth, $pair = null, $salt = '')
{
    $peer = kmpr_push_point($ua);
    $pair = $pair ?: kmpr_push_pair();
    if (!$peer || !$pair || strlen($auth) !== 16 || strlen($text) > 3000) {
        return null;
    }
    $dh = openssl_pkey_derive($peer, $pair['key'], 32);
    if ($dh === false) {
        return null;
    }
    $salt  = $salt !== '' ? $salt : random_bytes(16);
    $ikm   = hash_hkdf('sha256', str_pad($dh, 32, "\0", STR_PAD_LEFT), 32, "WebPush: info\0" . $ua . $pair['pub'], $auth);
    $cek   = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
    $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);
    $tag   = '';
    $enc   = openssl_encrypt($text . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    return $enc === false ? null : $salt . pack('N', 4096) . chr(65) . $pair['pub'] . $enc . $tag;
}

/* ---------------------------------------------------------------- devices */

/** Address of the local fake push service of the tests. Needs a constant of a test plugin AND this computer: never on the real site. */
function kmpr_push_test_base()
{
    return defined('KMPR_PUSH_TEST') && wp_parse_url(home_url(), PHP_URL_HOST) === 'localhost' ? 'http://127.0.0.1:' . (int) KMPR_PUSH_TEST . '/' : '';
}

/** Chrome, Edge (new) and Samsung · Firefox · Edge / Windows · Safari. Nothing else is ever called. */
function kmpr_push_endpoint_ok($url)
{
    if (!is_string($url) || strlen($url) > 1024 || preg_match('/[^\x21-\x7e]/', $url)) {
        return false;
    }
    $test = kmpr_push_test_base();
    if ($test && strpos($url, $test) === 0) {
        return true;
    }
    return (bool) preg_match('~^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)/[^\s\\\\]+$~', $url);
}

function kmpr_push_session()
{
    $t = wp_get_session_token();
    return $t !== '' ? hash('sha256', $t) : '';
}

/** @param array $sub { endpoint, keys: { p256dh, auth } } as the browser gives it. False = refused. */
function kmpr_push_save($uid, $sub, $place = '', $sess = null)
{
    global $wpdb;
    $ep   = is_array($sub) ? ($sub['endpoint'] ?? '') : '';
    $keys = is_array($sub) && is_array($sub['keys'] ?? null) ? $sub['keys'] : array();
    $ua   = kmpr_b64u_in($keys['p256dh'] ?? '', 65);
    $auth = kmpr_b64u_in($keys['auth'] ?? '', 16);
    if (!$uid || !kmpr_push_endpoint_ok($ep) || $auth === '' || !kmpr_push_point($ua)) {
        return false;
    }
    $t = kmpr_push_table();
    // One browser = one row: whoever signs in there last has it.
    $done = $wpdb->query($wpdb->prepare(
        "INSERT INTO {$t} (user_id, ep_hash, endpoint, p256dh, auth, sess, place, fails, seen_at) VALUES (%d, %s, %s, %s, %s, %s, %s, 0, %s)
        ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), p256dh = VALUES(p256dh), auth = VALUES(auth), sess = VALUES(sess), place = VALUES(place), fails = 0, seen_at = VALUES(seen_at)", // phpcs:ignore
        $uid,
        hash('sha256', $ep),
        $ep,
        kmpr_b64u($ua),
        kmpr_b64u($auth),
        $sess ?? kmpr_push_session(),
        $place,
        gmdate('Y-m-d H:i:s')
    ));
    if ($done === false) {
        return false;
    }
    $old = $wpdb->get_col($wpdb->prepare("SELECT id FROM {$t} WHERE user_id = %d AND place = %s ORDER BY seen_at DESC, id DESC LIMIT 50 OFFSET %d", $uid, $place, KMPR_PUSH_DEVICES)); // phpcs:ignore
    if ($old) {
        $wpdb->query("DELETE FROM {$t} WHERE id IN (" . implode(',', array_map('intval', $old)) . ')'); // phpcs:ignore
    }
    return true;
}

function kmpr_push_forget($uid, $endpoint)
{
    global $wpdb;
    $wpdb->delete(kmpr_push_table(), array('user_id' => $uid, 'ep_hash' => hash('sha256', (string) $endpoint)));
}

function kmpr_push_devices($uid, $place = '')
{
    global $wpdb;
    $rows = (array) $wpdb->get_results($wpdb->prepare('SELECT id, endpoint, p256dh, auth, sess FROM ' . kmpr_push_table() . ' WHERE user_id = %d AND place = %s ORDER BY seen_at DESC LIMIT %d', $uid, $place, KMPR_PUSH_DEVICES), ARRAY_A); // phpcs:ignore
    return $place === 'panel' ? kmpr_news_alive($uid, $rows) : $rows;
}

/* The next person at this browser must not get the invitations of the one who signed out. */
add_action('wp_logout', function ($uid = 0) {
    $s = kmpr_push_session();
    if ($uid && $s && get_option('kmpr_push_db')) {
        global $wpdb;
        $wpdb->delete(kmpr_push_table(), array('user_id' => (int) $uid, 'sess' => $s));
    }
});
/* A new password signs every device out. */
add_action('wp_set_password', function ($password, $uid) {
    if (get_option('kmpr_push_db')) {
        $GLOBALS['wpdb']->delete(kmpr_push_table(), array('user_id' => (int) $uid));
    }
}, 10, 2);
add_action('deleted_user', function ($uid) {
    if (get_option('kmpr_push_db')) {
        $GLOBALS['wpdb']->delete(kmpr_push_table(), array('user_id' => (int) $uid));
    }
});
add_action('kmpr_games_cleanup', function () {
    global $wpdb;
    if (get_option('kmpr_push_db')) {
        $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_push_table() . ' WHERE seen_at < %s', gmdate('Y-m-d H:i:s', time() - KMPR_PUSH_KEEP * DAY_IN_SECONDS))); // phpcs:ignore
    }
});

/* ---------------------------------------------------------------- sending */

/**
 * A message for every device of $uid, sent when the answer of this request is out.
 * @param string $topic a newer message with the same one replaces the older one that was not delivered yet (≤ 32 letters)
 */
function kmpr_push_queue($uid, $data, $ttl, $topic, $place = '')
{
    global $kmpr_push_jobs;
    if (!$kmpr_push_jobs) {
        $kmpr_push_jobs = array();
        add_action('shutdown', 'kmpr_push_flush', 100);
    }
    $kmpr_push_jobs[] = array('to' => (int) $uid, 'data' => $data, 'ttl' => (int) $ttl, 'topic' => $topic, 'until' => time() + $ttl, 'place' => $place);
}

function kmpr_push_flush()
{
    global $kmpr_push_jobs;
    $jobs           = (array) $kmpr_push_jobs;
    $kmpr_push_jobs = null;
    if (!$jobs) {
        return;
    }
    if (PHP_SAPI === 'cli' || wp_doing_cron()) {
        // nobody waits for this one
    } elseif (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } elseif (function_exists('litespeed_finish_request')) {
        litespeed_finish_request();
    } else { // this server cannot answer first and work on: a request of its own does it
        wp_schedule_single_event(time(), 'kmpr_push_later', array($jobs));
        spawn_cron();
        return;
    }
    ignore_user_abort(true);
    kmpr_push_deliver($jobs);
}
add_action('kmpr_push_later', 'kmpr_push_deliver');

/** @return array HTTP status per device id (0 = no answer) */
function kmpr_push_deliver($jobs)
{
    global $wpdb;
    $req = array();
    foreach ((array) $jobs as $j) {
        $left = (int) $j['until'] - time();
        if ($left < 5) {
            continue;
        }
        $text = wp_json_encode($j['data'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        foreach (kmpr_push_devices($j['to'], $j['place'] ?? '') as $d) {
            if (!empty($j['only']) && (int) $d['id'] !== $j['only']) {
                continue;
            }
            $body = kmpr_push_endpoint_ok($d['endpoint']) ? kmpr_push_encrypt($text, kmpr_b64u_in($d['p256dh'], 65), kmpr_b64u_in($d['auth'], 16)) : null;
            $sign = $body !== null ? kmpr_push_vapid($d['endpoint']) : '';
            if ($sign === '') {
                continue;
            }
            $req[(int) $d['id']] = array(
                'url'     => $d['endpoint'],
                'type'    => 'POST',
                'data'    => $body,
                'headers' => array('Authorization' => $sign, 'Content-Encoding' => 'aes128gcm', 'Content-Type' => 'application/octet-stream', 'TTL' => (string) min($left, (int) $j['ttl']), 'Urgency' => 'high', 'Topic' => $j['topic']),
            );
        }
    }
    if (!$req) {
        return array();
    }
    $out = array();
    try {
        $res = \WpOrg\Requests\Requests::request_multiple($req, array('timeout' => 7, 'connect_timeout' => 4, 'follow_redirects' => false, 'data_format' => 'body', 'useragent' => 'kmpr-push', 'verify' => ABSPATH . WPINC . '/certificates/ca-bundle.crt'));
    } catch (\Throwable $e) {
        $res = array();
    }
    $t = kmpr_push_table();
    foreach ($req as $id => $x) {
        $code     = isset($res[$id]) && $res[$id] instanceof \WpOrg\Requests\Response ? (int) $res[$id]->status_code : 0;
        $out[$id] = $code;
        if ($code === 404 || $code === 410) {
            $wpdb->delete($t, array('id' => $id)); // the browser gave this address up
        } elseif ($code >= 200 && $code < 300) {
            $wpdb->query($wpdb->prepare("UPDATE {$t} SET fails = 0 WHERE id = %d AND fails > 0", $id)); // phpcs:ignore
        } elseif ($code >= 400 && $code < 500 && $code !== 429) { // refused; no answer at all is the network and says nothing about the device
            $wpdb->query($wpdb->prepare("UPDATE {$t} SET fails = fails + 1 WHERE id = %d", $id)); // phpcs:ignore
            $wpdb->query($wpdb->prepare("DELETE FROM {$t} WHERE id = %d AND fails > 4", $id)); // phpcs:ignore
        }
    }
    kmpr_push_note($out);
    return $out;
}

/** Counters for the owner: does this server reach the push services at all? */
function kmpr_push_note($codes)
{
    $s = (array) get_option('kmpr_push_stats', array());
    foreach ($codes as $c) {
        $k     = $c >= 200 && $c < 300 ? 'ok' : ($c === 404 || $c === 410 ? 'gone' : ($c ? 'no' : 'net'));
        $s[$k] = (int) ($s[$k] ?? 0) + 1;
        if ($k === 'ok' || $k === 'net') {
            $s['at_' . $k] = time();
        }
    }
    update_option('kmpr_push_stats', $s, false);
}

add_filter('acf/load_field/key=field_kmpr_push_note', function ($f) {
    $s = (array) get_option('kmpr_push_stats', array());
    $n = fn($k) => number_format_i18n((int) ($s[$k] ?? 0));
    $f['message'] = $s ? 'رسیده به سرویس مرورگرها: ' . $n('ok') . ' · دستگاه‌های رفته و پاک‌شده: ' . $n('gone') . ' · ردشده: ' . $n('no') . ' · بدون جواب از شبکه: ' . $n('net')
        . ((int) ($s['at_net'] ?? 0) > (int) ($s['at_ok'] ?? 0) ? '<br><b>آخرین فرستادن جواب نگرفت؛ شاید هاست به سرویس اعلان گوگل، موزیلا یا اپل راه ندارد.</b>' : '') : 'هنوز اعلانی فرستاده نشده.';
    return $f;
});
