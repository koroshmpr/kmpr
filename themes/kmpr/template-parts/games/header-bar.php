<?php
/**
 * Game Center app bar (2026-12-23: one quiet row).
 * Phones: back (or search on the hub) · Karcade logo in the middle · ⋮. Everything else lives in ⋮ or in the bottom bar.
 * Desktop: logo · section nav · search · player · ⋮.
 */
$games_url = get_post_type_archive_link('game') ?: home_url('/games/');
$on_hub    = is_post_type_archive('game');
$on_single = is_singular('game');
$gh_count  = kmpr_games_live_count();
?>
<header class="gh<?= $on_hub ? ' is-hub' : ''; ?><?= $on_single ? ' is-single' : ''; ?>" data-gh>
    <div class="container mx-auto px-3 sm:px-6">
        <div class="gh__row">
            <?php if ($on_hub) : ?>
                <button type="button" class="gh__icon gh__find" data-gh-switch aria-haspopup="dialog" aria-controls="gh-switcher" aria-label="جستجوی بازی">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                </button>
            <?php else : ?>
                <a href="<?= esc_url($games_url); ?>" class="gh__appback" data-gh-appback aria-label="بازگشت به گیم‌سنتر">
                    <svg width="20" height="20" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M3 10a.75.75 0 0 1 .75-.75h10.64l-4.16-3.96a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.16-3.96H3.75A.75.75 0 0 1 3 10Z" clip-rule="evenodd"/></svg>
                    <span>گیم‌سنتر</span><i class="kw-dot" data-wait-dot hidden></i>
                </a>
            <?php endif; ?>
            <a href="<?= esc_url($games_url); ?>" class="gh__brand"<?= $on_hub ? ' aria-current="page"' : ''; ?> aria-label="Karcade، خانه گیم‌سنتر">
                <?= kmpr_karcade_mark(34); // phpcs:ignore ?>
                <span class="gh__word" aria-hidden="true">arcade</span>
            </a>
            <nav class="gh__nav hidden lg:block" aria-label="ناوبری Karcade">
                <?php if ($on_hub) : ?><i class="gh__ink" data-gh-ink aria-hidden="true"></i><?php endif; ?>
                <ul class="flex items-center">
                    <li><a href="<?= esc_url($games_url); ?>#games" data-gh-tab="games"<?= $on_hub ? ' aria-current="page"' : ''; ?>>بازی‌ها</a></li>
                    <li><a href="<?= esc_url($games_url); ?>#lobby" data-gh-tab="lobby">لابی<b class="gh__nav-live" data-online-count hidden></b><b class="kw-n" data-wait-count hidden></b></a></li>
                    <li><a href="<?= esc_url(kmpr_ranks_url()); ?>" data-gh-tab="ranks"<?= kmpr_is_ranks_page() ? ' aria-current="page"' : ''; ?>>رتبه‌ها</a></li>
                </ul>
            </nav>
            <div class="gh__end">
                <button type="button" class="gh__icon gh__switch" data-gh-switch aria-haspopup="dialog" aria-controls="gh-switcher" aria-label="جستجو و تعویض بازی">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                    <span class="gh__switch-t">جستجو در <span data-games-n="<?= (int) $gh_count; ?>"><?= esc_html(kmpr_fa_num($gh_count)); ?></span> بازی</span>
                </button>
                <?php if (!is_user_logged_in()) { do_action('kmpr_account_button', 'games'); } // members reach their account from ⋮ ?>
                <a href="<?= esc_url(kmpr_me_url()); ?>" class="gh__player" data-gh-player<?= kmpr_is_me_page() ? ' aria-current="page"' : ''; ?> aria-label="پروفایل من">
                    <span class="gh__player-av" data-gh-avatar></span>
                    <span class="gh__name" data-gh-name>بازیکن مهمان</span>
                </a>
                <details class="gh__more" data-gh-more>
                    <summary class="gh__icon" aria-label="منوی بیشتر">
                        <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
                    </summary>
                    <div class="gh__menu" role="menu">
                        <?php if (current_user_can('manage_options')) : ?>
                            <a role="menuitem" href="<?= esc_url(home_url('/panel/')); ?>" data-external class="gh__menu-admin">
                                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
                                پنل مدیریت
                            </a>
                        <?php endif; ?>
                        <?php if ($on_single) : ?>
                            <button type="button" role="menuitem" data-gh-how>
                                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.600v.6M12 17h.01"/></svg>
                                راهنمای بازی
                            </button>
                        <?php endif; ?>
                        <?php $gh_send = $on_single && !kmpr_game_is_off(get_the_ID()) ? kmpr_game_data(get_the_ID()) : null; ?>
                        <button type="button" role="menuitem" data-send="<?= esc_attr($gh_send['engine'] ?? 'karcade'); ?>" data-send-from="menu" data-send-url="<?= esc_url($gh_send['url'] ?? $games_url); ?>" data-send-title="<?= esc_attr($gh_send['title'] ?? 'Karcade'); ?>" data-send-text="<?= esc_attr(kmpr_send_text($gh_send)); ?>">
                            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M21 3 3 10.500l7 3.500 3.500 7L21 3ZM10 14l4-4" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>
                            <?= $gh_send ? 'فرستادن بازی برای دوست' : 'فرستادن گیم‌سنتر برای دوست'; ?>
                        </button>
                        <button type="button" role="menuitem" data-gh-sound data-keep aria-pressed="false">
                            <span class="contents" data-ic><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg></span>
                            <span data-t>صدا: خاموش</span>
                        </button>
                        <?php if (function_exists('kmpr_acct_on') && kmpr_acct_on()) : ?>
                            <a role="menuitem" href="<?= esc_url(is_user_logged_in() ? kmpr_me_url('settings') : home_url('/account/')); ?>" data-acct-open class="gh__menu-acct">
                                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
                                <?= is_user_logged_in() ? 'حساب و تنظیمات' : 'ورود / ساخت حساب'; ?>
                            </a>
                        <?php endif; ?>
                        <a role="menuitem" href="<?= esc_url(kmpr_ranks_url()); ?>">
                            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>
                            جدول برترین‌ها
                        </a>
                        <?php $gh_fb = $on_single ? (kmpr_gfb_on() ? array('#feedback', 'انتقاد و پیشنهاد') : null) : (kmpr_gsug_on() ? array(($on_hub || is_tax('game_category') ? '' : $games_url) . '#suggest', 'پیشنهاد بازی تازه') : null); ?>
                        <?php if ($gh_fb) : ?>
                            <a role="menuitem" href="<?= esc_url($gh_fb[0]); ?>">
                                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4Z"/><path d="M8.5 10.5h7"/></svg>
                                <?= esc_html($gh_fb[1]); ?>
                            </a>
                        <?php endif; ?>
                        <a role="menuitem" href="<?= esc_url(KMPR_KARCADE_INSTAGRAM); ?>" target="_blank" rel="noopener" data-external>
                            <?= kmpr_instagram_icon(18); // phpcs:ignore ?>
                            اینستاگرام Karcade
                        </a>
                        <button type="button" role="menuitem" data-gh-install-menu hidden>
                            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>
                            نصب اپ Karcade
                        </button>
                        <button type="button" role="menuitem" class="gh__reload" data-gh-reload>
                            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.640-6.360"/><path d="M21 3v6h-6"/></svg>
                            بارگذاری دوباره صفحه
                        </button>
                        <a role="menuitem" href="<?= esc_url(home_url('/')); ?>" data-external>
                            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>
                            سایت اصلی کوروش
                        </a>
                    </div>
                </details>
            </div>
        </div>
    </div>
</header>

<?php
$gh_games   = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => -1, 'orderby' => array('menu_order' => 'ASC', 'date' => 'DESC'), 'no_found_rows' => true));
$gh_current = is_singular('game') ? get_the_ID() : 0;
$gh_terms   = $gh_games ? get_terms(array('taxonomy' => 'game_category', 'hide_empty' => true, 'orderby' => 'count', 'order' => 'DESC')) : array();
if ($gh_games) : ?>
<dialog id="gh-switcher" class="gsw" aria-labelledby="gsw-title">
    <div class="gsw__panel">
        <span class="gsw__handle" data-gsw-drag aria-hidden="true"></span>
        <div class="gsw__head" data-gsw-drag>
            <p id="gsw-title" class="gsw__title" tabindex="-1" autofocus>بازی‌ها</p>
            <?php if (!$on_hub) : ?><a href="<?= esc_url($games_url); ?>" class="gsw__all">صفحه گیم‌سنتر</a><?php endif; ?>
            <button type="button" class="gh__icon" data-gsw-close aria-label="بستن">
                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
        </div>
        <label class="gsw__search">
            <svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="search" data-gsw-q data-games-n="<?= (int) $gh_count; ?>" placeholder="اسم بازی، بین <?= esc_attr(kmpr_fa_num($gh_count)); ?> بازی" aria-label="جستجوی بازی" autocomplete="off" enterkeyhint="search">
            <button type="button" class="gsw__clear" data-gsw-clear aria-label="پاک کردن جستجو" hidden><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        </label>
        <?php if ($gh_terms && !is_wp_error($gh_terms)) : ?>
            <div class="gsw__cats" role="group" aria-label="دسته بازی‌ها">
                <button type="button" data-gsw-cat="" aria-pressed="true">همه</button>
                <?php foreach ($gh_terms as $gt) : ?><button type="button" data-gsw-cat="<?= (int) $gt->term_id; ?>" aria-pressed="false"><?= esc_html($gt->name); ?></button><?php endforeach; ?>
            </div>
        <?php endif; ?>
        <ul class="gsw__grid" role="list">
            <?php foreach ($gh_games as $g) :
                $terms = get_the_terms($g, 'game_category');
                $genre = ($terms && !is_wp_error($terms)) ? $terms[0]->name : '';
                $thumb = kmpr_game_shot_url($g->ID, 'poster') ?: get_the_post_thumbnail_url($g, 'medium_large');
                $is_cur = (int) $g->ID === (int) $gh_current; ?>
                <li data-cats="<?= esc_attr($terms && !is_wp_error($terms) ? ' ' . implode(' ', wp_list_pluck($terms, 'term_id')) . ' ' : ''); ?>" data-engine="<?= esc_attr((string) get_post_meta($g->ID, 'game_engine', true)); ?>" data-gsw-item="<?= esc_attr(mb_strtolower(get_the_title($g) . ' ' . $genre . ' ' . $g->post_name . ' ' . kmpr_game_aliases($g->post_name))); ?>">
                    <a href="<?= esc_url(get_permalink($g)); ?>" class="gsw__card<?= $is_cur ? ' is-current' : ''; ?>"<?= $is_cur ? ' aria-current="page"' : ''; ?>>
                        <span class="gsw__art"><?php if ($thumb) : ?><img src="<?= esc_url($thumb); ?>"<?= kmpr_game_srcset($thumb, '(max-width: 639px) 30vw, 135px'); // phpcs:ignore ?> alt="" width="800" height="500" loading="lazy" decoding="async"><?php else : echo kmpr_game_art_html(kmpr_game_data($g->ID, 'medium_large')); // phpcs:ignore -- same generated art as the hub cards
                        endif; ?></span>
                        <?php if ($is_cur) : ?><span class="gsw__now">همین بازی</span><?php endif; ?>
                        <span class="sr-only"><?= esc_html(get_the_title($g)); // the poster shows the name ?></span>
                    </a>
                </li>
            <?php endforeach; ?>
        </ul>
        <p class="gsw__empty" data-gsw-empty hidden>بازی‌ای با این نام پیدا نشد.</p>
    </div>
</dialog>
<script>
(() => {
    const d = document.getElementById('gh-switcher');
    if (!d || typeof d.showModal !== 'function') return;
    const panel = d.querySelector('.gsw__panel');
    const q = d.querySelector('[data-gsw-q]'), empty = d.querySelector('[data-gsw-empty]'), items = [...d.querySelectorAll('[data-gsw-item]')];
    const cats = [...d.querySelectorAll('[data-gsw-cat]')];
    let cat = '';
    const norm = (t) => t.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإ]/g, 'ا').replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[\u200c\s]+/g, '');
    items.forEach((li) => { li.dataset.gswItem = norm(li.dataset.gswItem); });
    const clear = d.querySelector('[data-gsw-clear]');
    // Empty search box: «بازی‌های من» first (lib/fav.js), then the usual order.
    const grid = d.querySelector('.gsw__grid');
    let sorted = '';
    const mineFirst = (on) => {
        let fav = {};
        try { fav = (on && JSON.parse(localStorage.getItem('kmpr_fav') || '{}')) || {}; } catch (e) { /* private mode */ }
        const at = (li) => (fav[li.dataset.engine] % 2 === 1 ? fav[li.dataset.engine] : 0);
        const mine = items.filter(at).sort((a, b) => at(b) - at(a)), key = mine.map((li) => li.dataset.engine).join();
        if (key === sorted) return;
        sorted = key;
        items.forEach((li) => li.classList.toggle('is-fav', mine.includes(li)));
        grid.append(...mine, ...items.filter((li) => !mine.includes(li)));
    };
    const filter = () => { const t = norm(q.value); mineFirst(!t); clear.hidden = !q.value; let n = 0; items.forEach((li) => { const ok = (!t || li.dataset.gswItem.includes(t)) && (!cat || li.dataset.cats.includes(` ${cat} `)); li.hidden = !ok; n += ok; }); empty.hidden = n > 0; };
    const setCat = (c) => { cat = c; cats.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gswCat === c))); filter(); };
    cats.forEach((b) => b.addEventListener('click', () => { setCat(b.dataset.gswCat); d.querySelector('.gsw__grid').scrollTop = 0; }));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const close = () => {
        if (!d.open || d.classList.contains('is-closing')) return;
        if (reduce) { d.close(); return; }
        d.classList.add('is-closing');
        setTimeout(() => { d.classList.remove('is-closing'); d.style.removeProperty('--drag'); d.close(); }, 240);
    };
    clear.addEventListener('click', () => { q.value = ''; filter(); q.focus(); });
    // Phones: the sheet stands on the bottom navigation that opened it; the navigation stays in sight and in use.
    let nav = null;
    const dockTo = () => {
        nav = [...document.querySelectorAll('.game-focus .game-shell__bar, [data-gdock]')].find((n) => n.offsetWidth > n.offsetHeight && n.offsetParent !== undefined && n.getClientRects().length) || null;
        if (!matchMedia('(max-width: 639.98px)').matches || document.documentElement.classList.contains('game-rotate')) nav = null;
        nav && nav.classList.remove('is-away');
        d.style.setProperty('--nav', nav ? Math.round(innerHeight - (nav.matches('[data-gdock]') ? innerHeight - parseFloat(getComputedStyle(nav).bottom) - nav.offsetHeight - 8 : nav.getBoundingClientRect().top)) + 'px' : '0px');
        expand(true);
    };
    const expand = (on) => document.querySelectorAll('[data-gh-switch]').forEach((b) => b.setAttribute('aria-expanded', String(on)));
    d.addEventListener('close', () => expand(false));
    // Delegated: the dock and the game's bottom bar come later in the page.
    document.addEventListener('click', (e) => {
        if (d.open || !e.target.closest('[data-gh-switch]')) return;
        q.value = ''; setCat(''); dockTo(); d.showModal();
        d.querySelector('.gsw__grid').scrollTop = 0;
    });
    d.querySelector('[data-gsw-close]').addEventListener('click', close);
    d.addEventListener('click', (e) => {
        if (e.target !== d) return;
        close();
        const at = nav && [...nav.querySelectorAll('a, button')].find((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
        if (at && !at.matches('[data-gh-switch]')) setTimeout(() => at.click(), reduce ? 0 : 250);
    });
    // Esc always closes the switcher (the search field and the game shell would otherwise swallow it).
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }, true);
    // Bottom sheet (phones): drag the handle/header down to dismiss.
    let y0 = null, dy = 0;
    d.querySelectorAll('[data-gsw-drag]').forEach((h) => {
        h.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; dy = 0; d.classList.add('is-dragging'); }, { passive: true });
        h.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); d.style.setProperty('--drag', dy + 'px'); }, { passive: true });
        h.addEventListener('touchend', () => { d.classList.remove('is-dragging'); if (dy > 90) close(); else d.style.removeProperty('--drag'); y0 = null; });
    });
    q.addEventListener('input', filter);
})();
</script>
<?php endif; ?>
