/**
 * «دوست شویم» beside a player: the only thing a game, a table or the lobby has to call. The button itself, its states and
 * the request live with the accounts (javascript/account/doors.js); accounts or friends off, a guest, myself → nothing.
 *
 * `player` = the public id every list and room view carries (never the full one).
 * opts: name (for the label), mini (an icon only), named (the name on the button), member (not for visitors without an account).
 */
export const friendSlot = (player, opts = {}) => (window.kmprFriends && window.kmprFriends.slot ? window.kmprFriends.slot(player, opts) : '');

/** End of an online match: everybody who sat with me, from the view of a room or a table ({ seat, players: [{ seat, nick, player }] }). */
export const friendRow = (view) => {
	const others = ((view && view.players) || []).filter((p) => p.seat !== view.seat);
	const html = others.map((p) => friendSlot(p.player, { name: p.nick, named: others.length > 1 })).join('');
	return html && `<div class="ka-rivals">${html}</div>`;
};
