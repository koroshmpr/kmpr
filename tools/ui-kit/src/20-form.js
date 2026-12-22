const { i, c, select } = require('../lib');
const C = (slug, title, order, desc, html, center = true) => ({ slug, title, order, desc, html, cat: 'form', center });
const f = (id, label, input, help = '') => `<div class="grid content-start gap-2">
<label for="${id}" class="${c.lab}">${label}</label>
${input}${help ? `\n${help}` : ''}
</div>`;
const inp = (id, attrs) => `<input id="${id}" ${attrs} class="${c.inp}">`;
const ltr = (id, attrs) => `<input id="${id}" dir="ltr" ${attrs} class="${c.inp} placeholder:text-end">`;
module.exports = [
C('form-login', 'فرم ورود', 60, 'ورود با موبایل یا ایمیل و رمز، فراموشی رمز و ورود با کد پیامکی؛ ورودی‌ها ۱۶ پیکسلی (بدون زوم آیفون).', `
<div class="mx-auto w-full max-w-sm ${c.card} p-6">
<h2 class="text-xl font-bold">ورود به حساب</h2>
<p class="mt-1 ${c.m}">با موبایل یا ایمیلی که ثبت‌نام کرده‌ای وارد شو.</p>
<form class="mt-6 grid gap-5">
${f('login-id', 'موبایل یا ایمیل', ltr('login-id', 'type="text" autocomplete="username" placeholder="0912 000 0000"'))}
<div class="grid gap-2">
<div class="flex items-center justify-between"><label for="login-pass" class="${c.lab}">رمز عبور</label><a href="#" class="${c.link} inline-flex min-h-9 items-center">فراموش کرده‌ام</a></div>
${ltr('login-pass', 'type="password" autocomplete="current-password"')}
</div>
<button type="submit" class="${c.b}">ورود</button>
<div class="flex items-center gap-3 text-xs text-muted-foreground"><span class="h-px flex-1 bg-border"></span>یا<span class="h-px flex-1 bg-border"></span></div>
<button type="button" class="${c.bo}">${i('mobile')} ورود با کد پیامکی</button>
</form>
<p class="mt-6 text-center ${c.m}">حساب نداری؟ <a href="#" class="font-medium text-foreground underline underline-offset-4">ثبت‌نام</a></p>
</div>`),
C('form-register', 'فرم ثبت‌نام', 60.5, 'ثبت‌نام کوتاه با نام، موبایل و رمز؛ راهنمای رمز و پذیرش قوانین.', `
<div class="mx-auto w-full max-w-md ${c.card} p-6">
<h2 class="text-xl font-bold">ساخت حساب</h2>
<p class="mt-1 ${c.m}">کمتر از یک دقیقه طول می‌کشد.</p>
<form class="mt-6 grid gap-5">
<div class="grid gap-5 sm:grid-cols-2">
${f('reg-first', 'نام', inp('reg-first', 'type="text" autocomplete="given-name"'))}
${f('reg-last', 'نام خانوادگی', inp('reg-last', 'type="text" autocomplete="family-name"'))}
</div>
${f('reg-tel', 'شماره موبایل', ltr('reg-tel', 'type="tel" inputmode="numeric" autocomplete="tel" placeholder="0912 000 0000"'))}
${f('reg-pass', 'رمز عبور', ltr('reg-pass', 'type="password" autocomplete="new-password" aria-describedby="reg-help"'), `<p id="reg-help" class="${c.m}">دست‌کم ۸ نویسه، با یک عدد.</p>`)}
<label class="flex cursor-pointer items-start gap-3 text-sm leading-6"><input type="checkbox" class="${c.chk} mt-1"><span><a href="#" class="font-medium underline underline-offset-4">قوانین و حریم خصوصی</a> را خواندم و قبول دارم.</span></label>
<button type="submit" class="${c.b}">ساخت حساب</button>
</form>
</div>`),
C('form-otp', 'فرم کد تأیید (OTP)', 61, 'پنج خانه کد یک‌بارمصرف با پر شدن خودکار پیامک، شماره قابل ویرایش و شمارش ارسال دوباره.', `
<div class="mx-auto w-full max-w-sm ${c.card} p-6 text-center">
<h2 class="text-xl font-bold">کد تأیید</h2>
<p class="mt-2 text-sm leading-7 text-muted-foreground">کد پنج‌رقمی به <bdi dir="ltr" class="text-foreground">0912 345 6789</bdi> پیامک شد. <a href="#" class="text-foreground underline underline-offset-4">تغییر شماره</a></p>
<form class="mt-6">
<div class="flex justify-center gap-2" dir="ltr" role="group" aria-label="کد پنج‌رقمی">
${[1, 2, 3, 4, 5].map((n) => `<input type="text" inputmode="numeric" maxlength="1"${n === 1 ? ' autocomplete="one-time-code"' : ''} aria-label="رقم ${'۰۱۲۳۴۵'[n]}" class="size-12 rounded-md border border-input bg-transparent text-center text-lg font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">`).join('\n')}
</div>
<button type="submit" class="${c.b} mt-6 w-full">تأیید</button>
</form>
<p class="mt-4 ${c.m}">ارسال دوباره تا <span class="text-foreground">۱:۲۴</span> دیگر</p>
</div>`),
C('form-fields', 'فیلدهای فرم (Input)', 62, 'همه فیلدهای پایه در یک نگاه: متن، انتخابی، متن بلند، حالت خطا، غیرفعال و متن راهنما.', `
<form class="mx-auto grid w-full max-w-2xl gap-6 sm:grid-cols-2">
${f('ff-name', 'نام فروشگاه', inp('ff-name', 'type="text" placeholder="مثلاً خانه چوب"'), `<p class="${c.m}">بالای فاکتور چاپ می‌شود.</p>`)}
${f('ff-city', 'شهر', select('ff-city', ['تهران', 'اصفهان', 'شیراز', 'تبریز', 'مشهد']))}
${f('ff-mail', 'ایمیل', ltr('ff-mail', 'type="email" value="negar@example" aria-invalid="true" aria-describedby="ff-mail-e"'), '<p id="ff-mail-e" class="text-sm text-destructive">ایمیل کامل نیست؛ مثلاً ‎.com‎ جا افتاده.</p>')}
${f('ff-code', 'کد فروشنده', ltr('ff-code', 'type="text" value="KM-1024" disabled'), `<p class="${c.m}">قابل تغییر نیست.</p>`)}
<div class="grid gap-2 sm:col-span-2"><label for="ff-about" class="${c.lab}">توضیح کوتاه</label><textarea id="ff-about" rows="3" placeholder="چه می‌فروشی و برای چه کسی؟" class="${c.area}"></textarea></div>
</form>`),
C('input-groups', 'ورودی با پیشوند و دکمه', 63, 'ورودی مبلغ با واحد تومان، نشانی سایت، جستجو و لینک قابل کپی.', `
<div class="mx-auto grid w-full max-w-md gap-5">
${f('ig-price', 'قیمت', `<div class="flex rounded-md border border-input focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50"><input id="ig-price" type="text" inputmode="numeric" placeholder="۱٬۲۰۰٬۰۰۰" class="h-11 w-full min-w-0 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground sm:h-10 md:text-sm"><span class="flex items-center border-s px-3 text-sm text-muted-foreground">تومان</span></div>`)}
${f('ig-url', 'نشانی فروشگاه', `<div dir="ltr" class="flex rounded-md border border-input focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50"><span class="flex items-center border-e px-3 text-sm text-muted-foreground">example.com/</span><input id="ig-url" type="text" placeholder="my-shop" class="h-11 w-full min-w-0 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground sm:h-10 md:text-sm"></div>`)}
${f('ig-q', 'جستجوی سفارش', `<div class="relative">${i('search', 'pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground')}<input id="ig-q" type="search" placeholder="شماره سفارش یا نام" class="${c.inp} ps-9"></div>`)}
${f('ig-link', 'لینک دعوت', `<div class="flex gap-2"><input id="ig-link" type="text" readonly dir="ltr" value="https://example.com/i/8KD2" class="${c.inp}"><button type="button" class="${c.bo}">${i('copy')} کپی</button></div>`)}
</div>`),
C('checkbox-radio', 'چک‌باکس و گزینه‌ها', 64, 'چک‌باکس با توضیح و کارت‌های انتخابی یکی از چند؛ گزینه انتخاب‌شده با خط پررنگ مشخص است.', `
<form class="mx-auto grid w-full max-w-md gap-8">
<fieldset>
<legend class="text-sm font-medium">روش ارسال</legend>
<div class="mt-3 grid gap-3">
${[['پیک همان روز', 'فقط تهران، تا ساعت ۲۱', '۹۵٬۰۰۰', ' checked'], ['پست پیشتاز', 'دو تا چهار روز کاری', '۶۰٬۰۰۰', ''], ['تحویل حضوری', 'فروشگاه ونک', 'رایگان', '']].map(([t, d, p, a]) => `<label class="flex cursor-pointer items-start gap-3 rounded-lg border p-4 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50"><input type="radio" name="ship"${a} class="mt-1 size-4 shrink-0 accent-primary outline-none"><span class="min-w-0 flex-1 text-sm"><span class="block font-medium">${t}</span><span class="mt-0.5 block text-muted-foreground">${d}</span></span><span class="text-sm">${p}</span></label>`).join('\n')}
</div>
</fieldset>
<fieldset>
<legend class="text-sm font-medium">خبرم کن وقتی</legend>
<div class="mt-2 grid">
${[['سفارش فرستاده شد', ' checked'], ['کالای موردعلاقه موجود شد', ' checked'], ['تخفیف تازه آمد', '']].map(([t, a]) => `<label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox"${a} class="${c.chk}">${t}</label>`).join('\n')}
</div>
</fieldset>
</form>`),
C('file-upload', 'بارگذاری فایل', 65, 'کادر انتخاب فایل با فهرست فایل‌ها، حجم، پیشرفت و خطا؛ خود input واقعی است.', `
<div class="mx-auto w-full max-w-md">
<label class="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-input px-6 py-10 text-center transition-colors hover:bg-accent/50 has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
<input type="file" multiple accept="image/*,.pdf" class="sr-only">
${i('ul', 'size-5 text-muted-foreground')}
<span class="mt-3 text-sm font-medium">فایل را انتخاب کن</span>
<span class="mt-1 ${c.m}">عکس یا PDF، هر کدام تا ۵ مگابایت</span>
</label>
<ul class="mt-4 grid gap-3 text-sm">
<li class="flex items-center gap-3 rounded-lg border p-3">${i('image', 'size-5 text-muted-foreground')}<div class="min-w-0 flex-1"><p class="truncate font-medium">کارت ملی.jpg</p><p class="text-muted-foreground">۱٫۲ مگابایت</p></div><button type="button" class="${c.ic}" aria-label="حذف کارت ملی.jpg">${i('trash')}</button></li>
<li class="flex items-center gap-3 rounded-lg border p-3">${i('file', 'size-5 text-muted-foreground')}<div class="min-w-0 flex-1"><p class="truncate font-medium">قرارداد.pdf</p><div class="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="بارگذاری قرارداد" aria-valuenow="45" aria-valuemin="0" aria-valuemax="100"><div class="h-full w-[45%] bg-primary"></div></div></div><button type="button" class="${c.ic}" aria-label="لغو بارگذاری قرارداد">${i('x')}</button></li>
</ul>
</div>`),
C('form-contact', 'فرم تماس', 66, 'فرم تماس کنار راه‌های ارتباطی: نام، موبایل، موضوع و پیام؛ دوستونه در دسکتاپ.', `
<section class="bg-background px-4 py-16 md:py-24">
<div class="mx-auto grid max-w-5xl gap-12 md:grid-cols-[1fr_1.4fr]">
<div>
<h2 class="text-2xl font-bold md:text-3xl">با ما حرف بزن</h2>
<p class="mt-3 leading-7 text-muted-foreground">معمولاً تا یک روز کاری جواب می‌دهیم. اگر عجله داری، زنگ بزن.</p>
<ul class="mt-8 grid gap-4 text-sm">
<li class="flex items-center gap-3">${i('phone', ' size-5 text-muted-foreground')}<a href="tel:+982100000000" class="inline-flex min-h-9 items-center hover:underline" dir="ltr">021 0000 0000</a></li>
<li class="flex items-center gap-3">${i('mail', ' size-5 text-muted-foreground')}<a href="mailto:hello@example.com" class="inline-flex min-h-9 items-center hover:underline" dir="ltr">hello@example.com</a></li>
<li class="flex gap-3">${i('pin', 'mt-0.5 size-5 text-muted-foreground')}<span>تهران، خیابان ولیعصر، پلاک ۱۰۰</span></li>
</ul>
</div>
<form class="grid gap-5 ${c.card} p-6">
<div class="grid gap-5 sm:grid-cols-2">
${f('ct-name', 'نام', inp('ct-name', 'type="text" autocomplete="name" required'))}
${f('ct-tel', 'موبایل', ltr('ct-tel', 'type="tel" autocomplete="tel" required'))}
</div>
${f('ct-sub', 'موضوع', select('ct-sub', ['مشاوره و قیمت', 'پیگیری سفارش', 'همکاری']))}
<div class="grid gap-2"><label for="ct-msg" class="${c.lab}">پیام</label><textarea id="ct-msg" rows="4" required class="${c.area}"></textarea></div>
<button type="submit" class="${c.b} justify-self-start">ارسال پیام</button>
</form>
</div>
</section>`, false),
C('form-address', 'فرم نشانی ارسال', 67, 'نشانی به شکل رایج ایران: استان، شهر، پلاک، واحد، کد پستی و گیرنده؛ با autocomplete درست.', `
<form class="mx-auto grid w-full max-w-xl gap-5 ${c.card} p-6">
<h2 class="text-lg font-bold">نشانی تازه</h2>
<div class="grid gap-5 sm:grid-cols-2">
${f('ad-state', 'استان', select('ad-state', ['تهران', 'اصفهان', 'فارس', 'خراسان رضوی', 'گیلان']))}
${f('ad-city', 'شهر', inp('ad-city', 'type="text" autocomplete="address-level2"'))}
</div>
<div class="grid gap-2"><label for="ad-street" class="${c.lab}">نشانی</label><textarea id="ad-street" rows="2" autocomplete="street-address" placeholder="محله، خیابان، کوچه" class="${c.area}"></textarea></div>
<div class="grid grid-cols-2 gap-5 sm:grid-cols-[1fr_1fr_2fr]">
${f('ad-no', 'پلاک', inp('ad-no', 'type="text" inputmode="numeric"'))}
${f('ad-unit', 'واحد', inp('ad-unit', 'type="text" inputmode="numeric"'))}
<div class="col-span-2 grid gap-2 sm:col-span-1"><label for="ad-zip" class="${c.lab}">کد پستی</label>${ltr('ad-zip', 'type="text" inputmode="numeric" maxlength="10" autocomplete="postal-code" placeholder="1234567890"')}</div>
</div>
<label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" checked class="${c.chk}">گیرنده خودم هستم</label>
<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" class="${c.bo}">انصراف</button><button type="submit" class="${c.b}">ذخیره نشانی</button></div>
</form>`),
];
