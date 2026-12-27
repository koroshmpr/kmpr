/**
 * «دور» — party word game on ONE phone. 4 / 6 / 8 players sit around a table; player i and i + n/2 (opposite) are a
 * team. The holder gets a word across without saying it while only that team's clock runs; then the phone goes to the
 * next player (clockwise = the player on the left). Least total time wins.
 *
 * Two modes (cfg.mode): «calm» = the above, a fixed number of words each. «speed» = rounds with one shared clock that never
 * stops for a right answer: the phone runs round the table, every team also burns its own bank (st.bank). Round clock at 0:
 * the team in turn loses BELL. Bank at 0: the team is out, the round pauses until the next player taps. Last team standing
 * (or most time left) wins. Speed state: p, r, rl, bank, out, at ('word'|'pass'), grace, over, snap (one-step undo).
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
const RECENT = 6000; // words remembered across sessions: the whole bank
const BELL = 10000; // speed: the team in turn when the round clock runs out
const GRACE = 3000; // speed: free time to hand the phone over
const COLORS = ['#f5a524', '#5cb8f2', '#4cc79a', '#f28b9c'];
const LEVELS = [
	['easy', 'آسان', [0]],
	['normal', 'متوسط', [0, 1, 1, 0, 1, 2]],
	['hard', 'سخت', [1, 2, 2]],
];
const ROUNDS = [2, 3, 5];
const MODES = [['calm', 'آرام'], ['speed', 'سرعتی']];
const SPEED = [2, 3, 4, 5]; // rounds and minutes
const BANK = [['low', 'کم', 0.85], ['mid', 'معمولی', 1], ['high', 'زیاد', 1.25]];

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
const mmss = (ms) => {
	const s = Math.max(0, Math.ceil(ms / 1000));
	return `${fa(Math.floor(s / 60))}:${fa(s % 60).padStart(2, '۰')}`;
};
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
	let phase = 'idle'; // idle load setup opts pass count word gap hold result final end; speed: spass bell burn
	let st = null; // running game, plain JSON (see newGame)
	let clock = 0;
	let last = 0;
	let lockT = 0;
	let wake = null;
	let from = -1; // seat the phone travels from on the next pass screen

	/* ---------- settings ---------- */
	const cfg = { n: 4, names: [], rounds: 3, level: 'normal', topics: [], seen: [], mode: 'calm', sr: 3, sm: 0, sf: 'mid' }; // sm 0 = by the number of players
	try {
		const c = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
		if ([4, 6, 8].includes(c.n)) cfg.n = c.n;
		if (ROUNDS.includes(c.rounds)) cfg.rounds = c.rounds;
		if (LEVELS.some((l) => l[0] === c.level)) cfg.level = c.level;
		if (c.mode === 'speed') cfg.mode = c.mode;
		if (SPEED.includes(c.sr)) cfg.sr = c.sr;
		if (SPEED.includes(c.sm)) cfg.sm = c.sm;
		if (BANK.some((b) => b[0] === c.sf)) cfg.sf = c.sf;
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

	const mins = () => cfg.sm || (cfg.n === 8 ? 4 : 3);
	/** Each team's bank: the whole playing time shared between the teams, times the chosen factor (whole 5 s). */
	const bankOf = () => Math.round(((cfg.sr * mins() * 60) / (cfg.n / 2)) * BANK.find((b) => b[0] === cfg.sf)[2] / 5) * 5000;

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
	const fast = () => st.mode === 'speed';
	const turn = () => (fast() ? { p: st.p, l: 0 } : st.turns[st.t]);
	const base = () => st.n * st.rounds;
	const logOf = (t) => st.log.filter((e) => teamOf(e.p) === t);
	const turnLog = (t = st.t) => st.log.filter((e) => e.t === t);
	const skipsLeft = (t) => SKIPS - logOf(t).filter((e) => e.k === 'skip' && (!fast() || e.r === st.r)).length;
	const alive = () => Array.from({ length: teams() }, (_, t) => t).filter((t) => !st.out.includes(t));
	const nextSeat = (p) => {
		do p = (p + 1) % st.n;
		while (st.out.includes(teamOf(p)));
		return p;
	};
	const topic = (id) => TOPICS.find((x) => x.id === id) || TOPICS[0];
	const lap = () => {
		const { l } = turn();
		if (!st.laps[l]) {
			const seq = LEVELS.find((x) => x[0] === st.level)[2];
			st.laps[l] = drawLap(seq[l % seq.length], st.turns.filter((x) => x.l === l).length);
		}
		return st.laps[l];
	};

	/** Next topic of the shuffled bag that still has k words nobody has seen at this level; then the words themselves. */
	const drawLap = (lvl, k) => {
		const old = new Set([...cfg.seen, ...st.drawn]);
		const fresh = (id) => topic(id).levels[lvl].filter((w) => !old.has(w)).length >= k;
		if (!st.bag.some(fresh)) st.bag = shuffle(st.topics);
		const id = st.bag.find(fresh) || st.bag[0];
		st.bag = st.bag.filter((x) => x !== id);
		return draw(id, lvl, k);
	};
	/**
	 * k words of one topic and one level that were not in this game yet: the right level first, unseen before seen
	 * (oldest first). A topic that is used up hands over to another one, so a word never comes twice in a game.
	 */
	const draw = (id, lvl, k) => {
		const seen = new Map(cfg.seen.map((w, i) => [w, i]));
		const mine = new Set(st.drawn);
		const at = (w) => (seen.has(w) ? seen.get(w) : -1);
		const order = [0, 1, 2].sort((a, b) => Math.abs(a - lvl) - Math.abs(b - lvl));
		let got = null;
		for (const tid of [id, ...shuffle(st.topics), ...shuffle(TOPICS.map((t) => t.id))]) {
			for (const l of order) {
				const free = shuffle(topic(tid).levels[l].filter((w) => !mine.has(w)));
				if (free.length >= k) {
					got = { id: tid, lvl: l, words: free.sort((a, b) => at(a) - at(b)).slice(0, k) };
					break;
				}
			}
			if (got) break;
		}
		const set = new Set(got.words);
		st.drawn.push(...got.words);
		cfg.seen = [...cfg.seen.filter((w) => !set.has(w)), ...got.words].slice(-RECENT);
		save();
		return got;
	};

	/* ---------- clock: runs only in phase «word» (speed: and «spass») ---------- */
	const flush = () => {
		if (!clock) return true;
		const now = performance.now();
		const d = now - last;
		last = now;
		if (d > 2500) return false; // the phone slept without telling us: that time is nobody's fault
		if (fast()) spend(d);
		else st.seg = Math.min(CAP, st.seg + d);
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
		if (fast()) return srun();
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
		if (phase === 'word' || phase === 'gap' || phase === 'spass') {
			flush();
			if (fast() && settle()) return;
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
		st = { v: 1, mode: cfg.mode, drawn: [], n, first, names: Array.from({ length: n }, (_, i) => nameOf(i)), rounds: cfg.rounds, level: cfg.level, topics: cfg.topics.slice(), bag: [], turns, laps: [], t: 0, word: '', seg: 0, log: [], undo: false, done: false, t0: Date.now() };
		if (fast()) {
			const full = bankOf();
			Object.assign(st, { turns: [], rounds: cfg.sr, len: mins() * 60000, full, bank: Array(T).fill(full), out: [], p: first, r: 0, rl: mins() * 60000, at: 'word', grace: 0, over: false, queue: [], lp: null, k: 0, snap: null });
		}
		from = -1;
		api.begin();
		awake(true);
		go('pass');
	};
	const ready = () => {
		if (fast()) {
			st.at = 'word';
			st.word ||= deal();
		} else st.word = lap().words[turn().s];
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
		if (fast()) return sok();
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
		if (fast()) return sswap(k);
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
		if (fast()) {
			Object.assign(st, st.snap, { snap: null, undo: false });
			from = -1;
			api.sfx('flip');
			return go('hold');
		}
		const e = st.log.pop();
		st.undo = false;
		st.t = e.t;
		st.word = e.w;
		st.seg = e.ms;
		from = -1;
		api.sfx('flip');
		go('hold');
	};

	/* ---------- speed mode ---------- */
	/** One word per call; every team gets one word of the same topic and level before the topic changes. */
	const deal = () => {
		if (!st.queue.length) {
			const seq = LEVELS.find((x) => x[0] === st.level)[2];
			st.lp = drawLap(seq[st.k++ % seq.length], alive().length);
			st.queue = st.lp.words.slice();
		}
		return st.queue.pop();
	};
	/** d ms pass: always on the round clock; on the bank of the team in turn, except while the phone changes hands. */
	const spend = (d) => {
		d = Math.min(d, st.rl);
		st.rl -= d;
		if (st.at === 'word') st.seg += d;
		else {
			const g = Math.min(st.grace, d);
			st.grace -= g;
			d -= g;
		}
		const t = teamOf(st.p);
		st.bank[t] = Math.max(0, st.bank[t] - d);
	};
	/** Did a clock run out? Leaves the running phase if so. */
	const settle = () => {
		if (st.rl > 0 && st.bank[teamOf(st.p)] > 0) return false;
		const t = teamOf(st.p);
		st.undo = false;
		st.word = '';
		if (st.rl <= 0) {
			st.over = true;
			if (st.bank[t] > 0) {
				st.log.push({ k: 'bell', t: st.log.length, r: st.r, p: st.p, w: '', ms: 0, pen: BELL });
				st.bank[t] = Math.max(0, st.bank[t] - BELL);
			}
		}
		if (st.bank[t] <= 0) burn();
		else {
			api.sfx('over');
			buzz([200, 80, 200]);
			go('bell');
		}
		return true;
	};
	const burn = () => {
		st.out.push(teamOf(st.p));
		st.queue = [];
		api.sfx('over');
		buzz([80, 60, 80, 60, 300]);
		go('burn');
	};
	const isLast = () => alive().length < 2 || (st.over && st.r + 1 >= st.rounds);
	const spaint = () => {
		const bank = st.bank[teamOf(st.p)];
		const put = (k, v) => {
			const el = main.querySelector(`[data-${k}]`);
			if (el && el.textContent !== v) el.textContent = v;
		};
		put('sec', mmss(bank));
		put('round', mmss(st.rl));
		const low = Math.ceil(Math.min(bank, st.rl) / 1000);
		const el = main.firstElementChild;
		el.classList.toggle('is-hot', bank <= 10000);
		el.classList.toggle('is-late', st.rl <= 10000);
		if (low <= 10 && el.dataset.low !== String(low)) {
			el.dataset.low = low;
			tone(low <= 3 ? 1175 : 880);
			if (low <= 3) buzz(20);
		}
		const ring = main.querySelector('[data-ring]');
		if (ring) ring.style.strokeDashoffset = (1 - bank / st.full).toFixed(4);
	};
	const srun = () => {
		go(st.at === 'word' ? 'word' : 'spass');
		last = performance.now();
		spaint();
		clock = setInterval(() => {
			if (!flush()) return suspend();
			if (!settle()) spaint();
		}, 100);
	};
	/** What the one-step undo puts back. */
	const keep = () => {
		const { p, word, seg, rl, at, queue, lp, k, r, over } = st;
		st.snap = { p, word, seg, rl, at, queue: queue.slice(), lp, k, r, over, grace: 0, bank: st.bank.slice(), out: st.out.slice(), log: st.log.slice() };
		st.undo = true;
	};
	const note = (k, pen) => st.log.push({ k, t: st.log.length, r: st.r, p: st.p, w: st.word, ms: Math.max(100, Math.round(st.seg / 100) * 100), pen });
	/** Right answer: nothing stops, the phone moves on. */
	const sok = () => {
		if (settle()) return;
		keep();
		note('ok', 0);
		api.sfx('coin');
		buzz(30);
		flash(st.log.slice(0, -1));
		from = st.p;
		Object.assign(st, { p: nextSeat(st.p), word: '', seg: 0, at: 'pass', grace: GRACE });
		srun();
	};
	const sswap = (k) => {
		if (settle()) return;
		keep();
		const pen = k === 'foul' ? FOUL : SKIP;
		const t = teamOf(st.p);
		note(k, pen);
		st.bank[t] = Math.max(0, st.bank[t] - pen);
		api.sfx(k === 'foul' ? 'wrong' : 'flip');
		buzz(k === 'foul' ? [60, 50, 60] : 20);
		st.seg = 0;
		st.word = '';
		if (!st.bank[t]) return burn();
		st.word = draw(st.lp.id, st.lp.lvl, 1).words[0];
		srun();
		const el = main.querySelector('.dr-sec');
		el && el.insertAdjacentHTML('beforeend', `<i class="dr-minus" dir="ltr">−${fa(pen / 1000)}</i>`);
	};
	/** The receiver has the phone: show the word (also resumes a round that stopped for a burned team). */
	const take = () => {
		if (phase === 'spass') {
			if (!flush()) return suspend();
			if (settle()) return;
		}
		Object.assign(st, { at: 'word', undo: false, snap: null, seg: 0, word: deal() });
		srun();
	};
	/** From the bell or burn screen: result, next round, or the same round with the neighbour. */
	const onward = () => {
		if (isLast()) return finish();
		const { over } = st;
		from = st.p;
		st.p = nextSeat(st.p);
		st.undo = false;
		st.snap = null;
		if (!over) return take();
		Object.assign(st, { r: st.r + 1, rl: st.len, over: false, at: 'word', seg: 0, word: '' });
		go('pass');
	};
	/** Alive teams by time left, then the burned ones: who burned last stands higher. */
	const srank = () => {
		const rows = Array.from({ length: teams() }, (_, t) => {
			const log = logOf(t);
			const ok = log.filter((e) => e.k === 'ok').sort((a, b) => a.ms - b.ms);
			const by = [t, t + teams()].map((p) => ok.filter((e) => e.p === p).length);
			return { t, left: st.bank[t], out: st.out.indexOf(t), ok: ok.length, fast: ok[0], fouls: log.filter((e) => e.k === 'foul').length, skips: log.filter((e) => e.k === 'skip').length, bells: log.filter((e) => e.k === 'bell').length, best: by[0] === by[1] ? -1 : by[0] > by[1] ? t : t + teams() };
		});
		const key = (x) => (x.out < 0 ? 1e9 + Math.round(x.left / 100) : x.out);
		rows.sort((a, b) => key(b) - key(a) || a.t - b.t);
		rows.forEach((x, i) => (x.rank = i && key(x) === key(rows[i - 1]) ? rows[i - 1].rank : i + 1));
		return rows;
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
		const rows = fast() ? srank() : ranking();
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
			if (fast() ? rows[1].out < 0 && win[0].left - rows[1].left < 3000 : rows[1].total - win[0].total < 3000) api.unlock('photo_finish');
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
	const table = (n, names, center, { on = -1, win = [], edit = false, out = [] } = {}) => {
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
				const cls = `dr-seat${on < 0 && !win.length ? ' is-team' : on === i || win.includes(i % T) ? ' is-on' : on >= 0 && i % T === on % T ? ' is-team' : ''}${out.includes(i % T) ? ' is-out' : ''}`;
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
	const banks = (on = -1) => `<div class="dr-totals">${st.bank.map((b, i) => `<span style="--c:${COLORS[i]}" class="${i === on ? 'is-on' : ''}${st.out.includes(i) ? ' is-out' : ''}"><b>${st.out.includes(i) ? 'سوخت' : mmss(b)}</b><small>${pair(i)}</small></span>`).join('')}</div>`;
	const accent = () => `style="--c:${COLORS[teamOf(turn().p)]}"`;

	const V = {
		idle: () => '',
		load: () => '<p class="dr-wait">در حال آماده کردن کلمه‌ها…</p>',
		setup() {
			const lv = LEVELS.find((l) => l[0] === cfg.level)[1];
			const all = !TOPICS || cfg.topics.length === TOPICS.length;
			const tp = all ? 'همه موضوع‌ها' : cfg.topics.length === 1 ? topic(cfg.topics[0]).title : `${fa(cfg.topics.length)} موضوع`;
			const quick = cfg.mode === 'speed';
			const min = Math.max(2, Math.round((cfg.n * cfg.rounds * 30) / 60));
			return `<div class="dr-setup dr-split">
				${table(cfg.n, Array.from({ length: cfg.n }, (_, i) => nameOf(i)), '<p class="dr-rule">روبه‌رویی‌ات<br>هم‌تیمی توست</p>', { edit: true })}
				<div class="dr-side">
					${seg('mode', MODES, cfg.mode)}
					<p class="dr-lead">${quick ? 'زمان راند نمی‌ایستد؛ بگو و گوشی را زود رد کن. تیمی که وقتش تمام شود می‌سوزد.' : 'هر کلمه زمان خودش را دارد. تیمی می‌برد که کمتر وقت بگیرد.'}</p>
					${seg('n', [[4, '۴ نفر'], [6, '۶ نفر'], [8, '۸ نفر']], cfg.n)}
					<button type="button" class="dr-row" data-do="opts"><span><b>${quick ? `${fa(cfg.sr)} راند ${fa(mins())} دقیقه‌ای` : `هر نفر ${fa(cfg.rounds)} کلمه`}، ${lv}</b><small>${tp}، ${quick ? `هر تیم ${mmss(bankOf())} وقت` : `حدود ${fa(min)} دقیقه`}</small></span><em>تغییر</em>${svg(I.next, 18)}</button>
					${btn('start', 'شروع بازی', 'is-main')}
				</div>
			</div>`;
		},
		opts() {
			const all = cfg.topics.length === TOPICS.length;
			return `<div class="dr-opts">
				<div class="dr-head"><button type="button" class="dr-icon" data-do="setup" aria-label="برگشت">${svg(I.back)}</button><h3>تنظیم بازی</h3></div>
				<div class="dr-scroll">
					${
						cfg.mode === 'speed'
							? `<section><h4>چند راند؟</h4>${seg('sr', SPEED.map((r) => [r, `${fa(r)} راند`]), cfg.sr)}</section>
					<section><h4>هر راند چند دقیقه؟</h4>${seg('sm', SPEED.map((r) => [r, `${fa(r)} دقیقه`]), mins())}</section>
					<section><h4>وقت هر تیم برای کل بازی: ${mmss(bankOf())}</h4>${seg('sf', BANK, cfg.sf)}</section>`
							: `<section><h4>هر نفر چند کلمه توضیح بدهد؟</h4>${seg('rounds', ROUNDS.map((r) => [r, `${fa(r)} کلمه`]), cfg.rounds)}</section>`
					}
					<section><h4>سختی کلمه‌ها</h4>${seg('level', LEVELS, cfg.level)}</section>
					<section class="is-wide"><div class="dr-h"><h4>موضوع‌ها</h4><button type="button" class="dr-link" data-do="all">${all ? 'فقط یکی' : 'انتخاب همه'}</button></div>
						<div class="dr-topics">${TOPICS.map((t) => `<button type="button" data-topic="${t.id}" aria-pressed="${cfg.topics.includes(t.id)}"><span>${t.title}</span><small>${fa(t.levels.flat().length)}</small></button>`).join('')}</div></section>
				</div>
				${btn('start', 'شروع بازی', 'is-main')}
			</div>`;
		},
		pass() {
			if (fast())
				return `<div class="dr-pass dr-split" ${accent()}>
				${table(st.n, st.names, `<p class="dr-to">${from >= 0 && from !== st.p ? 'گوشی را بده به' : 'نوبت توست'}</p><p class="dr-who">${bdi(nm(st.p))}</p>`, { on: st.p, out: st.out })}
				<div class="dr-side">
					<p class="dr-topic"><b>راند ${fa(st.r + 1)} از ${fa(st.rounds)}</b>، ${mmss(st.rl)} دقیقه</p>
					${st.r ? banks(teamOf(st.p)) : '<p class="dr-lead">با دکمه زیر زمان راه می‌افتد و تا زنگ راند نمی‌ایستد. خود کلمه، هم‌خانواده و ترجمه‌اش را نگو!</p>'}
					${btn('ready', `<span>${bdi(nm(st.p))} هستم، شروع راند</span>`, 'is-main is-team')}
				</div>
			</div>`;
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
		spass: () => `<div class="dr-pass dr-split dr-run" ${accent()}>
				${table(st.n, st.names, `<p class="dr-to">زود بده به</p><p class="dr-who">${bdi(nm(st.p))}</p>`, { on: st.p, out: st.out })}
				<div class="dr-side">
					<p class="dr-clocks"><span>راند <b data-round></b></span><span>وقت تیم <b data-sec></b></span></p>
					${btn('take', `<span>${bdi(nm(st.p))} هستم، کلمه را نشان بده</span>`, 'is-ok')}
					${undoBtn(UNDO.ok)}
				</div>
			</div>`,
		bell: () => `<div class="dr-mid" ${accent()}><span class="dr-badge">${svg(I.stop, 38)}</span><p class="dr-who">زنگ! راند ${fa(st.r + 1)} تمام شد</p>
				<p class="dr-lead">نوبت ${pair(teamOf(st.p))} بود: ${fa(BELL / 1000)} ثانیه از وقتشان کم شد.</p>${banks(teamOf(st.p))}
				${btn('onward', isLast() ? 'نتیجه را ببینیم' : `راند ${fa(st.r + 2)}`, 'is-main')}</div>`,
		burn() {
			const nx = isLast() ? -1 : nextSeat(st.p);
			return `<div class="dr-mid dr-burn" ${accent()}><span class="dr-badge">${svg(I.stop, 38)}</span><p class="dr-to">${pair(teamOf(st.p))}</p><p class="dr-who">تیم شما باخت</p>
				<p class="dr-lead">وقت تیم تمام شد${st.over ? ' و راند هم به آخر رسید' : isLast() ? '' : `؛ راند ایستاده و ${mmss(st.rl)} از آن مانده`}.</p>
				${nx < 0 ? btn('onward', 'نتیجه را ببینیم', 'is-main') : `<p class="dr-to" style="--c:${COLORS[teamOf(nx)]}">گوشی را بده به <b class="dr-nx">${bdi(nm(nx))}</b></p>${btn('onward', st.over ? `راند ${fa(st.r + 2)}` : `<span>${bdi(nm(nx))} هستم، ادامه راند</span>`, 'is-main is-team', `style="--c:${COLORS[teamOf(nx)]}"`)}`}
				${st.undo ? undoBtn(UNDO[st.log[st.log.length - 1].k]) : ''}</div>`;
		},
		count: () => `<div class="dr-mid" ${accent()}><p class="dr-to">${bdi(nm(mate(turn().p)))} باید حدس بزند</p><div class="dr-count" data-count aria-live="assertive"></div><p class="dr-lead">گوشی را طوری بگیر که هم‌تیمی‌ات نبیند</p></div>`,
		word() {
			const { p } = turn();
			const left = skipsLeft(teamOf(p));
			const e = fast() ? st.log[st.log.length - 1] : turnLog().pop();
			return `<div class="dr-word" ${accent()}>
				<div class="dr-bar"><p>${bdi(nm(p))} توضیح می‌دهد، ${bdi(nm(mate(p)))} حدس می‌زند</p>${e && st.undo ? `<button type="button" class="dr-icon" data-do="undo" aria-label="${UNDO[e.k]}">${svg(I.undo)}</button>` : ''}<button type="button" class="dr-icon" data-do="pause" aria-label="مکث">${svg(I.pause)}</button></div>
				<div class="dr-card"><svg class="dr-ring" aria-hidden="true"><rect width="100%" height="100%" rx="26"/><rect width="100%" height="100%" rx="26" pathLength="1" data-ring/></svg>
					<small>${fast() ? `${topic(st.lp.id).title}<span class="dr-round">راند <b data-round></b></span>` : topic(st.laps[turn().l].id).title}</small>
					<div class="dr-fit"><b data-fit>${esc(st.word)}</b></div>
					<p class="dr-sec">${fast() ? 'وقت تیم <span data-sec></span>' : '<span data-sec></span> ثانیه'}</p>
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
		hold: () => `<div class="dr-mid" ${accent()}><span class="dr-badge">${svg(I.pause, 34)}</span><p class="dr-who">زمان ایستاده</p><p class="dr-lead">${fast() ? `از راند ${mmss(st.rl)} مانده و از وقت تیم ${mmss(st.bank[teamOf(st.p)])}.` : `کلمه پنهان است. تا اینجا ${sec(st.seg)} ثانیه از این کلمه گذشته.`}<br>گوشی باید دست ${bdi(nm(turn().p))} باشد.</p>${btn('go', 'ادامه بده', 'is-main is-team')}</div>`,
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
			if (fast()) return V.send();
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

	V.send = () => {
		const rows = srank();
		const win = rows.filter((x) => x.rank === 1);
		const one = win.length === 1;
		const [a, b] = rows;
		const fact = !one ? 'وقتشان دقیقاً یکی ماند' : b.out >= 0 ? 'تنها تیمی که نسوخت' : `با ${mmss(a.left - b.left)} وقت بیشتر از تیم دوم`;
		return `<div class="dr-end">
			<div class="dr-scroll">
				<div class="dr-win" style="--c:${COLORS[a.t]}">
					<p class="dr-to">${one ? 'برنده این دست' : 'تساوی، برد مشترک'}</p>
					${win.map((x) => `<div class="dr-duo" style="--c:${COLORS[x.t]}"><span>${bdi(nm(x.t))}</span><i></i><span>${bdi(nm(x.t + teams()))}</span></div>`).join('')}
					<p class="dr-lead">${fact}</p>
				</div>
				<ol class="dr-rank">${rows
					.map(
						(x, i) => `<li style="--c:${COLORS[x.t]};--p:${(x.left / st.full).toFixed(3)};--d:${i * 90}ms"><div class="dr-rk"><em>${fa(x.rank)}</em><strong>${pair(x.t)}</strong><b>${x.out < 0 ? `${mmss(x.left)}<small>مانده</small>` : 'سوخت'}</b></div><i class="dr-len"></i>
						<p>${[
							`${fa(x.ok)} کلمه درست`,
							x.fast && `سریع‌ترین: <span>${esc(x.fast.w)}</span> در ${sec(x.fast.ms)} ثانیه`,
							[x.fouls && `${fa(x.fouls)} خطا`, x.skips && `${fa(x.skips)} رد`, x.bells && `${fa(x.bells)} جریمه زنگ`].filter(Boolean).join('، ') || 'بی‌جریمه',
							x.best >= 0 && `بهترین توضیح‌دهنده: ${bdi(nm(x.best))}`,
						]
							.filter(Boolean)
							.map((y) => `<span>${y}</span>`)
							.join('')}</p></li>`
					)
					.join('')}</ol>
				${api.endExtras ? api.endExtras() : ''}
			</div>
			<div class="dr-foot">${btn('again', 'یک دست دیگر', 'is-main')}${btn('teams', 'تغییر تیم‌ها')}</div>
		</div>`;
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
		stage.closest('[data-game-shell]')?.classList.toggle('is-choosing', !playing()); // «حالت» and «از نو» in the bar only during a round
		closeSheet();
		root.dataset.mode = st ? st.mode : cfg.mode;
		lockT = performance.now() + (p === 'bell' || p === 'burn' ? 900 : 350); // a late «درست گفت» must not close the bell
		if (p === 'word') fit();
		if (p === 'pass' || p === 'spass') travel();
		if (st && p !== 'setup' && p !== 'opts') {
			const { tb } = st.turns[Math.min(st.t, st.turns.length - 1)] || {};
			if (fast()) api.hud({ levelLabel: 'راند', level: `${fa(st.r + 1)} از ${fa(st.rounds)}` });
			else api.hud({ levelLabel: 'دور', level: tb ? 'تساوی' : `${fa(Math.min(st.rounds, Math.floor(st.t / st.n) + 1))} از ${fa(st.rounds)}` });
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
		take: () => phase === 'spass' && take(),
		onward: () => (phase === 'bell' || phase === 'burn') && onward(),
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
		if (phase in { spass: 1, bell: 1, burn: 1, word: 1, pass: 1, result: 1, final: 1, hold: 1, end: 1 } && sheet.hidden && performance.now() < lockT) return;
		if (!/^(ok|foul|skip|undo|take)$/.test(name)) api.sfx('click');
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
			cfg[d.set] = /^(level|mode|sf)$/.test(d.set) ? d.v : Number(d.v);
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
	const KEYS = { spass: { Space: 'take', KeyZ: 'undo', KeyP: 'pause' }, bell: { Space: 'onward' }, burn: { Space: 'onward', KeyZ: 'undo' }, pass: { Space: 'ready', KeyZ: 'undo' }, word: { Space: 'ok', KeyF: 'foul', KeyS: 'skip', KeyZ: 'undo', KeyP: 'pause' }, hold: { Space: 'go' }, result: { Space: 'next' }, final: { Space: 'finish', KeyZ: 'undo' } };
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
			if (phase === 'word' || phase === 'spass') flush();
			return { ...st, phase };
		},
		async restore(d) {
			if (!(await load()) || !d || d.v !== 1 || !Array.isArray(d.log) || (d.mode === 'speed' ? !Array.isArray(d.bank) : d.phase !== 'final' && !d.turns[d.t])) return toSetup();
			const { phase: p, ...rest } = d;
			st = rest;
			st.mode ||= 'calm'; // snapshots from before the speed mode
			st.drawn ||= [...st.log.map((e) => e.w), ...st.laps.flatMap((x) => (x ? x.words : [])), st.word];
			awake(true);
			if (p === 'result') {
				phase = p;
				advance();
			} else go(/final|bell|burn/.test(p) ? p : /word|gap|hold|spass/.test(p) ? 'hold' : 'pass');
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
			return { phase, st, cfg, timers: timers.size, clock: !!clock, rank: st ? (fast() ? srank() : ranking()) : null, topics: TOPICS, wake: !!wake, game: () => newGame(0), deal: () => deal() };
		},
	};
	stage.kmprDebug = inst;
	return inst;
}
