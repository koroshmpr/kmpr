<?php
/**
 * The way to the coffee: every support link of the site goes through /games/coffee/, a page of about two and a half seconds on which «بیبو»
 * runs with the cup, and from there to the donation page (am_support_url). That page notes who went and when; whoever comes back
 * to the site is noted too.
 *  - Links: kmpr_coffee_url($src) → /games/coffee/#<src>.<game>.<amount>. After the # so that the page stays one ready page
 *    (inc/page-cache.php) and nothing about the visitor stands in an address on a server.
 *  - Page: template-parts/games/coffee-page.php, on its own (no theme bundle), noindex.
 *  - Browser: POST kmpr/v1/games/coffee {ev: go, t, src, game, player_id} and {ev: back, t}. `t` = random number of this click, the
 *    key to it. «back» comes from the page itself (back button, app) or from kmpr_coffee_back_js() on the page with the link.
 *  - One row per click in {prefix}kmpr_coffee, kept for a year. The names come from the players table, so a new name counts here too.
 *  - Whether somebody paid is known to the donation service only: inc/arcade-supporters.php reads its public list.
 *  - Owner: GET kmpr/v1/panel/coffee → /panel/coffee/, wp-admin «بازی‌ها › قهوه‌ها», a widget and a line on the sheet of a player.
 * Switch: «صفحه بیبو و ثبت کلیک‌ها» in panel › درآمد (kmpr_sup_opts()['hop']); off = the links go straight to the donation page.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_COFFEE_DB   = '1';
const KMPR_COFFEE_BACK = 2 * HOUR_IN_SECONDS; // coming to the site later than this is a new visit, not a way back
const KMPR_COFFEE_KEEP = 365;

function kmpr_coffee_on()
{
    return kmpr_am_support_on() && !empty(kmpr_sup_opts()['hop']);
}

/** Where a link stands. Short keys: they travel in the address. */
function kmpr_coffee_sources()
{
    return array(
        'foot'  => 'نوار پایین صفحه بازی‌ها',
        'over'  => 'پایان بازی',
        'modal' => 'پنجره «لذت بردی؟»',
        'rate'  => 'بعد از ستاره دادن',
        'page'  => 'صفحه حمایت',
        'style' => 'شوخی بیبو و نینو در «استایل روز»',
        'tools' => 'ابزارها، کامپوننت‌ها و پرامپت‌ها',
        'other' => 'جای دیگر',
    );
}

/** Address for a support link; also puts the little script on the page that notices the way back. */
function kmpr_coffee_url($src, $amount = 0)
{
    if (!kmpr_coffee_on()) {
        return kmpr_am_support_url($amount);
    }
    if (!has_action('wp_footer', 'kmpr_coffee_back_js')) {
        add_action('wp_footer', 'kmpr_coffee_back_js', 99);
    }
    $src  = isset(kmpr_coffee_sources()[$src]) ? $src : 'other';
    $game = is_singular('game') ? (int) get_queried_object_id() : 0;
    return home_url('/games/coffee/#' . $src . '.' . $game . ($amount ? '.' . (int) $amount : ''));
}

function kmpr_coffee_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_coffee';
}

/* =========================================================================
 * Page and table
 * ====================================================================== */

add_action('init', function () {
    add_rewrite_rule('^games/coffee/?$', 'index.php?kmpr_coffee=1', 'top');
    if (get_option('kmpr_coffee_db') === KMPR_COFFEE_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_coffee_table() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  token char(32) NOT NULL,
  player_id varchar(36) NOT NULL DEFAULT '',
  own tinyint(1) unsigned NOT NULL DEFAULT 0,
  src varchar(8) NOT NULL DEFAULT '',
  game_id bigint(20) unsigned NOT NULL DEFAULT 0,
  device varchar(8) NOT NULL DEFAULT '',
  created datetime NOT NULL,
  away int(10) unsigned NULL DEFAULT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY token (token),
  KEY created (created),
  KEY player (player_id)
) " . $wpdb->get_charset_collate() . ';');
    flush_rewrite_rules(false);
    update_option('kmpr_coffee_db', KMPR_COFFEE_DB, true);
}, 20);

add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_coffee';
    return $vars;
});

add_action('template_redirect', function () {
    if (!get_query_var('kmpr_coffee')) {
        return;
    }
    if (!kmpr_coffee_on()) {
        wp_redirect(kmpr_am_support_on() ? kmpr_am_support_url() : get_post_type_archive_link('game'), 302); // phpcs:ignore WordPress.Security.SafeRedirect -- the owner's own link
        exit;
    }
    header('X-Robots-Tag: noindex, nofollow');
}, 1);

add_filter('template_include', function ($template) {
    return get_query_var('kmpr_coffee') ? get_template_directory() . '/template-parts/games/coffee-page.php' : $template;
});

/**
 * On every page with a support link: the click left {t, at} in localStorage when it went off to the donation page. The next time a page
 * of the site is in front of the visitor again, they are back.
 */
function kmpr_coffee_back_js()
{
    $cfg = wp_json_encode(array('u' => esc_url_raw(rest_url('kmpr/v1/games/coffee')), 'max' => KMPR_COFFEE_BACK * 1000));
    echo '<script>(function(c){function back(){if(document.visibilityState!=="visible"||document.prerendering)return;var p=null;try{p=JSON.parse(localStorage.getItem("kmpr_cof")||"null");if(p)localStorage.removeItem("kmpr_cof")}catch(e){}if(p&&p.t&&Date.now()-p.at<c.max&&navigator.sendBeacon)navigator.sendBeacon(c.u,new Blob([JSON.stringify({ev:"back",t:p.t})],{type:"application/json"}))}document.addEventListener("visibilitychange",back);addEventListener("focus",back);addEventListener("pageshow",back)})(' . $cfg . ')</script>' . "\n"; // phpcs:ignore
}

/* =========================================================================
 * Noting it
 * ====================================================================== */

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/coffee', array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'kmpr_coffee_rest'));
    register_rest_route('kmpr/v1', '/panel/coffee', array(
        'methods'             => 'GET',
        'permission_callback' => fn() => kmpr_panel_can() ? true : kmpr_panel_err('دسترسی ندارید.', rest_authorization_required_code(), 'rest_forbidden'),
        'callback'            => 'kmpr_coffee_panel',
        'args'                => array(
            'range'  => array('type' => 'integer', 'enum' => array(7, 30, 90, 365), 'default' => 30),
            'show'   => array('type' => 'string', 'enum' => array('all', 'back', 'away'), 'default' => 'all'),
            'offset' => array('type' => 'integer', 'minimum' => 0, 'default' => 0),
        ),
    ));
});

function kmpr_coffee_rest(WP_REST_Request $req)
{
    $ok     = new WP_REST_Response(null, 204);
    $token  = (string) $req->get_param('t');
    $ev     = (string) $req->get_param('ev');
    $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
    if (!preg_match('/^[a-f0-9]{32}$/', $token) || !in_array($ev, array('go', 'back'), true)
        || ($origin !== '' && wp_parse_url($origin, PHP_URL_HOST) !== wp_parse_url(home_url(), PHP_URL_HOST))) {
        return kmpr_game_error('درخواست معتبر نیست.', 400, 'bad');
    }
    if (kmpr_am_is_bot() || !kmpr_coffee_on()) {
        return $ok;
    }
    // Many phones share one address here: generous, only a script reaches it.
    if (!kmpr_am_throttle('kmpr_cof_', 60, 10 * MINUTE_IN_SECONDS)) {
        return kmpr_game_error('کمی آهسته‌تر!', 429, 'rate');
    }
    global $wpdb;
    $t = kmpr_coffee_table();

    if ($ev === 'back') {
        $row = $wpdb->get_row($wpdb->prepare("SELECT id, created, away FROM {$t} WHERE token = %s", $token), ARRAY_A); // phpcs:ignore
        $sec = $row ? time() - (int) strtotime($row['created'] . ' UTC') : 0;
        if ($row && $row['away'] === null && $sec <= KMPR_COFFEE_BACK + 60) {
            $wpdb->update($t, array('away' => max(0, $sec)), array('id' => (int) $row['id']));
        }
        return $ok;
    }

    // A beacon has no nonce, so WordPress takes it for a guest's: a member is known by the cookie, a guest by the id of this browser.
    $uid = empty($_COOKIE[LOGGED_IN_COOKIE]) ? 0 : (int) wp_validate_auth_cookie($_COOKIE[LOGGED_IN_COOKIE], 'logged_in'); // phpcs:ignore
    $pid = $uid && function_exists('kmpr_acct_on') && kmpr_acct_on() ? kmpr_acct_pid($uid) : '';
    if ($pid === '') {
        $sent = strtolower((string) $req->get_param('player_id'));
        $pid  = kmpr_game_valid_player($sent) ? $sent : '';
    }
    $src  = (string) $req->get_param('src');
    $game = (int) $req->get_param('game');
    $ua   = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    $wpdb->query($wpdb->prepare( // phpcs:ignore
        "INSERT IGNORE INTO {$t} (token, player_id, own, src, game_id, device, created) VALUES (%s, %s, %d, %s, %d, %s, %s)",
        $token,
        $pid,
        kmpr_am_is_admin_visitor() ? 1 : 0,
        isset(kmpr_coffee_sources()[$src]) ? $src : 'other',
        kmpr_am_is_game($game) ? $game : 0,
        preg_match('/iPhone|iPad|iPod/', $ua) ? 'ios' : (stripos($ua, 'Android') !== false ? 'android' : 'desktop'),
        gmdate('Y-m-d H:i:s')
    ));
    kmpr_paid_soon();
    if (wp_rand(1, 40) === 1) {
        $wpdb->query($wpdb->prepare("DELETE FROM {$t} WHERE created < %s", gmdate('Y-m-d H:i:s', time() - KMPR_COFFEE_KEEP * DAY_IN_SECONDS))); // phpcs:ignore
    }
    return $ok;
}

/* ---------- players that are joined or deleted elsewhere ---------- */

add_action('kmpr_player_moved', function ($old, $new) {
    global $wpdb;
    if (get_option('kmpr_coffee_db') === KMPR_COFFEE_DB) {
        $wpdb->update(kmpr_coffee_table(), array('player_id' => $new), array('player_id' => $old));
    }
}, 10, 2);

add_action('kmpr_players_deleted', function ($ids) {
    global $wpdb;
    if ($ids && get_option('kmpr_coffee_db') === KMPR_COFFEE_DB) { // the click stays in the numbers, without a person
        $in = implode(',', array_fill(0, count($ids), '%s'));
        $wpdb->query($wpdb->prepare('UPDATE ' . kmpr_coffee_table() . " SET player_id = '' WHERE player_id IN ({$in})", array_values($ids))); // phpcs:ignore
    }
});

/* =========================================================================
 * Reading it (panel and wp-admin)
 * ====================================================================== */

/** Numbers of the last $days days, today included; the owner's own clicks never count. */
function kmpr_coffee_numbers($days)
{
    global $wpdb;
    $t    = kmpr_coffee_table();
    $from = kmpr_panel_day_start($days - 1);
    $r    = (array) $wpdb->get_row($wpdb->prepare("SELECT COUNT(*) n, COUNT(DISTINCT NULLIF(player_id, '')) people, SUM(player_id = '') nobody, COUNT(away) back, SUM(away >= 60) stayed FROM {$t} WHERE own = 0 AND created >= %s", $from), ARRAY_A); // phpcs:ignore
    $away = array_map('intval', $wpdb->get_col($wpdb->prepare("SELECT away FROM {$t} WHERE own = 0 AND away IS NOT NULL AND created >= %s ORDER BY away", $from))); // phpcs:ignore
    $by   = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare("SELECT src, COUNT(*) n, COUNT(away) back FROM {$t} WHERE own = 0 AND created >= %s GROUP BY src ORDER BY n DESC", $from), ARRAY_A) as $row) { // phpcs:ignore
        $by[] = array('src' => $row['src'], 'label' => kmpr_coffee_sources()[$row['src']] ?? $row['src'], 'n' => (int) $row['n'], 'back' => (int) $row['back']);
    }
    return array(
        'clicks' => (int) ($r['n'] ?? 0),
        'people' => (int) ($r['people'] ?? 0),
        'nobody' => (int) ($r['nobody'] ?? 0), // clicks from browsers that have never played
        'back'   => (int) ($r['back'] ?? 0),
        'stayed' => (int) ($r['stayed'] ?? 0),
        'median' => $away ? $away[(int) floor((count($away) - 1) / 2)] : null,
        'by'     => $by,
    );
}

/** Clicks, newest first: ['items' => …, 'next' => offset|null]. $show: all | back | away (= has not come back). */
function kmpr_coffee_list($days, $show = 'all', $offset = 0, $per = 30)
{
    global $wpdb;
    $t     = kmpr_coffee_table();
    $p     = kmpr_games_players_table();
    $where = $show === 'back' ? 'AND c.away IS NOT NULL' : ($show === 'away' ? 'AND c.away IS NULL' : '');
    $rows  = (array) $wpdb->get_results($wpdb->prepare("SELECT c.*, p.nickname, p.player_id known FROM {$t} c LEFT JOIN {$p} p ON c.player_id <> '' AND p.player_id = c.player_id WHERE c.created >= %s {$where} ORDER BY c.id DESC LIMIT %d OFFSET %d", kmpr_panel_day_start($days - 1), $per + 1, $offset), ARRAY_A); // phpcs:ignore
    $page  = array_slice($rows, 0, $per);
    _prime_post_caches(array_filter(array_unique(array_map(fn($r) => (int) $r['game_id'], $page))), false, false);
    $devices = array('ios' => 'آیفون', 'android' => 'اندروید', 'desktop' => 'کامپیوتر');
    $items   = array();
    foreach ($page as $r) {
        $items[] = array(
            'id'     => (int) $r['id'],
            'pid'    => $r['known'] ? $r['player_id'] : '',
            'name'   => (string) $r['nickname'] !== '' ? $r['nickname'] : 'مهمان بی‌نام',
            'own'    => (bool) $r['own'],
            'src'    => kmpr_coffee_sources()[$r['src']] ?? $r['src'],
            'game'   => (int) $r['game_id'] ? html_entity_decode(get_the_title((int) $r['game_id']), ENT_QUOTES, 'UTF-8') : '',
            'device' => $devices[$r['device']] ?? '',
            'at'     => kmpr_panel_when(kmpr_panel_ts($r['created'])),
            'away'   => $r['away'] === null ? null : (int) $r['away'],
        );
    }
    return array('items' => $items, 'next' => count($rows) > $per ? $offset + $per : null);
}

/** For the sheet of a player: how often, and when last. */
function kmpr_coffee_of($pid)
{
    global $wpdb;
    if (get_option('kmpr_coffee_db') !== KMPR_COFFEE_DB) {
        return null;
    }
    $r = $wpdb->get_row($wpdb->prepare('SELECT COUNT(*) n, MAX(created) last FROM ' . kmpr_coffee_table() . ' WHERE player_id = %s', $pid), ARRAY_A); // phpcs:ignore
    return $r && (int) $r['n'] ? array('n' => (int) $r['n'], 'last' => kmpr_panel_when(kmpr_panel_ts($r['last']))) : null;
}

function kmpr_coffee_panel(WP_REST_Request $req)
{
    $days = (int) $req['range'];
    $out  = kmpr_coffee_list($days, (string) $req['show'], (int) $req['offset']);
    if (!(int) $req['offset']) {
        $out += array('on' => kmpr_coffee_on(), 'support' => kmpr_am_support_on(), 'sum' => kmpr_coffee_numbers($days), 'paid' => kmpr_paid_view());
    }
    return $out;
}

/** «۴۵ ثانیه», «۳ دقیقه», «۱ ساعت و ۵ دقیقه». */
function kmpr_coffee_time($sec)
{
    $sec = (int) $sec;
    if ($sec < 60) {
        return kmpr_fa_num($sec) . ' ثانیه';
    }
    $m = (int) round($sec / 60);
    return $m < 60 ? kmpr_fa_num($m) . ' دقیقه' : kmpr_fa_num(intdiv($m, 60)) . ' ساعت' . ($m % 60 ? ' و ' . kmpr_fa_num($m % 60) . ' دقیقه' : '');
}

/* =========================================================================
 * wp-admin
 * ====================================================================== */

function kmpr_coffee_admin_url($args = array())
{
    return add_query_arg(array('post_type' => 'game', 'page' => 'kmpr-coffee') + $args, admin_url('edit.php'));
}

add_action('admin_menu', function () {
    add_submenu_page('edit.php?post_type=game', 'قهوه‌ها', 'قهوه‌ها', 'manage_options', 'kmpr-coffee', 'kmpr_coffee_admin_page');
}, 31);

/** Opens a table; its own direction and alignment, because the dashboard can be in English (left to right). */
function kmpr_coffee_admin_table($heads)
{
    echo '<table class="widefat striped" dir="rtl"><thead><tr>';
    foreach ($heads as $h) {
        echo '<th style="text-align:right">' . esc_html($h) . '</th>';
    }
    echo '</tr></thead><tbody style="text-align:right">';
}

/** Rows of the table on the screen and in the widget. */
function kmpr_coffee_admin_rows($items, $short = false)
{
    foreach ($items as $it) {
        $name = $it['pid'] !== '' ? '<a href="' . esc_url(kmpr_panel_url('players/' . $it['pid'] . '/')) . '"><bdi>' . esc_html($it['name']) . '</bdi></a>' : '<bdi>' . esc_html($it['name']) . '</bdi>';
        $back = $it['away'] === null ? '<span style="color:#646970">برنگشته</span>' : 'بعد از ' . esc_html(kmpr_coffee_time($it['away']));
        echo '<tr><td>' . $name . ($it['own'] ? ' ' . kmpr_ui_pill('خودت') : '') . '</td><td>' . esc_html($it['at']['fa']) . '</td>'; // phpcs:ignore -- escaped above
        echo ($short ? '' : '<td>' . esc_html($it['src'] . ($it['game'] !== '' ? '، ' . $it['game'] : '')) . '</td><td>' . esc_html($it['device']) . '</td>') . '<td>' . $back . '</td></tr>'; // phpcs:ignore
    }
}

function kmpr_coffee_admin_page()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    // phpcs:disable WordPress.Security.NonceVerification
    $days  = (int) ($_GET['range'] ?? 30);
    $days  = in_array($days, array(7, 30, 90, 365), true) ? $days : 30;
    $show  = sanitize_key($_GET['show'] ?? 'all');
    $show  = in_array($show, array('all', 'back', 'away'), true) ? $show : 'all';
    $paged = max(1, (int) ($_GET['paged'] ?? 1));
    // phpcs:enable
    $s     = kmpr_coffee_numbers($days);
    $list  = kmpr_coffee_list($days, $show, ($paged - 1) * 50, 50);
    $chips = function ($items, $cur, $name) use ($days, $show) {
        echo '<p style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px" role="group">';
        foreach ($items as $k => $l) {
            echo '<a class="button' . ((string) $k === (string) $cur ? ' button-primary" aria-current="true' : '') . '" href="' . esc_url(kmpr_coffee_admin_url(array($name => $k) + array('range' => $days, 'show' => $show))) . '">' . esc_html($l) . '</a>';
        }
        echo '</p>';
    };
    kmpr_ui_open('قهوه‌ها', 'چه کسی، کی و از کجا روی «یک قهوه مهمان کن» زده و آیا به سایت برگشته است.', '<a class="button" href="' . esc_url(kmpr_panel_url('coffee/')) . '">باز کردن در پنل موبایل</a>');
    if (!kmpr_coffee_on()) {
        echo kmpr_ui_note(kmpr_am_support_on() ? 'صفحه بیبو خاموش است و کلیک تازه‌ای ثبت نمی‌شود؛ از پنل مدیریت، بخش «درآمد» روشنش کنید.' : 'حمایت خاموش است یا لینک آن خالی است.', 'warn', 'warn'); // phpcs:ignore
    }
    $chips(array(7 => '۷ روز', 30 => '۳۰ روز', 90 => '۹۰ روز', 365 => 'یک سال'), $days, 'range');
    kmpr_ui_tiles(array(
        array('کلیک', kmpr_ui_n($s['clicks']), null, 'رفتن به صفحه حمایت'),
        array('بازیکن', kmpr_ui_n($s['people']), null, $s['nobody'] ? 'و ' . kmpr_ui_n($s['nobody']) . ' کلیک بی‌نام' : 'نفر جدا'),
        array('برگشته', kmpr_ui_n($s['back']), null, $s['clicks'] ? kmpr_am_pct($s['back'], $s['clicks']) . ' از کلیک‌ها' : ''),
        array('بیشتر از یک دقیقه ماندند', kmpr_ui_n($s['stayed']), null, $s['median'] !== null ? 'میانه: ' . kmpr_coffee_time($s['median']) : ''),
    ));
    if ($s['by']) {
        kmpr_ui_card_open('', 'از کجا زده‌اند؟');
        kmpr_coffee_admin_table(array('جا', 'کلیک', 'برگشته'));
        foreach ($s['by'] as $b) {
            echo '<tr><td>' . esc_html($b['label']) . '</td><td>' . esc_html(kmpr_ui_n($b['n'])) . '</td><td>' . esc_html(kmpr_ui_n($b['back'])) . '</td></tr>';
        }
        echo '</tbody></table>';
        kmpr_ui_card_close();
    }
    $paid = kmpr_paid_view();
    if ($paid['on'] || $paid['items']) {
        kmpr_ui_card_open('', 'پرداخت‌ها در کافی بده', 'از فهرست عمومی صفحه خودتان خوانده می‌شود. کافی بده نمی‌گوید کدام بازیکن پرداخت کرده؛ «احتمالاً» یعنی این بازیکن در همان فاصله روی قهوه زده است.' . ($paid['checked'] ? ' آخرین بررسی: ' . esc_html($paid['checked']['fa']) : ''));
        echo $paid['error'] !== '' ? kmpr_ui_note(esc_html($paid['error']), 'warn', 'warn') : ''; // phpcs:ignore
        kmpr_coffee_admin_table(array('نام در کافی بده', 'مبلغ (تومان)', 'دیده شد', 'احتمالاً'));
        foreach ($paid['items'] as $it) {
            echo '<tr><td><bdi>' . esc_html($it['name']) . '</bdi></td><td>' . esc_html(kmpr_am_num($it['sum'])) . '</td><td>' . esc_html($it['at'] ? $it['at']['fa'] : 'از قبل') . '</td><td><bdi>' . esc_html(implode('، ', $it['who']) ?: '—') . '</bdi></td></tr>';
        }
        echo $paid['items'] ? '' : '<tr><td colspan="4">هنوز پرداختی دیده نشده است.</td></tr>';
        echo '</tbody></table>';
        kmpr_ui_card_close();
    }
    kmpr_ui_card_open('', 'کلیک‌ها', '«برنگشته» یعنی تا دو ساعت بعد در همان مرورگر به سایت سر نزده است.');
    $chips(array('all' => 'همه', 'back' => 'برگشته‌ها', 'away' => 'برنگشته‌ها'), $show, 'show');
    if ($list['items']) {
        echo '<div style="overflow-x:auto">'; kmpr_coffee_admin_table(array('بازیکن', 'زمان کلیک', 'از کجا', 'دستگاه', 'برگشت'));
        kmpr_coffee_admin_rows($list['items']);
        echo '</tbody></table></div>';
    } else {
        echo '<p>در این بازه کلیکی ثبت نشده است.</p>';
    }
    if ($paged > 1 || $list['next'] !== null) {
        $at = fn($n) => esc_url(kmpr_coffee_admin_url(array('range' => $days, 'show' => $show, 'paged' => $n)));
        echo '<p>' . ($paged > 1 ? '<a class="button" href="' . $at($paged - 1) . '">تازه‌ترها</a> ' : '') . ($list['next'] !== null ? '<a class="button" href="' . $at($paged + 1) . '">قدیمی‌ترها</a>' : '') . '</p>'; // phpcs:ignore
    }
    kmpr_ui_card_close();
    kmpr_ui_close();
}

add_action('wp_dashboard_setup', function () {
    if (!current_user_can('manage_options') || !kmpr_am_support_on()) {
        return;
    }
    wp_add_dashboard_widget('kmpr_coffee_widget', 'قهوه‌ها: چه کسی روی حمایت زد؟', function () {
        $s = kmpr_coffee_numbers(7);
        echo '<div dir="rtl" style="text-align:right"><p>این هفته: <strong>' . esc_html(kmpr_fa_num($s['clicks'])) . '</strong> کلیک، <strong>' . esc_html(kmpr_fa_num($s['back'])) . '</strong> برگشت به سایت</p>';
        $list = kmpr_coffee_list(30, 'all', 0, 5);
        if ($list['items']) {
            kmpr_coffee_admin_table(array('بازیکن', 'زمان', 'برگشت'));
            kmpr_coffee_admin_rows($list['items'], true);
            echo '</tbody></table>';
        } else {
            echo '<p>در ۳۰ روز گذشته کلیکی ثبت نشده است.</p>';
        }
        echo '<p><a class="button" href="' . esc_url(kmpr_coffee_admin_url()) . '">همه کلیک‌ها</a></p></div>';
    });
});
