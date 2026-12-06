<?php
/**
 * Shop — product card (archive grid, related products, home teaser, services/portfolio strips).
 * $args: 'product' (array from kmpr_shop_product()), 'size' ('md'|'sm'), 'heading' ('h2'|'h3', default h3)
 * Whole card is clickable through the title link overlay; the quick-request link sits above it (no nested links).
 */
$p = $args['product'] ?? null;
if (!is_array($p) || empty($p['url'])) {
    return;
}
$sm      = ($args['size'] ?? 'md') === 'sm';
$tag     = $args['heading'] ?? 'h3';
$tag     = in_array($tag, array('h2', 'h3', 'h4'), true) ? $tag : 'h3';
$img_id  = (int) ($p['thumb_id'] ?? 0) ?: (int) ($p['gallery'][0]['id'] ?? 0);
$cat     = $p['cats'][0]['name'] ?? '';
$badges  = array_slice((array) ($p['badges'] ?? array()), 0, $sm ? 2 : 3);
$status  = $p['status'] ?? 'available';
$st_cls  = array(
    'available' => 'bg-emerald-400/15 text-emerald-200 border-emerald-400/30',
    'preorder'  => 'bg-sky-400/15 text-sky-200 border-sky-400/30',
    'soon'      => 'bg-amber-400/15 text-amber-200 border-amber-400/30',
);
$discount = (int) ($p['discount'] ?? 0);
$alt      = $img_id ? (trim((string) get_post_meta($img_id, '_wp_attachment_image_alt', true)) ?: 'تصویر محصول ' . $p['title']) : '';
?>
<article class="group relative flex flex-col h-full rounded-3xl bg-white/[0.025] border border-white/10 hover:border-secondary/40 overflow-hidden transition-colors duration-500">
    <div class="relative aspect-[16/10] overflow-hidden bg-slate-900">
        <?php if ($img_id) : ?>
            <?= wp_get_attachment_image($img_id, $sm ? 'medium_large' : 'large', false, array(
                'class'    => 'w-full h-full object-cover object-top transition-transform duration-[1.6s] ease-out group-hover:scale-105',
                'loading'  => 'lazy',
                'decoding' => 'async',
                'alt'      => $alt,
                'sizes'    => $sm ? '(min-width: 1024px) 22rem, 90vw' : '(min-width: 1280px) 26rem, (min-width: 768px) 45vw, 92vw',
            )); ?>
        <?php else : ?>
            <div class="w-full h-full hero-grid flex items-center justify-center text-secondary/70" aria-hidden="true">
                <?= function_exists('kmpr_shop_icon') ? kmpr_shop_icon('store', 44) : ''; ?>
            </div>
        <?php endif; ?>
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" aria-hidden="true"></div>
        <div class="absolute top-3 start-3 end-3 flex flex-wrap items-center gap-2">
            <?php if (!empty($p['status_label'])) : ?>
                <span class="px-2.5 py-1 rounded-full border backdrop-blur-md text-[11px] font-black whitespace-nowrap <?= esc_attr($st_cls[$status] ?? $st_cls['available']); ?>"><?= esc_html($p['status_label']); ?></span>
            <?php endif; ?>
            <?php if ($discount > 0) : ?>
                <span class="ms-auto px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-black whitespace-nowrap"><?= esc_html(kmpr_fa_num($discount)); ?>٪ تخفیف</span>
            <?php endif; ?>
        </div>
    </div>

    <div class="flex flex-col flex-1 <?= $sm ? 'p-5' : 'p-5 sm:p-6'; ?>">
        <?php if ($cat) : ?>
            <span class="text-xs font-black text-secondary mb-2"><?= esc_html($cat); ?></span>
        <?php endif; ?>
        <<?= $tag; ?> class="<?= $sm ? 'text-base' : 'text-lg sm:text-xl'; ?> font-black text-white leading-snug">
            <a href="<?= esc_url($p['url']); ?>" class="after:absolute after:inset-0 after:content-[''] after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-secondary group-hover:text-secondary transition-colors"><?= esc_html($p['title']); ?></a>
        </<?= $tag; ?>>
        <?php if (!empty($p['tagline'])) : ?>
            <p class="mt-2 text-sm text-slate-300 leading-relaxed <?= $sm ? 'line-clamp-2' : 'line-clamp-3'; ?>"><?= esc_html($p['tagline']); ?></p>
        <?php endif; ?>
        <?php if ($badges) : ?>
            <ul class="mt-4 flex flex-wrap gap-1.5">
                <?php foreach ($badges as $b) : ?>
                    <li class="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-bold text-slate-200"><?= esc_html($b); ?></li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>

        <div class="mt-auto pt-5">
            <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1 mb-4">
                <?php if (!empty($p['price_label'])) : ?>
                    <bdi class="<?= $sm ? 'text-base' : 'text-lg'; ?> font-black text-white"><?= esc_html($p['price_label']); ?></bdi>
                <?php endif; ?>
                <?php if (!empty($p['price_old']) && ($p['price_mode'] ?? '') !== 'quote' && function_exists('kmpr_shop_money')) : ?>
                    <del class="text-xs font-bold text-slate-400"><?= esc_html(kmpr_shop_money((int) $p['price_old'])); ?></del>
                <?php endif; ?>
            </div>
            <div class="flex items-center gap-2">
                <span class="flex-1 inline-flex items-center justify-center gap-1.5 min-h-11 px-5 py-2.5 rounded-full bg-white/[0.05] border border-white/10 group-hover:border-secondary/50 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors" aria-hidden="true">
                    مشاهده جزئیات
                    <svg width="16" height="16" class="shrink-0 group-hover:-translate-x-1 transition-transform" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>
                </span>
                <a href="<?= esc_url($p['url'] . '#request'); ?>" class="relative z-10 inline-flex items-center justify-center gap-1.5 min-h-11 px-5 py-2.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors"
                   aria-label="<?= esc_attr('درخواست خرید ' . $p['title']); ?>">
                    <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H2"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>
                    درخواست
                </a>
            </div>
        </div>
    </div>
</article>
