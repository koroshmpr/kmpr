<?php
/**
 * The rules of a game, told by «بیبو»: every step is something he says, he stands beside the one he is at
 * (javascript/games/lib/how-bibo.js). Without scripts it is a plain list. His drawings come with player.php.
 *
 * @var array $args ['steps' => string[], 'plain' => bool (without him)]
 */
$steps = array_values(array_filter((array) ($args['steps'] ?? array())));
if (!$steps) {
    return;
}
$plain = !empty($args['plain']);
?>
<ol class="hb<?= $plain ? ' hb--plain"' : '" data-how-bibo'; ?>>
    <?php if (!$plain) : ?><li class="hb__me" role="presentation" aria-hidden="true"><?php foreach (array('c', 'a', 'b') as $f) : ?><svg class="is-<?= $f; // phpcs:ignore ?>" viewBox="0 0 10 10"><use href="#kc-gapo-<?= $f; // phpcs:ignore ?>"/></svg><?php endforeach; ?></li><?php endif; ?>
    <?php foreach ($steps as $i => $step) : ?><li data-hb-step><b><?= esc_html(kmpr_fa_num($i + 1)); ?></b><span><?= esc_html($step); ?></span></li><?php endforeach; ?>
</ol>
