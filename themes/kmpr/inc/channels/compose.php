<?php
/**
 * Channels — items and the message of one item for one channel.
 *
 * Items are addressed by a key: «post:123» (any source post type) or «release:123:1.4.0» (product 123, version 1.4.0).
 * A message = HTML caption (≤ 1024 characters, so photo + text go out as one post) + one inline button with UTM link
 * (utm_source = network, utm_medium = social, utm_campaign = channel slug, utm_content = source) + the featured image
 * uploaded as a JPEG ≤ 1280 px. A per-post «متن کانال» (meta _kmpr_ch_text) replaces the generated body.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Telegram / Bale photo caption limit. */
const KMPR_CH_CAPTION_MAX = 1024;

/* -------------------------------------------------------------------------
 * Pure text helpers (no WordPress calls — covered by the smoke test)
 * ---------------------------------------------------------------------- */

/** Plain text from HTML: tags, entities, zero-width chars removed, spaces collapsed. */
function kmpr_ch_clean($html)
{
    $t = preg_replace('#<(script|style)[^>]*>.*?</\1>#is', ' ', (string) $html);
    $t = strip_tags(preg_replace('#<(br|/p|/li|/h\d)[^>]*>#i', "\n", $t));
    $t = html_entity_decode($t, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $t = preg_replace('/[\x{200B}\x{FEFF}]/u', '', $t);
    $t = preg_replace('/[ \t\x{00A0}]+/u', ' ', $t);
    return trim(preg_replace('/\s*\n\s*/u', ' ', $t));
}

/** Cut at the last sentence end within $max characters (or at a word, with «…»). */
function kmpr_ch_cut($text, $max)
{
    $text = trim((string) $text);
    $max  = max(10, (int) $max);
    if (mb_strlen($text) <= $max) {
        return $text;
    }
    $cut  = mb_substr($text, 0, $max);
    $best = 0;
    foreach (array('. ', '؟ ', '! ', '؛ ', '.', '؟', '!') as $end) {
        $pos = mb_strrpos($cut, $end);
        if ($pos !== false && $pos + 1 > $best) {
            $best = $pos + 1;
        }
    }
    if ($best >= $max * 0.55) {
        return trim(mb_substr($cut, 0, $best));
    }
    $sp = mb_strrpos(mb_substr($cut, 0, $max - 1), ' ');
    return rtrim(trim(mb_substr($cut, 0, $sp ? $sp : $max - 1)), '،,:;؛-') . '…';
}

/** Escape for Bot API HTML (only &, <, >). */
function kmpr_ch_e($t)
{
    return htmlspecialchars((string) $t, ENT_NOQUOTES, 'UTF-8');
}

/** «#tag» from a name (letters/digits kept, everything else → «_»). */
function kmpr_ch_tag($name)
{
    $n = html_entity_decode((string) $name, ENT_QUOTES, 'UTF-8');
    $n = preg_replace('/[^\p{L}\p{N}\p{M}]+/u', '_', ltrim($n, '#'));
    $n = trim($n, '_');
    if ($n === '' || preg_match('/^\d+$/', $n)) {
        return '';
    }
    return '#' . mb_substr($n, 0, 40);
}

/**
 * Hashtag line from names (source hashtag first, then terms, then channel extras); unique, at most $max.
 *
 * @param string[] $names
 */
function kmpr_ch_build_hashtags($names, $max = 6)
{
    $out  = array();
    $seen = array();
    foreach ((array) $names as $n) {
        $n = trim((string) $n);
        // «#a #b» lists are split; a plain multi-word term («طراحی سایت») becomes one tag.
        $parts = strpos($n, '#') === 0 ? preg_split('/\s+/u', $n, -1, PREG_SPLIT_NO_EMPTY) : array($n);
        foreach ($parts as $part) {
            $t = kmpr_ch_tag($part);
            $k = mb_strtolower($t);
            if ($t !== '' && !isset($seen[$k])) {
                $seen[$k] = 1;
                $out[]    = $t;
            }
        }
    }
    return implode(' ', array_slice($out, 0, max(1, (int) $max)));
}

/** Append query params to a URL of $home (other URLs unchanged); keeps an existing #fragment. */
function kmpr_ch_utm_url($url, $home, $params)
{
    $url  = (string) $url;
    $home = rtrim((string) $home, '/');
    if ($url === '' || $home === '' || stripos($url, $home) !== 0) {
        return $url;
    }
    $frag = '';
    if (($p = strpos($url, '#')) !== false) {
        $frag = substr($url, $p);
        $url  = substr($url, 0, $p);
    }
    $q = array();
    foreach ($params as $k => $v) {
        if ($v !== '' && $v !== null && !preg_match('/[?&]' . preg_quote($k, '/') . '=/', $url)) {
            $q[] = rawurlencode($k) . '=' . rawurlencode((string) $v);
        }
    }
    return $q ? $url . (strpos($url, '?') === false ? '?' : '&') . implode('&', $q) . $frag : $url . $frag;
}

/** Visible length of a Bot API HTML string. */
function kmpr_ch_len($html)
{
    return mb_strlen(html_entity_decode(strip_tags((string) $html), ENT_QUOTES, 'UTF-8'));
}

/** Lines → caption HTML (no more than one empty line in a row). */
function kmpr_ch_join($lines)
{
    return trim(preg_replace("/\n{3,}/", "\n\n", implode("\n", (array) $lines)));
}

/**
 * Shorten the longest plain line (never a line with a link) until the caption fits $max characters.
 *
 * @return array{0:string,1:int} [html, length]
 */
function kmpr_ch_fit($lines, $max = KMPR_CH_CAPTION_MAX)
{
    $html = kmpr_ch_join($lines);
    $len  = kmpr_ch_len($html);
    $guard = 0;
    while ($len > $max && $guard++ < 20) {
        $longest = -1;
        $max_len = 0;
        foreach ($lines as $i => $l) {
            $l_len = kmpr_ch_len($l);
            if (strpos($l, '<a ') === false && $l_len > $max_len) {
                $longest = $i;
                $max_len = $l_len;
            }
        }
        if ($longest < 0 || $max_len <= 60) {
            break;
        }
        $plain  = html_entity_decode(strip_tags($lines[$longest]), ENT_QUOTES, 'UTF-8');
        $target = max(60, mb_strlen($plain) - ($len - $max + 12));
        if ($target >= mb_strlen($plain)) {
            break;
        }
        $bold            = strpos($lines[$longest], '<b>') === 0;
        $lines[$longest] = $bold ? '<b>' . kmpr_ch_e(kmpr_ch_cut($plain, $target)) . '</b>' : kmpr_ch_e(kmpr_ch_cut($plain, $target));
        $html            = kmpr_ch_join($lines);
        $len             = kmpr_ch_len($html);
    }
    return array($html, $len);
}

/**
 * Caption HTML → Bale text. Bale prints HTML tags as text and formats *bold* and [text](url) itself:
 * <b>x</b> → *x*, <a href="u">t</a> → [t](u), <s>old price</s> → (قبلاً old price), other tags dropped, entities decoded.
 */
function kmpr_ch_bale_markup($html)
{
    $t = preg_replace_callback('#<a href="([^"]+)">(.*?)</a>#s', function ($m) {
        return '[' . str_replace(array('[', ']'), '', strip_tags($m[2])) . '](' . $m[1] . ')';
    }, (string) $html);
    $t = preg_replace('#<s>(.*?)</s>#s', '(قبلاً $1)', $t);
    $t = preg_replace('#</?(?:b|strong)>#', '*', $t);
    return trim(html_entity_decode(strip_tags($t), ENT_QUOTES, 'UTF-8'));
}

/** Plain-text fallback of a caption (links as «text: url»). */
function kmpr_ch_plain($html)
{
    return html_entity_decode(strip_tags(preg_replace('#<a href="([^"]+)">([^<]*)</a>#', '$2: $1', (string) $html)), ENT_QUOTES, 'UTF-8');
}

/* -------------------------------------------------------------------------
 * Items
 * ---------------------------------------------------------------------- */

function kmpr_ch_key_post($id)
{
    return 'post:' . (int) $id;
}

function kmpr_ch_key_release($pid, $ver)
{
    return 'release:' . (int) $pid . ':' . preg_replace('/[^0-9A-Za-z.\-]/', '', (string) $ver);
}

/**
 * Resolve an item key.
 *
 * @return array|null {key, source, post_id, version, title, url}
 */
function kmpr_ch_item($key)
{
    $key   = (string) $key;
    $parts = explode(':', $key, 3);
    if ($parts[0] === 'post' && !empty($parts[1])) {
        $post = get_post((int) $parts[1]);
        if (!$post) {
            return null;
        }
        $source = kmpr_ch_source_of_type($post->post_type);
        if ($source === '') {
            return null;
        }
        return array('key' => $key, 'source' => $source, 'post_id' => (int) $post->ID, 'version' => '', 'title' => html_entity_decode(get_the_title($post), ENT_QUOTES, 'UTF-8'), 'url' => (string) get_permalink($post));
    }
    if ($parts[0] === 'release' && !empty($parts[1]) && isset($parts[2]) && $parts[2] !== '') {
        $post = get_post((int) $parts[1]);
        if (!$post || $post->post_type !== 'shop_product') {
            return null;
        }
        $name = html_entity_decode(get_the_title($post), ENT_QUOTES, 'UTF-8');
        return array('key' => $key, 'source' => 'release', 'post_id' => (int) $post->ID, 'version' => $parts[2], 'title' => 'نسخه ' . $parts[2] . ' — ' . $name, 'url' => (string) get_permalink($post));
    }
    return null;
}

/** Changelog lines of one product version (from kmpr_shop_product()). */
function kmpr_ch_release_lines($pid, $ver)
{
    if (!function_exists('kmpr_shop_product')) {
        return array();
    }
    $p = kmpr_shop_product($pid);
    foreach ((array) ($p['changelog'] ?? array()) as $row) {
        if (ltrim((string) $row['version'], 'vV') === ltrim((string) $ver, 'vV')) {
            return array_values(array_filter(array_map('trim', (array) $row['items'])));
        }
    }
    return array();
}

/** Why an item cannot be sent ('' = it can). $manual = an explicit owner action (ignores «ارسال نشود»). */
function kmpr_ch_blocked_reason($item, $manual = false)
{
    if (!$item) {
        return 'مورد پیدا نشد.';
    }
    $post = get_post($item['post_id']);
    if (!$post || $post->post_status !== 'publish') {
        return 'فقط موارد منتشرشده ارسال می‌شوند.';
    }
    if ($post->post_password !== '') {
        return 'این مورد رمزدار است.';
    }
    if (!kmpr_ch_source_on($item['source'])) {
        return 'بخش «' . kmpr_ch_source_label($item['source']) . '» در سایت خاموش است.';
    }
    if ($item['source'] === 'release' && !kmpr_ch_release_lines($item['post_id'], $item['version'])) {
        return 'در تغییرات محصول، نسخه ' . $item['version'] . ' پیدا نشد.';
    }
    if (!$manual && $item['source'] !== 'release' && get_post_meta($post->ID, '_kmpr_ch_skip', true)) {
        return 'برای این مورد «ارسال نشود» زده شده است.';
    }
    return '';
}

/* -------------------------------------------------------------------------
 * Caption lines per source
 * ---------------------------------------------------------------------- */

/** Summary: ACF/meta field → excerpt → Yoast description → start of the content. */
function kmpr_ch_summary($post, $max = 380, $meta = '')
{
    $t = $meta ? trim((string) get_post_meta($post->ID, $meta, true)) : '';
    if ($t === '') {
        $t = trim((string) $post->post_excerpt);
    }
    if ($t === '') {
        $t = trim((string) get_post_meta($post->ID, '_yoast_wpseo_metadesc', true));
        $t = strpos($t, '%%') !== false ? '' : $t;
    }
    if ($t === '') {
        $t = wp_trim_words(kmpr_ch_clean(strip_shortcodes((string) $post->post_content)), 70, '…');
    }
    return kmpr_ch_cut(kmpr_ch_clean($t), $max);
}

/** Term names of a post for hashtags (public taxonomies, «بدون دسته» skipped). */
function kmpr_ch_term_names($post, $max = 3)
{
    $names = array();
    foreach (get_object_taxonomies($post->post_type, 'objects') as $tax) {
        if (empty($tax->public) || $tax->name === 'post_format') {
            continue;
        }
        $terms = get_the_terms($post, $tax->name);
        if (!$terms || is_wp_error($terms)) {
            continue;
        }
        foreach ($terms as $t) {
            if ($t->slug !== 'uncategorized' && (int) $t->term_id !== (int) get_option('default_category')) {
                $names[] = $t->name;
            }
        }
    }
    return array_slice(array_values(array_unique($names)), 0, $max);
}

function kmpr_ch_lines_article($post)
{
    $title = kmpr_ch_clean(get_the_title($post));
    $lines = array('📖 <b>' . kmpr_ch_e($title) . '</b>');
    // Course lesson: «دوره: … · درس n از m»
    $term = function_exists('kmpr_course_of') ? kmpr_course_of($post->ID) : null;
    if ($term) {
        $course = function_exists('get_field') ? (string) get_field('course_title', 'category_' . $term->term_id) : (string) get_term_meta($term->term_id, 'course_title', true);
        $pos    = function_exists('kmpr_lesson_position') ? kmpr_lesson_position($post->ID) : null;
        if (trim($course) !== '' && $pos) {
            $lines[] = '🎓 دوره: ' . kmpr_ch_e(kmpr_ch_clean($course)) . ' · درس ' . kmpr_ch_fa($pos['number']) . ' از ' . kmpr_ch_fa($pos['total']);
        }
    }
    $lines[] = '';
    $lines[] = kmpr_ch_e(kmpr_ch_summary($post, 420, 'tldr'));
    $take    = function_exists('kmpr_lines') ? kmpr_lines(get_post_meta($post->ID, 'key_takeaways', true)) : array();
    if ($take) {
        $lines[] = '';
        foreach (array_slice($take, 0, 3) as $t) {
            $lines[] = '✔️ ' . kmpr_ch_e(kmpr_ch_cut(kmpr_ch_clean($t), 140));
        }
    }
    $minutes = function_exists('reading_time') ? (int) reading_time($post->ID) : 0;
    if ($minutes) {
        $lines[] = '';
        $lines[] = '⏱ ' . kmpr_ch_fa($minutes) . ' دقیقه مطالعه';
    }
    return $lines;
}

function kmpr_ch_lines_product($post)
{
    $p     = function_exists('kmpr_shop_product') ? kmpr_shop_product($post) : null;
    $lines = array('🛍 <b>' . kmpr_ch_e(kmpr_ch_clean(get_the_title($post))) . '</b>');
    if ($p && trim((string) $p['tagline']) !== '') {
        $lines[] = '<i>' . kmpr_ch_e(kmpr_ch_cut(kmpr_ch_clean($p['tagline']), 160)) . '</i>';
    }
    $lines[] = '';
    $lines[] = kmpr_ch_e(kmpr_ch_summary($post, 360));
    if ($p) {
        if (!empty($p['badges'])) {
            $lines[] = '';
            $lines[] = '✨ ' . kmpr_ch_e(implode(' · ', array_map(function ($b) {
                return kmpr_ch_cut(kmpr_ch_clean($b), 40);
            }, array_slice($p['badges'], 0, 3))));
        }
        if (!empty($p['price_label'])) {
            $line = '💰 ' . kmpr_ch_e(kmpr_ch_clean($p['price_label']));
            if (!empty($p['price_old']) && !empty($p['discount']) && function_exists('kmpr_shop_money')) {
                $line .= '  <s>' . kmpr_ch_e(kmpr_ch_clean(kmpr_shop_money($p['price_old']))) . '</s>  🔥 ' . kmpr_ch_fa((int) $p['discount']) . '٪ تخفیف';
            }
            $lines[] = $line;
        }
    }
    return $lines;
}

function kmpr_ch_lines_release($item)
{
    $name  = kmpr_ch_clean(get_the_title($item['post_id']));
    $lines = array('🆕 <b>نسخه ' . kmpr_ch_e(kmpr_ch_fa($item['version'])) . ' — ' . kmpr_ch_e($name) . '</b>', '');
    $items = kmpr_ch_release_lines($item['post_id'], $item['version']);
    foreach (array_slice($items, 0, 10) as $l) {
        $lines[] = '▫️ ' . kmpr_ch_e(kmpr_ch_cut(kmpr_ch_clean($l), 160));
    }
    if (count($items) > 10) {
        $lines[] = '… و ' . kmpr_ch_fa(count($items) - 10) . ' مورد دیگر';
    }
    return $lines;
}

function kmpr_ch_lines_game($post)
{
    $d     = function_exists('kmpr_game_data') ? kmpr_game_data($post->ID) : array();
    $lines = array('🎮 <b>' . kmpr_ch_e(kmpr_ch_clean(get_the_title($post))) . '</b>');
    if (!empty($d['tagline'])) {
        $lines[] = '<i>' . kmpr_ch_e(kmpr_ch_cut(kmpr_ch_clean($d['tagline']), 140)) . '</i>';
    }
    $lines[] = '';
    $lines[] = kmpr_ch_e(kmpr_ch_summary($post, 360));
    $meta    = array_filter(array(
        !empty($d['genre']) ? 'ژانر: ' . kmpr_ch_clean($d['genre']) : '',
        !empty($d['diff_label']) ? 'سطح: ' . kmpr_ch_clean($d['diff_label']) : '',
    ));
    if ($meta) {
        $lines[] = '';
        $lines[] = '🕹 ' . kmpr_ch_e(implode(' · ', $meta)) . ' · رایگان، بدون نصب';
    }
    return $lines;
}

function kmpr_ch_lines_generic($post, $icon, $extra = '')
{
    $lines = array($icon . ' <b>' . kmpr_ch_e(kmpr_ch_clean(get_the_title($post))) . '</b>', '', kmpr_ch_e(kmpr_ch_summary($post, 420)));
    if ($extra !== '') {
        $lines[] = '';
        $lines[] = $extra;
    }
    return $lines;
}

function kmpr_ch_lines_prompt($post)
{
    $text  = kmpr_ch_clean((string) get_post_meta($post->ID, 'pr_text', true));
    $lines = kmpr_ch_lines_generic($post, '🤖');
    if ($text !== '') {
        $lines[] = '';
        $lines[] = '📋 «' . kmpr_ch_e(kmpr_ch_cut($text, 260)) . '»';
    }
    return $lines;
}

/* -------------------------------------------------------------------------
 * Compose
 * ---------------------------------------------------------------------- */

/** UTM link of an item for a channel. */
function kmpr_ch_utm($url, $c, $source)
{
    if (!kmpr_ch_settings()['utm']) {
        return $url;
    }
    return kmpr_ch_utm_url($url, home_url(), array(
        'utm_source'   => $c['network'] === 'bale' ? 'bale' : 'telegram',
        'utm_medium'   => 'social',
        'utm_campaign' => kmpr_ch_slug($c),
        'utm_content'  => $source,
    ));
}

/** Featured image of an item (product: its thumb; release: the product's). */
function kmpr_ch_photo_id($item)
{
    $id = (int) get_post_thumbnail_id($item['post_id']);
    if (!$id && in_array($item['source'], array('product', 'release'), true) && function_exists('kmpr_shop_product')) {
        $p  = kmpr_shop_product($item['post_id']);
        $id = (int) ($p['thumb_id'] ?? 0);
    }
    return $id && kmpr_ch_photo_source($id) ? $id : 0;
}

/** Usable raster file of an attachment. */
function kmpr_ch_photo_source($att_id)
{
    $file = get_attached_file($att_id);
    if (!$file || !file_exists($file)) {
        return '';
    }
    $type = wp_check_filetype($file);
    return in_array($type['type'], array('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'), true) ? $file : '';
}

/**
 * JPEG copy (≤ 1280 px) of an attachment for upload. Caller deletes it when 'temp' is true.
 *
 * @return array{path:string,temp:bool}|null
 */
function kmpr_ch_photo_file($att_id)
{
    $src = kmpr_ch_photo_source($att_id);
    if (!$src) {
        return null;
    }
    $ed = wp_get_image_editor($src);
    if (!is_wp_error($ed)) {
        $ed->resize(1280, 1280, false);
        $ed->set_quality(82);
        $tmp   = trailingslashit(get_temp_dir()) . 'kmpr-ch-' . (int) $att_id . '-' . wp_generate_password(6, false, false) . '.jpg';
        $saved = $ed->save($tmp, 'image/jpeg');
        if (!is_wp_error($saved) && !empty($saved['path']) && file_exists($saved['path'])) {
            return array('path' => $saved['path'], 'temp' => true);
        }
    }
    $type = wp_check_filetype($src);
    if (in_array($type['type'], array('image/jpeg', 'image/png'), true) && filesize($src) < 9 * 1048576) {
        return array('path' => $src, 'temp' => false);
    }
    return null;
}

/**
 * Build the message of an item for one channel.
 *
 * @param array|string $item Item array or key.
 * @param array        $c    Channel row (or a pseudo channel for previews).
 * @return array{html:string,plain:string,buttons:array,photo:int,length:int}
 */
function kmpr_ch_compose($item, $c)
{
    $item = is_array($item) ? $item : kmpr_ch_item($item);
    $none = array('html' => '', 'plain' => '', 'buttons' => array(), 'photo' => 0, 'length' => 0);
    if (!$item) {
        return $none;
    }
    $post = get_post($item['post_id']);
    if (!$post) {
        return $none;
    }
    $s      = kmpr_ch_settings();
    $source = $item['source'];
    $src    = kmpr_ch_sources()[$source] ?? array();
    $custom = $source !== 'release' ? trim((string) get_post_meta($post->ID, '_kmpr_ch_text', true)) : '';

    if ($custom !== '') {
        $lines = array(($src['icon'] ?? '') . ' <b>' . kmpr_ch_e(kmpr_ch_clean(get_the_title($post))) . '</b>', '', kmpr_ch_e($custom));
    } elseif (!empty($src['compose']) && is_callable($src['compose'])) {
        $lines = (array) call_user_func($src['compose'], $post, $c);
    } else {
        switch ($source) {
            case 'article':
                $lines = kmpr_ch_lines_article($post);
                break;
            case 'product':
                $lines = kmpr_ch_lines_product($post);
                break;
            case 'release':
                $lines = kmpr_ch_lines_release($item);
                break;
            case 'game':
                $lines = kmpr_ch_lines_game($post);
                break;
            case 'prompt':
                $lines = kmpr_ch_lines_prompt($post);
                break;
            default:
                $lines = kmpr_ch_lines_generic($post, $src['icon'] ?? '•');
        }
    }
    $lines = (array) apply_filters('kmpr_ch_lines', $lines, $item, $c);

    // Hashtags: source tag, terms (release: the product's), channel extras.
    $names = array($src['hashtag'] ?? '');
    $names = array_merge($names, kmpr_ch_term_names($post, $source === 'release' ? 1 : 3));
    if ($source === 'release') {
        $names[] = kmpr_ch_clean(get_the_title($post));
    }
    if (!empty($c['hashtags'])) {
        $names[] = $c['hashtags'];
    }
    $tags = kmpr_ch_build_hashtags($names, 6);
    if ($tags !== '') {
        $lines[] = '';
        $lines[] = kmpr_ch_e($tags);
    }

    $foot = trim((string) (!empty($c['footer']) ? $c['footer'] : $s['footer']));
    if ($foot !== '') {
        $lines[] = '';
        $lines[] = kmpr_ch_e($foot);
    }

    $url     = kmpr_ch_utm($item['url'], $c, $source);
    $label   = (string) ($s['buttons'][$source] ?? ($src['button'] ?? 'مشاهده در سایت'));
    $buttons = $url ? array(array(array('text' => $label, 'url' => $url))) : array();
    // The link also goes into the text: it survives a refused keyboard and plain-text fallbacks.
    if ($url) {
        $lines[] = '';
        $lines[] = '🔗 <a href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">' . kmpr_ch_e(trim(preg_replace('/^[^\p{L}\p{N}]+/u', '', $label)) ?: 'مشاهده در سایت') . '</a>';
    }

    $photo = !empty($s['photo']) ? kmpr_ch_photo_id($item) : 0;
    if ($photo) {
        list($html, $len) = kmpr_ch_fit($lines, KMPR_CH_CAPTION_MAX);
        if ($len > KMPR_CH_CAPTION_MAX) {
            $photo = 0; // still too long → text message (4096)
        }
    } else {
        list($html, $len) = kmpr_ch_fit($lines, 4000);
    }
    return array(
        'html'    => $html,
        'plain'   => kmpr_ch_plain($html),
        'buttons' => $buttons,
        'photo'   => $photo,
        'length'  => $len,
    );
}

/** Pseudo channel for previews / samples. */
function kmpr_ch_preview_channel($net, $source = '')
{
    foreach (kmpr_ch_channels() as $c) {
        if ($c['network'] === $net && ($source === '' || in_array($source, (array) $c['sources'], true)) && !empty($c['chat'])) {
            return $c;
        }
    }
    return array('id' => 'preview', 'name' => 'پیش‌نمایش', 'network' => $net, 'chat' => '', 'public_url' => '', 'sources' => array_keys(kmpr_ch_sources()), 'article_cats' => array(), 'hashtags' => '', 'footer' => '', 'silent' => 1, 'active' => 1);
}
