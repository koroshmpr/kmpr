<?php
/**
 * End of every Karcade page (replaces the site footer, see footer.php): the support band, then the control panel of the
 * cabinet — four push buttons — and one line of small print. No link columns (owner, 2026-12-27: «مثل اپ بازی»): the dock and
 * the ⋮ menu already lead to games, ranks, profile and the main site; genres are the chips of the hub.
 *
 * @package KMPR
 */
$games_url = get_post_type_archive_link('game') ?: home_url('/games/');
$ic        = fn($d) => '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
$buttons   = array_filter(array(
    array('y', $games_url . '?lucky=1', 'بازی شانسی', $ic('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="2.8"/>'), ' rel="nofollow"'),
    array('g', $games_url . '#lobby', 'لابی', $ic('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4.5 4.5 0 0 1 7.5-3.3"/>'), ''),
    kmpr_gsug_on() ? array('b', $games_url . '#suggest', 'پیشنهاد بازی', $ic('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.100 1.3 1.3 2.100h5c.2-.8.6-1.5 1.3-2.100A6 6 0 0 0 12 3Z"/>'), '') : null,
    array('r', KMPR_KARCADE_INSTAGRAM, 'اینستاگرام', kmpr_instagram_icon(26), ' target="_blank" rel="noopener"'),
));

if (kmpr_am_support_on() && !kmpr_is_support_page()) {
    kmpr_am_render_support_band();
}
?>
    <div class="gfoot">
        <nav class="gfoot__keys" aria-label="میان‌برهای گیم‌سنتر">
            <?php foreach ($buttons as $b) : ?><a class="gfoot__k is-<?= esc_attr($b[0]); ?>" href="<?= esc_url($b[1]); ?>"<?= $b[4]; // phpcs:ignore ?>><i><?= $b[3]; // phpcs:ignore ?></i><span><?= esc_html($b[2]); ?></span></a><?php endforeach; ?>
        </nav>
        <p class="gfoot__fine"><a href="<?= esc_url(home_url('/')); ?>">ساخته‌ی کوروش محمدپور</a><a href="<?= esc_url(get_privacy_policy_url() ?: home_url('/privacy-policy/')); ?>">حریم خصوصی</a></p>
    </div>
