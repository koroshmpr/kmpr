<?php
/**
 * /tailwind-components/{slug}/ — one component on its own indexable page:
 * breadcrumb, H1, live preview + code + copy, how to use it, related components, coffee support card.
 *
 * @package KMPR
 */

$cur     = kmpr_vpage_live();
$c       = $cur['item'];
$cats    = kmpr_uikit_cats();
$cat     = $cats[$c['cat']] ?? array('کامپوننت', '');
$seo     = kmpr_uikit_item_seo($c);
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
$no_js   = strpos($c['html'], '<script') === false;
$has_css = strpos($c['html'], '<style') !== false;

get_header();
?>
<article class="mx-auto max-w-6xl px-4 pt-28 pb-16 md:pt-36" aria-labelledby="uk-h1">
    <header>
        <?php kmpr_vpage_breadcrumb('uikit', $c); ?>
        <p class="mt-6 text-sm font-bold text-amber-400">کامپوننت <?= esc_html($cat[0]); ?> · Tailwind CSS · فارسی و راست‌چین</p>
        <h1 id="uk-h1" class="mt-3 text-3xl font-black leading-tight text-slate-100 md:text-4xl"><?= esc_html($seo[0]); ?></h1>
        <p class="mt-4 max-w-3xl text-base leading-8 text-slate-300"><?= esc_html($c['desc']); ?></p>
    </header>

    <div class="mt-8">
        <?php get_template_part('template-parts/ui-kit/item', null, array('c' => $c, 'heading' => 'h2', 'link' => false, 'height' => 480)); ?>
    </div>

    <div class="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="uk-how-h" class="rounded-3xl border border-white/10 bg-slate-900/60 p-6">
            <h2 id="uk-how-h" class="text-xl font-black text-slate-100">چطور از این کامپوننت استفاده کنم؟</h2>
            <ol class="mt-4 list-[persian] space-y-3 ps-5 text-sm leading-7 text-slate-300 marker:font-black marker:text-amber-400">
                <li>با دکمه «کپی کد» کد را بردار و در فایل HTML، قالب وردپرس، یا کامپوننت React/Vue (با تبدیل <code dir="ltr" class="rounded bg-white/10 px-1">class</code> به <code dir="ltr" class="rounded bg-white/10 px-1">className</code>) بچسبان.</li>
                <li>پروژه باید Tailwind CSS داشته باشد؛ کلاس‌ها با نسخه ۴ نوشته شده‌اند و بیشترشان در نسخه ۳ هم کار می‌کنند.</li>
                <li>برای سایت فارسی، روی تگ <code dir="ltr" class="rounded bg-white/10 px-1">html</code> ویژگی <code dir="ltr" class="rounded bg-white/10 px-1">dir="rtl"</code> بگذار؛ فاصله‌ها با کلاس‌های منطقی (ms، me، start، end) نوشته شده‌اند و در هر دو جهت درست می‌مانند.</li>
                <li>متن‌ها، رنگ‌ها و تصویرهای نمونه را با محتوای خودت عوض کن.</li>
            </ol>
            <ul class="mt-5 flex flex-wrap gap-2 text-xs font-bold">
                <?php if ($no_js) : ?><li class="rounded-full bg-emerald-400/10 px-3 py-1.5 text-emerald-300">بدون جاوااسکریپت</li><?php endif; ?>
                <li class="rounded-full bg-sky-400/10 px-3 py-1.5 text-sky-300">ریسپانسیو</li>
                <li class="rounded-full bg-violet-400/10 px-3 py-1.5 text-violet-300">راست‌چین (RTL)</li>
                <?php if ($has_css) : ?><li class="rounded-full bg-amber-400/10 px-3 py-1.5 text-amber-300">یک keyframes کوچک کنار کد</li><?php endif; ?>
            </ul>
        </section>
        <aside aria-label="حمایت">
            <?php if ($support) {
                kmpr_am_render_support_card('uikit-item', true);
            } ?>
        </aside>
    </div>

    <section class="mt-12" aria-labelledby="uk-rel-h">
        <h2 id="uk-rel-h" class="text-xl font-black text-slate-100">کامپوننت‌های مرتبط</h2>
        <ul class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <?php foreach (kmpr_uikit_related($c) as $r) : ?>
                <li>
                    <a href="<?= esc_url(kmpr_uikit_item_url($r)); ?>" class="block h-full rounded-2xl border border-white/10 bg-slate-900/60 p-4 hover:border-amber-400/50">
                        <span class="text-xs font-bold text-slate-400"><?= esc_html($cats[$r['cat']][0] ?? ''); ?></span>
                        <b class="mt-1 block text-slate-100"><?= esc_html($r['title']); ?></b>
                        <span class="mt-1 line-clamp-2 block text-xs leading-6 text-slate-400"><?= esc_html($r['desc']); ?></span>
                    </a>
                </li>
            <?php endforeach; ?>
        </ul>
        <a href="<?= esc_url(kmpr_vpage_url('uikit')); ?>" class="mt-6 inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-white/20 px-6 py-2.5 text-sm font-bold text-slate-100 hover:bg-white/10">همه <?= esc_html(kmpr_fa_num(count(kmpr_uikit_items()))); ?> کامپوننت</a>
    </section>
</article>
<?php
get_template_part('template-parts/ui-kit/script');
get_footer();
