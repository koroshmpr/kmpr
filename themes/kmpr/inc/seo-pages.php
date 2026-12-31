<?php
/**
 * One place that knows, for every page: title, description, address, share image, robots and schema graph.
 *
 * Works with Yoast and with Rank Math. All rules hang on Yoast's filter names (`wpseo_*`); while Rank Math is the active
 * plugin inc/seo-rankmath.php hands its values through the same filters, so nothing is written twice.
 * Order of a text: typed by the owner in the SEO box → the rule here / in tool-pages, shop, seo.php → the plugin's template.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* =========================================================================
 * The active plugin and its fields
 * ====================================================================== */

/** 'rankmath' | 'yoast' | '' */
function kmpr_seo_active()
{
    return defined('RANK_MATH_VERSION') ? 'rankmath' : (defined('WPSEO_VERSION') ? 'yoast' : '');
}

/** Same field in both plugins: key => array(Yoast post meta, Rank Math post / term meta, Yoast term key). */
function kmpr_seo_fields()
{
    return array(
        'title'       => array('_yoast_wpseo_title', 'rank_math_title', 'wpseo_title'),
        'desc'        => array('_yoast_wpseo_metadesc', 'rank_math_description', 'wpseo_desc'),
        'focuskw'     => array('_yoast_wpseo_focuskw', 'rank_math_focus_keyword', 'wpseo_focuskw'),
        'canonical'   => array('_yoast_wpseo_canonical', 'rank_math_canonical_url', 'wpseo_canonical'),
        'bctitle'     => array('_yoast_wpseo_bctitle', 'rank_math_breadcrumb_title', 'wpseo_bctitle'),
        'og_title'    => array('_yoast_wpseo_opengraph-title', 'rank_math_facebook_title', 'wpseo_opengraph-title'),
        'og_desc'     => array('_yoast_wpseo_opengraph-description', 'rank_math_facebook_description', 'wpseo_opengraph-description'),
        'og_image'    => array('_yoast_wpseo_opengraph-image', 'rank_math_facebook_image', 'wpseo_opengraph-image'),
        'og_image_id' => array('_yoast_wpseo_opengraph-image-id', 'rank_math_facebook_image_id', 'wpseo_opengraph-image-id'),
        'tw_title'    => array('_yoast_wpseo_twitter-title', 'rank_math_twitter_title', 'wpseo_twitter-title'),
        'tw_desc'     => array('_yoast_wpseo_twitter-description', 'rank_math_twitter_description', 'wpseo_twitter-description'),
        'tw_image'    => array('_yoast_wpseo_twitter-image', 'rank_math_twitter_image', 'wpseo_twitter-image'),
        'tw_image_id' => array('_yoast_wpseo_twitter-image-id', 'rank_math_twitter_image_id', 'wpseo_twitter-image-id'),
    );
}

/** Both plugins' variables in one text: %%title%% → %title%. */
function kmpr_seo_vars($text)
{
    $map = array('sitename' => 'sitename', 'sitedesc' => 'sitedesc', 'pt_single' => 'pt_single', 'pt_plural' => 'pt_plural', 'term_title' => 'term', 'searchphrase' => 'search_query', 'primary_category' => 'primary_taxonomy_terms', 'excerpt_only' => 'excerpt_only', 'tag_description' => 'term_description', 'category_description' => 'term_description', 'category' => 'categories', 'tag' => 'tags', 'cf_' => 'customfield', 'focuskw' => 'focuskw');
    return trim((string) preg_replace_callback('/%%([a-z0-9_]+)%%/i', function ($m) use ($map) {
        return '%' . ($map[$m[1]] ?? $m[1]) . '%';
    }, (string) $text));
}

/** Value typed in the SEO box of a post: the active plugin's field, else the other plugin's (not migrated yet). '' = nothing typed. */
function kmpr_seo_meta($id, $key)
{
    $f = kmpr_seo_fields()[$key];
    $a = kmpr_seo_active() === 'rankmath' ? array($f[1], $f[0]) : array($f[0], $f[1]);
    foreach ($a as $k) {
        $v = get_post_meta($id, $k, true);
        if (is_scalar($v) && trim((string) $v) !== '') {
            return trim((string) $v);
        }
    }
    return '';
}

/** The same for a category / term. */
function kmpr_seo_term_meta($term, $key)
{
    $f     = kmpr_seo_fields()[$key];
    $yoast = (string) (get_option('wpseo_taxonomy_meta', array())[$term->taxonomy][$term->term_id][$f[2]] ?? '');
    $rm    = (string) get_term_meta($term->term_id, $f[1], true);
    return trim(kmpr_seo_active() === 'rankmath' ? ($rm !== '' ? $rm : $yoast) : ($yoast !== '' ? $yoast : $rm));
}

/** Writes title / desc / focuskw of a post for both plugins (content-sync, content packs). */
function kmpr_seo_write($id, $values)
{
    foreach (array_intersect_key((array) $values, array('title' => 1, 'desc' => 1, 'focuskw' => 1)) as $k => $v) {
        $f = kmpr_seo_fields()[$k];
        update_post_meta($id, $f[0], sanitize_text_field($v));
        update_post_meta($id, $f[1], kmpr_seo_vars(sanitize_text_field($v)));
    }
}

/** The same for a term. */
function kmpr_seo_write_term($term_id, $tax, $values)
{
    $meta = (array) get_option('wpseo_taxonomy_meta', array());
    foreach (array('title', 'desc') as $k) {
        $v = sanitize_text_field($values[$k] ?? '');
        $f = kmpr_seo_fields()[$k];
        $meta[$tax][$term_id][$f[2]] = $v;
        update_term_meta($term_id, $f[1], kmpr_seo_vars($v));
    }
    update_option('wpseo_taxonomy_meta', $meta);
}

/** Main category chosen in the SEO box (0 = none). */
function kmpr_seo_primary($id, $tax)
{
    $rm = (int) get_post_meta($id, 'rank_math_primary_' . $tax, true);
    $yo = (int) get_post_meta($id, '_yoast_wpseo_primary_' . $tax, true);
    return kmpr_seo_active() === 'rankmath' ? ($rm ?: $yo) : ($yo ?: $rm);
}

/** Kept out of search by the owner: this post, or its whole type. */
function kmpr_seo_hidden($p)
{
    $robots = kmpr_seo_active() === 'rankmath' ? get_post_meta($p->ID, 'rank_math_robots', true) : '';
    if (is_array($robots) && $robots) {
        return in_array('noindex', $robots, true);
    }
    $flag = (string) get_post_meta($p->ID, '_yoast_wpseo_meta-robots-noindex', true);
    if ($flag === '1' || $flag === '2') {
        return $flag === '1';
    }
    if (kmpr_seo_active() === 'rankmath') {
        $o = (array) get_option('rank-math-options-titles', array());
        return ($o['pt_' . $p->post_type . '_custom_robots'] ?? '') === 'on' && in_array('noindex', (array) ($o['pt_' . $p->post_type . '_robots'] ?? array()), true);
    }
    return !empty(((array) get_option('wpseo_titles', array()))['noindex-' . $p->post_type]);
}

/** Archive text typed in the plugin's settings; both plugins' stock templates («… Archive», «بایگانی …») do not count. */
function kmpr_seo_archive_typed($type, $what)
{
    if (kmpr_seo_active() === 'rankmath') {
        $v = (string) (((array) get_option('rank-math-options-titles', array()))['pt_' . $type . '_archive_' . ($what === 'title' ? 'title' : 'description')] ?? '');
    } else {
        $v = (string) (((array) get_option('wpseo_titles', array()))[($what === 'title' ? 'title' : 'metadesc') . '-ptarchive-' . $type] ?? '');
    }
    return $v === '' || preg_match('/archive|بایگانی|%pt_plural%|%title%|%description%/iu', $v) ? '' : $v;
}

/* =========================================================================
 * What the open page is
 * ====================================================================== */

const KMPR_SEO_GAMES = 'Karcade'; // name of the game center in titles

/** Pages without a post of their own (the plugins take them for the blog): array(kind, title, description, address, noindex) or null. */
function kmpr_seo_virtual()
{
    if (kmpr_is_track_page()) {
        return array('track', 'پیگیری درخواست | ' . kmpr_seo_brand(), 'با کد پیگیری و شماره موبایل، وضعیت درخواست و جواب آن را ببینید و گفت‌وگو را ادامه بدهید.', home_url('/track/'), true);
    }
    if (function_exists('kmpr_is_me_page') && kmpr_is_me_page()) {
        $t = kmpr_me_tab();
        $d = array(
            ''         => 'رتبه، رکوردها، نشان‌ها و بازی‌هایی که دوست داری، همه در پروفایل خودت در گیم‌سنتر Karcade.',
            'ranks'    => 'جایگاه تو در جدول هر بازی گیم‌سنتر Karcade و فاصله‌ات با نفر بالایی.',
            'medals'   => 'نشان‌هایی که در بازی‌های گیم‌سنتر Karcade گرفته‌ای و آن‌هایی که هنوز مانده‌اند.',
            'friends'  => 'دوستانت در گیم‌سنتر Karcade: ببین چه کسی آنلاین است و به یک دست بازی دعوتش کن.',
            'settings' => 'اسم، چهره و تنظیمات بازیکن تو در گیم‌سنتر Karcade.',
        );
        return array('me', kmpr_me_tabs()[$t][2] . ' | ' . KMPR_SEO_GAMES, $d[$t], kmpr_me_url($t), true);
    }
    if (function_exists('kmpr_is_ranks_page') && kmpr_is_ranks_page()) {
        $s = kmpr_ranks_seo();
        $g = kmpr_ranks_game();
        return array('ranks', $s[0] . ' | ' . KMPR_SEO_GAMES, $s[1], kmpr_ranks_url($g ? get_post_field('post_name', $g) : ''), $g && kmpr_ranks_board($g, 'all')['n'] < 3);
    }
    if (function_exists('kmpr_is_bibo_page') && kmpr_is_bibo_page()) {
        return array('bibo', 'دنیای بیبو | ' . KMPR_SEO_GAMES, 'خانه بیبو، همان سیبی که یک شب از بازی مار فرار کرد و در گیم‌سنتر Karcade ماندگار شد. آرام بیا تو؛ خودش هم همراهت می‌آید.', kmpr_bibo_url(), true);
    }
    if (function_exists('kmpr_is_support_page') && kmpr_is_support_page()) {
        return array('support', 'حمایت از گیم‌سنتر | ' . KMPR_SEO_GAMES, 'بازی‌های Karcade رایگان‌اند. اگر اینجا به تو خوش گذشته، می‌توانی با یک حمایت کوچک به ساخته شدن بازی‌های بعدی کمک کنی.', home_url('/games/support/'), true);
    }
    if (function_exists('kmpr_is_account_page') && kmpr_is_account_page() && kmpr_acct_on()) {
        return array('account', 'حساب کاربری | ' . KMPR_SEO_GAMES, 'با یک حساب ساده، اسم، امتیازها، نشان‌ها و دوستانت در گیم‌سنتر Karcade روی همه دستگاه‌هایت همراهت می‌مانند.', home_url('/account/'), true);
    }
    return null;
}

/** Titles and descriptions of the game categories. */
function kmpr_seo_game_cats()
{
    return array(
        'arcade'    => array('بازی‌های آرکید آنلاین', 'بازی‌های آرکید سریع و هیجانی برای رکوردزدن: مار نئونی، باگ‌شکن، سفر فضانورد و چند بازی دیگر؛ رایگان، روی موبایل و کامپیوتر، بدون نصب.'),
        'iranian'   => array('بازی‌های ایرانی آنلاین', 'حکم، پاسور، منچ، تخته‌نرد، هفت‌سنگ، اسم‌فامیل و بازی‌های ایرانی دیگر؛ آنلاین با دوستان یا مقابل ربات، رایگان و بدون نصب.'),
        'board'     => array('بازی‌های دونفره و رومیزی آنلاین', 'شطرنج، ایکس‌او، پوکر «دست پنهان»، سنگ کاغذ قیچی و رنگ‌بازی؛ رودررو با دوستت آنلاین یا روی یک گوشی، یا مقابل هوش مصنوعی.'),
        'puzzle'    => array('بازی‌های فکری و پازل آنلاین', 'سودوکو، واژه روز، برج هانوی، صفر و یک، مرج و پازل‌های دیگر؛ چند دقیقه فکر کردن حسابی، رایگان و بدون نصب روی موبایل و کامپیوتر.'),
        'film'      => array('بازی‌های سینمایی و داستانی', 'بازی‌هایی با حال‌وهوای فیلم: معماهای خاله ریزبین، کاروان یخ، بی‌صدا، چراغ‌قوه و مسابقه‌هایی برای فیلم‌بازها؛ همه فارسی و رایگان.'),
        'casual'    => array('بازی‌های آرام و دورهمی', 'گل‌چین، ماهیگیری خزر، نقاش‌باشی، دور و چند بازی سبک دیگر برای وقتی که آرامش می‌خواهی یا با دوستانت دور هم نشسته‌اید.'),
        'adventure' => array('بازی‌های ماجراجویی و سرعت', 'با کوروش در مترو تهران بدو، تاکسی زرد را از ترافیک رد کن یا یخ‌ها را از کویر عبور بده؛ بازی‌های ماجراجویی فارسی و رایگان.'),
        'skill'     => array('بازی‌های مهارتی و سرعت عمل', 'بازی تایپ فارسی، پیانو، ریتم کد، شکارچی باگ و گشنه‌سواران؛ سرعت انگشت، دقت و تمرکزت را محک بزن و رکورد ثبت کن.'),
        'sport'     => array('بازی‌های ورزشی آنلاین', 'ایرهاکی، فوتبال دستی، ضربات پنالتی و پرتاب سه‌امتیازی؛ مقابل ربات یا با دوستت روی یک گوشی، رایگان و بدون نصب.'),
    );
}

/**
 * Values for the open page: array(title, desc, url, noindex); a null keeps what the plugin says.
 * Called from the head only (the main query must have run).
 */
function kmpr_seo_now()
{
    static $out = null;
    if ($out !== null) {
        return $out;
    }
    $r = array('kind' => '', 'title' => null, 'desc' => null, 'url' => null, 'noindex' => false);
    if ($v = kmpr_seo_virtual()) {
        return $out = array('kind' => $v[0], 'title' => $v[1], 'desc' => $v[2], 'url' => $v[3], 'noindex' => $v[4]);
    }
    $brand = kmpr_seo_brand();
    if (is_404()) {
        $r['title'] = 'صفحه پیدا نشد | ' . $brand;
    } elseif (is_search()) {
        $q          = trim(get_search_query(false));
        $r['title'] = ($q !== '' ? 'نتایج جستجوی «' . mb_substr($q, 0, 30) . '»' : 'جستجو') . ' | ' . $brand;
        $r['desc']  = 'نتایج جستجو در مقاله‌ها، نمونه‌کارها، خدمات، ابزارها و بازی‌های سایت کوروش محمدپور.';
    } elseif (is_singular()) {
        $p = get_queried_object();
        foreach (array('title', 'desc') as $k) {
            // the plugin prints its own field; the other plugin's (before the move is finished) comes from here
            $own   = (string) get_post_meta($p->ID, kmpr_seo_fields()[$k][kmpr_seo_active() === 'rankmath' ? 1 : 0], true);
            $typed = kmpr_seo_meta($p->ID, $k);
            $r[$k] = $own === '' && $typed !== '' && strpos($typed, '%') === false ? $typed : null;
        }
        if ($p->post_type === 'game') {
            $all = (array) include __DIR__ . '/seo-games.php';
            $own = $all[$p->post_name] ?? null;
            if (kmpr_seo_meta($p->ID, 'title') === '') {
                $r['title'] = ($own ? $own[0] : wp_strip_all_tags($p->post_title) . '؛ بازی آنلاین رایگان') . ' | ' . KMPR_SEO_GAMES;
            }
            if (kmpr_seo_meta($p->ID, 'desc') === '') {
                $r['desc'] = $own ? $own[1] : kmpr_seo_trim(($p->post_excerpt ?: $p->post_content) ?: 'بازی ' . $p->post_title . ' در گیم‌سنتر Karcade؛ رایگان، روی موبایل و کامپیوتر و بدون نصب.');
            }
        }
    } elseif (is_post_type_archive(array('game', 'services', 'portfolio'))) {
        $type = is_post_type_archive('game') ? 'game' : (is_post_type_archive('services') ? 'services' : 'portfolio');
        $text = kmpr_seo_archives()[$type];
        if (kmpr_seo_archive_typed($type, 'title') === '') {
            $r['title'] = $text[0];
        }
        if (kmpr_seo_archive_typed($type, 'desc') === '') {
            $r['desc'] = $text[1];
        }
    } elseif (is_category() || is_tag() || is_tax()) {
        $t   = get_queried_object();
        $own = $t->taxonomy === 'game_category' ? (kmpr_seo_game_cats()[$t->slug] ?? array('بازی‌های ' . $t->name . ' آنلاین', '')) : null;
        foreach (array('title', 'desc') as $i => $k) {
            $typed = kmpr_seo_term_meta($t, $k);
            if ($typed !== '') {
                $r[$k] = strpos($typed, '%') === false ? $typed : null;
            } elseif ($own && $own[$i] !== '') {
                $r[$k] = $own[$i] . ($k === 'title' ? ' | ' . KMPR_SEO_GAMES : '');
            }
        }
        if ($own && $r['desc'] === null && kmpr_seo_term_meta($t, 'desc') === '') {
            $r['desc'] = kmpr_seo_trim(trim($t->description . ' ') . ' بازی‌های ' . $t->name . ' گیم‌سنتر Karcade؛ رایگان، روی موبایل و کامپیوتر و بدون نصب.');
        }
        $r['url'] = is_wp_error($l = get_term_link($t)) ? null : $l;
    }
    if (is_home() && !is_front_page()) {
        $r['url'] = get_permalink((int) get_option('page_for_posts')) ?: null;
    } elseif (is_post_type_archive()) {
        $o        = get_queried_object();
        $r['url'] = $o instanceof WP_Post_Type ? (get_post_type_archive_link($o->name) ?: null) : null;
    }
    if ($r['url'] && ($paged = (int) get_query_var('paged')) > 1) {
        $r['url'] = trailingslashit($r['url']) . user_trailingslashit('page/' . $paged, 'paged');
    }
    return $out = $r;
}

/** Archives: type => array(title, description). */
function kmpr_seo_archives()
{
    return array(
        'game'      => array('بازی آنلاین رایگان فارسی، بدون نصب | ' . KMPR_SEO_GAMES, 'گیم‌سنتر Karcade: حکم، پاسور، تخته‌نرد، منچ، شطرنج و ده‌ها بازی فارسی دیگر؛ تنها، مقابل ربات یا آنلاین با دوستانت. رایگان و بدون نصب.'),
        'services'  => array('خدمات طراحی سایت، سئو و پشتیبانی | ' . kmpr_seo_brand(), 'طراحی سایت اختصاصی، سئوی تکنیکال و محتوایی، بهینه‌سازی سرعت و پشتیبانی؛ هر پروژه را خودم از نیازسنجی تا تحویل انجام می‌دهم.'),
        'portfolio' => array('نمونه‌کارهای طراحی سایت و اپلیکیشن | ' . kmpr_seo_brand(), 'نمونه‌کارهای کوروش محمدپور: سایت شرکتی و فروشگاهی، وب‌اپلیکیشن Next.js، اپ موبایل و افزونه وردپرس؛ با شرح چالش، راه‌حل و نتیجه هر پروژه.'),
    );
}

/* =========================================================================
 * Text, address, robots
 * ====================================================================== */
add_filter('wpseo_title', fn($v) => kmpr_seo_now()['title'] ?? $v, 15); // seo.php (20) adds page number and brand
foreach (array('wpseo_opengraph_title' => 'og_title', 'wpseo_twitter_title' => 'tw_title', 'wpseo_opengraph_desc' => 'og_desc', 'wpseo_twitter_description' => 'tw_desc') as $kmpr_f => $kmpr_k) {
    add_filter($kmpr_f, function ($v) use ($kmpr_k) {
        $what = substr($kmpr_k, 3);
        $new  = kmpr_seo_now()[$what] ?? null;
        if ($new === null) {
            return $v;
        }
        $typed = is_singular() ? kmpr_seo_meta(get_queried_object_id(), $kmpr_k) : '';
        return $typed !== '' ? $v : $new;
    }, 15);
}
unset($kmpr_f, $kmpr_k);
add_filter('wpseo_metadesc', fn($v) => kmpr_seo_now()['desc'] ?? $v, 15);
add_filter('pre_get_document_title', fn($v) => kmpr_seo_virtual() ? kmpr_seo_now()['title'] : $v, 25);

add_filter('wpseo_canonical', fn($v) => is_string($u = kmpr_seo_now()['url']) ? $u : $v, 15);
add_filter('wpseo_opengraph_url', fn($v) => is_string($u = kmpr_seo_now()['url']) ? $u : $v, 15);
add_filter('wpseo_opengraph_type', fn($v) => is_singular('post') ? 'article' : 'website', 30);
add_filter('wpseo_robots_array', function ($robots) {
    if (kmpr_seo_now()['noindex']) {
        $robots['index']  = 'noindex';
        $robots['follow'] = kmpr_seo_now()['kind'] === 'account' ? 'nofollow' : 'follow';
        unset($robots['max-snippet'], $robots['max-image-preview'], $robots['max-video-preview']);
    }
    return $robots;
}, 25);

/* =========================================================================
 * Share image
 * ====================================================================== */

/**
 * Image for the open page: array(url, width, height, type, alt).
 * Chosen in the SEO box → inc/share-images.php → what the plugin found, when it is large and lies wide → default.
 *
 * @param array $found image the plugin would use: url, width, height, …
 */
function kmpr_seo_image($found = array())
{
    $chosen = '';
    if (is_singular()) {
        $chosen = kmpr_seo_meta(get_queried_object_id(), 'og_image');
        $cid    = (int) kmpr_seo_meta(get_queried_object_id(), 'og_image_id');
    } elseif ((is_category() || is_tag() || is_tax()) && get_queried_object() instanceof WP_Term) {
        $chosen = kmpr_seo_term_meta(get_queried_object(), 'og_image');
        $cid    = (int) kmpr_seo_term_meta(get_queried_object(), 'og_image_id');
    }
    if ($chosen !== '' && !kmpr_seo_image_bad($chosen)) {
        return kmpr_seo_image_info(array('url' => $chosen, 'id' => $cid ?: attachment_url_to_postid($chosen)));
    }
    $own = function_exists('kmpr_share_image') ? kmpr_share_image() : null;
    if (is_string($own) && $own !== '') {
        $own = array('url' => $own);
    }
    if (is_array($own) && !empty($own['url'])) {
        return kmpr_seo_image_info($own);
    }
    $found = is_array($found) && !empty($found['url']) ? kmpr_seo_image_info($found) : array('url' => '', 'width' => 0, 'height' => 0);
    if ($found['url'] && !kmpr_seo_image_bad($found['url']) && $found['width'] >= 600 && $found['height'] <= $found['width'] && !is_front_page()) {
        return $found;
    }
    return array('url' => kmpr_seo_default_image(), 'width' => 1200, 'height' => 630, 'type' => 'image/png', 'alt' => kmpr_seo_brand() . ' | طراح و توسعه‌دهنده وب');
}

/** Yoast prints no alt text for the image. */
add_action('wpseo_head', function () {
    if (kmpr_seo_active() === 'yoast' && !is_404()) {
        echo "\t" . '<meta property="og:image:alt" content="' . esc_attr(kmpr_seo_image()['alt']) . '" />' . "\n";
    }
}, 40);

/** Old logo files that were once set as share image. */
function kmpr_seo_image_bad($url)
{
    return (bool) preg_match('~/(webco|kmpr\.com_)[^/]*$~i', $url);
}

/** Fills in width, height, type and alt. */
function kmpr_seo_image_info($i)
{
    $id = (int) ($i['id'] ?? 0);
    if (empty($i['width']) && $id && ($s = wp_get_attachment_image_src($id, 'full'))) {
        list(, $i['width'], $i['height']) = $s;
    }
    if (empty($i['alt'])) {
        $i['alt'] = trim((string) ($id ? get_post_meta($id, '_wp_attachment_image_alt', true) : '')) ?: wp_strip_all_tags(is_singular() ? get_the_title(get_queried_object_id()) : (preg_replace('/ \| .*$/u', '', (string) (kmpr_seo_now()['title'] ?? '')) ?: kmpr_seo_brand()));
    }
    if (empty($i['type'])) {
        $i['type'] = (string) (wp_check_filetype(strtok($i['url'], '?'))['type'] ?: 'image/jpeg');
    }
    return array('url' => $i['url'], 'width' => (int) ($i['width'] ?? 0), 'height' => (int) ($i['height'] ?? 0), 'type' => $i['type'], 'alt' => $i['alt']);
}

/* =========================================================================
 * Schema graph built by the theme (Rank Math; with Yoast only for the rank pages, which have no post)
 * ====================================================================== */

/** Breadcrumb in Yoast's shape, before the `wpseo_breadcrumb_links` filters of seo.php / shop-schema.php. */
function kmpr_seo_crumbs()
{
    $links = array(array('url' => home_url('/'), 'text' => 'خانه'));
    $arc   = function ($type) use (&$links) {
        $o = get_post_type_object($type);
        if ($o && $o->has_archive && ($u = get_post_type_archive_link($type))) {
            $links[] = array('url' => $u, 'text' => $o->labels->name, 'ptarchive' => $type);
        }
    };
    $blog  = (int) get_option('page_for_posts');
    if (kmpr_seo_now()['kind'] === 'ranks') {
        $arc('game');
        $links[] = array('url' => kmpr_ranks_url(), 'text' => 'رتبه‌ها');
        if ($g = kmpr_ranks_game()) {
            $links[] = array('url' => kmpr_ranks_url(get_post_field('post_name', $g)), 'text' => get_the_title($g));
        }
    } elseif (is_front_page()) {
        return apply_filters('wpseo_breadcrumb_links', $links);
    } elseif (is_home()) {
        $links[] = array('url' => get_permalink($blog), 'text' => get_the_title($blog), 'id' => $blog);
    } elseif (is_singular()) {
        $p = get_queried_object();
        if ($p->post_type === 'post' && $blog) {
            $links[] = array('url' => get_permalink($blog), 'text' => get_the_title($blog), 'id' => $blog);
        } elseif ($p->post_type === 'page') {
            foreach (array_reverse(get_post_ancestors($p)) as $a) {
                $links[] = array('url' => get_permalink($a), 'text' => get_the_title($a), 'id' => $a);
            }
        } else {
            $arc($p->post_type);
        }
        $links[] = array('url' => get_permalink($p), 'text' => kmpr_seo_meta($p->ID, 'bctitle') ?: wp_strip_all_tags(get_the_title($p)), 'id' => $p->ID);
    } elseif (is_post_type_archive()) {
        $arc((string) (get_queried_object()->name ?? get_query_var('post_type')));
    } elseif (is_category() || is_tag() || is_tax()) {
        $t    = get_queried_object();
        $type = get_taxonomy($t->taxonomy)->object_type[0] ?? 'post';
        if ($type === 'post' && $blog) {
            $links[] = array('url' => get_permalink($blog), 'text' => get_the_title($blog), 'id' => $blog);
        } else {
            $arc($type);
        }
        foreach (array_reverse(get_ancestors($t->term_id, $t->taxonomy, 'taxonomy')) as $a) {
            $links[] = array('url' => get_term_link($a, $t->taxonomy), 'text' => get_term($a)->name, 'term_id' => $a);
        }
        $links[] = array('url' => get_term_link($t), 'text' => $t->name, 'term_id' => $t->term_id);
    }
    return apply_filters('wpseo_breadcrumb_links', $links);
}

/** WebPage, image, breadcrumb, article, site and person; same @ids as Yoast's, enriched by the `wpseo_schema_graph` filters. */
function kmpr_seo_graph($title, $desc, $url)
{
    $home   = trailingslashit(home_url('/'));
    $person = KMPR_Schema_Manager::person_id();
    $graph  = array();
    if (!is_404() && !is_search()) {
        $single = is_singular() && kmpr_seo_now()['kind'] === '';
        $p      = $single ? get_queried_object() : null;
        $page   = array('@type' => $single ? 'WebPage' : 'CollectionPage', '@id' => $url, 'url' => $url, 'name' => $title, 'isPartOf' => array('@id' => $home . '#website'));
        $image  = $single ? (int) get_post_thumbnail_id($p) : 0;
        $src    = $image ? wp_get_attachment_image_src($image, 'full') : null;
        $crumbs = array();
        foreach ($links = array_values(kmpr_seo_crumbs()) as $i => $l) {
            $crumbs[] = array('@type' => 'ListItem', 'position' => $i + 1, 'name' => wp_strip_all_tags($l['text'])) + ($i < count($links) - 1 ? array('item' => $l['url']) : array());
        }
        if (is_front_page()) {
            $page['about'] = array('@id' => $person);
        }
        if ($src) {
            $page['primaryImageOfPage'] = $page['image'] = array('@id' => $url . '#primaryimage');
            $page['thumbnailUrl']       = $src[0];
        }
        if ($single) {
            $page['datePublished'] = get_post_time('c', true, $p);
            $page['dateModified']  = get_post_modified_time('c', true, $p);
        }
        if ($desc !== '') {
            $page['description'] = $desc;
        }
        $page['breadcrumb'] = array('@id' => $url . '#breadcrumb');
        $page['inLanguage'] = 'fa-IR';
        if ($single) {
            $page['potentialAction'] = array(array('@type' => 'ReadAction', 'target' => array($url)));
        }
        if ($single && $p->post_type === 'post') {
            $graph[] = array_filter(array(
                '@type'            => apply_filters('wpseo_schema_article_type', 'Article'),
                '@id'              => $url . '#article',
                'isPartOf'         => array('@id' => $url),
                'author'           => array('@id' => $person),
                'headline'         => wp_strip_all_tags(get_the_title($p)),
                'datePublished'    => $page['datePublished'],
                'dateModified'     => $page['dateModified'],
                'mainEntityOfPage' => array('@id' => $url),
                'wordCount'        => count(preg_split('/\s+/u', wp_strip_all_tags(strip_shortcodes($p->post_content)), -1, PREG_SPLIT_NO_EMPTY)),
                'commentCount'     => (int) $p->comment_count,
                'publisher'        => array('@id' => $person),
                'image'            => $src ? array('@id' => $url . '#primaryimage') : null,
                'thumbnailUrl'     => $src ? $src[0] : null,
                'articleSection'   => wp_get_post_categories($p->ID, array('fields' => 'names')),
                'inLanguage'       => 'fa-IR',
            ), fn($v) => $v !== null && $v !== array());
        }
        $graph[] = $page;
        if ($src) {
            $graph[] = array('@type' => 'ImageObject', 'inLanguage' => 'fa-IR', '@id' => $url . '#primaryimage', 'url' => $src[0], 'contentUrl' => $src[0], 'width' => $src[1], 'height' => $src[2], 'caption' => trim((string) get_post_meta($image, '_wp_attachment_image_alt', true)) ?: wp_strip_all_tags(get_the_title($p)));
        }
        $graph[] = array('@type' => 'BreadcrumbList', '@id' => $url . '#breadcrumb', 'itemListElement' => $crumbs);
    }
    $graph[] = array(
        '@type'           => 'WebSite', '@id' => $home . '#website', 'url' => $home, 'name' => kmpr_seo_brand(), 'description' => get_bloginfo('description'), 'publisher' => array('@id' => $person),
        'potentialAction' => array(array('@type' => 'SearchAction', 'target' => array('@type' => 'EntryPoint', 'urlTemplate' => $home . '?s={search_term_string}'), 'query-input' => array('@type' => 'PropertyValueSpecification', 'valueRequired' => true, 'valueName' => 'search_term_string'))),
        'inLanguage'      => 'fa-IR',
    );
    $graph[] = array('@type' => array('Person', 'Organization'), '@id' => $person);
    return $graph;
}

/** Personal pages (kept out of search) print no graph; Yoast would describe the blog there. */
add_filter('wpseo_json_ld_output', fn($v) => in_array(kmpr_seo_now()['kind'], array('me', 'bibo', 'support', 'account'), true) ? false : $v, 20);
add_filter('wpseo_schema_graph', function ($graph) {
    $n = kmpr_seo_now();
    return $n['kind'] === 'ranks' && kmpr_seo_active() === 'yoast' ? kmpr_seo_graph($n['title'], $n['desc'], $n['url']) : $graph;
}, 5);

/* =========================================================================
 * https everywhere: the site address is stored with http, which shows where no https request is behind the code
 * (sitemaps, cron, e-mails). Only for the live host.
 * ====================================================================== */
foreach (array('option_home', 'option_siteurl') as $kmpr_f) {
    add_filter($kmpr_f, fn($v) => is_string($v) ? preg_replace('~^http://((?:www\.)?kmpr\.ir)(?=/|$)~i', 'https://$1', $v) : $v);
}
unset($kmpr_f);
