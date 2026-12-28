<?php
/**
 * Who really paid. «کافی بده» has no API, no webhook and no documentation (looked for on 2026-12-28), but the owner's public page there
 * lists the supporters with name and amount. That one page is read now and then and compared with what is known already.
 *  - When: twice a day, and 5 and 20 minutes after a click on a support link, so a new payment gets a time that is worth something.
 *  - Kept in option kmpr_coffee_paid {items: [{id, name, sum, after, at, hide}], checked, error}. `after` = the check before, `at` = the
 *    check that found it: the payment was made in between. after = 0: it was there already at the first look, time unknown.
 *  - Which player it was nobody tells us. kmpr_paid_guess() names those who clicked in that time; always shown as «احتمالاً».
 *  - The names stand on the page there by the supporter's own choice («ناشناس بمونم» is offered), so /games/support/ shows them too,
 *    without the amount. Switch «حامی‌ها خودکار از کافی بده»; one name can be hidden in panel › قهوه‌ها.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PAID = 'kmpr_coffee_paid';

/** Address of the owner's page, '' when the support link leads to another service. */
function kmpr_paid_source()
{
    $url = kmpr_am_support_on() ? kmpr_am_support_url() : '';
    return preg_match('#^https://(www\.)?coffeebede\.com/[\w.]+/?$#i', $url) ? $url : '';
}

function kmpr_paid_on()
{
    return !empty(kmpr_sup_opts()['auto']) && kmpr_paid_source() !== '';
}

function kmpr_paid_data()
{
    $d = get_option(KMPR_PAID, array());
    return array_merge(array('items' => array(), 'checked' => 0, 'error' => ''), is_array($d) ? $d : array());
}

/** The list on the page: [[name, amount], …], or null when it is not the page we know. */
function kmpr_paid_parse($html)
{
    if (!is_string($html) || strpos($html, 'id="customW') === false && strpos($html, 'rb-tier') === false) {
        return null;
    }
    $out = array();
    preg_match_all('#<div class="rb-supporter-line">\s*<span[^>]*>(.*?)</span>\s*<span class="rb-supporter-amount">(.*?)</span>#su', $html, $m, PREG_SET_ORDER);
    foreach ($m as $r) {
        $name  = html_entity_decode(wp_strip_all_tags($r[1]), ENT_QUOTES, 'UTF-8');
        $out[] = array(mb_substr(trim(sanitize_text_field($name)), 0, 40), (int) preg_replace('/\D/', '', kmpr_latin_digits(html_entity_decode($r[2], ENT_QUOTES, 'UTF-8')))); // the digits come as &#x6F1;
    }
    // a list is announced but nothing could be read: the page was rebuilt
    return !$out && strpos($html, 'rb-supporters') !== false ? null : $out;
}

/** Compares the page with what is known. Pure, for the test. */
function kmpr_paid_merge($items, $page, $after, $now)
{
    $left = $items; // known ones not found on the page yet
    $new  = array();
    foreach ($page as $p) {
        foreach ($left as $i => $k) {
            if ($k['name'] === $p[0] && (int) $k['sum'] === $p[1]) {
                unset($left[$i]);
                continue 2;
            }
        }
        $new[] = $p;
    }
    foreach ($new as $p) {
        // The same name with more than before, and the old line is gone: the service adds up, this person paid again.
        foreach ($left as $i => $k) {
            if ($k['name'] === $p[0] && $p[1] > (int) $k['sum']) {
                $items[$i] = array_merge($items[$i], array('sum' => $p[1], 'after' => $after, 'at' => $now));
                unset($left[$i]);
                continue 2;
            }
        }
        $items[] = array('id' => substr(md5(uniqid($p[0], true)), 0, 10), 'name' => $p[0], 'sum' => $p[1], 'after' => $after, 'at' => $now, 'hide' => 0);
    }
    return array_values($items); // one that left the page stays: the list there may be cut
}

/** Reads the page. Returns an error text or ''. */
function kmpr_paid_check()
{
    $url = kmpr_paid_source();
    if ($url === '' || get_transient('kmpr_paid_busy')) {
        return $url === '' ? 'لینک حمایت، صفحه کافی بده نیست.' : 'همین الان بررسی شد؛ یک دقیقه دیگر دوباره بزن.';
    }
    set_transient('kmpr_paid_busy', 1, MINUTE_IN_SECONDS);
    $res  = wp_safe_remote_get($url, array('timeout' => 12, 'user-agent' => 'Mozilla/5.0 (compatible; supporters-list)', 'limit_response_size' => 1048576));
    $page = is_wp_error($res) || wp_remote_retrieve_response_code($res) !== 200 ? false : kmpr_paid_parse(wp_remote_retrieve_body($res));
    $d    = kmpr_paid_data();
    if (!is_array($page)) {
        $d['error'] = $page === null ? 'فهرست حامی‌ها در صفحه کافی بده پیدا نشد؛ شاید ظاهر صفحه‌شان عوض شده.' : 'سایت کافی بده جواب نداد.';
        update_option(KMPR_PAID, $d, false);
        return $d['error'];
    }
    $now   = time();
    $items = kmpr_paid_merge($d['items'], $page, (int) $d['checked'], $now);
    $fresh = $items !== $d['items'];
    update_option(KMPR_PAID, array('items' => $items, 'checked' => $now, 'error' => ''), false);
    if ($fresh) {
        do_action('kmpr_purge_cache'); // the names stand on /games/support/
    }
    return '';
}

add_action('kmpr_paid_check', function () {
    if (kmpr_paid_on()) {
        kmpr_paid_check();
    }
});

add_action('init', function () {
    if (!wp_next_scheduled('kmpr_paid_check', array('daily'))) {
        wp_schedule_event(time() + 60, 'twicedaily', 'kmpr_paid_check', array('daily'));
    }
}, 30);

/** After a click (inc/arcade-coffee.php). WordPress drops a second event of the same kind within ten minutes. */
function kmpr_paid_soon()
{
    if (kmpr_paid_on()) {
        wp_schedule_single_event(time() + 5 * MINUTE_IN_SECONDS, 'kmpr_paid_check', array('soon'));
        wp_schedule_single_event(time() + 20 * MINUTE_IN_SECONDS, 'kmpr_paid_check', array('later'));
    }
}

/** Players who clicked in the time in which the payment was made: ['نام', …], at most four; the same name comes alone. */
function kmpr_paid_guess($item)
{
    if (!(int) $item['after']) {
        return array();
    }
    global $wpdb;
    $names = $wpdb->get_col($wpdb->prepare( // phpcs:ignore
        'SELECT DISTINCT p.nickname FROM ' . kmpr_coffee_table() . ' c JOIN ' . kmpr_games_players_table() . " p ON p.player_id = c.player_id WHERE c.own = 0 AND p.nickname <> '' AND c.created BETWEEN %s AND %s LIMIT 4", // phpcs:ignore
        gmdate('Y-m-d H:i:s', (int) $item['after'] - 20 * MINUTE_IN_SECONDS),
        gmdate('Y-m-d H:i:s', (int) $item['at'])
    ));
    foreach ($names as $n) {
        if (function_exists('kmpr_name_key') && kmpr_name_key($n) === kmpr_name_key($item['name'])) {
            return array($n);
        }
    }
    return $names;
}

/** For the panel and wp-admin, newest first. */
function kmpr_paid_view()
{
    $d   = kmpr_paid_data();
    $out = array();
    foreach (array_reverse($d['items']) as $it) {
        $out[] = array('id' => $it['id'], 'name' => $it['name'], 'sum' => (int) $it['sum'], 'at' => (int) $it['after'] ? kmpr_panel_when($it['at']) : null, 'who' => kmpr_paid_guess($it), 'hide' => !empty($it['hide']));
    }
    usort($out, fn($a, $b) => ($b['at']['ts'] ?? 0) <=> ($a['at']['ts'] ?? 0));
    return array('on' => kmpr_paid_on(), 'items' => $out, 'total' => array_sum(array_column($out, 'sum')), 'checked' => $d['checked'] ? kmpr_panel_when($d['checked']) : null, 'error' => $d['error']);
}

/** Names for /games/support/: [{name, note}], without the nameless and the hidden ones. */
function kmpr_paid_names()
{
    $out = array();
    if (kmpr_paid_on()) {
        foreach (kmpr_paid_data()['items'] as $it) {
            $name = trim((string) preg_replace('#https?://\S+|www\.\S+|@\S+#iu', '', $it['name']));
            if (empty($it['hide']) && $name !== '' && !preg_match('/^(ناشناس|بی[\s\x{200c}]?نام|anonymous)$/iu', $name)) {
                $out[$name] = array('name' => $name, 'note' => '');
            }
        }
    }
    return array_values($out);
}

add_action('rest_api_init', function () {
    $can = fn() => kmpr_panel_can() ? true : kmpr_panel_err('دسترسی ندارید.', rest_authorization_required_code(), 'rest_forbidden');
    register_rest_route('kmpr/v1', '/panel/coffee/check', array('methods' => 'POST', 'permission_callback' => $can, 'callback' => function () {
        $err = kmpr_paid_check();
        return $err === '' ? kmpr_paid_view() : kmpr_panel_err($err, 409);
    }));
    register_rest_route('kmpr/v1', '/panel/coffee/paid/(?P<id>[a-f0-9]{10})', array('methods' => 'POST', 'permission_callback' => $can, 'args' => array('hide' => array('type' => 'boolean', 'required' => true)), 'callback' => function (WP_REST_Request $req) {
        $d = kmpr_paid_data();
        foreach ($d['items'] as $i => $it) {
            if ($it['id'] === $req['id']) {
                $d['items'][$i]['hide'] = $req['hide'] ? 1 : 0;
                update_option(KMPR_PAID, $d, false);
                do_action('kmpr_purge_cache');
                return array('ok' => true);
            }
        }
        return kmpr_panel_err('پیدا نشد.', 404);
    }));
});
