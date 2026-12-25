/**
 * Fourth secret game: «استاد بیبو». He puts on his glasses, takes the baton and teaches one song in eight lessons. He shows a phrase, the
 * player plays it back; every right phrase goes on the paper, some bars belong to the player alone, and at the end of a lesson the band
 * plays all of it the way this player played it. No lives: a mistake is a reaction of his, then he shows it again, slower; after the third he
 * throws his glasses, fetches them and helps.
 * maestro/: rules.js (pure) · songs.js (lessons, songs of the day) · sound.js (piano, band) · bibo.js + face.js (he) · view.js (stage, paper, keys).
 * Frame, voice and storage: shell.js, sound.js. Opened by lib/secrets.js. Everything runs on one clock, which stops while the tab is hidden.
 */
import { createLoop } from '../lib/canvas.js';
import { fa, h, listeners, reducedMotion } from '../lib/util.js';
import { PHRASE } from '../lib/gapo-tongue.js';
import { ICON, loud, MUTE, page, read, styles, write } from './shell.js';
import { sound } from './sound.js';
import { actor, GLAD, HOME, UPSET } from './maestro/bibo.js';
import { arrange, CHORD, ear, fit, lay, LEN, loose, midi, pack, stars, TONE, unpack } from './maestro/rules.js';
import { DAY, LESSONS, MEMORY, ofDay, today } from './maestro/songs.js';
import { band } from './maestro/sound.js';
import { AGAIN, keyOf, paper, piano, PLAY, SKIP, STAGE, STAR } from './maestro/view.js';

const BEST = 'kmpr_gapo_maestro'; // all stars (the hub shows it)
const SAVE = 'kmpr_gapo_maestro_p'; // { stars: [8], songs: [8 short strings], seen: how many lessons were begun }
const saved = () => {
	let o = {};
	try { o = JSON.parse(read(SAVE)) || {}; } catch (e) { /* starts anew */ }
	const row = (a, ok, no) => LESSONS.map((_, i) => (Array.isArray(a) && ok(a[i]) ? a[i] : no));
	return { stars: row(o.stars, (n) => n >= 0 && n <= 3, 0), songs: row(o.songs, (s) => typeof s === 'string' && s.length < 900, ''), seen: Number(o.seen) || 0 };
};
const any = (a) => a[Math.floor(Math.random() * a.length)];
const PRAISE = ['آفرین!', 'همین بود.', 'قشنگ زدی.', 'خودش است!'], INTIME = ['سر وقت و قشنگ!', 'چه ریتمی داری!', 'دقیق دقیق!'], AGAINST = ['یک بار دیگر، آرام‌تر.', 'گوش بده، دوباره می‌زند.', 'اشکالی ندارد، از اول.'];

let opened = null;
/** report({ stage, score }): stage = lesson that was finished (9: a song of the day), score = all stars. */
export async function open({ onClose, report } = {}) {
	if (opened) return opened;
	const d = h(`<dialog class="gg gm is-menu" dir="rtl" aria-label="استاد بیبو">
		<div class="gg-top gm-top"><h2 class="gm-title">استاد بیبو</h2><div class="gg-btns"><button type="button" class="gg-i gg-mute" aria-pressed="false">${ICON.snd}</button><button type="button" class="gg-i gg-x" aria-label="بستن">${ICON.x}</button></div></div>
		<div class="gm-box" aria-hidden="true">${STAGE}</div>
		<div class="gm-desk"><div class="gm-paper"></div><div class="gm-strip"><button type="button" class="gm-again" aria-label="دوباره نشان بده">${AGAIN}</button><button type="button" class="gm-again gm-skip" aria-label="رد شدن" hidden>${SKIP}</button><p class="gm-line" aria-live="polite"></p></div><div class="gm-keys" tabindex="-1" role="group" aria-label="پیانو" dir="ltr"></div></div>
		<section class="gm-menu"><p></p><div class="gm-list" role="group" aria-label="درس‌ها"></div></section>
		<section class="gm-card" hidden><div class="gm-stars" role="img"></div><h3></h3><p></p><button type="button" class="gg-b is-main" data-next></button><div class="gg-row"><button type="button" class="gg-b" data-hear>دوباره بشنو</button><button type="button" class="gg-b" data-leave>درس‌ها</button></div></section>
	</dialog>`);
	const $ = (q) => d.querySelector(q), box = $('.gm-box'), scene = $('.gm-scene'), line = $('.gm-line'), again = $('.gm-again'), skipB = $('.gm-skip'), menuEl = $('.gm-menu'), cardEl = $('.gm-card');
	const calm = reducedMotion(), ev = listeners(), snd = sound(loud(), '');
	opened = d;
	await styles('gapo-guard', 'gapo-maestro');
	if (opened !== d) return null;
	const leave = page(d);

	/* ---------- one clock for everything ---------- */
	let T = 0, rate = 1, stamp = performance.now(), jobs = [];
	const now = () => T + (loop.running ? Math.min(0.05, (performance.now() - stamp) / 1000) * rate : 0);
	const at = (t, fn) => { jobs.push({ t, fn }); };
	const after = (ms, fn) => at(now() + ms / 1000, fn);
	const loop = createLoop((dt) => {
		T += dt * rate; // rate: only tests are in a hurry
		stamp = performance.now();
		const due = jobs.filter((j) => j.t <= T);
		if (!due.length) return;
		jobs = jobs.filter((j) => j.t > T);
		due.sort((a, b) => a.t - b.t).forEach((j) => j.fn());
	});
	let run = 0;
	/** Like at(), but forgotten as soon as the game goes on to something else. */
	const cue = (t, fn) => { const my = run; at(t, () => my === run && fn()); };
	let kit = null;
	const tone = (name, m, o) => snd.raw((ac, out) => { (kit ||= band(ac, out)).play(name, m, o); });
	/** Given to the sound card a little early, so it is never late. */
	const noteAt = (t, name, m, o = {}) => cue(t - 0.07, () => tone(name, m, { ...o, at: t - now() }));

	const him = actor(scene, { snd, calm, after, rate: () => rate }), sheet = paper($('.gm-paper')), keys = piano($('.gm-keys'), (k) => press(k));
	let p = saved(), phase = 'menu', no = 0, S = null, i = 0, O = null, P = null, e = null, tries = 0, mistakes = 0, good = 0, asked = 0, streak = 0, song = [], helped = false, free = null, skip = null, dayNo = 0, card = null, idle = 0;
	const tell = (x) => { if (line.textContent !== x) line.textContent = x; };
	const speed = () => 60 / ((P.bpm || S.bpm) * [1, 0.82, 0.7, 0.7][Math.min(3, tries)]);
	const low = () => !!(O && O.low);
	const flow = () => { run++; if (kit) snd.raw(() => kit.stop()); };
	const button = (which) => { again.hidden = which !== 'again'; skipB.hidden = which !== 'skip'; };

	/* ---------- a phrase: he shows it ---------- */
	const chords = (t0, spb, from = 0, to = LEN, v = 0.1) => O.ch.forEach((c, j) => { const b = j * 2; if (b >= from && b < to) CHORD[c].slice(1).forEach((m, q) => noteAt(t0 + (b - from) * spb + q * 0.02, 'key', m, { v, len: spb * 1.9 })); });
	const show = () => {
		flow();
		phase = 'show';
		him.halt(); him.rest();
		sheet.now(i, O.show, O.mode === 'back');
		keys.glow();
		if (!O.show.length) return O.mode === 'duo' ? question() : wait();
		const spb = speed(), t0 = now() + 0.4;
		let lag = 0, end = 0, lost = false;
		if (O.mode !== 'forget' && O.mode !== 'back') chords(t0, spb);
		O.show.forEach((n, q) => {
			const t = t0 + (n.t + lag) * spb;
			if (n.gap) {
				if (!lost) { cue(t, () => { him.act('forget', true); if (tries === 0) tell('این‌جا چی بود؟ یادت هست؟'); }); lag += 1.2; }
				lost = true;
			} else {
				cue(t, () => {
					if (him.now) { him.halt(); him.rest(); }
					const k = n.at === undefined ? n.k : n.at;
					him.point(keys.where(k), n.d * spb * 1000);
					keys.lit(k, Math.max(170, Math.min(620, n.d * spb * 800)));
					sheet.pip(i, q, 'is-shown');
				});
				noteAt(t, 'key', midi(n.k, low()), { v: 0.5, len: n.d * spb + 0.15 });
				lost = false;
			}
			end = t + Math.min(1.1, n.d) * spb * (n.gap ? 1.6 : 1);
		});
		if (O.mode === 'left') O.his.forEach((n) => noteAt(t0 + n.t * spb, 'key', midi(n.k), { v: 0.2, len: n.d * spb }));
		// somebody who already knows it need not wait for the last note to fade
		cue(end, () => { sheet.pips(i, 'is-shown'); return O.mode === 'duo' ? question() : answer(); });
	};
	/** Question and answer: his half, right before the player's. */
	const question = () => {
		phase = 'show';
		const spb = speed(), t0 = now() + (O.show.length ? 0.55 : 0.3);
		sheet.now(i, O.ask);
		tell(O.free ? 'می‌پرسد… هر چه دلت می‌خواهد جواب بده.' : 'او می‌پرسد، تو جواب بده.');
		O.his.forEach((n) => { cue(t0 + n.t * spb, () => { him.point(keys.where(n.k), n.d * spb * 1000); keys.lit(n.k, n.d * spb * 700); }); noteAt(t0 + n.t * spb, 'key', midi(n.k), { v: 0.46, len: n.d * spb + 0.1 }); });
		chords(t0, spb, 0, 4);
		cue(t0 + 3.6 * spb, () => (O.free ? wait() : answer()));
	};

	/* ---------- the player plays ---------- */
	const alone = () => { // nothing for a while: he fidgets, then shows it once more
		const my = ++idle;
		cue(now() + 7, () => my === idle && phase === 'answer' && !him.now && him.act('bored').then((ok) => ok && phase === 'answer' && him.listen()));
		cue(now() + 14, () => my === idle && phase === 'answer' && !helped && show());
	};
	const answer = () => {
		phase = 'answer';
		e.again();
		if (him.now !== 'forget') him.listen();
		else after(900, () => phase === 'answer' && him.now === 'forget' && him.listen());
		tell({ back: 'حالا تو، از آخر به اول.', duo: 'حالا جوابش.', forget: 'از اول بزن، با نتی که یادش رفت.' }[O.mode] || 'حالا تو.');
		if (helped) keys.glow([e.next.k], 'is-help');
		alone();
	};
	const press = (k) => {
		if (phase === 'song' || phase === 'end' || phase === 'card' || phase === 'menu') return;
		const t = now(), wrongNow = phase === 'answer' && e.next && e.next.k !== k;
		tone('key', midi(k, low()), { v: wrongNow ? 0.42 : phase === 'show' ? 0.34 : 0.62, len: 1.5, dull: wrongNow });
		if (phase === 'wait') { begin(t); }
		if (phase === 'free') { free.raw.push({ k, t: (t - free.t0) / free.spb }); keys.good(k); him.heard(keys.where(k)); return; }
		if (phase !== 'answer') return;
		alone();
		const n = e.i, r = e.hear(k, t);
		if (r === 'same') return;
		if (r === 'wrong') return wrong(k);
		keys.good(k);
		sheet.pip(i, O.mode === 'back' ? O.show.length - 1 - n : n, 'is-right');
		if (O.mode === 'left') { // his right hand waits for the player's left
			const a = O.ask[n].t, b = O.ask[n + 1] ? O.ask[n + 1].t : LEN, spb = speed();
			O.his.filter((q) => q.t >= a && q.t < b).forEach((q) => noteAt(t + (q.t - a) * spb + 0.01, 'key', midi(q.k), { v: 0.4, len: q.d * spb + 0.1 }));
		}
		if (r === 'done') return right();
		if (helped) keys.glow([e.next.k], 'is-help');
		him.heard(keys.where(k));
	};
	const react = (set, size) => him.act(him.draw(set, size));
	const right = () => {
		const my = ++run, f = fit(e.times, O.ask, speed()), wellDone = tries === 0, spb = speed();
		phase = 'react';
		keys.glow();
		asked++;
		if (f.good) good++;
		streak = wellDone ? streak + 1 : 0;
		song[i] = { P, notes: f.notes, bpm: P.bpm || S.bpm };
		sheet.write(i, f.notes, O.his);
		tell(any(f.good && wellDone ? INTIME : PRAISE));
		const ring = O.mode === 'left' ? now() + (LEN - O.ask[O.ask.length - 1].t) * spb : 0; // his last notes
		if (O.mode === 'left') { const a = O.ask[O.ask.length - 1].t; O.his.filter((q) => q.t > a).forEach((q) => noteAt(now() + (q.t - a) * spb, 'key', midi(q.k), { v: 0.4, len: q.d * spb + 0.1 })); }
		react(GLAD, streak && streak % 3 === 0 ? 'big' : wellDone && f.good ? 'mid' : 'small').then((ok) => { if (ok && my === run) cue(Math.max(now() + 0.1, ring), next); });
	};
	const wrong = (k) => {
		keys.bad(k);
		mistakes++;
		streak = 0;
		if (helped) { if (!him.now) react(UPSET, 'small').then((ok) => ok && phase === 'answer' && him.listen()); return; }
		tries++;
		const my = ++run;
		phase = 'react';
		if (tries < 3) {
			tell(any(AGAINST));
			sheet.pips(i, 'is-right');
			react(UPSET, tries === 1 ? 'small' : 'mid').then((ok) => ok && my === run && show());
			return;
		}
		// the third time: too much for him; while he looks for his glasses the keys light up
		helped = again.disabled = true;
		tell(him.bare ? 'عینکش تمام مدت روی سرش بود! حالا درست نشان می‌دهد.' : 'عینکش پرت شد! تا پیدایش کند، کلیدها کمکت می‌کنند.');
		him.act(him.bare ? 'find' : him.draw(UPSET, 'big')).then((ok) => ok && phase === 'answer' && him.listen());
		cue(now() + 1.5, () => { phase = 'answer'; e.again(); sheet.now(i, O.ask); keys.glow([e.next.k], 'is-help'); alone(); });
	};

	/* ---------- bars of the player's own ---------- */
	const wait = () => {
		phase = 'wait';
		sheet.now(i);
		him.listen();
		him.me({ l: 'happy', mouth: 'smile' });
		keys.glow(TONE[O.ch[O.free[0] / 2]]);
		tell(O.mode === 'duo' ? 'جوابش با تو. هر چه بزنی قبول است.' : 'این تکه مال توست. هر چه دلت می‌خواهد بزن.');
	};
	const begin = (t) => {
		const spb = 60 / (P.bpm || S.bpm), [a, b] = O.free;
		flow();
		phase = 'free';
		free = { t0: t, spb, raw: [] };
		for (let x = a; x < b; x += 2) {
			const c = O.ch[x / 2], t1 = t + (x - a) * spb;
			cue(t1, () => { keys.glow(TONE[c]); him.me({ l: 'happy', mouth: x % 4 ? 'smile' : 'grin' }); });
			noteAt(t1 + 0.02, 'bass', CHORD[c][0], { v: 0.42, len: spb * 1.7 });
			CHORD[c].slice(1).forEach((m) => noteAt(t1 + spb, 'key', m, { v: 0.11, len: spb * 0.8 }));
			for (let q = 0; q < 4; q++) noteAt(t1 + q * spb * 0.5, 'brush', 0, { v: q % 2 ? 0.08 : 0.13 });
		}
		cue(t + (b - a - 0.05) * spb, () => {
			const my = ++run, notes = loose(free.raw, O.free);
			phase = 'react';
			keys.glow();
			song[i] = { P, notes, bpm: P.bpm || S.bpm };
			sheet.write(i, notes, O.his);
			tell(any(['این را هیچ‌کس تا حالا نزده بود!', 'این تکه فقط مال توست.', 'بیبو عاشقش شد.']));
			react(GLAD, 'big').then((ok) => ok && my === run && next());
		});
	};

	/* ---------- a lesson ---------- */
	const next = () => (i + 1 < S.parts.length ? step(i + 1) : perform());
	const step = (n) => {
		i = n;
		P = S.parts[i];
		O = lay(P, S.keys);
		e = ear(O.ask);
		tries = 0;
		helped = again.disabled = false;
		d.dataset.mode = O.mode;
		keys.set(S.keys, O.low);
		him.blind(O.mode === 'blind');
		if (n || S.day) tell({ blind: 'صدا درست است، چوبش نه.', back: 'سروته می‌خواند. تو از آخر به اول بزن.', left: 'دست چپ با تو.', duo: 'اول همه‌اش را گوش بده.', forget: 'این را یک بار زده بود.' }[O.mode] || 'گوش بده…');
		show();
	};
	const drop = () => {
		flow();
		jobs = [];
		him.halt(); him.blind(false); him.rest();
		scene.querySelectorAll('.gm-say').forEach((s) => (s.hidden = true));
		skip = null; card = null; free = null;
		keys.glow(); sheet.none();
		menuEl.hidden = cardEl.hidden = true;
		d.classList.remove('is-menu', 'is-over', 'is-song', 'is-end', 'is-dark');
		delete d.dataset.mode;
		blinks();
	};
	const blinks = () => after(1800 + Math.random() * 3200, () => { him.blink(); blinks(); });
	const lesson = (n) => {
		drop();
		no = n;
		S = n === DAY ? ofDay(today(), dayNo) : LESSONS[n];
		song = []; mistakes = good = asked = streak = 0;
		$('.gm-title').textContent = S.title;
		sheet.reset(S.parts.map((q) => q.mode === 'free' || q.open));
		P = S.parts[0]; O = lay(P, S.keys);
		keys.set(S.keys, O.low);
		him.tempo(S.bpm);
		button('again');
		tell(S.rule);
		phase = 'show';
		if (!S.day) { p.seen = Math.max(p.seen, n + 1); write(SAVE, JSON.stringify(p)); }
		$('.gm-keys').focus({ preventScroll: true });
		him.blind(P.mode === 'blind');
		const my = run;
		// time to read the rule, while he asks for silence
		(P.mode === 'blind' ? him.wait(900) : him.act('ready')).then((ok) => ok !== false && cue(now() + Math.min(2.2, S.rule.length * 0.028), () => my === run && step(0)), () => {});
	};

	/* ---------- the song ---------- */
	/** Plays arranged songs one after another; tells: a line for each. Resolves at the end, or when it is skipped. */
	const concert = (sets) => new Promise((done) => {
		flow();
		phase = 'song';
		d.classList.add('is-song');
		delete d.dataset.mode;
		button('skip');
		him.halt(); him.blind(false); him.rest();
		let t = now() + 0.5;
		sets.forEach(({ list, bars, end, name, cells, set }) => {
			const t0 = t, count = {};
			cue(t0 - 0.1, () => { if (name) tell(name); if (set) keys.set(set); if (cells) sheet.reset(cells); });
			list.forEach((q) => {
				noteAt(t0 + q.t, q.i, q.m, { v: q.v, len: q.i === 'key' || q.i === 'string' ? q.len : 0 });
				if (q.mine) { const n = (count[q.p] = (count[q.p] ?? -1) + 1); cue(t0 + q.t, () => { keys.lit(q.k, 170); if (!cells) sheet.play(q.p, n); }); }
			});
			bars.forEach((b) => {
				cue(t0 + b.t, () => { him.tempo(60 / b.s); him.groove(); });
				cue(t0 + b.t + 4 * b.s, () => him.groove());
			});
			t += end;
		});
		const stop = () => { skip = null; flow(); him.halt(); him.rest(); d.classList.remove('is-song'); sheet.none(); done(); };
		skip = stop;
		cue(t, stop);
	});
	const perform = async () => {
		const mine = [...song], sets = [];
		tell('حالا همه‌اش، با گروه!');
		if (S.last) MEMORY.forEach(([l, q]) => { const L = LESSONS[l], back = unpack(p.songs[l]), part = L.parts[q], notes = back && back[q] && back[q].length ? back[q] : lay(part, L.keys).ask; sets.push({ ...arrange([{ P: part, notes, bpm: 88 }], l % 2 ? 'stroll' : 'arp', true), name: L.title }); });
		sets.push({ ...arrange(mine, S.style, S.last), name: S.last ? S.title : '' });
		if (S.last) sets.forEach((q) => (q.end = q.bars[q.bars.length - 1].end)); // one song, no holes
		if (S.last) sets[sets.length - 1].end += 1.2;
		let was = 0;
		if (!S.day) {
			was = p.stars[no];
			p = saved();
			p.stars[no] = Math.max(was, stars({ mistakes, good, asked }));
			p.songs[no] = pack(mine.map((q) => q.notes));
			write(SAVE, JSON.stringify(p));
		}
		const total = p.stars.reduce((a, b) => a + b, 0);
		if (!S.day) write(BEST, String(total));
		try { Promise.resolve(report && report({ stage: no + 1, score: total })).catch(() => {}); } catch (x) { /* the game does not care */ }
		await concert(sets);
		if (opened !== d || phase !== 'song') return;
		if (S.last) return ending();
		// for a moment he looks into the wings, as if somebody stood there
		him.me({ lx: 1, mouth: 'flat' });
		tell('');
		const at0 = run;
		cue(now() + 1.1, () => { him.act('thanks').then((ok) => ok && at0 === run && result()); });
		skip = result;
	};
	const result = () => {
		flow();
		phase = 'card';
		skip = null;
		him.halt(); him.rest();
		const n = stars({ mistakes, good, asked }), few = mistakes <= 2, time = n - 1 - (few ? 1 : 0) > 0;
		card = { n };
		d.classList.add('is-over');
		d.classList.remove('is-dark', 'is-end');
		$('.gm-stars').hidden = !!S.day;
		$('.gm-stars').innerHTML = [['تمامش کردی', true], ['کم‌اشتباه', few], ['خوش‌ریتم', time]].map(([t, on]) => `<span class="${on ? 'is-on' : ''}">${STAR}<small>${t}</small></span>`).join('');
		$('.gm-stars').setAttribute('aria-label', `${fa(n)} ستاره از ۳`);
		cardEl.querySelector('h3').textContent = S.day ? 'آهنگ امروز تمام شد' : S.last ? 'آهنگ تمام شد. تقریباً.' : 'یک تکهٔ دیگر از آهنگ آماده شد';
		cardEl.querySelector('p').textContent = S.day ? 'برای همین امروز باز هم آهنگ دارد.' : S.last ? 'دو نت آخر را نه تو زدی، نه بیبو.' : n === 3 ? 'بیبو می‌گوید شاگردی مثل تو نداشته. راستش شاگرد دیگری نداشته.' : few ? 'اگر سر وقت‌تر بزنی، سه ستاره می‌شود.' : 'اگر کمتر اشتباه کنی، ستارهٔ بیشتری می‌گیری.';
		const b = $('[data-next]'), to = S.day ? DAY : no + 1;
		b.textContent = S.day ? 'آهنگ بعدی' : to === DAY ? 'آهنگ امروز' : `درس ${fa(to + 1)}`;
		b.dataset.next = to;
		cardEl.hidden = false;
		b.focus({ preventScroll: true });
		[...$('.gm-stars').children].forEach((s, q) => { s.classList.remove('is-in'); if (S.day) return; cue(now() + 0.25 + q * 0.28, () => { s.classList.add('is-in'); if (s.classList.contains('is-on')) snd.play('n_glass', 0.07, { rate: 1.5 + q * 0.38 }); }); });
		if (S.last) him.me({ lx: 1, mouth: 'smile', blush: true }); // he is somewhere else
		else him.act(n > 1 ? 'hop' : 'nod');
	};
	/** The last song has no last notes. They come from far away. */
	const ending = () => {
		flow();
		phase = 'end';
		d.classList.add('is-end');
		button('skip');
		tell('');
		him.halt(); him.rest();
		scene.classList.remove('has-bow');
		const my = run, still = () => { if (my !== run) throw 0; };
		skip = () => { scene.classList.add('has-bow'); result(); };
		(async () => {
			him.me({ l: 'shut', mouth: 'smile' }); him.aim(80);
			await him.wait(1900); still();
			// ni … no
			tone('key', 79, { v: 0.5, far: true }); await him.wait(620); still();
			tone('key', 76, { v: 0.5, far: true }); him.me({ l: 'wide', mouth: 'o' });
			await him.wait(900); still();
			him.look(1, 0); box.classList.add('is-stir');
			await him.wait(900); still();
			const bow = him.bowtie([130, 5]);
			await him.wait(700); still();
			him.me({ l: 'open', mouth: 'o', lx: 1, ly: 1 });
			await him.wait(700); still();
			him.down(true); await him.go(104, 900); still();
			him.host.classList.add('is-hands-off');
			him.me({ l: 'shine', mouth: 'o', blush: true });
			await him.wait(1500); still();
			bow.style.cssText = `left:${him.x + 6}px;bottom:${22}px`; snd.play('click', 0.05);
			him.me({ l: 'shut', mouth: 'smile', blush: true });
			await him.wait(1500); still();
			bow.remove(); scene.classList.add('has-bow'); snd.play('n_wood', 0.06, { rate: 1.6 });
			him.me({ l: 'shine', mouth: 'smile', blush: true });
			await him.wait(1300); still();
			box.classList.remove('is-stir');
			await him.go(HOME, 1000); still();
			him.down(false); him.me({ l: 'open', mouth: 'smile', lx: 1, blush: true });
			d.classList.add('is-dark');
			await him.wait(3200); still();
			result();
		})().catch(() => {});
	};

	/* ---------- the list of lessons ---------- */
	const menu = () => {
		drop();
		phase = 'menu';
		p = saved();
		d.classList.add('is-menu');
		$('.gm-title').textContent = 'استاد بیبو';
		menuEl.hidden = false;
		const done = p.stars.filter(Boolean).length, goal = p.stars.findIndex((n) => !n);
		scene.classList.toggle('has-bow', p.stars[DAY - 1] > 0);
		menuEl.querySelector('p').textContent = !done ? 'عینکش را زده و چوبش را برداشته. فقط یک شاگرد کم دارد.' : done < DAY ? 'هر درس یک تکه از آهنگ است. آهنگ هر درس را می‌توانی دوباره بشنوی.' : 'آهنگ تمام شد، ولی بیبو هنوز به کنار صحنه نگاه می‌کند.';
		$('.gm-list').innerHTML = LESSONS.map((L, n) => {
			const ok = !n || p.stars[n - 1] > 0, st = p.stars[n];
			return `<div class="gm-row${st ? ' is-done' : ''}${n === goal ? ' is-next' : ''}"><button type="button" class="gm-go" data-lesson="${n}"${ok ? '' : ' disabled'} aria-label="درس ${fa(n + 1)}: ${ok ? `${L.title}، ${fa(st)} ستاره` : 'قفل'}"><b>${fa(n + 1)}</b><span>${ok ? L.title : ''}${ok ? `<em>${[1, 2, 3].map((q) => `<i class="${q <= st ? 'is-on' : ''}">${STAR}</i>`).join('')}</em>` : ICON.lock}</span></button>${st ? `<button type="button" class="gm-hear" data-song="${n}" aria-label="آهنگ درس ${fa(n + 1)} را بشنو">${PLAY}</button>` : ''}</div>`;
		}).join('') + (done >= DAY ? `<div class="gm-row is-day is-next"><button type="button" class="gm-go" data-lesson="${DAY}"><b>♪</b><span>آهنگ امروز</span></button></div>` : '');
		const f = $('.gm-row.is-next .gm-go') || $('.gm-go');
		f.focus({ preventScroll: true });
	};
	/** The player's song of a lesson, once more. */
	const hear = async (n, back) => {
		const L = n === DAY ? S : LESSONS[n], mine = n === DAY || (S === L && song.length === L.parts.length) ? song : (unpack(p.songs[n]) || []).map((notes, q) => ({ P: L.parts[q], notes, bpm: L.parts[q].bpm || L.bpm }));
		if (mine.length !== L.parts.length) return;
		drop();
		$('.gm-title').textContent = L.title;
		keys.set(L.keys, false);
		sheet.reset(L.parts.map(() => false));
		mine.forEach((q, c) => sheet.write(c, q.notes, lay(q.P, L.keys).his));
		tell('آهنگ تو، با گروه بیبو');
		const my = run + 1;
		await concert([arrange(mine, L.style, L.last)]);
		if (opened === d && phase === 'song' && run === my + 1) back();
	};

	const close = () => {
		if (opened !== d) return;
		opened = null;
		run++;
		jobs = [];
		loop.stop();
		him.halt();
		snd.end();
		clearTimeout(warm);
		clearTimeout(work.t);
		ro.disconnect();
		ev.off();
		leave();
		if (onClose) onClose();
	};
	const label = () => { const b = $('.gg-mute'); b.setAttribute('aria-pressed', String(!snd.on)); b.setAttribute('aria-label', snd.on ? 'بی‌صدا کردن بازی' : 'روشن کردن صدا'); };
	const start = (n) => { if (n === DAY && phase === 'card' && S && S.day) dayNo++; lesson(n); };
	const repeat = () => { if (phase === 'answer' && !helped) show(); };
	ev.on($('.gm-list'), 'click', (x) => { const b = x.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.song) hear(Number(b.dataset.song), menu); else start(Number(b.dataset.lesson)); });
	ev.on($('[data-next]'), 'click', (x) => start(Number(x.currentTarget.dataset.next)));
	ev.on($('[data-hear]'), 'click', () => hear(no, result));
	ev.on($('[data-leave]'), 'click', menu);
	ev.on(again, 'click', repeat);
	ev.on(skipB, 'click', () => skip && skip());
	ev.on(box, 'pointerdown', () => { if (phase === 'answer' && !him.now) { him.act('poke').then((ok) => ok && phase === 'answer' && him.listen()); } else if ((phase === 'menu' || phase === 'card') && !him.now) him.act(him.draw(GLAD, 'small')); });
	ev.on($('.gm-keys'), 'contextmenu', (x) => x.preventDefault());
	const held = new Map();
	ev.on(d, 'keydown', (x) => {
		if (x.ctrlKey || x.metaKey || x.altKey || x.repeat || phase === 'menu' || phase === 'card') return;
		if (x.code === 'Space') { x.preventDefault(); if (skip) skip(); else repeat(); return; }
		const n = keyOf(x.code);
		if (n < 0 || n >= keys.keys.length) return;
		x.preventDefault();
		const k = keys.keys[n];
		held.set(x.code, k);
		keys.down(k, true);
		press(k);
	});
	ev.on(d, 'keyup', (x) => { if (held.has(x.code)) { keys.down(held.get(x.code), false); held.delete(x.code); } });
	ev.on(d, 'cancel', (x) => { x.preventDefault(); close(); });
	ev.on($('.gg-x'), 'click', close);
	ev.on($('.gg-mute'), 'click', () => { snd.set(!snd.on); write(MUTE, snd.on ? '0' : '1'); label(); });
	let paused = [];
	ev.on(document, 'visibilitychange', () => {
		d.classList.toggle('is-still', document.hidden);
		if (document.hidden) { snd.hush(); loop.stop(); paused = d.getAnimations({ subtree: true }).filter((a) => a.playState === 'running'); paused.forEach((a) => a.pause()); } else { snd.wake(); loop.start(); paused.forEach((a) => a.playState === 'paused' && a.play()); paused = []; }
	});
	const size = () => { const w = box.clientWidth, t = box.clientHeight, u = Math.max(4, Math.floor(Math.min(w / 38, t / 27) * 2) / 2); box.style.setProperty('--u', `${u}px`); box.style.setProperty('--k', u / 4); };
	const ro = new ResizeObserver(size);
	ro.observe(box);
	size();
	d.kmprDebug = { get phase() { return phase; }, get i() { return i; }, get O() { return O; }, get next() { return e && e.next; }, get keys() { return keys.keys; }, get no() { return no; }, get mistakes() { return mistakes; }, get tries() { return tries; }, get helped() { return helped; }, get song() { return song; }, get T() { return T; }, get rate() { return rate; }, set rate(v) { rate = v; }, get streak() { return streak; }, get good() { return good; }, get jobs() { return jobs.length; }, get card() { return card; }, get skip() { return skip; }, him, press, lesson, result, drop, glad: GLAD, upset: UPSET, ending() { S = LESSONS[7]; no = 7; ending(); } };
	d.kmprSound = snd;
	label();
	loop.start();
	menu();
	// voices and strings are made in small pieces while he waits
	let todo = null;
	const work = () => { if (opened !== d) return; if (!todo) { snd.raw((ac, out) => { kit ||= band(ac, out); todo = kit.jobs(); }); if (!todo) return; } const j = todo.shift(); if (j) { j(); work.t = setTimeout(work, 40); } };
	const warm = setTimeout(() => { work(); snd.warm(['bravo', 'moved', 'thanks', 'wrong', 'loud', 'fed', 'forgot', 'found', 'oops', 'cry'].flatMap((q) => PHRASE[q]), ['n_wood', 'flip', 'clap', 'puck', 'click']); }, 300);
	return d;
}
