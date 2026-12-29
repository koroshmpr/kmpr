/**
 * «بدلکار» — the films: who directs, how the world looks, and what happens in every scene. Winks at famous sequences, with
 * our own jokes, drawings and places. The positions of the things are found by tools/game-qc/new-games/badal.design.mjs
 * (every scene is built around a take that works) and live in plan.js.
 *
 * scene: [name, what the director says, recipe, goal, decor, act?]
 *   act: [name in acts/, 0 | 1 (harder)] = one of the famous sequences, played by its own rule; the leap of that scene (recipe, goal, plan.js) then rests,
 *   only its decor still serves the pool. The last scene of a film is always a leap.
 *   recipe: b bar · a awning · x something to break · f birds · w wind · r roof to run on; the capital letter is the wish
 *   goal: hoz | mat | truck · decor: big thing behind (sets.js)
 */
export const FILMS = [
	{ id: 'spiel', name: 'ای‌تی توی کوچه', kind: 'ماجراجویی', mood: 'mahalle', bar: 'laundry', break: 'melon', scenes: [
		['سنگ غلتان', 'خطر که آمد بدل برود. نمای نزدیک فقط خودِ ستاره!', 'B', 'hoz', 'bike', ['boulder', 0]],
		['معبد آبی', 'این بار نمی‌گویم بعدش چه نمایی است. خودت بدان!', 'Ab', 'hoz', 'boulder', ['boulder', 1]],
		['کوسه در حوض', 'هندوانه‌ها را بشکن، کوسه گرسنه است!', 'bX', 'shark', 'moon'],
	] },
	{ id: 'chaplin', name: 'عصرِ خیلی جدید', kind: 'صامت', mood: 'silent', bar: 'clock', break: 'cake', scenes: [
		['خط مونتاژ', '(با دست: پیچ. پیچ. پیچ. تندتر!)', 'B', 'mat', 'gears', ['line', 0]],
		['اضافه‌کاری', '(با دست: همان. ولی خیلی تندتر!)', 'BB', 'mat', 'clock', ['line', 1]],
		['کیک خامه‌ای', '(با دست: کیک. صورت. حالا.)', 'aX', 'mat', 'circus'],
	] },
	{ id: 'wes', name: 'هتلِ درست وسط', kind: 'قرینه', mood: 'pink', bar: 'sign', break: 'cake', scenes: [
		['آسانسور هتل', 'قشنگ است. فقط نیم سانت به چپ.', 'bA', 'mat', 'hotel', ['lift', 0]],
		['فصل برف', 'همان، در شب. قرینه، لطفاً. با برف.', 'AA', 'hoz', 'hotel', ['lift', 1]],
		['تلهٔ شیرینی', 'جعبهٔ شیرینی را بشکن، ولی مرتب.', 'bX', 'mat', 'tram'],
	] },
	{ id: 'greta', name: 'خانهٔ بی‌مستأجر', kind: 'صورتی', mood: 'candy', bar: 'heart', break: 'boxes', scenes: [
		['رقص پنج‌شنبه', 'کات‌ها روی ضرب‌اند! با آهنگ عوض شو!', 'aB', 'hoz', 'dollhouse', ['dance', 0]],
		['رقص جمعه', 'همان آهنگ، تندتر! صاحب‌خانه خواب است!', 'Ra', 'mat', 'dollhouse', ['dance', 1]],
		['موعد اجاره', 'جعبهٔ اثاث را بشکن، صاحب‌خانه آمد!', 'bX', 'mat', 'sunset'],
	] },
	{ id: 'lucas', name: 'جنگ لوسترها', kind: 'فضایی', mood: 'space', bar: 'lustre', break: 'droid', g: 0.8, scenes: [
		['کانال ستارهٔ مرغ', 'نوار خاموش شد؟ نترس. به لامپ اعتماد کن!', 'bB', 'mat', 'suns', ['trench', 0]],
		['مرغ برمی‌گردد', 'همان است، با لامپِ بیشتر!', 'bbF', 'mat', 'ring', ['trench', 1]],
		['ستارهٔ مرغ', 'آدم‌آهنی را بشکن! نه، آن یکی را!', 'bXb', 'mat', 'ring'],
	] },
	{ id: 'leone', name: 'خوب، بد، لیمو', kind: 'وسترن', mood: 'west', bar: 'gallows', break: 'barrel', scenes: [
		['دوئل لیمو', 'نگاه کن… نه، بیشتر… زنگ که خورد، بدل!', 'aX', 'mat', 'mesa', ['lemon', 0]],
		['دوئل سه‌نفره', 'حالا سه نفر. یعنی سه برابر نگاه. و مگس.', 'Rb', 'truck', 'train', ['lemon', 1]],
		['سالن لیمو', 'از تابلو تاب بخور، موسیقی هنوز تمام نشده.', 'abB', 'hoz', 'mesa'],
	] },
	{ id: 'scorse', name: 'رفقای خوب‌بازار', kind: 'گنگستری', mood: 'neon', bar: 'neon', break: 'veg', scenes: [
		['از در آشپزخانه', 'یک‌نفس! بی‌کات! تندتر!', 'Ab', 'truck', 'skyline', ['kitchen', 0]],
		['باز هم بی‌کات', 'شب شد! از اول! دوربین پشت سرت است!', 'Rba', 'mat', 'skyline', ['kitchen', 1]],
		['کازینوی سبزی', 'سبزی‌ها را به هوا بفرست! همه را!', 'bXa', 'hoz', 'dice'],
	] },
	{ id: 'miller', name: 'ممدِ دیوانه: جادهٔ خاکی', kind: 'تعقیب', mood: 'waste', bar: 'pole', break: 'barrel', scenes: [
		['تیرک‌های رقصان', 'از این تیرک به آن تیرک! نایست!', 'BB', 'truck', 'rigs', ['poles', 0]],
		['طوفان شن', 'برو توی طوفان! چه روز قشنگی!', 'Wb', 'truck', 'storm', ['poles', 1]],
		['گیتار آتشین', 'بشکه! بشکه! بشکه!', 'bXr', 'truck', 'rigs'],
	] },
	{ id: 'miya', name: 'قلعهٔ معلق در هوا', kind: 'انیمیشن', mood: 'meadow', bar: 'vine', break: 'pots', g: 0.86, scenes: [
		['باد مهربان', 'بگذار باد تو را ببرد. مورچه‌ها را هم له نکن.', 'Wb', 'hoz', 'castle', ['glide', 0]],
		['باد غروب', 'باد برگشت. دلش برایت تنگ شده بود.', 'Rw', 'hoz', 'castle', ['glide', 1]],
		['پرستوها', 'با پرستوها پرواز کن.', 'wFb', 'hoz', 'totem'],
	] },
	{ id: 'copp', name: 'پدرخواندهٔ کاپوت', kind: 'خانوادگی', mood: 'sepia', bar: 'laundry', break: 'orange', scenes: [
		['گاری پرتقال', 'پیشنهادی می‌دهم که نتوانی رد کنی: گاری.', 'bXa', 'mat', 'villa', ['feast', 0]],
		['مهمانیِ غروب', 'بوی سوپ دم غروب… هلی‌کوپتر! سوپ را بپوشانید!', 'bWb', 'hoz', 'copter', ['feast', 1]],
		['پاگشای عروس', 'دو سایه‌بان، بعد کیک عروسی. نه، فقط سایه‌بان.', 'AbA', 'hoz', 'villa'],
	] },
	{ id: 'cameron', name: 'تایتانیکِ توی حوض', kind: 'فاجعه', mood: 'ocean', bar: 'anchor', break: 'ice', scenes: [
		['نوک کشتی', 'دست‌ها باز! حالا آویزان شو!', 'bB', 'hoz', 'ship', ['ship', 0]],
		['آب بالاتر', 'همان، ولی با آب بیشتر! من عاشق آبم!', 'Rab', 'truck', 'ship', ['ship', 1]],
		['کوه یخ', 'یخ را بشکن. برای شربت لازمش داریم.', 'bbX', 'hoz', 'iceberg'],
	] },
	{ id: 'burton', name: 'شبِ کج‌وکوله', kind: 'ترسناک، بامزه', mood: 'crooked', bar: 'bat', break: 'pumpkin', scenes: [
		['تپهٔ پیچ‌خورده', 'قشنگ است… ولی کمی کج‌تر.', 'bAb', 'mat', 'spiral', ['hedge', 0]],
		['بوته‌های بی‌خواب', 'بوته‌ها بیدارند. آرام قیچی کن.', 'bXb', 'mat', 'spiral', ['hedge', 1]],
		['خفاش‌ها', 'برو وسط خفاش‌ها، سلام هم بکن.', 'bFa', 'hoz', 'moonface'],
	] },
	{ id: 'taran', name: 'هندوانه‌کُشی', kind: 'پرحرف', mood: 'diner', bar: 'sign', break: 'ketchup', scenes: [
		['فصل‌های قاطی', 'از فصل چهار شروع می‌کنیم! چرا؟ چون من می‌گویم!', 'bXb', 'mat', 'dinerbig', ['diner', 0]],
		['باز هم قاطی', 'همان فصل‌ها، تندتر! سسِ گوجه کم است!', 'XbX', 'mat', 'sunsetY', ['diner', 1]],
		['فصل ۲: لباس زرد', 'دو بار تاب، یک جملهٔ طولانی، بعد فرود.', 'BaB', 'hoz', 'dinerbig'],
	] },
	{ id: 'bay', name: 'ترانسِ برق', kind: 'انفجار', mood: 'blast', bar: 'hook', break: 'tnt', scenes: [
		['بوم', 'منفجرش کن! بعد دوباره!', 'XbX', 'truck', 'boom', ['boom', 0]],
		['بوم بوم', 'سه انفجار! بودجه داریم!', 'XaXb', 'truck', 'boom', ['boom', 1]],
		['قهرمان برنمی‌گردد نگاه کند', 'بدو! پشت سرت چیزی نیست! (هست)', 'Rbx', 'mat', 'boom'],
	] },
	{ id: 'jack', name: 'ارباب حلقهٔ لاستیک', kind: 'حماسی', mood: 'lava', bar: 'ring', break: 'pots', scenes: [
		['پلِ «نمی‌گذری»', 'از حلقه‌ها بگذر. قسمت یک از نه.', 'bBb', 'mat', 'volcano', ['epic', 0]],
		['قسمت دو از نه', 'همان راه، شب‌ها! نسخهٔ بلندتر!', 'bFw', 'mat', 'volcano', ['epic', 1]],
		['سه پایان دیگر', 'یک پایان دیگر هم داریم. و یکی دیگر.', 'rbAb', 'hoz', 'volcano'],
	] },
	{ id: 'kuro', name: 'هفت سماور', kind: 'رزمی', mood: 'rain', bar: 'lampion', break: 'samovar', scenes: [
		['باران', 'صبر کن. باران. حالا.', 'bXa', 'hoz', 'temple', ['rain', 0]],
		['بارانِ غروب', 'همان باران. ابرِ دیگر. یک ضربه.', 'Rbb', 'mat', 'temple', ['rain', 1]],
		['دو سماور آخر', 'دو سماور. یک نفس.', 'XbaX', 'hoz', 'redsun'],
	] },
	{ id: 'fincher', name: 'باشگاه پنچری', kind: 'تاریک', mood: 'gloom', bar: 'pipe', break: 'tyres', scenes: [
		['قانون اول', 'خوب بود. برداشت نودونهم.', 'bxbA', 'mat', 'towers', ['again', 0]],
		['زیرزمین', 'دوباره. نورش پنچر بود.', 'BbB', 'mat', 'towers', ['again', 1]],
		['برج‌ها', 'دستم را بگیر. نه، لوله را بگیر.', 'rBxb', 'mat', 'towers'],
	] },
	{ id: 'kubrick', name: 'درخشش لامپ', kind: 'دلهره', mood: 'red', bar: 'lustre', break: 'typewriter', scenes: [
		['راهروی سرخ', 'برداشت صد و بیستم. با سیخ بیشتر.', 'bBaB', 'mat', 'corridor', ['trike', 0]],
		['راهروی آبی', 'همان راهرو. فقط آبی. تندتر رکاب بزن.', 'bBb', 'mat', 'station', ['trike', 1]],
		['هزارتوی برفی', 'ماشین تحریر را بشکن. فقط کار، بی‌تفریح.', 'bXba', 'mat', 'maze'],
	] },
	{ id: 'hitch', name: 'پرنده‌های ونک', kind: 'دلهره', mood: 'noir', bar: 'wire', break: 'milk', scenes: [
		['کلاغ‌ها روی سیم', 'از وسط کلاغ‌ها. آن‌ها هم می‌دانند.', 'bFaF', 'mat', 'crows', ['crows', 0]],
		['یکی دیگر', 'غروب است. کلاغ‌ها بیشترند. همیشه یکی دیگر هست.', 'bBrB', 'mat', 'stairs', ['crows', 1]],
		['پنجرهٔ پشتی', 'شیر را بشکن. کسی دارد نگاه می‌کند.', 'abXb', 'hoz', 'windows'],
	] },
	{ id: 'denis', name: 'تل‌ماسهٔ ویلایی', kind: 'باشکوه', mood: 'dune', bar: 'pole', break: 'pots', g: 0.92, scenes: [
		['راه رفتن بی‌ریتم', 'آرام. نماهای من بلندند. پشت صحنه؟ آن‌جا بدو.', 'bwBa', 'mat', 'worm', ['sand', 0]],
		['شبِ دو ماه', 'شب است. دو ماه. همه‌چیز دو برابر بزرگ‌تر.', 'WbW', 'mat', 'moons', ['sand', 1]],
		['ادویه', 'کوزهٔ زعفران را بشکن. گران است.', 'bwXb', 'mat', 'worm'],
	] },
	{ id: 'nolan', name: 'تلقینِ جاذبه', kind: 'گیج‌کننده', mood: 'fold', bar: 'hook', break: 'clockbox', sway: [260, 3.2], scenes: [
		['راهروی چرخان', 'جلوهٔ ویژه نداریم. زمان هم واقعاً کج است.', 'bBab', 'mat', 'foldcity', ['hallway', 0]],
		['خواب در خواب', 'زمان اینجا سه جور می‌گذرد. یادداشت بردار.', 'rBbx', 'truck', 'foldcity', ['hallway', 1]],
		['سیاه‌چاله', 'این سه ثانیه هفت سال طول می‌کشد.', 'bwBb', 'mat', 'blackhole'],
	] },
	{ id: 'aron', name: 'قوی سیاهِ پشت‌بام', kind: 'بی‌نقص', mood: 'stage', bar: 'ribbon', break: 'mirror', scenes: [
		['تمرین', 'خوب بود. حالا همان را بی‌نقص.', 'bBab', 'mat', 'curtains', ['mirror', 0]],
		['پردهٔ آبی', 'بی‌نقص بود. پس دوباره، ولی بی‌نقص‌تر.', 'bbXb', 'mat', 'curtains', ['mirror', 1]],
		['اوف، آرنجم', 'سه بار تاب. یک نفس. صفر اشتباه.', 'BxBaB', 'mat', 'swan'],
	] },
];
