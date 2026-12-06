<?php
/**
 * Shop single — mobile sticky buy bar (< lg): price of the selected plan + «ثبت درخواست».
 * Appears once the hero buy button is scrolled past; hides near the footer and while the request dialog is open.
 * Sits above the theme's floating tab bar when that bar exists. $args: 'product'
 */
$p = $args['product'];
?>
<div x-data="shopBar" x-show="show" x-cloak
     x-transition:enter="transition duration-300 ease-out motion-reduce:transition-none" x-transition:enter-start="opacity-0 translate-y-6" x-transition:enter-end="opacity-100 translate-y-0"
     x-transition:leave="transition duration-200 ease-in motion-reduce:transition-none" x-transition:leave-start="opacity-100 translate-y-0" x-transition:leave-end="opacity-0 translate-y-6"
     class="lg:hidden fixed inset-x-3 z-40 mx-auto max-w-lg"
     :class="tabbar ? 'bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.25rem)]' : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]'"
     role="region" aria-label="خرید سریع">
    <div class="flex items-center gap-3 p-2 ps-4 rounded-full bg-slate-900/90 backdrop-blur-xl border border-white/15 shadow-2xl shadow-black/60">
        <div class="min-w-0 flex-1">
            <span class="block text-[11px] font-bold text-slate-400 truncate"><?= esc_html($p['title']); ?></span>
            <bdi class="block text-sm font-black text-white truncate" x-text="$store.shop.price()"><?= esc_html($p['price_label']); ?></bdi>
        </div>
        <button type="button" @click="$store.shop.request()"
                class="shrink-0 inline-flex items-center justify-center gap-2 min-h-11 px-6 py-2.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors">
            ثبت درخواست
        </button>
    </div>
</div>
