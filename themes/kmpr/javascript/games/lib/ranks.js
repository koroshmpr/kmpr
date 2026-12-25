/** Shared by «پروفایل من» (profile.js) and «رتبه‌ها» (ranks.js). */
import { fa, esc } from './util.js';

/** The board of a game (inc/games-ranks.php). g = entry of the catalog in the page. */
export const boardUrl = (g) => `${g.url.replace(/[^/]+\/?$/, '')}ranks/${g.slug}/`;

/** What stands between a player and the next place. r = row of kmpr_me_rows() (inc/games-me.php). */
export function passText(r) {
	if (r.rank === 1) return r.of > 1 ? 'بالاتر از تو کسی نیست.' : 'هنوز کسی به مبارزه‌ات نیامده.';
	const a = r.above;
	if (!a) return '';
	return a.gap > 0 ? `با <b>${fa(a.gap)}</b> امتیاز بیشتر از <b>${esc(a.nick)}</b> رد می‌شوی.` : `هم‌امتیاز <b>${esc(a.nick)}</b> هستی؛ زودتر از تو به آن رسید.`;
}
