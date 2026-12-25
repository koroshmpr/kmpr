<?php
/**
 * Lobby chat («گپ لابی») — one public room for everybody in the game center.
 *
 * Kept small on purpose: a message lives KMPR_CHAT_HOURS hours, never more than KMPR_CHAT_MAX rows, 200 characters each.
 * Old rows go on the hourly `kmpr_games_cleanup` cron and with every 20th message.
 * - GET    kmpr/v1/games/chat?after=ID            → new messages + ids removed lately
 * - POST   kmpr/v1/games/chat {player_id, nickname, avatar, text}
 * - POST   kmpr/v1/games/chat/report {id, player_id}   KMPR_CHAT_REPORTS different people hide a message
 * - POST   kmpr/v1/games/chat/admin {do: delete|mute|close|open, id}   owner only
 * No links, phone numbers or swear words; the owner's messages carry a badge, so nobody can pose as the owner.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_CHAT_HOURS   = 24;
const KMPR_CHAT_MAX     = 200;
const KMPR_CHAT_LEN     = 200;
const KMPR_CHAT_REPORTS = 3;

function kmpr_chat_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_chat';
}

add_action('init', function () {
    if (get_option('kmpr_chat_db') === '1') {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_chat_table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  pid char(10) NOT NULL,
  nick varchar(32) NOT NULL DEFAULT '',
  avatar varchar(16) NOT NULL DEFAULT '',
  txt varchar(255) NOT NULL DEFAULT '',
  own tinyint(1) NOT NULL DEFAULT 0,
  gone int(10) unsigned NOT NULL DEFAULT 0,
  flags varchar(80) NOT NULL DEFAULT '',
  ip char(16) NOT NULL DEFAULT '',
  at int(10) unsigned NOT NULL,
  PRIMARY KEY  (id),
  KEY gone (gone)
) {$wpdb->get_charset_collate()};");
    update_option('kmpr_chat_db', '1', true);
}, 7);

function kmpr_chat_on()
{
    return get_option('kmpr_chat_off') !== '1';
}

/** Same letters, no diacritics, no half-spaces, stretched letters shortened: what the filters look at. */
function kmpr_chat_plain($t)
{
    $t = strtr(mb_strtolower($t), array('ي' => 'ی', 'ى' => 'ی', 'ك' => 'ک', 'ة' => 'ه', 'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', "\u{200c}" => '', 'ـ' => ''));
    $t = preg_replace('/[\x{064B}-\x{0652}\x{0670}]/u', '', $t);
    return preg_replace('/(.)\1{2,}/u', '$1', $t);
}

/** '' = fine, else why the message is refused. */
function kmpr_chat_refuse($text)
{
    $plain = kmpr_chat_plain($text);
    if (preg_match('~https?:|www\.|t\.me|(^|\s)@\w{3,}|[a-z0-9-]{2,}\.(com|ir|net|org|io|me|xyz|shop|link|app|co|ru|info)\b~iu', $plain)) {
        return 'لینک و آیدی را نمی‌شود اینجا فرستاد.';
    }
    $digits = strtr($plain, array_combine(array('۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'), array_merge(range(0, 9), range(0, 9))));
    if (preg_match('/\d{7,}/', preg_replace('/(?<=\d)[\s\-_.]+(?=\d)/u', '', $digits))) {
        return 'شماره نفرست؛ اینجا همه پیام‌ها را می‌بینند.';
    }
    // whole words, with the usual endings
    $words = 'کیر|کص|کس ?کش|کسکش|کون|کونی|جنده|جنده ?ها|گاییدم|گایید|بگام|میگامت|کسخل|کصخل|کسشر|کصشر|کیری|حرومزاده|حرامزاده|مادر ?جنده|ننه ?ات|جاکش|دیوث|بیناموس|بی ?ناموس|پفیوز|لاشی|سگ ?پدر|پدر ?سگ|fuck\w*|bitch|dick|pussy|shit|kir|kos ?kesh|koskesh|jende|kiri|koni';
    if (preg_match('/(?<![\p{L}])(' . $words . ')(م|ت|ش|ی|ای|ها|های|هاش|و|ه)?(?![\p{L}])/u', $plain) || preg_match('/(?<![\p{L}])(' . $words . ')(?![\p{L}])/u', preg_replace('/(?<=\p{L})[\s.\-_*]+(?=\p{L}(?:[\s.\-_*]|$))/u', '', $plain))) {
        return 'این پیام مناسب اینجا نیست. جور دیگری بگو.';
    }
    return '';
}

function kmpr_chat_clean()
{
    global $wpdb;
    $t   = kmpr_chat_table();
    $cut = (int) $wpdb->get_var("SELECT id FROM {$t} ORDER BY id DESC LIMIT 1 OFFSET " . KMPR_CHAT_MAX); // phpcs:ignore
    $wpdb->query($wpdb->prepare("DELETE FROM {$t} WHERE at < %d OR id <= %d", time() - KMPR_CHAT_HOURS * HOUR_IN_SECONDS, $cut)); // phpcs:ignore
}
add_action('kmpr_games_cleanup', 'kmpr_chat_clean');

function kmpr_chat_row($r)
{
    return array(
        'id'     => (int) $r['id'],
        'player' => $r['pid'],
        'nick'   => $r['nick'],
        'avatar' => kmpr_game_avatar_clean($r['avatar']),
        'text'   => $r['txt'],
        'own'    => (bool) $r['own'],
        'at'     => (int) $r['at'],
    );
}

function kmpr_chat_list($after)
{
    global $wpdb;
    $t    = kmpr_chat_table();
    $old  = time() - KMPR_CHAT_HOURS * HOUR_IN_SECONDS;
    $rows = array_reverse((array) $wpdb->get_results($wpdb->prepare("SELECT * FROM {$t} WHERE id > %d AND gone = 0 AND at > %d ORDER BY id DESC LIMIT 60", $after, $old), ARRAY_A)); // phpcs:ignore
    $gone = $after ? array_map('intval', (array) $wpdb->get_col($wpdb->prepare("SELECT id FROM {$t} WHERE gone > %d", time() - 10 * MINUTE_IN_SECONDS))) : array(); // phpcs:ignore
    $res  = rest_ensure_response(array(
        'ok'   => true,
        'open' => kmpr_chat_on(),
        'rows' => array_map('kmpr_chat_row', $rows),
        'gone' => $gone,
        'now'  => time(),
        'mod'  => current_user_can('manage_options'),
    ));
    $res->header('Cache-Control', 'no-store');
    return $res;
}

function kmpr_chat_send(WP_REST_Request $req)
{
    global $wpdb;
    $boss = current_user_can('manage_options');
    if (!kmpr_chat_on() && !$boss) {
        return kmpr_game_error('گپ لابی فعلاً بسته است.', 403, 'closed');
    }
    $me = kmpr_room_player_input($req);
    if (is_wp_error($me)) {
        return kmpr_game_error($me->get_error_message(), 400, 'bad_player');
    }
    $text = trim(preg_replace('/\s+/u', ' ', wp_strip_all_tags((string) $req->get_param('text'))));
    $text = mb_substr(preg_replace('/[\x{202A}-\x{202E}\x{2066}-\x{2069}\p{Cc}]/u', '', $text), 0, KMPR_CHAT_LEN);
    if ($text === '') {
        return kmpr_game_error('چیزی ننوشته‌ای.', 400, 'empty');
    }
    if ($me['nick'] === 'مهمان') {
        return kmpr_game_error('اول برای خودت یک اسم بگذار.', 400, 'nick');
    }
    $pid = substr(hash('sha256', $me['pid']), 0, 10);
    $ip  = substr(kmpr_game_ip_hash(), 0, 16);
    if (get_transient('kmpr_chat_mute_' . $pid) || get_transient('kmpr_chat_mute_' . $ip)) {
        return kmpr_game_error('فعلاً نمی‌توانی اینجا پیام بفرستی.', 403, 'muted');
    }
    $no = kmpr_chat_refuse($text) ?: (kmpr_chat_refuse($me['nick']) ? 'اسمت مناسب گپ نیست؛ از پروفایل عوضش کن.' : '');
    if ($no !== '' && !$boss) {
        return kmpr_game_error($no, 400, 'refused');
    }
    $t    = kmpr_chat_table();
    $last = $wpdb->get_row($wpdb->prepare("SELECT txt, at FROM {$t} WHERE pid = %s ORDER BY id DESC LIMIT 1", $pid), ARRAY_A); // phpcs:ignore
    if ($last && time() - (int) $last['at'] < 2) {
        return kmpr_game_error('یک لحظه صبر کن، بعد بفرست.', 429, 'rate');
    }
    if ($last && $last['txt'] === $text && time() - (int) $last['at'] < 300) {
        return kmpr_game_error('همین را الان گفتی.', 409, 'twice');
    }
    if (!kmpr_room_rate('chat', 20, 3 * MINUTE_IN_SECONDS)) {
        return kmpr_game_error('کمی آهسته‌تر؛ چند دقیقه دیگر دوباره بنویس.', 429, 'rate');
    }
    $wpdb->insert($t, array('pid' => $pid, 'nick' => $me['nick'], 'avatar' => $me['avatar'], 'txt' => $text, 'own' => $boss ? 1 : 0, 'ip' => $ip, 'at' => time())); // ip = salted hash, for «mute» only; goes with the message
    $id = (int) $wpdb->insert_id;
    if (!$id) {
        return kmpr_game_error('پیام فرستاده نشد؛ دوباره بزن.', 500, 'db');
    }
    if ($id % 20 === 0) {
        kmpr_chat_clean();
    }
    return kmpr_chat_list((int) $req->get_param('after'));
}

function kmpr_chat_report(WP_REST_Request $req)
{
    global $wpdb;
    if (!kmpr_room_rate('chatrep', 10, 10 * MINUTE_IN_SECONDS)) {
        return kmpr_game_error('کمی آهسته‌تر!', 429, 'rate');
    }
    $t   = kmpr_chat_table();
    $row = $wpdb->get_row($wpdb->prepare("SELECT id, flags, own FROM {$t} WHERE id = %d AND gone = 0", (int) $req->get_param('id')), ARRAY_A); // phpcs:ignore
    if ($row && !$row['own']) {
        $who = array_filter(explode(',', $row['flags']));
        $who[] = substr(kmpr_game_ip_hash(), 0, 8); // one vote per connection
        $who = array_slice(array_unique($who), 0, 8);
        $wpdb->update($t, array('flags' => implode(',', $who), 'gone' => count($who) >= KMPR_CHAT_REPORTS ? time() : 0), array('id' => $row['id']));
    }
    return array('ok' => true);
}

function kmpr_chat_admin(WP_REST_Request $req)
{
    global $wpdb;
    $t  = kmpr_chat_table();
    $id = (int) $req->get_param('id');
    switch ((string) $req->get_param('do')) {
        case 'delete':
            $wpdb->update($t, array('gone' => time()), array('id' => $id));
            break;
        case 'mute': // a day of silence, and everything this player said goes
            $row = $wpdb->get_row($wpdb->prepare("SELECT pid, ip, own FROM {$t} WHERE id = %d", $id), ARRAY_A); // phpcs:ignore
            if ($row && !$row['own']) {
                foreach (array_filter(array($row['pid'], $row['ip'])) as $k) {
                    set_transient('kmpr_chat_mute_' . $k, 1, DAY_IN_SECONDS);
                }
                $wpdb->query($wpdb->prepare("UPDATE {$t} SET gone = %d WHERE pid = %s AND gone = 0", time(), $row['pid'])); // phpcs:ignore
            }
            break;
        case 'close':
            update_option('kmpr_chat_off', '1', true);
            break;
        case 'open':
            delete_option('kmpr_chat_off');
            break;
    }
    return kmpr_chat_list(max(1, (int) $req->get_param('after')));
}

add_action('rest_api_init', function () {
    $r = fn($path, $method, $cb, $perm = '__return_true') => register_rest_route('kmpr/v1', '/games/chat' . $path, array('methods' => $method, 'callback' => $cb, 'permission_callback' => $perm));
    $r('', 'GET', fn(WP_REST_Request $q) => kmpr_chat_list(max(0, (int) $q->get_param('after'))));
    $r('', 'POST', 'kmpr_chat_send');
    $r('/report', 'POST', 'kmpr_chat_report');
    $r('/admin', 'POST', 'kmpr_chat_admin', fn() => current_user_can('manage_options'));
});
