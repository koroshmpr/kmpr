<?php
/**
 * Shop — archive layout shared by /shop/ (archive-shop_product.php) and /shop-category/<slug>/ (taxonomy-shop_cat.php).
 * Uses the main query (pagination via template-parts/pagination.php). JSON-LD is printed by inc/shop.php.
 * $args: 'term' (WP_Term|null)
 */
$term     = ($args['term'] ?? null) instanceof WP_Term ? $args['term'] : null;
$s        = kmpr_shop_settings();
$shop_url = kmpr_shop_url();
$title    = $term ? $term->name : ($s['title'] ?: 'فروشگاه');
$intro    = $term ? trim(wp_strip_all_tags(term_description($term))) : (string) ($s['intro'] ?? '');
$terms    = get_terms(array('taxonomy' => 'shop_cat', 'hide_empty' => true, 'orderby' => 'name', 'order' => 'ASC'));
$terms    = is_wp_error($terms) ? array() : $terms;
$paged    = max(1, (int) get_query_var('paged'));
$req_url  = function_exists('kmpr_request_url') ? kmpr_request_url() : home_url('/contact-us/');
$faq      = array_map(function ($r) {
    return array('question' => $r['q'] ?? '', 'answer' => $r['a'] ?? '');
}, (array) ($s['faq'] ?? array()));
$chip     = 'inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap border transition-colors';
$chip_on  = 'bg-secondary border-secondary text-slate-950 font-black';
$chip_off = 'bg-white/[0.04] border-white/10 text-slate-200 hover:border-secondary/40 hover:text-white';
?>

<!-- Hero -->
<section class="relative isolate overflow-hidden pt-14 pb-12 lg:pt-20 lg:pb-16" aria-labelledby="shop-hero-title">
    <div class="absolute inset-0 hero-grid -z-10" aria-hidden="true"></div>
    <div class="aurora w-[34rem] h-[34rem] -top-40 -start-40 bg-secondary/20 -z-10" aria-hidden="true"></div>
    <div class="aurora w-[26rem] h-[26rem] -bottom-40 end-0 bg-indigo-600/20 -z-10 [animation-delay:-6s]" aria-hidden="true"></div>

    <div class="container mx-auto px-4 sm:px-6">
        <nav aria-label="مسیر صفحه" class="mb-8 lg:mb-10" data-aos="fade-down">
            <ol class="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                <li><a href="<?= esc_url(home_url('/')); ?>" class="hover:text-secondary transition-colors">خانه</a></li>
                <li aria-hidden="true">/</li>
                <?php if ($term) : ?>
                    <li><a href="<?= esc_url($shop_url); ?>" class="hover:text-secondary transition-colors"><?= esc_html($s['title'] ?: 'فروشگاه'); ?></a></li>
                    <li aria-hidden="true">/</li>
                <?php endif; ?>
                <li class="text-slate-200" aria-current="page"><?= esc_html($title); ?></li>
            </ol>
        </nav>

        <div class="max-w-[48rem]">
            <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary/15 border border-secondary/25 text-secondary text-xs font-black mb-6" data-aos="fade-up">
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H2"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>
                محصولات آماده · نصب و پشتیبانی کامل
            </span>
            <h1 id="shop-hero-title" class="text-[2.1rem] leading-[1.35] sm:text-5xl sm:leading-[1.3] xl:text-6xl xl:leading-[1.25] font-black text-white tracking-tight" data-split>
                <?= esc_html($title); ?><?php if ($paged > 1) : ?><span class="sr-only"> — صفحه <?= esc_html(kmpr_fa_num($paged)); ?></span><?php endif; ?>
            </h1>
            <?php if ($intro) : ?>
                <p class="mt-6 text-base lg:text-lg text-slate-300 leading-loose" data-aos="fade-up" data-aos-delay="200"><?= esc_html($intro); ?></p>
            <?php endif; ?>
            <div class="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3" data-aos="fade-up" data-aos-delay="300">
                <a href="#how-to-buy" class="inline-flex items-center justify-center gap-2 min-h-11 px-7 py-3.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors">
                    <svg width="18" height="18" class="shrink-0 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>
                    خرید بدون درگاه؛ چطور؟
                </a>
                <a href="<?= esc_url($req_url); ?>" class="inline-flex items-center justify-center gap-2 min-h-11 px-7 py-3.5 rounded-full text-secondary hover:text-amber-300 text-sm font-black whitespace-nowrap transition-colors">
                    پروژه اختصاصی می‌خواهید؟
                    <svg width="16" height="16" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>
                </a>
            </div>
        </div>
    </div>
</section>

<!-- Categories + products -->
<section class="relative pb-16 lg:pb-24" aria-label="محصولات">
    <div class="container mx-auto px-4 sm:px-6">
        <?php if ($terms) : ?>
            <nav aria-label="دسته‌بندی محصولات" class="-mx-4 sm:mx-0 mb-8 lg:mb-10">
                <ul class="flex sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible px-4 sm:px-0 pb-2 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <li class="shrink-0"><a href="<?= esc_url($shop_url); ?>" class="<?= esc_attr($chip . ' ' . (!$term ? $chip_on : $chip_off)); ?>"<?= !$term ? ' aria-current="page"' : ''; ?>>همه محصولات</a></li>
                    <?php foreach ($terms as $t) :
                        $on = $term && $term->term_id === $t->term_id; ?>
                        <li class="shrink-0">
                            <a href="<?= esc_url(get_term_link($t)); ?>" class="<?= esc_attr($chip . ' ' . ($on ? $chip_on : $chip_off)); ?>"<?= $on ? ' aria-current="page"' : ''; ?>>
                                <?= esc_html($t->name); ?>
                                <span class="text-xs <?= $on ? 'text-slate-900' : 'text-slate-400'; ?>"><?= esc_html(kmpr_fa_num($t->count)); ?></span>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </nav>
        <?php endif; ?>

        <?php if (have_posts()) : ?>
            <ul class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6" role="list" data-stagger="80">
                <?php while (have_posts()) :
                    the_post();
                    $product = kmpr_shop_product(get_post());
                    if (!$product) {
                        continue;
                    } ?>
                    <li data-aos="fade-up"><?php get_template_part('template-parts/shop/card', null, array('product' => $product, 'size' => 'md', 'heading' => 'h2')); ?></li>
                <?php endwhile; ?>
            </ul>
            <?php get_template_part('template-parts/pagination'); ?>
        <?php else : ?>
            <!-- Empty state (products are added later) -->
            <div class="relative overflow-hidden rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 sm:px-12 sm:py-20 text-center">
                <div class="mx-auto size-16 rounded-2xl bg-secondary/10 border border-secondary/25 text-secondary flex items-center justify-center">
                    <svg width="30" height="30" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h18l-1.5 11h-15z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/></svg>
                </div>
                <h2 class="mt-6 text-2xl sm:text-3xl font-black text-white">
                    <?= $term ? 'محصولات این دسته به‌زودی اینجا قرار می‌گیرند' : 'قفسه‌ها در حال چیده شدن است'; ?>
                </h2>
                <p class="mt-4 max-w-[36rem] mx-auto text-sm sm:text-base text-slate-300 leading-loose">
                    محصولات آماده (سایت فروشگاهی، سایت شرکتی و پلاگین‌های وردپرس) به‌زودی با دموی زنده منتشر می‌شوند. اگر همین حالا چیزی لازم دارید، پیام بدهید یا تماس بگیرید؛ نسخه مناسب کسب‌وکارتان را پیشنهاد می‌دهم.
                </p>
                <?php get_template_part('template-parts/shop/channels', null, array('class' => 'mt-8 flex flex-wrap justify-center gap-2')); ?>
                <a href="<?= esc_url($req_url); ?>" class="mt-4 inline-flex items-center justify-center gap-2 min-h-11 px-8 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors">
                    ثبت درخواست پروژه
                </a>
                <?php if ($term) : ?>
                    <p class="mt-6"><a href="<?= esc_url($shop_url); ?>" class="text-sm font-bold text-secondary hover:text-amber-300">مشاهده همه محصولات</a></p>
                <?php endif; ?>
            </div>
        <?php endif; ?>
    </div>
</section>

<?php
get_template_part('template-parts/shop/how-to-buy', null, array('settings' => $s));

get_template_part('template-parts/services/faq', null, array(
    'items'  => $faq,
    'kicker' => 'سوالات متداول خرید',
    'title'  => 'قبل از خرید بپرسید',
    'id'     => 'shop-faq-title',
    'schema' => false,
));
?>

<!-- Custom project CTA -->
<section class="relative py-16 lg:py-24 border-t border-white/10" aria-labelledby="shop-custom-title">
    <div class="container mx-auto px-4 sm:px-6">
        <div class="relative overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center p-6 sm:p-10 lg:p-14 rounded-3xl bg-gradient-to-br from-secondary/15 via-white/[0.02] to-indigo-500/10 border border-secondary/20" data-aos="fade-up">
            <div class="lg:col-span-8">
                <h2 id="shop-custom-title" class="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight">محصول آماده به کارتان نمی‌آید؟</h2>
                <p class="mt-4 text-sm sm:text-base text-slate-300 leading-loose">سایت، فروشگاه یا پلاگین اختصاصی را دقیقاً مطابق نیاز کسب‌وکارتان از صفر طراحی و پیاده می‌کنم. چند سوال کوتاه را جواب دهید تا برآورد زمان و هزینه را دریافت کنید.</p>
            </div>
            <div class="lg:col-span-4 flex lg:justify-end">
                <a href="<?= esc_url($req_url); ?>" class="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-8 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm sm:text-base font-black whitespace-nowrap shadow-[0_10px_40px_-10px] shadow-secondary/60 transition-colors">
                    درخواست پروژه اختصاصی
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>
                </a>
            </div>
        </div>
    </div>
</section>
