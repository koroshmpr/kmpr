/**
 * «پاسور»: who sits where, the first question of the sheet, and the lobby of a table for three or four.
 * «slot» = a place seen from me: 0 me, then to the right, in the order of the turns.
 */
import { playerAvatar } from '../../lib/match.js';
import { chairsHtml, mixHtml } from '../../lib/chairs.js';
import { esc, fa } from '../../lib/util.js';
import { FULL } from '../pasur-rules.js';
import { suitIcon } from '../pasur-art.js';

export const POS = { 2: ['me', 'top'], 3: ['me', 'right', 'left'], 4: ['me', 'right', 'top', 'left'] };
export const NAMES = { 2: ['تو', 'ربات'], 3: ['تو', 'حریف راست', 'حریف چپ'], 4: ['تو', 'حریف راست', 'یارت', 'حریف چپ'] };
export const SIZE = { two: 2, three: 3, four: 4 };
export const WAY = { 2: 'two', 3: 'three', 4: 'four' };
/** The slot that keeps the pile of a side: every player the own one; in fours the rivals' pile lies at the right. */
export const keeperOf = (n, slot) => (n === 4 ? slot & 1 : slot);

export const LENS = [[1, 'یک دست'], [FULL, `تا ${fa(FULL)} امتیاز`]];
export const HELPS = [[1, 'روشن'], [0, 'خاموش']];
export const OPTIONS = [
	{ key: 'len', label: 'بازی تا کجا؟', choices: LENS, value: 1, online: true },
	{ key: 'help', label: 'کمک', choices: HELPS, value: 1, online: true, note: 'روشن: کارت‌هایی که می‌توانی برداری دیده می‌شوند. خاموش: خودت باید حواست باشد.' },
];

/* pictures of the first question (viewBox 10 0 100 72): people around a carpet */
const back = (x, y, r, c) => `<rect x="${x - 4.5}" y="${y - 6.5}" width="9" height="13" rx="1" fill="${c}" stroke="#3a0f14" stroke-width="1.4" transform="rotate(${r} ${x} ${y})"/>`;
const head = (x, y, skin, hair, shirt) => `<path d="M${x - 11} ${y + 21}c0-8 4-12 11-12s11 4 11 12z" fill="${shirt}"/><circle cx="${x}" cy="${y}" r="8.5" fill="${skin}"/><path d="M${x - 9} ${y}c-1-9 3-12 9-12s10 3 9 12c-2-4-4-5-9-5s-7 1-9 5z" fill="${hair}"/>`;
const cloth = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#94202f" stroke="#1c2748" stroke-width="3"/><rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" fill="none" stroke="#f0b94a" stroke-width="1" stroke-dasharray="2.5 2"/>`;
const mine = '<path d="M44 72c0-9 6-13 16-13s16 4 16 13z" fill="#f0b94a"/>';
const PIC2 = `${cloth(38, 34, 44, 27)}${head(25, 32, '#e9b48c', '#2b1d18', '#f0b94a')}${head(95, 32, '#c98d62', '#5b2f1c', '#cfe3f2')}${back(52, 47, -8, '#fffaf0')}${back(61, 48, 5, '#fffaf0')}${back(70, 47, -4, '#fffaf0')}`;
const PIC3 = `${cloth(35, 31, 50, 26)}${head(28, 20, '#c98d62', '#1d1a26', '#cfe3f2')}${head(92, 20, '#e9b48c', '#5b2f1c', '#f3a9b4')}${back(51, 43, -8, '#fffaf0')}${back(60, 44, 4, '#fffaf0')}${back(69, 43, -4, '#fffaf0')}${mine}`;
const PIC4 = `${head(60, 13, '#f0c29c', '#7a3b1d', '#f0b94a')}${cloth(37, 32, 46, 25)}${head(23, 35, '#c98d62', '#1d1a26', '#9cc0e6')}${head(97, 35, '#e9b48c', '#5b2f1c', '#9cc0e6')}${back(51, 44, -8, '#fffaf0')}${back(60, 45, 4, '#fffaf0')}${back(69, 44, -4, '#fffaf0')}${mine}`;
const ways = {
	title: 'سر کدام میز؟',
	quick: ['همین حالا یک میز پیدا کن', 'سر میزی می‌نشینی که منتظر بازیکن است. اگر نباشد، میز تازه‌ای باز می‌شود.', 'میز پیدا کن'],
	invite: ['با دوستانم', 'میز می‌سازی، لینکش را می‌فرستی و هر وقت دو نفر یا بیشتر شدید شروع می‌کنی.', 'میز بساز'],
};
const more = (n) => ({
	ways,
	look: {
		ai: ['با ربات', n === 3 ? 'دو حریف ربات‌اند. سختی‌شان را خودت انتخاب می‌کنی.' : 'یارت و دو حریف ربات‌اند. سختی‌شان را خودت انتخاب می‌کنی.', 'انتخاب سختی'],
		online: ['آنلاین با آدم واقعی', `دو ${n === 3 ? 'یا سه' : 'تا چهار'} نفر سر یک میز؛ جای خالی را ربات پر می‌کند.`, 'ساختن یا پیدا کردن میز'],
	},
	room: { engine: `pasur${n}`, path: `/pasur${n}`, lobby: lobbyHtml },
});
export const VARIANTS = [
	{ id: 'two', title: 'دونفره', desc: 'تو و یک حریف؛ شش دور کارت.', go: 'دونفره بازی می‌کنم', color: '#94202f', pic: PIC2 },
	{ id: 'three', title: 'سه‌نفره', desc: 'هر کس برای خودش؛ چهار دور کارت.', go: 'سه‌نفره بازی می‌کنم', color: '#1f6f72', pic: PIC3, ...more(3) },
	{ id: 'four', title: 'چهارنفره', desc: 'تو و یارت مقابل دو حریف؛ کارت‌هایتان روی هم جمع می‌شود.', go: 'چهارنفره بازی می‌کنم', color: '#26386f', pic: PIC4, ...more(4) },
];

/** Lobby of a table: chairs around me (`kit` = top, heading, invite from lib/match.js). */
function lobbyHtml(v, kit) {
	const s = v.state;
	const n = v.players.length;
	const size = v.engine === 'pasur3' ? 3 : 4;
	const mid = [1, 0, 3, 2].map(suitIcon).join('');
	const chair = (slot) => {
		const c = (v.seat + slot) % 3;
		const p = v.players.find((x) => x.seat === c);
		const place = slot === 2 ? 3 : slot;
		if (p) return `<div class="hk-chair hk-chair--${place} is-t${slot}">${playerAvatar(slot ? p : 'me', 44)}<b>${esc(p.nick)}</b><small>${slot ? 'حریف' : 'تو'}</small></div>`;
		return `<button type="button" class="hk-chair hk-chair--${place} is-t${slot} is-free" data-tb="seat" data-c="${c}"><i aria-hidden="true">+</i><b>اینجا می‌نشینم</b><small>حریف: ربات</small></button>`;
	};
	const pick = (key, label, list, now) => `<div class="flex items-center justify-between gap-3 flex-wrap"><span class="text-sm font-bold text-slate-300">${label}</span><div class="flex gap-1.5" role="group" aria-label="${label}">${list.map(([t, l]) => `<button type="button" class="hk-target" data-tb="${key}" data-t="${t}" aria-pressed="${now === t}">${l}</button>`).join('')}</div></div>`;
	return `${kit.top}
		${kit.heading(v.public && n < 2 ? 'منتظر بازیکن…' : 'میز پاسور', size === 3 ? 'هر کس برای خودش بازی می‌کند. جای خالی را ربات پر می‌کند.' : 'روبه‌رویی‌ها با هم یارند. جای خالی را ربات پر می‌کند.')}
		${size === 3 ? `<div class="hk-chairs" data-n="3">${[1, 2, 0].map(chair).join('')}<span class="hk-chairs__mid" aria-hidden="true">${mid}</span></div>` : chairsHtml(v, mid)}
		<p class="mxm-err" data-mx-err role="alert"></p>
		${v.host ? `<div class="mxm-opts">${pick('len', 'بازی تا کجا؟', LENS, s.len)}${pick('help', 'کمک', HELPS, Number(s.help))}</div>` : `<p class="mxm-sub">${s.len === FULL ? `بازی تا ${fa(FULL)} امتیاز` : 'یک دست'}، ${Number(s.help) ? 'کمک روشن' : 'بدون کمک'}</p>`}
		${
			s.go
				? '<p class="mxm-sub" role="status">میز پر شد؛ بازی همین حالا شروع می‌شود…</p>'
				: v.host
					? `<button type="button" class="mxm-go" data-tb="start"${n < 2 ? ' disabled' : ''}>${n < 2 ? 'منتظر نفر دوم…' : n < size ? `شروع با ${fa(n)} نفر و ${size - n > 1 ? fa(size - n) : 'یک'} ربات` : 'شروع بازی'}</button>`
					: `<p class="mxm-sub" role="status">هر وقت ${esc(v.players[0].nick)} شروع را بزند، بازی شروع می‌شود.</p>`
		}
		${size === 3 ? '' : mixHtml(v)}
		${kit.invite}
		${n < 2 ? '<button type="button" class="mxm-small" data-tb="bots">تا بیایند با ربات‌ها بازی می‌کنم</button>' : ''}
		<button type="button" class="mxm-small" data-mx="cancel">از این میز می‌روم</button>`;
}

/** One rival at the table (`slot` > 0). The one who keeps the pile of a side has it beside the picture. */
export const seatHtml = (n, slot) => `<div class="ps-seat ps-seat--${POS[n][slot]}" data-seat="${slot}">
		<span class="ps-who"><span class="ps-av" data-av></span><span class="ps-nm"><b data-name></b><small data-sub></small></span></span>
		<span class="ps-backs" data-backs aria-hidden="true"></span>
		${keeperOf(n, slot) === slot ? `<span class="ps-got" data-got="${slot}"></span>` : ''}
	</div>`;
