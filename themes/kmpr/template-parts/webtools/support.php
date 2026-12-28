<?php
/**
 * «Buy me a coffee» card for the online tools (hub + sidebar of each tool). Same donation link and QR as the
 * Game Center support card (inc/arcade-monetize.php: am_support_url, QR), but copy written for tool users.
 * $args['compact'] = sidebar version. Renders nothing when support is off or has no link.
 *
 * @package KMPR
 */
if (!function_exists('kmpr_am_support_on') || !kmpr_am_support_on() || !function_exists('kmpr_am_support_url') || kmpr_am_support_url() === '') {
    return;
}
$compact = !empty($args['compact']);
$url     = kmpr_coffee_url('tools');
$qr      = function_exists('kmpr_am_support_qr_id') ? kmpr_am_support_qr_id() : 0;
$cup     = '<svg width="%1$d" height="%1$d" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3.5c0 1.5 1.2 1.5 1.2 3M12 3.5c0 1.5 1.2 1.5 1.2 3"/></svg>';
?>
<aside class="relative overflow-hidden rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-400/[0.12] via-slate-900 to-slate-900 <?= $compact ? 'p-5' : 'p-6 md:p-8'; ?>" aria-labelledby="wt-sup-<?= $compact ? 's' : 'h'; ?>">
    <div class="<?= $compact ? '' : 'flex flex-col gap-6 md:flex-row md:items-center md:justify-between'; ?>">
        <div class="min-w-0 <?= $compact ? '' : 'max-w-xl'; ?>">
            <div class="flex items-center gap-3">
                <span class="inline-grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 <?= $compact ? 'size-11' : 'size-14'; ?>"><?php printf($cup, $compact ? 22 : 28); // phpcs:ignore -- static SVG ?></span>
                <h2 id="wt-sup-<?= $compact ? 's' : 'h'; ?>" class="font-black leading-snug text-slate-100 <?= $compact ? 'text-base' : 'text-xl md:text-2xl'; ?>">به کارت آمد؟ مهمانم کن به یک قهوه</h2>
            </div>
            <p class="mt-3 text-sm leading-7 text-slate-300">این ابزارها رایگان و بدون تبلیغ‌اند و خودم می‌سازمشان. اگر کارت را راه انداخت، با یک قهوه در «کافه‌بده» حمایت کن تا ابزارهای تازه بسازم.</p>
        </div>
        <div class="flex shrink-0 items-center gap-4 <?= $compact ? 'mt-4' : ''; ?>">
            <a href="<?= esc_url($url); ?>" target="_blank" rel="noopener nofollow" class="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-secondary px-6 text-sm font-black text-slate-950 transition-colors hover:bg-amber-400 <?= $compact ? 'w-full' : ''; ?>"><?php printf($cup, 20); // phpcs:ignore -- static SVG ?>حمایت با یک قهوه</a>
            <?php if ($qr && !$compact) : ?>
                <figure class="hidden items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/60 p-2.5 md:flex">
                    <?= wp_get_attachment_image($qr, 'full', false, array('class' => 'size-20 rounded-lg bg-white p-1', 'width' => 80, 'height' => 80, 'loading' => 'lazy', 'decoding' => 'async', 'sizes' => '80px', 'alt' => 'کد QR صفحه حمایت در کافه‌بده')); ?>
                    <figcaption class="w-16 text-xs leading-5 text-slate-400">با دوربین گوشی اسکن کن</figcaption>
                </figure>
            <?php endif; ?>
        </div>
    </div>
</aside>
