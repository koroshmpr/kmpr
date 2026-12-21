<?php
/**
 * Sticky bar under the site header: search (+ count) and, below lg, the category chips.
 * On the archive / category pages the search filters the cards in place (script.php, [data-uk-q]);
 * on a component page it is a plain GET form to the archive (?q=…), which then filters on load.
 * Args: cur_cat (slug or ''), count (int shown next to the field), live (bool: filters in place).
 *
 * @package KMPR
 */
$by      = kmpr_uikit_by_cat();
$cats    = kmpr_uikit_cats();
$cur_cat = (string) ($args['cur_cat'] ?? '');
$live    = !empty($args['live']);
$chip    = 'inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-bold';
?>
<div class="sticky top-14 z-30 -mx-4 bg-slate-950/90 px-4 pt-3 pb-3 backdrop-blur-xl sm:top-16 lg:top-20 lg:mx-0 lg:px-0" data-uk-bar>
    <form role="search" action="<?= esc_url(kmpr_uikit_url()); ?>" method="get" class="flex items-center gap-3" data-uk-search<?= $live ? ' data-live' : ''; ?>>
        <label class="relative flex min-w-0 flex-1 items-center">
            <span class="sr-only">جستجو در کامپوننت‌ها</span>
            <svg width="18" height="18" class="pointer-events-none absolute start-4 shrink-0 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input type="search" name="q" autocomplete="off" enterkeyhint="search" placeholder="جستجو: دکمه، کارت قیمت، فوتر…" class="h-12 w-full min-w-0 rounded-2xl bg-[#16223a] ps-11 pe-4 text-base text-slate-100 ring-1 ring-white/[0.08] placeholder:text-slate-500 focus:ring-2 focus:ring-amber-400/70 focus:outline-none" data-uk-q>
        </label>
        <p class="hidden shrink-0 text-sm text-slate-400 sm:block" aria-live="polite"><b class="text-slate-200" data-uk-count><?= esc_html(kmpr_fa_num((int) ($args['count'] ?? 0))); ?></b> کامپوننت</p>
    </form>
    <nav class="-mx-4 mt-3 overflow-x-auto px-4 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden" aria-label="دسته‌های کامپوننت">
        <ul class="flex gap-2">
            <li><a href="<?= esc_url(kmpr_uikit_url()); ?>" class="<?= $chip . ' ' . ($cur_cat === '' ? 'bg-amber-400 text-slate-950' : 'bg-white/[0.05] text-slate-300'); ?>"<?= $cur_cat === '' ? ($live ? ' aria-current="page"' : '') . ' data-uk-chip-on' : ''; ?>>همه</a></li>
            <?php foreach ($by as $key => $list) :
                $on = $key === $cur_cat; ?>
                <li><a href="<?= esc_url(kmpr_tool_term_link('uikit', $key)); ?>" class="<?= $chip . ' ' . ($on ? 'bg-amber-400 text-slate-950' : 'bg-white/[0.05] text-slate-300'); ?>"<?= $on ? ($live ? ' aria-current="page"' : '') . ' data-uk-chip-on' : ''; ?>><?= esc_html($cats[$key][0] ?? $key); ?> <span class="text-xs <?= $on ? 'text-slate-800' : 'text-slate-500'; ?>"><?= esc_html(kmpr_fa_num(count($list))); ?></span></a></li>
            <?php endforeach; ?>
        </ul>
    </nav>
</div>
