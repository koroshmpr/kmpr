<?php
/**
 * Game Center bottom tab bar (hub: < lg, single game: every width): frosted-glass pill (same language as the site tab bar),
 * auto-hides while scrolling down, comes back on scroll up / near the end of the page.
 * Hub: games / lobby / ranks (/games/ranks/) / profile (/games/me/). Single game: pick a game / guide / sound / profile («بازی‌ها» opens
 * the games dialog). Hidden while a game is played (game-lock / game-focus): the shell has its own bottom bar.
 * The site's own tab bar is never rendered on game pages (header.php swaps the whole header).
 */
$games_url = get_post_type_archive_link('game') ?: home_url('/games/');
$on_hub    = is_post_type_archive('game') || is_tax('game_category'); // genre pages = «بازی‌ها» tab
$svg       = function ($d) {
    return '<svg width="22" height="22" class="gdock__ic shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
};
$tabs = array(
    'games'   => array('بازی‌ها', '<rect x="3.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2.2"/>'),
    'lobby'   => array('لابی', '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4.5 4.5 0 0 1 7.5-3.3"/>'),
    'ranks'   => array('رتبه‌ها', '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    'profile' => array('پروفایل', '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
);
$single = is_singular('game');
?>
<nav class="gdock<?= $single ? ' is-single' : ''; ?>" aria-label="ناوبری پایین گیم‌سنتر" data-gdock>
    <?php if (is_post_type_archive('game')) : ?><i class="gdock__ink" data-gdock-ink aria-hidden="true"></i><?php endif; ?>
    <?php if ($single) : ?>
        <button type="button" class="gdock__tab" data-gh-switch aria-haspopup="dialog"><?= $svg($tabs['games'][1]); // phpcs:ignore ?><span class="gdock__t">بازی‌ها</span></button>
        <button type="button" class="gdock__tab" data-gh-how><?= $svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.600v.6M12 17h.01"/>'); // phpcs:ignore ?><span class="gdock__t">راهنما</span></button>
        <button type="button" class="gdock__tab" data-gh-sound aria-pressed="false"><span class="contents" data-ic><?= $svg('<path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/>'); // phpcs:ignore ?></span><span class="gdock__t">صدا</span></button>
    <?php endif; ?>
    <?php foreach ($single ? array('profile' => $tabs['profile']) : $tabs as $k => $t) :
        $cur = ($on_hub && $k === 'games') || ($k === 'profile' && kmpr_is_me_page()) || ($k === 'ranks' && kmpr_is_ranks_page()); ?>
        <a href="<?= esc_url($k === 'profile' ? kmpr_me_url() : ($k === 'ranks' ? kmpr_ranks_url() : $games_url . '#' . $k)); ?>" class="gdock__tab" data-gh-tab="<?= esc_attr($k); ?>"<?= $cur ? ' aria-current="page"' : ''; ?>>
            <?php if ($k === 'profile') : ?><span class="gdock__av" data-gh-avatar><?= $svg($t[1]); // phpcs:ignore ?></span><?php else : echo $svg($t[1]); // phpcs:ignore
            endif; ?>
            <span class="gdock__t"><?= esc_html($t[0]); ?></span>
            <?php if ($k === 'lobby') : ?><b data-online-count hidden></b><b class="kw-n" data-wait-count hidden></b><?php endif; ?>
        </a>
    <?php endforeach; ?>
</nav>
<script>
(() => {
    // Auto-hide: down = hide, up / near the bottom / at the top = show. Transform only (no opacity: keeps the blur).
    const d = document.querySelector('[data-gdock]');
    if (!d) return;
    let last = window.scrollY, acc = 0, ticking = false;
    const set = (hide) => d.classList.toggle('is-away', hide);
    const run = () => {
        ticking = false;
        const y = window.scrollY, dy = y - last;
        last = y;
        const nearEnd = y + innerHeight > document.documentElement.scrollHeight - 140;
        if (y < 80 || nearEnd) { acc = 0; return set(false); }
        acc = (acc > 0) === (dy > 0) ? acc + dy : dy; // distance travelled in the current direction
        if (acc > 24) set(true);
        else if (acc < -12) set(false);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    d.addEventListener('focusin', () => set(false));
})();
</script>
