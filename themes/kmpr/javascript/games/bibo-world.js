/**
 * «دنیای بیبو» (/games/bibo/, template-parts/games/bibo-page.php): his house, cut open. He is the same Bibo as on the hub
 * (lib/gapo.js), on the floor of the room you look at, and drops to the next one under a parachute as you scroll.
 * A new game of his needs nothing here: every entry of LIST in lib/secrets.js gets a door.
 */
import { store } from './lib/store.js';
import { bubble, gapo, seenActs, voice } from './lib/gapo.js';
import { ARMS } from './lib/gapo-acts.js';
import { dancer, music } from './lib/gapo-dance.js';
import { WORDS } from './lib/gapo-dictionary.js';
import { letter, mark as vowel, PHRASE, SOUNDS, syllables } from './lib/gapo-tongue.js';
import { heard, learnt, MEAN } from './lib/gapo-words.js';
import { hubMusic } from './lib/hub-music.js';
import { freed, has, LIST, play, unlock } from './lib/secrets.js';
import { FONT, fa, h, loadFont, reducedMotion } from './lib/util.js';

const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
const face = (f) => `<svg viewBox="0 0 10 10" aria-hidden="true"><use href="#kc-gapo-${f}"/></svg>`;
const any = (a) => a[Math.floor(Math.random() * a.length)];

/* ---------- his language: any name becomes his syllables ---------- */
const CONS = { b: 'بوbvw', p: 'پفpf', m: 'منmn', r: 'ریry', t: 'تطدجچtdj', k: 'کكگقخغkgqc', s: 'سشصثزژذضظszx', l: 'لl', h: 'هحh' };
const VOW = { a: 'اآأعaع', i: 'یيi', u: 'وu', o: 'o', e: 'هةeئء' };
const find = (map, c) => Object.keys(map).find((k) => map[k].includes(c));
/** The letter «n» exists only for who has heard him say it (lib/gapo-story.js); before that his «m» stands in for it. */
const knowsN = () => heard().includes('nino');
export function toBibo(name) {
	const s = [...name.toLowerCase().replace(/[^\p{L}]/gu, '')], out = [];
	for (let i = 0; i < s.length && out.length < 6; i++) {
		const first = !i, next = s[i + 1];
		if (first && 'اآأعaiueo'.includes(s[i])) { // a name that starts with a vowel
			const v = s[i] === 'ا' && (next === 'ی' || next === 'و') ? find(VOW, s[++i]) : find(VOW, s[i]) || 'a';
			out.push('b' + v);
			continue;
		}
		const c = knowsN() && (s[i] === 'ن' || s[i] === 'n') ? 'n' : find(CONS, s[i]);
		if (!c) continue;
		const last = i + 2 >= s.length, v = next && (next !== 'ه' || last) && (next !== 'h') && find(VOW, next);
		if (v) i++;
		out.push(c + (v || (first ? 'a' : 'e')));
	}
	return out;
}
const FA = { n: 'ن', k: 'ک', p: 'پ', t: 'ت', m: 'م', r: 'ر', b: 'ب', s: 'س', l: 'ل', h: 'ه', a: 'ا', i: 'ی', u: 'و', o: 'ُ', e: 'ِ' };
const spoken = (syl) => syl.map((s) => FA[s[0]] + FA[s[1]]).join(' - ');

/* ---------- what hangs in the museum: name, his face, what he holds ---------- */
const FACES = {
	boxer: ['بوکسور', 'd', 'boxer'], karate: ['کاراته‌کا', 'd', 'karate'], crane: ['فن درنا', 'd', 'crane'], ninja: ['نینجا', 'd', 'ninja'], sumo: ['سوموکار', 'd', 'sumo'],
	mime: ['شیشهٔ نامرئی', 'c', 'glass'], chain: ['لانچیکو', 'd', 'chain'], sword: ['شمشیر', 'd', 'sword'], gun: ['تفنگ پرچمی', 'd', 'gun'],
	dodge: ['جاخالی', 'b'], box: ['قایم زیر جعبه', 'c', 'box'], cry: ['گریهٔ الکی', 'e', 'tears'], punch: ['مشت‌زن', 'd'], charge: ['حمله', 'b'], ghost: ['روح', 'c'],
	bow: ['تعظیم', 'sleep'], mega: ['بلندگو', 'b', 'horn'], turn: ['قهر کوتاه', 'a'], glare: ['چشم‌غره', 'd'], bite: ['گاز', 'b'], faint: ['غش', 'e'],
	hide: ['یواشکی', 'c'], bribe: ['رشوه', 'c'], spin: ['سرگیجه', 'e'], sulk: ['قهر بزرگ', 'd'],
};
const MOVES = { strut: 'قدم‌رو', slide: 'سُر عقب', step: 'دوقدم', shoulders: 'شانه', roll: 'موج سینه', robot: 'ربات', kick: 'لگد', wave: 'موج', spin: 'چرخش', bandari: 'بندری', karam: 'باباکرم', gher: 'قِر', cossack: 'قزاقی', headspin: 'روی سر', worm: 'کرم', disco: 'دیسکو', guitar: 'گیتار', dj: 'دی‌جی', flip: 'پشتک' };

/* ---------- the plant: one drawing a day ---------- */
const TREE = ['یک دانه توی خاک است. بیبو می‌گوید مال خودش است و توضیح نمی‌دهد.', 'جوانه زد! بیبو سه بار دورش چرخید.', 'دو تا برگ دارد. بیبو برایش اسم گذاشته، ولی نمی‌گوید چه.', 'قد کشید. حالا هم‌قد بیبوست و این را دوست ندارد.', 'شاخه داد. بیبو شب‌ها کنارش می‌خوابد.', 'برگ‌هایش پر شد. یک چیزی لای برگ‌ها تکان خورد؟', 'شکوفه داد. بیبو از صبح ساکت است.', 'یک سیب. چشم‌هایش بسته است… هنوز.'];
function plant(n) {
	const p = [], add = (c, ...r) => { let d = ''; for (let i = 0; i < r.length; i += 4) d += `M${r[i]} ${r[i + 1]}h${r[i + 2]}v${r[i + 3]}h-${r[i + 2]}z`; p.push(`<path fill="${c}" d="${d}"/>`); };
	const top = [0, 52, 46, 38, 30, 24, 24, 24][n];
	if (n) add('#6b4426', 29, top + 4, n > 3 ? 4 : 2, 60 - top);
	if (n === 1) add('#58d66a', 26, 52, 4, 3, 31, 50, 4, 3);
	if (n === 2) add('#58d66a', 23, 50, 6, 3, 31, 46, 6, 3, 28, 43, 4, 4);
	if (n === 3) add('#58d66a', 21, 50, 8, 3, 31, 45, 8, 3, 25, 36, 10, 6);
	if (n > 3) { add('#2c8f45', 14, top + 6, 34, 14, 18, top, 26, 26); add('#44b858', 18, top + 4, 24, 12); add('#58d66a', 20, top + 4, 8, 4, 32, top + 9, 6, 4); add('#6b4426', 22, top + 24, 7, 3); }
	if (n > 4) { add('#2c8f45', 10, 34, 12, 12, 40, 32, 12, 14); add('#44b858', 12, 34, 8, 6, 42, 34, 8, 6); }
	if (n === 6) add('#ffd3dd', 16, 30, 4, 4, 28, 26, 4, 4, 42, 36, 4, 4, 22, 42, 4, 4, 34, 40, 4, 4);
	if (n === 7) p.push('<svg x="36" y="44" width="14" height="14" viewBox="0 0 10 10"><use href="#kc-gapo-sleep"/></svg>');
	add('#05070f', 17, 62, 28, 6, 20, 68, 22, 18);
	add('#b3404f', 19, 64, 24, 3, 22, 68, 18, 16);
	add('#d9606f', 19, 64, 24, 1, 22, 68, 4, 16);
	if (!n) add('#4a2d18', 21, 61, 20, 1);
	return `<svg viewBox="0 0 62 88" shape-rendering="crispEdges">${p.join('')}</svg>`;
}

export function initWorld() {
	const root = document.querySelector('[data-bibo-world]'), $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)], calm = reducedMotion();
	const found = $$('[data-found] li');
	LIST.slice(0, found.length).forEach((g, i) => { const ok = has(g.id); found[i].classList.toggle('is-ok', ok); found[i].innerHTML = ok ? face(g.face) : '؟'; found[i].setAttribute('aria-label', ok ? g.title : 'هنوز پیدا نشده'); });
	if (!freed()) return;
	root.classList.remove('is-shut');

	/* ---------- he follows you from room to room ---------- */
	const him = $('[data-parade]'), house = $('.bw-house'), rooms = $$('.bw-house [data-room]'), links = $$('[data-lift] a');
	gapo(him);
	let at = -1, y = 0;
	const floor = (i) => rooms[i].offsetTop + rooms[i].offsetHeight - him.offsetHeight - 20;
	const go = (i) => {
		const from = y;
		y = floor(i);
		him.style.transform = `translateY(${y}px)`;
		if (at < 0 || calm || at === i) return void (at = i);
		const d = Math.abs(y - from), live = him.getAnimations()[0], now = live ? new DOMMatrixReadOnly(getComputedStyle(him).transform).m42 : from;
		him.getAnimations().forEach((a) => a.cancel());
		him.classList.add('is-air');
		him.animate([{ transform: `translateY(${now}px)` }, { transform: `translateY(${y}px)` }], { duration: Math.min(1500, 700 + d * 0.6), easing: 'cubic-bezier(.45,.05,.4,1)' }).finished.then(() => him.classList.remove('is-air'), () => {});
		at = i;
	};
	let queued = 0;
	const look = () => {
		queued = 0;
		const mid = innerHeight * 0.55, all = $$('[data-room]'), i = all.findIndex((r) => r.getBoundingClientRect().bottom > mid), n = i < 0 ? all.length - 1 : i;
		all.forEach((r, k) => r.classList.toggle('is-lit', k === n));
		links.forEach((a, k) => (k === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
		root.classList.toggle('is-in', n > 0);
		const r = Math.max(0, n - 1);
		if (r !== at || Math.abs(floor(r) - y) > 1) go(r);
	};
	const ask = () => { if (!queued) queued = requestAnimationFrame(look); };
	addEventListener('scroll', ask, { passive: true });
	new ResizeObserver(ask).observe(house);
	look();
	addEventListener('kmpr:hub-hush', (e) => root.classList.toggle('is-hushed', e.detail));

	/* ---------- living room, old cabinet ---------- */
	const days = Math.floor((Date.now() - freed()) / 864e5);
	$('[data-days]').textContent = days ? `${fa(days)} روز است که آزاد است.` : 'همین امروز آزاد شد.';
	$$('[data-play]').forEach((b) => b.addEventListener('click', () => play(b.dataset.play, b.querySelector('svg'))));

	/* ---------- doors ---------- */
	const doors = $('[data-doors]'), COLOR = ['#c9862b', '#6b4fc0', '#2f8f83', '#b3404f', '#3f74c9', '#7a8f2f'];
	const HINT = ['از پشت در صدای خنده می‌آید.', 'یکی آن طرف دارد تند می‌دود.', 'بوی سیب می‌آید.', 'هیس… کلید هنوز پیدا نشده.'];
	const PEEP = ['یک نفر از سوراخ کلید نگاهت می‌کند.', 'پلک زد! دوباره بزن.'];
	let knocks = 0;
	const hang = () => {
		const mine = LIST.filter((g) => !g.story && has(g.id)), shut = Math.max(3, 6 - mine.length);
		doors.innerHTML = '';
		mine.forEach((g, i) => {
			const best = g.best && Number(read(g.best));
			const li = h(`<li><button type="button" class="bw-door" style="--d:${COLOR[i % 6]}"><span class="bw-door__w">${g.art}</span><b>${g.title}</b><small>${g.line}</small><em>${best ? `${g.unit || 'رکورد تو'}: ${fa(best)}` : 'در باز است، برو تو'}</em><i aria-hidden="true"></i></button></li>`);
			li.firstChild.addEventListener('click', () => play(g.id, li.querySelector('.bw-door__w')).then(hang));
			doors.append(li);
		});
		for (let i = 0; i < shut; i++) {
			const peep = i === 1 && !has('versus'); // three knocks at this one and he opens (secret/gapo-versus.js)
			const li = h(`<li><button type="button" class="bw-door is-locked${peep ? ' is-peep' : ''}" style="--d:${COLOR[(mine.length + i) % 6]}" aria-label="در قفل"${peep ? ' data-peep' : ''}><span class="bw-door__w"><svg viewBox="0 0 11 13" shape-rendering="crispEdges" aria-hidden="true"><path fill="#05070f" d="M3 0h5v1h1v4h2v8H0V5h2V1h1z"/><path fill="#ffd98a" d="M1 6h9v6H1z"/><path fill="#05070f" d="M4 2h3v3H4zM5 8h1v2H5z"/>${peep ? '<path fill="#05070f" d="M3 7h5v4H3z"/><path fill="#fff" d="M4 8h3v2H4z"/><path class="bw-eye" fill="#05070f" d="M5 8h1v2H5z"/>' : ''}</svg></span><b>قفل</b><small></small><i aria-hidden="true"></i></button></li>`), b = li.firstChild;
			b.addEventListener('click', () => {
				if (peep) {
					knocks++;
					if (knocks >= 3) { knocks = 0; voice((f) => f.play('n_wood', { vol: 0.16, rate: 0.5 })); return void unlock('versus').then(hang); }
					b.classList.add('is-awake');
				}
				b.querySelector('small').textContent = peep ? PEEP[knocks - 1] : HINT[(i + mine.length) % HINT.length];
				voice((f) => f.play('n_wood', { vol: 0.14, rate: 0.6 }));
				if (!calm) b.animate([0, -5, 5, -4, 4, 0].map((v) => ({ transform: `translateX(${v}px)` })), 320);
			});
			doors.append(li);
		}
	};
	hang();

	/* ---------- class ---------- */
	const input = $('#bw-name'), word = $('[data-word]'), how = $('[data-read]');
	let syl = [];
	const spell = () => { syl = toBibo(input.value); if (!syl.length) syl = ['bi', 'bo']; word.innerHTML = syl.map((s) => letter(s)).join(''); word.setAttribute('aria-label', spoken(syl)); how.textContent = spoken(syl); };
	input.value = store.player.nickname && /\p{L}/u.test(store.player.nickname) ? store.player.nickname.slice(0, 14) : '';
	spell();
	input.addEventListener('input', spell);
	$('[data-say]').addEventListener('submit', (e) => {
		e.preventDefault();
		spell();
		const t = voice((f) => f.say(syl, { mood: 'glad', vol: 0.34 }), true) || syl.map((_, i) => i * 0.25);
		if (!calm) t.forEach((s, i) => word.children[i].animate([{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }], { duration: 260, delay: s * 1000 }));
	});
	// the alphabet: one from above, one from below, and he reads it
	const pick = ['b', 'i'], NAME = { a: 'آ', i: 'ای', o: 'اُ', e: 'اِ', u: 'او' };
	const hop = (el, y, o) => !calm && el.animate([{ transform: 'none' }, { transform: `translateY(${y}px)` }, { transform: 'none' }], o);
	const abc = () => $$('[data-abc]').forEach((row) => {
		const at = Number(row.dataset.abc);
		row.innerHTML = '';
		SOUNDS[at].forEach((c) => {
			const shut = c === 'n' && !knowsN();
			const b = h(`<button type="button" aria-pressed="${pick[at] === c}"${shut ? ' disabled aria-label="هنوز نشنیده‌ای"' : ''}>${shut ? '<i aria-hidden="true">؟</i>' : at ? vowel(c) : letter(c)}<span>${shut ? '…' : at ? NAME[c] : FA[c]}</span></button>`);
			b.addEventListener('click', () => {
				pick[at] = c;
				[...row.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
				syl = [pick.join('')];
				word.innerHTML = letter(syl[0]);
				word.setAttribute('aria-label', spoken(syl));
				how.textContent = spoken(syl);
				voice((f) => f.say(syl, { mood: 'calm', vol: 0.34 }), true);
				hop(b.firstElementChild, -5, 240);
				hop(word.firstElementChild, -10, 240);
			});
			row.append(b);
		});
	});
	/* ---------- his words ---------- */
	const split = (words) => words.split(' ');
	/** Words with their letters and, under each, its meaning. */
	const parts = (words, tag = 'span') => split(words).map((w) => `<${tag} class="bw-w"><span aria-hidden="true">${syllables(w).map(letter).join('')}</span><small>${WORDS[w] || '…'}</small></${tag}>`).join('');
	/** He says it; every word lights up while he is at it. */
	let lit = [];
	const speakOut = (words, mood, els = []) => {
		lit.forEach(clearTimeout);
		$$('.bw-w.is-said').forEach((e) => e.classList.remove('is-said'));
		const q = syllables(words), t = voice((f) => f.say(q, { mood, vol: 0.34 }), true) || q.map((_, i) => i * 0.2), starts = t.filter((_, i) => !i || q[i][0] === ' ');
		lit = starts.map((s, i) => setTimeout(() => { els.forEach((e, k) => e.classList.toggle('is-said', k === i)); if (els[i]) hop(els[i].firstElementChild, -5, 220); }, s * 1000));
		lit.push(setTimeout(() => els.forEach((e) => e.classList.remove('is-said')), t[t.length - 1] * 1000 + 420));
	};
	// what he has said to this visitor, with its meaning
	const list = $('[data-words]'), more = $('[data-more]');
	let all = false;
	const book = () => {
		const mine = heard().filter((k) => PHRASE[k] && MEAN[k]).reverse();
		list.innerHTML = mine.length ? '' : '<li class="is-none">هنوز چیزی به تو نگفته. یک بار دستش بزن!</li>';
		(all ? mine : mine.slice(0, 6)).forEach((k) => {
			const [mood, words] = PHRASE[k][0];
			const li = h(`<li><button type="button"><b>${MEAN[k]}</b><span class="bw-words__l">${parts(words)}</span></button></li>`);
			li.firstChild.addEventListener('click', () => speakOut(words, mood, [...li.querySelectorAll('.bw-w')]));
			list.append(li);
		});
		more.hidden = all || mine.length <= 6;
	};
	// the dictionary: the words he has used in front of this visitor, and a few to begin with; a sentence can be made of them
	const START = ['bibo', 'tu', 'tika', 'lila', 'hosi', 'loli', 'pe', 'ma', 'so', 'mita'], dict = $('[data-dict]'), line = $('[data-line]'), sayIt = $('[data-line-say]'), wipe = $('[data-line-off]'), count = $('[data-dict-n]');
	let made = [];
	const sentence = () => {
		line.innerHTML = made.length ? parts(made.join(' ')) : '<span class="bw-line__0">روی چند کلمه بزن تا جمله شود.</span>';
		sayIt.disabled = wipe.disabled = !made.length;
		dict.querySelectorAll('button').forEach((b) => (b.disabled = made.length >= 6));
	};
	const moodOf = (w) => (w[w.length - 1] === 'ma' || w.includes('mako') ? 'ask' : w.includes('raku') || w[0] === 'pe' ? 'angry' : w.includes('pumo') || w.includes('miro') ? 'sad' : 'glad');
	const words = () => {
		const seen = new Set(START);
		heard().forEach((k) => (PHRASE[k] || []).forEach(([, w]) => split(w).forEach((x) => WORDS[x] && seen.add(x))));
		const ids = Object.keys(WORDS), mine = ids.filter((w) => seen.has(w));
		count.textContent = mine.length === ids.length ? `هر ${fa(ids.length)} کلمهٔ زبانش را بلدی!` : `${fa(mine.length)} کلمه از ${fa(ids.length)} تا را بلدی. بقیه را وقتی یاد می‌گیری که خودش بگوید.`;
		dict.innerHTML = '';
		mine.forEach((w) => {
			const li = h(`<li><button type="button">${parts(w)}</button></li>`);
			li.firstChild.addEventListener('click', () => { made.push(w); sentence(); speakOut(w, 'calm', [li.querySelector('.bw-w')]); });
			dict.append(li);
		});
		sentence();
	};
	sayIt.addEventListener('click', () => speakOut(made.join(' '), moodOf(made), [...line.querySelectorAll('.bw-w')]));
	wipe.addEventListener('click', () => { made = []; sentence(); });
	$$('[data-rule]').forEach((b) => { const w = b.dataset.rule; b.insertAdjacentHTML('afterbegin', `<span class="bw-words__l">${parts(w)}</span>`); b.addEventListener('click', () => speakOut(w, moodOf(split(w)), [...b.querySelectorAll('.bw-w')])); });
	more.addEventListener('click', () => { all = true; book(); });
	addEventListener('kmpr:gapo-heard', ({ detail: k }) => { book(); words(); if (k === 'nino') abc(); });
	abc();
	book();
	words();
	new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; learnt(); o.disconnect(); }, { threshold: 0.4 }).observe($('.bw-abc'));
	$('[data-photo]').addEventListener('click', async (e) => {
		const b = e.currentTarget;
		b.disabled = true;
		try { await share(await photo(input.value.trim(), syl)); } catch (err) { /* the visitor closed the share sheet */ }
		b.disabled = false;
	});

	/* ---------- dance ---------- */
	const stage = $('[data-stage]'), star = $('[data-star]'), px = star.querySelector('.kc-px'), box = $('[data-moves]');
	let sx = 0;
	const width = () => Math.max(0, (stage.clientWidth - 24) / 3 - 40), put = (v) => { sx = v; star.style.transform = `translateX(${v}px)`; };
	const show = (f, joy = false) => { px.dataset.face = f; px.toggleAttribute('data-joy', joy); };
	const d = dancer({ el: star, px, face: show, get: () => sx, set: put, room: width });
	put(width() / 2);
	show('front', true);
	let wish = '', dancing = false, near = false;
	const party = async (name) => {
		wish = name || '';
		d.stop();
		if (dancing || calm) return;
		dancing = true;
		do { const n = wish; wish = ''; await d.move(n); } while (wish || (music.on && near && !document.hidden && !root.classList.contains('is-hushed')));
		dancing = false;
		d.stand();
		mark('');
	};
	const mark = (n = star.dataset.move) => [...box.children].forEach((b) => b.classList.toggle('is-on', b.dataset.m === n));
	new MutationObserver(() => dancing && mark()).observe(star, { attributes: true, attributeFilter: ['data-move'] });
	stage.addEventListener('kmpr:bibo-move', (e) => party(e.detail)); // for tests: strolls and rests have no button
	d.names.forEach((n) => { const b = h(`<button type="button" data-m="${n}">${MOVES[n] || n}</button>`); b.addEventListener('click', () => { party(n); mark(n); }); box.append(b); });
	new IntersectionObserver((e) => { near = e[0].isIntersecting; if (near && music.on) party(); }).observe(stage);
	addEventListener('kmpr:hub-music', (e) => e.detail.on && near && party());
	addEventListener('kmpr:hub-hush', (e) => !e.detail && music.on && near && party());
	addEventListener('resize', () => !dancing && put(Math.min(sx, width())), { passive: true });
	hubMusic(root);

	/* ---------- museum ---------- */
	const wall = $('[data-faces]');
	const frames = () => {
		const seen = seenActs();
		wall.innerHTML = '';
		for (const [k, [name, f, arm]] of Object.entries(FACES)) {
			const ok = seen.includes(k), li = h(`<li>${ok ? `<button type="button" class="bw-face" data-k="${k}"><span class="bw-face__p">${face(f)}${arm && ARMS[arm] ? `<span class="is-${arm}">${ARMS[arm]()}</span>` : ''}</span><b>${name}</b></button>` : '<span class="bw-face is-none"><span class="bw-face__p">؟</span><b>هنوز ندیده‌ای</b></span>'}</li>`);
			if (ok) li.firstChild.addEventListener('click', () => him.dispatchEvent(new CustomEvent('kmpr:gapo-do', { detail: k })));
			wall.append(li);
		}
		const n = Object.keys(FACES).filter((k) => seen.includes(k)).length, all = Object.keys(FACES).length;
		$('[data-faces-n]').textContent = n === all ? 'همه را دیده‌ای! دست بزن به هر قاب تا دوباره اجرا کند.' : `${fa(n)} از ${fa(all)} تا را دیده‌ای.`;
	};
	frames();
	addEventListener('kmpr:gapo-seen', frames);

	/* ---------- garden: one can of water a day ---------- */
	const TKEY = 'kmpr_bibo_tree', today = () => { const t = new Date(); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; };
	const tree = () => { let o = {}; try { o = JSON.parse(read(TKEY)) || {}; } catch (e) { /* a new seed */ } return { n: Math.max(0, Math.min(7, Number(o.n) || 0)), day: o.day || '' }; };
	const pot = $('[data-pot]'), water = $('[data-water]');
	const grow = () => {
		const t = tree(), wet = t.day === today();
		pot.innerHTML = plant(t.n);
		pot.setAttribute('aria-label', `گلدان بیبو، روز ${fa(t.n)}`);
		$('[data-tree-t]').textContent = TREE[t.n] + (t.n === 7 ? '' : wet ? ' فردا دوباره سر بزن.' : '');
		water.hidden = t.n === 7;
		water.disabled = wet;
		water.textContent = wet ? 'امروز آب خورده' : 'آبش بده';
	};
	water.addEventListener('click', async () => {
		const t = tree();
		if (t.day === today() || t.n >= 7) return;
		water.disabled = true;
		voice((f) => f.play('splash', { vol: 0.12 }));
		if (!calm) { pot.classList.add('is-wet'); await new Promise((r) => setTimeout(r, 900)); pot.classList.remove('is-wet'); }
		write(TKEY, JSON.stringify({ n: t.n + 1, day: today() }));
		grow();
		if (!calm) pot.firstChild.animate([{ transform: 'scale(1.06,.9)' }, { transform: 'scale(.97,1.06)' }, { transform: 'none' }], 420);
		const say = him.querySelector('[data-gapo-say]');
		if (say.hidden) { bubble(say, any(['yum', 'huh']), false); setTimeout(() => (say.hidden = true), 2200); }
	});
	grow();
}

/* ---------- a picture of the name, for stories: 1080 × 1350 ---------- */
async function photo(name, syl) {
	await loadFont();
	const c = document.createElement('canvas'), x = c.getContext('2d');
	c.width = 1080;
	c.height = 1350;
	const box = (col, ...a) => { x.fillStyle = col; x.fillRect(...a); };
	box('#5b3a22', 0, 0, 1080, 1350);
	box('#05070f', 50, 50, 980, 1250);
	box('#1f4a36', 70, 70, 940, 1210);
	for (let i = 0; i < 26; i++) box('rgb(255 255 255 / 0.035)', 90 + ((i * 263) % 820), 100 + ((i * 397) % 1120), 90, 10);
	const k = Math.floor(Math.min(24, 860 / (syl.length * 6 - 1))), w = (syl.length * 6 - 1) * k;
	syl.forEach((s, i) => {
		const t = document.createElement('div');
		t.innerHTML = letter(s);
		x.save();
		x.translate(540 - w / 2 + i * 6 * k, 430 - 3.5 * k);
		x.scale(k, k);
		x.fillStyle = '#fff';
		x.fill(new Path2D(t.querySelector('path').getAttribute('d')));
		x.restore();
	});
	x.textAlign = 'center';
	x.direction = 'rtl';
	x.fillStyle = '#ffd98a';
	x.font = `900 76px ${FONT}`;
	x.fillText(name || 'بیبو', 540, 230, 860);
	x.fillStyle = '#cfe6d8';
	x.font = `700 44px ${FONT}`;
	x.fillText(spoken(syl), 540, 700, 860);
	const sym = document.getElementById('kc-gapo-c').innerHTML, img = new Image();
	img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="320" height="320">${sym}</svg>`);
	await img.decode();
	box('#05070f', 70, 1120, 940, 12);
	x.drawImage(img, 380, 802, 320, 320);
	x.fillStyle = '#fff';
	x.font = `900 48px ${FONT}`;
	x.fillText('اسم من به زبان بیبو', 540, 1200);
	x.fillStyle = '#ffd98a';
	x.font = `700 36px ${FONT}`;
	x.fillText('kmpr.ir/games', 540, 1254);
	return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
async function share(blob) {
	const file = new File([blob], 'bibo.png', { type: 'image/png' });
	if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] });
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = 'bibo.png';
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
