<?php
/**
 * Game Center support: /games/support/ (goal + supporters, typed by the owner) and the «لذت بردی؟» dialog that
 * arcade-monetize.js opens on an end screen after a few finished rounds.
 * Supporter names: typed by the owner, plus those who gave their name on the public page of «کافی بده» (inc/arcade-supporters.php).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Plain options (not ACF): edited in the owner panel › درآمد. */
function kmpr_sup_opts()
{
    $o = get_option('kmpr_support_page', array());
    return array_merge(array(
        'page'   => 1,
        'modal'  => 1,
        'hop'    => 1, // «بیبو» on the way + the list of clicks (inc/arcade-coffee.php)
        'auto'   => 1, // names from «کافی بده» (inc/arcade-supporters.php)
        'every'  => 4,
        'title'  => '',
        'text'   => '',
        'target' => 0,
        'raised' => 0,
        'names'  => '',
    ), is_array($o) ? $o : array());
}

function kmpr_sup_page_on()
{
    return function_exists('kmpr_am_support_on') && kmpr_am_support_on() && !empty(kmpr_sup_opts()['page']);
}

function kmpr_sup_modal_on()
{
    return function_exists('kmpr_am_support_on') && kmpr_am_support_on() && !empty(kmpr_sup_opts()['modal']);
}

function kmpr_sup_page_url()
{
    return home_url('/games/support/');
}

function kmpr_is_support_page()
{
    return (bool) get_query_var('kmpr_support') && kmpr_sup_page_on();
}

/** «نام | پیام کوتاه» per line → list. */
function kmpr_sup_names()
{
    $out = array();
    foreach (preg_split('/\R/u', (string) kmpr_sup_opts()['names']) as $line) {
        $p = array_map('trim', explode('|', $line, 2));
        if ($p[0] !== '' && !preg_match('#^(https?://|www\.)#i', $p[0])) { // an address is no name
            $out[] = array('name' => $p[0], 'note' => $p[1] ?? '');
        }
    }
    $typed = array_column($out, 'name');
    foreach (kmpr_paid_names() as $n) {
        if (!in_array($n['name'], $typed, true)) {
            $out[] = $n;
        }
    }
    return $out;
}

/** Values from the owner panel → clean option. Returns an error text or ''. */
function kmpr_sup_save($p)
{
    $o = kmpr_sup_opts();
    foreach (array('page', 'modal', 'hop', 'auto') as $k) {
        if (array_key_exists($k, $p)) {
            $o[$k] = $p[$k] ? 1 : 0;
        }
    }
    if (array_key_exists('every', $p)) {
        $o['every'] = min(20, max(2, (int) kmpr_latin_digits((string) $p['every'])));
    }
    foreach (array('target', 'raised') as $k) {
        if (array_key_exists($k, $p)) {
            $v = (int) preg_replace('/\D/', '', kmpr_latin_digits((string) $p[$k]));
            if ($v > 100000000000) {
                return 'مبلغ نامعتبر است.';
            }
            $o[$k] = $v;
        }
    }
    if (array_key_exists('title', $p)) {
        $o['title'] = mb_substr(sanitize_text_field((string) $p['title']), 0, 80);
    }
    if (array_key_exists('text', $p)) {
        $o['text'] = mb_substr(sanitize_textarea_field((string) $p['text']), 0, 600);
    }
    if (array_key_exists('names', $p)) {
        $o['names'] = mb_substr(sanitize_textarea_field((string) $p['names']), 0, 6000);
    }
    update_option('kmpr_support_page', $o, false);
    do_action('kmpr_purge_cache');
    return '';
}

/* ---------- /games/support/ ---------- */
add_action('init', function () {
    add_rewrite_rule('^games/support/?$', 'index.php?kmpr_support=1', 'top');
    if (get_option('kmpr_sup_rewrite') !== '1') {
        flush_rewrite_rules(false);
        update_option('kmpr_sup_rewrite', '1', true);
    }
}, 20);
add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_support';
    return $vars;
});
add_action('template_redirect', function () {
    if (get_query_var('kmpr_support') && !kmpr_sup_page_on()) {
        wp_safe_redirect(get_post_type_archive_link('game'), 302);
        exit;
    }
}, 1);
add_filter('template_include', function ($template) {
    return kmpr_is_support_page() ? get_template_directory() . '/template-parts/games/support-page.php' : $template;
});
add_filter('wp_robots', function ($robots) {
    if (kmpr_is_support_page()) {
        $robots['noindex'] = true; // a page for players, not for search results
        $robots['follow']  = true;
        unset($robots['index']);
    }
    return $robots;
});
add_filter('body_class', function ($classes) {
    return kmpr_is_support_page() ? array_diff($classes, array('home', 'blog')) : $classes;
});

/* ---------- dialog (single game pages) ---------- */
add_action('wp_footer', function () {
    if (!is_singular('game') || !kmpr_sup_modal_on()) {
        return;
    }
    $ext    = ' target="_blank" rel="noopener nofollow" data-am-go="sup"';
    $banner = kmpr_am_support_banner_on();
    ?>
    <dialog class="am-modal sup-dlg" data-sup-modal data-am="sup" data-am-s="modal" aria-labelledby="sup-dlg-t" aria-describedby="sup-dlg-d">
        <div class="am-modal__card">
            <button type="button" class="am-modal__x" data-sup-no aria-label="بستن"><?= kmpr_am_icon('close', 20); // phpcs:ignore ?></button>
            <span class="sup-dlg__ic" aria-hidden="true"><?= kmpr_am_icon('coffee', 30); // phpcs:ignore ?></span>
            <h2 id="sup-dlg-t" class="am-modal__title" tabindex="-1">لذت بردی؟ از ما حمایت کن</h2>
            <p id="sup-dlg-d" class="am-modal__text">همه بازی‌ها رایگان و بدون تبلیغ مزاحم‌اند. با یک قهوه، بازی بعدی زودتر ساخته می‌شود.</p>
            <div class="am-sup__donate sup-dlg__go<?= $banner ? ' has-banner' : ''; ?>">
                <a class="kc-btn kc-btn--p am-sup__go" href="<?= esc_url(kmpr_coffee_url('modal')); ?>"<?= $ext; // phpcs:ignore ?>><?= kmpr_am_icon('coffee', 20); // phpcs:ignore ?><span>حمایت با یک قهوه</span></a>
                <?php if ($banner) : ?>
                    <a class="am-sup__banner" href="<?= esc_url(kmpr_coffee_url('modal')); ?>"<?= $ext; // phpcs:ignore ?>><img data-src="<?= esc_url(kmpr_am_opt('am_support_banner')); ?>" width="468" height="100" alt="<?= esc_attr(kmpr_am_opt('am_support_banner_alt')); ?>" decoding="async" referrerpolicy="no-referrer"></a>
                <?php endif; ?>
            </div>
            <div class="sup-dlg__more">
                <button type="button" class="kc-btn kc-btn--g" data-sup-no>نه ممنون، ادامه بازی</button>
                <?php if (kmpr_sup_page_on()) : ?><a href="<?= esc_url(kmpr_sup_page_url()); ?>">هدف و حامی‌ها</a><?php endif; ?>
            </div>
        </div>
    </dialog>
    <?php
}, 6);
