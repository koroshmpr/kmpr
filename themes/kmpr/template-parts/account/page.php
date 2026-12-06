<?php
/**
 * /account/ — visitor account page (sign in / sign up / reset, profile, friends, security, shop purchase requests).
 * The UI is rendered by public/js/account.js into [data-acct-page]; this shell keeps a semantic, no-JS fallback.
 *
 * @package KMPR
 */

get_header();
// «درخواست‌های خرید من» (javascript/account/shop.js): only for a signed-in user while the shop is on.
$ka_shop = is_user_logged_in() && function_exists('kmpr_shop_on') && kmpr_shop_on() && function_exists('kmpr_shop_url');
?>
<section class="ka-page" aria-labelledby="ka-page-title">
    <div class="ka-page__in">
        <h1 id="ka-page-title" class="ka-page__h"><?= is_user_logged_in() ? 'حساب کاربری من' : 'ورود یا ساخت حساب'; ?></h1>
        <p class="ka-page__lead">با یک حساب، امتیازها، پیشرفت بازی‌ها، درس‌های خوانده‌شده و اشتراکت روی همه دستگاه‌ها یکی می‌شود.</p>
        <div data-acct-page<?php if ($ka_shop) : ?> data-shop-requests="<?= esc_url(rest_url('kmpr/v1/shop/my-requests')); ?>" data-shop-url="<?= esc_url(kmpr_shop_url()); ?>"<?php endif; ?>>
            <noscript><p class="ka-note">برای ورود، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
        </div>
    </div>
</section>
<?php
get_footer();
