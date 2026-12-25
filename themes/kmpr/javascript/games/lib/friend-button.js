/**
 * «دوست شویم» beside a player: the only thing a game, a table or the lobby has to call. The button itself, its states and
 * the request live with the accounts (javascript/account/doors.js); accounts or friends off, a guest, myself → nothing.
 *
 * `player` = the public id every list and room view carries (never the full one).
 * opts: name (for the label), mini (an icon only), named (the name on the button), member (not for visitors without an account),
 * play (friends: «دعوت به بازی»), again (game id; friends: «یک دست دیگر»).
 */
export const friendSlot = (player, opts = {}) => (window.kmprFriends && window.kmprFriends.slot ? window.kmprFriends.slot(player, opts) : '');

/** My friends beside the link of a room that waits, each with «دعوت» and then what became of it. `view` = room or table. */
export const inviteSlot = (view) => (window.kmprFriends && window.kmprFriends.box && view.code ? window.kmprFriends.box({ game: view.game, code: view.code, here: (view.players || []).filter((p) => !p.left).map((p) => p.player) }) : '');

/** End of an online match: everybody who sat with me, from the view of a room or a table ({ seat, players: [{ seat, nick, player }] }).
 *  A friend who has left the room gets «یک دست دیگر»; for the others the game has its own button. */
export const friendRow = (view) => {
	const others = ((view && view.players) || []).filter((p) => p.seat !== view.seat);
	const html = others.map((p) => friendSlot(p.player, { name: p.nick, named: others.length > 1, again: p.left || p.online === false ? view.game : 0 })).join('');
	return html && `<div class="ka-rivals">${html}</div>`;
};
