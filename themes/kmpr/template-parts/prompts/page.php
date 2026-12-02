<?php
/**
 * /ai-prompts/ — ready-made AI prompts (see inc/prompts.php). Two columns: prompts | sticky sidebar with the
 * coffee support card. Without JS every prompt is visible and selectable; with JS: search, category filter, copy.
 *
 * @package KMPR
 */

$data    = kmpr_prompts_data();
$cats    = $data['cats'];
$items   = $data['items'];
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
$count   = array();
foreach ($items as $p) {
    $count[$p['cat']] = ($count[$p['cat']] ?? 0) + 1;
}
// [placeholder] → highlighted <mark>, everything else escaped
$fmt = function ($text) {
    return preg_replace('/\[([^\]\n]{1,60})\]/u', '<mark class="rounded bg-amber-400/20 px-1 text-amber-200">[$1]</mark>', esc_html($text));
};
$chip = 'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-bold transition-colors border-white/15 bg-white/[0.04] text-slate-200 hover:border-amber-400/60 aria-pressed:border-amber-400 aria-pressed:bg-amber-400 aria-pressed:text-slate-950';

get_header();
?>
<div class="mx-auto max-w-6xl px-4 pt-28 pb-16 md:pt-36">
    <header>
        <p class="text-sm font-bold text-amber-400">رایگان · فارسی · کپی با یک کلیک</p>
        <h1 class="mt-3 text-3xl font-black leading-tight text-slate-100 md:text-5xl"><?= esc_html(kmpr_prompts_seo()['title']); ?></h1>
        <p class="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg"><?= esc_html(kmpr_fa_num(count($items))); ?> پرامپت که خودم هر روز با ChatGPT، Claude و Gemini استفاده می‌کنم. جاهای <mark class="rounded bg-amber-400/20 px-1 text-amber-200">[داخل کروشه]</mark> را با اطلاعات خودت عوض کن؛ هرچه دقیق‌تر بنویسی، جواب بهتری می‌گیری.</p>
    </header>

    <div class="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="pr-list-h" class="min-w-0">
            <h2 id="pr-list-h" class="sr-only">فهرست پرامپت‌ها</h2>
            <div class="flex flex-col gap-3" data-pr-tools hidden>
                <label class="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-4 focus-within:border-amber-400/60">
                    <svg width="18" height="18" class="shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
                    <span class="sr-only">جستجو در پرامپت‌ها</span>
                    <input type="search" data-pr-q placeholder="جستجو: مثلاً سئو، باگ، ایمیل…" class="min-w-0 flex-1 bg-transparent py-3 text-base text-slate-100 outline-none placeholder:text-slate-500" autocomplete="off">
                </label>
                <div class="flex flex-wrap gap-2" role="group" aria-label="دسته پرامپت‌ها">
                    <button type="button" class="<?= esc_attr($chip); ?>" data-pr-cat="" aria-pressed="true">همه <span class="text-xs opacity-70"><?= esc_html(kmpr_fa_num(count($items))); ?></span></button>
                    <?php foreach ($cats as $key => $c) : if (empty($count[$key])) { continue; } ?>
                        <button type="button" class="<?= esc_attr($chip); ?>" data-pr-cat="<?= esc_attr($key); ?>" aria-pressed="false"><?= esc_html($c[0]); ?> <span class="text-xs opacity-70"><?= esc_html(kmpr_fa_num($count[$key])); ?></span></button>
                    <?php endforeach; ?>
                </div>
            </div>
            <p class="mt-6 hidden rounded-2xl border border-white/10 p-6 text-center text-slate-300" data-pr-empty>پرامپتی با این عبارت پیدا نشد.</p>
            <div class="mt-6 grid gap-5">
                <?php foreach ($items as $i => $p) : $cat = $cats[$p['cat']] ?? array('', ''); ?>
                    <article id="p-<?= (int) $i + 1; ?>" class="scroll-mt-24 rounded-3xl border border-white/10 bg-slate-900/60 p-5 md:p-6" data-pr data-cat="<?= esc_attr($p['cat']); ?>">
                        <div class="flex flex-wrap items-start justify-between gap-3">
                            <div class="min-w-0">
                                <span class="rounded-full bg-white/[0.06] px-3 py-1 text-xs font-bold text-slate-300"><?= esc_html($cat[0]); ?></span>
                                <h3 class="mt-3 text-lg font-black text-slate-100"><?= esc_html($p['title']); ?></h3>
                                <p class="mt-1 text-sm leading-7 text-slate-400"><?= esc_html($p['desc']); ?></p>
                            </div>
                            <button type="button" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-amber-400 px-5 py-2 text-sm font-black text-slate-950 hover:bg-amber-300" data-pr-copy hidden>
                                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                                <span data-pr-label>کپی پرامپت</span>
                            </button>
                        </div>
                        <div class="mt-4 whitespace-pre-wrap rounded-2xl bg-slate-950/70 p-4 text-sm leading-7 text-slate-200 ring-1 ring-white/5"<?= preg_match('/^[A-Za-z]/', $p['text']) ? ' dir="ltr"' : ''; ?> data-pr-text><?= $fmt($p['text']); // phpcs:ignore -- escaped in $fmt ?></div>
                    </article>
                    <?php if ($i === 5 && $support) : ?>
                        <div class="lg:hidden"><?php kmpr_am_render_support_card('prompts-inline', true); ?></div>
                    <?php endif; ?>
                <?php endforeach; ?>
            </div>
        </section>

        <aside class="grid gap-5 lg:sticky lg:top-24" aria-label="حمایت و ابزارهای دیگر">
            <?php if ($support) {
                kmpr_am_render_support_card('prompts', true);
            } ?>
            <?php if (function_exists('kmpr_uikit_on') && kmpr_uikit_on()) : ?>
                <a href="<?= esc_url(kmpr_uikit_url()); ?>" class="group rounded-3xl border border-white/10 bg-slate-900/60 p-5 hover:border-sky-400/50">
                    <span class="text-2xl" aria-hidden="true">🧩</span>
                    <b class="mt-2 block text-slate-100 group-hover:text-sky-300">کامپوننت‌های آماده Tailwind</b>
                    <span class="mt-1 block text-sm leading-7 text-slate-400">هدر، هیرو، اسلایدر، کارت و فوتر فارسی؛ پیش‌نمایش و کپی کد.</span>
                </a>
            <?php endif; ?>
            <div class="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
                <b class="block text-slate-100">چطور پرامپت بهتری بنویسم؟</b>
                <ul class="mt-3 space-y-2 text-sm leading-7 text-slate-400">
                    <li>نقش بده: «تو یک … هستی».</li>
                    <li>زمینه بده: مخاطب، هدف و محدودیت‌ها.</li>
                    <li>قالب خروجی را بگو: جدول، فهرست، کد.</li>
                    <li>بخواه اگر چیزی کم است، اول بپرسد.</li>
                </ul>
            </div>
        </aside>
    </div>
</div>
<script>
(function () {
    var cards = [].slice.call(document.querySelectorAll('[data-pr]')), q = document.querySelector('[data-pr-q]'), empty = document.querySelector('[data-pr-empty]');
    var tools = document.querySelector('[data-pr-tools]'); if (tools) tools.hidden = false;
    var cat = '';
    var norm = function (s) { return (s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').toLowerCase(); };
    var apply = function () {
        var term = norm(q.value.trim()), n = 0;
        cards.forEach(function (c) {
            var ok = (!cat || c.getAttribute('data-cat') === cat) && (!term || norm(c.textContent).indexOf(term) >= 0);
            c.hidden = !ok; if (ok) n++;
        });
        empty.classList.toggle('hidden', n > 0);
    };
    q.addEventListener('input', apply);
    document.querySelectorAll('[data-pr-cat]').forEach(function (b) {
        b.addEventListener('click', function () {
            cat = b.getAttribute('data-pr-cat');
            document.querySelectorAll('[data-pr-cat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            apply();
        });
    });
    cards.forEach(function (c) {
        var btn = c.querySelector('[data-pr-copy]'), label = c.querySelector('[data-pr-label]'), box = c.querySelector('[data-pr-text]');
        btn.hidden = false;
        btn.addEventListener('click', function () {
            var txt = box.textContent, done = function () { label.textContent = 'کپی شد ✓'; setTimeout(function () { label.textContent = 'کپی پرامپت'; }, 1800); };
            var legacy = function () {
                var a = document.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
                var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove();
                if (ok) done(); else { var r = document.createRange(); r.selectNodeContents(box); var s = getSelection(); s.removeAllRanges(); s.addRange(r); label.textContent = 'Ctrl+C بزن'; }
            };
            if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
        });
    });
})();
</script>
<?php
get_footer();
