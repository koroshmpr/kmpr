<?php
/**
 * Shop — wp-admin: «فروشگاه» options sub-page, product ACF field group, product list columns,
 * «درخواست‌های خرید» menu link (project_request list filtered by type shop, see inc/project-requests.php).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* =========================================================================
 * Options sub-page «فروشگاه» (under «تنظیمات سایت»)
 * ====================================================================== */

add_action('acf/init', function () {
    if (function_exists('acf_add_options_sub_page')) {
        acf_add_options_sub_page(array(
            'page_title'  => 'تنظیمات فروشگاه',
            'menu_title'  => 'فروشگاه',
            'menu_slug'   => 'acf-options-shop',
            'parent_slug' => 'acf-options-theme-settings',
        ));
    }
}, 20);

add_action('acf/include_fields', 'kmpr_shop_register_fields', 20);

function kmpr_shop_register_fields()
{
    if (!function_exists('acf_add_local_field_group') || !function_exists('kmpr_acf')) {
        return;
    }
    $d = kmpr_shop_defaults();

    /* ---------- Shop settings ---------- */
    acf_add_local_field_group(array(
        'key'      => 'group_kmpr_shop_settings',
        'title'    => 'فروشگاه',
        'fields'   => array(
            kmpr_acf_tab('field_kmpr_shop_tab_general', 'عمومی'),
            kmpr_acf('field_kmpr_shop_on', 'shop_on', 'فروشگاه فعال باشد', 'true_false', array('ui' => 1, 'default_value' => 1,
                'instructions' => 'خاموش: صفحه‌های /shop/ و دسته‌ها و محصولات ۴۰۴ می‌دهند، از نقشه سایت حذف می‌شوند و همه لینک‌ها و بخش‌های محصول در سایت پنهان می‌شوند.')),
            kmpr_acf('field_kmpr_shop_title', 'shop_title', 'عنوان فروشگاه (H1 و عنوان سئو)', 'text', array('default_value' => $d['shop_title'], 'wrapper' => array('width' => 50))),
            kmpr_acf('field_kmpr_shop_hours', 'shop_hours', 'ساعات پاسخگویی', 'text', array('default_value' => $d['shop_hours'], 'wrapper' => array('width' => 50))),
            kmpr_acf('field_kmpr_shop_intro', 'shop_intro', 'معرفی کوتاه (زیر تیتر و توضیحات متا)', 'textarea', array('rows' => 3, 'new_lines' => '', 'default_value' => $d['shop_intro'])),
            kmpr_acf('field_kmpr_shop_phone', 'shop_phone', 'شماره تماس فروش', 'text', array('wrapper' => array('width' => 50),
                'instructions' => 'خالی = شماره «تماس و شبکه‌های اجتماعی».')),
            kmpr_acf('field_kmpr_shop_bale', 'shop_bale', 'لینک پیام‌رسان بله', 'url', array('wrapper' => array('width' => 50), 'placeholder' => 'https://ble.ir/username',
                'instructions' => 'خالی = گزینه بله نمایش داده نمی‌شود.')),
            kmpr_acf('field_kmpr_shop_request_note', 'shop_request_note', 'یادداشت فرم درخواست خرید', 'text', array('default_value' => $d['shop_request_note'],
                'instructions' => 'زیر فرم درخواست نمایش داده می‌شود.')),

            kmpr_acf_tab('field_kmpr_shop_tab_steps', 'مراحل خرید و تضمین‌ها'),
            kmpr_acf('field_kmpr_shop_steps', 'shop_steps', 'مراحل خرید', 'textarea', array('rows' => 6, 'new_lines' => '', 'default_value' => $d['shop_steps'],
                'instructions' => 'هر خط یک مرحله: «عنوان | توضیح».')),
            kmpr_acf('field_kmpr_shop_guarantees', 'shop_guarantees', 'تضمین‌ها و نکات اعتمادساز', 'textarea', array('rows' => 5, 'new_lines' => '', 'default_value' => $d['shop_guarantees'],
                'instructions' => 'هر خط یک مورد کوتاه.')),

            kmpr_acf_tab('field_kmpr_shop_tab_faq', 'سوالات خرید'),
            kmpr_acf('field_kmpr_shop_faq', 'shop_faq', 'سوالات متداول خرید', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن سوال',
                'instructions' => 'سوالات عمومی خرید (پرداخت، پشتیبانی، تحویل، مالکیت). خالی بماند = سوالات پیش‌فرض نمایش داده می‌شود.',
                'sub_fields' => array(
                    array('key' => 'field_kmpr_shop_faq_q', 'name' => 'q', 'label' => 'سوال', 'type' => 'text'),
                    array('key' => 'field_kmpr_shop_faq_a', 'name' => 'a', 'label' => 'پاسخ', 'type' => 'textarea', 'rows' => 3, 'new_lines' => ''),
                ),
            )),

            kmpr_acf_tab('field_kmpr_shop_tab_rm', 'نقشه راه'),
            kmpr_acf('field_kmpr_shop_rm_digest', 'shop_rm_digest', 'گزارش هفتگی نقشه راه در تلگرام', 'true_false', array('ui' => 1, 'default_value' => 1,
                'instructions' => 'شنبه‌ها حدود ساعت ۱۰ (وقت تهران)، اگر تغییر تازه‌ای در صندوق محصولات باشد یا وقت بازبینی قیمت رسیده باشد، یک پیام خلاصه در تلگرام می‌آید. اتصال مخزن‌ها و کلید امضا: «فروشگاه → نقشه راه و اتصال».')),

            kmpr_acf_tab('field_kmpr_shop_tab_adv', 'پیشرفته'),
            kmpr_acf('field_kmpr_shop_seed_ver', 'shop_seed_ver', 'نسخه محتوای اولیه', 'text', array('wrapper' => array('width' => 50),
                'instructions' => 'با تغییر این مقدار، محصولاتِ فایل inc/data/shop-products.json که هنوز در سایت نیستند (بر اساس نامک) دوباره وارد می‌شوند. محصولات موجود هرگز بازنویسی نمی‌شوند.')),
        ),
        'location' => array(array(array('param' => 'options_page', 'operator' => '==', 'value' => 'acf-options-shop'))),
        'menu_order' => 0,
    ));

    /* ---------- Product fields ---------- */
    $icons = array(
        'store' => 'فروشگاه', 'cart' => 'سبد خرید', 'user' => 'کاربر', 'megaphone' => 'تبلیغات', 'bot' => 'ربات', 'ai' => 'هوش مصنوعی',
        'chart' => 'گزارش و نمودار', 'shield' => 'امنیت', 'bolt' => 'سرعت', 'search' => 'جستجو / سئو', 'mobile' => 'موبایل', 'plug' => 'اتصال / API',
        'message' => 'پیام', 'gift' => 'هدیه / تخفیف', 'code' => 'کد', 'truck' => 'ارسال',
    );
    $sub = function ($parent, $name, $label, $type = 'text', $extra = array()) {
        return array_merge(array('key' => 'field_kmpr_' . $parent . '_' . $name, 'name' => $name, 'label' => $label, 'type' => $type), $extra);
    };
    $f = function ($name, $label, $type = 'text', $extra = array()) {
        return kmpr_acf('field_kmpr_' . $name, $name, $label, $type, $extra);
    };

    acf_add_local_field_group(array(
        'key'      => 'group_kmpr_shop_product',
        'title'    => 'اطلاعات محصول',
        'fields'   => array(
            kmpr_acf_tab('field_kmpr_sp_tab_main', 'خلاصه و قیمت'),
            $f('sp_tagline', 'شعار کوتاه', 'text', array('instructions' => 'یک جمله زیر نام محصول؛ اگر خلاصه نوشته نشود در توضیحات سئو هم استفاده می‌شود.', 'maxlength' => 140)),
            $f('sp_status', 'وضعیت', 'select', array('choices' => kmpr_shop_product_statuses(), 'default_value' => 'available', 'wrapper' => array('width' => 25))),
            $f('sp_sku', 'کد محصول (SKU)', 'text', array('wrapper' => array('width' => 25), 'placeholder' => 'KMPR-STORE-01')),
            $f('sp_version', 'نسخه', 'text', array('wrapper' => array('width' => 25), 'placeholder' => '1.0')),
            $f('sp_updated', 'آخرین به‌روزرسانی', 'date_picker', array('display_format' => 'Y/m/d', 'return_format' => 'Ymd', 'first_day' => 6, 'wrapper' => array('width' => 25))),
            $f('sp_price_mode', 'نحوه نمایش قیمت', 'select', array('choices' => array('from' => 'از … (شروع قیمت)', 'fixed' => 'قیمت ثابت', 'quote' => 'استعلام قیمت'), 'default_value' => 'from', 'wrapper' => array('width' => 34),
                'instructions' => 'اگر قیمت خالی باشد، ارزان‌ترین پلن به‌صورت «از …» نمایش داده می‌شود.')),
            $f('sp_price', 'قیمت (تومان)', 'number', array('min' => 0, 'step' => 1000, 'wrapper' => array('width' => 33))),
            $f('sp_price_old', 'قیمت قبل از تخفیف (تومان)', 'number', array('min' => 0, 'step' => 1000, 'wrapper' => array('width' => 33), 'instructions' => 'فقط اگر بیشتر از قیمت باشد، خط‌خورده و با درصد تخفیف نمایش داده می‌شود.')),
            $f('sp_delivery', 'زمان تحویل', 'text', array('wrapper' => array('width' => 50), 'placeholder' => '۷ تا ۱۰ روز کاری')),
            $f('sp_support', 'پشتیبانی', 'text', array('wrapper' => array('width' => 50), 'placeholder' => '۶ ماه پشتیبانی رایگان')),
            $f('sp_badges', 'برچسب‌ها', 'textarea', array('rows' => 3, 'new_lines' => '', 'wrapper' => array('width' => 50), 'instructions' => 'هر خط یک برچسب کوتاه (مثلاً «سازگار با موبایل»).')),
            $f('sp_highlights', 'نکات کلیدی', 'textarea', array('rows' => 5, 'new_lines' => '', 'wrapper' => array('width' => 50), 'instructions' => 'هر خط یک مورد؛ کنار قیمت به‌صورت فهرست نمایش داده می‌شود.')),

            kmpr_acf_tab('field_kmpr_sp_tab_plans', 'پلن‌ها'),
            $f('sp_plans', 'پلن‌ها', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن پلن', 'collapsed' => 'field_kmpr_sp_plans_name',
                'instructions' => 'خالی = یک قیمت واحد. در امکانات هر خط یک مورد؛ خطی که با «-» شروع شود یعنی «در این پلن نیست».',
                'sub_fields' => array(
                    $sub('sp_plans', 'name', 'نام پلن', 'text', array('wrapper' => array('width' => 34))),
                    $sub('sp_plans', 'key', 'شناسه انگلیسی', 'text', array('wrapper' => array('width' => 33), 'placeholder' => 'basic', 'instructions' => 'حروف کوچک انگلیسی؛ بعد از انتشار تغییر ندهید.')),
                    $sub('sp_plans', 'featured', 'پلن پیشنهادی', 'true_false', array('ui' => 1, 'wrapper' => array('width' => 33))),
                    $sub('sp_plans', 'price', 'قیمت (تومان)', 'number', array('min' => 0, 'step' => 1000, 'wrapper' => array('width' => 34), 'instructions' => 'خالی = استعلام قیمت')),
                    $sub('sp_plans', 'price_old', 'قیمت قبل از تخفیف', 'number', array('min' => 0, 'step' => 1000, 'wrapper' => array('width' => 33))),
                    $sub('sp_plans', 'from', 'قیمت «از …» (شروع قیمت)', 'true_false', array('ui' => 1, 'wrapper' => array('width' => 33))),
                    $sub('sp_plans', 'cta', 'متن دکمه', 'text', array('wrapper' => array('width' => 33), 'placeholder' => 'درخواست همین پلن')),
                    $sub('sp_plans', 'desc', 'توضیح کوتاه', 'text'),
                    $sub('sp_plans', 'features', 'امکانات', 'textarea', array('rows' => 6, 'new_lines' => '')),
                ),
            )),

            kmpr_acf_tab('field_kmpr_sp_tab_groups', 'امکانات'),
            $f('sp_groups', 'گروه‌های امکانات', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن گروه', 'collapsed' => 'field_kmpr_sp_groups_title',
                'sub_fields' => array(
                    $sub('sp_groups', 'title', 'عنوان گروه', 'text', array('wrapper' => array('width' => 50))),
                    $sub('sp_groups', 'icon', 'آیکون', 'select', array('choices' => $icons, 'default_value' => 'store', 'wrapper' => array('width' => 50))),
                    $sub('sp_groups', 'intro', 'توضیح کوتاه', 'text'),
                    $sub('sp_groups', 'items', 'امکانات', 'textarea', array('rows' => 6, 'new_lines' => '', 'instructions' => 'هر خط یک امکان: «عنوان | توضیح» (توضیح اختیاری).')),
                ),
            )),

            kmpr_acf_tab('field_kmpr_sp_tab_demo', 'دمو و تست'),
            $f('sp_demo_url', 'آدرس دمو', 'url', array('wrapper' => array('width' => 50))),
            $f('sp_demo_admin_url', 'آدرس پنل مدیریت دمو', 'url', array('wrapper' => array('width' => 50))),
            $f('sp_demo_user', 'نام کاربری دمو', 'text', array('wrapper' => array('width' => 33))),
            $f('sp_demo_pass', 'رمز دمو', 'text', array('wrapper' => array('width' => 33), 'instructions' => 'فقط یک حساب نمایشی با دسترسی محدود؛ روی صفحه نمایش داده می‌شود.')),
            $f('sp_demo_embed', 'نمایش دمو داخل صفحه', 'true_false', array('ui' => 1, 'default_value' => 1, 'wrapper' => array('width' => 34), 'instructions' => 'خاموش = فقط دکمه باز کردن دمو در تب جدید (برای سایت‌هایی که اجازه iframe نمی‌دهند).')),
            $f('sp_tour', 'صحنه‌های «تستش کن»', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن صحنه', 'collapsed' => 'field_kmpr_sp_tour_title',
                'instructions' => 'نمایش تعاملی امکانات. گفتگو: خطی که با «>» شروع شود پیام مشتری و با «<» پاسخ ربات/هوش مصنوعی است. فهرست: هر خط یک مورد.',
                'sub_fields' => array(
                    $sub('sp_tour', 'title', 'عنوان', 'text', array('wrapper' => array('width' => 34))),
                    $sub('sp_tour', 'icon', 'آیکون', 'select', array('choices' => $icons, 'default_value' => 'ai', 'wrapper' => array('width' => 33))),
                    $sub('sp_tour', 'kind', 'نوع', 'select', array('choices' => array('chat' => 'گفتگو', 'image' => 'تصویر', 'list' => 'فهرست'), 'default_value' => 'chat', 'wrapper' => array('width' => 33))),
                    $sub('sp_tour', 'caption', 'توضیح کوتاه', 'text'),
                    $sub('sp_tour', 'lines', 'خطوط گفتگو / موارد فهرست', 'textarea', array('rows' => 6, 'new_lines' => '')),
                    $sub('sp_tour', 'image', 'تصویر', 'image', array('return_format' => 'id', 'preview_size' => 'medium')),
                ),
            )),

            kmpr_acf_tab('field_kmpr_sp_tab_media', 'گالری و ویدیو'),
            $f('sp_gallery', 'گالری تصاویر', 'gallery', array('return_format' => 'id', 'preview_size' => 'medium', 'insert' => 'append', 'mime_types' => 'jpg,jpeg,png,webp,avif',
                'instructions' => 'اسکرین‌شات‌های واقعی؛ متن جایگزین (alt) هر تصویر را در کتابخانه رسانه توصیفی بنویسید.')),
            $f('sp_video_url', 'لینک ویدیو معرفی', 'url', array('wrapper' => array('width' => 50), 'instructions' => 'فایل mp4 یا لینک آپارات / یوتیوب.')),
            $f('sp_video_poster', 'کاور ویدیو', 'image', array('return_format' => 'id', 'preview_size' => 'medium', 'wrapper' => array('width' => 50))),

            kmpr_acf_tab('field_kmpr_sp_tab_specs', 'مشخصات'),
            $f('sp_specs', 'مشخصات فنی', 'repeater', array(
                'layout' => 'table', 'button_label' => 'افزودن ردیف',
                'sub_fields' => array(
                    $sub('sp_specs', 'label', 'عنوان', 'text', array('placeholder' => 'سیستم مدیریت محتوا')),
                    $sub('sp_specs', 'value', 'مقدار', 'text', array('placeholder' => 'وردپرس')),
                ),
            )),
            $f('sp_includes', 'شامل می‌شود', 'textarea', array('rows' => 5, 'new_lines' => '', 'wrapper' => array('width' => 50), 'instructions' => 'هر خط یک مورد (مثلاً «نصب روی هاست شما»).')),
            $f('sp_excludes', 'شامل نمی‌شود', 'textarea', array('rows' => 5, 'new_lines' => '', 'wrapper' => array('width' => 50), 'instructions' => 'هر خط یک مورد (مثلاً «هزینه هاست و دامنه»).')),

            kmpr_acf_tab('field_kmpr_sp_tab_faq', 'سوالات'),
            $f('sp_faq', 'سوالات متداول این محصول', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن سوال', 'collapsed' => 'field_kmpr_sp_faq_q',
                'sub_fields' => array(
                    $sub('sp_faq', 'q', 'سوال', 'text'),
                    $sub('sp_faq', 'a', 'پاسخ', 'textarea', array('rows' => 3, 'new_lines' => '')),
                ),
            )),

            kmpr_acf_tab('field_kmpr_sp_tab_rel', 'ارتباط‌ها'),
            $f('sp_portfolio', 'نمونه‌کارهای مرتبط', 'relationship', array('post_type' => array('portfolio'), 'filters' => array('search'), 'return_format' => 'id', 'max' => 6,
                'instructions' => 'این محصول در صفحه همین نمونه‌کارها هم معرفی می‌شود.')),
            $f('sp_services', 'خدمات مرتبط', 'relationship', array('post_type' => array('services'), 'filters' => array('search'), 'return_format' => 'id', 'max' => 4,
                'instructions' => 'این محصول در صفحه همین خدمات هم معرفی می‌شود.')),
            $f('sp_related', 'محصولات مرتبط', 'relationship', array('post_type' => array('shop_product'), 'filters' => array('search'), 'return_format' => 'id', 'max' => 6,
                'instructions' => 'خالی = محصولات هم‌دسته.')),

            kmpr_acf_tab('field_kmpr_sp_tab_roadmap', 'نقشه راه'),
            $f('sp_rm_key', 'کلید منبع (product_key)', 'text', array('wrapper' => array('width' => 25), 'placeholder' => 'gilllda',
                'instructions' => 'همان product_key در گیت‌هاب اکشن مخزن. چند محصول می‌توانند یک کلید مشترک داشته باشند. خالی = بدون اتصال.')),
            $f('sp_rm_repo', 'مخزن گیت‌هاب', 'text', array('wrapper' => array('width' => 25), 'placeholder' => 'koroshmpr/gilllda', 'instructions' => 'فقط برای نمایش.')),
            $f('sp_rm_price_reviewed', 'آخرین بازبینی قیمت', 'date_picker', array('display_format' => 'Y/m/d', 'return_format' => 'Ymd', 'first_day' => 6, 'wrapper' => array('width' => 25))),
            $f('sp_rm_review_every', 'یادآوری بازبینی قیمت بعد از', 'number', array('default_value' => 5, 'min' => 0, 'step' => 1, 'append' => 'تغییر', 'wrapper' => array('width' => 25),
                'instructions' => 'تعداد تغییرهای «اضافه شد به محصول» از آخرین بازبینی؛ ۰ = خاموش.')),
            $f('sp_changelog', 'تاریخچه نسخه‌ها', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن نسخه', 'collapsed' => 'field_kmpr_sp_changelog_version',
                'instructions' => 'روی صفحه محصول نمایش داده می‌شود؛ جدیدترین نسخه بالا. مواردی که در «نقشه راه» تأیید می‌کنید خودکار اینجا اضافه می‌شوند و نسخه و تاریخ به‌روزرسانی محصول را جلو می‌برند.',
                'sub_fields' => array(
                    $sub('sp_changelog', 'version', 'نسخه', 'text', array('wrapper' => array('width' => 50), 'placeholder' => '1.9.0')),
                    $sub('sp_changelog', 'date', 'تاریخ', 'date_picker', array('display_format' => 'Y/m/d', 'return_format' => 'Ymd', 'first_day' => 6, 'wrapper' => array('width' => 50))),
                    $sub('sp_changelog', 'items', 'تغییرات', 'textarea', array('rows' => 5, 'new_lines' => '', 'instructions' => 'هر خط یک تغییر، به زبان مشتری.')),
                ),
            )),
            $f('sp_addons', 'افزودنی‌های پولی', 'repeater', array(
                'layout' => 'block', 'button_label' => 'افزودن افزودنی', 'collapsed' => 'field_kmpr_sp_addons_name',
                'instructions' => 'امکانات اختیاری که مشتری می‌تواند به درخواست خرید اضافه کند. قیمت ثابت یا درصدی از قیمت پلن انتخابی (وقتی قیمت ۰ است).',
                'sub_fields' => array(
                    $sub('sp_addons', 'name', 'نام', 'text', array('wrapper' => array('width' => 34))),
                    $sub('sp_addons', 'key', 'شناسه انگلیسی', 'text', array('wrapper' => array('width' => 33), 'placeholder' => 'seo-pack', 'instructions' => 'حروف کوچک انگلیسی؛ بعد از انتشار تغییر ندهید.')),
                    $sub('sp_addons', 'active', 'فعال', 'true_false', array('ui' => 1, 'default_value' => 1, 'wrapper' => array('width' => 33))),
                    $sub('sp_addons', 'price', 'قیمت (تومان)', 'number', array('min' => 0, 'step' => 1000, 'wrapper' => array('width' => 34))),
                    $sub('sp_addons', 'percent', 'یا درصد از قیمت پلن', 'number', array('min' => 0, 'max' => 100, 'step' => 1, 'append' => '٪', 'wrapper' => array('width' => 33), 'instructions' => 'فقط وقتی قیمت ۰ است.')),
                    $sub('sp_addons', 'period', 'دوره', 'select', array('choices' => array('once' => 'یک‌بار', 'yearly' => 'سالانه'), 'default_value' => 'once', 'wrapper' => array('width' => 33))),
                    $sub('sp_addons', 'desc', 'توضیح کوتاه', 'text'),
                ),
            )),
        ),
        'location'   => array(array(array('param' => 'post_type', 'operator' => '==', 'value' => 'shop_product'))),
        'position'   => 'normal',
        'menu_order' => 0,
    ));
}

/* =========================================================================
 * Menu: «درخواست‌های خرید» + «تنظیمات فروشگاه» under «فروشگاه»
 * ====================================================================== */

/** Purchase requests per product id (+ 'new' = unhandled total). */
function kmpr_shop_request_counts()
{
    static $out = null;
    if ($out !== null) {
        return $out;
    }
    global $wpdb;
    $out  = array('new' => 0);
    $rows = $wpdb->get_results(
        "SELECT pm.meta_value pid, COUNT(*) n, SUM(CASE WHEN COALESCE(st.meta_value, 'new') = 'new' THEN 1 ELSE 0 END) fresh
         FROM {$wpdb->posts} p
         JOIN {$wpdb->postmeta} ty ON ty.post_id = p.ID AND ty.meta_key = '_kmpr_type' AND ty.meta_value = 'shop'
         JOIN {$wpdb->postmeta} pm ON pm.post_id = p.ID AND pm.meta_key = '_kmpr_product_id'
         LEFT JOIN {$wpdb->postmeta} st ON st.post_id = p.ID AND st.meta_key = '_kmpr_status'
         WHERE p.post_type = 'project_request' AND p.post_status = 'publish'
         GROUP BY pm.meta_value",
        ARRAY_A
    );
    foreach ((array) $rows as $r) {
        $out[(int) $r['pid']] = (int) $r['n'];
        $out['new']          += (int) $r['fresh'];
    }
    return $out;
}

add_action('admin_menu', function () {
    $new   = kmpr_shop_request_counts()['new'];
    $badge = $new ? ' <span class="awaiting-mod"><span class="pending-count">' . (int) $new . '</span></span>' : '';
    add_submenu_page('edit.php?post_type=shop_product', 'درخواست‌های خرید', 'درخواست‌های خرید' . $badge, 'edit_posts', 'edit.php?post_type=project_request&kmpr_type=shop');
    add_submenu_page('edit.php?post_type=shop_product', 'تنظیمات فروشگاه', 'تنظیمات فروشگاه', 'edit_posts', 'admin.php?page=acf-options-shop');
}, 30);

/* =========================================================================
 * Product list columns
 * ====================================================================== */

add_filter('manage_shop_product_posts_columns', function ($cols) {
    $out = array();
    foreach ($cols as $k => $v) {
        if ($k === 'title') {
            $out['kmpr_thumb'] = '<span class="screen-reader-text">تصویر</span>';
        }
        $out[$k] = $v;
        if ($k === 'title') {
            $out['kmpr_price']    = 'قیمت';
            $out['kmpr_pstatus']  = 'وضعیت';
            $out['kmpr_requests'] = 'درخواست خرید';
        }
    }
    return $out;
});

add_action('manage_shop_product_posts_custom_column', function ($col, $id) {
    switch ($col) {
        case 'kmpr_thumb':
            $tid = (int) get_post_thumbnail_id($id);
            echo $tid ? wp_get_attachment_image($tid, array(56, 56), false, array('style' => 'width:56px;height:56px;object-fit:cover;border-radius:8px')) : '—';
            break;
        case 'kmpr_price':
        case 'kmpr_pstatus':
            $p = kmpr_shop_product($id);
            if ($col === 'kmpr_price') {
                echo esc_html($p['price_label']);
                if ($p['plans']) {
                    echo '<br><small>' . esc_html(kmpr_fa_num(count($p['plans'])) . ' پلن') . '</small>';
                }
            } else {
                $colors = array('available' => '#10b981', 'preorder' => '#f59e0b', 'soon' => '#64748b');
                printf('<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:%1$s22;color:%1$s;font-weight:700">%2$s</span>', esc_attr($colors[$p['status']]), esc_html($p['status_label']));
            }
            break;
        case 'kmpr_requests':
            $n = (int) (kmpr_shop_request_counts()[$id] ?? 0);
            echo $n
                ? '<a href="' . esc_url(admin_url('edit.php?post_type=project_request&kmpr_type=shop&kmpr_product=' . (int) $id)) . '"><b>' . esc_html(kmpr_fa_num($n)) . '</b></a>'
                : '<span style="color:#94a3b8">۰</span>';
            break;
    }
}, 10, 2);

add_action('admin_head-edit.php', function () {
    if (($GLOBALS['typenow'] ?? '') === 'shop_product') {
        echo '<style>.column-kmpr_thumb{width:64px}.column-kmpr_price{width:160px}.column-kmpr_pstatus,.column-kmpr_requests{width:110px}</style>';
    }
});
