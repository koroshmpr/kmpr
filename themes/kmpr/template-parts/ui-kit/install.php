<?php
/**
 * «یک بار نصب کن» — the token CSS every component relies on (ui-kit/theme.css, same names as shadcn/ui) with a copy button.
 * Args: open (bool), heading ('h2'|'h3').
 *
 * @package KMPR
 */
$css = trim((string) file_get_contents(get_template_directory() . '/ui-kit/theme.css'));
$hx  = ($args['heading'] ?? 'h2') === 'h3' ? 'h3' : 'h2';
$k   = 'rounded bg-white/10 px-1.5 py-0.5 font-mono text-[13px] text-slate-100';
?>
<section id="install" class="scroll-mt-44 rounded-2xl bg-[#16223a] p-5 ring-1 ring-white/[0.06] md:p-6" data-uk-aside>
    <<?= $hx; ?> class="text-lg font-black text-slate-100">یک بار نصب، بعد فقط کپی</<?= $hx; ?>>
    <div class="mt-4 grid gap-4 text-sm leading-7 text-slate-300 md:grid-cols-2 md:gap-8">
        <p><b class="block text-slate-100">shadcn/ui داری؟</b>چیزی نصب نکن. نام رنگ‌ها همان است؛ نسخه React را بچسبان و کامپوننت رنگ پروژه خودت را می‌گیرد.</p>
        <p><b class="block text-slate-100">فقط Tailwind 4 داری؟</b>این تم را یک بار زیر <code dir="ltr" class="<?= esc_attr($k); ?>">@import "tailwindcss";</code> بگذار. حالت تیره با کلاس <code dir="ltr" class="<?= esc_attr($k); ?>">dark</code> روی html روشن می‌شود.</p>
    </div>
    <details class="group mt-4 overflow-hidden rounded-xl bg-[#0b1324] ring-1 ring-white/[0.05]"<?= !empty($args['open']) ? ' open' : ''; ?>>
        <summary class="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 text-sm font-bold text-slate-200 [&::-webkit-details-marker]:hidden">
            <svg width="16" height="16" class="shrink-0 transition-transform group-open:-rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
            <span dir="ltr">theme.css</span>
            <button type="button" class="ms-auto inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-bold text-amber-300 hover:bg-white/[0.06]" data-uk-copytext="uk-theme-css">کپی تم</button>
        </summary>
        <pre class="max-h-80 overflow-auto px-4 pb-4 font-mono text-[13px] leading-6 text-slate-300" dir="ltr" tabindex="0"><code id="uk-theme-css"><?= esc_html($css); ?></code></pre>
    </details>
</section>
