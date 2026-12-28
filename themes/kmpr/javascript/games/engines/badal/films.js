/**
 * «بدلکار» — the films: who directs, how the world looks, and what happens in every scene. Winks at famous sequences, with
 * our own jokes, drawings and places. The positions of the things are found by tools/game-qc/new-games/badal.design.mjs
 * (every scene is built around a take that works) and live in plan.js.
 *
 * scene: [name, what the director says, recipe, goal, decor]
 *   recipe: b bar · a awning · x something to break · f birds · w wind · r roof to run on; the capital letter is the wish
 *   goal: hoz | mat | truck · decor: big thing behind (sets.js)
 */
export const FILMS = [
	{ id: 'spiel', name: 'ای‌تی توی کوچه', kind: 'ماجراجویی', mood: 'mahalle', bar: 'laundry', break: 'melon', scenes: [
		['دوچرخه جلوی ماه', 'از بند رخت تاب بخور، انگار ماه پشت سرت است!', 'B', 'hoz', 'bike'],
		['سنگ غلتان', 'سنگ دنبالت است! از روی سایه‌بان بپر!', 'Ab', 'hoz', 'boulder'],
		['کوسه در حوض', 'هندوانه‌ها را بشکن، کوسه گرسنه است!', 'bX', 'shark', 'moon'],
	] },
	{ id: 'chaplin', name: 'عصرِ خیلی جدید', kind: 'صامت', mood: 'silent', bar: 'clock', break: 'cake', scenes: [
		['چرخ‌دنده‌ها', '(با دست: از چرخ‌دنده تاب بخور)', 'B', 'mat', 'gears'],
		['عقربهٔ ساعت', '(با دست: دو بار آویزان شو)', 'BB', 'mat', 'clock'],
		['کیک خامه‌ای', '(با دست: کیک. صورت. حالا.)', 'aX', 'mat', 'circus'],
	] },
	{ id: 'wes', name: 'هتلِ درست وسط', kind: 'قرینه', mood: 'pink', bar: 'sign', break: 'cake', scenes: [
		['لابی صورتی', 'قشنگ است. فقط نیم سانت به چپ.', 'bA', 'mat', 'hotel'],
		['دو سایه‌بان', 'هر دو سایه‌بان. قرینه، لطفاً.', 'AA', 'hoz', 'hotel'],
		['تلهٔ شیرینی', 'جعبهٔ شیرینی را بشکن، ولی مرتب.', 'bX', 'mat', 'tram'],
	] },
	{ id: 'greta', name: 'خانهٔ بی‌مستأجر', kind: 'صورتی', mood: 'candy', bar: 'heart', break: 'boxes', scenes: [
		['سرسرهٔ صورتی', 'این خانه خرید نیست، رهن کامل است!', 'aB', 'hoz', 'dollhouse'],
		['کمد بی‌پایان', 'از روی همهٔ کفش‌ها بپر!', 'Ra', 'mat', 'dollhouse'],
		['موعد اجاره', 'جعبهٔ اثاث را بشکن، صاحب‌خانه آمد!', 'bX', 'mat', 'sunset'],
	] },
	{ id: 'lucas', name: 'جنگ لوسترها', kind: 'فضایی', mood: 'space', bar: 'lustre', break: 'droid', g: 0.8, scenes: [
		['دو خورشید', 'از لوستر آویزان شو. نیرو با لامپ توست!', 'bB', 'mat', 'suns'],
		['راهروی نور', 'دو چرخش در هوا، جوان!', 'bbF', 'mat', 'ring'],
		['ستارهٔ مرغ', 'آدم‌آهنی را بشکن! نه، آن یکی را!', 'bXb', 'mat', 'ring'],
	] },
	{ id: 'leone', name: 'خوب، بد، لیمو', kind: 'وسترن', mood: 'west', bar: 'gallows', break: 'barrel', scenes: [
		['دوئل سر ظهر', 'بشکه را بشکن. بعد… ده دقیقه نگاه کن.', 'aX', 'mat', 'mesa'],
		['قطار ساعت سه', 'روی سقف قطار بدو و بپر!', 'Rb', 'truck', 'train'],
		['سالن لیمو', 'از تابلو تاب بخور، موسیقی هنوز تمام نشده.', 'abB', 'hoz', 'mesa'],
	] },
	{ id: 'scorse', name: 'رفقای خوب‌بازار', kind: 'گنگستری', mood: 'neon', bar: 'neon', break: 'veg', scenes: [
		['تاکسی نیمه‌شب', 'یک‌نفس! بی‌کات! تندتر!', 'Ab', 'truck', 'skyline'],
		['از در آشپزخانه', 'روی سقف بدو، دوربین پشت سرت است!', 'Rba', 'mat', 'skyline'],
		['کازینوی سبزی', 'سبزی‌ها را به هوا بفرست! همه را!', 'bXa', 'hoz', 'dice'],
	] },
	{ id: 'miller', name: 'ممدِ دیوانه: جادهٔ خاکی', kind: 'تعقیب', mood: 'waste', bar: 'pole', break: 'barrel', scenes: [
		['تیرک‌های رقصان', 'از این تیرک به آن تیرک! نایست!', 'BB', 'truck', 'rigs'],
		['طوفان شن', 'برو توی طوفان! چه روز قشنگی!', 'Wb', 'truck', 'storm'],
		['گیتار آتشین', 'بشکه! بشکه! بشکه!', 'bXr', 'truck', 'rigs'],
	] },
	{ id: 'miya', name: 'قلعهٔ معلق در هوا', kind: 'انیمیشن', mood: 'meadow', bar: 'vine', break: 'pots', g: 0.86, scenes: [
		['باد مهربان', 'بگذار باد تو را ببرد. مورچه‌ها را هم له نکن.', 'Wb', 'hoz', 'castle'],
		['پشت‌بام علفی', 'روی علف‌ها بدو.', 'Rw', 'hoz', 'castle'],
		['پرستوها', 'با پرستوها پرواز کن.', 'wFb', 'hoz', 'totem'],
	] },
	{ id: 'copp', name: 'پدرخواندهٔ کاپوت', kind: 'خانوادگی', mood: 'sepia', bar: 'laundry', break: 'orange', scenes: [
		['گاری پرتقال', 'پیشنهادی می‌دهم که نتوانی رد کنی: گاری.', 'bXa', 'mat', 'villa'],
		['هلیکوپترها', 'بوی بنزین اول صبح… بپر توی باد!', 'bWb', 'hoz', 'copter'],
		['پاگشای عروس', 'دو سایه‌بان، بعد کیک عروسی. نه، فقط سایه‌بان.', 'AbA', 'hoz', 'villa'],
	] },
	{ id: 'cameron', name: 'تایتانیکِ توی حوض', kind: 'فاجعه', mood: 'ocean', bar: 'anchor', break: 'ice', scenes: [
		['نوک کشتی', 'دست‌ها باز! حالا آویزان شو!', 'bB', 'hoz', 'ship'],
		['تریلی عقب‌عقب', 'بپر پشت کامیون! دارد می‌رود!', 'Rab', 'truck', 'ship'],
		['کوه یخ', 'یخ را بشکن. برای شربت لازمش داریم.', 'bbX', 'hoz', 'iceberg'],
	] },
	{ id: 'burton', name: 'شبِ کج‌وکوله', kind: 'ترسناک، بامزه', mood: 'crooked', bar: 'bat', break: 'pumpkin', scenes: [
		['تپهٔ پیچ‌خورده', 'قشنگ است… ولی کمی کج‌تر.', 'bAb', 'mat', 'spiral'],
		['کدوها', 'کدو را بشکن، مهربان ولی.', 'bXb', 'mat', 'spiral'],
		['خفاش‌ها', 'برو وسط خفاش‌ها، سلام هم بکن.', 'bFa', 'hoz', 'moonface'],
	] },
	{ id: 'taran', name: 'هندوانه‌کُشی', kind: 'پرحرف', mood: 'diner', bar: 'sign', break: 'ketchup', scenes: [
		['فصل ۳: سس', 'بشکن! سسِ گوجه کم است!', 'bXb', 'mat', 'dinerbig'],
		['فصل ۱: دو سس', 'دو تا بشکن! نه، دو تا!', 'XbX', 'mat', 'sunsetY'],
		['فصل ۲: لباس زرد', 'دو بار تاب، یک جملهٔ طولانی، بعد فرود.', 'BaB', 'hoz', 'dinerbig'],
	] },
	{ id: 'bay', name: 'ترانسِ برق', kind: 'انفجار', mood: 'blast', bar: 'hook', break: 'tnt', scenes: [
		['بوم', 'منفجرش کن! بعد دوباره!', 'XbX', 'truck', 'boom'],
		['بوم بوم', 'سه انفجار! بودجه داریم!', 'XaXb', 'truck', 'boom'],
		['قهرمان برنمی‌گردد نگاه کند', 'بدو! پشت سرت چیزی نیست! (هست)', 'Rbx', 'mat', 'boom'],
	] },
	{ id: 'jack', name: 'ارباب حلقهٔ لاستیک', kind: 'حماسی', mood: 'lava', bar: 'ring', break: 'pots', scenes: [
		['پلِ «نمی‌گذری»', 'از حلقه‌ها بگذر. قسمت یک از نه.', 'bBb', 'mat', 'volcano'],
		['عقاب‌ها', 'چرا از اول با عقاب نرفتیم؟', 'bFw', 'mat', 'volcano'],
		['سه پایان دیگر', 'یک پایان دیگر هم داریم. و یکی دیگر.', 'rbAb', 'hoz', 'volcano'],
	] },
	{ id: 'kuro', name: 'هفت سماور', kind: 'رزمی', mood: 'rain', bar: 'lampion', break: 'samovar', scenes: [
		['باران', 'صبر کن. باران. حالا.', 'bXa', 'hoz', 'temple'],
		['پشت‌بام قلعه', 'روی سفال‌ها بدو، نرم.', 'Rbb', 'mat', 'temple'],
		['دو سماور آخر', 'دو سماور. یک نفس.', 'XbaX', 'hoz', 'redsun'],
	] },
	{ id: 'fincher', name: 'باشگاه پنچری', kind: 'تاریک', mood: 'gloom', bar: 'pipe', break: 'tyres', scenes: [
		['قانون اول', 'خوب بود. برداشت نودونهم.', 'bxbA', 'mat', 'towers'],
		['زیرزمین', 'دوباره. نورش پنچر بود.', 'BbB', 'mat', 'towers'],
		['برج‌ها', 'دستم را بگیر. نه، لوله را بگیر.', 'rBxb', 'mat', 'towers'],
	] },
	{ id: 'kubrick', name: 'درخشش لامپ', kind: 'دلهره', mood: 'red', bar: 'lustre', break: 'typewriter', scenes: [
		['راهروی سرخ', 'برداشت صد و بیستم. با سیخ بیشتر.', 'bBaB', 'mat', 'corridor'],
		['ایستگاه سفید', 'در سکوت بچرخ. والس را خودم می‌زنم.', 'bBb', 'mat', 'station'],
		['هزارتوی برفی', 'ماشین تحریر را بشکن. فقط کار، بی‌تفریح.', 'bXba', 'mat', 'maze'],
	] },
	{ id: 'hitch', name: 'پرنده‌های ونک', kind: 'دلهره', mood: 'noir', bar: 'wire', break: 'milk', scenes: [
		['کلاغ‌ها روی سیم', 'از وسط کلاغ‌ها. آن‌ها هم می‌دانند.', 'bFaF', 'mat', 'crows'],
		['سرگیجهٔ راه‌پله', 'به پایین نگاه نکن. من نگاه می‌کنم.', 'bBrB', 'mat', 'stairs'],
		['پنجرهٔ پشتی', 'شیر را بشکن. کسی دارد نگاه می‌کند.', 'abXb', 'hoz', 'windows'],
	] },
	{ id: 'denis', name: 'تل‌ماسهٔ ویلایی', kind: 'باشکوه', mood: 'dune', bar: 'pole', break: 'pots', g: 0.92, scenes: [
		['کرم شن', 'آرام. کرم صدای پا را می‌شنود.', 'bwBa', 'mat', 'worm'],
		['دو ماه', 'توی باد بمان. بزرگ. خیلی بزرگ.', 'WbW', 'mat', 'moons'],
		['ادویه', 'کوزهٔ زعفران را بشکن. گران است.', 'bwXb', 'mat', 'worm'],
	] },
	{ id: 'nolan', name: 'تلقینِ جاذبه', kind: 'گیج‌کننده', mood: 'fold', bar: 'hook', break: 'clockbox', sway: [260, 3.2], scenes: [
		['راهروی چرخان', 'جلوهٔ ویژه نداریم. جاذبه واقعاً کج است.', 'bBab', 'mat', 'foldcity'],
		['شهر تاشده', 'از خواب سوم بپر به خواب دوم.', 'rBbx', 'truck', 'foldcity'],
		['سیاه‌چاله', 'این سه ثانیه هفت سال طول می‌کشد.', 'bwBb', 'mat', 'blackhole'],
	] },
	{ id: 'aron', name: 'قوی سیاهِ پشت‌بام', kind: 'بی‌نقص', mood: 'stage', bar: 'ribbon', break: 'mirror', scenes: [
		['تمرین', 'خوب بود. حالا همان را بی‌نقص.', 'bBab', 'mat', 'curtains'],
		['آینه', 'آینه را بشکن، ولی با احساس.', 'bbXb', 'mat', 'curtains'],
		['اوف، آرنجم', 'سه بار تاب. یک نفس. صفر اشتباه.', 'BxBaB', 'mat', 'swan'],
	] },
];
