<?php
/**
 * Single shop product — conversion-focused product page (no payment gateway: buying = a purchase request).
 * Data: kmpr_shop_product() / kmpr_shop_settings() / kmpr_shop_request_boot() (inc/shop.php). JSON-LD is printed by inc/shop.php.
 * Interactive parts live inside one [data-shop] root (x-ignore until javascript/shop is lazy-loaded by app.js).
 *
 * @package KMPR
 */
if (!function_exists('kmpr_shop_on') || !kmpr_shop_on()) {
    global $wp_query;
    $wp_query->set_404();
    status_header(404);
    nocache_headers();
    include get_query_template('404');
    return;
}

get_header();

while (have_posts()) :
    the_post();
    $p = kmpr_shop_product(get_post());
    if (!$p) {
        continue;
    }
    $s     = kmpr_shop_settings();
    $boot  = kmpr_shop_request_boot($p);
    $plans = (array) ($p['plans'] ?? array());

    // Default plan: the featured one, else the first.
    $def = '';
    foreach ($plans as $pl) {
        if (!empty($pl['featured'])) {
            $def = (string) $pl['key'];
            break;
        }
    }
    if (!$def && $plans) {
        $def = (string) $plans[0]['key'];
    }
    $prices = array('' => (string) $p['price_label']);
    foreach ($plans as $pl) {
        $prices[(string) $pl['key']] = (string) $pl['price_label'];
    }

    $has_demo = !empty($p['demo']['url']) || !empty($p['gallery']);
    $faq      = array();
    foreach (array_merge((array) ($p['faq'] ?? array()), (array) ($s['faq'] ?? array())) as $f) {
        if (!empty($f['q']) && !empty($f['a'])) {
            $faq[] = array('question' => $f['q'], 'answer' => $f['a']);
        }
    }
    $has_log    = !empty($p['changelog']);
    $has_addons = !empty($p['addons']);
    $has_specs = !empty($p['specs']) || !empty($p['version']) || !empty($p['updated']) || !empty($p['delivery']) || !empty($p['support']);

    // In-page nav (page order)
    $nav = array_filter(array(
        'features' => !empty($p['groups']) ? 'امکانات' : '',
        'demo'     => $has_demo ? 'دمو' : '',
        'try'      => !empty($p['tour']) ? 'تستش کن' : '',
        'plans'    => ($plans || !empty($p['includes']) || !empty($p['excludes'])) ? 'پلن‌ها' : '',
        'addons'   => $has_addons ? 'افزودنی‌ها' : '',
        'specs'    => $has_specs ? 'مشخصات' : '',
        'changelog' => $has_log ? 'نسخه‌ها' : '',
        'faq'      => $faq ? 'سوالات' : '',
    ));
    $shop_url = kmpr_shop_url();
    $cat      = $p['cats'][0] ?? null;
    ?>
    <div data-shop x-data x-ignore data-shop-plan="<?= esc_attr($def); ?>" data-shop-prices="<?= esc_attr(wp_json_encode($prices, JSON_UNESCAPED_UNICODE)); ?>">
        <article id="product-<?= (int) $p['id']; ?>" <?php post_class('relative'); ?>>
            <!-- Hero: gallery | buy box -->
            <header class="relative isolate overflow-clip pt-8 pb-14 lg:pt-12 lg:pb-20">
                <div class="absolute inset-0 hero-grid -z-10" aria-hidden="true"></div>
                <div class="aurora w-[34rem] h-[34rem] -top-40 -start-40 bg-secondary/15 -z-10" aria-hidden="true"></div>
                <div class="aurora w-[26rem] h-[26rem] -bottom-40 end-0 bg-indigo-600/15 -z-10 [animation-delay:-6s]" aria-hidden="true"></div>

                <div class="container mx-auto px-4 sm:px-6">
                    <nav aria-label="مسیر صفحه" class="mb-6 lg:mb-8">
                        <ol class="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                            <li><a href="<?= esc_url(home_url('/')); ?>" class="inline-flex items-center min-h-8 hover:text-secondary transition-colors">خانه</a></li>
                            <li aria-hidden="true">/</li>
                            <li><a href="<?= esc_url($shop_url); ?>" class="inline-flex items-center min-h-8 hover:text-secondary transition-colors"><?= esc_html($s['title'] ?: 'فروشگاه'); ?></a></li>
                            <?php if ($cat) : ?>
                                <li aria-hidden="true">/</li>
                                <li><a href="<?= esc_url($cat['url']); ?>" class="inline-flex items-center min-h-8 hover:text-secondary transition-colors"><?= esc_html($cat['name']); ?></a></li>
                            <?php endif; ?>
                            <li aria-hidden="true">/</li>
                            <li class="text-slate-200 truncate max-w-[14rem] sm:max-w-none" aria-current="page"><?= esc_html($p['title']); ?></li>
                        </ol>
                    </nav>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                        <div class="lg:col-span-7 min-w-0 lg:sticky lg:top-28">
                            <?php get_template_part('template-parts/shop/gallery', null, array('product' => $p)); ?>
                        </div>
                        <div class="lg:col-span-5 min-w-0">
                            <?php get_template_part('template-parts/shop/buybox', null, array(
                                'product'      => $p,
                                'boot'         => $boot,
                                'settings'     => $s,
                                'has_demo'     => $has_demo,
                                'default_plan' => $def,
                            )); ?>
                        </div>
                    </div>
                </div>
            </header>

            <?php
            get_template_part('template-parts/shop/section-nav', null, array('items' => $nav));
            get_template_part('template-parts/shop/groups', null, array('product' => $p));
            get_template_part('template-parts/shop/demo', null, array('product' => $p));
            get_template_part('template-parts/shop/tour', null, array('product' => $p));
            ?>

            <?php if (!empty($p['content_has'])) : ?>
                <section class="relative py-16 lg:py-24 border-t border-white/10" aria-label="<?= esc_attr('معرفی کامل ' . $p['title']); ?>">
                    <div class="container mx-auto px-4 sm:px-6">
                        <div class="srv-prose prose prose-invert prose-slate prose-base lg:prose-lg max-w-[48rem] mx-auto">
                            <?php the_content(); ?>
                        </div>
                    </div>
                </section>
            <?php endif; ?>

            <?php
            get_template_part('template-parts/shop/plans', null, array('product' => $p));
            get_template_part('template-parts/shop/addons', null, array('product' => $p));
            get_template_part('template-parts/shop/specs', null, array('product' => $p));
            get_template_part('template-parts/shop/changelog', null, array('product' => $p));
            get_template_part('template-parts/shop/how-to-buy', null, array(
                'settings' => $s,
                'channels' => (array) ($boot['channels'] ?? array()),
                'cta'      => true,
                'id'       => 'shop-how-title',
            ));
            get_template_part('template-parts/services/proof', null, array(
                'ids'    => (array) ($p['portfolio_ids'] ?? array()),
                'kicker' => 'ساخته‌شده با همین محصول',
                'title'  => 'پروژه‌های واقعی',
                'id'     => 'shop-proof-title',
            ));
            if ($faq) {
                echo '<div id="faq" class="scroll-mt-32 lg:scroll-mt-40">';
                get_template_part('template-parts/services/faq', null, array(
                    'items'  => $faq,
                    'kicker' => 'سوالات متداول',
                    'title'  => 'قبل از خرید بدانید',
                    'id'     => 'shop-faq-title',
                    'schema' => false,
                ));
                echo '</div>';
            }
            get_template_part('template-parts/shop/related', null, array('product' => $p));
            ?>
        </article>

        <?php
        get_template_part('template-parts/shop/mobile-bar', null, array('product' => $p));
        get_template_part('template-parts/shop/request', null, array('product' => $p));
        ?>
    </div>
    <?php
endwhile;

get_footer();
