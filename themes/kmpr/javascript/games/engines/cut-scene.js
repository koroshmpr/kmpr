/**
 * «بدلکار» — a stuntman, 22 directors, 66 scenes. Pull back and let go to leap; he grabs bars by himself, one tap lets go (or jumps
 * from a roof, or curls him up in the air), and he has to land where the crew waits. Some films open with a famous sequence instead (acts/:
 * a small game of its own whose rule is the temper of the director), and end with the leap. The films follow one another without an end
 * screen (api.round() books every film). How exact one has to be depends on the director. The parts are in badal/:
 * help.js (grabbing, the best moment to let go, the way ahead), physics.js (the stunt, one fixed step; the server has the same in inc/games-badal.php), day.js (scene of the day), versus.js and
 * duel.js (duel online and against a robot), pool.js (their scenes, generated), films.js (what is filmed), plan.js (where everything stands, generated), people.js (cast),
 * sets.js and art.js (drawings), talk.js (words and tunes). The slug is still that of the first version of the game.
 */
import { cine, text, clamp } from './cine-kit.js';
import { fa, pick, FONT } from '../lib/util.js';
import { take as stunt, POWER, DT, FEET, points, wished, rate, norm } from './badal/physics.js';
import { helper, ahead, EASY } from './badal/help.js';
import { FILMS } from './badal/films.js';
import { PLAN } from './badal/plan.js';
import { POOL } from './badal/pool.js';
import { START } from './badal/duel.js';
import { ACTS, load, DT as TICK } from './badal/acts/index.js';
import { createDay } from './badal/day.js';
import { createVersus } from './badal/versus.js';
import { ACTORS, DIRECTORS } from './badal/people.js';
import { hero, head, bust, posture, director, camera, grip, reel, water, star, quick, rr, dot, lin, rad, path, line } from './badal/art.js';
import { MOODS, SKY, DEBRIS, paintScene, bar, breakable, awning, birds, wind, fin, weather, crew, raft } from './badal/sets.js';
import { BREAKS, wishText, AGAIN, FALL, GOT, LUCKY, FEAT, TUNES, TUNE_OF, CALL } from './badal/talk.js';

const STOCK = [0, 5, 5, 4, 4, 4]; // takes per scene
const need = (i) => (i < 2 ? 0 : (i - 1) * 3); // stars that open a film
const TINY = 0.0001;

export const { achievements, mount, destroy } = cine('cut-scene', (k) => {
	let resume = null, s = null, L = null, st = {}, cam = { x: 400, y: 300, z: 0.7 }, dom = {}, acc = 0;
	const canvas = () => k.ui.parentNode.querySelector('.cn-canvas');

	/* ---------- what is kept on this device ---------- */
	const best = () => k.store.get('best', {});
	const starsOf = (b, id) => (b[id] || []).reduce((n, q) => n + ((q && q.s) || 0), 0);
	const allStars = (b = best()) => FILMS.reduce((n, f) => n + starsOf(b, f.id), 0);
	const myActor = () => { const w = k.store.get('who', 'stunt'); return ACTORS[w] && ACTORS[w].from <= allStars() ? w : 'stunt'; };

	const film = () => FILMS[s.f], boss = () => DIRECTORS[film().id], level = () => boss().level, words = () => s.words || film().scenes[s.i];
	const lesson = () => s.kind === 'film' && !s.act && !k.store.get('knows', 0); // until his first good landing
	/** Is it in the can? (a leap or a famous sequence) */
	const good = () => (s.act ? !!(s.act.over && s.act.over.ok) : s.sim.s.ok);
	const hud = () => s.kind !== 'film' ? k.api.hud({ level: s.kind === 'day' ? 'امروز' : `${fa(versus.V ? versus.V.round + 1 : 1)} از ۳`, levelLabel: 'صحنه', extra: fa(Math.max(0, s.stock)), extraLabel: 'برداشت مانده' }) : k.api.hud({ level: `${fa(s.i + 1)} از ۳`, levelLabel: 'صحنه', extra: fa(Math.max(0, s.stock)), extraLabel: 'برداشت مانده' });

	/* ---------- the words over the picture ---------- */
	function frame() {
		const el = k.pad(`<div class="bd${s.kind === 'duel' ? ' is-duel' : ''}">${s.kind === 'duel' ? '<div class="bd__vs"></div>' : ''}<div class="bd__say" hidden><canvas width="112" height="112"></canvas><div><small></small><p aria-live="polite"></p></div></div><ul class="bd__todo" hidden></ul><div class="bd__btns"></div></div>`);
		dom = { say: el.querySelector('.bd__say'), face: el.querySelector('canvas'), p: el.querySelector('p'), todo: el.querySelector('.bd__todo'), btns: el.querySelector('.bd__btns') };
		dom.btns.onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) { k.fx('click'); act(b.dataset.go); } };
	}
	const face = (c, p, mood = 'cool', z = 1.36) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(c.width / 74, 0, 0, c.width / 74, c.width / 2, c.height * 0.6); g.scale(z / 1.36, z / 1.36); quick.on = true; head(g, p, { mood, t: 1.2 }); quick.on = false; };
	/** Head and shoulders, for posters and cards. */
	const portrait = (c, p, mood = 'cool', z = 1) => { const g = c.getContext('2d'), u = (c.height / 130) * z; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(u, 0, 0, u, c.width / 2, c.height - 65 * u); quick.on = true; bust(g, p, { mood, t: 1.2 }); quick.on = false; };
	const say = (what, mood = 'shout') => { if (!dom.say) return; dom.say.hidden = !what; if (!what) return; dom.p.textContent = what; dom.p.previousElementSibling.textContent = boss().name; face(dom.face, boss(), mood); s.mood = mood; s.moodT = 1.6; };
	const buttons = (list) => { dom.btns.innerHTML = list.map(([go, label, main]) => `<button type="button" data-go="${go}"${main ? ' class="is-main"' : ''}>${label}</button>`).join(''); };
	function todo() {
		const l = s.sim ? s.sim.log : [], w = s.sc.wish, reels = l.filter((e) => e.what === 'reel').length, done = [s.sim && s.sim.s.ok, wished(l, w), reels >= 3];
		const html = (s.act ? s.act.goals() : [['فرود سالم', done[0]], [wishText(film(), w, fa), done[1]], [`حلقهٔ فیلم ${fa(reels)} از ۳`, done[2]]]).map(([a, ok]) => `<li${ok ? ' class="is-on"' : ''}>${a}</li>`).join('');
		if (dom.html !== html) dom.todo.innerHTML = dom.html = html;
		dom.todo.hidden = false;
	}

	/* ---------- the cinema: now showing, the cast ---------- */
	const isOpen = (i, all = allStars()) => i < FILMS.length && all >= need(i);
	/** The film that is on: the first one that is not finished yet, else the first that still has stars to win. */
	const nextUp = (from = 0) => { const b = best(), all = allStars(b), l = FILMS.map((f, i) => (i + from) % FILMS.length), free = l.filter((i) => isOpen(i, all)), i = free.find((q) => (b[FILMS[q].id] || []).filter((x) => x && x.s).length < 3) ?? free.find((q) => starsOf(b, FILMS[q].id) < 9); return i ?? from % FILMS.length; };
	const sceneOf = (i) => { const b = best()[FILMS[i].id] || [], n = [0, 1, 2].find((j) => !(b[j] && b[j].s)); return n ?? Math.max(0, [0, 1, 2].findIndex((j) => b[j].s < 3)); };
	const rest = () => { s.kind = 'film'; s.words = s.cast = s.then = null; day.leave(); k.pad(''); };
	/** Behind the page the film itself: its set, its light, the stuntman on the edge. */
	function backdrop(i) {
		s.f = i;
		s.who = myActor();
		scene(sceneOf(i), 'show');
		ready();
		s.mode = 'menu';
	}
	const reelOf = (i, b, all, on) => { const f = FILMS[i], m = MOODS[f.mood], open = isOpen(i, all), n = starsOf(b, f.id); return `<button type="button" class="bd__film${open ? '' : ' is-shut'}" data-do="film:${i}" aria-pressed="${i === on}" aria-label="${f.name}${open ? `، ${fa(n)} ستاره از ۹` : `، با ${fa(need(i))} ستاره باز می‌شود`}" style="--a:${m.sky[1]};--b:${m.sky[3]}"><canvas width="132" height="148" data-d="${f.id}"></canvas><span>${open ? (n ? `${fa(n)}<i>★</i>` : 'تازه') : `${fa(need(i))}<i>★</i>`}</span></button>`; };
	function menu(i = nextUp()) {
		if (s && s.hush) hush(false);
		rest();
		backdrop(i);
		warm(FILMS[i], FILMS[nextUp(i + 1)]);
		k.api.hud({ level: 'سینما', levelLabel: 'سالن', extra: null });
		const b = best(), all = allStars(b), f = FILMS[i], d = DIRECTORS[f.id], open = isOpen(i, all), at = sceneOf(i), got = b[f.id] || [], me = ACTORS[myActor()], m = MOODS[f.mood], begun = got.some((q) => q && q.s), whole = got.filter((q) => q && q.s).length === 3;
		const old = k.ui.querySelector('.bd__strip'), x = old ? old.scrollLeft : null;
		const el = k.panel(`<div class="bd__now" style="--a:${m.sky[1]};--b:${m.sky[3]}">
			<header><button type="button" class="bd__lead" data-do="cast"><canvas width="104" height="112"></canvas><span><small>نقش اول</small><b>${me.name}</b></span></button><span class="bd__stars" aria-label="${fa(all)} ستاره از ${fa(FILMS.length * 9)}">${fa(all)}<i>★</i></span></header>
			<section class="bd__bill"><canvas width="300" height="325"></canvas><div><small>فیلمی از ${d.name}</small><h3>${f.name}</h3><p>${f.scenes[at][1][0] === '(' ? f.scenes[at][1] : `«${f.scenes[at][1]}»`}</p></div>
			${open ? `<div class="bd__acts">${f.scenes.map((q, j) => { const n = (got[j] && got[j].s) || 0, can = j === 0 || (got[j - 1] && got[j - 1].s); return `<button type="button" data-do="act:${j}"${can ? '' : ' disabled'}${j === at ? ' class="is-at"' : ''}><b>${q[0]}</b><i aria-label="${fa(n)} ستاره">${'★'.repeat(n)}<u>${'★'.repeat(3 - n)}</u></i></button>`; }).join('')}</div>
			<button type="button" class="cn__go" data-do="act:${at}" data-main>${whole ? 'از نو بگیر' : begun ? `ادامه: ${f.scenes[at][0]}` : 'صدا، دوربین، حرکت!'}</button>` : `<p class="bd__shut">این فیلم با ${fa(need(i))} ستاره اکران می‌شود. ${fa(need(i) - all)} ستارهٔ دیگر!</p><button type="button" class="cn__go" data-do="film:${nextUp()}" data-main>برو سر فیلمِ خودت</button>`}</section>
			<nav class="bd__strip" aria-label="فیلم‌ها">${FILMS.map((_, j) => reelOf(j, b, all, i)).join('')}</nav>
			<div class="bd__tix"><button type="button" data-do="day"><strong>صحنهٔ روز</strong><small>${day.line()}</small></button><button type="button" data-do="duel"><strong>دوئل</strong><small>با دوستت، حریف یا ربات</small></button></div></div>`, (v) => {
			const [a, n] = v.split(':');
			if (a === 'film') { if (+n !== i) menu(+n); } else if (a === 'act') { k.close(); shoot(i, +n); } else if (a === 'day') day.page(); else if (a === 'duel') versus.open(); else casting();
		});
		portrait(el.querySelector('.bd__lead canvas'), me);
		portrait(el.querySelector('.bd__bill canvas'), d, open ? 'shout' : 'cross');
		const strip = el.querySelector('.bd__strip'), here = strip.querySelector('[aria-pressed="true"]');
		strip.querySelectorAll('canvas').forEach((c) => portrait(c, DIRECTORS[c.dataset.d], 'cool', 0.98));
		if (x !== null) strip.scrollLeft = x;
		here.scrollIntoView({ block: 'nearest', inline: 'center', behavior: x === null || k.calm ? 'instant' : 'smooth' });
	}
	/** Who plays the lead: a wall of portraits; the one who is chosen stands in the light. */
	function casting(y = 0) {
		const all = allStars(), me = myActor(), p = ACTORS[me];
		const el = k.panel(`<div class="bd__cast-page"><div class="bd__light"><canvas width="360" height="390"></canvas><div><small>نقش اول</small><h3>${p.name}</h3><p>«${p.line}»</p><button type="button" class="cn__go" data-do="back" data-main>همین خوب است</button></div></div><div class="bd__cast">${Object.entries(ACTORS).map(([id, q]) => { const open = q.from <= all; return `<button type="button" class="bd__star" data-do="who:${id}"${open ? '' : ' disabled'} aria-pressed="${id === me}"><canvas width="156" height="169" data-a="${id}"></canvas><strong>${open ? q.name : '؟'}</strong>${open ? '' : `<small>با ${fa(q.from)} ★</small>`}</button>`; }).join('')}</div></div>`, (v) => {
			if (v === 'back') return menu(s.f);
			k.store.set('who', v.split(':')[1]);
			k.fx('pick');
			casting(el.scrollTop);
		});
		portrait(el.querySelector('.bd__light canvas'), p, 'happy');
		el.querySelectorAll('[data-a]').forEach((c) => portrait(c, ACTORS[c.dataset.a]));
		if (y) { el.firstElementChild.style.animation = 'none'; el.scrollTop = Math.min(y, 1e5); }
	}

	/* ---------- a film ---------- */
	function shoot(f, i) {
		s = { ...s, kind: 'film', words: null, cast: null, f, i, stock: STOCK[DIRECTORS[FILMS[f].id].level] * (3 - i), runs: [], res: false, first: i, tries: 0, who: myActor() };
		k.score = 0;
		k.sound.tune(TUNES[TUNE_OF[FILMS[f].id]]);
		frame();
		warm(FILMS[f], FILMS[f + 1]);
		scene(i);
	}
	function scene(i, how = 'slate') {
		s.i = i;
		build({ ...PLAN[film().id][i], start: START, g: film().g, sway: film().sway }, how);
	}
	/** A scene of the pool (scene of the day, duel). */
	function place(c, how = 'slate') {
		const p = POOL[c], f = FILMS.findIndex((q) => q.id === p.f);
		s.f = f;
		s.i = 0;
		s.words = [s.kind === 'day' ? 'صحنهٔ روز' : `دوئل، صحنهٔ ${fa(versus.V ? versus.V.round + 1 : 1)}`, CALL[p.f][s.kind === 'day' ? 0 : 1], '', '', FILMS[f].scenes[p.d][4]];
		k.sound.tune(TUNES[TUNE_OF[p.f]]);
		build({ ...p, start: START }, how);
	}
	/** The files of the famous sequences come one by one: while a film stands in the menu, its own and that of the next one. */
	let ticket = 0;
	const warm = (...l) => l.forEach((f) => f && f.scenes.forEach((q) => q[5] && load(q[5][0])));
	const tint = (v) => { const c = canvas(); if (c) c.style.filter = v; };
	/** The set of a leap; also for a sequence whose file did not come (no connection). */
	const leapSet = () => { L = paintScene(film(), s.sc, words()[4]); tint(s.m.filter || ''); };
	function build(sc, how) {
		s.sc = sc;
		s.cast = null;
		s.res = false;
		s.m = MOODS[film().mood];
		s.crew = crew(s.sc);
		s.part = (s.kind === 'film' && !s.plain && words()[5]) || null;
		s.act = null;
		const mine = ++ticket;
		if (!s.part) leapSet(); else if (ACTS[s.part[0]]) { fresh(); tint(''); } else {
			L = null;
			tint('');
			Promise.race([load(s.part[0]), new Promise((r) => { setTimeout(r, 5000, false); })]).then((ok) => { if (mine !== ticket || !s.part) return; if (ok) fresh(); else { s.part = null; leapSet(); } });
		}
		s.tries = 0;
		s.path = null;
		s.mood = 'cool';
		if (how === 'show') return;
		ready();
		s.mode = 'slate';
		s.t = s.kind === 'film' && s.i > s.first ? 1.7 : 2.1; // the next scene follows at once
		s.clap = false;
		s.cut = 1; // out of the dark
		Object.assign(cam, view('goal'));
		buttons([]);
		dom.say.hidden = true;
		dom.todo.hidden = true;
		hud();
	}
	/** The stuntman stands on the edge again. */
	function ready() {
		s.sim = stunt(s.sc);
		s.inp = { v: null, keys: [] };
		s.h = helper(s.sim, press);
		s.let = 0;
		s.held = null;
		s.look = null;
		s.auto = 0;
		s.seen = 0;
		s.mode = 'aim';
		s.pull = null;
		s.crashT = 0;
		st = {};
		acc = 0;
		k.parts.clear();
	}
	/* ---------- the famous sequences (acts/) ---------- */
	/** The sequence from its start. A take is { act, n, seed, keys }: the premiere plays it again. */
	function fresh(seed = 1 + Math.floor(Math.random() * 1e6), again = s.tries > 0) {
		const [name, n] = s.part;
		s.inp = { act: name, seed, again, keys: [] };
		s.n = 0;
		acc = 0;
		s.act = ACTS[name]({ who: s.who, n, seed, again, calm: k.calm, touch: k.touch, fx: (id, o) => k.fx(id, o), shake: (v) => k.shake.add(v, 0.28), say: (w, m) => { if (s.mode === 'act') { say(w, m); s.sayT = 1.9; } } });
	}
	/** Before the first take the rule stands under the picture; every later take starts at once. */
	function cue() {
		k.ui.querySelector('.bd').classList.remove('is-after');
		s.auto = 0;
		if (s.tries) return action();
		s.mode = 'cue';
		s.t = 0;
		if (s.act.own) dom.todo.hidden = true; else todo();
		say(words()[1], 'shout');
		buttons([['menu', 'فیلم‌ها'], ['action', 'حرکت!', 1]]);
		k.tip(s.act.how, 99);
		return hud();
	}
	function action() {
		fresh();
		s.mode = 'act';
		s.stock--;
		s.tries++;
		s.sayT = 0;
		dom.say.hidden = true;
		dom.todo.hidden = k.W < 600 || !!s.act.own;
		buttons([]);
		k.tip(s.tries === 3 || s.tries === 6 ? s.act.how : '', 4);
		k.fx('clap');
		hud();
	}
	const press1 = (side) => { if (side) s.act.down(side); else s.act.up(); s.inp.keys.push([s.n, side]); };
	/** A film with a beat of its own brings its music; the tune of the game is silent as long as it runs. */
	const hush = (on) => { if (on === !!s.hush) return; s.hush = on; k.sound.tune(on ? { bpm: 120, drum: '.', bassOn: [], bass: [0], form: [0], lead: [[]] } : TUNES[TUNE_OF[film().id]]); };
	/** Time of a sequence: always the same step; a take that is shown again gets its keys back. */
	function play(dt) {
		hush(!!s.act.beat && s.act.s.part === 'film' && (s.mode === 'act' || s.mode === 'show'));
		if (s.mode === 'slate') { s.t -= dt; if (!s.clap && s.t < 1.25) { s.clap = true; k.fx('clap'); } if (s.t <= 0) cue(); return; }
		s.t += dt;
		if (s.mode === 'after') { if (s.auto && (s.auto -= dt) <= 0) act('next'); return; }
		if (s.mode !== 'act' && s.mode !== 'show') return;
		if (s.sayT && (s.sayT -= dt) <= 0) { s.sayT = 0; dom.say.hidden = true; }
		acc += dt * (s.mode === 'show' ? 1.5 : 1);
		while (acc >= TICK && !s.act.over) {
			acc -= TICK;
			if (s.mode === 'show') while (s.q < s.keys.length && s.keys[s.q][0] <= s.n) { const [, d] = s.keys[s.q++]; if (d) s.act.down(d); else s.act.up(); }
			s.act.step(TICK);
			s.n++;
		}
		if (s.mode === 'act' && k.W >= 600 && !s.act.own) todo();
		if (!s.act.over) { s.t = 0; return; }
		if (s.mode === 'act') verdict(); else if (s.t > 0.9) reelOn();
	}
	function aim() {
		if (s.part) return cue();
		ready();
		s.kb = null;
		k.ui.querySelector('.bd').classList.remove('is-after');
		todo();
		buttons(s.kind === 'day' ? [['day', 'جدول امروز']] : s.kind === 'duel' ? (s.top ? [['enough', 'همین بس است']] : []) : [['menu', 'فیلم‌ها']]);
		say(s.tries ? s.word : words()[1], s.tries ? 'cross' : 'shout');
		if (!k.store.get('knows', 0)) k.tip(k.touch ? 'انگشتت را به عقب بکش و رها کن' : 'با موس به عقب بکش و رها کن (یا کلیدهای جهت و فاصله)', 7);
		if (s.kind === 'film' && s.tries === 3) k.tip('نقطه‌های سفید، راهی است که مربی بدلکارها رفته', 5);
		if (s.kind === 'film' && s.tries >= 3 && !s.path) s.path = coach();
		hud();
	}
	/** The path of a take that works, for one who is stuck. */
	function coach() {
		const sim = stunt(s.sc), { v, keys } = s.sc.solve, out = [];
		sim.launch(...v);
		for (let n = 0, q = 0; n < 2400 && sim.s.mode !== 'done' && sim.s.mode !== 'rag'; n++) {
			while (q < keys.length && keys[q][0] <= n) { sim.hold(keys[q][1]); out.push([sim.s.x, sim.s.y, keys[q][1] ? 1 : 2]); q++; }
			sim.step();
			if (n % 9 === 0) out.push([sim.s.x, sim.s.y, 0]);
		}
		return out;
	}
	function leap(vx, vy) {
		[vx, vy] = [vx, vy].map((q) => Math.floor(q * 1000 + 0.5) / 1000); // as the server reads it
		s.inp.v = [vx, vy];
		if (s.kind === 'day') s.no = day.began();
		s.sim.launch(vx, vy);
		s.mode = 'take';
		s.stock--;
		s.tries++;
		s.pull = null;
		s.kb = null;
		dom.say.hidden = true;
		buttons([]);
		k.tip('');
		k.fx('jump');
		hud();
	}
/** What reaches the stunt, and what the server gets. */
	const press = (on) => { if (s.mode === 'take' && s.sim.s.hold !== on && s.sim.s.mode !== 'done' && s.sim.s.mode !== 'rag') { s.inp.keys.push([s.sim.s.n, on]); s.sim.hold(on); } };
	/** The finger: on a bar a tap lets go, on a roof it jumps, in the air he curls up as long as it stays down. */
	function tap() {
		const q = s.sim.s;
		if (q.mode === 'swing') { if (!s.let) s.let = q.n + EASY.wait[level()]; } else { s.held = k.t; if (!s.h.auto) press(true); }
	}
	function untap() {
		const q = s.sim.s, t = s.held;
		s.held = null;
		if (t === null || s.h.auto) return;
		if (q.mode !== 'swing') return press(false);
		if (k.t - t < 0.35) s.h.auto = 'bar'; else if (!s.let) s.let = q.n + EASY.wait[level()]; // a short press meant «grab»
	}
	/** Before every step of a take: his own hands, and the moment to let go. */
	function drive() {
		const q = s.sim.s;
		if (q.mode === 'swing' && s.let && (q.n >= s.let || q.n % 2 === 0)) {
			const g = q.n >= s.let ? 2 : ahead(s.sim, s.sc.wish).good;
			if (g === 2 || (g && q.n > s.let - EASY.wait[level()] * 0.6)) { s.h.auto = null; s.let = 0; press(false); }
		}
		s.h.act();
	}

	/* ---------- what happens in a take ---------- */
	const pan = (x) => clamp(((x - cam.x) * cam.z) / (k.W / 2), -0.8, 0.8);
	const shout = (e, word, big) => { const px = (big ? 28 : 21) / cam.z, l = k.floats.list, y = e.y - 62, near = l.filter((f) => f.life > 0.35).length; k.float(e.x, y - near * px * 1.15, word, big || e.what === 'reel' ? '#ffe169' : '#fff', px); };
	function event(e, quiet, sim = s.sim) {
		const o = { pan: pan(e.x) }, feat = FEAT[e.what], p = e.i !== undefined ? sim.props[e.i] : null;
		if (feat && !e.limp && !quiet) shout(e, e.what === 'reel' ? '+ حلقه' : feat, ['giant', 'dive', 'centre'].includes(e.what));
		if (e.what === 'grab') { k.fx(['laundry', 'heart', 'ribbon', 'vine'].includes(film().bar) ? 'flutter' : 'metal', { ...o, vol: 0.45 }); k.burst(p.x, p.y, '#ffe169', 8, 120, 4); } else if (e.what === 'let' || e.what === 'edge') k.fx('whoosh');
		else if (e.what === 'flip' || e.what === 'giant') k.fx('whoosh');
		else if (e.what === 'bounce') { k.fx('body', { ...o, rate: 1.4 }); k.burst(e.x, e.y + 30, '#fff8ee', 9, 170, 5); } else if (e.what === 'break') {
			const [, snd, power] = BREAKS[film().break];
			k.fx(snd, o);
			k.shake.add(power, 0.28);
			for (const c of DEBRIS[film().break]) k.parts.burst(p.x + p.w / 2, p.y + p.h / 2, { n: k.calm ? 5 : 12, color: c, speed: 420, size: 9, life: 1.1, gravity: 900 });
			if (film().break === 'tnt') { s.flash = 1; k.parts.burst(p.x + 32, p.y + 20, { n: k.calm ? 10 : 34, color: '#ffb03c', speed: 620, size: 22, life: 0.6 }); }
		} else if (e.what === 'birds') k.fx('flutter', { ...o, rate: 1.2 });
		else if (e.what === 'wind') k.fx('whoosh');
		else if (e.what === 'foot' || e.what === 'roll') { k.fx('step'); k.burst(e.x, e.y + 44, '#efe2d0', 6, 90, 5); } else if (e.what === 'jump') { k.fx('jump'); if (!quiet) k.store.set('jumps', 1); }
		else if (e.what === 'reel') { k.fx('pick', { ...o, rate: 1 + 0.12 * sim.log.filter((q) => q.what === 'reel').length }); k.burst(e.x, e.y, '#ffd23f', 12, 200, 5); } else if (e.what === 'crash') { k.fx('hurt', o); k.shake.add(clamp(e.speed / 75, 3, 11), 0.3); k.burst(e.x, e.y + 20, '#e9dccb', 12, 190, 7); } else if (e.what === 'land') {
			const kind = sim.s.goal.kind, wet = kind === 'hoz' || kind === 'shark';
			k.fx(wet ? 'splash' : 'body', o);
			for (const c of wet ? ['#ffffff', '#8be0ee', '#4fb4d8'] : kind === 'truck' ? ['#ffe08a', '#f0bc4a'] : ['#fff2ea']) k.parts.burst(e.x, sim.s.goal.y, { n: k.calm ? 6 : 16, color: c, speed: 480, size: 7, life: 0.9, gravity: 1100, angle: -Math.PI / 2, spread: 1.7 });
			k.shake.add(5, 0.2);
		}
	}
	function verdict() {
		k.ui.querySelector('.bd').classList.add('is-after');
		const { s: q, log } = s.sim;
		s.mode = 'after';
		s.t = 0;
		todo();
		if (s.kind !== 'film') return marks();
		if (!good()) {
			s.mood = 'cross';
			const why = FALL[s.act ? s.act.over.why : q.why] || FALL.ground;
			s.word = pick(Math.random() < 0.45 ? AGAIN[film().id] : why);
			say(s.word, 'cross');
			if (s.stock <= 0) { buttons([]); resume = [s.f, s.i]; k.end(false, `نگاتیو فیلم تمام شد! ${s.runs.filter(Boolean).length ? `${fa(s.runs.filter(Boolean).length)} صحنه گرفته شد.` : 'هنوز صحنه‌ای نگرفتیم.'} ستاره‌هایت سر جایشان است و «دوباره» از همین صحنه شروع می‌شود.`, { level: s.i + 1 }); } else buttons([['again', 'دوباره', 1]]);
			return;
		}
		const w = !s.act && wished(log, s.sc.wish), reels = !s.act && log.filter((e) => e.what === 'reel').length >= 3, stars = s.act ? s.act.goals().filter((e) => e[1]).length : 1 + (w ? 1 : 0) + (reels ? 1 : 0), all0 = allStars();
		const pts = Math.round((s.act ? s.act.over.p : points(log, true).sum) * (0.8 + level() * 0.2) * (0.75 + stars * 0.25)) + (s.tries === 1 ? 250 : 0);
		const run = { p: pts, s: stars, ...s.inp }, old = s.runs[s.i];
		if (!old || old.p < pts) { k.score += pts - (old ? old.p : 0); s.runs[s.i] = run; }
		const b = best(), was = (b[film().id] ||= [])[s.i];
		b[film().id][s.i] = { s: Math.max(stars, (was && was.s) || 0), p: Math.max(pts, (was && was.p) || 0) };
		k.store.set('best', b);
		if (!s.act) k.store.set('knows', 1);
		s.stars = stars;
		s.pts = pts;
		s.mood = 'glad';
		k.fx(stars === 3 ? 'ovation' : 'applause', { vol: 0.5 + stars * 0.15 });
		say(!s.act && q.lucky ? pick(LUCKY) : pick(GOT[stars - 1]), 'happy');
		if (s.stock <= 0 && s.i < 2) { s.stock = 2; hud(); k.tip('تهیه‌کننده دلش سوخت: دو برداشت دیگر!', 4); }
		buttons([...(s.stock > 0 ? [['again', 'دوباره']] : []), ['next', s.i < 2 ? 'صحنهٔ بعد' : 'پایان فیلم', 1]]);
		s.auto = stars === 3 ? 2.8 : 4.5; // the shooting goes on by itself
		const nx = dom.btns.querySelector('.is-main');
		nx.classList.add('is-timed');
		nx.style.setProperty('--sec', `${s.auto}s`);
		if (!s.act) k.unlock('land');
		if (w) k.unlock('wish');
		if (reels) k.unlock('reels');
		if (s.tries === 1 && stars === 3) k.unlock('one');
		if (starsOf(b, film().id) === 9) k.unlock('nine');
		const all = allStars(b), fresh = Object.values(ACTORS).find((p) => p.from > all0 && p.from <= all);
		if (fresh) { s.fresh = fresh.name; k.tip(`بازیگر تازه: ${fresh.name}!`, 4); }
		if (Object.values(ACTORS).filter((p) => p.from <= all).length >= 10) k.unlock('cast');
	}
	/** After a take of the day or of a duel: only points count. */
	function marks() {
		const r = rate(s.sim, s.sc.wish, level()), t = { v: s.inp.v, keys: s.inp.keys, who: s.who }, more = s.stock > 0 && !(s.kind === 'duel' && versus.time() <= 0);
		s.stars = r.stars;
		s.pts = r.pts;
		s.record = r.pts > s.top;
		s.top = Math.max(s.top, r.pts);
		s.mood = r.ok ? 'glad' : 'cross';
		if (r.ok) { k.fx(r.stars === 3 ? 'ovation' : 'applause', { vol: 0.5 + r.stars * 0.15 }); k.store.set('knows', 1); k.unlock('land'); }
		say(r.ok ? (s.sim.s.lucky ? pick(LUCKY) : pick(GOT[r.stars - 1])) : pick(Math.random() < 0.45 ? AGAIN[film().id] : FALL[s.sim.s.why] || FALL.ground), r.ok ? 'happy' : 'cross');
		if (s.kind === 'day') {
			day.took(s.no, t, r.pts);
			if (r.ok) k.unlock('daily');
			return buttons(more ? [['again', 'یک برداشت دیگر', 1], ['day', 'جدول امروز']] : [['day', 'جدول امروز', 1]]);
		}
		versus.took(t);
		if (more) return buttons([['again', r.stars === 3 ? 'باز هم بپر' : 'دوباره', 1], ...(s.top ? [['enough', 'همین بس است']] : [])]);
		idle(s.stock > 0 ? 'وقت تمام شد!' : '');
		if (s.stock > 0) versus.done();
	}
	/** My part of the scene is over: the picture stays, the other one is still at work. */
	function idle(what) {
		s.mode = 'after';
		s.idle = true;
		buttons([]);
		if (what !== null) say(`${what ? `${what} ` : ''}منتظر ${versus.rival} هستیم…`, 'cool');
	}
	/** Several takes of one scene at the same time: the best of today, or both of a duel. */
	function watch(c, takes, then) {
		if (!k.ui.querySelector('.bd')) frame();
		k.close();
		place(c, 'show');
		ready();
		dom.say.hidden = true;
		dom.todo.hidden = true;
		buttons(s.kind === 'duel' ? [] : [['skip', 'رد کردن']]);
		s.cast = takes.map((r) => ({ sim: stunt(s.sc), st: {}, q: 0, seen: 0, keys: r.keys, v: r.v, who: ACTORS[r.who] ? r.who : 'stunt', name: r.name }));
		s.sim = s.cast[0].sim;
		s.cast.forEach((q) => q.sim.launch(...q.v));
		s.mode = 'show';
		s.t = 0;
		s.then = then;
		Object.assign(cam, view('hero'));
	}
	function act(go) {
		if (go === 'day') return day.page();
		if (go === 'enough') { idle(''); return versus.done(); }
		if (s.kind !== 'film' && go === 'again') return s.stock > 0 && !s.idle ? aim() : undefined;
		if (go === 'action') return s.mode === 'cue' ? action() : undefined;
		if (go === 'skip' && s.then) { const f = s.then; s.then = null; return f(); }
		if (go === 'menu') { k.score = 0; s.runs = []; return menu(s.f); }
		if (go === 'again') { if (s.stock <= 0) return act('next'); return aim(); }
		if (go === 'next') { s.auto = 0; k.ui.querySelector('.bd').classList.remove('is-after'); if (s.i < 2) return scene(s.i + 1); return wrap(); }
		if (go === 'skip') return credits();
	}

	/* ---------- the end of a film, and its premiere (the takes of the player, one after another) ---------- */
	/** The last scene is in the can: the film is booked, then the end titles lead to the next one. */
	function wrap() {
		const won = s.runs.filter(Boolean), stars = won.reduce((n, r) => n + r.s, 0), left = Math.max(0, s.stock);
		k.unlock('film');
		if (level() === 5) k.unlock('hard');
		k.score += left * 40 * level();
		const p = Math.round(k.score), r = k.api.round ? k.api.round({ score: p, meta: { result: 'win', level: s.f + 1 } }) : null;
		s.film = { p, stars, of: won.length * 3, left, record: !!(r && r.isBest && r.before > 0) };
		k.score = 0;
		k.fx('ovation');
		credits(true);
	}
	let clock = 0;
	function credits(go) {
		s.mode = 'credits';
		s.cast = null;
		buttons([]);
		dom.say.hidden = true;
		dom.todo.hidden = true;
		const f = film(), d = boss(), me = ACTORS[s.who] || ACTORS.stunt, r = s.film, n = nextUp(s.f + 1), nf = FILMS[n], more = n !== s.f, m = MOODS[nf.mood], fresh = s.fresh, sec = 7;
		s.fresh = null;
		const el = k.panel(`<div class="bd__end" style="--a:${m.sky[1]};--b:${m.sky[3]}"><div class="bd__duo"><canvas width="240" height="260"></canvas><canvas width="240" height="260"></canvas></div><small>فیلمی از ${d.name}، با بازی ${me.name}</small><h3>${f.name}</h3>
			<p class="bd__score"><b>${fa(r.p)}</b> امتیاز<span>${'★'.repeat(r.stars)}<u>${'★'.repeat(Math.max(0, r.of - r.stars))}</u></span></p>${r.record ? '<p class="bd__rec">پرفروش‌ترین فیلم تو تا امروز!</p>' : ''}${fresh ? `<p class="bd__rec">${fresh} به گروه بازیگرها آمد!</p>` : ''}
			${more ? `<button type="button" class="bd__next${go ? ' is-timed' : ''}" style="--sec:${sec}s" data-do="next" data-main><canvas width="132" height="143"></canvas><span><small>فیلم بعدی</small><b>${nf.name}</b><i>${DIRECTORS[nf.id].name}</i></span></button>` : ''}
			<div class="bd__foot"><button type="button" class="bd__back" data-do="show">تماشای فیلم</button><button type="button" class="bd__back" data-do="menu">همهٔ فیلم‌ها</button></div></div>`, (v) => {
			clearInterval(clock);
			k.close();
			if (v === 'show') return premiere();
			if (v === 'menu') return menu(n);
			shoot(n, sceneOf(n));
		});
		const c = el.querySelectorAll('canvas');
		portrait(c[0], d, 'happy');
		portrait(c[1], me, 'happy');
		if (c[2]) portrait(c[2], DIRECTORS[nf.id], 'shout');
		clearInterval(clock);
		if (!go || !more) return;
		let t = sec;
		clock = setInterval(() => {
			if (s.mode !== 'credits' || !k.open) return clearInterval(clock);
			if (!k.api.running || document.hidden || (t -= 0.2) > 0) return undefined;
			clearInterval(clock);
			k.close();
			return shoot(n, sceneOf(n));
		}, 200);
	}
	function premiere() {
		s.show = s.runs.map((r, i) => r && { ...r, i }).filter(Boolean);
		s.at = -1;
		s.mode = 'title';
		s.t = 2.6;
		dom.say.hidden = true;
		dom.todo.hidden = true;
		buttons([['skip', 'رد کردن']]);
	}
	function reelOn() {
		s.at++;
		if (s.at >= s.show.length) return credits();
		const r = s.show[s.at];
		if (r.act && !ACTS[r.act]) { load(r.act); return reelOn(); }
		s.plain = !r.act; // a take is shown as it was played
		scene(r.i, 'show');
		s.plain = false;
		if (s.act) {
			fresh(r.seed, !!r.again);
			Object.assign(s, { keys: r.keys, q: 0, t: 0, cast: null, mode: 'show' });
			return undefined;
		}
		ready();
		s.cast = [{ sim: s.sim, st, q: 0, seen: 0, keys: r.keys, who: s.who }];
		s.mode = 'show';
		s.t = 0;
		s.sim.launch(...r.v);
		Object.assign(cam, view('hero'));
	}

	/* ---------- camera ---------- */
	const wide = () => clamp(k.W / Math.min(s.sc.w + 90, 1240), 0.5, 1);
	function hold(c) { // never look past the painted world
		const w = k.W / 2 / c.z, low = 300 / c.z, l = -330 + w, r = s.sc.w + 330 - w;
		c.x = l > r ? (l + r) / 2 : clamp(c.x, l, r);
		c.y = Math.min(c.y, s.sc.ground + 118 / Math.max(0.6, c.z) - low);
		return c;
	}
	/** The card of the result stands below: the picture moves up. */
	const lift = (c) => { if (s.res) c.y = Math.max(c.y, Math.min(c.y + (k.W < 600 ? 130 : 90) / c.z, L.set.h - L.up - 300 / c.z)); return c; };
	function view(what) {
		const z = wide(), q = s.sim.s;
		if (what === 'hero' && s.cast && s.cast.length > 1) { // all of them stay in the picture
			const xs = s.cast.map((c) => c.sim.s.x), ys = s.cast.map((c) => c.sim.s.y), l = Math.min(...xs), r = Math.max(...xs), u = Math.min(...ys), d = Math.max(...ys);
			return lift(hold({ z: clamp(Math.min(k.W / (r - l + 320), 600 / (d - u + 300)), 0.34, z * 1.12), x: (l + r) / 2, y: (u + d) / 2 }));
		}
		if (what === 'goal') return hold({ z: z * 1.1, x: s.crew.p.x + s.crew.p.w / 2 - 60, y: s.sc.ground - 200 });
		if (what === 'aim') { const zz = z * (k.W < 600 ? 1 : 0.96); return hold({ z: zz, x: START[0] - 120 + k.W / 2 / zz, y: START[1] - 70 }); }
		if (what === 'land') return hold({ z: z * 1.42, x: q.x, y: q.y - 40 });
		if (s.res) return lift(hold({ z, x: q.x, y: q.y }));
		return hold({ z: z * (s.mode === 'show' ? 1.3 : 1.12), x: q.x + clamp(q.vx * 0.26, -190, 190), y: q.y + clamp(q.vy * 0.14, -70, 120) });
	}
	function follow(dt) {
		const m = s.mode, q = s.sim.s, to = view(m === 'slate' ? (s.t > 0.95 ? 'goal' : 'aim') : m === 'aim' ? 'aim' : q.mode === 'done' && q.ok && !s.res && !(s.cast && s.cast.length > 1) ? 'land' : 'hero'), a = 1 - Math.exp(-dt * (m === 'slate' ? 4.2 : m === 'aim' ? 6 : 5.5));
		for (const n of ['x', 'y', 'z']) cam[n] += (to[n] - cam[n]) * a;
	}

	/* ---------- time ---------- */
	/** Slow motion: while he swings (the player reads the way ahead), near the edge of a roof, and just before the landing. */
	function pace() {
		const q = s.sim.s, lv = level();
		if (q.mode === 'swing') return s.let ? 0.9 : EASY.slow[lv] * (lesson() && !s.tut ? 0.75 : 1);
		if (q.mode === 'run' && q.dir > 0 && q.roof.x + q.roof.w - q.x < 120) return lv < 4 ? 0.45 : 0.6;
		const p = s.crew.p, d = p.y - q.y;
		if (q.mode === 'fly' && q.vy > 0 && d > -30 && d < 110 && q.x > p.x - 20 && q.x < p.x + p.w + 20) return 0.5;
		return 0.92;
	}
	const over = () => s.cast.every((c) => c.sim.s.mode === 'done');
	function roll(dt) {
		acc += dt;
		while (acc >= DT) {
			acc -= DT;
			if (s.mode === 'show') {
				s.cast.forEach((c, i) => {
					if (c.sim.s.mode === 'done') return;
					while (c.q < c.keys.length && c.keys[c.q][0] <= c.sim.s.n) c.sim.hold(c.keys[c.q++][1]);
					c.sim.step();
					while (c.seen < c.sim.log.length) event(c.sim.log[c.seen++], true, c.sim);
				});
				if (over()) { acc = 0; break; }
				continue;
			}
			if (s.mode === 'take') drive();
			s.sim.step();
			const l = s.sim.log;
			while (s.seen < l.length) event(l[s.seen++]);
			if (s.sim.s.mode === 'done') { acc = 0; break; }
		}
	}
	function update(dt) {
		if (!s || s.mode === 'menu') return;
		if (s.moodT > 0) s.moodT -= dt;
		if (s.flash) s.flash = Math.max(0, s.flash - dt * 3);
		if (s.cut) s.cut = Math.max(0, s.cut - dt * 2.4);
		if (s.part && !s.act) return; // its file is on the way, the board stands
		if (s.act && s.mode !== 'title') return play(dt);
		const q = s.sim.s;
		if (s.mode === 'slate') {
			s.t -= dt;
			if (!s.clap && s.t < 1.25) { s.clap = true; k.fx('clap'); }
			if (s.t <= 0) aim();
		} else if (s.mode === 'aim') {
			const h = k.keys, d = (h.has('left') ? 1 : 0) - (h.has('right') ? 1 : 0), u = (h.has('up') ? 1 : 0) - (h.has('down') ? 1 : 0);
			if (d || u) { s.kb ||= { a: 0.75, p: 0.75 }; s.kb.a = clamp(s.kb.a + d * dt * 0.9, -0.3, 1.5); s.kb.p = clamp(s.kb.p + u * dt * 0.6, 0.3, 1); s.pull = null; }
		} else if (s.mode === 'take') {
			if (q.mode === 'swing' && !s.let) {
				s.look = ahead(s.sim, s.sc.wish);
				if (!k.store.get('knows', 0) || !s.tut) k.tip(s.look.good ? (k.touch ? 'حالا! یک ضربه بزن' : 'حالا! کلیک یا فاصله') : 'صبر کن تا راهش سبز شود…', 0.4);
			} else s.look = null;
			if (s.let) s.tut = true;
			if (q.mode === 'run' && !k.store.get('jumps', 0)) k.tip('قبل از لبه ضربه بزن تا بپرد!', 0.4);
			roll(dt * pace());
			todo();
			if (q.mode === 'done') { s.crashT += dt; if (s.crashT > (q.ok ? 0.75 : 0.25)) verdict(); }
		} else if (s.mode === 'after') {
			s.t += dt;
			if (s.auto && (s.auto -= dt) <= 0) act('next');
		}
		else if (s.mode === 'title') { s.t -= dt; if (s.t <= 0) reelOn(); } else if (s.mode === 'show' && s.cast) {
			const low = s.cast.some((c) => c.sim.s.mode !== 'done' && c.sim.s.vy > 0 && s.crew.p.y - c.sim.s.y < 200);
			roll(dt * (low ? 0.34 : 0.72));
			if (over() && (s.t += dt) > 1.3) { if (!s.then) { if (s.kind === 'film') reelOn(); } else { const f = s.then; s.then = null; f(); } }
		}
		if (s.mode !== 'title') follow(dt);
		st.dt = s.mode === 'title' ? 0 : dt;
	}

	/* ---------- picture ---------- */
	/** The way ahead: white = he falls, green = he lands or goes on, gold = with what the director wants. */
	const WAY = ['#ffffff', '#7dffb4', '#ffe169'];
	const dots = (g, w, sec) => {
		const n = Math.min(w.path.length, Math.round(sec / DT / 6)), c = WAY[w.good];
		for (let i = 0; i < n; i++) { const q = 1 - i / Math.max(n, 24), r = (w.good ? 3.6 : 3) + q * 3.6; g.globalAlpha = 0.35 + q * 0.6; dot(g, ...w.path[i], r, r, c); }
		g.globalAlpha = 1;
		if (w.good && n === w.path.length && n) { const [x, y] = w.path[n - 1], r = 17 + Math.sin(k.t * 8) * 2.5; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); }
	};
	const speedOf = () => {
		if (s.pull) { const { x, y } = s.pull, d = Math.hypot(x, y); return d < 26 ? null : [(x / d) * Math.min(d / 150, 1) * POWER, (y / d) * Math.min(d / 150, 1) * POWER]; }
		if (s.kb) return [Math.cos(s.kb.a) * s.kb.p * POWER, -Math.sin(s.kb.a) * s.kb.p * POWER];
		return null;
	};
	function draw(g) {
		const W = k.W, t = k.t;
		if (s && s.mode === 'title') return title(g, W);
		if (s && s.act) {
			quick.on = true;
			g.save();
			g.translate(W / 2, 300);
			g.scale(1.03, 1.03); // the shake never shows the edge
			g.translate(-W / 2, -300);
			k.shake.apply(g);
			if (s.mode === 'menu' && s.act.poster) s.act.poster(g, W, t); else s.act.draw(g, W, t, s.mode !== 'act' && !(s.mode === 'after' && !good()));
			g.restore();
			lens(g, W, t);
			quick.on = false;
			return;
		}
		if (!L) { g.fillStyle = '#241a30'; g.fillRect(0, 0, W, 600); if (s && s.mode === 'slate') lens(g, W, t); return; }
		if (s.mode === 'menu' || s.mode === 'credits') { const z = k.W < 600 ? 1.12 : 1.3; Object.assign(cam, { z, x: START[0] + (k.W < 600 ? 40 : 150) + Math.sin(k.t * 0.16) * 46, y: START[1] - FEET + (k.W < 600 ? 128 : 70) / z + Math.sin(k.t * 0.11) * 12 }); }
		const sim = s.sim, q = sim.s, m = s.m, sc = s.sc, f = film(), z = cam.z;
		quick.on = true;
		g.save();
		k.shake.apply(g);
		const sky = Math.max((W * 1.16) / SKY[0], 690 / SKY[1]), sw = SKY[0] * sky, sh = SKY[1] * sky, px = clamp((cam.x + 100) / (sc.w + 200), 0, 1), py = clamp((sc.ground - cam.y) / 900, 0, 1);
		g.drawImage(L.sky.c, -(sw - W) * px, -(sh - 600) * (1 - py * 0.9), sw, sh);
		g.translate(W / 2, 300);
		g.scale(z, z);
		g.translate(-cam.x, -cam.y);
		// only the part of the set that is seen
		const vx = cam.x - W / 2 / z - 12, vy = cam.y - 300 / z - 12, vw = W / z + 24, vh = 600 / z + 24, r = L.set.c.width / L.set.w;
		const x0 = Math.max(0, vx + L.pad), y0 = Math.max(0, vy + L.up), x1 = Math.min(L.set.w, vx + L.pad + vw), y1 = Math.min(L.set.h, vy + L.up + vh);
		if (x1 > x0 && y1 > y0) g.drawImage(L.set.c, x0 * r, y0 * r, (x1 - x0) * r, (y1 - y0) * r, x0 - L.pad, y0 - L.up, x1 - x0, y1 - y0);
		const cast = s.mode === 'show' && s.cast ? s.cast : null, inside = q.ok && q.mode === 'done', goal = s.crew.p, wetGoal = goal.kind === 'hoz' || goal.kind === 'shark';
		// with several stuntmen: what one of them has broken or swung on last
		const v = s.mode === 'aim' ? speedOf() : null, power = v ? Math.hypot(...v) / POWER : 0, see = EASY.see[level()] + (s.tries > 2 ? 0.3 : 0), way = v ? ahead(sim, sc.wish, v) : s.mode === 'take' ? s.look : null;
		const props = !cast || cast.length < 2 ? sim.props : sim.props.map((_, i) => cast.map((c) => c.sim.props[i]).sort((a, b) => b.hit - a.hit)[0]);
		const on = (p) => (cast ? cast.some((c) => c.sim.s.bar && c.sim.s.bar.i === p.i) : q.bar === p), clock = cast ? Math.max(...cast.map((c) => c.sim.s.t)) : q.t;
		for (const p of props) {
			if (p.type === 'wind') wind(g, p, m, t, sc.ground);
			else if (p.type === 'bar') { const age = clock - p.hit, dip = on(p) ? 1 : age >= 0 && age < 1 ? Math.exp(-age * 5) : 0; bar(g, p, f, m, t, p.x, dip); if (s.mode !== 'show') grip(g, p.x, p.y + dip * 7, t, (way && way.to === p.i) || q.bar === p); } else if (p.type === 'awn') awning(g, p, m, clock);
			else if (p.type === 'break') breakable(g, p, f, t);
			else if (p.type === 'birds') birds(g, p, f, p.off ? clock : t);
			else if (p.type === 'reel' && !p.off) reel(g, p.x, p.y, t);
			else if (p.type === 'goal' && wetGoal) { if (p.kind === 'shark') fin(g, p, t); if (!(cast ? cast.some((c) => c.sim.s.ok) : inside)) water(g, p, t); }
		}
		if (m.ground === 'sea') { raft(g, s.crew.dir, sc.ground, t); raft(g, s.crew.cam, sc.ground, t); }
		if (s.mode !== 'show') {
			camera(g, s.crew.cam, sc.ground, t, clamp(Math.atan2(q.y - sc.ground + 66, s.crew.cam - q.x) * -0.35, -0.4, 0.3));
			director(g, s.crew.dir, sc.ground, t, s.mode === 'after' ? s.mood : s.moodT > 0 ? 'shout' : 'wait', boss());
		}
		if (s.path && s.mode === 'aim') for (const [x, y, w] of s.path) { dot(g, x, y, w ? 8 : 3.4, w ? 8 : 3.4, w === 1 ? '#ffe169' : w === 2 ? '#7fe3c4' : 'rgba(255,255,255,.75)'); }
		if (way) dots(g, way, see);
		if (cast && cast.length > 1) {
			const wetNow = wetGoal && cast.some((c) => c.sim.s.ok);
			cast.forEach((c, i) => (c.top = man(g, c.sim.s, c.st, ACTORS[c.who], t, 0, goal, wetGoal, (i - (cast.length - 1) / 2) * 46)));
			if (wetNow) water(g, goal, t);
			cast.forEach((c, i) => { const px = 17 / z, y = c.top[1] - 84 - (i % 2 ? px * 1.3 : 0); word(g, c.name, c.top[0], y, px, ['#ffe169', '#9be8ff', '#ffb9dc'][i % 3]); });
		} else {
		const mood = q.mode === 'rag' ? 'shout' : q.mode === 'done' ? (q.ok ? 'happy' : 'dizzy') : q.mode === 'fly' ? (q.vy > 380 ? 'shout' : 'fly') : 'cool';
		// after a clean landing he comes up again, on his feet (or out of the water) and waves
		const up = inside && !q.lucky ? clamp((s.sim.s.mode === 'done' ? (st.up = (st.up || 0) + (st.dt || 0)) : 0) * 2.6, 0, 1) : 0, e = up * up * (3 - 2 * up);
		const J = posture(up ? { ...q, a: norm(q.a) * (1 - e), y: q.y + (goal.y - (wetGoal ? 2 : goal.kind === 'truck' ? 40 : 44) + (wetGoal ? Math.sin(t * 3) * 3 : 0) - q.y) * e } : q, st, st.dt || TINY, t, power);
		if (q.mode !== 'fly' && q.mode !== 'swing' && q.y < sc.ground && q.y > START[1] - 60 && s.mode === 'aim') dot(g, q.x, q.y + FEET, 24, 4, 'rgba(40,14,40,.25)');
		g.save();
		if (inside && wetGoal) { g.beginPath(); g.rect(goal.x - 400, goal.y - 900, goal.w + 800, 902); g.clip(); }
		hero(g, J, ACTORS[s.who] || ACTORS.stunt, { dir: q.dir, mood, t, wet: inside && wetGoal ? 1 : 0, hang: q.mode === 'swing' });
		g.restore();
		if (inside && wetGoal) water(g, goal, t);
		}
		if (power) { const a = Math.atan2(v[1], v[0]); g.save(); g.translate(q.x, q.y - 4); g.rotate(a); path(g, [[44, -7], [52 + power * 46, -4], [52 + power * 46, -13], [76 + power * 46, 0], [52 + power * 46, 13], [52 + power * 46, 4], [44, 7]], power > 0.96 ? '#ff7a5a' : '#ffe169'); g.restore(); }
		if (s.mode === 'aim' && !v && !s.tries && !k.store.get('knows', 0)) finger(g, q, t);
		k.parts.draw(g);
		for (const f of k.floats.list) { g.globalAlpha = Math.min(1, f.life * 2.4); word(g, f.text, f.x, f.y, f.size, f.color); }
		g.globalAlpha = 1;
		g.restore();
		weather(g, m, t, W, 600);
		if (s.flash) { g.fillStyle = `rgba(255,236,190,${s.flash * 0.6})`; g.fillRect(0, 0, W, 600); }
		lens(g, W, t);
		quick.on = false;
	}
	/** Light letters with a dark edge: readable on every sky. */
	const word = (g, what, x, y, px, c = '#fff') => { g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.24; g.strokeStyle = 'rgba(52,22,52,.82)'; g.strokeText(what, x, y); g.fillStyle = c; g.fillText(what, x, y); };
	/** A finger shows the pull. */
	function finger(g, q, t) { const a = (t % 2.2) / 2.2, u = clamp(a * 1.7, 0, 1), e = a > 0.72 ? 0 : 1, x = q.x - 26 - u * 84, y = q.y + 24 + u * 62; g.save(); g.globalAlpha = e * 0.95; line(g, [[q.x - 20, q.y + 18], [x, y]], 'rgba(255,255,255,.7)', 5); dot(g, x, y, 17, 17, 'rgba(255,255,255,.35)'); dot(g, x, y, 10, 10, '#fff'); g.restore(); if (u > 0.4 && e) dots(g, ahead(s.sim, s.sc.wish, [420 * u, -430 * u]), 0.9); }
	/** What the film camera adds: dark corners, frame marks, the board, stars of the take. */
	function lens(g, W, t) {
		g.fillStyle = rad(g, W / 2, 300, Math.max(W, 600) * 0.72, [0.62, 'rgba(26,10,30,0)'], [1, 'rgba(26,10,30,.34)']);
		g.fillRect(0, 0, W, 600);
		const live = (s.mode === 'take' || s.mode === 'act' || s.mode === 'show') && s.kind !== 'duel' && !(s.act && s.act.own); // a sequence with a picture of its own has its own frame
		if (live) { g.fillStyle = '#0f0b14'; g.fillRect(0, 0, W, 20); g.fillRect(0, 580, W, 20); }
		if (live && s.mode !== 'show' && Math.floor(t * 2) % 2) dot(g, 24, 46, 8, 8, '#ff4d5e');
		if (s.mode === 'show' && s.kind !== 'duel') { word(g, words()[0], W / 2, 52, 22); }
		if (s.cut && s.mode !== 'menu') { g.fillStyle = `rgba(8,5,12,${s.cut})`; g.fillRect(0, 0, W, 600); }
		if (s.mode === 'slate') board(g, W);
		if (s.mode === 'after' && good()) {
			const y = k.W < 600 ? (s.kind === 'film' ? 250 : 236) : 150;
			for (let i = 0; i < 3; i++) { const q = clamp((s.t - 0.1 - i * 0.22) * 5, 0, 1), b = q < 1 ? q * (1.6 - q * 0.6) : 1, on = i < s.stars, x = W / 2 + (1 - i) * 92; star(g, x, y + (i === 1 ? -14 : 0), 44, 'rgba(30,12,36,.5)'); if (on && q) { star(g, x, y + (i === 1 ? -14 : 0), 42 * b, '#f5a623'); star(g, x, y - 2 + (i === 1 ? -14 : 0), 36 * b, '#ffdf5a'); } }
			word(g, `${fa(s.pts)} امتیاز`, W / 2, y + 70, 32);
			if (s.kind !== 'film' && s.record && s.tries > 1) word(g, 'بهترین برداشتت!', W / 2 + (k.W < 600 ? 34 : 0), y - 80, 19, '#ffe169');
		} else if (s.mode === 'after' && s.kind !== 'film' && s.sim.s.mode === 'done' && s.tries) word(g, `نیمه‌کاره: ${fa(s.pts)} امتیاز`, W / 2, k.W < 600 ? 300 : 210, 24);
	}
	function board(g, W) {
		const x = W / 2, y = 292, a = s.t > 1.25 ? clamp((s.t - 1.25) * 2.6, 0, 1) * 0.42 : 0, out = clamp(s.t * 3, 0, 1), w = Math.min(400, W - 60);
		g.save();
		g.globalAlpha = out;
		g.translate(x, y + (1 - out) * -60);
		rr(g, -w / 2, -72, w, 196, 14, lin(g, 0, -72, 0, 124, '#3a3350', '#211c33'));
		const bars = (yy, d) => { g.save(); rr(g, -w / 2, yy, w, 34, 8, '#211c33'); g.clip(); for (let i = -1; i < 9; i++) path(g, [[-w / 2 + i * 58, yy + 34], [-w / 2 + i * 58 + 28, yy + 34], [-w / 2 + i * 58 + 28 + d, yy], [-w / 2 + i * 58 + d, yy]], '#fff6e4'); g.restore(); };
		bars(-74, -20);
		g.save(); g.translate(w / 2 - 8, -76); g.rotate(a); g.translate(-w / 2 + 8, 76); bars(-110, 20); g.restore();
		text(g, film().name, 0, -10, 26, '#ffdf5a');
		text(g, words()[0], 0, 28, 22, '#fff');
		rr(g, -w / 2 + 22, 54, w - 44, 2, 1, 'rgba(255,255,255,.25)');
		text(g, `کارگردان: ${boss().name}`, 0, 76, 16, '#cfc6e4');
		text(g, s.kind === 'film' ? `صحنهٔ ${fa(s.i + 1)}` : s.kind === 'day' ? 'امروز همه همین صحنه را می‌پرند' : 'دو بدلکار، یک صحنه', 0, 103, 16, '#cfc6e4');
		g.restore();
	}
	function title(g, W) {
		g.fillStyle = '#120d18';
		g.fillRect(0, 0, W, 600);
		const a = clamp((2.6 - s.t) * 2.4, 0, 1) * clamp(s.t * 3, 0, 1);
		g.save();
		g.globalAlpha = a;
		text(g, 'اکران', W / 2, 196, 18, '#ff9a7a');
		text(g, film().name, W / 2, 246, Math.min(42, W / 11), '#ffdf5a');
		text(g, `با بازیِ ${(ACTORS[s.who] || ACTORS.stunt).name}`, W / 2, 306, 22, '#fff');
		text(g, `کارگردان: ${boss().name}`, W / 2, 344, 18, '#cfc6e4');
		g.restore();
	}

	/** One stuntman; after a clean landing he comes up again and waves. */
	function man(g, q, own, who, t, power, goal, wetGoal, side) {
		const dt = st.dt || TINY, inside = q.ok && q.mode === 'done', up = inside && !q.lucky ? clamp((own.up = (own.up || 0) + dt) * 2.6, 0, 1) : 0, e = up * up * (3 - 2 * up);
		const J = posture(up ? { ...q, a: norm(q.a) * (1 - e), x: q.x + side * e, y: q.y + (goal.y - (wetGoal ? 2 : goal.kind === 'truck' ? 40 : 44) - q.y) * e } : q, own, dt, t, power);
		g.save();
		if (inside && wetGoal) { g.beginPath(); g.rect(goal.x - 400, goal.y - 900, goal.w + 800, 902); g.clip(); }
		hero(g, J, who, { dir: q.dir, mood: q.mode === 'rag' ? 'shout' : q.mode === 'done' ? (q.ok ? 'happy' : 'dizzy') : q.mode === 'fly' ? (q.vy > 380 ? 'shout' : 'fly') : 'cool', t, wet: inside && wetGoal ? 1 : 0, hang: q.mode === 'swing' });
		g.restore();
		return [q.x + side * e, q.y + (up ? (goal.y - 44 - q.y) * e : 0)];
	}

	const stage = k.ui.parentNode;
	/* A panel that is drawn anew under a finger swallows the tap: news waits until the finger is up (and its click is through). */
	let downAt = 0, news = null;
	k.L.on(k.ui, 'pointerdown', () => { downAt = performance.now(); });
	const release = () => setTimeout(() => { downAt = 0; const f = news; news = null; f && f(); }, 80);
	['pointerup', 'pointercancel', 'pointerleave'].forEach((e) => k.L.on(k.ui, e, release));
	const pressed = () => downAt && performance.now() - downAt < 3000;
	const sheet = (html, cb, again) => { s.mode = 'menu'; s.kind = 'day'; k.pad(''); const el = k.panel(html, cb); if (again) el.firstElementChild.style.animation = 'none'; return el; };
	const day = createDay(k, {
		menu: () => menu(), face, open: sheet,
		later(f) { if (pressed()) news = f; else f(); },
		go(kind, c, left) { k.close(); s = { ...s, kind, words: null, stock: left, tries: 0, top: 0, idle: false, who: myActor() }; frame(); place(c); },
		watch(c, takes, back) { s.kind = 'day'; frame(); watch(c, takes, back); },
	});
	const versus = createVersus(stage, k, {
		menu: () => menu(), watch, idle,
		begin() { k.close(); day.leave(); s = { ...s, mode: 'wait', kind: 'duel', words: null, cast: null, then: null, who: myActor() }; k.pad(''); },
		place(c, left, top, sec) { s = { ...s, kind: 'duel', stock: left, tries: 0, top, idle: false, then: null, who: myActor() }; frame(); place(c); s.t = sec; },
		card(html) { s.res = true; let el = k.ui.querySelector('.bd__res'); if (!el) { el = document.createElement('div'); el.className = 'bd__res'; k.ui.querySelector('.bd').appendChild(el); } if (el._h !== html && !(el._h && pressed())) { el.innerHTML = el._h = html; const b = el.querySelector('button'); b && !k.touch && b.focus({ preventScroll: true }); } },
		busy: () => s.mode === 'take' || s.idle,
	});
	return {
		get s() { return s; }, get cam() { return cam; }, shoot, scene, place, aim, leap, press, tap, untap, act, menu, casting, wrap, view, watch, day, versus,
		live: () => versus.on, blocked: () => versus.held(), destroy() { clearInterval(clock); versus.destroy(); },
		reset(idle, opts = {}) {
			if (!idle) versus.quit();
			s = { mode: 'menu', kind: 'film', words: null, cast: null, then: null, top: 0, f: 0, i: 0, stock: 0, runs: [], who: myActor(), tries: 0, moodT: 0 };
			scene(0, 'show');
			ready();
			s.mode = 'menu';
			Object.assign(cam, view('aim'));
			if (idle) return;
			const go = resume, duel = opts.join || (opts.mode && opts.mode.type === 'ai');
			resume = null;
			if (duel) { menu(); versus.start(opts); } else if (go) shoot(...go); // «دوباره» goes on where the film ran out
			else if (!allStars() && !k.store.get('knows', 0)) shoot(0, 0); // the first time: straight to the roof
			else menu();
		},
		down(x = k.W, y = 0) {
			if (s.mode === 'cue') return s.t > 0.3 ? action() : undefined;
			if (s.mode === 'act') return press1(s.act.at ? s.act.at(x, y, k.W) : x < k.W / 2 ? -1 : 1);
			if (s.mode === 'slate' && s.t > 0.5) { s.t = 0.5; s.clap = true; } else if (s.mode === 'aim') { s.pull = { x: 0, y: 0 }; s.kb = null; } else if (s.mode === 'take') tap();
			else if (s.mode === 'after' && !s.idle && !good() && s.t > (s.act ? 0.7 : 0.35) && !k.ended && (s.kind === 'film' || s.stock > 0)) act('again');
			else if (s.mode === 'title') s.t = 0;
		},
		move(x, y) { if (s.mode === 'aim' && s.pull && k.ptr) { s.pull = { x: k.ptr.sx - x, y: k.ptr.sy - y }; } },
		up(x, y, p) {
			if (s.mode === 'act') return press1(0);
			if (s.mode === 'take') return untap();
			if (s.mode !== 'aim' || !s.pull) return;
			const v = speedOf();
			s.pull = null;
			if (v && !p.cancel) leap(...v);
		},
		key(c) {
			if (s.mode === 'act' && (c === 'go' || c === 'left' || c === 'right')) return press1(s.act.own ? (s.act.F.duo ? { go: 2, left: -1, right: 1 }[c] : c === 'go' ? 1 : 2) : c === 'left' ? -1 : 1); // in a film of two pictures the arrows make the trick ready
			if (c !== 'go') return;
			if (s.mode === 'cue') return action();
			if (s.mode === 'slate') this.down();
			else if (s.mode === 'aim') { s.kb ||= { a: 0.75, p: 0.75 }; leap(...speedOf()); } else if (s.mode === 'take') tap();
			else if (s.mode === 'after' && s.t > 0.35 && !k.ended && s.kind !== 'film') { if (s.stock > 0) act('again'); else if (s.kind === 'day') act('day'); } else if (s.mode === 'after' && s.t > 0.35 && !k.ended) act(good() ? 'next' : 'again');
			else if (s.mode === 'title' || (s.mode === 'show' && s.kind !== 'duel')) act('skip');
		},
		keyup(c) { if (s.mode === 'act' && ['go', 'left', 'right'].includes(c)) press1(0); else if (c === 'go' && s.mode === 'take') untap(); },
		update, draw,
		save() { return ['menu', 'credits', 'title', 'show'].includes(s.mode) || s.kind !== 'film' ? null : { f: s.f, i: s.i, stock: s.stock, runs: s.runs, who: s.who }; },
		load(d) {
			if (!FILMS[d.f] || !(d.stock > 0)) throw new Error('old snapshot');
			shoot(d.f, d.i);
			Object.assign(s, { stock: d.stock, runs: d.runs || [], who: ACTORS[d.who] ? d.who : 'stunt' });
			hud();
		},
	};
}, { ratio: ['16/10', '3/4'], label: 'صحنهٔ فیلم‌برداری از پهلو؛ بدلکار روی بام ایستاده است', music: TUNES.comic });
