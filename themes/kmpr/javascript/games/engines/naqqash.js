/**
 * «نقاش‌باشی» — online draw-and-guess for 2–8 players (server: inc/games-draw.php).
 *
 * Sync = plain HTTP polling (no websockets on shared hosting):
 *  - every response carries new events after a since-id cursor (`cur`) and the room view only when the
 *    room version changed (`v`), so an idle poll is ~80 bytes;
 *  - the drawer sends compact stroke batches (quantised 800×600 points, delta-encoded, min-distance
 *    simplified) at most every 400 ms while drawing — the POST answer doubles as the drawer's poll;
 *  - guessers poll every 700 ms while strokes flow, 1.1 s otherwise, 1.6 s in lobby/reveal, 6 s hidden.
 * The secret word never reaches a guesser before they guess it or the turn ends (server-side view).
 *
 * Solo mode («ربات می‌کشد») needs no server: a robot draws one of the built-in pictures (DOODLES) stroke by stroke
 * and the player guesses. It feeds the same view (`room.st`) as the server does, so both modes share one UI.
 *
 * Stroke ops (joined by ';'): p<id>,<col>,<size>,x,y,dx,dy… (new) · a<id>,dx,dy… (append) · u<id> (undo) · x (clear)
 */
import { CATALOG } from '../catalog.js';
import { store } from '../lib/store.js';
import { online } from '../lib/api.js';
import { avatarSvg } from '../lib/avatar.js';
import { esc, fa, h, listeners, pick, shuffle } from '../lib/util.js';

export const achievements = CATALOG.naqqash.achievements;

const W = 800;
const H = 600;
const COLORS = ['#fffdf7', '#16120f', '#e11d48', '#f97316', '#facc15', '#16a34a', '#0ea5e9', '#2563eb', '#7c3aed', '#ec4899', '#8b5a2b', '#94a3b8'];
const COLOR_NAMES = ['پاک‌کن', 'مشکی', 'قرمز', 'نارنجی', 'زرد', 'سبز', 'فیروزه‌ای', 'آبی', 'بنفش', 'صورتی', 'قهوه‌ای', 'خاکستری'];
const SIZES = [4, 9, 18, 30]; // index 3 = eraser
const SEND_MS = 400;
const MIN_DIST = 2.6;
const OP_PTS = 250; // points per op
const DIFF = { easy: 'آسان', medium: 'متوسط', hard: 'سخت · امتیاز بیشتر' };

const svg = (d, w = 2) => `<svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
	send: svg('<path d="M20 4 3 11l7 2 2 7 8-16Z"/><path d="m10 13 4-4"/>'),
	undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
	clear: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
	eraser: svg('<path d="m7 21-4-4a2 2 0 0 1 0-3l10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 9H7Z"/><path d="M21 21H7M6 11l7 7"/>'),
	link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
	globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
	bot: svg('<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13v1M15 13v1"/>'),
	brush: svg('<path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L12 14.8 9.2 12Z"/><path d="M7 14c-2 0-3 1.5-3 3.5 0 1-.5 2-1.5 2.5 1 .7 2.6 1 4 1 2.8 0 4.5-1.8 4.5-4"/>'),
	users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a5.5 5.5 0 0 1 3.5 5.5"/>'),
	ok: svg('<path d="m5 13 4 4L19 7"/>', 3),
	host: svg('<path d="m4 8 4 4 4-7 4 7 4-4-2 11H6Z"/>'),
};

/* ---------------- solo pictures ----------------
 * 'word|variant': [difficulty, picture]. A picture = strokes joined by ';': colour (hex index into COLORS), size (index into
 * SIZES), shape letter, numbers on an 80×60 grid. c = ellipse cx,cy,rx,ry[,from°,to°] · l = straight segments · s = smooth curve. */
const DOODLES = {
	'خورشید|آفتاب': [0, '42c40 30 11 11;41l40 14 40 6;41l40 46 40 54;41l56 30 64 30;41l24 30 16 30;41l51 19 57 13;41l29 19 23 13;41l51 41 57 47;41l29 41 23 47;11c36 28 .4 .4;11c44 28 .4 .4;10c40 32 5 4 20 160'],
	'خانه|خونه': [0, 'a1l20 30 20 53 60 53 60 30;21l14 31 40 10 66 31 14 31;11l35 53 35 39 45 39 45 53;61l50 36 56 36 56 42 50 42 50 36;b1l52 18 52 10 57 10 57 22'],
	ماهی: [0, '31c36 30 17 11;31l52 26 66 18 66 42 52 34;11c26 27 .5 .5;30c30 30 5 8 -60 60;31s34 19 40 11 47 21;60c11 20 2 2;60c8 12 1.4 1.4'],
	چتر: [0, '81c40 30 26 20 180 360;81c22.7 30 8.7 4 180 360;81c40 30 8.7 4 180 360;81c57.3 30 8.7 4 180 360;11l40 27 40 48;11c44 48 4 5 180 0;60l9 40 7 46;60l70 42 68 48;60l18 48 16 54;60l62 52 60 58'],
	بستنی: [0, 'a1l28 30 40 57 52 30 28 30;a0l34 30 46 43;a0l46 30 34 43;92c40 20 13 10 145 395;21c40 7 2.4 2.4'],
	گل: [0, '42c40 22 3 3;91c49 22 4.6 4.6;91c44.5 29.8 4.6 4.6;91c35.5 29.8 4.6 4.6;91c31 22 4.6 4.6;91c35.5 14.2 4.6 4.6;91c44.5 14.2 4.6 4.6;51l40 34 40 57;51s40 50 48 42 56 43 50 50 40 52'],
	درخت: [0, 'a2l40 56 40 32;a1l40 42 49 35;51c31 26 11 9;51c49 26 11 9;51c40 16 12 9;21c31 26 .8 .8;21c48 23 .8 .8;21c40 14 .8 .8'],
	'ابر|باران': [0, '61c28 32 10 8 90 270;61c39 23 11 10 180 340;61c52 30 11 10 255 450;61l28 40 52 40;70l32 46 30 52;70l41 46 39 52;70l50 46 48 52'],
	'ماه|هلال': [0, '42c40 30 18 18 50 310;42s51.6 16.2 41 21 37 30 41 39 51.6 43.8;40l60 16 60 22;40l57 19 63 19;40l66 36 66 40;40l64 38 68 38'],
	'قلب|دل': [0, '22s40 21 34 11 22 11 16 22 24 37 40 53;22s40 21 46 11 58 11 64 22 56 37 40 53'],
	ستاره: [0, '41l40 9 52.9 48.8 19.1 24.2 60.9 24.2 27.1 48.8 40 9'],
	عینک: [0, '11c26 32 11 10;11c54 32 11 10;11c40 32 3.4 4 180 360;11l15 30 8 20;11l65 30 72 20;60l22 32 27 27;60l50 32 55 27'],
	'بادکنک|بالن': [0, '21c46 21 13 15;21l46 36 43 40 49 40 46 36;10s46 40 49 46 42 51 44 58;61c22 18 9 11;61l22 29 20 32 24 32 22 29;10s22 32 28 44 40 58'],
	'سیب': [0, '21s40 19 29 13 18 22 21 42 33 52 40 49 47 52 59 42 62 22 51 13 40 19;a1s40 19 40 13 43 8;51s43 12 50 4 59 7 53 13 43 12'],
	'ساعت': [0, '11c40 30 20 20;10l40 11 40 14;10l59 30 56 30;10l40 49 40 46;10l21 30 24 30;11l40 30 40 18;21l40 30 49 35'],
	'مداد': [1, '41l18 40 48 10 58 20 28 50 18 40;30l23 45 53 15;a1l18 40 12 56 28 50;11l14 51 12 56 17 54;91s48 10 54 5 63 14 58 20'],
	'قایق|کشتی': [1, 'a1l14 42 66 42 56 52 24 52 14 42;11l40 42 40 9;61l42 12 60 37 42 37 42 12;21l38 16 24 37 38 37 38 16;70s4 57 12 54 20 57 28 54 36 57 44 54 52 57 60 54 68 57 76 54'],
	'کلید': [1, '41c22 30 9 9;41c22 30 3.4 3.4;41l31 30 64 30 64 38;41l56 30 56 37;41l48 30 48 35'],
	'هندوانه|هندونه': [1, '52c40 20 27 27 0 180;21c40 20 23 23 0 180;21l14 20 66 20;11c30 27 .4 .4;11c40 26 .4 .4;11c50 27 .4 .4;11c35 34 .4 .4;11c45 34 .4 .4'],
	'شمع': [1, '61l33 27 33 54 47 54 47 27 33 27;10l40 27 40 21;32s40 21 34 16 40 6 46 16 40 21;61s33 32 36 36 37 30;b1c40 55 14 3'],
	'گربه|پیشی': [1, '11c40 34 17 14;11l25 27 24 10 36 21;11l44 21 56 10 55 27;51c33 31 1.4 2;51c47 31 1.4 2;91l38 37 42 37 40 39 38 37;10s40 39 37 43 34 41;10s40 39 43 43 46 41;10l22 36 9 33;10l22 40 9 43;10l58 36 71 33;10l58 40 71 43'],
	'مار': [1, '52s8 47 18 37 28 47 38 37 48 47 60 40 61 27 52 20;51c47 18 6 4.4;11c45 17 .4 .4;20l41 19 35 19 32 16;20l35 19 32 22'],
	'قیچی': [1, '21c26 47 7 7;21c54 47 7 7;b1l30 41 52 8;b1l50 41 28 8;11c40 26 .5 .5'],
	'ماشین|خودرو': [1, '21l9 42 9 31 22 28 30 16 50 16 58 28 71 32 71 42 9 42;60l33 19 28 28 53 28 48 19 33 19;60l41 19 41 28;12c23 44 5 5;12c57 44 5 5;41c69 35 1 1'],
	'لامپ|چراغ': [1, '41c40 23 15 15 125 415;b1l31.4 35 33 43 47 43 48.6 35;b1l34 47 46 47;b1l36 51 44 51;30l36 37 37 26 40 30 43 26 44 37;40l18 23 12 23;40l62 23 68 23;40l24 8 20 4;40l56 8 60 4'],
	'پیتزا': [2, '31l16 14 64 14 40 57 16 14;a2s14 12 28 8 52 8 66 12;21c33 22 3 3;21c47 21 3 3;21c40 36 3 3;51s38 27 41 25 43 28;50s29 28 31 31 34 30'],
	'نردبان|نردبون': [2, 'a1l30 5 26 57;a1l50 5 54 57;a1l29 14 51 14;a1l28.5 24 51.5 24;a1l28 34 52 34;a1l27 44 53 44'],
	'کتاب': [1, '71s40 16 28 10 12 14;71l12 14 12 46;71s12 46 28 42 40 48;71s40 16 52 10 68 14;71l68 14 68 46;71s68 46 52 42 40 48;71l40 16 40 48;b0l17 21 34 21;b0l17 28 34 28;b0l46 21 63 21;b0l46 28 63 28'],
	'چای|چایی|استکان|فنجان|لیوان چای': [2, '11s30 14 29 22 34 31 30 41 34 50 46 50 50 41 46 31 51 22 50 14;11c40 14 10 2.4;32s33 38 40 40 47 38;32s33 44 40 46 47 44;61c40 53 21 4;b0s36 9 34 6 37 4 35 1;b0s44 9 42 6 45 4 43 1'],
	'آدم‌برفی': [1, '61c40 44 14 12;61c40 22 10 9;11c37 20 .4 .4;11c43 20 .4 .4;31l40 23 48 25 40 25;a1l27 40 14 32;a1l53 40 66 32;11l30 14 50 14;11l34 14 34 5 46 5 46 14;11c40 40 .4 .4;11c40 46 .4 .4'],
	'رنگین‌کمان': [1, '22c40 50 31 36 180 360;32c40 50 28 32 180 360;42c40 50 25 28 180 360;52c40 50 22 24 180 360;72c40 50 19 20 180 360;61c10 52 6 4;61c70 52 6 4'],
	'حلزون': [2, 'a1s38 32 42 29 43 34 37 37 31 33 32 24 40 20 49 24 51 35 44 44 30 45;51s16 49 30 49 52 49 62 43 65 32;50l65 32 61 24;50l65 32 70 25;11c61 23 .4 .4;11c70 24 .4 .4'],
	'کاکتوس': [2, '51s33 52 33 18 40 9 47 18 47 52;51s33 40 21 40 20 25;51s47 33 59 33 60 18;a1l27 52 53 52 50 59 30 59 27 52;50l37 22 39 24;50l43 30 41 32;50l37 38 39 40;91c40 8 2 2'],
	'قارچ': [2, '21c40 29 23 20 180 360;21s17 29 40 35 63 29;11s33 33 33 44 29 53 51 53 47 44 47 33;21c30 21 3 3;21c43 17 3.4 3.4;21c53 25 2.4 2.4'],
	'تلویزیون|تی وی': [2, '11l14 15 66 15 66 48 14 48 14 15;60l19 20 54 20 54 43 19 43 19 20;11l32 4 40 15 50 4;11l24 48 20 57;11l56 48 60 57;21c60 24 1.4 1.4;21c60 32 1.4 1.4'],
	'دوچرخه': [2, '11c20 41 11 11;11c60 41 11 11;21l20 41 32 23 52 23 40 41 20 41;21l32 23 40 41;21l60 41 50 16 57 13;21l32 23 31 19;11l27 18 37 18;10l40 41 43 47'],
};
/** Expand one picture into strokes [{ col, sz, pts }] on the 800×600 board (evenly spaced points = even pen speed). */
const sketch = (src) =>
	src.split(';').map((q) => {
		const n = q.slice(3).split(' ').map(Number);
		const pts = [];
		const add = (x, y) => pts.push([Math.round(x * 10), Math.round(y * 10)]);
		if (q[2] === 'c') {
			const [x, y, rx, ry, a0 = -90, a1 = 270] = n;
			const N = Math.max(1, Math.round((((rx + ry) / 2) * Math.abs(a1 - a0) * Math.PI) / 180 / 1.3));
			for (let i = 0; i <= N; i++) {
				const a = ((a0 + ((a1 - a0) * i) / N) * Math.PI) / 180;
				add(x + rx * Math.cos(a), y + ry * Math.sin(a));
			}
		} else {
			add(n[0], n[1]);
			for (let i = 0; i + 3 < n.length; i += 2) {
				const [x1, y1, x2, y2] = n.slice(i, i + 4);
				const N = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 1.3));
				const [x0, y0] = q[2] === 's' && i ? [n[i - 2], n[i - 1]] : [x1, y1];
				const [x3, y3] = q[2] === 's' && i + 5 < n.length ? [n[i + 4], n[i + 5]] : [x2, y2];
				for (let k = 1; k <= N; k++) {
					const t = k / N;
					const f = (p0, p1, p2, p3) => (q[2] === 'l' ? p1 + (p2 - p1) * t : 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
					add(f(x0, x1, x2, x3), f(y0, y1, y2, y3));
				}
			}
		}
		return { col: parseInt(q[0], 16), sz: Number(q[1]), pts };
	});

/* Same rules as kmpr_nq_norm / kmpr_nq_check on the server. */
const FOLD = { ي: 'ی', ى: 'ی', ئ: 'ی', ك: 'ک', ة: 'ه', ۀ: 'ه', أ: 'ا', إ: 'ا', آ: 'ا', ؤ: 'و' };
const norm = (t) => t.toLowerCase().replace(/[يىئكةۀأإآؤ]/g, (c) => FOLD[c]).replace(/[^\p{L}\p{N}]/gu, '');
const lev = (a, b) => {
	let p = [...Array(b.length + 1).keys()];
	for (let i = 1; i <= a.length; i++) {
		const c = [i];
		for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		p = c;
	}
	return p[b.length];
};
const SOLO_T = [45, 45, 42, 40, 38, 35, 32, 30]; // seconds per picture; the robot needs half of it to finish drawing

const dcfg = () => ({ on: true, pub: true, time: 75, rounds: 3, max: 8, cats: { mix: 'همه' }, ...(window.kmprDraw || {}) });
const base = () => ((window.kmprGames && window.kmprGames.rest) || '/wp-json/kmpr/v1/games').replace(/\/$/, '') + '/draw';

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const stats = { req: 0, up: 0, down: 0, t0: Date.now() };
	const cfg = dcfg();

	const root = h(`<div class="nq" data-nq>
		<header class="nq-top">
			<span class="nq-round" data-round></span>
			<div class="nq-word" data-word aria-live="polite"></div>
			<span class="nq-timer" data-timer hidden><span data-timer-n></span></span>
		</header>
		<div class="nq-main">
			<div class="nq-stagecol">
				<div class="nq-board" data-board>
					<canvas class="nq-canvas" data-canvas aria-label="بوم نقاشی"></canvas>
					<div class="nq-bover" data-bover hidden></div>
					<button type="button" class="nq-skip" data-skip hidden>نمی‌دانم، بعدی</button>
					<p class="nq-net" data-net role="status" hidden>اتصال قطع شده؛ دوباره وصل می‌شویم…</p>
				</div>
				<div class="nq-tools" data-tools hidden>
					${['نازک', 'متوسط', 'کلفت'].map((n, i) => `<button type="button" class="nq-tool" data-t="size" data-size="${i}" aria-label="قلم ${n}"><span class="nq-size" style="--s:${[7, 12, 19][i]}px"></span></button>`).join('')}
					<button type="button" class="nq-tool" data-t="eraser" aria-label="پاک‌کن" aria-pressed="false">${ICON.eraser}</button>
					<button type="button" class="nq-tool" data-t="undo" aria-label="برگرداندن">${ICON.undo}</button>
					<button type="button" class="nq-tool nq-tool--warn" data-t="clear" aria-label="پاک کردن همه">${ICON.clear}</button>
				</div>
			</div>
			<aside class="nq-side">
				<div class="nq-pal" data-pal hidden role="group" aria-label="رنگ‌ها">${COLORS.slice(1)
					.map((c, i) => `<button type="button" class="nq-sw" data-col="${i + 1}" style="--c:${c}" aria-label="${COLOR_NAMES[i + 1]}"></button>`)
					.join('')}</div>
				<ul class="nq-players" data-players aria-label="بازیکن‌ها"></ul>
				<ol class="nq-chat" data-chat aria-live="polite"></ol>
				<form class="nq-form" data-form autocomplete="off">
					<label class="sr-only" for="nq-in-${api.gameId}">حدس یا پیام</label>
					<input id="nq-in-${api.gameId}" class="nq-input" data-input maxlength="60" enterkeyhint="send" placeholder="حدست را بنویس…" autocomplete="off" autocorrect="off" spellcheck="false">
					<button type="submit" class="nq-send" aria-label="ارسال">${ICON.send}</button>
				</form>
			</aside>
		</div>
		<div class="nq-layer" data-layer hidden></div>
	</div>`);
	stage.appendChild(root);
	const $ = (s) => root.querySelector(s);
	const canvas = $('[data-canvas]');
	const ctx = canvas.getContext('2d');
	const board = $('[data-board]');
	const bover = $('[data-bover]');
	const pal = $('[data-pal]');
	const tools = $('[data-tools]');
	const layer = $('[data-layer]');
	const chatEl = $('[data-chat]');
	const input = $('[data-input]');
	const form = $('[data-form]');
	const wordEl = $('[data-word]');
	const timerEl = $('[data-timer]');

	/* ---------------- network ---------------- */
	let solo = null; // solo run: { list, i, left, T, all, at, total, done, hint, score, wins, miss, fast, paused }
	let raf = 0;
	let room = null; // { code, token, seat, v, cur, st, off } — solo: { solo, seat, st, off }
	let pollT = 0;
	let qBusy = 0;
	let chain = Promise.resolve();
	let lastHadStrokes = false;
	let alive = true;
	let started = false;

	const call = async (method, path, { body, query } = {}) => {
		const url = new URL(base() + path, window.location.origin);
		if (query) Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v));
		const headers = { Accept: 'application/json' };
		if (body) headers['Content-Type'] = 'application/json';
		if (window.kmprGames && window.kmprGames.nonce) headers['X-WP-Nonce'] = window.kmprGames.nonce;
		if (room && room.token) headers['X-Room-Token'] = room.token;
		const payload = body ? JSON.stringify(body) : undefined;
		stats.req++;
		stats.up += (payload ? payload.length : 0) + url.pathname.length + url.search.length;
		let data;
		// Requests run one after another, so a hanging one would freeze the whole game: give up and retry.
		const stop = new AbortController();
		const stopT = setTimeout(() => stop.abort(), /^\/(create|quick)|join$/.test(path) ? 15000 : 8000);
		try {
			const res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin', cache: 'no-store', signal: stop.signal });
			const txt = await res.text();
			stats.down += txt.length;
			data = JSON.parse(txt);
			if (!res.ok && data) data.ok = false;
			if (data && data.inv && room) window.dispatchEvent(new CustomEvent('kmpr:invite-state', { detail: { code: room.code, list: data.inv } }));
		} catch (e) {
			data = { ok: false, code: 'net', message: 'اتصال برقرار نشد.' };
		}
		clearTimeout(stopT);
		return data || { ok: false };
	};
	const queued = (fn) => {
		qBusy++;
		const p = chain.then(fn).finally(() => qBusy--);
		chain = p.catch(() => {});
		return p;
	};
	const me = () => {
		const p = store.player;
		return { player_id: p.id, nickname: p.nickname || '', avatar: p.avatar || { style: 'blocks', hue: 32 } };
	};

	const schedule = () => {
		clearTimeout(pollT);
		if (!room || room.solo || !alive) return;
		const st = room.st || {};
		let ms = 1100;
		if (document.hidden) ms = 6000;
		else if (st.ph === 'draw' && st.dr !== room.seat) ms = lastHadStrokes ? 700 : 1000;
		else if (st.ph === 'draw') ms = 1100;
		else if (st.ph === 'pick') ms = 900;
		else ms = 1600;
		ms += Math.min(8000, fails * 1500);
		pollT = setTimeout(poll, ms);
	};
	let fails = 0;
	const poll = () => {
		if (!room || room.solo) return;
		if (qBusy) return schedule();
		queued(async () => {
			const r = room;
			if (r && !r.solo) handle(await call('GET', `/${r.code}`, { query: { since: r.cur, v: r.v, ...(window.kmprFriends?.asks?.(r.code) ? { inv: '1' } : {}) } }), r);
		}).finally(schedule);
	};
	const act = (a, extra = {}) =>
		queued(async () => {
			const r = room;
			if (!r || r.solo) return null;
			const res = await call('POST', `/${r.code}`, { body: { a, since: r.cur, v: r.v, ...extra } });
			handle(res, r);
			return res;
		});

	/** `r` = the room the request was made for: a late answer of a room we already left must not touch the new one. */
	const handle = (res, r) => {
		if (!alive || !room || room !== r) return;
		const net = !res || res.code === 'net';
		fails = net ? fails + 1 : 0;
		$('[data-net]').hidden = fails < 2;
		if (!res || !res.ok) {
			if (net) return;
			if (res.code === 'no_room') {
				api.toast('اتاق بسته شد یا منقضی شده است.');
				exitRoom(false);
			} else if (res.code === 'auth') {
				// The same player opened the room in another tab or phone: the newest one keeps the seat.
				exitRoom(false, r.code);
				menuErr('این اتاق در یک تب یا گوشی دیگر باز شد.');
			} else if (res.code === 'off') {
				cfg.on = false;
				exitRoom(false);
			} else if (res.message && res.code !== 'rate' && res.code !== 'busy') (layer.hidden ? sysLine : menuErr)(res.message, 'err');
			return;
		}
		if (typeof res.now === 'number') room.off = res.now - Date.now() / 1000;
		if (res.hit === 'hit') {
			hitFx(res.pts || 0);
			if (res.st && res.st.gs && res.st.gs[0] === room.seat) api.unlock('fastest');
		}
		const late = res.st ? applyState(res.st) : [];
		room.v = res.v;
		if (Array.isArray(res.ev)) applyEvents(res.ev);
		room.cur = Math.max(room.cur, res.cur || 0);
		late.forEach((l) => sysLine(...l)); // «the word was…» belongs under the guesses that came with it
		if (res.hit === 'near') near();
	};
	const near = () => {
		sysLine(`«${lastGuess}» خیلی نزدیک است!`, 'near');
		api.sfx('flip');
	};
	const hitFx = (pts) => {
		run.hits++;
		if (pts > run.best) run.best = pts;
		run.fresh = pts;
		api.sfx('coin');
		api.unlock('first_hit');
		const f = h(`<div class="nq-float" aria-hidden="true"><b>+${fa(pts)}</b>${api.reducedMotion ? '' : Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg;--c:${COLORS[2 + (i % 9)]}"></i>`).join('')}</div>`);
		board.appendChild(f);
		setTimeout(() => f.remove(), 1100);
	};

	/* ---------------- rooms ---------------- */
	const adopt = (res) => {
		if (!res || !res.ok) return false;
		if (room && !(room.code === res.st.code)) dropRoom(true);
		stopSolo();
		run = newRun();
		room = { code: res.st.code, token: res.token, seat: res.seat, v: 0, cur: 0, st: null, off: 0 };
		strokes = new Map();
		canvasTurn = -1;
		chatEl.innerHTML = '';
		prevPh = '';
		prevTurn = -1;
		hideLayer();
		handle(res, room);
		if (!started) {
			started = true;
			api.begin({ online: true });
		}
		api.setMode && api.setMode({ type: 'online', code: room.code });
		setUrl(`?room=${room.code}`);
		schedule();
		return true;
	};
	/** Keep history.state: the shell's focus mode marks its own entry there. */
	const setUrl = (q) => {
		try {
			history.replaceState(history.state, '', location.pathname + q);
		} catch (e) {
			/* ignore */
		}
	};
	const saveNick = () => {
		const inp = layer.querySelector('[data-nick]');
		if (!inp) return true;
		const nick = inp.value.trim().slice(0, 24);
		if (!nick) {
			inp.focus();
			menuErr('اول یک اسم برای خودت بنویس.');
			return false;
		}
		if (nick !== store.player.nickname) {
			store.set('nickname', nick);
			online.profile({ player_id: store.player.id, nickname: nick }).catch(() => {}); // only the profile changes a name
		}
		return true;
	};
	const busyBtns = (on) => layer.querySelectorAll('button').forEach((b) => (b.disabled = on));
	const create = async (quick) => {
		if (!cfg.on) return showMenu();
		if (!saveNick()) return;
		busyBtns(true);
		const res = await call('POST', quick ? '/quick' : '/create', { body: { game: api.gameId, public: false, opts: { rounds: cfg.rounds, time: cfg.time, cat: 'mix' }, ...me() } });
		busyBtns(false);
		if (!adopt(res)) menuErr(res.message || 'ساخت اتاق ممکن نشد.');
		else if (quick) sysLine(res.matched ? 'به یک اتاق عمومی وصل شدی.' : 'اتاق عمومی ساخته شد؛ تا بقیه بیایند لینک را هم برای دوستانت بفرست.', 'sys');
	};
	const join = async (code) => {
		code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
		if (code.length !== 6) return menuErr('کد اتاق ۶ حرف و عدد انگلیسی است.');
		if (layer.querySelector('[data-nick]') && !saveNick()) return;
		if (room && room.code === code) return resumeRoom();
		busyBtns(true);
		const res = await call('POST', `/${code}/join`, { body: me() });
		busyBtns(false);
		if (!adopt(res)) {
			// an invitation of a friend whose room is gone: their new room, or I invite
			const f = window.kmprFriends?.missed ? await window.kmprFriends.missed(code).catch(() => null) : null;
			if (f && f.url) return void window.location.replace(f.url);
			showMenu(res.code === 'no_room' ? '' : code);
			menuErr(f ? `${f.name} دیگر منتظر نیست.` : res.message || 'ورود به اتاق ممکن نشد.');
			if (!f) return;
			const b = h(`<button type="button" class="nq-btn nq-btn--pri">دعوت از ${esc(f.name)}</button>`);
			b.addEventListener('click', () => window.kmprFriends.start(f.id, api.gameId));
			layer.querySelector('.nq-actions').prepend(b);
		}
	};
	const resumeRoom = () => {
		hideLayer();
		if (!room) return;
		if (room.solo) api.setMode({ type: 'solo' });
		else {
			api.setMode({ type: 'online', code: room.code });
			setUrl(`?room=${room.code}`);
		}
		if (room.st) applyState(room.st).forEach((l) => sysLine(...l));
	};
	const dropRoom = (sendLeave) => {
		const r = room;
		clearTimeout(pollT);
		stopSolo();
		room = null;
		fails = 0;
		$('[data-net]').hidden = true;
		if (sendLeave && r && !r.solo) {
			const headers = { 'Content-Type': 'application/json', 'X-Room-Token': r.token };
			if (window.kmprGames && window.kmprGames.nonce) headers['X-WP-Nonce'] = window.kmprGames.nonce;
			fetch(`${base()}/${r.code}`, { method: 'POST', headers, body: JSON.stringify({ a: 'leave' }), credentials: 'same-origin', keepalive: true }).catch(() => {});
		}
	};
	const exitRoom = (sendLeave = true, code = '') => {
		dropRoom(sendLeave);
		api.setMode && api.setMode(null);
		setUrl('');
		showMenu(code);
	};

	/* ---------------- layer screens ---------------- */
	const showLayer = (html, cls = '') => {
		// Re-rendered on every room change: keep the scroll position and the focused button.
		const f = layer.contains(document.activeElement) ? document.activeElement : null;
		const key = f && (f.dataset.opt ? `[data-opt="${f.dataset.opt}"][data-val="${f.dataset.val}"]` : f.dataset.l ? `[data-l="${f.dataset.l}"]` : '');
		const top = layer.scrollTop;
		layer.innerHTML = `<div class="nq-card ${cls}">${html}</div>`;
		layer.hidden = false;
		layer.scrollTop = top;
		root.classList.add('has-layer');
		const n = key && layer.querySelector(key);
		if (n) n.focus({ preventScroll: true });
	};
	const hideLayer = () => {
		menuOpen = false;
		layer.hidden = true;
		layer.innerHTML = '';
		root.classList.remove('has-layer');
	};
	const menuErr = (t) => {
		const e = layer.querySelector('[data-err]');
		if (e) e.textContent = t;
		else api.toast(esc(t));
	};
	let menuOpen = false; // the mode menu is open over a running game
	const action = (l, icon, title, sub, alt = true) => `<button type="button" class="nq-action${alt ? ' nq-action--alt' : ''}" data-l="${l}">${icon}<span><b>${title}</b><small>${sub}</small></span></button>`;
	/** @param {string} [code] invited to / failed to enter this room → the code form leads */
	const showMenu = (code = '') => {
		menuOpen = !!room;
		const id = api.gameId;
		const codeForm = `<form class="nq-codeform" data-l-join>
				<label class="sr-only" for="nq-code-${id}">کد اتاق</label>
				<input id="nq-code-${id}" name="code" class="nq-input nq-code" dir="ltr" maxlength="6" value="${esc(code)}" placeholder="کد اتاق" autocomplete="off" autocapitalize="characters" spellcheck="false">
				<button type="submit" class="nq-btn ${code ? 'nq-btn--pri' : 'nq-btn--ghost'}">${code ? 'ورود به اتاق' : 'ورود با کد'}</button>
			</form>`;
		showLayer(
			`<div class="nq-intro">
				<canvas class="nq-hero" data-hero aria-hidden="true"></canvas>
				<p class="nq-title">${code && cfg.on ? 'به یک اتاق دعوت شدی!' : 'بکش، حدس بزن، برنده شو!'}</p>
				<p class="nq-muted">${cfg.on ? 'یک نفر نقاشی می‌کشد، بقیه حدس می‌زنند. ۲ تا ۸ نفر آنلاین، یا تنها با ربات.' : 'حالت آنلاین فعلاً خاموش است؛ با ربات نقاش بازی کن.'}</p>
				${cfg.on ? `<div class="nq-name"><label class="nq-label" for="nq-nick-${id}">اسم تو</label><input id="nq-nick-${id}" class="nq-input" data-nick maxlength="24" value="${esc(store.player.nickname || '')}" placeholder="یک اسم بنویس" autocomplete="nickname"></div>` : ''}
			</div>
			<div class="nq-actions">
				${room ? `<div class="nq-grid2"><button type="button" class="nq-btn nq-btn--pri" data-l="back">ادامه همین بازی</button><button type="button" class="nq-btn nq-btn--ghost" data-l="leave">${room.solo ? 'پایان این بازی' : 'ترک اتاق'}</button></div>` : ''}
				${code && cfg.on ? codeForm : ''}
				${cfg.on ? action('create', ICON.link, 'ساخت اتاق با دوستان', 'لینک را بفرست؛ شروع با توست', !!code || !!room) : ''}
				${cfg.on && cfg.pub ? action('quick', ICON.globe, 'بازی سریع آنلاین', 'با هرکسی که الان اینجاست') : ''}
				${action('solo', ICON.bot, 'تک‌نفره با ربات', '۸ نقاشی؛ زودتر بگویی، بیشتر می‌گیری', cfg.on || !!room)}
				${code || !cfg.on ? '' : codeForm}
				<p class="nq-err" data-err aria-live="polite"></p>
			</div>`,
			'nq-card--menu'
		);
		paintHero();
	};
	const heroAt = Math.floor(Math.random() * 36);
	const paintHero = () => {
		const c = layer.querySelector('[data-hero]');
		if (!c || !c.clientWidth) return;
		const g = c.getContext('2d');
		const d = Math.min(2, window.devicePixelRatio || 1);
		c.width = c.clientWidth * d;
		c.height = c.clientHeight * d;
		const k = c.height / H;
		const names = Object.keys(DOODLES);
		const n = Math.floor(c.width / (W * k * 0.86));
		const gap = c.width / n;
		for (let i = 0; i < n; i++) {
			g.setTransform(k, 0, 0, k, gap * i + (gap - W * k) / 2, 0);
			sketch(DOODLES[names[(heroAt + i * 7) % names.length]][1]).forEach((s) => paintStroke(s, 0, g));
		}
	};

	const inviteBlock = (st) => {
		const url = st.share || `${api.gameUrl}?room=${st.code}`;
		const text = `بیا «نقاش‌باشی» بازی کنیم! کد اتاق: ${st.code}`;
		const friends = window.kmprFriends && window.kmprFriends.available && typeof window.kmprFriends.invite === 'function';
		return `<p class="nq-code-big" dir="ltr">${esc(st.code)}</p>
			<div class="nq-grid2 nq-invite">
				<button type="button" class="nq-btn nq-btn--pri" data-l="copy" data-url="${esc(url)}">${ICON.link}<span>کپی لینک دعوت</span></button>
				${friends ? `<button type="button" class="nq-btn nq-btn--ghost" data-l="friends">${ICON.users}<span>دعوت دوستان</span></button>` : navigator.share ? `<button type="button" class="nq-btn nq-btn--ghost" data-l="share" data-url="${esc(url)}" data-text="${esc(text)}">اشتراک‌گذاری</button>` : ''}
				<a class="nq-btn nq-btn--ghost" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}" target="_blank" rel="noopener">تلگرام</a>
				<a class="nq-btn nq-btn--ghost" href="https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}" target="_blank" rel="noopener">واتس‌اپ</a>
			</div>`;
	};

	const lobbyScreen = (st) => {
		const isHost = st.host === room.seat;
		const on = st.pl.filter((p) => p.on);
		const opt = (key, label, choices, val) =>
			`<div class="nq-opt"><span>${label}</span><div class="nq-seg" role="group" aria-label="${label}">${choices
				.map(([v, l]) => `<button type="button" class="nq-segbtn" data-opt="${key}" data-val="${esc(v)}" aria-pressed="${String(String(val) === String(v))}" ${isHost ? '' : 'disabled'}>${esc(l)}</button>`)
				.join('')}</div></div>`;
		const cats = Object.entries(cfg.cats || { mix: 'همه' });
		showLayer(`<p class="nq-kicker">${st.pub ? 'اتاق عمومی' : 'اتاق خصوصی'} · ${fa(on.length)} از ${fa(st.max)} نفر</p>
			<p class="nq-title">${isHost ? (on.length < 2 ? 'دوستانت را دعوت کن' : 'همه آماده‌اند؟ شروع کن!') : 'منتظر شروع میزبان…'}</p>
			${inviteBlock(st)}
			<ul class="nq-lobbyl">${st.pl
				.filter((p) => !p.l)
				.map((p) => `<li class="${p.on ? '' : 'is-off'}">${avatarSvg(p.p, p.a, 28)}<span>${esc(p.n)}${p.s === room.seat ? ' (تو)' : ''}</span>${p.s === st.host ? '<em>میزبان</em>' : ''}</li>`)
				.join('')}</ul>
			${opt('rounds', 'تعداد دور', [[2, '۲'], [3, '۳'], [4, '۴']], st.rounds)}
			${opt('time', 'ثانیه هر نوبت', [[60, '۶۰'], [75, '۷۵'], [90, '۹۰']], st.time)}
			${opt('cat', 'کلمه‌ها', cats, st.cat)}
			<p class="nq-err" data-err aria-live="polite"></p>
			<div class="nq-foot">${isHost ? `<button type="button" class="nq-btn nq-btn--pri nq-btn--wide" data-l="start" ${on.length < 2 ? 'disabled' : ''}>${on.length < 2 ? 'حداقل ۲ نفر لازم است' : 'شروع بازی'}</button>` : '<p class="nq-muted nq-wait"><span class="nq-dots" aria-hidden="true"><i></i><i></i><i></i></span> میزبان بازی را شروع می‌کند</p>'}
			<button type="button" class="nq-btn nq-btn--ghost nq-btn--wide" data-l="leave">ترک اتاق</button></div>`);
	};

	const podium = (st) => {
		const rows = st.pl.filter((p) => st.sc[p.s] !== undefined).sort((a, b) => (st.sc[b.s] || 0) - (st.sc[a.s] || 0));
		const top = rows.slice(0, 3);
		const order = [1, 0, 2].filter((i) => top[i]);
		const isHost = st.host === room.seat;
		const mine = st.sc[room.seat] || 0;
		const best = rows.length ? st.sc[rows[0].s] || 0 : 0;
		showLayer(`<p class="nq-kicker">پایان بازی</p>
			<p class="nq-title">${mine > 0 && mine === best ? 'تو نقاش‌باشی شدی!' : rows[0] ? `${esc(rows[0].n)} نقاش‌باشی شد` : 'سکوی برنده‌ها'}</p>
			<p class="nq-muted">${run.hits ? `${fa(run.hits)} حدس درست داشتی؛ بهترین لحظه‌ات${run.word ? ` «${esc(run.word)}»` : ''} با ${fa(run.best)} امتیاز بود. ` : 'این بار حدس درستی نداشتی. '}${run.hits > 2 ? 'دفعه بعد کلمه سخت‌تر را بکش؛ امتیازش برای همه بیشتر است.' : 'هر چه به ذهنت رسید زود بنویس؛ اگر نزدیک باشد بازی خبرت می‌کند.'}</p>
			<div class="nq-podium">${order
				.map((i) => {
					const p = top[i];
					return `<div class="nq-pod nq-pod--${i + 1}"><div class="nq-pod__av">${avatarSvg(p.p, p.a, 44)}</div><b>${esc(p.n)}</b><span>${fa(st.sc[p.s] || 0)}</span><div class="nq-pod__bar">${fa(i + 1)}</div></div>`;
				})
				.join('')}</div>
			${rows.length > 3 ? `<ol class="nq-rest" start="4">${rows.slice(3).map((p) => `<li><span>${esc(p.n)}</span><b>${fa(st.sc[p.s] || 0)}</b></li>`).join('')}</ol>` : ''}
			<div class="nq-grid2">
				${isHost ? '<button type="button" class="nq-btn nq-btn--pri" data-l="again">دوباره با همین جمع</button>' : '<p class="nq-muted">میزبان می‌تواند دوباره شروع کند.</p>'}
				<button type="button" class="nq-btn nq-btn--ghost" data-l="leave">خروج از اتاق</button>
			</div>
			<p class="nq-err" data-err aria-live="polite"></p>
			${api.endExtras ? api.endExtras() : ''}`);
	};

	/* ---------------- state → UI ---------------- */
	let lastGuess = '';
	let prevPh = '';
	let prevTurn = -1;
	const newRun = () => ({ hits: 0, best: 0, word: '', fresh: 0 });
	let run = newRun(); // my own highlights of this game
	const isDrawer = () => room && room.st && room.st.ph === 'draw' && room.st.dr === room.seat;
	const nick = (seat) => {
		const p = room && room.st ? room.st.pl.find((x) => x.s === seat) : null;
		return p ? p.n : 'بازیکن';
	};

	const applyState = (st) => {
		const late = [];
		room.st = st;
		room.seat = st.me;
		if (st.turn !== canvasTurn) {
			strokes = new Map();
			local = null;
			canvasTurn = st.turn;
			redraw();
		}
		// My turn to draw is over (or a new one began): drop the open stroke and whatever was not sent.
		if (!(st.ph === 'draw' && st.dr === room.seat) || prevTurn !== st.turn) {
			cur = null;
			ptrId = null;
			pending = [];
		}
		const meDr = st.dr === room.seat;
		// Transitions
		if (prevPh !== st.ph || prevTurn !== st.turn) {
			if (st.ph === 'pick' && meDr) api.sfx('level');
			if (st.ph === 'pick' && (prevPh === 'lobby' || prevPh === 'over')) run = newRun();
			if (st.ph === 'draw' && !st.solo) late.push([meDr ? 'نوبت توست؛ بکش!' : `${nick(st.dr)} نقاش این نوبت است.`, 'sys']);
			if (st.ph === 'draw' && !meDr && !api.touch && layer.hidden) setTimeout(() => input.focus({ preventScroll: true }), 0);
			if (st.ph === 'reveal' && st.last) {
				const why = { time: 'وقت تمام شد', all: st.solo ? '' : 'همه حدس زدند', left: 'نقاش رفت' }[st.last.why] || '';
				const got = st.solo && st.last.gains[0];
				late.push([got ? `آفرین! «${st.last.w}» +${fa(got)}` : `کلمه «${st.last.w || '—'}» بود${why ? ` · ${why}` : ''}`, got ? 'ok' : 'reveal']);
				if (run.fresh && run.fresh === run.best) run.word = st.last.w;
				run.fresh = 0;
				if (st.last.why === 'all' && st.last.dr === room.seat) api.unlock('artist');
			}
			if (st.ph === 'over' && prevPh !== 'over') {
				const sc = st.sc[room.seat] || 0;
				const best = Math.max(0, ...Object.values(st.sc).map(Number));
				if (sc > 0 && sc === best) {
					api.unlock('podium');
					api.sfx('level');
				} else api.sfx('over');
				store.pushRecent({ type: 'match', e: api.engine, r: sc > 0 && sc === best ? 'win' : 'loss', o: '' });
				if (api.emit) api.emit('kmpr:game-over', { slug: api.engine, mode: 'online', score: sc, won: sc > 0 && sc === best, durationMs: 0 });
			}
			if (st.ph === 'pick' && prevPh === 'lobby' && st.host === room.seat && st.pl.filter((p) => p.on).length >= 3) api.unlock('host');
		}
		prevPh = st.ph;
		prevTurn = st.turn;
		api.setScore(st.sc[room.seat] || 0);
		api.hud({ level: st.ph === 'lobby' ? 0 : Math.min(st.round || 0, st.rounds), levelLabel: st.solo ? 'نقاشی' : 'دور' });

		// Layer screens
		if (!menuOpen) {
			if (st.ph === 'lobby') lobbyScreen(st);
			else if (st.ph === 'over') podium(st);
			else if (!layer.hidden) hideLayer();
		}

		renderTop();
		renderPlayers();
		renderBoardOverlay();
		const drawing = st.ph === 'draw' && meDr;
		tools.hidden = !drawing;
		root.classList.toggle('is-drawer', drawing);
		pal.hidden = !drawing;
		form.hidden = drawing;
		const guessed = st.gs.includes(room.seat);
		// While choosing, the drawer has nobody to talk to: the server keeps such lines private.
		input.disabled = drawing || (st.ph === 'pick' && meDr);
		input.placeholder = input.disabled ? 'اول کلمه‌ات را انتخاب کن' : st.ph === 'draw' && guessed ? 'درست گفتی! با بقیه برنده‌ها گپ بزن' : st.ph === 'draw' || st.solo ? 'حدست را بنویس…' : 'پیام بنویس…';
		return late;
	};

	const renderTop = () => {
		const st = room && room.st;
		if (!st) {
			wordEl.innerHTML = '';
			$('[data-round]').textContent = '';
			timerEl.hidden = true;
			return;
		}
		$('[data-round]').textContent = st.round && st.ph !== 'lobby' ? `${st.solo ? 'نقاشی' : 'دور'} ${fa(st.round)} از ${fa(st.rounds)}` : 'لابی';
		if (st.ph === 'draw' && st.word) {
			wordEl.innerHTML = `<span class="nq-word__lbl">${st.dr === room.seat ? 'بکش:' : 'کلمه:'}</span><b class="nq-word__w">${esc(st.word)}</b>`;
		} else if (st.ph === 'draw' && st.mask) {
			const cells = [...st.mask].map((c) => (c === '_' ? '<span class="nq-cell"></span>' : c === ' ' ? '<span class="nq-gap"></span>' : c === '|' ? '<span class="nq-zw"></span>' : `<span class="nq-cell is-hint">${esc(c)}</span>`)).join('');
			const n = [...st.mask].filter((c) => c !== ' ' && c !== '|').length;
			wordEl.innerHTML = `<span class="nq-mask" dir="rtl" aria-label="${fa(n)} حرف">${cells}</span><small class="nq-word__n">${fa(n)}</small>`;
		} else if (st.ph === 'pick') {
			wordEl.innerHTML = `<span class="nq-word__lbl">${st.dr === room.seat ? 'یک کلمه انتخاب کن' : 'نقاش دارد انتخاب می‌کند…'}</span>`;
		} else if (st.ph === 'reveal' && st.last) {
			wordEl.innerHTML = `<span class="nq-word__lbl">کلمه:</span><b class="nq-word__w">${esc(st.last.w || '—')}</b>`;
		} else wordEl.innerHTML = '';
		timerEl.hidden = !(st.ph === 'draw' || st.ph === 'pick' || st.ph === 'reveal');
		tickTimer();
	};
	let lastTick = 99;
	const tickTimer = () => {
		const st = room && room.st;
		if (!st || timerEl.hidden) return;
		const left = Math.max(0, Math.ceil(st.end - (Date.now() / 1000 + room.off)));
		timerEl.querySelector('[data-timer-n]').textContent = fa(left);
		const total = st.ph === 'draw' ? st.time : st.ph === 'pick' ? 15 : st.solo ? 4 : 6;
		timerEl.style.setProperty('--p', String(Math.min(1, left / total)));
		const low = st.ph === 'draw' && left <= 10;
		timerEl.classList.toggle('is-low', low);
		if (low && left < lastTick && left > 0 && left <= 5 && !st.gs.includes(room.seat)) api.sfx('type');
		lastTick = left;
	};

	const renderPlayers = () => {
		const st = room.st;
		const list = st.pl.filter((p) => !p.l).sort((a, b) => (st.sc[b.s] || 0) - (st.sc[a.s] || 0));
		$('[data-players]').innerHTML = list
			.map((p) => {
				const tags = [p.s === st.dr && (st.ph === 'draw' || st.ph === 'pick') ? `<i class="nq-tag nq-tag--dr" role="img" aria-label="نقاش">${ICON.brush}</i>` : '', st.gs.includes(p.s) ? `<i class="nq-tag nq-tag--ok" role="img" aria-label="درست حدس زد">${ICON.ok}</i>` : '', p.s === st.host ? `<i class="nq-tag" role="img" aria-label="میزبان">${ICON.host}</i>` : ''].join('');
				return `<li class="nq-pl ${p.on ? '' : 'is-off'} ${p.s === room.seat ? 'is-me' : ''} ${st.gs.includes(p.s) ? 'is-ok' : ''}">${avatarSvg(p.p, p.a, 26)}<span class="nq-pl__n">${esc(p.n)}</span>${tags}${p.bot ? '' : `<b class="nq-pl__s">${fa(st.sc[p.s] || 0)}</b>`}</li>`;
			})
			.join('');
	};

	let boverHtml = '';
	const skipBtn = $('[data-skip]');
	const renderBoardOverlay = () => {
		const st = room.st;
		let html = '';
		if (st.ph === 'pick' && st.dr === room.seat && st.ch) {
			html = `<div class="nq-pick"><p>یکی را برای کشیدن انتخاب کن</p><div class="nq-pick__row">${st.ch
				.map((c, i) => `<button type="button" class="nq-choice nq-choice--${c.df}" data-pick="${i}"><b>${esc(c.w)}</b><small>${DIFF[c.df] || ''}</small></button>`)
				.join('')}</div></div>`;
		} else if (st.ph === 'pick') {
			const p = st.pl.find((x) => x.s === st.dr);
			html = `<div class="nq-wait-card">${p ? avatarSvg(p.p, p.a, 48) : ''}<p><b>${esc(nick(st.dr))}</b> دارد کلمه انتخاب می‌کند…</p></div>`;
		} else if (st.ph === 'reveal' && st.last) {
			const gains = Object.entries(st.last.gains || {})
				.map(([s, g]) => [Number(s), g])
				.sort((a, b) => b[1] - a[1]);
			const mine = (st.last.gains || {})[room.seat] || 0;
			html = `<div class="nq-reveal"><p class="nq-reveal__w"><small>کلمه</small> ${esc(st.last.w || '—')}</p><ul>${
				st.solo
					? `<li class="${mine ? 'is-up' : ''}">${mine ? `<b>+${fa(mine)}</b><span>آفرین!</span>` : '<span>عیبی ندارد، بعدی!</span>'}</li>`
					: gains
							.filter(([, g]) => g > 0)
							.map(([s, g]) => `<li class="is-up${s === room.seat ? ' is-me' : ''}">${s === st.last.dr ? ICON.brush : ''}<span>${esc(nick(s))}</span><b>+${fa(g)}</b></li>`)
							.join('') || '<li><span>کسی حدس نزد</span></li>'
			}</ul>${st.solo ? `<button type="button" class="nq-btn nq-btn--pri" data-next>${st.round < st.rounds ? 'نقاشی بعدی' : 'نتیجه'}</button>` : ''}</div>`;
		}
		if (html !== boverHtml) bover.innerHTML = boverHtml = html; // unchanged → keep focus and pressed state
		bover.hidden = !html;
		bover.classList.toggle('is-reveal', st.ph === 'reveal');
		skipBtn.hidden = !(st.solo && st.ph === 'draw' && solo && solo.done);
	};

	/* ---------------- chat ---------------- */
	const pushLine = (html, cls = '') => {
		const li = document.createElement('li');
		li.className = `nq-msg ${cls}`;
		li.innerHTML = html;
		chatEl.appendChild(li);
		while (chatEl.children.length > 80) chatEl.firstElementChild.remove();
		chatEl.scrollTop = chatEl.scrollHeight;
	};
	const sysLine = (text, cls = 'sys') => pushLine(esc(text), `nq-msg--${cls}`);

	/* ---------------- drawing ---------------- */
	let strokes = new Map(); // id → { col, sz, pts: [[x,y]…] }
	let canvasTurn = -1;
	let local = null; // { turn } → I am drawing in this page session for this turn (skip echoes of my own ops)
	let nextId = 1;
	let col = 1;
	let size = 1;
	let eraser = false;
	let cur = null; // stroke being drawn
	let ptrId = null;
	let pending = []; // ops not yet sent
	let sendT = 0;
	let lastSend = 0;
	let dpr = 1;
	let scale = 1;

	const fit = () => {
		const r = canvas.getBoundingClientRect();
		if (!r.width) return;
		dpr = Math.min(2, window.devicePixelRatio || 1);
		canvas.width = Math.round(r.width * dpr);
		canvas.height = Math.round(r.height * dpr);
		scale = (r.width * dpr) / W;
		redraw();
	};
	const paintStroke = (s, from = 0, g = ctx) => {
		const p = s.pts;
		if (!p.length) return;
		g.strokeStyle = COLORS[s.col] || '#16120f';
		g.fillStyle = g.strokeStyle;
		g.lineWidth = SIZES[s.sz] || 9;
		g.lineCap = 'round';
		g.lineJoin = 'round';
		if (p.length === 1) {
			g.beginPath();
			g.arc(p[0][0], p[0][1], g.lineWidth / 2, 0, Math.PI * 2);
			g.fill();
			return;
		}
		// Quadratic smoothing through segment midpoints (incremental from index `from`).
		g.beginPath();
		const start = Math.max(1, from);
		const m0 = start === 1 ? p[0] : [(p[start - 2][0] + p[start - 1][0]) / 2, (p[start - 2][1] + p[start - 1][1]) / 2];
		g.moveTo(m0[0], m0[1]);
		for (let i = start; i < p.length; i++) {
			const mid = [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2];
			g.quadraticCurveTo(p[i - 1][0], p[i - 1][1], mid[0], mid[1]);
		}
		g.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
		g.stroke();
	};
	const withT = (fn) => {
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		fn();
	};
	const redraw = () => {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = COLORS[0];
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		withT(() => strokes.forEach((s) => paintStroke(s)));
	};

	const applyOps = (str) => {
		let full = false;
		const touched = [];
		for (const op of String(str).split(';')) {
			if (!op) continue;
			const t = op[0];
			if (t === 'x') {
				strokes.clear();
				full = true;
				continue;
			}
			const nums = op.slice(1).split(',').map(Number);
			const id = nums[0];
			if (t === 'u') {
				strokes.delete(id);
				full = true;
			} else if (t === 'p') {
				const s = { col: nums[1] | 0, sz: nums[2] | 0, pts: [[nums[3], nums[4]]] };
				for (let i = 5; i + 1 < nums.length; i += 2) {
					const l = s.pts[s.pts.length - 1];
					s.pts.push([l[0] + nums[i], l[1] + nums[i + 1]]);
				}
				strokes.set(id, s);
				touched.push([s, 0]);
			} else if (t === 'a') {
				const s = strokes.get(id);
				if (!s) continue;
				const from = s.pts.length;
				for (let i = 1; i + 1 < nums.length; i += 2) {
					const l = s.pts[s.pts.length - 1];
					s.pts.push([l[0] + nums[i], l[1] + nums[i + 1]]);
				}
				touched.push([s, from]);
			}
			nextId = Math.max(nextId, id + 1);
		}
		if (full) redraw();
		else withT(() => touched.forEach(([s, from]) => paintStroke(s, from)));
	};

	const applyEvents = (ev) => {
		let sawStroke = false;
		for (const e of ev) {
			const [, k, seat, d, vis] = e;
			if (k === 's') {
				sawStroke = true;
				if (seat === room.seat && local && local.turn === canvasTurn) continue; // my own echo
				applyOps(d);
			} else if (k === 'c') pushLine(`<b>${esc(nick(seat))}:</b> ${esc(d)}`, vis ? 'nq-msg--private' : seat === room.seat ? 'nq-msg--me' : '');
			else if (k === 'g') pushLine(`<b>${esc(nick(seat))}</b> درست حدس زد!${seat === room.seat ? ` +${fa(d)}` : ''}`, 'nq-msg--ok');
			else if (k === 'j') pushLine(`<b>${esc(d || nick(seat))}</b> وارد اتاق شد`, 'nq-msg--sys');
			else if (k === 'l') pushLine(`<b>${esc(nick(seat))}</b> از اتاق رفت`, 'nq-msg--sys');
		}
		lastHadStrokes = sawStroke;
	};

	const toLogical = (e) => {
		const r = canvas.getBoundingClientRect();
		return [Math.round(((e.clientX - r.left) / r.width) * W), Math.round(((e.clientY - r.top) / r.height) * H)].map((v, i) => Math.max(0, Math.min(i ? H : W, v)));
	};
	/* Pending ops: { id, col, sz, pts } new stroke · { id, from, pts } more points · { id, all } whole stroke again · { s } raw. */
	const queueOp = (op) => {
		pending.push(op);
		flushSoon();
	};
	const flushSoon = () => {
		if (sendT) return;
		const wait = Math.max(0, SEND_MS - (Date.now() - lastSend));
		sendT = setTimeout(flush, wait);
	};
	const deltas = (from, pts) => pts.map((p, i) => `,${p[0] - (i ? pts[i - 1] : from)[0]},${p[1] - (i ? pts[i - 1] : from)[1]}`).join('');
	const encode = (o) => {
		if (o.s) return [o.s];
		if (o.from) return [`a${o.id}${deltas(o.from, o.pts)}`];
		const st = o.all ? strokes.get(o.id) : o;
		if (!st) return [];
		const out = [`p${o.id},${st.col},${st.sz},${st.pts[0]}${deltas(st.pts[0], st.pts.slice(1, OP_PTS))}`];
		for (let i = OP_PTS; i < st.pts.length; i += OP_PTS) out.push(`a${o.id}${deltas(st.pts[i - 1], st.pts.slice(i, i + OP_PTS))}`);
		return out;
	};
	const flush = async () => {
		sendT = 0;
		if (!pending.length || !room || room.solo) return;
		if (qBusy) return flushSoon();
		// The server takes at most 6000 characters per request; the rest waits for the next one.
		const ops = [];
		const sent = [];
		for (let len = 0; pending.length; ) {
			const part = encode(pending[0]);
			const n = part.join(';').length + 1;
			if (sent.length && len + n > 5500) break;
			len += n;
			ops.push(...part);
			sent.push(pending.shift());
		}
		if (pending.length) setTimeout(flushSoon, 0);
		if (!ops.length) return;
		lastSend = Date.now();
		const turn = canvasTurn;
		const res = await act('draw', { ops: ops.join(';'), turn });
		if ((res && (res.ok || !['net', 'rate', 'busy'].includes(res.code))) || turn !== canvasTurn || !isDrawer()) return;
		// Not delivered (or the answer got lost): send those strokes again as a whole — «p» with a known id replaces it.
		const again = new Set();
		const redo = [];
		for (const o of sent) {
			if (o.s) redo.push(o);
			else if (!again.has(o.id)) {
				again.add(o.id);
				redo.push({ id: o.id, all: true });
			}
		}
		pending = [...redo, ...pending.filter((o) => o.s || !again.has(o.id))];
		flushSoon();
	};
	const addPoint = (pt) => {
		const s = cur;
		const last = s.pts[s.pts.length - 1];
		if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < MIN_DIST) return false;
		s.pts.push(pt);
		grow(last, pt);
		return true;
	};
	// Append to the pending op of this stroke, or open one that continues from the last sent point.
	const grow = (last, pt) => {
		const op = pending[pending.length - 1];
		if (pending.some((o) => o.all && o.id === cur.id)) return flushSoon(); // a queued whole-stroke resend already covers this point
		if (op && op.id === cur.id && op.pts && op.pts.length < OP_PTS) op.pts.push(pt);
		else pending.push({ id: cur.id, from: last, pts: [pt] });
		flushSoon();
	};
	const down = (e) => {
		if (!isDrawer() || ptrId !== null) return;
		e.preventDefault();
		ptrId = e.pointerId;
		try {
			canvas.setPointerCapture(e.pointerId);
		} catch (err) {
			/* ignore */
		}
		local = { turn: canvasTurn };
		const pt = toLogical(e);
		cur = { id: nextId++, col: eraser ? 0 : col, sz: eraser ? 3 : size, pts: [pt] };
		strokes.set(cur.id, cur);
		queueOp({ id: cur.id, col: cur.col, sz: cur.sz, pts: [pt] });
		withT(() => paintStroke(cur));
	};
	const move = (e) => {
		if (e.pointerId !== ptrId || !cur) return;
		e.preventDefault();
		const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
		const from = cur.pts.length;
		for (const ce of list.length ? list : [e]) addPoint(toLogical(ce));
		if (cur.pts.length > from) withT(() => paintStroke(cur, from));
	};
	const up = (e) => {
		if (e.pointerId !== ptrId) return;
		ptrId = null;
		if (cur) {
			const pt = toLogical(e);
			const last = cur.pts[cur.pts.length - 1];
			if (pt[0] !== last[0] || pt[1] !== last[1]) {
				cur.pts.push(pt);
				grow(last, pt);
				withT(() => paintStroke(cur, cur.pts.length - 1));
			}
		}
		cur = null;
		flushSoon();
	};
	const undo = () => {
		if (!isDrawer()) return;
		const ids = [...strokes.keys()];
		const id = ids[ids.length - 1];
		if (id === undefined) return;
		strokes.delete(id);
		if (cur && cur.id === id) cur = null; // Ctrl+Z while the pen is still down
		local = { turn: canvasTurn };
		queueOp({ s: `u${id}` });
		redraw();
	};
	const clearAll = () => {
		if (!isDrawer() || !strokes.size) return;
		strokes.clear();
		cur = null;
		local = { turn: canvasTurn };
		queueOp({ s: 'x' });
		redraw();
	};
	const syncTools = () => {
		root.style.setProperty('--nq-pen', COLORS[col]);
		tools.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(!eraser && Number(b.dataset.size) === size)));
		tools.querySelector('[data-t="eraser"]').setAttribute('aria-pressed', String(eraser));
		pal.querySelectorAll('[data-col]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.col) === col && !eraser)));
	};
	syncTools();

	/* ---------------- solo: the robot draws, you guess ---------------- */
	const soloView = (ph, last = null) => {
		const [name, [df]] = solo.list[solo.i];
		const word = name.split('|')[0];
		let n = 0;
		const p = store.player;
		return {
			solo: true,
			ph,
			me: 0,
			host: -1,
			dr: 1,
			round: solo.i + 1,
			rounds: solo.list.length,
			turn: solo.i + 1,
			time: solo.T,
			end: Date.now() / 1000 + solo.left,
			gs: last && last.gains[0] ? [0] : [],
			sc: { 0: solo.score },
			pl: [
				{ s: 0, n: p.nickname || 'تو', a: p.avatar || { style: 'blocks', hue: 32 }, p: p.hash || p.id, on: true },
				{ s: 1, n: 'ربات نقاش', a: { style: 'bot', hue: 170 }, p: 'bot', on: true, bot: true },
			],
			mask: [...word].map((c) => (c === ' ' ? ' ' : c === '\u200c' ? '|' : solo.hint.includes(n++) ? c : '_')).join(''),
			df,
			last,
		};
	};
	const startSolo = () => {
		dropRoom(true);
		setUrl('');
		const g = store.game(api.engine);
		const seen = g.sd || [];
		const bag = shuffle(Object.entries(DOODLES)).sort((a, b) => seen.includes(a[0]) - seen.includes(b[0]));
		const tier = (d, n) => bag.filter((x) => x[1][0] === d).slice(0, n);
		const list = [...tier(0, 3), ...tier(1, 3), ...tier(2, 2)];
		g.sd = [...list.map((x) => x[0]), ...seen].slice(0, 20);
		store.save();
		solo = { list, i: -1, score: 0, wins: 0, miss: '', fast: null, paused: false };
		room = { solo: true, seat: 0, off: 0, st: null };
		run = newRun();
		canvasTurn = prevTurn = -1;
		prevPh = '';
		chatEl.innerHTML = '';
		input.value = '';
		hideLayer();
		api.setMode({ type: 'solo' });
		started = false;
		api.begin();
		sysLine('ربات دارد می‌کشد؛ هر وقت شناختی، اسمش را بنویس.', 'sys');
		nextDoodle();
		let t0 = performance.now();
		const step = (t) => {
			raf = requestAnimationFrame(step);
			const dt = Math.max(0, Math.min(0.1, (t - t0) / 1000));
			t0 = t;
			soloStep(solo.paused || !layer.hidden ? 0 : dt);
		};
		raf = requestAnimationFrame(step);
	};
	const stopSolo = () => {
		cancelAnimationFrame(raf);
		solo = null;
	};
	const nextDoodle = () => {
		if (!solo) return;
		if (solo.i + 1 >= solo.list.length) return endSolo();
		const s = solo;
		s.i++;
		s.T = s.left = SOLO_T[s.i];
		s.all = sketch(s.list[s.i][1][1]);
		s.total = s.all.reduce((n, q) => n + q.pts.length, 0);
		s.at = 0;
		s.done = false;
		s.hint = [];
		applyState(soloView('draw'));
	};
	const soloStep = (dt) => {
		const s = solo;
		s.left -= dt;
		room.st.end = Date.now() / 1000 + s.left;
		if (!dt) return;
		if (room.st.ph === 'reveal') return s.left <= 0 ? nextDoodle() : undefined;
		const gone = 1 - s.left / s.T;
		// Ink: reach the point the pen should be at by now.
		const goal = Math.min(s.total, Math.ceil(s.total * (gone / 0.5)));
		if (s.at < goal) {
			let base = 0;
			withT(() => {
				s.all.forEach((q, id) => {
					const have = Math.max(0, Math.min(q.pts.length, s.at - base));
					const want = Math.max(0, Math.min(q.pts.length, goal - base));
					base += q.pts.length;
					if (want <= have) return;
					if (!have) strokes.set(id, { col: q.col, sz: q.sz, pts: [] });
					const live = strokes.get(id);
					for (let i = have; i < want; i++) live.pts.push(q.pts[i]);
					paintStroke(live, have);
				});
			});
			s.at = goal;
		}
		const word = s.list[s.i][0].split('|')[0].replace(/[ \u200c]/g, '');
		const max = Math.min(word.length <= 3 ? 1 : word.length <= 6 ? 2 : 3, word.length - 2);
		const want = Math.min(max, [0.45, 0.65, 0.82].filter((x) => gone >= x).length);
		if (s.left <= 0) return revealDoodle(0);
		if (s.hint.length < want) {
			s.hint.push(pick([...word].map((_, i) => i).filter((i) => !s.hint.includes(i))));
			applyState(soloView('draw'));
		} else if (!s.done && s.at >= s.total) {
			s.done = true;
			skipBtn.hidden = false;
		}
	};
	const revealDoodle = (pts) => {
		const s = solo;
		const word = s.list[s.i][0].split('|')[0];
		const secs = s.T - s.left;
		if (pts) {
			s.wins++;
			s.score += pts;
			if (!s.fast || secs < s.fast.secs) s.fast = { word, secs };
			hitFx(pts);
		} else {
			s.miss = word;
			api.sfx('wrong');
		}
		const why = s.left <= 0 ? 'time' : 'all';
		// Show the finished picture, whatever was still missing.
		s.all.forEach((q, id) => strokes.set(id, q));
		redraw();
		s.left = 4;
		applyState(soloView('reveal', { w: word, dr: 1, why, gains: { 0: pts } })).forEach((l) => sysLine(...l));
	};
	const soloGuess = (text) => {
		const [name, [df]] = solo.list[solo.i];
		const g = norm(text);
		if (!g) return;
		const all = name.split('|').map(norm);
		if (all.includes(g)) return revealDoodle(40 + Math.round((160 * solo.left) / solo.T) + df * 10);
		pushLine(`<b>${esc(room.st.pl[0].n)}:</b> ${esc(text)}`, 'nq-msg--me');
		if (all.some((w) => w.length >= 3 && lev(g, w) <= (w.length >= 7 ? 2 : 1))) near();
		else api.sfx('type');
	};
	const endSolo = () => {
		const s = solo;
		const n = s.list.length;
		dropRoom(false);
		const tip = s.wins === n ? 'هیچ‌کدام از دستت در نرفت؛ حالا دوستانت را به یک اتاق آنلاین دعوت کن.' : s.wins ? `«${s.miss}» از دستت در رفت؛ لازم نیست صبر کنی نقاشی کامل شود، زود حدس بزن.` : 'از نیمه وقت، حرف‌های راهنما بالای صفحه می‌آیند؛ دفعه بعد از آن‌ها کمک بگیر.';
		api.over({ score: s.score, meta: { result: s.wins > n / 2 ? 'win' : 'loss', summary: `${fa(s.wins)} نقاشی از ${fa(n)} تا را شناختی${s.fast ? `؛ سریع‌ترین «${s.fast.word}» در ${fa(Math.max(1, s.fast.secs))} ثانیه` : ''}. ${tip}` } });
	};

	/* ---------------- events ---------------- */
	L.on(canvas, 'pointerdown', down);
	L.on(canvas, 'pointermove', move);
	L.on(canvas, 'pointerup', up);
	L.on(canvas, 'pointercancel', up);
	L.on(canvas, 'touchstart', (e) => e.cancelable && e.preventDefault(), { passive: false });
	L.on(canvas, 'touchmove', (e) => e.cancelable && e.preventDefault(), { passive: false });
	L.on(canvas, 'contextmenu', (e) => e.preventDefault());

	L.on(tools, 'click', (e) => {
		const b = e.target.closest('[data-t]');
		if (!b) return;
		const t = b.dataset.t;
		if (t === 'size') {
			size = Number(b.dataset.size);
			eraser = false;
		} else if (t === 'eraser') eraser = !eraser;
		else if (t === 'undo') undo();
		else if (t === 'clear') clearAll();
		syncTools();
		api.sfx('click');
	});
	L.on(pal, 'click', (e) => {
		const b = e.target.closest('[data-col]');
		if (!b) return;
		col = Number(b.dataset.col);
		eraser = false;
		syncTools();
	});
	const pickWord = async (i) => {
		const btns = bover.querySelectorAll('[data-pick]');
		if (!btns[i] || btns[i].disabled) return;
		btns.forEach((x) => (x.disabled = true));
		api.sfx('click');
		const res = await act('pick', { i });
		if (!res || !res.ok) btns.forEach((x) => (x.disabled = false));
	};
	L.on(bover, 'click', (e) => {
		const b = e.target.closest('[data-pick]');
		if (b) pickWord(Number(b.dataset.pick));
		else if (e.target.closest('[data-next]')) nextDoodle();
	});
	L.on(skipBtn, 'click', () => solo && room.st.ph === 'draw' && revealDoodle(0));
	L.on(form, 'submit', async (e) => {
		e.preventDefault();
		const text = input.value.trim().slice(0, 60);
		if (!room || !room.st || !layer.hidden) return;
		if (solo && room.st.ph === 'reveal') return nextDoodle();
		if (!text) return;
		input.value = '';
		lastGuess = text;
		if (solo) return soloGuess(text);
		const res = await act('guess', { text });
		if (res && !res.ok && ['net', 'rate', 'busy'].includes(res.code) && !input.value) {
			input.value = text; // not delivered: do not make them type it again
			sysLine(res.code === 'rate' ? 'کمی آهسته‌تر! چند ثانیه صبر کن و دوباره بفرست.' : 'نرسید؛ دوباره بفرست.', 'err');
		}
	});
	L.on(document, 'keydown', (e) => {
		if (e.target.closest && e.target.closest('input') || !layer.hidden) return;
		const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
		if (n && !bover.hidden) pickWord(Number(n[1]) - 1);
		if (!isDrawer()) return;
		if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
			e.preventDefault();
			undo();
		} else if (n) {
			size = Number(n[1]) - 1;
			eraser = false;
			syncTools();
		} else if (e.code === 'KeyE' && !e.ctrlKey && !e.metaKey) {
			eraser = !eraser;
			syncTools();
		}
	});
	L.on(layer, 'click', async (e) => {
		const b = e.target.closest('[data-l],[data-opt]');
		if (!b) return;
		if (b.dataset.opt) {
			act('opts', { [b.dataset.opt]: b.dataset.val });
			return;
		}
		const l = b.dataset.l;
		if (l === 'create') create(false);
		else if (l === 'quick') create(true);
		else if (l === 'solo') startSolo();
		else if (l === 'back') resumeRoom();
		else if (l === 'leave') exitRoom(true);
		else if (l === 'start') act('start');
		else if (l === 'again') act('again');
		else if (l === 'copy') {
			try {
				await navigator.clipboard.writeText(b.dataset.url);
				api.toast('لینک دعوت کپی شد؛ برای دوستانت بفرست');
			} catch (err) {
				window.prompt('لینک دعوت:', b.dataset.url);
			}
		} else if (l === 'share') {
			navigator.share({ title: 'نقاش‌باشی', text: b.dataset.text, url: b.dataset.url }).catch(() => {});
		} else if (l === 'friends') {
			try {
				window.kmprFriends.invite(api.engine, room.code);
			} catch (err) {
				/* ignore */
			}
		}
	});
	L.on(layer, 'submit', (e) => {
		if (!e.target.matches('[data-l-join]')) return;
		e.preventDefault();
		join(e.target.code.value);
	});
	L.on(document, 'visibilitychange', () => {
		if (!document.hidden) poll();
	});

	// Keep the guess box above the on-screen keyboard (iOS keeps the layout viewport; pad by the difference).
	const vv = window.visualViewport;
	const onVV = () => {
		const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
		root.style.setProperty('--nq-kb', `${kb > 60 ? kb : 0}px`);
		root.classList.toggle('is-kb', kb > 60 || (document.activeElement === input && window.innerHeight < 560));
	};
	if (vv) L.on(vv, 'resize', onVV);
	L.on(input, 'focus', () => setTimeout(onVV, 250));
	L.on(input, 'blur', () => setTimeout(onVV, 250));

	const ro = new ResizeObserver(() => {
		fit();
		paintHero();
	});
	ro.observe(root);
	const clock = setInterval(tickTimer, 250);

	// Test/debug hook (read-only snapshot).
	stage.kmprDebug = {
		get st() {
			return room && room.st;
		},
		get room() {
			return room && { code: room.code, seat: room.seat, cur: room.cur, v: room.v };
		},
		get strokes() {
			return strokes.size;
		},
		get solo() {
			return solo && { ...solo, word: solo.list[solo.i][0].split('|')[0] };
		},
		DOODLES,
		sketch,
		get points() {
			let n = 0;
			strokes.forEach((s) => (n += s.pts.length));
			return n;
		},
		stats,
	};

	api._matchUI = {
		levels: [],
		ended: () => !!room && (room.solo ? !solo : !!room.st && room.st.ph === 'over'),
		quit: () => {
			if (!room) return;
			dropRoom(true);
			setUrl('');
		},
		open: () => showMenu(),
		create: () => create(false),
		quick: () => (cfg.on && cfg.pub ? create(true) : showMenu()),
	};

	return {
		noAutoPause: true,
		start(opts = {}) {
			if (opts.join) {
				if (room && room.code === opts.join) return resumeRoom();
				showMenu(opts.join);
				if (cfg.on && store.player.nickname) join(opts.join);
				return;
			}
			if (room && !room.solo) return resumeRoom(); // «شروع دوباره» in a live room = stay in it
			dropRoom(false);
			if (opts.mode && opts.mode.type === 'solo' && !opts.restoring) return startSolo();
			api.setMode(null);
			showMenu();
		},
		pause() {
			if (solo) solo.paused = true;
		},
		resume() {
			if (solo) solo.paused = false;
		},
		destroy() {
			alive = false;
			clearTimeout(pollT);
			clearTimeout(sendT);
			stopSolo();
			clearInterval(clock);
			ro.disconnect();
			L.off();
			root.remove();
			delete stage.kmprDebug;
		},
	};
}
