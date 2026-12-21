<?php
/**
 * Gallery card: live thumbnail (the real component, scaled down in a lazy iframe) + title → component page.
 * Args: c (component), cat_name (optional label), heading ('h3'|'' — '' renders a plain <b>).
 * The iframe is rendered at a fixed desktop width and scaled to the card by script.php ([data-uk-thumb]).
 *
 * @package KMPR
 */
$c     = $args['c'];
$frame = kmpr_uikit_frame($c);
$w     = $frame === 'center' ? 720 : ($c['cat'] === 'header' ? 800 : 1100); // headers are one thin bar: render narrower so the thumbnail is not an empty card
$h     = (int) round($w * 0.625);
$tag   = ($args['heading'] ?? 'h3') === 'h3' ? 'h3' : 'b';
$q     = $c['title'] . ' ' . $c['desc'] . ' ' . ($args['cat_name'] ?? '');
?>
<li data-uk-card data-q="<?= esc_attr($q); ?>" data-vt-card>
    <a href="<?= esc_url($c['url']); ?>" class="group flex h-full flex-col rounded-3xl bg-[#16223a] p-2 ring-1 ring-white/[0.06] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:ring-amber-400/50 hover:shadow-[0_24px_50px_-28px_rgb(245_158_11/0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400">
        <span class="relative block aspect-[16/9] overflow-hidden sm:aspect-[16/10] rounded-2xl bg-[#eef2f7]" data-uk-thumb data-w="<?= (int) $w; ?>" data-vt-media>
            <iframe src="<?= esc_url(kmpr_uikit_preview_url($c, true)); ?>" title="پیش‌نمایش کوچک <?= esc_attr($c['title']); ?>" loading="lazy" tabindex="-1" aria-hidden="true" class="pointer-events-none absolute top-0 right-0 origin-top-right border-0" style="width:<?= (int) $w; ?>px;height:<?= (int) $h; ?>px;transform:scale(0.25)"></iframe>
        </span>
        <span class="flex min-w-0 flex-1 flex-col px-3 pt-3.5 pb-2.5">
            <<?= $tag; ?> data-vt-title class="text-base font-black text-slate-100 group-hover:text-amber-300"><?= esc_html($c['title']); ?></<?= $tag; ?>>
            <span class="mt-1 line-clamp-2 text-xs leading-6 text-slate-400"><?= esc_html($c['desc']); ?></span>
        </span>
    </a>
</li>
