<?php
/**
 * Home — Karcade film in a phone frame (used by home/games.php).
 * Real gameplay, 42 s. Nothing is downloaded before the frame is near the viewport; it plays muted, pauses off screen,
 * and starts only on a tap with reduced motion or data saver (javascript/home-karcade.js).
 * The links under [data-kf-now] light up while their game is on screen: data-t = "from-to" seconds.
 */
$file = '/public/video/karcade.mp4';
$ver  = (int) @filemtime(KMPR_DIR . $file);
?>
<div class="kfilm" data-kf>
    <div class="kfilm__phone" data-tilt>
        <video class="kfilm__video" data-kf-video data-src="<?= esc_url(KMPR_URI . $file . '?v=' . $ver); ?>" poster="<?= esc_url(KMPR_URI . '/public/video/karcade-poster.webp?v=' . $ver); ?>" width="720" height="1280" muted loop playsinline preload="none" aria-label="فیلم کوتاه از بازی‌های Karcade: حکم، تخته‌نرد، دور، تاکسی شهری، پنالتی، هفت‌سنگ و پیانو"></video>
        <span class="kfilm__bar" aria-hidden="true"><i data-kf-bar></i></span>
        <button type="button" class="kfilm__big" data-kf-toggle aria-label="پخش فیلم">
            <svg class="kfilm__i-play" width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.200v13.600a1 1 0 0 0 1.500.86l11-6.800a1 1 0 0 0 0-1.720l-11-6.800A1 1 0 0 0 8 5.200Z"/></svg>
            <svg class="kfilm__i-pause" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.200"/><rect x="14" y="5" width="4" height="14" rx="1.200"/></svg>
        </button>
        <button type="button" class="kfilm__sound" data-kf-sound aria-pressed="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor"/><path class="kfilm__on" d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13"/><path class="kfilm__off" d="m16 9.500 5 5m0-5-5 5"/></svg>
            <span data-kf-label>پخش با صدا</span>
        </button>
    </div>
</div>
