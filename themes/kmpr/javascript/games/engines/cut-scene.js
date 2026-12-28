/**
 * «بدلکار» — a stuntman, 22 directors, 66 scenes. Pull back and let go to leap; press in the air to grab what is near (or to curl up),
 * let go to fly on, and land where the crew waits. How exact one has to be depends on the director. The parts are in badal/:
 * physics.js (the stunt, one fixed step; the server has the same in inc/games-badal.php), day.js (scene of the day), versus.js and
 * duel.js (duel online and against a robot), pool.js (their scenes, generated), films.js (what is filmed), plan.js (where everything stands, generated), people.js (cast),
 * sets.js and art.js (drawings), talk.js (words and tunes). The slug is still that of the first version of the game.
 */
import { cine, text, clamp } from './cine-kit.js';
import { fa, pick, FONT } from '../lib/util.js';
import { take as stunt, POWER, DT, G, FEET, points, wished, rate, norm } from './badal/physics.js';
import { FILMS } from './badal/films.js';
import { PLAN } from './badal/plan.js';
import { POOL } from './badal/pool.js';
import { START } from './badal/duel.js';
import { createDay } from './badal/day.js';
import { createVersus } from './badal/versus.js';
import { ACTORS, DIRECTORS, head } from './badal/people.js';
import { hero, posture, director, camera, grip, reel, water, star, quick, rr, dot, lin, rad, path, line } from './badal/art.js';
import { MOODS, SKY, DEBRIS, paintScene, bar, breakable, awning, birds, wind, fin, weather, crew, raft } from './badal/sets.js';
import { BREAKS, wishText, AGAIN, FALL, GOT, LUCKY, FEAT, TUNES, TUNE_OF, CALL } from './badal/talk.js';

const REACH = 86, STOCK = [0, 5, 5, 4, 4, 4]; // takes per scene
const SEE = [0, 1.15, 0.95, 0.8, 0.62, 0.5]; // seconds of the path that the dots show
const need = (i) => (i < 2 ? 0 : (i - 1) * 3); // stars that open a film
const TINY = 0.0001;

export const { achievements, mount, destroy } = cine('cut-scene', (k) => {
	let s = null, L = null, st = {}, cam = { x: 400, y: 300, z: 0.7 }, dom = {}, acc = 0;
	const canvas = () => k.ui.parentNode.querySelector('.cn-canvas');

	/* ---------- what is kept on this device ---------- */
	const best = () => k.store.get('best', {});
	const starsOf = (b, id) => (b[id] || []).reduce((n, q) => n + ((q && q.s) || 0), 0);
	const allStars = (b = best()) => FILMS.reduce((n, f) => n + starsOf(b, f.id), 0);
	const myActor = () => { const w = k.store.get('who', 'stunt'); return ACTORS[w] && ACTORS[w].from <= allStars() ? w : 'stunt'; };

	const film = () => FILMS[s.f], boss = () => DIRECTORS[film().id], level = () => boss().level, words = () => s.words || film().scenes[s.i];
	const lesson = () => s.kind === 'film' && !s.f && !s.i;
	const hud = () => s.kind !== 'film' ? k.api.hud({ level: s.kind === 'day' ? 'امروز' : `${fa(versus.V ? versus.V.round + 1 : 1)} از ۳`, levelLabel: 'صحنه', extra: fa(Math.max(0, s.stock)), extraLabel: 'برداشت مانده' }) : k.api.hud({ level: `${fa(s.i + 1)} از ۳`, levelLabel: 'صحنه', extra: fa(Math.max(0, s.stock)), extraLabel: 'برداشت مانده' });

	/* ---------- the words over the picture ---------- */
	function frame() {
		const el = k.pad(`<div class="bd${s.kind === 'duel' ? ' is-duel' : ''}">${s.kind === 'duel' ? '<div class="bd__vs"></div>' : ''}<div class="bd__say" hidden><canvas width="112" height="112"></canvas><p aria-live="polite"></p></div><ul class="bd__todo" hidden></ul><div class="bd__btns"></div></div>`);
		dom = { say: el.querySelector('.bd__say'), face: el.querySelector('canvas'), p: el.querySelector('p'), todo: el.querySelector('.bd__todo'), btns: el.querySelector('.bd__btns') };
		dom.btns.onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) { k.fx('click'); act(b.dataset.go); } };
	}
	const face = (c, p, mood = 'cool', z = 1.36) => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(c.width / 74, 0, 0, c.width / 74, c.width / 2, c.height * 0.6); g.scale(z / 1.36, z / 1.36); quick.on = true; head(g, p, { mood, t: 1.2 }); quick.on = false; };
	const say = (what, mood = 'shout') => { if (!dom.say) return; dom.say.hidden = !what; if (!what) return; dom.p.textContent = what; face(dom.face, boss(), mood); s.mood = mood; s.moodT = 1.6; };
	const buttons = (list) => { dom.btns.innerHTML = list.map(([go, label, main]) => `<button type="button" data-go="${go}"${main ? ' class="is-main"' : ''}>${label}</button>`).join(''); };
	function todo() {
		const l = s.sim ? s.sim.log : [], w = s.sc.wish, reels = l.filter((e) => e.what === 'reel').length, done = [s.sim && s.sim.s.ok, wished(l, w), reels >= 3];
		const html = [['فرود سالم', done[0]], [wishText(film(), w, fa), done[1]], [`حلقهٔ فیلم ${fa(reels)} از ۳`, done[2]]].map(([a, ok]) => `<li${ok ? ' class="is-on"' : ''}>${a}</li>`).join('');
		if (dom.html !== html) dom.todo.innerHTML = dom.html = html;
		dom.todo.hidden = false;
	}

	/* ---------- films and actors ---------- */
	const starRow = (n, of) => `<span class="bd__stars" aria-label="${fa(n)} ستاره از ${fa(of)}">${fa(n)}<i>★</i></span>`;
	function menu(tab = 'films') {
		s.mode = 'menu';
		s.kind = 'film';
		s.words = null;
		s.cast = null;
		day.leave();
		k.pad('');
		const b = best(), all = allStars(b), me = myActor();
		const tabs = `<div class="bd__tabs"><button type="button" data-do="films"${tab === 'films' ? ' data-main aria-pressed="true"' : ' aria-pressed="false"'}>فیلم‌ها</button><button type="button" data-do="cast"${tab === 'cast' ? ' data-main aria-pressed="true"' : ' aria-pressed="false"'}>بازیگرها</button>${starRow(all, FILMS.length * 9)}</div>`;
		const list = tab === 'films'
			? FILMS.map((f, i) => { const d = DIRECTORS[f.id], open = all >= need(i), n = starsOf(b, f.id), m = MOODS[f.mood]; return `<button type="button" class="bd__film" data-do="film:${i}"${open ? '' : ' disabled'} style="--a:${m.sky[1]};--b:${m.sky[3]}"><canvas width="148" height="128" data-d="${f.id}"></canvas><strong>${f.name}</strong><small>${d.name}</small><span>${open ? `<b class="bd__lv" title="سختی">${'●'.repeat(d.level)}<i>${'●'.repeat(5 - d.level)}</i></b>${n ? `<em>${fa(n)} از ۹ ★</em>` : '<em>تازه</em>'}` : `<em>با ${fa(need(i))} ★ باز می‌شود</em>`}</span></button>`; }).join('')
			: Object.entries(ACTORS).map(([id, p]) => { const open = p.from <= all; return `<button type="button" class="bd__star" data-do="who:${id}"${open ? '' : ' disabled'} aria-pressed="${id === me}"><canvas width="120" height="112" data-a="${id}"></canvas><strong>${p.name}</strong>${open ? '' : `<small>${fa(p.from)} ★</small>`}</button>`; }).join('');
		const el = k.panel(`<div class="bd__menu">${tabs}<p class="cn__note">${tab === 'films' ? 'یک فیلم انتخاب کن. هر کارگردان اخلاق خودش را دارد!' : ACTORS[me].line}</p>${tab === 'films' ? `<div class="bd__duo"><button type="button" data-do="day"><canvas width="120" height="112" data-d="${POOL[day.scene()].f}"></canvas><span><strong>صحنهٔ روز</strong><small>${day.line()}</small></span></button><button type="button" data-do="duel"><canvas width="120" height="112" data-a="${me}"></canvas><span><strong>دوئل</strong><small>با دوستت، یک حریف یا ربات</small></span></button></div>` : ''}<div class="bd__${tab}">${list}</div></div>`, (v) => {
			const [a, id] = v.split(':');
			if (a === 'who') { k.store.set('who', id); const y = el.scrollTop; menu('cast'); el.scrollTop = y; k.fx('pick'); } else if (a === 'film') card(+id); else if (a === 'day') day.page(); else if (a === 'duel') versus.open(); else menu(a);
		});
		el.querySelectorAll('canvas').forEach((c) => { const p = c.dataset.d ? DIRECTORS[c.dataset.d] : ACTORS[c.dataset.a]; face(c, p, 'cool', c.dataset.d && !c.closest('.bd__duo') ? 1 : 1.05); });
	}
	function card(i) {
		const f = FILMS[i], d = DIRECTORS[f.id], b = best()[f.id] || [], upto = Math.min(2, b.filter((q) => q && q.s).length), m = MOODS[f.mood];
		const el = k.panel(`<div class="bd__card" style="--a:${m.sky[1]};--b:${m.sky[3]}"><canvas width="240" height="208"></canvas><small>فیلمی از ${d.name} · ${f.kind}</small><h3>${f.name}</h3><p class="cn__note">«${f.scenes[0][1]}»</p><div class="bd__scenes">${f.scenes.map((q, j) => `<button type="button" data-do="${j}"${j > upto ? ' disabled' : ''}${j === upto ? ' data-main' : ''}><b>${q[0]}</b><i>${'★'.repeat((b[j] && b[j].s) || 0)}<u>${'★'.repeat(3 - ((b[j] && b[j].s) || 0))}</u></i></button>`).join('')}</div><button type="button" class="cn__go" data-do="${upto && upto < 3 && !(b[2] && b[2].s) ? upto : 0}">فیلم‌برداری!</button><button type="button" class="bd__back" data-do="back">فیلم‌های دیگر</button></div>`, (v) => {
			if (v === 'back') return menu();
			k.close();
			shoot(i, +v);
		});
		face(el.querySelector('canvas'), d, 'shout', 1.05);
	}

	/* ---------- a film ---------- */
	function shoot(f, i) {
		s = { ...s, kind: 'film', words: null, cast: null, f, i, stock: STOCK[DIRECTORS[FILMS[f].id].level] * (3 - i), runs: [], first: i, tries: 0, who: myActor() };
		k.sound.tune(TUNES[TUNE_OF[FILMS[f].id]]);
		frame();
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
	function build(sc, how) {
		s.sc = sc;
		s.cast = null;
		s.res = false;
		s.m = MOODS[film().mood];
		s.crew = crew(s.sc);
		L = paintScene(film(), s.sc, words()[4]);
		const c = canvas();
		if (c) c.style.filter = s.m.filter || '';
		s.tries = 0;
		s.path = null;
		s.mood = 'cool';
		if (how === 'show') return;
		ready();
		s.mode = 'slate';
		s.t = 2.1;
		s.clap = false;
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
		s.seen = 0;
		s.mode = 'aim';
		s.pull = null;
		s.crashT = 0;
		st = {};
		acc = 0;
		k.parts.clear();
	}
	function aim() {
		ready();
		s.kb = null;
		k.ui.querySelector('.bd').classList.remove('is-after');
		todo();
		buttons(s.kind === 'day' ? [['day', 'جدول امروز']] : s.kind === 'duel' ? (s.top ? [['enough', 'همین بس است']] : []) : [['menu', 'فیلم‌ها']]);
		say(s.tries ? s.word : words()[1], s.tries ? 'cross' : 'shout');
		if ((lesson() || s.kind !== 'film') && !k.store.get('knows', 0)) k.tip(k.touch ? 'انگشتت را به عقب بکش و رها کن' : 'با موس به عقب بکش و رها کن (یا کلیدهای جهت و فاصله)', 7);
		if (s.kind === 'film' && s.tries === 4) k.tip('نقطه‌های سفید، راهی است که مربی بدلکارها رفته', 5);
		if (s.kind === 'film' && s.tries >= 4 && !s.path) s.path = coach();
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
	const press = (on) => { if (s.mode === 'take' && s.sim.s.mode !== 'done' && s.sim.s.mode !== 'rag') { s.inp.keys.push([s.sim.s.n, on]); s.sim.hold(on); } };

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
		else if (e.what === 'foot' || e.what === 'roll') { k.fx('step'); k.burst(e.x, e.y + 44, '#efe2d0', 6, 90, 5); } else if (e.what === 'jump') k.fx('jump');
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
		if (!q.ok) {
			s.mood = 'cross';
			const why = FALL[q.why] || FALL.ground;
			s.word = q.why === 'hard' && !k.store.get('roll', 0) ? (k.store.set('roll', 1), FALL.hard[0]) : pick(Math.random() < 0.45 ? AGAIN[film().id] : why);
			say(s.word, 'cross');
			if (s.stock <= 0) { buttons([]); k.end(false, `نگاتیو فیلم تمام شد! ${s.runs.filter(Boolean).length ? `${fa(s.runs.filter(Boolean).length)} صحنه گرفته شد.` : 'هنوز صحنه‌ای نگرفتیم.'} ستاره‌هایت سر جایشان است؛ از همان صحنه ادامه بده.`, { level: s.i + 1 }); } else buttons([['again', 'دوباره', 1]]);
			return;
		}
		const w = wished(log, s.sc.wish), reels = log.filter((e) => e.what === 'reel').length >= 3, stars = 1 + (w ? 1 : 0) + (reels ? 1 : 0), all0 = allStars();
		const pts = Math.round(points(log, true).sum * (0.8 + level() * 0.2) * (0.75 + stars * 0.25)) + (s.tries === 1 ? 250 : 0);
		const run = { p: pts, s: stars, v: s.inp.v, keys: s.inp.keys }, old = s.runs[s.i];
		if (!old || old.p < pts) { k.score += pts - (old ? old.p : 0); s.runs[s.i] = run; }
		const b = best(), was = (b[film().id] ||= [])[s.i];
		b[film().id][s.i] = { s: Math.max(stars, (was && was.s) || 0), p: Math.max(pts, (was && was.p) || 0) };
		k.store.set('best', b);
		k.store.set('knows', 1);
		s.stars = stars;
		s.pts = pts;
		s.mood = 'glad';
		k.fx(stars === 3 ? 'ovation' : 'applause', { vol: 0.5 + stars * 0.15 });
		say(q.lucky ? pick(LUCKY) : pick(GOT[stars - 1]), 'happy');
		if (s.stock <= 0 && s.i < 2) { s.stock = 2; hud(); k.tip('تهیه‌کننده دلش سوخت: دو برداشت دیگر!', 4); }
		buttons([...(s.stock > 0 ? [['again', 'دوباره']] : []), ['next', s.i < 2 ? 'صحنهٔ بعد' : 'اکران فیلم', 1]]);
		k.unlock('land');
		if (w) k.unlock('wish');
		if (reels) k.unlock('reels');
		if (s.tries === 1 && stars === 3) k.unlock('one');
		if (starsOf(b, film().id) === 9) k.unlock('nine');
		const all = allStars(b), fresh = Object.values(ACTORS).find((p) => p.from > all0 && p.from <= all);
		if (fresh) k.tip(`بازیگر تازه: ${fresh.name}!`, 4);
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
		if (go === 'skip' && s.then) { const f = s.then; s.then = null; return f(); }
		if (go === 'menu') { k.score = 0; s.runs = []; return menu(); }
		if (go === 'again') { if (s.stock <= 0) return act('next'); return aim(); }
		if (go === 'next') { if (s.i < 2) return scene(s.i + 1); return premiere(); }
		if (go === 'skip') return finish();
	}

	/* ---------- the premiere: the takes of the player, one after another ---------- */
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
		if (s.at >= s.show.length) return finish();
		const r = s.show[s.at];
		scene(r.i, 'show');
		ready();
		s.cast = [{ sim: s.sim, st, q: 0, seen: 0, keys: r.keys, who: s.who }];
		s.mode = 'show';
		s.t = 0;
		s.sim.launch(...r.v);
		Object.assign(cam, view('hero'));
	}
	function finish() {
		const won = s.show || [], stars = won.reduce((n, r) => n + r.s, 0);
		if (won.length === 3 || starsOf(best(), film().id) >= 3) { k.unlock('film'); if (level() === 5) k.unlock('hard'); }
		k.score += Math.max(0, s.stock) * 40 * level();
		buttons([]);
		k.fx('ovation');
		k.end(true, `«${film().name}» اکران شد! ${fa(stars)} ستاره از ${fa(won.length * 3)}، و ${fa(Math.max(0, s.stock))} برداشت هم صرفه‌جویی کردی.`, { level: s.f + 1 });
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
	const near = () => { const q = s.sim.s; if (q.mode !== 'fly') return null; for (const p of s.sim.props) if (p.type === 'bar' && !(p === q.lastBar && q.t - q.barT < 0.45)) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < REACH) return p; } return null; };
	/** Slow motion: where a beginner has to press, and just before the landing. */
	function pace() {
		const q = s.sim.s, easy = level() <= 2;
		if (q.mode === 'fly' && !q.hold && easy && s.near) return lesson() && !s.tut ? 0.16 : 0.42;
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
		const q = s.sim.s;
		if (s.mode === 'slate') {
			s.t -= dt;
			if (!s.clap && s.t < 1.25) { s.clap = true; k.fx('clap'); }
			if (s.t <= 0) aim();
		} else if (s.mode === 'aim') {
			const h = k.keys, d = (h.has('left') ? 1 : 0) - (h.has('right') ? 1 : 0), u = (h.has('up') ? 1 : 0) - (h.has('down') ? 1 : 0);
			if (d || u) { s.kb ||= { a: 0.75, p: 0.75 }; s.kb.a = clamp(s.kb.a + d * dt * 0.9, -0.3, 1.5); s.kb.p = clamp(s.kb.p + u * dt * 0.6, 0.3, 1); s.pull = null; }
		} else if (s.mode === 'take') {
			s.near = near();
			if (s.near && !s.tut && lesson()) k.tip(k.touch ? 'حالا انگشتت را نگه دار!' : 'حالا نگه دار! (موس یا فاصله)', 1);
			if (q.mode === 'swing' && !s.tut && lesson()) { k.tip('وقتی به جلو تاب خوردی، رها کن!', 1.6); if (q.swung) s.tut = q.a < -0.4; }
			roll(dt * pace());
			todo();
			if (q.mode === 'done') { s.crashT += dt; if (s.crashT > (q.ok ? 0.75 : 0.25)) verdict(); }
		} else if (s.mode === 'after') s.t += dt;
		else if (s.mode === 'title') { s.t -= dt; if (s.t <= 0) reelOn(); } else if (s.mode === 'show' && s.cast) {
			const low = s.cast.some((c) => c.sim.s.mode !== 'done' && c.sim.s.vy > 0 && s.crew.p.y - c.sim.s.y < 200);
			roll(dt * (low ? 0.34 : 0.72));
			if (over() && (s.t += dt) > 1.3) { if (!s.then) { if (s.kind === 'film') reelOn(); } else { const f = s.then; s.then = null; f(); } }
		}
		if (s.mode !== 'title') follow(dt);
		st.dt = s.mode === 'title' ? 0 : dt;
	}

	/* ---------- picture ---------- */
	const dots = (g, x, y, vx, vy, sec, t0) => {
		const GY = G * (s.sc.g || 1);
		for (let n = 1, m = sec / DT; n < m; n++) {
			vy = Math.min(vy + GY * DT, 1250);
			if (s.sc.sway) vx += s.sc.sway[0] * Math.sin(((t0 + n * DT) / s.sc.sway[1]) * Math.PI * 2) * DT;
			x += vx * DT;
			y += vy * DT;
			if (n % 8 === 0) { const q = 1 - n / m; dot(g, x, y, 3 + q * 4, 3 + q * 4, `rgba(255,255,255,${0.25 + q * 0.7})`); }
		}
	};
	const speedOf = () => {
		if (s.pull) { const { x, y } = s.pull, d = Math.hypot(x, y); return d < 26 ? null : [(x / d) * Math.min(d / 150, 1) * POWER, (y / d) * Math.min(d / 150, 1) * POWER]; }
		if (s.kb) return [Math.cos(s.kb.a) * s.kb.p * POWER, -Math.sin(s.kb.a) * s.kb.p * POWER];
		return null;
	};
	function draw(g) {
		const W = k.W, t = k.t;
		if (!L) { g.fillStyle = '#241a30'; g.fillRect(0, 0, W, 600); return; }
		if (s.mode === 'title') return title(g, W);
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
		const props = !cast || cast.length < 2 ? sim.props : sim.props.map((_, i) => cast.map((c) => c.sim.props[i]).sort((a, b) => b.hit - a.hit)[0]);
		const on = (p) => (cast ? cast.some((c) => c.sim.s.bar && c.sim.s.bar.i === p.i) : q.bar === p), clock = cast ? Math.max(...cast.map((c) => c.sim.s.t)) : q.t;
		for (const p of props) {
			if (p.type === 'wind') wind(g, p, m, t, sc.ground);
			else if (p.type === 'bar') { const age = clock - p.hit, dip = on(p) ? 1 : age >= 0 && age < 1 ? Math.exp(-age * 5) : 0; bar(g, p, f, m, t, p.x, dip); if (s.mode !== 'show') grip(g, p.x, p.y + dip * 7, t, s.near === p || q.bar === p); } else if (p.type === 'awn') awning(g, p, m, clock);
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
		const v = s.mode === 'aim' ? speedOf() : null, power = v ? Math.hypot(...v) / POWER : 0;
		if (v) dots(g, q.x, q.y, v[0], v[1], SEE[level()] + (s.tries > 2 ? 0.2 : 0), 0);
		else if (s.mode === 'take' && q.mode === 'swing' && level() <= 3) dots(g, q.x, q.y, q.vx * 1.06, q.vy * 1.06, level() < 3 ? 0.55 : 0.32, q.t);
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
		if (s.mode === 'aim' && !v && !s.tries && (lesson() || (s.kind !== 'film' && !k.store.get('knows', 0)))) finger(g, q, t);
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
	function finger(g, q, t) { const a = (t % 2.2) / 2.2, u = clamp(a * 1.7, 0, 1), e = a > 0.72 ? 0 : 1, x = q.x - 26 - u * 84, y = q.y + 24 + u * 62; g.save(); g.globalAlpha = e * 0.95; line(g, [[q.x - 20, q.y + 18], [x, y]], 'rgba(255,255,255,.7)', 5); dot(g, x, y, 17, 17, 'rgba(255,255,255,.35)'); dot(g, x, y, 10, 10, '#fff'); g.restore(); if (u > 0.4 && e) dots(g, q.x, q.y, 420 * u, -430 * u, 0.7, 0); }
	/** What the film camera adds: dark corners, frame marks, the board, stars of the take. */
	function lens(g, W, t) {
		g.fillStyle = rad(g, W / 2, 300, Math.max(W, 600) * 0.72, [0.62, 'rgba(26,10,30,0)'], [1, 'rgba(26,10,30,.34)']);
		g.fillRect(0, 0, W, 600);
		const live = (s.mode === 'take' || s.mode === 'show') && s.kind !== 'duel';
		if (live) { g.fillStyle = '#0f0b14'; g.fillRect(0, 0, W, 20); g.fillRect(0, 580, W, 20); }
		if (s.mode === 'take' && Math.floor(t * 2) % 2) dot(g, 24, 46, 8, 8, '#ff4d5e');
		if (s.mode === 'show' && s.kind !== 'duel') { word(g, words()[0], W / 2, 52, 22); }
		if (s.mode === 'slate') board(g, W);
		if (s.mode === 'after' && s.sim.s.ok) {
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
		get s() { return s; }, get cam() { return cam; }, shoot, scene, place, aim, leap, press, act, menu, card, view, watch, day, versus,
		live: () => versus.on, blocked: () => versus.held(), destroy() { versus.destroy(); },
		reset(idle, opts = {}) {
			if (!idle) versus.quit();
			s = { mode: 'menu', kind: 'film', words: null, cast: null, then: null, top: 0, f: 0, i: 0, stock: 0, runs: [], who: myActor(), tries: 0, moodT: 0 };
			scene(0, 'show');
			ready();
			s.mode = 'menu';
			Object.assign(cam, view('aim'));
			if (idle) return;
			menu();
			if (opts.join || (opts.mode && opts.mode.type === 'ai')) versus.start(opts);
		},
		down() {
			if (s.mode === 'slate' && s.t > 0.5) { s.t = 0.5; s.clap = true; } else if (s.mode === 'aim') { s.pull = { x: 0, y: 0 }; s.kb = null; } else if (s.mode === 'take') press(true);
			else if (s.mode === 'after' && !s.idle && !s.sim.s.ok && s.t > 0.35 && !k.ended && (s.kind === 'film' || s.stock > 0)) act('again');
			else if (s.mode === 'title') s.t = 0;
		},
		move(x, y) { if (s.mode === 'aim' && s.pull && k.ptr) { s.pull = { x: k.ptr.sx - x, y: k.ptr.sy - y }; } },
		up(x, y, p) {
			if (s.mode === 'take') return press(false);
			if (s.mode !== 'aim' || !s.pull) return;
			const v = speedOf();
			s.pull = null;
			if (v && !p.cancel) leap(...v);
		},
		key(c) {
			if (c !== 'go') return;
			if (s.mode === 'slate') this.down();
			else if (s.mode === 'aim') { s.kb ||= { a: 0.75, p: 0.75 }; leap(...speedOf()); } else if (s.mode === 'take') press(true);
			else if (s.mode === 'after' && s.t > 0.35 && !k.ended && s.kind !== 'film') { if (s.stock > 0) act('again'); else if (s.kind === 'day') act('day'); } else if (s.mode === 'after' && s.t > 0.35 && !k.ended) act(s.sim.s.ok ? 'next' : 'again');
			else if (s.mode === 'title' || (s.mode === 'show' && s.kind !== 'duel')) act('skip');
		},
		keyup(c) { if (c === 'go') press(false); },
		update, draw,
		save() { return s.mode === 'menu' || s.kind !== 'film' ? null : { f: s.f, i: s.i, stock: s.stock, runs: s.runs, who: s.who }; },
		load(d) {
			if (!FILMS[d.f] || !(d.stock > 0)) throw new Error('old snapshot');
			shoot(d.f, d.i);
			Object.assign(s, { stock: d.stock, runs: d.runs || [], who: ACTORS[d.who] ? d.who : 'stunt' });
			hud();
		},
	};
}, { ratio: ['16/10', '3/4'], label: 'صحنهٔ فیلم‌برداری از پهلو؛ بدلکار روی بام ایستاده است', music: TUNES.comic });
