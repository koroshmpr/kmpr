/**
 * What every Game Center page runs. games-js.js puts all of this (and what it imports) into one file;
 * a module that only some pages need stays out of here and is loaded with import().
 */
import './lib/audio-wake.js'; // first: it watches every AudioContext
export { loaderHTML } from './lib/loader.js';
export { initPwa } from './pwa.js';
export { ENGINE_LOADERS } from './catalog.js';
export { createShell } from './shell.js';
export { initHub } from './hub.js';
export { initFeedback } from './lib/feedback.js';
import './lib/fav.js';
import './lib/share.js'; // «فرستادن بازی برای دوست»
import './lib/canvas.js'; // small, and most games want them
import './lib/fx.js';
import './lib/waiting.js';
import './lib/nicknames.js';
