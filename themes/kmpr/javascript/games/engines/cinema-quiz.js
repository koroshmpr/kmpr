/**
 * «فیلم‌باز» — guess the film from a strip of picture clues (emoji are the puzzle itself, never UI decoration).
 * Every question starts with the pictures only (full points); a clue opens a one-line story, then the director
 * (fewer points each). Iranian cinema, world cinema and animation; 12 questions, 3 lives, 20 s each,
 * streak multiplier. No posters or stills — clues are emoji + text written for this game.
 * Facts kept to what is certain (title + director); no years, no quotes.
 * One ticker drives the clock AND the pause between questions, so a paused game never moves on by itself.
 */
import { CATALOG } from '../catalog.js';
import { fa, faDec, esc, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG['cinema-quiz'].achievements;

const Q_PER_RUN = 12;
const LIVES = 3;
const TIME = 20;
const BASE = [100, 60, 30]; // points by clues used (0 = pictures only)
const WAIT_OK = 1.5; // seconds the answer stays on screen
const WAIT_NO = 2.8;
const SEEN_KEY = 'kmpr_cq_seen'; // films shown lately on this device → new runs prefer the others

/* Adding a film: keep emoji to Unicode ≤ 11 (newer ones are empty boxes on older phones) and never put
   a word of the title in `p`. Each group needs at least Q_PER_RUN films. */
/* g: ir = سینمای ایران · w = سینمای جهان · a = انیمیشن · d: 1 easy … 3 hard */
const FILMS = [
	{ t: 'جدایی نادر از سیمین', e: '👨‍👩‍👧 ⚖️ 💔', p: 'زن و شوهری برای طلاق به دادگاه می‌روند و یک حادثه برای پرستار پدر بیمار همه‌چیز را پیچیده می‌کند.', dir: 'اصغر فرهادی', g: 'ir', d: 1 },
	{ t: 'درباره الی', e: '🏖️ 🏐 🌊 ❓', p: 'سفر چند دوست قدیمی به شمال با گم شدن یکی از مهمان‌ها به معمایی تلخ تبدیل می‌شود.', dir: 'اصغر فرهادی', g: 'ir', d: 2 },
	{ t: 'فروشنده', e: '🎭 🏚️ 🚪 🚿', p: 'زوجی بازیگر به خانه‌ای تازه می‌روند و حادثه‌ای در همان خانه زندگی‌شان را به هم می‌ریزد.', dir: 'اصغر فرهادی', g: 'ir', d: 2 },
	{ t: 'بچه‌های آسمان', e: '👟 👦 👧 🏃', p: 'خواهر و برادری که فقط یک جفت کفش دارند، نوبتی از آن استفاده می‌کنند و پسر برای جایزه یک کفش در مسابقه دو شرکت می‌کند.', dir: 'مجید مجیدی', g: 'ir', d: 1 },
	{ t: 'رنگ خدا', e: '👦 🤲 🌾 🐦', p: 'پسری نابینا تعطیلاتش را در روستا می‌گذراند و با دست‌هایش دنیا را می‌شناسد.', dir: 'مجید مجیدی', g: 'ir', d: 2 },
	{ t: 'طعم گیلاس', e: '🚗 🍒 ⛰️ 🕳️', p: 'مردی با ماشینش در حاشیه شهر می‌چرخد و دنبال کسی است که در کاری عجیب کمکش کند.', dir: 'عباس کیارستمی', g: 'ir', d: 2 },
	{ t: 'خانه دوست کجاست؟', e: '📓 🏠 👦 ❓', p: 'پسری دفتر مشق همکلاسی‌اش را اشتباهی برداشته و برای پس دادنش به روستای بغل می‌رود.', dir: 'عباس کیارستمی', g: 'ir', d: 2 },
	{ t: 'گاو', e: '🐄 👨‍🌾 💔 🌾', p: 'یک روستایی همه دلبستگی‌اش همین یک حیوان است و بعد از مرگ آن، کم‌کم خودش را جای او می‌گذارد.', dir: 'داریوش مهرجویی', g: 'ir', d: 1 },
	{ t: 'اجاره‌نشین‌ها', e: '🏢 🔨 🧱 😅', p: 'ساکنان یک ساختمان کلنگی بر سر تعمیر و مالکیت ساختمان به جان هم می‌افتند.', dir: 'داریوش مهرجویی', g: 'ir', d: 2 },
	{ t: 'سنتوری', e: '🎶 🎹 💔 🌧️', p: 'نوازنده‌ای با استعداد که زندگی و عشقش را از دست می‌دهد.', dir: 'داریوش مهرجویی', g: 'ir', d: 2 },
	{ t: 'قیصر', e: '🔪 🧔 🛁 ⚔️', p: 'مردی برای گرفتن انتقام خواهر و برادرش راه می‌افتد.', dir: 'مسعود کیمیایی', g: 'ir', d: 3 },
	{ t: 'آژانس شیشه‌ای', e: '✈️ 🏢 🎖️ 🔒', p: 'رزمنده‌ای برای اعزام دوست مجروحش به خارج، در یک دفتر فروش بلیت گروگان‌گیری می‌کند.', dir: 'ابراهیم حاتمی‌کیا', g: 'ir', d: 2 },
	{ t: 'متری شیش و نیم', e: '🚔 💊 🏚️ 👮', p: 'پلیس مبارزه با مواد مخدر رد یک قاچاقچی بزرگ را می‌گیرد.', dir: 'سعید روستایی', g: 'ir', d: 2 },
	{ t: 'ابد و یک روز', e: '👨‍👩‍👧‍👦 🏚️ 💍 😢', p: 'خانواده‌ای پرجمعیت در جنوب شهر بر سر ازدواج خواهر کوچک‌تر با هم درگیر می‌شوند.', dir: 'سعید روستایی', g: 'ir', d: 3 },
	{ t: 'شهر موش‌ها', e: '🐭 🏙️ 🧀 🎒', p: 'بچه‌های یک دنیای عروسکی به مدرسه می‌روند و باید مراقب گربه‌ای بدجنس باشند.', dir: 'مرضیه برومند', g: 'ir', d: 1 },
	{ t: 'کلاه قرمزی و پسرخاله', e: '🧢 👦 📺 🏙️', p: 'عروسکی بازیگوش از ده راهی تهران می‌شود تا به برنامه تلویزیونی محبوبش برسد.', dir: 'ایرج طهماسب', g: 'ir', d: 1 },
	{ t: 'بادکنک سفید', e: '👧 🐟 💵 🎈', p: 'دختربچه‌ای شب عید با اسکناسی که دارد می‌رود ماهی قرمز بخرد و پولش گم می‌شود.', dir: 'جعفر پناهی', g: 'ir', d: 2 },
	{ t: 'لیلی با من است', e: '🎥 🎖️ 😨 😂', p: 'فیلم‌برداری ترسو برای گرفتن وام مسکن ناچار به جبهه می‌رود.', dir: 'کمال تبریزی', g: 'ir', d: 2 },
	{ t: 'خیلی دور، خیلی نزدیک', e: '👨‍⚕️ 🏜️ 🔭 👦', p: 'پزشکی که فهمیده پسرش بیمار است، برای پیدا کردنش به کویر می‌رود.', dir: 'رضا میرکریمی', g: 'ir', d: 3 },

	{ t: 'تایتانیک', e: '🚢 ❄️ 💑 🌊', p: 'عشقی که روی عرشه یک کشتی بزرگ شکل می‌گیرد، تا شبی که کشتی به کوه یخ می‌خورد.', dir: 'جیمز کامرون', g: 'w', d: 1 },
	{ t: 'پدرخوانده', e: '🤵 🍊 🐴 🔫', p: 'پسر کوچک یک خانواده مافیایی، ناخواسته وارث قدرت پدرش می‌شود.', dir: 'فرانسیس فورد کاپولا', g: 'w', d: 2 },
	{ t: 'پارک ژوراسیک', e: '🦖 🏝️ 🧬 🚙', p: 'در جزیره‌ای که دایناسورها را دوباره زنده کرده‌اند، سیستم امنیتی از کار می‌افتد.', dir: 'استیون اسپیلبرگ', g: 'w', d: 1 },
	{ t: 'آرواره‌ها', e: '🦈 🏖️ 🚤 😱', p: 'یک کوسه بزرگ ساحل یک شهر تفریحی را ناامن کرده است.', dir: 'استیون اسپیلبرگ', g: 'w', d: 1 },
	{ t: 'ای.تی.', e: '👽 🚲 🌕 📞', p: 'پسری یک موجود فضایی گمشده را پنهان می‌کند و کمکش می‌کند به خانه برگردد.', dir: 'استیون اسپیلبرگ', g: 'w', d: 1 },
	{ t: 'ماتریکس', e: '💊 🕶️ 💻 🐇', p: 'هکری می‌فهمد دنیایی که در آن زندگی می‌کند یک شبیه‌سازی کامپیوتری است.', dir: 'واچوفسکی‌ها', g: 'w', d: 1 },
	{ t: 'رستگاری در شاوشنک', e: '⛓️ 🔨 📚 🌧️', p: 'بانکداری که بی‌گناه به زندان افتاده، سال‌ها صبورانه نقشه می‌کشد.', dir: 'فرانک دارابونت', g: 'w', d: 2 },
	{ t: 'فارست گامپ', e: '🏃 🍫 🏓 🍤', p: 'مردی ساده‌دل بی‌آنکه بخواهد در اتفاق‌های مهم تاریخ کشورش حضور دارد.', dir: 'رابرت زمکیس', g: 'w', d: 1 },
	{ t: 'بازگشت به آینده', e: '🚗 ⏰ ⚡ 👴', p: 'نوجوانی با ماشین زمانِ یک دانشمند به جوانی پدر و مادرش سفر می‌کند.', dir: 'رابرت زمکیس', g: 'w', d: 1 },
	{ t: 'جنگ ستارگان', e: '⭐ ⚔️ 🌌 🤖', p: 'جوانی روستایی به شورشیان کهکشان می‌پیوندد تا جلوی امپراتوری بایستد.', dir: 'جورج لوکاس', g: 'w', d: 1 },
	{ t: 'تلقین', e: '💤 🌀 🏙️ 🎲', p: 'گروهی که وارد رویای آدم‌ها می‌شوند، این بار باید فکری را در ذهن کسی بکارند.', dir: 'کریستوفر نولان', g: 'w', d: 2 },
	{ t: 'میان‌ستاره‌ای', e: '🚀 🌽 🕳️ ⏳', p: 'زمین دیگر قابل سکونت نیست و گروهی از فضانوردان دنبال خانه‌ای تازه می‌گردند.', dir: 'کریستوفر نولان', g: 'w', d: 2 },
	{ t: 'شوالیه تاریکی', e: '🦇 🃏 🏙️ 🔥', p: 'قهرمان نقاب‌دار شهر با جنایتکاری روبه‌رو می‌شود که فقط هرج‌ومرج می‌خواهد.', dir: 'کریستوفر نولان', g: 'w', d: 2 },
	{ t: 'گلادیاتور', e: '⚔️ 🏛️ 🦁 👑', p: 'ژنرالی که خانواده‌اش را از دست داده، برده می‌شود و برای انتقام در میدان‌های رم می‌جنگد.', dir: 'ریدلی اسکات', g: 'w', d: 2 },
	{ t: 'سکوت بره‌ها', e: '🐑 🤫 🕵️‍♀️ 🔒', p: 'کارآموز اف‌بی‌آی برای پیدا کردن یک قاتل از یک زندانی خطرناک کمک می‌گیرد.', dir: 'جاناتان دمی', g: 'w', d: 2 },
	{ t: 'روانی', e: '🏨 🚿 🔪 👵', p: 'زنی که با پول دزدی فرار کرده، شب را در متلی دورافتاده می‌گذراند.', dir: 'آلفرد هیچکاک', g: 'w', d: 3 },
	{ t: 'هری پاتر و سنگ جادو', e: '⚡ 🧙 🦉 🏰', p: 'پسری یتیم در یازده‌سالگی می‌فهمد با بقیه فرق دارد و به یک مدرسه شبانه‌روزی عجیب می‌رود.', dir: 'کریس کلمبوس', g: 'w', d: 1 },
	{ t: 'ارباب حلقه‌ها: یاران حلقه', e: '💍 🌋 🧝 🧙', p: 'یک هابیت مأمور می‌شود شیئی خطرناک را به کوهی آتشفشانی برساند و نابود کند.', dir: 'پیتر جکسون', g: 'w', d: 1 },

	{ t: 'شیرشاه', e: '🦁 👑 🌅 🐗', p: 'وارث جوانی که عمویش تاج‌وتخت را از او گرفته، باید برگردد و جایگاهش را پس بگیرد.', dir: 'راجر آلرز و راب مینکاف', g: 'a', d: 1 },
	{ t: 'داستان اسباب‌بازی', e: '🤠 🚀 🧸 👦', p: 'وقتی کسی نگاه نمی‌کند، عروسک‌های اتاق یک پسربچه زنده‌اند؛ و کلانترشان به تازه‌وارد اتاق حسودی می‌کند.', dir: 'جان لستر', g: 'a', d: 1 },
	{ t: 'در جستجوی نمو', e: '🐠 🔍 🌊 🐢', p: 'یک ماهی دلقک نگران، اقیانوس را برای پیدا کردن پسرش زیر پا می‌گذارد.', dir: 'اندرو استنتون', g: 'a', d: 1 },
	{ t: 'وال-ئی', e: '🤖 🌱 🗑️ 🚀', p: 'ربات تنهایی که زباله‌های زمین را جمع می‌کند، عاشق رباتی کاوشگر می‌شود.', dir: 'اندرو استنتون', g: 'a', d: 2 },
	{ t: 'بالا', e: '🎈 🏠 👴 🐦', p: 'پیرمردی خانه‌اش را با هزاران بادکنک به پرواز درمی‌آورد و پسربچه‌ای ناخواسته همسفرش می‌شود.', dir: 'پیت داکتر', g: 'a', d: 1 },
	{ t: 'راتاتویی', e: '🐀 👨‍🍳 🍲 🗼', p: 'موشی که آرزو دارد سرآشپز شود، در یک رستوران پاریسی پنهانی آشپزی می‌کند.', dir: 'برد برد', g: 'a', d: 1 },
	{ t: 'یخ‌زده', e: '❄️ 👸 ⛄ 🏔️', p: 'خواهری برای پیدا کردن خواهرش که سرزمینشان را در زمستانی بی‌پایان فرو برده، راهی کوهستان می‌شود.', dir: 'کریس باک و جنیفر لی', g: 'a', d: 1 },
	{ t: 'شرک', e: '👹 🐴 👸 🐉', p: 'غولی بدعنق برای پس گرفتن مردابش قبول می‌کند یک شاهزاده را از قلعه‌ای نجات دهد.', dir: 'اندرو ادامسون و ویکی جنسن', g: 'a', d: 1 },

	{ t: 'مارمولک', e: '🦎 🔓 🚂 🕌', p: 'یک دزد با لباس روحانی از زندان فرار می‌کند و مردم یک شهر کوچک او را پیش‌نماز خودشان می‌دانند.', dir: 'کمال تبریزی', g: 'ir', d: 1 },
	{ t: 'باشو، غریبه کوچک', e: '👦 🚚 🌾 👩', p: 'پسربچه‌ای جنوبی از جنگ فرار می‌کند و زنی در روستایی شمالی به او پناه می‌دهد.', dir: 'بهرام بیضایی', g: 'ir', d: 2 },
	{ t: 'هامون', e: '🤯 📚 💔 🌊', p: 'مردی روشنفکر که همسرش جدایی می‌خواهد، میان خاطره‌ها و کابوس‌هایش دنبال خودش می‌گردد.', dir: 'داریوش مهرجویی', g: 'ir', d: 3 },
	{ t: 'چهارشنبه‌سوری', e: '🔥 🧹 👰 💔', p: 'دختری جوان در روزهای آخر سال برای نظافت به خانه‌ای می‌رود و وسط دعوای زن و شوهر گیر می‌افتد.', dir: 'اصغر فرهادی', g: 'ir', d: 2 },
	{ t: 'قهرمان', e: '👜 💰 ⛓️ 📱', p: 'مردی که به خاطر بدهی زندانی است، کیفی پر از سکه را پس می‌دهد و ناگهان مشهور می‌شود.', dir: 'اصغر فرهادی', g: 'ir', d: 3 },
	{ t: 'آواز گنجشک‌ها', e: '🐦 🛵 🐠 👨‍👧', p: 'مردی که کارش را در مزرعه پرورش شترمرغ از دست داده، در تهران با موتور مسافرکشی می‌کند.', dir: 'مجید مجیدی', g: 'ir', d: 2 },
	{ t: 'مهمان مامان', e: '👵 🍲 🏠 😰', p: 'زنی باید برای فامیل سرزده سفره آبرومندی بچیند و همسایه‌ها به کمکش می‌آیند.', dir: 'داریوش مهرجویی', g: 'ir', d: 2 },
	{ t: 'تنها در خانه', e: '👦 🏠 🎄 😱', p: 'خانواده‌ای به سفر می‌روند و پسرشان را جا می‌گذارند؛ حالا او باید جلوی دو دزد بایستد.', dir: 'کریس کلمبوس', g: 'w', d: 1 },
	{ t: 'آواتار', e: '💙 🌳 🏹 🚁', p: 'سربازی در بدن یک موجود آبی‌پوست به سیاره‌ای سرسبز می‌رود و دلش پیش مردم آن‌جا می‌ماند.', dir: 'جیمز کامرون', g: 'w', d: 1 },
	{ t: 'ژوکر', e: '🃏 🎭 😂 🚇', p: 'مردی تنها که آرزو دارد کمدین شود، زیر فشار شهری بی‌رحم از هم می‌پاشد.', dir: 'تاد فیلیپس', g: 'w', d: 1 },
	{ t: 'انگل', e: '🏠 🍑 ☔ 👨‍👩‍👧‍👦', p: 'اعضای خانواده‌ای فقیر یکی‌یکی در خانه خانواده‌ای ثروتمند استخدام می‌شوند.', dir: 'بونگ جون هو', g: 'w', d: 3 },
	{ t: 'زندگی زیباست', e: '👨‍👦 🚲 💕 🎁', p: 'پدری در اردوگاه جنگی وانمود می‌کند همه‌چیز بازی است تا پسرش نترسد.', dir: 'روبرتو بنینی', g: 'w', d: 3 },
	{ t: 'لا لا لند', e: '🎹 💃 🌆 💔', p: 'نوازنده جاز و دختری که می‌خواهد بازیگر شود، بین عشق و آرزوهایشان گیر می‌کنند.', dir: 'دیمین شزل', g: 'w', d: 2 },
	{ t: 'راکی', e: '🥊 🏃 🥚 🥩', p: 'بوکسوری گمنام ناگهان فرصت پیدا می‌کند با قهرمان سنگین‌وزن جهان مسابقه بدهد.', dir: 'جان جی. آویلدسن', g: 'w', d: 2 },
	{ t: 'لئون', e: '🔫 👧 🌱 🥛', p: 'آدم‌کشی حرفه‌ای از دختربچه همسایه که خانواده‌اش را از دست داده مراقبت می‌کند.', dir: 'لوک بسون', g: 'w', d: 3 },
	{ t: 'مرد عنکبوتی', e: '🕷️ 🕸️ 🏙️ 📸', p: 'پسری دبیرستانی بعد از یک نیش عجیب، قدرت‌هایی تازه پیدا می‌کند.', dir: 'سم ریمی', g: 'w', d: 1 },
	{ t: 'شهر اشباح', e: '👧 🐷 🛁 🐉', p: 'دختری وارد دنیای ارواح می‌شود و برای نجات پدر و مادرش در یک حمام بزرگ کار می‌کند.', dir: 'هایائو میازاکی', g: 'a', d: 3 },
	{ t: 'همسایه من توتورو', e: '👭 🌳 ☔ 🚌', p: 'دو خواهر در خانه تازه‌شان کنار جنگل با موجودی بزرگ و مهربان دوست می‌شوند.', dir: 'هایائو میازاکی', g: 'a', d: 3 },
	{ t: 'کوکو', e: '💀 🎸 👵 🌼', p: 'پسری عاشق موسیقی سر از سرزمین مردگان درمی‌آورد و راز خانواده‌اش را پیدا می‌کند.', dir: 'لی آنکریچ', g: 'a', d: 2 },
	{ t: 'شگفت‌انگیزان', e: '👨‍👩‍👧‍👦 💪 🔥 🏝️', p: 'پدر و مادری که قدرت‌های ویژه‌شان را پنهان کرده‌اند، دوباره به مأموریت برمی‌گردند؛ این بار با بچه‌ها.', dir: 'برد برد', g: 'a', d: 2 },
	{ t: 'کارخانه هیولاها', e: '👁️ 🚪 👧 😱', p: 'در شهری که برقش از جیغ بچه‌ها می‌آید، یک دختر کوچولو از درِ کمد وارد می‌شود.', dir: 'پیت داکتر', g: 'a', d: 1 },
	{ t: 'پاندای کونگ‌فوکار', e: '🐼 🥋 🍜 🐯', p: 'پسر یک رشته‌فروش که عاشق هنرهای رزمی است، ناگهان جنگجوی برگزیده می‌شود.', dir: 'مارک آزبورن و جان استیونسن', g: 'a', d: 1 },
	{ t: 'عصر یخبندان', e: '🐿️ 🌰 ❄️ 👶', p: 'یک ماموت، یک تنبل و یک ببر با هم راه می‌افتند تا نوزادی را به خانواده‌اش برسانند.', dir: 'کریس وج', g: 'a', d: 1 },
	{ t: 'زوتوپیا', e: '🐰 👮 🦊 🏙️', p: 'پلیس تازه‌کار شهر حیوانات با یک روباه حقه‌باز همراه می‌شود تا گم‌شده‌ها را پیدا کند.', dir: 'بایرون هاوارد و ریچ مور', g: 'a', d: 2 },
	{ t: 'موآنا', e: '👧 🌊 ⛵ 🐔', p: 'دختر رئیس یک جزیره به دل اقیانوس می‌زند تا قلب یک الهه را پس بدهد.', dir: 'ران کلمنتس و جان ماسکر', g: 'a', d: 2 },
	{ t: 'فرار مرغی', e: '🐔 🥚 🥧 ✈️', p: 'پرنده‌های یک مزرعه می‌فهمند قرار است در پای پخته شوند و نقشه پرواز می‌کشند.', dir: 'پیتر لرد و نیک پارک', g: 'a', d: 3 },
];
const byTitle = (t) => FILMS.find((f) => f.t === t);
const GROUPS = {
	all: ['همه فیلم‌ها', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.5" r="1.7"/><circle cx="16.3" cy="13.6" r="1.7"/><circle cx="7.7" cy="13.6" r="1.7"/><path d="M12 21h9"/>'],
	ir: ['سینمای ایران', '<path d="M12 2.5c4 4.2 5 8 5 10.7 0 3-2.2 5.1-5 5.1s-5-2.1-5-5.1c0-2.7 1-6.5 5-10.7zM12 9v12.5M12 13l2.4-2.2M12 15.5l-2.4-2.2"/>'],
	w: ['سینمای جهان', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>'],
	a: ['انیمیشن', '<path d="m4 20 1-4.2L15.8 5a2.3 2.3 0 0 1 3.2 3.2L8.2 19zM14 6.8l3.2 3.2M6 4v4M4 6h4M19 15v4M17 17h4"/>'],
};
const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
	bulb: ico('<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.9 1-1 1.8h-5c-.1-.8-.4-1.3-1-1.8z"/>'),
	lock: ico('<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
	clock: ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/>'),
	flame: ico('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.6 3.9-8.3.5 2 1.6 3.2 2.6 3.7 0-3 1.3-5.5 3.2-7.2.3 3.4 3.3 5.6 3.3 10.3 0 4.6-2.7 7.7-6.5 7.7z"/>'),
	ok: ico('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
	no: ico('<path d="M7 7l10 10M17 7 7 17"/>'),
};
const strip = (e) => `<div class="cq__strip" dir="ltr">${e.split(' ').map((x, i) => `<span class="cq__frame" style="--i:${i}">${esc(x)}</span>`).join('')}</div>`;
const multOf = (streak) => 1 + Math.min(Math.max(0, streak - 1), 10) * 0.1;

const readSeen = () => {
	try {
		const a = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
		return Array.isArray(a) ? a : [];
	} catch (e) {
		return [];
	}
};
const markSeen = (t) => {
	try {
		localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen().filter((x) => x !== t), t].slice(-48)));
	} catch (e) {
		/* private mode — only costs variety */
	}
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	let s = null;
	let timer = 0;
	let last = 0;

	const root = document.createElement('div');
	root.className = 'cq';
	stage.appendChild(root);
	const $ = (sel) => root.querySelector(sel);

	/* ---------- one ticker: question clock + the wait after an answer (both stop with the shell) ---------- */
	const stopClock = () => {
		clearInterval(timer);
		timer = 0;
	};
	const startClock = () => {
		stopClock();
		if (!s || s.over || !s.q) return;
		last = performance.now();
		timer = setInterval(tick, 100);
	};
	const tick = () => {
		const now = performance.now();
		const dt = Math.min(0.5, (now - last) / 1000);
		last = now;
		if (!s || !s.q || !api.running) return;
		const q = s.q;
		if (q.done) {
			q.wait -= dt;
			if (q.wait <= 0) next();
			return;
		}
		const before = Math.ceil(q.left);
		q.left = Math.max(0, q.left - dt);
		const sec = Math.ceil(q.left);
		if (sec !== before && sec > 0 && sec <= 5) api.sfx([['triangle', 760, 700, 0.05, 0.12, 0]]);
		paintClock();
		if (q.left <= 0) answer(-1);
	};

	/* ---------- run ---------- */
	const newRun = (group) => {
		const seen = readSeen();
		const pool = FILMS.filter((f) => group === 'all' || f.g === group);
		// a few of every level, the rest = not shown lately first, then the longest ago
		const fresh = (list) => shuffle(list).sort((a, b) => seen.indexOf(a.t) - seen.indexOf(b.t));
		const picked = [];
		[4, 3, 2].forEach((want, i) => picked.push(...fresh(pool.filter((f) => f.d === i + 1)).slice(0, want)));
		const rest = fresh(pool.filter((f) => !picked.includes(f)));
		while (picked.length < Q_PER_RUN && rest.length) picked.push(rest.shift());
		const qs = shuffle(picked).sort((a, b) => a.d - b.d).slice(0, Q_PER_RUN);
		return { group, qs, i: -1, res: [], score: 0, lives: LIVES, streak: 0, best: 0, right: 0, noClue: 0, iran: 0, late: 0, fast: null, missed: [], over: false, q: null };
	};

	const options = (film) => {
		const asked = s.qs.slice(0, s.i); // already answered titles would be giveaways
		const wrong = [];
		const add = (list, n) => {
			for (const f of list) if (wrong.length < n && f !== film && !wrong.includes(f)) wrong.push(f);
		};
		const same = shuffle(FILMS.filter((f) => f.g === film.g && !asked.includes(f)));
		if (film.d > 1) {
			// harder films: up to two look-alikes that share a picture with the answer
			const pics = film.e.split(' ');
			add(same.filter((f) => f.e.split(' ').some((x) => pics.includes(x))), film.d - 1);
		}
		add(same, 3);
		add(shuffle(FILMS), 3);
		return shuffle([film, ...wrong]);
	};

	const next = () => {
		if (s.i + 1 >= s.qs.length || s.lives <= 0) return finish();
		s.i++;
		const film = s.qs[s.i];
		const focused = s.q && s.q.kb;
		s.q = { film, clues: 0, left: TIME, opts: options(film), done: false, pick: -1, wait: 0, pts: 0 };
		markSeen(film.t);
		render();
		if (focused) $('[data-opt]').focus({ preventScroll: true });
		startClock();
	};

	const clue = () => {
		if (!s || s.over || !s.q || s.q.done || s.q.clues >= 2 || !api.running) return;
		const kb = root.contains(document.activeElement);
		s.q.clues++;
		api.sfx('flip');
		paintClues();
		paintClock();
		if (kb) ($('[data-clue]:not(:disabled)') || $('[data-opt]')).focus({ preventScroll: true });
	};

	const stake = () => Math.round(((BASE[s.q.clues] + Math.round(s.q.left * 2.5)) * multOf(s.streak + 1)) / 5) * 5;

	const answer = (idx) => {
		const q = s && s.q;
		if (!q || q.done || s.over || !api.running || idx >= q.opts.length) return;
		const ok = idx >= 0 && q.opts[idx] === q.film;
		q.kb = root.contains(document.activeElement);
		q.done = true;
		q.pick = idx;
		q.wait = ok ? WAIT_OK : WAIT_NO;
		s.res[s.i] = ok ? 1 : 0;
		if (ok) {
			q.pts = stake();
			s.streak++;
			s.best = Math.max(s.best, s.streak);
			s.right++;
			s.score += q.pts;
			const took = TIME - q.left;
			if (!q.clues && (!s.fast || took < s.fast.s)) s.fast = { t: q.film.t, s: took };
			api.setScore(s.score);
			api.sfx('coin');
			api.unlock('first');
			if (q.clues === 0 && ++s.noClue >= 5) api.unlock('emoji5');
			if (q.film.g === 'ir' && ++s.iran >= 5) api.unlock('iran5');
			if (s.streak >= 8) api.unlock('streak8');
			if (s.score >= 2000) api.unlock('s2k');
			if (s.right === Q_PER_RUN && s.lives === LIVES) api.unlock('perfect');
		} else {
			s.streak = 0;
			s.lives--;
			if (idx < 0) s.late++;
			s.missed.push(q.film.t);
			api.hud({ lives: s.lives });
			api.sfx('wrong');
			if (navigator.vibrate && api.touch) navigator.vibrate(30);
		}
		paintAnswer(true);
		if (api.save) api.save();
	};

	const summary = () => {
		const out = [];
		if (s.right === s.qs.length) out.push(`هر ${fa(s.qs.length)} فیلم را درست گفتی؛ آفرین!`);
		else out.push(`${s.lives > 0 ? 'سانس کامل شد' : 'جان‌هایت تمام شد'}: ${fa(s.right)} جواب درست از ${fa(s.i + 1)} سؤال.`);
		if (s.fast) out.push(`بهترین لحظه: «${s.fast.t}» بدون سرنخ در ${fa(Math.max(1, s.fast.s))} ثانیه.`);
		else if (s.best > 1) out.push(`بهترین لحظه: ${fa(s.best)} جواب درست پشت‌سرهم.`);
		if (s.late > 1) out.push('دفعه بعد پیش از تمام شدن وقت سرنخ بگیر؛ حدس زدن بهتر از جواب ندادن است.');
		else if (s.lives <= 0) out.push('دفعه بعد هر جا شک داشتی سرنخ داستان را باز کن؛ از دست دادن جان گران‌تر است.');
		else if (s.noClue < s.right) out.push('برای رکورد بالاتر، سرنخ کمتری بگیر.');
		else out.push('برای رکورد بالاتر سریع‌تر جواب بده؛ هر ثانیه امتیاز دارد.');
		return out.join(' ');
	};

	const finish = () => {
		stopClock();
		s.over = true;
		api.over({ score: s.score, meta: { level: s.i + 1, summary: summary() } });
	};

	/* ---------- screens ---------- */
	const startScreen = () => {
		stopClock();
		root.classList.remove('is-paused');
		root.innerHTML = `
			<div class="cq__intro">
				<div class="cq__demo" aria-hidden="true">${strip('🦁 👑 🌅')}<b>${I.ok} شیرشاه</b></div>
				<div class="cq__hello">
					<h2 class="cq__title">امشب چه فیلمی؟</h2>
					<p class="cq__lead">از روی تصویرها فیلم را حدس بزن. هرچه سریع‌تر و با سرنخ کمتر، امتیاز بیشتر.</p>
				</div>
				<div class="cq__groups" role="group" aria-label="یک دسته را انتخاب کن تا بازی شروع شود">
					${Object.entries(GROUPS)
						.map(([k, [label, d]]) => `<button type="button" class="cq__group" data-group="${k}">${ico(d)}<span><b>${label}</b><small>${fa(FILMS.filter((f) => k === 'all' || f.g === k).length)} فیلم</small></span></button>`)
						.join('')}
				</div>
			</div>`;
	};

	const render = () => {
		const q = s.q;
		root.innerHTML = `
			<div class="cq__q">
				<div class="cq__top">
					<span class="cq__count">سؤال ${fa(s.i + 1)} از ${fa(s.qs.length)}</span>
					<span class="cq__reel" aria-hidden="true">${s.qs.map(() => '<i></i>').join('')}</span>
					<span class="cq__streak" data-streak></span>
				</div>
				<div class="cq__scr" data-scr>
					<div class="cq__meter"><span class="cq__sec">${I.clock}<b data-sec></b></span><span class="cq__time" aria-hidden="true"><i data-time></i></span><span class="cq__stake"><b data-stake></b> امتیاز</span></div>
					${strip(q.film.e)}
					<div class="cq__clues" data-clues role="status"></div>
				</div>
				<div class="cq__opts" role="group" aria-label="این کدام فیلم است؟">
					${q.opts.map((o, i) => `<button type="button" class="cq__opt" data-opt="${i}"><span class="cq__key" aria-hidden="true">${fa(i + 1)}</span><span>${esc(o.t)}</span></button>`).join('')}
				</div>
			</div>`;
		paintClues();
		paintClock();
		paintTop();
		if (q.done) paintAnswer(false);
	};

	const paintTop = () => {
		root.querySelectorAll('.cq__reel i').forEach((el, i) => {
			el.className = s.res[i] === 1 ? 'is-ok' : s.res[i] === 0 ? 'is-no' : i === s.i ? 'is-on' : '';
		});
		$('[data-streak]').innerHTML = s.streak > 1 ? `${I.flame}<b>${fa(s.streak)} پشت‌سرهم</b><small>ضریب ${faDec(multOf(s.streak + 1))}</small>` : '';
	};

	const paintClock = () => {
		const q = s.q;
		$('[data-time]').style.transform = `scaleX(${(q.left / TIME).toFixed(4)})`;
		const put = (sel, v) => {
			const el = $(sel);
			if (el.textContent !== v) el.textContent = v;
		};
		put('[data-sec]', fa(Math.ceil(q.left)));
		put('[data-stake]', fa(stake()));
		$('[data-scr]').classList.toggle('is-late', q.left <= 5 && !q.done);
	};

	const paintClues = () => {
		const q = s.q;
		const row = (n, name, text) =>
			q.clues > n
				? `<p class="cq__clue${q.clues === n + 1 ? ' is-new' : ''}"><b>${name}:</b> ${esc(text)}</p>`
				: `<button type="button" class="cq__hint" data-clue ${q.clues === n ? '' : 'disabled'}>${q.clues === n ? I.bulb : I.lock}<span>سرنخ ${name}</span><small>پایه ${fa(BASE[n + 1])} امتیاز</small></button>`;
		$('[data-clues]').innerHTML = row(0, 'داستان', q.film.p) + row(1, 'کارگردان', q.film.dir);
	};

	const paintAnswer = (fx) => {
		const q = s.q;
		const ok = q.pick >= 0 && q.opts[q.pick] === q.film;
		const btns = root.querySelectorAll('[data-opt]');
		btns.forEach((b, i) => {
			const mine = q.opts[i] === q.film ? 'is-right' : i === q.pick ? 'is-wrong' : 'is-dim';
			b.classList.add(mine);
			b.disabled = true;
			if (mine !== 'is-dim') b.querySelector('.cq__key').innerHTML = mine === 'is-right' ? I.ok : I.no;
		});
		const scr = $('[data-scr]');
		scr.classList.remove('is-late');
		scr.classList.add(ok ? 'is-ok' : 'is-no');
		$('[data-clues]').innerHTML = `<div class="cq__verdict"><strong>${ok ? `درست! <span>${fa(q.pts)} امتیاز</span>` : q.pick < 0 ? 'وقت تمام شد' : 'این نبود'}</strong><p>«${esc(q.film.t)}»<small>کارگردان: ${esc(q.film.dir)}</small></p></div>`;
		paintTop();
		if (!fx || !ok || api.reducedMotion || !root.animate) return;
		// a few sparks from the chosen button; each removes itself
		const box = root.getBoundingClientRect();
		const r = btns[q.pick].getBoundingClientRect();
		for (let i = 0; i < 14; i++) {
			const p = document.createElement('i');
			p.className = 'cq__spark';
			p.style.left = `${r.left - box.left + r.width * (0.15 + Math.random() * 0.7)}px`;
			p.style.top = `${r.top - box.top + r.height / 2}px`;
			root.appendChild(p);
			const x = (Math.random() - 0.5) * 160;
			const y = -40 - Math.random() * 90;
			p.animate(
				[
					{ transform: 'translate(0,0) scale(1)', opacity: 1 },
					{ transform: `translate(${x}px,${y}px) scale(0.9)`, opacity: 1, offset: 0.55 },
					{ transform: `translate(${x * 1.2}px,${y + 60}px) scale(0.3)`, opacity: 0 },
				],
				{ duration: 650 + Math.random() * 350, easing: 'cubic-bezier(.2,.7,.4,1)' }
			).onfinish = () => p.remove();
		}
	};

	const begin = (group) => {
		api.sfx('click');
		s = newRun(group);
		api.setScore(0);
		api.hud({ lives: LIVES });
		next();
	};

	/* ---------- input ---------- */
	L.on(root, 'click', (e) => {
		if (!api.running) return;
		const g = e.target.closest('[data-group]');
		if (g) return begin(g.dataset.group);
		const o = e.target.closest('[data-opt]');
		if (o) return answer(Number(o.dataset.opt));
		if (e.target.closest('[data-clue]')) clue();
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable], dialog')) return;
		// physical keys: the same on Persian, Arabic and Latin layouts
		const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code || '');
		const n = m ? Number(m[1]) - 1 : -1;
		if (!s || s.over) {
			const b = n >= 0 && root.querySelectorAll('[data-group]')[n];
			if (b) {
				e.preventDefault();
				begin(b.dataset.group);
			}
			return;
		}
		if (n >= 0) {
			e.preventDefault();
			answer(n);
		} else if (e.code === 'KeyH') {
			e.preventDefault();
			clue();
		}
	});

	startScreen();

	const inst = {
		get _s() {
			return s;
		},
		start() {
			s = null;
			api.hud({ lives: LIVES });
			api.setScore(0);
			startScreen();
		},
		pause() {
			stopClock();
			// hide the question behind the pause screen: no free thinking time
			root.classList.toggle('is-paused', !!(s && !s.over && s.q && !s.q.done));
		},
		resume() {
			root.classList.remove('is-paused');
			startClock();
		},
		serialize() {
			if (!s || s.over || !s.q) return null;
			const { film, opts, ...q } = s.q;
			return { ...s, qs: s.qs.map((f) => f.t), q: { ...q, opts: opts.map((f) => f.t) } };
		},
		restore(d) {
			const qs = d.qs.map(byTitle);
			const opts = d.q.opts.map(byTitle);
			if (qs.includes(undefined) || opts.includes(undefined) || !qs[d.i]) throw new Error('film list changed');
			s = { ...d, qs, q: { ...d.q, opts, film: qs[d.i] } };
			api.hud({ lives: s.lives });
			render();
			startClock();
		},
		destroy() {
			stopClock();
			L.off();
			root.remove();
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
			if (current === inst) current = null;
		},
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
