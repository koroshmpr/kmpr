<?php
/**
 * Site search engine — one ranked list over every public part of the site: tools, articles, services, portfolio,
 * games, components, prompts, shop products, pages and the sections / categories themselves.
 *
 * WordPress' own search only finds the exact spelling inside the post text, so «تاریخ تولد» missed the age tool.
 * Here a small index (title, extra words, categories, summary, start of the text) is kept in a transient and scored:
 *  - Persian spelling is unified (ي/ی, ك/ک, آ/ا, half-space, ۱۲۳/123, «ها»), so any way of typing matches
 *  - extra words and synonyms come from inc/data/search-words.php
 *  - nothing found → wrong keyboard layout, then a near spelling is tried and reported as `did`
 * Used by the live search (inc/search-route.php) and the results page (search.php).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SEARCH_IDX = 'kmpr_search_idx';

/** Searchable types → [one, many]; only what exists and is switched on. The order is the order of the tabs. */
function kmpr_search_labels()
{
    $all = array(
        'web_tool'     => array('ابزار', 'ابزارها', !function_exists('kmpr_webtools_on') || kmpr_webtools_on()),
        'post'         => array('مقاله', 'مقالات', true),
        'services'     => array('خدمت', 'خدمات', true),
        'portfolio'    => array('نمونه‌کار', 'نمونه‌کارها', true),
        'game'         => array('بازی', 'بازی‌ها', true),
        'shop_product' => array('محصول', 'محصولات', function_exists('kmpr_shop_on') && kmpr_shop_on()),
        'ui_component' => array('کامپوننت', 'کامپوننت‌ها', !function_exists('kmpr_uikit_on') || kmpr_uikit_on()),
        'ai_prompt'    => array('پرامپت', 'پرامپت‌ها', !function_exists('kmpr_prompts_on') || kmpr_prompts_on()),
        'page'         => array('صفحه', 'صفحات', true),
        'section'      => array('بخش', 'بخش‌ها', true),
    );
    return array_filter($all, function ($v, $t) {
        return $v[2] && ($t === 'section' || post_type_exists($t));
    }, ARRAY_FILTER_USE_BOTH);
}

/** One spelling for everything: letters, digits, half-spaces, punctuation, case. */
function kmpr_search_norm($s)
{
    $s = mb_strtolower(html_entity_decode(wp_strip_all_tags((string) $s), ENT_QUOTES, 'UTF-8'));
    $s = strtr($s, array(
        'ي' => 'ی', 'ى' => 'ی', 'ئ' => 'ی', 'ك' => 'ک', 'ة' => 'ه', 'ۀ' => 'ه', 'ؤ' => 'و', 'آ' => 'ا', 'أ' => 'ا', 'إ' => 'ا', 'ء' => '', 'ـ' => '',
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ));
    $s = preg_replace('/[\x{064B}-\x{065F}\x{0670}]+/u', '', $s);
    return trim((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', $s));
}

/** Words of a query without the ones that carry no meaning; plural «ها» is cut. */
function kmpr_search_tokens($norm)
{
    static $stop = null;
    $stop = $stop ?? array_flip(explode(' ', 'از به در با و یا که را برای این ان یک چه چی چطور چگونه چقدر است هست میشه من تو ما ها های هایی ای ام ات اش می the a an of to in for and'));
    $words = array_values(array_unique(array_filter(explode(' ', $norm), 'strlen')));
    $keep  = array_values(array_filter($words, function ($w) use ($stop) {
        return !isset($stop[$w]);
    }));
    return array_slice(array_map(function ($w) {
        return mb_strlen($w) >= 5 ? preg_replace('/(هایی|های|ها)$/u', '', $w) : $w;
    }, $keep ?: $words), 0, 8);
}

/* =========================================================================
 * Index
 * ====================================================================== */

function kmpr_search_words()
{
    static $w = null;
    return $w = $w ?? (array) require KMPR_INC . 'data/search-words.php';
}

/** Other names of a game («یازده» → پاسور), for search boxes that filter a list in the page. */
function kmpr_game_aliases($slug)
{
    return str_replace('،', ' ·', kmpr_search_words()['pages']['game:' . $slug] ?? '');
}

/** Rows: type, id, title, url, img, icon, meta, excerpt + normalised t (title), k (words), c (category), e (summary), b (text). */
function kmpr_search_index()
{
    $ver = filemtime(__FILE__) . '.' . filemtime(KMPR_INC . 'data/search-words.php') . '.' . implode(',', array_keys(kmpr_search_labels())) . '.' . home_url();
    $c   = get_transient(KMPR_SEARCH_IDX);
    if (is_array($c) && ($c['ver'] ?? '') === $ver) {
        return $c['rows'];
    }
    $rows = kmpr_search_build();
    set_transient(KMPR_SEARCH_IDX, array('ver' => $ver, 'rows' => $rows), 12 * HOUR_IN_SECONDS);
    return $rows;
}

function kmpr_search_row($type, $id, $slug, $title, $url, $extra = array())
{
    $x    = $extra + array('img' => '', 'icon' => '', 'meta' => '', 'excerpt' => '', 'cats' => '', 'body' => '');
    $text = function ($s) {
        return trim(html_entity_decode(wp_strip_all_tags((string) $s), ENT_QUOTES, 'UTF-8'));
    };
    return array(
        'type'    => $type,
        'id'      => $id,
        'title'   => $text($title),
        'url'     => $url,
        'img'     => $x['img'] ?: '',
        'icon'    => $x['icon'],
        'meta'    => $text($x['meta']),
        'excerpt' => $text(wp_trim_words($text($x['excerpt'] ?: $x['body']), 22, '…')),
        't'       => kmpr_search_norm($title),
        'k'       => implode('|', array_map('kmpr_search_norm', explode('،', kmpr_search_words()['pages'][$type . ':' . $slug] ?? ''))),
        'c'       => kmpr_search_norm($x['cats']),
        'e'       => kmpr_search_norm($x['excerpt']),
        'b'       => mb_substr(kmpr_search_norm($x['body']), 0, 1800),
    );
}

function kmpr_search_build()
{
    $labels = kmpr_search_labels();
    $rows   = array();
    $taxes  = array('web_tool' => 'web_tool_cat', 'post' => 'category', 'services' => 'services_categories', 'portfolio' => 'portfolio_categories', 'game' => 'game_category', 'shop_product' => 'shop_cat', 'ui_component' => 'ui_component_cat', 'ai_prompt' => 'ai_prompt_cat');
    $skip   = array_map('intval', array(get_option('page_on_front'), get_option('page_for_posts')));
    // Pages that only stand in for a section below (/services/, /portfolios/, /blog/) would appear twice.
    foreach (array('services', 'portfolios', 'blog') as $s) {
        $p      = get_page_by_path($s);
        $skip[] = $p ? $p->ID : 0;
    }
    $posts = get_posts(array(
        'post_type'        => array_values(array_diff(array_keys($labels), array('section'))),
        'post_status'      => 'publish',
        'has_password'     => false,
        'posts_per_page'   => 2000,
        'orderby'          => 'date',
        'no_found_rows'    => true,
        'kmpr_all_games'   => true, // closed games are dropped when searching, so a switch needs no rebuild
        'suppress_filters' => true,
    ));
    foreach ($posts as $p) {
        $id   = $p->ID;
        $type = $p->post_type;
        if (in_array($id, $skip, true)) {
            continue;
        }
        $terms = isset($taxes[$type]) ? get_the_terms($id, $taxes[$type]) : array();
        $names = ($terms && !is_wp_error($terms)) ? wp_list_pluck($terms, 'name') : array();
        $x     = array(
            'img'     => get_the_post_thumbnail_url($id, 'thumbnail'),
            'cats'    => $labels[$type][0] . ' ' . implode(' ', $names), // «بازی» lists every game, «ابزار» every tool
            'meta'    => $names[0] ?? '',
            'excerpt' => $p->post_excerpt,
            'body'    => preg_replace('/<(script|style|pre)\b.*?<\/\1>/is', ' ', strip_shortcodes($p->post_content)),
        );
        if ($type === 'web_tool') {
            $x['body'] = get_post_meta($id, 'wt_body', true);
            $x['icon'] = function_exists('kmpr_webtools_icon') ? kmpr_webtools_icon(get_post_meta($id, 'wt_icon', true) ?: 'grid', 24) : '';
        } elseif ($type === 'ai_prompt') {
            $x['body'] = get_post_meta($id, 'pr_text', true);
        } elseif ($type === 'game') {
            $x['excerpt'] = $x['excerpt'] ?: get_post_meta($id, 'game_tagline', true);
        } elseif ($type === 'services' && function_exists('get_field')) {
            $x['meta'] = (string) (get_field('duration', $id) ?: get_field('services_badge', $id));
        } elseif ($type === 'shop_product' && function_exists('kmpr_shop_product') && ($sp = kmpr_shop_product($p))) {
            $x['meta']    = $sp['price_label'] ?: $x['meta'];
            $x['excerpt'] = $x['excerpt'] ?: $sp['tagline'];
        }
        $rows[] = kmpr_search_row($type, $id, urldecode($p->post_name), get_the_title($p), get_permalink($p), $x);
    }

    // The sections themselves, then their categories.
    $sections = array(
        array('tools', 'ابزارهای آنلاین', isset($labels['web_tool']) ? get_post_type_archive_link('web_tool') : '', 'ابزارهای رایگان و فارسی، بدون ثبت‌نام'),
        array('games', 'گیم‌سنتر Karcade', get_post_type_archive_link('game'), 'همه بازی‌های آنلاین'),
        array('uikit', 'کامپوننت‌های آماده Tailwind', isset($labels['ui_component']) ? get_post_type_archive_link('ui_component') : '', 'پیش‌نمایش زنده و کپی کد'),
        array('prompts', 'پرامپت‌های آماده هوش مصنوعی', isset($labels['ai_prompt']) ? get_post_type_archive_link('ai_prompt') : '', 'پرامپت‌های فارسی امتحان‌شده'),
        array('services', 'خدمات', get_post_type_archive_link('services'), 'طراحی سایت، فروشگاه، سئو و پشتیبانی'),
        array('portfolio', 'نمونه‌کارها', get_post_type_archive_link('portfolio'), 'پروژه‌های انجام‌شده'),
        array('blog', 'مقالات و آموزش‌ها', get_post_type_archive_link('post'), 'درس‌ها و دوره‌ها'),
        array('shop', 'فروشگاه', isset($labels['shop_product']) && function_exists('kmpr_shop_url') ? kmpr_shop_url() : '', 'محصول‌های آماده'),
        array('request', 'شروع پروژه', function_exists('kmpr_request_url') ? kmpr_request_url() : '', 'ثبت درخواست و مشاوره'),
    );
    foreach ($sections as $i => $s) {
        if ($s[2]) {
            $rows[] = kmpr_search_row('section', $i + 1, $s[0], $s[1], $s[2], array('excerpt' => $s[3]));
        }
    }
    foreach ($taxes as $type => $tax) {
        if (!isset($labels[$type]) || !taxonomy_exists($tax)) {
            continue;
        }
        foreach ((array) get_terms(array('taxonomy' => $tax, 'hide_empty' => true)) as $t) {
            $url = $t instanceof WP_Term ? get_term_link($t) : null;
            if ($url && !is_wp_error($url)) {
                $rows[] = kmpr_search_row('section', 'c' . $t->term_id, '', $t->name, $url, array('meta' => 'دسته ' . $labels[$type][1], 'cats' => $labels[$type][1], 'excerpt' => number_format_i18n($t->count) . ' مورد در ' . $labels[$type][1]));
            }
        }
    }
    return $rows;
}

function kmpr_search_flush()
{
    delete_transient(KMPR_SEARCH_IDX);
}
add_action('save_post', function ($id, $post) {
    if (!wp_is_post_revision($id) && !wp_is_post_autosave($id) && isset(kmpr_search_labels()[$post->post_type])) {
        kmpr_search_flush();
    }
}, 99, 2);
foreach (array('deleted_post', 'trashed_post', 'untrashed_post', 'created_term', 'edited_term', 'delete_term', 'acf/save_post', 'permalink_structure_changed') as $kmpr_h) {
    add_action($kmpr_h, 'kmpr_search_flush', 99, 0);
}

/* =========================================================================
 * Search
 * ====================================================================== */

/** 1 = whole word, 0.8 = start of a word, 0.45 = inside a word (3+ letters), 0 = no. Both arguments are normalised. */
function kmpr_search_hit($hay, $w)
{
    if ($hay === '' || $w === '') {
        return 0;
    }
    $pos = strpos($hay, $w);
    if ($pos === false) {
        return 0;
    }
    $s = ' ' . str_replace('|', ' ', $hay) . ' ';
    if (strpos($s, ' ' . $w . ' ') !== false) {
        return 1;
    }
    if (strpos($s, ' ' . $w) !== false) {
        return 0.8;
    }
    return mb_strlen($w) >= 3 ? 0.45 : 0;
}

/** Other words of the same meaning. */
function kmpr_search_syn($w)
{
    static $map = null;
    if ($map === null) {
        $map = array();
        foreach (kmpr_search_words()['groups'] as $g) {
            $all = array_map('kmpr_search_norm', explode('،', $g));
            foreach ($all as $a) {
                $map[$a] = array_merge($map[$a] ?? array(), array_diff($all, array($a)));
            }
        }
    }
    return $map[$w] ?? array();
}

/** Score every row; all words must match (or, with $loose, more than half of them). */
function kmpr_search_score($rows, $norm, $loose = false)
{
    $tokens = kmpr_search_tokens($norm);
    $n      = count($tokens);
    if (!$n) {
        return array();
    }
    $fields = array('t' => 10, 'k' => 8, 'c' => 4, 'e' => 3, 'b' => 1);
    $boost  = array('web_tool' => 1.25, 'services' => 1.15, 'section' => 1.05, 'game' => 1.05, 'ui_component' => 0.8, 'ai_prompt' => 0.8);
    $flat   = str_replace(' ', '', $norm);
    $out    = array();
    foreach ($rows as $i => $r) {
        $sum  = 0;
        $hits = 0;
        foreach ($tokens as $w) {
            $best = 0;
            foreach ($fields as $f => $weight) {
                $best = max($best, $weight * kmpr_search_hit($r[$f], $w));
            }
            if ($best < 5) {
                foreach (kmpr_search_syn($w) as $s) {
                    foreach ($fields as $f => $weight) {
                        $best = max($best, 0.6 * $weight * (kmpr_search_hit($r[$f], $s) >= 0.8 ? 1 : 0));
                    }
                }
            }
            if ($best > 0) {
                $hits++;
                $sum += $best;
            }
        }
        // «فاکتورساز» = «فاکتور ساز»: the same letters without spaces.
        $joined = mb_strlen($flat) >= 4 && strpos(str_replace(' ', '', $r['t'] . '|' . $r['k']), $flat) !== false;
        if ($hits < $n && !$joined && !($loose && $n > 1 && $hits * 2 > $n)) {
            continue;
        }
        $score = max($sum / $n, $joined ? 7 : 0) * ($hits < $n && !$joined ? 0.5 : 1);
        if ($r['t'] === $norm) {
            $score += 12;
        } elseif (strpos($r['t'], $norm) === 0) {
            $score += 7;
        } elseif (kmpr_search_hit($r['t'], $norm) >= 0.8) {
            $score += 5;
        }
        if ($r['k'] !== '' && strpos('|' . $r['k'] . '|', '|' . $norm . '|') !== false) {
            $score += 10;
        } elseif ($n > 1 && kmpr_search_hit($r['k'], $norm)) {
            $score += 4;
        }
        // Categories of the copy-and-use collections come after real pages.
        $weight  = $r['type'] === 'section' && $r['c'] !== '' ? 0.8 : ($boost[$r['type']] ?? 1);
        $out[$i] = $score * $weight;
    }
    arsort($out); // stable: equal scores keep the newest first
    return $out;
}

/** «jhvdo» typed with the English keyboard on → «تاریخ». */
function kmpr_search_layout($q)
{
    return strtr(mb_strtolower($q), array('q' => 'ض', 'w' => 'ص', 'e' => 'ث', 'r' => 'ق', 't' => 'ف', 'y' => 'غ', 'u' => 'ع', 'i' => 'ه', 'o' => 'خ', 'p' => 'ح', '[' => 'ج', ']' => 'چ', 'a' => 'ش', 's' => 'س', 'd' => 'ی', 'f' => 'ب', 'g' => 'ل', 'h' => 'ا', 'j' => 'ت', 'k' => 'ن', 'l' => 'م', ';' => 'ک', "'" => 'گ', 'z' => 'ظ', 'x' => 'ط', 'c' => 'ز', 'v' => 'ر', 'b' => 'ذ', 'n' => 'د', 'm' => 'پ', ',' => 'و', '\\' => 'پ'));
}

/** Edit distance by letters (levenshtein() counts bytes), stops early above $max. */
function kmpr_search_distance($a, $b, $max)
{
    $a = mb_str_split($a);
    $b = mb_str_split($b);
    if (abs(count($a) - count($b)) > $max) {
        return $max + 1;
    }
    $prev = range(0, count($b));
    foreach ($a as $i => $x) {
        $row = array($i + 1);
        foreach ($b as $j => $y) {
            $row[] = min($prev[$j + 1] + 1, $row[$j] + 1, $prev[$j] + ($x === $y ? 0 : 1));
        }
        if (min($row) > $max) {
            return $max + 1;
        }
        $prev = $row;
    }
    return end($prev);
}

/** Replace the words that exist nowhere with the nearest word of the titles and extra words. */
function kmpr_search_near($rows, $norm)
{
    $vocab = array();
    foreach ($rows as $r) {
        foreach (preg_split('/[ |]+/', $r['t'] . ' ' . $r['k'] . ' ' . $r['c'], -1, PREG_SPLIT_NO_EMPTY) as $w) {
            $vocab[$w] = ($vocab[$w] ?? 0) + 1;
        }
    }
    $out = array();
    foreach (explode(' ', $norm) as $w) {
        $len = mb_strlen($w);
        if (isset($vocab[$w]) || $len < 4) {
            $out[] = $w;
            continue;
        }
        $max  = $len >= 7 ? 2 : 1;
        $best = array($max + 1, 0, $w);
        foreach ($vocab as $v => $count) {
            $v = (string) $v;
            $d = kmpr_search_distance($w, $v, $max);
            if ($d < $best[0] || ($d === $best[0] && $d <= $max && $count > $best[1])) {
                $best = array($d, $count, $v);
            }
        }
        $out[] = $best[2];
    }
    return implode(' ', $out);
}

/**
 * Search the site. Returns ['items' => ranked rows for display, 'did' => corrected query or ''].
 */
function kmpr_search_run($term)
{
    $term = mb_substr(trim((string) $term), 0, 80);
    $norm = kmpr_search_norm($term);
    if (mb_strlen($norm) < 2) {
        return array('items' => array(), 'did' => '');
    }
    $labels = kmpr_search_labels();
    $off    = function_exists('kmpr_games_off_ids') ? kmpr_games_off_ids() : array();
    $rows   = array_filter(kmpr_search_index(), function ($r) use ($labels, $off) {
        return isset($labels[$r['type']]) && !($r['type'] === 'game' && in_array($r['id'], $off, true));
    });
    $did    = '';
    $scores = kmpr_search_score($rows, $norm);
    if (!$scores && preg_match('/^[\x20-\x7e]+$/', $term)) {
        $fa = kmpr_search_norm(kmpr_search_layout($term));
        if ($fa !== '' && ($scores = kmpr_search_score($rows, $fa))) {
            $did = $fa;
        }
    }
    if (!$scores) {
        $near = kmpr_search_near($rows, $norm);
        if ($near !== $norm && ($scores = kmpr_search_score($rows, $near))) {
            $did = $near;
        }
    }
    if (!$scores) {
        $scores = kmpr_search_score($rows, $norm, true);
    }
    $items = array();
    foreach (array_keys($scores) as $i) {
        $r       = $rows[$i];
        $items[] = array('id' => $r['id'], 'type' => $r['type'], 'typeName' => $labels[$r['type']][0], 'title' => $r['title'], 'url' => $r['url'], 'img' => $r['img'], 'icon' => $r['icon'], 'excerpt' => $r['excerpt'], 'meta' => $r['meta']);
    }

    // Deep inside long articles the index stops; WordPress' own search adds those at the end.
    if ($did === '') {
        $have = array_flip(array_filter(array_column($items, 'id'), 'is_int'));
        $deep = get_posts(array('post_type' => array_values(array_intersect(array('post', 'services', 'portfolio', 'page'), array_keys($labels))), 'post_status' => 'publish', 'has_password' => false, 's' => $term, 'posts_per_page' => 40, 'fields' => 'ids', 'no_found_rows' => true));
        $byId = array();
        foreach ($deep ? $rows : array() as $r) {
            if ($r['type'] !== 'section') {
                $byId[$r['id']] = $r;
            }
        }
        foreach ($deep as $id) {
            if (!isset($have[$id]) && isset($byId[$id])) {
                $r       = $byId[$id];
                $items[] = array('id' => $r['id'], 'type' => $r['type'], 'typeName' => $labels[$r['type']][0], 'title' => $r['title'], 'url' => $r['url'], 'img' => $r['img'], 'icon' => $r['icon'], 'excerpt' => $r['excerpt'], 'meta' => $r['meta']);
            }
        }
    }
    return array('items' => $items, 'did' => $did);
}
