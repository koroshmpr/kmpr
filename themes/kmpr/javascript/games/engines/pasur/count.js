/**
 * «پاسور»: the end of a hand. First the player leafs through the own cards and the points come up with them (`leaf`), then
 * everybody's points stand side by side (`sheet`). «حالا بشمر» does the rest at once. Online `left()` says how many ms there are;
 * when they are over the count finishes by itself and the sheet closes, so nobody waits for a slow counter.
 */
import { esc, fa, listeners } from '../../lib/util.js';
import * as R from '../pasur-rules.js';
import { cardFace, suitIcon } from '../pasur-art.js';

const mini = (c, cls = '') => `<i class="ps-mini ps-x${R.suitOf(c)}${c === R.C2 || c === R.D10 ? ' is-gem' : ''}${cls}">${cardFace(c)}</i>`;
const SEVEN = 'هفت خاج';
const word = (t) => `<i class="ps-mini ps-mini--w">${t}</i>`;
/** Points a card brings by itself. */
const pointsOf = (c) => (c === R.C2 ? R.PTS.c2 : c === R.D10 ? R.PTS.d10 : R.rankOf(c) === R.A ? R.PTS.ace : R.rankOf(c) === R.J ? R.PTS.jack : 0);

export function createCount(over, { api, calm }) {
	const L = listeners();
	let now = null; // { next(), rush(), done } of what is open
	const open = (html) => {
		over.innerHTML = html;
		over.hidden = false;
		over.scrollTop = 0;
	};
	const close = () => {
		if (now) now.stop();
		now = null;
		over.hidden = true;
		over.innerHTML = '';
	};

	/** cards = my cards in the order they came · surs = my surs that count · mine = whose cards («برگ‌هایت» / «برگ‌های تو و یارت») */
	const leaf = ({ cards, surs, team, left }) =>
		new Promise((ok) => {
			open(`<div class="ps-count" role="dialog" aria-label="شمردن کارت‌ها">
				<div class="ps-count__top"><h3>${team ? 'کارت‌های تو و یارت' : 'کارت‌هایت را بشمر'}</h3><p><b data-sum>${fa(0)}</b> امتیاز</p></div>
				<button type="button" class="ps-count__stage" data-flip aria-label="کارت بعدی"><span class="ps-count__pile" data-pile><i></i></span><span class="ps-count__open" data-open></span><span class="ps-count__tip" data-tip>${api.touch ? 'بزن یا انگشتت را بکش' : 'کلیک کن یا کلید فاصله را بزن'}</span></button>
				<div class="ps-count__clubs" data-clubs aria-hidden="true">${`<span>${suitIcon(R.CLUB)}</span>`.repeat(R.CLUBS)}</div>
				<div class="ps-count__finds" data-finds></div>
				<button type="button" class="ps-btn" data-fast><span>حالا بشمر</span></button>
			</div>`);
			const q = (n) => over.querySelector(`[data-${n}]`);
			const [pile, openEl, clubsEl, finds, sumEl] = ['pile', 'open', 'clubs', 'finds', 'sum'].map(q);
			let i = 0;
			let sum = 0;
			let clubs = 0;
			let hold = 0;
			let ended = false;
			const ids = new Set();
			const later = (ms, fn) => {
				const id = setTimeout(() => (ids.delete(id), fn()), ms);
				ids.add(id);
			};
			const bump = (el) => !calm && el.animate && el.animate({ scale: [1, 1.35, 1] }, { duration: 260 });
			const add = (p, text, quiet) => {
				sum += p;
				sumEl.textContent = fa(sum);
				bump(sumEl);
				if (quiet) return;
				// one at a time; the seven clubs say it at their own row
				const at = text === SEVEN ? clubsEl : q('flip');
				at.querySelectorAll('.ps-count__pop').forEach((x) => x.remove());
				const pop = document.createElement('em');
				pop.className = 'ps-count__pop';
				pop.innerHTML = `<b dir="ltr">+${fa(p)}</b>${text ? ` ${text}` : ''}`;
				at.appendChild(pop);
				later(900, () => pop.remove());
				api.sfx('coin');
			};
			const find = (html) => {
				finds.insertAdjacentHTML('beforeend', html);
				bump(finds.lastElementChild);
			};
			const thin = () => pile.style.setProperty('--h', Math.ceil((cards.length - i) / 5));
			const flip = (quick = false) => {
				if (ended || i >= cards.length) return;
				if (i === 0) q('tip').hidden = true;
				const c = cards[i++];
				thin();
				pile.classList.toggle('is-empty', i >= cards.length);
				openEl.insertAdjacentHTML('beforeend', mini(c));
				const el = openEl.lastElementChild;
				el.style.rotate = `${((c * 37) % 9) - 4}deg`;
				el.style.translate = `${((c * 13) % 7) - 3}px ${((c * 29) % 7) - 3}px`;
				while (openEl.children.length > 5) openEl.firstElementChild.remove();
				if (!calm && el.animate) el.animate({ transform: ['translateX(-104%) rotateY(85deg)', 'none'] }, { duration: quick ? 90 : 190, easing: 'ease-out' });
				const p = pointsOf(c);
				if (R.suitOf(c) === R.CLUB) {
					const at = clubsEl.querySelectorAll('span')[clubs] || clubsEl.appendChild(Object.assign(document.createElement('span'), { innerHTML: suitIcon(R.CLUB) }));
					at.classList.add('is-on');
					bump(at);
					clubs++;
					if (clubs === R.CLUBS) {
						clubsEl.classList.add('is-seven');
						add(R.PTS.clubs, SEVEN, quick);
					}
				}
				if (p) {
					find(mini(c));
					add(p, '', quick);
				}
				if (!quick || i % 2) api.sfx('card_turn');
				if (i >= cards.length) later(quick ? 120 : 520, last);
			};
			/** The surs lie across the pile: they come last. */
			const last = () => {
				if (ended) return;
				stopHold();
				if (surs) {
					find(`<span class="ps-count__sur">${fa(surs)} سور</span>`);
					add(surs * R.PTS.sur, 'سور');
				}
				later(surs ? 1050 : 650, end);
			};
			const end = () => {
				if (ended) return;
				ended = true;
				stop();
				ok(sum);
			};
			let rushing = false;
			const rush = () => {
				if (rushing || ended) return;
				rushing = true;
				stopHold();
				const btn = q('fast');
				if (btn) btn.disabled = true;
				if (calm) return end();
				const gap = Math.max(22, Math.min(60, 640 / Math.max(1, cards.length - i)));
				const go = () => {
					flip(true);
					if (i < cards.length) later(gap, go);
				};
				if (i < cards.length) go();
			};
			const stopHold = () => (clearInterval(hold), (hold = 0));
			const watch = setInterval(() => left() < 7600 && rush(), 250);
			const stop = () => {
				clearInterval(watch);
				stopHold();
				ids.forEach(clearTimeout);
				ids.clear();
				L.off();
			};
			// a tap turns one card; a finger that is drawn along turns one per bit of way; held still, they run
			const stage = q('flip');
			let from = null;
			L.on(stage, 'pointerdown', (e) => {
				if (rushing || e.button) return;
				from = { x: e.clientX, y: e.clientY, n: 0, id: e.pointerId };
				try {
					stage.setPointerCapture(e.pointerId);
				} catch (err) {
					/* synthetic pointer */
				}
				flip();
				stopHold();
				hold = setInterval(() => from && !from.n && flip(), 210);
			});
			L.on(stage, 'pointermove', (e) => {
				if (!from || rushing || e.pointerId !== from.id) return;
				const way = Math.floor(Math.hypot(e.clientX - from.x, e.clientY - from.y) / 26);
				if (way < 1) return;
				from.x = e.clientX;
				from.y = e.clientY;
				from.n += way;
				flip();
			});
			const up = () => ((from = null), stopHold());
			['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => L.on(stage, t, up));
			L.on(stage, 'click', (e) => e.detail === 0 && !rushing && flip()); // keyboard
			L.on(q('fast'), 'click', rush);
			now = { next: () => !rushing && flip(), stop, kind: 'leaf' };
			thin();
			if (!api.touch) stage.focus({ preventScroll: true });
		});

	/**
	 * cols: [{ name, av, r, pts }] first mine · cl = column that got the clubs, or -1 · title, lines[] (small texts), full, next
	 */
	const sheet = ({ cols, cl, title, lines, full, next, left }) =>
		new Promise((ok) => {
			const P = R.PTS;
			const cell = (p, note = '') => `<td class="${p ? '' : 'is-nil'}"><b>${fa(p)}</b>${note ? `<small>${note}</small>` : ''}</td>`;
			const row = (i, icon, name, note, f) => `<tr style="--i:${i}"${i ? '' : ' class="is-clubs"'}><th scope="row"><span>${icon}<span>${name}${note ? ` <small>${note}</small>` : ''}</span></span></th>${cols.map((c, k) => cell(...f(c.r, k))).join('')}</tr>`;
			open(`<div class="ps-sheet" role="dialog" aria-label="امتیازهای این دست" data-n="${cols.length}">
				<div class="ps-sheet__top"><h3>${title}</h3>${lines.map((t) => `<p>${t}</p>`).join('')}</div>
				<table><thead><tr><th scope="col"><span class="sr-only">امتیاز</span></th>${cols.map((c) => `<th scope="col"><span class="ps-sheet__who"><span class="ps-sheet__av">${c.av}</span><b>${esc(c.name)}</b></span></th>`).join('')}</tr></thead><tbody>
					${row(0, `<i class="ps-mini ps-mini--s">${suitIcon(R.CLUB)}</i>`, 'خاج‌ها', cols.length > 2 ? 'هفت امتیاز' : 'هفت تا یا بیشتر', (r, k) => [k === cl ? P.clubs : 0, `${fa(r[0])} خاج`])}
					${row(1, mini(R.D10), 'ده خشت', '', (r) => [r[2] * P.d10])}
					${row(2, mini(R.C2), 'دو خاج', '', (r) => [r[1] * P.c2])}
					${row(3, word('آس'), 'آس‌ها', 'هر کدام یک', (r) => [r[3]])}
					${row(4, word('J'), 'سربازها', 'هر کدام یک', (r) => [r[4]])}
					${row(5, word('سور'), 'سورها', 'هر کدام پنج', (r) => [r[5] * P.sur, r[5] ? `${fa(r[5])} سور` : ''])}
				</tbody><tfoot><tr style="--i:6"><th scope="row">جمع این دست</th>${cols.map((c) => `<td>${fa(c.r[6])}</td>`).join('')}</tr>
					${full ? `<tr class="is-all" style="--i:7"><th scope="row">کل بازی، تا ${fa(R.FULL)}</th>${cols.map((c) => `<td>${fa(c.pts)}</td>`).join('')}</tr>` : ''}</tfoot></table>
				<button type="button" class="ps-btn" data-next><span>${next}</span></button>
			</div>`);
			let ended = false;
			const ids = [];
			const end = () => {
				if (ended) return;
				ended = true;
				stop();
				ok();
			};
			const watch = setInterval(() => left() < 0 && end(), 250);
			const stop = () => {
				clearInterval(watch);
				ids.forEach(clearTimeout);
				L.off();
			};
			// the clubs of the one who got their points fly up and lie round the picture
			const crown = () => {
				const td = over.querySelectorAll('.is-clubs td')[cl];
				const av = over.querySelectorAll('.ps-sheet__av')[cl];
				if (!td || !av) return;
				const a = td.getBoundingClientRect();
				const b = av.getBoundingClientRect();
				const far = b.width * 0.62;
				for (let i = 0; i < R.CLUBS; i++) {
					const w = ((-180 + (i * 180) / (R.CLUBS - 1)) * Math.PI) / 180;
					const el = document.createElement('i');
					el.innerHTML = suitIcon(R.CLUB);
					const [x, y] = [Math.cos(w) * far, Math.sin(w) * far];
					el.style.transform = `translate(${x}px, ${y}px) rotate(${(w * 180) / Math.PI + 90}deg)`;
					av.appendChild(el);
					if (!calm && el.animate) el.animate({ transform: [`translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(.3)`, `translate(${x * 1.5}px, ${y * 1.5 - 8}px) scale(1.2)`, el.style.transform], opacity: [0, 1, 1] }, { duration: 620, delay: i * 70, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'backwards' });
				}
				api.sfx([392, 494, 587].map((f, i) => ['triangle', f, f, 0.35, 0.07, i * 0.09]));
			};
			if (cl >= 0) ids.push(setTimeout(crown, calm ? 0 : 520));
			L.on(over, 'click', (e) => e.target.closest('[data-next]') && end());
			now = { next: end, stop, kind: 'sheet' };
			if (!api.touch) over.querySelector('[data-next]').focus({ preventScroll: true });
		});

	return {
		leaf,
		sheet,
		close,
		/** Space, Enter or an arrow. */
		next: () => now && now.next(),
		get kind() {
			return now ? now.kind : '';
		},
	};
}
