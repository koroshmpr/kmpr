/**
 * «ایران‌گرد» — a race around Iran on a real map: province capitals, souvenirs, landmarks and «which province is
 * this?». Every right answer lights its province and continues the travel line.
 * 60 s clock. Right = bonus seconds (2, shrinking every 10 answers) + 100 + 20 × streak (max 10); wrong = −3 s.
 * All waiting is counted inside the rAF loop (no setTimeout), so pause / restart / destroy are always clean.
 */
import { CATALOG } from '../catalog.js';
import { fa, faDec, esc, listeners, shuffle, pick } from '../lib/util.js';

export const achievements = CATALOG['iran-quiz'].achievements;

/* Provinces: name | capital. Index = position in SHAPES and the number used in CITIES. */
const PROVINCES = 'آذربایجان شرقی|تبریز،آذربایجان غربی|ارومیه،اردبیل|اردبیل،اصفهان|اصفهان،البرز|کرج،ایلام|ایلام،بوشهر|بوشهر،تهران|تهران،چهارمحال و بختیاری|شهرکرد،خراسان جنوبی|بیرجند،خراسان رضوی|مشهد،خراسان شمالی|بجنورد،خوزستان|اهواز،زنجان|زنجان،سمنان|سمنان،سیستان و بلوچستان|زاهدان،فارس|شیراز،قزوین|قزوین،قم|قم،کردستان|سنندج،کرمان|کرمان،کرمانشاه|کرمانشاه،کهگیلویه و بویراحمد|یاسوج،گلستان|گرگان،گیلان|رشت،لرستان|خرم‌آباد،مازندران|ساری،مرکزی|اراک،هرمزگان|بندرعباس،همدان|همدان،یزد|یزد'
	.split('،')
	.map((x) => x.split('|'));

/* Simplified from Natural Earth (public domain); shared borders use the same points, so there are no gaps.
 * Units: x = (lon − 44) × 20.62, y = (39.85 − lat) × 24.42. */
const SHAPES = [
	'M62 16l2 4-9 4-2 5 9-1 5-7 6-2 0 11 1 2-6 2-1 5 10 0 5 10-1 7 5 2 3 6 3 0-18 2-8 7 0 3-7 0-1-6-4-2-7 5-19-11-3-20-3-3 6-8 0-6 3-4 13 3 5-1 3 1 7-7z',
	'M31 21l-3 4 0 6-6 8 3 3 3 20 19 11 7-5 4 2 1 6 7 0 3 6-4 4-7-3-16 0-11 11-4 0-1-10-4 0-2-3 1-4-4-2 1-6-2-2 1-5-5-3 0-7-8-4 5-11-3-1 0-11-3-3 1-5-4-5 8-1 1-7 3-2 6 3 6 11 3 0z',
	'M95 36l3 2-5 6-1 4 8 13 1 4-5-1-1 2-3-2-3 0-3-6-5-2 1-7-5-10-10 0 1-5 6-2-1-2 0-11-6 2-5 7-9 1 2-5 9-4-2-4 8-7 12-5 7 8-4 2 4 7-5 1-2 2 7 7 2-1z',
	'M124 155l18-8 3-7 1-7 15-3 23 5 51 0-1 18-7 6-4 9-24 9-8-2-8 4 0 23-9 2-4-1-2-4-7 4-3 0 4 5-2 13-2 1-6-5-1-5-2-12 1-2 0-7-7-7-2-8-9 3-10-2-4 2 0-3-5-2-1-2 5-7 4-1z',
	'M130 102l-1-3 6-4 2-5-5-3 8-1 12 5 0 3-5 1-1 4-6 5-2 1-1-3-1 2z',
	'M36 152l2-9 4-1 17 6 7-1-1-4 5-1 0 4-9 4-3 4 15 11 7 12-3 9-3 3-5-9-5 0-15-11-6-1 1-2-2-1 3-2-1-2-3-6-3 0 2-1-1-2-3 1z',
	'M179 306l-2-2 2-1-5-5-9-5-7 1-5-3-7-15 0-5-6-4 1-2 1 1 1-2-2-2-4-1 0-7-10-12-2-7 8 0 3 2 3 7 9 1 3 7 5 4 14 30 8 13 7 5z',
	'M140 113l2-5-2-4 6-5 1-4 5-1 0-3 8 3 6 6 3-1 4-4 13 3 1 8-8 4-10-2-7-3-1 6 4 4-2 6-12-6z',
	'M151 212l-8 2-7-7-7-3 2-4-13-21 4-2 10 2 9-3 2 8 7 7 0 7-1 2z',
	'M234 153l1-18 9-2 8-12 22-7 8 5 0 3-11 10-3 12 2 8 10 0 4 15 8 6 5-9 6-4 3-5-5-4 1-12 6 1 12-4 6 5 14 0 0 11 9 3-7 11 5 20 0 18 6 1-2 11 0 15-3 0-5-6-7-4-16 5-11-15-24-10-25-11-10-10-6-14z',
	'M283 48l9 3 1 2 3 1 9-1 11 4 3 8 11 4 7 9 17 0 1 13-2 4 2 2 1 8-3 7-1 11-3 4-5 3 4 5-5 0-3 6-14 0-6-5-12 4-6-1-1 12 5 4-3 5-6 4-5 9-8-6-4-15-10 0-2-8 3-12 11-10 0-3-8-5-22 7 6-7 7-3 5-8 0-2-7-6-1-8 2-6-3-3 0-2 6-6 17 8 8-1 1-5-4-4 4-9-4-5-10-1 1-3z',
	'M283 48l-3 2-1 3 10 1 4 5-4 9 4 4-1 5-8 1-17-8-6 6 0 2-6 0-3-2-3-4 0-5 2-1-6-5 9-7-3-3 0-8 3 0 0-2 2-2 13 2 3-3 3 8z',
	'M74 189l3-3 3-9 5-10 9-1 14 6 4 0 1 2 5 2 0 3 13 21-2 4-7 6 1 9 3 0 6 5 1 11-8 0-11 5-1-3-5 0 0-3-2 1-5-4 6 1 0-4-4 0 1 2-4 2 1 8-9 1-1-6-8-6 0-13-7 0 0-10 3-9z',
	'M101 65l5 4 2 5-5 4 3 5 3 2 2 6-6 3-1 3-3-1-6 2 4 5-2 2-10-3-7-6 2-6-2-6-11-2-3-6 0-3 8-7 18-2 3 2 1-2z',
	'M209 82l7 0 11-7 10 0 3-8 5-6 6 5-2 1 0 5 3 4 3 2 6 0 3 3-2 6 1 8 7 6 0 2-5 8-7 3-6 7-8 12-9 2-51 0-23-5 2-9 2-6-4-4 1-6 7 3 10 2 8-4-1-8 11-3 5-5 1-5z',
	'M314 352l-3-8-5-4 0-2 2-17-2-4-1-9 2-21 3-5-3-4 10-6-1-7 2-9-3-8 5-22 16-5 7 4 5 6 3 0 0-15 2-11 12 2 2 12-20 25 10 12 5 12 7 8 10 3 4 5 4-1 1 19-2 5 11 2 1 2-1 1 0 5-2 6-8-1-7 2-3 2 0 3-3 0-6 4-2 10-2 1-1 12-4 5-16-5-2-4-3 1 2 3-5-3-1 2-6 0-9-4z',
	'M183 202l5 2 6 6 5 12 7 12 2 7 7 5 3 8 7 1 4 11 1 6 7 8-2 8 3 6-7 2-2 4-3 2-19 1-1 5-3 2-9 0-7-3-2-3-7-5-8-13-14-30-5-4-3-7-9-1-3-7 7-1 5-3-1-9 8 4 3-1 0-5 2-1 2-13-4-5 3 0 7-4 2 4 4 1z',
	'M108 74l5 5 7 1 10-2 10 8-8 1 5 3-2 5-6 4 1 3-18 6-6-2-4-3-3 0-4-5 6-2 3 1 1-3 6-3-2-6-3-2-3-5z',
	'M161 130l-15 3-1 7-12-3-4-6-4-2 3-6 10-3 2-7 11 2 12 6z',
	'M31 94l11-11 16 0 7 3 4-4 11 2 2 6-2 6 7 6-4-2 2 3-3 1-2-2-2 2 8 12-2 4-1-2-4 2-8-6 0 2-4 1-6 7-6 1 0-3-11-11-4-7 2-2 4-1 2-3-12 1z',
	'M229 266l-4-11-7-1-3-8 4-2 0-11-5-9 4-7 23-4 1-11 18-12 25 11 24 10 11 15-5 22 3 8-2 9 1 7-10 6 3 4-3 5-2 21 1 9 2 4-2 17-2-2-4 1-1-4-9 0 3-14-4-4-4 3-9-5-2-17-6-7 0-6-4-2-6 6-4-1-5-5-1-15-8 5-5-4z',
	'M44 111l11 11 0 3 6-1 6-7 4-1 0-2 8 6-5 6 5 4 3-2 0 4-5 1-1 1-2 1 0 3-4 1 0 3-5 1 1 4-7 1-17-6-4 1-2 9-8-8 4-5 0-3-3-4 2-4 4 1-1-6 4-2 1-5 5 0z',
	'M151 212l1 5 6 5 0 5-3 1-8-4 1 9-5 3-7 1-3-2-1-11-6-5-3 0-1-9 7-6 7 3 7 7z',
	'M251 43l0 8 3 3-9 7-5 6-3 8-10 0-11 7-7 0-9-8 7-1-3-12 6 1 10-3 2-2 2-6 12-8z',
	'M95 36l6-1 1 13 4 6 6 4 16 2 2 6 6 4-6 8-10 2-7-1-5-5-2-5-5-4-1-4-8-13 1-4 5-6z',
	'M124 155l-3 9-4 1-5 7-4 0-14-6-9 1-5 10-7-12-15-11 3-4 9-4 0-4 0-3 4-1 0-3 2-1 11 7 10 0 5 2-1 6 2 1 4 1 6-5 2 2 0 3 3 2 2-2z',
	'M136 70l10 6 17 4 43-9-8 2 2 1 9 8-6 3-1 5-5 5-11 3-13-3-4 4-3 1-6-6-8-3-12-5-10-8z',
	'M145 140l-3 7-18 8-4-4-2 2-3-2 0-3-2-2-6 5-4-1-2-1 1-6 3-3-4-12 4 0 1-7 6 0 1 3 2 0-2-5-5-2 3-2-1-4 3 0-1-3 18-6 6 2 1-2 1 3 2-1 2 4-2 5-2 7-10 3-3 6 4 2 4 6z',
	'M314 352l-4 1-4-4-9-1-5 1-4-3-4 1 0-2-10-2-3-7 1-2-2-6-1-11-2-2 0-1-2 0-1-4-14 0-4 3-5 1-3 5-6 0-10 7-8-3-1-2-13 0-5-7-9-3-7-5 6-2 2 3 7 3 9 0 3-2 1-5 19-1 3-2 2-4 7-2-3-6 2-8-7-8-1-6 6 1 5 4 8-5 1 15 5 5 4 1 6-6 4 2 0 6 6 7 2 17 9 5 4-3 4 4-3 14 9 0 1 4 4-1 2 2 0 2 5 4zM252 314l1 1-7 6-1-1-12 5 0-3 10-3-1-4 3 1z',
	'M112 108l1 3-3 0 1 4-3 2 5 2 2 5-2 0-1-3-6 0-1 7-4 0 4 12-3 3-5-2-10 0-11-7 1-1 5-1 0-4-3 2-5-4 5-6 4-2 1 2 2-4-8-12 2-2 2 2 3-1-2-3 4 2 10 3 2-2 3 0 4 3z',
	'M260 190l-18 12-1 11-23 4-4 7 5 9 0 11-4 2-7-5-2-7-7-12-5-12-6-6-5-2 0-23 8-4 8 2 24-9 4-9 7-6 10 13 6 14z',
];

/* city | province index | lon | lat */
const CITIES = Object.fromEntries(
	'تبریز|0|46.29|38.07،اسکو|0|46.12|37.92،کلیبر|0|47.04|38.86،ارومیه|1|45.07|37.55،تکاب|1|47.11|36.4،چالدران|1|44.38|39.06،اردبیل|2|48.3|38.25،اصفهان|3|51.67|32.65،کاشان|3|51.44|33.98،کرج|4|50.97|35.83،ایلام|5|46.42|33.64،بوشهر|6|50.9|28.95،تهران|7|51.39|35.69،شهرکرد|8|50.86|32.33،بیرجند|9|59.22|32.87،مشهد|10|59.6|36.3،نیشابور|10|58.8|36.21،بجنورد|11|57.33|37.47،اهواز|12|48.68|31.32،شوش|12|48.25|32.19،شوشتر|12|48.85|32.05،زنجان|13|48.49|36.68،سمنان|14|53.39|35.58،شاهرود|14|54.97|36.42،دامغان|14|54.34|36.17،زاهدان|15|60.86|29.5،زابل|15|61.5|31.03،چابهار|15|60.64|25.4،شیراز|16|52.53|29.6،قزوین|17|50|36.27،قم|18|50.88|34.64،سنندج|19|47|35.31،مریوان|19|46.3|35.52،کرمان|20|57.08|30.28،بم|20|58.36|29.1،رفسنجان|20|55.99|30.41،کرمانشاه|21|47.06|34.31،کنگاور|21|47.96|34.5،یاسوج|22|51.59|30.67،گرگان|23|54.43|36.84،رشت|24|49.58|37.28،فومن|24|49.31|37.22،بندر انزلی|24|49.46|37.42،لاهیجان|24|50|37.2،خرم‌آباد|25|48.35|33.49،ساری|26|53.06|36.56،اراک|27|49.69|34.09،ساوه|27|50.36|35.02،بندرعباس|28|56.28|27.25،قشم|28|56.2|26.93،همدان|29|48.51|34.8،یزد|30|54.37|31.9،اردکان|30|54.02|32.31'
		.split('،')
		.map((x) => {
			const [n, p, lon, lat] = x.split('|');
			return [n, { p: +p, x: (lon - 44) * 20.62, y: (39.85 - lat) * 24.42 }];
		})
);

/* thing | city | other cities also known for it (never offered as an option). Options are always taken from
 * other provinces, so neighbours in the same province need no entry. Ambiguous things are left out. */
const SOUVENIRS = 'گز|اصفهان|شهرکرد،سوهان|قم|اصفهان،کلوچه|لاهیجان|ساری،قطاب|یزد|،نان برنجی|کرمانشاه|،کاک|کرمانشاه|یزد،کلمپه|کرمان|،زعفران|مشهد|بیرجند،زرشک|بیرجند|مشهد،قرابیه|تبریز|ارومیه،نقل بیدمشک|ارومیه|تبریز،حلوا سیاه|اردبیل|،ارده|اردکان|،مسقطی|شیراز|،پشمک|یزد|تبریز،چاقو|زنجان|،ماهی دودی|بندر انزلی|بندرعباس،خرمای مضافتی|بم|،پسته|رفسنجان|دامغان،گلاب|کاشان|،چای|لاهیجان|،انار|ساوه|،سفال لالجین|همدان|،پته‌دوزی|کرمان|،ترمه|یزد|کرمان،میناکاری|اصفهان|،سوزن‌دوزی بلوچ|زاهدان|،نازک‌کاری چوب|سنندج|،قالی ترکمن|گرگان|بجنورد'.split('،').map((x) => x.split('|'));
/* landmark | city | also | ~ = near the city, not inside it */
const LANDMARKS = 'تخت جمشید|شیراز||~،میدان نقش جهان|اصفهان،برج آزادی|تهران،حافظیه|شیراز،آرامگاه فردوسی|مشهد||~،بیستون|کرمانشاه||~،سی‌وسه‌پل|اصفهان،ائل‌گلی|تبریز،باغ ارم|شیراز،قلعه رودخان|فومن||~،زیگورات چغازنبیل|شوش||~،کاخ گلستان|تهران،بازار وکیل|شیراز|کرمان،روستای کندوان|اسکو||~،گنبد سلطانیه|زنجان||~،آرامگاه بوعلی‌سینا|همدان،غار علیصدر|همدان||~،گنجنامه|همدان||~،آرامگاه خیام|نیشابور،باغ شاهزاده ماهان|کرمان||~،باغ فین|کاشان،خانه بروجردی‌ها|کاشان،میدان امیرچخماق|یزد،باغ دولت‌آباد|یزد،قلعه فلک‌الافلاک|خرم‌آباد،سازه‌های آبی تاریخی|شوشتر،پل سفید|اهواز،پل خواجو|اصفهان،طاق‌بستان|کرمانشاه،بقعه شیخ صفی|اردبیل،قلعه الموت|قزوین||~،کلیسای وانک|اصفهان،شهر سوخته|زابل||~،دریاچه زریبار|مریوان||~،تخت سلیمان|تکاب||~،برج میلاد|تهران،باغ اکبریه|بیرجند،قلعه بابک|کلیبر||~،معبد آناهیتا|کنگاور،حمام چهارفصل|اراک،چشمه باداب سورت|ساری||~،جنگل ابر|شاهرود||~،قلعه والی|ایلام،کوه‌های مریخی|چابهار||~،جنگل حرا|قشم|بندرعباس|~،دره ستارگان|قشم||~،قره‌کلیسا|چالدران||~،قلعه چالشتر|شهرکرد||~،عمارت ملک|بوشهر||~،معبد هندوها|بندرعباس،کاخ مروارید|کرج،آینه‌خانه مفخم|بجنورد،مسجد تاریخانه|دامغان،عمارت خسروآباد|سنندج'
	.split('،')
	.map((x) => x.split('|'));
/* Only provinces whose capital has another name: «مرکز استان یزد؟ یزد» is not a question. */
const CAPITALS = PROVINCES.filter(([p, c]) => p !== c);

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const KINDS = {
	cap: { rows: CAPITALS, tag: 'مرکز استان', icon: svg('M4 21h16M6 21V10M10 21V10M14 21V10M18 21V10M3 10h18L12 4z'), q: (r) => `مرکز استان «${r[0]}» کجاست؟`, fact: (r) => `مرکز استان ${r[0]}، ${r[1]} است` },
	sov: { rows: SOUVENIRS, tag: 'سوغات', icon: svg('M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C7 7 7 3 9.5 3S12 7 12 7s0-4 2.5-4S17 7 12 7'), q: (r) => `«${r[0]}» سوغات کدام شهر است؟`, fact: (r) => `«${r[0]}» سوغات ${r[1]} است` },
	land: { rows: LANDMARKS, tag: 'جاذبه', icon: svg('M4 21h16M6 21V11a6 6 0 0 1 12 0v10M10 21v-6a2 2 0 0 1 4 0v6M12 5V2'), q: (r) => `«${r[0]}» ${r[3] ? 'نزدیک' : 'در'} کدام شهر است؟`, fact: (r) => `«${r[0]}» ${r[3] ? 'نزدیک' : 'در'} ${r[1]} است` },
	map: { rows: PROVINCES, tag: 'روی نقشه', icon: svg('M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20'), q: () => 'استان روشن روی نقشه کدام است؟', fact: (r) => `آن استان، ${r[0]} بود` },
};
const START = 60;
const MAX_SCORE = 60000; // cap in inc/games.php
const BONUS = [2, 1.5, 1, 0.5]; // seconds per right answer, by stage (10 answers each)
const NEAR = [99, 14, 8, 5]; // options come from the N nearest places, by stage

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `
	<div class="iq" data-iq>
		<div class="iq__top">
			<span class="iq__time" data-iq-time role="timer" aria-label="ثانیه باقی‌مانده"></span>
			<div class="iq__bar"><i data-iq-bar></i></div>
			<span class="iq__combo" data-iq-combo></span>
		</div>
		<div class="iq__map">
			<svg viewBox="-6 -8 412 378" role="img" aria-label="نقشه استان‌های ایران">
				<text class="iq__sea" x="166" y="54">دریای خزر</text>
				<text class="iq__sea" x="124" y="300">خلیج فارس</text>
				<g data-iq-prov>${SHAPES.map((d) => `<path d="${d}"/>`).join('')}</g>
				<polyline class="iq__trip" data-iq-trip/>
				<circle class="iq__ring" data-iq-ring r="7"/>
				<circle class="iq__dot" data-iq-dot r="4.5"/>
				<text class="iq__city" data-iq-city></text>
			</svg>
			<span class="iq__seen"><b data-iq-seen></b> از ${fa(31)} استان</span>
			<span class="iq__float" data-iq-float aria-hidden="true"></span>
		</div>
		<div class="iq__panel">
			<p class="iq__tag" data-iq-tag></p>
			<p class="iq__q" data-iq-q aria-live="polite"></p>
			<div class="iq__opts" data-iq-opts role="group" aria-label="گزینه‌ها">${[1, 2, 3, 4].map((i) => `<button type="button" class="iq__opt"><kbd>${fa(i)}</kbd><span></span></button>`).join('')}</div>
			<div class="iq__hist" data-iq-hist aria-hidden="true"></div>
		</div>
	</div>`;
	const el = {};
	stage.querySelectorAll('*').forEach((n) => Object.keys(n.dataset).forEach((k) => k.startsWith('iq') && k.length > 2 && (el[k.slice(2).toLowerCase()] = n)));
	const root = stage.querySelector('.iq');
	const btns = [...el.opts.children];
	const prov = [...el.prov.children];
	const calm = api.reducedMotion;
	let s = null;
	let raf = 0;
	let last = 0;
	let shown = -1; // last printed second

	const stageNo = () => Math.min(3, Math.floor(s.n / 10));
	const place = (r) => CITIES[r[1]];

	/* ---- drawing ---- */
	const pin = (c, name) => {
		[el.dot, el.ring, el.city].forEach((n) => (n.style.display = c ? '' : 'none'));
		if (!c) return;
		el.dot.setAttribute('cx', c.x);
		el.dot.setAttribute('cy', c.y);
		el.ring.setAttribute('cx', c.x);
		el.ring.setAttribute('cy', c.y);
		el.city.textContent = name;
		const half = (el.city.getComputedTextLength ? el.city.getComputedTextLength() : 80) / 2;
		el.city.setAttribute('x', Math.max(half - 2, Math.min(402 - half, c.x)));
		el.city.setAttribute('y', c.y < 40 ? c.y + 24 : c.y - 12);
	};
	const drawTrip = () => {
		el.trip.setAttribute('points', s.trip.map((n) => `${CITIES[n].x.toFixed(1)},${CITIES[n].y.toFixed(1)}`).join(' '));
		prov.forEach((p, i) => p.classList.toggle('is-lit', s.lit.includes(i)));
		el.seen.textContent = fa(s.lit.length);
	};
	const drawRun = () => {
		el.hist.innerHTML = s.hist.map((x) => `<i class="${x ? 'is-ok' : 'is-bad'}"></i>`).join('');
		el.combo.textContent = s.combo > 1 ? `زنجیره ${fa(s.combo)}` : '';
		el.combo.classList.toggle('is-max', s.combo >= 10);
	};
	const drawTime = () => {
		const t = Math.max(0, Math.ceil(s.left));
		if (t !== shown) {
			if (t < shown && t <= 10 && t > 0) api.sfx('type');
			shown = t;
			el.time.textContent = fa(t);
			root.classList.toggle('is-low', t <= 10);
		}
		el.bar.style.transform = `scaleX(${Math.max(0, s.left / START).toFixed(4)})`;
	};
	const float = (text, bad) => {
		el.float.textContent = text;
		el.float.classList.toggle('is-bad', !!bad);
		if (el.float.animate) el.float.animate(calm ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translate(-50%, 8px) scale(.85)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%, -6px)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%, -18px)' }], { duration: bad ? 1300 : 850 });
	};
	const tag = (k, note) => (el.tag.innerHTML = `${KINDS[k].icon}<span>${KINDS[k].tag}</span>${note ? `<em>${esc(note)}</em>` : ''}`);

	/* ---- questions ---- */
	const paint = (note) => {
		const { k, i, opts } = s.q;
		s.wait = 0;
		s.guard = 0.15; // a double tap on the last answer must not answer this one
		tag(k, note);
		el.q.textContent = KINDS[k].q(KINDS[k].rows[i]);
		el.q.classList.remove('is-ok', 'is-bad');
		btns.forEach((b, n) => {
			b.lastChild.textContent = opts[n];
			b.classList.remove('is-ok', 'is-bad', 'is-off');
		});
		prov.forEach((p, n) => {
			p.classList.toggle('is-ask', k === 'map' && n === i);
			p.classList.remove('is-miss');
		});
		pin(null);
		if (!calm && el.q.animate) el.q.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
	};
	const ask = () => {
		const kinds = Object.keys(KINDS).filter((x) => x !== s.lastK);
		const k = s.asked < 2 ? 'cap' : s.asked === 2 ? 'map' : pick(kinds);
		const rows = KINDS[k].rows;
		// one shuffled deck per kind: nothing repeats before the deck is used up
		if (!s.decks[k] || !s.decks[k].length) s.decks[k] = shuffle(rows.map((r, n) => n));
		const i = s.decks[k].pop();
		const row = rows[i];
		const at = place(row);
		const col = k === 'map' ? 0 : 1;
		const also = k === 'map' ? [] : (row[2] || '').split('|');
		const pool = (k === 'map' ? PROVINCES : Object.keys(CITIES).map((c) => [0, c])).filter((r) => CITIES[r[1]].p !== at.p && !also.includes(r[1]));
		const far = (r) => Math.hypot(CITIES[r[1]].x - at.x, CITIES[r[1]].y - at.y);
		const wrong = shuffle(pool.sort((a, b) => far(a) - far(b)).slice(0, NEAR[stageNo()])).slice(0, 3);
		s.asked++;
		s.lastK = k;
		s.q = { k, i, opts: shuffle([row, ...wrong].map((r) => r[col])) };
		paint(s.note);
		s.note = '';
	};

	const choose = (btn) => {
		if (!s || s.over || !btn || !api.running) return;
		if (s.wait > 0) return skip();
		if (s.guard > 0) return;
		const { k, i, opts } = s.q;
		const row = KINDS[k].rows[i];
		const right = row[k === 'map' ? 0 : 1];
		const at = place(row);
		const ok = opts[btns.indexOf(btn)] === right;
		prov[at.p].classList.remove('is-ask');
		btns.forEach((b, n) => b.classList.add(opts[n] === right ? 'is-ok' : b === btn ? 'is-bad' : 'is-off'));
		if (ok) {
			const bonus = BONUS[stageNo()];
			s.n++;
			s.combo++;
			const gain = 100 + Math.min(s.combo, 10) * 20;
			s.left = Math.min(START, s.left + bonus);
			s.score = Math.min(MAX_SCORE, s.score + gain);
			const fresh = !s.lit.includes(at.p);
			if (fresh) s.lit.push(at.p);
			s.trip = [...s.trip, row[1]].slice(-6);
			s.wait = 0.45;
			api.setScore(s.score);
			api.sfx('coin');
			float(`${fa(gain)}+ امتیاز، ${faDec(bonus)}+ ثانیه`);
			if (s.n === 1) api.unlock('first');
			if (s.combo === 10) api.unlock('combo10');
			if (s.n === 25) api.unlock('n25');
			if (s.score >= 5000) api.unlock('s5k');
			if (s.n % 10 === 0 && s.n <= 30) {
				api.sfx('level');
				s.note = `مرحله ${fa(s.n / 10 + 1)}: گزینه‌ها به هم نزدیک‌ترند`;
			}
			if (fresh && s.lit.length === 31) {
				api.sfx('level');
				s.note = 'آفرین! همه ۳۱ استان روشن شد';
			}
		} else {
			s.combo = 0;
			s.wrong++;
			s.left -= 3;
			s.miss = KINDS[k].fact(row);
			s.wait = 1.7;
			prov[at.p].classList.add('is-miss');
			el.q.textContent = s.miss;
			el.q.classList.add('is-bad');
			api.sfx('wrong');
			float(`${fa(3)}− ثانیه`, true);
		}
		s.stop = !ok; // the clock waits while the right answer is being read
		s.waited = 0;
		s.best = Math.max(s.best, s.combo);
		s.hist = [...s.hist, ok ? 1 : 0].slice(-14);
		pin(at, k === 'map' ? right : row[1]);
		if (!calm && el.ring.animate) el.ring.animate([{ r: '4px', opacity: 1 }, { r: '30px', opacity: 0 }], { duration: 600, easing: 'ease-out' });
		drawTrip();
		drawRun();
		drawTime();
	};
	const skip = () => {
		if (s && s.stop && s.wait > 0 && s.waited > 0.5) s.wait = 0.001;
	};

	const end = () => {
		s.over = true;
		if (s.n >= 15 && !s.wrong) api.unlock('flawless');
		const parts = [s.n ? `${fa(s.n)} جواب درست و ${s.wrong ? fa(s.wrong) : 'بدون'} اشتباه؛ ${fa(s.lit.length)} استان را روشن کردی.` : 'این بار استانی روشن نشد.'];
		if (s.best > 2) parts.push(`بهترین زنجیره: ${fa(s.best)}.`);
		parts.push(s.miss ? `برای دفعه بعد: ${s.miss}.` : s.n < 15 ? 'زنجیره جواب‌های درست امتیاز بیشتری دارد؛ با حوصله‌تر جواب بده.' : 'یک دور بی‌نقص بود!');
		api.over({ score: s.score, meta: { summary: parts.join(' ') } });
	};

	const tick = (now) => {
		if (!s || s.over) return;
		const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
		last = now;
		s.guard -= dt;
		if (!(s.wait > 0 && s.stop)) s.left -= dt;
		if (s.wait > 0) {
			s.waited += dt;
			s.wait -= dt;
			if (s.wait <= 0 && s.left > 0) ask();
		}
		drawTime();
		// after a wrong last answer the right one is still shown before the end screen
		if (s.left <= 0 && !(s.wait > 0)) return end();
		raf = requestAnimationFrame(tick);
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};
	const redraw = () => {
		shown = -1;
		drawTrip();
		drawRun();
		drawTime();
	};

	L.on(el.opts, 'click', (e) => choose(e.target.closest('.iq__opt')));
	L.on(root, 'pointerdown', (e) => e.target.closest('.iq__opt') || skip());
	L.on(window, 'keydown', (e) => {
		if (!api.running || !s || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		const i = e.key.length === 1 ? '1234۱۲۳۴١٢٣٤'.indexOf(e.key) : -1;
		if (i >= 0) return choose(btns[i % 4]);
		const at = btns.indexOf(document.activeElement);
		if ((e.key === ' ' || e.key === 'Enter') && s.wait > 0) {
			e.preventDefault();
			return skip();
		}
		if (e.key === ' ' && at >= 0) {
			e.preventDefault();
			return choose(btns[at]);
		}
		// 2 × 2 grid, right to left
		const to = { ArrowLeft: at | 1, ArrowRight: at & 2, ArrowDown: at | 2, ArrowUp: at & 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		btns[at < 0 ? 0 : to].focus({ preventScroll: true });
	});

	const inst = {
		start() {
			s = { score: 0, n: 0, asked: 0, wrong: 0, combo: 0, best: 0, hist: [], lit: [], trip: [], decks: {}, left: START, wait: 0, guard: 0, note: '', miss: '', over: false };
			api.setScore(0);
			ask();
			redraw();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
		},
		resume() {
			if (s && !s.over) loop();
		},
		serialize: () => (s && !s.over ? { v: 2, s } : null),
		restore(d) {
			if (!d || d.v !== 2 || !d.s || !d.s.q) throw new Error('old snapshot');
			s = { ...JSON.parse(JSON.stringify(d.s)), over: false };
			if (s.wait > 0) ask(); // it was already answered
			else paint();
			redraw();
		},
		destroy() {
			cancelAnimationFrame(raf);
			s = null;
			L.off();
			stage.innerHTML = '';
		},
		get s() {
			return s;
		},
		data: { KINDS, CITIES, prov },
	};
	stage.kmprDebug = inst; // QC hook (tools/game-qc)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
