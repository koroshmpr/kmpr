<?php
/**
 * The picture of a page when its link is shared (Open Graph / Twitter), for whichever SEO plugin prints the tags.
 * Drawn 1200×630 files: public/images/og/ (tools/share-images/make.mjs). A new game shares its poster until its file is drawn.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** A picture of the theme → array(url, width, height, type, alt), null when the file is missing. */
function kmpr_share_file($file, $alt, $w = 1200, $h = 630)
{
    $path = get_template_directory() . '/public/images/' . $file;
    if (!file_exists($path)) {
        return null;
    }
    return array(
        'url'    => get_template_directory_uri() . '/public/images/' . $file . '?v=' . filemtime($path),
        'width'  => $w,
        'height' => $h,
        'type'   => 'image/' . (substr($file, -4) === '.jpg' ? 'jpeg' : pathinfo($file, PATHINFO_EXTENSION)),
        'alt'    => $alt,
    );
}

/** One game: its drawn file, else its poster or screenshot, else the picture of the game center. */
function kmpr_share_game($id)
{
    $title  = 'بازی ' . wp_strip_all_tags(get_the_title($id));
    $engine = sanitize_file_name((string) kmpr_game_meta($id, 'game_engine', 'jota'));
    $slug   = sanitize_file_name((string) get_post_field('post_name', $id));
    return kmpr_share_file('og/games/' . $engine . '.jpg', $title)
        ?? kmpr_share_file('arcade/posters/' . $slug . '.webp', $title, 800, 500)
        ?? kmpr_share_file('arcade/shots/' . $slug . '.webp', $title, 800, 500)
        ?? kmpr_share_attachment((int) get_post_thumbnail_id($id), $title)
        ?? kmpr_share_file('og/games.jpg', $title);
}

/** An uploaded picture, only when it suits a share card: landscape and at least 600 wide (full-page screenshots do not). */
function kmpr_share_attachment($id, $alt = '')
{
    $m = $id ? wp_get_attachment_metadata($id) : null;
    $w = (int) ($m['width'] ?? 0);
    $h = (int) ($m['height'] ?? 0);
    if ($w < 600 || $h < 1 || $w < $h * 1.2 || preg_match('~/(webco|kmpr\.com_)[^/]*$~i', '/' . ($m['file'] ?? ''))) {
        return null;
    }
    // The smallest size that still fills 1200 px; the original when nothing smaller does.
    $size = 'full';
    $best = $w;
    foreach ((array) ($m['sizes'] ?? array()) as $name => $s) {
        $sw = (int) ($s['width'] ?? 0);
        if ($sw >= 1200 && $sw < $best && abs($sw / max(1, (int) $s['height']) - $w / $h) < 0.02) {
            $best = $sw;
            $size = $name;
        }
    }
    $src = wp_get_attachment_image_src($id, $size);
    if (!$src || empty($src[0])) {
        return null;
    }
    $type = wp_check_filetype((string) strtok($src[0], '?'))['type'];
    return array(
        'url'    => $src[0],
        'width'  => (int) $src[1],
        'height' => (int) $src[2],
        'type'   => $type ?: (string) get_post_mime_type($id),
        'alt'    => trim((string) get_post_meta($id, '_wp_attachment_image_alt', true)) ?: $alt,
    );
}

/**
 * The picture of the page being shown, or null (home, 404, search, …): then the site's own og-default.png stays.
 *
 * @return array|null url, width, height, type, alt
 */
function kmpr_share_image()
{
    if (is_admin() || is_404() || is_search()) {
        return null;
    }
    // Pages without a post of their own come first: WordPress takes them for the blog.
    $is = function ($fn) {
        return function_exists($fn) && $fn();
    };
    if ($is('kmpr_is_ranks_page')) {
        $g = kmpr_ranks_game();
        return $g ? kmpr_share_game($g) : kmpr_share_file('og/ranks.jpg', 'رتبه‌ها و رکوردهای گیم‌سنتر Karcade');
    }
    foreach (array(
        'kmpr_is_me_page'      => array('me', 'پروفایل بازیکن در Karcade'),
        'kmpr_is_bibo_page'    => array('bibo', 'دنیای بیبو، شخصیت گیم‌سنتر Karcade'),
        'kmpr_is_support_page' => array('support', 'حمایت از گیم‌سنتر Karcade'),
        'kmpr_is_account_page' => array('account', 'حساب کاربری در kmpr.ir'),
    ) as $fn => $p) {
        if ($is($fn)) {
            return kmpr_share_file('og/' . $p[0] . '.jpg', $p[1]);
        }
    }
    if (is_front_page()) {
        return null;
    }

    // Kind of page → drawn picture of its section.
    $sections = array(
        'post'         => array('blog', 'آموزش طراحی سایت و سئو | کوروش محمدپور'),
        'portfolio'    => array('portfolio', 'نمونه‌کارهای کوروش محمدپور'),
        'services'     => array('services', 'خدمات طراحی سایت کوروش محمدپور'),
        'shop_product' => array('shop', 'سایت و پلاگین آماده از کوروش محمدپور'),
        'game'         => array('games', 'بازی‌های آنلاین Karcade'),
        'ui_component' => array('tailwind-components', 'کامپوننت‌های آماده Tailwind CSS'),
        'ai_prompt'    => array('ai-prompts', 'پرامپت‌های آماده هوش مصنوعی'),
        'web_tool'     => array('tools', 'ابزارهای آنلاین رایگان'),
    );
    $section = function ($type) use ($sections) {
        return isset($sections[$type]) ? kmpr_share_file('og/' . $sections[$type][0] . '.jpg', $sections[$type][1]) : null;
    };

    if (is_singular()) {
        $id   = (int) get_queried_object_id();
        $type = (string) get_post_type($id);
        if ($type === 'game') {
            return kmpr_share_game($id);
        }
        if ($type === 'page') {
            $pages = array('about-us' => array('about', 'درباره کوروش محمدپور'), 'contact-us' => array('contact', 'ارتباط با کوروش محمدپور'), 'resume' => array('resume', 'رزومه کوروش محمدپور'));
            $slug  = (string) get_post_field('post_name', $id);
            if (isset($pages[$slug])) {
                return kmpr_share_file('og/' . $pages[$slug][0] . '.jpg', $pages[$slug][1]);
            }
        }
        return kmpr_share_attachment((int) get_post_thumbnail_id($id), wp_strip_all_tags(get_the_title($id))) ?? $section($type);
    }
    if (is_category()) { // a course shares the cover of its main lesson
        $info = function_exists('kmpr_course_info') ? kmpr_course_info(get_queried_object()) : null;
        return ($info && $info['pillar'] ? kmpr_share_attachment((int) get_post_thumbnail_id($info['pillar']), (string) $info['title']) : null) ?? $section('post');
    }
    if (is_home() || is_tag() || is_author() || is_date()) {
        return $section('post');
    }
    if (is_tax() && ($term = get_queried_object()) instanceof WP_Term) {
        $tax = get_taxonomy($term->taxonomy);
        return $tax ? $section((string) ($tax->object_type[0] ?? '')) : null;
    }
    foreach (array_keys($sections) as $type) {
        if (is_post_type_archive($type)) {
            return $section($type);
        }
    }
    return null;
}
