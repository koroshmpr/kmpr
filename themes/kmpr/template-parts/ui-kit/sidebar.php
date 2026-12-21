<?php
/**
 * Desktop sidebar (≥ lg): all categories with counts; the open category also lists its components.
 * Args: cur_cat (slug of the open category or ''), cur_id (current component id or 0).
 *
 * @package KMPR
 */
$by      = kmpr_uikit_by_cat();
$cats    = kmpr_uikit_cats();
$cur_cat = (string) ($args['cur_cat'] ?? '');
$cur_id  = (int) ($args['cur_id'] ?? 0);
$total   = count(kmpr_uikit_items());
$base    = 'flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-bold transition-colors';
$off     = 'text-slate-300 hover:bg-white/[0.04] hover:text-white';
$on      = 'bg-amber-400/10 text-amber-300';
?>
<aside class="hidden lg:block" aria-label="دسته‌های کامپوننت" data-uk-side>
    <nav class="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain pb-6 [scrollbar-width:thin] [scrollbar-color:#1a2740_transparent]">
        <a href="<?= esc_url(kmpr_uikit_url()); ?>" class="<?= $base . ' ' . (($cur_cat === '' && !$cur_id) ? $on : $off); ?>"<?= ($cur_cat === '' && !$cur_id) ? ' aria-current="page"' : ''; ?>>
            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
            <span class="flex-1">همه کامپوننت‌ها</span>
            <span class="text-xs font-bold text-slate-500"><?= esc_html(kmpr_fa_num($total)); ?></span>
        </a>
        <p class="mt-6 mb-2 px-3 text-xs font-bold text-slate-500">دسته‌ها</p>
        <ul class="grid gap-0.5">
            <?php foreach ($by as $key => $list) :
                $open = $key === $cur_cat;
                $here = $open && !$cur_id; ?>
                <li>
                    <a href="<?= esc_url(kmpr_tool_term_link('uikit', $key)); ?>" class="<?= $base . ' ' . ($here ? $on : ($open ? 'text-white' : $off)); ?>"<?= $here ? ' aria-current="page"' : ''; ?>>
                        <span class="<?= $open ? 'text-amber-400' : 'text-slate-500'; ?>"><?= kmpr_uikit_cat_icon($key); // phpcs:ignore -- static SVG ?></span>
                        <span class="flex-1"><?= esc_html($cats[$key][0] ?? $key); ?></span>
                        <span class="text-xs font-bold text-slate-500"><?= esc_html(kmpr_fa_num(count($list))); ?></span>
                    </a>
                    <?php if ($open) : ?>
                        <ul class="my-1 ms-[1.3rem] grid gap-0.5 border-s border-white/10 ps-3">
                            <?php foreach ($list as $it) :
                                $is = $it['id'] === $cur_id; ?>
                                <li><a href="<?= esc_url($it['url']); ?>" class="block rounded-lg px-3 py-2 text-[13px] leading-5 <?= $is ? 'bg-white/[0.06] font-bold text-amber-300' : 'text-slate-400 hover:text-white'; ?>"<?= $is ? ' aria-current="page"' : ''; ?>><?= esc_html($it['title']); ?></a></li>
                            <?php endforeach; ?>
                        </ul>
                    <?php endif; ?>
                </li>
            <?php endforeach; ?>
        </ul>
        <p class="mt-6 rounded-2xl bg-white/[0.03] px-4 py-3 text-xs leading-6 text-slate-400">برای Tailwind CSS نسخه ۴؛ استفاده در پروژه‌های شخصی و تجاری آزاد است.</p>
    </nav>
</aside>
