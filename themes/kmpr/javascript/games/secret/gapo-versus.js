/**
 * Third secret game: «بیبو علیه تو». The places are swapped: he sits at the old machine and the player is in the screen, as the
 * finger he cannot stand. Three lanes; on every fourth beat he strikes one of them. His eyes tell where, unless he smirks (then
 * that lane is the safe one) or hides his face (then he strikes where he expects you: he learns habits, versus/mind.js).
 * Five hands, each with a trick of its own, an ending, and the endless hand. Frame and sound: shell.js, sound.js. Opened by
 * lib/secrets.js. Everything runs on beats of the song.
 */
import { fa, h, listeners, reducedMotion, shuffle } from '../lib/util.js';
import { letter, syllables } from '../lib/gapo-tongue.js';
import { createLoop } from '../lib/canvas.js';
import { SONGS, VERSUS } from './playlist.js';
import { base, ICON, loud, MUTE, page, read, styles, write } from './shell.js';
import { sound } from './sound.js';
import { svg } from './sprites.js';
import { deal, ENDLESS, HANDS, HEARTS, mind, plan, TURNS } from './versus/mind.js';
import { ARM, head, SHAPE } from './versus/view.js';

const BEST = 'kmpr_gapo_versus'; // turns survived in the endless hand (the hub shows it)
const SAVE = 'kmpr_gapo_versus_p'; // { open: hands won, mem: what he knows about the player }
const saved = () => { let o = {}; try { o = JSON.parse(read(SAVE)) || {}; } catch (e) { /* starts anew */ } return { open: Math.max(0, Math.min(5, Number(o.open) || 0)), mem: o.mem || {} }; };
const SAY = { hit: [['sly', 'hoho paka'], ['glad', 'bibo bibo'], ['glad', 'paka lila']], miss: [['angry', 'raku mako'], ['angry', 'raku'], ['sad', 'tepu']], mask: [['ask', 'hosi ma'], ['sly', 'susu mako']], trick: [['sly', 'hoho lo mako'], ['sly', 'tika tika']], hello: [['sly', 'tora tu mita']], friend: [['calm', 'bitu loli']], boop: [['glad', 'hoho']] };
const TITLE = ['بازی تمیز', 'پوزخند', 'سیم‌های جابه‌جا', 'دکمه‌های فراری', 'همه با هم', 'بی‌پایان'];
const RULE = [
	['به چشم‌هایش نگاه کن: هر جا را نگاه کند، همان‌جا را می‌زند.', 'صورتش را پوشاند؟ حدس می‌زند کجا می‌روی. کاری کن که عادتت نیست.'],
	['وقتی پوزخند می‌زند، دروغ می‌گوید: درست همان‌جا که نگاه می‌کند امن است.'],
	['سیم‌ها را عوض می‌کند. چراغ که روشن شد، چپ می‌شود راست و راست می‌شود چپ.'],
	['دکمه‌ها پا درآورده‌اند. به شکلشان نگاه کن، نه به جایشان.'],
	['دست آخر. هر چه بلد است رو می‌کند.'],
	['تا هر جا که دستت را نخواند.'],
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

let opened = null;
/** report({ stage, score }): stage = highest hand won (6: the endless one was played), score = most turns in the endless one. */
export async function open({ onClose, report } = {}) {
	if (opened) return opened;
	const d = h(`<dialog class="gg gv is-menu" dir="rtl" aria-label="بیبو علیه تو">
		<div class="gg-stage gv-stage" role="group" aria-label="صفحهٔ بازی" tabindex="0">
			<div class="gv-out"><div class="gv-room" aria-hidden="true"></div><div class="gv-head" aria-hidden="true">${head()}</div><p class="gv-say" aria-hidden="true" hidden></p><div class="gv-desk" aria-hidden="true"><span class="gv-wire">⇄</span><span class="gv-lamps"><i></i><i></i><i></i><i></i></span></div></div>
			<div class="gv-in"><div class="gv-lanes">${[0, 1, 2].map((l) => `<div class="gv-lane" data-lane="${l}"><i class="gv-tile">${SHAPE[l]}</i></div>`).join('')}<div class="gv-shade" hidden></div><div class="gv-me"><div>${svg('hand', 0)}</div></div><div class="gv-arm" hidden><div></div></div></div>
			<div class="gv-pads">${[0, 1, 2].map((l) => `<button type="button" class="gv-pad" data-pad="${l}" aria-label="${['چپ', 'وسط', 'راست'][l]}">${SHAPE[l]}<i></i><i></i></button>`).join('')}</div></div>
			<div class="gv-off" hidden><i></i></div>
			<div class="gv-after" hidden aria-hidden="true"><div class="gv-cab"></div><div class="gv-bench"></div><div class="gv-two is-me">${svg('hand', 0)}</div><div class="gv-two is-him"><svg viewBox="0 0 10 10"><use href="#kc-gapo-c"/></svg><svg class="is-smile" viewBox="0 0 10 10"><use href="#kc-gapo-i"/></svg></div></div>
		</div>
		<div class="gg-top"><div class="gg-hearts" role="img"></div><p class="gg-num"></p><div class="gg-btns"><button type="button" class="gg-i gg-mute" aria-pressed="false">${ICON.snd}</button><button type="button" class="gg-i gg-x" aria-label="بستن">${ICON.x}</button></div></div>
		<p class="gg-line" aria-live="polite" hidden></p>
		<section class="gg-menu"><h2>بیبو علیه تو</h2><p>این بار او پشت دستگاه است و تو توی صفحه‌ای.</p><div class="gg-levels" role="group" aria-label="دست‌ها"></div><div class="gg-row"><button type="button" class="gg-b is-main" data-go></button><button type="button" class="gg-b" data-hand="${ENDLESS}" hidden>بی‌پایان<small></small></button></div></section>
		<section class="gg-end" hidden><h2></h2><p class="gv-why"></p><p class="gg-best"></p><div class="gg-row"><button type="button" class="gg-b is-main" data-next></button><button type="button" class="gg-b" data-leave>صفحه اول</button></div></section>
	</dialog>`);
	const $ = (q) => d.querySelector(q), stage = $('.gg-stage'), face = $('.gv-head'), lanes = $('.gv-lanes'), me = $('.gv-me'), arm = $('.gv-arm'), shade = $('.gv-shade'), say = $('.gv-say'), line = $('.gg-line'), pads = [...d.querySelectorAll('.gv-pad')], lamps = [...d.querySelectorAll('.gv-lamps i')];
	const calm = reducedMotion(), ev = listeners(), snd = sound(loud(), `${base()}/audio/bibo/`), BPM = SONGS[VERSUS].bpm;
	opened = d;
	await styles('gapo-guard', 'gapo-versus');
	if (opened !== d) return null;
	const leave = page(d);

	let p = saved(), him = mind(p.mem), phase = 'menu', no = 0, H = null, deck = [], turn = null, count = 0, beat = 0, lives = 0, at = 1, swap = false, slots = [0, 1, 2], streak = 0, timers = [], sayT = [], won = 0;
	const later = (fn, ms) => { const id = setTimeout(() => { timers = timers.filter((q) => q !== id); fn(); }, ms); timers.push(id); };
	const tell = (x, sec = 0) => { line.hidden = !x; line.textContent = x; clearTimeout(tell.t); if (sec) tell.t = setTimeout(() => (line.hidden = true), sec * 1000); };
	const talk = (what, ms = 800) => {
		const [mood, words] = pick(SAY[what]), syl = syllables(words), t = snd.say(words, mood) || syl.map((_, i) => i * 0.13);
		sayT.forEach(clearTimeout);
		say.innerHTML = syl.map(letter).join('');
		say.hidden = false;
		sayT = [setTimeout(() => (say.hidden = true), t[t.length - 1] * 1000 + ms)];
	};
	const move = (el, frames, ms, easing = 'ease-out') => (calm ? null : el.animate(frames.map((q) => (typeof q === 'string' ? { transform: q } : q)), { duration: ms, easing }));
	/** look: a lane, or -1 for straight ahead */
	const show = (f, look = -1) => { face.dataset.face = f; face.dataset.look = look; };
	const keep = () => { p.mem = him.memory; write(SAVE, JSON.stringify(p)); };
	const hearts = () => { const el = $('.gg-hearts'), max = no === ENDLESS ? 3 : HEARTS; el.innerHTML = Array.from({ length: max }, (_, i) => `<span class="${i < lives ? '' : 'is-off'}">${svg('heart', 21)}</span>`).join(''); el.setAttribute('aria-label', `${fa(lives)} جان`); };
	const num = () => { $('.gg-num').innerHTML = no === ENDLESS ? `<b>${fa(count)}</b>` : `<b>${TITLE[no]}</b><em><span style="transform:scaleX(${Math.min(1, count / TURNS)})"></span></em>`; };
	const place = (l) => { at = l; me.style.setProperty('--l', l); };
	const wires = (on) => { swap = on; d.classList.toggle('is-swap', on); };
	const seat = () => pads.forEach((b, k) => { b.style.setProperty('--l', slots[k]); b.style.order = slots[k]; });
	/** The pads get up and change places; at least two of them do. */
	const flee = () => { const was = slots.join(); do slots = shuffle([0, 1, 2]); while (slots.join() === was); d.classList.add('is-running'); seat(); snd.play('flip', 0.08, { rate: 1.3 }); later(() => d.classList.remove('is-running'), 420); };

	const press = (k) => {
		if (phase !== 'play' || !turn || turn.done || (turn.kind !== 'talk' && turn.locked)) return;
		const l = swap ? 2 - k : k;
		if (l === at) return;
		const dir = Math.sign(l - at);
		place(l);
		move(me.firstElementChild, ['none', `translateY(-18%) rotate(${dir * 10}deg)`, 'none'], 150);
		snd.play('flip', 0.09, { rate: 0.9 + l * 0.12 });
	};

	/* ---------- one turn, on the beats ---------- */
	const next = () => {
		const start = turn ? turn.at + turn.n : beat;
		// between two turns he may pull one of his tricks: four beats of their own
		if (H.swap && count && count % H.swap === 0 && turn && turn.kind !== 'talk') { turn = { kind: 'talk', n: 4, at: start, end() { wires(!swap); } }; show('joy'); talk('trick'); tell(swap ? 'سیم‌ها برگشتند سر جایشان.' : 'سیم‌ها را عوض کرد! چپ شد راست.', 2.4); turn.end(); snd.play('n_wood', 0.16, { rate: 0.7 }); move($('.gv-in'), ['none', 'translateX(-6px)', 'translateX(6px)', 'none'], 260); return; }
		if (!deck.length) { if (no !== ENDLESS) return over(true); deck = deal({ ...H, plain: 0 }); }
		const kind = deck.shift(), n = H.fast && count >= H.fast ? 3 : H.beats;
		turn = { kind, n, at: start, told: false, back: false, locked: false, done: false };
		if (H.run && count && count % H.run === 0) flee();
	};
	const strike = () => {
		const hit = turn.lane === at;
		him.learn(at, { mask: 2, look: 0.6, lie: 0 }[turn.kind], hit);
		shade.hidden = true;
		move(arm.firstElementChild, ['scale(1.18,.7)', 'scale(.94,1.08)', 'none'], 200);
		move(lanes, ['none', 'translateY(5px)', 'translateY(-2px)', 'none'], 180);
		if (hit) {
			lives--;
			streak = 0;
			me.classList.add('is-flat');
			later(() => me.classList.remove('is-flat'), calm ? 500 : 620);
			show('joy');
			snd.play('body', 0.24, { rate: 0.85 });
			talk('hit');
			hearts();
		} else {
			streak++;
			show(streak % 4 === 0 ? 'angry' : 'calm');
			snd.play('wood', 0.2, { rate: 0.75 });
			if (streak % 4 === 0) talk('miss');
		}
		snd.streak(streak >= 5 ? 1 : 0);
		if (hit && !lives) { over(false); return; }
		count++;
		num();
		const a = arm.firstElementChild;
		later(() => { const q = move(a, ['none', 'translateY(-115%)'], 220, 'ease-in'); if (q) q.onfinish = () => (arm.hidden = true); else arm.hidden = true; }, 170);
	};
	const loop = createLoop((dt) => {
		if (phase !== 'play') return;
		beat += (dt * BPM) / 60;
		const heard = snd.beat();
		if (heard !== null && Math.abs(heard - beat) < 1) beat += (heard - beat) * 0.12; // what the ear has is right
		const u = beat - turn.at;
		if (turn.kind === 'talk') { if (u >= turn.n) next(); return; }
		const lit = Math.max(0, Math.min(4, Math.floor(u + 1 + (4 - turn.n))));
		if (lit !== turn.lit) { turn.lit = lit; lamps.forEach((l, i) => l.classList.toggle('is-on', i < lit)); }
		if (u >= 0.6 && !turn.told) {
			turn.told = true;
			Object.assign(turn, plan(turn.kind, him, at));
			if (turn.kind === 'mask') { show('mask'); if (Math.random() < 0.5) talk('mask', 400); if (no === 0) tell(RULE[0][1], 5); } else show(turn.kind === 'lie' ? 'lie' : 'calm', turn.seen);
			if (no === 0 && count < 3) { shade.hidden = false; shade.style.setProperty('--l', turn.lane); }
		}
		if (H.glance && turn.told && !turn.back && turn.kind !== 'mask' && u >= 0.6 + Math.min(H.glance, turn.n - 1.3)) { turn.back = true; face.dataset.look = -1; }
		if (u >= turn.n - 0.4 && !turn.locked) {
			turn.locked = true;
			arm.style.setProperty('--l', turn.lane);
			const a = H.arm === 'all' ? pick(Object.keys(ARM)) : H.arm;
			arm.dataset.arm = a;
			arm.firstElementChild.innerHTML = svg(ARM[a], 0);
			arm.hidden = false;
			arm.firstElementChild.getAnimations().forEach((q) => q.cancel());
			move(arm.firstElementChild, ['translateY(-115%)', 'none'], (0.4 * 60000) / BPM, 'cubic-bezier(.6,0,1,.7)');
		}
		if (u >= turn.n && !turn.done) { turn.done = true; strike(); if (phase === 'play') next(); }
	});

	/* ---------- screens ---------- */
	const drop = () => {
		timers.forEach(clearTimeout); timers = [];
		sayT.forEach(clearTimeout);
		loop.stop();
		say.hidden = true; shade.hidden = true; arm.hidden = true;
		skip = null;
		d.querySelectorAll('.gv-ghost').forEach((e) => e.remove());
		$('.gv-off').hidden = $('.gv-after').hidden = true;
		$('.gg-end').hidden = $('.gg-menu').hidden = true;
		d.classList.remove('is-menu', 'is-over', 'is-end', 'is-running', 'is-dim');
		me.classList.remove('is-flat');
		lamps.forEach((l) => l.classList.remove('is-on'));
		wires(false); slots = [0, 1, 2]; seat(); place(1); show('calm'); tell('');
	};
	let skip = null;
	const music = () => { snd.music(VERSUS, () => beat); };
	const menu = () => {
		drop();
		phase = 'menu';
		p = saved();
		d.classList.add('is-menu');
		d.dataset.hand = Math.min(p.open, 4);
		$('.gg-menu').hidden = false;
		$('.gg-levels').innerHTML = HANDS.slice(0, 5).map((_, i) => { const ok = i <= p.open; return `<button type="button" data-hand="${i}" class="${i < p.open ? 'is-done' : ''}"${ok ? '' : ' disabled'} aria-label="دست ${fa(i + 1)}: ${ok ? TITLE[i] : 'قفل'}">${ok ? fa(i + 1) : ICON.lock}</button>`; }).join('');
		const go = $('[data-go]'), e = $('.gg-row [data-hand]'), best = Number(read(BEST)) || 0;
		go.textContent = p.open === 0 ? 'شروع' : p.open >= 5 ? 'از اول' : `دست ${fa(p.open + 1)}`;
		go.dataset.go = p.open >= 5 ? 0 : p.open;
		e.hidden = p.open < 5;
		e.lastElementChild.textContent = best ? `رکورد تو ${fa(best)}` : 'هنوز بازی نکرده‌ای';
		show('lie', 1);
		go.focus({ preventScroll: true });
	};
	const begin = (i) => {
		drop();
		no = i;
		H = HANDS[i];
		phase = 'play';
		d.dataset.hand = i === ENDLESS ? Math.floor(Math.random() * 5) : i;
		lives = i === ENDLESS ? 3 : HEARTS;
		deck = deal(H);
		count = 0; streak = 0; beat = 0;
		him.start();
		hearts(); num();
		tell(RULE[i][0], 7);
		show('joy');
		talk('hello');
		turn = { kind: 'talk', n: 8, at: 0 }; // time to read
		music();
		loop.start();
		stage.focus({ preventScroll: true });
	};
	const tellHost = (stageNo, score) => { try { Promise.resolve(report && report({ stage: stageNo, score })).catch(() => {}); } catch (e) { /* the game does not care */ } };
	const over = (win) => {
		phase = 'over';
		loop.stop();
		snd.streak(0);
		keep();
		if (no === ENDLESS) { const best = Number(read(BEST)) || 0; won = count > best; if (won) write(BEST, String(count)); tellHost(6, Math.max(best, count)); } else if (win) { const was = p.open; p.open = Math.max(p.open, no + 1); keep(); tellHost(p.open, Number(read(BEST)) || 0); if (no === 4) return ending(was); }
		show(win ? 'angry' : 'joy');
		if (win) { snd.play('level', 0.08, { rate: 0.9 }); talk('miss'); }
		later(() => card(win), calm ? 500 : 1100);
	};
	const card = (win) => {
		phase = 'card';
		skip = null;
		const why = him.tell(), e = $('.gg-end'), all = no === 4 && win, endless = no === ENDLESS;
		tell('');
		say.hidden = true;
		e.classList.toggle('is-won', win);
		e.querySelector('h2').textContent = all ? 'مساوی' : endless ? `${fa(count)} بار دستت را نخواند` : win ? 'این دست مال تو شد' : 'دستت را خواند';
		$('.gv-why').innerHTML = all ? 'بیبو می‌گوید تو بردی. راستش خودش هم مطمئن نیست.' : why ? `<b>می‌گوید فهمیده:</b><br>${why}` : 'هیچ عادتی پیدا نکرده و خوشش نیامده.';
		$('.gg-best').textContent = endless ? (won ? 'رکورد تازه' : `رکورد تو: ${fa(Number(read(BEST)) || 0)}`) : all ? 'دست بی‌پایان باز شد' : '';
		$('.gg-best').hidden = !$('.gg-best').textContent;
		$('[data-next]').textContent = all ? 'بی‌پایان' : win ? 'دست بعدی' : 'دوباره';
		$('[data-next]').dataset.go = all ? ENDLESS : win ? no + 1 : no;
		d.classList.add('is-over');
		e.hidden = false;
		$('[data-next]').focus({ preventScroll: true });
	};
	/** The last strike: over all three lanes, so there is no way out. And he does not do it. */
	const ending = () => {
		phase = 'end';
		d.classList.add('is-end');
		$('.gg-end').hidden = true;
		const ghosts = [0, 1, 2].map((l) => { const g = h(`<div class="gv-arm gv-ghost" style="--l:${l}"><div>${svg(ARM.weight, 0)}</div></div>`); return g; });
		show('angry');
		d.classList.add('is-dim');
		snd.music(-1);
		later(() => { lanes.append(...ghosts); ghosts.forEach((g) => { g.firstElementChild.style.transform = 'translateY(-46%)'; move(g.firstElementChild, ['translateY(-118%)', 'translateY(-46%)'], 1500, 'ease-in'); }); tell('سه تا با هم. راه فراری نیست.'); snd.play('body', 0.12, { rate: 0.5 }); }, 700);
		later(() => { show('calm', at); tell('می‌تواند بزند.'); }, 3600);
		later(() => { show('sad', at); tell('ولی یادش هست آن طرف شیشه چه حالی دارد.'); }, 6000);
		later(() => { tell(''); snd.play('click', 0.3, { rate: 0.6 }); $('.gv-off').hidden = false; }, 9000);
		later(() => { $('.gv-after').hidden = false; $('.gv-off').hidden = true; tell('دستگاه را خاموش کرد.'); }, 10300);
		later(() => { d.classList.add('is-sat'); talk('friend', 1600); tell('و آمد کنارت نشست.'); }, 12600);
		later(() => { d.classList.add('is-boop'); snd.play('n_glass', 0.1, { rate: 1.2 }); talk('boop', 900); tell(''); }, 16200);
		later(finish, 18600);
		skip = finish;
	};
	const finish = () => { if (phase !== 'end') return; timers.forEach(clearTimeout); timers = []; $('.gv-off').hidden = true; $('.gv-after').hidden = false; d.classList.add('is-sat', 'is-boop'); tell(''); card(true); };

	const close = () => {
		if (opened !== d) return;
		opened = null;
		if (phase === 'play') keep();
		timers.forEach(clearTimeout);
		sayT.forEach(clearTimeout);
		clearTimeout(tell.t);
		clearTimeout(warm);
		loop.stop();
		snd.end();
		ev.off();
		leave();
		if (onClose) onClose();
	};
	const label = () => { const b = $('.gg-mute'); b.setAttribute('aria-pressed', String(!snd.on)); b.setAttribute('aria-label', snd.on ? 'بی‌صدا کردن بازی' : 'روشن کردن صدا'); };
	const start = (v) => { d.classList.remove('is-sat', 'is-boop'); begin(Number(v)); };
	pads.forEach((b, k) => { ev.on(b, 'pointerdown', (e) => { if (!e.button) { e.preventDefault(); press(k); } }); ev.on(b, 'click', (e) => e.detail === 0 && press(k)); });
	ev.on(stage, 'pointerdown', (e) => { if (skip) return skip(); const l = e.target.closest('.gv-lane'); if (l && !e.button && !(H && H.run)) press(Number(l.dataset.lane)); });
	ev.on(stage, 'contextmenu', (e) => e.preventDefault());
	ev.on(d, 'keydown', (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
		if (skip && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); return skip(); }
		if (phase !== 'play') return;
		const s = { ArrowLeft: 0, ArrowUp: 1, ArrowDown: 1, ArrowRight: 2, Digit1: 0, Digit2: 1, Digit3: 2, KeyA: 0, KeyS: 1, KeyD: 2 }[e.code];
		if (s === undefined) return;
		e.preventDefault();
		press(slots.indexOf(s));
	});
	ev.on(d, 'cancel', (e) => { e.preventDefault(); close(); });
	ev.on($('.gg-x'), 'click', close);
	ev.on($('.gg-mute'), 'click', () => { snd.set(!snd.on); write(MUTE, snd.on ? '0' : '1'); label(); });
	ev.on($('.gg-menu'), 'click', (e) => { const b = e.target.closest('[data-hand], [data-go]'); if (b && !b.disabled) start(b.dataset.go || b.dataset.hand); });
	ev.on($('[data-next]'), 'click', (e) => { const v = e.currentTarget.dataset.go; start(v); });
	ev.on($('[data-leave]'), 'click', () => { d.classList.remove('is-sat', 'is-boop'); menu(); if (snd.track < 0) music(); });
	ev.on(document, 'visibilitychange', () => { d.classList.toggle('is-still', document.hidden); if (document.hidden) { snd.hush(); loop.stop(); } else { snd.wake(); if (phase === 'play') loop.start(); } });
	d.kmprDebug = { get phase() { return phase; }, get turn() { return turn; }, get at() { return at; }, get lives() { return lives; }, get count() { return count; }, get beat() { return beat; }, get swap() { return swap; }, get slots() { return slots; }, get no() { return no; }, him, press, win() { deck = []; } };
	d.kmprSound = snd;
	label();
	menu();
	music();
	const warm = setTimeout(() => snd.warm(Object.values(SAY).flat(), ['flip', 'body', 'wood', 'n_wood', 'level', 'click', 'n_glass']), 500);
	return d;
}
