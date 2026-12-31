<?php
/**
 * Owner panel — news on the owner's own devices (Web Push of inc/accounts-push.php, rows with place = 'panel').
 *
 * Every place of the site that has something for the owner calls kmpr_owner_news(); it does not depend on a Telegram bot.
 *  - Kinds and whether they are on: option `kmpr_panel_news`. The devices: «تنظیمات» of the panel, on every device by itself.
 *  - A device counts while it may still open the panel: its trusted device (or its session) must exist. Revoking it ends its news.
 *  - Feedback, comments and new accounts are gathered: one line on the phone with their number, and it rings once in 10 minutes.
 *  - A report every morning at 9 (what waits, yesterday's numbers).
 *  - «تلگرام هم»: when it is off, and only while a device here really gets its news, kmpr_tg_send() stays silent.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_NEWS_KEEP = 2 * DAY_IN_SECONDS; // how long the push service tries to reach a phone that is off
const KMPR_NEWS_REST = 10 * MINUTE_IN_SECONDS;

/** key => [label, what it tells, gathered into one line] */
function kmpr_news_kinds()
{
    return array(
        'request'  => array('درخواست و پیام مشتری', 'درخواست پروژه، سفارش فروشگاه و جواب مشتری', false),
        'money'    => array('اشتراک و پیش‌ثبت‌نام', 'کسی می‌خواهد بخرد یا پرداخت کرده است', false),
        'feedback' => array('بازخورد بازیکنان', 'چند تا پشت سر هم یک خبر می‌شوند', true),
        'comment'  => array('دیدگاه منتظر تأیید', 'دیدگاه‌های سایت که هنوز دیده نمی‌شوند', true),
        'signup'   => array('حساب تازه', 'کسی در سایت حساب ساخته است', true),
        'trouble'  => array('مشکل سایت', 'کانال ارسال‌نشده، پر شدن حافظه، بکاپ', false),
        'login'    => array('ورود به پنل', 'اگر کس دیگری باشد زود می‌فهمید', false),
        'roadmap'  => array('نقشهٔ راه محصولات', 'تغییر مهم یا نسخهٔ تازه', false),
        'morning'  => array('گزارش صبح', 'ساعت ۹: دیروز چه شد و چه چیزی منتظر شماست', false),
    );
}

/** @return array kind => bool, and tg => also by Telegram */
function kmpr_news_set()
{
    $was = (array) get_option('kmpr_panel_news', array());
    $out = array('tg' => !isset($was['tg']) || $was['tg']);
    foreach (kmpr_news_kinds() as $k => $x) {
        $out[$k] = !isset($was[$k]) || $was[$k];
    }
    return $out;
}

/* ---------------------------------------------------------------- devices */

/** What a device is known by: its trusted device, else the login session. Never the value of the cookie itself. */
function kmpr_news_mark($uid)
{
    $sel = kmpr_panel_current_device($uid);
    return $sel !== '' ? hash('sha256', 'dev:' . $sel) : kmpr_push_session();
}

/** Rows of kmpr_push_devices() that may still open the panel. */
function kmpr_news_alive($uid, $rows)
{
    if (!$rows || !user_can($uid, KMPR_PANEL_CAP)) {
        return array();
    }
    $marks = array_map(fn($sel) => hash('sha256', 'dev:' . $sel), array_keys(kmpr_panel_devices($uid)));
    $now   = time();
    foreach ((array) get_user_meta($uid, 'session_tokens', true) as $verifier => $s) { // WordPress names a session by the same hash
        if (is_array($s) && (int) ($s['expiration'] ?? 0) > $now) {
            $marks[] = (string) $verifier;
        }
    }
    return array_values(array_filter($rows, fn($r) => in_array($r['sess'], $marks, true)));
}

/** @return int[] owners with at least one device that gets news */
function kmpr_news_owners()
{
    static $owners = null;
    if ($owners === null) {
        global $wpdb;
        $ids    = (int) get_option('kmpr_push_db') >= 2 ? $wpdb->get_col('SELECT DISTINCT user_id FROM ' . kmpr_push_table() . " WHERE place = 'panel'") : array(); // phpcs:ignore
        $owners = array_values(array_filter(array_map('intval', $ids), fn($uid) => (bool) kmpr_push_devices($uid, 'panel')));
    }
    return $owners;
}

/* ---------------------------------------------------------------- telling */

/**
 * @param string $kind  key of kmpr_news_kinds()
 * @param string $path  screen inside the panel, for example 'requests/12/'
 * @param string $about what it is about: a newer line about the same thing takes the place of the older one
 */
function kmpr_owner_news($kind, $title, $text, $path = '', $about = '')
{
    $kinds = kmpr_news_kinds();
    if (!isset($kinds[$kind]) || !kmpr_news_set()[$kind]) {
        return;
    }
    // After the answer: the counters below must know the new item, and nobody waits for them.
    $tell = function () use ($kind, $title, $text, $path, $about, $kinds) {
        $owners = kmpr_news_owners();
        if (!$owners) {
            return;
        }
        $clean  = fn($s, $len) => mb_strimwidth(trim(preg_replace('/\s+/u', ' ', html_entity_decode(wp_strip_all_tags((string) $s), ENT_QUOTES, 'UTF-8'))), 0, $len, '…', 'UTF-8');
        $badges = kmpr_panel_badges();
        $tag    = $about !== '' ? $kind . '-' . $about : $kind;
        $quiet  = false;
        if ($kinds[$kind][2]) {
            $tag   = $kind;
            $quiet = (bool) get_transient('kmpr_news_' . $kind);
            set_transient('kmpr_news_' . $kind, 1, KMPR_NEWS_REST);
            $n     = array('feedback' => $badges['feedback'], 'comment' => $badges['comments'])[$kind] ?? 0;
            if ($n > 1) {
                $title = $title . ' (' . kmpr_fa_num($n) . ' تا منتظر)';
            }
        }
        $data = array('t' => $clean($title, 90), 'b' => $clean($text, 220), 'u' => $path, 'k' => $kind, 'g' => $tag, 'q' => $quiet, 'n' => kmpr_news_waiting($badges));
        foreach ($owners as $uid) {
            kmpr_push_queue($uid, $data, KMPR_NEWS_KEEP, substr(md5($tag), 0, 24), 'panel');
        }
    };
    doing_action('shutdown') ? $tell() : add_action('shutdown', $tell, 2);
}

/** Number on the icon of the installed panel: what really waits for the owner. */
function kmpr_news_waiting($b)
{
    return (int) $b['requests'] + (int) $b['comments'] + (int) $b['subs'] + (int) $b['feedback'];
}

/** A test, to this device only and at once. @return int answer of the push service, 0 = none */
function kmpr_news_test($uid)
{
    $mark = kmpr_news_mark($uid);
    $mine = array_values(array_filter(kmpr_push_devices($uid, 'panel'), fn($r) => $r['sess'] === $mark));
    if (!$mine) {
        return -1;
    }
    $out = kmpr_push_deliver(array(array(
        'to'    => $uid,
        'place' => 'panel',
        'only'  => (int) $mine[0]['id'],
        'data'  => array('t' => 'اعلان پنل کار می‌کند', 'b' => 'از این به بعد خبرهای مهم همین‌جا می‌رسند.', 'u' => 'settings/', 'k' => 'test', 'g' => 'test', 'q' => false, 'n' => kmpr_news_waiting(kmpr_panel_badges())),
        'ttl'   => 60,
        'topic' => 'test',
        'until' => time() + 60,
    )));
    return (int) reset($out);
}

/* ---------------------------------------------------------------- comments have no message of their own elsewhere */

add_action('comment_post', function ($id, $ok) {
    $c = get_comment($id);
    if ((string) $ok !== '0' || !$c || !in_array($c->comment_type, array('', 'comment'), true)) {
        return; // shown already, or spam
    }
    kmpr_owner_news('comment', 'دیدگاه از ' . $c->comment_author, get_the_title($c->comment_post_ID) . ': ' . $c->comment_content);
}, 20, 2);

/* ---------------------------------------------------------------- every morning */

add_action('init', function () {
    if (!wp_next_scheduled('kmpr_news_morning')) {
        $at = strtotime(kmpr_panel_day_start(0) . ' UTC') + 9 * HOUR_IN_SECONDS;
        wp_schedule_event($at > time() ? $at : $at + DAY_IN_SECONDS, 'daily', 'kmpr_news_morning');
    }
});
add_action('kmpr_news_morning', function () {
    list($title, $text) = kmpr_news_morning();
    kmpr_owner_news('morning', $title, $text);
});

/** @return array title, text */
function kmpr_news_morning()
{
    global $wpdb;
    $fresh = (int) $wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . kmpr_games_players_table() . ' WHERE first_seen >= %s AND first_seen < %s', kmpr_panel_day_start(1), kmpr_panel_day_start(0))); // phpcs:ignore
    $plays = kmpr_panel_am_plays(kmpr_panel_am_sum(1, 1));
    $was   = kmpr_panel_am_plays(kmpr_panel_am_sum(1, 2));
    $b     = kmpr_panel_badges();
    $wait  = array();
    foreach (array('requests' => 'درخواست', 'subs' => 'اشتراک', 'feedback' => 'بازخورد', 'comments' => 'دیدگاه') as $k => $label) {
        if ($b[$k]) {
            $wait[] = kmpr_fa_num($b[$k]) . ' ' . $label;
        }
    }
    return array(
        $wait ? 'منتظر شما: ' . implode('، ', $wait) : 'صبح بخیر، کاری منتظر شما نیست',
        'دیروز ' . kmpr_fa_num(number_format($plays)) . ' دست بازی (روز قبلش ' . kmpr_fa_num(number_format($was)) . ') و ' . kmpr_fa_num(number_format($fresh)) . ' بازیکن تازه.',
    );
}

/* ---------------------------------------------------------------- Telegram may rest */

/** True only when the owner switched it off AND a device here is reached: a message must never be lost by this. */
function kmpr_news_instead_of_telegram()
{
    if (kmpr_news_set()['tg'] || !kmpr_news_owners()) {
        return false;
    }
    $s = (array) get_option('kmpr_push_stats', array());
    return (int) ($s['at_ok'] ?? 0) > 0 && (int) ($s['at_ok'] ?? 0) >= (int) ($s['at_net'] ?? 0);
}

/* ---------------------------------------------------------------- for the panel */

function kmpr_news_data()
{
    $uid  = get_current_user_id();
    $set  = kmpr_news_set();
    $keys = kmpr_push_keys();
    $mark = kmpr_news_mark($uid);
    $all  = (int) get_option('kmpr_push_db') >= 2 ? kmpr_push_devices($uid, 'panel') : array();
    $list = array();
    foreach (kmpr_news_kinds() as $k => $x) {
        $list[] = array('key' => $k, 'label' => $x[0], 'hint' => $x[1], 'on' => $set[$k]);
    }
    return array(
        'key'     => $keys ? $keys['pub'] : '',
        'kinds'   => $list,
        'tg'      => $set['tg'],
        'here'    => (bool) array_filter($all, fn($r) => $r['sess'] === $mark),
        'devices' => count($all),
    );
}

add_action('rest_api_init', function () {
    $r = function ($path, $methods, $cb) {
        register_rest_route('kmpr/v1', '/panel/' . $path, array(
            'methods'             => $methods,
            'callback'            => $cb,
            'permission_callback' => fn() => kmpr_panel_can() ? true : kmpr_panel_err('دسترسی ندارید.', rest_authorization_required_code(), 'rest_forbidden'),
        ));
    };
    $r('notices', 'GET', 'kmpr_news_data');
    $r('notices', 'POST', function (WP_REST_Request $req) {
        $set = (array) $req->get_param('set');
        $new = kmpr_news_set();
        foreach ($new as $k => $on) {
            if (isset($set[$k])) {
                $new[$k] = (bool) $set[$k];
            }
        }
        update_option('kmpr_panel_news', $new, false);
        return kmpr_news_data();
    });
    $r('notices/device', 'POST', function (WP_REST_Request $req) {
        $uid = get_current_user_id();
        return kmpr_push_save($uid, $req->get_param('sub'), 'panel', kmpr_news_mark($uid)) ? kmpr_news_data() : kmpr_panel_err('این مرورگر نشانی درستی برای اعلان نداد.', 400, 'sub');
    });
    $r('notices/forget', 'POST', function (WP_REST_Request $req) {
        kmpr_push_forget(get_current_user_id(), $req->get_param('endpoint'));
        return kmpr_news_data();
    });
    $r('notices/test', 'POST', function () {
        $code = kmpr_news_test(get_current_user_id());
        if ($code >= 200 && $code < 300) {
            return array('ok' => true);
        }
        return kmpr_panel_err($code === -1 ? 'اعلان روی این دستگاه روشن نیست.' : ($code ? 'سرویس اعلان مرورگر نپذیرفت (کد ' . $code . '). یک بار خاموش و روشن کنید.' : 'هاست به سرویس اعلان مرورگر نرسید؛ چند دقیقه دیگر دوباره امتحان کنید.'), 502, 'push');
    });
});
