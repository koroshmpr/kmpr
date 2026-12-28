/**
 * «استایل روز» — «بیبو» and «نینو» at the shop window: two small figures beside the doll on the first page and while waiting.
 * A side joke, never the subject: they come once per visit of a page, talk, and fall silent. Coffee is only mentioned in some of the
 * stories, as a wish of theirs, at most once a day, and nothing waits for an answer. Story rules: BIBO-STORY.md.
 */
const blob = (body, dark, legs, leaf, extra) => `<svg viewBox="-2 -5 28 31" aria-hidden="true"><defs><radialGradient id="bb${body.slice(1)}" cx=".3" cy=".2" r="1"><stop stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7b2f6f" stop-opacity=".32"/></radialGradient></defs>
	<ellipse cx="12" cy="24.500" rx="10" ry="1.500" fill="#6d4684" opacity=".2"/><g class="lg"><rect x="4" y="19.500" width="5.500" height="4.500" rx="2" fill="${legs}"/><rect x="14.500" y="19.500" width="5.500" height="4.500" rx="2" fill="${legs}"/></g>
	<g class="bd">${leaf}<rect x="1" y="2.500" width="22" height="18" rx="5" fill="${body}"/><rect x="1" y="2.500" width="22" height="18" rx="5" fill="url(#bb${body.slice(1)})"/><g class="ey"><rect x="4.500" y="6.500" width="6" height="7" rx="2.600" fill="#fff"/><rect x="13.500" y="6.500" width="6" height="7" rx="2.600" fill="#fff"/><g class="pu"><rect x="6.500" y="8" width="3.400" height="4.400" rx="1.600" fill="#3b2540"/><rect x="15.500" y="8" width="3.400" height="4.400" rx="1.600" fill="#3b2540"/><circle cx="8.900" cy="9.200" r=".8" fill="#fff"/><circle cx="17.900" cy="9.200" r=".8" fill="#fff"/></g></g><ellipse cx="4.800" cy="15.500" rx="1.700" ry="1.100" fill="#ff9fb0" opacity=".9"/><ellipse cx="19.200" cy="15.500" rx="1.700" ry="1.100" fill="#ff9fb0" opacity=".9"/><path class="mo" d="M10 15.300q2 2.200 4 0" fill="none" stroke="${dark}" stroke-width="1.100" stroke-linecap="round"/>${extra}</g></svg>`;
export const BIBO = blob('#f4606e', '#7c1a35', '#5fd3c3', '<path d="M12 3C10-1 5-1.500 4.500-4 9-5 12.500-3 12 3Z" fill="#5fd3c3"/>', '<g class="pk"><path d="M1.500 14.500h-3.500v4l2 1.200 1.500-1.200zM22.500 14.500h3.500v4l-2 1.200-1.500-1.200z" fill="#fff3e6"/></g>');
export const NINO = blob('#f9a3bd', '#8a2f58', '#c9a6ee', '<path d="M12 2.500C7-2.500 3-1 4 2 5 4.500 9 4 12 2.500ZM12 2.500C17-2.500 21-1 20 2 19 4.500 15 4 12 2.500Z" fill="#a98ae0"/><circle cx="12" cy="2.300" r="1.700" fill="#8f6fd0"/>', '<path d="M4.200 7.200 2.900 6M5.500 6.200 4.700 4.700M19.800 7.200 21.100 6M18.500 6.200 19.300 4.700" stroke="#8a2f58" stroke-width=".9" stroke-linecap="round"/>');
/** The extra guest in the audience of the catwalk. */
export const biboSeat = `<span class="st-bb is-seat">${BIBO}</span>`;

// [who (b | n), words, what he does]; `c` = label of a way to the coffee page
const STORIES = [
	{ c: 'باشه، قرض می‌دهم', t: [['n', 'بیبو، اون کته رو برام می‌خری؟'], ['b', 'صبر کن جیبامو ببینم…', 'pk'], ['b', 'خالیه.', 'pk'], ['b', 'هی، تو! پول داری قرض بدی؟', 'you']] },
	{ t: [['n', 'گفتی این ماه برام کلاه می‌خری.'], ['b', 'کوروش هنوز حقوقمو نزده.'], ['n', 'ماه قبلم همینو گفتی!', 'mad'], ['b', 'ماه قبلم نزده بود.', 'pk']] },
	{ c: 'یه قهوه مهمون من', t: [['b', 'پیس… بین خودمون باشه.', 'you'], ['b', 'یه قهوه بده بزن، براش یه گیره مو بخرم.', 'you'], ['n', 'چی داری می‌گی؟'], ['b', 'هیچی! هوا خوبه.']] },
	{ t: [['b', 'این پالتو سایز منو داره؟'], ['n', 'تو مکعبی بیبو.'], ['b', 'پس مکعب بیارن.'], ['n', 'مکعب تموم شده.']] },
	{ t: [['n', 'وای، پنجاه درصد تخفیف!', 'hop'], ['b', 'عالیه! نصفش چنده؟'], ['n', 'از کل پول تو بیشتره.'], ['b', 'پس صد درصد بشه برمی‌گردیم.']] },
	{ t: [['b', 'اومده بودم یه چیزی بخرم…'], ['n', 'چی؟'], ['b', 'یادم رفت. تو کی بودی؟'], ['n', 'بیبو!', 'mad']] },
	{ t: [['b', 'منم می‌تونم مدل بشم. نگاه کن.', 'hop'], ['n', 'شبیه جعبه کفشی.'], ['b', 'جعبه کفشِ خوش‌تیپ.', 'hop']] },
	{ c: 'راستش دارم', t: [['n', 'این همه لباس، یکیشم مال ما نیست.'], ['b', 'اونی که داره نگاه می‌کنه شاید پول داشته باشه.', 'you'], ['n', 'زشته بیبو!', 'mad'], ['b', 'فقط پرسیدم…']] },
];
/** Two at the foot of the picture. mem = memory of the game (which story was last, day of the last coffee line). */
export function visit(pic, { mem, save, today, later, coffee = '' }) {
	if (!pic || pic.querySelector('.st-duo')) return;
	const can = coffee && mem.cofDay !== today;
	let k = ((mem.story ?? Math.floor(Math.random() * STORIES.length)) + 1) % STORIES.length;
	while (STORIES[k].c && !can) k = (k + 1) % STORIES.length;
	mem.story = k;
	const s = STORIES[k];
	if (s.c) mem.cofDay = today;
	save();
	const box = document.createElement('div');
	box.className = 'st-duo';
	box.innerHTML = `<div class="st-bb is-b"><p hidden></p>${BIBO}</div><div class="st-bb is-n"><p hidden></p>${NINO}</div>`;
	pic.appendChild(box);
	const el = { b: box.firstChild, n: box.lastChild };
	const on = (fn, ms) => later(() => box.isConnected && fn(), ms);
	let at = 1500;
	s.t.forEach(([w, words, act], i) => {
		on(() => {
			['b', 'n'].forEach((x) => {
				el[x].className = `st-bb is-${x}${x === w ? ` is-talk${act ? ` do-${act}` : ''}` : ''}`;
				el[x].firstChild.hidden = x !== w;
			});
			el[w].firstChild.textContent = words;
		}, at);
		at += 1500 + words.length * 45;
		if (i === s.t.length - 1) on(() => {
			['b', 'n'].forEach((x) => {
				el[x].className = `st-bb is-${x}`;
				el[x].firstChild.hidden = true;
			});
			if (!s.c) return;
			const a = document.createElement('a');
			a.href = coffee;
			a.target = '_blank';
			a.rel = 'noopener nofollow';
			a.className = 'st-loan';
			a.textContent = s.c;
			el.b.appendChild(a);
			on(() => a.remove(), 14000);
		}, at);
	});
}
