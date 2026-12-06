<?php
/**
 * Shop single — «تستش کن» interactive tour: segmented tabs of sp_tour scenes.
 * chat → animated Telegram/Bale/AI-style bubbles (typing indicator, replay); list → animated checklist; image → framed screenshot.
 * All text is server-rendered (readable without JS); Alpine (shopTour) only sequences it. Respects prefers-reduced-motion.
 * $args: 'product'
 */
$p      = $args['product'];
$scenes = array_values(array_filter((array) ($p['tour'] ?? array()), function ($t) {
    return is_array($t) && !empty($t['title']);
}));
if (!$scenes) {
    return;
}
$meta = array_map(function ($t) {
    $kind = $t['kind'] ?? 'chat';
    return array(
        'kind'  => $kind,
        'sides' => $kind === 'chat' ? array_map(function ($l) {
            return $l['side'] === 'user' ? 'user' : 'bot';
        }, (array) ($t['lines'] ?? array())) : array(),
        'n'     => $kind === 'chat' ? count((array) ($t['lines'] ?? array())) : ($kind === 'list' ? count((array) ($t['items'] ?? array())) : 0),
    );
}, $scenes);
$multi = count($scenes) > 1;
?>
<section id="try" class="relative py-20 lg:py-28 border-t border-white/10 overflow-x-clip scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-try-title"
         x-data="shopTour(<?= esc_attr(wp_json_encode($meta)); ?>)" x-intersect.once.margin.-100px="start()">
    <div class="aurora w-[30rem] h-[30rem] top-10 -start-60 bg-sky-500/10 -z-10" aria-hidden="true"></div>
    <div class="container mx-auto px-4 sm:px-6">
        <?php kmpr_srv_head('تستش کن', 'ببینید در عمل چطور کار می‌کند', 'چند سناریوی واقعی را انتخاب کنید و ببینید مشتری و ربات/سیستم چطور با هم کار می‌کنند.', 'shop-try-title', true); ?>

        <?php if ($multi) : ?>
            <div class="-mx-4 sm:mx-0 mb-8 flex sm:justify-center overflow-x-auto px-4 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div role="tablist" aria-label="سناریوها" @keydown="onKey($event)" class="inline-flex gap-1 p-1 rounded-full bg-white/[0.04] border border-white/10">
                    <?php foreach ($scenes as $n => $sc) : ?>
                        <button type="button" role="tab" id="st-tab-<?= (int) $n; ?>" aria-controls="st-panel-<?= (int) $n; ?>"
                                :aria-selected="tab === <?= (int) $n; ?> ? 'true' : 'false'" :tabindex="tab === <?= (int) $n; ?> ? 0 : -1" @click="select(<?= (int) $n; ?>)"
                                class="inline-flex items-center gap-2 min-h-11 px-4 sm:px-5 rounded-full text-sm font-bold whitespace-nowrap transition-colors"
                                :class="tab === <?= (int) $n; ?> ? 'bg-secondary text-slate-950' : 'text-slate-200 hover:text-white'">
                            <?= kmpr_shop_icon($sc['icon'] ?: 'bolt', 18); ?>
                            <?= esc_html($sc['title']); ?>
                        </button>
                    <?php endforeach; ?>
                </div>
            </div>
        <?php endif; ?>

        <div class="max-w-[44rem] mx-auto">
            <?php foreach ($scenes as $n => $sc) :
                $kind = $sc['kind'] ?? 'chat'; ?>
                <div id="st-panel-<?= (int) $n; ?>" <?= $multi ? 'role="tabpanel" aria-labelledby="st-tab-' . (int) $n . '" tabindex="0"' : ''; ?>
                     <?= $n ? 'x-cloak' : ''; ?> x-show="tab === <?= (int) $n; ?>" class="focus-visible:outline-none">
                    <?php if (!$multi) : ?><h3 class="sr-only"><?= esc_html($sc['title']); ?></h3><?php endif; ?>

                    <?php if ($kind === 'chat') : ?>
                        <div class="rounded-3xl border border-white/10 bg-slate-900/80 shadow-2xl shadow-black/40 overflow-hidden">
                            <div class="flex items-center gap-3 px-4 sm:px-5 h-16 bg-slate-950/70 border-b border-white/10">
                                <span class="size-10 shrink-0 rounded-full bg-gradient-to-br from-sky-400 to-indigo-500 text-white flex items-center justify-center"><?= kmpr_shop_icon($sc['icon'] ?: 'bot', 20); ?></span>
                                <span class="min-w-0">
                                    <span class="block text-sm font-black text-white truncate"><?= esc_html($sc['title']); ?></span>
                                    <span class="block text-xs text-sky-300" x-text="typing ? 'در حال نوشتن…' : 'آنلاین'">آنلاین</span>
                                </span>
                                <button type="button" @click="play()" class="ms-auto inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-100 whitespace-nowrap transition-colors">
                                    <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
                                    پخش دوباره
                                </button>
                            </div>
                            <ol data-chat="<?= (int) $n; ?>" class="h-[24rem] sm:h-[26rem] overflow-y-auto overscroll-contain px-3 sm:px-5 py-5 space-y-2.5 bp-dots" aria-live="polite">
                                <?php foreach ((array) ($sc['lines'] ?? array()) as $i => $line) :
                                    $user = ($line['side'] ?? '') === 'user'; ?>
                                    <li class="flex <?= $user ? 'justify-start' : 'justify-end'; ?> motion-reduce:animate-none" x-show="shown > <?= (int) $i; ?>" x-transition:enter="bp-in">
                                        <p class="max-w-[85%] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line shadow-sm <?= $user ? 'rounded-2xl rounded-ss-md bg-sky-600 text-white' : 'rounded-2xl rounded-se-md bg-slate-800 border border-white/10 text-slate-100'; ?>">
                                            <span class="sr-only"><?= $user ? 'مشتری: ' : 'ربات: '; ?></span><?= esc_html($line['text'] ?? ''); ?>
                                        </p>
                                    </li>
                                <?php endforeach; ?>
                                <li class="flex justify-end" x-show="typing" x-cloak aria-hidden="true">
                                    <span class="inline-flex items-center gap-1 px-4 py-3.5 rounded-2xl rounded-se-md bg-slate-800 border border-white/10">
                                        <span class="size-1.5 rounded-full bg-slate-300 animate-bounce [animation-delay:-0.3s] motion-reduce:animate-none"></span>
                                        <span class="size-1.5 rounded-full bg-slate-300 animate-bounce [animation-delay:-0.15s] motion-reduce:animate-none"></span>
                                        <span class="size-1.5 rounded-full bg-slate-300 animate-bounce motion-reduce:animate-none"></span>
                                    </span>
                                </li>
                            </ol>
                        </div>

                    <?php elseif ($kind === 'list') : ?>
                        <div class="p-6 sm:p-8 rounded-3xl bg-white/[0.03] border border-white/10">
                            <div class="flex items-center justify-between gap-3 mb-5">
                                <h3 class="flex items-center gap-2.5 text-lg font-black text-white"><span class="size-10 shrink-0 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center"><?= kmpr_shop_icon($sc['icon'] ?: 'bolt', 20); ?></span><?= esc_html($sc['title']); ?></h3>
                                <button type="button" @click="play()" aria-label="پخش دوباره" class="shrink-0 size-11 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-100 flex items-center justify-center transition-colors">
                                    <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
                                </button>
                            </div>
                            <ul class="space-y-2.5">
                                <?php foreach ((array) ($sc['items'] ?? array()) as $i => $item) : ?>
                                    <li class="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-950/40 border border-white/5 text-sm sm:text-base text-slate-200 leading-relaxed motion-reduce:animate-none" x-show="shown > <?= (int) $i; ?>" x-transition:enter="bp-in">
                                        <span class="mt-0.5 size-6 shrink-0 rounded-full bg-emerald-400/20 text-emerald-300 flex items-center justify-center">
                                            <svg width="14" height="14" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>
                                        </span>
                                        <?= esc_html($item); ?>
                                    </li>
                                <?php endforeach; ?>
                            </ul>
                        </div>

                    <?php else : ?>
                        <figure class="rounded-3xl border border-white/10 bg-slate-900/80 shadow-2xl shadow-black/40 overflow-hidden">
                            <div class="flex items-center gap-1.5 px-4 h-9 bg-slate-950/70 border-b border-white/10" dir="ltr" aria-hidden="true">
                                <span class="size-2.5 rounded-full bg-rose-400/80"></span><span class="size-2.5 rounded-full bg-amber-400/80"></span><span class="size-2.5 rounded-full bg-emerald-400/80"></span>
                            </div>
                            <?php if (!empty($sc['image_id'])) : ?>
                                <?= wp_get_attachment_image((int) $sc['image_id'], 'large', false, array('class' => 'w-full h-auto', 'loading' => 'lazy', 'decoding' => 'async', 'alt' => trim((string) get_post_meta((int) $sc['image_id'], '_wp_attachment_image_alt', true)) ?: $sc['title'] . ' — ' . $p['title'])); ?>
                            <?php endif; ?>
                            <?php if (!empty($sc['caption'])) : ?>
                                <figcaption class="px-5 py-4 text-sm text-slate-200 leading-relaxed border-t border-white/10"><?= esc_html($sc['caption']); ?></figcaption>
                            <?php endif; ?>
                        </figure>
                    <?php endif; ?>

                    <?php if ($kind !== 'image' && !empty($sc['caption'])) : ?>
                        <p class="mt-4 text-center text-sm text-slate-300 leading-relaxed"><?= esc_html($sc['caption']); ?></p>
                    <?php endif; ?>
                </div>
            <?php endforeach; ?>
        </div>
    </div>
</section>
