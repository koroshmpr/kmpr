/**
 * «دور» — party word game on ONE phone. 4 / 6 / 8 players sit around a table; player i and i + n/2 (opposite) are a
 * team. The holder gets a word across without saying it while only that team's clock runs; then the phone goes to the
 * next player (clockwise = the player on the left). Least total time wins.
 *
 * Fairness: one "lap" = one turn per team. All turns of a lap share topic + difficulty, so every team gets the same mix.
 * Every result is one entry in st.log ({k:'ok'|'foul'|'skip'|'cap', t, p, w, ms, pen, tb}); totals, skips left and
 * stats are always derived from it, which makes undo a simple pop(). ms is rounded to 0.1 s when logged, so the sums
 * on screen are exact and equal numbers really are a tie.
 * No AI / online / score: ends on its own result screen (never api.over) + the public kmpr:game-over event.
 */
import { CATALOG } from '../catalog.js';
import { store } from '../lib/store.js';
import { esc, fa, h, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG.dor.achievements;

const KEY = 'kmpr_dor_v1';
const CAP = 60000; // max clock per word
const FOUL = 10000;
const SKIP = 5000;
const SKIPS = 3; // per team per game
const RECENT = 600; // words remembered across sessions
const COLORS = ['#f5a524', '#5cb8f2', '#4cc79a', '#f28b9c'];
const LEVELS = [
	['easy', 'آسان', [0]],
	['normal', 'متوسط', [0, 1, 1, 0, 1, 2]],
	['hard', 'سخت', [1, 2, 2]],
];
const ROUNDS = [2, 3, 5];

const svg = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
	check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
	pause: '<path d="M9 6v12M15 6v12"/>',
	undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
	phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.5h2"/>',
	next: '<path d="m15 6-6 6 6 6"/>',
	back: '<path d="m9 6 6 6-6 6"/>',
	mix: '<path d="M4 7h3.5c5 0 4 10 9 10H20M4 17h3.5c1.8 0 2.8-1.2 3.5-2.8M13 9.8C13.7 8.2 14.7 7 16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>',
	stop: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
};
const sec = (ms) => (ms / 1000).toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const bdi = (s) => `<bdi>${esc(s)}</bdi>`;
const sum = (a) => a.reduce((n, e) => n + e.ms + e.pen, 0);

export function mount(stage, api) {
	const L = listeners();
	const timers = new Set();
	const root = h('<div class="dr"><div class="dr-main"></div><div class="dr-sheet" hidden></div></div>');
	const main = root.firstElementChild;
	const sheet = root.lastElementChild;
	stage.classList.add('dr-stage');
	stage.appendChild(root);
	api.setRatio('16/10', '4/5');

	let TOPICS = null;
	let loading = null;
	let phase = 'idle'; // idle load setup opts pass count word gap hold result final end
	let st = null; // running game, plain JSON (see newGame)
	let clock = 0;
	let last = 0;
	let lockT = 0;
	let wake = null;
	let from = -1; // seat the phone travels from on the next pass screen
	const used = new Set(); // words drawn since the page was opened

	/* ---------- settings ---------- */
	const cfg = { n: 4, names: [], rounds: 3, level: 'normal', topics: [], seen: [] };
	try {
		const c = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
		if ([4, 6, 8].includes(c.n)) cfg.n = c.n;
		if (ROUNDS.includes(c.rounds)) cfg.rounds = c.rounds;
		if (LEVELS.some((l) => l[0] === c.level)) cfg.level = c.level;
		['names', 'topics', 'seen'].forEach((k) => Array.isArray(c[k]) && (cfg[k] = c[k].map((x) => (typeof x === 'string' ? x : ''))));
	} catch (e) {
		/* first run or blocked storage */
	}
	const save = () => {
		try {
			localStorage.setItem(KEY, JSON.stringify(cfg));
		} catch (e) {
			/* best effort */
		}
	};
	const nameOf = (i) => (cfg.names[i] || '').trim() || `نفر ${fa(i + 1)}`;

	const load = () =>
		TOPICS
			? Promise.resolve(true)
			: (loading ||= import('./dor-words.js').then(
					(m) => {
						TOPICS = m.TOPICS;
						const ok = cfg.topics.filter((id) => TOPICS.some((t) => t.id === id));
						cfg.topics = ok.length ? ok : TOPICS.map((t) => t.id);
						return true;
					},
					() => {
						loading = null;
						return false;
					}
				));

	/* ---------- helpers ---------- */
	const later = (fn, ms) => {
		const id = setTimeout(() => {
			timers.delete(id);
			fn();
		}, ms);
		timers.add(id);
	};
	const clearTimers = () => {
		timers.forEach(clearTimeout);
		timers.clear();
		clearInterval(clock);
		clock = 0;
	};
	const buzz = (p) => {
		try {
			navigator.vibrate && navigator.vibrate(p);
		} catch (e) {
			/* unsupported */
		}
	};
	const tone = (f, v = 0.05) => api.sfx([['sine', f, f, 0.07, v]]);
	const awake = async (on) => {
		try {
			if (on && !wake && navigator.wakeLock && !document.hidden) {
				wake = await navigator.wakeLock.request('screen');
				wake.addEventListener('release', () => (wake = null));
				if (!playing()) awake(false);
			} else if (!on && wake) await wake.release();
		} catch (e) {
			wake = null;
		}
	};
	const playing = () => !!st && phase !== 'end';

	/* ---------- derived state ---------- */
	const teams = () => st.n / 2;
	const teamOf = (p, n = st.n) => p % (n / 2);
	const mate = (p) => (p + st.n / 2) % st.n;
	const nm = (p) => st.names[p];
	const pair = (t) => `${bdi(nm(t))} و ${bdi(nm(t + teams()))}`;
	const turn = () => st.turns[st.t];
	const base = () => st.n * st.rounds;
	const logOf = (t) => st.log.filter((e) => teamOf(e.p) === t);
	const turnLog = (t = st.t) => st.log.filter((e) => e.t === t);
	const skipsLeft = (t) => SKIPS - logOf(t).filter((e) => e.k === 'skip').length;
	const topic = (id) => TOPICS.find((x) => x.id === id) || TOPICS[0];
	const lap = () => {
		const { l } = turn();
		if (!st.laps[l]) {
			if (!st.bag.length) st.bag = shuffle(st.topics);
			const id = st.bag.pop();
			const seq = LEVELS.find((x) => x[0] === st.level)[2];
			const d = draw(id, seq[l % seq.length], st.turns.filter((x) => x.l === l).length);
			st.laps[l] = { id, lvl: d.lvl, words: d.words };
		}
		return st.laps[l];
	};

	/** k fresh words of one topic, all from one level: right level first, unseen before seen (oldest first). */
	const draw = (id, lvl, k) => {
		const tp = topic(id);
		const seen = new Map(cfg.seen.map((w, i) => [w, i]));
		const order = [0, 1, 2].sort((a, b) => Math.abs(a - lvl) - Math.abs(b - lvl));
		let got = null;
		const attempt = () => {
			for (const l of order) {
				const free = tp.levels[l].filter((w) => !used.has(w));
				const fresh = free.filter((w) => !seen.has(w));
				if (fresh.length >= k) return { lvl: l, words: shuffle(fresh).slice(0, k) };
				if (free.length >= k) return { lvl: l, words: free.sort((a, b) => (seen.has(a) ? seen.get(a) : -1) - (seen.has(b) ? seen.get(b) : -1)).slice(0, k) };
			}
			return null;
		};
		got = attempt();
		if (!got) {
			// The whole topic was played in this sitting: start over, but keep this game's words out.
			const now = new Set([...st.log.map((e) => e.w), ...st.laps.flatMap((x) => (x ? x.words : [])), st.word]);
			tp.levels.flat().forEach((w) => !now.has(w) && used.delete(w));
			got = attempt() || { lvl, words: shuffle(tp.levels[lvl].filter((w) => w !== st.word)).slice(0, k) };
		}
		const set = new Set(got.words);
		got.words.forEach((w) => used.add(w));
		cfg.seen = [...cfg.seen.filter((w) => !set.has(w)), ...got.words].slice(-RECENT);
		save();
		return got;
	};

	/* ---------- clock: runs only in phase «word» ---------- */
	const flush = () => {
		if (!clock) return true;
		const now = performance.now();
		const d = now - last;
		last = now;
		if (d > 2500) return false; // the phone slept without telling us: that time is nobody's fault
		st.seg = Math.min(CAP, st.seg + d);
		return true;
	};
	const paint = () => {
		const s = Math.floor(st.seg / 1000);
		const el = main.querySelector('[data-sec]');
		if (!el) return;
		if (el.dataset.s !== String(s)) {
			el.dataset.s = s;
			el.textContent = fa(s);
			const left = CAP / 1000 - s;
			main.firstElementChild.classList.toggle('is-hot', left <= 10);
			if (left <= 10 && left > 0) {
				tone(left <= 3 ? 1175 : 880);
				if (left <= 3) buzz(20);
			}
		}
		main.querySelector('[data-ring]').style.strokeDashoffset = (st.seg / CAP).toFixed(4);
	};
	const run = () => {
		go('word');
		last = performance.now();
		paint();
		clock = setInterval(() => {
			if (!flush()) return suspend();
			paint();
			if (st.seg >= CAP) finishWord('cap');
		}, 100);
	};
	/** Stop everything that needs eyes on the screen (tab hidden, phone locked, pause button, a dialog). */
	const suspend = () => {
		if (phase === 'word' || phase === 'gap') {
			flush();
			go('hold');
		} else if (phase === 'count') go('pass');
	};

	/* ---------- flow ---------- */
	const start = async () => {
		if (!(await load())) return api.toast('<span>کلمه‌ها بارگذاری نشد؛ اینترنت را بررسی کن و دوباره بزن</span>', 'warn');
		newGame(0);
	};
	const newGame = (first) => {
		const n = cfg.n;
		const T = n / 2;
		const turns = [];
		for (let i = 0; i < n * cfg.rounds; i++) turns.push({ p: (first + i) % n, l: Math.floor(i / T), s: i % T });
		st = { v: 1, n, first, names: Array.from({ length: n }, (_, i) => nameOf(i)), rounds: cfg.rounds, level: cfg.level, topics: cfg.topics.slice(), bag: [], turns, laps: [], t: 0, word: '', seg: 0, log: [], undo: false, done: false, t0: Date.now() };
		from = -1;
		api.begin();
		awake(true);
		go('pass');
	};
	const ready = () => {
		const lp = lap();
		st.word = lp.words[turn().s];
		st.seg = 0;
		st.undo = false;
		go('count');
		let c = 3;
		const step = () => {
			const el = main.querySelector('[data-count]');
			if (!c) {
				tone(1047, 0.07);
				return run();
			}
			el.innerHTML = `<span>${fa(c)}</span>`;
			tone(660);
			c--;
			later(step, 750);
		};
		step();
	};
	const push = (k, pen) => {
		const e = { k, t: st.t, p: turn().p, w: st.word, ms: Math.max(100, Math.round(st.seg / 100) * 100), pen };
		if (turn().tb) e.tb = 1;
		st.log.push(e);
		st.undo = k !== 'cap';
	};
	/** Guessed, or the word's time ran out: the turn is over. */
	const finishWord = (k) => {
		if (phase !== 'word') return;
		if (!flush()) return suspend();
		if (k === 'ok' && st.seg >= CAP) k = 'cap';
		push(k, 0);
		if (k === 'ok') {
			api.sfx('coin');
			buzz(30);
		} else {
			api.sfx('over');
			buzz(200);
		}
		go('result');
		later(advance, k === 'ok' ? 1700 : 2600);
	};
	/** Foul or skip: penalty, then another word of the same topic and level. */
	const swap = (k) => {
		if (phase !== 'word' || (k === 'skip' && skipsLeft(teamOf(turn().p)) < 1)) return;
		if (!flush()) return suspend();
		push(k, k === 'foul' ? FOUL : SKIP);
		api.sfx(k === 'foul' ? 'wrong' : 'flip');
		buzz(k === 'foul' ? [60, 50, 60] : 20);
		const lp = st.laps[turn().l];
		st.word = draw(lp.id, lp.lvl, 1).words[0];
		st.seg = 0;
		go('gap');
		later(run, 1300);
	};
	const advance = () => {
		if (phase !== 'result') return;
		clearTimers();
		from = turn().p;
		st.t++;
		// The newest result can still be undone, so its achievement waits one turn.
		flash(st.log.slice(0, -1));
		go(st.t < st.turns.length ? 'pass' : 'final');
	};
	const flash = (log) => log.some((e) => e.k === 'ok' && e.ms < 5000) && api.unlock('flash');
	/** Take back the last result: same player, same word, same clock — behind a «continue» tap. */
	const undo = () => {
		if (!st || !st.undo || !st.log.length) return;
		const e = st.log.pop();
		st.undo = false;
		st.t = e.t;
		st.word = e.w;
		st.seg = e.ms;
		from = -1;
		api.sfx('flip');
		go('hold');
	};

	/* ---------- result ---------- */
	const ranking = () => {
		const rows = Array.from({ length: teams() }, (_, t) => {
			const log = logOf(t).filter((e) => !e.tb);
			const ok = log.filter((e) => e.k === 'ok').sort((a, b) => a.ms - b.ms);
			const by = [t, t + teams()].map((p) => ({ p, ms: sum(log.filter((e) => e.p === p)) })).sort((a, b) => a.ms - b.ms);
			return {
				t,
				total: sum(log),
				tb: sum(logOf(t).filter((e) => e.tb)),
				fast: ok[0],
				avg: sum(log) / (st.rounds * 2),
				fouls: log.filter((e) => e.k === 'foul').length,
				skips: log.filter((e) => e.k === 'skip').length,
				best: by[0].ms < by[1].ms ? by[0].p : -1,
			};
		}).sort((a, b) => a.total - b.total || a.tb - b.tb || a.t - b.t);
		const eq = (a, b) => a.total === b.total && a.tb === b.tb;
		rows.forEach((r, i) => (r.rank = i && eq(r, rows[i - 1]) ? rows[i - 1].rank : i + 1));
		return rows;
	};
	const finish = () => {
		const rows = ranking();
		const win = rows.filter((r) => r.rank === 1);
		awake(false);
		st.undo = false;
		go('end');
		api.sfx('level');
		buzz([30, 60, 30]);
		if (!st.done) {
			st.done = true;
			const ms = Date.now() - st.t0;
			store.record(api.engine, 0, Math.min(ms, 2 * 36e5)); // counts the play; there is no score
			api.emit && api.emit('kmpr:game-over', { slug: api.engine, mode: 'local', score: 0, won: true, durationMs: ms });
			api.unlock('first_round');
			if (st.n === 8) api.unlock('full_table');
		}
		flash(st.log);
		if (win.length === 1) {
			if (!logOf(win[0].t).some((e) => e.k === 'foul' || e.k === 'skip')) api.unlock('clean');
			if (rows[1].total - win[0].total < 3000) api.unlock('photo_finish');
		}
	};
	/** Tie on top: one more lap for the tied teams only; counted apart from the totals. */
	const tieBreak = () => {
		const win = ranking().filter((r) => r.rank === 1);
		if (win.length < 2) return;
		const l = st.laps.length;
		const k = st.turns.filter((x) => x.tb).length;
		win.forEach((r, s) => st.turns.push({ p: r.t + (k % 2 ? teams() : 0), l, s, tb: 1 }));
		from = -1;
		awake(true);
		go('pass');
	};

	/* ---------- views ---------- */
	/** Round table from above. Seat 0 is at the bottom and seats go clockwise. */
	const pos = (i, n) => {
		const a = Math.PI / 2 + (i * 2 * Math.PI) / n;
		return `left:calc(50% + ${Math.cos(a).toFixed(4)}*(50% - var(--sx)));top:calc(50% + ${Math.sin(a).toFixed(4)}*(50% - var(--sy)))`;
	};
	const table = (n, names, center, { on = -1, win = [], edit = false } = {}) => {
		const T = n / 2;
		let lines = '';
		if (edit)
			for (let i = 0; i < T; i++) {
				const a = Math.PI / 2 + (i * Math.PI) / T;
				const [x, y] = [Math.cos(a) * 33, Math.sin(a) * 36];
				lines += `<line x1="${50 + x}" y1="${50 + y}" x2="${50 - x}" y2="${50 - y}" stroke="${COLORS[i]}"/>`;
			}
		const seats = names
			.map((name, i) => {
				const cls = `dr-seat${on < 0 && !win.length ? ' is-team' : on === i || win.includes(i % T) ? ' is-on' : on >= 0 && i % T === on % T ? ' is-team' : ''}`;
				const s = `style="--c:${COLORS[i % T]};${pos(i, n)}"`;
				return edit ? `<button type="button" class="${cls}" ${s} data-do="names" data-i="${i}" aria-label="اسم ${esc(name)} را عوض کن">${bdi(name)}</button>` : `<span class="${cls}" ${s}>${bdi(name)}</span>`;
			})
			.join('');
		return `<div class="dr-table" data-n="${n}"><div class="dr-top"></div>${lines ? `<svg class="dr-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>` : ''}${on >= 0 ? `<i class="dr-token" style="--c:${COLORS[on % T]};${pos(on, n)}">${svg(I.phone, 20)}</i>` : ''}${seats}<div class="dr-center">${center}</div></div>`;
	};
	const seg = (key, list, cur) => `<div class="dr-seg" role="group">${list.map(([v, l]) => `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
	const btn = (act, label, cls = '', attr = '') => `<button type="button" class="dr-btn ${cls}" data-do="${act}" ${attr}>${label}</button>`;
	const undoBtn = (label) => (st.undo ? `<button type="button" class="dr-link" data-do="undo">${svg(I.undo, 18)}<span>${label}</span></button>` : '');
	const UNDO = { ok: 'اشتباهی «درست گفت» زدم', foul: 'خطا نبود، برگردان', skip: 'رد نکن، برگردان' };
	const accent = () => `style="--c:${COLORS[teamOf(turn().p)]}"`;

	const V = {
		idle: () => '',
		load: () => '<p class="dr-wait">در حال آماده کردن کلمه‌ها…</p>',
		setup() {
			const lv = LEVELS.find((l) => l[0] === cfg.level)[1];
			const all = !TOPICS || cfg.topics.length === TOPICS.length;
			const tp = all ? 'همه موضوع‌ها' : cfg.topics.length === 1 ? topic(cfg.topics[0]).title : `${fa(cfg.topics.length)} موضوع`;
			const min = Math.max(2, Math.round((cfg.n * cfg.rounds * 30) / 60));
			return `<div class="dr-setup dr-split">
				${table(cfg.n, Array.from({ length: cfg.n }, (_, i) => nameOf(i)), '<p class="dr-rule">روبه‌رویی‌ات<br>هم‌تیمی توست</p>', { edit: true })}
				<div class="dr-side">
					<p class="dr-lead">دور هم بنشینید. برای نوشتن اسم‌ها روی هر جا بزنید.</p>
					${seg('n', [[4, '۴ نفر'], [6, '۶ نفر'], [8, '۸ نفر']], cfg.n)}
					<button type="button" class="dr-row" data-do="opts"><span><b>هر نفر ${fa(cfg.rounds)} کلمه، ${lv}</b><small>${tp}، حدود ${fa(min)} دقیقه</small></span><em>تغییر</em>${svg(I.next, 18)}</button>
					${btn('start', 'شروع بازی', 'is-main')}
				</div>
			</div>`;
		},
		opts() {
			const all = cfg.topics.length === TOPICS.length;
			return `<div class="dr-opts">
				<div class="dr-head"><button type="button" class="dr-icon" data-do="setup" aria-label="برگشت">${svg(I.back)}</button><h3>تنظیم بازی</h3></div>
				<div class="dr-scroll">
					<section><h4>هر نفر چند کلمه توضیح بدهد؟</h4>${seg('rounds', ROUNDS.map((r) => [r, `${fa(r)} کلمه`]), cfg.rounds)}</section>
					<section><h4>سختی کلمه‌ها</h4>${seg('level', LEVELS, cfg.level)}</section>
					<section class="is-wide"><div class="dr-h"><h4>موضوع‌ها</h4><button type="button" class="dr-link" data-do="all">${all ? 'فقط یکی' : 'انتخاب همه'}</button></div>
						<div class="dr-topics">${TOPICS.map((t) => `<button type="button" data-topic="${t.id}" aria-pressed="${cfg.topics.includes(t.id)}"><span>${t.title}</span><small>${fa(t.levels.flat().length)}</small></button>`).join('')}</div></section>
				</div>
				${btn('start', 'شروع بازی', 'is-main')}
			</div>`;
		},
		pass() {
			const { p, tb } = turn();
			const lp = lap();
			const T = teams();
			const prev = st.log[st.log.length - 1];
			const info = st.log.length
				? `<div class="dr-totals">${Array.from({ length: T }, (_, i) => `<span style="--c:${COLORS[i]}"${i === teamOf(p) ? ' class="is-on"' : ''}><b>${sec(sum(logOf(i).filter((e) => !!e.tb === !!tb)))}</b><small>${pair(i)}</small></span>`).join('')}</div>`
				: '<p class="dr-lead">خود کلمه، هم‌خانواده و ترجمه‌اش را نگو. بقیه حواسشان هست!</p>';
			return `<div class="dr-pass dr-split" ${accent()}>
				${table(st.n, st.names, `<p class="dr-to">${st.t && from !== p ? 'گوشی را بده به' : 'نوبت توست'}</p><p class="dr-who">${bdi(nm(p))}</p>`, { on: p })}
				<div class="dr-side">
					<p class="dr-topic">${tb ? 'کلمه تساوی‌شکن، ' : ''}موضوع: <b>${topic(lp.id).title}</b></p>
					${info}
					${btn('ready', `<span>${bdi(nm(p))} هستم، نشانم بده</span>`, 'is-main is-team')}
					${prev && st.undo ? undoBtn(UNDO.ok) : ''}
				</div>
			</div>`;
		},
		count: () => `<div class="dr-mid" ${accent()}><p class="dr-to">${bdi(nm(mate(turn().p)))} باید حدس بزند</p><div class="dr-count" data-count aria-live="assertive"></div><p class="dr-lead">گوشی را طوری بگیر که هم‌تیمی‌ات نبیند</p></div>`,
		word() {
			const { p } = turn();
			const left = skipsLeft(teamOf(p));
			const e = turnLog().pop();
			return `<div class="dr-word" ${accent()}>
				<div class="dr-bar"><p>${bdi(nm(p))} توضیح می‌دهد، ${bdi(nm(mate(p)))} حدس می‌زند</p>${e && st.undo ? `<button type="button" class="dr-icon" data-do="undo" aria-label="${UNDO[e.k]}">${svg(I.undo)}</button>` : ''}<button type="button" class="dr-icon" data-do="pause" aria-label="مکث">${svg(I.pause)}</button></div>
				<div class="dr-card"><svg class="dr-ring" aria-hidden="true"><rect width="100%" height="100%" rx="26"/><rect width="100%" height="100%" rx="26" pathLength="1" data-ring/></svg>
					<small>${topic(st.laps[turn().l].id).title}</small>
					<div class="dr-fit"><b data-fit>${esc(st.word)}</b></div>
					<p class="dr-sec"><span data-sec></span> ثانیه</p>
				</div>
				<div class="dr-acts">
					${btn('foul', `خطا<small>${fa(FOUL / 1000)} ثانیه جریمه</small>`)}
					${btn('skip', `رد کردن<small>${left > 0 ? `${fa(SKIP / 1000)} ثانیه جریمه، ${fa(left)} بار` : 'تمام شد'}</small>`, '', left > 0 ? '' : 'disabled')}
					${btn('ok', `${svg(I.check, 30)}درست گفت`, 'is-ok')}
				</div>
			</div>`;
		},
		gap() {
			const e = st.log[st.log.length - 1];
			return `<div class="dr-mid" ${accent()}><p class="dr-to">${e.k === 'foul' ? 'خطا شد' : 'رد شد'}</p><p class="dr-big">${fa(e.pen / 1000)}<small>ثانیه جریمه</small></p><p class="dr-lead">کلمه بعدی دارد می‌آید…</p></div>`;
		},
		hold: () => `<div class="dr-mid" ${accent()}><span class="dr-badge">${svg(I.pause, 34)}</span><p class="dr-who">زمان ایستاده</p><p class="dr-lead">کلمه پنهان است. تا اینجا ${sec(st.seg)} ثانیه از این کلمه گذشته.<br>گوشی باید دست ${bdi(nm(turn().p))} باشد.</p>${btn('go', 'ادامه بده', 'is-main is-team')}</div>`,
		result() {
			const log = turnLog();
			const e = log[log.length - 1];
			const pen = log.reduce((n, x) => n + x.pen, 0);
			const all = sum(log);
			return `<div class="dr-mid dr-res" ${accent()} data-do="next"><span class="dr-badge${e.k === 'ok' ? ' is-ok' : ''}">${svg(e.k === 'ok' ? I.check : I.stop, 40)}</span>
				<p class="dr-to">${e.k === 'ok' ? 'درست گفت' : 'وقت این کلمه تمام شد'}</p><p class="dr-word1">${esc(e.w)}</p>
				<p class="dr-big">${sec(all)}<small>ثانیه</small></p>${pen ? `<p class="dr-lead">${fa(pen / 1000)} ثانیه‌اش جریمه است</p>` : ''}</div>`;
		},
		final: () => `<div class="dr-mid"><span class="dr-badge">${svg(I.stop, 38)}</span><p class="dr-who">همه کلمه‌ها تمام شد</p><p class="dr-lead">حدس می‌زنید کدام تیم کمتر وقت گرفته؟</p>${btn('finish', 'نتیجه را ببینیم', 'is-main')}${undoBtn(UNDO.ok)}</div>`,
		end() {
			const rows = ranking();
			const win = rows.filter((r) => r.rank === 1);
			const max = Math.max(...rows.map((r) => r.total), 1);
			const gap = (rows[win.length] || win[0]).total - win[0].total;
			const one = win.length === 1;
			const fact = one ? (win[0].tb ? 'با کلمه تساوی‌شکن بردند' : `${sec(gap)} ثانیه جلوتر از تیم دوم`) : 'زمانشان دقیقاً یکی شد';
			return `<div class="dr-end">
				<div class="dr-scroll">
					<div class="dr-win" style="--c:${COLORS[win[0].t]}">
						<p class="dr-to">${one ? 'برنده این دست' : 'تساوی، برد مشترک'}</p>
						${win.map((r) => `<div class="dr-duo" style="--c:${COLORS[r.t]}"><span>${bdi(nm(r.t))}</span><i></i><span>${bdi(nm(r.t + teams()))}</span></div>`).join('')}
						<p class="dr-lead">${fact}</p>
					</div>
					<ol class="dr-rank">${rows
						.map(
							(r, i) => `<li style="--c:${COLORS[r.t]};--p:${(r.total / max).toFixed(3)};--d:${i * 90}ms"><div class="dr-rk"><em>${fa(r.rank)}</em><strong>${pair(r.t)}</strong><b>${sec(r.total)}<small>ثانیه</small></b></div><i class="dr-len"></i>
							<p>${[
								r.fast ? `سریع‌ترین: <span>${esc(r.fast.w)}</span> در ${sec(r.fast.ms)} ثانیه` : 'هیچ کلمه‌ای حدس زده نشد',
								`میانگین ${sec(r.avg)} ثانیه`,
								r.fouls || r.skips ? [r.fouls && `${fa(r.fouls)} خطا`, r.skips && `${fa(r.skips)} رد`].filter(Boolean).join(' و ') : 'بی‌خطا',
								r.best >= 0 && `بهترین توضیح‌دهنده: ${bdi(nm(r.best))}`,
								r.tb && `تساوی‌شکن ${sec(r.tb)} ثانیه`,
							]
								.filter(Boolean)
								.map((x) => `<span>${x}</span>`)
								.join('')}</p></li>`
						)
						.join('')}</ol>
					${api.endExtras ? api.endExtras() : ''}
				</div>
				<div class="dr-foot">${one ? '' : btn('tie', 'شکستن تساوی با یک کلمه', 'is-wide')}${btn('again', 'یک دست دیگر', 'is-main')}${btn('teams', 'تغییر تیم‌ها')}</div>
			</div>`;
		},
	};

	const fit = () => {
		const el = main.querySelector('[data-fit]');
		if (!el) return;
		const box = el.parentElement;
		let s = Math.min(150, box.clientHeight * 0.8, box.clientWidth * 0.42);
		for (; s > 18; s -= 2) {
			el.style.fontSize = `${s}px`;
			if (el.scrollWidth <= box.clientWidth && el.offsetHeight <= box.clientHeight) break;
		}
	};
	/** The phone slides around the table from the last seat to the new one. */
	const travel = () => {
		const el = main.querySelector('.dr-token');
		const to = turn().p;
		if (from < 0 || from === to || !el || !el.animate || api.reducedMotion) return;
		const n = st.n;
		const steps = (to - from + n) % n;
		const f = Array.from({ length: 13 }, (_, i) => {
			const [l, t] = pos(from + (steps * i) / 12, n).split(';');
			return { left: l.slice(5), top: t.slice(4) };
		});
		el.animate(f, { duration: 550 + 120 * steps, easing: 'cubic-bezier(.45,0,.2,1)' });
	};
	const go = (p) => {
		clearTimers();
		phase = p;
		main.innerHTML = V[p]();
		root.dataset.phase = p;
		closeSheet();
		lockT = performance.now() + 350;
		if (p === 'word') fit();
		if (p === 'pass') travel();
		if (st && p !== 'setup' && p !== 'opts') {
			const { tb } = st.turns[Math.min(st.t, st.turns.length - 1)];
			api.hud({ levelLabel: 'دور', level: tb ? 'تساوی' : `${fa(Math.min(st.rounds, Math.floor(st.t / st.n) + 1))} از ${fa(st.rounds)}` });
			stage.focus({ preventScroll: true });
		}
		if (playing() && api.save) api.save();
	};
	const toSetup = () => {
		st = null;
		awake(false);
		go('setup');
		load().then(() => phase === 'setup' && go('setup'));
	};

	/* ---------- sheets ---------- */
	const openSheet = (html, kind) => {
		sheet.innerHTML = `<div class="dr-box" role="dialog" aria-modal="true" data-kind="${kind}">${html}</div>`;
		sheet.hidden = false;
		main.inert = true;
	};
	const closeSheet = () => {
		if (sheet.hidden) return;
		sheet.hidden = true;
		sheet.innerHTML = '';
		main.inert = false;
	};
	const namesSheet = (focus = -1) => {
		const T = cfg.n / 2;
		const inp = (i) => `<input type="text" maxlength="12" value="${esc(cfg.names[i] || '')}" placeholder="نفر ${fa(i + 1)}" data-name="${i}" aria-label="اسم نفر ${fa(i + 1)}" autocomplete="off" enterkeyhint="next">`;
		openSheet(
			`<h3>اسم‌ها</h3><p class="dr-lead">هر ردیف یک تیم است که روبه‌روی هم می‌نشینند.</p>
			${Array.from({ length: T }, (_, i) => `<div class="dr-pair" style="--c:${COLORS[i]}">${inp(i)}<i></i>${inp(i + T)}</div>`).join('')}
			<div class="dr-foot">${btn('names-ok', 'تمام', 'is-main')}${btn('mix', `${svg(I.mix, 20)}قاطی کردن تیم‌ها`)}</div>`,
			'names'
		);
		const el = focus >= 0 && sheet.querySelector(`[data-name="${focus}"]`);
		if (el) {
			el.focus({ preventScroll: true });
			el.select();
		}
	};
	const leaveSheet = () => {
		suspend();
		openSheet(`<h3>این دست را تمام کنیم؟</h3><p class="dr-lead">زمان‌های این دست پاک می‌شود.</p>${btn('stay', 'ادامه همین بازی', 'is-main')}${btn('again', 'از نو با همین نفرات')}${btn('teams', 'تغییر تیم‌ها و تنظیمات')}`, 'leave');
	};
	const readNames = () => sheet.querySelectorAll('[data-name]').forEach((i) => (cfg.names[Number(i.dataset.name)] = i.value.trim()));

	/* ---------- input ---------- */
	const DO = {
		start,
		setup: toSetup,
		teams: toSetup,
		opts: async () => ((await load()) ? go('opts') : start()),
		names: (b) => namesSheet(Number(b.dataset.i)),
		'names-ok'() {
			readNames();
			save();
			go('setup');
		},
		mix() {
			readNames();
			// Only written names move; empty seats keep their default label.
			const cur = shuffle(Array.from({ length: cfg.n }, (_, i) => cfg.names[i] || ''));
			cur.forEach((v, i) => (cfg.names[i] = v));
			save();
			namesSheet();
		},
		all() {
			cfg.topics = cfg.topics.length === TOPICS.length ? [TOPICS[0].id] : TOPICS.map((t) => t.id);
			save();
			keepScroll(() => go('opts'));
		},
		ready: () => phase === 'pass' && ready(),
		ok: () => finishWord('ok'),
		foul: () => swap('foul'),
		skip: () => swap('skip'),
		pause: suspend,
		go: () => phase === 'hold' && run(),
		next: advance,
		undo,
		finish: () => phase === 'final' && finish(),
		tie: tieBreak,
		stay: closeSheet,
		again: () => newGame(st ? (st.first + 1) % st.n : 0),
	};
	const keepScroll = (fn) => {
		const y = main.querySelector('.dr-scroll')?.scrollTop || 0;
		fn();
		const el = main.querySelector('.dr-scroll');
		if (el) el.scrollTop = y;
	};
	/** Same action from a tap or a key; the short lock swallows double taps right after a screen change. */
	const act = (name, b) => {
		if (phase in { word: 1, pass: 1, result: 1, final: 1, hold: 1, end: 1 } && sheet.hidden && performance.now() < lockT) return;
		if (!/^(ok|foul|skip|undo)$/.test(name)) api.sfx('click');
		DO[name](b);
	};
	L.on(root, 'click', (e) => {
		if (e.target === sheet && sheet.firstElementChild.dataset.kind === 'names') return DO['names-ok']();
		const b = e.target.closest('[data-do],[data-set],[data-topic]');
		if (!b || b.disabled) return;
		const d = b.dataset;
		if (d.do) return act(d.do, b);
		api.sfx('click');
		if (d.set) {
			cfg[d.set] = d.set === 'level' ? d.v : Number(d.v);
		} else {
			const on = cfg.topics.includes(d.topic);
			if (on && cfg.topics.length === 1) return api.toast('<span>دست‌کم یک موضوع لازم است</span>');
			cfg.topics = on ? cfg.topics.filter((x) => x !== d.topic) : [...cfg.topics, d.topic];
		}
		save();
		keepScroll(() => go(phase));
	});
	L.on(root, 'keydown', (e) => {
		const i = e.target.closest('[data-name]');
		if (!i || e.key !== 'Enter') return;
		e.preventDefault();
		const all = [...sheet.querySelectorAll('[data-name]')];
		const nx = all[all.indexOf(i) + 1];
		nx ? nx.focus() : DO['names-ok']();
	});
	const KEYS = { pass: { Space: 'ready', KeyZ: 'undo' }, word: { Space: 'ok', KeyF: 'foul', KeyS: 'skip', KeyZ: 'undo', KeyP: 'pause' }, hold: { Space: 'go' }, result: { Space: 'next' }, final: { Space: 'finish', KeyZ: 'undo' } };
	L.on(document, 'keydown', (e) => {
		if (!api.running || !sheet.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
		const a = document.activeElement;
		if (a && a !== document.body && a !== stage && (!root.contains(a) || /Enter|Space/.test(e.code))) return; // a focused button handles its own Enter / Space
		const name = (KEYS[phase] || {})[/Enter/.test(e.code) ? 'Space' : e.code];
		if (!name) return;
		e.preventDefault();
		if (!e.repeat) act(name);
	});
	L.on(document, 'visibilitychange', () => {
		if (document.hidden) suspend();
		else if (playing()) awake(true);
	});
	L.on(window, 'pagehide', suspend);
	const ro = 'ResizeObserver' in window ? new ResizeObserver(fit) : null;
	ro && ro.observe(stage);
	document.fonts && document.fonts.ready.then(fit);
	load();

	api._matchUI = { levels: [], open: () => (playing() ? leaveSheet() : phase === 'end' && toSetup()) };

	const inst = {
		noAutoPause: true, // the word screen hides itself; no pause overlay over the setup
		start(opts = {}) {
			if (opts.restoring) return go('load');
			// «شروع دوباره» in the shell bar must not wipe a running party by accident.
			if (playing()) return leaveSheet();
			if (phase === 'end') return DO.again();
			toSetup();
		},
		pause: suspend,
		resume() {},
		serialize() {
			if (!playing()) return null;
			if (phase === 'word') flush();
			return { ...st, phase };
		},
		async restore(d) {
			if (!(await load()) || !d || d.v !== 1 || !Array.isArray(d.log) || (d.phase !== 'final' && !d.turns[d.t])) return toSetup();
			const { phase: p, ...rest } = d;
			st = rest;
			st.log.forEach((e) => used.add(e.w));
			awake(true);
			if (p === 'result') {
				phase = p;
				advance();
			} else go(p === 'final' ? p : /word|gap|hold/.test(p) ? 'hold' : 'pass');
		},
		destroy() {
			clearTimers();
			phase = 'idle';
			st = null;
			awake(false);
			L.off();
			ro && ro.disconnect();
			root.remove();
			stage.classList.remove('dr-stage');
		},
		/** QC hook (read-only in practice; tests may set st.seg to reach the word cap). */
		get dbg() {
			return { phase, st, cfg, timers: timers.size, clock: !!clock, rank: st ? ranking() : null, topics: TOPICS, wake: !!wake };
		},
	};
	stage.kmprDebug = inst;
	return inst;
}
