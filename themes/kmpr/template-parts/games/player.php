<?php
/**
 * Games — player shell (HUD, stage, overlay start screen). Hydrated by javascript/games/shell.js.
 *
 * @var array $args ['game' => kmpr_game_data()]
 */
$g = $args['game'] ?? null;
if (!$g) {
    return;
}
$is_match = in_array($g['engine'], array('xo', 'rps15', 'chess', 'color-race', 'air-hockey', 'penalty', 'foosball', 'mench', 'dice-poker', 'naqqash', 'hokm', 'takhte', 'pasur', 'panj-dast', 'khal-akhar', 'dor', 'golchin', 'rafigh', 'film-duel', 'style'), true);
?>
<div class="game-shell<?= $g['shot'] ? ' has-poster' : ''; ?>" data-game-shell data-game-id="<?= (int) $g['id']; ?>" data-engine="<?= esc_attr($g['engine']); ?>" data-url="<?= esc_url($g['url']); ?>" data-hub="<?= esc_url(get_post_type_archive_link('game')); ?>" data-title="<?= esc_attr($g['title']); ?>" data-shot="<?= esc_url($g['shot']); ?>"<?= function_exists('kmpr_gfb_on') && kmpr_gfb_on() ? ' data-fb="1"' : ''; ?><?= kmpr_gr_on() ? ' data-rate="1"' : ''; ?><?php if (!empty($g['next'])) : ?> data-next="<?= esc_attr(wp_json_encode($g['next'])); ?>"<?php endif; ?> style="--accent: <?= esc_attr($g['accent_hex']); ?>">
    <div class="game-shell__frame" data-frame>
        <div class="game-shell__hud">
            <div class="hud-pill hud-pill--score"><span>امتیاز</span><b data-hud="score">۰</b></div>
            <div class="hud-pill hud-pill--best"><span>رکورد تو</span><b data-hud="best">۰</b></div>
            <div class="hud-pill" data-hud-wrap="level" hidden><span data-hud="level-label">مرحله</span><b data-hud="level"></b></div>
            <div class="hud-pill hud-pill--lives" data-hud-wrap="lives" hidden><span>جان</span><b data-hud="lives"></b></div>
            <div class="hud-pill hud-pill--extra" data-hud-wrap="extra" hidden><span data-hud="extra-label"></span><b data-hud="extra"></b></div>
        </div>
        <div class="game-shell__viewport">
            <?php if ($g['how'] || !empty(kmpr_game_room_handlers()[$g['engine']]['react'])) : // «بیبو» in how-bibo.php, faces of lib/reactions.js ?><svg width="0" height="0" style="position:absolute" aria-hidden="true"><?php get_template_part('template-parts/games/gapo-symbols'); ?></svg><?php endif; ?>
            <div class="game-shell__stage" data-stage tabindex="-1" aria-label="<?= esc_attr('صفحه بازی ' . $g['title']); ?>"></div>
            <?php if ($g['shot']) : ?><img class="game-shell__poster" src="<?= esc_url(kmpr_game_shot_url($g['id'], 'blur')); ?>" width="128" height="80" alt="" decoding="async"><?php endif; ?>
            <div class="game-shell__overlay game-shell__overlay--start" data-overlay>
                <div class="game-screen gst<?= $g['shot'] ? '' : ' is-plain'; ?>">
                    <?php if ($g['shot']) : ?>
                        <div class="gst__pic" aria-hidden="true">
                            <img src="<?= esc_url($g['shot']); ?>" width="800" height="500" alt="" fetchpriority="high" decoding="async">
                            <span class="gst__ic"><?= kmpr_game_icon_svg($g['engine']); // phpcs:ignore ?></span>
                        </div>
                    <?php endif; ?>
                    <div class="gst__b">
                        <p class="gst__meta"><span><?= esc_html($g['genre'] ?: 'بازی'); ?></span><span><?= esc_html($g['diff_label']); ?></span><?php if ($is_match) : ?><span><?= in_array($g['engine'], array('hokm', 'pasur', 'air-hockey'), true) ? 'دو تا چهار نفره، با ربات یا آنلاین' : ($g['engine'] === 'khal-akhar' ? 'تکی، دو تا چهار نفره یا آنلاین' : ($g['engine'] === 'mench' ? 'دو تا چهار نفره، با ربات یا آنلاین' : ($g['engine'] === 'dor' ? '۴ تا ۸ نفر با یک گوشی' : (in_array($g['engine'], array('golchin', 'panj-dast'), true) ? 'تکی یا آنلاین' : ($g['engine'] === 'rafigh' ? 'دونفره، با یک گوشی یا آنلاین' : (!empty(kmpr_game_engines()[$g['engine']]['online']) ? 'تکی، دونفره یا آنلاین' : 'با ربات یا دونفره')))))); ?></span><?php endif; ?></p>
                        <p class="game-screen__title"><?= esc_html($g['title']); ?></p>
                        <?php if ($g['tagline']) : ?><p class="game-screen__text"><?= esc_html($g['tagline']); ?></p><?php endif; ?>
                        <div data-challenge></div>
                        <div class="game-screen__actions">
                            <button type="button" class="game-btn game-btn--primary game-btn--lg gst__go" data-act="play">
                                <svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z"/></svg>
                                <?= $is_match ? 'ورود به بازی' : 'شروع بازی'; ?>
                            </button>
                        </div>
                        <?php
                        $gstats = kmpr_games_stats()['games'][$g['id']] ?? null;
                        if ($gstats && $gstats['plays'] >= 50) : // small counts read as «nobody plays this» ?>
                            <p class="game-screen__stats"><span><?= esc_html(kmpr_game_num($gstats['plays'])); ?> دست بازی‌شده</span><span><?= esc_html(kmpr_game_num($gstats['players'])); ?> بازیکن</span><?php if (!empty($gstats['top'])) : ?><span>قهرمان: <?= esc_html($gstats['top']['nickname']); ?></span><?php endif; ?></p>
                        <?php endif; ?>
                        <?php $desk = array_slice($g['controls'] ?? array(), 0, 3); $mob = $g['mobile'][0] ?? ''; ?>
                        <?php if ($desk) : ?><dl class="gst__keys gs-only-mouse"><?php foreach ($desk as $k) : ?><div><dt><kbd dir="auto"><?= esc_html($k['key']); ?></kbd></dt><dd><?= esc_html($k['action']); ?></dd></div><?php endforeach; ?></dl><?php endif; ?>
                        <?php if ($mob) : ?><p class="game-screen__hint gs-only-touch"><?= esc_html($mob); ?></p><?php endif; ?>
                    </div>
                    <div data-kmpr-slot="game-intro"></div>
                    <noscript><p class="game-screen__status" data-tone="warn">برای بازی، جاوااسکریپت مرورگر را فعال کنید.</p></noscript>
                </div>
            </div>
            <div class="game-shell__toasts" data-toasts aria-live="polite"></div>
        </div>
        <?php // One bottom bar for phones and desktop (a slim side rail on landscape phones). It only shows while playing: before that the dock has the same jobs. ?>
        <div class="game-shell__bar" role="toolbar" aria-label="کنترل‌های بازی">
            <button type="button" class="gnav" data-act="exit" hidden aria-label="خروج از حالت بازی"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h9"/></svg></span><span class="gnav__t">خروج</span></button>
            <button type="button" class="gnav" data-act="pause" disabled hidden aria-label="توقف بازی"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></span><span class="gnav__t">توقف</span></button>
            <button type="button" class="gnav" data-act="mode" hidden aria-label="تغییر حالت بازی"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg></span><span class="gnav__t">حالت</span></button>
            <button type="button" class="gnav" data-act="restart" aria-label="شروع دوباره"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.700L3 8"/><path d="M3 3v5h5"/></svg></span><span class="gnav__t">از نو</span></button>
            <button type="button" class="gnav" data-gh-switch aria-haspopup="dialog" aria-label="انتخاب بازی دیگر"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg></span><span class="gnav__t">بازی‌ها</span></button>
            <button type="button" class="gnav" data-gh-how aria-label="راهنمای بازی"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.500 2.300c-.6.3-1 .9-1 1.600v.6M12 17h.01"/></svg></span><span class="gnav__t">راهنما</span></button>
            <button type="button" class="gnav" data-act="sound" aria-pressed="false" aria-label="روشن کردن صدا"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg></span><span class="gnav__t">صدا</span></button>
            <button type="button" class="gnav" data-act="fullscreen" aria-label="تمام صفحه"><span class="gnav__i" data-ic><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></span><span class="gnav__t">تمام صفحه</span></button>
        </div>
    </div>
</div>
