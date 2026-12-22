/**
 * «شکارچی باگ» — whack-the-bugs reaction game inside a code editor.
 * Bugs crawl over nine numbered lines: tap/click them or press the line number (1–9 / ۱–۹).
 * One bug per line, so the keyboard is never ambiguous. Every version adds one idea:
 *   v2 green «feature» chips (leave them alone) · v3 armoured bugs (two hits) · v4 coffee (slow motion).
 * Golden bugs pay triple and cost nothing when they get away; any other escaped bug costs a life.
 * All timing runs on the dt of one rAF loop, so pause, tab-hide and 120 Hz screens are safe.
 */
import { CATALOG } from '../catalog.js';
import { fa, faDec, rand, pick, clamp, listeners } from '../lib/util.js';

export const achievements = CATALOG['bug-hunter'].achievements;

// Every line stays under ~40 characters: that is what fits a 360px phone.
const FILES = [
	['src/api/user.js', ['import { api } from "./client.js";', '', 'export async function loadUser(id) {', '  const res = await api.get(id);', '  if (!res.ok) throw new Error("404");', '  const user = await res.json();', '  cache.set(id, user);', '  return normalize(user);', '}']],
	['src/cart.js', ['const cart = [];', '', 'function addToCart(item, qty = 1) {', '  const old = cart.find(sameId(item));', '  if (old) old.qty += qty;', '  else cart.push({ ...item, qty });', '  render(cart);', '  return total(cart);', '}']],
	['inc/games.php', ['add_action("init", function () {', '  register_post_type("game", [', '    "public"       => true,', '    "has_archive"  => "games",', '    "show_in_rest" => true,', '    "supports"     => ["title"],', '  ]);', '});', '// TODO: flush rewrite rules once']],
	['css/card.css', ['.card {', '  display: grid;', '  gap: 1rem;', '  padding: 1.5rem;', '  border-radius: 1.5rem;', '  background: rgb(15 23 42 / .8);', '  transition: transform .3s ease;', '}', '.card:hover { scale: 1.02; }']],
	['hooks/useDebounce.js', ['export default function useDebounce() {', '  let timer;', '  return (fn, ms = 300) => {', '    clearTimeout(timer);', '    timer = setTimeout(() => {', '      fn.apply(this);', '    }, ms);', '  };', '}']],
];
const ERRORS = [
	'TypeError: undefined is not a function',
	'ReferenceError: user is not defined',
	'SyntaxError: Unexpected token }',
	'Fatal error: Allowed memory size exhausted',
	'TypeError: Cannot read properties of null',
	'Error: Maximum call stack size exceeded',
];

const PER_LEVEL = 10;
const KEYS = '123456789';
const KEYS_FA = '۱۲۳۴۵۶۷۸۹';

/* ---------- art: a beetle seen from above, facing right ---------- */
const SKIN = {
	bug: ['#f43f5e', '#9f1239', '#fda4af'],
	golden: ['#fbbf24', '#b45309', '#fef3c7'],
	armor: ['#8b9cc0', '#3f4d73', '#dbe4ff'],
};
const ring = (c) => `<circle class="bh-ring" cx="24" cy="24" r="22" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" transform="rotate(-90 24 24)"/>`;
const beetle = (type) => {
	const [main, dark, light] = SKIN[type];
	return `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#0a1120" opacity=".72"/>${ring(main)}
	<g class="bh-body"><g stroke="${light}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
		<path class="bh-legs" d="m28 17 3-5 3-1M21 31l-1 6-3 1M16 18l-3-5-3 0"/><path class="bh-legs bh-legs--b" d="m28 31 3 5 3 1M21 17l-1-6-3-1M16 30l-3 5-3 0"/>
		<path d="m36 21 4-4M36 27l4 4"/></g>
	<circle cx="33" cy="24" r="5" fill="${dark}"/><circle cx="35.4" cy="21.8" r="1.5" fill="#fff"/><circle cx="35.4" cy="26.2" r="1.5" fill="#fff"/>
	<ellipse cx="21.5" cy="24" rx="11" ry="8.5" fill="${main}"/><path d="M11 24h21" stroke="${dark}" stroke-width="1.6"/>
	${type === 'armor'
		? `<path d="M17 16.4v15.2M25 16.2v15.6" stroke="${dark}" stroke-width="1.6"/><path class="bh-crack" d="m13 19 5 3-2 3 6 2-1 4M27 18l-3 4 4 3" stroke="#0a1120" stroke-width="1.9" fill="none" stroke-linejoin="round"/>`
		: `<g fill="${dark}"><circle cx="17" cy="20" r="1.8"/><circle cx="17" cy="28" r="1.8"/><circle cx="25" cy="19.6" r="1.8"/><circle cx="25" cy="28.4" r="1.8"/></g>`}
	<path d="M14.5 19.5c2-2 5-3 8-3" stroke="${light}" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".8"/></g></svg>`;
};
const ART = {
	bug: beetle('bug'),
	golden: beetle('golden'),
	armor: beetle('armor'),
	feature: `<svg viewBox="0 0 48 48"><rect x="7" y="7" width="34" height="34" rx="11" fill="#065f46"/><rect x="7" y="7" width="34" height="34" rx="11" fill="none" stroke="#34d399" stroke-width="2.5"/><path d="m16 24.5 6 6L33 19" stroke="#d1fae5" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	coffee: `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#0a1120" opacity=".72"/>${ring('#e0b083')}<path d="M13 21h19v8a7 7 0 0 1-7 7h-5a7 7 0 0 1-7-7z" fill="#e0b083"/><path d="M32 23h2.5a3.5 3.5 0 0 1 0 7H32" fill="none" stroke="#e0b083" stroke-width="2.4"/><path d="M13 21h19v3H13z" fill="#6b4226"/><path d="M19 17c-2-2 2-3 0-6M26 17c-2-2 2-3 0-6" stroke="#f5e6d8" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`,
};
const COLOR = { bug: '#fb7185', golden: '#fbbf24', armor: '#a5b4d8', feature: '#34d399', coffee: '#e0b083' };

const highlight = (line) =>
	line
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/("[^"]*")|\b(const|let|return|function|export|default|import|from|async|await|if|else|throw|new|true)\b|(\/\/.*)$/g, (m, str, kw) => `<i class="${str ? 's' : kw ? 'k' : 'c'}">${m}</i>`);

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	const L = listeners();
	stage.innerHTML = `
	<div class="bh" data-bh>
		<div class="bh-top"><span class="bh-file" dir="ltr" data-file></span><span class="bh-goal"><span data-goal></span><i class="bh-pips" data-pips>${'<i></i>'.repeat(PER_LEVEL)}</i></span></div>
		<div class="bh-lines" dir="ltr" data-lines>
			${Array.from(KEYS_FA, (n) => `<div class="bh-line"><b>${n}</b><code></code></div>`).join('')}
			<div class="bh-layer" aria-hidden="true" data-layer></div>
			<div class="bh-banner" dir="rtl" data-banner hidden><b></b><span></span></div>
		</div>
		<div class="bh-foot"><span class="bh-build" data-build><i></i><span></span></span><span class="bh-log" dir="ltr" aria-hidden="true" data-log></span><span class="bh-combo" data-combo></span></div>
		<i class="bh-hurt" data-hurt></i>
	</div>`;
	const root = stage.querySelector('[data-bh]');
	const $ = (k) => root.querySelector(`[data-${k}]`);
	const [linesEl, layer, banner, logEl, buildEl, comboEl, hurtEl] = ['lines', 'layer', 'banner', 'log', 'build', 'combo', 'hurt'].map($);
	const pips = [...$('pips').children];
	const rows = [...root.querySelectorAll('.bh-line')].map((li, i) => ({ i, li, code: li.querySelector('code'), item: null, freed: -9 }));

	let s = null;
	let raf = 0;
	let last = 0;
	let W = 1;
	let H = 1;
	let size = 44;

	/* ---------- layout ---------- */
	const measure = () => {
		W = linesEl.clientWidth || 1;
		H = linesEl.clientHeight || 1;
		size = Math.round(clamp((H / 9) * 0.76, 44, 68));
		root.style.setProperty('--bs', size + 'px');
		rows.forEach((r) => r.item && place(r.item));
	};
	const rowY = (i) => ((i + 0.5) * H) / 9;
	const place = (it) => {
		it.px = (it.x / 100) * W;
		it.el.style.transform = `translate3d(${it.px.toFixed(1)}px,${rowY(it.row.i).toFixed(1)}px,0)`;
	};
	const ro = new ResizeObserver(measure);
	ro.observe(linesEl);

	/* ---------- small effects (Web Animations clean up after themselves) ---------- */
	const fx = (cls, x, y, frames, ms, html = '') => {
		const el = document.createElement('span');
		el.className = cls;
		el.style.left = x + 'px';
		el.style.top = y + 'px';
		el.dir = 'auto';
		el.innerHTML = html;
		layer.appendChild(el);
		el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => el.remove();
		return el;
	};
	const floatText = (x, y, text, color, big) => {
		const up = api.reducedMotion ? 0 : -34;
		const el = fx('bh-float' + (big ? ' is-big' : ''), clamp(x, 52, W - 52), clamp(y - size * 0.55, 18, H), [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.18 }, { opacity: 1, transform: `translate(-50%,calc(-50% + ${up * 0.7}px))`, offset: 0.7 }, { opacity: 0, transform: `translate(-50%,calc(-50% + ${up}px))` }], 850, text);
		el.style.color = color;
	};
	const splat = (x, y, color) => {
		fx('bh-pop', x, y, [{ opacity: 0.9, transform: 'translate(-50%,-50%) scale(.5)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }], 320).style.color = color;
		if (api.reducedMotion) return;
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2 + rand(-0.3, 0.3);
			const d = rand(0.7, 1.3) * size;
			fx('bh-bit', x, y, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.2)` }], 480).style.background = color;
		}
	};
	const flash = (row, cls, ms) => {
		clearTimeout(row[cls]);
		row.li.classList.add(cls);
		row[cls] = setTimeout(() => row.li.classList.remove(cls), ms);
	};
	const shake = () => !api.reducedMotion && root.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], 300);

	/* ---------- HUD ---------- */
	const log = (msg, bad) => {
		logEl.textContent = '> ' + msg;
		logEl.classList.toggle('is-bad', !!bad);
	};
	const mult = () => Math.min(2.5, 1 + Math.floor(s.combo / 5) * 0.5);
	const paintCombo = () => {
		comboEl.innerHTML = `زنجیره <b>${fa(s.combo)}</b><em class="${mult() > 1 ? 'is-on' : ''}" dir="ltr">×${faDec(mult())}</em>`;
	};
	const paintBuild = () => {
		const k = clamp(s.lives, 0, 3);
		buildEl.dataset.k = k;
		buildEl.lastElementChild.textContent = ['بیلد شکست خورد', 'بیلد در خطر!', 'هشدار در بیلد', 'بیلد سالم'][k];
	};
	const paintGoal = () => {
		$('goal').textContent = `تا نسخه ${fa(s.level + 1)}`;
		pips.forEach((p, i) => p.classList.toggle('is-on', i < s.squashed % PER_LEVEL));
	};
	const setFile = (n) => {
		const [name, code] = FILES[n % FILES.length];
		$('file').textContent = name;
		rows.forEach((r, i) => (r.code.innerHTML = highlight(code[i])));
	};
	const say = (title, text, secs = 1.6) => {
		banner.firstElementChild.textContent = title;
		banner.lastElementChild.textContent = text;
		banner.hidden = false;
		s.banner = secs;
	};

	/* ---------- rules ---------- */
	// Quick ramp to v10, then a slow squeeze so a very good run still ends.
	const late = () => Math.max(0, s.level - 10);
	const ttl = () => Math.max(0.95, 2.6 - (s.level - 1) * 0.17) - Math.min(0.25, late() * 0.02);
	const maxItems = () => Math.min(6, 1 + Math.floor((s.level + 1) / 2));
	const addScore = (v) => {
		// Safety: stay under the server's caps (600 points per second, 200,000 in all) whatever happens.
		s.score = Math.min(s.score + v, Math.floor(Math.max(4, s.t) * 520), 200000);
		api.setScore(s.score);
		if (s.score >= 5000) api.unlock('s5k');
	};
	const drop = (row, how) => {
		const it = row.item;
		if (!it) return;
		row.item = null;
		row.freed = s ? s.t : 0;
		row.li.classList.remove('has-bug');
		if (how === 'now') return it.el.remove();
		const y = rowY(row.i);
		const to = how === 'run' && !api.reducedMotion ? `translate3d(${it.px + it.dir * size * 1.6}px,${y}px,0)` : it.el.style.transform + (how === 'run' ? '' : ' scale(.2)');
		it.el.animate([{ opacity: 1 }, { opacity: 0, transform: to }], { duration: how === 'run' ? 260 : 150, fill: 'forwards' }).onfinish = () => it.el.remove();
	};

	const loseLife = (reason) => {
		s.lives--;
		s.combo = 0;
		paintCombo();
		paintBuild();
		api.hud({ lives: s.lives });
		hurtEl.animate([{ opacity: 0.9 }, { opacity: 0 }], 450);
		shake();
		api.sfx('hurt');
		if (navigator.vibrate) navigator.vibrate(60);
		log(reason, true);
		if (s.lives <= 0) {
			// A short beat so the player sees what ended the run, then the end screen.
			s.dying = 0.8;
			banner.hidden = true;
			rows.forEach((r) => {
				drop(r);
				r.li.classList.add('is-broken');
			});
		}
	};

	const rollType = () => {
		const r = Math.random();
		if (r < 0.06) return 'golden';
		if (s.level >= 2 && r < 0.22) return 'feature';
		if (s.level >= 3 && r < 0.36) return 'armor';
		if (s.level >= 4 && r < 0.42 && s.t > s.nextCoffee) return 'coffee';
		return 'bug';
	};
	const spawn = (forced) => {
		// The roomiest of a few random spots: never on top of another item, nor under the finger that just hit.
		let best = null;
		for (let k = 0; k < 14; k++) {
			const row = pick(rows);
			if (row.item || s.t - row.freed < 0.45) continue;
			const x = rand(26, 84);
			if (s.banner > 0 && Math.abs((x / 100) * W - W / 2) < 150 && Math.abs(rowY(row.i) - H / 2) < 50 + size / 2) continue; // not behind the banner
			let d = Math.hypot((x / 100) * W - s.tapX, rowY(row.i) - s.tapY);
			for (const r of rows) if (r.item) d = Math.min(d, Math.hypot((x / 100) * W - r.item.px, rowY(row.i) - rowY(r.i)));
			if (!best || d > best.d) best = { row, x, d };
			if (d > size * 1.6) break;
		}
		if (!best || best.d < size * 0.9) return false;
		const { row, x } = best;
		const type = forced || rollType();
		if (type === 'coffee') s.nextCoffee = s.t + 14;
		const el = document.createElement('div');
		el.className = `bh-item is-${type}`;
		el.innerHTML = ART[type];
		const dir = x > 62 ? -1 : x < 48 ? 1 : pick([-1, 1]);
		if (dir < 0 && type !== 'feature' && type !== 'coffee') el.classList.add('is-left');
		const walk = type === 'feature' || type === 'coffee' ? 0 : rand(8, 18) * dir;
		const life = ttl() * ({ golden: 0.8, armor: 1.3, feature: 0.95 }[type] || 1);
		row.item = { type, el, row, x, x0: x, walk, dir, age: 0, life, hp: type === 'armor' ? 2 : 1, ring: el.querySelector('.bh-ring'), px: 0 };
		place(row.item);
		layer.appendChild(el);
		if (type !== 'feature' && type !== 'coffee') row.li.classList.add('has-bug');
		api.sfx([['triangle', type === 'golden' ? 900 : 260, type === 'golden' ? 1300 : 340, 0.05, 0.02]]);
		return true;
	};

	const miss = () => {
		// The second half of a double tap is not a mistake.
		if (!s.combo || s.t - s.hitAt < 0.35) return;
		if (s.combo >= 5) floatText(s.tapX, s.tapY, 'زنجیره پرید', '#cbd5e1');
		s.combo = 0;
		paintCombo();
		api.sfx('wrong');
	};

	const hit = (row) => {
		const it = row.item;
		if (!it) return miss();
		const x = it.px;
		const y = rowY(row.i);
		s.tapX = x;
		s.tapY = y;
		s.hitAt = s.t;
		if (it.type === 'feature') {
			s.wrong++;
			drop(row);
			flash(row, 'is-broken', 700);
			floatText(x, y, 'این فیچر بود!', '#fda4af', true);
			loseLife('It’s not a bug, it’s a feature!');
			return;
		}
		if (it.type === 'coffee') {
			drop(row);
			splat(x, y, COLOR.coffee);
			s.slow = 4;
			root.classList.add('is-slow');
			floatText(x, y, 'قهوه! زمان کند شد', COLOR.coffee, true);
			api.sfx([['sine', 500, 250, 0.3, 0.09], ['sine', 750, 375, 0.3, 0.06, 0.08]]);
			return;
		}
		if (--it.hp > 0) {
			it.el.classList.add('is-cracked');
			it.el.firstElementChild.animate([{ transform: 'scale(.78)' }, { transform: 'none' }], 160);
			api.sfx([['square', 210, 160, 0.06, 0.05], ['noise', 0, 0, 0.05, 0.05]]);
			return;
		}
		const before = mult();
		s.combo++;
		s.maxCombo = Math.max(s.maxCombo, s.combo);
		const speed = 1 - it.age / it.life; // 1 = instant
		const gold = it.type === 'golden';
		const pts = Math.round((20 + 5 * s.level + Math.round(20 * speed)) * mult()) * (gold ? 3 : it.type === 'armor' ? 2 : 1);
		addScore(pts);
		splat(x, y, COLOR[it.type]);
		drop(row);
		flash(row, 'is-fixed', 260);
		const step = Math.min(s.combo, 20);
		if (gold) api.sfx('coin');
		else api.sfx([['noise', 0, 0, 0.05, 0.05], ['square', 260 + step * 22, 420 + step * 30, 0.07, 0.045]]);
		floatText(x, y, '+' + fa(pts) + (mult() > before ? ` <em>×${faDec(mult())}</em>` : ''), gold ? '#fde68a' : '#6ee7b7', gold || mult() > before);
		s.squashed++;
		api.unlock('first_squash');
		if (gold) api.unlock('golden');
		if (s.combo >= 10) api.unlock('combo10');
		paintCombo();
		log(`fixed line ${row.i + 1}`);
		if (s.squashed % PER_LEVEL === 0) levelUp();
		paintGoal();
	};

	const NEWS = { 2: 'تیک سبز فیچر است؛ به آن دست نزن', 3: 'باگ زره‌دار دو ضربه می‌خواهد', 4: 'قهوه را بزن تا زمان کند شود' };
	const levelUp = () => {
		s.level++;
		api.hud({ level: s.level });
		api.sfx('level');
		// Release: the editor is cleaned (nobody is punished for bugs still walking) and a new file opens.
		rows.forEach((r) => {
			if (r.item && r.item.type === 'feature') keepFeature();
			drop(r);
		});
		setFile(s.level - 1);
		if (!api.reducedMotion) fx('bh-scan', 0, 0, [{ transform: 'none' }, { transform: `translateY(${H}px)`, opacity: 0.4 }], 550);
		const clean = s.lives === s.lifeMark;
		if (clean) addScore(s.level * 25);
		say(`نسخه ${fa(s.level)}`, NEWS[s.level] || (clean ? `نسخه قبل بی‌نقص بود: ${fa(s.level * 25)} امتیاز جایزه` : 'باگ‌ها سریع‌تر شدند'), NEWS[s.level] ? 2 : 1.5);
		s.lifeMark = s.lives;
		s.spawn = 1.25;
		s.intro = { 2: 'feature', 3: 'armor', 4: 'coffee' }[s.level] || '';
		if (s.level >= 5) api.unlock('level5');
	};
	const keepFeature = () => {
		if (++s.kept >= 5) api.unlock('feature');
	};

	const tick = (real) => {
		s.t += real;
		if (s.banner > 0 && (s.banner -= real) <= 0) banner.hidden = true;
		if (s.dying) {
			s.dying -= real;
			if (s.dying <= 0) finish();
			return;
		}
		if (s.hold > 0) {
			s.hold -= real;
			return;
		}
		if (s.slow > 0 && (s.slow -= real) <= 0) root.classList.remove('is-slow');
		const dt = s.slow > 0 ? real * 0.45 : real;
		s.spawn -= dt;
		if (s.spawn <= 0) {
			let n = 0;
			for (const r of rows) if (r.item) n++;
			if (n < maxItems() && spawn(s.intro)) {
				s.intro = '';
				s.spawn = (Math.max(0.33, 1.05 - (s.level - 1) * 0.08) - Math.min(0.07, late() * 0.007)) * rand(0.7, 1.25);
			}
		}
		for (const row of rows) {
			const it = row.item;
			if (!it) continue;
			it.age += dt;
			const p = it.age / it.life;
			if (p < 1) {
				if (it.walk) {
					it.x = it.x0 + it.walk * p;
					place(it);
				}
				if (it.ring) it.ring.style.strokeDashoffset = p.toFixed(3);
				if (p > 0.62 && !it.late) {
					it.late = true;
					it.el.classList.add('is-late');
				}
				continue;
			}
			if (it.type === 'feature') {
				keepFeature();
				drop(row);
			} else if (it.type === 'coffee' || it.type === 'golden') {
				drop(row, 'run'); // a bonus that got away costs nothing
			} else {
				s.escaped++;
				floatText(it.px, rowY(row.i), 'فرار کرد!', '#fda4af', true);
				drop(row, 'run');
				flash(row, 'is-broken', 900);
				loseLife(`${pick(ERRORS)} (line ${row.i + 1})`);
				if (s.dying) return;
			}
		}
	};

	const frame = (t) => {
		const dt = clamp((t - last) / 1000, 0, 0.05);
		last = t;
		raf = requestAnimationFrame(frame);
		tick(dt);
	};
	const stopLoop = () => {
		cancelAnimationFrame(raf);
		raf = 0;
		root.classList.add('is-paused');
	};
	const startLoop = () => {
		cancelAnimationFrame(raf); // a restart during a run must not leave a second loop behind
		root.classList.remove('is-paused');
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};

	const finish = () => {
		s.over = true;
		stopLoop();
		const tip = s.wrong > s.escaped ? 'پیش از زدن رنگ را ببین: تیک سبز فیچر است.' : !s.squashed ? 'پیش از پر شدن مهلت حلقه دور باگ، رویش بزن.' : s.maxCombo < 10 ? 'ضربه خالی نزن تا زنجیره بماند و ضریب بالا برود.' : api.touch ? 'اول سراغ باگی برو که حلقه‌اش کوتاه‌تر است.' : 'با کلیدهای ۱ تا ۹ سریع‌تر از موس می‌زنی.';
		api.over({
			score: s.score,
			meta: { level: s.level, combo: s.maxCombo, summary: `${s.squashed ? `${fa(s.squashed)} باگ له کردی، تا نسخه ${fa(s.level)} رسیدی و بهترین زنجیره‌ات ${fa(s.maxCombo)} بود. ` : 'این بار باگ‌ها برنده شدند. '}${tip}` },
		});
	};

	/* ---------- input ---------- */
	const live = () => s && !s.over && !s.dying && api.running;
	L.on(linesEl, 'pointerdown', (e) => {
		if (!live() || e.button > 0) return;
		e.preventDefault();
		const b = linesEl.getBoundingClientRect();
		const x = e.clientX - b.left;
		const y = e.clientY - b.top;
		// Nearest item wins (lines are thinner than a finger on a phone held sideways). Features need a real
		// touch, so aiming at a bug next to one is never punished.
		const reach = size / 2 + (e.pointerType === 'mouse' ? 8 : 18);
		let row = null;
		let best = reach;
		for (const r of rows) {
			if (!r.item) continue;
			const d = Math.hypot(r.item.px - x, rowY(r.i) - y) + (r.item.type === 'feature' ? reach - size / 2 : 0);
			if (d < best) {
				best = d;
				row = r;
			}
		}
		s.tapX = x;
		s.tapY = y;
		row ? hit(row) : miss();
	});
	L.on(window, 'keydown', (e) => {
		if (!live() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
		const digit = [e.key, (e.code || '').replace(/^(Digit|Numpad)/, '')].find((k) => k && k.length === 1 && (KEYS + KEYS_FA).includes(k));
		if (!digit) return;
		const i = (KEYS + KEYS_FA).indexOf(digit) % 9;
		e.preventDefault();
		s.tapX = W / 2;
		s.tapY = rowY(i);
		flash(rows[i], 'is-key', 140);
		hit(rows[i]);
	});

	const reset = () => {
		rows.forEach((r) => {
			drop(r, 'now');
			['is-broken', 'is-fixed', 'is-key'].forEach((c) => {
				clearTimeout(r[c]);
				r.li.classList.remove(c);
			});
			r.freed = -9;
		});
		layer.innerHTML = '';
		root.classList.remove('is-slow');
		banner.hidden = true;
	};

	const inst = {
		start() {
			reset();
			s = { t: 0, score: 0, lives: 3, lifeMark: 3, level: 1, squashed: 0, combo: 0, maxCombo: 0, spawn: 0.7, kept: 0, wrong: 0, escaped: 0, slow: 0, hold: 0, dying: 0, banner: 0, intro: 'bug', nextCoffee: 0, hitAt: -9, tapX: -999, tapY: -999, over: false };
			measure();
			setFile(0);
			paintCombo();
			paintBuild();
			paintGoal();
			log('npm run dev: watching for bugs');
			api.hud({ level: 1, levelLabel: 'نسخه', lives: 3 });
			api.setScore(0);
			say('باگ‌ها را له کن', api.touch ? 'قبل از فرار رویشان بزن' : 'کلیک کن یا شماره خط را بزن', 1.8);
			startLoop();
		},
		pause: stopLoop,
		resume() {
			if (!s || s.over) return;
			s.hold = 0.5; // half a second to find the bugs again
			startLoop();
		},
		destroy() {
			stopLoop();
			ro.disconnect();
			L.off();
			reset();
			stage.innerHTML = '';
		},
		get state() {
			return s;
		},
		rows,
		spawn,
		hit,
	};
	stage.kmprDebug = inst; // read-only QC hook

	// Still picture behind the start screen.
	setFile(0);
	measure();
	[[2, 66, 'bug'], [4, 78, 'golden'], [6, 48, 'bug']].forEach(([i, x, type]) => {
		const el = document.createElement('div');
		el.className = 'bh-item';
		el.innerHTML = ART[type];
		layer.appendChild(el);
		el.style.transform = `translate3d(${(x / 100) * W}px,${rowY(i)}px,0)`;
	});
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
