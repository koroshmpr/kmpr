<?php
/**
 * «حرفی درباره خود گیم‌سنتر داری؟» — one line under every tab of the hub; each button opens the message dialog with its kind
 * chosen. Behaviour: openFeedback() in javascript/games/lib/feedback.js; stored as game_feedback with `_gfb_hub`. Switch gs_feedback_on.
 *
 * @package KMPR
 */
if (!kmpr_gfb_on()) {
    return;
}
$kinds = array(
    'love' => array('تعریف', 'i', 'از چه چیزی خوشت آمد؟'),
    'idea' => array('پیشنهاد', 'c', 'چه چیزی به گیم‌سنتر اضافه شود یا بهتر شود؟'),
    'crit' => array('انتقاد', 'm', 'از چه چیزی خوشت نیامد؟ راحت بگو.'),
    'bug'  => array('مشکل فنی', 'e', 'چه شد و کجا؟ مثلاً: لابی باز نشد'),
);
?>
<section class="kc-say" id="say" aria-labelledby="kc-say-t" data-hub-say>
    <div class="kc-say__t">
        <h2 id="kc-say-t">حرفی درباره خود گیم‌سنتر داری؟</h2>
        <p>تعریف، پیشنهاد یا انتقاد؛ همه را خودم می‌خوانم.</p>
    </div>
    <div class="kc-say__b">
        <?php foreach ($kinds as $k => $v) : ?><button type="button" data-say-kind="<?= esc_attr($k); ?>"><svg viewBox="0 0 10 10" aria-hidden="true"><use href="#kc-gapo-<?= esc_attr($v[1]); ?>"/></svg><span><?= esc_html($v[0]); ?></span></button><?php endforeach; ?>
    </div>
    <template data-say-kinds><fieldset class="fbx-kinds"><legend class="sr-only">نوع پیام</legend><?php foreach ($kinds as $k => $v) : ?><label><input type="radio" name="kind" value="<?= esc_attr($k); ?>" data-ph="<?= esc_attr($v[2]); ?>"<?= $k === 'idea' ? ' checked' : ''; ?>><span><?= esc_html($v[0]); ?></span></label><?php endforeach; ?></fieldset></template>
</section>
