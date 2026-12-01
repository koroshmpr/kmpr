<?php
/**
 * /tailwind-components/ — copyable Tailwind components (see inc/ui-kit.php).
 * Without JS: every preview and its code are visible. With JS: preview/code tabs, device widths, copy button,
 * iframes sized to their content.
 *
 * @package KMPR
 */

$items = kmpr_uikit_items();
$cats  = kmpr_uikit_cats();
$css   = get_template_directory_uri() . '/public/css/ui-kit.css';
$cssf  = get_template_directory() . '/public/css/ui-kit.css';
$css  .= '?ver=' . (file_exists($cssf) ? filemtime($cssf) : KMPR_VERSION);
$by    = array();
foreach ($items as $c) {
    $by[$c['cat']][] = $c;
}
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
$doc = function ($html) use ($css) {
    return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="' . esc_url($css) . '"><style>body{margin:0}</style></head><body class="font-sans antialiased">' . $html . '</body></html>';
};
$cat_i = 0;

get_header();
?>
<div class="uk">
    <header class="uk-hero mx-auto max-w-6xl px-4 pt-28 pb-10 md:pt-36">
        <p class="text-sm font-bold text-amber-400">رایگان · فارسی · راست‌چین</p>
        <h1 class="mt-3 text-3xl font-black leading-tight text-slate-100 md:text-5xl"><?= esc_html(kmpr_uikit_seo()['title']); ?></h1>
        <p class="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            <?= esc_html(kmpr_fa_num(count($items))); ?> کامپوننت آماده که در پروژه‌های خودم استفاده می‌کنم: پیش‌نمایش زنده را در اندازه موبایل و دسکتاپ ببین، کد را کپی کن و در پروژه Tailwind خودت بچسبان. اسلایدرها و منوی موبایل بدون جاوااسکریپت کار می‌کنند.
        </p>
        <nav class="mt-7 flex flex-wrap gap-2" aria-label="دسته کامپوننت‌ها">
            <?php foreach ($cats as $key => $cat) : if (empty($by[$key])) { continue; } ?>
                <a href="#cat-<?= esc_attr($key); ?>" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.04] px-5 py-2 text-sm font-bold text-slate-200 hover:border-amber-400/60 hover:text-amber-300"><?= esc_html($cat[0]); ?> <span class="text-xs text-slate-400"><?= esc_html(kmpr_fa_num(count($by[$key]))); ?></span></a>
            <?php endforeach; ?>
        </nav>
        <p class="mt-5 text-xs leading-6 text-slate-400">سازگار با Tailwind CSS نسخه ۴ (اکثر کلاس‌ها در نسخه ۳ هم کار می‌کنند). استفاده در پروژه‌های شخصی و تجاری آزاد است.</p>
    </header>

    <?php foreach ($cats as $key => $cat) :
        if (empty($by[$key])) {
            continue;
        }
        $cat_i++; ?>
        <section id="cat-<?= esc_attr($key); ?>" class="mx-auto max-w-6xl scroll-mt-24 px-4 py-8" aria-labelledby="cat-<?= esc_attr($key); ?>-h">
            <h2 id="cat-<?= esc_attr($key); ?>-h" class="text-2xl font-black text-slate-100 md:text-3xl">کامپوننت <?= esc_html($cat[0]); ?></h2>
            <p class="mt-2 text-sm text-slate-400"><?= esc_html($cat[1]); ?></p>
            <div class="mt-6 grid gap-8">
                <?php foreach ($by[$key] as $c) : $id = 'c-' . $c['slug']; ?>
                    <article id="<?= esc_attr($id); ?>" class="uk-item scroll-mt-24 overflow-hidden rounded-3xl border border-white/10 bg-slate-900/60" data-uk>
                        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 md:px-5">
                            <div class="min-w-0">
                                <h3 class="font-black text-slate-100"><?= esc_html($c['title']); ?></h3>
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
                                <iframe class="block w-full" style="height:360px" loading="lazy" title="پیش‌نمایش <?= esc_attr($c['title']); ?>" srcdoc="<?= esc_attr($doc($c['html'])); ?>"></iframe>
                            </div>
                        </div>
                        <div class="uk-code" data-uk-pane="code">
                            <pre class="max-h-[28rem] overflow-auto p-4 text-xs leading-6 text-slate-200 md:p-5" dir="ltr" tabindex="0"><code data-uk-src><?= esc_html($c['html']); ?></code></pre>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>
        </section>
        <?php if ($cat_i === 2 && $support) : ?>
            <div class="mx-auto max-w-3xl px-4 py-6"><?php kmpr_am_render_support_card('uikit'); ?></div>
        <?php endif; ?>
    <?php endforeach; ?>

    <section class="mx-auto max-w-6xl px-4 pt-6 pb-16" aria-labelledby="uk-end-h">
        <div class="grid items-center gap-6 rounded-3xl border border-white/10 bg-gradient-to-l from-amber-500/10 to-transparent p-6 md:grid-cols-[1fr_auto] md:p-8">
            <div>
                <h2 id="uk-end-h" class="text-xl font-black text-slate-100 md:text-2xl">این کامپوننت‌ها به کارت آمد؟</h2>
                <p class="mt-2 text-sm leading-7 text-slate-300">اگر به دردت خورد، با یک قهوه حمایت کن تا کامپوننت‌های بیشتری اضافه کنم. اگر هم سایت کامل و اختصاصی می‌خواهی، با هم بسازیمش.</p>
            </div>
            <?php $req = function_exists('kmpr_request_url') ? kmpr_request_url() : home_url('/contact-us/'); ?>
            <a href="<?= esc_url($req); ?>" class="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-white/20 px-7 py-3.5 font-bold text-slate-100 hover:bg-white/10">درخواست طراحی سایت</a>
        </div>
        <?php if ($support) : ?>
            <div class="mx-auto mt-8 max-w-3xl"><?php kmpr_am_render_support_card('uikit-end', true); ?></div>
        <?php endif; ?>
    </section>
</div>
<script>
(function () {
    var fit = function (f) {
        try { var d = f.contentDocument; if (d && d.body) f.style.height = Math.max(80, Math.ceil(d.body.getBoundingClientRect().height)) + 'px'; } catch (e) {}
    };
    document.querySelectorAll('[data-uk]').forEach(function (el) {
        var tools = el.querySelector('[data-uk-tools]'), frame = el.querySelector('iframe'), box = el.querySelector('[data-uk-frame]');
        var panes = el.querySelectorAll('[data-uk-pane]'), code = el.querySelector('[data-uk-src]'), label = el.querySelector('[data-uk-copy-label]');
        tools.hidden = false;
        var show = function (name) {
            panes.forEach(function (p) { p.hidden = p.getAttribute('data-uk-pane') !== name; });
            el.querySelectorAll('[data-uk-tab]').forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-uk-tab') === name)); });
            el.querySelector('[data-uk-devices]').hidden = name !== 'preview';
        };
        show('preview');
        frame.addEventListener('load', function () {
            fit(frame);
            try { new ResizeObserver(function () { fit(frame); }).observe(frame.contentDocument.body); } catch (e) {}
        });
        el.addEventListener('click', function (e) {
            var t = e.target.closest('[data-uk-tab]');
            if (t) return show(t.getAttribute('data-uk-tab'));
            var d = e.target.closest('[data-uk-w]');
            if (d) {
                var w = +d.getAttribute('data-uk-w');
                box.style.maxWidth = w ? w + 'px' : '';
                el.querySelectorAll('[data-uk-w]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === d)); });
                setTimeout(function () { fit(frame); }, 320);
                return;
            }
            if (e.target.closest('[data-uk-copy]')) {
                var txt = code.textContent, done = function () { label.textContent = 'کپی شد ✓'; setTimeout(function () { label.textContent = 'کپی کد'; }, 1800); };
                var legacy = function () {
                    var a = document.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
                    var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove();
                    if (ok) done(); else { show('code'); var r = document.createRange(); r.selectNodeContents(code); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); label.textContent = 'Ctrl+C بزن'; }
                };
                if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
            }
        });
    });
})();
</script>
<?php
get_footer();
