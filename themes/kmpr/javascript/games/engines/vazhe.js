/**
 * «واژه روز» — one five-letter Persian word a day, the same for everybody (Tehran date), six guesses.
 * Modes: today (kept in localStorage `kmpr_vazhe_v1`, survives reloads) and free practice (words in a row until a miss).
 * The answer list is only lightly encoded so it cannot be read at a glance in the bundle; any five letters are accepted
 * as a guess (no guess dictionary), apart from obvious junk.
 */
import { CATALOG } from '../catalog.js';
import { fa, esc, listeners } from '../lib/util.js';

export const achievements = CATALOG.vazhe.achievements;

const ABC = 'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';
// Symbol n = (index of the letter in ABC + «آ») + word·7 + position·11 + 5 (mod 33) → a–z, A–G.
// Append new words at the end only: the position in the list decides the day.
const DATA =
	'DmdDogfexoFArwisciAsxlrDgtqGdnopmotkzkkzClrhdDvrFFmhhjDsddzyrFhGpafCCrFBeymgzFqtuDvsjqEpvmBipxnFgFFnhBFBjdFkqAyazicCixxclcEriwrenDeBlapmbqxfdCCdxfrnkqfgeDzBDypoxfDFcdyafjutbjbACttzfpppbmgFzjhGGpDoueodqtfvtaspgdqqynkdsjjyhwfByfBixmwwwixFkApmiqajemhpbBEdmeaxfckniCytoeufnvtzfGnBaixqCAAyfirzntsuspawdawxGpDBifBvaDeGugwgyGreBhyzGhuoFeuqdfrpbzkynfimtAnpebjeolfDsydGpzpodytitBuGnvdDsfDkBuBfbtdgoffgmkeDEECdjqeekfaazqzDqwACEmebwkeibElAgsasFhwtCemjfwqziEAvBjwtFFquecpvdlnspvasEfCjEsflvkkqrkjoCguythCyDFuGoufzovbfuAAymBhpqAqcvulAkowfBihakdqokqDwbuordCocobnGumtbCoryGBAmgtsyrdeDeqaaFlFrwioxtDkzFtkgvhjegegwtlntbjbFzubrzfzhemizEAtwsuentqEladCwuifFkdGArlEaynoegzGnnzaxuuzhFbzBnGnmnuwEtrfAGhihshlagpofsofzogdEwilDbdrgaDvcFFdezfpkEqEsFExfeggCEtElAtgnwlrtmldDGzEjxgGlaGvonkhnkslgwxsdsjdttsuDCvipznEdwjFFlnFahaFEhlucgevbiwwGdsuerpjaayuonkuCmDrxiBqxDkuntfpyzqjwGyazawkfEfDtvdldyAvtBjcCCoBywcixnFdxrfazyjmmmeaCeCbAmessowyzuslhDACGExzgvvkngmjgmqucztofFqrfBtBqChxpngtuewjwebByDzzlCdsiegzzFlevevviACpFAnqydCvsAgBBjinnsxBukEkbzBppBpazzagkonfzxvooumvctkEgkFcelylkmqkhhffrldGpptmjcrzfFwAAbmwEhemqbshCiodgBDvvnbrwsAztdjccgzsbErBzCetbGdiElimDeanhFFhwlucvhaooAvlvmCvEevghzBwncyzyiBcmjgblhubkAzAktzuyscEoawlAnmfhnotBoupwtvkwbhCrenacCxsFurzciBsrvrcFiiqFtAnfcgkbauufwhmGhBhzgbijGeukADoatFntxwdsyBmEBttxxEpaFCdqspsnevolrFxEqDvgzAbrneCiGlcwnvcFBBcGjGjxtovflemembsyiCBhFpwpBewFfwsvsBEAGzxwEtvkwerxdyjynkjqyhpnzkqwrqpxylfnCfDifeAnrfwtBhfyAAlodboevkhipybApurnppvjcDDqmfutxxikCEAwkuwekxlafuAlhqqezzwFgkqchvlsplzsnnodfjjrgvzBCtnbbvbtoiiBCpmyqcjwBcdsuvnimodCpkroDuGACbDkscieuehGsxttyeDevDGtogfhpfDnodAjqxzhnBuEoxseyyegvmCcChvfnzpDdFBvifsqaexFkjtxeopusptyCiwCbhmqefmCpolvuqslCvpxBjjwCgjoBydmwknCsEnbnletvDaeyBdAsFbbDbhnrqDmoDkcrodrnaeByfEkeujeznwEqvAECvFAjmEadAAcEzwAlFsBdsyFFgzDGiAGteijgmntljvxodszBxBBBmcxcpiryioqyplvoawwnGDszkzhgzlkizkpzgynwBwnaCborDvtoufrpxBmyEAjtBtfAyqAqxaxgpkkpCuioAyottigerjjfvnacFFDvFfBvjyAqdvBBcCirkdvnAAwBnsGzGnftGzFaAvgCllCAaomcchgbjsFhogqdiectGpFtrrqsjlnaaaiaDxceherzeFDGvEtsCyvmAAclwohglhgerjfBpkBkrnrgtiuFsAqBAzljjDzhErnbmdywttkggyFeuowwqzphcstroovocxvefbtnfAAuaibxFetaBsqyzAhxExGvEndltgCnachvlyhbFdqmzurhGEcchEuqjheeDzyguyxzlziojrbjeixgcnmApFsFqunbGupjFmiiBpymkoyAttFuEppbmlsFikshfjigdkxpEtvBcenCbdnachkrFerrBrzyzEpvDGgtzeAAAbjfEdBaaudhAvdfusyudchyrvhphlcjtBujgbBGBxrdmfDjdnAdqaBccyoaeaFhfzDcFAbbfmGfiqrxlrwBzBwDzDnBdiFwEoprbBxnCutzecpkclhbCikftftjvpobxkcvkwcwypciachauAjnpjDqfxDrvmaearfplacmiqDlashtsyhDknbcGGErvlkeCpwnztofkqGDfoBadyfzkxoEqweeFpvaEdGlxEszbsmdilnvzkGCyuCADDawfucumackzunmsggsjCiiBzfkueuuwAoaqzhnxvAhvmkktDjrpCGqygcykFxyxpifojCbhtmrtplgmlAbEuwBlFvhmmAnEgxFvkAthFDCrGnGdncoDdqAvoBicpilbpunjcqjbuljwygsCybjBcEezDlfvDkGxCijgtFCBGahcjfiqCFmueeevkEdpzulseFdwqFfqsBspimdEduEfEDxcrhvfuragemjjpCwkofrymyBftzzahftcykdBlrohtaBBbzvpcvvlgslCbokaclBlyfACvtqqqBnFDvrbAiEmuppxzuhurfavyGGmfCmtswkqFgushBjDwCrujDmClBqobsgmslCltiAFpvhdcaawbnoEptbdmxpakGxwGneeunoikruqurltfBjbbAAGawuCphEbcFsqajzbzsvBzgvzmFyrihhmhempcqquxACszvcqGqexAGnqmFioDyGjAzluujkcxDEeCCFmvkGayGAing';
const COUNT = DATA.length / 5;
const FIRST_DAY = 20809; // Tehran day number of word 1 (2026-12-22)
const DAY = 864e5;
const TEHRAN = 126e5; // UTC+3:30
const ROWS = 6;
const KEY = 'kmpr_vazhe_v1';
const DAY_PTS = [1000, 900, 800, 700, 600, 500];
const FREE_PTS = [400, 350, 300, 250, 200, 150];
const MAX_SCORE = 20000;

/* ---------- pure logic ---------- */
const mod = (a, n) => ((a % n) + n) % n;
/** Word i as people write it (with «آ»). */
const wordAt = (i) => {
	const S = ABC + 'آ';
	let out = '';
	for (let k = 0; k < 5; k++) {
		const c = DATA.charCodeAt(i * 5 + k);
		out += S[mod((c > 96 ? c - 97 : c - 39) - i * 7 - k * 11 - 5, 33)];
	}
	return out;
};
/** One typed character → one of the 32 letters, or ''. */
const letter = (ch) => {
	const c = { آ: 'ا', أ: 'ا', إ: 'ا', ٱ: 'ا', ي: 'ی', ى: 'ی', ئ: 'ی', ك: 'ک', ؤ: 'و', ة: 'ه', ۀ: 'ه' }[ch] || ch;
	return c.length === 1 && ABC.includes(c) ? c : '';
};
const norm = (w) => [...w].map(letter).join('');
/** c = right place, p = elsewhere, a = not in the word (each answer letter is used up once). */
const mark = (guess, ans) => {
	const out = ['a', 'a', 'a', 'a', 'a'];
	const left = {};
	for (let i = 0; i < 5; i++) {
		if (guess[i] === ans[i]) out[i] = 'c';
		else left[ans[i]] = (left[ans[i]] || 0) + 1;
	}
	for (let i = 0; i < 5; i++) {
		if (out[i] === 'a' && left[guess[i]]) {
			out[i] = 'p';
			left[guess[i]]--;
		}
	}
	return out.join('');
};
const junk = (g) => new Set(g).size < 3 || /(.)\1\1/.test(g);
const tehranDay = (now = Date.now()) => Math.floor((now + TEHRAN) / DAY);
const dayIndex = (day) => mod(day - FIRST_DAY, COUNT);
const count = (str, c) => str.split(c).length - 1;

/* ---------- saved data ---------- */
const load = () => {
	let d = null;
	try {
		d = JSON.parse(localStorage.getItem(KEY) || 'null');
	} catch (e) {
		/* private mode */
	}
	d = d && typeof d === 'object' ? d : {};
	const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
	return {
		day: num(d.day),
		g: Array.isArray(d.g) ? d.g.filter((w) => typeof w === 'string' && norm(w) === w && w.length === 5).slice(0, ROWS) : [],
		end: num(d.end), // 1 = found, 2 = missed
		sub: num(d.sub), // the end screen was shown for this day
		streak: num(d.streak),
		max: num(d.max),
		last: num(d.last),
		dist: Array.from({ length: ROWS }, (_, i) => num(d.dist && d.dist[i])),
		lost: num(d.lost),
		train: num(d.train),
		seen: Array.isArray(d.seen) ? d.seen.filter(Number.isInteger).slice(-80) : [],
		kb: d.kb === 'abc' || d.kb === 'std' ? d.kb : '',
	};
};
const save = (st) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(st));
	} catch (e) {
		/* quota / private mode: the round still works */
	}
};

/* ---------- keyboard ---------- */
const LAYOUT = {
	abc: ['ابپتثجچح', 'خدذرزژسش', 'صضطظعغفق', 'کگلمنوهی'],
	std: ['ضصثقفغعهخحجچ', 'شسیبلاتنمکگ', 'ظطژزرذدپو'],
};
// Physical keys when the system keyboard is not Persian (standard Persian positions).
const CODES = {};
[['QWERTYUIOP', 'ضصثقفغعهخح'], ['ASDFGHJKL', 'شسیبلاتنم'], ['ZXCVBNM', 'ظطزرذدپ']].forEach(([en, p]) => [...en].forEach((k, i) => (CODES['Key' + k] = p[i])));
Object.assign(CODES, { BracketLeft: 'ج', BracketRight: 'چ', Semicolon: 'ک', Quote: 'گ', Comma: 'و', Backslash: 'پ', Backquote: 'ژ' });

const svg = (d, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
	help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.8v.1"/>'),
	stat: svg('<path d="M5 20v-7M12 20V4M19 20v-11"/>'),
	del: svg('<path d="M4 6h10l6 6-6 6H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM7.5 9.5l5 5M12.5 9.5l-5 5"/>'),
	kb: svg('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.1M10.2 10h.1M13.8 10h.1M17.5 10h.1M8 14h8"/>'),
	x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
	share: svg('<path d="M12 15V4M8 7.5 12 3.5l4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>', 18),
};
const LEGEND = '<span class="vz__lg" data-s="c"></span>سر جایش <span class="vz__lg" data-s="p"></span>جای دیگر <span class="vz__lg" data-s="a"></span>نیست';

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.insertAdjacentHTML(
		'beforeend',
		`<div class="vz" data-vz><div class="vz__in">
		<div class="vz__top">
			<div class="vz__tabs" role="group" aria-label="حالت بازی">
				<button type="button" data-vz-m="d">واژه امروز</button><button type="button" data-vz-m="p">تمرین آزاد</button>
			</div>
			<button type="button" class="vz__ic" data-vz-a="stat" aria-label="آمار و نتیجه">${I.stat}</button>
			<button type="button" class="vz__ic" data-vz-a="help" aria-label="راهنمای بازی">${I.help}</button>
		</div>
		<div class="vz__board" data-vz-board role="img" aria-label="جدول حدس‌ها">${Array.from({ length: ROWS }, () => `<div class="vz__row">${'<span class="vz__t"><b></b></span>'.repeat(5)}</div>`).join('')}</div>
		<p class="vz__msg" data-vz-msg></p>
		<div class="vz__kb" data-vz-kb></div>
		</div>
		<div class="vz__panel" data-vz-panel hidden></div>
		<p class="vz__sr" aria-live="polite" data-vz-live></p>
	</div>`
	);
	const root = stage.querySelector('[data-vz]');
	const $ = (q) => root.querySelector(q);
	const rows = [...$('[data-vz-board]').children];
	const msgEl = $('[data-vz-msg]');
	const kbEl = $('[data-vz-kb]');
	const panelEl = $('[data-vz-panel]');
	const shell = stage.closest('[data-game-shell]');

	let st = load();
	let s = null; // { m, d, p, over, ms, t0 }
	let panel = '';
	let kb = '';
	let keys = {};
	let clock = 0;

	/* --- timers that hold their breath while the game is paused --- */
	let jobs = [];
	const arm = (j) => {
		j.at = performance.now();
		j.id = setTimeout(() => {
			jobs = jobs.filter((x) => x !== j);
			j.fn();
		}, j.ms);
	};
	const later = (fn, ms) => {
		const j = { fn, ms };
		jobs.push(j);
		if (api.running) arm(j);
	};
	const hold = () =>
		jobs.forEach((j) => {
			if (!j.id) return;
			clearTimeout(j.id);
			j.id = 0;
			j.ms = Math.max(0, j.ms - (performance.now() - j.at));
		});
	const release = () => jobs.forEach((j) => !j.id && arm(j));
	const dropJobs = () => {
		jobs.forEach((j) => clearTimeout(j.id));
		jobs = [];
	};
	const elapsed = () => s.ms + (s.t0 ? performance.now() - s.t0 : 0);

	/* --- rounds --- */
	const newRound = (i) => {
		const word = wordAt(i);
		return { i, word, ans: norm(word), g: [], cur: '', end: 0 };
	};
	const loadDay = () => {
		const day = tehranDay();
		st = load();
		if (st.day !== day) {
			Object.assign(st, { day, g: [], end: 0, sub: 0 });
			save(st);
		}
		const r = newRound(dayIndex(day));
		r.day = day;
		r.g = st.g.slice();
		// trust the board, not the flag (another tab may have been closed mid-write)
		r.end = r.g.includes(r.ans) ? 1 : r.g.length >= ROWS ? 2 : 0;
		s.d = r;
	};
	const nextFree = () => {
		const today = tehranDay();
		let i = 0;
		for (let n = 0; n < 60; n++) {
			i = Math.floor(Math.random() * COUNT);
			// never spoil yesterday's, today's or the next weeks' daily word
			if (mod(i - dayIndex(today) + 1, COUNT) > 40 && !st.seen.includes(i)) break;
		}
		st.seen = [...st.seen, i].slice(-80);
		save(st);
		const old = s.p;
		s.p = Object.assign(newRound(i), { sc: old ? old.sc : 0, n: old ? old.n : 0 });
	};
	const R = () => (s.m === 'd' ? s.d : s.p);
	const streakNow = () => (st.last >= tehranDay() - 1 ? st.streak : 0);

	/* --- drawing --- */
	const say = (html, tone = '') => {
		msgEl.innerHTML = html;
		msgEl.dataset.tone = tone;
	};
	const hint = () => {
		const r = R();
		if (r.end === 2) say(`واژه <b>«${esc(r.word)}»</b> بود`, 'bad');
		else if (r.end) say(`آفرین! واژه <b>«${esc(r.word)}»</b> بود`, 'ok');
		else if (!r.g.length) say(r.cur ? 'پنج حرف که کامل شد، «ثبت» را بزن' : s.m === 'd' ? 'واژه پنج‌حرفی امروز چیست؟ یک حدس بنویس' : 'یک واژه پنج‌حرفی بنویس و «ثبت» را بزن');
		else if (r.g.length < 3) say(LEGEND);
		else say(r.g.length === ROWS - 1 ? 'آخرین حدس؛ با دقت!' : `حدس ${fa(r.g.length + 1)} از ${fa(ROWS)}`);
	};
	const paintKeys = () => {
		const r = R();
		const best = {};
		r.g.forEach((g) => {
			const m = mark(g, r.ans);
			for (let i = 0; i < 5; i++) if (!best[g[i]] || m[i] === 'c' || (m[i] === 'p' && best[g[i]] === 'a')) best[g[i]] = m[i];
		});
		Object.entries(keys).forEach(([k, el]) => {
			const v = best[k] || '';
			if (el.dataset.s === v) return;
			el.dataset.s = v;
			el.setAttribute('aria-label', k + { c: '، سر جایش', p: '، جای دیگر', a: '، در واژه نیست' }[v] || k);
			if (!v) el.setAttribute('aria-label', k);
		});
	};
	const paint = (flip = -1) => {
		const r = R();
		rows.forEach((row, y) => {
			const word = y < r.g.length ? r.g[y] : y === r.g.length && !r.end ? r.cur : '';
			const m = y < r.g.length ? mark(word, r.ans) : '';
			row.classList.toggle('is-now', y === r.g.length && !r.end);
			row.classList.toggle('is-flip', y === flip);
			row.classList.remove('is-win');
			[...row.children].forEach((t, x) => {
				const c = word[x] || '';
				if (t.firstChild.textContent !== c) t.firstChild.textContent = c;
				t.dataset.s = m[x] || (c ? 'w' : '');
			});
		});
		root.querySelectorAll('.vz__plaque,.vz__plus').forEach((e) => e.remove());
		if (r.end === 1 && flip < 0) plaque();
	};
	const plaque = (gain = 0) => {
		const r = R();
		const row = rows[r.g.length - 1];
		row.insertAdjacentHTML('beforeend', `<span class="vz__plaque${gain ? ' is-new' : ''}">${esc(r.word)}</span>${gain ? `<span class="vz__plus" dir="ltr">+${fa(gain)}</span>` : ''}`);
		if (gain) row.classList.add('is-win');
	};
	const hud = () => {
		if (s.m === 'd') api.hud({ level: streakNow(), levelLabel: 'روز پیاپی' });
		else api.hud({ level: s.p.n, levelLabel: 'واژه' });
	};
	const buildKeys = () => {
		const wide = kbEl.clientWidth >= 528;
		const want = st.kb || (wide ? 'std' : 'abc');
		if (want === kb && kbEl.firstChild) return;
		kb = want;
		root.dataset.kb = kb;
		const cols = LAYOUT[kb][0].length;
		kbEl.style.setProperty('--cols', cols);
		kbEl.innerHTML =
			LAYOUT[kb].map((l) => `<div class="vz__kr">${[...l].map((c) => `<button type="button" tabindex="-1" class="vz__k" data-k="${c}" aria-label="${c}"><span>${c}</span></button>`).join('')}</div>`).join('') +
			`<div class="vz__kr vz__kr--act"><button type="button" tabindex="-1" class="vz__k vz__k--s" data-k="kb" aria-label="چیدمان کیبورد: ${kb === 'abc' ? 'الفبایی؛ تغییر به چیدمان گوشی' : 'گوشی؛ تغییر به چیدمان الفبایی'}"><span>${I.kb}</span></button><button type="button" tabindex="-1" class="vz__k vz__k--ok" data-k="ok"><span>ثبت</span></button><button type="button" tabindex="-1" class="vz__k vz__k--s" data-k="del" aria-label="پاک کردن حرف"><span>${I.del}</span></button></div>`;
		keys = {};
		kbEl.querySelectorAll('[data-k]').forEach((b) => b.dataset.k.length === 1 && b.dataset.k !== '' && (keys[b.dataset.k] = b));
		// The phone layout has 12 columns: smaller keys by the player's own choice.
		if (kb === 'std' && !wide) kbEl.setAttribute('data-qc-small-ok', '');
		else kbEl.removeAttribute('data-qc-small-ok');
		if (s) paintKeys();
	};

	/* --- panels --- */
	const until = () => {
		const t = Math.max(0, Math.ceil(((tehranDay() + 1) * DAY - TEHRAN - Date.now()) / 1000));
		const two = (n) => String(n).padStart(2, '0').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
		return `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
	};
	const tick = () => {
		const el = panelEl.querySelector('[data-vz-clock]');
		if (!el) return;
		if (tehranDay() !== s.d.day) {
			el.parentNode.outerHTML = '<button type="button" class="vz__btn vz__btn--main" data-vz-a="newday">واژه تازه آماده است</button>';
			stopClock();
		} else el.textContent = until();
	};
	const stopClock = () => {
		clearInterval(clock);
		clock = 0;
	};
	const runClock = () => {
		stopClock();
		if (panelEl.querySelector('[data-vz-clock]')) clock = setInterval(tick, 1000);
	};
	const miniGrid = (r) => `<div class="vz__mini" aria-hidden="true">${r.g.map((g) => `<div>${[...mark(g, r.ans)].map((c) => `<i data-s="${c}"></i>`).join('')}</div>`).join('')}</div>`;
	const statsHtml = () => {
		const won = st.dist.reduce((a, b) => a + b, 0);
		const all = won + st.lost;
		const top = Math.max(1, ...st.dist);
		const at = s.d.end === 1 ? s.d.g.length - 1 : -1;
		const cell = (n, l) => `<div><b>${n}</b><span>${l}</span></div>`;
		return `<div class="vz__nums">${cell(fa(all), 'روز بازی')}${cell(`${fa(all ? (won / all) * 100 : 0)}٪`, 'پیدا شده')}${cell(fa(streakNow()), 'روز پیاپی')}${cell(fa(st.max), 'بهترین زنجیره')}</div>
			<div class="vz__dist" role="img" aria-label="تعداد حدس‌ها: ${st.dist.map((n, i) => `${fa(i + 1)} حدس ${fa(n)} بار`).join('، ')}">${st.dist.map((n, i) => `<div class="${i === at ? 'is-at' : ''}"><span>${fa(i + 1)}</span><i style="--w:${n / top}"><b>${fa(n)}</b></i></div>`).join('')}</div>`;
	};
	const showPanel = (kind) => {
		panel = kind;
		const x = `<button type="button" class="vz__ic vz__x" data-vz-a="close" aria-label="بستن">${I.x}</button>`;
		let html = '';
		if (kind === 'help') {
			const demo = (w, i, c) => `<div class="vz__demo" aria-hidden="true">${[...w].map((ch, k) => `<span class="vz__t" data-s="${k === i ? c : 'w'}"><b>${ch}</b></span>`).join('')}</div>`;
			html = `${x}<h3>چطور بازی کنم؟</h3><p>واژه پنج‌حرفی را با شش حدس پیدا کن. بعد از هر حدس، حرف‌ها نشانه می‌گیرند.</p>
				<div class="vz__how">${demo('باران', 0, 'c')}<p><b>سبز با تیک:</b> «ب» هست و سر جایش است.</p>${demo('مدرسه', 2, 'p')}<p><b>زرد با دو پیکان:</b> «ر» هست، ولی جای دیگر.</p>${demo('لیوان', 4, 'a')}<p><b>خاموش:</b> «ن» در واژه نیست.</p></div>
				<p class="vz__note">«آ» را با «ا» بنویس. واژه امروز برای همه یکی است و نیمه‌شب تهران عوض می‌شود.</p>
				<button type="button" class="vz__btn vz__btn--main" data-vz-a="close">فهمیدم</button>`;
		} else if (kind === 'next') {
			const r = s.p;
			html = `<h3>آفرین! در ${fa(r.g.length)} حدس</h3><p class="vz__word">${esc(r.word)}</p><p>${fa(r.n)} واژه پشت‌سرهم، ${fa(r.sc)} امتیاز. با اولین واژه‌ای که پیدا نشود تمرین تمام می‌شود.</p>
				<div class="vz__acts"><button type="button" class="vz__btn vz__btn--main" data-vz-a="next">واژه بعدی</button><button type="button" class="vz__btn" data-vz-a="finish">پایان و ثبت امتیاز</button></div>`;
		} else {
			const r = s.d;
			const done = r.end && !s.over;
			html = `${x}<div class="vz__cols${done ? '' : ' is-one'}">${
				done
					? `<div><h3>${r.end === 1 ? `امروز در ${fa(r.g.length)} حدس پیدا شد` : 'واژه امروز پیدا نشد'}</h3><p class="vz__word${r.end === 2 ? ' is-bad' : ''}">${esc(r.word)}</p>${miniGrid(r)}</div>`
					: ''
			}<div>${done ? '' : '<h3>آمار واژه روز</h3>'}${statsHtml()}${done ? `<p class="vz__count">واژه بعدی تا <b dir="ltr" data-vz-clock>${until()}</b></p>` : ''}</div></div>
				<div class="vz__acts">${done ? `<button type="button" class="vz__btn vz__btn--main" data-vz-a="share">${I.share} اشتراک نتیجه</button><button type="button" class="vz__btn" data-vz-a="free">تمرین آزاد</button>` : '<button type="button" class="vz__btn vz__btn--main" data-vz-a="close">برگشت به بازی</button>'}</div>`;
		}
		panelEl.innerHTML = `<div class="vz__card" role="dialog" aria-label="${kind === 'help' ? 'راهنما' : 'نتیجه'}">${html}</div>`;
		panelEl.hidden = false;
		const main = panelEl.querySelector('.vz__btn--main');
		if (!api.touch && main) main.focus({ preventScroll: true });
		runClock();
	};
	const closePanel = () => {
		panel = '';
		stopClock();
		panelEl.hidden = true;
		panelEl.innerHTML = '';
		stage.focus({ preventScroll: true });
	};

	/* --- share (squares only, the word stays secret) --- */
	const shareText = () => {
		const r = s.d;
		const RLM = '\u200f'; // keeps every line right-to-left like the board
		const grid = r.g.map((g) => RLM + [...mark(g, r.ans)].map((c) => ({ c: '\u{1F7E9}', p: '\u{1F7E8}', a: '\u2B1B' })[c]).join('')).join('\n');
		const run = streakNow();
		return `${RLM}واژه روز ${fa(r.day - FIRST_DAY + 1)} — ${r.end === 1 ? fa(r.g.length) : '✗'} از ${fa(ROWS)}${run > 1 ? ` · ${fa(run)} روز پیاپی` : ''}\n${grid}\n${api.sendUrl}`;
	};
	const share = async () => {
		const text = shareText();
		try {
			if (navigator.share && api.touch) {
				await navigator.share({ text });
				return api.sent();
			}
			await navigator.clipboard.writeText(text);
			api.sent();
			api.toast('<span>نتیجه کپی شد؛ برای دوستت بفرست</span>');
		} catch (e) {
			if (e && e.name === 'AbortError') return;
			const t = document.createElement('textarea');
			t.value = text;
			t.style.cssText = 'position:fixed;opacity:0;font-size:16px';
			root.appendChild(t);
			t.select();
			const ok = document.execCommand('copy');
			t.remove();
			api.toast(ok ? '<span>نتیجه کپی شد؛ برای دوستت بفرست</span>' : '<span>کپی نشد؛ مرورگر اجازه نداد</span>');
		}
	};

	/* --- end of a round --- */
	const tip = (r) => {
		const dead = new Set();
		let waste = 0;
		r.g.forEach((g) => {
			const m = mark(g, r.ans);
			[...g].forEach((c) => dead.has(c) && waste++);
			[...g].forEach((c, i) => m[i] === 'a' && !r.ans.includes(c) && dead.add(c));
		});
		if (waste > 1) return `${fa(waste)} بار سراغ حرف‌های خاموش رفتی؛ کنارشان بگذار تا حدس‌هایت بیشتر بیارزد.`;
		if (new Set(r.g[0]).size < 5) return 'حدس اول را با پنج حرف متفاوت شروع کن.';
		return 'حرف‌های پرتکرار مثل ا، ر، ی و ن را زود امتحان کن.';
	};
	const turning = (r) => {
		let best = 0;
		let at = 0;
		let prev = 0;
		r.g.forEach((g, i) => {
			const m = mark(g, r.ans);
			const v = count(m, 'c') * 2 + count(m, 'p');
			if (i < r.g.length - (r.end === 1 ? 1 : 0) && v - prev > best) [best, at] = [v - prev, i + 1];
			prev = v;
		});
		return at ? ` حدس ${fa(at)} بیشترین کمک را کرد.` : '';
	};
	const nearest = (r) => Math.max(0, ...r.g.map((g) => count(mark(g, r.ans), 'c')));
	/** Hand the score to the shell; waits until the result is readable and the run is long enough for the server. */
	const finish = (score, meta, wait = 2000) => {
		s.over = true;
		root.classList.add('is-over');
		const need = Math.max(4300, (score / 200) * 1000 + 300) - elapsed();
		later(
			() => {
				if (s.m === 'd') {
					st.sub = 1;
					save(st);
				}
				api.over({ score, meta });
			},
			Math.max(wait, need)
		);
	};
	const dayScore = (r) => (r.end === 1 ? DAY_PTS[r.g.length - 1] + Math.min(10, Math.max(0, streakNow() - 1)) * 20 : nearest(r) * 40);
	const finishDay = (wait) => {
		const r = s.d;
		const run = streakNow();
		const summary =
			r.end === 1
				? `واژه «${r.word}» در ${fa(r.g.length)} حدس پیدا شد.${turning(r)} ${run > 1 ? `${fa(run)} روز پیاپی است؛ فردا هم بیا تا زنجیره پاره نشود.` : 'فردا هم بیا و زنجیره روزهایت را بساز.'} تا آن وقت، «دوباره» تمرین آزاد را باز می‌کند.`
				: `واژه امروز «${r.word}» بود؛ ${nearest(r) ? `تا ${fa(nearest(r))} حرف درست پیش رفتی.` : 'این یکی سخت بود.'} ${tip(r)}`;
		finish(dayScore(r), { result: r.end === 1 ? 'win' : 'loss', mode: 'daily', guesses: r.g.length, summary }, wait);
	};
	const finishFree = (wait) => {
		const r = s.p;
		const summary = r.end === 2 ? `${r.n ? `${fa(r.n)} واژه پشت‌سرهم پیدا کردی؛ ` : ''}این یکی «${r.word}» بود. ${tip(r)}` : `${fa(r.n)} واژه پشت‌سرهم پیدا کردی.${turning(r)} دفعه بعد با حدس‌های کمتر، امتیاز هر واژه بیشتر می‌شود.`;
		finish(r.end === 2 && !r.n ? nearest(r) * 20 : r.sc, { result: r.n ? 'win' : 'loss', mode: 'practice', words: r.n, summary }, wait);
	};
	const settle = () => {
		const r = R();
		const flipMs = api.reducedMotion ? 200 : 1050;
		later(() => {
			paintKeys();
			hint();
			const m = mark(r.g[r.g.length - 1], r.ans);
			$('[data-vz-live]').textContent = [...r.g[r.g.length - 1]].map((c, i) => `${c}: ${{ c: 'سر جایش', p: 'جای دیگر', a: 'نیست' }[m[i]]}`).join('، ') + (r.end === 2 ? `. واژه ${r.word} بود` : '');
			if (r.end !== 1) {
				if (r.end) api.sfx('hurt');
				return;
			}
			api.sfx('level');
			const gain = s.m === 'd' ? dayScore(r) : r.gain;
			api.setScore(s.m === 'd' ? gain : r.sc);
			hud();
			plaque(gain);
			api.unlock('first');
			if (r.g.length <= 3) api.unlock('three');
			if (s.m === 'd') {
				if (st.streak >= 3) api.unlock('streak3');
				if (st.streak >= 7) api.unlock('streak7');
			} else if (st.train >= 10) api.unlock('train10');
		}, flipMs);
		if (!r.end) return;
		if (s.m === 'd') finishDay(flipMs + 1900);
		else if (r.end === 2) finishFree(flipMs + 2200);
		else {
			s.wait = true;
			later(() => {
				s.wait = false;
				showPanel('next');
			}, flipMs + 1300);
		}
	};
	const submit = () => {
		const r = R();
		const no = (t) => {
			say(t, 'bad');
			api.sfx('wrong');
			const row = rows[r.g.length];
			row.classList.remove('is-no');
			void row.offsetWidth;
			row.classList.add('is-no');
		};
		if (r.cur.length < 5) return no(r.cur ? `${fa(5 - r.cur.length)} حرف دیگر لازم است` : 'اول یک واژه پنج‌حرفی بنویس');
		if (junk(r.cur)) return no('این که واژه نیست؛ یک واژه واقعی بنویس');
		if (r.g.includes(r.cur)) return no('این واژه را قبلاً حدس زده‌ای');
		if (s.m === 'd') {
			// the same day may be open in another tab: never lose or double its guesses
			const now = load();
			if (now.day > r.day || (now.day === r.day && now.g.length !== r.g.length)) {
				loadDay();
				enter();
				api.toast('<span>بازی امروز در یک پنجره دیگر جلو رفته بود؛ همان را آوردم</span>');
				return;
			}
			st = now;
		}
		r.g.push(r.cur);
		r.end = r.cur === r.ans ? 1 : r.g.length >= ROWS ? 2 : 0;
		r.cur = '';
		if (s.m === 'd') {
			Object.assign(st, { day: r.day, g: r.g.slice(), end: r.end, sub: 0 });
			if (r.end === 1) {
				st.streak = st.last === r.day - 1 ? st.streak + 1 : 1;
				st.last = r.day;
				st.max = Math.max(st.max, st.streak);
				st.dist[r.g.length - 1]++;
			} else if (r.end) {
				st.streak = 0;
				st.lost++;
			}
			save(st);
		} else if (r.end === 1) {
			r.n++;
			r.gain = FREE_PTS[r.g.length - 1] + Math.min(10, r.n - 1) * 10;
			r.sc = Math.min(MAX_SCORE, r.sc + r.gain);
			st.train++;
			save(st);
		}
		paint(r.g.length - 1);
		say('');
		const m = mark(r.g[r.g.length - 1], r.ans);
		if (api.reducedMotion) api.sfx('flip');
		else [...m].forEach((c, i) => later(() => api.sfx(c === 'c' ? 'coin' : c === 'p' ? 'flip' : 'type'), 160 + i * 150));
		settle();
		api.save && api.save();
	};
	const type = (k) => {
		if (!api.running || !s || s.over || s.wait || panel) return;
		const r = R();
		if (k === 'kb') {
			st.kb = kb === 'abc' ? 'std' : 'abc';
			save(st);
			buildKeys();
			api.sfx('click');
			return;
		}
		if (r.end) return;
		if (k === 'ok') return submit();
		if (k === 'del') {
			if (!r.cur) return;
			r.cur = r.cur.slice(0, -1);
		} else {
			if (r.cur.length >= 5) return;
			r.cur += k;
		}
		api.sfx('type');
		const row = rows[r.g.length];
		[...row.children].forEach((t, x) => {
			const c = r.cur[x] || '';
			t.firstChild.textContent = c;
			t.dataset.s = c ? 'w' : '';
		});
		// a reveal may still be running above: do not overwrite its message
		if (!jobs.length) hint();
	};
	/** Show the active round as it is. */
	const enter = () => {
		if (panel) closePanel();
		root.querySelectorAll('[data-vz-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vzM === s.m)));
		const r = R();
		paint();
		paintKeys();
		hint();
		hud();
		api.setScore(s.m === 'p' ? r.sc : r.end ? dayScore(r) : 0);
		if (s.m === 'd' && r.end) {
			if (st.sub) showPanel('day');
			else finishDay(1500); // closed before the end screen: show it now
		} else if (s.m === 'p' && r.end === 1) showPanel('next');
	};
	const go = (m) => {
		if (s.over || s.wait || jobs.length) return;
		if (m === 'd' && (!s.d || (s.d.day !== tehranDay() && (s.d.end || !s.d.g.length)))) loadDay();
		if (m === 'p' && !s.p) nextFree();
		s.m = m;
		api.sfx('click');
		enter();
		api.save && api.save();
	};

	/* --- input --- */
	L.on(kbEl, 'pointerdown', (e) => {
		const b = e.target.closest('[data-k]');
		if (!b) return;
		e.preventDefault(); // keep the focus on the stage: Space/Enter must not press this key again
		type(b.dataset.k);
	});
	L.on(kbEl, 'click', (e) => {
		const b = e.target.closest('[data-k]');
		if (b && e.detail === 0) type(b.dataset.k); // screen readers / switch access
	});
	L.on(root, 'click', (e) => {
		if (!api.running || !s) return;
		const t = e.target.closest('[data-vz-m]');
		if (t) return t.dataset.vzM !== s.m || panel ? go(t.dataset.vzM) : undefined;
		const b = e.target.closest('[data-vz-a]');
		if (!b) return e.target === panelEl && panel !== 'next' ? closePanel() : undefined;
		const a = b.dataset.vzA;
		if (a === 'share') return share();
		if (s.over || s.wait) return undefined;
		api.sfx('click');
		if (a === 'help') showPanel('help');
		else if (a === 'stat') showPanel('day');
		else if (a === 'close') {
			const was = panel;
			closePanel();
			if (was !== 'next' && s.m === 'p' && s.p.end === 1) showPanel('next');
		} else if (a === 'free') go('p');
		else if (a === 'newday') {
			loadDay();
			s.m = 'd';
			enter();
		} else if (a === 'next') {
			nextFree();
			enter();
		} else if (a === 'finish') {
			closePanel();
			finishFree(300);
		}
		return undefined;
	});
	// Capture phase: «P/پ» is a letter here, not the shell's pause key.
	L.on(
		window,
		'keydown',
		(e) => {
			if (!api.running || !s || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
			const t = e.target;
			if (t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
			if (shell && document.activeElement !== document.body && !shell.contains(document.activeElement)) return;
			const c = letter(e.key) || (e.code === 'KeyC' && e.shiftKey ? 'ژ' : /^[ -~]$/.test(e.key) ? CODES[e.code] : '');
			if (panel) {
				if (e.key === 'Escape' && panelEl.querySelector('[data-vz-a="close"]')) {
					e.preventDefault();
					e.stopPropagation();
					panelEl.querySelector('[data-vz-a="close"]').click();
				} else if (c) e.stopPropagation();
				return;
			}
			if (e.key === 'Enter' && t.closest && t.closest('button:not([data-k])') && t.matches(':focus-visible')) return;
			const k = e.key === 'Enter' ? 'ok' : e.key === 'Backspace' || e.key === 'Delete' ? 'del' : c;
			if (!k) return;
			e.preventDefault();
			e.stopPropagation();
			if (e.repeat && k !== 'del') return;
			const el = kbEl.querySelector(`[data-k="${k}"]`);
			if (el) {
				el.classList.add('is-hit');
				setTimeout(() => el.classList.remove('is-hit'), 110);
			}
			type(k);
		},
		true
	);
	// End screen of a daily game: its share button sends the squares instead of a bare score.
	if (shell)
		L.on(
			shell,
			'click',
			(e) => {
				if (!s || !s.over || s.m !== 'd' || !s.d.end || api.running || !e.target.closest('[data-act="share"]')) return;
				e.preventDefault();
				e.stopPropagation();
				share();
			},
			true
		);
	const ro = 'ResizeObserver' in window ? new ResizeObserver(() => buildKeys()) : null;
	ro && ro.observe(kbEl);
	buildKeys();

	const inst = {
		/** test/debug hook (read-only use) */
		get _s() {
			return s;
		},
		_t: { wordAt, norm, mark, junk, tehranDay, dayIndex, letter, COUNT, FIRST_DAY, shareText },
		serialize() {
			if (!s || s.over) return null;
			if (s.m === 'd' && s.d.end && !s.p) return null;
			const { p, d } = s;
			return { m: s.m, ms: Math.round(elapsed()), day: d.day, dc: d.cur, p: p && { i: p.i, g: p.g, cur: p.cur, sc: p.sc, n: p.n } };
		},
		restore(o) {
			if (!o || !s) return;
			dropJobs();
			s.over = false;
			root.classList.remove('is-over');
			s.ms = Number(o.ms) || 0;
			if (o.day === s.d.day && !s.d.end) s.d.cur = norm(String(o.dc || '')).slice(0, 5);
			const p = o.p;
			if (p && p.i >= 0 && p.i < COUNT && Array.isArray(p.g)) {
				s.p = Object.assign(newRound(p.i), { g: p.g.slice(0, ROWS), cur: norm(String(p.cur || '')).slice(0, 5), sc: Math.min(MAX_SCORE, Number(p.sc) || 0), n: p.n | 0 });
				s.p.end = s.p.g.includes(s.p.ans) ? 1 : 0;
			}
			s.m = o.m === 'p' && s.p ? 'p' : 'd';
			enter();
		},
		start() {
			dropJobs();
			// a new run stays in practice when the player was there, or when today's word is already spent
			const was = s;
			s = { m: 'd', d: null, p: null, over: false, wait: false, ms: 0, t0: performance.now() };
			root.classList.remove('is-over', 'is-paused');
			loadDay();
			if (was && (was.m === 'p' || (was.over && s.d.end))) {
				nextFree();
				s.m = 'p';
			}
			buildKeys();
			enter();
		},
		pause() {
			hold();
			stopClock();
			if (s && s.t0) {
				s.ms = elapsed();
				s.t0 = 0;
			}
			root.classList.add('is-paused');
		},
		resume() {
			root.classList.remove('is-paused');
			if (s) s.t0 = performance.now();
			release();
			tick();
			runClock();
		},
		destroy() {
			dropJobs();
			stopClock();
			L.off();
			ro && ro.disconnect();
			root.remove();
		},
	};
	stage.kmprDebug = inst; // QC hook (tools/game-qc)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
