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
$is_match = in_array($g['engine'], array('xo', 'rps15', 'chess', 'color-race', 'air-hockey', 'penalty', 'foosball', 'mench', 'dice-poker', 'naqqash', 'hokm', 'takhte', 'dor', 'film-duel'), true);
?>
<div class="game-shell" data-game-shell data-game-id="<?= (int) $g['id']; ?>" data-engine="<?= esc_attr($g['engine']); ?>" data-url="<?= esc_url($g['url']); ?>" data-hub="<?= esc_url(get_post_type_archive_link('game')); ?>" data-title="<?= esc_attr($g['title']); ?>" data-shot="<?= esc_url($g['shot']); ?>"<?= function_exists('kmpr_gfb_on') && kmpr_gfb_on() ? ' data-fb="1"' : ''; ?><?php if (!empty($g['next'])) : ?> data-next="<?= esc_attr(wp_json_encode($g['next'])); ?>"<?php endif; ?> style="--accent: <?= esc_attr($g['accent_hex']); ?>">
    <div class="game-shell__frame" data-frame>
        <div class="game-shell__bar">
            <div class="game-shell__stats">
                <div class="hud-pill hud-pill--score"><span>امتیاز</span><b data-hud="score">۰</b></div>
                <div class="hud-pill hud-pill--best"><span>رکورد تو</span><b data-hud="best">۰</b></div>
                <div class="hud-pill" data-hud-wrap="level" hidden><span data-hud="level-label">مرحله</span><b data-hud="level"></b></div>
                <div class="hud-pill hud-pill--lives" data-hud-wrap="lives" hidden><span>جان</span><b data-hud="lives"></b></div>
                <div class="hud-pill hud-pill--extra" data-hud-wrap="extra" hidden><span data-hud="extra-label"></span><b data-hud="extra"></b></div>
            </div>
            <div class="game-shell__actions">
                <button type="button" class="game-icon-btn game-icon-btn--text" data-act="mode" hidden aria-label="تغییر حالت بازی">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
                    <span class="hidden md:inline">تغییر حالت</span>
                </button>
                <button type="button" class="game-icon-btn" data-act="pause" aria-label="توقف بازی" disabled hidden>
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
                </button>
                <button type="button" class="game-icon-btn" data-act="restart" aria-label="شروع دوباره">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
                </button>
                <button type="button" class="game-icon-btn" data-act="sound" aria-pressed="false" aria-label="روشن کردن صدا">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/></svg>
                </button>
                <button type="button" class="game-icon-btn game-icon-btn--exit" data-act="exit" hidden aria-label="خروج از حالت بازی">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
                    <span>خروج</span>
                </button>
                <button type="button" class="game-icon-btn" data-act="fullscreen" aria-label="تمام صفحه">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>
                </button>
            </div>
        </div>
        <div class="game-shell__viewport">
            <div class="game-shell__stage" data-stage tabindex="-1" aria-label="<?= esc_attr('صفحه بازی ' . $g['title']); ?>"></div>
            <?php if ($g['shot']) : ?><img class="game-shell__poster" src="<?= esc_url($g['shot']); ?>" width="800" height="500" alt="" fetchpriority="high" decoding="async"><?php endif; ?>
            <div class="game-shell__overlay game-shell__overlay--start" data-overlay>
                <div class="game-screen">
                    <p class="game-screen__kicker"><?= esc_html($g['genre'] ?: 'بازی'); ?> · <?= esc_html($g['diff_label']); ?></p>
                    <p class="game-screen__title"><?= esc_html($g['title']); ?></p>
                    <?php if ($g['tagline']) : ?>
                        <p class="game-screen__text"><?= esc_html($g['tagline']); ?></p>
                    <?php endif; ?>
                    <div data-challenge></div>
                    <div class="game-screen__actions">
                        <button type="button" class="game-btn game-btn--primary game-btn--lg" data-act="play">
                            <svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z"/></svg>
                            <?= $is_match ? 'ورود به بازی' : 'شروع بازی'; ?>
                        </button>
                    </div>
                    <?php
                    $gstats = kmpr_games_stats()['games'][$g['id']] ?? null;
                    if ($gstats && $gstats['plays'] >= 50) : // small counts read as «nobody plays this» ?>
                        <p class="game-screen__stats"><span><?= esc_html(kmpr_game_num($gstats['plays'])); ?> دست بازی‌شده</span><span><?= esc_html(kmpr_game_num($gstats['players'])); ?> بازیکن</span><?php if (!empty($gstats['top'])) : ?><span>قهرمان: <?= esc_html($gstats['top']['nickname']); ?></span><?php endif; ?></p>
                    <?php endif; ?>
                    <?php $desk = array_slice($g['controls'] ?? array(), 0, 3); $mob = $g['mobile'][0] ?? ''; ?>
                    <?php if ($desk) : ?><p class="game-screen__hint game-screen__keys gs-only-mouse"><?php foreach ($desk as $k) : ?><span><kbd dir="auto"><?= esc_html($k['key']); ?></kbd> <?= esc_html($k['action']); ?></span><?php endforeach; ?></p><?php endif; ?>
                    <?php if ($mob) : ?><p class="game-screen__hint gs-only-touch"><?= esc_html($mob); ?></p><?php endif; ?>
                    <?php if ($is_match) : ?><p class="game-screen__hint"><?= $g['engine'] === 'hokm' ? 'با یار هوشمند، مقابل دو ربات' : ($g['engine'] === 'dor' ? '۴ تا ۸ نفر با یک گوشی' : (!empty(kmpr_game_engines()[$g['engine']]['online']) ? 'با ربات، دو نفره یا آنلاین با دوستان' : 'با ربات یا دو نفره روی یک گوشی')); ?></p><?php endif; ?>
                    <div data-kmpr-slot="game-intro"></div>
                    <noscript><p class="game-screen__status" data-tone="warn">برای بازی، جاوااسکریپت مرورگر را فعال کنید.</p></noscript>
                </div>
            </div>
            <div class="game-shell__toasts" data-toasts aria-live="polite"></div>
        </div>
    </div>
</div>
