<?php
/**
 * One copyable component: title (→ its page), «پیش‌نمایش / کد» switch, device widths, new-tab preview, copy.
 * Args: c (component), heading ('h2'|'h3'), link (bool: title links to the component page), cat_name (search text),
 *       bare (bool: no visible title/description — the component page already shows them in its header),
 *       eager (bool: load the preview at once — the first block of a page), height (initial px).
 * Needs template-parts/ui-kit/script.php once on the page. Without JS: preview and code are both visible.
 *
 * @package KMPR
 */
$c     = $args['c'];
$hx    = ($args['heading'] ?? 'h3') === 'h2' ? 'h2' : 'h3';
$id    = 'c-' . $c['slug'];
$lines = substr_count($c['html'], "\n") + 1;
$seg   = 'inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-sm font-bold text-slate-400 hover:text-white aria-pressed:bg-slate-950 aria-pressed:text-white aria-pressed:shadow-sm';
$dev   = 'grid size-10 place-items-center rounded-xl text-slate-500 hover:text-white aria-pressed:bg-slate-950 aria-pressed:text-amber-300';
?>
<article id="<?= esc_attr($id); ?>" class="uk-item scroll-mt-44 rounded-3xl bg-[#16223a] ring-1 ring-white/[0.06]" data-uk data-slug="<?= esc_attr($c['slug']); ?>" data-q="<?= esc_attr($c['title'] . ' ' . $c['desc'] . ' ' . ($args['cat_name'] ?? '')); ?>">
    <?php if (!empty($args['bare'])) : ?>
        <<?= $hx; ?> class="sr-only">پیش‌نمایش و کد <?= esc_html($c['title']); ?></<?= $hx; ?>>
    <?php else : ?>
    <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-5 pt-5 md:px-6">
        <div class="min-w-0">
            <<?= $hx; ?> class="text-lg font-black text-slate-100 md:text-xl"><?php if (!empty($args['link'])) : ?><a href="<?= esc_url($c['url']); ?>" class="hover:text-amber-300"><?= esc_html($c['title']); ?></a><?php else : ?><?= esc_html($c['title']); ?><?php endif; ?></<?= $hx; ?>>
            <?php if ($c['desc'] !== '') : ?><p class="mt-1 text-sm leading-7 text-slate-400"><?= esc_html($c['desc']); ?></p><?php endif; ?>
        </div>
    </div>
    <?php endif; ?>

    <div class="flex flex-wrap items-center justify-between gap-2 px-3 <?= empty($args['bare']) ? 'pt-4' : 'pt-3'; ?> pb-3 md:px-4" data-uk-tools hidden>
        <div class="flex rounded-2xl bg-white/[0.05] p-1" role="group" aria-label="نمایش">
            <button type="button" class="<?= $seg; ?>" aria-pressed="true" data-uk-tab="preview">
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                پیش‌نمایش
            </button>
            <button type="button" class="<?= $seg; ?>" aria-pressed="false" data-uk-tab="code">
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5"/></svg>
                HTML
            </button>
            <button type="button" class="<?= $seg; ?>" aria-pressed="false" data-uk-tab="react">React</button>
        </div>
        <div class="flex items-center gap-2">
            <div class="hidden rounded-2xl bg-white/[0.05] p-1 md:flex" role="group" aria-label="عرض پیش‌نمایش" data-uk-devices>
                <button type="button" class="<?= $dev; ?>" data-uk-w="375" aria-pressed="false" aria-label="موبایل" title="موبایل (۳۷۵ پیکسل)"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg></button>
                <button type="button" class="<?= $dev; ?>" data-uk-w="768" aria-pressed="false" aria-label="تبلت" title="تبلت (۷۶۸ پیکسل)"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M11 18.5h2"/></svg></button>
                <button type="button" class="<?= $dev; ?>" data-uk-w="0" aria-pressed="true" aria-label="دسکتاپ" title="تمام‌عرض"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 17v3.5"/></svg></button>
            </div>
            <button type="button" class="grid size-12 place-items-center rounded-2xl bg-white/[0.05] text-slate-400 hover:text-white aria-pressed:text-amber-300" aria-pressed="false" aria-label="پیش‌نمایش در حالت تیره" title="حالت تیره" data-uk-dark><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg></button>
            <a href="<?= esc_url(kmpr_uikit_preview_url($c)); ?>" target="_blank" rel="noopener nofollow" class="hidden size-12 place-items-center rounded-2xl bg-white/[0.05] text-slate-400 hover:text-white sm:grid" aria-label="پیش‌نمایش در صفحه جدید" title="پیش‌نمایش در صفحه جدید"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-8 8M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg></a>
            <button type="button" class="inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-5 text-sm font-black text-slate-950 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 data-[done]:bg-emerald-400" data-uk-copy>
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-uk-ic-copy><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                <svg width="16" height="16" class="hidden shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-uk-ic-done><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
                <span data-uk-copy-label>کپی کد</span>
            </button>
            <span class="sr-only" aria-live="polite" data-uk-live></span>
        </div>
    </div>

    <div class="mx-2 mb-2 rounded-2xl bg-slate-950/70 p-2 md:mx-3 md:mb-3 md:p-3" data-uk-pane="preview">
        <div class="mx-auto w-full overflow-hidden rounded-xl bg-white ring-1 ring-black/5 transition-[max-width] duration-300 motion-reduce:transition-none" data-uk-frame>
            <iframe class="block w-full border-0" style="height:<?= (int) ($args['height'] ?? 360); ?>px" <?= empty($args['eager']) ? 'loading="lazy" ' : ''; ?>title="پیش‌نمایش <?= esc_attr($c['title']); ?>" src="<?= esc_url(kmpr_uikit_preview_url($c)); ?>"></iframe>
        </div>
        <p class="mt-2 hidden text-center text-xs text-slate-500 md:block" data-uk-wlabel></p>
    </div>

    <div class="mx-2 mb-2 overflow-hidden rounded-2xl bg-[#0b1324] ring-1 ring-white/[0.05] md:mx-3 md:mb-3" data-uk-pane="code">
        <div class="flex items-center justify-between gap-3 px-4 py-2.5 text-xs text-slate-500">
            <span class="font-bold text-slate-400" dir="ltr" data-uk-file><?= esc_html($c['slug']); ?>.html</span>
            <span><span data-uk-lines><?= esc_html(kmpr_fa_num($lines)); ?></span> خط</span>
        </div>
        <pre class="max-h-[32rem] overflow-auto px-4 pb-4 font-mono text-[13px] leading-6 text-slate-200 [tab-size:2] focus-visible:outline-2 focus-visible:outline-amber-400" dir="ltr" tabindex="0"><code data-uk-src><?= esc_html($c['html']); ?></code></pre>
    </div>
</article>
