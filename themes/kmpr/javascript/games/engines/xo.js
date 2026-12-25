/**
 * «ایکس‌او» — tic-tac-toe vs AI (easy / medium / unbeatable), local 2-player and ONLINE rooms
 * (the server validates every move). Win streaks multiply the score, a lost round shows the cell that
 * decided it. Keys: 1–9, or arrows + Enter.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { fa, listeners, pick } from '../lib/util.js';

export const achievements = CATALOG.xo.achievements;

const EMPTY = '.........';
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LEVEL = { easy: 'آسان', medium: 'متوسط', hard: 'شکست‌ناپذیر' };
const POINTS = { easy: 100, medium: 300, hard: 1000 };
const DRAW_HARD = 150;
const CELL_NAME = ['گوشه بالا چپ', 'بالا وسط', 'گوشه بالا راست', 'وسط سمت چپ', 'خانه مرکز', 'وسط سمت راست', 'گوشه پایین چپ', 'پایین وسط', 'گوشه پایین راست'];

const other = (m) => (m === 'X' ? 'O' : 'X');
const put = (b, i, m) => b.slice(0, i) + m + b.slice(i + 1);
const empties = (b) => [...b].flatMap((c, i) => (c === '.' ? [i] : []));
const winnerOf = (b) => {
	for (const l of LINES) if (b[l[0]] !== '.' && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { mark: b[l[0]], line: l };
	return b.includes('.') ? null : { mark: 'draw', line: null };
};
/** Cells where `mark` completes three in a row right now. */
const winsFor = (b, mark) => empties(b).filter((i) => winnerOf(put(b, i, mark))?.mark === mark);

/* ---------- AI ---------- */
const solved = new Map();
/** Perfect play for the side to move: { s: score (>0 = wins, sooner is higher), cells: all best cells }. */
function solve(b, turn) {
	const key = b + turn;
	let r = solved.get(key);
	if (r) return r;
	const w = winnerOf(b);
	const free = empties(b);
	if (w) r = { s: w.mark === 'draw' ? 0 : w.mark === turn ? 1 + free.length : -1 - free.length, cells: [] };
	else {
		r = { s: -Infinity, cells: [] };
		for (const i of free) {
			const s = -solve(put(b, i, turn), other(turn)).s;
			if (s > r.s) r = { s, cells: [i] };
			else if (s === r.s) r.cells.push(i);
		}
	}
	solved.set(key, r);
	return r;
}
/** Among the equally good cells take one that leaves the opponent the most ways to go wrong. */
function sharpest(b, me) {
	const opp = other(me);
	let best = -1;
	let cells = [];
	for (const i of solve(b, me).cells) {
		const nb = put(b, i, me);
		const traps = empties(nb).filter((j) => solve(put(nb, j, opp), me).s > 0).length;
		if (traps > best) {
			best = traps;
			cells = [i];
		} else if (traps === best) cells.push(i);
	}
	return pick(cells);
}
function aiMove(b, me, level) {
	const free = empties(b);
	const win = winsFor(b, me);
	if (level === 'easy') return win.length && Math.random() < 0.35 ? win[0] : pick(free);
	if (level === 'medium') {
		if (win.length) return win[0];
		const block = winsFor(b, other(me));
		// Misses a block now and then: beatable, yet a casual player still loses as often as they win.
		if (block.length && Math.random() < 0.72) return block[0];
		if (b[4] === '.' && Math.random() < 0.4) return 4;
		return Math.random() < 0.25 ? pick(solve(b, me).cells) : pick(free);
	}
	return free.length === 9 ? pick([0, 2, 4, 6, 8]) : sharpest(b, me);
}

const MARK = {
	X: '<svg width="100%" height="100%" class="shrink-0 xo-mark xo-x" viewBox="0 0 100 100" aria-hidden="true"><path d="M25 25 75 75" pathLength="1"/><path d="M75 25 25 75" pathLength="1"/></svg>',
	O: '<svg width="100%" height="100%" class="shrink-0 xo-mark xo-o" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="27" pathLength="1"/></svg>',
	D: '<svg width="100%" height="100%" class="shrink-0 xo-mark xo-d" viewBox="0 0 100 100" aria-hidden="true"><path d="M28 50H72" pathLength="1"/></svg>',
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	stage.classList.add('xo-stage');
	const L = listeners();
	let board = EMPTY;
	let turn = 'X';
	let locked = false;
	let series = [0, 0, 0]; // X wins, O wins, draws
	let hist = []; // last rounds: 'X' | 'O' | 'D'
	let starter = 'X';
	let mode = null;
	let streak = 0;
	let last = -1; // last played cell
	let before = EMPTY; // board before the human's last move (to explain a loss)
	let waitNext = false; // round finished and its result was shown: a tap on the board goes on
	let runAt = 0;
	let cursor = 4;
	let lastShown = '';
	let sending = false;
	const HUMAN = 'X'; // vs AI the human is always X; who starts alternates
	const AI = 'O';

	/* Every delayed step goes through later(): it waits while the menu is open and dies with the round. */
	const timers = new Set();
	const later = (fn, ms) => {
		const id = setTimeout(() => {
			timers.delete(id);
			if (ui.layerOpen) later(fn, 300);
			else fn();
		}, ms);
		timers.add(id);
	};
	const stopTimers = () => {
		timers.forEach(clearTimeout);
		timers.clear();
	};
	const wipe = () => {
		stopTimers();
		board = before = EMPTY;
		last = -1;
		waitNext = false;
	};
	const roundOver = () => !!winnerOf(board);

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: LEVEL.easy, hint: 'برای گرم کردن؛ زیاد اشتباه می‌کند' },
			{ id: 'medium', label: LEVEL.medium, hint: 'می‌بندد و می‌زند، ولی به تله می‌افتد' },
			{ id: 'hard', label: LEVEL.hard, hint: 'هیچ اشتباهی نمی‌کند؛ مساوی گرفتن خودش برد است' },
		],
		local: true,
		face: true,
		online: true,
		clock: 25,
		seatLabel: (seat) => (seat === 0 ? 'ایکس (X)' : 'او (O)'),
		// Shown on «ادامه بازی فعلی» in the chooser.
		summary: () => {
			if (roundOver()) return `دست ${fa(rounds())} تمام شد`;
			const m = 9 - empties(board).length;
			return `دست ${fa(rounds() + 1)}، ${m ? `${fa(m)} حرکت انجام شده` : 'هنوز شروع نشده'}`;
		},
		activeSeat: (view) => (view.state && !view.state.over ? view.state.turn : null),
		onStart: (m) => {
			// «دوباره» after a finished round goes on with the same series and streak; anything else starts fresh.
			const goOn = mode && m.type === 'ai' && mode.type === 'ai' && m.level === mode.level && roundOver();
			mode = m;
			runAt = performance.now();
			if (!goOn) {
				series = [0, 0, 0];
				hist = [];
				streak = 0;
				starter = 'X';
			}
			wipe();
			if (m.type !== 'online') newRound();
		},
		onRoomState: (view) => renderOnline(view),
		resultText: (view) => (view.state.winner === 'draw' ? { title: 'مساوی!', text: 'هیچ‌کس سه‌تایی نشد.' } : null),
		onMenu: () => {
			mode = null;
			wipe();
			render();
			renderStrip();
			idlePlayers();
		},
	});

	const grid = document.createElement('div');
	grid.className = 'xo-grid';
	grid.setAttribute('role', 'group');
	grid.setAttribute('aria-label', 'صفحه ایکس‌او');
	grid.innerHTML = Array.from({ length: 9 }, (_, i) => `<button type="button" class="xo-cell" data-cell="${i}"><span class="xo-num" aria-hidden="true">${fa(i + 1)}</span></button>`).join('') + '<svg class="xo-line shrink-0" width="100%" height="100%" viewBox="0 0 300 300" aria-hidden="true"><line x1="0" y1="0" x2="0" y2="0" pathLength="1"/></svg>';
	ui.board.appendChild(grid);
	const cells = [...grid.querySelectorAll('[data-cell]')];
	const lineEl = grid.querySelector('.xo-line line');
	// Series strip under the board: last rounds + what the next win is worth.
	const strip = document.createElement('div');
	strip.className = 'xo-strip';
	ui.root.querySelector('.mx-foot').appendChild(strip);

	const rounds = () => series[0] + series[1] + series[2];
	const nextPoints = () => POINTS[mode.level] * Math.min(3, streak + 1);

	const idlePlayers = () =>
		ui.players([
			{ name: 'شما', avatar: playerAvatar('me'), sub: 'ایکس (X)', seat: 0 },
			{ name: 'حریف', avatar: playerAvatar({ player: 'xo-bot', avatar: { style: 'bot', hue: 200 } }), sub: 'او (O)', seat: 1 },
		]);
	const renderPlayers = () => {
		if (!mode || mode.type === 'online') return;
		const vsAi = mode.type === 'ai';
		const bot = { player: 'xo-bot-' + (mode.level || ''), avatar: { style: 'bot', hue: mode.level === 'hard' ? 340 : mode.level === 'medium' ? 265 : 200 } };
		ui.players(
			[
				{ name: vsAi ? 'شما' : 'بازیکن ایکس', avatar: vsAi ? playerAvatar('me') : playerAvatar({ player: 'local-X', avatar: { style: 'blocks', hue: 32 } }), sub: 'ایکس (X)', seat: 0 },
				{ name: vsAi ? 'هوش مصنوعی' : 'بازیکن او', avatar: vsAi ? playerAvatar(bot) : playerAvatar({ player: 'local-O', avatar: { style: 'blocks', hue: 200 } }), sub: 'او (O)', seat: 1 },
			],
			roundOver() ? null : turn === 'X' ? 0 : 1,
			series
		);
	};
	const renderStrip = () => {
		strip.hidden = !mode;
		if (!mode) return;
		const past = hist.length ? `<span class="xo-hist" role="img" aria-label="${fa(hist.length)} دست آخر">${hist.map((m) => `<i>${MARK[m]}</i>`).join('')}</span>` : '<span>سه‌تا در یک ردیف، ستون یا قطر بچینید</span>';
		let goal = `دست ${fa(rounds() + (roundOver() ? 0 : 1))}`;
		if (mode.type === 'ai') {
			if (mode.level === 'hard') goal = `مساوی: <b>${fa(DRAW_HARD)}</b> امتیاز`;
			else goal = `برد ${streak ? `پیاپی ${fa(streak + 1)}` : ''}: <b>${fa(nextPoints())}</b> امتیاز`.replace(' :', ':');
		}
		strip.innerHTML = `${past}<span class="xo-goal">${goal}</span>`;
	};

	const render = (line = null) => {
		const over = roundOver();
		cells.forEach((c, i) => {
			const m = board[i];
			if (c.dataset.mark !== m) {
				c.dataset.mark = m;
				c.querySelector('.xo-mark')?.remove();
				if (m !== '.') c.insertAdjacentHTML('beforeend', MARK[m]);
			}
			c.setAttribute('aria-label', `${CELL_NAME[i]}، ${m === '.' ? 'خالی' : m === 'X' ? 'ایکس' : 'او'}`);
			// aria-disabled (not disabled) keeps keyboard focus on the board between turns.
			c.setAttribute('aria-disabled', String(m !== '.' || locked || !mode));
			c.tabIndex = i === cursor ? 0 : -1;
			c.classList.toggle('is-win', !!line && line.includes(i));
			c.classList.toggle('is-last', i === last && !over);
			c.classList.remove('is-missed');
		});
		grid.dataset.turn = locked || !mode || over ? '' : turn;
		grid.classList.toggle('is-over', over);
		grid.classList.toggle('has-line', !!line);
		if (line) {
			grid.dataset.win = board[line[0]];
			// Cell centres: grid padding and gap are both 2.4% of the board.
			const pos = (i) => [52.4 + (i % 3) * 97.6, 52.4 + Math.floor(i / 3) * 97.6];
			const [a, b] = [pos(line[0]), pos(line[2])];
			const dx = (b[0] - a[0]) * 0.15;
			const dy = (b[1] - a[1]) * 0.15;
			lineEl.setAttribute('x1', a[0] - dx);
			lineEl.setAttribute('y1', a[1] - dy);
			lineEl.setAttribute('x2', b[0] + dx);
			lineEl.setAttribute('y2', b[1] + dy);
		}
	};

	/** Small win effect: dots from the winning cells (skipped with reduced motion) and a floating «+points». */
	const celebrate = (line, label = '') => {
		if (label) {
			const t = document.createElement('span');
			t.className = 'xo-float';
			t.textContent = label;
			grid.appendChild(t);
			setTimeout(() => t.remove(), 1400);
		}
		if (api.reducedMotion || !grid.animate) return;
		const color = board[line[0]] === 'X' ? '#f5a524' : '#38bdf8';
		for (let k = 0; k < 18; k++) {
			const c = line[k % 3];
			const d = document.createElement('i');
			d.className = 'xo-dot';
			d.style.cssText = `left:${((c % 3) + 0.5) * 33.33}%;top:${(Math.floor(c / 3) + 0.5) * 33.33}%;background:${k % 4 ? color : '#fff'}`;
			grid.appendChild(d);
			const a = Math.random() * Math.PI * 2;
			const r = 50 + Math.random() * 90;
			d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(0.2)`, opacity: 0 }], { duration: 650 + Math.random() * 350, delay: 250, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }).onfinish = () => d.remove();
		}
	};

	const newRound = () => {
		wipe();
		locked = false;
		turn = starter;
		render();
		renderPlayers();
		renderStrip();
		statusTurn();
		if (mode.type === 'ai' && turn === AI) queueAi();
	};

	const statusTurn = () => {
		if (mode.type === 'ai') ui.status(turn === AI ? 'هوش مصنوعی فکر می‌کند…' : 'نوبت شماست', turn === AI ? '' : 'turn');
		else ui.status(`نوبت ${turn === 'X' ? 'ایکس' : 'او'}`, 'turn');
	};

	const queueAi = () => {
		locked = true;
		render();
		later(() => {
			locked = false;
			place(aiMove(board, AI, mode.level));
		}, 420 + Math.random() * 330);
	};

	const place = (i) => {
		if (mode.type === 'ai' && turn === HUMAN) before = board;
		board = put(board, i, turn);
		last = i;
		api.sfx(turn === 'X' ? 'flip' : 'click');
		if (navigator.vibrate && api.touch) navigator.vibrate(8);
		const w = winnerOf(board);
		if (w) return endRound(w);
		turn = other(turn);
		if (mode.type === 'ai' && turn === AI) queueAi();
		else render();
		renderPlayers();
		statusTurn();
		api.save && api.save();
	};

	/** Why the AI won: the human's own missed win, an open cell, or a double threat. */
	const explainLoss = () => {
		const mine = winsFor(before, HUMAN);
		if (mine.length) return [mine[0], `برد دست شما بود: ${CELL_NAME[mine[0]]} سه‌تایی را کامل می‌کرد.`];
		const open = winsFor(before, AI);
		if (open.length === 1) return [open[0], `${CELL_NAME[open[0]]} باز ماند؛ دفعه بعد وقتی ماشین در یک خط دو مهره داشت، خانه سوم را ببندید.`];
		return [-1, 'ماشین هم‌زمان دو راه برد ساخت. زودتر خانه مرکز یا گوشه‌ها را بگیرید تا جلوی این تله گرفته شود.'];
	};

	const showResult = (o, ms = 1100) => {
		later(() => {
			waitNext = true;
			ui.status('برای دست بعد روی صفحه بزنید', 'turn');
			ui.result({ ...o, onPrimary: newRound });
		}, ms);
	};

	const endRound = (w) => {
		locked = true;
		const draw = w.mark === 'draw';
		series[draw ? 2 : w.mark === 'X' ? 0 : 1]++;
		hist = [...hist, draw ? 'D' : w.mark].slice(-5);
		starter = other(starter);
		render(w.line);
		renderPlayers();
		const lvl = mode.level;
		if (mode.type === 'local') {
			const title = draw ? 'مساوی!' : `${w.mark === 'X' ? 'ایکس' : 'او'} برد!`;
			renderStrip();
			ui.status(title, draw ? '' : 'win');
			api.sfx(draw ? 'coin' : 'level');
			if (!draw) celebrate(w.line);
			showResult({ title, text: `ایکس ${fa(series[0])} برد، او ${fa(series[1])} برد. دست بعد را ${starter === 'X' ? 'ایکس' : 'او'} شروع می‌کند.`, tone: draw ? 'accent' : 'win' });
			return;
		}
		const over = (pts, meta) => {
			// Never finish faster than the server accepts (kmpr_game_engines: 400 points/s, 1.5 s).
			const need = Math.max(1700, (pts / 400) * 1000 + 200) - (performance.now() - runAt);
			later(() => api.over({ score: pts, meta: { mode: lvl, round: rounds(), ...meta } }), Math.max(1100, need));
		};
		if (w.mark === HUMAN) {
			const pts = nextPoints();
			streak++;
			renderStrip();
			api.sfx('level');
			api.unlock(lvl === 'easy' ? 'win_easy' : 'win_medium');
			ui.status('بردید!', 'win');
			celebrate(w.line, `+${fa(pts)}`);
			const moves = [...board].filter((c) => c === HUMAN).length;
			const chain = streak > 1 ? ` ${fa(streak)} برد پیاپی، امتیاز ${streak > 2 ? 'سه' : 'دو'} برابر!` : '';
			const hint = streak < 3 ? ` برد بعدی ${fa(nextPoints())} امتیاز دارد${starter === AI ? '، ولی ماشین شروع می‌کند.' : '.'}` : '';
			over(pts, { result: 'win', summary: `هوش مصنوعی «${LEVEL[lvl]}» را با ${fa(moves)} حرکت بردید.${chain}${hint}` });
		} else if (draw) {
			renderStrip();
			api.sfx('coin');
			ui.status('مساوی شد');
			if (lvl === 'hard') {
				api.unlock('draw_hard');
				celebrate([4, 4, 4], `+${fa(DRAW_HARD)}`);
				over(DRAW_HARD, { result: 'draw', summary: 'با هوش مصنوعی شکست‌ناپذیر مساوی کردید؛ بهتر از این ممکن نیست! برای امتیاز بیشتر، در سطح متوسط برد پیاپی جمع کنید.' });
			} else showResult({ title: 'مساوی!', text: 'برای بردن تله بسازید: مهره‌ای بگذارید که هم‌زمان دو راه برد باز کند.' });
		} else {
			const had = streak;
			streak = 0;
			renderStrip();
			const [cell, why] = explainLoss();
			if (cell >= 0) cells[cell].classList.add('is-missed');
			api.sfx('over');
			ui.status('هوش مصنوعی برد', 'loss');
			showResult({ title: 'باختید', text: why + (had > 1 ? ` ${fa(had)} برد پیاپی‌تان هم تمام شد.` : ''), tone: 'loss' }, 1500);
		}
	};

	/* ---------- online ---------- */
	const renderOnline = (view) => {
		const s = view.state;
		if (!s || !s.board) return;
		const mine = view.seat === 0 ? 'X' : 'O';
		const key = s.board + s.over;
		const fresh = key !== lastShown;
		lastShown = key;
		board = s.board;
		turn = s.turn === 0 ? 'X' : 'O';
		last = s.last ?? -1;
		series = s.series || series;
		locked = s.over || s.turn !== view.seat;
		render(s.line || null);
		// A forfeit ends the round on an unfinished board.
		grid.classList.toggle('is-over', !!s.over);
		if (fresh && last >= 0 && board[last] !== mine) api.sfx('flip');
		if (!s.over) {
			waitNext = false;
			ui.status(locked ? 'نوبت حریف…' : `نوبت شماست (${mine})`, locked ? '' : 'turn');
			if (fresh && board === EMPTY) stopTimers();
		} else {
			const won = s.winner === view.seat;
			const draw = s.winner === 'draw';
			ui.status(draw ? 'مساوی شد' : won ? 'بردید!' : 'باختید', won ? 'win' : draw ? '' : 'loss');
			if (fresh) {
				hist = [...hist, draw ? 'D' : s.winner === 0 ? 'X' : 'O'].slice(-5);
				if (won && s.line) celebrate(s.line);
				later(() => (waitNext = true), 1300);
			}
		}
		renderStrip();
	};
	const onlineRematch = async () => {
		const room = ui.room;
		const opp = room && room.view && room.view.players.find((p) => p.seat !== room.view.seat);
		if (!opp || opp.left) return ui.status('حریف رفته است؛ از «منوی بازی» حریف تازه پیدا کنید', '');
		waitNext = false;
		try {
			await room.rematch();
		} catch (e) {
			waitNext = true;
			api.toast('ارتباط با سرور برقرار نشد؛ دوباره بزنید.', 'warn');
		}
	};
	const onlineMove = async (i) => {
		const room = ui.room;
		if (!room || !room.view || sending) return;
		// Optimistic: show the mark now, roll back if the server refuses it.
		board = put(board, i, room.view.seat === 0 ? 'X' : 'O');
		last = i;
		locked = sending = true;
		render();
		ui.status('نوبت حریف…');
		api.sfx('click');
		let res = null;
		try {
			res = await room.move({ cell: i });
		} catch (e) {
			res = { ok: false, message: 'ارتباط با سرور قطع شد؛ دوباره بزنید.' };
		}
		sending = false;
		if ((res && res.ok) || !mode || mode.type !== 'online' || ui.room !== room) return;
		api.sfx('wrong');
		renderOnline(room.view);
		if (res && res.message && res.code !== 'stale') api.toast(res.message, 'warn');
	};

	const clickCell = (i) => {
		if (!mode || ui.layerOpen) return;
		cursor = i;
		if (waitNext) return mode.type === 'online' ? onlineRematch() : newRound();
		if (locked || board[i] !== '.') return;
		if (mode.type === 'online') onlineMove(i);
		else place(i);
	};

	L.on(grid, 'click', (e) => {
		const c = e.target.closest('[data-cell]');
		if (c && api.running) clickCell(Number(c.dataset.cell));
	});
	const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	L.on(window, 'keydown', (e) => {
		if (!api.running || !mode || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, dialog')) return;
		const n = e.key.length === 1 ? Math.max('123456789'.indexOf(e.key), '۱۲۳۴۵۶۷۸۹'.indexOf(e.key)) : -1;
		if (n >= 0) {
			e.preventDefault();
			if (!e.repeat) clickCell(n);
		} else if (STEP[e.key]) {
			e.preventDefault();
			// First arrow only shows the cursor.
			if (grid.contains(document.activeElement)) {
				const [dx, dy] = STEP[e.key];
				cursor = ((cursor % 3) + dx + 3) % 3 + ((Math.floor(cursor / 3) + dy + 3) % 3) * 3;
			}
			cells.forEach((c, i) => (c.tabIndex = i === cursor ? 0 : -1));
			cells[cursor].focus({ preventScroll: true });
		} else if ((e.key === 'Enter' || e.key === ' ') && waitNext && !e.repeat && !(e.target.closest && e.target.closest('button'))) {
			e.preventDefault();
			clickCell(cursor);
		}
	});

	render();
	renderStrip();
	idlePlayers();

	const inst = {
		noAutoPause: true,
		/** Shell hook: AI / local game snapshot (online games resume by re-joining the room). */
		serialize() {
			if (!mode || mode.type === 'online') return null;
			return { b: board, t: turn, st: starter, se: series, sk: streak, h: hist };
		},
		restore(d) {
			if (!d || !mode || mode.type === 'online' || typeof d.b !== 'string' || !/^[XO.]{9}$/.test(d.b)) return;
			wipe();
			starter = d.st === 'O' ? 'O' : 'X';
			series = Array.isArray(d.se) ? [0, 1, 2].map((i) => Number(d.se[i]) || 0) : [0, 0, 0];
			hist = Array.isArray(d.h) ? d.h.filter((m) => MARK[m]).slice(-5) : [];
			streak = Number(d.sk) || 0;
			if (winnerOf(d.b)) return newRound();
			board = before = d.b;
			turn = d.t === 'O' ? 'O' : 'X';
			locked = false;
			render();
			renderPlayers();
			renderStrip();
			statusTurn();
			if (mode.type === 'ai' && turn === AI) queueAi();
		},
		start(opts = {}) {
			stopTimers();
			ui.start(opts);
		},
		pause() {},
		resume() {},
		destroy() {
			stopTimers();
			L.off();
			ui.destroy();
			stage.classList.remove('xo-stage');
		},
	};
	stage.kmprDebug = inst; // QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
