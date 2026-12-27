<?php
/**
 * Shown in place of the player while a game is switched off (inc/games-off.php).
 *
 * @var array $args ['game' => kmpr_game_data()]
 */
$g = $args['game'];
?>
<div class="gs-off" role="status">
    <?php if ($g['shot']) : ?><img class="gs-off__bg" src="<?= esc_url(kmpr_game_shot_url($g['id'], 'blur')); ?>" width="128" height="80" alt="" decoding="async"><?php endif; ?>
    <div class="gs-off__in">
        <span class="gs-off__ic" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4.500 4.500 0 0 1 5.600-1.500l-3 3 .3 2.100 2.100.3 3-3a4.500 4.500 0 0 1-6.100 5.500l-7.300 7.300a2.100 2.100 0 0 1-3-3l7.300-7.300a4.500 4.500 0 0 1 1.100-3.400Z" transform="translate(-1.300 0)"/></svg></span>
        <h2 class="gs-off__t">«<?= esc_html($g['title']); ?>» فعلاً بسته است</h2>
        <p class="gs-off__x">داریم رویش کار فنی انجام می‌دهیم. به‌زودی همین‌جا باز می‌شود و امتیازها و رکوردهای قبلی سر جایشان می‌مانند.</p>
        <a class="gs-off__go" href="<?= esc_url(get_post_type_archive_link('game')); ?>">دیدن بازی‌های دیگر</a>
    </div>
</div>
