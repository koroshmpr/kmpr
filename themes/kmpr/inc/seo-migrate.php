<?php
/**
 * Moves everything from Yoast to Rank Math by itself, once, as soon as Rank Math is switched on:
 * settings → posts (in batches) → terms. Never overwrites a filled Rank Math field and never touches Yoast's data.
 * State: option `kmpr_seo_moved`. A notice in wp-admin says how it went and when Yoast can go.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SEO_MOVE_BATCH = 150;

// Same request as the click on «فعال‌سازی»: before the setup wizard opens and before the first visitor comes.
add_action('activated_plugin', function ($file) {
    if (basename((string) $file) === 'rank-math.php') {
        delete_transient('_rank_math_activation_redirect');
        kmpr_seo_move(8);
        delete_option('rewrite_rules'); // built again on the next request, now with Rank Math's sitemap addresses
    }
});
add_action('admin_init', function () {
    if (defined('RANK_MATH_VERSION') && !wp_doing_ajax() && empty(kmpr_seo_move_state()['done'])) {
        delete_transient('_rank_math_activation_redirect');
        kmpr_seo_move(4);
        delete_option('rewrite_rules');
    }
}, 1);

/** Archives of these are neither indexed nor in the sitemap. */
function kmpr_seo_tax_hidden($tax)
{
    $y = (array) get_option('wpseo_titles', array());
    return !empty($y['noindex-tax-' . $tax]) || in_array($tax, array('post_tag', 'post_format', 'portfolio_tag', 'services_tag', 'services_categories'), true);
}

/**
 * Once: Rank Math's own setup wizard / importer switches every category map off (found on the live site on 2026-12-27).
 * After this repair the switches in «Rank Math → نقشه سایت» are the owner's.
 */
add_action('admin_init', function () {
    if (!defined('RANK_MATH_VERSION') || wp_doing_ajax() || !current_user_can('manage_options') || empty(kmpr_seo_move_state()['done']) || get_option('kmpr_seo_tax_maps')) {
        return;
    }
    $map = (array) get_option('rank-math-options-sitemap', array());
    foreach (get_taxonomies(array('public' => true)) as $tax) {
        $map["tax_{$tax}_sitemap"] = kmpr_seo_tax_hidden($tax) ? 'off' : 'on';
    }
    update_option('rank-math-options-sitemap', $map);
    update_option('kmpr_seo_tax_maps', 1, false);
}, 5);

function kmpr_seo_move_state()
{
    return (array) get_option('kmpr_seo_moved', array()) + array('settings' => 0, 'last' => 0, 'posts' => 0, 'fields' => 0, 'terms' => 0, 'done' => 0, 'seen' => 0);
}

/** Works for at most $seconds; goes on at the next admin page. */
function kmpr_seo_move($seconds)
{
    $end = microtime(true) + $seconds;
    $s   = kmpr_seo_move_state();
    if ($s['done']) {
        return;
    }
    if (!$s['settings']) {
        kmpr_seo_move_settings();
        $s['settings'] = 1;
        update_option('kmpr_seo_moved', $s, false);
    }
    global $wpdb;
    while (microtime(true) < $end) {
        $ids = $wpdb->get_col($wpdb->prepare("SELECT DISTINCT post_id FROM {$wpdb->postmeta} WHERE meta_key LIKE %s AND post_id > %d ORDER BY post_id LIMIT %d", $wpdb->esc_like('_yoast_wpseo_') . '%', $s['last'], KMPR_SEO_MOVE_BATCH));
        if (!$ids) {
            $s['terms'] = kmpr_seo_move_terms();
            $s['done']  = time();
            update_option('kmpr_seo_moved', $s, false);
            if (function_exists('kpc_purge')) {
                kpc_purge(); // stored pages still carry Yoast's head
            }
            return;
        }
        update_meta_cache('post', $ids);
        foreach ($ids as $id) {
            $n            = kmpr_seo_move_post((int) $id);
            $s['fields'] += $n;
            $s['posts']  += $n ? 1 : 0;
            $s['last']    = (int) $id;
        }
        update_option('kmpr_seo_moved', $s, false);
    }
}

/** One post; returns how many fields were written. */
function kmpr_seo_move_post($id)
{
    if (get_post_type($id) === 'revision' || !get_post($id)) {
        return 0;
    }
    $n   = 0;
    $put = function ($key, $value) use ($id, &$n) {
        if ($value !== '' && $value !== array() && in_array(get_post_meta($id, $key, true), array('', array(), false), true)) {
            $n += update_post_meta($id, $key, is_string($value) ? wp_slash($value) : $value) ? 1 : 0;
        }
    };
    foreach (kmpr_seo_fields() as $f) {
        $put($f[1], kmpr_seo_vars(get_post_meta($id, $f[0], true)));
    }
    foreach (array_keys((array) get_post_meta($id)) as $k) {
        if (strpos($k, '_yoast_wpseo_primary_') === 0 && (int) get_post_meta($id, $k, true)) {
            $put('rank_math_primary_' . substr($k, 21), (string) (int) get_post_meta($id, $k, true));
        }
    }
    $flag   = (string) get_post_meta($id, '_yoast_wpseo_meta-robots-noindex', true);
    $robots = array_values(array_intersect(array('noimageindex', 'noarchive', 'nosnippet'), explode(',', (string) get_post_meta($id, '_yoast_wpseo_meta-robots-adv', true))));
    if ((string) get_post_meta($id, '_yoast_wpseo_meta-robots-nofollow', true) === '1') {
        $robots[] = 'nofollow';
    }
    if ($flag === '1' || $flag === '2' || $robots) {
        $put('rank_math_robots', array_merge(array($flag === '1' ? 'noindex' : 'index'), $robots));
    }
    if ((string) get_post_meta($id, '_yoast_wpseo_is_cornerstone', true) === '1') {
        $put('rank_math_pillar_content', 'on');
    }
    if (array_filter(array('tw_title', 'tw_desc', 'tw_image'), fn($k) => (string) get_post_meta($id, kmpr_seo_fields()[$k][0], true) !== '')) {
        $put('rank_math_twitter_use_facebook', 'off');
    }
    return $n;
}

/** Categories and other terms; returns how many got something. */
function kmpr_seo_move_terms()
{
    $moved = 0;
    foreach ((array) get_option('wpseo_taxonomy_meta', array()) as $tax => $terms) {
        foreach ((array) $terms as $id => $m) {
            if (!get_term((int) $id, $tax) instanceof WP_Term) {
                continue;
            }
            $n   = 0;
            $put = function ($key, $value) use ($id, &$n) {
                if ($value !== '' && $value !== array() && in_array(get_term_meta($id, $key, true), array('', array(), false), true)) {
                    $n += update_term_meta($id, $key, is_string($value) ? wp_slash($value) : $value) ? 1 : 0;
                }
            };
            foreach (kmpr_seo_fields() as $f) {
                $put($f[1], kmpr_seo_vars((string) ($m[$f[2]] ?? '')));
            }
            if (in_array($m['wpseo_noindex'] ?? '', array('noindex', 'index'), true)) {
                $put('rank_math_robots', array($m['wpseo_noindex']));
            }
            $moved += $n ? 1 : 0;
        }
    }
    return $moved;
}

/** Settings: written once, over the plugin's stock values. */
function kmpr_seo_move_settings()
{
    $y  = (array) get_option('wpseo_titles', array());
    $so = (array) get_option('wpseo_social', array());
    $w  = (array) get_option('wpseo', array());
    $v  = fn($k, $else = '') => ($t = kmpr_seo_vars((string) ($y[$k] ?? ''))) !== '' ? $t : $else;

    // Only what the site uses. The schema graph is the theme's (seo-pages.php), so «rich-snippet» stays off too.
    update_option('rank_math_modules', array('sitemap'));
    foreach (array('rank_math_registration_skip', 'rank_math_wizard_completed', 'rank_math_is_configured') as $o) {
        update_option($o, 1);
    }

    $seps = array('sc-dash' => '-', 'sc-ndash' => '–', 'sc-mdash' => '—', 'sc-middot' => '·', 'sc-bull' => '•', 'sc-star' => '*', 'sc-smstar' => '⋆', 'sc-pipe' => '|', 'sc-tilde' => '~', 'sc-laquo' => '«', 'sc-raquo' => '»', 'sc-lt' => '<', 'sc-gt' => '>');
    $home = (int) get_option('page_on_front'); // a page as home: its own fields
    $logo = (int) ($y['person_logo_id'] ?? 0) ?: (int) ($y['company_logo_id'] ?? 0);
    $site = kmpr_seo_brand();
    $t    = array(
        'title_separator'            => $seps[$y['separator'] ?? ''] ?? '|',
        'website_name'               => $v('website_name', $site),
        'website_alternate_name'     => $v('alternate_website_name', 'KMPR'),
        'knowledgegraph_type'        => ($y['company_or_person'] ?? 'person') === 'company' ? 'company' : 'person',
        'knowledgegraph_name'        => $v('company_name', $site),
        'homepage_title'             => $v('title-home-wpseo', '%sitename% %sep% %sitedesc%'),
        'homepage_description'       => $v('metadesc-home-wpseo'),
        'search_title'               => $v('title-search-wpseo', 'جستجو برای «%search_query%» %page% %sep% %sitename%'),
        '404_title'                  => $v('title-404-wpseo', 'صفحه پیدا نشد %sep% %sitename%'),
        'author_archive_title'       => $v('title-author-wpseo', '%name% %page% %sep% %sitename%'),
        'date_archive_title'         => $v('title-archive-wpseo', '%date% %page% %sep% %sitename%'),
        'author_custom_robots'       => 'on',
        'author_robots'              => array('noindex'),
        'date_archive_robots'        => array('noindex'),
        'disable_author_archives'    => !empty($y['disable-author']) ? 'on' : 'off',
        'disable_date_archives'      => !empty($y['disable-date']) ? 'on' : 'off',
        'noindex_search'             => 'on',
        'noindex_empty_taxonomies'   => 'on',
        'twitter_card_type'          => ($so['twitter_card_type'] ?? '') === 'summary' ? 'summary' : 'summary_large_image',
        'open_graph_image'           => kmpr_seo_default_image(),
        'social_url_facebook'        => (string) ($so['facebook_site'] ?? ''),
        'twitter_author_names'       => ltrim((string) ($so['twitter_site'] ?? ''), '@'),
        'social_additional_profiles' => implode("\n", array_filter((array) ($so['other_social_urls'] ?? array()))) ?: implode("\n", KMPR_Schema_Manager::same_as()),
    );
    if ($logo) {
        $t['knowledgegraph_logo']    = (string) wp_get_attachment_url($logo);
        $t['knowledgegraph_logo_id'] = $logo;
    }
    $map = array('items_per_page' => 1000, 'include_images' => 'on', 'include_featured_image' => 'off', 'authors_sitemap' => 'off', 'html_sitemap' => 'off', 'ping_search_engines' => 'off');

    foreach (get_post_types(array('public' => true)) as $type) {
        $hide = !empty($y['noindex-' . $type]) || $type === 'attachment';
        $t["pt_{$type}_title"]                = $v("title-{$type}", '%title% %page% %sep% %sitename%');
        $t["pt_{$type}_description"]          = $v("metadesc-{$type}", $type === 'post' ? '%excerpt%' : '');
        $t["pt_{$type}_custom_robots"]        = $hide ? 'on' : 'off';
        $t["pt_{$type}_robots"]               = array($hide ? 'noindex' : 'index');
        $t["pt_{$type}_default_rich_snippet"] = 'off'; // the theme describes each type itself
        $t["pt_{$type}_slack_enhanced_sharing"] = $type === 'post' ? 'on' : 'off';
        if (!empty($y["post_types-{$type}-maintax"])) {
            $t["pt_{$type}_primary_taxonomy"] = (string) $y["post_types-{$type}-maintax"];
        }
        $o = get_post_type_object($type);
        if ($o && $o->has_archive) {
            $own = kmpr_seo_archives()[$type] ?? array('%pt_plural% %page% %sep% %sitename%', '');
            $yt  = $v("title-ptarchive-{$type}");
            $t["pt_{$type}_archive_title"]       = $yt !== '' && !preg_match('/archive|بایگانی|%pt_plural%/iu', $yt) ? $yt : $own[0];
            $t["pt_{$type}_archive_description"] = $v("metadesc-ptarchive-{$type}", $own[1]);
        }
        $map["pt_{$type}_sitemap"] = $hide ? 'off' : 'on';
    }
    foreach (get_taxonomies(array('public' => true)) as $tax) {
        $hide = kmpr_seo_tax_hidden($tax);
        $yt   = $v("title-tax-{$tax}");
        $t["tax_{$tax}_title"]                  = $yt !== '' && !preg_match('/archive|بایگانی/iu', $yt) ? $yt : '%term% %page% %sep% %sitename%';
        $t["tax_{$tax}_description"]            = $v("metadesc-tax-{$tax}", '%term_description%');
        $t["tax_{$tax}_custom_robots"]          = $hide ? 'on' : 'off';
        $t["tax_{$tax}_robots"]                 = array($hide ? 'noindex' : 'index');
        $t["tax_{$tax}_slack_enhanced_sharing"] = 'off';
        $map["tax_{$tax}_sitemap"]              = $hide ? 'off' : 'on';
    }

    $g = array(
        'new_window_external_links'   => 'off', // would rewrite every link of every text
        'nofollow_external_links'     => 'off',
        'attachment_redirect_urls'    => 'on',
        'attachment_redirect_default' => home_url('/'),
        'strip_category_base'         => !empty($y['stripcategorybase']) ? 'on' : 'off',
        'breadcrumbs'                 => 'off', // the theme draws its own
        'breadcrumbs_home_label'      => $v('breadcrumbs-home', 'خانه'),
        'breadcrumbs_separator'       => $v('breadcrumbs-sep', '»'),
        'breadcrumbs_archive_format'  => 'بایگانی %s',
        'breadcrumbs_search_format'   => 'جستجو برای %s',
        'breadcrumbs_404_label'       => $v('breadcrumbs-404crumb', 'صفحه پیدا نشد'),
        'breadcrumbs_blog_page'       => 'on',
        'frontend_seo_score'          => 'off',
        'console_email_reports'       => 'off',
        'analytics_stats'             => 'off',
        'google_verify'               => (string) ($w['googleverify'] ?? ''),
        'bing_verify'                 => (string) ($w['msverify'] ?? ''),
        'yandex_verify'               => (string) ($w['yandexverify'] ?? ''),
        'baidu_verify'                => (string) ($w['baiduverify'] ?? ''),
        'pinterest_verify'            => (string) ($so['pinterestverify'] ?? ''),
    );
    foreach (array('titles' => $t, 'sitemap' => $map, 'general' => $g) as $name => $values) {
        update_option('rank-math-options-' . $name, array_merge((array) get_option('rank-math-options-' . $name, array()), array_filter($values, fn($x) => $x !== '')));
    }
}

/** Yoast texts that have no Rank Math counterpart yet (0 = Yoast is no longer needed). */
function kmpr_seo_move_missing()
{
    global $wpdb;
    $n = 0;
    foreach (array('title', 'desc', 'focuskw', 'canonical', 'og_image') as $k) {
        $f  = kmpr_seo_fields()[$k];
        $n += (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$wpdb->postmeta} y JOIN {$wpdb->posts} p ON p.ID = y.post_id AND p.post_type <> 'revision' LEFT JOIN {$wpdb->postmeta} r ON r.post_id = y.post_id AND r.meta_key = %s AND r.meta_value <> '' WHERE y.meta_key = %s AND TRIM(y.meta_value) <> '' AND r.meta_id IS NULL", $f[1], $f[0]));
    }
    return $n;
}

add_action('admin_notices', function () {
    if (!current_user_can('manage_options') || !defined('RANK_MATH_VERSION')) {
        return;
    }
    $s = kmpr_seo_move_state();
    if (!$s['done']) {
        echo '<div class="notice notice-info"><p><strong>انتقال سئو:</strong> اطلاعات Yoast در حال انتقال به Rank Math است (' . esc_html(kmpr_fa_num($s['posts'])) . ' مطلب تا اینجا). این صفحه را یک بار تازه کن تا ادامه پیدا کند. فعلاً Yoast را حذف نکن.</p></div>';
        return;
    }
    if ($s['seen']) {
        return;
    }
    $left = kmpr_seo_move_missing();
    $on   = defined('WPSEO_VERSION');
    echo '<div class="notice notice-' . ($left ? 'warning' : 'success') . '"><p><strong>انتقال سئو به Rank Math تمام شد.</strong> '
        . esc_html(sprintf('تنظیمات، %s مطلب (%s فیلد) و %s دسته منتقل شد.', kmpr_fa_num($s['posts']), kmpr_fa_num($s['fields']), kmpr_fa_num($s['terms']))) . ' '
        . esc_html($left ? sprintf('%s فیلد Yoast هنوز در Rank Math نیست؛ فعلاً Yoast را حذف نکن.', kmpr_fa_num($left)) : ($on ? 'همه چیز بررسی شد و چیزی جا نمانده است: حالا Yoast SEO را غیرفعال و بعد حذف کن.' : 'همه چیز بررسی شد و چیزی جا نمانده است؛ به Yoast SEO دیگر نیازی نیست و می‌توانی حذفش کنی.'))
        . '</p><p><a class="button" href="' . esc_url(wp_nonce_url(admin_url('admin-post.php?action=kmpr_seo_moved_ok'), 'kmpr_seo_moved_ok')) . '">متوجه شدم</a></p></div>';
});
add_action('admin_post_kmpr_seo_moved_ok', function () {
    if (current_user_can('manage_options') && check_admin_referer('kmpr_seo_moved_ok')) {
        update_option('kmpr_seo_moved', array('seen' => 1) + kmpr_seo_move_state(), false);
    }
    wp_safe_redirect(admin_url());
    exit;
});
