const { i, star, c, av, img, select } = require('../lib');
const S = (cat) => (slug, title, order, desc, html, center = false) => ({ slug, title, order, desc, html, cat, center });
const P = S('shop'), A = S('app'), K = S('card');
const qty = (n, label) => `<div class="inline-flex items-center rounded-md border border-input" role="group" aria-label="تعداد ${label}"><button type="button" class="${c.ic} rounded-e-none" aria-label="یکی بیشتر">${i('plus')}</button><span class="min-w-8 text-center text-sm" aria-live="polite">${n}</span><button type="button" class="${c.ic} rounded-s-none" aria-label="یکی کمتر">${i('minus')}</button></div>`;
const st = (t, col) => `<span class="${c.badge} border"><span class="size-1.5 rounded-full ${col}"></span>${t}</span>`;
const E = 'bg-emerald-500', W = 'bg-amber-500', G = 'bg-muted-foreground';
const sum = (rows, total) => `<dl class="grid gap-3 text-sm">
${rows.map(([t, v]) => `<div class="flex justify-between"><dt class="text-muted-foreground">${t}</dt><dd>${v}</dd></div>`).join('\n')}
<div class="flex justify-between border-t pt-4 text-base font-bold"><dt>قابل پرداخت</dt><dd>${total} تومان</dd></div>
</dl>`;
const side = [['home', 'پیشخوان'], ['bag', 'سفارش‌ها', '۱۲'], ['box', 'محصولات'], ['users', 'مشتری‌ها'], ['chart', 'گزارش‌ها'], ['gear', 'تنظیمات']];
const kpis = [['فروش امروز', '۸٬۴۲۰٬۰۰۰', '۱۲٪', 1, '0,22 12,18 24,20 36,12 48,14 60,8 72,10 84,4'], ['سفارش تازه', '۲۳', '۴٪', 1, '0,16 12,18 24,12 36,14 48,10 60,12 72,8 84,9'], ['میانگین سبد', '۳۶۶٬۰۰۰', '۳٪', 0, '0,8 12,6 24,10 36,9 48,14 60,12 72,16 84,17'], ['مرجوعی', '۲', '۱ مورد', 0, '0,20 12,20 24,16 36,18 48,12 60,16 72,14 84,12']];
const kpi = kpis.map(([t, v, d, up, pts]) => `<div class="${c.card} p-5"><p class="${c.m}">${t}</p><p class="mt-2 text-2xl font-bold">${v}</p><div class="mt-3 flex items-end justify-between gap-3"><p class="flex items-center gap-1 text-xs text-muted-foreground">${i(up ? 'aup' : 'adown', `size-3.5 ${up ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`)}${d}<span class="sr-only">${up ? 'بیشتر' : 'کمتر'}</span></p><svg class="h-6 w-20 text-muted-foreground" viewBox="0 0 84 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${pts}"/></svg></div></div>`).join('\n');
const orders = [['۴۸۲۱', 'نگار رضایی', '۲ دی', '۳٬۴۵۰٬۰۰۰', ['ارسال شد', E]], ['۴۸۲۰', 'امیر شریفی', '۲ دی', '۸٬۹۰۰٬۰۰۰', ['در حال ساخت', W]], ['۴۸۱۹', 'لیلا جعفری', '۱ دی', '۱٬۲۸۰٬۰۰۰', ['تحویل شد', E]], ['۴۸۱۸', 'پویا مرادی', '۳۰ آذر', '۲۴۰٬۰۰۰', ['لغو شد', G]]];
const th = (t, cls = '') => `<th scope="col" class="px-4 py-3 text-start font-medium${cls}">${t}</th>`;
const table = `<div class="relative overflow-x-auto"><table class="w-full min-w-[36rem] text-sm"><thead class="border-b text-muted-foreground"><tr>${th('سفارش')}${th('مشتری')}${th('تاریخ')}${th('وضعیت')}${th('مبلغ')}<th scope="col" class="w-12"><span class="sr-only">کارها</span></th></tr></thead><tbody class="divide-y">
${orders.map(([n, a, d, p, s]) => `<tr class="hover:bg-muted/50"><td class="px-4 py-3 font-medium">#${n}</td><td class="px-4 py-3">${a}</td><td class="px-4 py-3 text-muted-foreground">${d}</td><td class="px-4 py-3">${st(...s)}</td><td class="px-4 py-3">${p}</td><td class="px-1"><button type="button" class="${c.ic}" aria-label="کارهای سفارش ${n}">${i('dots')}</button></td></tr>`).join('\n')}
</tbody></table></div>`;
module.exports = [
K('card-product', 'کارت محصول', 15, 'تصویر، نام، رنگ‌ها، قیمت با تخفیف و دکمه افزودن؛ دکمه علاقه‌مندی جدا از لینک کارت است.', `
<article class="group relative mx-auto w-full max-w-72">
<div class="relative overflow-hidden rounded-xl bg-muted">${img('chair', 'صندلی چوبی نیما', 'aspect-[4/5] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none')}<span class="absolute start-3 top-3 ${c.badge} bg-background">۲۰٪ تخفیف</span><button type="button" class="${c.ic} absolute end-2 top-2 z-10 bg-background" aria-label="افزودن به علاقه‌مندی">${i('heart')}</button></div>
<div class="mt-4 flex items-start justify-between gap-3"><h3 class="font-medium"><a href="#" class="outline-none before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-[3px] focus-visible:before:ring-ring/50">صندلی چوبی نیما</a></h3><p class="flex items-center gap-1 text-sm">${star('size-3.5 text-amber-500')}۴٫۸</p></div>
<div class="mt-2 flex gap-1.5" role="img" aria-label="رنگ‌ها: بلوط، گردویی، مشکی"><span class="size-4 rounded-full border bg-[#d6b48a]"></span><span class="size-4 rounded-full border bg-[#6b4a33]"></span><span class="size-4 rounded-full border bg-[#26221f]"></span></div>
<div class="mt-3 flex items-end justify-between"><p><del class="block text-xs text-muted-foreground">۴٬۳۰۰٬۰۰۰</del><b class="font-bold">۳٬۴۵۰٬۰۰۰</b> <span class="text-xs text-muted-foreground">تومان</span></p><button type="button" class="${c.bo} relative z-10">افزودن</button></div>
</article>`, true),
P('product-page', 'صفحه محصول', 1, 'گالری، قیمت، انتخاب رنگ و تعداد، دکمه خرید و جزئیات بازشو؛ یک بخش کامل و آماده.', `
<section class="bg-background px-4 py-8 md:py-14">
<div class="mx-auto grid max-w-6xl gap-8 md:grid-cols-2 md:gap-14">
<div>${img('chair', 'صندلی چوبی نیما از روبه‌رو', 'aspect-square w-full rounded-xl bg-muted object-cover')}<ul class="mt-3 grid grid-cols-4 gap-3">${['chair', 'room', 'desk', 'lamp'].map((p, k) => `<li><button type="button"${k ? '' : ' aria-current="true"'} aria-label="تصویر ${'۱۲۳۴'[k]}" class="w-full overflow-hidden rounded-md border aria-[current=true]:border-primary aria-[current=true]:ring-1 aria-[current=true]:ring-primary ${c.F}">${img(p, '', 'aspect-square w-full bg-muted object-cover')}</button></li>`).join('')}</ul></div>
<div>
<h1 class="text-2xl font-bold md:text-3xl">صندلی چوبی نیما</h1>
<a href="#" class="mt-3 inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">${star('size-4 text-amber-500')}۴٫۸ از ۳۶ نظر</a>
<p class="mt-3 text-2xl font-bold">۳٬۴۵۰٬۰۰۰ <span class="text-sm font-normal text-muted-foreground">تومان</span></p>
<p class="mt-4 leading-8 text-muted-foreground">بلوط یک‌تکه با نشیمن حصیر دست‌باف. تا ۱۲۰ کیلو را راحت تحمل می‌کند و وزن خودش ۴٫۲ کیلو است.</p>
<fieldset class="mt-6"><legend class="text-sm font-medium">رنگ چوب</legend><div class="mt-3 flex flex-wrap gap-2">${[['بلوط', '#d6b48a', ' checked'], ['گردویی', '#6b4a33', ''], ['مشکی', '#26221f', ' disabled']].map(([t, h, a]) => `<label class="flex h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-disabled:cursor-not-allowed has-disabled:line-through has-disabled:opacity-50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"><input type="radio" name="wood"${a} class="sr-only"><span class="size-4 rounded-full border" style="background-color:${h}"></span>${t}</label>`).join('')}</div></fieldset>
<div class="mt-6 flex flex-wrap gap-3">${qty('۱', 'صندلی')}<button type="button" class="${c.b} flex-1">افزودن به سبد</button><button type="button" class="${c.ic} border border-input sm:size-10" aria-label="افزودن به علاقه‌مندی">${i('heart')}</button></div>
<p class="mt-4 flex items-center gap-2 text-sm text-muted-foreground">${i('truck')} سفارش تا ساعت ۱۴، ارسال همان روز</p>
<div class="mt-8 border-t">${[['ابعاد و جنس', 'عرض ۴۸، عمق ۵۲ و ارتفاع ۸۲ سانتی‌متر؛ بلوط و حصیر طبیعی.'], ['نگهداری', 'با دستمال نم‌دار تمیز کن و سالی یک بار روغن چوب بزن.'], ['ارسال و بازگشت', 'ارسال به سراسر ایران؛ تا هفت روز قابل بازگشت.']].map(([t, d]) => `<details class="group border-b"><summary class="flex min-h-12 list-none items-center justify-between rounded-sm text-sm font-medium ${c.F} [&::-webkit-details-marker]:hidden">${t}${i('down', 'size-4 text-muted-foreground transition-transform group-open:rotate-180')}</summary><p class="pb-4 text-sm leading-7 text-muted-foreground">${d}</p></details>`).join('\n')}</div>
</div>
</div>
</section>`),
P('shop-filters', 'فهرست محصول با فیلتر', 2, 'ستون فیلتر، مرتب‌سازی و گرید محصول؛ در موبایل فیلترها با details باز می‌شوند.', `
<section class="bg-background px-4 py-10">
<div class="mx-auto max-w-6xl">
<div class="flex flex-wrap items-center justify-between gap-4 border-b pb-5"><div><h1 class="text-2xl font-bold">صندلی‌ها</h1><p class="mt-1 ${c.m}">۲۴ محصول</p></div><div class="w-44"><label for="sf-sort" class="sr-only">مرتب‌سازی</label>${select('sf-sort', ['پرفروش‌ترین', 'تازه‌ترین', 'ارزان‌ترین', 'گران‌ترین'])}</div></div>
<div class="mt-6 grid gap-8 md:grid-cols-[13rem_1fr]">
<details class="group h-fit rounded-lg border md:border-0" open><summary class="flex min-h-11 list-none items-center gap-2 px-4 text-sm font-medium md:hidden [&::-webkit-details-marker]:hidden">${i('filter')} فیلترها${i('down', 'ms-auto size-4 group-open:rotate-180')}</summary><form class="grid gap-6 p-4 pt-2 md:p-0">
${[['جنس', [['بلوط', '۱۱', 1], ['گردو', '۷', 0], ['فلز', '۶', 0]]], ['مناسب', [['ناهارخوری', '۱۴', 0], ['اتاق کار', '۶', 0], ['بیرون خانه', '۴', 0]]]].map(([t, l]) => `<fieldset><legend class="text-sm font-medium">${t}</legend><div class="mt-2">${l.map(([o, n, on]) => `<label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm md:min-h-9"><input type="checkbox"${on ? ' checked' : ''} class="${c.chk}">${o}<span class="ms-auto text-xs text-muted-foreground">${n}</span></label>`).join('')}</div></fieldset>`).join('\n')}
<fieldset><legend class="text-sm font-medium">قیمت (میلیون تومان)</legend><div class="mt-3 flex items-center gap-2"><input type="text" inputmode="numeric" aria-label="از قیمت" placeholder="از" class="${c.inp}"><span class="text-muted-foreground">تا</span><input type="text" inputmode="numeric" aria-label="تا قیمت" placeholder="تا" class="${c.inp}"></div></fieldset>
</form></details>
<ul class="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
${[['chair', 'صندلی نیما', '۳٬۴۵۰٬۰۰۰'], ['desk', 'صندلی و میز آوا', '۸٬۹۰۰٬۰۰۰'], ['room', 'صندلی راحتی', '۶٬۷۰۰٬۰۰۰'], ['chair', 'صندلی کودک', '۱٬۹۰۰٬۰۰۰'], ['lamp', 'چهارپایه بلند', '۲٬۲۰۰٬۰۰۰'], ['chair', 'صندلی تاشو', '۱٬۴۵۰٬۰۰۰']].map(([p, t, v]) => `<li><a href="#" class="block rounded-lg ${c.F}">${img(p, t, 'aspect-square w-full rounded-lg bg-muted object-cover')}<b class="mt-3 block text-sm font-medium">${t}</b><span class="${c.m}">${v} تومان</span></a></li>`).join('\n')}
</ul>
</div>
</div>
</section>`),
P('shop-cart', 'سبد خرید', 3, 'فهرست کالاها با تعداد و حذف، کد تخفیف و خلاصه پرداخت که در دسکتاپ کنار صفحه می‌چسبد.', `
<section class="bg-background px-4 py-10">
<div class="mx-auto max-w-5xl">
<h1 class="text-2xl font-bold">سبد خرید</h1>
<div class="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
<ul class="divide-y border-y">
${[['chair', 'صندلی چوبی نیما', 'بلوط', '۲', '۶٬۹۰۰٬۰۰۰'], ['lamp', 'چراغ رومیزی', 'مشکی', '۱', '۱٬۲۸۰٬۰۰۰']].map(([p, t, d, n, v]) => `<li class="flex gap-4 py-5">${img(p, t, 'size-24 shrink-0 rounded-lg bg-muted object-cover sm:size-28')}<div class="flex min-w-0 flex-1 flex-col"><div class="flex justify-between gap-3"><div><h2 class="font-medium">${t}</h2><p class="mt-1 ${c.m}">${d}</p></div><button type="button" class="${c.ic} -mt-2 text-muted-foreground" aria-label="حذف ${t}">${i('trash')}</button></div><div class="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">${qty(n, t)}<p class="font-medium">${v}</p></div></div></li>`).join('\n')}
</ul>
<div class="h-fit ${c.card} p-5 lg:sticky lg:top-20">
<h2 class="font-bold">خلاصه سفارش</h2>
<form class="my-5 flex gap-2"><label for="cp" class="sr-only">کد تخفیف</label><input id="cp" type="text" placeholder="کد تخفیف" class="${c.inp}"><button type="submit" class="${c.bo}">ثبت</button></form>
${sum([['جمع کالاها', '۸٬۱۸۰٬۰۰۰'], ['تخفیف', '−۴۰۰٬۰۰۰'], ['ارسال', 'رایگان']], '۷٬۷۸۰٬۰۰۰')}
<a href="#" class="${c.b} mt-5 w-full">ادامه خرید</a>
</div>
</div>
</div>
</section>`),
P('shop-checkout', 'پرداخت و تسویه', 4, 'نشانی، زمان ارسال و روش پرداخت در یک صفحه، کنار خلاصه سفارش.', `
<section class="bg-background px-4 py-10">
<div class="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_20rem]">
<form class="grid gap-8">
<div><div class="flex items-center justify-between"><h2 class="font-bold">نشانی تحویل</h2><a href="#" class="${c.link} inline-flex min-h-11 items-center">تغییر</a></div><div class="flex gap-3 rounded-lg border p-4 text-sm">${i('pin', 'mt-1 size-4 text-muted-foreground')}<div><p class="font-medium">خانه، نگار رضایی</p><p class="mt-1 leading-7 text-muted-foreground">تهران، یوسف‌آباد، خیابان بیستم، پلاک ۸، واحد ۳</p></div></div></div>
<fieldset><legend class="font-bold">زمان ارسال</legend><div class="mt-3 grid gap-3 sm:grid-cols-3">${[['فردا', '۹ تا ۱۳', ' checked'], ['فردا', '۱۵ تا ۱۹', ''], ['پس‌فردا', '۹ تا ۱۳', '']].map(([t, d, a]) => `<label class="cursor-pointer rounded-lg border p-4 text-sm has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"><input type="radio" name="slot"${a} class="sr-only"><b class="block font-medium">${t}</b><span class="mt-1 block text-muted-foreground">${d}</span></label>`).join('')}</div></fieldset>
<fieldset><legend class="font-bold">روش پرداخت</legend><div class="mt-3 divide-y rounded-lg border">${[['card', 'کارت بانکی', 'درگاه امن، همه بانک‌ها', ' checked'], ['wallet', 'کیف پول', 'موجودی: ۲۵۰٬۰۰۰ تومان', ''], ['refund', 'پرداخت در محل', 'فقط تهران', '']].map(([ic, t, d, a]) => `<label class="flex cursor-pointer items-center gap-4 p-4 text-sm"><input type="radio" name="pay"${a} class="size-4 shrink-0 accent-primary"><span class="flex-1"><b class="block font-medium">${t}</b><span class="text-muted-foreground">${d}</span></span>${i(ic, 'size-5 text-muted-foreground')}</label>`).join('')}</div></fieldset>
</form>
<div class="h-fit ${c.card} p-5">
<h2 class="font-bold">سفارش شما</h2>
<ul class="my-5 grid gap-4 text-sm">${[['chair', 'صندلی چوبی نیما × ۲', '۶٬۹۰۰٬۰۰۰'], ['lamp', 'چراغ رومیزی', '۱٬۲۸۰٬۰۰۰']].map(([p, t, v]) => `<li class="flex items-center gap-3">${img(p, '', 'size-12 shrink-0 rounded-md bg-muted object-cover')}<span class="min-w-0 flex-1">${t}</span><span class="text-muted-foreground">${v}</span></li>`).join('')}</ul>
${sum([['ارسال', 'رایگان'], ['تخفیف', '−۴۰۰٬۰۰۰']], '۷٬۷۸۰٬۰۰۰')}
<button type="submit" class="${c.b} mt-5 w-full">${i('lock')} پرداخت</button>
<p class="mt-3 text-center text-xs leading-5 text-muted-foreground">با پرداخت، قوانین فروشگاه را می‌پذیرید.</p>
</div>
</div>
</section>`),
P('order-status', 'وضعیت سفارش', 5, 'مسیر بسته از ثبت تا تحویل با زمان هر مرحله و کد رهگیری.', `
<div class="mx-auto w-full max-w-md ${c.card} p-6">
<div class="flex items-start justify-between"><div><h2 class="font-bold">سفارش #۴۸۲۱</h2><p class="mt-1 ${c.m}">فردا، ۹ تا ۱۳ می‌رسد</p></div>${st('در راه', W)}</div>
<ol class="mt-6">
${[['ثبت شد', '۲ دی، ۱۰:۲۴', 2], ['بسته‌بندی شد', '۲ دی، ۱۳:۰۵', 2], ['تحویل پیک', '۲ دی، ۱۶:۴۰', 1], ['تحویل به شما', '', 0]].map(([t, d, s], k, a) => `<li class="flex gap-4"${s === 1 ? ' aria-current="step"' : ''}><span class="flex flex-col items-center" aria-hidden="true"><span class="grid size-6 place-items-center rounded-full ${s === 2 ? 'bg-primary text-primary-foreground' : s === 1 ? 'border-2 border-primary' : 'border'}">${s === 2 ? i('check', 'size-3') : ''}</span>${k < a.length - 1 ? `<span class="w-px flex-1 ${s === 2 ? 'bg-primary' : 'bg-border'}"></span>` : ''}</span><div class="pb-6 text-sm"><p class="${s ? 'font-medium' : 'text-muted-foreground'}">${t}</p>${d ? `<p class="mt-0.5 text-muted-foreground">${d}</p>` : ''}</div></li>`).join('\n')}
</ol>
<div class="flex items-center justify-between border-t pt-4 text-sm"><span class="text-muted-foreground">کد رهگیری</span><span class="flex items-center gap-1"><bdi dir="ltr">2481 0093 7715</bdi><button type="button" class="${c.ic}" aria-label="کپی کد رهگیری">${i('copy')}</button></span></div>
</div>`, true),
P('shop-reviews', 'نظر خریداران', 6, 'میانگین امتیاز، پراکندگی ستاره‌ها و نظرها با برچسب «خریدار».', `
<section class="bg-background px-4 py-14">
<div class="mx-auto grid max-w-5xl gap-10 md:grid-cols-[16rem_1fr]">
<div><h2 class="text-xl font-bold">نظر خریداران</h2><p class="mt-4 flex items-baseline gap-2"><b class="text-4xl font-bold">۴٫۸</b><span class="${c.m}">از ۳۶ نظر</span></p><dl class="mt-5 grid gap-2 text-sm">${[['۵', 82, '۸۲٪'], ['۴', 12, '۱۲٪'], ['۳', 4, '۴٪'], ['۲', 0, '۰٪'], ['۱', 2, '۲٪']].map(([n, w, t]) => `<div class="flex items-center gap-3"><dt class="w-10 text-muted-foreground">${n} ستاره</dt><dd class="flex flex-1 items-center gap-3"><span class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span class="block h-full bg-primary" style="width:${w}%"></span></span><span class="w-8 text-xs text-muted-foreground">${t}</span></dd></div>`).join('')}</dl><button type="button" class="${c.bo} mt-6 w-full">نوشتن نظر</button></div>
<ul class="divide-y border-y">${[['م‌ت', 'مریم توکلی', '۱۲ آذر', 5, 'بعد از دو ماه استفاده روزانه، حصیرش شل نشده. فقط پایه‌ها روی سرامیک صدا می‌داد که نمد چسباندم.'], ['ا‌ش', 'امیر شریفی', '۲۸ آبان', 4, 'کیفیت چوب عالی است. کاش رنگ مشکی هم موجود بود.']].map(([a, n, d, s, t]) => `<li class="py-6"><div class="flex items-center gap-3">${av(a)}<div class="text-sm"><p class="font-medium">${n} <span class="${c.badge} ms-1 border font-normal">خریدار</span></p><p class="text-muted-foreground">${d}</p></div><p class="ms-auto flex text-amber-500" role="img" aria-label="${'۰۱۲۳۴۵'[s]} از ۵">${Array.from({ length: 5 }, (_, k) => star(k < s ? 'size-3.5' : 'size-3.5 text-muted')).join('')}</p></div><p class="mt-4 text-sm leading-7">${t}</p></li>`).join('')}</ul>
</div>
</section>`),

A('dash-shell', 'اسکلت داشبورد', 1, 'سایدبار، نوار بالا، کارت‌های آمار و جدول آخرین سفارش‌ها؛ در موبایل سایدبار به منوی بازشو تبدیل می‌شود.', `
<div class="grid min-h-screen grid-cols-[minmax(0,1fr)] bg-background text-foreground lg:grid-cols-[15rem_1fr]">
<aside class="hidden border-e bg-muted/40 p-3 lg:block">
<p class="px-3 py-3 font-bold">خانه چوب</p>
<nav class="mt-2 grid gap-1" aria-label="منوی پنل">${side.map(([ic, t, n], k) => `<a href="#"${k ? '' : ' aria-current="page"'} class="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground ${c.F}">${i(ic)}${t}${n ? `<span class="ms-auto text-xs">${n}</span>` : ''}</a>`).join('\n')}</nav>
</aside>
<div class="min-w-0">
<header class="flex h-16 items-center gap-3 border-b px-4 md:px-6">
<details class="relative lg:hidden"><summary class="${c.ic} list-none [&::-webkit-details-marker]:hidden" aria-label="منو">${i('menu', 'size-5')}</summary><nav class="absolute start-0 top-full z-20 mt-2 grid w-56 rounded-lg border bg-popover p-1 shadow-md" aria-label="منوی پنل در موبایل">${side.map(([ic, t]) => `<a href="#" class="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm hover:bg-accent">${i(ic)}${t}</a>`).join('')}</nav></details>
<h1 class="font-bold">پیشخوان</h1>
<div class="ms-auto flex items-center gap-1"><button type="button" class="${c.ic}" aria-label="جستجو">${i('search')}</button><button type="button" class="${c.ic}" aria-label="اعلان‌ها">${i('bell')}</button>${av('ن‌ر', 'ms-2 size-8 text-xs')}</div>
</header>
<main class="grid grid-cols-[minmax(0,1fr)] gap-6 p-4 md:p-6">
<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
${kpi}
</div>
<section class="min-w-0 ${c.card}"><div class="flex items-center justify-between p-4"><h2 class="font-bold">آخرین سفارش‌ها</h2><a href="#" class="${c.link} inline-flex min-h-9 items-center">همه</a></div>
${table}
</section>
</main>
</div>
</div>`),
A('card-stat-dashboard', 'کارت‌های آمار داشبورد', 2, 'چهار عدد اصلی با تغییر نسبت به دیروز و نمودار خطی کوچک؛ برای پنل مدیریت.', `
<div class="mx-auto grid w-full max-w-5xl gap-4 sm:grid-cols-2 xl:grid-cols-4">
${kpi}
</div>`, true),
A('table-data', 'جدول داده با جستجو و فیلتر', 3, 'جدول سفارش‌ها با جستجو، فیلتر وضعیت، خروجی و صفحه‌بندی؛ در موبایل افقی اسکرول می‌شود.', `
<section class="mx-auto w-full max-w-5xl ${c.card}" aria-labelledby="tb-t">
<div class="flex flex-wrap items-center gap-3 border-b p-4"><h2 id="tb-t" class="me-auto font-bold">سفارش‌ها</h2><div class="relative w-full sm:w-56"><label for="tb-q" class="sr-only">جستجو</label>${i('search', 'pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground')}<input id="tb-q" type="search" placeholder="شماره یا نام مشتری" class="${c.inp} ps-9"></div><div class="min-w-32 flex-1 sm:w-36 sm:flex-none"><label for="tb-s" class="sr-only">وضعیت</label>${select('tb-s', ['همه وضعیت‌ها', 'در حال ساخت', 'ارسال شد', 'لغو شد'])}</div><button type="button" class="${c.bo}">${i('dl')} خروجی</button></div>
${table}
<div class="flex items-center justify-between border-t px-4 py-3 ${c.m}"><span>۱ تا ۴ از ۱۲۸</span><div class="flex gap-1"><button type="button" disabled class="${c.ic} border border-input disabled:opacity-40" aria-label="صفحه قبل">${i('right')}</button><button type="button" class="${c.ic} border border-input" aria-label="صفحه بعد">${i('left')}</button></div></div>
</section>`, true),
A('table-compare', 'جدول مقایسه پلن‌ها', 4, 'مقایسه امکانات با تیک و خط تیره؛ ستون نام ویژگی هنگام اسکرول افقی ثابت می‌ماند.', `
<div class="mx-auto w-full relative max-w-3xl overflow-x-auto ${c.card}">
<table class="w-full min-w-[34rem] text-sm"><caption class="sr-only">مقایسه پلن‌ها</caption>
<thead><tr class="border-b"><th scope="col" class="sticky start-0 bg-card px-4 py-4 text-start font-medium text-muted-foreground">امکانات</th>${['شروع', 'فروشگاه', 'شعبه‌ها'].map((t) => `<th scope="col" class="px-4 py-4 font-bold">${t}</th>`).join('')}</tr></thead>
<tbody class="divide-y">${[['فاکتور در ماه', '۲۰', 'نامحدود', 'نامحدود'], ['کاربر', '۱', '۳', 'نامحدود'], ['مدیریت انبار', 0, 1, 1], ['پشتیبانی تلفنی', 0, 1, 1], ['اتصال حسابداری', 0, 0, 1]].map(([t, ...v]) => `<tr><th scope="row" class="sticky start-0 bg-card px-4 py-3.5 text-start font-normal">${t}</th>${v.map((x) => `<td class="px-4 py-3.5 text-center">${x === 1 ? i('check', 'mx-auto size-4') + '<span class="sr-only">دارد</span>' : x === 0 ? '<span class="text-muted-foreground" aria-hidden="true">–</span><span class="sr-only">ندارد</span>' : x}</td>`).join('')}</tr>`).join('\n')}</tbody>
</table>
</div>`, true),
A('chart-bars', 'نمودار میله‌ای بدون کتابخانه', 5, 'فروش هفت روز با میله‌های CSS، برچسب عدد با هاور و فوکوس و جدول پنهان برای صفحه‌خوان.', `
<figure class="mx-auto w-full max-w-xl ${c.card} p-6">
<figcaption class="flex items-start justify-between"><div><p class="${c.m}">فروش هفت روز</p><p class="mt-1 text-2xl font-bold">۳۱٬۲۰۰٬۰۰۰ تومان</p></div><span class="flex items-center gap-1 text-sm">${i('aup', 'size-4 text-emerald-600 dark:text-emerald-400')}۸٪</span></figcaption>
<ul class="mt-8 flex h-44 items-end gap-2 border-b sm:gap-4">
${[['شنبه', 52, '۳٫۹'], ['یکشنبه', 70, '۵٫۲'], ['دوشنبه', 44, '۳٫۳'], ['سه‌شنبه', 60, '۴٫۵'], ['چهارشنبه', 84, '۶٫۳'], ['پنجشنبه', 100, '۷٫۵'], ['جمعه', 7, '۰٫۵']].map(([d, h, v]) => `<li class="group relative h-full flex-1 rounded-sm ${c.F}" tabindex="0" aria-label="${d}: ${v} میلیون تومان"><span class="absolute inset-x-0 bottom-0 rounded-t-sm bg-primary/25 transition-colors group-hover:bg-primary group-focus-visible:bg-primary" style="height:${h}%"><span class="absolute bottom-full start-1/2 mb-1 translate-x-1/2 text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 ltr:-translate-x-1/2">${v}</span></span></li>`).join('\n')}
</ul>
<div class="mt-2 flex gap-2 text-center text-xs text-muted-foreground sm:gap-4" aria-hidden="true">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((t) => `<span class="flex-1">${t}</span>`).join('')}</div>
</figure>`, true),
A('settings-page', 'صفحه تنظیمات', 6, 'بخش‌های تنظیمات با عنوان در یک ستون و فیلدها در ستون دیگر و منطقه خطر جدا.', `
<div class="mx-auto w-full max-w-4xl divide-y">
<section class="grid gap-6 pb-10 md:grid-cols-[1fr_1.6fr]"><div><h2 class="font-bold">فروشگاه</h2><p class="mt-1 text-sm leading-7 text-muted-foreground">این اطلاعات روی فاکتور و سایت دیده می‌شود.</p></div><form class="grid gap-5"><div class="grid gap-2"><label for="st-n" class="${c.lab}">نام فروشگاه</label><input id="st-n" type="text" value="خانه چوب" class="${c.inp}"></div><div class="grid gap-2"><label for="st-t" class="${c.lab}">تلفن پشتیبانی</label><input id="st-t" type="tel" dir="ltr" value="021 0000 0000" class="${c.inp}"></div><button type="submit" class="${c.b} justify-self-start">ذخیره</button></form></section>
<section class="grid gap-6 pt-10 md:grid-cols-[1fr_1.6fr]"><div><h2 class="font-bold">بستن فروشگاه</h2><p class="mt-1 text-sm leading-7 text-muted-foreground">سفارش‌های باز باید اول تمام شوند.</p></div><div class="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-destructive/40 p-4"><p class="text-sm">سایت از دسترس خارج می‌شود؛ داده‌ها ۳۰ روز می‌ماند.</p><button type="button" class="${c.bo} text-destructive">بستن فروشگاه</button></div></section>
</div>`, true),
A('activity-list', 'فهرست اعلان‌ها', 7, 'اعلان‌های خوانده‌نشده و قبلی با زمان و دکمه «همه را خواندم».', `
<section class="mx-auto w-full max-w-md ${c.card}" aria-labelledby="nt-t">
<div class="flex items-center justify-between border-b px-4 py-3"><h2 id="nt-t" class="font-bold">اعلان‌ها</h2><button type="button" class="${c.link} min-h-9">همه را خواندم</button></div>
<ul class="divide-y">${[['bag', 'سفارش تازه از امیر شریفی', '۸٬۹۰۰٬۰۰۰ تومان', '۵ دقیقه پیش', 1], ['chat', 'رها به گفتگو جواب داد', '«فردا صبح می‌فرستیم»', 'یک ساعت پیش', 1], ['box', 'موجودی چراغ رومیزی کم است', '۲ عدد مانده', 'دیروز', 0]].map(([ic, t, d, w, u]) => `<li><a href="#" class="flex gap-3 p-4 text-sm hover:bg-accent/50">${i(ic, 'mt-1 size-4 text-muted-foreground')}<span class="min-w-0 flex-1"><span class="block ${u ? 'font-medium' : ''}">${t}</span><span class="mt-0.5 block text-muted-foreground">${d}</span><span class="mt-1 block text-xs text-muted-foreground">${w}</span></span>${u ? '<span class="mt-2 size-2 shrink-0 rounded-full bg-primary"><span class="sr-only">خوانده‌نشده</span></span>' : ''}</a></li>`).join('\n')}</ul>
</section>`, true),
A('chat-box', 'گفتگو و پشتیبانی', 8, 'پیام‌های دو طرف، حالت نوشتن و کادر پیام با ضمیمه؛ برای پشتیبانی یا دستیار.', `
<section class="mx-auto flex h-[30rem] w-full max-w-md flex-col overflow-hidden ${c.card}" aria-label="گفتگو با پشتیبانی">
<div class="flex items-center gap-3 border-b p-4">${av('ر‌ن')}<div class="text-sm"><h2 class="font-medium">رها، پشتیبانی</h2><p class="text-muted-foreground">معمولاً زیر ۵ دقیقه جواب می‌دهد</p></div></div>
<div class="flex flex-1 flex-col gap-3 overflow-y-auto p-4 text-sm leading-7" role="log">
<p class="max-w-[80%] self-start rounded-lg bg-muted px-3 py-2">سلام، چه کمکی از دستم برمی‌آید؟</p>
<p class="max-w-[80%] self-end rounded-lg bg-primary px-3 py-2 text-primary-foreground">می‌شود زمان ارسال سفارش ۴۸۲۱ را عوض کنم؟</p>
<p class="max-w-[80%] self-start rounded-lg bg-muted px-3 py-2">بله. فردا عصر یا پس‌فردا صبح، کدام بهتر است؟</p>
<div class="flex gap-2 self-end"><button type="button" class="rounded-md border px-3 py-1.5 hover:bg-accent ${c.F}">فردا عصر</button><button type="button" class="rounded-md border px-3 py-1.5 hover:bg-accent ${c.F}">پس‌فردا صبح</button></div>
</div>
<form class="flex items-end gap-1 border-t p-2"><button type="button" class="${c.ic}" aria-label="افزودن فایل">${i('clip')}</button><label for="ch-m" class="sr-only">پیام</label><textarea id="ch-m" rows="1" placeholder="پیام…" class="min-h-11 w-full min-w-0 resize-none bg-transparent px-2 py-2.5 text-base outline-none placeholder:text-muted-foreground sm:min-h-9 sm:py-2 md:text-sm"></textarea><button type="submit" class="${c.b} px-3 sm:h-9" aria-label="ارسال">${i('send')}</button></form>
</section>`, true),
A('kanban', 'تخته کار (Kanban)', 9, 'سه ستون کار با کارت، برچسب، مهلت و مسئول؛ در موبایل ستون‌ها افقی اسکرول می‌شوند.', `
<div class="flex snap-x gap-4 overflow-x-auto bg-background p-4 md:grid md:grid-cols-3">
${[['در صف', [['طراحی صفحه محصول', 'طراحی', '۵ دی', 'ن‌ر'], ['عکاسی از مجموعه بلوط', 'محتوا', '۸ دی', 'م‌ا']]], ['در حال انجام', [['اتصال درگاه پرداخت', 'فنی', '۳ دی', 'س‌ک']]], ['انجام شد', [['فرم سفارش اندازه', 'فنی', '۱ دی', 'س‌ک'], ['متن صفحه ارسال', 'محتوا', '۳۰ آذر', 'م‌ا']]]].map(([t, l]) => `<section class="w-72 shrink-0 snap-start rounded-xl bg-muted/60 p-3 md:w-auto"><h2 class="flex items-center justify-between px-1 pb-3 text-sm font-medium">${t}<span class="text-muted-foreground">${'۰۱۲۳'[l.length]}</span></h2><ul class="grid gap-2">${l.map(([n, g, d, a]) => `<li class="rounded-lg border bg-card p-4"><p class="text-sm font-medium">${n}</p><div class="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><span class="${c.badge} bg-secondary text-secondary-foreground">${g}</span><span class="flex items-center gap-1">${i('clock', 'size-3.5')}${d}</span>${av(a, 'ms-auto size-7 text-[10px]')}</div></li>`).join('')}</ul></section>`).join('\n')}
</div>`),
A('invoice', 'فاکتور قابل چاپ', 10, 'فاکتور تمیز با مشخصات دو طرف، ردیف کالا و جمع؛ برای صفحه سفارش و چاپ.', `
<article class="mx-auto w-full max-w-2xl ${c.card} p-6 sm:p-10 print:border-0 print:p-0">
<header class="flex items-start justify-between gap-6"><div><p class="text-lg font-bold">خانه چوب</p><p class="mt-1 ${c.m}">کرج، شهرک صنعتی، کارگاه ۱۲</p></div><div class="text-end text-sm"><h2 class="font-bold">فاکتور ۱۰۲۴</h2><p class="mt-1 text-muted-foreground">۲ دی ۱۴۰۵</p></div></header>
<p class="mt-8 text-sm"><span class="text-muted-foreground">خریدار:</span> نگار رضایی، تهران</p>
<table class="mt-6 w-full text-sm"><thead class="border-y text-muted-foreground"><tr><th scope="col" class="py-3 text-start font-medium">شرح</th><th scope="col" class="py-3 font-medium">تعداد</th><th scope="col" class="py-3 text-end font-medium">مبلغ (تومان)</th></tr></thead><tbody class="divide-y">${[['صندلی چوبی نیما', '۲', '۶٬۹۰۰٬۰۰۰'], ['چراغ رومیزی', '۱', '۱٬۲۸۰٬۰۰۰']].map(([t, n, v]) => `<tr><td class="py-3">${t}</td><td class="py-3 text-center">${n}</td><td class="py-3 text-end">${v}</td></tr>`).join('')}</tbody></table>
<div class="mt-6 ms-auto max-w-64">${sum([['جمع', '۸٬۱۸۰٬۰۰۰'], ['تخفیف', '−۴۰۰٬۰۰۰']], '۷٬۷۸۰٬۰۰۰')}</div>
</article>`, true),
];
