/**
 * What only the hub has: «بیبو» on the running board, the stage of «چه بازی‌ای بسازیم؟», its music and the chat of the lobby.
 * Loaded by hub.js where one of them is on the page and preloaded by inc/games-pwa.php; a game page never fetches it.
 */
import { askStage } from './lib/ask-stage.js';
import { gapo } from './lib/gapo.js';
import { hubMusic } from './lib/hub-music.js';
import { lobbyChat } from './lib/lobby-chat.js';

export function initStage() {
	const $ = (s) => document.querySelector(s);
	lobbyChat();
	gapo($('[data-parade]'));
	askStage($('#suggest'));
	hubMusic($('[data-arcade-hub]'));
}
