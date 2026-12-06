<?php
/**
 * Shop single — sticky in-page section nav under the fixed site header (active section highlighted by shopNav).
 * $args: 'items' (id => label, in page order)
 */
$items = array_filter((array) ($args['items'] ?? array()));
if (count($items) < 2) {
    return;
}
?>
<nav x-data="shopNav" aria-label="بخش‌های صفحه محصول"
     class="sticky z-30 top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(4rem+env(safe-area-inset-top))] lg:top-[calc(5rem+env(safe-area-inset-top))] bg-slate-950/90 backdrop-blur-xl border-y border-white/10">
    <div class="container mx-auto sm:px-6">
        <ul x-ref="track" class="flex items-center gap-1 overflow-x-auto px-4 sm:px-0 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <?php foreach ($items as $id => $label) : ?>
                <li class="shrink-0">
                    <a href="#<?= esc_attr($id); ?>" data-nav="<?= esc_attr($id); ?>"
                       :aria-current="active === '<?= esc_js($id); ?>' ? 'location' : null"
                       :class="active === '<?= esc_js($id); ?>' ? 'bg-secondary/15 text-secondary ring-1 ring-inset ring-secondary/40' : 'text-slate-300 hover:text-white'"
                       class="inline-flex items-center min-h-11 px-4 rounded-full text-sm font-bold whitespace-nowrap transition-colors"><?= esc_html($label); ?></a>
                </li>
            <?php endforeach; ?>
            <li class="shrink-0 ms-auto ps-2 hidden md:block">
                <button type="button" @click="$store.shop.request()"
                        class="inline-flex items-center gap-2 min-h-10 px-5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors">
                    ثبت درخواست
                    <bdi class="hidden xl:inline font-bold opacity-80" x-text="$store.shop.price()"></bdi>
                </button>
            </li>
        </ul>
    </div>
</nav>
