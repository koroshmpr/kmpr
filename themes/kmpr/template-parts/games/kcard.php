<?php
/**
 * Karcade game card (hub rails + grids): real gameplay screenshot (16:10), title, genre · difficulty.
 * SVG only — no emoji.
 *
 * @var array $args ['id' => post id, 'tag' => '' | 'new' | 'plays', 'plays' => int, 'class' => <li> class, 'cats' => data-cats, 'lazy' => bool, 'sizes' => width of the picture,
 *                   'wall' => bool: poster only (title for screen readers, best score on the poster)]
 */
$g      = kmpr_game_data($args['id'], 'medium_large');
$online = !empty(kmpr_game_engines()[$g['engine']]['online']);
$tag    = $args['tag'] ?? '';
$pic    = $g['poster'] ?: ($g['cover']['url'] ?? '');
$lazy   = $args['lazy'] ?? true;
$wall   = !empty($args['wall']) && $pic;
?>
<li class="<?= esc_attr($args['class'] ?? 'kc-row__item'); ?>"<?= isset($args['cats']) ? ' data-cats="' . esc_attr($args['cats']) . '"' : ''; ?>>
    <a href="<?= esc_url($g['url']); ?>" class="kc-card<?= $wall ? ' kc-card--wall' : ''; ?>" style="--accent: <?= esc_attr($g['accent_hex']); ?>">
        <span class="kc-card__im">
            <?php if ($pic) : ?>
                <img src="<?= esc_url($pic); ?>"<?= kmpr_game_srcset($pic, $args['sizes'] ?? '(max-width: 639px) 46vw, 200px'); // phpcs:ignore ?> width="800" height="500" alt="" <?= $lazy ? 'loading="lazy"' : ''; ?> decoding="async">
            <?php else : ?>
                <span class="kc-card__art"><?= kmpr_game_icon_svg($g['engine']); // phpcs:ignore ?></span>
            <?php endif; ?>
            <?php if ($tag === 'new') : ?>
                <span class="kc-tag kc-tag--new">جدید</span>
            <?php elseif ($tag === 'plays' && !empty($args['plays'])) : ?>
                <span class="kc-tag"><?= esc_html(kmpr_game_num((int) $args['plays'])); ?> دست</span>
            <?php elseif ($online) : ?>
                <span class="kc-tag kc-tag--live"><i aria-hidden="true"></i>آنلاین</span>
            <?php endif; ?>
            <span class="kc-card__play" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24"><use href="#kc-i-play"/></svg></span>
        </span>
        <?php if ($wall) : ?>
            <span class="sr-only"><?= esc_html($g['title'] . '، ' . ($g['genre'] ?: 'بازی') . '، ' . $g['diff_label']); ?></span>
            <span class="kc-card__best" data-best-wrap hidden><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-cup"/></svg><span class="sr-only">رکورد تو: </span><span data-game-best="<?= esc_attr($g['engine']); ?>"></span></span>
        <?php else : ?>
        <span class="kc-card__t"><?= esc_html($g['title']); ?></span>
        <span class="kc-card__m"><?= esc_html(($g['genre'] ?: 'بازی') . '، ' . $g['diff_label']); ?><span class="kc-card__best" data-best-wrap hidden><svg width="12" height="12" viewBox="0 0 24 24"><use href="#kc-i-cup"/></svg><span data-game-best="<?= esc_attr($g['engine']); ?>"></span></span></span>
        <?php endif; ?>
    </a>
</li>
