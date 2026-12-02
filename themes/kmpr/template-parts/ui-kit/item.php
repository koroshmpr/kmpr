<?php
/**
 * One copyable component: header (title → its own page), preview/code tabs, device widths, copy button.
 * Args: c (component), heading ('h2'|'h3'), link (bool: title links to the component page), height (initial px).
 * Needs template-parts/ui-kit/script.php once on the page.
 *
 * @package KMPR
 */
$c   = $args['c'];
$hx  = ($args['heading'] ?? 'h3') === 'h2' ? 'h2' : 'h3';
$doc = kmpr_uikit_doc($c['html']);
$id  = 'c-' . $c['slug'];
?>
<article id="<?= esc_attr($id); ?>" class="uk-item scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-slate-900/60" data-uk>
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 md:px-5">
        <div class="min-w-0">
            <<?= $hx; ?> class="font-black text-slate-100"><?php if (!empty($args['link'])) : ?><a href="<?= esc_url(kmpr_uikit_item_url($c)); ?>" class="hover:text-amber-300"><?= esc_html($c['title']); ?></a><?php else : ?><?= esc_html($c['title']); ?><?php endif; ?></<?= $hx; ?>>
            <p class="mt-1 text-xs leading-6 text-slate-400"><?= esc_html($c['desc']); ?></p>
        </div>
        <div class="flex flex-wrap items-center gap-2" data-uk-tools hidden>
            <div class="flex rounded-full bg-white/5 p-1" role="tablist" aria-label="نمایش">
                <button type="button" role="tab" aria-selected="true" class="min-h-9 whitespace-nowrap rounded-full px-4 text-xs font-bold text-slate-300 aria-selected:bg-white/15 aria-selected:text-white" data-uk-tab="preview">پیش‌نمایش</button>
                <button type="button" role="tab" aria-selected="false" class="min-h-9 whitespace-nowrap rounded-full px-4 text-xs font-bold text-slate-300 aria-selected:bg-white/15 aria-selected:text-white" data-uk-tab="code">کد</button>
            </div>
            <div class="flex rounded-full bg-white/5 p-1" role="group" aria-label="اندازه صفحه" data-uk-devices>
                <button type="button" class="grid size-9 place-items-center rounded-full text-slate-400 hover:text-white aria-pressed:bg-white/15 aria-pressed:text-white" data-uk-w="375" aria-pressed="false" aria-label="موبایل"><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/></svg></button>
                <button type="button" class="grid size-9 place-items-center rounded-full text-slate-400 hover:text-white aria-pressed:bg-white/15 aria-pressed:text-white" data-uk-w="768" aria-pressed="false" aria-label="تبلت"><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M11 18.5h2"/></svg></button>
                <button type="button" class="grid size-9 place-items-center rounded-full text-slate-400 hover:text-white aria-pressed:bg-white/15 aria-pressed:text-white" data-uk-w="0" aria-pressed="true" aria-label="دسکتاپ"><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 17v3.5"/></svg></button>
            </div>
            <button type="button" class="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full bg-amber-400 px-5 py-2 text-sm font-black text-slate-950 hover:bg-amber-300" data-uk-copy>
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                <span data-uk-copy-label>کپی کد</span>
            </button>
        </div>
    </div>
    <div class="uk-preview bg-[repeating-conic-gradient(#1e293b_0_25%,#0f172a_0_50%)] bg-[length:20px_20px] p-2 md:p-4" data-uk-pane="preview">
        <div class="uk-frame mx-auto w-full overflow-hidden rounded-2xl bg-white transition-[max-width] duration-300" data-uk-frame>
            <iframe class="block w-full" style="height:<?= (int) ($args['height'] ?? 360); ?>px" loading="lazy" title="پیش‌نمایش <?= esc_attr($c['title']); ?>" srcdoc="<?= esc_attr($doc); ?>"></iframe>
        </div>
    </div>
    <div class="uk-code" data-uk-pane="code">
        <pre class="max-h-[28rem] overflow-auto p-4 text-xs leading-6 text-slate-200 md:p-5" dir="ltr" tabindex="0"><code data-uk-src><?= esc_html($c['html']); ?></code></pre>
    </div>
</article>
