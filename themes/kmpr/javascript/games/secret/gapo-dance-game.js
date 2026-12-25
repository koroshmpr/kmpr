/**
 * Fifth secret game after his night of the flight: «هم‌پای بیبو». He practises a dance, for somebody, and his partner is a cardboard box he
 * painted himself. The player moves the box. There are no arrows to read: on one beat his body shows what he is about to do, on the next
 * he does it, and the box goes with him (or against him, or he forgets and looks at you). A mistake is a small scene, never an end.
 * dance/: rules.js (pure) · music.js (pure) · couple.js (the two of them) · art.js. The band and the player's own song come from maestro/.
 * Frame, voice, storage and clock: shell.js, sound.js, clock.js. Opened by lib/secrets.js.
 */
import { fa, h, listeners, reducedMotion } from '../lib/util.js';
import { PHRASE as WORDS } from '../lib/gapo-tongue.js';
import { ICON, loud, MUTE, page, read, styles, write } from './shell.js';
import { clock } from './clock.js';
import { sound } from './sound.js';
import { band } from './maestro/sound.js';
import { dice } from './maestro/songs.js';
import { SKIP, STAR } from './maestro/view.js';
import { BALL, machine } from './dance/art.js';
import { couple, JOY, MISS, SLIP, STEP, WIDE } from './dance/couple.js';
import { count, last, phrase, tunes } from './dance/music.js';
import { against, BREAK, copied, EARLY, goes, LATE, LIMIT, PHRASE, PRACTICE, program, SHARP, SLOTS, stars, want } from './dance/rules.js';

const BEST = 'kmpr_gapo_dance'; // all stars (the hub shows it)
const SAVE = 'kmpr_gapo_dance_p'; // { stars: [7], seen: how many practices were begun }
const json = (k) => { try { return JSON.parse(read(k)) || {}; } catch (e) { return {}; } };
const saved = () => { const o = json(SAVE); return { stars: PRACTICE.map((_, i) => (o.stars && o.stars[i] >= 0 && o.stars[i] <= 3 ? o.stars[i] : 0)), seen: Number(o.seen) || 0 }; };
const any = (a) => a[Math.floor(Math.random() * a.length)];
const SAY = { flip: 'حالا برعکس او!', same: '', lead: 'نوبت توست: چهار قدم، هر چه دوست داری.', copy: 'از تو یاد گرفته! همراهش برو.', recall: 'همان رقص قبلی. یادت هست؟', dark: 'چراغ رفت. سایه‌اش را ببین.', back: 'حالا دوباره با او.' };
const COLORS = ['#38e0c8', '#ff8ac2', '#f5a524', '#8fb4ff', '#62d38a', '#c08cff'];

let opened = null;
/** report({ stage, score }): stage = practice that was finished, score = all stars. */
export async function open({ onClose, report } = {}) {
	if (opened) return opened;
	const d = h(`<dialog class="gg gd is-menu" dir="rtl" aria-label="هم‌پای بیبو">
		<div class="gg-top gd-top"><h2 class="gd-title">هم‌پای بیبو</h2><div class="gg-btns"><button type="button" class="gg-i gg-mute" aria-pressed="false">${ICON.snd}</button><button type="button" class="gg-i gg-x" aria-label="بستن">${ICON.x}</button></div></div>
		<div class="gd-room" tabindex="-1" role="application" aria-label="جعبه را با کشیدن انگشت یا کلیدهای جهت ببر، با یک ضربه یا فاصله بچرخان">
			<div class="gd-wall"></div><div class="gd-floor"></div><div class="gd-dots"></div><div class="gd-hang">${BALL}</div>
			<div class="gd-scene"></div>
			<div class="gd-crowd">${COLORS.map(machine).join('')}</div><div class="gd-night"></div>
		</div>
		<p class="gd-line" aria-live="polite" hidden></p>
		<button type="button" class="gd-skip" aria-label="رد شدن" hidden>${SKIP}</button>
		<section class="gd-panel gd-menu"><p></p><div class="gm-list" role="group" aria-label="تمرین‌ها"></div></section>
		<section class="gd-panel gd-card" hidden><div class="gm-stars" role="img"></div><h3></h3><p></p><button type="button" class="gg-b is-main" data-next></button><div class="gg-row"><button type="button" class="gg-b" data-again>یک بار دیگر</button><button type="button" class="gg-b" data-leave>تمرین‌ها</button></div></section>
	</dialog>`);
	const $ = (q) => d.querySelector(q), room = $('.gd-room'), scene = $('.gd-scene'), line = $('.gd-line'), skipB = $('.gd-skip'), menuEl = $('.gd-menu'), cardEl = $('.gd-card');
	const calm = reducedMotion(), ev = listeners(), snd = sound(loud(), '');
	opened = d;
	await styles('gapo-guard', 'gapo-maestro', 'gapo-dance');
	if (opened !== d) return null;
	const leave = page(d);

	/* ---------- time and sound ---------- */
	const K = clock(), { now, at, after, cue } = K;
	let kit = null, shift = null;
	const tone = (name, m, o) => snd.raw((ac, out) => { (kit ||= band(ac, out)).play(name, m, o); });
	/**
	 * Notes go to the sound card a quarter of a second early and are placed on ITS clock, so the beat is even; what the loudspeaker needs
	 * (outputLatency) is taken off, so eye and ear get the step together and an answer can be judged against one time.
	 */
	const noteAt = (t, q) => cue(t - 0.25, () => snd.raw((ac, out) => {
		const s = ac.currentTime - now();
		shift = shift === null || Math.abs(s - shift) > 0.03 ? s : shift + (s - shift) * 0.05;
		(kit ||= band(ac, out)).play(q.i, q.m, { v: q.v, len: q.len, at: K.rate === 1 ? t + shift - ac.currentTime - Math.min(0.2, ac.outputLatency || 0) : (t - now()) / K.rate });
	}));
	const flow = () => { if (kit) snd.raw(() => kit.stop()); return K.flow(); };

	const C = couple(scene, { snd, calm, after, rate: () => K.rate }), { him, her } = C;
	const bulbs = $('.gd-bulbs');
	let p = saved(), phase = 'menu', no = 0, S = null, plan = [], i = 0, t0 = 0, spb = 0.6, tune = [];
	let P = null, st = [], notes = [], mistakes = 0, good = 0, asked = 0, streak = 0, clean = 0, heat = 0, taught = [], leadAt = 0, blocked = -1, odd = 0;
	let expect = null, holding = null, skip = null, card = null, r = Math.random;
	const tell = (x) => { line.textContent = x; line.hidden = !x; };
	const mode = (m, dark = false) => { room.dataset.mode = m; room.classList.toggle('is-dark', dark); };
	const warm = (v) => { heat = Math.max(0, Math.min(3, v)); room.dataset.heat = heat; };
	const beatOf = (t) => (t - t0) / spb;

	/* ---------- one phrase ---------- */
	const music = (t, notes) => notes.forEach((q) => noteAt(t + q.b * spb, q));
	const pulse = (t, n) => { for (let b = 0; b < n; b++) cue(t + b * spb, () => { room.dataset.odd = (odd ^= 1); C.pulse(); }); };
	const next = (s) => st.find((q) => q.b > s && !q.skip);
	/** Where the two should stand before the step after beat b. */
	const back = (b) => { const s = next(b); C.settle(s ? s.from : 0, s ? (P.mode === 'flip' ? -s.from : s.from) : 0, 0.3); };
	const begin = (k, t) => {
		i = k; P = plan[k]; t0 = t; spb = 60 / P.bpm; blocked = -1;
		C.tempo(spb);
		if (P.mode === 'copy') P.steps = copied(taught, r);
		st = P.steps.map((s) => ({ ...s, want: want(P, s), done: '', skip: false }));
		leadAt = 0;
		phase = 'dance';
		mode(P.mode, P.dark);
		notes = phrase(tune[k % tune.length], S.style, heat);
		music(t, notes);
		pulse(t, PHRASE + BREAK);
		st.forEach((s) => {
			cue(t + (s.b - 1) * spb, () => shows(s));
			cue(t + s.b * spb, () => does(s));
			if (s.len) { cue(t + (s.b + 0.5) * spb, () => s.done === 'ok' && C.shake(1)); cue(t + (s.b + 1.25) * spb, () => s.done === 'ok' && C.shake(2)); cue(t + (s.b + s.len) * spb, () => s.done === 'ok' && letGo(s)); }
			cue(t + (s.b + LATE) * spb, () => late(s));
		});
		if (no && !P.dark && (k === 3 || (S.last && k === 5))) cue(t + 9.3 * spb, () => C.blink());
		cue(t + PHRASE * spb, pause);
		if (k) cue(t + 3 * spb, () => { if (P.mode !== 'lead') tell(''); });
	};
	/** What comes after this phrase, at T. */
	const onward = (T) => {
		const k = i, n = plan[k + 1];
		cue(T - 0.45 * spb, () => { if (phase === 'dance' && (C.now || him.x !== him.home || her.x !== her.home)) C.settle(0, 0, 0.4); });
		if (n) {
			cue(T - 1.2 * spb, () => { mode(n.mode, n.dark); if (n.dark !== P.dark) snd.play('click', 0.12, { rate: 0.7 }); tell(n.dark ? SAY.dark : n.mode === 'same' && P.mode === 'flip' ? SAY.back : SAY[n.mode]); });
			cue(T - 0.3, () => begin(k + 1, T));
		} else cue(T, S.last ? finale : finish);
	};
	const shows = (s) => {
		if (s.skip || C.now) return;
		if (P.mode === 'lead') return C.watch();
		if (s.lost) { C.forget(); if (WORDS.forgot) C.talk('forgot', 300); return; }
		C.tell(s.m);
	};
	const does = (s) => {
		if (s.skip || P.mode === 'lead' || s.lost) return;
		if (!C.now) C.step(him, s.m, s.to);
	};
	const right = (s, dt) => {
		s.done = 'ok'; asked++; streak++;
		s.dt = dt;
		const sharp = Math.abs(dt) <= SHARP;
		if (sharp) good++;
		if (s.odd) C.talk('like', 300);
		warm(streak >= 15 ? 3 : streak >= 9 ? 2 : streak >= 4 ? 1 : 0);
		// one clear note, higher with every step that worked
		tone('string', [72, 74, 76, 79, 81, 84, 86, 88][Math.min(7, (streak - 1) % 8)], { v: sharp ? 0.22 : 0.12, len: 1 });
		if (sharp && !calm) C.float(['.w.', 'www', '.w.'], 2, her.x + 34, 40, 10, 0.8);
	};
	/** Something went wrong: a small scene, and after it the dance goes on where the music is. */
	const trouble = (s, kind, from = s.b) => {
		if (!s.done) asked++;
		s.done = 'bad'; mistakes++; streak = 0; clean = 0;
		warm(heat - 1);
		const b = Math.max(beatOf(now()), from + 0.2);
		blocked = b + 2.55;
		st.forEach((q) => { if (q.b > from && q.b - 1 < blocked - 0.05) q.skip = true; });
		cue(t0 + b * spb, () => C.act(kind).then((ok) => { if (ok && phase === 'dance') back(b); }));
	};
	const late = (s) => {
		if (s.skip || s.done) return;
		if (P.mode === 'lead') { s.done = 'late'; return; }
		trouble(s, s.lost ? C.draw('lost', ['tug', 'knock']) : C.draw('miss', MISS));
	};
	const letGo = (s) => {
		s.free = true;
		C.pose(him, { l: [2, -6], r: [-2, -6], e: { l: 'open', mouth: 'smile', lx: 1 } }, 0.35); C.hopping(him, 5, 0.5);
		cue(t0 + (s.b + s.len + 0.9) * spb, () => { if (holding === s) release(); });
	};
	/** The finger is up again. */
	const release = () => {
		const s = holding;
		if (!s) return;
		holding = null;
		if (phase === 'show') { C.pose(her); return; }
		if (s.done !== 'ok' || !st.includes(s)) return;
		if (beatOf(now()) < s.b + s.len - 0.55) trouble(s, 'fall', beatOf(now())); // too soon: he was leaning on it
		else { C.pose(her, {}, 0.35); C.hopping(her, 5, 0.5); }
	};
	const pause = () => {
		const how = verdict(), more = how === 'solo' && !calm ? BREAK : 0, T = t0 + (PHRASE + BREAK + more) * spb;
		if (more) { music(t0 + BREAK * spb, notes.filter((q) => q.b >= PHRASE)); pulse(T - BREAK * spb, BREAK); } // his number gets a bar more
		if (how) C.act(how).then((ok) => ok && phase === 'dance' && C.settle(0, 0, 0.45));
		onward(T);
	};
	/** How that phrase went, and what they make of it. */
	const verdict = () => {
		if (P.mode === 'lead') {
			const got = st.filter((s) => s.done === 'ok').length;
			taught = st.map((s) => s.led || any(['L', 'R', 'U', 'D'])); // what was missing he makes up
			bulb(got === SLOTS ? 2 : 1);
			return 'cheer';
		}
		const fine = st.every((s) => s.done === 'ok');
		bulb(fine ? 2 : 1);
		if (C.now) return ''; // still busy with the last mishap
		if (!fine) return 'dust';
		clean++;
		return clean % 3 === 0 || S.last ? C.draw('big', clean % 2 && S.last ? JOY.mid : JOY.big) : clean % 3 === 2 ? C.draw('mid', JOY.mid) : C.draw('small', JOY.small);
	};
	const bulb = (v) => { const b = bulbs.children[i]; if (b) b.className = v > 1 ? 'is-on' : 'is-half'; };

	/* ---------- the player ---------- */
	const due = (t) => { const b = beatOf(t); return st.find((s) => !s.done && !s.skip && b >= s.b - EARLY && b <= s.b + LATE); };
	const wants = (t) => (phase === 'show' ? expect : phase === 'dance' && P.mode !== 'lead' ? (due(t) || {}).want : null);
	/** m: L R U D T H, t: when the finger did it. */
	const act = (m, t = now()) => {
		if (phase === 'show') return tried(m);
		if (phase === 'free') { C.step(her, m, goes(her.at, m)); snd.play('card_lay', 0.12); return; }
		if (phase !== 'dance' || C.now) return;
		if (P.mode === 'lead') {
			const s = st.find((q) => !q.done && Math.abs(beatOf(t) - q.b) <= 0.95);
			if (!s) return;
			if ((m === 'L' && leadAt < 0) || (m === 'R' && leadAt > 0)) m = against(m); // the room ends here
			leadAt = goes(leadAt, m);
			s.led = m;
			C.step(her, m, leadAt); snd.play('card_lay', 0.12);
			right(s, beatOf(t) - s.b);
			return;
		}
		const s = due(t);
		if (!s) { if (!her.hop.getAnimations().length) C.hopping(her, 3, 0.3); return; } // nothing was asked: it only shrugs
		if (m === 'T' && s.want !== 'T') return void C.hopping(her, 3, 0.3); // a finger that rested on the glass is no step
		snd.play('card_lay', 0.12);
		if (m === s.want) {
			C.step(her, m, P.mode === 'flip' ? -s.to : s.to);
			if (m === 'H') holding = s;
			right(s, beatOf(t) - s.b);
			if (s.lost) cue(Math.max(now() + 0.12, t0 + s.b * spb), () => { if (!C.now) { C.step(him, s.m, s.to); C.talk('found', 200); } });
			return;
		}
		C.step(her, m, goes(her.at, m));
		const apart = P.mode !== 'flip' && ((m === 'L' && s.m !== 'L') || (m === 'R' && s.m === 'L'));
		trouble(s, C.draw('slip', apart && m === 'L' ? SLIP.filter((q) => q !== 'coat') : SLIP));
	};
	const DIR = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D', KeyA: 'L', KeyD: 'R', KeyW: 'U', KeyS: 'D' };
	let touch = null;
	const press = () => { // a finger that should stay: no need to wait and see
		if (wants(now()) !== 'H') return false;
		if (phase === 'show') holding = { show: true };
		act('H');
		return true;
	};
	ev.on(room, 'pointerdown', (e) => {
		if (e.button || touch) return;
		if (phase === 'menu' || phase === 'card') { if (!C.now) C.act(C.draw('small', JOY.small)).then((ok) => ok && C.settle()); return; }
		touch = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now(), used: false };
		try { room.setPointerCapture(e.pointerId); } catch (x) { /* a finger that is gone already */ }
		touch.used = press();
	});
	ev.on(room, 'pointermove', (e) => {
		if (!touch || touch.used || e.pointerId !== touch.id) return;
		const x = e.clientX - touch.x, y = e.clientY - touch.y;
		if (Math.hypot(x, y) < 20) return;
		touch.used = true;
		act(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'L' : 'R') : y < 0 ? 'U' : 'D', (touch.t + now()) / 2);
	});
	const up = (e) => {
		if (!touch || e.pointerId !== touch.id) return;
		const q = touch;
		touch = null;
		if (holding) return release();
		if (q.used || e.type === 'pointercancel') return;
		if (wants(q.t) === 'T') return act('T', q.t);
		// a tap at the edge of the room is a step to that side
		const b = room.getBoundingClientRect(), x = (q.x - b.left) / b.width - 0.5, y = (q.y - b.top) / b.height - 0.5;
		act(Math.max(Math.abs(x), Math.abs(y)) < 0.2 ? 'T' : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'L' : 'R') : y < 0 ? 'U' : 'D', q.t);
	};
	ev.on(room, 'pointerup', up);
	ev.on(room, 'pointercancel', up);
	ev.on(room, 'contextmenu', (e) => e.preventDefault());
	ev.on(d, 'keydown', (e) => {
		if (e.ctrlKey || e.metaKey || e.altKey || phase === 'menu' || phase === 'card') return;
		const m = DIR[e.code];
		if (e.code !== 'Space' && !m) return;
		e.preventDefault();
		if (e.repeat) return;
		if (skip && e.code === 'Space') return skip();
		if (m) act(m); else if (!press()) act('T');
	});
	ev.on(d, 'keyup', (e) => { if (e.code === 'Space' && holding) release(); });

	/* ---------- before the music: shown once, without a clock ---------- */
	const hum = (t) => { music(t, phrase(tune[0], S.style, 0, { quiet: true, end: true })); pulse(t, 8); cue(t + 7.5 * spb, () => hum(t + 8 * spb)); };
	const tried = (m) => {
		if (!expect) return;
		const e = expect;
		snd.play('card_lay', 0.12);
		C.point();
		if (m !== e) { // not that way: he shakes his head and shows it again
			if (m === 'T') return void C.point(e);
			expect = null; holding = null;
			C.step(her, m, goes(0, m));
			C.pose(him, { l: [6, -4], r: [-6, -4], e: { l: 'half', lx: 1, mouth: 'smirk' } }); C.play(him.body, ['none', 'rotate(-7deg)', 'rotate(7deg)', 'none'], 0.5, 'ease-in-out', 2, true);
			cue(now() + 1.1, () => { C.settle(); cue(now() + 0.4, () => ask(shown)); });
			return;
		}
		expect = null;
		const move = S.show[shown], dir = goes(0, move);
		C.step(her, m, S.mode === 'flip' ? -dir : dir);
		C.step(him, move, dir);
		tone('string', [76, 79, 84, 86][shown % 4], { v: 0.24, len: 1 });
		const go = () => cue(now() + (m === 'H' ? 0.2 : 0.75), () => {
			C.pose(him, { l: [4, -22], r: [-4, -22], e: { l: 'happy', mouth: 'grin' } }); C.hopping(him, 9, 0.5); C.hopping(her, 6, 0.5);
			cue(now() + 0.75, () => { C.settle(); cue(now() + 0.45, () => ask(shown + 1)); });
		});
		if (m !== 'H') return go();
		// he lets go, and so may you
		cue(now() + 0.6, () => C.shake(1)); cue(now() + 1.2, () => C.shake(2));
		cue(now() + 1.8, () => { C.settle(); go(); });
	};
	let shown = 0;
	/** He leans and waits; the hand shows what the finger has to do. No beat yet. */
	const ask = (n) => {
		shown = n;
		if (n >= S.show.length) return ready();
		const m = S.show[n], w = S.mode === 'flip' ? against(m) : m, my = K.run;
		phase = 'show';
		expect = w;
		const lean = () => { if (my !== K.run || expect !== w || shown !== n) return; C.tell(m); cue(now() + 1.5, () => { if (expect === w && shown === n) C.pose(him, { e: { l: 'open', lx: 1, mouth: 'smile' } }); }); cue(now() + 1.95, lean); };
		lean();
		cue(now() + 0.35, () => { if (expect === w && shown === n) C.point(w); });
	};
	/** The very first time: he brings his partner, puts it in the light and shows whose it is. */
	const enter = () => {
		phase = 'free';
		mode('lead');
		him.x = -64; her.x = -6;
		C.pose(him, { rot: 12, r: [-2, 2], l: [22, 4], e: { l: 'tight', mouth: 'flat' } }); C.pose(her, { rot: 4 });
		snd.play('scales', 0.05);
		C.move(her, her.home, 3, 0, 'cubic-bezier(.3,.1,.5,1)');
		C.move(him, 44, 3, 0, 'cubic-bezier(.3,.1,.5,1)');
		const t = now();
		cue(t + 1.9, () => { C.settle(); C.pose(him, { rot: 7, r: [6, -10], l: [2, -4], e: { l: 'happy', mouth: 'grin' } }); C.hopping(him, 6, 0.4); tone('string', 76, { v: 0.2, len: 1 }); tone('string', 84, { v: 0.2, len: 1, at: 0.12 }); });
		cue(t + 2.9, () => { C.pose(him, { r: [10, -4], e: { l: 'open', mouth: 'smile' } }); });
		// a finger, and the box goes with it
		cue(t + 3.1, () => C.point('L')); cue(t + 3.62, () => C.step(her, 'L', -1));
		cue(t + 4.4, () => { C.point('R'); }); cue(t + 4.92, () => C.step(her, 'R', 0));
		cue(t + 5.7, () => { C.point(); C.settle(); mode('same'); cue(now() + 0.35, () => ask(0)); });
	};
	/** Four claps, and off. */
	const ready = () => {
		flow();
		expect = null;
		phase = 'dance';
		P = plan[0]; st = [];
		C.point(); C.settle();
		mode(P.mode, P.dark);
		tell(P.mode === 'flip' ? SAY.flip : 'با ضرب آهنگ…');
		spb = 60 / P.bpm;
		C.tempo(spb);
		const t = now() + 0.5;
		music(t, count());
		for (let b = 0; b < 4; b++) cue(t + b * spb, () => { C.pose(him, { l: [b % 2 ? 6 : 17, 0], r: [b % 2 ? -6 : -17, 0], e: { l: 'open', lx: 1, mouth: 'smile' } }, 0.25); C.hopping(him, 4, 0.6); C.hopping(her, 4, 0.6); });
		cue(t + 3.55 * spb, () => C.pose(him, {}, 0.35));
		cue(t + 4 * spb - 0.3, () => begin(0, t + 4 * spb));
	};

	/* ---------- a practice ---------- */
	const drop = () => {
		flow();
		K.clear();
		C.halt(); C.tidy(); C.point(); C.settle(0, 0, 0.01);
		scene.querySelector('.gm-say').hidden = true;
		skip = card = expect = holding = touch = null;
		st = [];
		tell('');
		skipB.hidden = menuEl.hidden = cardEl.hidden = true;
		d.classList.remove('is-menu', 'is-over', 'is-end');
		room.classList.remove('is-dark', 'is-out', 'is-after');
		room.dataset.mode = 'same';
		warm(0);
		blinks();
		size();
	};
	/** He blinks when nothing else is going on. */
	const blinks = () => after(2400 + Math.random() * 3000, () => { if (phase === 'menu' || (phase === 'card' && !room.classList.contains('is-after'))) { if (!C.now) { C.face({ l: 'shut' }); after(120, () => !C.now && (phase === 'menu' || phase === 'card') && C.face({})); } } blinks(); });
	const practice = (n) => {
		const first = p.seen <= n;
		drop();
		no = n; S = PRACTICE[n];
		r = dice((Date.now() % 1e9) + n);
		plan = program(n, r);
		tune = tunes(n, json('kmpr_gapo_maestro_p').songs || []);
		mistakes = good = asked = streak = clean = 0;
		i = 0; taught = [];
		C.mend();
		C.solos = S.solo;
		spb = 60 / S.bpm; C.tempo(spb);
		$('.gd-title').textContent = S.title;
		bulbs.innerHTML = plan.map(() => '<i></i>').join('');
		p.seen = Math.max(p.seen, n + 1);
		write(SAVE, JSON.stringify(p));
		room.focus({ preventScroll: true });
		tell(S.rule);
		mode(S.mode === 'flip' ? 'flip' : 'same');
		phase = 'show'; expect = null;
		if (first && S.show.length) { hum(now() + 0.3); if (!n) enter(); else cue(now() + 1.2, () => ask(0)); } else cue(now() + Math.min(2.4, 0.7 + S.rule.length * 0.026), ready);
	};
	const finish = () => {
		const t = now();
		phase = 'end';
		C.settle();
		music(t + 0.05, last());
		save();
		C.pose(him, { sx: 1.05, sy: 0.78, l: [22, 8], r: [6, -4], e: { l: 'shut', mouth: 'smile' } }, 0.5); C.pose(her, { rot: -7 }, 0.5);
		cue(t + 1.3, () => C.settle(0, 0, 0.4));
		cue(t + 1.6, result);
	};
	const save = () => {
		const was = saved();
		p = { stars: was.stars, seen: Math.max(was.seen, no + 1) };
		p.stars[no] = Math.max(p.stars[no], stars({ mistakes, good, asked }));
		const total = p.stars.reduce((a, b) => a + b, 0);
		write(SAVE, JSON.stringify(p)); write(BEST, String(total));
		try { Promise.resolve(report && report({ stage: no + 1, score: total })).catch(() => {}); } catch (x) { /* the game does not care */ }
	};
	const result = () => {
		flow();
		const over = room.classList.contains('is-after');
		phase = 'card'; skip = null; skipB.hidden = true;
		if (!over) { C.settle(); mode('same'); }
		tell('');
		const n = stars({ mistakes, good, asked }), few = mistakes <= LIMIT, time = n - 1 - (few ? 1 : 0) > 0, to = (no + 1) % PRACTICE.length;
		card = { n };
		d.classList.add('is-over');
		d.classList.remove('is-end');
		room.classList.remove('is-out', 'is-dark');
		$('.gm-stars').innerHTML = [['تا آخر رقصیدی', true], ['کم‌اشتباه', few], ['سر ضرب', time]].map(([t, on]) => `<span class="${on ? 'is-on' : ''}">${STAR}<small>${t}</small></span>`).join('');
		$('.gm-stars').setAttribute('aria-label', `${fa(n)} ستاره از ۳`);
		cardEl.querySelector('h3').textContent = S.last ? 'رقص تمام شد.' : n === 3 ? 'چه جفتی شدید!' : 'این رقص را هم بلد شدید';
		cardEl.querySelector('p').textContent = S.last ? 'تو جعبه را آنجا نگذاشته بودی.' : n === 3 ? 'بیبو می‌گوید جعبه‌اش تا حالا این‌قدر قشنگ نرقصیده بود.' : few ? 'اگر قدمت درست روی ضرب بیفتد، سه ستاره می‌شود.' : 'اگر کمتر پای هم را لگد کنید، ستارهٔ بیشتری می‌گیری.';
		const b = $('[data-next]');
		b.hidden = !to;
		b.textContent = `تمرین ${fa(to + 1)}: ${PRACTICE[to].title}`;
		b.dataset.next = to;
		cardEl.hidden = false;
		size();
		(to ? b : $('[data-leave]')).focus({ preventScroll: true });
		[...$('.gm-stars').children].forEach((s, q) => cue(now() + 0.25 + q * 0.28, () => { s.classList.add('is-in'); if (s.classList.contains('is-on')) tone('string', [76, 79, 84][q], { v: 0.22, len: 1 }); }));
		if (!over) C.act(n > 1 ? 'five' : 'dust').then((ok) => ok && C.settle());
	};

	/* ---------- the last dance ---------- */
	/** Eight beats without a fault. One bar of darkness. Then somebody must explain this box. */
	const finale = () => {
		flow();
		phase = 'end';
		save();
		d.classList.add('is-end');
		tell('');
		mode('same'); warm(3);
		C.settle(0, 0, 0.3);
		skip = () => { aftermath(true); result(); };
		skipB.hidden = false;
		const t = now() + 0.35;
		music(t, phrase(tune[tune.length - 1], S.style, 3, { end: true }));
		pulse(t, 8);
		[['L', -1], ['R', 0], ['U', 0], ['T', 0]].forEach(([m, to], k) => { cue(t + k * 2 * spb, () => { C.tell(m); C.pose(her, {}); }); cue(t + (k * 2 + 1) * spb, () => { C.step(him, m, to); C.step(her, m, to); }); });
		cue(t + 8 * spb, () => { room.classList.add('is-out'); snd.play('click', 0.16, { rate: 0.6 }); warm(0); C.halt(); C.tidy(); C.settle(0, 0, 0.01); C.pose(him, { rot: 4, r: [12, -6], l: [0, -4], e: { l: 'happy', mouth: 'smile' } }); });
		// ni no, ni no
		[1, 1.45, 2.1, 2.5, 3, 3.3].forEach((b, k) => cue(t + (8 + b) * spb, () => tone('key', k % 2 ? 76 : 79, { v: 0.34 - k * 0.045, far: true })));
		cue(t + 11.8 * spb, () => aftermath()); // still dark
		cue(t + 12.4 * spb, () => {
			snd.play('click', 0.16, { rate: 0.6 });
			room.classList.remove('is-out');
			const T = now(), e = (at_, o, m = {}) => cue(T + at_, () => C.pose(him, { ...m, e: o }));
			e(0.9, { l: 'shut', r: 'open', mouth: 'smile' }, { rot: 4, r: [12, -6] }); // the hand holds nothing
			e(1.5, { l: 'open', lx: 1, ly: 1, mouth: 'o' }, { r: [12, -6] });
			e(2.3, { l: 'wide', lx: 1, mouth: 'o' }, { sy: 1.05, r: [2, 0] });
			e(3.6, { l: 'open', bl: 'up', lx: 1, ly: -0.4, mouth: 'o' }, { rot: 8, tx: 2, r: [2, 2] }); // the door
			e(5.2, { l: 'wide', mouth: 'o', blush: true }, {}); // you
			cue(T + 5.4, () => C.hopping(him, 3, 0.3));
			cue(T + 7.2, result);
		});
	};
	/** How the room looks afterwards. */
	const aftermath = (still) => {
		C.halt(); C.tidy();
		if (still) room.classList.remove('is-out');
		room.classList.add('is-after');
		him.x = him.home; him.at = 0; her.x = her.home + 1.5 * STEP;
		[him, her].forEach((f) => C.place(f.el, `translate(${f.x}px,0)`));
		C.pose(her, { rot: 3, l: [2, 0], r: [-7, 0] });
		C.pose(him, still ? { e: { l: 'wide', lx: 1, mouth: 'o', blush: true } } : { rot: 4, r: [12, -6], e: { l: 'happy', mouth: 'smile' } });
	};

	/* ---------- the list ---------- */
	const menu = () => {
		drop();
		phase = 'menu';
		p = saved();
		d.classList.add('is-menu');
		$('.gd-title').textContent = 'هم‌پای بیبو';
		bulbs.innerHTML = p.stars.map((n) => `<i class="${n > 2 ? 'is-on' : n ? 'is-half' : ''}"></i>`).join('');
		menuEl.hidden = false;
		const goal = p.stars.findIndex((n) => !n);
		menuEl.querySelector('p').textContent = goal < 0 ? 'همهٔ رقص را بلدید. بیبو هنوز گاهی به در نگاه می‌کند.' : !goal ? 'بیبو رقص تمرین می‌کند. جعبه با تو.' : 'هر تمرین یک تکه از رقص است.';
		$('.gd-menu .gm-list').innerHTML = PRACTICE.map((L, n) => {
			const ok = !n || p.stars[n - 1] > 0, s = p.stars[n];
			return `<div class="gm-row${s ? ' is-done' : ''}${n === goal ? ' is-next' : ''}"><button type="button" class="gm-go" data-n="${n}"${ok ? '' : ' disabled'} aria-label="تمرین ${fa(n + 1)}: ${ok ? `${L.title}، ${fa(s)} ستاره` : 'قفل'}"><b>${fa(n + 1)}</b><span>${ok ? `${L.title}<em>${[1, 2, 3].map((q) => `<i class="${q <= s ? 'is-on' : ''}">${STAR}</i>`).join('')}</em>` : ICON.lock}</span></button></div>`;
		}).join('');
		size();
		($('.gm-row.is-next .gm-go') || $('.gm-go')).focus({ preventScroll: true });
	};

	/* ---------- the frame ---------- */
	/** The room fills the screen; the two of them stand where no panel and no finger covers them. */
	const size = () => {
		const W = room.clientWidth, H = room.clientHeight, wide = W > H, panel = !menuEl.hidden ? menuEl : !cardEl.hidden ? cardEl : null;
		const w = wide && panel ? W * 0.5 : W, low = panel && !wide ? panel.offsetHeight + 10 : 0;
		const k = Math.max(1.4, Math.floor(Math.min(w / (WIDE + 2), (H - low) / (wide ? 150 : 132), 4) * 8) / 8), b = low || (wide ? Math.max(6, (H - 132 * k) * 0.6) : Math.min(H * 0.3, H - 210 * k > 0 ? H * 0.27 : 40));
		room.style.setProperty('--k', k);
		room.style.setProperty('--b', `${Math.round(b)}px`);
		room.style.setProperty('--x', `${Math.round(wide && panel ? W * 0.255 : W / 2)}px`);
		room.classList.toggle('is-wide', W / k > 300);
		room.classList.toggle('is-high', H - b > 205 * k);
		room.classList.toggle('is-low', H - b < 150 * k);
	};
	const ro = new ResizeObserver(size);
	ro.observe(room);
	const close = () => {
		if (opened !== d) return;
		opened = null;
		K.flow(); K.clear(); K.stop();
		C.halt();
		snd.end();
		clearTimeout(warmT); clearTimeout(work.t);
		ro.disconnect();
		ev.off();
		leave();
		if (onClose) onClose();
	};
	const label = () => { const b = $('.gg-mute'); b.setAttribute('aria-pressed', String(!snd.on)); b.setAttribute('aria-label', snd.on ? 'بی‌صدا کردن بازی' : 'روشن کردن صدا'); };
	ev.on($('.gd-menu .gm-list'), 'click', (x) => { const b = x.target.closest('button'); if (b && !b.disabled) practice(Number(b.dataset.n)); });
	ev.on($('[data-next]'), 'click', (x) => practice(Number(x.currentTarget.dataset.next)));
	ev.on($('[data-again]'), 'click', () => practice(no));
	ev.on($('[data-leave]'), 'click', menu);
	ev.on(skipB, 'click', () => skip && skip());
	ev.on(d, 'cancel', (x) => { x.preventDefault(); close(); });
	ev.on($('.gg-x'), 'click', close);
	ev.on($('.gg-mute'), 'click', () => { snd.set(!snd.on); shift = null; write(MUTE, snd.on ? '0' : '1'); label(); });
	let paused = [];
	ev.on(document, 'visibilitychange', () => {
		d.classList.toggle('is-still', document.hidden);
		if (document.hidden) { snd.hush(); K.stop(); touch = null; paused = d.getAnimations({ subtree: true }).filter((a) => a.playState === 'running'); paused.forEach((a) => a.pause()); } else { snd.wake(); shift = null; K.start(); paused.forEach((a) => a.playState === 'paused' && a.play()); paused = []; }
	});
	d.kmprDebug = { get phase() { return phase; }, get i() { return i; }, get P() { return P; }, get st() { return st; }, get plan() { return plan; }, get no() { return no; }, get beat() { return beatOf(now()); }, get expect() { return expect; }, get mistakes() { return mistakes; }, get good() { return good; }, get asked() { return asked; }, get streak() { return streak; }, get heat() { return heat; }, get holding() { return !!holding; }, get jobs() { return K.jobs; }, get T() { return K.T; }, get rate() { return K.rate; }, set rate(v) { K.rate = v; C.tempo(spb); }, get card() { return card; }, get skip() { return skip; }, get tune() { return tune; }, C, act, release, practice, finale() { no = 6; S = PRACTICE[6]; tune = tunes(6, []); drop(); spb = 60 / 106; C.tempo(spb); finale(); }, result, menu, joy: JOY, miss: MISS, slip: SLIP };
	d.kmprSound = snd;
	label();
	K.start();
	// the first time there is nothing to choose: he is already pushing his box into the light
	if (p.seen) menu(); else practice(0);
	// voices and strings are made in small pieces while nobody hears it
	let todo = null;
	const work = () => { if (opened !== d) return; if (!todo) { snd.raw((ac, out) => { kit ||= band(ac, out); todo = kit.jobs(); }); if (!todo) return; } const j = todo.shift(); if (j) { j(); work.t = setTimeout(work, 40); } };
	const warmT = setTimeout(() => { work(); snd.warm(['sorry', 'spin', 'huh', 'phew', 'bravo', 'dance', 'sing', 'forgot', 'found', 'like'].flatMap((q) => WORDS[q] || []), ['card_lay', 'puck', 'flip', 'clap', 'click', 'n_wood']); }, 300);
	return d;
}
