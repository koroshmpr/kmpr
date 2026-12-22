const { i, star, c, av, img, head } = require('../lib');
const C = (slug, title, order, desc, html, center = false) => ({ slug, title, order, desc, html, cat: 'card', center });
const L = (slug, title, order, desc, html, center = false) => ({ slug, title, order, desc, html, cat: 'slider', center });
const stars = (n = 5) => `<p class="flex text-amber-500" role="img" aria-label="امتیاز ${'۰۱۲۳۴۵'[n]} از ۵">${Array.from({ length: 5 }, (_, k) => star(k < n ? 'size-4' : 'size-4 text-muted')).join('')}</p>`;
const plan = (n, d, p, f, hot) => `<div class="flex flex-col ${c.card} p-6${hot ? ' border-primary ring-1 ring-primary' : ''}">
<div class="flex items-center justify-between"><h3 class="font-bold">${n}</h3>${hot ? `<span class="${c.badge} bg-primary text-primary-foreground">انتخاب بیشترها</span>` : ''}</div>
<p class="mt-2 text-sm text-muted-foreground">${d}</p>
${p}
<ul class="mt-6 mb-8 grid gap-3 text-sm">
${f.map((t) => `<li class="flex gap-3">${i('check', 'mt-0.5 size-4 text-muted-foreground')}${t}</li>`).join('\n')}
</ul>
<a href="#" class="${hot ? c.b : c.bo} mt-auto">انتخاب ${n}</a>
</div>`;
const quote = (t, a, n, r) => `<figure class="flex h-full flex-col ${c.card} p-6">
${stars()}
<blockquote class="mt-4 leading-8">${t}</blockquote>
<figcaption class="mt-auto flex items-center gap-3 pt-6">${av(a)}<span class="text-sm"><b class="block font-medium">${n}</b><span class="text-muted-foreground">${r}</span></span></figcaption>
</figure>`;
const Q3 = [['صندلی را دو سال پیش خریدم؛ هنوز لق نشده و پارچه‌اش را خودم عوض کردم.', 'م‌ت', 'مریم توکلی', 'خرید صندلی نیما'], ['اندازه میز را برای دیوار کج خانه ما تغییر دادند و دقیق درآمد.', 'ا‌ش', 'امیر شریفی', 'سفارش میز ناهارخوری'], ['یک گوشه رنگ پریده بود؛ فردایش تعمیرکار فرستادند.', 'ل‌ج', 'لیلا جعفری', 'خرید قفسه کتاب']];
const posts = [['room', 'راهنما', 'چوب بلوط یا گردو؟ فرقشان در خانه', 'رنگ، سختی و قیمت دو چوب پرطرفدار را کنار هم گذاشته‌ایم.', '۶ دقیقه'], ['lamp', 'نور', 'سه نور برای یک نشیمن کوچک', 'با یک چراغ سقفی تنها، اتاق همیشه کوچک‌تر دیده می‌شود.', '۴ دقیقه'], ['desk', 'میز کار', 'ارتفاع درست میز را چطور پیدا کنیم', 'یک خط‌کش و دو دقیقه وقت کافی است.', '۳ دقیقه']];
const scroller = 'flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-4 [scrollbar-width:thin]';
module.exports = [
C('card-pricing', 'جدول قیمت سه‌ستونه', 16, 'سه پلن با پلن پیشنهادی مشخص؛ در موبایل زیر هم.', `
<section class="bg-background px-4 py-16">
<div class="mx-auto max-w-5xl">
${head('قیمت ساده، بدون هزینه پنهان', 'هر وقت خواستی پلن را عوض یا لغو کن.')}
<div class="mt-10 grid gap-4 md:grid-cols-3">
${plan('شروع', 'برای فروشنده تازه‌کار', '<p class="mt-6 text-3xl font-bold">رایگان</p>', ['۲۰ فاکتور در ماه', 'یک کاربر', 'گزارش ماهانه'])}
${plan('فروشگاه', 'برای کسب‌وکار فعال', '<p class="mt-6"><b class="text-3xl font-bold">۲۴۰٬۰۰۰</b> <span class="text-sm text-muted-foreground">تومان در ماه</span></p>', ['فاکتور نامحدود', 'سه کاربر', 'مدیریت انبار', 'پشتیبانی تلفنی'], true)}
${plan('شعبه‌ها', 'برای چند فروشگاه', '<p class="mt-6"><b class="text-3xl font-bold">۶۹۰٬۰۰۰</b> <span class="text-sm text-muted-foreground">تومان در ماه</span></p>', ['همه امکانات فروشگاه', 'کاربر نامحدود', 'انبار جدا برای هر شعبه', 'اتصال به حسابداری'])}
</div>
</div>
</section>`),
C('pricing-toggle', 'قیمت با سوییچ ماهانه/سالانه', 16.5, 'سوییچ دوره پرداخت فقط با CSS؛ قیمت‌ها با has عوض می‌شوند.', `
<section class="group bg-background px-4 py-16">
<div class="mx-auto max-w-3xl">
<div class="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">${head('یک پلن برای هر اندازه', '')}
<div class="flex w-fit rounded-lg bg-muted p-1" role="radiogroup" aria-label="دوره پرداخت">
${[['monthly', 'ماهانه', ' checked'], ['yearly', 'سالانه، ۲ ماه هدیه', '']].map(([v, t, a]) => `<label class="flex h-10 cursor-pointer items-center rounded-md px-4 text-sm font-medium text-muted-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 sm:h-8"><input type="radio" name="billing" value="${v}"${a} class="sr-only">${t}</label>`).join('\n')}
</div></div>
<div class="mt-8 grid gap-4 sm:grid-cols-2">
${[['فروشگاه', 'برای کسب‌وکار فعال', '۲۴۰٬۰۰۰', '۲٬۴۰۰٬۰۰۰', ['فاکتور نامحدود', 'سه کاربر', 'مدیریت انبار'], true], ['شعبه‌ها', 'برای چند فروشگاه', '۶۹۰٬۰۰۰', '۶٬۹۰۰٬۰۰۰', ['کاربر نامحدود', 'انبار هر شعبه', 'اتصال به حسابداری'], false]].map(([n, d, m, y, f, h]) => plan(n, d, `<p class="mt-6 group-has-[[value=yearly]:checked]:hidden"><b class="text-3xl font-bold">${m}</b> <span class="text-sm text-muted-foreground">تومان در ماه</span></p>
<p class="mt-6 hidden group-has-[[value=yearly]:checked]:block"><b class="text-3xl font-bold">${y}</b> <span class="text-sm text-muted-foreground">تومان در سال</span></p>`, f, h)).join('\n')}
</div>
</div>
</section>`),
C('card-blog', 'کارت مقاله', 17, 'سه کارت مقاله: تصویر، دسته، تیتر، خلاصه و زمان مطالعه؛ کل کارت قابل کلیک است.', `
<section class="bg-background px-4 py-16">
<div class="mx-auto max-w-6xl">
<div class="flex items-end justify-between gap-4"><h2 class="text-2xl font-bold">از مجله</h2><a href="#" class="${c.link} inline-flex min-h-11 items-center gap-1">همه مقاله‌ها ${i('left')}</a></div>
<div class="mt-6 grid gap-8 md:grid-cols-3">
${posts.map(([p, k, t, d, m]) => `<article class="group relative">${img(p, '', 'aspect-[3/2] w-full rounded-xl bg-muted object-cover')}<p class="mt-4 text-sm text-muted-foreground">${k} · ${m} مطالعه</p><h3 class="mt-1 text-lg leading-8 font-bold"><a href="#" class="outline-none group-hover:underline before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-[3px] focus-visible:before:ring-ring/50">${t}</a></h3><p class="mt-1 text-sm leading-7 text-muted-foreground">${d}</p></article>`).join('\n')}
</div>
</div>
</section>`),
C('card-features', 'گرید ویژگی‌ها', 18, 'شش ویژگی با آیکون، تیتر و توضیح کوتاه و خط‌های نازک؛ یک، دو یا سه ستون.', `
<section class="bg-background px-4 py-16">
<div class="mx-auto max-w-6xl">
${head('چیزهایی که در استفاده روزمره حس می‌شود', '')}
<div class="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
${[['truck', 'ارسال با نصب', 'میز و قفسه را سر جایش سوار می‌کنیم.'], ['refund', 'بازگشت هفت‌روزه', 'اگر به خانه‌ات نیامد، پسش بده.'], ['shield', 'ضمانت دو ساله', 'اسکلت و اتصال‌ها، بدون اما و اگر.'], ['layers', 'قطعه یدکی', 'پایه، پشتی و رویه جدا فروخته می‌شود.'], ['edit', 'اندازه دلخواه', 'ابعاد را بنویس؛ قیمت را می‌گوییم.'], ['chat', 'مشاوره چیدمان', 'عکس اتاق را بفرست و نظر بگیر.']].map(([ic, t, d]) => `<div class="border-t py-6">${i(ic, 'size-5')}<h3 class="mt-4 font-medium">${t}</h3><p class="mt-1 text-sm leading-7 text-muted-foreground">${d}</p></div>`).join('\n')}
</div>
</div>
</section>`),
C('card-testimonial', 'کارت نظر مشتری', 19, 'سه نظر واقعی با ستاره، نام و خرید مشتری؛ با figure و blockquote استاندارد.', `
<section class="bg-background px-4 py-16">
<div class="mx-auto max-w-6xl">
${head('مشتری‌ها چه گفته‌اند', '')}
<div class="mt-8 grid gap-4 md:grid-cols-3">
${Q3.map((q) => quote(...q)).join('\n')}
</div>
</div>
</section>`),
C('card-profile', 'کارت پروفایل', 20, 'معرفی فروشنده یا نویسنده با نشان تأیید، سه عدد و دکمه‌های دنبال کردن و پیام.', `
<article class="mx-auto w-full max-w-sm ${c.card} p-6">
<div class="flex items-center gap-4">${av('ن‌ر', 'size-16 text-lg')}<div class="min-w-0"><h3 class="flex items-center gap-1.5 text-lg font-bold">نگار رضایی ${i('shield', 'size-4 text-muted-foreground')}<span class="sr-only">تأییدشده</span></h3><p class="${c.m}">سرامیک دست‌ساز، تهران</p></div></div>
<p class="mt-4 text-sm leading-7">لیوان و کاسه می‌سازم؛ هر ماه یک پخت کوچک، حدود شصت تکه.</p>
<dl class="mt-5 grid grid-cols-3 divide-x rounded-lg border py-3 text-center rtl:divide-x-reverse">${[['اثر', '۱۲۸'], ['دنبال‌کننده', '۴٬۲۰۰'], ['امتیاز', '۴٫۹']].map(([t, v]) => `<div class="flex flex-col-reverse"><dt class="text-xs text-muted-foreground">${t}</dt><dd class="font-bold">${v}</dd></div>`).join('')}</dl>
<div class="mt-5 grid grid-cols-2 gap-2"><button type="button" class="${c.b}">دنبال کردن</button><button type="button" class="${c.bo}">پیام</button></div>
</article>`, true),
C('card-horizontal', 'کارت افقی دوره', 22, 'تصویر کنار متن: درس فعلی، پیشرفت و دکمه ادامه؛ در موبایل تصویر بالای متن می‌آید.', `
<article class="mx-auto flex w-full max-w-2xl flex-col overflow-hidden ${c.card} sm:flex-row">
${img('desk', '', 'aspect-video w-full bg-muted object-cover sm:aspect-auto sm:w-56')}
<div class="flex min-w-0 flex-1 flex-col p-5"><p class="${c.m}">درس ۷ از ۱۸</p><h3 class="mt-1 text-lg font-bold">ساخت میز تحریر از صفر</h3><p class="mt-1 text-sm leading-7 text-muted-foreground">این بار: اتصال پایه‌ها بدون پیچ.</p><div class="mt-4 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="پیشرفت دوره" aria-valuenow="38" aria-valuemin="0" aria-valuemax="100"><div class="h-full w-[38%] bg-primary"></div></div><div class="mt-5 flex items-center justify-between"><span class="${c.m}">۲ ساعت و ۱۰ دقیقه مانده</span><a href="#" class="${c.b}">ادامه</a></div></div>
</article>`, true),
C('card-image-overlay', 'کارت دسته‌بندی با تصویر', 23, 'سه دسته با تصویر بزرگ و نام و تعداد زیر آن؛ خوانا روی هر عکسی.', `
<section class="bg-background px-4 py-14">
<div class="mx-auto grid max-w-6xl gap-4 sm:grid-cols-3">
${[['chair', 'صندلی', '۲۴ مدل'], ['lamp', 'روشنایی', '۱۷ مدل'], ['desk', 'میز کار', '۹ مدل']].map(([p, t, d]) => `<a href="#" class="group overflow-hidden ${c.card} ${c.F}"><span class="block overflow-hidden bg-muted">${img(p, '', 'aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none')}</span><span class="flex items-center justify-between p-4"><span><b class="block font-medium">${t}</b><span class="${c.m}">${d}</span></span>${i('left', 'size-4 text-muted-foreground transition-transform group-hover:-translate-x-1')}</span></a>`).join('\n')}
</div>
</section>`),
C('timeline', 'خط زمانی (Timeline)', 26, 'تاریخچه یا روند کار با نقطه روی یک خط، تاریخ و توضیح؛ با ol معنایی.', `
<ol class="mx-auto grid w-full max-w-xl">
${[['۱۳۹۱', 'یک میز کار در گاراژ', 'اولین سفارش، شش صندلی برای یک کافه بود.'], ['۱۳۹۶', 'کارگاه کرج', 'چهار نفر شدیم و خشک‌کن چوب خریدیم.'], ['۱۴۰۱', 'فروش آنلاین', 'ارسال به سراسر ایران شروع شد.'], ['۱۴۰۵', 'قطعه یدکی برای همه', 'هر محصول را می‌شود تعمیر کرد، نه تعویض.']].map(([y, t, d], k, a) => `<li class="grid grid-cols-[3.5rem_auto_1fr] gap-x-4"><time class="pt-0.5 text-sm text-muted-foreground">${y}</time><span class="flex flex-col items-center" aria-hidden="true"><span class="mt-2 size-2 rounded-full ${k === a.length - 1 ? 'bg-primary' : 'bg-muted-foreground/50'}"></span>${k < a.length - 1 ? '<span class="mt-2 w-px flex-1 bg-border"></span>' : ''}</span><div class="pb-8"><h3 class="font-medium">${t}</h3><p class="mt-1 text-sm leading-7 text-muted-foreground">${d}</p></div></li>`).join('\n')}
</ol>`, true),
C('blog-list', 'فهرست مقاله‌ها', 27, 'فهرست فشرده با تصویر کوچک، دسته، تیتر و زمان مطالعه؛ برای ستون کناری یا آرشیو.', `
<ul class="mx-auto w-full max-w-xl divide-y">
${posts.map(([p, k, t, d, m]) => `<li class="group relative flex items-center gap-4 py-4">${img(p, '', 'size-20 shrink-0 rounded-md bg-muted object-cover')}<div class="min-w-0"><p class="text-xs text-muted-foreground">${k} · ${m}</p><h3 class="mt-1 leading-7 font-medium"><a href="#" class="outline-none group-hover:underline before:absolute before:inset-0 before:rounded-md focus-visible:before:ring-[3px] focus-visible:before:ring-ring/50">${t}</a></h3></div></li>`).join('\n')}
</ul>`, true),
C('empty-state', 'حالت خالی (Empty State)', 28, 'وقتی هنوز چیزی نیست: یک جمله روشن و قدم بعدی. به‌درد فهرست سفارش، علاقه‌مندی و جستجو می‌خورد.', `
<div class="mx-auto flex w-full max-w-lg flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
<span class="grid size-12 place-items-center rounded-lg border bg-card">${i('box', 'size-5 text-muted-foreground')}</span>
<h3 class="mt-5 font-bold">هنوز سفارشی نداری</h3>
<p class="mt-2 max-w-xs text-sm leading-7 text-muted-foreground">اولین سفارش که ثبت شود، وضعیت و کد رهگیری‌اش را همین‌جا می‌بینی.</p>
<div class="mt-6 flex flex-wrap justify-center gap-2"><a href="#" class="${c.b}">دیدن محصولات</a><a href="#" class="${c.bg}">پیگیری با کد</a></div>
</div>`, true),
C('page-404', 'صفحه ۴۰۴', 28.5, 'صفحه پیدا نشد با جستجو و سه مسیر پرکاربرد؛ بدون شوخی و بن‌بست.', `
<section class="bg-background px-4 py-20 md:py-28">
<div class="mx-auto max-w-lg">
<p class="${c.m}">خطای ۴۰۴</p><h1 class="mt-2 text-3xl font-bold">این صفحه جابه‌جا شده یا دیگر نیست</h1><p class="mt-4 leading-8 text-muted-foreground">نشانی را بررسی کن یا همین‌جا دنبالش بگرد.</p>
<form role="search" class="mt-6 flex gap-2"><label for="nf-q" class="sr-only">جستجو</label><input id="nf-q" type="search" placeholder="نام محصول یا مقاله" class="${c.inp}"><button type="submit" class="${c.b}">جستجو</button></form>
<ul class="mt-8 divide-y border-y text-sm">${['صفحه اول', 'همه محصولات', 'پیگیری سفارش'].map((t) => `<li><a href="#" class="flex min-h-12 items-center justify-between hover:underline">${t}${i('left', 'size-4 text-muted-foreground')}</a></li>`).join('')}</ul>
</div>
</section>`),

L('slider-hero', 'اسلایدر تمام‌عرض بدون جاوااسکریپت', 10, 'اسلایدر بنر با دکمه‌های ناوبری زیر تصویر؛ فقط با radio و has کار می‌کند.', `
<section class="group bg-background" aria-label="پیشنهادهای ویژه">
<div class="overflow-hidden">
<div class="flex transition-transform duration-500 group-has-[[value=s2]:checked]:translate-x-full group-has-[[value=s3]:checked]:translate-x-[200%] motion-reduce:transition-none ltr:group-has-[[value=s2]:checked]:-translate-x-full ltr:group-has-[[value=s3]:checked]:-translate-x-[200%]">
${[['chair', 'مجموعه بلوط روشن', 'هشت مدل صندلی، از ۲٬۹۰۰٬۰۰۰ تومان'], ['lamp', 'نور گرم برای شب‌های بلند', 'چراغ‌های رومیزی با کلید کم‌نور'], ['desk', 'میز کار جمع‌وجور', 'برای اتاق‌های زیر ده متر']].map(([p, t, d]) => `<div class="w-full shrink-0 bg-muted"><div class="mx-auto grid max-w-6xl items-center md:grid-cols-2"><div class="px-6 py-10 md:py-20"><h2 class="text-2xl leading-snug font-bold md:text-4xl md:leading-snug">${t}</h2><p class="mt-3 text-muted-foreground">${d}</p><a href="#" class="${c.b} mt-6">دیدن مجموعه</a></div>${img(p, '', 'aspect-[4/3] w-full object-cover')}</div></div>`).join('\n')}
</div>
</div>
<div class="flex justify-center gap-1 py-3" role="radiogroup" aria-label="انتخاب اسلاید">
${['s1', 's2', 's3'].map((s, k) => `<label class="grid h-11 w-12 cursor-pointer place-items-center rounded-md has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"><input type="radio" name="slide" value="${s}"${k ? '' : ' checked'} class="peer sr-only"><span class="sr-only">اسلاید ${'۱۲۳'[k]}</span><span class="h-1 w-8 rounded-full bg-border transition-colors peer-checked:bg-primary" aria-hidden="true"></span></label>`).join('\n')}
</div>
</section>`),
L('slider-cards', 'اسلایدر محصول (Scroll Snap)', 11, 'کارت‌ها با انگشت یا اسکرول جابه‌جا می‌شوند و روی هر کارت می‌ایستند؛ بدون کتابخانه.', `
<section class="bg-background py-14">
<div class="mx-auto max-w-6xl">
<div class="flex items-end justify-between px-4"><h2 class="text-2xl font-bold">تازه رسیده</h2><a href="#" class="${c.link} inline-flex min-h-11 items-center gap-1">همه ${i('left')}</a></div>
<ul class="mt-4 ${scroller}" tabindex="0" aria-label="محصولات تازه">
${[['chair', 'صندلی نیما', '۳٬۴۵۰٬۰۰۰'], ['lamp', 'چراغ رومیزی', '۱٬۲۸۰٬۰۰۰'], ['mug', 'لیوان سرامیکی', '۲۴۰٬۰۰۰'], ['desk', 'میز تحریر آوا', '۸٬۹۰۰٬۰۰۰'], ['watch', 'ساعت مچی کلاسیک', '۲٬۱۰۰٬۰۰۰'], ['bag', 'کیف دوشی چرم', '۱٬۹۵۰٬۰۰۰']].map(([p, t, v]) => `<li class="w-[62%] shrink-0 snap-start sm:w-56"><a href="#" class="block rounded-lg ${c.F}">${img(p, t, 'aspect-square w-full rounded-lg bg-muted object-cover')}<b class="mt-3 block text-sm font-medium">${t}</b><span class="${c.m}">${v} تومان</span></a></li>`).join('\n')}
</ul>
</div>
</section>`),
L('slider-testimonials', 'اسلایدر نظرات مشتری', 12, 'کارت‌های نظر با اسکرول اسنپ؛ در دسکتاپ چند کارت با هم دیده می‌شود.', `
<section class="bg-background py-14">
<div class="mx-auto max-w-6xl">
<h2 class="px-4 text-2xl font-bold">بعد از خرید</h2>
<div class="mt-6 ${scroller}" tabindex="0" role="region" aria-label="نظر مشتری‌ها">
${[...Q3, ['بسته‌بندی حرف نداشت؛ حتی یک خط هم نیفتاده بود.', 'پ‌م', 'پویا مرادی', 'خرید چراغ رومیزی']].map((q) => `<div class="w-[85%] shrink-0 snap-start sm:w-80">${quote(...q)}</div>`).join('\n')}
</div>
</div>
</section>`),
L('slider-tabs', 'نمایش بخش‌ها با تب تصویری', 13, 'فهرست سه ویژگی کنار تصویر؛ با انتخاب هر کدام تصویر عوض می‌شود. فقط CSS.', `
<section class="group bg-background px-4 py-16">
<div class="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[1fr_1.4fr] md:gap-12">
<div class="grid gap-2" role="radiogroup" aria-label="ویژگی‌ها">
${[['t1', 'چوب یک‌تکه', 'بدون روکش؛ سنباده می‌خورد و نو می‌شود.'], ['t2', 'نور قابل تنظیم', 'از نور مطالعه تا چراغ خواب.'], ['t3', 'جای کابل پنهان', 'روی میز فقط چیزهایی که لازم داری.']].map(([v, t, d], k) => `<label class="cursor-pointer rounded-lg border border-transparent p-4 transition-colors hover:bg-accent/50 has-checked:border-border has-checked:bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"><input type="radio" name="feature" value="${v}"${k ? '' : ' checked'} class="sr-only"><span class="block font-medium">${t}</span><span class="mt-1 block text-sm leading-7 text-muted-foreground">${d}</span></label>`).join('\n')}
</div>
<div class="overflow-hidden rounded-xl border bg-muted">
${[['t1', 'chair'], ['t2', 'lamp'], ['t3', 'desk']].map(([v, p]) => img(p, '', `hidden aspect-[4/3] w-full object-cover group-has-[[value=${v}]:checked]:block`)).join('\n')}
</div>
</div>
</section>`),
L('slider-logos', 'ردیف لوگوی مشتری‌ها', 14, 'لوگوها در یک حرکت آرام و بی‌پایان؛ با هاور می‌ایستد و با «حرکت کمتر» ثابت است.', `
<section class="overflow-hidden border-y bg-background py-10">
<style>
@keyframes logos { to { transform: translateX(50%) } }
.logos { animation: logos 30s linear infinite }
.logos:hover { animation-play-state: paused }
@media (prefers-reduced-motion: reduce) { .logos { animation: none } }
</style>
<p class="text-center ${c.m}">بیش از ۲۰۰ کسب‌وکار با ما کار می‌کنند</p>
<div class="logos mt-6 flex w-max">
${['', ' aria-hidden="true"'].map((h) => `<ul class="flex shrink-0 items-center"${h}>${['نارون', 'کافه نبش', 'آبان', 'دیدار', 'هفت‌خوان', 'سیمرغ', 'کارگاه یک'].map((t) => `<li class="px-8 text-lg font-bold whitespace-nowrap text-muted-foreground">${t}</li>`).join('')}</ul>`).join('\n')}
</div>
</section>`),
L('slider-before-after', 'قبل و بعد (اسلایدر مقایسه)', 14.5, 'مقایسه دو تصویر با یک نوار کشویی؛ یک خط جاوااسکریپت مقدار را به CSS می‌دهد.', `
<figure class="mx-auto w-full max-w-2xl">
<div class="relative overflow-hidden rounded-xl border bg-muted [--pos:50%]" dir="ltr">
${img('room', 'اتاق بعد از بازسازی', 'aspect-video w-full object-cover')}
${img('room', 'اتاق قبل از بازسازی', 'absolute inset-0 size-full object-cover brightness-75 grayscale [clip-path:inset(0_calc(100%-var(--pos))_0_0)]')}
<span class="pointer-events-none absolute inset-y-0 left-(--pos) w-0.5 bg-background" aria-hidden="true"><span class="absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full border bg-background shadow-sm">${i('updown', 'size-4 rotate-90')}</span></span>
<input type="range" min="0" max="100" value="50" aria-label="مقایسه قبل و بعد" oninput="this.parentElement.style.setProperty('--pos', this.value + '%')" class="absolute inset-0 size-full cursor-ew-resize opacity-0">
</div>
<figcaption class="mt-3 flex justify-between ${c.m}"><span>بعد</span><span>قبل</span></figcaption>
</figure>`, true),
];
