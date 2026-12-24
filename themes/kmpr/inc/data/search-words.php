<?php
/**
 * Words people type for a page that are not in its own title, used by inc/search-engine.php.
 * 'pages'   : "post type:slug" (or "section:key") => extra words
 * 'groups'  : words that mean the same; a word that finds nothing is tried with the others of its group
 * Several words in one entry are separated by «،».
 */
if (!defined('ABSPATH')) {
    exit;
}

return array(
    'pages' => array(
        'web_tool:date-converter'     => 'تاریخ تولد به میلادی، تاریخ، تقویم، شمسی به میلادی، میلادی به شمسی، قمری به شمسی، تبدیل سال، date converter، calendar، jalali، hijri، امروز چندم است',
        'web_tool:age-calculator'     => 'تاریخ تولد، تولد، سن، سنم چقدر است، چند سالمه، چند ساله، روز تولد، تولد بعدی، age، birthday',
        'web_tool:persian-text'       => 'نیم فاصله، نیمفاصله، ویراستار، غلط گیر، شمارش کلمات، تعداد حروف، ی عربی، کاراکتر، word counter',
        'web_tool:number-to-words'    => 'عدد به متن، مبلغ به حروف، چک، نوشتن مبلغ چک، ریال به تومان، تومان به ریال، number to words',
        'web_tool:loan-calculator'    => 'وام، قسط، اقساط، سود بانکی، بهره، تسهیلات، بازپرداخت، loan',
        'web_tool:percent-calculator' => 'درصد، تخفیف، حراج، مالیات، ارزش افزوده، سود، percent، discount، off',
        'web_tool:id-check'           => 'کد ملی، شماره ملی، شماره کارت، کارت بانکی، نام بانک، صحت کد ملی، اعتبارسنجی، national code',
        'web_tool:invoice-maker'      => 'فاکتور، پیش فاکتور، صورتحساب، رسید، فاکتور فروش، invoice',
        'web_tool:qr-maker'           => 'کیو آر، کیوآر، بارکد، qr code، qrcode، منوی دیجیتال، وای فای',
        'web_tool:image-resizer'      => 'فشرده سازی عکس، کاهش حجم، تغییر اندازه عکس، تغییر سایز، کم حجم، تصویر، resize، compress، jpg، png، webp',
        'web_tool:length-converter'   => 'قد، سانت، سانتی متر، سانتیمتر، متر، میلی متر، میلیمتر، کیلومتر، اینچ، فوت، یارد، مایل، واحد طول، تبدیل واحد، قد به فوت، سایز تلویزیون، مانیتور، cm، inch، feet، height، length',
        'web_tool:size-guide'         => 'سایز، سایز کفش، سایز پا، شماره کفش، سایز لباس، سایز مانتو، سایز شلوار، سایز پیراهن، سایز انگشتر، حلقه، دور کمر، دور سینه، دور باسن، لباس بچه، لباس نوزاد، لارج، مدیوم، size، shoe، ring، xl',
        'section:tools'      => 'ابزار، ابزارها، ماشین حساب، محاسبه، آنلاین، رایگان، tools، calculator',
        'section:uikit'      => 'کامپوننت، کد آماده، قالب آماده، tailwind، تیلویند، ui kit، html',
        'section:prompts'    => 'پرامپت، هوش مصنوعی، chatgpt، چت جی پی تی، claude، gemini، prompt، ai',
        'section:games'      => 'بازی، گیم، گیم سنتر، کارکید، karcade، آرکید، سرگرمی، بازی آنلاین، game',
        'section:services'   => 'خدمات، سفارش، قیمت، هزینه، تعرفه، طراحی سایت',
        'section:portfolio'  => 'نمونه کار، پروژه، کارهای انجام شده، portfolio',
        'section:blog'       => 'مقاله، مقالات، وبلاگ، بلاگ، آموزش، درس، دوره، blog',
        'section:shop'       => 'فروشگاه، خرید، محصول، قیمت، shop',
        'section:request'    => 'سفارش پروژه، شروع پروژه، ثبت درخواست، مشاوره، قیمت، هزینه، استعلام قیمت',
        'page:contact-us'    => 'تماس، شماره تلفن، تلگرام، واتساپ، آدرس، ایمیل، contact',
        'page:about-us'      => 'کوروش محمدپور، درباره، معرفی، about',
        'page:resume'        => 'رزومه، سابقه، مهارت، استخدام، cv، resume',
        'page:faq'           => 'سوال، سوالات متداول، پرسش، faq',
        'game:hokm'          => 'ورق، پاسور، کارت، چهار نفره',
        'game:chess'         => 'chess',
        'game:mench'         => 'تاس، mensch، ludo',
        'game:takhte'        => 'تخته، نرد، تاس، backgammon',
        'game:xo'            => 'دوز، xo، tic tac toe',
        'game:neon-snake'    => 'مار بازی، snake',
        'game:sudoku'        => 'sudoku، جدول',
        'game:vazhe'         => 'wordle، کلمه، حدس کلمه',
        'game:merge'         => '2048',
        'game:film-duel'     => 'سینما، فیلم',
        'game:cinema-quiz'   => 'سینما، فیلم، دیالوگ',
        'game:foosball'      => 'فوتبال',
        'game:penalty'       => 'فوتبال',
        'game:basket-shot'   => 'بسکتبال',
        'game:rps-15'        => 'سنگ کاغذ قیچی',
        'services:website-support' => 'پشتیبان، نگهداری، بکاپ، بروزرسانی، امنیت، هک',
        'services:speed-optimization' => 'سرعت، کندی سایت، سرعت سایت وردپرس، لود، pagespeed',
        'services:seo'       => 'seo، رتبه گوگل، بهینه سازی',
        'services:online-store' => 'ووکامرس، woocommerce، فروش آنلاین',
        'services:telegram-mini-app' => 'بات، ربات تلگرام، mini app',
        'services:landing-page' => 'صفحه فرود، landing',
    ),
    'groups' => array(
        'قیمت، هزینه، تعرفه', 'سایت، وبسایت، website', 'فروشگاه، فروشگاهی، shop، store', 'بازی، گیم، game',
        'عکس، تصویر، image', 'سئو، seo', 'وردپرس، wordpress', 'ووکامرس، woocommerce', 'ری اکت، react', 'نکست، next', 'تیلویند، tailwind',
        'لندینگ، landing، فرود', 'ربات، بات، bot', 'سریع، سرعت', 'اپ، اپلیکیشن، app', 'آموزش، دوره، درس', 'محاسبه، ماشین حساب، حساب', 'ابزار، tool، tools', 'ساخت، بسازم، ساختن، طراحی',
    ),
);
