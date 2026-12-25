<?php
/**
 * «رتبه‌ها» — /games/ranks/ and /games/ranks/{game}/ (inc/games-ranks.php). The boards are printed here; the pictures and
 * the visitor's own place come from javascript/games/ranks.js.
 *
 * @package KMPR
 */

get_header();

$all    = kmpr_me_games();
$open   = kmpr_ranks_game();
$period = kmpr_ranks_period();
$ranked = kmpr_games_server_scores();
$boards = $ranked && $all ? kmpr_me_boards(array_keys($all)) : array();
$slug   = fn($id) => (string) get_post_field('post_name', $id);
$ic     = fn($name, $s = 20) => '<svg width="' . (int) $s . '" height="' . (int) $s . '" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-' . esc_attr($name) . '"/></svg>';
$pic    = fn($d) => '<img src="' . esc_url($d['shot'] ?: ($d['poster'] ?: ($d['cover']['url'] ?? ''))) . '" width="800" height="500" alt="" loading="lazy" decoding="async">';
$face   = fn($p, $s) => '<span class="rk-av" style="--s:' . (int) $s . 'px" data-av="' . esc_attr($p['avatar']['style'] . ':' . $p['avatar']['hue']) . '" data-p="' . esc_attr($p['player']) . '" aria-hidden="true"></span>';
// the script: how much room the visitor's own place will need, before the first paint (profile.css)
$wait   = '<p class="me-wait" role="status"><i></i><i></i><i></i><span class="sr-only">در حال بارگذاری</span></p><script>try{document.currentScript.parentElement.classList.toggle("is-known",Object.keys(JSON.parse(localStorage.kmpr_arcade_v1||"{}").games||{}).length>0)}catch(e){}</script>';
$data   = array(); // of every game
foreach ($all as $id => $e) {
    $data[$id] = kmpr_game_data($id, 'medium_large');
}
$first = array_keys($boards); // games with a champion, the busiest board first
usort($first, fn($a, $b) => array($boards[$b]['n'], $a) <=> array($boards[$a]['n'], $b));
$first = array_values(array_filter($first, fn($id) => isset($data[$id])));
$empty = array_values(array_diff(array_keys($all), $first));
$d     = $open ? $data[$open] : null;
?>
<div class="kc me rk" data-ranks data-game="<?= (int) $open; ?>" data-period="<?= esc_attr($period); ?>" data-mine="<?= esc_url(kmpr_me_url('ranks')); ?>">
    <?php get_template_part('template-parts/games/me-icons'); ?>
    <div class="kc-wrap me__in">
        <div class="me__grid">
            <nav class="rk-side" aria-label="انتخاب بازی" data-rk-pick>
                <button type="button" class="rk-side__b" aria-expanded="false" aria-controls="rk-games" data-rk-open><?= $ic('cup', 22); // phpcs:ignore ?><span><?= $d ? esc_html($d['title']) : 'همهٔ بازی‌ها'; ?></span><em>عوض کن</em><?= $ic('down', 20); // phpcs:ignore ?></button>
                <div class="rk-side__box" id="rk-games">
                    <input type="search" placeholder="اسم بازی" aria-label="جستجوی بازی" autocomplete="off" enterkeyhint="search" data-rk-q>
                    <ul>
                        <li data-keep><a href="<?= esc_url(kmpr_ranks_url()); ?>"<?= $open ? '' : ' aria-current="page"'; ?>><?= $ic('cup', 20); // phpcs:ignore ?><span>همهٔ بازی‌ها</span></a></li>
                        <?php foreach ($data as $id => $g) : ?>
                            <li data-q="<?= esc_attr($g['title'] . ' · ' . kmpr_game_aliases($slug($id))); ?>"><a href="<?= esc_url(kmpr_ranks_url($slug($id))); ?>"<?= $id === $open ? ' aria-current="page"' : ''; ?>><?= $pic($g); // phpcs:ignore ?><span><?= esc_html($g['title']); ?></span></a></li>
                        <?php endforeach; ?>
                    </ul>
                    <p class="rk-side__no" data-rk-none hidden>چنین بازی‌ای نداریم.</p>
                </div>
            </nav>

            <div class="me__body">
                <?php if (!$ranked) : ?>
                    <h1 class="rk-h1">رتبه‌ها</h1>
                    <div class="me-card"><p class="rk-note">جدول‌ها فعلاً خاموش‌اند؛ رکوردهایت روی همین مرورگر می‌مانند.</p></div>

                <?php elseif ($open) :
                    $board = kmpr_ranks_board($open, $period); ?>
                    <header class="rk-game">
                        <?= $pic($d); // phpcs:ignore ?>
                        <div>
                            <h1><?= esc_html($d['title']); ?></h1>
                            <p><?= $board['n'] ? esc_html(kmpr_fa_num($board['n'])) . ($period === 'week' ? ' نفر در این هفته رکورد زده‌اند' : ' نفر روی این جدول‌اند') : ($period === 'week' ? 'این هفته کسی رکورد نزده' : 'هنوز کسی روی این جدول نیست'); ?></p>
                        </div>
                        <a class="kc-btn kc-btn--p" href="<?= esc_url($d['url']); ?>"><?= $ic('play', 18); // phpcs:ignore ?>بازی کن</a>
                    </header>
                    <?php if (!empty($boards[$open])) : ?>
                        <nav class="me-seg rk-seg" aria-label="بازهٔ زمانی">
                            <a href="<?= esc_url(kmpr_ranks_url($slug($open))); ?>"<?= $period === 'all' ? ' aria-current="true"' : ''; ?>>همهٔ زمان‌ها</a>
                            <a href="<?= esc_url(kmpr_ranks_url($slug($open), 'week')); ?>"<?= $period === 'week' ? ' aria-current="true"' : ''; ?>>این هفته</a>
                        </nav>
                    <?php endif; ?>
                    <?php if ($board['rows']) : ?>
                        <div class="me-card rk-mine" data-rk-me aria-live="polite"><?= $wait; // phpcs:ignore ?></div>
                        <div class="me-card">
                            <ol class="me-ladder rk-board" data-rk-board>
                                <?php foreach ($board['rows'] as $i => $r) : ?>
                                    <li data-p="<?= esc_attr($r['player']); ?>"<?= $i < 3 ? ' class="is-top"' : ''; ?>><i><?= esc_html(kmpr_fa_num($i + 1)); ?></i><?= $face($r, 36); // phpcs:ignore ?><b><?= esc_html($r['nick']); ?><?= kmpr_game_badges_html($r['badges']); // phpcs:ignore -- escaped inside ?></b><span><?= esc_html(kmpr_game_num($r['score'])); ?></span></li>
                                <?php endforeach; ?>
                            </ol>
                        </div>
                    <?php else : ?>
                        <div class="me-card me-empty">
                            <svg class="me-bibo" width="84" height="84" viewBox="0 0 10 10" aria-hidden="true"><use href="#kc-gapo-i"/></svg>
                            <div><h2><?= $period === 'week' ? 'این هفته هنوز خالی است' : 'صندلی اول خالی است'; ?></h2><p><?= $period === 'week' ? 'هر کس در این هفت روز رکورد تازه بزند، نامش اینجا می‌آید.' : 'اولین امتیازی که ثبت شود، می‌شود نفر اول این جدول.'; ?></p></div>
                        </div>
                    <?php endif; ?>

                <?php else :
                    $top = kmpr_game_top_players();
                    $lv  = fn($p) => 'سطح ' . kmpr_fa_num($p['level']) . '، ' . kmpr_game_num($p['xp']) . ' XP'; ?>
                    <h1 class="rk-h1">رتبه‌ها</h1>
                    <?php if ($top) : ?>
                        <div class="me-card rk-mine" data-rk-me aria-live="polite"><?= $wait; // phpcs:ignore ?></div>
                        <h2 class="me-sub">برترین بازیکن‌ها</h2>
                        <div class="me-card" data-rk-board>
                            <ol class="me-pod">
                                <?php foreach (array_slice($top, 0, 3) as $i => $p) : ?>
                                    <li class="is-<?= (int) $i + 1; ?>" data-p="<?= esc_attr($p['player']); ?>"><?= $i ? '' : $ic('crown', 26); // phpcs:ignore ?><?= $face($p, $i ? 56 : 72); // phpcs:ignore ?><b><?= esc_html($p['nickname']); ?></b><?= kmpr_game_badges_html($p['badges']); // phpcs:ignore ?><small><?= esc_html($lv($p)); ?></small><i><?= esc_html(kmpr_fa_num($i + 1)); ?></i></li>
                                <?php endforeach; ?>
                            </ol>
                            <?php if (count($top) > 3) : ?>
                                <ol class="me-ladder" start="4">
                                    <?php foreach (array_slice($top, 3) as $i => $p) : ?>
                                        <li data-p="<?= esc_attr($p['player']); ?>"><i><?= esc_html(kmpr_fa_num($i + 4)); ?></i><?= $face($p, 36); // phpcs:ignore ?><b><?= esc_html($p['nickname']); ?><?= kmpr_game_badges_html($p['badges']); // phpcs:ignore ?></b><span><em>سطح <?= esc_html(kmpr_fa_num($p['level'])); ?>، </em><?= esc_html(kmpr_game_num($p['xp'])); ?> XP</span></li>
                                    <?php endforeach; ?>
                                </ol>
                            <?php endif; ?>
                        </div>
                    <?php endif; ?>
                    <?php if ($first) : ?>
                        <h2 class="me-sub">قهرمان هر بازی</h2>
                        <ul class="me-card me-hold" data-rk-hold>
                            <?php foreach ($first as $i => $id) :
                                $p = $boards[$id]['top'][0]; ?>
                                <li data-id="<?= (int) $id; ?>" data-p="<?= esc_attr($p['player']); ?>"<?= $i > 11 ? ' data-more' : ''; ?>><a href="<?= esc_url(kmpr_ranks_url($slug($id))); ?>"><?= $pic($data[$id]); // phpcs:ignore ?><span><b><?= esc_html($data[$id]['title']); ?></b><small><?= $face($p, 22); // phpcs:ignore ?><em><?= esc_html($p['nick']); ?></em></small></span><span><?= esc_html(kmpr_game_num($p['score'])); ?><small data-rk-my></small></span></a></li>
                            <?php endforeach; ?>
                        </ul>
                        <?php if (count($first) > 12) : ?><button type="button" class="me-all-btn" data-rk-more hidden>بقیهٔ بازی‌ها<?= $ic('down', 18); // phpcs:ignore ?></button><?php endif; ?>
                    <?php endif; ?>
                    <?php if ($empty) : ?>
                        <h2 class="me-sub">هنوز بی‌قهرمان</h2>
                        <p class="rk-note">در این بازی‌ها هنوز رکوردی ثبت نشده؛ اولین امتیاز، قهرمان می‌شود.</p>
                        <ul class="rk-free"><?php foreach ($empty as $id) : ?><li><a href="<?= esc_url($data[$id]['url']); ?>"><?= esc_html($data[$id]['title']); ?></a></li><?php endforeach; ?></ul>
                    <?php endif; ?>
                <?php endif; ?>
            </div>
        </div>
    </div>
</div>
<?php
get_footer();
