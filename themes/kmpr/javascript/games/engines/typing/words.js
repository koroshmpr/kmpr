/** Word packs of «پنجه آتشین»: every pack is a list of words by length (short / middle / long) and phrases for the bosses and the race. */
const w = (s) => s.trim().split(/\s+/);
const p = (s) => s.trim().split(/\s*\|\s*/);

export const PACKS = {
	fa: {
		label: 'فارسی', lang: 'fa',
		short: w('ماه ابر باد برف کوه رود دست چشم صدا کتاب قلم میز چای نان سیب گل باغ شب روز خاک سنگ چوب فرش درخت پنجره جاده ساعت لبخند آسمان ستاره باران دریا جنگل پرنده گربه ماهی خرس روباه زنگ طبل یخ ژاله عکس فکر قفل ظرف غار هوا وقت لامپ ذره ضرب ثابت حیاط'),
		mid: w('دوچرخه خیابان مهمانی آفتاب کتابخانه نردبان آینه گلدان بادکنک هندوانه صندلی چراغانی نقاشی موسیقی کوهنورد فانوس پیاده‌رو همسایه زنبیل چمدان لاک‌پشت خرگوش طوفان رنگین‌کمان شکلات روزنامه ظهرانه قایقران ژاکت غنچه ضبط عینک تابستان پاییز زمستان بهار گنجشک داستان مدرسه آشپزخانه'),
		long: w('خوشبختی دوچرخه‌سوار شگفت‌انگیز فراموشکار آتشفشان دندانپزشک هواپیما کهکشان سپیده‌دم ماجراجویی تماشاخانه پرتقال‌فروش یخچال‌ساز نامه‌رسان جهانگرد زمین‌لرزه گردشگری ساعت‌ساز ستاره‌شناس قصه‌گویی'),
		say: p('چراغ را روشن کن | پنجره رو به باغ است | باد در کوچه می دوید | گربه روی دیوار خوابید | صبح زود راه افتادیم | چای تازه دم حاضر است | کلید زیر گلدان است | ماه پشت ابر ماند | قطار از پل گذشت | کفش تازه صدا می دهد'),
		race: p('صبح که شد همه با دوچرخه راهی کوه شدند | مادربزرگ کنار پنجره شال گردن می بافت | باران بند آمد و کوچه بوی خاک گرفت | پستچی نامه را اشتباهی به خانه ما داد | گربه همسایه هر شب روی بام ما قدم می زند | یک فنجان چای و یک کتاب خوب کافی است | برادرم ساعت قدیمی را باز کرد و دیگر بسته نشد | از بالای تپه تمام شهر مثل یک نقشه بود'),
	},
	food: {
		label: 'خوراکی', lang: 'fa',
		short: w('نان پنیر سیب چای آش دوغ کباب برنج عسل کره شیر گردو پسته بادام انار انجیر توت خرما موز هلو گوجه خیار نعنا ریحان زعفران حلوا کتلت املت سوپ قند نبات ژله'),
		mid: w('قورمه فسنجان کوکو ته‌دیگ زرشک شیرینی نبات آبگوشت بستنی فالوده شله‌زرد کلوچه حلیم عدسی لوبیاپلو ماکارونی سالاد ترشی مربا آلبالو زردآلو هندوانه طالبی خربزه گیلاس لیموترش سمنو قطاب باقلوا'),
		long: w('باقالی‌پلو کشک‌بادمجان میرزاقاسمی خورش‌کرفس دلمه‌برگ آش‌رشته نان‌سنگک شیربرنج زرشک‌پلو ماست‌وخیار چلوکباب کله‌پاچه رشته‌خشکار'),
		say: p('ته دیگ مال من است | یک کاسه آش داغ | نان تازه سنگک بگیر | کمی نمک اضافه کن | شام روی میز است | بستنی زود آب شد | سفره را پهن کنید | چای با نبات می چسبد'),
		race: p('اول پیاز را آرام سرخ کن تا طلایی شود | برنج را از شب قبل با نمک خیس کرده بودم | مزه این آش من را به خانه مادربزرگ برد | یک سیخ کباب و یک نان داغ و دیگر هیچ | سر سفره همه دنبال آخرین تکه ته دیگ بودند | بوی نان تازه تمام کوچه را پر کرده بود'),
	},
	city: {
		label: 'شهرهای ایران', lang: 'fa',
		short: w('تهران شیراز تبریز مشهد رشت یزد قم اهواز کرج ساری زنجان سنندج ایلام بم کیش قشم آمل بابل خوی مرند ملایر نطنز جلفا طبس فسا لار ابهر دزفول چالوس گرگان ارومیه ورامین'),
		mid: w('اصفهان کرمان همدان بوشهر اردبیل قزوین سمنان کاشان بیرجند یاسوج شهرکرد خرم‌آباد نیشابور سبزوار لاهیجان مراغه آبادان خرمشهر بروجرد گلپایگان ماسوله رفسنجان زاهدان چابهار ژاورود ضیابر'),
		long: w('کرمانشاه بندرعباس بندرانزلی خرم‌آباد تربت‌جام ایرانشهر اسلامشهر تویسرکان شاهین‌شهر گچساران مسجدسلیمان پارس‌آباد نجف‌آباد فیروزآباد'),
		say: p('جاده چالوس بسته است | سوغات یزد قطاب است | رشت باز هم بارانی است | کویر شب های پرستاره دارد | قطار مشهد رسید | پل خواجو در شب | باغ های شیراز در بهار'),
		race: p('از تهران تا اصفهان با قطار شب رفتیم | در یزد کوچه های خشتی سایه خنکی دارند | پل خواجو شب ها از دور مثل فانوس می درخشد | صبح در ماسوله با صدای باران بیدار شدیم | از بندر تا قشم با قایق یک ساعت راه است | تبریز شهر پل ها و بازار سرپوشیده است'),
	},
	en: {
		label: 'English', lang: 'js',
		short: w('sun moon rain wind lake tree bird fish book lamp door key road ship star snow leaf gold fire echo jump quiz zero yarn vase unit nest idea hope apple'),
		mid: w('garden window bottle candle dragon engine forest guitar hammer island jacket kitten ladder magnet orange pocket quiver rocket silver tunnel umbrella velvet winter yellow zipper'),
		long: w('adventure butterfly chocolate dictionary earthquake fireworks gardening happiness invisible jellyfish knowledge lighthouse mysterious notebook orchestra pineapple quicksand rainstorm sunflower telescope volunteer wonderful'),
		say: p('turn on the light | the cat is awake | run to the hill | tea is ready now | keep the door shut | a quiet blue lake | look at the stars'),
		race: p('the little boat crossed the lake before noon | she painted the old door bright yellow | we heard the train long before we saw it | a warm cup of tea fixes most mornings | the clock in the hall is five minutes late | leaves danced all the way down the street'),
	},
	code: {
		label: 'برنامه‌نویسی', lang: 'js',
		short: w('let var map git npm div css php api bug log null true else case for if new try json html async class debug fetch grid hash index key loop merge node push query route stack token union void yield'),
		mid: w('return import export filter reduce string number object promise switch commit deploy branch docker plugin server webhook console element listener boolean function template variable'),
		long: w('preventDefault addEventListener localStorage querySelector stylesheet middleware refactoring typescript breakpoint javascript constructor asynchronous dependency repository'),
		say: p('git commit -m "fix" | npm run build | return null; | const a = 1; | if (ok) save(); | list.push(item); | await fetch(url); | console.log(x);'),
		race: p('const total = cart.reduce((a, b) => a + b, 0); | for (const item of list) render(item); | const res = await fetch("/api/games"); | if (!user) return redirect("/login"); | button.addEventListener("click", save); | export const add = (a, b) => a + b;'),
	},
};
