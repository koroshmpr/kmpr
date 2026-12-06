<?php
/**
 * Shop — phone + messenger buttons (buy box, "how to buy" strip, archive empty state).
 * $args: 'channels' (call|telegram|bale|whatsapp → url; falls back to theme contacts), 'phone' (display number), 'class' (wrapper classes)
 */
$ch = (array) ($args['channels'] ?? array());
if (!$ch) {
    $s  = function_exists('kmpr_shop_settings') ? kmpr_shop_settings() : array();
    $ch = array(
        'call'     => $s['tel_href'] ?? '',
        'telegram' => kmpr_contact_url('telegram'),
        'bale'     => kmpr_contact_url('bale'),
        'whatsapp' => kmpr_contact_url('whatsapp'),
    );
    $args['phone'] = $args['phone'] ?? ($s['phone'] ?? '');
}
$ch = array_filter($ch);
if (!$ch) {
    return;
}
$phone = (string) ($args['phone'] ?? '');
$meta  = array(
    'call'     => array('label' => $phone ? kmpr_fa_num($phone) : 'تماس تلفنی', 'aria' => 'تماس تلفنی', 'cls' => 'text-emerald-300', 'icon' => '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>'),
    'telegram' => array('label' => 'تلگرام', 'aria' => 'گفت‌وگو در تلگرام', 'cls' => 'text-sky-300', 'icon' => '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'),
    'bale'     => array('label' => 'بله', 'aria' => 'گفت‌وگو در بله', 'cls' => 'text-teal-300', 'icon' => '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01"/>'),
    'whatsapp' => array('label' => 'واتس‌اپ', 'aria' => 'گفت‌وگو در واتس‌اپ', 'cls' => 'text-green-300', 'icon' => '<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9.5 8.5c0 3.3 2.7 6 6 6l1-1.6-2-1-1 .8a3.6 3.6 0 0 1-2.2-2.2l.8-1-1-2Z"/>'),
);
?>
<div class="<?= esc_attr($args['class'] ?? 'flex flex-wrap gap-2'); ?>">
    <?php foreach ($meta as $key => $m) :
        if (empty($ch[$key])) {
            continue;
        }
        $ext = $key !== 'call'; ?>
        <a href="<?= esc_url($ch[$key], $ext ? null : array('tel')); ?>"<?= $ext ? ' target="_blank" rel="noopener"' : ''; ?> aria-label="<?= esc_attr($m['aria']); ?>"
           class="inline-flex items-center justify-center gap-2 min-h-11 px-4 sm:px-5 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 hover:border-white/30 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors">
            <svg width="18" height="18" class="shrink-0 <?= esc_attr($m['cls']); ?>" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><?= $m['icon']; ?></svg>
            <?php if ($key === 'call') : ?><bdi dir="ltr"><?= esc_html($m['label']); ?></bdi><?php else : ?><?= esc_html($m['label']); ?><?php endif; ?>
        </a>
    <?php endforeach; ?>
</div>
