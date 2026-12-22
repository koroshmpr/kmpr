const { i, star, c, av, img } = require('../lib');
const ok = 'text-emerald-600 dark:text-emerald-400', warn = 'text-amber-600 dark:text-amber-400';
const C = (slug, title, order, desc, html) => ({ slug, title, order, desc, html, cat: 'ui', center: true });
const panel = 'rounded-lg border bg-popover text-popover-foreground shadow-md';
const item = `flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm hover:bg-accent sm:min-h-9 ${c.F}`;
module.exports = [
C('buttons-set', 'مجموعه دکمه‌ها (Button)', 80, 'شش حالت دکمه: اصلی، ثانویه، خطی، متنی، خطرناک و لینک؛ همراه حالت آیکون‌دار، در حال ارسال و غیرفعال.', `
<div class="grid justify-items-center gap-6">
<div class="flex flex-wrap items-center justify-center gap-3">
<button type="button" class="${c.b}">ذخیره تغییرات</button>
<button type="button" class="${c.bs}">پیش‌نویس</button>
<button type="button" class="${c.bo}">پیش‌نمایش</button>
<button type="button" class="${c.bg}">انصراف</button>
<button type="button" class="${c.bd}">حذف پروژه</button>
</div>
<div class="flex flex-wrap items-center justify-center gap-3">
<button type="button" class="${c.b}">${i('plus')} سفارش جدید</button>
<button type="button" class="${c.bo}">${i('dl')} دانلود فاکتور</button>
<button type="button" disabled class="${c.b}"><svg class="size-4 shrink-0 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg> در حال ارسال…</button>
<button type="button" class="${c.ic} border border-input" aria-label="گزینه‌های بیشتر">${i('dots')}</button>
<a href="#" class="inline-flex min-h-11 items-center rounded-sm text-sm font-medium underline-offset-4 hover:underline sm:min-h-10 ${c.F}">مشاهده راهنما</a>
</div>
</div>`),
C('button-group', 'دکمه‌های چسبیده (Button Group)', 80.5, 'چند کار مرتبط در یک گروه: دکمه با منوی کنارش، تغییر نما و کم‌وزیاد کردن.', `
<div class="flex flex-wrap items-center justify-center gap-4">
<div class="inline-flex -space-x-px rtl:space-x-reverse" role="group" aria-label="انتشار">
<button type="button" class="${c.b} rounded-e-none">انتشار</button>
<button type="button" class="${c.b} rounded-s-none border-s border-primary-foreground/20 px-3" aria-label="گزینه‌های انتشار">${i('down')}</button>
</div>
<div class="inline-flex -space-x-px rtl:space-x-reverse" role="group" aria-label="نمایش">
<button type="button" aria-pressed="true" class="${c.bo} rounded-e-none aria-pressed:bg-accent">${i('grid')} شبکه</button>
<button type="button" aria-pressed="false" class="${c.bo} rounded-s-none aria-pressed:bg-accent">${i('menu')} فهرست</button>
</div>
</div>`),
C('alerts-set', 'پیام‌های هشدار (Alert)', 81, 'پیام ثابت داخل صفحه برای خبر، موفقیت و خطا؛ با آیکون، توضیح و دکمه اقدام.', `
<div class="mx-auto grid w-full max-w-xl gap-3">
<div role="status" class="flex gap-3 rounded-lg border bg-card p-4 text-sm">
${i('info', 'mt-1 size-4 text-muted-foreground')}
<div class="min-w-0 flex-1"><p class="font-medium">نسخه تازه آماده است</p><p class="mt-1 leading-6 text-muted-foreground">برای دیدن تغییرات، صفحه را یک بار تازه کنید.</p></div>
<button type="button" class="-my-2 h-fit rounded-sm py-3 font-medium underline-offset-4 hover:underline ${c.F}">تازه کردن</button>
</div>
<div role="status" class="flex gap-3 rounded-lg border bg-card p-4 text-sm">
${i('check', `mt-1 size-4 ${ok}`)}
<div class="min-w-0 flex-1"><p class="font-medium">پرداخت انجام شد</p><p class="mt-1 leading-6 text-muted-foreground">رسید به ایمیل شما فرستاده شد. شماره پیگیری: ۴۸۲۱۹۰</p></div>
</div>
<div role="alert" class="flex gap-3 rounded-lg border border-destructive/40 bg-card p-4 text-sm">
${i('alert', 'mt-1 size-4 text-destructive')}
<div class="min-w-0 flex-1"><p class="font-medium text-destructive">کارت بانکی رد شد</p><p class="mt-1 leading-6 text-muted-foreground">موجودی کافی نیست یا رمز پویا منقضی شده است. دوباره امتحان کنید یا کارت دیگری وارد کنید.</p></div>
</div>
</div>`),
C('badges-set', 'برچسب‌ها (Badge)', 82, 'برچسب وضعیت، دسته، شمارنده و فیلتر قابل حذف؛ مناسب جدول و کارت.', `
<div class="grid justify-items-center gap-5">
<div class="flex flex-wrap justify-center gap-2">
<span class="${c.badge} bg-primary text-primary-foreground">جدید</span>
<span class="${c.badge} bg-secondary text-secondary-foreground">آموزش</span>
<span class="${c.badge} border">پیش‌نویس</span>
<span class="${c.badge} bg-destructive text-white">ناموجود</span>
</div>
<div class="flex flex-wrap justify-center gap-2">
<span class="${c.badge} border"><span class="size-1.5 rounded-full bg-emerald-500"></span>پرداخت شد</span>
<span class="${c.badge} border"><span class="size-1.5 rounded-full bg-amber-500"></span>در انتظار</span>
<span class="${c.badge} border"><span class="size-1.5 rounded-full bg-muted-foreground"></span>لغو شد</span>
</div>
<div class="flex flex-wrap justify-center gap-2">
<span class="inline-flex h-9 items-center gap-1 rounded-md bg-secondary ps-3 text-sm">کمتر از ۲ میلیون<button type="button" class="grid size-9 place-items-center rounded-md text-muted-foreground hover:text-foreground ${c.F}" aria-label="حذف فیلتر قیمت">${i('x', 'size-3.5')}</button></span>
<span class="inline-flex h-9 items-center gap-1 rounded-md bg-secondary ps-3 text-sm">چرم طبیعی<button type="button" class="grid size-9 place-items-center rounded-md text-muted-foreground hover:text-foreground ${c.F}" aria-label="حذف فیلتر جنس">${i('x', 'size-3.5')}</button></span>
</div>
</div>`),
C('avatar-group', 'آواتار و گروه آواتار', 83, 'آواتار با حروف نام، نشان آنلاین، گروه روی هم با شمارنده و ردیف کاربر.', `
<div class="grid justify-items-center gap-8">
<div class="flex items-center gap-4">
${av('ن‌ر', 'size-8 text-xs')}
${av('ن‌ر', 'size-10 text-sm')}
<span class="relative">${av('س‌ک', 'size-12 text-base')}<span class="absolute bottom-0 end-0 size-3 rounded-full border-2 border-background bg-emerald-500"><span class="sr-only">آنلاین</span></span></span>
</div>
<div class="flex items-center gap-3">
<div class="flex -space-x-2 rtl:space-x-reverse">
${['ن‌ر', 'س‌ک', 'م‌ا', 'ع‌ح'].map((t) => av(t, 'size-9 border-2 border-background text-xs')).join('\n')}
</div>
<p class="${c.m}">نگار، سینا و ۱۲ نفر دیگر</p>
</div>
</div>`),
C('toggle-switch', 'کلید روشن/خاموش (Switch)', 84, 'سوییچ واقعی با checkbox: با کیبورد کار می‌کند و حالت فوکوس و غیرفعال دارد. بدون جاوااسکریپت.', `
<div class="mx-auto grid w-full max-w-md divide-y rounded-xl border bg-card">
${[['پیامک وضعیت سفارش', 'ارسال، تحویل و مرجوعی', ' checked'], ['خبر تخفیف‌ها', 'حداکثر دو پیام در ماه', ''], ['ورود دو مرحله‌ای', 'برای مدیران اجباری است', ' checked disabled']].map(([t, d, a]) => `<label class="flex cursor-pointer items-center justify-between gap-4 p-4 has-disabled:cursor-not-allowed has-disabled:opacity-60">
<span><span class="block text-sm font-medium">${t}</span><span class="mt-0.5 block text-sm text-muted-foreground">${d}</span></span>
<input type="checkbox" role="switch"${a} class="peer sr-only">
<span class="flex h-6 w-10 shrink-0 items-center rounded-full bg-input p-0.5 transition-colors peer-checked:bg-primary peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50 peer-checked:[&>span]:-translate-x-4 ltr:peer-checked:[&>span]:translate-x-4" aria-hidden="true"><span class="size-5 rounded-full bg-background shadow-sm transition-transform"></span></span>
</label>`).join('\n')}
</div>`),
C('tabs-underline', 'تب‌ها (Tabs)', 85, 'دو سبک تب: دکمه‌ای و خط‌دار. فقط CSS؛ با کلیدهای جهت‌نما جابه‌جا می‌شود.', `
<div class="mx-auto w-full max-w-lg">
<div class="group">
<div class="flex rounded-lg bg-muted p-1" role="radiogroup" aria-label="بازه گزارش">
${[['day', 'روزانه', ' checked'], ['week', 'هفتگی', ''], ['month', 'ماهانه', '']].map(([v, t, a]) => `<label class="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-md text-sm font-medium text-muted-foreground has-checked:bg-background has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 sm:h-8"><input type="radio" name="range" value="${v}"${a} class="sr-only">${t}</label>`).join('\n')}
</div>
<div class="mt-4 hidden rounded-xl border bg-card p-6 group-has-[[value=day]:checked]:block"><p class="${c.m}">فروش امروز</p><p class="mt-1 text-2xl font-bold">۴٬۸۵۰٬۰۰۰ تومان</p></div>
<div class="mt-4 hidden rounded-xl border bg-card p-6 group-has-[[value=week]:checked]:block"><p class="${c.m}">فروش این هفته</p><p class="mt-1 text-2xl font-bold">۳۱٬۲۰۰٬۰۰۰ تومان</p></div>
<div class="mt-4 hidden rounded-xl border bg-card p-6 group-has-[[value=month]:checked]:block"><p class="${c.m}">فروش این ماه</p><p class="mt-1 text-2xl font-bold">۱۲۴٬۰۰۰٬۰۰۰ تومان</p></div>
</div>
<div class="mt-10 flex gap-6 overflow-x-auto border-b" role="radiogroup" aria-label="بخش‌های محصول">
${[['توضیحات', ' checked'], ['مشخصات', ''], ['نظرها (۲۴)', '']].map(([t, a]) => `<label class="flex h-11 shrink-0 cursor-pointer items-center border-b-2 border-transparent text-sm font-medium text-muted-foreground has-checked:border-foreground has-checked:text-foreground has-focus-visible:text-foreground"><input type="radio" name="section"${a} class="sr-only">${t}</label>`).join('\n')}
</div>
</div>`),
C('steps', 'مراحل (Stepper)', 86, 'مراحل خرید با مرحله انجام‌شده، فعلی و بعدی؛ مرحله فعلی با aria-current مشخص است.', `
<ol class="mx-auto flex w-full max-w-2xl items-center" aria-label="مراحل خرید">
<li class="flex items-center gap-2 text-sm"><span class="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">${i('check', 'size-3.5')}</span><span class="hidden sm:inline">سبد خرید</span></li>
<li class="mx-3 h-px flex-1 bg-primary" aria-hidden="true"></li>
<li class="flex items-center gap-2 text-sm font-medium" aria-current="step"><span class="grid size-7 shrink-0 place-items-center rounded-full border-2 border-primary text-xs">۲</span>نشانی و ارسال</li>
<li class="mx-3 h-px flex-1 bg-border" aria-hidden="true"></li>
<li class="flex items-center gap-2 text-sm text-muted-foreground"><span class="grid size-7 shrink-0 place-items-center rounded-full border text-xs">۳</span><span class="hidden sm:inline">پرداخت</span></li>
</ol>`),
C('progress-bars', 'نوار پیشرفت (Progress)', 87, 'نوار پیشرفت بارگذاری، مصرف فضا و حلقه درصد؛ با نقش درست برای صفحه‌خوان.', `
<div class="mx-auto grid w-full max-w-md gap-8">
<div>
<div class="flex justify-between text-sm"><span class="font-medium">بارگذاری عکس‌ها</span><span class="text-muted-foreground">۶۴٪</span></div>
<div class="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="بارگذاری عکس‌ها" aria-valuenow="64" aria-valuemin="0" aria-valuemax="100"><div class="h-full w-[64%] rounded-full bg-primary"></div></div>
</div>
<div class="flex items-center gap-4">
<div class="relative grid size-16 shrink-0 place-items-center" role="progressbar" aria-label="تکمیل پروفایل" aria-valuenow="75" aria-valuemin="0" aria-valuemax="100">
<svg class="absolute inset-0 size-full -rotate-90" viewBox="0 0 36 36" fill="none" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="18" cy="18" r="16" class="stroke-muted"/><circle cx="18" cy="18" r="16" class="stroke-primary" pathLength="100" stroke-dasharray="75 100"/></svg>
<span class="text-sm font-medium">۷۵٪</span>
</div>
<div><p class="text-sm font-medium">پروفایل تقریباً کامل است</p><p class="mt-1 text-sm text-muted-foreground">فقط عکس و شماره شبا مانده.</p></div>
</div>
</div>`),
C('dropdown-details', 'منوی کشویی (Dropdown)', 88, 'منوی حساب با عنوان، گزینه‌ها، جداکننده و گزینه خطرناک؛ با details و بدون جاوااسکریپت.', `
<details class="relative mx-auto w-fit">
<summary class="${c.bo} list-none [&::-webkit-details-marker]:hidden">حساب من ${i('down')}</summary>
<div class="absolute start-0 top-full z-20 mt-2 w-60 ${panel} p-1">
<div class="px-2 py-2"><p class="text-sm font-medium">نگار رضایی</p><p class="mt-0.5 text-start text-xs text-muted-foreground" dir="ltr">negar@example.com</p></div>
<hr class="-mx-1 my-1">
<a href="#" class="${item}">${i('user', 'size-4 text-muted-foreground')} پروفایل</a>
<a href="#" class="${item}">${i('bag', 'size-4 text-muted-foreground')} سفارش‌ها <span class="ms-auto text-xs text-muted-foreground">۳</span></a>
<a href="#" class="${item}">${i('gear', 'size-4 text-muted-foreground')} تنظیمات</a>
<hr class="-mx-1 my-1">
<button type="button" class="${item} text-destructive">${i('out')} خروج از حساب</button>
</div>
</details>`),
C('modal-popover', 'پنجره تأیید (Dialog)', 89, 'پنجره تأیید با ویژگی popover مرورگر: با Esc و کلیک بیرون بسته می‌شود؛ بدون جاوااسکریپت.', `
<div class="text-center">
<button type="button" popovertarget="confirm" class="${c.bo}">حذف نشانی</button>
<div id="confirm" popover="auto" role="dialog" aria-labelledby="confirm-t" class="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border bg-popover p-6 text-start text-popover-foreground shadow-lg backdrop:bg-black/50">
<h2 id="confirm-t" class="text-lg font-bold">نشانی «دفتر» حذف شود؟</h2>
<p class="mt-2 text-sm leading-7 text-muted-foreground">این نشانی از حساب شما پاک می‌شود. سفارش‌هایی که قبلاً ثبت کرده‌اید تغییری نمی‌کنند.</p>
<div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
<button type="button" popovertarget="confirm" popovertargetaction="hide" class="${c.bo}">انصراف</button>
<button type="button" class="${c.bd}">حذف نشانی</button>
</div>
</div>
</div>`),
C('dialog-form', 'پنجره با فرم', 89.5, 'ویرایش سریع بدون ترک صفحه: عنوان، دو فیلد و دکمه ذخیره در یک پنجره.', `
<div class="text-center">
<button type="button" popovertarget="edit" class="${c.bo}">${i('edit')} ویرایش پروفایل</button>
<div id="edit" popover="auto" role="dialog" aria-labelledby="edit-t" class="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border bg-popover p-6 text-start text-popover-foreground shadow-lg backdrop:bg-black/50">
<div class="flex items-start justify-between gap-4">
<div><h2 id="edit-t" class="text-lg font-bold">ویرایش پروفایل</h2><p class="mt-1 text-sm text-muted-foreground">این نام کنار نظرهای شما دیده می‌شود.</p></div>
<button type="button" popovertarget="edit" popovertargetaction="hide" class="${c.ic} -me-2 -mt-2" aria-label="بستن">${i('x')}</button>
</div>
<form class="mt-6 grid gap-4">
<div class="grid gap-2"><label for="edit-name" class="${c.lab}">نام نمایشی</label><input id="edit-name" type="text" value="نگار رضایی" class="${c.inp}"></div>
<div class="grid gap-2"><label for="edit-bio" class="${c.lab}">درباره من</label><textarea id="edit-bio" rows="3" placeholder="در یک جمله خودت را معرفی کن" class="${c.area}"></textarea></div>
<button type="submit" class="${c.b} mt-2">ذخیره</button>
</form>
</div>
</div>`),
C('sheet-cart', 'سبد خرید کشویی (Sheet)', 90, 'پنل کناری با فهرست کالاها، جمع خرید و دکمه پرداخت؛ در موبایل تمام‌عرض. بدون جاوااسکریپت.', `
<div class="text-center">
<button type="button" popovertarget="cart" class="${c.bo}">${i('bag')} سبد خرید <span class="rounded-md bg-primary px-1.5 text-xs leading-5 text-primary-foreground">۲</span></button>
<div id="cart" popover="auto" role="dialog" aria-labelledby="cart-t" class="fixed inset-y-0 start-auto end-0 h-dvh max-h-none w-full max-w-sm border-s bg-background text-start text-foreground shadow-lg backdrop:bg-black/50">
<div class="flex h-full flex-col">
<div class="flex items-center justify-between border-b px-5 py-3"><h2 id="cart-t" class="font-bold">سبد خرید</h2><button type="button" popovertarget="cart" popovertargetaction="hide" class="${c.ic} -me-2" aria-label="بستن">${i('x')}</button></div>
<ul class="flex-1 divide-y overflow-y-auto px-5">
${[['chair', 'صندلی چوبی نیما', 'بلوط روشن', '۳٬۴۵۰٬۰۰۰'], ['lamp', 'چراغ رومیزی', 'مشکی', '۱٬۲۸۰٬۰۰۰']].map(([p, t, s, pr]) => `<li class="flex gap-4 py-4">
${img(p, t, 'size-20 shrink-0 rounded-md bg-muted object-cover')}
<div class="flex min-w-0 flex-1 flex-col"><p class="text-sm font-medium">${t}</p><p class="mt-1 text-sm text-muted-foreground">${s}</p><div class="mt-auto flex items-center justify-between text-sm"><span class="font-medium">${pr}</span><button type="button" class="${c.link}">حذف</button></div></div>
</li>`).join('\n')}
</ul>
<div class="border-t p-5">
<div class="flex justify-between text-sm"><span class="text-muted-foreground">جمع خرید</span><span class="font-bold">۴٬۷۳۰٬۰۰۰ تومان</span></div>
<a href="#" class="${c.b} mt-4 w-full">ادامه و پرداخت</a>
</div>
</div>
</div>
</div>`),
C('command-menu', 'جستجوی سریع (Command)', 91, 'پنجره جستجو با گروه نتیجه‌ها و میان‌بر کیبورد؛ برای پنل و سایت مستندات.', `
<div class="mx-auto w-full max-w-lg overflow-hidden ${panel}">
<label class="flex items-center gap-3 border-b px-4">${i('search', 'size-4 text-muted-foreground')}<span class="sr-only">جستجو</span><input type="search" placeholder="دنبال چه می‌گردی؟" class="h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"></label>
<div class="p-2">
<p class="px-2 py-1.5 text-xs text-muted-foreground">کارهای سریع</p>
<a href="#" class="${item} bg-accent">${i('plus', 'size-4 text-muted-foreground')} سفارش جدید <kbd class="ms-auto rounded border bg-muted px-1.5 font-sans text-xs text-muted-foreground" dir="ltr">Ctrl N</kbd></a>
<a href="#" class="${item}">${i('users', 'size-4 text-muted-foreground')} افزودن مشتری</a>
<p class="mt-2 px-2 py-1.5 text-xs text-muted-foreground">صفحه‌ها</p>
<a href="#" class="${item}">${i('chart', 'size-4 text-muted-foreground')} گزارش فروش</a>
<a href="#" class="${item}">${i('box', 'size-4 text-muted-foreground')} انبار</a>
<a href="#" class="${item}">${i('gear', 'size-4 text-muted-foreground')} تنظیمات فروشگاه</a>
</div>
</div>`),
C('tooltip', 'راهنمای کوچک (Tooltip)', 92, 'توضیح کوتاه که با هاور یا فوکوس کیبورد دیده می‌شود؛ فقط CSS.', `
<div class="flex justify-center gap-2 pt-10">
${[['copy', 'کپی لینک'], ['dl', 'دانلود PDF'], ['trash', 'حذف']].map(([ic, t]) => `<button type="button" class="${c.ic} group relative border border-input" aria-label="${t}">${i(ic)}<span class="pointer-events-none absolute bottom-full mb-2 rounded-md bg-primary px-2.5 py-1.5 text-xs whitespace-nowrap text-primary-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true">${t}</span></button>`).join('\n')}
</div>`),
C('toast', 'اعلان شناور (Toast)', 93, 'اعلان کوتاه گوشه صفحه: نتیجه کار، امکان برگرداندن و خطای ارتباط.', `
<div class="mx-auto grid w-full max-w-sm gap-3">
<div role="status" class="flex items-center gap-3 ${panel} p-4 text-sm">${i('check', `size-4 ${ok}`)}<p class="min-w-0 flex-1">نشانی تازه ذخیره شد.</p><button type="button" class="${c.ic} -my-2 -me-2 text-muted-foreground" aria-label="بستن">${i('x')}</button></div>
<div role="status" class="flex items-center gap-3 ${panel} p-4 text-sm"><p class="min-w-0 flex-1">«چراغ رومیزی» از سبد حذف شد.</p><button type="button" class="rounded-md border border-input px-3 py-2.5 font-medium hover:bg-accent sm:py-1.5 ${c.F}">برگرداندن</button></div>
<div role="alert" class="flex items-start gap-3 ${panel} p-4 text-sm">${i('alert', 'mt-1 size-4 text-destructive')}<div class="min-w-0 flex-1"><p class="font-medium">پیام فرستاده نشد</p><p class="mt-1 text-muted-foreground">اینترنت را بررسی کنید و دوباره بفرستید.</p></div></div>
</div>`),
C('breadcrumb', 'مسیر صفحه (Breadcrumb)', 94, 'مسیر صفحه با جداکننده؛ در مسیر طولانی بخش میانی جمع می‌شود.', `
<div class="grid justify-items-center gap-6">
${[['خانه', 'فروشگاه', 'صندلی'], ['خانه', '…', 'اتاق کار', 'صندلی چوبی نیما']].map((l, n) => `<nav aria-label="مسیر صفحه${n ? ' (کوتاه‌شده)' : ''}">
<ol class="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
${l.map((t, k) => (k ? `<li aria-hidden="true">${i('left', 'size-3.5')}</li>\n` : '') + (k === l.length - 1 ? `<li><span class="text-foreground" aria-current="page">${t}</span></li>` : t === '…' ? '<li><span aria-hidden="true">…</span><span class="sr-only">چند صفحه میانی</span></li>' : `<li><a href="#" class="${c.link} inline-flex min-h-9 items-center">${t}</a></li>`)).join('\n')}
</ol>
</nav>`).join('\n')}
</div>`),
C('pagination', 'صفحه‌بندی (Pagination)', 95, 'صفحه‌بندی با شماره در دسکتاپ و «قبلی / بعدی» در موبایل؛ صفحه فعلی با aria-current.', `
<nav class="flex items-center justify-center gap-1" aria-label="صفحه‌بندی">
<a href="#" class="${c.bg} px-3">${i('right')} قبلی</a>
<ul class="hidden items-center gap-1 sm:flex">
<li><a href="#" class="${c.ic} text-sm">۱</a></li>
<li><a href="#" aria-current="page" class="${c.ic} border border-input text-sm font-medium">۲</a></li>
<li><a href="#" class="${c.ic} text-sm">۳</a></li>
<li class="grid size-9 place-items-center text-muted-foreground" aria-hidden="true">…</li>
<li><a href="#" class="${c.ic} text-sm">۱۲</a></li>
</ul>
<span class="px-3 text-sm text-muted-foreground sm:hidden">۲ از ۱۲</span>
<a href="#" class="${c.bg} px-3">بعدی ${i('left')}</a>
</nav>`),
C('skeletons', 'جای‌خالی بارگذاری (Skeleton)', 96, 'شکل خاکستری محتوا تا رسیدن داده؛ برای کارت و فهرست. با تنظیم «حرکت کمتر» ثابت می‌ماند.', `
<div class="mx-auto grid w-full max-w-2xl gap-6 sm:grid-cols-2" role="status">
<span class="sr-only">در حال بارگذاری</span>
<div class="${c.card} animate-pulse p-4 motion-reduce:animate-none" aria-hidden="true"><div class="aspect-video rounded-md bg-muted"></div><div class="mt-4 h-4 w-2/3 rounded bg-muted"></div><div class="mt-3 h-3 rounded bg-muted"></div><div class="mt-2 h-3 w-4/5 rounded bg-muted"></div></div>
<div class="grid animate-pulse content-start gap-5 motion-reduce:animate-none" aria-hidden="true">
${[1, 2, 3, 4].map((n) => `<div class="flex items-center gap-3"><div class="size-10 rounded-full bg-muted"></div><div class="flex-1"><div class="h-3.5 ${n % 2 ? 'w-1/2' : 'w-2/5'} rounded bg-muted"></div><div class="mt-2 h-3 ${n % 2 ? 'w-4/5' : 'w-3/4'} rounded bg-muted"></div></div></div>`).join('\n')}
</div>
</div>`),
C('calendar-jalali', 'تقویم ماه شمسی (Calendar)', 97, 'یک ماه شمسی با شنبه در ستون اول، بازه انتخاب‌شده، امروز و روزهای بسته؛ آماده وصل شدن به داده.', `
<div class="mx-auto w-full max-w-xs ${c.card} p-4">
<div class="flex items-center justify-between"><button type="button" class="${c.ic}" aria-label="ماه قبل">${i('right')}</button><p class="text-sm font-medium">دی ۱۴۰۵</p><button type="button" class="${c.ic}" aria-label="ماه بعد">${i('left')}</button></div>
<div class="mt-3 grid grid-cols-7 text-center text-xs text-muted-foreground" aria-hidden="true">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((d) => `<span class="py-2">${d}</span>`).join('')}</div>
<div class="grid grid-cols-7 gap-y-1 text-sm">
${Array.from({ length: 30 }, (_, k) => {
	const d = k + 1, fa = String(d).replace(/\d/g, (x) => '۰۱۲۳۴۵۶۷۸۹'[x]), st = d === 1 ? ' col-start-4' : '';
	const base = `h-10 ${c.F}${st}`;
	if (d === 14 || d === 18) return `<button type="button" aria-pressed="true" class="${base} rounded-md bg-primary text-primary-foreground">${fa}</button>`;
	if (d > 14 && d < 18) return `<button type="button" aria-pressed="true" class="${base} bg-accent">${fa}</button>`;
	if ((d + 3) % 7 === 0) return `<button type="button" disabled class="${base} text-muted-foreground/50">${fa}</button>`;
	return `<button type="button" class="${base} rounded-md hover:bg-accent${d === 2 ? ' font-bold underline underline-offset-4' : ''}"${d === 2 ? ' aria-current="date"' : ''}>${fa}</button>`;
}).join('\n')}
</div>
</div>`),
];
