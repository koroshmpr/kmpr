/**
 * «سودوکو ۶×۶» — rows, columns and 2×3 boxes hold ۱–۶ once.
 * A run is up to LAST tables that get emptier; 3 wrong digits end it, a table without a mistake gives one heart back.
 * Every table can be solved by plain logic (naked / hidden singles), so it has exactly one answer and never needs a guess.
 */
import { CATALOG } from '../catalog.js';
import { fa, listeners, shuffle } from '../lib/util.js';

export const achievements = CATALOG.sudoku.achievements;
let current = null;

const LAST = 20; // the server accepts at most 100,000 points; 20 perfect tables stay below it
const HEARTS = 3;
const CELL_PTS = 20;
const HINT_COST = 100;
const ALL = [...Array(36).keys()];
const row = (i) => Math.floor(i / 6);
const col = (i) => i % 6;
const box = (i) => Math.floor(row(i) / 2) * 2 + Math.floor(col(i) / 3);
// 18 units: 6 rows, 6 columns, 6 boxes
const UNITS = [row, col, box].flatMap((f) => [0, 1, 2, 3, 4, 5].map((n) => ALL.filter((i) => f(i) === n)));
const UNIT_NAME = ['ردیف', 'ستون', 'جعبه'];
const PEERS = ALL.map((i) => ALL.filter((j) => j !== i && (row(i) === row(j) || col(i) === col(j) || box(i) === box(j))));

/* ---------- logic: next forced cell, generator ---------- */
const candidates = (v, i) => {
	let m = 126; // bits 1..6
	for (const j of PEERS[i]) m &= ~(1 << v[j]);
	return m;
};
/** The next cell that logic alone decides: { i, d, why } (why = unit name, or '' when only one digit fits the cell). */
const nextStep = (v) => {
	const cand = v.map((x, i) => (x ? 0 : candidates(v, i)));
	for (let u = 0; u < 18; u++) {
		// boxes first: the easiest thing for a person to see
		const k = (u + 12) % 18;
		for (let d = 1; d <= 6; d++) {
			let at = -1;
			let n = 0;
			for (const i of UNITS[k]) if (cand[i] & (1 << d)) { at = i; n++; }
			if (n === 1) return { i: at, d, why: UNIT_NAME[Math.floor(k / 6)] };
		}
	}
	for (const i of ALL) {
		const m = cand[i];
		if (m && !(m & (m - 1))) return { i, d: Math.log2(m), why: '' };
	}
	return null;
};
const solvable = (v) => {
	const t = v.slice();
	let left = t.filter((x) => !x).length;
	for (let st; left && (st = nextStep(t)); left--) t[st.i] = st.d;
	return !left;
};
const gen = (holes) => {
	const digits = shuffle([1, 2, 3, 4, 5, 6]);
	const rows = shuffle([0, 1, 2]).flatMap((b) => shuffle([0, 1]).map((r) => b * 2 + r));
	const cols = shuffle([0, 1]).flatMap((b) => shuffle([0, 1, 2]).map((c) => b * 3 + c));
	const sol = ALL.map((i) => {
		const r = rows[row(i)];
		return digits[(3 * (r % 2) + Math.floor(r / 2) + cols[col(i)]) % 6];
	});
	const v = sol.slice();
	let n = 0;
	for (const i of shuffle(ALL.slice())) {
		if (n === holes) break;
		v[i] = 0;
		if (solvable(v)) n++;
		else v[i] = sol[i];
	}
	return { sol, v };
};
const holesFor = (round) => (round < 5 ? 11 + round * 3 : Math.min(26, 19 + round));

const clock = (t) => `${fa(Math.floor(t / 60))}:${fa(Math.floor((t % 60) / 10))}${fa(Math.floor(t) % 10)}`;
const words = (t) => {
	const m = Math.floor(t / 60);
	const r = Math.floor(t) % 60;
	return [m && `${fa(m)} دقیقه`, (r || !m) && `${fa(r)} ثانیه`].filter(Boolean).join(' و ');
};

const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const HEART = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 20.5C6.5 16.2 3 13 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 4-3.5 7.2-9 11.5Z"/></svg>';
const PENCIL = svg('<path d="m4 20 1-4.5L16 4.5l3.5 3.5L8.5 19 4 20ZM13.5 7l3.5 3.5"/>');
const BULB = svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>');

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	stage.innerHTML = `<div class="pz sd"><div class="sd__in">
		<div class="sd__top"><span class="sd__lvl" data-lvl></span><span class="sd__lives" data-lives role="img">${HEART.repeat(HEARTS)}</span><span class="sd__time" data-time dir="ltr"></span></div>
		<div class="sd__board"><div class="sd__grid" data-grid role="group" aria-label="جدول سودوکو">${ALL.map((i) => `<button type="button" class="sd__c" tabindex="-1" data-i="${i}" style="grid-area:${row(i) + 1 + Math.floor(row(i) / 2)}/${col(i) + 1 + Math.floor(col(i) / 3)}"><b></b><i></i></button>`).join('')}</div><div class="sd__win" data-win hidden></div></div>
		<p class="sd__msg" data-msg aria-live="polite"></p>
		<div class="sd__pad" data-pad>${[1, 2, 3, 4, 5, 6].map((d) => `<button type="button" class="sd__d" data-d="${d}"><b>${fa(d)}</b><i>${'<u></u>'.repeat(6)}</i></button>`).join('')}</div>
		<div class="sd__tools"><button type="button" data-note aria-pressed="false">${PENCIL}<span>یادداشت</span><em data-note-st></em></button><button type="button" data-hint>${BULB}<span>راهنما</span><em data-hint-n></em></button></div>
	</div></div>`;
	const $ = (q) => stage.querySelector(q);
	const [grid, elMsg, elTime, elLives, elWin, elNote, elHint] = ['grid', 'msg', 'time', 'lives', 'win', 'note', 'hint'].map((k) => $(`[data-${k}]`));
	const root = $('.sd');
	const cells = [...grid.children];
	const pad = [...$('[data-pad]').children];
	let s = null;
	let raf = 0;
	let last = 0;
	let shownSec = -1;

	/* ---------- drawing ---------- */
	const anim = (el, frames, duration, delay = 0) => (api.reducedMotion || !el.animate ? null : el.animate(frames, { duration, delay, easing: 'ease-out' }));
	const say = (t, tone = '') => {
		elMsg.textContent = t;
		elMsg.dataset.tone = tone;
	};
	const draw = () => {
		const hl = s.hl;
		cells.forEach((c, i) => {
			const v = s.v[i];
			const sel = i === s.sel;
			c.className = `sd__c${s.given[i] ? ' is-given' : ''}${s.sel >= 0 && PEERS[s.sel].includes(i) ? ' is-peer' : ''}${v && v === hl ? ' is-same' : ''}${sel ? ' is-sel' : ''}${s.shown && !s.shown[i] ? ' is-shown' : ''}`;
			c.tabIndex = sel ? 0 : -1;
			c.firstChild.textContent = v ? fa(v) : '';
			const n = v ? 0 : s.notes[i];
			if (+(c.dataset.n || 0) !== n) {
				c.dataset.n = n;
				c.children[1].innerHTML = n ? [1, 2, 3, 4, 5, 6].map((d) => `<s>${n & (1 << d) ? fa(d) : ''}</s>`).join('') : '';
			}
			c.setAttribute('aria-label', `ردیف ${fa(row(i) + 1)} ستون ${fa(col(i) + 1)}، ${v ? fa(v) : 'خالی'}`);
		});
		pad.forEach((b, k) => {
			const left = 6 - s.v.filter((v) => v === k + 1).length;
			b.classList.toggle('is-done', !left);
			b.classList.toggle('is-tried', !s.noteOn && s.sel >= 0 && !s.v[s.sel] && !!(s.tried[s.sel] & (2 << k)));
			b.classList.toggle('is-same', hl === k + 1);
			b.setAttribute('aria-label', `${fa(k + 1)}، ${left ? `${fa(left)} تا مانده` : 'کامل شد'}`);
			[...b.children[1].children].forEach((u, n) => (u.className = n < left ? 'on' : ''));
		});
		[...elLives.children].forEach((h, k) => h.classList.toggle('is-off', k >= s.lives));
		elLives.setAttribute('aria-label', `${fa(s.lives)} جان`);
		elNote.setAttribute('aria-pressed', String(s.noteOn));
		$('[data-note-st]').textContent = s.noteOn ? 'روشن' : 'خاموش';
		$('[data-hint-n]').textContent = fa(s.hints);
		elHint.disabled = !s.hints;
		$('[data-lvl]').textContent = `جدول ${fa(s.round)}`;
	};
	const drawTime = () => {
		const sec = Math.floor(s.pt);
		if (sec !== shownSec) elTime.textContent = clock((shownSec = sec));
	};
	const float = (i, text) => {
		const f = document.createElement('span');
		f.className = 'sd__fl';
		f.textContent = text;
		const a = anim(f, [{ opacity: 1, transform: 'translate(-50%,-20%)' }, { opacity: 0, transform: 'translate(-50%,-150%)' }], 750);
		if (!a) return;
		cells[i].appendChild(f);
		a.onfinish = a.oncancel = () => f.remove();
	};
	const shake = (el) => anim(el, [0, -5, 5, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 320);
	const flash = (i, rgb, delay = 0) => anim(cells[i], [{ backgroundColor: `rgb(${rgb} / .75)` }, {}], 520, delay);

	/* ---------- rules ---------- */
	const fresh = (round) => {
		const g = gen(holesFor(round));
		const st = nextStep(g.v);
		Object.assign(s, { round, sol: g.sol, v: g.v, given: g.v.map(Boolean), notes: Array(36).fill(0), tried: Array(36).fill(0), sel: st.i, hl: 0, pt: 0, tmiss: 0, got: 0, hints: 1, hinted: 0, shown: null, wait: 0, then: null });
	};
	const newTable = (round) => {
		fresh(round);
		elWin.hidden = true;
		say(round === 1 ? 'یک خانه خالی را بزن، بعد عددش را انتخاب کن' : 'هر ردیف، ستون و جعبه ۱ تا ۶ را یک بار دارد');
		draw();
		drawTime();
		cells.forEach((c, i) => anim(c, [{ opacity: 0, transform: 'scale(.8)' }, {}], 220, (row(i) + col(i)) * 18));
	};
	/** Run fn after ms of *game* time: frozen by pause, dropped by restart / destroy. */
	const after = (ms, fn) => {
		s.wait = ms / 1000;
		s.then = fn;
	};
	const addScore = (n) => {
		s.score += n;
		api.setScore(s.score);
	};
	const end = (won) => {
		s.over = true;
		const n = s.solved;
		const head = won ? `هر ${fa(LAST)} جدول را حل کردی؛ استاد سودوکو شدی!` : n ? `${fa(n)} جدول حل کردی؛ سریع‌ترین در ${words(s.best)}.` : `${fa(s.got)} خانه درست پر کردی.`;
		const tip = won
			? ''
			: s.clash >= 2
				? 'قبل از زدن عدد، ردیف و ستون و جعبه را یک نگاه بینداز.'
				: !s.usedNotes
					? 'وقتی بین دو عدد شک داری، اول با «یادداشت» علامت بزن.'
					: 'جدول بدون اشتباه یک جان برمی‌گرداند؛ عجله نکن.';
		api.over({ score: s.score, meta: { result: won ? 'win' : 'lose', summary: `${head} ${tip}`.trim() } });
	};
	const solved = () => {
		// The run's points per second must stay under the server's speed limit (150/s) for very fast solvers too.
		const full = 800 + s.round * 250 + Math.max(0, Math.round(240 - s.pt)) * 5 - s.got * CELL_PTS - s.hinted * (HINT_COST + CELL_PTS);
		const bonus = Math.max(0, Math.min(full, Math.floor(s.rt * 140) - s.score));
		addScore(bonus);
		s.solved++;
		s.best = Math.min(s.best || Infinity, s.pt);
		const heart = !s.tmiss && s.lives < HEARTS;
		if (heart) s.lives++;
		s.sel = -1;
		s.hl = 0;
		draw();
		cells.forEach((c, i) => anim(c, [{}, { transform: 'scale(1.1)', backgroundColor: 'rgb(56 189 248 / .7)' }, {}], 420, (row(i) + col(i)) * 45));
		elWin.innerHTML = `<div><b>${s.tmiss ? 'جدول حل شد' : 'بی‌نقص حل شد'}</b><strong><bdi>+${fa(bonus)}</bdi></strong><span>در ${words(s.pt)}</span>${s.hinted ? `<span>راهنما ${fa(HINT_COST + CELL_PTS)} امتیاز کم کرد</span>` : ''}${heart ? `<span class="is-heart">${HEART} یک جان برگشت</span>` : ''}</div>`;
		elWin.hidden = false;
		say(s.round >= LAST ? '' : holesFor(s.round + 1) > holesFor(s.round) ? 'جدول بعدی کمی خالی‌تر است' : 'جدول بعدی در راه است');
		anim(elWin.firstChild, [{ opacity: 0, transform: 'scale(.85)' }, {}], 260, api.reducedMotion ? 0 : 200);
		api.sfx('level');
		api.unlock('first');
		if (!s.tmiss) api.unlock('clean');
		if (s.pt < 90) api.unlock('fast');
		if (s.solved >= 5) api.unlock('five');
		after(1900, () => (s.round >= LAST ? end(true) : (newTable(s.round + 1), api.save && api.save())));
	};
	const place = (i, d) => {
		s.v[i] = d;
		s.notes[i] = 0;
		PEERS[i].forEach((j) => (s.notes[j] &= ~(1 << d)));
		s.sel = i;
		s.hl = d;
		draw();
		anim(cells[i].firstChild, [{ transform: 'scale(1.7)' }, { transform: 'scale(.9)' }, {}], 240);
		const done = UNITS.filter((u) => u.includes(i) && u.every((j) => s.v[j]));
		if (s.v.every(Boolean)) return solved();
		done.forEach((u) => u.forEach((j, k) => flash(j, '56 189 248', k * 35)));
		// Correct digits climb a small scale; a finished row / column / box adds a second note.
		const f = 440 * Math.pow(2, [0, 2, 4, 7, 9, 12][Math.min(5, s.streak)] / 12);
		s.streak++;
		api.sfx([['triangle', f, f, 0.12, 0.07], ...(done.length ? [['triangle', f * 1.5, f * 1.5, 0.2, 0.06, 0.09]] : [])]);
		api.save && api.save();
	};
	const put = (d, note = s && s.noteOn) => {
		if (!s || s.over || s.then) return;
		const i = s.sel;
		if (i < 0 || s.v[i]) {
			// A second tap on the same digit (double tap) or on a full cell never costs anything: it only highlights.
			s.hl = d;
			draw();
			return say('این خانه پر است؛ یک خانه خالی انتخاب کن');
		}
		if (note) {
			s.notes[i] ^= 1 << d;
			s.usedNotes = true;
			api.sfx('type');
			return draw();
		}
		if (d === s.sol[i]) {
			s.got++;
			addScore(CELL_PTS);
			say('');
			place(i, d);
			return float(i, `+${fa(CELL_PTS)}`);
		}
		const clash = PEERS[i].filter((j) => s.v[j] === d);
		const bit = 1 << d;
		const again = s.tried[i] & bit;
		const c = clash[0];
		say(c === undefined ? `${fa(d)} جایش اینجا نیست` : `${fa(d)} در همین ${row(c) === row(i) ? 'ردیف' : col(c) === col(i) ? 'ستون' : 'جعبه'} هست`, 'bad');
		shake(cells[i]);
		flash(i, '244 63 94');
		clash.forEach((j) => flash(j, '244 63 94'));
		if (again) return; // the same wrong digit in the same cell is punished once
		s.tried[i] |= bit;
		s.lives--;
		s.tmiss++;
		s.streak = 0;
		if (c !== undefined) s.clash++;
		api.sfx('wrong');
		if (s.lives <= 0) {
			// Show the answer for a moment before the end screen.
			s.shown = s.v.map(Boolean);
			s.v = s.sol.slice();
			s.sel = -1;
			s.hl = 0;
			say('جان‌هایت تمام شد؛ جواب جدول این بود', 'bad');
			after(2200, () => end(false));
		}
		draw();
		anim(elLives, [{ transform: 'scale(1.25)' }, {}], 300);
	};
	const hint = () => {
		if (!s || s.over || s.then || !s.hints) return;
		const st = nextStep(s.v);
		s.hints--;
		s.hinted++;
		say(st.why ? `در این ${st.why}، ${fa(st.d)} فقط همین‌جا می‌نشیند` : `در این خانه فقط ${fa(st.d)} جا می‌شود`, 'tip');
		place(st.i, st.d);
		flash(st.i, '251 191 36');
	};
	const toggleNote = () => {
		if (!s || s.over || s.then) return;
		s.noteOn = !s.noteOn;
		api.sfx('click');
		say(s.noteOn ? 'عددهای احتمالی خانه را علامت بزن؛ جان کم نمی‌شود' : '');
		draw();
	};
	const select = (i, focus) => {
		s.sel = i;
		s.hl = s.v[i];
		draw();
		if (focus) cells[i].focus({ preventScroll: true });
	};

	/* ---------- clock ---------- */
	const tick = (now) => {
		raf = 0;
		if (!s || s.over) return;
		const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
		last = now;
		s.rt += dt;
		if (s.then) {
			s.wait -= dt;
			if (s.wait <= 0) {
				const fn = s.then;
				s.then = null;
				fn();
			}
		} else {
			s.pt += dt;
			drawTime();
		}
		if (!s.over) raf = requestAnimationFrame(tick);
	};
	const stop = () => {
		cancelAnimationFrame(raf);
		raf = 0;
	};
	const loop = () => {
		stop();
		root.classList.remove('is-paused');
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};

	/* ---------- input ---------- */
	const live = () => api.running && s && !s.over && !s.then;
	L.on(grid, 'click', (e) => {
		const c = e.target.closest('.sd__c');
		if (c && live()) select(+c.dataset.i);
	});
	L.on($('[data-pad]'), 'click', (e) => {
		const b = e.target.closest('[data-d]');
		if (b && live()) put(+b.dataset.d);
	});
	L.on(elNote, 'click', () => live() && toggleNote());
	L.on(elHint, 'click', () => live() && hint());
	L.on(window, 'keydown', (e) => {
		if (!live() || e.ctrlKey || e.metaKey || e.altKey) return;
		const mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
		if (mv) {
			e.preventDefault();
			const i = Math.max(0, s.sel);
			const x = Math.max(0, Math.min(5, col(i) + mv[0]));
			const y = Math.max(0, Math.min(5, row(i) + mv[1]));
			return select(y * 6 + x, true);
		}
		if (e.repeat) return;
		// Latin, Persian and Arabic digits; Shift + digit writes a note
		const code = /^(?:Digit|Numpad)([1-6])$/.exec(e.code || '');
		const d = code ? +code[1] : ['123456', '۱۲۳۴۵۶', '١٢٣٤٥٦'].reduce((n, t) => n || (e.key.length === 1 ? t.indexOf(e.key) + 1 : 0), 0);
		if (d) return put(d, s.noteOn || e.shiftKey);
		if (e.key === 'Backspace' || e.key === 'Delete') {
			if (s.sel >= 0 && s.notes[s.sel]) {
				s.notes[s.sel] = 0;
				draw();
			}
		} else if (e.code === 'KeyN') toggleNote();
		else if (e.code === 'KeyH') hint();
	});

	const blank = () => ({ score: 0, lives: HEARTS, solved: 0, best: 0, rt: 0, clash: 0, streak: 0, noteOn: false, usedNotes: false, over: false });
	const inst = {
		start() {
			s = blank();
			api.setScore(0);
			newTable(1);
			loop();
		},
		pause() {
			stop();
			// Hide the table while paused: the clock is part of the score.
			if (s && !s.over) root.classList.add('is-paused');
		},
		resume() {
			if (s && !s.over) loop();
		},
		serialize() {
			if (!s || s.over || s.shown) return null;
			const { then, wait, shown, ...data } = s;
			return JSON.parse(JSON.stringify(data));
		},
		restore(d) {
			const list = (a) => Array.isArray(a) && a.length === 36;
			if (!d || ![d.sol, d.v, d.given, d.notes, d.tried].every(list) || !(d.round >= 1)) throw new Error('bad snapshot');
			s = { ...blank(), ...d, over: false, shown: null, then: null, wait: 0 };
			elWin.hidden = true;
			shownSec = -1;
			api.setScore(s.score);
			// Saved during the «solved» pause: go straight on to the next table.
			if (s.v.every(Boolean)) {
				if (s.round >= LAST) after(0, () => end(true));
				else newTable(s.round + 1);
			}
			draw();
			drawTime();
			if (!s.then) say('ادامه بده؛ یک خانه خالی انتخاب کن');
			loop();
		},
		destroy() {
			stop();
			L.off();
			s = null;
			stage.innerHTML = '';
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
		get s() {
			return s;
		},
		gen: { gen, solvable, nextStep, holesFor }, // QC only
	};
	stage.kmprDebug = inst;
	// A still table behind the start screen; no run is active yet.
	s = blank();
	newTable(1);
	s.over = true;
	current = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
