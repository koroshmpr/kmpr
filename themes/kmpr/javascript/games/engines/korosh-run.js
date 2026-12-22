/**
 * «کوروش دیباگر» — entry: chapter map, saves, stage flow and scoring. Everything heavy loads on its own:
 *   korosh-kit.js    icons, canvas text, input/loop helpers        korosh-data.js   stage ids, saves, star challenges
 *   korosh-story.js  comics, OCR, dialog (+ korosh-cast.js art)    korosh-play.js   the platformer (+ korosh-music.js)
 *   korosh-minis / makan / gilda / khane.js   mini-games, fetched when their stage is opened
 * Flow of a stage: playStage(n) → comic → mini-game or platform level → win() → stars, saves, next stage or map.
 */
import { drawHero } from '../lib/hero.js';
import { listeners } from '../lib/util.js';
import { fa, rich, svg, gate, initFont } from './korosh-kit.js';
import {
	WORLDS, STAGES_PER, MAIN_WORLDS, SIDE0, WAR, RAIN, PAND0, BIO0, ARMY0, SHIFT0, SHIFT, SHIFT_NAMES, SHIFT_SAVE, TOTAL, T, GY, H_BIG, P_W,
	STAR_SAVE, WAR_SAVE, RAIN_SAVE, PAND_SAVE, BIO_SAVE, ARMY_SAVE, readStars, challengeOf, readArmy, readBio, readPand, readRain, readWar, readSide, readShift,
	writeSide, readProgress, writeProgress, stageLabel, worldOf,
} from './korosh-data.js';

const DRIVES = {
	[PAND0]: { car: 'l90', theme: 'day', length: 4200, clock: { start: 7 * 60 + 20, deadline: 8 * 60, rate: 0.85 }, stops: [{ at: 0.3, who: 'مائده', color: '#f472b6' }, { at: 0.64, who: 'شایان', color: '#22c55e' }], goal: '🅿', hint: 'لایی بکش، ولی کنار خط سبز ترمز بگیر تا سوار شوند', winText: 'قبل از ساعت ۸ رسیدیم؛ بدون تاخیر!', lateText: 'ساعت ۸ شد… تاخیر خوردیم!' },
	[SIDE0]: { car: 'l90', theme: 'night', length: 3800, patience: 46, patienceLabel: 'حوصله مائده', density: 1.15, goal: '💗', hint: 'بین ماشین‌ها لایی بکش و قبل از تمام شدن حوصله مائده برس', winText: 'رسیدی کوچه مائده!', lateText: 'مائده قهر کرد…' },
	[WAR]: { car: '207', theme: 'war', length: 3800, bombs: true, density: 0.6, goal: '🏢', hint: 'دایره قرمز یعنی انفجار؛ زود لاین عوض کن', winText: 'رسیدیم شرکت! لپ‌تاپ رو بردار' },
	[ARMY0 + 2]: { car: 'bus', theme: 'road', length: 4600, patience: 60, patienceLabel: 'تا کلاس فردا شب', trucks: true, density: 0.9, goal: '🎖', hint: 'اتوبوس سنگین است؛ آرام فرمان بده و از کامیون‌ها رد شو', winText: 'رسیدیم مراغه! تسویه شد', lateText: 'به کلاس نرسیدی…' },
};
// stage → [module, function, extra config]
const lib = { minis: () => import('./korosh-minis.js'), makan: () => import('./korosh-makan.js'), gilda: () => import('./korosh-gilda.js'), khane: () => import('./korosh-khane.js') };
const MINI = {
	0: ['makan', 'showLogHunt'], 1: ['makan', 'showCodeFix'], 2: ['makan', 'showDomainRace'], 3: ['makan', 'showCrowd'], 4: ['makan', 'showCues'],
	6: ['gilda', 'showBazaar'], 7: ['gilda', 'showStudio'], 8: ['gilda', 'showGateway'], 9: ['khane', 'showNextRoutes'], 10: ['khane', 'showApiDash'], 11: ['khane', 'showDeadlineAI'],
	[PAND0 + 1]: ['minis', 'showQC', { goal: 36, maxMiss: 6 }], [BIO0 + 2]: ['minis', 'showDesk', { rounds: 6, maxMiss: 3 }],
};
Object.keys(DRIVES).forEach((n) => (MINI[n] = ['minis', 'showDrive', DRIVES[n]]));
const BOSS = new Set([2, 5, 8, 11, PAND0 + 2, BIO0 + 2, SHIFT0 + 1, SHIFT0 + 4, SHIFT0 + 6]);

/* ---- the map: chapters in story order; stage = [id, icon, name] ---- */
const chapters = () => {
	const prog = readProgress(), stars = readStars(), main = prog === TOTAL - 1 && stars[TOTAL - 1] ? TOTAL : prog;
	const w = (i) => Math.max(0, Math.min(3, main - i * 3));
	const army = readArmy(), bio = readBio(), pand = readPand();
	return [
		{ no: '۱', name: 'سربازی', note: 'نامه‌رسانی، بنزین شهریار و تسویه مراغه', open: true, done: army, st: [[ARMY0, '📨', 'نامه‌ها'], [ARMY0 + 1, '⛽', 'بنزین'], [ARMY0 + 2, '🚌', 'مراغه']] },
		{ no: '۲', name: 'بیورزونانس', note: 'کتاب‌های روسی و آقای عزیزی', need: 'بعد از فصل ۱', open: army >= 3, done: bio, st: [[BIO0, '🔤', 'OCR'], [BIO0 + 1, '📄', 'مقاله‌ها'], [BIO0 + 2, '📚', 'عزیزی']] },
		{ no: '۳', name: 'پند پلاس', note: 'ترافیک صبح، QC یوسف و آقای بخشی', need: 'بعد از فصل ۲', open: bio >= 3, done: pand, st: [[PAND0, '🚗', 'پارکینگ'], [PAND0 + 1, '🗂', 'QC ترلو'], [PAND0 + 2, '👔', 'بخشی']] },
		{ no: '۴', name: 'شبی که سایت خوابید', note: 'ماکان، نگار و سایت کاله', open: true, done: w(0), st: [[0, '🔍', 'شکار لاگ'], [1, '🐞', 'کد خراب'], [2, '🌐', 'دامنه']] },
		{ no: '۵', name: 'روز قرعه‌کشی', note: 'بام تهران و ۳۰ قرعه‌کشی زنده', need: 'بعد از فصل ۴', open: main >= 3, done: w(1), st: [[3, '🖥', 'بام تهران'], [4, '🎰', '۳۰ قرعه'], [5, '🔁', 'سرور']] },
		{ no: '۶', name: 'مائده', note: 'از اضافه‌کاری‌ها شاکی است؛ برو دیدنش', need: 'بعد از فصل ۴', open: main >= 3, done: readSide(), st: [[SIDE0, '🚗', 'ال ۹۰'], [SIDE0 + 1, '🌹', 'کوچه مائده']] },
		{ no: '۷', name: 'فروشگاه گیلدا', note: 'خرید کیف، عکس با AI و درگاه قطع', need: 'بعد از فصل ۵', open: main >= 6, done: w(2), st: [[6, '👜', 'بازار'], [7, '🎨', 'استودیو'], [8, '💳', 'درگاه']] },
		{ no: '۸', name: 'خانه سرمایه', note: 'از وردپرس تا ساخت اپلیکیشن', need: 'بعد از فصل ۷', open: main >= 9, done: w(3), st: [[9, '📁', 'Next.js'], [10, '📊', 'قیمت زنده'], [11, '⏰', 'ددلاین']] },
		{ no: '۹', name: 'ماموریت پاسداران', note: 'فایل‌های شبا را از شرکت نجات بده', need: 'بعد از فصل ۷', open: main >= 9, done: readWar() ? 1 : 0, st: [[WAR, '🚙', '۲۰۷ پسرخاله']] },
		{ no: '۱۰', name: 'زیپ کیف', note: 'زیر باران تا منوچهری', need: 'بعد از فصل ۹', open: readWar(), done: readRain() ? 1 : 0, st: [[RAIN, '☔', 'منوچهری']] },
		{ no: 'ویژه', name: 'شیفت شب', note: 'پلتفرمر کلاسیک: سکه، قدرت، اتاق مخفی و باس', bonus: true, open: true, done: readShift(), st: SHIFT.map((_, i) => [SHIFT0 + i, BOSS.has(SHIFT0 + i) ? '👾' : '🌃', SHIFT_NAMES[i]]) },
	];
};
const WHY = {
	gap: 'قبل از لبه چاله بپر و پرش را نگه دار تا بلندتر شود', time: 'زمانت تمام شد؛ با Shift یا نگه‌داشتن جهت تندتر بدو', foe: 'روی دشمن‌ها بپر، از کنار به آن‌ها نخور', virus: 'ویروس را با قدرت قهوه از دور بزن',
	shot: 'تیرها را با پرش رد کن', boss: 'وقتی باس مکث می‌کند روی سرش بپر', pat: 'با هدیه‌ها حوصله مائده را بالا نگه دار', task: 'تماس‌های کاری را زودتر جواب بده',
};
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };

let current = null;

export function mount(stage, api) {
	api.setRatio('16/9', '16/9');
	initFont();
	gate.paused = false;
	const L = listeners();
	let s = null, comic = null, P = null, story = null, dead = false, job = 0;
	const playReady = import('./korosh-play.js').then((m) => { if (!dead) { P = m.createPlay({ stage, api, L, hooks: { win, lose } }); if (s) P.bind(s); } });
	const storyReady = import('./korosh-story.js').then((m) => { story = m; });
	const ready = Promise.all([playReady, storyReady]);
	ready.catch(() => { /* reported by open() */ });
	const sound = (k) => api.sfx(k);

	const mapEl = document.createElement('div');
	mapEl.className = 'kr-map';
	// «نقشه»: leave any stage / comic / mini-game and go back to the chapter map (progress is kept)
	const mapBtn = document.createElement('button');
	mapBtn.type = 'button'; mapBtn.className = 'kr-tomap'; mapBtn.hidden = true;
	mapBtn.innerHTML = svg('map'); mapBtn.setAttribute('aria-label', 'برگشت به نقشه مرحله‌ها'); mapBtn.title = 'نقشه';
	const wait = document.createElement('div');
	wait.className = 'kr-wait'; wait.hidden = true; wait.setAttribute('role', 'status');
	stage.append(mapEl, wait, mapBtn);

	const setMode = (m) => {
		s.mode = m;
		mapEl.hidden = m !== 'map';
		mapBtn.hidden = m === 'map';
		if (m === 'map') renderMap();
	};
	const closeComic = () => { const c = comic; comic = null; if (c) c(); };
	/** Run fn when its code has arrived; a newer request (or leaving the stage) drops it. */
	const open = (promise, fn) => {
		const id = ++job;
		wait.hidden = false; wait.innerHTML = '<i></i><p>در حال آماده‌سازی مرحله…</p>';
		promise.then((m) => { if (id === job && !dead && s && !s.over) { wait.hidden = true; fn(m); if (gate.paused && comic && comic.pause) comic.pause(); } })
			.catch((e) => { if (id !== job || dead) return; wait.hidden = true; api.toast('بارگذاری مرحله نشد؛ اینترنت را بررسی کن'); setMode('map'); if (window.console) console.warn(e); });
	};
	const show = (panels, opt, done) => {
		closeComic();
		if (P) P.hide();
		setMode('story');
		comic = story.showComic(stage, panels, { worlds: WORLDS, sound, ...opt, done: () => { comic = null; if (s && !s.over) done(); } });
	};
	const toMap = () => setMode('map');

	/* ---- map ---- */
	const nextStage = () => { const c = chapters().find((x) => !x.bonus && x.open && x.done < x.st.length); return c ? c.st[c.done] : null; };
	const got0 = () => readProgress() + readArmy() + readShift();
	const renderMap = () => {
		const list = chapters(), stars = readStars(), nx = nextStage();
		const begun = got0() > 0;
		const all = list.reduce((a, c) => a + c.st.length, 0), got = list.reduce((a, c) => a + c.st.reduce((q, x) => q + (stars[x[0]] || 0), 0), 0);
		const tile = (c, [n, ic, name], i) => {
			const isOpen = c.open && c.done >= i, v = stars[n] || 0, boss = BOSS.has(n);
			return `<button type="button" class="kr-map__st${nx && nx[0] === n ? ' is-next' : ''}${boss ? ' is-boss' : ''}${v ? ' is-done' : ''}" data-st="${n}" ${isOpen ? '' : 'disabled'} aria-label="${c.name}: ${name}${boss ? '، نبرد با باس' : ''}${isOpen ? (v ? `، ${fa(v)} ستاره` : '') : '، قفل'}">${isOpen ? ic : '🔒'}<span>${name}</span><small class="kr-stars" aria-hidden="true">${[1, 2, 3].map((k) => `<i class="${v >= k ? 'is-on' : ''}"></i>`).join('')}</small></button>`;
		};
		mapEl.innerHTML = rich(`<div class="kr-map__box">
			<div class="kr-map__hero"><span class="kr-map__face" aria-hidden="true"></span><div class="kr-map__id"><p class="kr-map__t">کوروش دیباگر</p><p class="kr-map__k">⭐ ${fa(got)} از ${fa(all * 3)}</p></div>
				${nx ? `<button type="button" class="kr-map__go" data-st="${nx[0]}">${begun ? 'ادامه' : 'شروع داستان'}<small>${nx[2]}</small></button>` : ''}</div>
			<div class="kr-map__grid">${list.map((c) => `<section class="kr-map__ch${c.open ? '' : ' is-lock'}${c.bonus ? ' is-bonus' : ''}${c.done >= c.st.length ? ' is-full' : ''}"><p class="kr-map__wn"><b>${c.bonus ? c.no : `فصل ${c.no}`}</b> ${c.name}<small>${c.open ? c.note : `${c.need} باز می‌شود`}</small></p><div class="kr-map__row">${c.st.map((x, i) => tile(c, x, i)).join('')}</div></section>`).join('')}</div>
			<div class="kr-map__foot"><button type="button" class="kr-map__story" data-story>📖 شروع ماجرا</button>${readProgress() >= 6 ? '<button type="button" class="kr-map__story" data-award>🏆 جشن ماکان</button>' : ''}${s && s.score > 0 ? `<button type="button" class="kr-map__story is-end" data-end>🏁 ثبت امتیاز ${fa(s.score)}</button>` : ''}</div>
			<p class="kr-map__h">${api.touch ? 'پلتفرم: ◀ ▶ حرکت · ⤒ پرش · ⚡ قدرت · ▼ ورود به سرور مخفی' : 'پلتفرم: جهت‌ها حرکت · Space پرش · Shift دویدن · X قدرت · جهت پایین ورود به سرور مخفی'}</p>
		</div>`);
		const c = document.createElement('canvas'), fx = c.getContext('2d');
		c.width = 112; c.height = 112; fx.scale(4, 4);
		drawHero(fx, 15, 14, 'big', 'none', 'stand', 1);
		mapEl.querySelector('.kr-map__face').appendChild(c);
		const at = mapEl.querySelector('.kr-map__grid .is-next');
		if (at && begun) mapEl.scrollTop = Math.max(0, at.closest('section').offsetTop - mapEl.clientHeight / 3);
		const go = mapEl.querySelector('.kr-map__go') || mapEl.querySelector('[data-st]');
		go.focus({ preventScroll: true });
	};
	L.on(mapEl, 'click', (e) => {
		const b = e.target.closest('button');
		if (!b || b.disabled || !s || s.over || gate.paused || s.mode !== 'map') return;
		if (b.hasAttribute('data-end')) return finish(false);
		if (b.hasAttribute('data-award')) return open(storyReady, () => show(story.AWARD, { label: 'جشن ماکان' }, toMap));
		if (b.hasAttribute('data-story')) return open(storyReady, () => show(story.INTRO, {}, toMap));
		if (b.dataset.st) playStage(Number(b.dataset.st));
	});

	/* ---- stage flow ---- */
	const comicFor = (n) => {
		const w = worldOf(n), S = story;
		if (n >= SIDE0) {
			const own = n >= ARMY0 ? S.ARMY_STORY[n - ARMY0] : n >= BIO0 ? S.BIO_STORY[n - BIO0] : n >= PAND0 ? S.PAND_STORY[n - PAND0] : S.SIDE_STORY[n - SIDE0];
			return [own.map((p) => ({ ...p, world: w })), n >= BIO0 ? WORLDS[w].name : `${n >= PAND0 ? S.PAND_NAME : n === RAIN ? S.RAIN_NAME : n === WAR ? S.WAR_NAME : S.SIDE_NAME} · ${WORLDS[w].name}`];
		}
		const boss = n % STAGES_PER === STAGES_PER - 1;
		return [[{ ...S.STAGES[n], world: w, boss, tired: boss ? 0 : 0.85 }], `${S.CHAPTERS[w]} · ${boss ? 'نبرد با باس' : `مرحله ${fa((n % STAGES_PER) + 1)}`}`];
	};
	const hud = () => api.hud({ level: stageLabel(s.stageN), levelLabel: 'مرحله', lives: s.lives, extra: fa(s.coins), extraLabel: 'سکه' });
	const playStage = (n) => {
		job++; wait.hidden = true;
		closeComic();
		s.stageN = n; s.world = worldOf(n); s.mode = 'story'; s.lastStats = null;
		hud();
		if (n >= SHIFT0) { setMode('story'); return open(playReady, () => startPlay(n)); }
		setMode('story');
		// fetch the mini-game while the comic is being read
		const need = MINI[n] ? lib[MINI[n][0]]() : null;
		if (need) need.catch(() => { /* reported when it is opened */ });
		open(storyReady, () => {
			const [panels, label] = comicFor(n);
			show(panels, { label, goal: challengeOf(n)[0], skip: panels.length > 1 }, () => begin(n, need));
		});
	};
	const startPlay = (n) => { P.bind(s); setMode('play'); P.begin(n); if (gate.paused) P.stop(); };
	const begin = (n, need) => {
		setMode('story');
		if (MINI[n]) {
			return open(Promise.all([need, playReady]), ([mod]) => {
				P.music.play(BOSS.has(n) || n === WAR ? 'boss' : n === 4 ? 'night' : n === 6 ? 'desert' : 'plains');
				comic = mod[MINI[n][1]](stage, { ...MINI[n][2], sound, calm: api.reducedMotion, done: (ok, pts, stats) => miniDone(n, ok, pts, stats) });
			});
		}
		if (n === ARMY0 + 1) { // the fuel bluff is a dialog, not a platform level
			comic = story.showDialog(stage, { sound, done: (ok, stats) => { if (!ok) api.toast('مسئول پمپ شک کرد! دوباره امتحان کن'); miniDone(n, ok, 1500, stats); } });
			return;
		}
		if (n === BIO0) { // the OCR stage is a thinking puzzle
			comic = story.showOCR(stage, { sound, done: (pts, ok, stats) => { if (!ok) { addScore(pts); api.toast('OCR کامل نشد؛ دوباره امتحان کن'); } miniDone(n, ok, pts, stats); } });
			return;
		}
		open(playReady, () => startPlay(n));
	};
	const addScore = (v) => { s.score += Math.max(0, Math.round(v) || 0); api.setScore(s.score); };
	const miniDone = (n, ok, pts, stats) => {
		comic = null;
		if (P) P.music.stop();
		if (!s || s.over) return;
		if (!ok) return toMap();
		addScore(pts); s.stageN = n; s.lastStats = stats || {};
		api.unlock('deploy');
		if (BOSS.has(n)) api.unlock('boss');
		if (n === TOTAL - 1) api.unlock('persepolis');
		win();
	};
	const awardStars = (n, stats) => {
		const [goal, good, best] = challengeOf(n);
		let st = 1; try { if (good(stats)) st = 2; if (best(stats)) st = 3; } catch (e) { /* missing stat */ }
		const all = readStars(); if (!(all[n] >= st)) { all[n] = st; set(STAR_SAVE, JSON.stringify(all)); }
		if (st === 3) { api.unlock('flawless'); s.best = Math.max(s.best, 3); }
		s.cleared.push(n);
		api.toast(rich(`⭐ ${fa(st)} از ۳ ستاره${st === 3 ? ' · چالش کامل شد' : ` · چالش: ${goal}`}`));
	};
	const bump = (key, read, step) => { if (step > read()) set(key, String(step)); };
	const outro = (panels, label) => { s.lives = Math.min(9, s.lives + 1); api.hud({ lives: s.lives }); show(panels, { label: `${label} · یک جان جایزه گرفتی` }, toMap); };
	/** After any stage is won: stars, saves, then the next stage, an outro comic or the map. */
	const win = () => {
		const n = s.stageN, w = s.world, S = story;
		awardStars(n, s.lastStats || { flawless: s.flawless, timeLeft: s.timeLeft, pat: s.pat, tasksDone: s.tasksDone, taskFails: s.taskFails || 0, bossTries: s.bossTries || 0 });
		s.lastStats = null;
		if (P) P.hide();
		if (n >= SHIFT0) { bump(SHIFT_SAVE, readShift, n - SHIFT0 + 1); return n - SHIFT0 + 1 < SHIFT.length ? playStage(n + 1) : toMap(); }
		const chain = [[ARMY0, ARMY_SAVE, readArmy, 'ARMY'], [BIO0, BIO_SAVE, readBio, 'BIO'], [PAND0, PAND_SAVE, readPand, 'PAND']].find((q) => n >= q[0]);
		if (chain) {
			const step = n - chain[0] + 1;
			bump(chain[1], chain[2], step);
			return step < 3 ? playStage(n + 1) : outro(S[`${chain[3]}_OUTRO`].map((p) => ({ ...p, world: w })), `${S[`${chain[3]}_NAME`]} · پایان فصل`);
		}
		if (n === RAIN) { set(RAIN_SAVE, '1'); return outro(S.RAIN_OUTRO, S.RAIN_NAME); }
		if (n === WAR) { set(WAR_SAVE, '1'); return outro(S.WAR_OUTRO, S.WAR_NAME); }
		if (n >= SIDE0) { writeSide(n - SIDE0 + 1); return n === SIDE0 ? playStage(SIDE0 + 1) : outro(S.SIDE_OUTRO.map((p) => ({ ...p, world: MAIN_WORLDS + 1 })), 'پایان داستان مائده'); }
		writeProgress(n + 1);
		if (n === 5) return show(S.AWARD, { label: 'جشن ماکان' }, () => playStage(6)); // end of the Kaleh chapter
		if (n + 1 >= TOTAL) return show(S.OUTRO, { label: 'پایان داستان' }, () => finish(true));
		playStage(n + 1);
	};
	const lose = () => finish(false);
	const finish = (ok) => {
		if (!s || s.over) return;
		if (ok) addScore(10000);
		s.over = true; job++; wait.hidden = true; mapBtn.hidden = true;
		if (P) P.hide();
		closeComic();
		const k = s.cleared.length, name = (n) => { for (const c of chapters()) for (const x of c.st) if (x[0] === n) return `${c.name}، ${x[2]}`; return ''; };
		const did = k ? `${fa(k)} مرحله را بردی${s.best === 3 ? ' و دست‌کم یک چالش سه‌ستاره کامل شد' : ''}` : `تا «${name(s.stageN)}» رسیدی`;
		const tip = s.why && WHY[s.why] ? ` نکته: ${WHY[s.why]}.` : ' مرحله‌های باز شده روی نقشه می‌مانند.';
		api.over({ score: s.score, meta: { result: ok ? 'win' : 'loss', summary: ok ? 'داستان را تا آخر رفتی و ارباب ددلاین را شکست دادی. حالا سراغ ستاره‌های جامانده و شیفت شب برو.' : `${did} و ${fa(s.coins)} سکه جمع کردی.${tip}` } });
	};
	const goMap = () => {
		if (!s || s.over || gate.paused) return;
		job++; wait.hidden = true;
		closeComic();
		if (P) P.hide();
		s.boss = null;
		toMap();
	};
	L.on(mapBtn, 'click', (e) => { e.preventDefault(); goMap(); });

	const blank = () => ({
		score: 0, coins: 0, lives: 5, big: false, form: null, formsSeen: new Set(), shield: 0, kills: 0, t: 0, flawless: true, over: false, world: 0, stageN: ARMY0, mode: 'map',
		lv: null, cam: 0, camMin: 0, ents: [], beans: [], shots: [], parts: [], pops: [], later: [], crumble: {}, checkpoint: false, timeLeft: 300, goalOn: false, boss: null, deaths: 0, why: '', cleared: [], best: 0,
		p: { x: 70, y: GY * T - H_BIG, w: P_W, h: H_BIG, vx: 0, face: 1, anim: 0, ground: true, inv: 0 },
	});
	const reset = () => {
		job++; wait.hidden = true; gate.paused = false;
		closeComic();
		s = blank();
		if (P) { P.hide(); P.bind(s); }
	};
	const inst = {
		start(opts = {}) {
			reset(); api.setScore(0);
			let seen = opts.restoring;
			try { seen = seen || localStorage.getItem('kmpr_kr_intro') === '1'; localStorage.setItem('kmpr_kr_intro', '1'); } catch (e) { /* private mode */ }
			if (seen) toMap(); else { setMode('story'); open(storyReady, () => show(story.INTRO, {}, toMap)); }
			api.hud({ lives: s.lives, extra: fa(s.coins), extraLabel: 'سکه' });
		},
		pause() { gate.paused = true; if (comic && comic.pause) comic.pause(); if (P) P.stop(); },
		resume() {
			gate.paused = false;
			if (comic && comic.resume) comic.resume();
			if (P && s && !s.over && s.mode === 'play') P.resume();
		},
		// a run is resumed from the map: stages are short, score, lives and stats are kept
		serialize: () => (s && !s.over ? { v: 1, score: s.score, coins: s.coins, lives: s.lives, kills: s.kills, forms: [...s.formsSeen], cleared: s.cleared, best: s.best, stageN: s.stageN } : null),
		restore(d) {
			if (!d || d.v !== 1) return;
			const num = (v, lo, hi, def) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def);
			Object.assign(s, { score: num(d.score, 0, 1500000, 0), coins: num(d.coins, 0, 1e5, 0), lives: num(d.lives, 1, 9, 5), kills: num(d.kills, 0, 1e5, 0), formsSeen: new Set(d.forms || []), cleared: Array.isArray(d.cleared) ? d.cleared : [], best: num(d.best, 0, 3, 0), stageN: num(d.stageN, 0, 299, ARMY0) });
			api.setScore(s.score);
			api.hud({ lives: s.lives, extra: fa(s.coins), extraLabel: 'سکه' });
			toMap();
		},
		destroy() { dead = true; job++; closeComic(); L.off(); if (P) P.destroy(); [mapEl, mapBtn, wait].forEach((e) => e.remove()); gate.paused = false; delete stage.kmprDebug; },
	};
	current = inst;
	// test hooks (QC bots): await ready, then load a platform stage without its comic and step the simulation
	const pd = (k) => (...a) => P[k](...a);
	stage.kmprDebug = {
		ready, get s() { return s; }, get mini() { return comic; }, get keys() { return P.keys; }, playStage: (n) => playStage(n), goMap,
		cameo: pd('cameo'), setForm: pd('setForm'), enterRoom: pd('enterRoom'), damageBoss: pd('damageBoss'), buildLevel: pd('buildLevel'), buildSide: pd('buildSide'), press: pd('press'), sim: pd('sim'),
		load: (n) => { closeComic(); if (!s) s = blank(); P.bind(s); s.stageN = n; s.world = worldOf(n); setMode('play'); P.load(n); },
	};
	return inst;
}

export function destroy() { if (current) current.destroy(); current = null; }
