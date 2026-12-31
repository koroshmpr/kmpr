<?php
/**
 * Shop — per-product roadmap («نقشه راه»).
 *
 * Every product can be linked to its source repo (ACF `sp_rm_key`). A GitHub Action in that repo reports each push /
 * version to POST kmpr/v1/roadmap/hook (HMAC-signed, no cookies). Relevant changes land as `shop_change` posts in the
 * product inbox; the owner decides per item (wp-admin list, owner panel, weekly Telegram digest) through ONE function,
 * kmpr_roadmap_decide(): add to product (public changelog + version bump), paid add-on, backlog/planned/in progress, ignore.
 *
 * - CPT shop_change (meta prefix `_rm_`), labels, normalizers (kmpr_roadmap_change / kmpr_roadmap_products).
 * - REST: hook (HMAC only) + owner panel routes kmpr/v1/panel/roadmap*.
 * - wp-admin: list columns / filters / row + bulk actions, edit meta box, «نقشه راه و اتصال» page (secret, workflow YAML, log).
 * - WP-cron `kmpr_rm_digest`: weekly Telegram digest (Saturday ~10:00 Asia/Tehran; option `shop_rm_digest`).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_RM_MAX_BODY  = 524288; // 512 KB
const KMPR_RM_MAX_ITEMS = 100;
const KMPR_RM_WINDOW    = 600;    // signature timestamp window (seconds)

/* =========================================================================
 * Labels
 * ====================================================================== */

function kmpr_roadmap_status_labels()
{
    return array(
        'inbox'       => 'صندوق',
        'accepted'    => 'اضافه شد به محصول',
        'addon'       => 'افزودنی پولی',
        'backlog'     => 'بک‌لاگ',
        'planned'     => 'برنامه‌ریزی‌شده',
        'in_progress' => 'در حال انجام',
        'ignored'     => 'نادیده',
    );
}

function kmpr_roadmap_kind_labels()
{
    return array(
        'feature'     => 'قابلیت تازه',
        'improvement' => 'بهبود',
        'fix'         => 'رفع مشکل',
        'security'    => 'امنیت',
        'addon'       => 'افزودنی',
        'idea'        => 'ایده',
        'internal'    => 'داخلی',
    );
}

function kmpr_roadmap_status_colors()
{
    return array(
        'inbox' => '#0ea5e9', 'accepted' => '#10b981', 'addon' => '#f59e0b', 'backlog' => '#64748b',
        'planned' => '#8b5cf6', 'in_progress' => '#6366f1', 'ignored' => '#94a3b8',
    );
}

/* =========================================================================
 * Pure helpers (versions, dates, signature) — no WordPress state
 * ====================================================================== */

/** "v1.9.0" → "1.9.0"; anything that is not a version → ''. */
function kmpr_rm_ver($v)
{
    $v = ltrim(trim((string) $v), 'vV');
    return preg_match('/^\d+(\.\d+){0,3}([\-+][0-9A-Za-z.\-]+)?$/', $v) ? $v : '';
}

/** Is $a a newer version than $b ('' = no version)? */
function kmpr_rm_newer($a, $b)
{
    $a = kmpr_rm_ver($a);
    $b = kmpr_rm_ver($b);
    return $a !== '' && ($b === '' || version_compare($a, $b, '>'));
}

/** Minor bump: "1.9" → "1.10", "1.9.0" → "1.10.0", "2" → "2.1", '' → "1.0". */
function kmpr_rm_bump($v)
{
    if (!preg_match('/^(\d+)(?:\.(\d+))?(\.\d+)?/', kmpr_rm_ver($v), $m)) {
        return '1.0';
    }
    $minor = (isset($m[2]) && $m[2] !== '') ? (int) $m[2] + 1 : 1;
    return $m[1] . '.' . $minor . (!empty($m[3]) ? '.0' : '');
}

function kmpr_rm_key_norm($key)
{
    return (string) preg_replace('/[^a-z0-9._\-]/', '', strtolower(trim((string) $key)));
}

/** "sha256=<hex>" of timestamp + "." + raw body. */
function kmpr_roadmap_sign($secret, $timestamp, $raw)
{
    return 'sha256=' . hash_hmac('sha256', $timestamp . '.' . $raw, (string) $secret);
}

/** '' when the signature is valid, otherwise an error code (no_secret|bad_timestamp|stale|bad_signature). */
function kmpr_roadmap_check_signature($secret, $timestamp, $signature, $raw, $now = null)
{
    $now       = $now === null ? time() : (int) $now;
    $timestamp = trim((string) $timestamp);
    if ((string) $secret === '') {
        return 'no_secret';
    }
    if (!preg_match('/^\d{9,11}$/', $timestamp)) {
        return 'bad_timestamp';
    }
    if (abs($now - (int) $timestamp) > KMPR_RM_WINDOW) {
        return 'stale';
    }
    $signature = strtolower(trim((string) $signature));
    if (!preg_match('/^sha256=[0-9a-f]{64}$/', $signature)) {
        return 'bad_signature';
    }
    return hash_equals(kmpr_roadmap_sign($secret, $timestamp, $raw), $signature) ? '' : 'bad_signature';
}

/** Next Saturday 10:00 Asia/Tehran (unix) strictly after $now. */
function kmpr_rm_next_digest_time($now = null)
{
    $now = $now === null ? time() : (int) $now;
    $t   = (new DateTimeImmutable('@' . $now))->setTimezone(new DateTimeZone('Asia/Tehran'))->setTime(10, 0);
    for ($i = 0; $i < 8 && ((int) $t->format('w') !== 6 || $t->getTimestamp() <= $now); $i++) {
        $t = $t->modify('+1 day')->setTime(10, 0);
    }
    return $t->getTimestamp();
}

/** Commit subject → item title: drops a «type(scope)!:» prefix and, for `ver` commits, a «ver 1.2.3» prefix. */
function kmpr_rm_clean_subject($subject, $is_ver = false)
{
    $s = trim(preg_replace('/\s+/u', ' ', (string) $subject));
    $s = preg_replace('/^[a-z]+(\([^)]*\))?!?:\s*/i', '', $s);
    if ($is_ver) {
        $s = preg_replace('/^(?:ver(?:sion)?|release|v)\s*[:\-]?\s*v?\d+(?:\.\d+)*(?:[\-+][0-9a-z.\-]+)?\s*[:\-–—]?\s*/iu', '', $s);
    }
    return trim((string) $s, " \t-–—:");
}

/** Version of a payload: `version`, else a «ver 1.2.3» commit subject. */
function kmpr_roadmap_payload_version($body)
{
    $v = kmpr_rm_ver($body['version'] ?? '');
    if ($v !== '') {
        return $v;
    }
    foreach ((array) ($body['commits'] ?? array()) as $c) {
        if (is_array($c) && strtolower((string) ($c['type'] ?? '')) === 'ver'
            && preg_match('/\bv?(\d+(?:\.\d+){1,3})\b/i', (string) ($c['subject'] ?? ''), $m)) {
            $v = kmpr_rm_newer($m[1], $v) ? $m[1] : $v;
        }
    }
    return $v;
}

/**
 * Inbox items of a hook payload: from `items` (AI summary) when present, otherwise built from conventional commits.
 * Each: {title, desc, kind, importance, plan_hint, shas[], commit_url}.
 */
function kmpr_roadmap_payload_items($body)
{
    $commits = $urls = array();
    foreach (array_slice((array) ($body['commits'] ?? array()), 0, KMPR_RM_MAX_ITEMS) as $c) {
        if (!is_array($c)) {
            continue;
        }
        $sha = strtolower((string) preg_replace('/[^0-9a-f]/i', '', (string) ($c['sha'] ?? '')));
        if (strlen($sha) < 7 || strlen($sha) > 64) {
            continue;
        }
        $c['sha']    = $sha;
        $commits[]   = $c;
        $urls[$sha]  = esc_url_raw(mb_substr((string) ($c['url'] ?? ''), 0, 300));
    }
    $expand = function ($s) use ($urls) {
        $s = strtolower((string) preg_replace('/[^0-9a-f]/i', '', (string) $s));
        if (strlen($s) < 7) {
            return '';
        }
        if (!isset($urls[$s])) {
            foreach (array_keys($urls) as $full) {
                if (strpos($full, $s) === 0) {
                    return $full;
                }
            }
        }
        return $s;
    };
    $text = function ($v, $max) {
        return sanitize_text_field(mb_substr((string) $v, 0, $max));
    };
    $out   = array();
    $items = (isset($body['items']) && is_array($body['items'])) ? $body['items'] : array();

    if ($items || (!empty($body['ai']) && isset($body['items']) && is_array($body['items']))) {
        $kinds = array('feature', 'improvement', 'fix', 'security', 'internal');
        foreach (array_slice($items, 0, KMPR_RM_MAX_ITEMS) as $it) {
            if (!is_array($it)) {
                continue;
            }
            $kind = strtolower((string) ($it['kind'] ?? ''));
            $kind = in_array($kind, $kinds, true) ? $kind : 'improvement';
            if ($kind === 'internal') {
                continue;
            }
            if (!empty($it['addon_candidate'])) {
                $kind = 'addon';
            }
            $title = $text($it['title'] ?? '', 200);
            if ($title === '') {
                continue;
            }
            $shas = array_slice(array_values(array_unique(array_filter(array_map($expand, (array) ($it['shas'] ?? array()))))), 0, 50);
            $out[] = array(
                'title'      => $title,
                'desc'       => sanitize_textarea_field(mb_substr((string) ($it['desc'] ?? ''), 0, 2000)),
                'kind'       => $kind,
                'importance' => max(1, min(3, (int) ($it['importance'] ?? 2) ?: 2)),
                'plan_hint'  => $text($it['plan_hint'] ?? '', 120),
                'shas'       => $shas,
                'commit_url' => ($shas && !empty($urls[$shas[0]])) ? $urls[$shas[0]] : '',
            );
        }
        return $out;
    }

    $map = array('feat' => array('feature', 2), 'perf' => array('improvement', 2), 'security' => array('security', 3), 'fix' => array('fix', 1), 'ver' => array('feature', 2));
    foreach ($commits as $c) {
        $type = strtolower((string) ($c['type'] ?? ''));
        if (!isset($map[$type])) {
            continue;
        }
        $title = $text(kmpr_rm_clean_subject($c['subject'] ?? '', $type === 'ver'), 200);
        if ($title === '') {
            continue;
        }
        $out[] = array(
            'title'      => $title,
            'desc'       => sanitize_textarea_field(mb_substr(trim((string) ($c['body'] ?? '')), 0, 2000)),
            'kind'       => $map[$type][0],
            'importance' => !empty($c['breaking']) ? 3 : $map[$type][1],
            'plan_hint'  => '',
            'shas'       => array($c['sha']),
            'commit_url' => $urls[$c['sha']] ?? '',
        );
    }
    return $out;
}

/* =========================================================================
 * WordPress helpers (secret, dates)
 * ====================================================================== */

/** Constant KMPR_ROADMAP_SECRET (wp-config) wins; else option kmpr_roadmap_secret (48 chars, generated on first need). */
function kmpr_roadmap_secret()
{
    if (defined('KMPR_ROADMAP_SECRET') && (string) KMPR_ROADMAP_SECRET !== '') {
        return (string) KMPR_ROADMAP_SECRET;
    }
    $s = (string) get_option('kmpr_roadmap_secret', '');
    if (strlen($s) < 32) {
        $s = wp_generate_password(48, false, false);
        update_option('kmpr_roadmap_secret', $s, false);
    }
    return $s;
}

function kmpr_rm_today()
{
    return wp_date('Ymd');
}

/** Ymd (site timezone, 00:00) → unix; 0 when invalid. */
function kmpr_rm_ymd_ts($ymd)
{
    if (!preg_match('/^\d{8}$/', (string) $ymd)) {
        return 0;
    }
    $d = date_create_immutable_from_format('!Ymd', (string) $ymd, wp_timezone());
    return $d ? $d->getTimestamp() : 0;
}

/** Ymd → «۱۵ آذر ۱۴۰۵» */
function kmpr_rm_ymd_shamsi($ymd)
{
    return (preg_match('/^\d{8}$/', (string) $ymd) && function_exists('shamsi_date')) ? shamsi_date('j F Y', strtotime($ymd . ' 12:00:00 UTC')) : '';
}

/** Unix → shamsi date in the site timezone. */
function kmpr_rm_shamsi($ts, $format = 'j F Y')
{
    $ts = (int) $ts;
    if (!$ts || !function_exists('shamsi_date')) {
        return '';
    }
    return shamsi_date($format, $ts + (int) wp_timezone()->getOffset(new DateTime('@' . $ts)));
}

/** Rows of a product repeater (sp_changelog / sp_addons) as plain arrays with every sub-field present. */
function kmpr_rm_rows($pid, $name)
{
    $subs = kmpr_shop_repeaters()[$name] ?? array();
    $raw  = kmpr_shop_get($pid, $name);
    $rows = array();
    foreach (is_array($raw) ? $raw : array() as $row) {
        if (!is_array($row)) {
            continue;
        }
        $clean = array();
        foreach ($subs as $sub) {
            $v           = $row[$sub] ?? '';
            $clean[$sub] = is_bool($v) ? (int) $v : $v;
        }
        $rows[] = $clean;
    }
    return $rows;
}

/* =========================================================================
 * Post type shop_change
 * ====================================================================== */

add_action('init', function () {
    register_post_type('shop_change', array(
        'labels'              => array(
            'name' => 'تغییرات و ایده‌ها', 'singular_name' => 'تغییر', 'menu_name' => 'تغییرات و ایده‌ها', 'all_items' => 'تغییرات و ایده‌ها',
            'add_new' => 'افزودن ایده', 'add_new_item' => 'افزودن تغییر / ایده', 'edit_item' => 'ویرایش تغییر', 'new_item' => 'تغییر جدید',
            'search_items' => 'جستجوی تغییرات', 'not_found' => 'موردی پیدا نشد', 'not_found_in_trash' => 'موردی در زباله‌دان نیست',
        ),
        'public'              => false,
        'publicly_queryable'  => false,
        'exclude_from_search' => true,
        'show_ui'             => true,
        'show_in_menu'        => 'edit.php?post_type=shop_product',
        'show_in_rest'        => false,
        'query_var'           => false,
        'rewrite'             => false,
        'supports'            => array('title', 'editor'),
        'capability_type'     => 'post',
        'map_meta_cap'        => true,
    ));
}, 11);

/* =========================================================================
 * Data API
 * ====================================================================== */

/** Normalized change (see contract). */
function kmpr_roadmap_change($post)
{
    $post = get_post($post);
    if (!$post || $post->post_type !== 'shop_change') {
        return null;
    }
    $id     = (int) $post->ID;
    $m      = function ($k) use ($id) {
        return get_post_meta($id, '_rm_' . $k, true);
    };
    $sl     = kmpr_roadmap_status_labels();
    $kl     = kmpr_roadmap_kind_labels();
    $status = isset($sl[$m('status')]) ? $m('status') : 'inbox';
    $kind   = isset($kl[$m('kind')]) ? $m('kind') : 'idea';
    $pid    = (int) $m('product_id');
    return array(
        'id'            => $id,
        'product_id'    => $pid,
        'product_title' => $pid ? html_entity_decode(get_the_title($pid), ENT_QUOTES, 'UTF-8') : '',
        'title'         => html_entity_decode(get_the_title($post), ENT_QUOTES, 'UTF-8'),
        'desc'          => trim(wp_strip_all_tags((string) $post->post_content)),
        'status'        => $status,
        'status_label'  => $sl[$status],
        'kind'          => $kind,
        'kind_label'    => $kl[$kind],
        'importance'    => max(1, min(3, (int) $m('importance') ?: 2)),
        'source'        => $m('source') === 'hook' ? 'hook' : 'manual',
        'plan_hint'     => (string) $m('plan_hint'),
        'effort'        => in_array($m('effort'), array('s', 'm', 'l'), true) ? $m('effort') : '',
        'shas'          => array_values(array_filter((array) $m('shas'))),
        'commit_url'    => (string) $m('commit_url'),
        'repo'          => (string) $m('repo'),
        'version'       => (string) $m('version'),
        'date'          => function_exists('shamsi_date') ? shamsi_date('j F Y', strtotime($post->post_date . ' UTC')) : '',
        'decided_at'    => (int) $m('decided_at'),
    );
}

/** Store a string/array meta safely (update_post_meta() unslashes). */
function kmpr_rm_meta($id, $key, $value)
{
    update_post_meta($id, $key, wp_slash($value));
}

/**
 * Create a change. $d: product_id, title, desc, kind, importance, status, source, plan_hint, effort, shas[], commit_url, repo, delivery.
 * Returns the post id or WP_Error. (Status is stored as given; use kmpr_roadmap_decide() for accepted/addon side effects.)
 */
function kmpr_roadmap_create($d)
{
    $pid = (int) ($d['product_id'] ?? 0);
    if (!$pid || get_post_type($pid) !== 'shop_product') {
        return new WP_Error('kmpr_rm_product', 'محصول پیدا نشد.', array('status' => 422));
    }
    $title = sanitize_text_field(mb_substr((string) ($d['title'] ?? ''), 0, 200));
    if ($title === '') {
        return new WP_Error('kmpr_rm_title', 'عنوان را وارد کنید.', array('status' => 422));
    }
    $id = wp_insert_post(wp_slash(array(
        'post_type'    => 'shop_change',
        'post_status'  => 'publish',
        'post_title'   => $title,
        'post_content' => sanitize_textarea_field(mb_substr((string) ($d['desc'] ?? ''), 0, 4000)),
        'post_author'  => get_current_user_id() ?: 1,
    )), true);
    if (is_wp_error($id)) {
        return $id;
    }
    $kinds  = kmpr_roadmap_kind_labels();
    $states = kmpr_roadmap_status_labels();
    $shas   = array_values(array_filter(array_map('strval', (array) ($d['shas'] ?? array()))));
    $meta   = array(
        'product_id' => $pid,
        'status'     => isset($states[$d['status'] ?? '']) ? $d['status'] : 'inbox',
        'kind'       => isset($kinds[$d['kind'] ?? '']) ? $d['kind'] : 'idea',
        'importance' => max(1, min(3, (int) ($d['importance'] ?? 2) ?: 2)),
        'source'     => ($d['source'] ?? '') === 'hook' ? 'hook' : 'manual',
        'plan_hint'  => sanitize_text_field((string) ($d['plan_hint'] ?? '')),
        'effort'     => in_array($d['effort'] ?? '', array('s', 'm', 'l'), true) ? $d['effort'] : '',
        'shas'       => $shas,
        'commit_url' => esc_url_raw((string) ($d['commit_url'] ?? '')),
        'repo'       => sanitize_text_field((string) ($d['repo'] ?? '')),
        'delivery'   => sanitize_text_field((string) ($d['delivery'] ?? '')),
        'version'    => '',
        'decided_at' => 0,
    );
    foreach ($meta as $k => $v) {
        kmpr_rm_meta($id, '_rm_' . $k, $v);
    }
    foreach ($shas as $sha) { // one row per sha → cheap dedupe lookups
        add_post_meta($id, '_rm_sha', $sha);
    }
    return (int) $id;
}

/** Shas of $shas already stored for a product (any status, trash included). */
function kmpr_rm_known_shas($pid, $shas)
{
    $shas = array_values(array_filter(array_map('strval', (array) $shas)));
    if (!$shas) {
        return array();
    }
    global $wpdb;
    $in  = implode(',', array_fill(0, count($shas), '%s'));
    $sql = $wpdb->prepare(
        "SELECT DISTINCT s.meta_value FROM {$wpdb->postmeta} s
         JOIN {$wpdb->postmeta} p ON p.post_id = s.post_id AND p.meta_key = '_rm_product_id' AND p.meta_value = %s
         WHERE s.meta_key = '_rm_sha' AND s.meta_value IN ($in)", // phpcs:ignore -- placeholders built above
        array_merge(array((string) (int) $pid), $shas)
    );
    return array_map('strval', (array) $wpdb->get_col($sql)); // phpcs:ignore -- prepared above
}

/** A not-ignored change with this exact title already exists for the product (dedupe for items without shas). */
function kmpr_rm_title_exists($pid, $title)
{
    return (bool) get_posts(array(
        'post_type' => 'shop_change', 'post_status' => 'any', 'title' => $title, 'posts_per_page' => 1, 'fields' => 'ids', 'no_found_rows' => true,
        'meta_query' => array(array('key' => '_rm_product_id', 'value' => (int) $pid)),
    ));
}

/** Products whose «کلید منبع» (sp_rm_key) equals $key (several products may share a key). */
function kmpr_roadmap_products_by_key($key)
{
    $key = kmpr_rm_key_norm($key);
    if ($key === '') {
        return array();
    }
    $ids = get_posts(array(
        'post_type' => 'shop_product', 'post_status' => array('publish', 'draft', 'pending', 'private', 'future'), 'posts_per_page' => 100,
        'fields' => 'ids', 'no_found_rows' => true, 'meta_query' => array(array('key' => 'sp_rm_key', 'value' => '', 'compare' => '!=')),
    ));
    return array_values(array_filter(array_map('intval', $ids), function ($id) use ($key) {
        return kmpr_rm_key_norm(get_post_meta($id, 'sp_rm_key', true)) === $key;
    }));
}

/* ---------- Decisions ---------- */

/**
 * The one decision function (admin, panel, REST).
 * accepted → append to the public changelog (+ version bump); addon → row in sp_addons; other statuses → status only.
 *
 * @return array|WP_Error normalized change
 */
function kmpr_roadmap_decide($change_id, $status, $args = array())
{
    $post = get_post((int) $change_id);
    if (!$post || $post->post_type !== 'shop_change') {
        return new WP_Error('kmpr_rm_missing', 'مورد پیدا نشد.', array('status' => 404));
    }
    $status = (string) $status;
    if (!isset(kmpr_roadmap_status_labels()[$status])) {
        return new WP_Error('kmpr_rm_status', 'وضعیت نامعتبر است.', array('status' => 422));
    }
    $id   = (int) $post->ID;
    $pid  = (int) get_post_meta($id, '_rm_product_id', true);
    $prev = (string) get_post_meta($id, '_rm_status', true) ?: 'inbox';
    if (in_array($status, array('accepted', 'addon'), true) && (!$pid || get_post_type($pid) !== 'shop_product')) {
        return new WP_Error('kmpr_rm_product', 'محصول این مورد پیدا نشد.', array('status' => 422));
    }

    // The title becomes public text (changelog line / add-on name): allow rewriting it while deciding.
    $new_title = trim(sanitize_text_field((string) ($args['title'] ?? '')));
    if ($new_title !== '' && $new_title !== $post->post_title && in_array($status, array('accepted', 'addon'), true)) {
        wp_update_post(array('ID' => $id, 'post_title' => mb_substr($new_title, 0, 160)));
        $post = get_post($id);
    }

    if ($status === 'accepted' && !($prev === 'accepted' && (string) get_post_meta($id, '_rm_version', true) !== '')) {
        kmpr_rm_meta($id, '_rm_version', kmpr_roadmap_publish($pid, get_the_title($post)));
    } elseif ($status === 'addon') {
        kmpr_rm_meta($id, '_rm_addon_key', kmpr_roadmap_add_addon($pid, $post, (array) $args));
    }
    update_post_meta($id, '_rm_status', $status);
    update_post_meta($id, '_rm_decided_at', time());
    do_action('kmpr_roadmap_decided', $id, $status, $prev);
    return kmpr_roadmap_change($id);
}

/**
 * Append a title to the product changelog. Target = the newest row when its version equals sp_version, it is ≤ 30 days old
 * and no newer version came in from the repo; otherwise a new row on top (repo version if newer, else a minor bump).
 * Returns the version the item was published in.
 */
function kmpr_roadmap_publish($pid, $title)
{
    $title = trim(html_entity_decode(wp_strip_all_tags((string) $title), ENT_QUOTES, 'UTF-8'));
    $rows  = kmpr_rm_rows($pid, 'sp_changelog');
    $cur   = kmpr_rm_ver(get_post_meta($pid, 'sp_version', true));
    $next  = kmpr_rm_ver(get_post_meta($pid, '_kmpr_rm_next_version', true));
    $next  = kmpr_rm_newer($next, $cur) ? $next : '';
    $today = kmpr_rm_today();
    $top   = $rows[0] ?? null;
    $ts    = $top ? kmpr_rm_ymd_ts($top['date']) : 0;

    if ($top && $cur !== '' && $next === '' && kmpr_rm_ver($top['version']) === $cur && $ts && (time() - $ts) <= 30 * DAY_IN_SECONDS) {
        $lines = kmpr_lines($top['items']);
        if (!in_array($title, $lines, true)) {
            $lines[] = $title;
        }
        $rows[0]['items'] = implode("\n", $lines);
        $ver              = $cur;
    } else {
        $ver = $next !== '' ? $next : kmpr_rm_bump($cur);
        array_unshift($rows, array('version' => $ver, 'date' => $today, 'items' => $title));
    }
    kmpr_shop_seed_field($pid, 'sp_changelog', $rows);
    kmpr_shop_seed_field($pid, 'sp_version', $ver);
    kmpr_shop_seed_field($pid, 'sp_updated', $today);
    delete_post_meta($pid, '_kmpr_rm_next_version');
    /**
     * A changelog line was published. $new_version = true when it opened a new version (channels announce those).
     *
     * @param int    $pid         shop_product id
     * @param string $ver         version the line was published in
     * @param string $title       the public changelog line
     * @param bool   $new_version whether this created a new version entry
     */
    do_action('kmpr_roadmap_published', (int) $pid, $ver, $title, $ver !== $cur);
    return $ver;
}

/** Add (or, when deciding again, update) the paid add-on row of a change. Returns the add-on key. */
function kmpr_roadmap_add_addon($pid, $post, $args)
{
    $rows    = kmpr_rm_rows($pid, 'sp_addons');
    $price   = max(0, (int) kmpr_latin_digits((string) ($args['price'] ?? 0)));
    $percent = max(0, min(100, (int) kmpr_latin_digits((string) ($args['percent'] ?? 0))));
    $period  = in_array($args['period'] ?? '', array('once', 'yearly'), true) ? $args['period'] : 'once';
    $old     = (string) get_post_meta($post->ID, '_rm_addon_key', true);
    if ($old !== '') {
        foreach ($rows as $i => $row) {
            if ((string) $row['key'] === $old) {
                if ($price || $percent) {
                    $rows[$i] = array_merge($row, array('price' => $price, 'percent' => $percent, 'period' => $period, 'active' => 1));
                    kmpr_shop_seed_field($pid, 'sp_addons', $rows);
                }
                return $old;
            }
        }
    }
    $title = trim(html_entity_decode(get_the_title($post), ENT_QUOTES, 'UTF-8'));
    $base  = sanitize_title($title);
    if ($base === '' || strpos($base, '%') !== false) { // non-Latin title → stable latin key
        $base = 'addon-' . (int) $post->ID;
    }
    $base  = substr($base, 0, 40);
    $taken = array_map('strval', array_column($rows, 'key'));
    $key   = $base;
    for ($n = 2; in_array($key, $taken, true); $n++) {
        $key = $base . '-' . $n;
    }
    $desc   = kmpr_lines(wp_strip_all_tags((string) $post->post_content));
    $rows[] = array(
        'key' => $key, 'name' => $title, 'desc' => $desc ? mb_substr($desc[0], 0, 200) : '',
        'price' => $price, 'percent' => $percent, 'period' => $period, 'active' => ($price || $percent) ? 1 : 0,
    );
    kmpr_shop_seed_field($pid, 'sp_addons', $rows);
    return $key;
}

/** Mark the product price as reviewed today; returns the product summary. */
function kmpr_roadmap_price_reviewed($product_id)
{
    $product_id = (int) $product_id;
    if (get_post_type($product_id) !== 'shop_product') {
        return null;
    }
    kmpr_shop_seed_field($product_id, 'sp_rm_price_reviewed', kmpr_rm_today());
    return kmpr_roadmap_product($product_id);
}

/* ---------- Product summaries ---------- */

/** [product_id => [status => n]] for every non-trashed change. */
function kmpr_rm_counts()
{
    global $wpdb;
    $rows = $wpdb->get_results(
        "SELECT pm.meta_value pid, st.meta_value status, COUNT(*) n FROM {$wpdb->posts} p
         JOIN {$wpdb->postmeta} pm ON pm.post_id = p.ID AND pm.meta_key = '_rm_product_id'
         JOIN {$wpdb->postmeta} st ON st.post_id = p.ID AND st.meta_key = '_rm_status'
         WHERE p.post_type = 'shop_change' AND p.post_status = 'publish'
         GROUP BY pm.meta_value, st.meta_value",
        ARRAY_A
    );
    $out = array();
    foreach ((array) $rows as $r) {
        $out[(int) $r['pid']][$r['status']] = (int) $r['n'];
    }
    return $out;
}

/** Accepted changes of a product decided after a unix time. */
function kmpr_rm_accepted_since($pid, $since)
{
    global $wpdb;
    return (int) $wpdb->get_var($wpdb->prepare(
        "SELECT COUNT(*) FROM {$wpdb->posts} p
         JOIN {$wpdb->postmeta} pm ON pm.post_id = p.ID AND pm.meta_key = '_rm_product_id' AND pm.meta_value = %s
         JOIN {$wpdb->postmeta} st ON st.post_id = p.ID AND st.meta_key = '_rm_status' AND st.meta_value = 'accepted'
         LEFT JOIN {$wpdb->postmeta} dc ON dc.post_id = p.ID AND dc.meta_key = '_rm_decided_at'
         WHERE p.post_type = 'shop_change' AND p.post_status = 'publish' AND CAST(COALESCE(dc.meta_value, '0') AS UNSIGNED) >= %d",
        (string) (int) $pid,
        (int) $since
    ));
}

function kmpr_rm_product_summary($pid, $counts)
{
    $pid      = (int) $pid;
    $reviewed = kmpr_rm_ymd_ts((string) get_post_meta($pid, 'sp_rm_price_reviewed', true));
    $every    = get_post_meta($pid, 'sp_rm_review_every', true);
    $every    = ($every === '' || $every === null) ? 5 : max(0, (int) $every);
    $since    = kmpr_rm_accepted_since($pid, $reviewed);
    $c        = $counts[$pid] ?? array();
    $last     = (int) get_post_meta($pid, '_kmpr_rm_last', true);
    $out      = array();
    foreach (array('inbox', 'backlog', 'planned', 'in_progress', 'accepted', 'addon') as $s) {
        $out[$s] = (int) ($c[$s] ?? 0);
    }
    return array(
        'id'                    => $pid,
        'title'                 => html_entity_decode(get_the_title($pid), ENT_QUOTES, 'UTF-8'),
        'url'                   => get_post_status($pid) === 'publish' ? (string) get_permalink($pid) : '',
        'key'                   => kmpr_rm_key_norm(get_post_meta($pid, 'sp_rm_key', true)),
        'repo'                  => trim((string) get_post_meta($pid, 'sp_rm_repo', true)),
        'version'               => kmpr_rm_ver(get_post_meta($pid, 'sp_version', true)),
        'updated'               => kmpr_rm_ymd_shamsi((string) get_post_meta($pid, 'sp_updated', true)),
        'counts'                => $out,
        'accepted_since_review' => $since,
        'review_every'          => $every,
        'price_review_due'      => $every > 0 && $since >= $every,
        'last_delivery'         => $last ? kmpr_rm_shamsi($last, 'j F Y، H:i') : '',
    );
}

/** Every product (published, draft, private) with roadmap counts — menu_order, then title. */
function kmpr_roadmap_products()
{
    $ids = get_posts(array(
        'post_type' => 'shop_product', 'post_status' => array('publish', 'draft', 'pending', 'private', 'future'), 'posts_per_page' => 200,
        'fields' => 'ids', 'no_found_rows' => true, 'orderby' => array('menu_order' => 'ASC', 'title' => 'ASC'),
    ));
    $counts = kmpr_rm_counts();
    return array_map(function ($pid) use ($counts) {
        return kmpr_rm_product_summary($pid, $counts);
    }, array_map('intval', $ids));
}

function kmpr_roadmap_product($product_id)
{
    return get_post_type((int) $product_id) === 'shop_product' ? kmpr_rm_product_summary((int) $product_id, kmpr_rm_counts()) : null;
}

/** Total inbox items (panel badge). */
function kmpr_roadmap_inbox_count()
{
    if (function_exists('kmpr_shop_on') && !kmpr_shop_on()) {
        return 0;
    }
    global $wpdb;
    return (int) $wpdb->get_var(
        "SELECT COUNT(*) FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} st ON st.post_id = p.ID AND st.meta_key = '_rm_status'
         WHERE p.post_type = 'shop_change' AND p.post_status = 'publish' AND st.meta_value = 'inbox'"
    );
}

/** Changes, newest first. $status: a status, 'open' (backlog+planned+in_progress), 'published' (accepted+addon), 'all' or a comma list. */
function kmpr_roadmap_items($status = 'inbox', $product = 0, $limit = 100)
{
    $labels = kmpr_roadmap_status_labels();
    $alias  = array('open' => array('backlog', 'planned', 'in_progress'), 'published' => array('accepted', 'addon'));
    $list   = array();
    foreach (explode(',', (string) $status) as $s) {
        $s    = sanitize_key($s);
        $list = array_merge($list, $alias[$s] ?? (isset($labels[$s]) ? array($s) : array()));
    }
    $mq = array();
    if ($status !== 'all') {
        $mq[] = array('key' => '_rm_status', 'value' => $list ?: array('inbox'), 'compare' => 'IN');
    }
    if ((int) $product) {
        $mq[] = array('key' => '_rm_product_id', 'value' => (int) $product);
    }
    $ids = get_posts(array(
        'post_type' => 'shop_change', 'post_status' => 'publish', 'posts_per_page' => max(1, min(100, (int) $limit)), 'fields' => 'ids',
        'no_found_rows' => true, 'orderby' => array('date' => 'DESC', 'ID' => 'DESC'), 'meta_query' => $mq,
    ));
    return array_values(array_filter(array_map('kmpr_roadmap_change', $ids)));
}

/* =========================================================================
 * REST: hook (HMAC) + owner panel
 * ====================================================================== */

add_action('rest_api_init', function () {
    // Public route, auth = HMAC only (checked inside). Registered even with the shop off so the repo's Action never fails.
    register_rest_route('kmpr/v1', '/roadmap/hook', array(
        'methods'             => 'POST',
        'callback'            => 'kmpr_roadmap_rest_hook',
        'permission_callback' => '__return_true',
    ));

    if (function_exists('kmpr_shop_on') && !kmpr_shop_on()) {
        return;
    }
    $r = function ($path, $methods, $cb) {
        register_rest_route('kmpr/v1', '/panel/' . $path, array(
            'methods'             => $methods,
            'callback'            => $cb,
            'permission_callback' => function () {
                $ok = function_exists('kmpr_panel_can') ? kmpr_panel_can() : current_user_can('manage_options');
                return $ok ? true : new WP_Error('rest_forbidden', 'دسترسی ندارید.', array('status' => rest_authorization_required_code()));
            },
        ));
    };
    $r('roadmap', 'GET', 'kmpr_roadmap_rest_list');
    $r('roadmap/new', 'POST', 'kmpr_roadmap_rest_new');
    $r('roadmap/(?P<id>\d+)', 'POST', 'kmpr_roadmap_rest_decide');
    $r('roadmap/product/(?P<id>\d+)/price-reviewed', 'POST', 'kmpr_roadmap_rest_price_reviewed');
});

function kmpr_roadmap_rest_hook(WP_REST_Request $request)
{
    $fail = function ($message, $status) {
        return new WP_REST_Response(array('ok' => false, 'message' => $message), $status);
    };
    $raw = (string) $request->get_body(); // the exact bytes that were signed
    if (strlen($raw) > KMPR_RM_MAX_BODY) {
        return $fail('payload too large', 413);
    }
    $err = kmpr_roadmap_check_signature(kmpr_roadmap_secret(), $request->get_header('X-KMPR-Timestamp'), $request->get_header('X-KMPR-Signature'), $raw);
    if ($err !== '') {
        return $fail($err, 401);
    }
    $body = json_decode($raw, true);
    if (!is_array($body)) {
        return $fail('invalid json', 400);
    }

    // Replay protection: each delivery (or, without one, each exact body) is processed once.
    $delivery = substr((string) preg_replace('/[^A-Za-z0-9._:\-]/', '', (string) ($body['delivery'] ?? '')), 0, 80);
    $dkey     = $delivery !== '' ? $delivery : 'h:' . substr(hash('sha256', $raw), 0, 32);
    $seen     = (array) get_option('kmpr_rm_deliveries', array());
    if (in_array($dkey, $seen, true)) {
        return $fail('duplicate delivery', 409);
    }
    $seen[] = $dkey;
    update_option('kmpr_rm_deliveries', array_slice($seen, -200), false);

    if (function_exists('kmpr_shop_on') && !kmpr_shop_on()) {
        return new WP_REST_Response(array('ok' => true, 'created' => 0, 'products' => array(), 'note' => 'shop is off'), 202);
    }
    list($status, $data) = kmpr_roadmap_ingest($body, $delivery);
    return new WP_REST_Response($data, $status);
}

/** Process a verified hook payload → [http status, response body]. */
function kmpr_roadmap_ingest($body, $delivery = '')
{
    $key      = kmpr_rm_key_norm($body['product_key'] ?? '');
    $version  = kmpr_roadmap_payload_version($body);
    $products = kmpr_roadmap_products_by_key($key);
    $log      = function ($created) use ($key, $version, $delivery) {
        $log = (array) get_option('kmpr_rm_log', array());
        array_unshift($log, array('time' => time(), 'product_key' => $key, 'created' => (int) $created, 'version' => $version, 'delivery' => $delivery));
        update_option('kmpr_rm_log', array_slice($log, 0, 20), false);
    };
    if (!$products) {
        $log(0);
        return array(202, array('ok' => true, 'created' => 0, 'products' => array(), 'note' => 'no product has the source key «' . $key . '»'));
    }

    $items   = kmpr_roadmap_payload_items($body);
    $repo    = sanitize_text_field(mb_substr((string) ($body['repo'] ?? ''), 0, 100));
    $compare = esc_url_raw(mb_substr((string) ($body['compare_url'] ?? ''), 0, 300));
    $created = 0;
    $report  = array(); // pid => [titles], for the Telegram notice
    $urgent  = false;
    $vers    = array();
    $all     = array_values(array_unique(array_merge(array(), ...array_column($items, 'shas'))));
    foreach ($products as $pid) {
        $known = array_flip(kmpr_rm_known_shas($pid, $all)); // stored before this delivery (items may share a commit)
        foreach ($items as $it) {
            if ($it['shas']) {
                if (!array_diff($it['shas'], array_keys($known))) {
                    continue; // every commit already reported
                }
            } elseif (kmpr_rm_title_exists($pid, $it['title'])) {
                continue;
            }
            $id = kmpr_roadmap_create(array_merge($it, array(
                'product_id' => $pid, 'status' => 'inbox', 'source' => 'hook', 'repo' => $repo, 'delivery' => $delivery,
                'commit_url' => $it['commit_url'] ?: $compare,
            )));
            if (is_wp_error($id)) {
                continue;
            }
            $created++;
            $report[$pid][] = $it;
            $urgent         = $urgent || $it['importance'] >= 3;
        }
        if ($version !== '' && kmpr_rm_newer($version, get_post_meta($pid, 'sp_version', true))
            && kmpr_rm_newer($version, get_post_meta($pid, '_kmpr_rm_next_version', true))) {
            update_post_meta($pid, '_kmpr_rm_next_version', $version);
            $vers[$pid] = $version;
        }
        update_post_meta($pid, '_kmpr_rm_last', time());
    }
    $log($created);
    if ($urgent || $vers) {
        kmpr_roadmap_notify($report, $vers, $urgent);
    }
    return array(201, array('ok' => true, 'created' => $created, 'products' => $products));
}

/** Immediate Telegram notice (important change or a new version). */
function kmpr_roadmap_notify($report, $vers, $urgent)
{
    $names = array_map(fn($pid) => get_the_title($pid), array_unique(array_merge(array_keys($report), array_keys($vers))));
    kmpr_owner_news('roadmap', $urgent ? 'تغییر مهم در نقشهٔ راه' : 'نسخهٔ تازه آمادهٔ انتشار', implode('، ', $names), 'roadmap/');
    if (!function_exists('kmpr_tg_send') || !function_exists('kmpr_tg_token') || !kmpr_tg_token()) {
        return false;
    }
    $e     = function ($v) {
        return htmlspecialchars((string) $v, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    };
    $lines = array('🧭 <b>نقشه راه — ' . ($urgent ? 'تغییر مهم' : 'نسخه تازه') . '</b>', '');
    foreach (array_unique(array_merge(array_keys($report), array_keys($vers))) as $pid) {
        $items   = $report[$pid] ?? array();
        $lines[] = '📦 <b>' . $e(html_entity_decode(get_the_title($pid), ENT_QUOTES, 'UTF-8')) . '</b>'
            . (isset($vers[$pid]) ? ' — نسخه <code>' . $e($vers[$pid]) . '</code> آماده انتشار' : '')
            . ($items ? ' · ' . kmpr_fa_num(count($items)) . ' تغییر تازه' : '');
        usort($items, function ($a, $b) {
            return $b['importance'] <=> $a['importance'];
        });
        foreach (array_slice($items, 0, 5) as $it) {
            $lines[] = '• ' . str_repeat('★', (int) $it['importance']) . ' ' . $e($it['title']);
        }
        $lines[] = '';
    }
    return kmpr_tg_send(rtrim(implode("\n", $lines)), kmpr_roadmap_tg_buttons());
}

function kmpr_roadmap_tg_buttons()
{
    $row = array();
    if (function_exists('kmpr_panel_url')) {
        $row[] = array('text' => '🧭 بررسی در پنل', 'url' => kmpr_panel_url('roadmap'));
    }
    $row[] = array('text' => 'پیشخوان', 'url' => admin_url('edit.php?post_type=shop_change&kmpr_rm_status=inbox'));
    return array($row);
}

/* ---------- Owner panel routes ---------- */

function kmpr_roadmap_rest_list(WP_REST_Request $request)
{
    $status = (string) ($request->get_param('status') ?: 'inbox');
    return array(
        'products' => kmpr_roadmap_products(),
        'items'    => kmpr_roadmap_items($status, (int) $request->get_param('product'), 100),
    );
}

function kmpr_roadmap_rest_decide(WP_REST_Request $request)
{
    $p    = $request->get_json_params() ?: $request->get_body_params();
    $item = kmpr_roadmap_decide((int) $request['id'], (string) ($p['status'] ?? ''), array(
        'price' => $p['price'] ?? 0, 'percent' => $p['percent'] ?? 0, 'period' => (string) ($p['period'] ?? ''),
        'title' => (string) ($p['title'] ?? ''),
    ));
    if (is_wp_error($item)) {
        return $item;
    }
    return array('ok' => true, 'item' => $item, 'product' => kmpr_roadmap_product($item['product_id']));
}

function kmpr_roadmap_rest_new(WP_REST_Request $request)
{
    $p      = $request->get_json_params() ?: $request->get_body_params();
    $status = sanitize_key((string) ($p['status'] ?? '')) ?: 'backlog';
    $status = isset(kmpr_roadmap_status_labels()[$status]) ? $status : 'backlog';
    $kind   = sanitize_key((string) ($p['kind'] ?? '')) ?: 'idea';
    $id     = kmpr_roadmap_create(array(
        'product_id' => (int) ($p['product_id'] ?? 0),
        'title'      => (string) ($p['title'] ?? ''),
        'desc'       => (string) ($p['desc'] ?? ''),
        'kind'       => $kind,
        'importance' => (int) ($p['importance'] ?? 2),
        'status'     => in_array($status, array('accepted', 'addon'), true) ? 'backlog' : $status, // side effects via decide below
        'source'     => 'manual',
    ));
    if (is_wp_error($id)) {
        return $id;
    }
    $item = in_array($status, array('accepted', 'addon'), true)
        ? kmpr_roadmap_decide($id, $status, array('price' => $p['price'] ?? 0, 'percent' => $p['percent'] ?? 0, 'period' => (string) ($p['period'] ?? '')))
        : kmpr_roadmap_change($id);
    if (is_wp_error($item)) {
        return $item;
    }
    return new WP_REST_Response(array('ok' => true, 'item' => $item, 'product' => kmpr_roadmap_product($item['product_id'])), 201);
}

function kmpr_roadmap_rest_price_reviewed(WP_REST_Request $request)
{
    $product = kmpr_roadmap_price_reviewed((int) $request['id']);
    return $product ? array('ok' => true, 'product' => $product) : new WP_Error('kmpr_rm_product', 'محصول پیدا نشد.', array('status' => 404));
}

/* =========================================================================
 * Weekly Telegram digest (WP-cron)
 * ====================================================================== */

add_action('init', function () {
    if (wp_doing_ajax()) {
        return;
    }
    $on   = function_exists('kmpr_shop_on') ? kmpr_shop_on() : true;
    $next = wp_next_scheduled('kmpr_rm_digest');
    if ($on && !$next) {
        wp_schedule_event(kmpr_rm_next_digest_time(), 'weekly', 'kmpr_rm_digest');
    } elseif (!$on && $next) {
        wp_clear_scheduled_hook('kmpr_rm_digest');
    }
}, 30);

add_action('kmpr_rm_digest', 'kmpr_roadmap_send_digest');

/** Weekly digest; returns true when a message was sent. $force skips the «shop_rm_digest» switch (admin test button). */
function kmpr_roadmap_send_digest($force = false)
{
    if ((function_exists('kmpr_shop_on') && !kmpr_shop_on())
        || (!$force && function_exists('kmpr_option_on') && !kmpr_option_on('shop_rm_digest', true))
        || !function_exists('kmpr_tg_send') || !function_exists('kmpr_tg_token') || !kmpr_tg_token()) {
        return false;
    }
    $e     = function ($v) {
        return htmlspecialchars((string) $v, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    };
    $lines = array();
    foreach (kmpr_roadmap_products() as $p) {
        $n = $p['counts']['inbox'];
        if (!$n && !$p['price_review_due']) {
            continue;
        }
        $lines[] = '🧭 <b>' . $e($p['title']) . '</b>' . ($p['version'] !== '' ? ' v' . $e($p['version']) : '') . ': ' . kmpr_fa_num($n) . ' تغییر تازه';
        if ($n) {
            $top = kmpr_roadmap_items('inbox', $p['id'], 100);
            usort($top, function ($a, $b) {
                return $b['importance'] <=> $a['importance'];
            });
            foreach (array_slice($top, 0, 5) as $it) {
                $lines[] = '• ' . str_repeat('★', $it['importance']) . ' ' . $e($it['title']);
            }
        }
        if ($p['price_review_due']) {
            $lines[] = '💰 وقت بازبینی قیمت (' . kmpr_fa_num($p['accepted_since_review']) . ' تغییر از آخرین بازبینی)';
        }
        $lines[] = '';
    }
    if (!$lines) {
        return false;
    }
    array_unshift($lines, '🗓 <b>مرور هفتگی نقشه راه محصولات</b>', '');
    return kmpr_tg_send(rtrim(implode("\n", $lines)), kmpr_roadmap_tg_buttons());
}

/* =========================================================================
 * wp-admin: shop_change list, edit box, «نقشه راه و اتصال» page
 * ====================================================================== */

function kmpr_rm_badge($label, $color)
{
    return sprintf('<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:%1$s22;color:%1$s;font-weight:700;white-space:nowrap">%2$s</span>', esc_attr($color), esc_html($label));
}

function kmpr_rm_decide_url($id, $status)
{
    return wp_nonce_url(admin_url('admin-post.php?action=kmpr_rm_decide&id=' . (int) $id . '&status=' . $status), 'kmpr_rm_decide_' . (int) $id);
}

/* ---------- List ---------- */

add_filter('manage_shop_change_posts_columns', function ($cols) {
    return array(
        'cb'             => $cols['cb'] ?? '',
        'title'          => 'عنوان',
        'kmpr_rm_product' => 'محصول',
        'kmpr_rm_status' => 'وضعیت',
        'kmpr_rm_kind'   => 'نوع',
        'kmpr_rm_imp'    => 'اهمیت',
        'kmpr_rm_source' => 'منبع',
        'date'           => 'تاریخ',
    );
});

add_action('manage_shop_change_posts_custom_column', function ($col, $id) {
    $c = kmpr_roadmap_change($id);
    if (!$c) {
        return;
    }
    switch ($col) {
        case 'kmpr_rm_product':
            echo $c['product_id'] ? '<a href="' . esc_url(add_query_arg(array('post_type' => 'shop_change', 'kmpr_rm_product' => $c['product_id']), admin_url('edit.php'))) . '">' . esc_html($c['product_title']) . '</a>' : '—';
            break;
        case 'kmpr_rm_status':
            echo kmpr_rm_badge($c['status_label'], kmpr_roadmap_status_colors()[$c['status']] ?? '#64748b'); // escaped inside
            if ($c['version'] !== '' && $c['status'] === 'accepted') {
                echo '<br><small>نسخه ' . esc_html($c['version']) . '</small>';
            }
            break;
        case 'kmpr_rm_kind':
            echo esc_html($c['kind_label']);
            echo $c['plan_hint'] !== '' ? '<br><small>' . esc_html($c['plan_hint']) . '</small>' : '';
            break;
        case 'kmpr_rm_imp':
            echo '<span style="color:#f59e0b;letter-spacing:1px" title="' . esc_attr($c['importance']) . '">' . esc_html(str_repeat('★', $c['importance'])) . '</span>';
            break;
        case 'kmpr_rm_source':
            echo $c['source'] === 'hook' ? 'گیت‌هاب' : 'دستی';
            if ($c['commit_url'] !== '') {
                echo '<br><a target="_blank" rel="noopener" href="' . esc_url($c['commit_url']) . '">' . esc_html($c['shas'] ? substr($c['shas'][0], 0, 7) : 'کامیت') . '</a>';
            }
            break;
    }
}, 10, 2);

add_filter('post_row_actions', function ($actions, $post) {
    if ($post->post_type !== 'shop_change' || !current_user_can('manage_options')) {
        return $actions;
    }
    $status = (string) get_post_meta($post->ID, '_rm_status', true) ?: 'inbox';
    $add    = array();
    foreach (array('accepted' => 'افزودن به محصول', 'addon' => 'افزودنی', 'backlog' => 'بک‌لاگ', 'ignored' => 'نادیده') as $s => $label) {
        if ($s !== $status) {
            $add['kmpr_rm_' . $s] = '<a href="' . esc_url(kmpr_rm_decide_url($post->ID, $s)) . '">' . esc_html($label) . '</a>';
        }
    }
    unset($actions['inline hide-if-no-js']);
    return $add + $actions;
}, 10, 2);

add_action('admin_post_kmpr_rm_decide', function () {
    $id = (int) ($_GET['id'] ?? 0);
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_rm_decide_' . $id)) {
        wp_die('دسترسی ندارید.');
    }
    $res = kmpr_roadmap_decide($id, sanitize_key((string) ($_GET['status'] ?? '')));
    $to  = wp_get_referer() ?: admin_url('edit.php?post_type=shop_change');
    wp_safe_redirect(add_query_arg('kmpr_rm_msg', is_wp_error($res) ? 'err' : 'ok-' . sanitize_key((string) $_GET['status']), remove_query_arg('kmpr_rm_msg', $to)));
    exit;
});

add_filter('bulk_actions-edit-shop_change', function ($actions) {
    if (current_user_can('manage_options')) {
        $actions['kmpr_rm_accepted'] = 'افزودن به محصول';
        $actions['kmpr_rm_addon']    = 'افزودنی پولی';
        $actions['kmpr_rm_backlog']  = 'انتقال به بک‌لاگ';
        $actions['kmpr_rm_ignored']  = 'نادیده';
    }
    return $actions;
});

add_filter('handle_bulk_actions-edit-shop_change', function ($redirect, $action, $ids) {
    if (strpos($action, 'kmpr_rm_') !== 0 || !current_user_can('manage_options')) {
        return $redirect;
    }
    $status = substr($action, 8);
    $ok     = 0;
    foreach ((array) $ids as $id) {
        $ok += is_wp_error(kmpr_roadmap_decide((int) $id, $status)) ? 0 : 1;
    }
    return add_query_arg('kmpr_rm_msg', 'bulk-' . $ok, remove_query_arg('kmpr_rm_msg', $redirect));
}, 10, 3);

add_action('admin_notices', function () {
    $msg = sanitize_key((string) ($_GET['kmpr_rm_msg'] ?? ''));
    if ($msg === '' || (($GLOBALS['typenow'] ?? '') !== 'shop_change' && ($_GET['page'] ?? '') !== 'kmpr-roadmap')) {
        return;
    }
    $map = array(
        'ok-accepted' => 'به تاریخچه نسخه‌های محصول اضافه شد.',
        'ok-addon'    => 'به‌عنوان افزودنی پولی (غیرفعال، بدون قیمت) به محصول اضافه شد؛ قیمت را در تب «نقشه راه» محصول وارد و فعالش کنید.',
        'err'         => 'انجام نشد.',
        'secret'      => 'کلید تازه ساخته شد؛ مقدار KMPR_ROADMAP_SECRET را در گیت‌هاب هم عوض کنید.',
        'digest-1'    => 'گزارش هفتگی به تلگرام ارسال شد.',
        'digest-0'    => 'چیزی برای گزارش نبود یا تلگرام تنظیم نشده است.',
    );
    $text = $map[$msg] ?? (strpos($msg, 'bulk-') === 0 ? kmpr_fa_num((int) substr($msg, 5)) . ' مورد انجام شد.' : 'انجام شد.');
    printf('<div class="notice notice-%s is-dismissible"><p>%s</p></div>', $msg === 'err' ? 'error' : 'success', esc_html($text));
});

add_action('restrict_manage_posts', function ($post_type) {
    if ($post_type !== 'shop_change') {
        return;
    }
    $cur = (int) ($_GET['kmpr_rm_product'] ?? 0);
    echo '<select name="kmpr_rm_product"><option value="">همه محصولات</option>';
    foreach (get_posts(array('post_type' => 'shop_product', 'post_status' => array('publish', 'draft', 'private'), 'posts_per_page' => 200, 'orderby' => 'title', 'order' => 'ASC')) as $p) {
        printf('<option value="%d"%s>%s</option>', (int) $p->ID, selected($cur, (int) $p->ID, false), esc_html(get_the_title($p)));
    }
    echo '</select>';
    $st = sanitize_key((string) ($_GET['kmpr_rm_status'] ?? ''));
    echo '<select name="kmpr_rm_status"><option value="">همه وضعیت‌ها</option>';
    foreach (array('open' => 'باز (بک‌لاگ + برنامه + در حال انجام)') + kmpr_roadmap_status_labels() as $k => $label) {
        printf('<option value="%s"%s>%s</option>', esc_attr($k), selected($st, $k, false), esc_html($label));
    }
    echo '</select>';
});

add_action('pre_get_posts', function ($q) {
    if (!is_admin() || !$q->is_main_query() || $q->get('post_type') !== 'shop_change') {
        return;
    }
    $mq = (array) $q->get('meta_query');
    if ($pid = (int) ($_GET['kmpr_rm_product'] ?? 0)) {
        $mq[] = array('key' => '_rm_product_id', 'value' => $pid);
    }
    $st = sanitize_key((string) ($_GET['kmpr_rm_status'] ?? ''));
    if ($st === 'open') {
        $mq[] = array('key' => '_rm_status', 'value' => array('backlog', 'planned', 'in_progress'), 'compare' => 'IN');
    } elseif (isset(kmpr_roadmap_status_labels()[$st])) {
        $mq[] = array('key' => '_rm_status', 'value' => $st);
    }
    if ($mq) {
        $q->set('meta_query', $mq);
    }
});

add_action('admin_head-edit.php', function () {
    if (($GLOBALS['typenow'] ?? '') === 'shop_change') {
        echo '<style>.column-kmpr_rm_product{width:160px}.column-kmpr_rm_status{width:140px}.column-kmpr_rm_kind,.column-kmpr_rm_source{width:110px}.column-kmpr_rm_imp{width:70px}</style>';
    }
});

/* ---------- Edit screen meta box (manual ideas + status changes go through kmpr_roadmap_decide) ---------- */

add_action('add_meta_boxes_shop_change', function () {
    add_meta_box('kmpr_rm_box', 'نقشه راه', 'kmpr_rm_meta_box', 'shop_change', 'side', 'high');
});

function kmpr_rm_meta_box($post)
{
    $c   = kmpr_roadmap_change($post) ?: array();
    $pid = (int) ($c['product_id'] ?? 0) ?: (int) ($_GET['product'] ?? 0);
    if ((string) get_post_meta($post->ID, '_rm_status', true) === '') { // new manual idea
        $c['status'] = 'backlog';
        $c['kind']   = 'idea';
    }
    wp_nonce_field('kmpr_rm_save', 'kmpr_rm_nonce');
    $select = function ($name, $choices, $cur) {
        echo '<select name="' . esc_attr($name) . '" style="width:100%">';
        foreach ($choices as $k => $label) {
            printf('<option value="%s"%s>%s</option>', esc_attr($k), selected((string) $cur, (string) $k, false), esc_html($label));
        }
        echo '</select>';
    };
    $products = array('' => '— انتخاب محصول —');
    foreach (get_posts(array('post_type' => 'shop_product', 'post_status' => array('publish', 'draft', 'private'), 'posts_per_page' => 200, 'orderby' => 'title', 'order' => 'ASC')) as $p) {
        $products[$p->ID] = get_the_title($p);
    }
    echo '<p><label><b>محصول</b></label><br>';
    $select('kmpr_rm[product_id]', $products, $pid);
    echo '</p><p><label><b>وضعیت</b></label><br>';
    $select('kmpr_rm[status]', kmpr_roadmap_status_labels(), $c['status'] ?? 'backlog');
    echo '<small>«اضافه شد به محصول» آن را در تاریخچه نسخه‌ها منتشر می‌کند.</small></p><p><label><b>نوع</b></label><br>';
    $select('kmpr_rm[kind]', kmpr_roadmap_kind_labels(), $c['kind'] ?? 'idea');
    echo '</p><p><label><b>اهمیت</b></label><br>';
    $select('kmpr_rm[importance]', array(1 => '★ کم', 2 => '★★ متوسط', 3 => '★★★ زیاد'), $c['importance'] ?? 2);
    echo '</p><p><label><b>حجم کار</b></label><br>';
    $select('kmpr_rm[effort]', array('' => '—', 's' => 'کوچک', 'm' => 'متوسط', 'l' => 'بزرگ'), $c['effort'] ?? '');
    echo '</p><p><label><b>پلن پیشنهادی</b></label><br><input type="text" name="kmpr_rm[plan_hint]" style="width:100%" value="' . esc_attr($c['plan_hint'] ?? '') . '"></p>';
    if (!empty($c['commit_url'])) {
        echo '<p><a target="_blank" rel="noopener" href="' . esc_url($c['commit_url']) . '">مشاهده کامیت / مقایسه</a>' . (!empty($c['repo']) ? ' · <code>' . esc_html($c['repo']) . '</code>' : '') . '</p>';
    }
    if (!empty($c['version'])) {
        echo '<p>منتشرشده در نسخه <b>' . esc_html($c['version']) . '</b></p>';
    }
}

add_action('save_post_shop_change', function ($post_id) {
    if (!isset($_POST['kmpr_rm_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['kmpr_rm_nonce'])), 'kmpr_rm_save')
        || (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) || wp_is_post_revision($post_id) || !current_user_can('edit_post', $post_id)) {
        return;
    }
    $in = (array) wp_unslash($_POST['kmpr_rm'] ?? array());
    update_post_meta($post_id, '_rm_product_id', (int) ($in['product_id'] ?? 0));
    $kinds = kmpr_roadmap_kind_labels();
    update_post_meta($post_id, '_rm_kind', isset($kinds[$in['kind'] ?? '']) ? $in['kind'] : 'idea');
    update_post_meta($post_id, '_rm_importance', max(1, min(3, (int) ($in['importance'] ?? 2))));
    update_post_meta($post_id, '_rm_effort', in_array($in['effort'] ?? '', array('s', 'm', 'l'), true) ? $in['effort'] : '');
    kmpr_rm_meta($post_id, '_rm_plan_hint', sanitize_text_field((string) ($in['plan_hint'] ?? '')));
    if (get_post_meta($post_id, '_rm_source', true) === '') {
        update_post_meta($post_id, '_rm_source', 'manual');
    }
    $prev   = (string) get_post_meta($post_id, '_rm_status', true);
    $status = sanitize_key((string) ($in['status'] ?? 'backlog'));
    if ($prev === '') {
        update_post_meta($post_id, '_rm_status', 'backlog');
    }
    if ($status !== $prev && isset(kmpr_roadmap_status_labels()[$status])) {
        kmpr_roadmap_decide($post_id, $status);
    }
});

/* ---------- «نقشه راه و اتصال» page ---------- */

add_action('admin_menu', function () {
    add_submenu_page('edit.php?post_type=shop_product', 'نقشه راه و اتصال', 'نقشه راه و اتصال', 'manage_options', 'kmpr-roadmap', 'kmpr_roadmap_admin_page');
    // Inbox count on «تغییرات و ایده‌ها».
    global $submenu;
    $n = kmpr_roadmap_inbox_count();
    foreach ((array) ($submenu['edit.php?post_type=shop_product'] ?? array()) as $i => $item) {
        if ($n && ($item[2] ?? '') === 'edit.php?post_type=shop_change') {
            $submenu['edit.php?post_type=shop_product'][$i][0] .= ' <span class="awaiting-mod"><span class="pending-count">' . (int) $n . '</span></span>'; // phpcs:ignore
        }
    }
}, 31);

add_action('admin_post_kmpr_rm_secret', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_rm_secret')) {
        wp_die('دسترسی ندارید.');
    }
    if (!defined('KMPR_ROADMAP_SECRET')) {
        update_option('kmpr_roadmap_secret', wp_generate_password(48, false, false), false);
    }
    wp_safe_redirect(admin_url('edit.php?post_type=shop_product&page=kmpr-roadmap&kmpr_rm_msg=secret'));
    exit;
});

add_action('admin_post_kmpr_rm_digest_now', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_rm_digest_now')) {
        wp_die('دسترسی ندارید.');
    }
    $sent = kmpr_roadmap_send_digest(true);
    wp_safe_redirect(admin_url('edit.php?post_type=shop_product&page=kmpr-roadmap&kmpr_rm_msg=digest-' . ($sent ? 1 : 0)));
    exit;
});

/** Caller workflow for a product repo. */
function kmpr_roadmap_workflow_yaml($key)
{
    $key = kmpr_rm_key_norm($key) ?: 'product-key';
    return "name: Product roadmap\non:\n  push:\n    branches: [main]\n    tags: ['v*']\njobs:\n  roadmap:\n    uses: koroshmpr/kmpr/.github/workflows/product-roadmap.yml@main\n    with:\n      product_key: {$key}\n    secrets:\n      KMPR_ROADMAP_SECRET: \${{ secrets.KMPR_ROADMAP_SECRET }}\n      ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}\n";
}

function kmpr_roadmap_admin_page()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $const    = defined('KMPR_ROADMAP_SECRET') && (string) KMPR_ROADMAP_SECRET !== '';
    $secret   = kmpr_roadmap_secret();
    $products = kmpr_roadmap_products();
    $log      = (array) get_option('kmpr_rm_log', array());
    $panel    = function_exists('kmpr_panel_url') ? kmpr_panel_url('roadmap') : '';
    $next     = wp_next_scheduled('kmpr_rm_digest');
    $card     = 'background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px 20px;margin:16px 0';
    ?>
    <div class="wrap">
        <h1>نقشه راه و اتصال مخزن‌ها</h1>
        <p>هر push به شاخه main (یا هر تگ نسخه) در مخزن یک محصول، با گیت‌هاب اکشن به این سایت گزارش می‌شود و تغییرهای مهم در «صندوق» همان محصول می‌نشیند.
            تصمیم‌گیری از <a href="<?= esc_url(admin_url('edit.php?post_type=shop_change&kmpr_rm_status=inbox')); ?>">تغییرات و ایده‌ها</a><?= $panel ? ' یا <a href="' . esc_url($panel) . '">پنل مدیریت موبایل</a>' : ''; ?>.</p>

        <div style="<?= esc_attr($card); ?>">
            <h2 style="margin-top:0">کلید امضا (Secret)</h2>
            <p>آدرس هوک: <code dir="ltr"><?= esc_html(rest_url('kmpr/v1/roadmap/hook')); ?></code></p>
            <p>در هر مخزن: <b>Settings → Secrets and variables → Actions</b> یک secret با نام <code dir="ltr">KMPR_ROADMAP_SECRET</code> و مقدار زیر بسازید.</p>
            <p style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <input type="password" id="kmpr-rm-secret" readonly dir="ltr" value="<?= esc_attr($secret); ?>" style="width:min(100%,460px);font-family:monospace">
                <button type="button" class="button" onclick="var i=document.getElementById('kmpr-rm-secret');i.type=i.type==='password'?'text':'password'">نمایش / پنهان</button>
                <button type="button" class="button" onclick="navigator.clipboard.writeText(document.getElementById('kmpr-rm-secret').value);this.textContent='کپی شد'">کپی</button>
            </p>
            <?php if ($const) : ?>
                <p><small>این کلید در wp-config.php (ثابت KMPR_ROADMAP_SECRET) تعریف شده و از اینجا قابل تغییر نیست.</small></p>
            <?php else : ?>
                <form method="post" action="<?= esc_url(admin_url('admin-post.php')); ?>" onsubmit="return confirm('کلید فعلی باطل می‌شود و همه مخزن‌ها تا به‌روزرسانی secret خطای ۴۰۱ می‌گیرند. ادامه می‌دهید؟')">
                    <input type="hidden" name="action" value="kmpr_rm_secret"><?php wp_nonce_field('kmpr_rm_secret'); ?>
                    <button class="button">ساخت کلید تازه</button>
                </form>
            <?php endif; ?>
        </div>

        <div style="<?= esc_attr($card); ?>">
            <h2 style="margin-top:0">گزارش هفتگی تلگرام</h2>
            <p>شنبه‌ها حدود ساعت ۱۰ (به وقت تهران) اگر صندوق خالی نباشد یا وقت بازبینی قیمت رسیده باشد.
                وضعیت: <b><?= (function_exists('kmpr_option_on') ? kmpr_option_on('shop_rm_digest', true) : true) ? 'روشن' : 'خاموش'; ?></b>
                (<a href="<?= esc_url(admin_url('admin.php?page=acf-options-shop')); ?>">تنظیمات فروشگاه → نقشه راه</a>)<?= $next ? ' · ارسال بعدی: ' . esc_html(kmpr_rm_shamsi($next, 'l j F، H:i') ?: wp_date('Y-m-d H:i', $next)) : ''; ?></p>
            <form method="post" action="<?= esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="kmpr_rm_digest_now"><?php wp_nonce_field('kmpr_rm_digest_now'); ?>
                <button class="button">ارسال آزمایشی همین حالا</button>
            </form>
        </div>

        <h2>محصولات</h2>
        <?php foreach ($products as $p) : ?>
            <div style="<?= esc_attr($card); ?>">
                <h3 style="margin-top:0"><a href="<?= esc_url(get_edit_post_link($p['id'])); ?>"><?= esc_html($p['title']); ?></a>
                    <?= $p['version'] !== '' ? '<small style="font-weight:400"> · نسخه ' . esc_html($p['version']) . '</small>' : ''; ?></h3>
                <p>
                    کلید منبع: <?= $p['key'] !== '' ? '<code dir="ltr">' . esc_html($p['key']) . '</code>' : '<b style="color:#b91c1c">تنظیم نشده</b> (تب «نقشه راه» محصول)'; ?>
                    <?= $p['repo'] !== '' ? ' · مخزن: <a dir="ltr" target="_blank" rel="noopener" href="' . esc_url('https://github.com/' . $p['repo']) . '">' . esc_html($p['repo']) . '</a>' : ''; ?>
                    <?= $p['last_delivery'] !== '' ? ' · آخرین گزارش: ' . esc_html($p['last_delivery']) : ''; ?>
                </p>
                <p>
                    <?php foreach (array('inbox', 'backlog', 'planned', 'in_progress', 'accepted', 'addon') as $s) : ?>
                        <a style="margin-left:6px;text-decoration:none" href="<?= esc_url(admin_url('edit.php?post_type=shop_change&kmpr_rm_product=' . $p['id'] . '&kmpr_rm_status=' . $s)); ?>"><?= kmpr_rm_badge(kmpr_roadmap_status_labels()[$s] . ': ' . kmpr_fa_num($p['counts'][$s]), kmpr_roadmap_status_colors()[$s]); // escaped inside ?></a>
                    <?php endforeach; ?>
                    <?= $p['price_review_due'] ? '<b style="color:#b45309"> 💰 وقت بازبینی قیمت (' . esc_html(kmpr_fa_num($p['accepted_since_review'])) . ' تغییر)</b>' : ''; ?>
                </p>
                <?php if ($p['key'] !== '') : ?>
                    <details>
                        <summary style="cursor:pointer">فایل <code dir="ltr">.github/workflows/product-roadmap.yml</code> برای مخزن این محصول</summary>
                        <pre dir="ltr" style="background:#0f172a;color:#e2e8f0;padding:12px 16px;border-radius:8px;overflow:auto;text-align:left"><code><?= esc_html(kmpr_roadmap_workflow_yaml($p['key'])); ?></code></pre>
                    </details>
                <?php endif; ?>
            </div>
        <?php endforeach; ?>

        <h2>۲۰ گزارش آخر</h2>
        <table class="widefat striped">
            <thead><tr><th>زمان</th><th>کلید</th><th>تغییر تازه</th><th>نسخه</th><th>Delivery</th></tr></thead>
            <tbody>
            <?php if (!$log) : ?>
                <tr><td colspan="5">هنوز گزارشی نرسیده است.</td></tr>
            <?php endif; ?>
            <?php foreach ($log as $l) : ?>
                <tr>
                    <td><?= esc_html(kmpr_rm_shamsi((int) ($l['time'] ?? 0), 'j F Y، H:i')); ?></td>
                    <td><code dir="ltr"><?= esc_html($l['product_key'] ?? ''); ?></code></td>
                    <td><?= esc_html(kmpr_fa_num((int) ($l['created'] ?? 0))); ?></td>
                    <td dir="ltr"><?= esc_html($l['version'] ?? ''); ?></td>
                    <td dir="ltr"><small><?= esc_html($l['delivery'] ?? ''); ?></small></td>
                </tr>
            <?php endforeach; ?>
            </tbody>
        </table>
    </div>
    <?php
}
