/**
 * The rule of every film of this game: THE AUDIENCE MUST NOT NOTICE. A film is shot before our eyes twice at the same time: what the screen
 * shows (grand) and what really stands on the set (foam, cardboard, a treadmill). The player is the double:
 *   finger down and held  = the double stands before the camera; finger away = the star himself. Close-ups want the star, danger the double.
 *   a tap on a thing of the set = while the star plays, the trick of the next shot is made ready (or a guest is chased out of the picture).
 * Whatever goes wrong stays in the film, and the hall laughs about it at the premiere.
 *
 * Everything drawn is a function of the film time and of what was done until then, so the premiere needs no recording.
 * down(1) hold · down(2 + i) tap the i-th thing that waits · up().
 *
 * A film is a file like swap-boulder.js: FILM(n, dice) → { boss, star, shots, PREP, TAG, DONE, HALL, SCOLD, GOOD, film(), stray(), where(), set(), … }.
 * A shot is [id, who (0 the star, 1 the double), seconds, what the director calls, thing | [things]?, { cue, rate, fakes }?]; a thing is
 * [name, after how many seconds, how long]. Every director has a temper of his own, and that is what a shot may carry:
 *   cue    he cuts when he feels like it: the storyboard does not say when this shot ends, a bell does (and what is not the bell: fakes)
 *   rate   time runs slower or faster in this shot (seconds of film per second), and the storyboard with it
 *   several things in one shot: more than one trick has to be made ready at the same time
 *   blind  the storyboard goes dark: only a lamp blinks twice before the cut
 * A thing may want more than one tap: [name, after, how long, { taps: 3 }] = so many taps one after the other, { aim: 1 } = one tap, but only
 * when the bubble of the spirit level is in the middle.
 * More tempers of a thing: { hold: 1 } = press and let go when the arc is in the green, { snap: 1.6 } = one tap at the moment the closing ring
 * meets the round, { hops: 3 } = it flees to another place at every tap, { no: 1 } = a temptation: who taps it makes a slip; where() may also
 * move a ring all the time. Of a shot: { memo: 1 } = the storyboard is covered, he has seen it before; { mirror: 1 } = the finger works the
 * other way round. Of a whole film:
 *   F.cover = seconds    one take without a cut: who changes while nothing passes before the camera is seen doing it
 *   F.lag = seconds      the two of them drift slowly in and out: the finger has to be early
 *   F.ease = seconds     so much more time for every change (for tempers that are hard by themselves)
 *   F.meter = { k, rise, drop, bad }   something rises all the time (level 0 … 1) and wants taps whenever the finger is free
 *   F.duo = [name, name] two doubles, 1 and 2 in a shot: the right and the left half of the picture
 *   F.toggle             no holding: every touch changes the two
 *   F.pedal = seconds    the double only stays as long as he is tapped again and again
 *   F.map                a film told out of order: the storyboard lies still and its needle jumps; a shot carries { no: its place }
 * And a film may have a beat of its own: F.beat = { sec, play(i, fx, shot) } is called on every half beat of the film; its cuts lie on the beat.
 */
import { TAU, clamp, dice, lin, rad, rr, dot, path, line, head } from '../art.js';
import { ACTORS, DIRECTORS } from '../people.js';
import { FONT, fa } from '../../../lib/util.js';
import { figure, ease } from './kit.js';

const text = (g, s, x, y, px, c, al = 'center') => { g.font = `900 ${px}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c; g.fillText(s, x, y); };
/** One line that always fits; (x, y) = its right end. */
const fit = (g, what, x, y, w, px, c, al = 'right') => { g.font = `900 ${px}px ${FONT}`; const m = g.measureText(what).width; text(g, what, x, y, m > w ? (px * w) / m : px, c, al); };
const INK = '#221528', GOLD = '#ffd23f', PINK = '#ff6b81', SKY = '#8fe3ff', MINT = '#5fe08a';
const HALL = {
	stache: ['این که خودش نیست!', 'سبیل درآورد؟!', 'یک لحظه پیش سبیل نداشت!'], star: ['طفلکی واقعاً ترسید!', 'این بازی نبود، کتک بود!', 'بیمه داشت؟'],
	jump: ['یک‌هو سبیل درآورد!', 'همین الان عوض شد! دیدم!'], swap: ['این یکی چرا آب رفت؟', 'قدش عوض شد!'],
	mic: ['آن چیست بالای سرش؟!', 'میکروفون هم بازی می‌کند؟'], cat: ['گربه از همه بهتر بود!', 'نقش گربه را کی بازی کرده؟'],
	good: ['وای! خودش پرید؟!', 'بدل نداشت که، داشت؟', 'اشکم درآمد!', 'چه شجاع!'],
};
const SCOLD = {
	jump: ['جلوی چشم همه عوض شدی؟!'], swap: ['آن یکی بدل! آن یکی!'],
	stache: ['سبیل؟! قهرمان من سبیل ندارد!', 'این صورت مال فیلم دیگری است!'], star: ['ستاره را فرستادی وسط خطر؟!', 'بیمهٔ ستاره گران است! بدل کجاست؟'], mic: ['میکروفون افتاد توی کادر!'], cat: ['این گربه توی فیلم‌نامه نبود!'],
};
const HEAD = [['هیچ‌کس نفهمید بدل داشت!', MINT], ['فیلم خوبی بود، مخصوصاً سبیلش', GOLD], ['کمدی سال! (قرار نبود کمدی باشد)', PINK]];
const PER = 64; // width of a second on the strip

/** Where everything is: on a phone the screen above the set, on a wide screen side by side. */
const plan = (W) => {
	if (W < 600) return { tall: true, scr: [0, 6, W, 210], strip: [0, 220, W], talk: [6, 268, W - 12, 44], set: [0, 316, W, 284], pad: [W / 2, 566, Math.min(W - 36, 330), 44] };
	const w = Math.min(W * 0.53, 640), h = Math.min(w / 1.8, 330);
	return { tall: false, scr: [W - w - 14, 16, w, h], strip: [W - w - 14, h + 24, w], talk: [W - w - 14, h + 84, w, 600 - h - 98], set: [0, 0, W - w - 24, 600], pad: [(W - w - 24) / 2, 548, Math.min(W - w - 84, 360), 54] };
};
/** The set is drawn in its own units: at least 336 high and 360 wide. */
const unit = ([, , w, h]) => Math.min(h / 336, w / 360);

export const swap = (FILM) => function make({ n = 0, seed = 1, again = false, fx, shake, calm }) {
	const F = FILM(n, dice(seed * 13 + 5)), shots = [], evs = [], GR = (n ? 0.32 : 0.5) + (F.ease || 0), GRC = n ? 0.62 : 0.8, MAX = n ? 2 : 3, teach = !!F.teach && !n && !again, r = dice(seed);
	const HALLS = { ...HALL, ...F.HALL }, SCOLDS = { ...SCOLD, ...F.SCOLD }, HEY = F.HEY || {};
	const SNAP = n ? 0.2 : 0.26, HOLD = n ? 0.2 : 0.27; // how exact a tap in time has to be
	let T = 0;
	for (const [id, who, len, call, ev, x = {}] of F.shots) {
		const rate = x.rate || 1, q = { id, who: +who, len, call, at: T, i: shots.length, rate, cue: !!x.cue, blind: !!x.blind, rest: !!x.rest, memo: !!x.memo, mirror: x.mirror ? 1 : 0, no: x.no || 0, fakes: (x.fakes || []).map(([after, word, snd, k]) => ({ at: T + after * rate, word, snd, k })) };
		shots.push(q);
		// times of a thing are seconds of the player; the film may run slower or faster
		for (const e of !ev ? [] : Array.isArray(ev[0]) ? ev : [ev]) { const prep = F.PREP[e[0]]; const o = e[3] || {}; evs.push({ k: e[0], t0: T + e[1] * rate, dur: (o.snap ? o.snap + SNAP : prep || o.no ? len / rate - e[1] + (o.no ? 0 : 0.25) : e[2]) * rate, prep, shot: q.i, hits: 0, ...o }); }
		T += len;
	}
	const s = { part: 'film', ft: 0, t: 0, on: 0, k: 0, i: 0, since: -9, bad: 0, log: [[0, 0]], goofs: [], clean: 0, hair: 0, wait: '', held: 0, flash: 0, pop: null, say: null, sayT: 0, h: 0, clip: 0, clips: [], people: [], fake: null, bell: 0, lamp: 0, half: -1, f: 0, push: -9, work: null, level: F.meter ? F.meter.from ?? 0.2 : 0, lv: [], jumped: -9, hop: null, early: -9 };
	const M = F.meter; if (M) evs.push({ k: M.k, t0: -1, dur: 1e9, pump: true, shot: 0, hits: 0 });
	let over = null;
	const shotAt = (ft) => { let i = shots.length - 1; while (i && shots[i].at > ft) i--; return shots[i]; };
	const levelAt = (ft) => (M ? s.lv[Math.min(s.lv.length - 1, Math.max(0, Math.floor(ft * 10)))] ?? s.level : 0);
	const whoAt = (ft) => { let on = 0; for (const [at, v] of s.log) { if (at > ft) break; on = v; } return on; };
	/** How far a guest has come at a time of the film: 0 away … 1 in the picture. */
	const near = (e, ft) => { if (e.prep || e.no || e.pump || ft < e.t0) return 0; const q = clamp((Math.min(ft, e.off ?? 1e9) - e.t0) / e.dur, 0, 1); if (e.off != null && ft > e.off) return Math.max(0, q - (ft - e.off) * 3); return ft > shots[e.shot].at + shots[e.shot].len ? 0 : q; };
	/** All things at a time of the film: { p, done (seconds since it was made ready, or −1), bad } */
	const things = (ft) => { const o = {}; for (const k of Object.keys(F.TAG)) o[k] = { p: 0, done: -1, bad: false }; for (const e of evs) { if (o[e.k].e && ft < e.t0) continue; o[e.k] = { e, p: near(e, ft), done: e.off != null && ft >= e.off ? ft - e.off : -1, bad: !!e.bad && ft >= e.t0 + e.dur, hits: e.hits, age: ft - e.t0, wait: ft >= e.t0 && ft < e.t0 + e.dur, work: s.work && s.work.e === e ? clamp((s.t - s.work.t) / e.hold, 0, 1.4) : e.off != null && e.hold ? 1 : 0, tilt: ft >= e.t0 ? tilt(e, ft) : e.aim ? 1 : 0 }; } return o; }; // a thing that comes twice: the one whose time it is
	const live = () => evs.filter((e) => (e.pump ? !s.on && s.level > 0.3 : e.off == null && !e.bad && s.ft > e.t0 && s.ft < e.t0 + e.dur)).sort((a, b) => !!a.pump - !!b.pump);
	/** The bubble of the spirit level: −1 … 1, 0 = straight. */
	const AIM = n ? 3.3 : 2.8, OKAY = n ? 0.36 : 0.46, tilt = (e, ft = s.ft) => (e.aim && !(e.off != null && ft >= e.off) ? Math.cos((ft - e.t0) * AIM) : 0);
	const tell = (what, mood = 'shout', sec = 2.2) => { s.say = [what, mood]; s.sayT = sec; };
	const goof = (kind) => { s.goofs.push({ kind, t: s.ft, i: s.i }); s.flash = 1; s.pop = ['سوتی!', PINK, 1]; shake(9); fx(HEY[kind] === 'mew' ? 'meow' : kind === 'star' || (F.OUCH || []).includes(kind) ? 'hurt' : 'bad'); tell(SCOLDS[kind][s.goofs.length % SCOLDS[kind].length], 'cross', 2.4); };
	/** What the finger has to do in a shot (behind the mirror the opposite). */
	const wish = (q) => (q.mirror ? +!q.who : q.who);
	const judge = (err, rung) => { const q = shots[s.i]; if (q.done) return; q.done = true; s.clean++; if (err < (rung ? (n ? 0.32 : 0.38) : n ? 0.13 : 0.17)) { s.hair++; q.mark = 2; s.pop = ['مو نمی‌زند!', MINT, 1]; fx('good', { rate: 1 + s.hair * 0.04 }); } else { q.mark = 1; s.pop = ['تمیز!', GOLD, 0.8]; fx('pick'); } };
	const seen = (on) => { if (s.on === on) return; s.on = on; s.log.push([s.ft, on]); };
	/** Is something passing before the camera at this time? −1 … 1 its way through the picture, null = nothing. */
	const passing = (ft) => { for (const q of shots) if (q.i && Math.abs(ft - q.at) < F.cover) return (ft - q.at) / F.cover; return null; };
	const turn = (f) => {
		if (s.f === f) return;
		s.f = f; s.since = s.ft;
		const q = shots[s.i];
		seen(q.mirror ? +!f : f); fx('whoosh');
		if (F.cover && s.part === 'film' && !q.goof && !(Math.abs(passing(s.ft) ?? 9) < 0.72)) { q.goof = q.done = true; s.jumped = s.ft; goof('jump'); }
	};
	const premiere = () => {
		s.part = 'hall';
		s.h = 0;
		turn(0); seen(0);
		const l = s.goofs.slice(0, 4).map((q) => ({ a: Math.max(0, q.t - 0.8), len: 2.4, kind: q.kind }));
		for (const id of F.GOOD) if (l.length < 2) { const q = shots.find((e) => e.id === id && !s.goofs.some((z) => z.i === e.i)); if (q) l.push({ a: q.at + 0.4, len: 1.8, kind: 'good' }); }
		l.sort((a, b) => a.a - b.a);
		l.push({ a: T - 2, len: 1.95, kind: 'end' });
		s.clips = l;
		const ids = Object.keys(ACTORS).filter((id) => !['stunt', F.star, 'kianu'].includes(id)); // the leads of other films sit in the hall
		while (s.people.length < 5) s.people.push(ids.splice(Math.floor(r() * ids.length), 1)[0]);
		fx('applause');
	};
	return {
		own: true, s, shots, evs, total: T, beat: !!F.beat,
		/** For players that are no people: would a tap on this thing count now? */
		ripe: (e) => !e.no && (e.pump ? s.level > 0.5 : e.snap ? Math.abs(s.ft - e.t0 - e.snap) < SNAP * 0.5 : !e.aim || Math.abs(tilt(e)) < OKAY * 0.7),
		F, live, wish,
		how: F.how || 'خطر = نگه دار تا بدل برود. نمای نزدیک = ول کن تا ستاره برگردد.',
		goals: () => [[`حداکثر ${fa(MAX)} سوتی در فیلم`, !!over && over.ok], [`${fa(Math.min(s.hair, 4))} از ۴ تعویضِ «مو نمی‌زند»`, s.hair >= 4], ['بدون یک سوتی', s.part === 'hall' && !s.goofs.length]],
		get over() { return over; },
		/** Where the first thing that waits is on a picture W wide (for players that are no people). */
		ring(W, i = 0) { const e = live()[i]; return e ? spot(e, plan(W)) : null; },
		/** What a finger at (x, y) means: 2 + i = the i-th thing that waits (the nearest one), 1 = hold. */
		at(x, y, W) {
			if (s.part !== 'film') return 1;
			const P = plan(W), hold = F.duo && x < P.pad[0] ? -1 : 1, z = unit(P.set), by = (a, b) => Math.hypot(x - a, y - b);
			if (s.g || (s.f && !F.lag)) return hold;
			let best = 0, near = 86;
			live().forEach((e, i) => { const d = by(...spot(e, P)); if (d < near) { near = d; best = 2 + i; } });
			if (best) return best;
			if (evs.some((e) => e.taps && e.off != null && s.ft - e.off < 0.6 && by(...spot(e, P)) < 86)) return 99; // one tap too many is no wish for the double
			if (s.hop && s.ft - s.hop.ft < 0.5 && by(P.set[0] + s.hop.at[0] * z, P.set[1] + s.hop.at[1] * z) < 86) return 99; // nor is a tap on the place it has just left
			return hold;
		},
		down(c) {
			if (s.part === 'hall') { if (s.h > 0.3 && s.clip < s.clips.length) { s.h = 0; s.clip++; } return; }
			if (c === 99) return;
			if (c >= 2) { const e = live()[c - 2]; if (e) {
				if (e.pump) { s.level = Math.max(0, s.level - M.drop); s.pumped = s.t; fx('metal', { rate: 0.8 + s.level * 0.5, vol: 0.5 }); return; }
				if (e.no) { e.off = s.ft; goof(e.k); return; }
				if (e.hold) { s.work = { e, t: s.t }; fx('click'); return; }
				if (e.snap) { const d = s.ft - e.t0 - e.snap; if (s.t - s.early < 0.45) return; if (d < -SNAP) { s.early = s.t; s.pop = ['زود بود!', GOLD, 0.7]; fx('tick'); return; } }
				if (e.hops && ++e.hits < e.hops) { s.hop = { ft: s.ft, at: F.where(e.k, { p: near(e, s.ft), hits: e.hits - 1, age: s.ft - e.t0, t: s.ft }, ...(s.box || [400, 336, 60])) }; s.pop = ['رفت آن‌طرف!', GOLD, 0.6]; fx(F.HOP || 'whoosh'); return; }
				if (e.aim && Math.abs(tilt(e)) > OKAY) { s.pop = [tilt(e) > 0 ? 'کمی چپ‌تر!' : 'کمی راست‌تر!', GOLD, 0.7]; fx('tick'); return; }
				if (e.taps && ++e.hits < e.taps) { s.pop = [fa(e.taps - e.hits) + ' تا مانده!', GOLD, 0.6]; fx('metal', { rate: 1 + e.hits * 0.12, vol: 0.6 }); return; }
				e.off = s.ft; fx(HEY[e.k] === 'mew' ? 'mew' : 'click'); s.pop = [F.DONE[e.k], SKY, 0.8];
			} return; }
			if (F.pedal) { s.push = s.t; s.beatN = (s.beatN || 0) + 1; return turn(1); }
			if (F.lag) { s.g = 1; return; }
			turn(F.toggle ? +!s.f : c === -1 ? 2 : 1);
		},
		up() {
			if (s.part !== 'film') return;
			if (s.work) { const { e, t } = s.work, d = s.t - t - e.hold; s.work = null; if (e.off == null && !e.bad) { if (d < -HOLD) { s.pop = ['کم بود!', GOLD, 0.7]; fx('tick'); } else { e.off = s.ft; fx('good'); s.pop = [F.DONE[e.k], SKY, 0.8]; } } return; }
			if (F.lag) { s.g = 0; return; }
			if (!F.toggle && !F.pedal) turn(0);
		},
		step(dt) {
			s.t += dt;
			s.flash = Math.max(0, s.flash - dt * 2.2);
			if (F.lag) { const a = s.k; s.k += clamp((s.g ? 1 : 0) - s.k, -dt / F.lag / 2, dt / F.lag / 2); if ((a < 0.5) !== (s.k < 0.5)) turn(s.k < 0.5 ? 0 : 1); } // half of the way = the change
			else s.k += clamp((s.on ? 1 : 0) - s.k, -dt * 5.5, dt * 5.5);
			if (F.pedal && s.f && s.t - s.push > F.pedal) turn(0); // it rolls on for a moment: that much later the star may be back
			if (s.work && s.t - s.work.t - s.work.e.hold > HOLD) { s.work = null; s.pop = [F.OVER || 'زیاد شد! دوباره', PINK, 0.8]; fx('bad'); }
			if (s.pop && (s.pop[2] -= dt * 0.9) <= 0) s.pop = null;
			if (s.sayT > 0) s.sayT -= dt;
			s.bell = Math.max(0, s.bell - dt * 1.4);
			s.lamp = Math.max(0, s.lamp - dt * 4.2);
			if (s.fake && (s.fake.t += dt) > 1.3) s.fake = null;
			if (over) return;
			if (s.part === 'hall') {
				s.h += dt;
				if (s.clip < s.clips.length) { const c = s.clips[s.clip]; if (s.h - dt < 0.75 && s.h >= 0.75) fx(c.kind === 'good' ? 'applause' : c.kind === 'end' ? 'ovation' : 'pick'); if (s.h > c.len) { s.h = 0; s.clip++; } } else if (s.h > 1.5) over = { ok: s.goofs.length <= MAX, why: 'goof', p: Math.max(0, 500 + s.clean * 60 + s.hair * 70 + evs.filter((e) => e.off != null).length * 80 + (s.goofs.length ? 0 : 400) - s.goofs.length * 90) };
				return;
			}
			const q = shots[s.i], next = shots[s.i + 1];
			if (!s.i && !q.said) { q.said = true; tell(q.call, 'cool', F.say || 2.6); }
			// the very first time the film waits for the finger: at the first two changes and at the first trick
			s.wait = '';
			if (teach && s.held < 20) {
				const e = evs.find((z) => z.prep);
				if (s.i > 0 && s.i < 4 && s.on !== q.who && q.who !== shots[s.i - 1].who && s.ft - q.at < 0.06) s.wait = q.who ? 'hold' : 'free';
				else if (e && e.off == null && !e.bad && s.ft > e.t0 + e.dur - 0.5) s.wait = 'tap';
				if (s.wait) { s.held += dt; return; }
			}
			s.ft += dt * q.rate;
			if (M) { s.level += M.rise * dt; if (s.level >= 1) { s.level = 0.5; goof(M.bad); } while (s.lv.length <= s.ft * 10) s.lv.push(s.level); }
			if (F.beat) { const i = Math.floor((s.ft * 2) / F.beat.sec + 1e-6); if (i !== s.half) { s.half = i; F.beat.play(i, fx, q); } }
			else if (next && wish(next) !== wish(q) && !q.cue) { const left = (next.at - s.ft) / q.rate; for (const b of [0.9, 0.45]) if (left + dt > b && left <= b) { fx(q.blind ? 'spark' : 'step', { vol: 0.6 }); if (q.blind) s.lamp = 1; } } // two beats before a change; a cut on a bell has none
			for (const f of q.fakes) if (!f.on && s.ft >= f.at) { f.on = true; fx(f.snd); s.fake = { ...f, t: 0 }; }
			for (const e of evs) if (e.off == null && !e.bad && !e.pump) { if (e.no && s.ft >= e.t0 + e.dur) { e.off = 1e9; continue; } if (!e.seen && s.ft > e.t0) { e.seen = true; fx(HEY[e.k] || (e.prep ? 'click' : 'metal')); } if (s.ft >= e.t0 + e.dur) { if (s.work && s.work.e === e) s.work = null; e.bad = true; goof(e.prep || e.k); } }
			if (next && s.ft >= next.at) {
				const err = (next.at - s.since) / q.rate;
				s.i++;
				s.bad = 0;
				if (wish(next) !== wish(q) && s.f === wish(next) && err <= GR) judge(err);
				seen(next.mirror ? +!s.f : s.f); // behind the mirror the same finger means the other one
				if (q.cue) { s.bell = 1; s.fake = null; fx('alarm'); shake(4); tell(next.call, 'shout', 1.9); } else if (s.sayT < 0.9 || F.say) tell(next.call, 'shout', F.say || 1.9);
				fx('clap', { vol: 0.35 });
				return;
			}
			// after a bell there is the time a hand needs; otherwise the change has to be on the cut
			const rung = s.i > 0 && shots[s.i - 1].cue && wish(q) !== wish(shots[s.i - 1]);
			if (s.on !== q.who) { s.bad += dt; if (s.bad > (rung && s.ft - q.at < GRC * q.rate ? GRC : GR + (q.who ? 0 : F.pedal || 0)) && !q.goof) { q.goof = q.done = true; goof(s.on ? (q.who ? 'swap' : 'stache') : 'star'); } } else { if (s.bad > 0 && !q.done && s.i && s.since >= q.at) judge(Math.max(0, (s.since - q.at) / q.rate - (q.who ? 0 : F.pedal || 0)), rung); s.bad = 0; }
			if (s.ft >= T) premiere();
		},
		/** Behind the menu: only the film itself, without the studio, its strip and its labels. */
		poster(g, W, t) {
			const tall = W < 600, h = tall ? Math.max(250, Math.min(330, W * 0.72)) : 530;
			g.fillStyle = '#0b0710'; g.fillRect(-20, -20, W + 40, 640);
			picture(g, tall ? [-8, 0, W + 16, h] : [-20, -20, W * 0.72, h], shots[0].at + (t % shots[0].len) * 0.98, false, t);
			if (!tall) { const x = W * 0.72 - 20, f = g.createLinearGradient(x - 200, 0, x, 0); f.addColorStop(0, 'rgba(11,7,16,0)'); f.addColorStop(1, '#0b0710'); g.fillStyle = f; g.fillRect(x - 200, -20, 202, 640); } // the words of the menu stand on the other side
		},
		draw(g, W, t, quiet) {
			const P = plan(W);
			g.fillStyle = lin(g, 0, 0, 0, 600, '#17111f', '#0d0913'); g.fillRect(-20, -20, W + 40, 640);
			if (s.part === 'hall') return hall(g, W, t, P);
			const q = shots[s.i], next = shots[s.i + 1], left = next ? (next.at - s.ft) / q.rate : 9, ahead = 0.9 + (F.lag || 0), soon = next && wish(next) !== wish(q) && !q.cue && !q.blind && !q.memo && left < ahead ? 1 - left / ahead : 0;
			stage(g, P, t);
			picture(g, P.scr, s.ft, s.on, t, 1);
			strip(g, P);
			bubble(g, ...P.talk, t);
			tag(g, P.scr[0] + P.scr[2] - 10, P.scr[1] + 12, 'روی پرده', GOLD);
			tag(g, P.set[0] + P.set[2] - 10, P.set[1] + (P.tall ? 8 : 14), 'پشت صحنه', SKY);
			if (!quiet) for (const e of live()) { if (e.pump && s.level < 0.45) continue; const [x, y] = spot(e, P), z = 1 + Math.sin(t * 9) * 0.08; g.beginPath(); g.arc(x, y, 44 * z, 0, TAU); g.strokeStyle = e.prep || e.no ? GOLD : e.pump && s.level > 0.75 ? PINK : SKY; g.lineWidth = 5; g.setLineDash([13, 9]); g.lineDashOffset = -t * 40; g.stroke(); g.setLineDash([]); g.font = `900 13px ${FONT}`; const w = g.measureText(F.TAG[e.k]).width + 18; tag(g, clamp(x + w / 2, P.set[0] + w + 6, P.set[0] + P.set[2] - 6), y + (y < P.set[1] + 110 ? 50 : -72), F.TAG[e.k], e.prep || e.no ? GOLD : SKY); if (e.taps) for (let i = 0; i < e.taps; i++) { const X = x + (i - (e.taps - 1) / 2) * 19; dot(g, X, y, 8.5, 8.5, INK); dot(g, X, y, 6, 6, i < e.hits ? MINT : '#fff'); } if (e.aim) level(g, x, y, tilt(e)); if (e.hold) arc(g, x, y, e); if (e.snap) { const d = (e.t0 + e.snap - s.ft) / q.rate, near = Math.abs(d) < SNAP; g.beginPath(); g.arc(x, y, Math.max(20, 40 + d * 62), 0, TAU); g.strokeStyle = near ? MINT : '#fff'; g.lineWidth = near ? 9 : 5; g.stroke(); } }
			if (M && !quiet) gauge(g, P);
			if (s.pop) { const k = s.pop[2], z = 1 + clamp((k - 0.8) * 2, 0, 0.4), x = P.set[0] + P.set[2] / 2, y = P.set[1] + (P.tall ? 34 : 60); g.save(); g.globalAlpha = clamp(k * 3, 0, 1); g.translate(x, y); g.rotate(-0.04); g.scale(z, z); g.font = `900 26px ${FONT}`; const w = g.measureText(s.pop[0]).width + 32; rr(g, -w / 2, -22, w, 44, 14, s.pop[1]); text(g, s.pop[0], 0, 2, 26, INK); g.restore(); }
			if (!quiet) pad(g, P, t, q, soon);
		},
	};

	/* ---------- the pieces of the picture ---------- */
	/** The film in a box, as the audience sees it at a time of the film. */
	function picture(g, [x, y, w, h], ft, on, t, live = 0) {
		const z = h / 262, q = shotAt(ft), th = things(ft);
		g.save();
		rr(g, x, y, w, h, live ? 10 : 2); g.clip();
		g.translate(x, y); g.scale(z, z);
		F.film(g, w / z, 262, { id: q.id, i: q.i, ft, level: levelAt(ft), pass: F.cover ? passing(ft) : null, mirror: q.mirror, u: clamp((ft - q.at) / q.len, 0, 1), sec: ft - q.at, on, need: q.who, t, evs: th, rate: q.rate, fake: live && s.fake ? [s.fake.k, s.fake.t] : null, bell: live ? s.bell : 0, lamp: live ? s.lamp : 0 });
		for (const k of Object.keys(th)) if (th[k].p > 0.55) F.stray(g, w / z, 262, k, (th[k].p - 0.55) / 0.45, t);
		if (F.grade) F.grade(g, w / z, 262, t);
		g.fillStyle = rad(g, w / z / 2, 131, (w / z) * 0.72, 'rgba(0,0,0,0)', [0.6, 'rgba(0,0,0,0)'], 'rgba(0,0,0,.5)'); g.fillRect(0, 0, w / z, 262);
		g.fillStyle = '#08060c'; g.fillRect(0, 0, w / z, 13); g.fillRect(0, 249, w / z, 13);
		g.restore();
		if (!live) return;
		if (s.fake && s.fake.t < 0.9) { g.globalAlpha = 1 - s.fake.t / 0.9; text(g, s.fake.word, x + w * (s.fake.at % 1 > 0.5 ? 0.24 : 0.76), y + h * 0.3 - s.fake.t * 14, 19, '#fff'); g.globalAlpha = 1; }
		if (s.bell) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < 3; i++) { const k = ((1 - s.bell) * 1.2 + i / 3) % 1; g.beginPath(); g.arc(x + w / 2, y + h / 2, 20 + k * w * 0.5, 0, TAU); g.strokeStyle = `rgba(255,232,140,${0.8 * s.bell * (1 - k)})`; g.lineWidth = 6; g.stroke(); } g.restore(); g.globalAlpha = Math.min(1, s.bell * 2); text(g, 'دنگ!', x + w / 2, y + h * 0.26, 40 + s.bell * 14, GOLD); g.globalAlpha = 1; }
		if (q.rate !== 1) tag(g, x + 10 + (q.rate < 1 ? 78 : 74), y + 12, q.rate < 1 ? 'زمان کند' : 'زمان تند', q.rate < 1 ? SKY : PINK);
		if (q.mirror) tag(g, x + 74, y + 12, 'آینه!', '#e9d5ff');
		if (s.flash) rr(g, x, y, w, h, 10, `rgba(255,60,80,${s.flash * 0.4})`);
		g.beginPath(); g.roundRect(x, y, w, h, 10); g.strokeStyle = s.flash ? PINK : '#3a3052'; g.lineWidth = s.flash ? 6 : 3; g.stroke();
	}
	function stage(g, P, t) {
		const [x, y, w, h] = P.set, z = unit(P.set), q = shots[s.i], past = {};
		for (const e of shots) if (e.i < s.i) past[e.id] = true;
		g.save();
		g.beginPath(); g.rect(x, y, w, h); g.clip();
		g.translate(x, y); g.scale(z, z);
		F.set(g, w / z, h / z, { id: q.id, i: q.i, ft: s.ft, level: s.level, pumped: s.t - (s.pumped ?? -9), push: s.beatN || 0, pass: F.cover ? passing(s.ft) : null, mirror: q.mirror, u: clamp((s.ft - q.at) / q.len, 0, 1), sec: s.ft - q.at, k: s.k, on: s.on, need: q.who, t, low: lowOf(P), evs: things(s.ft), past, hit: !!q.goof, rate: q.rate, lamp: s.lamp });
		g.restore();
	}
	/** How much of the set (in its units) lies under the button. */
	function lowOf(P) { return (P.set[1] + P.set[3] - (P.pad[1] - P.pad[3] / 2 - 16)) / unit(P.set); }
	/** The storyboard: what is needed now, and what comes. A strict director does not show what comes. */
	function strip(g, P) {
		if (F.map) return board(g, P);
		const [x0, y, w] = P.strip, px = x0 + w * 0.62;
		g.save();
		rr(g, x0, y, w, 44, 6, '#0a0710'); g.clip();
		g.fillStyle = '#453a5e'; const off = (s.ft * PER) % 16; for (let x = x0 - 16 + off; x < x0 + w + 16; x += 16) { g.beginPath(); g.roundRect(x, y + 3, 9, 5, 1.5); g.roundRect(x, y + 36, 9, 5, 1.5); g.fill(); }
		const now = shots[s.i], open = shots.find((q) => q.i >= s.i && (q.cue || q.blind)); // nobody knows when this one ends, and what comes after it
		for (const q of shots) {
			if (open && q.i > open.i) break;
			const b = px - (q.at - s.ft) * PER, a = q === open ? x0 - 30 : b - q.len * PER;
			if (b < x0 - 4 || a > x0 + w + 4) continue;
			const dark = n && q.at - s.ft > 0.75;
			g.globalAlpha = q.i < s.i ? 0.45 : 1;
			rr(g, a + 2, y + 10, b - a - 4, 24, 5, dark ? '#4a4163' : q.who === 2 ? '#c792ff' : q.who ? PINK : GOLD);
			const cv = F.cover ? F.cover * 0.72 * PER : 0, l = Math.max(a + 6 + cv, x0 + 6), e = Math.min(b - 6 - (q.i ? cv : 0), x0 + w - 6), what = dark ? '؟' : (q.mirror ? (q.who ? 'آینه: ول کن' : 'آینه: نگه دار') : F.duo && q.who ? F.duo[q.who - 1] : q.who ? 'بدل' : 'خودش') + (q === open ? (q.cue ? ' … تا زنگ' : ' … تا لامپ') : q.rate < 1 ? ' · کند' : q.rate > 1 ? ' · تند' : '');
			if (e - l > 38) fit(g, what, (l + e) / 2, y + 23, e - l - 4, 15, INK, 'center');
			g.globalAlpha = 1;
			if (q.goof || q.mark) { dot(g, b, y + 22, 9, 9, q.goof ? '#d8302c' : '#1d8a4c'); if (q.goof) { line(g, [[b - 3.5, y + 18.5], [b + 3.5, y + 25.5]], '#fff', 2.6); line(g, [[b + 3.5, y + 18.5], [b - 3.5, y + 25.5]], '#fff', 2.6); } else line(g, [[b - 4, y + 22], [b - 1, y + 25.5], [b + 4.5, y + 18.5]], '#fff', 2.6); }
		}
		if (F.cover) for (const q of shots) if (q.i && !(open && q.i > open.i)) { const X = px - (q.at - s.ft) * PER, m = F.cover * 0.72 * PER; if (X + m < x0 || X - m > x0 + w) continue; rr(g, X - m, y + 7, m * 2, 30, 6, 'rgba(24,16,36,.9)'); fit(g, 'پشتِ چیزی', X, y + 23, m * 2 - 8, 13, MINT, 'center'); } // here and only here nobody sees him change
		if (F.beat) for (let i = Math.floor((s.ft - (w * 0.4) / PER) / F.beat.sec); i < (s.ft + (w * 0.64) / PER) / F.beat.sec; i++) { const X = px - (i * F.beat.sec - s.ft) * PER; dot(g, X, y + 40, i % 4 ? 2 : 3.4, i % 4 ? 2 : 3.4, '#fff'); }
		if (now.memo) { g.fillStyle = '#120d1c'; g.fillRect(x0, y, w, 44); for (let i = 0; i < 9; i++) rr(g, x0 + 10 + i * (w / 9), y + 15, w / 9 - 14, 14, 4, 'rgba(255,255,255,.05)'); fit(g, F.MEMO || 'از حفظ! همان است که دیدی', x0 + w / 2, y + 23, w - 24, 16, '#ffd98a', 'center'); g.restore(); return; }
		if (now.blind) { // the computer is off: a lamp is all there is
			g.fillStyle = '#120d1c'; g.fillRect(x0, y, w, 44); g.fillStyle = 'rgba(143,227,255,.07)'; for (let i = 0; i < 11; i++) g.fillRect(x0, y + ((i * 4 + s.t * 26) % 44), w, 1.6);
			const X = x0 + 34, Y = y + 20, k = s.lamp; if (k) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, X, Y, 90, `rgba(255,226,120,${k * 0.8})`, 'rgba(255,226,120,0)'); g.fillRect(x0, y, 130, 44); g.restore(); }
			dot(g, X, Y, 12, 12, k > 0.1 ? '#fff3a8' : '#4a4163'); rr(g, X - 6, Y + 9, 12, 9, 2, '#8a8f9e'); fit(g, 'نوار خاموش است! لامپ دو بار بزند، بعد کات', x0 + w - 12, y + 23, w - 80, 15, k > 0.1 ? '#fff3a8' : '#cfc4e0');
		}
		g.restore();
		if (now.blind) return;
		if (F.lag) { const X = px - F.lag * PER, c = '#8ff0c0'; path(g, [[X - 9, y - 5], [X + 9, y - 5], [X, y + 8]], c); line(g, [[X, y + 2], [X, y + 44]], c, 3); tag(g, X - 8, y + 11, 'انگشت', c); } // the wind needs its time: the finger moves here, the film changes there
		path(g, [[px - 9, y - 5], [px + 9, y - 5], [px, y + 8]], '#fff'); line(g, [[px, y + 2], [px, y + 44]], '#fff', 3);
	}
	/** A film told out of order: all shots lie still in the order of the story, the needle jumps from one to the other. */
	function board(g, P) {
		const [x0, y, w] = P.strip, L = [...shots].sort((a, b) => a.no - b.no), sum = L.reduce((m, q) => m + Math.max(q.len, 2.4), 0), now = shots[s.i], next = shots[s.i + 1], left = next ? (next.at - s.ft) / now.rate : 9, at = {};
		rr(g, x0, y, w, 44, 6, '#0a0710');
		let X = x0 + w - 3; // the story is read from the right
		for (const q of L) { const W = ((w - 6) * Math.max(q.len, 2.4)) / sum, me = q === now, goal = q === next && left < 1.1; at[q.no] = [X - W, W]; g.globalAlpha = me || goal ? 1 : q.i < s.i ? 0.25 : 0.5; rr(g, X - W + 1.5, y + 6, W - 3, 32, 5, q.who ? PINK : GOLD); text(g, fa(q.no), X - W / 2, y + 23, 17, INK); g.globalAlpha = 1; if (goal && Math.floor(s.t * 8) % 2) { g.beginPath(); g.roundRect(X - W + 1.5, y + 6, W - 3, 32, 5); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); } if (q.goof || q.mark) dot(g, X - W / 2, y + 41, 4.5, 4.5, q.goof ? '#ff4d5e' : MINT); X -= W; }
		const [a, W] = at[now.no], p = a + W - W * clamp((s.ft - now.at) / now.len, 0, 1);
		path(g, [[p - 8, y - 6], [p + 8, y - 6], [p, y + 7]], '#fff'); line(g, [[p, y], [p, y + 44]], '#fff', 3);
		if (next && left < 1.1) { const [b, V] = at[next.no], q = b + V / 2, m = (p + q) / 2; g.beginPath(); g.moveTo(p, y - 5); g.quadraticCurveTo(m, y - 34, q, y + 2); g.strokeStyle = next.who ? PINK : GOLD; g.lineWidth = 5; g.setLineDash([9, 7]); g.lineDashOffset = -s.t * 50; g.stroke(); g.setLineDash([]); path(g, [[q - 8, y - 6], [q + 8, y - 6], [q, y + 7]], next.who ? PINK : GOLD); }
	}
	/** Press and let go in time: the arc fills, its end is green. */
	function arc(g, x, y, e) { const k = s.work && s.work.e === e ? (s.t - s.work.t) / (e.hold + HOLD) : 0, a = -Math.PI / 2, z = (e.hold - HOLD) / (e.hold + HOLD); for (const [f, to, c] of [[0, 1, 'rgba(24,16,36,.8)'], [z, 1, MINT], [0, k, k > z ? '#fff' : GOLD]]) { g.beginPath(); g.arc(x, y, 33, a + f * TAU, a + to * TAU); g.strokeStyle = c; g.lineWidth = c === GOLD || c === '#fff' ? 8 : 12; g.lineCap = 'butt'; g.stroke(); } }
	/** What rises all the time, at the edge of the set. */
	function gauge(g, P) { const h = P.tall ? 118 : 190, x = P.set[0] + 12, y = P.set[1] + (P.tall ? 40 : 60), k = clamp(s.level, 0, 1), hot = k > 0.75 && Math.floor(s.t * 6) % 2; rr(g, x - 3, y - 3, 22, h + 6, 10, INK); rr(g, x, y + h * (1 - k), 16, h * k, 7, hot ? '#fff' : k > 0.75 ? PINK : SKY); g.fillStyle = PINK; g.fillRect(x, y + h * 0.02, 16, 3); }
	/** The spirit level of somebody who wants everything exactly in the middle. */
	function level(g, x, y, q) { const ok = Math.abs(q) < OKAY; rr(g, x - 40, y - 12, 80, 24, 12, INK); rr(g, x - 36, y - 8, 72, 16, 8, ok ? MINT : '#c8e86a'); for (const d of [-1, 1]) g.fillStyle = INK, g.fillRect(x + d * OKAY * 27 + d * 7 - 1, y - 8, 2, 16); dot(g, x + q * 27, y, 7.5, 6, '#fff'); dot(g, x + q * 27 - 2, y - 2, 2, 1.5, ok ? MINT : '#c8e86a'); }
	function tag(g, x, y, what, c) { g.font = `900 13px ${FONT}`; const w = g.measureText(what).width + 18; rr(g, x - w, y, w, 22, 11, c); text(g, what, x - w / 2, y + 12, 13, INK); }
	function slip(g, x, y, used) { rr(g, x - 12, y - 10, 24, 20, 4, used ? '#d8302c' : '#3a3052'); if (used) { line(g, [[x - 5, y - 5], [x + 5, y + 5]], '#fff', 2.6); line(g, [[x + 5, y - 5], [x - 5, y + 5]], '#fff', 2.6); } }
	/** The director with his megaphone, and what the film has cost so far. */
	function bubble(g, x, y, w, h, t) {
		const D = DIRECTORS[F.boss], [what, mood] = s.say || ['', 'cool'], on = s.sayT > 0;
		rr(g, x, y, w, h, 14, 'rgba(255,255,255,.06)');
		if (h > 100) {
			const z = Math.min(1.2, h / 120);
			g.save(); g.translate(x + w - 56, y + 60); g.scale(z, z); head(g, D, { mood: on ? mood : 'cool', t }); g.restore();
			text(g, D.name, x + w - 112, y + 28, 14, '#e6c98f', 'right');
			if (on) fit(g, what, x + w - 112, y + 62, w - 130, 23, mood === 'cross' ? '#ffb3bd' : '#fff');
			for (let i = 0; i < MAX; i++) slip(g, x + w - 30 - i * 32, y + h - 28, i < s.goofs.length);
			text(g, 'سوتی', x + w - 30 - MAX * 32, y + h - 27, 14, '#cfc4e0', 'right');
			text(g, `${fa(s.hair)} تعویضِ «مو نمی‌زند»`, x + 16, y + h - 27, 14, MINT, 'left');
			return;
		}
		g.save(); g.translate(x + w - 25, y + h / 2 + 3); g.scale(0.5, 0.5); head(g, D, { mood: on ? mood : 'cool', t }); g.restore();
		for (let i = 0; i < MAX; i++) slip(g, x + 20 + i * 28, y + h / 2, i < s.goofs.length);
		if (on) fit(g, what, x + w - 52, y + h / 2 + 1, w - 64 - MAX * 28 - 12, 16, mood === 'cross' ? '#ffb3bd' : '#fff');
	}
	/** The one button there is; the whole picture is its surface. */
	function pad(g, P, t, q, soon) {
		const [x, y, w, h] = P.pad, wrong = s.on !== q.who, F2 = F.duo, hot = s.wait === 'tap' ? 0 : s.wait || wrong ? 0.5 + Math.sin(t * 14) * 0.5 : soon, on = s.f, dy = on ? 5 : 0, star = q.mirror ? !on : on; // star = the button now offers him
		if (F2) { for (const [i, d] of [[2, -1], [1, 1]]) { const m = w / 2 - 5, X = x + d * (w / 4 + 2.5), me = s.on === i, want = q.who === i && !me || (soon && shots[s.i + 1].who === i), c = i === 2 ? ['#c792ff', '#7a4ab4'] : [PINK, '#a8324a']; if (want) { g.globalAlpha = 0.5 + Math.sin(t * 14) * 0.4; g.beginPath(); g.roundRect(X - m / 2 - 5, y - h / 2 - 5, m + 10, h + 16, 20); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; } rr(g, X - m / 2, y - h / 2 + 6, m, h, 14, c[1]); rr(g, X - m / 2, y - h / 2 + (me ? 5 : 0), m, h, 14, me ? GOLD : c[0]); fit(g, me ? 'ول کن: ستاره' : F2[i - 1], X, y + (me ? 6 : 1), m - 12, 18, INK, 'center'); } return; }
		if (hot) { g.save(); g.globalAlpha = hot * 0.8; g.beginPath(); g.roundRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 18, 22); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.restore(); }
		rr(g, x - w / 2, y - h / 2 + 6, w, h, 16, star ? '#a87c10' : '#a8324a'); rr(g, x - w / 2, y - h / 2 + dy, w, h, 16, star ? GOLD : PINK);
		text(g, q.mirror ? (on ? 'ول کن: بدل' : 'نگه دار: خودِ ستاره') : (F.PAD || ['نگه دار: بدل', 'ول کن: خودِ ستاره'])[on ? 1 : 0], x, y + dy + 1, h > 50 ? 22 : 19, INK);
		const what = s.wait === 'hold' ? 'خطر! انگشتت را نگه دار تا بدل برود' : s.wait === 'free' ? 'نمای نزدیک! انگشتت را بردار تا ستاره برگردد' : s.wait === 'tap' ? `تا ستاره بازی می‌کند، صحنهٔ بعد را آماده کن: ${F.TEACH}` : '';
		if (what) { const X = P.scr[0] + P.scr[2] / 2, Y = P.scr[1] + P.scr[3] / 2; g.font = `900 19px ${FONT}`; const m = Math.min(P.scr[2] - 12, g.measureText(what).width + 34); rr(g, X - m / 2, Y - 23, m, 46, 14, 'rgba(18,12,28,.92)'); fit(g, what, X, Y + 1, m - 28, 19, '#fff', 'center'); }
	}
	/** The premiere: the hall sees the film, and whatever was wrong in it. */
	function hall(g, W, t, P) {
		const tall = P.tall, end = s.clip >= s.clips.length, c = s.clips[Math.min(s.clip, s.clips.length - 1)], w = tall ? W - 36 : Math.min(W * 0.5, 540), h = Math.min(w * 0.56, 300), x = (W - w) / 2, y = tall ? 62 : 26, ft = end ? T - 0.06 : Math.min(T - 0.06, c.a + s.h), fun = !end && c.kind !== 'good' && c.kind !== 'end' && s.h > 0.75, joy = !fun && (end || s.h > 0.5);
		g.fillStyle = lin(g, 0, 0, 0, 600, '#1a0f1e', '#4a1a2c'); g.fillRect(-20, -20, W + 40, 640);
		const fold = tall ? 9 : 26; for (const d of [0, 1]) for (let i = 0; i < 4; i++) rr(g, d ? W - i * fold - fold - 2 : i * fold - 4, -10, fold + 6, y + h + 40, 5, ['#8f2438', '#a32c42', '#7a1d30', '#962840'][i]);
		picture(g, [x, y, w, h], ft, whoAt(ft), t);
		g.strokeStyle = '#e8b23c'; g.lineWidth = 5; g.strokeRect(x - 2, y - 2, w + 4, h + 4);
		g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, W / 2, y + h / 2, w * 0.8, 'rgba(255,220,150,.16)', 'rgba(255,220,150,0)'); g.fillRect(0, 0, W, 600); g.restore();
		const seats = tall ? 4 : 5, base = tall ? 540 : 520, z = tall ? 1.02 : 1.2, step = tall ? W / seats : Math.min(W / seats, 170), x0 = W / 2 - (step * (seats - 1)) / 2;
		for (let i = 0; i < seats; i++) { const b = fun ? Math.abs(Math.sin(t * 13 + i * 1.7)) * 9 : joy ? Math.abs(Math.sin(t * 9 + i)) * 7 : 0, up = joy ? 2.55 + Math.sin(t * 16 + i) * 0.16 : fun ? 0.9 + Math.sin(t * 14 + i) * 0.2 : 0.3; figure(g, { ...ACTORS[s.people[i]], prop: null }, x0 + i * step, base - b, z, { turn: 0, lean: fun ? Math.sin(t * 7 + i * 2) * 0.12 : 0, arms: [up, joy ? -up : -0.5], mood: fun || joy ? 'happy' : 'cool', t: t + i }); }
		for (let i = -1; i <= seats; i++) rr(g, x0 + (i - 0.46) * step, base - 46, step * 0.92, 90, 13, lin(g, 0, base - 46, 0, base + 44, '#c23a52', '#7a1d30'));
		g.fillStyle = '#2a0f1a'; g.fillRect(-20, base + 32, W + 40, 200);
		if (!end && s.h > 0.75) { const L = HALLS[c.kind === 'end' ? 'good' : c.kind], a = (s.clip * 2 + seed) % L.length; talk(g, x0 + step * (0.45 + (s.clip % 2)), base - 158 * z, L[a], 1, W); if (L.length > 1 && s.h > 1.25) talk(g, x0 + step * (2.4 + (s.clip % 2) * 0.4), base - 128 * z, L[(a + 1) % L.length], -1, W); }
		if (!end) text(g, 'شب اکران', W / 2, tall ? 34 : 588, tall ? 20 : 15, '#e6c98f');
		if (end) { const H = HEAD[s.goofs.length ? (s.goofs.length <= MAX ? 1 : 2) : 0], k = ease(s.h * 3), m = Math.min(W - 22, 460); g.save(); g.translate(W / 2, tall ? 374 : y + h - 34); g.rotate(-0.025); g.scale(k, k); rr(g, -m / 2, -27, m, 54, 5, '#fbf3df'); rr(g, -m / 2, -27, m, 6, 2, H[1]); fit(g, H[0], 0, 4, m - 26, 22, INK, 'center'); g.restore(); } else if (s.h > 0.2) text(g, 'بزن تا رد شود', W / 2, tall ? 318 : 566, 14, 'rgba(255,255,255,.55)');
	}
	function talk(g, x, y, what, d, W) { g.font = `900 15px ${FONT}`; const w = g.measureText(what).width + 26, X = clamp(x, w / 2 + 6, W - w / 2 - 6); rr(g, X - w / 2, y - 18, w, 36, 13, '#fff'); path(g, [[X - 8, y + 14], [X + 8, y + 14], [X + d * 9, y + 29]], '#fff'); text(g, what, X, y + 1, 15, INK); }
	/** Where a thing is on the whole picture. */
	function spot(e, P) { const [x, y, w, h] = P.set, z = unit(P.set), [a, b] = F.where(e.k, { p: near(e, s.ft), hits: e.hits, age: s.ft - e.t0, t: s.ft }, ...(s.box = [w / z, h / z, lowOf(P)])); return [x + a * z, y + b * z]; }
};
