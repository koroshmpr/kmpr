<?php
/**
 * The plans of «بیبو» for /games/coffee/ (coffee-page.php): every visit another one, none twice before all were there.
 * A plan = one <svg data-plan="x"> here, its lines in $plans, its movement under [data-plan="x"] in the page's <style>.
 * Stage: 36 × 34 units, floor at y = 30, one unit = half a pixel of him (he is drawn at 2×). What happens must be told within 0.9 s and
 * then go on in a loop, because the page stays until the donation page has arrived; every moment has to be a whole picture.
 * He talks to the visitor, not to the game: kind and simple, a little cheeky. «نینو» is only spoken of, never shown (BIBO-STORY.md).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Pixel rows repeated along the floor, wider than any screen. */
$row = function ($step, $shape, $from = -400) {
    for ($x = $from, $d = ''; $x < 480; $x += $step) {
        $d .= 'M' . $x . ' ' . $shape;
    }
    return $d;
};
$body  = '<path fill="#38e0c8" d="M4 0h2v2h-2zM1 9h2v1h-2zM7 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/>';
$cheek = '<path class="blush" fill="#ff8f98" d="M.3 6.6h1.4v.7h-1.4zM8.3 6.6h1.4v.7h-1.4z"/>';
$smile = '<path fill="#7c1220" d="M3.7 6.7h.5v.4h-.5zM4.2 7.1h1.6v.4h-1.6zM5.8 6.7h.5v.4h-.5z"/>';
$white = '<path fill="#fff" d="M1 3h3v3h-3zM6 3h3v3h-3z"/>';
$cup   = '<path fill="#f7ecdf" d="M0 0h14v9h-14zM2 9h10v2h-10zM14 2h3v1h-3zM16 3h1v3h-1zM14 6h3v1h-3z"/><path fill="#d8bfa6" d="M12 1h2v8h-2zM10 9h2v2h-2z"/><path fill="#4a2413" d="M1 0h12v1h-12z"/><path fill="#ff4d5a" d="M3 3h2v1h-2zM6 3h2v1h-2zM3 4h5v1h-5zM4 5h3v1h-3zM5 6h1v1h-1z"/>';
?>
	<svg class="run" data-plan="spill" hidden viewBox="18 6 36 34" shape-rendering="crispEdges" aria-hidden="true">
		<path fill="#7a4527" d="M-400 36h900v4h-900z"/>
		<g class="floor"><path fill="#9a5b36" d="<?php for ($x = -400; $x < 480; $x += 16) { echo 'M' . (int) $x . ' 37h6v1h-6z'; } ?>"/><path fill="#5c3320" d="<?php for ($x = -396; $x < 480; $x += 16) { echo 'M' . (int) $x . ' 39h3v1h-3z'; } ?>"/></g>
		<g class="runner"><g class="in">
			<g fill="#f4e3d0"><path class="puff" d="M45 9h2v2h-2z"/><path class="puff" d="M47 12h2v2h-2z"/></g>
			<g fill="#c8875a"><path class="drop" d="M42 14h1v1h-1z"/><path class="drop" d="M38 13h1v1h-1z"/></g>
			<path class="jet" fill="#8a5230" d="M22 12h2v1h-2zM25 11h3v3h-3zM20 15h3v3h-3zM24 16h4v4h-4zM19 20h2v2h-2zM22 22h5v5h-5zM20 28h4v4h-4zM25 29h2v3h-2z"/>
			<g class="bob"><g class="cup"><path fill="#f7ecdf" d="M29 15h14v9h-14zM31 24h10v2h-10zM43 17h3v1h-3zM45 18h1v3h-1zM43 21h3v1h-3z"/><path fill="#d8bfa6" d="M41 16h2v8h-2zM39 24h2v2h-2z"/><path fill="#4a2413" d="M30 15h12v1h-12z"/><path class="heart" fill="#ff4d5a" d="M32 18h2v1h-2zM35 18h2v1h-2zM32 19h5v1h-5zM33 20h3v1h-3zM34 21h1v1h-1z"/></g></g>
			<g transform="translate(41 26) scale(-1 1)">
				<g class="f-a"><path fill="#38e0c8" d="M0 0h2v2h-2zM1 9h2v1h-2zM6 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/><path fill="#fff" d="M5 3h3v1h-3zM5 4h1v2h-1z"/><path fill="#05070f" d="M6 4h2v2h-2z"/><path fill="#ff8f98" d="M3.4 6.2h1.5v.8h-1.5z"/><path fill="#7c1220" d="M5.5 6.4h.5v.5h-.5zM6 6.9h3v.5h-3zM9 6.4h.5v.5h-.5z"/><path fill="#fff" d="M7 7.4h.9v.7h-.9z"/></g>
				<g class="f-b" transform="translate(0 -1)"><path fill="#38e0c8" d="M0 0h2v1h-2zM3 9h2v1h-2zM8 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 1h10v7h-10z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/><path fill="#fff" d="M5 2h3v1h-3zM5 3h1v2h-1z"/><path fill="#05070f" d="M6 3h2v2h-2z"/><path fill="#ff8f98" d="M3.4 5.2h1.5v.8h-1.5z"/><path fill="#7c1220" d="M5.6 5.4h3.8v1.3h-.5v.7h-2.8v-.7h-.5z"/><path fill="#fff" d="M6.6 5.4h1.8v.6h-1.8z"/></g>
			</g>
		</g></g>
		<?php // He sits in the cup; the sea stands in front of its lower half. ?>
		<g class="boat"><g class="rock">
			<path fill="#38e0c8" d="M35 3h2v2h-2z"/><path fill="#ff4d5a" d="M31 5h10v11h-10z"/>
			<path fill="#05070f" d="M32.5 6h2v.5h-2zM32 6.5h1v.5h-1zM34 6.5h1v.5h-1zM32 7h.5v1h-.5zM34.5 7h.5v1h-.5zM37.5 6h2v.5h-2zM37 6.5h1v.5h-1zM39 6.5h1v.5h-1zM37 7h.5v1h-.5zM39.5 7h.5v1h-.5z"/>
			<path fill="#ff8f98" d="M31.5 9.3h1.6v.8h-1.6zM38.9 9.3h1.6v.8h-1.6z"/><path fill="#7c1220" d="M34 9.6h4v1.4h-.6v.7h-2.8v-.7h-.6z"/><path fill="#fff" d="M35 9.6h.9v.7h-.9zM36.1 9.6h.9v.7h-.9z"/>
			<path fill="#f7ecdf" d="M29 15h14v9h-14zM31 24h10v2h-10zM43 17h3v1h-3zM45 18h1v3h-1zM43 21h3v1h-3z"/><path fill="#d8bfa6" d="M41 16h2v8h-2zM39 24h2v2h-2z"/><path class="heart" fill="#ff4d5a" d="M32 18h2v1h-2zM35 18h2v1h-2zM32 19h5v1h-5zM33 20h3v1h-3zM34 21h1v1h-1z"/>
		</g></g>
		<g class="sea">
			<g class="wave is-2"><path fill="#a4683f" d="<?php for ($x = -396; $x < 480; $x += 12) { echo 'M' . (int) $x . ' 21h5v3h-5z'; } ?>"/></g>
			<path fill="#a4683f" d="M-400 23h900v4h-900z"/>
			<g class="wave"><path fill="#e0b083" d="<?php for ($x = -400; $x < 480; $x += 12) { echo 'M' . (int) $x . ' 23h6v1h-6zM' . (int) ($x + 6) . ' 24h6v1h-6z'; } ?>"/><path fill="#5c3320" d="<?php for ($x = -400; $x < 480; $x += 12) { echo 'M' . (int) $x . ' 24h6v2h-6zM' . (int) ($x + 6) . ' 25h6v1h-6z'; } ?>"/></g>
			<path fill="#5c3320" d="M-400 26h900v400h-900z"/>
			<path class="bub" fill="#a4683f" d="M23 32h1v1h-1z"/><path class="bub" fill="#a4683f" d="M47 34h2v2h-2z"/><path class="bub" fill="#a4683f" d="M31 35h1v1h-1z"/>
		</g>
	</svg>
	<?php /* ---------- «میشه پیتزا هم بخری؟»: eyes that grow ---------- */ ?>
	<svg class="run" data-plan="pizza" viewBox="0 0 36 34" shape-rendering="crispEdges" aria-hidden="true" hidden>
		<path fill="#7a4527" d="M-400 30h900v4h-900z"/><path fill="#9a5b36" d="<?= esc_attr($row(16, '31h6v1h-6z')); ?>"/>
		<g transform="translate(-3 24) scale(.55)"><?= $cup; // phpcs:ignore ?></g>
		<g class="beg"><g transform="translate(8 10) scale(2)"><?= $body; // phpcs:ignore ?>
			<path class="blush" fill="#ff8f98" d="M.1 6.4h1v.8h-1zM8.9 6.4h1v.8h-1z"/>
			<g class="eye"><path fill="#fff" d="M1.5 2.4h2.5v.5h-2.5zM1 2.9h3.5v3h-3.5zM1.5 5.9h2.5v.5h-2.5z"/><path fill="#05070f" d="M2 2.9h1.5v3.2h-1.5zM1.5 3.4h2.5v2.2h-2.5z"/><path fill="#fff" d="M1.8 3.4h.9v.9h-.9zM3.1 5h.5v.5h-.5z"/></g><g transform="translate(4.5 0)"><g class="eye"><path fill="#fff" d="M1.5 2.4h2.5v.5h-2.5zM1 2.9h3.5v3h-3.5zM1.5 5.9h2.5v.5h-2.5z"/><path fill="#05070f" d="M2 2.9h1.5v3.2h-1.5zM1.5 3.4h2.5v2.2h-2.5z"/><path fill="#fff" d="M1.8 3.4h.9v.9h-.9zM3.1 5h.5v.5h-.5z"/></g></g>
			<path class="lip" fill="#7c1220" d="M4.5 6.8h1v.8h-1z"/>
		</g></g>
		<g transform="translate(-1.5 2.5)"><g class="wish">
			<path fill="#f7ecdf" d="M26 11h1.5v1.5h-1.5zM28 8.5h2v2h-2z"/>
			<path fill="#f7ecdf" d="M26-7h9v1h2v2h1v7h-1v2h-2v1h-9v-1h-2v-2h-1v-7h1v-2h2z"/>
			<path fill="#c8733a" d="M26-4h9v2h-9z"/><path fill="#ffc94d" d="M26.5-2h8v1.5h-1v1.5h-1v1.5h-1v1.5h-2v-1.5h-1v-1.5h-1v-1.5h-1z"/><path fill="#e23b3b" d="M28-1.5h1.5v1.5h-1.5zM31.5-1h1.5v1h-1.5zM30 1.5h1v1h-1z"/>
		</g></g>
	</svg>
	<?php /* ---------- a present for «نینو»: the box with the bow, and nobody may know ---------- */ ?>
	<svg class="run" data-plan="nino" viewBox="0 0 36 34" shape-rendering="crispEdges" aria-hidden="true" hidden>
		<path fill="#7d3a63" d="M-400 30h900v4h-900z"/><path fill="#97507b" d="<?= esc_attr($row(16, '31h6v1h-6z')); ?>"/>
		<g class="shy"><g transform="translate(1 10) scale(2)"><?= $body . $cheek . $white . $smile; // phpcs:ignore ?><path class="look" fill="#05070f" d="M1.9 3.9h1.2v1.2h-1.2zM6.9 3.9h1.2v1.2h-1.2z"/></g></g>
		<g class="gift">
			<path fill="#f7ecdf" d="M24 20h12v10h-12z"/><path fill="#d8bfa6" d="M34 20h2v10h-2z"/><path fill="#fff" d="M23 18h14v3h-14z"/><path fill="#ff7ab0" d="M29 18h2v12h-2z"/>
			<g class="bow"><path fill="#ff7ab0" d="M24 12h2v1h1v1h2v3h-2v1h-3zM36 12h-2v1h-1v1h-2v3h2v1h3z"/><path fill="#d94f8c" d="M29 14h2v4h-2z"/></g>
		</g>
		<g fill="#ff7ab0"><path class="love" d="M17 5h1v1h1v-1h1v2h-1v1h-1v-1h-1z"/><path class="love" d="M23 8h1v1h1v-1h1v2h-1v1h-1v-1h-1z"/><path class="love" d="M29 6h1v1h1v-1h1v2h-1v1h-1v-1h-1z"/></g>
	</svg>
	<?php /* ---------- tired of this site: off on a journey ---------- */ ?>
	<svg class="run" data-plan="burger" viewBox="0 0 36 34" shape-rendering="crispEdges" aria-hidden="true" hidden>
		<path fill="#2c6646" d="M-400 30h900v4h-900z"/><path fill="#3d7f5a" d="<?= esc_attr($row(16, '31h6v1h-6z')); ?>"/>
		<g class="want"><g transform="translate(0 10) scale(2)"><?= $body . $cheek; // phpcs:ignore ?>
			<path fill="#fff" d="M1 2.6h3.4v3.4h-3.4zM6 2.6h3.4v3.4h-3.4z"/><path fill="#05070f" d="M2.4 3.3h2v2.2h-2zM7.4 3.3h2v2.2h-2z"/><path fill="#fff" d="M3.5 3.5h.7v.7h-.7zM8.5 3.5h.7v.7h-.7z"/>
			<path fill="#7c1220" d="M3.8 6.3h3.2v1.5h-3.2z"/><path fill="#ff8f98" d="M4.6 7.1h2.4v.9h-2.4z"/><path class="drool" fill="#8fd8ff" d="M6.4 7.8h.5v.9h-.5z"/></g></g>
		<g class="brg">
			<g class="lay"><path fill="#e8a04a" d="M24 27h13v2h-1v1h-11v-1h-1z"/><path fill="#b96f28" d="M25 29h11v1h-11z"/></g>
			<g class="lay"><path fill="#7a3d1c" d="M23 24h15v3h-15z"/><path fill="#542810" d="M23 26h15v1h-15zM26 24h2v1h-2zM32 25h2v1h-2z"/></g>
			<g class="lay"><path fill="#ffc94d" d="M23 23h15v1h-1v1h-1v1h-2v-1h-1v-1h-4v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1z"/></g>
			<g class="lay"><path fill="#e23b3b" d="M24 21h6v2h-6zM31 21h6v2h-6z"/><path fill="#ff7a6b" d="M25 21h4v1h-4zM32 21h4v1h-4z"/></g>
			<g class="lay"><path fill="#7ed957" d="M23 19h15v2h-1v1h-2v-1h-2v1h-3v-1h-2v1h-2v-1h-2v1h-1z"/></g>
			<g class="lay"><path fill="#e8a04a" d="M27 11h7v1h2v2h1v2h1v3h-15v-3h1v-2h1v-2h2z"/><path fill="#f6be72" d="M27 12h4v1h-2v1h-2v1h-1v-2h1z"/><path fill="#b96f28" d="M23 18h15v1h-15z"/><path fill="#fff3dc" d="M31 13h1v1h-1zM34 14h1v1h-1zM29 15h1v1h-1zM33 16h1v1h-1zM26 16h1v1h-1z"/></g>
		</g>
	</svg>
	<svg class="run" data-plan="trip" viewBox="0 0 36 34" shape-rendering="crispEdges" aria-hidden="true" hidden>
		<g class="sun"><path fill="#ffc94d" d="M-4-6h6v1h1v1h1v6h-1v1h-1v1h-6v-1h-1v-1h-1v-6h1v-1h1z"/></g>
		<g fill="#fff" opacity=".85"><path class="cloud" d="M20 1h3v-1h5v1h3v2h-11z"/><path class="cloud is-2" d="M2 9h2v-1h4v1h2v2h-8z"/></g>
		<g class="plane"><path fill="#f7ecdf" d="M0 0h11v2h-11zM-1 1h1v1h-1zM9-2h2v2h-2z"/><path fill="#ff4d5a" d="M4 2h4v1h-3zM11-2h-1v1h1z"/><path fill="#fff" opacity=".5" d="M13 1h3v1h-3zM18 1h2v1h-2z"/></g>
		<path fill="#e0b083" d="M-400 30h900v4h-900z"/><g class="floor"><path fill="#c8935f" d="<?= esc_attr($row(16, '31h6v1h-6z') . $row(16, '33h3v1h-3z', -396)); ?>"/></g>
		<g class="march">
			<g transform="translate(24 13) scale(-1.7 1.7)"><path fill="#38e0c8" class="f-a" d="M1 9h2v1h-2zM6 9h2v1h-2z"/><path fill="#38e0c8" class="f-b" d="M3 9h2v1h-2zM8 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/>
				<path fill="#05070f" d="M2 3h8v.6h-8zM5 3h4.5v2.2h-.5v.4h-3.5v-.4h-.5z"/><path fill="#fff" d="M5.8 3.6h.9v.5h-.9z"/><path fill="#ff8f98" d="M3 6.2h1.5v.8h-1.5z"/><path fill="#7c1220" d="M5.5 6.4h.5v.5h-.5zM6 6.9h3v.5h-3zM9 6.4h.5v.5h-.5z"/>
				<path fill="#ffe2a0" d="M-1.5 1.2h13v1h-13zM2-1h6v2.2h-6z"/><path fill="#ff4d5a" d="M2 .4h6v.8h-6z"/>
			</g>
			<g class="bag"><path fill="#4a2413" d="M27 15h1v5h-1zM25 15h3v1h-3z"/><path fill="#a4683f" d="M27 19h11v9h-11z"/><path fill="#7a4527" d="M30 19h1v9h-1zM35 19h1v9h-1z"/><path fill="#38e0c8" d="M32 21h2v2h-2z"/><path fill="#ff4d5a" d="M28 24h2v2h-2z"/><path fill="#05070f" d="M28 28h2v2h-2zM35 28h2v2h-2z"/></g>
		</g>
	</svg>
	<?php /* ---------- overworked: he nods off behind the laptop, the papers pile up ---------- */ ?>
	<svg class="run" data-plan="work" viewBox="0 0 36 34" shape-rendering="crispEdges" aria-hidden="true" hidden>
		<g class="nod"><g transform="translate(8 6) scale(2)"><?= $body . $cheek . $white; // phpcs:ignore ?><path fill="#05070f" d="M2 4.4h1.3v1.3h-1.3zM6.8 4.4h1.3v1.3h-1.3z"/><path class="lid" fill="#e23b48" d="M1 2.9h3v2h-3zM6 2.9h3v2h-3z"/></g>
			<path class="sweat" fill="#8fd8ff" d="M28.5 9h1v1h.5v1.5h-2v-1.5h.5z"/></g>
		<g fill="#c9d6f0"><path class="zzz" d="M30 2h4v1h-1v1h-1v1h2v1h-4v-1h1v-1h1v-1h-2z"/><path class="zzz" d="M30 2h4v1h-1v1h-1v1h2v1h-4v-1h1v-1h1v-1h-2z"/></g>
		<path fill="#5a6d94" d="M-400 30h900v4h-900z"/><path fill="#6d81aa" d="M-400 30h900v1h-900z"/>
		<g class="type"><path fill="#aab6cf" d="M9 19h18v10h-18z"/><path fill="#8794b3" d="M9 28h18v1h-18z"/><path fill="#c9d3e6" d="M7 29h22v1h-22z"/><path class="heart" fill="#f5a524" d="M16 22h1.5v1h1v-1h1.5v2h-1v1h-2v-1h-1z"/></g>
		<g fill="#f7ecdf" stroke="#b9ab98" stroke-width=".3"><path class="page" d="M31 28h8v2h-8z"/><path class="page" d="M30 26h8v2h-8z"/><path class="page" d="M31.5 24h8v2h-8z"/><path class="page" d="M30.5 22h8v2h-8z"/></g>
		<g transform="translate(-5 30) rotate(-90) scale(.5)"><?= $cup; // phpcs:ignore ?></g>
	</svg>
	<?php /* ---------- the fourth wall: he comes up to the screen and knocks until it cracks ---------- */ ?>
	<svg class="run" data-plan="knock" viewBox="0 0 36 34" shape-rendering="crispEdges" aria-hidden="true" hidden>
		<path fill="#16223a" d="M-400 30h900v4h-900z"/><path fill="#22314f" d="<?= esc_attr($row(16, '31h6v1h-6z')); ?>"/>
		<g class="near"><g class="tap"><g transform="translate(8 10) scale(2)"><?= $body . $cheek . $white; // phpcs:ignore ?><path class="wink" fill="#05070f" d="M1.7 3.7h1.7v1.7h-1.7zM6.6 3.7h1.7v1.7h-1.7z"/><path fill="#fff" d="M1.9 3.9h.5v.5h-.5zM6.8 3.9h.5v.5h-.5z"/><path fill="#7c1220" d="M3.3 6.5h3.4v1h-.5v.4h-2.4v-.4h-.5z"/><path fill="#fff" d="M4.2 6.5h.7v.5h-.7zM5.1 6.5h.7v.5h-.7z"/></g></g></g>
		<g class="crack" fill="none" stroke="#dbe7ff" stroke-width=".5" shape-rendering="auto"><path d="M31 5l-4-5 1-6-5-7M31 5l7-4 3-8 8-3M31 5l6 5 9-1 6 7M31 5l-2 7 4 6-3 8M31 5l-8 2-5-3-9 3"/><path stroke-width=".3" d="M27 0l5-2 6 3M37 10l-4 3-4-1M23 7l1-6 3-1M38 1l1 5-2 4"/></g>
		<g class="toc" fill="#f5a524" font-family="yb" font-weight="900" font-size="4.5"><text x="8" y="1">تق</text><text x="3" y="6">تق</text></g>
	</svg>
