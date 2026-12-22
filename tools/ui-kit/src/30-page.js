const { i, star, c, av, img, head } = require('../lib');
const logo = `<a href="#" class="inline-flex min-h-11 items-center rounded-sm text-lg font-bold ${c.F}">خانه چوب</a>`;
const S = (cat) => (slug, title, order, desc, html, center = false) => ({ slug, title, order, desc, html, cat, center });
const H = S('header'), R = S('hero'), T = S('cta'), Q = S('faq'), O = S('footer'), X = S('stats');
const links = ['محصولات', 'سفارشی‌سازی', 'نمایشگاه', 'مجله'];
const mob = (l, end = '') => `<details class="group relative md:hidden">
<summary class="${c.ic} list-none [&::-webkit-details-marker]:hidden" aria-label="منو">${i('menu', 'size-5 group-open:hidden')}${i('x', 'hidden size-5 group-open:block')}</summary>
<nav class="absolute end-0 top-full z-20 mt-2 grid w-64 rounded-lg border bg-popover p-2 text-popover-foreground shadow-md" aria-label="منوی موبایل">
${l.map((t) => `<a href="#" class="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-accent">${t}</a>`).join('\n')}
${end}
</nav>
</details>`;
const nav = (l, cls = '') => `<nav class="hidden items-center gap-6 md:flex${cls}" aria-label="منوی اصلی">
${l.map((t, k) => `<a href="#"${k ? '' : ' aria-current="page"'} class="${c.link} aria-[current=page]:font-medium aria-[current=page]:text-foreground">${t}</a>`).join('\n')}
</nav>`;
const cart = `<a href="#" class="${c.ic} relative" aria-label="سبد خرید، ۲ کالا">${i('bag', 'size-5')}<span class="absolute end-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-primary text-[10px] leading-none text-primary-foreground" aria-hidden="true">۲</span></a>`;
const social = (cls = '') => `<div class="flex gap-1${cls}">
<a href="#" class="${c.ic} text-muted-foreground" aria-label="اینستاگرام">${i('insta', 'size-5')}</a>
<a href="#" class="${c.ic} text-muted-foreground" aria-label="تلگرام">${i('send', 'size-5')}</a>
<a href="#" class="${c.ic} text-muted-foreground" aria-label="لینکدین">${i('in', 'size-5')}</a>
</div>`;
const col = (t, l) => `<div>
<h3 class="text-sm font-medium">${t}</h3>
<ul class="mt-3 grid gap-1">
${l.map((x) => `<li><a href="#" class="${c.link} inline-flex min-h-9 items-center">${x}</a></li>`).join('\n')}
</ul>
</div>`;
const qs = [['ارسال چقدر طول می‌کشد؟', 'تهران یک تا دو روز کاری و شهرهای دیگر سه تا پنج روز. کالاهای سفارشی زمان ساخت جدا دارند که در صفحه محصول نوشته شده.'], ['اگر پشیمان شدم چه؟', 'تا هفت روز بعد از تحویل، کالای استفاده‌نشده را پس می‌گیریم. هزینه برگشت برای کالای سالم با شماست.'], ['اندازه سفارشی هم می‌سازید؟', 'بله. ابعاد را در فرم سفارش بنویسید؛ قیمت و زمان ساخت را تا یک روز کاری اعلام می‌کنیم.'], ['ضمانت محصولات چیست؟', 'اسکلت چوبی دو سال ضمانت دارد و قطعه‌های یدکی تا پنج سال موجود است.']];
const acc = (l) => l.map(([q, a], k) => `<details name="faq"${k ? '' : ' open'} class="group border-b">
<summary class="flex min-h-14 list-none items-center justify-between gap-4 rounded-sm py-4 text-start font-medium ${c.F} [&::-webkit-details-marker]:hidden">${q}${i('down', 'size-4 text-muted-foreground transition-transform group-open:rotate-180')}</summary>
<p class="pb-5 leading-7 text-muted-foreground">${a}</p>
</details>`).join('\n');
const news = (id) => `<form class="flex w-full max-w-md gap-2"><label for="${id}" class="sr-only">ایمیل</label><input id="${id}" type="email" dir="ltr" required placeholder="you@example.com" class="${c.inp} bg-background placeholder:text-end"><button type="submit" class="${c.b}">عضویت</button></form>`;
module.exports = [
H('header-simple', 'هدر ساده با منوی موبایل', 1, 'لوگو، لینک‌ها و دکمه ورود؛ در موبایل منو با details باز می‌شود و جاوااسکریپت لازم ندارد.', `
<header class="border-b bg-background">
<div class="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
${logo}
${nav(links)}
<div class="ms-auto flex items-center gap-2"><a href="#" class="${c.bg} hidden sm:inline-flex">ورود</a><a href="#" class="${c.b}">شروع سفارش</a>${mob(links, '<a href="#" class="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-accent sm:hidden">ورود</a>')}</div>
</div>
</header>`),
H('header-glass', 'هدر چسبان نیمه‌شفاف', 2, 'هنگام اسکرول بالای صفحه می‌ماند و محتوا زیرش کمی مات دیده می‌شود.', `
<header class="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
<div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4">
<div class="flex items-center gap-8">${logo}${nav(links)}</div>
<div class="flex items-center gap-1"><button type="button" class="${c.ic}" aria-label="جستجو">${i('search', 'size-5')}</button><a href="#" class="${c.ic}" aria-label="حساب کاربری">${i('user', 'size-5')}</a>${cart}${mob(links)}</div>
</div>
</header>`),
H('header-topbar', 'هدر فروشگاه با نوار اطلاع‌رسانی', 3, 'نوار باریک پیام، جستجوی بزرگ، حساب و سبد خرید با شمارنده و ردیف دسته‌ها.', `
<header class="border-b bg-background">
<p class="bg-primary px-4 py-2 text-center text-xs leading-5 text-primary-foreground">ارسال رایگان برای خرید بالای ۲ میلیون تومان</p>
<div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
${logo}
<form role="search" class="relative order-last w-full md:order-none md:w-auto md:flex-1"><label for="hd-q" class="sr-only">جستجو در محصولات</label>${i('search', 'pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground')}<input id="hd-q" type="search" placeholder="جستجوی صندلی، میز، چراغ…" class="${c.inp} ps-9"></form>
<div class="ms-auto flex items-center gap-1 md:ms-0"><a href="#" class="${c.bg} px-3">${i('user')} ورود</a>${cart}</div>
</div>
<nav class="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="دسته‌ها">
${['صندلی', 'میز', 'روشنایی', 'قفسه', 'اتاق کار', 'حراج'].map((t) => `<a href="#" class="${c.link} flex h-11 shrink-0 items-center">${t}</a>`).join('\n')}
</nav>
</header>`),
H('header-centered', 'هدر وسط‌چین با لوگو در مرکز', 4, 'لینک‌ها دو طرف لوگو؛ مناسب کافه، رستوران و گالری.', `
<header class="border-b bg-background">
<div class="mx-auto grid h-20 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-6 px-4">
<div>${nav(['منو', 'درباره ما'])}${mob(['منو', 'درباره ما', 'شعبه‌ها', 'رزرو میز']).replace('end-0 top-full', 'start-0 top-full')}</div>
<a href="#" class="text-center text-xl font-bold">کافه نبش</a>
<div class="flex items-center justify-end gap-6">${`<a href="#" class="${c.link} hidden md:inline">شعبه‌ها</a>`}<a href="#" class="${c.bo}">رزرو میز</a></div>
</div>
</header>`),
H('nav-bottom-mobile', 'نوار پایین موبایل', 4.5, 'منوی پایین صفحه مثل اپ با پنج بخش و شمارنده سبد؛ در سایت با fixed bottom-0 و فقط در موبایل.', `
<nav class="mx-auto w-full max-w-md border-t bg-background pb-[env(safe-area-inset-bottom)]" aria-label="ناوبری پایین">
<ul class="grid grid-cols-5">
${[['home', 'خانه'], ['grid', 'دسته‌ها'], ['bag', 'سبد'], ['heart', 'دلخواه'], ['user', 'حساب']].map(([ic, t], k) => `<li><a href="#"${k ? '' : ' aria-current="page"'} class="relative flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground aria-[current=page]:text-foreground ${c.F}">${i(ic, 'size-5')}${t}${ic === 'bag' ? '<span class="absolute start-1/2 top-2 ms-1.5 grid size-4 place-items-center rounded-full bg-primary text-[10px] leading-none text-primary-foreground"><span aria-hidden="true">۲</span><span class="sr-only">، ۲ کالا</span></span>' : ''}</a></li>`).join('\n')}
</ul>
</nav>`, true),

R('hero-split', 'هیرو دوستونه با تصویر', 5, 'تیتر، توضیح و دو دکمه کنار تصویر محصول؛ در موبایل تصویر زیر متن می‌آید.', `
<section class="bg-background">
<div class="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:gap-16 md:py-24">
<div>
<h1 class="text-3xl leading-snug font-bold md:text-5xl md:leading-snug">صندلی‌ای که ده سال بعد هم دوستش داری</h1>
<p class="mt-5 max-w-lg leading-8 text-muted-foreground md:text-lg md:leading-9">از چوب بلوط، با اتصال‌های سنتی و بدون پیچ. در کارگاه خودمان ساخته می‌شود و قطعه یدکی دارد.</p>
<div class="mt-8 flex flex-wrap gap-3"><a href="#" class="${c.b}">دیدن صندلی‌ها</a><a href="#" class="${c.bo}">بازدید از کارگاه</a></div>
<p class="mt-8 ${c.m}">دو سال ضمانت · هفت روز فرصت بازگشت</p>
</div>
${img('chair', 'صندلی چوبی با نشیمن حصیری', 'aspect-[4/3] w-full rounded-xl bg-muted object-cover')}
</div>
</section>`),
R('hero-center-dark', 'هیرو وسط‌چین با تصویر محصول', 6, 'تیتر وسط صفحه، دو دکمه و زیرش یک قاب بزرگ از محصول یا پنل؛ مناسب نرم‌افزار و استارتاپ.', `
<section class="border-b bg-background pt-16 md:pt-24">
<div class="mx-auto max-w-3xl px-4 text-center">
<h1 class="text-3xl leading-snug font-bold md:text-5xl md:leading-snug">حساب‌وکتاب فروشگاه، بدون اکسل</h1>
<p class="mx-auto mt-5 max-w-xl leading-8 text-muted-foreground md:text-lg md:leading-9">فروش، انبار و بدهی مشتری‌ها را یک جا ببین. فاکتور را از موبایل بفرست و آخر ماه گزارش آماده بگیر.</p>
<div class="mt-8 flex flex-wrap justify-center gap-3"><a href="#" class="${c.b}">۱۴ روز امتحان رایگان</a><a href="#" class="${c.bo}">${i('play')} ویدیوی دو دقیقه‌ای</a></div>
</div>
<div class="mx-auto mt-14 max-w-5xl px-4">
<div class="rounded-t-xl border border-b-0 bg-card p-4 md:p-6" aria-hidden="true">
<div class="flex items-center justify-between"><p class="font-medium">امروز</p><p class="${c.m}">یکشنبه ۲ دی</p></div>
<div class="mt-4 grid gap-4 sm:grid-cols-3">
${[['فروش', '۸٬۴۲۰٬۰۰۰'], ['سفارش', '۲۳'], ['مانده بدهی', '۱٬۹۵۰٬۰۰۰']].map(([t, v]) => `<div class="rounded-lg border p-4"><p class="${c.m}">${t}</p><p class="mt-1 text-xl font-bold">${v}</p></div>`).join('\n')}
</div>
<div class="mt-4 flex h-36 items-end gap-2 rounded-lg border p-4 md:h-44">${[40, 55, 35, 70, 62, 48, 80, 66, 92, 74, 58, 86].map((h) => `<div class="flex-1 rounded-t-sm bg-primary/80" style="height:${h}%"></div>`).join('')}</div>
</div>
</div>
</section>`),
R('hero-gradient-card', 'هیرو با فرم کوتاه', 7, 'پیشنهاد اصلی کنار یک فرم سه‌فیلدی برای گرفتن مشاوره یا قیمت؛ مناسب لندینگ خدمات.', `
<section class="bg-muted/50">
<div class="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:py-20 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
<div>
<h1 class="text-3xl leading-snug font-bold md:text-4xl md:leading-snug">بازسازی آشپزخانه در سه هفته، با قیمت ثابت</h1>
<p class="mt-5 max-w-xl leading-8 text-muted-foreground">اول اندازه می‌گیریم و قیمت نهایی را می‌نویسیم. بعد از قرارداد، عددی به آن اضافه نمی‌شود.</p>
<ul class="mt-8 grid gap-3 text-sm">
${['طراحی سه‌بعدی پیش از شروع کار', 'یک نفر مسئول پروژه، از اول تا آخر', 'تحویل با چک‌لیست و یک سال خدمات'].map((t) => `<li class="flex items-center gap-3">${i('check')}${t}</li>`).join('\n')}
</ul>
</div>
<form class="grid gap-4 ${c.card} p-6">
<h2 class="text-lg font-bold">قیمت حدودی بگیر</h2>
<div class="grid gap-2"><label for="hr-name" class="${c.lab}">نام</label><input id="hr-name" type="text" autocomplete="name" required class="${c.inp}"></div>
<div class="grid gap-2"><label for="hr-tel" class="${c.lab}">موبایل</label><input id="hr-tel" type="tel" dir="ltr" autocomplete="tel" required class="${c.inp}"></div>
<div class="grid gap-2"><label for="hr-size" class="${c.lab}">متراژ آشپزخانه</label><input id="hr-size" type="text" inputmode="numeric" placeholder="مثلاً ۱۲ متر" class="${c.inp}"></div>
<button type="submit" class="${c.b} mt-2">درخواست تماس</button>
<p class="text-xs text-muted-foreground">تا پایان روز کاری زنگ می‌زنیم؛ شماره‌ات جای دیگری استفاده نمی‌شود.</p>
</form>
</div>
</section>`),
R('hero-app', 'هیرو اپلیکیشن موبایل', 8, 'معرفی اپ با قاب گوشی و نمای واقعی یک صفحه و دکمه‌های دانلود.', `
<section class="overflow-hidden bg-background">
<div class="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 md:grid-cols-2 md:pt-20">
<div class="pb-4 md:pb-20">
<h1 class="text-3xl leading-snug font-bold md:text-5xl md:leading-snug">خرج مشترک، بدون دلخوری</h1>
<p class="mt-5 max-w-md leading-8 text-muted-foreground">خرج سفر و خانه را بنویس؛ اپ حساب می‌کند هر کس به دیگری چقدر بدهکار است.</p>
<div class="mt-8 flex flex-wrap gap-3"><a href="#" class="${c.b}">${i('dl')} دانلود از بازار</a><a href="#" class="${c.bo}">${i('mobile')} نسخه وب</a></div>
</div>
<div class="mx-auto w-full max-w-72 rounded-t-[2rem] border border-b-0 bg-muted p-2 pb-0 shadow-lg" aria-hidden="true">
<div class="rounded-t-[1.5rem] border border-b-0 bg-background p-5">
<p class="text-sm text-muted-foreground">سفر شمال · ۴ نفر</p><p class="mt-1 text-2xl font-bold">۶٬۳۰۰٬۰۰۰</p><p class="mt-1 text-sm text-muted-foreground">سهم تو ۱٬۵۷۵٬۰۰۰ تومان</p>
<ul class="mt-5 divide-y border-t text-sm">
${[['ویلا', 'نگار پرداخت کرد', '۴٬۰۰۰٬۰۰۰'], ['بنزین', 'سینا پرداخت کرد', '۵۰۰٬۰۰۰'], ['خرید', 'تو پرداخت کردی', '۱٬۸۰۰٬۰۰۰']].map(([t, d, v]) => `<li class="flex items-center justify-between py-3"><span><span class="block font-medium">${t}</span><span class="block text-xs text-muted-foreground">${d}</span></span><span>${v}</span></li>`).join('\n')}
</ul>
</div>
</div>
</div>
</section>`),
R('hero-bento', 'هیرو با کاشی‌های ویژگی', 8.5, 'تیتر و زیرش چهار کاشی نابرابر، هر کدام با یک نمونه واقعی از محصول.', `
<section class="bg-background px-4 py-14 md:py-20">
<div class="mx-auto max-w-6xl">
<h1 class="max-w-2xl text-3xl leading-snug font-bold md:text-5xl md:leading-snug">همه کارهای فروش آنلاین، زیر یک سقف</h1>
<div class="mt-10 grid gap-4 md:grid-cols-3">
<div class="flex flex-col justify-between gap-8 ${c.card} p-6 md:col-span-2 md:row-span-2">
<div><h2 class="text-lg font-bold">فروشگاهی که خودت می‌چینی</h2><p class="mt-2 max-w-md text-sm leading-7 text-muted-foreground">بخش‌ها را بکش و جابه‌جا کن؛ نسخه موبایل خودش درست می‌شود.</p></div>
<div class="grid grid-cols-3 gap-3">${['chair', 'lamp', 'mug'].map((n) => img(n, '', 'aspect-square w-full rounded-lg bg-muted object-cover')).join('\n')}</div>
</div>
<div class="${c.card} p-6"><h2 class="font-bold">پرداخت امن</h2><p class="mt-2 text-sm leading-7 text-muted-foreground">درگاه مستقیم و تسویه روز بعد.</p><p class="mt-6 flex items-center justify-between rounded-lg border p-3 text-sm"><span>تسویه امروز</span><b class="font-medium">۱۲٬۴۰۰٬۰۰۰</b></p></div>
<div class="${c.card} p-6"><h2 class="font-bold">ارسال هماهنگ</h2><p class="mt-2 text-sm leading-7 text-muted-foreground">برچسب پستی و کد رهگیری خودکار.</p><p class="mt-6 flex items-center gap-3 rounded-lg border p-3 text-sm">${i('truck', 'size-5 text-muted-foreground')} در راه؛ فردا می‌رسد</p></div>
</div>
</div>
</section>`),
R('hero-search', 'هیرو با جستجو', 9, 'تیتر و یک جستجوی بزرگ با دسته‌بندی و جستجوهای پرتکرار؛ مناسب آموزش، ملک و استخدام.', `
<section class="border-b bg-background px-4 py-16 md:py-24">
<div class="mx-auto max-w-2xl text-center">
<h1 class="text-3xl leading-snug font-bold md:text-4xl md:leading-snug">چه چیزی می‌خواهی یاد بگیری؟</h1>
<p class="mt-4 leading-8 text-muted-foreground">بین ۳۲۰ دوره فارسی بگرد؛ جلسه اول همه دوره‌ها رایگان است.</p>
<form role="search" class="mt-8 flex flex-col gap-2 rounded-xl border bg-card p-2 sm:flex-row">
<label for="hs-q" class="sr-only">جستجو</label>
<div class="flex min-w-0 flex-1 items-center gap-2 px-3">${i('search', 'size-5 text-muted-foreground')}<input id="hs-q" type="search" placeholder="مثلاً عکاسی با موبایل" class="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground"></div>
<button type="submit" class="${c.b} sm:h-11">جستجو</button>
</form>
<p class="mt-5 flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">پرطرفدار: ${['اکسل', 'آشپزی', 'زبان', 'خیاطی'].map((t) => `<a href="#" class="inline-flex min-h-9 items-center rounded-md border px-3 text-foreground hover:bg-accent">${t}</a>`).join(' ')}</p>
</div>
</section>`),
R('hero-video', 'هیرو با پیش‌نمایش ویدیو', 9.5, 'تیتر کوتاه کنار دکمه و زیرش قاب ویدیو با دکمه پخش و مدت؛ پوستر را عوض کن.', `
<section class="bg-background px-4 py-14 md:py-20">
<div class="mx-auto max-w-5xl">
<div class="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><h1 class="max-w-xl text-3xl leading-snug font-bold md:text-4xl md:leading-snug">از تنه درخت تا میز غذاخوری، در چهار دقیقه</h1><a href="#" class="${c.bo} w-fit">رزرو بازدید</a></div>
<div class="relative mt-8 overflow-hidden rounded-xl border bg-muted">
${img('room', 'نمای کارگاه و محصول‌های چوبی', 'aspect-video w-full object-cover')}
<button type="button" class="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 ${c.F}" aria-label="پخش ویدیو">${i('play', 'size-6')}</button>
<span class="absolute end-3 bottom-3 rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground">۴:۱۲</span>
</div>
</div>
</section>`),

T('cta-banner', 'بنر دعوت به اقدام', 40, 'یک ردیف پررنگ با تیتر، توضیح کوتاه و دکمه؛ بین بخش‌های صفحه.', `
<section class="bg-background px-4 py-12">
<div class="mx-auto flex max-w-6xl flex-col gap-6 rounded-xl bg-primary p-8 text-primary-foreground md:flex-row md:items-center md:justify-between md:p-12">
<div><h2 class="text-2xl font-bold">نمونه رنگ چوب را رایگان بفرستیم؟</h2><p class="mt-2 leading-7 opacity-80">پنج تکه کوچک؛ کنار فرش و دیوار خودت بگذار و بعد تصمیم بگیر.</p></div>
<a href="#" class="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-primary-foreground px-5 text-sm font-medium text-primary transition-opacity hover:opacity-90 ${c.F}">ارسال نمونه</a>
</div>
</section>`),
T('cta-newsletter', 'عضویت در خبرنامه', 41, 'یک جمله روشن، کادر ایمیل و قول ساده درباره تعداد نامه‌ها.', `
<section class="border-y bg-background px-4 py-14">
<div class="mx-auto grid max-w-5xl gap-6 md:grid-cols-2 md:items-center">
<div><h2 class="text-2xl font-bold">ماهی یک نامه، بدون تبلیغ</h2><p class="mt-2 leading-7 text-muted-foreground">کارهای تازه کارگاه و یک راهنمای کوتاه نگهداری چوب.</p></div>
<div class="md:justify-self-end">${news('nl')}<p class="mt-3 ${c.m}">هر وقت خواستی با یک کلیک لغو کن.</p></div>
</div>
</section>`),
T('cookie-banner', 'بنر کوکی و حریم خصوصی', 42, 'متن کوتاه و دو دکمه هم‌وزن برای پذیرفتن یا رد کردن؛ در سایت با fixed پایین صفحه بگذار.', `
<div role="region" aria-label="کوکی‌ها" class="mx-auto w-full max-w-md rounded-xl border bg-popover p-5 text-popover-foreground shadow-lg">
<p class="text-sm font-medium">کوکی‌های آماری را روشن کنیم؟</p>
<p class="mt-2 text-sm leading-7 text-muted-foreground">کمک می‌کند بفهمیم کدام صفحه‌ها به درد می‌خورد. <a href="#" class="text-foreground underline underline-offset-4">حریم خصوصی</a></p>
<div class="mt-4 grid grid-cols-2 gap-2"><button type="button" class="${c.bo}">نه، ممنون</button><button type="button" class="${c.bo}">باشه</button></div>
</div>`, true),
T('cta-split-dark', 'دعوت به اقدام دوستونه', 43, 'تیتر و دکمه کنار فهرست چیزهایی که مشتری می‌گیرد؛ برای پایان صفحه خدمات.', `
<section class="bg-muted/50 px-4 py-16 md:py-20">
<div class="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
<div>${`<h2 class="text-2xl leading-snug font-bold md:text-3xl md:leading-snug">جلسه اول رایگان است و به چیزی متعهدت نمی‌کند</h2><p class="mt-4 leading-8 text-muted-foreground">نیم ساعت حرف می‌زنیم و آخرش یک برآورد مکتوب داری.</p>`}<div class="mt-8 flex flex-wrap gap-3"><a href="#" class="${c.b}">انتخاب زمان</a><a href="#" class="${c.bg}">نمونه‌کارها ${i('left')}</a></div></div>
<ul class="divide-y self-center border-y">
${[['cal', 'زمان‌بندی روشن', 'تاریخ شروع و تحویل در قرارداد می‌آید.'], ['wallet', 'پرداخت مرحله‌ای', 'هر مرحله را بعد از دیدن نتیجه می‌پردازی.'], ['chat', 'پشتیبانی واقعی', 'با همان کسی حرف می‌زنی که کار را انجام داده.']].map(([ic, t, d]) => `<li class="flex gap-4 py-5">${i(ic, 'mt-1 size-5 text-muted-foreground')}<div><h3 class="font-medium">${t}</h3><p class="mt-1 text-sm leading-7 text-muted-foreground">${d}</p></div></li>`).join('\n')}
</ul>
</div>
</section>`),

Q('faq-accordion', 'سؤالات متداول (Accordion)', 50, 'هر سؤال با details باز می‌شود و قبلی خودش بسته می‌شود؛ بدون جاوااسکریپت و قابل خواندن برای گوگل.', `
<section class="bg-background px-4 py-16">
<div class="mx-auto max-w-2xl"><h2 class="text-2xl font-bold md:text-3xl">سؤال‌های پرتکرار</h2><div class="mt-6 border-t">
${acc(qs)}
</div></div>
</section>`),
Q('faq-two-col', 'سؤالات متداول دوستونه', 51, 'تیتر و راه تماس در یک ستون، سؤال‌ها در ستون دیگر.', `
<section class="bg-background px-4 py-16 md:py-20">
<div class="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1fr_1.6fr] md:gap-16">
<div><h2 class="text-2xl font-bold md:text-3xl">پیش از خرید بدانید</h2><p class="mt-3 leading-7 text-muted-foreground">جوابت اینجا نبود؟ شنبه تا پنجشنبه، ۹ تا ۱۸ پاسخ می‌دهیم.</p><a href="#" class="${c.bo} mt-6">${i('chat')} گفتگو با پشتیبانی</a></div>
<div class="border-t">
${acc(qs).replace(/name="faq"/g, 'name="faq2"')}
</div>
</div>
</section>`),

O('footer-columns', 'فوتر چهارستونه', 30, 'برند و توضیح، سه ستون لینک، شبکه‌های اجتماعی و نوار کپی‌رایت.', `
<footer class="border-t bg-background px-4 pt-12 pb-6">
<div class="mx-auto max-w-6xl">
<div class="grid grid-cols-2 gap-8 md:grid-cols-[2fr_1fr_1fr_1fr]">
<div class="col-span-2 md:col-span-1">${logo}<p class="mt-3 max-w-xs text-sm leading-7 text-muted-foreground">مبلمان چوبی، ساخته‌شده در کارگاه کوچک ما در کرج.</p></div>
${col('خرید', ['صندلی', 'میز', 'روشنایی', 'حراج'])}
${col('راهنما', ['ارسال و بازگشت', 'نگهداری چوب', 'پیگیری سفارش'])}
${col('ما', ['داستان کارگاه', 'مجله', 'تماس'])}
</div>
<div class="mt-10 flex flex-col-reverse gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between"><p class="${c.m}">© ۱۴۰۵ خانه چوب</p>${social(' -mx-2')}</div>
</div>
</footer>`),
O('footer-simple', 'فوتر ساده یک‌خطی', 31, 'لوگو، چند لینک و شبکه‌های اجتماعی در یک ردیف؛ در موبایل زیر هم.', `
<footer class="border-t bg-background">
<div class="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 md:flex-row md:justify-between">
${logo}
<nav class="flex flex-wrap justify-center gap-x-6" aria-label="لینک‌های فوتر">
${['درباره ما', 'قوانین', 'حریم خصوصی', 'تماس'].map((t) => `<a href="#" class="${c.link} inline-flex min-h-11 items-center">${t}</a>`).join('\n')}
</nav>
${social()}
</div>
</footer>`),
O('footer-cta', 'فوتر با دعوت به اقدام', 32, 'یک دعوت کوتاه بالای لینک‌ها، تا انتهای صفحه هم راه ادامه داشته باشد.', `
<footer class="bg-primary px-4 pt-14 pb-6 text-primary-foreground">
<div class="mx-auto max-w-6xl">
<div class="flex flex-col gap-6 border-b border-primary-foreground/15 pb-12 md:flex-row md:items-end md:justify-between"><h2 class="max-w-lg text-2xl leading-snug font-bold md:text-3xl md:leading-snug">پروژه‌ای در ذهن داری؟ برایمان بنویس.</h2><a href="#" class="inline-flex h-11 w-fit items-center justify-center gap-2 rounded-md bg-primary-foreground px-5 text-sm font-medium text-primary hover:opacity-90 ${c.F}">شروع گفتگو ${i('left')}</a></div>
<div class="flex flex-col gap-4 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between"><p class="opacity-70">© ۱۴۰۵ استودیو نبش</p><nav class="flex flex-wrap gap-x-6" aria-label="لینک‌های فوتر">${['کارها', 'خدمات', 'مجله', 'تماس'].map((t) => `<a href="#" class="inline-flex min-h-11 items-center opacity-70 hover:opacity-100">${t}</a>`).join('')}</nav></div>
</div>
</footer>`),
O('footer-contact', 'فوتر با اطلاعات تماس', 33, 'نشانی، تلفن و ساعت کاری، لینک‌های سریع و جای نمادهای اعتماد (اینماد و ساماندهی).', `
<footer class="border-t bg-muted/50 px-4 py-12">
<div class="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1.5fr_1fr_auto]">
<div>${logo}<address class="mt-4 grid gap-3 text-sm not-italic"><p class="flex gap-3">${i('pin', 'mt-0.5 size-4 text-muted-foreground')}تهران، خیابان ولیعصر، پلاک ۱۰۰</p><p class="flex gap-3">${i('phone', 'mt-0.5 size-4 text-muted-foreground')}<a href="tel:+982100000000" dir="ltr" class="hover:underline">021 0000 0000</a></p><p class="flex gap-3">${i('clock', 'mt-0.5 size-4 text-muted-foreground')}شنبه تا پنجشنبه، ۱۰ تا ۲۰</p></address></div>
${col('دسترسی سریع', ['پیگیری سفارش', 'ارسال و بازگشت', 'نمایندگی‌ها'])}
<div class="flex gap-3"><div class="grid size-24 place-items-center rounded-lg border bg-background p-2 text-center text-xs text-muted-foreground">نماد اعتماد</div><div class="grid size-24 place-items-center rounded-lg border bg-background p-2 text-center text-xs text-muted-foreground">ساماندهی</div></div>
</div>
</footer>`),

X('stats-row', 'ردیف آمار', 70, 'چهار عدد کلیدی با خط جداکننده؛ با dl معنایی، دو ستون در موبایل و چهار ستون در دسکتاپ.', `
<section class="bg-background px-4 py-14">
<dl class="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
${[['سال تجربه', '۱۴'], ['خانه تحویل‌شده', '۲۳۰'], ['مشتری برگشتی', '۶۸٪'], ['میانگین زمان ساخت', '۱۸ روز']].map(([t, v]) => `<div class="flex flex-col-reverse gap-1 border-s ps-5"><dt class="${c.m}">${t}</dt><dd class="text-3xl font-bold">${v}</dd></div>`).join('\n')}
</dl>
</section>`),
X('team-grid', 'اعضای تیم', 71, 'نام، نقش و راه تماس هر نفر در ردیف‌های آرام؛ به‌جای حروف، عکس بگذار.', `
<section class="bg-background px-4 py-16">
<div class="mx-auto max-w-6xl">
${head('آدم‌های پشت کار', 'تیم کوچکی هستیم؛ مستقیم با خود ما حرف می‌زنی.')}
<ul class="mt-10 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
${[['ن‌ر', 'نگار رضایی', 'طراح صنعتی'], ['س‌ک', 'سینا کریمی', 'استاد نجار'], ['م‌ا', 'مینا احمدی', 'مدیر سفارش‌ها'], ['ع‌ح', 'علی حسینی', 'رنگ و پرداخت'], ['ر‌ن', 'رها نوری', 'پشتیبانی'], ['ک‌ص', 'کاوه صادقی', 'ارسال و نصب']].map(([a, n, r]) => `<li class="flex items-center gap-4 border-t py-5">${av(a, 'size-12 text-sm')}<div class="min-w-0 flex-1"><h3 class="font-medium">${n}</h3><p class="${c.m}">${r}</p></div><a href="#" class="${c.ic} text-muted-foreground" aria-label="ایمیل به ${n}">${i('mail')}</a></li>`).join('\n')}
</ul>
</div>
</section>`),
];
