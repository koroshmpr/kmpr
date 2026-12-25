/**
 * «می‌رویم به بازی…» on a tapped game card, printed inline in <head> (inc/assets.php) so that even a tap
 * before the deferred bundles have arrived gets its answer.
 */
import { watchGoing } from './games/lib/going';

watchGoing();
