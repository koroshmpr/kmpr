/**
 * «منو می‌شناسی؟» — a friendship game for two: ten questions, every round about one of them. She answers for herself,
 * the friend guesses, then both see it. One phone passed over the table, or online by invitation.
 *
 *  rafigh-questions.js   176 questions in four packs, deal() for one phone
 *  rafigh-art.js         two cups, ring marks, pack pictures, the result card (canvas)
 *  inc/games-rafigh.php  online: deals, keeps both choices secret until both are in, forgets them after the round
 *
 * People are 0 (orange mug) and 1 (teal cup); online that is the seat, so both see the same colours.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI } from '../lib/match.js';
import { friendRow } from '../lib/friend-button.js';
import { fa, esc, listeners, h, loadFont } from '../lib/util.js';
import { PACKS, PER, question, deal } from './rafigh-questions.js';
import { cupSvg, face, ringSvg, picSvg, verdict, drawCard } from './rafigh-art.js';

export const achievements = CATALOG.rafigh.achievements;

/* on this device: names, packs, ids already asked (never an answer) */
const KEY = 'kmpr_rafigh_v1';
const M = (() => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
	} catch (e) {
		return {};
	}
})();
M.used = (Array.isArray(M.used) ? M.used : []).filter((id) => question(id, true));
M.done = Array.isArray(M.done) ? M.done : [];
const save = () => {
	try {
		localStorage.setItem(KEY, JSON.stringify(M));
	} catch (e) {
		/* private mode */
	}
};
const seen = (id) => {
	M.used = [...M.used.filter((x) => x !== id), id].slice(-165);
	save();
};

const HIT = ['{زدی|زد} توی خال!', 'حرف نزده {فهمیدی|فهمید}.', 'این یکی رو خوب {بلدی|بلده}.', 'همینه که هست.', 'آفرین به این شناخت.', 'بدون یه لحظه شک.'];
const MISS = ['این یکی تازه بود.', 'حدس قشنگی بود، ولی نه.', 'حالا دیگه {می‌دونی|می‌دونه}.', 'وقتشه {بپرسی|بپرسه} چرا.', 'یه داستان پشت این جوابه.', 'نزدیک بود. تقریباً.'];
const REACT = ['', 'می‌دونستم!', 'جدی؟', 'خیلی خوب بود', 'باید تعریف کنی'];
const who = (t, mine) => t.replace(/\{([^|}]*)\|([^}]*)\}/g, (m, a, b) => (mine ? a : b));
const bdi = (t) => `<bdi>${esc(t)}</bdi>`;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('rf-stage');
	const L = listeners();
	const still = api.reducedMotion;
	let dead = false;
	let mode = null; // null | 'local' | 'online'
	let D = null; // one phone: { names, packs, first, ph, r, q, a, h, rec }
	let V = null; // online: last view of the server
	let N = {}; // online: { m, names, opp, sent, off, rec, me }
	let key = ''; // screen on stage
	let told = ''; // reveals already celebrated
	const later = new Set();
	const after = (ms, fn) => {
		const id = setTimeout(() => {
			later.delete(id);
			if (!dead) fn();
		}, still ? Math.min(ms, 80) : ms);
		later.add(id);
	};

	const ui = createMatchUI(stage, api, {
		local: true,
		localTitle: 'با یک گوشی',
		localDesc: 'کنار هم نشسته‌اید؛ گوشی را به هم می‌دهید.',
		localGo: 'شروع',
		online: true,
		friends: true,
		ownResult: true,
		note: 'دو نفر لازم است: یکی کنارت، یا دوستی که لینک را برایش می‌فرستی.',
		summary: () => (mode === 'local' && D && D.q ? `سؤال ${fa(D.r + 1)} از ${fa(PER)}` : V && V.ph !== 'pick' ? `سؤال ${fa(V.r + 1)} از ${fa(PER)}` : ''),
		onStart,
		onRoomState: (v) => mode === 'online' && onRoom(v),
		onMenu: () => reset(),
	});

	const root = h('<div class="rf" dir="rtl"><header class="rf-top" data-top hidden></header><main class="rf-main" data-main></main><p class="sr-only" data-live aria-live="polite"></p></div>');
	ui.board.appendChild(root);
	const top = root.querySelector('[data-top]');
	const main = root.querySelector('[data-main]');
	const live = root.querySelector('[data-live]');
	const btn = (act, label, cls = '') => `<button type="button" class="rf-btn ${cls}" data-do="${act}">${label}</button>`;
	const glass = (f, d = 0) => ['sine', f, f, 0.5, 0.05, d];
	const clink = () => api.sfx([glass(1180), glass(1770, 0.012), glass(1480, 0.16)]);

	const reset = () => {
		later.forEach(clearTimeout);
		later.clear();
		mode = null;
		D = null;
		V = null;
		N = {};
		key = '';
		told = '';
		top.hidden = true;
		main.replaceChildren();
	};
	/** New screen (once per key). Returns true when it was drawn now. */
	const go = (k, html) => {
		if (key === k) return false;
		key = k;
		main.innerHTML = html();
		main.scrollTop = 0;
		if (!api.touch) main.querySelector('[data-first]')?.focus({ preventScroll: true });
		return true;
	};

	/* ---------- shared pieces ---------- */
	const subj = (s, r = s.r) => (s.first + r) % 2;
	/** Right guesses of person x (she guesses in the rounds about the other one). */
	const score = (s, x) => [...s.h].filter((c, r) => c === '1' && subj(s, r) === 1 - x).length;
	const order = () => (mode === 'online' && N.me === 1 ? [1, 0] : [0, 1]); // I sit on the right
	const names = () => (mode === 'online' ? N.names : D.names);
	const paintTop = (s) => {
		top.hidden = false;
		const o = order();
		const marks = Array.from({ length: PER }, (_, i) => ringSvg(s.h[i] || (i === s.r ? 'now' : '')));
		const html = `<b class="rf-n" data-x="${o[0]}">${bdi(names()[o[0]])}</b><span class="rf-marks" role="img" aria-label="سؤال ${fa(s.r + 1)} از ${fa(PER)}، ${fa([...s.h].filter((c) => c === '1').length)} حدس درست">${marks.map((m) => `<i>${m}</i>`).join('')}</span><b class="rf-n" data-x="${o[1]}">${bdi(names()[o[1]])}</b>`;
		if (top.innerHTML !== html) top.innerHTML = html;
	};
	const duo = (moods = ['calm', 'calm']) => {
		const o = order();
		return `<div class="rf-duo" data-duo>${o.map((x, i) => `<div class="rf-p" data-p="${x}"><span class="rf-bub" data-bub hidden></span>${cupSvg(x, moods[x], i === 1)}</div>`).join('')}</div>`;
	};
	const mood = (x, m) => {
		const g = main.querySelector(`[data-p="${x}"] [data-face]`);
		if (g && g.dataset.m !== m) {
			g.dataset.m = m;
			g.innerHTML = face(m);
		}
	};
	/** Question screen. mine = the text speaks to the person it is about. */
	const askHtml = (id, about, mine) => {
		const q = question(id, mine);
		return `<section class="rf-round" data-n="${q.o.length}">
			${duo()}
			<div class="rf-body">
				<div class="rf-q"><p class="rf-about" data-x="${about}">${mine ? 'درباره خودت' : `درباره ${bdi(names()[about])}`}</p><h2>${esc(q.q)}</h2></div>
				<div class="rf-opts" data-n="${q.o.length}">${q.o.map((t, i) => `<button type="button" class="rf-opt" data-c="${i}"><span>${esc(t)}</span><i data-tags></i></button>`).join(q.o.length === 2 ? '<b class="rf-or" aria-hidden="true">یا</b>' : '')}</div>
				<div class="rf-foot" data-foot></div>
			</div>
		</section>`;
	};
	const foot = (html) => {
		const f = main.querySelector('[data-foot]');
		if (f && f.dataset.h !== html) {
			f.dataset.h = html;
			f.innerHTML = html;
		}
	};
	const choose = (c) =>
		main.querySelectorAll('.rf-opt').forEach((b) => {
			b.disabled = c !== null;
			b.classList.toggle('is-mine', Number(b.dataset.c) === c);
		});
	/** Both choices on the table. a = [choice of 0, choice of 1]. */
	const reveal = (s, a, tagKey, mineGuess) => {
		const x = subj(s), hit = a[0] === a[1], id = s.q[s.r];
		main.querySelectorAll('.rf-opt').forEach((b) => {
			const c = Number(b.dataset.c);
			b.disabled = true;
			b.classList.remove('is-mine');
			b.classList.toggle('is-true', c === a[x]);
			b.classList.toggle('is-off', c !== a[x] && c !== a[1 - x]);
			b.querySelector('[data-tags]').innerHTML = [x, 1 - x].filter((p) => a[p] === c).map((p) => `<em data-x="${p}">${p === x ? 'جواب' : 'حدس'} ${bdi(names()[p])}</em>`).join('');
		});
		const d = main.querySelector('[data-duo]');
		d.classList.toggle('is-hit', hit);
		d.classList.toggle('is-miss', !hit);
		mood(x, hit ? 'joy' : 'calm');
		mood(1 - x, hit ? 'joy' : 'huh');
		if (told !== tagKey) {
			told = tagKey;
			seen(id);
			if (hit) after(260, clink);
			else api.sfx([['square', 210, 200, 0.09, 0.05], ['square', 180, 172, 0.1, 0.04, 0.1]]);
			live.textContent = `${hit ? 'درست حدس زده شد' : 'حدس فرق داشت'}. جواب: ${question(id, false).o[a[x]]}`;
			if (hit && mineGuess) api.unlock('first_hit');
			if (/111/.test(s.h)) api.unlock('row3');
		}
		return `<p class="rf-line">${who((hit ? HIT : MISS)[(id * 7 + s.r) % 6], mode === 'online' && x !== N.me)}</p>`;
	};
	const ended = (s, mine) => {
		const n = [...s.h].filter((c) => c === '1').length;
		mine.forEach((x) => score(s, x) === PER / 2 && api.unlock('know5'));
		if (n === PER) api.unlock('ten');
		if (n < 3) api.unlock('fresh');
		M.done = [...new Set([...M.done, ...s.q.map((id) => Math.floor(id / 100))])];
		save();
		if (M.done.length === PACKS.length) api.unlock('packs4');
		if (mode === 'online') api.unlock('online');
		if (api.emit) api.emit('kmpr:game-over', { slug: api.engine, mode, score: 0, won: true, durationMs: 0 });
		api.sfx('level');
	};
	const endHtml = (s, foothtml, rec) => {
		const n = [...s.h].filter((c) => c === '1').length, [, title, sub] = verdict(n), nm = names();
		const list = rec.filter(Boolean);
		return `<section class="rf-end"><canvas data-card role="img" aria-label="کارت نتیجه: ${esc(nm[0])} و ${esc(nm[1])}، ${esc(title)}"></canvas>
			<div class="rf-end__b"><h2>${title}</h2><p>${sub}</p>
			<ul>${order().map((x) => `<li data-x="${x}"><b>${bdi(nm[x])}</b><span>${fa(score(s, x))} حدس درست از ${fa(PER / 2)}</span></li>`).join('')}</ul>
			<div class="rf-acts">${btn('send', navigator.share ? 'فرستادن کارت' : 'کپی متن و لینک', 'is-main')}${btn('keep', 'ذخیره عکس')}${foothtml}</div></div>
			${list.length ? `<details class="rf-rec"><summary>مرور جواب‌ها</summary><ol>${list.map((q) => `<li class="${q.a[0] === q.a[1] ? 'is-ok' : ''}"><p>درباره ${bdi(nm[q.x])}: ${esc(question(q.id, false).q)}</p><p><b>${esc(question(q.id, false).o[q.a[q.x]])}</b>${q.a[0] === q.a[1] ? '' : `<span>حدس ${bdi(nm[1 - q.x])}: ${esc(question(q.id, false).o[q.a[1 - q.x]])}</span>`}</p></li>`).join('')}</ol></details>` : ''}
		</section>`;
	};
	let card = null;
	const paintCard = async (s) => {
		card = { names: names().slice(), score: [score(s, 0), score(s, 1)], h: s.h };
		const cv = main.querySelector('[data-card]');
		await Promise.resolve(loadFont()).catch(() => {});
		if (!dead && cv && cv.isConnected) drawCard(cv, card);
	};
	const blob = () => new Promise((ok) => main.querySelector('[data-card]').toBlob(ok, 'image/png'));
	const keep = async () => {
		const b = await blob();
		if (!b) return;
		const a = document.createElement('a');
		a.href = URL.createObjectURL(b);
		a.download = 'mano-mishnasi.png';
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 5000);
		api.unlock('card');
	};
	const send = async () => {
		const n = [...card.h].filter((c) => c === '1').length;
		const text = `${card.names[0]} و ${card.names[1]}: «${verdict(n)[1]}». از ${fa(PER)} حدس، ${fa(n)} تا درست. تو چقدر دوستت رو می‌شناسی؟`;
		try {
			if (navigator.share) {
				const b = await blob();
				const f = b && new File([b], 'mano-mishnasi.png', { type: 'image/png' });
				await navigator.share(f && navigator.canShare && navigator.canShare({ files: [f] }) ? { files: [f], text: `${text} ${api.sendUrl}` } : { title: 'منو می‌شناسی؟', text, url: api.sendUrl });
			} else {
				await navigator.clipboard.writeText(`${text} ${api.sendUrl}`);
				api.toast('<span>متن و لینک کپی شد.</span>');
			}
			api.sent();
			api.unlock('card');
		} catch (e) {
			/* cancelled */
		}
	};

	/* ---------- one phone ---------- */
	const packHtml = (i, on, tag = 'button') => `<${tag} type="button" class="rf-pack" data-pack="${i}" aria-pressed="${on}">${picSvg(i)}<span><b>${i === 4 ? 'از همه‌چی' : PACKS[i].name}</b><small>${i === 4 ? 'یه کم از هر دسته' : PACKS[i].line}</small></span></${tag}>`;
	const packsOn = () => [...main.querySelectorAll('[data-pack][aria-pressed="true"]')].map((b) => Number(b.dataset.pack));
	const setup = () => {
		top.hidden = true;
		const nm = M.names || [api.player.nickname || '', ''];
		const on = (M.packs || []).filter((p) => PACKS[p]);
		go('setup', () => `<form class="rf-setup" data-setup><div class="rf-names">${[0, 1].map((x) => `<label class="rf-f" data-x="${x}">${cupSvg(x, 'calm', x === 1)}<span>${x ? 'نفر دوم' : 'نفر اول'}</span><input name="n${x}" maxlength="14" autocomplete="off" value="${esc(nm[x] || '')}" placeholder="${x ? 'مثلاً نگار' : 'مثلاً سارا'}"></label>`).join('')}</div>
			<fieldset class="rf-packs"><legend>از چی بپرسیم؟</legend>${PACKS.map((p) => packHtml(p.id, on.length ? on.includes(p.id) : true)).join('')}</fieldset>
			<button type="submit" class="rf-btn is-main">بریم</button></form>`);
	};
	const lStart = (nm, packs, first) => {
		D = { names: nm, packs, first, ph: 'cover', turn: 0, r: 0, q: deal(packs, M.used), a: [null, null], h: '', rec: [] };
		told = '';
		paintLocal();
		api.save();
	};
	/** turn 0 = the one it is about answers, 1 = the friend guesses */
	const holder = () => (D.turn ? 1 - subj(D) : subj(D));
	const paintLocal = () => {
		if (!D || D.ph === 'setup') return setup();
		const x = subj(D), id = D.q[D.r], me = holder();
		if (D.ph === 'end') {
			top.hidden = true;
			if (go('end', () => endHtml(D, `${btn('again', 'یه دور دیگه')}${btn('menu', 'منوی بازی')}`, D.rec))) paintCard(D);
			return undefined;
		}
		paintTop(D);
		if (D.ph === 'cover') {
			go(`cover:${D.r}:${D.turn}`, () => `<section class="rf-cover" data-x="${me}">${cupSvg(me, 'look', me === order()[1])}<p>${D.turn || !D.r ? 'گوشی رو بده به' : 'این بار درباره'}</p><h2>${bdi(D.names[me])}</h2><p class="rf-cover__s">${D.turn ? `حدس بزن ${bdi(D.names[x])} چی جواب داده.` : `سؤال درباره خودته. ${bdi(D.names[1 - me])} نگاه نکنه.`}</p><button type="button" class="rf-btn is-main" data-do="open" data-first>گوشی دست منه</button></section>`);
		} else if (D.ph === 'ask') {
			if (go(`ask:${D.r}:${D.turn}`, () => askHtml(id, x, !D.turn))) {
				mood(1 - me, 'shut');
				mood(me, 'look');
				foot(`<p class="rf-line">${D.turn ? `فکر می‌کنی ${bdi(D.names[x])} کدوم رو زده؟` : 'جواب خودت رو بزن.'}</p>`);
			}
		} else if (go(`show:${D.r}`, () => askHtml(id, x, false))) foot(`${reveal(D, D.a, `l${D.r}:${id}`, true)}<button type="button" class="rf-btn is-main" data-do="next" data-first>${D.r + 1 < PER ? 'سؤال بعدی' : 'نتیجه'}</button>`);
		return undefined;
	};
	const lPick = (c) => {
		const me = holder();
		D.a[me] = c;
		choose(c);
		api.sfx('flip');
		const turn = D.turn;
		if (turn) {
			D.h += D.a[0] === D.a[1] ? '1' : '0';
			D.rec[D.r] = { id: D.q[D.r], x: subj(D), a: D.a.slice() };
			D.ph = 'show';
		} else {
			D.turn = 1;
			D.ph = 'cover';
		}
		api.save();
		after(turn ? 420 : 300, () => D && paintLocal());
	};
	const lNext = () => {
		D.a = [null, null];
		D.turn = 0;
		if (D.r + 1 < PER) {
			D.r++;
			D.ph = 'cover';
		} else {
			D.ph = 'end';
			ended(D, [0, 1]);
		}
		paintLocal();
		api.save();
	};

	/* ---------- online ---------- */
	const send2 = async (m) => {
		for (let i = 0; i < 4 && ui.room; i++) {
			const res = await ui.room.move(m).catch(() => null);
			if (!res || (res.code !== 'busy' && res.code !== 'rate')) {
				if (!res || !res.ok) {
					N.sent = null; // show what the server knows
					if (V) paintOnline();
				}
				return;
			}
			await new Promise((r) => setTimeout(r, 250));
		}
	};
	function onRoom(room) {
		const s = room.state;
		if (!s || !s.ph) return;
		const o = room.players.find((p) => p.seat !== room.seat) || {};
		const i = room.players.find((p) => p.seat === room.seat) || {};
		N.me = room.seat;
		N.opp = o;
		N.mine = i;
		N.names = [0, 1].map((x) => (x === room.seat ? i.nick : o.nick) || 'دوستت');
		if (N.names[0] === N.names[1]) N.names[1 - N.me] += ' ۲';
		if (s.m !== N.m) {
			N.m = s.m;
			N.rec = [];
			N.sent = null;
			N.done = false;
			told = '';
		}
		const step = `${s.ph}:${s.r}`;
		if (step !== N.step) {
			N.step = step;
			N.sent = null;
			N.at = Date.now();
		}
		V = s;
		if (s.ph === 'show') N.rec[s.r] = { id: s.q[s.r], x: subj(s), a: s.a.slice() };
		paintOnline();
	}
	const paintOnline = () => {
		const s = V, me = N.me, opp = names()[1 - me], sent = N.sent;
		if (s.ph === 'pick') {
			top.hidden = true;
			const mine = s.p[me] !== null ? s.p[me] : sent;
			go(`pick:${s.m}`, () => `<section class="rf-pick">${duo()}<div class="rf-body"><h2>از چی بپرسیم؟</h2><p>هر کدوم یه دسته انتخاب کنید؛ سؤال‌ها از هر دو می‌آد.</p><div class="rf-packs">${[0, 1, 2, 3, 4].map((p) => packHtml(p, false)).join('')}</div><div class="rf-foot" data-foot></div></div></section>`);
			main.querySelectorAll('[data-pack]').forEach((b) => {
				b.disabled = mine !== null;
				b.setAttribute('aria-pressed', String(Number(b.dataset.pack) === mine));
			});
			mood(me, mine !== null ? 'joy' : 'look');
			mood(1 - me, s.p[1 - me] ? 'joy' : 'look');
			foot(`<p class="rf-line">${mine !== null ? `منتظر انتخاب ${bdi(opp)}…` : s.p[1 - me] ? `${bdi(opp)} انتخاب کرد؛ نوبت توئه.` : ''}</p>`);
			return;
		}
		if (s.ph === 'end') {
			top.hidden = true;
			const gone = s.forfeit !== undefined && s.forfeit !== null;
			if (gone) {
				const n = [...s.h].filter((c) => c === '1').length;
				go(`gone:${s.m}`, () => `<section class="rf-cover" data-x="${1 - me}">${cupSvg(1 - me, 'shut', true)}<h2>${bdi(opp)} رفت</h2><p class="rf-cover__s">${s.h ? `تا همین‌جا ${fa(n)} حدس از ${fa(s.h.length)} تا درست بود. بقیه‌ش بمونه برای بعد.` : 'هنوز سؤالی نپرسیده بودیم. هر وقت خواستید دوباره شروع کنید.'}</p>${btn('menu', 'دعوت دوباره', 'is-main')}</section>`);
				return;
			}
			if (go(`end:${s.m}`, () => endHtml(s, `<span data-re></span>${btn('menu', 'خروج')}${friendRow(ui.room && ui.room.view)}`, N.rec))) {
				paintCard(s);
				if (!N.done) {
					N.done = true;
					ended(s, [me]);
				}
			}
			const want = N.mine.rematch || sent === 're';
			const html = N.opp.left ? btn('menu', 'دعوت دوباره') : `<button type="button" class="rf-btn${N.opp.rematch ? ' is-call' : ''}" data-do="rematch"${want ? ' disabled' : ''}>${want ? `منتظر ${bdi(opp)}…` : N.opp.rematch ? `${bdi(opp)} یه دور دیگه می‌خواد` : 'یه دور دیگه'}</button>`;
			const box = main.querySelector('[data-re]');
			if (box.innerHTML !== html) box.innerHTML = html;
			return;
		}
		const x = subj(s), id = s.q[s.r], about = x === me;
		paintTop(s);
		if (go(`q:${s.m}:${s.r}`, () => askHtml(id, x, about))) api.sfx('flip');
		if (s.ph === 'ask') {
			const mine = s.a[me] !== null ? s.a[me] : sent;
			choose(mine);
			mood(me, mine !== null ? 'shut' : 'look');
			mood(1 - me, s.a[1 - me] ? 'shut' : 'look');
			foot(`<p class="rf-line">${mine !== null ? (N.opp.online === false ? `ارتباط ${bdi(opp)} قطع شده. کمی صبر کن.` : `منتظر ${about ? 'حدس' : 'جواب'} ${bdi(opp)}…`) : about ? `راستش رو بگو؛ ${bdi(opp)} داره حدس می‌زنه.` : `فکر می‌کنی ${bdi(opp)} کدوم رو می‌زنه؟`}</p>`);
			return;
		}
		const text = reveal(s, s.a, `${s.m}:${s.r}`, !about);
		const next = !!s.nx[me] || sent === 'next';
		[0, 1].forEach((p) => {
			const b = main.querySelector(`[data-p="${p}"] [data-bub]`);
			const k = s.re[p];
			if (b.hidden === !!k) b.hidden = !k;
			if (k && b.textContent !== REACT[k]) {
				b.textContent = REACT[k];
				if (p !== me) api.sfx('click');
			}
		});
		foot(`${text}<div class="rf-re" role="group" aria-label="واکنش">${[1, 2, 3, 4].map((k) => `<button type="button" data-re="${k}" aria-pressed="${s.re[me] === k}">${REACT[k]}</button>`).join('')}</div><button type="button" class="rf-btn is-main" data-do="next"${next ? ' disabled' : ''}>${next ? `منتظر ${bdi(opp)}…` : s.r + 1 < PER ? 'سؤال بعدی' : 'نتیجه'}</button>`);
	};
	// one «next» is enough after a while: ask again, so a sleeping phone does not hold the other
	const timer = setInterval(() => {
		if (dead || mode !== 'online' || !V || V.ph !== 'show' || !V.nx[N.me] || Date.now() - N.at < 15600) return;
		N.at = Date.now() - 11000;
		send2({ a: 'next', n: V.r });
	}, 1000);

	function onStart(m) {
		reset();
		mode = m.type;
		if (mode === 'online') return onRoom(m.view);
		D = { ph: 'setup' };
		return paintLocal();
	}

	/* ---------- input ---------- */
	const act = (b) => {
		const a = b.dataset.do;
		if (b.dataset.c !== undefined) {
			const c = Number(b.dataset.c);
			if (mode === 'local') return D.ph === 'ask' && D.a[holder()] === null && lPick(c);
			if (V.ph !== 'ask' || V.a[N.me] !== null || N.sent !== null) return undefined;
			N.sent = c;
			api.sfx('flip');
			paintOnline();
			return send2({ a: 'ans', n: V.r, c });
		}
		api.sfx('click');
		if (b.dataset.pack !== undefined) {
			const p = Number(b.dataset.pack);
			if (mode === 'local') {
				const on = b.getAttribute('aria-pressed') === 'true';
				if (on && packsOn().length === 1) return api.toast('<span>دست‌کم یه دسته لازم داریم.</span>');
				return b.setAttribute('aria-pressed', String(!on));
			}
			if (V.p[N.me] !== null || N.sent !== null) return undefined;
			N.sent = p;
			paintOnline();
			return send2({ a: 'pick', p, s: M.used });
		}
		if (b.dataset.re !== undefined) return send2({ a: 're', n: V.r, k: Number(b.dataset.re) });
		if (a === 'open') {
			D.ph = 'ask';
			paintLocal();
		} else if (a === 'next') {
			if (mode === 'local') return D.ph === 'show' && lNext();
			N.sent = 'next';
			paintOnline();
			send2({ a: 'next', n: V.r });
		} else if (a === 'again') lStart(D.names, D.packs, 1 - D.first);
		else if (a === 'rematch') {
			N.sent = 're';
			paintOnline();
			ui.room && ui.room.rematch().catch(() => (N.sent = null));
		} else if (a === 'send') send();
		else if (a === 'keep') keep();
		else if (a === 'menu') ui.menu();
		return undefined;
	};
	L.on(root, 'click', (e) => {
		const b = e.target.closest('button');
		if (b && !b.disabled && b.type !== 'submit') act(b);
	});
	L.on(root, 'submit', (e) => {
		e.preventDefault();
		const f = e.target;
		const nm = [0, 1].map((x) => f.elements[`n${x}`].value.replace(/\s+/g, ' ').trim().slice(0, 14) || (x ? 'نفر دوم' : 'نفر اول'));
		if (nm[0] === nm[1]) nm[1] += ' ۲';
		M.names = nm;
		M.packs = packsOn();
		save();
		api.sfx('click');
		document.activeElement?.blur();
		lStart(nm, M.packs, Math.random() < 0.5 ? 0 : 1);
	});
	L.on(window, 'keydown', (e) => {
		if (!mode || !api.running || ui.layerOpen || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
		const n = e.key.length === 1 ? Math.max('1234'.indexOf(e.key), '۱۲۳۴'.indexOf(e.key)) : -1;
		let b = null;
		if (n >= 0) b = main.querySelectorAll('.rf-opt')[n];
		else if (e.key === 'Enter' && !e.target.closest?.('button, summary')) b = main.querySelector('.rf-cover .rf-btn, [data-do="next"]');
		if (!b || b.disabled) return;
		e.preventDefault();
		act(b);
	});

	const inst = {
		noAutoPause: true,
		start(opts) {
			reset();
			ui.start(opts);
		},
		pause() {},
		resume() {},
		serialize: () => (mode === 'local' && D && !['setup', 'end'].includes(D.ph) ? { k: 'local', s: D } : null),
		restore(d) {
			if (mode !== 'local' || !d || !d.s || !Array.isArray(d.s.q) || !d.s.q.every((id) => question(id, true))) return;
			D = d.s;
			key = '';
			told = D.ph === 'show' ? `l${D.r}:${D.q[D.r]}` : '';
			paintLocal();
		},
		destroy() {
			dead = true;
			clearInterval(timer);
			later.forEach(clearTimeout);
			L.off();
			ui.destroy();
			root.remove();
			stage.classList.remove('rf-stage');
		},
		/** Read-only view for tests. */
		get dbg() {
			return { mode, key, D, V, me: N.me, sent: N.sent, names: mode && (mode === 'online' || D.names) ? names() : null };
		},
	};
	stage.kmprDebug = inst;
	return inst;
}
