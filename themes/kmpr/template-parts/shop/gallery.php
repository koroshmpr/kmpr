<?php
/**
 * Shop single — gallery: main image + thumbnails + keyboard-accessible lightbox (native <dialog>) + optional video tab.
 * $args: 'product' (kmpr_shop_product()). Alpine: shopGallery (javascript/shop/gallery.js).
 */
$p     = $args['product'];
$items = array_values(array_filter((array) ($p['gallery'] ?? array()), function ($g) {
    return !empty($g['url']);
}));
if (!$items && !empty($p['thumb_id'])) {
    $src = wp_get_attachment_image_src((int) $p['thumb_id'], 'large');
    if ($src) {
        $items[] = array(
            'id'      => (int) $p['thumb_id'],
            'url'     => $src[0],
            'full'    => wp_get_attachment_image_url((int) $p['thumb_id'], 'full') ?: $src[0],
            'alt'     => trim((string) get_post_meta((int) $p['thumb_id'], '_wp_attachment_image_alt', true)),
            'caption' => '',
            'w'       => (int) $src[1],
            'h'       => (int) $src[2],
        );
    }
}
foreach ($items as $n => &$it) {
    $it['alt'] = ($it['alt'] ?? '') ?: sprintf('تصویر %s از %s', kmpr_fa_num($n + 1), $p['title']);
    $it['full'] = ($it['full'] ?? '') ?: $it['url'];
}
unset($it);

/* Video: direct file → <video>, YouTube/Aparat → lazy iframe, anything else → external link */
$v      = (string) ($p['video']['url'] ?? '');
$poster = $p['video']['poster'] ?? '';
$poster = is_numeric($poster) ? (wp_get_attachment_image_url((int) $poster, 'large') ?: '') : (string) $poster;
$poster = $poster ?: ($items[0]['url'] ?? '');
$v_kind = '';
$v_src  = '';
if ($v) {
    if (preg_match('~\.(mp4|webm|m4v)(\?|#|$)~i', $v)) {
        $v_kind = 'file';
        $v_src  = $v;
    } elseif (preg_match('~(?:youtube\.com/(?:watch\?v=|embed/|shorts/)|youtu\.be/)([\w-]{11})~', $v, $m)) {
        $v_kind = 'frame';
        $v_src  = 'https://www.youtube-nocookie.com/embed/' . $m[1] . '?rel=0&autoplay=1';
    } elseif (preg_match('~aparat\.com/(?:v|video/video/embed/videohash)/([A-Za-z0-9]+)~', $v, $m)) {
        $v_kind = 'frame';
        $v_src  = 'https://www.aparat.com/video/video/embed/videohash/' . $m[1] . '/vt/frame';
    } else {
        $v_kind = 'link';
    }
}
if (!$items && !$v_kind) {
    ?>
    <div class="relative aspect-[16/10] rounded-3xl border border-white/10 bg-slate-900 hero-grid flex items-center justify-center text-secondary/70" aria-hidden="true">
        <?= kmpr_shop_icon('store', 56); ?>
    </div>
    <?php
    return;
}
$js = array_map(function ($g) {
    return array('full' => $g['full'], 'alt' => $g['alt'], 'caption' => (string) ($g['caption'] ?? ''), 'w' => (int) ($g['w'] ?? 0), 'h' => (int) ($g['h'] ?? 0));
}, $items);
$count = count($items);
$arrow = '<svg width="20" height="20" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M7.2 14.8a.75.75 0 0 1 0-1.06L10.94 10 7.2 6.27a.75.75 0 1 1 1.06-1.06l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0Z" clip-rule="evenodd"/></svg>';
?>
<div x-data="shopGallery(<?= esc_attr(wp_json_encode($js, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); ?>)" class="relative">
    <?php if ($v_kind && $items) : ?>
        <div role="tablist" aria-label="نوع رسانه" class="inline-flex p-1 mb-3 rounded-full bg-white/[0.04] border border-white/10">
            <button type="button" role="tab" id="sg-tab-img" aria-controls="sg-panel-img" :aria-selected="tab === 'images'" @click="tab = 'images'"
                    class="inline-flex items-center gap-2 min-h-10 px-4 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                    :class="tab === 'images' ? 'bg-secondary text-slate-950' : 'text-slate-200 hover:text-white'">
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>
                تصاویر <span class="opacity-70"><?= esc_html(kmpr_fa_num($count)); ?></span>
            </button>
            <button type="button" role="tab" id="sg-tab-vid" aria-controls="sg-panel-vid" :aria-selected="tab === 'video'" @click="tab = 'video'"
                    class="inline-flex items-center gap-2 min-h-10 px-4 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors"
                    :class="tab === 'video' ? 'bg-secondary text-slate-950' : 'text-slate-200 hover:text-white'">
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>
                ویدیو معرفی
            </button>
        </div>
    <?php endif; ?>

    <?php if ($items) : ?>
        <div id="sg-panel-img" <?= $v_kind ? 'role="tabpanel" aria-labelledby="sg-tab-img"' : ''; ?> x-show="tab === 'images'">
            <div class="group relative aspect-[16/10] rounded-3xl overflow-hidden border border-white/10 bg-slate-900 shadow-2xl shadow-black/40">
                <?php foreach ($items as $n => $it) : ?>
                    <button type="button" class="absolute inset-0 w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-secondary focus-visible:-outline-offset-4"
                            <?= $n ? 'x-cloak' : ''; ?> x-show="i === <?= (int) $n; ?>" @click="open(<?= (int) $n; ?>)"
                            aria-label="<?= esc_attr('بزرگ‌نمایی: ' . $it['alt']); ?>">
                        <img src="<?= esc_url($it['url']); ?>" alt="<?= esc_attr($it['alt']); ?>"
                             <?= !empty($it['w']) ? 'width="' . (int) $it['w'] . '" height="' . (int) $it['h'] . '"' : ''; ?>
                             <?= $n ? 'loading="lazy"' : 'fetchpriority="high"'; ?> decoding="async"
                             class="w-full h-full object-cover object-top">
                    </button>
                <?php endforeach; ?>
                <span class="pointer-events-none absolute bottom-3 end-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur text-[11px] font-bold text-slate-100" aria-hidden="true">
                    <svg width="14" height="14" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/></svg>
                    <?php if ($count > 1) : ?><span x-text="fa(i + 1) + ' / ' + fa(items.length)"><?= esc_html(kmpr_fa_num('1 / ' . $count)); ?></span><?php else : ?>بزرگ‌نمایی<?php endif; ?>
                </span>
                <?php if ($count > 1) : ?>
                    <button type="button" @click="go(i - 1)" aria-label="تصویر قبلی"
                            class="absolute top-1/2 -translate-y-1/2 start-3 size-11 rounded-full bg-slate-950/70 hover:bg-slate-950/90 backdrop-blur border border-white/15 text-white flex items-center justify-center opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity">
                        <?= $arrow; ?>
                    </button>
                    <button type="button" @click="go(i + 1)" aria-label="تصویر بعدی"
                            class="absolute top-1/2 -translate-y-1/2 end-3 size-11 rounded-full bg-slate-950/70 hover:bg-slate-950/90 backdrop-blur border border-white/15 text-white flex items-center justify-center opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity rotate-180">
                        <?= $arrow; ?>
                    </button>
                <?php endif; ?>
            </div>

            <?php if ($count > 1) : ?>
                <ul class="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" aria-label="تصاویر محصول">
                    <?php foreach ($items as $n => $it) : ?>
                        <li class="shrink-0">
                            <button type="button" @click="go(<?= (int) $n; ?>)" :aria-current="i === <?= (int) $n; ?> ? 'true' : 'false'"
                                    aria-label="<?= esc_attr(sprintf('نمایش تصویر %s', kmpr_fa_num($n + 1))); ?>"
                                    class="block w-20 sm:w-24 aspect-[16/10] rounded-xl overflow-hidden border-2 transition-colors"
                                    :class="i === <?= (int) $n; ?> ? 'border-secondary' : 'border-white/10 hover:border-white/30 opacity-70 hover:opacity-100'">
                                <?= !empty($it['id'])
                                    ? wp_get_attachment_image((int) $it['id'], 'thumbnail', false, array('class' => 'w-full h-full object-cover object-top', 'loading' => 'lazy', 'alt' => ''))
                                    : '<img src="' . esc_url($it['url']) . '" alt="" loading="lazy" class="w-full h-full object-cover object-top">'; ?>
                            </button>
                        </li>
                    <?php endforeach; ?>
                </ul>
            <?php endif; ?>
        </div>
    <?php endif; ?>

    <?php if ($v_kind) : ?>
        <div id="sg-panel-vid" <?= $items ? 'role="tabpanel" aria-labelledby="sg-tab-vid" x-cloak x-show="tab === \'video\'"' : ''; ?>>
            <div class="relative aspect-video rounded-3xl overflow-hidden border border-white/10 bg-slate-900 shadow-2xl shadow-black/40">
                <?php if ($v_kind === 'file') : ?>
                    <video controls preload="none" playsinline class="w-full h-full bg-black" <?= $poster ? 'poster="' . esc_url($poster) . '"' : ''; ?>>
                        <source src="<?= esc_url($v_src); ?>">
                    </video>
                <?php elseif ($v_kind === 'frame') : ?>
                    <template x-if="video">
                        <iframe src="<?= esc_url($v_src); ?>" title="<?= esc_attr('ویدیو معرفی ' . $p['title']); ?>" class="absolute inset-0 w-full h-full"
                                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>
                    </template>
                    <button type="button" x-show="!video" @click="video = true" class="group absolute inset-0 w-full h-full flex items-center justify-center" aria-label="پخش ویدیو معرفی">
                        <?php if ($poster) : ?><img src="<?= esc_url($poster); ?>" alt="" loading="lazy" class="absolute inset-0 w-full h-full object-cover opacity-60"><?php endif; ?>
                        <span class="relative size-16 rounded-full bg-secondary group-hover:bg-amber-500 text-slate-950 flex items-center justify-center shadow-[0_10px_40px_-10px] shadow-secondary/70 transition-colors">
                            <svg width="26" height="26" class="shrink-0 -translate-x-0.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>
                        </span>
                    </button>
                <?php else : ?>
                    <?php if ($poster) : ?><img src="<?= esc_url($poster); ?>" alt="" loading="lazy" class="absolute inset-0 w-full h-full object-cover opacity-50"><?php endif; ?>
                    <a href="<?= esc_url($v); ?>" target="_blank" rel="noopener" class="absolute inset-0 m-auto w-fit h-fit inline-flex items-center gap-2 min-h-11 px-7 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors">
                        <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>
                        تماشای ویدیو معرفی
                    </a>
                <?php endif; ?>
            </div>
        </div>
    <?php endif; ?>

    <?php if ($items) : ?>
        <!-- Lightbox -->
        <dialog x-ref="lb" @close="onClose()" @keydown="key($event)" aria-label="<?= esc_attr('تصاویر ' . $p['title']); ?>"
                class="m-0 p-0 w-screen h-[100dvh] max-w-none max-h-none bg-slate-950/95 text-slate-100 backdrop:bg-slate-950/80 open:flex open:flex-col">
            <div class="flex items-center justify-between gap-3 px-4 sm:px-6 h-16 shrink-0">
                <span class="text-sm font-bold text-slate-200" x-text="fa(i + 1) + ' از ' + fa(items.length)"></span>
                <button type="button" @click="close()" aria-label="بستن"
                        class="size-11 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white flex items-center justify-center transition-colors">
                    <svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
                </button>
            </div>
            <figure class="relative flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-20 pb-4" @touchstart.passive="tStart($event)" @touchend.passive="tEnd($event)">
                <img :src="lb ? items[i].full : ''" :alt="items[i].alt" :width="items[i].w || null" :height="items[i].h || null" class="max-w-full max-h-full w-auto h-auto object-contain rounded-xl select-none">
                <figcaption x-show="items[i].caption" x-text="items[i].caption" class="mt-3 text-sm text-slate-200 text-center"></figcaption>
                <?php if ($count > 1) : ?>
                    <button type="button" @click="go(i - 1)" aria-label="تصویر قبلی" class="absolute top-1/2 -translate-y-1/2 start-2 sm:start-5 size-12 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white flex items-center justify-center transition-colors"><?= $arrow; ?></button>
                    <button type="button" @click="go(i + 1)" aria-label="تصویر بعدی" class="absolute top-1/2 -translate-y-1/2 end-2 sm:end-5 size-12 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white flex items-center justify-center transition-colors rotate-180"><?= $arrow; ?></button>
                <?php endif; ?>
            </figure>
        </dialog>
    <?php endif; ?>
</div>
