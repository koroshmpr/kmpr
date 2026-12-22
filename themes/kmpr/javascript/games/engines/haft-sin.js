/**
 * «سفره هفت‌سین» — things pop up on nine plates; take only the ones that start with «س».
 * Collect the seven classic sins before «تحویل سال» (a countdown per sofreh) to finish a sofreh. Every sofreh is
 * faster and brings trickier decoys («شمع», then the sound-alikes with «ص»). Wrong tap or time-out = −1 life of 3.
 * DOM + inline SVG art. Timers run on one dt-based rAF tick, so pause freezes everything.
 */
import { CATALOG } from '../catalog.js';
import { fa, listeners, pick, rand } from '../lib/util.js';

export const achievements = CATALOG['haft-sin'].achievements;

/* ---------- art (64×64, flat with one shade + one highlight) ---------- */
const P = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const S = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const C = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const E = (x, y, rx, ry, fill, t = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${t && ` transform="rotate(${t} ${x} ${y})"`}/>`;
const SH = '#0000002e';
const HI = '#ffffff8c';
const leaf = P('M35 15c3-7 9-9 16-8-1 7-8 11-16 8Z', '#5fbf5a') + S('M37 13.5l8-4', '#3d8f41', 1.5);

const ART = {
	سیب: P('M32 21c-5-4-19-4-21 9-2 13 8 26 15 26 3 0 4-1 6-1s3 1 6 1c7 0 17-13 15-26-2-13-16-13-21-9Z', '#e5484d') + P('M46 20c3 6 2 13-1 20-3 8-7 13-12 15 2 0 3 1 5 1 7 0 17-13 15-26-1-5-4-8-7-10Z', SH) + S('M17 31c0-5 2-8 6-9', HI) + S('M32 22c0-5 1-9 4-12', '#7c4a2d') + leaf,
	سیر: P('M33 6c0 9 3 13 8 17 9 6 14 11 14 19 0 9-9 14-23 14S9 51 9 42c0-8 5-13 14-19 5-4 6-8 6-16Z', '#f5f0e8') + P('M9 42c0 9 9 14 23 14s23-5 23-14c-4 5-12 7-23 7S13 47 9 42Z', '#c9a7d066') + S('M31 20c-9 9-11 25-5 35M33 20c9 9 11 25 5 35M20 27c-6 6-8 14-6 22M44 27c6 6 8 14 6 22', '#b9a0bf', 1.8) + S('M27 57h10', '#a88b6d'),
	سکه: P('M6 38v13c0 4 8 8 18 8s18-4 18-8V38Z', '#c57f17') + S('M7 45c1 4 8 7 17 7s16-3 17-7', '#f3c04a', 2) + E(24, 38, 18, 8, '#f7ca55') + E(24, 38, 12, 4.5, '#d9971f') + C(43, 22, 16, '#d9971f') + C(42, 21, 15, '#fbd466') + `<circle cx="42" cy="21" r="10.5" fill="none" stroke="#d9971f" stroke-width="2"/>` + P('M42 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z', '#c57f17'),
	سبزه: S('M32 40V9M25 40C25 28 23 20 18 12M39 40c0-12 2-20 7-28M18 40c0-8-3-14-8-19M46 40c0-8 3-14 8-19', '#3f9d47', 4) + S('M29 40c0-10-1-18-3-25M35 40c0-10 1-18 4-25M22 40c-1-8-3-12-6-17M42 40c1-8 3-12 6-17', '#8ed66f', 3) + P('M9 40h46c0 10-9 17-23 17S9 50 9 40Z', '#3b82c4') + P('M9 40h46c0 2 0 3-1 5H10c-1-2-1-3-1-5Z', '#7cb8ea') + P('M14 33h36v6H14Z', '#e5484d') + P('M32 36l-9-6v12ZM32 36l9-6v12Z', '#ff7a7d') + C(32, 36, 2.6, '#b92f35'),
	سنجد: S('M8 14c14-2 28 0 46 0M20 13v10M34 13v14M47 14v8', '#7c5a3a') + P('M26 12c2-7 9-9 15-8-2 6-8 10-15 8ZM12 15c-1 6 2 9 6 11 1-5-1-9-6-11Z', '#93b08a') + E(19, 36, 9, 13, '#c4622d', 8) + E(34, 43, 9.5, 14, '#d9793f') + E(48, 34, 8.5, 12.5, '#c4622d', -8) + S('M15 32c0-3 1-4 2-5M30 38c0-3 1-5 2-6M45 30c0-2 1-4 2-5', HI, 2.5) + C(36, 48, 1, '#8c4119') + C(38, 43, 1, '#8c4119') + C(21, 42, 1, '#8c4119') + C(50, 39, 1, '#8c4119'),
	سماق: P('M12 37c5-10 11-21 20-21s15 11 20 21Z', '#a01f42') + P('M34 16c8 1 14 11 18 21H38c1-8 0-15-4-21Z', SH) + `<path d="M22 32l1 0M29 24l1 0M34 31l1 0M41 33l1 0M27 34l1 0M36 23l1 0" stroke="#e0607f" stroke-width="2.6" stroke-linecap="round"/>` + P('M7 36h50c0 12-10 21-25 21S7 48 7 36Z', '#f1ebdd') + P('M32 57c15 0 25-9 25-21H45c0 10-5 18-13 21Z', SH) + S('M11 45l4-3 4 4 5-4 4 4 4-4 4 4 4-4 5 4 4-4 4 3', '#2b9a94', 2.2),
	سرکه: P('M26 11h12v9c0 5 9 7 9 15v17a6 6 0 0 1-6 6H23a6 6 0 0 1-6-6V35c0-8 9-10 9-15Z', '#cfe5dc') + P('M17 34h30v18a6 6 0 0 1-6 6H23a6 6 0 0 1-6-6Z', '#a5431c') + P('M40 34h7v18a6 6 0 0 1-6 6h-3c2-2 2-4 2-6Z', SH) + P('M26 4h12v8H26Z', '#cc9c63') + P('M21 39h20v12H21Z', '#fff3da') + S('M25 43h12M27 47h8', '#a5431c', 2) + S('M21 35c0-4 3-6 6-8', HI, 2.5),
	سمنو: P('M6 31c0 15 10 26 26 26s26-11 26-26Z', '#25807f') + P('M32 57c16 0 26-11 26-26H46c0 12-5 22-14 26Z', SH) + E(32, 31, 26, 11, '#5cc6c1') + E(32, 31, 21.5, 8, '#74401f') + S('M18 31c4-5 20-6 25-2s-6 7-12 6-5-4 0-4', '#a96b3f', 2.4) + E(24, 28, 4, 2, '#f3dcb2', 20) + E(41, 34, 4, 2, '#f3dcb2', -20) + E(38, 27, 3.5, 1.8, '#8fbf5d', 10) + S('M13 44c3 4 6 6 9 7', '#8fe0db', 2),
	سنبل: S('M32 48V26', '#3f9d47', 4) + P('M29 48C20 43 14 34 13 22c9 5 15 14 18 26ZM35 48c9-5 15-14 16-26-9 5-15 14-18 26Z', '#55b356') + [[32, 8], [26, 13], [38, 13], [32, 17], [24, 21], [40, 21], [32, 26], [26, 31], [38, 31]].map(([x, y], i) => C(x, y, 5.6, i % 2 ? '#8b5cf6' : '#a883fb') + C(x, y, 1.9, '#e6dcff')).join('') + P('M18 45h28v5H18Z', '#e08a5a') + P('M20 50h24l-3 9H23Z', '#c4622d'),
	ساعت: C(17, 14, 7, '#e8ab3d') + C(47, 14, 7, '#e8ab3d') + S('M18 52l-5 6M46 52l5 6M32 14V9', '#94a3b8', 4) + C(32, 35, 22, '#0f8a9d') + C(32, 35, 16.5, '#fdfaf3') + S('M32 22v2M32 46v2M19 35h2M43 35h2', '#94a3b8', 2) + S('M32 35V26M32 35l7 4', '#1e293b', 3) + C(32, 35, 2.2, '#e5484d'),
	سماور: S('M17 28h-6v8h5M47 28h6v8h-5M41 8c6 0 6 7 0 7', '#b27a1d') + S('M24 14c-4 0-4-4-8-5', '#f1ebdd', 4) + E(32, 12, 10, 7, '#f1ebdd') + P('M24 9h16v-1c-3-4-13-4-16 0Z', '#2b9a94') + C(32, 4, 2, '#2b9a94') + P('M22 18h20v5H22Z', '#f3c75d') + P('M16 23h32c2 9 0 18-5 24H21c-5-6-7-15-5-24Z', '#e8ab3d') + P('M41 23h7c2 9 0 18-5 24h-6c5-6 6-15 4-24Z', SH) + P('M22 47h20l4 6v6h-6v-4H24v4h-6v-6Z', '#b27a1d') + S('M21 28c0 5 1 8 3 11', HI, 2.5) + S('M27 36h12v6M33 36v-5M30 31h6', '#6d450d', 3),
	'ماهی قرمز': P('M19 10h26c8 6 13 14 13 23 0 14-11 24-26 24S6 47 6 33c0-9 5-17 13-23Z', '#cfeefa55') + P('M8 26h48c5 18-8 31-24 31S3 44 8 26Z', '#4fb3df99') + P('M17 41c5-9 16-9 22-2l9-6c-2 5-2 10 0 15l-9-5c-6 6-17 6-22-2Z', '#ff6a2b') + P('M26 35c3-4 7-4 10-1l-3 2Z', '#d94812') + C(23, 40, 1.8, '#1e293b') + S('M19 10h26', '#e9f8ff', 3) + S('M12 29c1-5 3-9 7-12', HI, 2.5) + C(47, 28, 1.8, '#e9f8ff') + C(44, 23, 1.3, '#e9f8ff'),
	آینه: P('M25 47h14l6 11H19Z', '#b27a1d') + E(32, 27, 21, 24, '#e8ab3d') + E(32, 27, 15.5, 18.5, '#bfe1f0') + P('M22 13c-5 6-7 14-5 22L36 9c-5-2-10-1-14 4Z', '#e8f6fc') + S('M41 18l-15 21M45 23L32 42', '#fff', 2) + C(32, 3.5, 2.5, '#fbd466') + C(11, 27, 2, '#fbd466') + C(53, 27, 2, '#fbd466'),
	شمع: E(32, 54, 22, 6, '#b27a1d') + E(32, 52, 22, 6, '#e8ab3d') + P('M23 27c0-3 18-3 18 0v24c0 3-18 3-18 0Z', '#fdf3e0') + P('M35 25c4 0 6 1 6 2v24c0 1-2 2-6 2Z', SH) + P('M23 28c3 1 2 9 5 9s2-7 5-8Z', '#fff') + S('M32 26v-5', '#475569', 2) + P('M32 3c6 7 8 10 8 13a8 8 0 0 1-16 0c0-3 2-6 8-13Z', '#ffa826') + P('M32 11c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7Z', '#fff3bf'),
	تخم‌مرغ: P('M32 6c12 0 20 18 20 30a20 20 0 0 1-40 0C12 24 20 6 32 6Z', '#e9579a') + P('M14 26h36l2 8H12Z', '#ffd8e8') + S('M14 31l4-3 4 4 5-4 5 4 5-4 5 4 4-4 4 3', '#a62765', 2) + `<path d="M22 43l0 0M32 46l0 0M42 43l0 0M27 18l0 0M37 18l0 0" stroke="#ffe08a" stroke-width="5" stroke-linecap="round"/>` + P('M42 11c6 7 10 17 10 25a20 20 0 0 1-20 20c10-6 15-28 10-45Z', SH),
	انار: P('M25 20L20 6l8 5 4-8 4 8 8-5-5 14Z', '#a5162f') + C(32, 37, 21, '#d32744') + P('M42 18c8 14 3 32-14 39a21 21 0 0 0 14-39Z', SH) + P('M32 25c11 0 14 10 10 22-10 1-18-10-10-22Z', '#ffe3cf') + [[34, 30], [39, 32], [34, 36], [40, 38], [37, 43]].map(([x, y]) => C(x, y, 2.7, '#b3122f')).join('') + S('M17 34c0-5 3-9 7-11', HI),
	نان: `<g transform="rotate(-18 32 33)">` + P('M12 18h40a8 8 0 0 1 8 8v13a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8Z', '#c47f35') + P('M12 17h40a8 8 0 0 1 8 8v11a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V25a8 8 0 0 1 8-8Z', '#ecb765') + S('M12 24h40M12 31h40M12 38h40', '#c98a3e', 2.6) + `<path d="M17 27l2 0M29 28l2 0M42 27l2 0M22 35l2 0M36 34l2 0M48 35l2 0M12 34l1 0" stroke="#fff3d6" stroke-width="2.2" stroke-linecap="round"/></g>`,
	شیرینی: [[23, 24], [41, 24], [23, 42], [41, 42]].map(([x, y]) => C(x, y + 2, 13, '#c98a3e') + C(x, y, 13, '#f3cd83')).join('') + C(32, 33, 9, '#f3cd83') + E(32, 33, 5.5, 3.5, '#6fa84a', -30) + S('M15 21c1-3 3-5 6-5M34 20c1-2 3-3 5-4', HI, 2.5) + C(22, 42, 1.2, '#c98a3e') + C(43, 43, 1.2, '#c98a3e') + C(44, 25, 1.2, '#c98a3e'),
	پرتقال: C(27, 35, 20, '#f58a1a') + S('M12 33c1-6 5-10 10-12', HI) + leaf + C(45, 43, 15.5, '#f58a1a') + C(45, 43, 13.5, '#fff0d2') + C(45, 43, 11.5, '#ffa938') + S('M45 32v22M34 43h22M37 35l16 16M53 35L37 51', '#fff0d2', 1.8),
	کتاب: P('M17 9h30a6 6 0 0 1 6 6v38a5 5 0 0 1-5 5H17a6 6 0 0 1-6-6V15a6 6 0 0 1 6-6Z', '#1f5c9e') + P('M15 48h37v7H17c-4 0-5-7-2-7Z', '#fdf6e6') + P('M17 7h36v41H17a6 6 0 0 0-6 5V13a6 6 0 0 1 6-6Z', '#3179c6') + S('M18 8v40', '#1f5c9e', 2) + P('M35 16l8 11-8 11-8-11Z', '#fbd466') + P('M35 22l4 5-4 5-4-5Z', '#3179c6'),
	گلدان: P('M23 6h18l-4 10c11 5 16 13 16 22 0 11-9 20-21 20S11 49 11 38c0-9 5-17 16-22Z', '#e9eef5') + P('M41 19c8 4 12 11 12 19 0 11-9 20-21 20 11-7 15-25 9-39Z', SH) + P('M12 33h40l1 5-1 6H12l-1-6Z', '#2563ae') + S('M16 39l4-3 4 4 4-4 4 4 4-4 4 4 4-4 4 3', '#e9eef5', 1.8) + S('M25 11h14M19 51h26M22 24h20', '#2563ae', 2.5),
	صابون: P('M14 24h36a10 10 0 0 1 10 10v10a10 10 0 0 1-10 10H14A10 10 0 0 1 4 44V34a10 10 0 0 1 10-10Z', '#d9648f') + P('M14 22h36a10 10 0 0 1 10 10v7a10 10 0 0 1-10 10H14A10 10 0 0 1 4 39v-7a10 10 0 0 1 10-10Z', '#fba9c6') + `<rect x="13" y="28" width="38" height="14" rx="7" fill="none" stroke="#d9648f" stroke-width="2"/>` + C(18, 15, 7, '#d8f1fd') + C(31, 10, 5, '#bfe6fa') + C(43, 15, 8, '#d8f1fd') + C(16, 13, 1.8, '#fff') + C(40, 12, 2.2, '#fff'),
	صدف: P('M25 48h14l6 8H19Z', '#d98a68') + P('M32 54C14 48 4 34 9 22c2-5 6-5 8-4 0-5 5-9 9-7 2-5 10-5 12 0 4-2 9 2 9 7 2-1 6-1 8 4 5 12-5 26-23 32Z', '#ffcdb2') + S('M32 51L14 22M32 51L22 15M32 51V11M32 51l10-36M32 51l18-29', '#e59a78', 2.4) + S('M12 27c0-2 1-4 2-5', '#fff', 2.5),
	صندوق: P('M6 29h52v23a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5Z', '#8a4b22') + P('M6 28c0-12 6-18 14-18h24c8 0 14 6 14 18Z', '#b0683a') + P('M44 10c8 0 14 6 14 18H48c1-8-1-14-4-18Z', SH) + P('M14 11h6v46h-6ZM44 11h6v46h-6Z', '#e8ab3d') + S('M6 29h52', '#e8ab3d') + P('M26 24h12v13H26Z', '#fbd466') + C(32, 29, 2, '#6d450d') + S('M32 30v3', '#6d450d', 2),
};
const svg = (n) => `<svg viewBox="0 0 64 64" aria-hidden="true">${ART[n]}</svg>`;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 16 2 12 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 4-3 8-10 13Z" fill="currentColor"/></svg>';

/* ---------- rules ---------- */
const CLASSIC = ['سیب', 'سیر', 'سبزه', 'سنجد', 'سماق', 'سرکه', 'سمنو'];
const GUEST = ['سکه', 'سنبل', 'ساعت', 'سماور']; // start with «س» too: points, but not one of the seven
const DECOYS = [['ماهی قرمز', 'آینه', 'تخم‌مرغ', 'انار', 'نان'], ['شمع', 'شیرینی', 'پرتقال', 'کتاب', 'گلدان'], ['صابون', 'صدف', 'صندوق']];
const NEWS = ['', '', 'حالا شمع و شیرینی هم سر می‌رسند.', 'حواست باشد: «ص» مثل «س» است، ولی «س» نیست.', 'بعضی‌ها اسم ندارند؛ از شکلشان بشناس.'];
const HINT = 'فقط چیزهایی را بردار که با «س» شروع می‌شوند';
const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'];
const PAD = [7, 8, 9, 4, 5, 6, 1, 2, 3]; // numpad order, left to right (the board is LTR)
const NOTES = [523, 587, 659, 784, 880, 1047, 1175];
const MAX = 100000; // server cap
// The curve keeps tightening past sofreh 9, so even a perfect player's run ends (and stays under MAX).
const limitOf = (n) => (n < 10 ? 41 - 3 * n : Math.max(6, 14 - 0.5 * (n - 9)));
const lifeOf = (n) => (n < 9 ? 2.93 - 0.23 * n : Math.max(0.45, 1.1 - 0.035 * (n - 8)));
const gapOf = (n) => Math.max(0.36, 1.08 - 0.08 * n);

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const L = listeners();
	const calm = api.reducedMotion;
	stage.innerHTML = `
	<div class="hs">
		<div class="hs__top">
			<span class="hs__lives" role="img">${HEART.repeat(3)}</span>
			<b class="hs__no"></b>
			<span class="hs__combo" hidden></span>
		</div>
		<div class="hs__clock"><span>تا تحویل سال</span><i class="hs__bar"><i></i></i><b></b></div>
		<div class="hs__board" role="group" aria-label="سفره">
			${KEYS.map((k, i) => `<button type="button" class="hs__cell" data-i="${i}" tabindex="-1"><span class="hs__plate"><svg class="hs__ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="100"/></svg><span class="hs__ic"></span><kbd aria-hidden="true">${k[3]}</kbd></span><span class="hs__nm" dir="rtl"></span></button>`).join('')}
			<div class="hs__ban" dir="rtl" hidden><b></b><span></span></div>
		</div>
		<p class="hs__msg" aria-live="polite">${HINT}</p>
		<div class="hs__tray" role="img">${CLASSIC.map((n) => `<span class="hs__slot">${svg(n)}<small>${n}</small></span>`).join('')}</div>
		<div class="hs__fx" aria-hidden="true"></div>
	</div>`;
	const $ = (q) => stage.querySelector(q);
	const root = $('.hs');
	const [livesEl, noEl, comboEl, barEl, secEl, banEl, msgEl, trayEl, fxEl] = ['.hs__lives', '.hs__no', '.hs__combo', '.hs__bar i', '.hs__clock b', '.hs__ban', '.hs__msg', '.hs__tray', '.hs__fx'].map($);
	const slots = [...trayEl.children];
	const cells = [...stage.querySelectorAll('.hs__cell')].map((el) => ({
		el,
		plate: el.querySelector('.hs__plate'),
		ic: el.querySelector('.hs__ic'),
		nm: el.querySelector('.hs__nm'),
		ring: el.querySelector('circle'),
		item: null, // { name, good, ttl, life, age }
		wait: 0, // seconds until the plate may be used again
	}));
	let s = null;
	let raf = 0;
	let last = 0;
	let focus = 4;

	/* --- drawing --- */
	const heads = () => {
		[...livesEl.children].forEach((h, i) => h.classList.toggle('is-off', i >= s.lives));
		livesEl.setAttribute('aria-label', `${fa(s.lives)} جان از ۳`);
		noEl.textContent = `سفره ${fa(s.n)}`;
		comboEl.hidden = s.combo < 3;
		comboEl.textContent = `${fa(s.combo)} پشت‌سرهم`;
	};
	const tray = () => {
		slots.forEach((el, i) => el.classList.toggle('is-on', s.got.has(CLASSIC[i])));
		trayEl.setAttribute('aria-label', `${fa(s.got.size)} سین از ۷`);
	};
	const clock = () => {
		const sec = Math.ceil(s.left);
		barEl.style.transform = `scaleX(${Math.max(0, s.left / limitOf(s.n)).toFixed(3)})`;
		if (sec === s.sec) return;
		if (s.phase === 'play' && sec <= 5 && sec > 0 && sec < s.sec) api.sfx('type');
		s.sec = sec;
		secEl.textContent = fa(sec);
		root.classList.toggle('is-hurry', sec <= 6);
	};
	const say = (t, tone = '') => {
		msgEl.textContent = t;
		msgEl.dataset.tone = tone;
	};
	const banner = (title, sub) => {
		banEl.hidden = !title;
		if (!title) return;
		banEl.children[0].textContent = title;
		banEl.children[1].textContent = sub;
	};
	const wipe = (c) => {
		c.item = null;
		c.wait = 0;
		c.el.className = 'hs__cell';
		c.ic.innerHTML = '';
		c.nm.textContent = '';
		c.el.setAttribute('aria-label', 'بشقاب خالی');
	};
	/** Take the item off the plate; the picture stays for the short exit animation. */
	const leave = (c, cls, wait) => {
		c.item = null;
		c.wait = wait;
		c.el.className = `hs__cell ${cls}`;
		c.el.setAttribute('aria-label', 'بشقاب خالی');
	};
	const at = (el) => {
		const a = el.getBoundingClientRect();
		const b = root.getBoundingClientRect();
		return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, w: a.width };
	};
	/** One short-lived effect element; removes itself. */
	const fx = (cls, html, p, frames, ms, done) => {
		const el = document.createElement('div');
		el.className = cls;
		el.innerHTML = html;
		el.style.left = `${p.x}px`;
		el.style.top = `${p.y}px`;
		if (cls === 'hs__fly') el.style.width = `${p.w}px`;
		fxEl.appendChild(el);
		const a = el.animate(frames, { duration: ms, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
		a.onfinish = () => {
			el.remove();
			done && done();
		};
	};
	const T = (x, y, k = 1) => `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`;
	const float = (c, text, bad) => {
		const p = at(c.plate);
		if (bad) p.y -= p.w * 0.42;
		fx(`hs__pts${bad ? ' is-bad' : ''}`, text, p, [{ transform: T(0, 0), opacity: 1 }, { transform: T(0, calm ? 0 : -34), opacity: 1, offset: 0.7 }, { transform: T(0, calm ? 0 : -42), opacity: 0 }], bad ? 1100 : 800);
	};
	const fly = (c, name) => {
		const slot = slots[CLASSIC.indexOf(name)];
		const run = s;
		const n = s.n;
		const land = () => run === s && n === s.n && slot.classList.add('is-on');
		if (calm) return land();
		const from = at(c.ic);
		const to = at(slot.firstElementChild);
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		fx('hs__fly', svg(name), from, [{ transform: T(0, 0, 1) }, { transform: T(dx * 0.3, dy * 0.3 - 26, 1.12), offset: 0.35 }, { transform: T(dx, dy, to.w / from.w) }], 440, land);
	};
	const petals = () => {
		if (calm) return;
		const p = at(banEl.parentNode);
		for (let i = 0; i < 18; i++) {
			const a = (i / 18) * Math.PI * 2 + rand(-0.2, 0.2);
			const d = p.w * rand(0.25, 0.5);
			fx('hs__petal', '', p, [{ transform: T(0, 0, 0.3), opacity: 1 }, { transform: `${T(Math.cos(a) * d, Math.sin(a) * d * 0.8)} rotate(${Math.round(rand(90, 400))}deg)`, opacity: 1, offset: 0.7 }, { transform: `${T(Math.cos(a) * d, Math.sin(a) * d * 0.8 + 30)} rotate(420deg)`, opacity: 0 }], rand(900, 1300));
		}
	};

	/* --- rules --- */
	const add = (n) => {
		s.score = Math.min(MAX, s.score + n);
		api.setScore(s.score);
		if (s.score >= 5000) api.unlock('s5k');
	};
	const spawn = () => {
		const free = cells.filter((c) => !c.item && c.wait <= 0);
		if (!free.length || cells.length - free.length >= Math.min(6, 2 + s.n)) return;
		const up = new Set(cells.map((c) => c.item && c.item.name));
		const fresh = (list) => list.filter((n) => !up.has(n));
		const need = fresh(CLASSIC.filter((n) => !s.got.has(n)));
		// Never leave the player without a useful sin for long: luck must not decide a sofreh.
		s.dry++;
		const must = s.first || s.dry > 3;
		const good = must || Math.random() < 0.56;
		let pool;
		if (good) {
			pool = need.length && (must || Math.random() < 0.72) ? need : fresh([...GUEST, ...CLASSIC]);
			if (pool === need) s.dry = 0;
		} else {
			const top = Math.min(s.n, 3) - 1;
			pool = fresh(DECOYS[Math.random() < 0.5 ? top : Math.floor(Math.random() * (top + 1))]);
		}
		if (!pool.length) return;
		const c = pick(free);
		const name = pick(pool);
		const life = s.first ? 4 : lifeOf(s.n) * rand(0.9, 1.15);
		s.first = false;
		wipe(c);
		c.item = { name, good, life, ttl: life, age: 0 };
		c.ic.innerHTML = svg(name);
		c.nm.textContent = s.n > 3 && Math.random() < Math.min(0.6, 0.2 * (s.n - 3)) ? '' : name;
		c.el.classList.add('is-up');
		c.el.setAttribute('aria-label', name);
	};
	const clearBoard = () => cells.forEach((c) => (c.item ? leave(c, 'is-out', 0.2) : 0));
	const loseLife = () => {
		s.lives--;
		s.combo = 0;
		s.clean = 0;
		api.sfx('hurt');
		heads();
		root.classList.remove('is-hurt');
		void root.offsetWidth; // restart the shake
		root.classList.add('is-hurt');
		if (s.lives > 0) return;
		// Short beat before the end screen: the player sees why, and the finishing tap can't hit its buttons.
		s.phase = 'dead';
		s.wait = 1.1;
		clearBoard();
	};
	const hit = (c) => {
		if (!s || s.phase !== 'play' || !api.running || !c || !c.item) return;
		const { name, good, ttl, age } = c.item;
		if (!good) {
			// It appeared under a finger already on its way down, or it is already leaving: not a decision.
			if (age < 0.2 || ttl <= 0) return;
			s.wrong[name] = (s.wrong[name] || 0) + 1;
			leave(c, 'is-bad', 0.5);
			float(c, 'یک جان کم شد', true);
			say(`«${name}» با «${name[0]}» شروع می‌شود، نه «س»`, 'bad');
			loseLife();
			return;
		}
		s.hits++;
		s.combo++;
		s.best = Math.max(s.best, s.combo);
		const pts = 50 + Math.min(s.combo, 8) * 10;
		add(pts);
		leave(c, 'is-got', 0.3);
		float(c, `+${fa(pts)}`);
		if (s.combo >= 15) api.unlock('combo15');
		if (CLASSIC.includes(name) && !s.got.has(name)) {
			s.got.add(name);
			trayEl.setAttribute('aria-label', `${fa(s.got.size)} سین از ۷`);
			fly(c, name);
			const f = NOTES[s.got.size - 1];
			api.sfx([['triangle', f, f, 0.14, 0.09], ['sine', f * 2, f * 2, 0.1, 0.04, 0.05]]);
			if (s.got.size === 7) return full();
			if (msgEl.dataset.tone || s.got.size > 3) say(s.got.size > 3 ? `فقط ${fa(7 - s.got.size)} سین دیگر تا سفره کامل` : HINT);
		} else {
			api.sfx('coin');
			if (GUEST.includes(name) && !s.guest) {
				s.guest = true;
				say(`«${name}» هم «س» دارد: امتیاز می‌گیری، ولی جزو هفت‌تای سفره نیست`);
			}
		}
		heads();
	};
	const full = () => {
		const bonus = 700 + Math.floor(s.left) * 10;
		s.sets++;
		add(bonus);
		const heal = s.sets % 3 === 0 && s.sets < 13 && s.lives < 3;
		if (heal) s.lives++;
		s.phase = 'full';
		s.wait = 1.9;
		clearBoard();
		heads();
		root.classList.add('is-full');
		banner(`سفره ${fa(s.n)} کامل شد!`, `${fa(bonus)} امتیاز${heal ? ' و یک جان' : ''} گرفتی. ${NEWS[s.n + 1] || 'سفره بعدی تندتر است.'}`);
		say(HINT);
		petals();
		api.sfx('level');
		api.unlock('full');
		if (s.sets >= 3) api.unlock('three');
	};
	const deal = () => {
		s.phase = 'play';
		s.first = true;
		s.next = 0.15;
		root.classList.remove('is-full');
		banner('');
	};
	const summary = () => {
		const worst = Object.entries(s.wrong).sort((a, b) => b[1] - a[1])[0];
		const what = s.sets ? `${fa(s.sets)} سفره کامل چیدی و ${fa(s.hits)} سین برداشتی` : s.hits ? `${fa(s.hits)} سین برداشتی و ${fa(s.got.size)} تا از هفت سین را چیدی` : 'این بار سینی برنداشتی';
		const best = s.best > 2 ? `؛ بهترین زنجیره‌ات ${fa(s.best)} تا پشت‌سرهم بود` : '';
		const tip = s.late > 1 ? 'اول دنبال سین‌هایی برو که در فهرست هفت‌سین هنوز خاکستری‌اند.' : worst && 'صش'.includes(worst[0][0]) ? `گول «${worst[0]}» را خوردی: قبل از زدن، حرف اول اسم را ببین.` : 'قبل از زدن فقط حرف اول را نگاه کن؛ عجله لازم نیست.';
		return `${what}${best}. ${tip}`;
	};
	const tick = (now) => {
		raf = requestAnimationFrame(tick);
		const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
		last = now;
		for (const c of cells) {
			if (c.wait > 0 && (c.wait -= dt) <= 0) wipe(c);
		}
		if (s.phase !== 'play') {
			s.wait -= dt;
			if (s.wait > 0) return;
			if (s.phase === 'dead') {
				s.phase = 'over';
				cancelAnimationFrame(raf);
				api.over({ score: s.score, meta: { summary: summary() } });
				return;
			}
			if (s.phase === 'full') {
				s.n++;
				s.got.clear();
				s.left = limitOf(s.n);
				tray();
				heads();
			}
			deal();
		}
		s.left -= dt;
		s.clean += dt;
		if (s.clean >= 30 && !s.careful && s.hits > 4) {
			s.careful = true;
			api.unlock('careful');
		}
		if (s.left <= 0) {
			s.late++;
			s.left = limitOf(s.n);
			say('سال تحویل شد و سفره هنوز ناقص است!', 'bad');
			loseLife();
			clock();
			if (s.phase !== 'play') return;
		}
		clock();
		s.next -= dt;
		if (s.next <= 0) {
			spawn();
			s.next = gapOf(s.n) * rand(0.75, 1.2);
		}
		for (const c of cells) {
			const it = c.item;
			if (!it) continue;
			it.ttl -= dt;
			it.age += dt;
			const k = it.ttl / it.life;
			c.ring.style.strokeDashoffset = (100 * (1 - Math.max(0, k))).toFixed(1);
			if (k < 0.35 && !it.late) {
				it.late = true;
				c.el.classList.add('is-late');
			}
			// A sin stays takeable for a moment after its ring runs out, so a tap on the last frame counts.
			if (it.ttl <= (it.good ? -0.12 : 0)) {
				if (it.good && s.combo) {
					s.combo = 0;
					heads();
				}
				leave(c, 'is-out', 0.2);
			}
		}
	};
	const loop = () => {
		cancelAnimationFrame(raf);
		last = performance.now();
		raf = requestAnimationFrame(tick);
	};
	/** CSS animations and effects freeze and continue with the game. */
	const freeze = (on) => root.getAnimations && root.getAnimations({ subtree: true }).forEach((a) => (on ? a.playState === 'running' && a.pause() : a.playState === 'paused' && a.play()));

	/* --- input --- */
	const cellOf = (e) => e.target.closest && e.target.closest('.hs__cell');
	L.on(stage, 'pointerdown', (e) => {
		const el = cellOf(e);
		if (!el || e.button > 0) return;
		e.preventDefault();
		hit(cells[el.dataset.i]);
	});
	// Assistive tech sends a click with no pointer event.
	L.on(stage, 'click', (e) => {
		const el = cellOf(e);
		if (el && e.detail === 0 && !e.pointerType) hit(cells[el.dataset.i]);
	});
	const STEP = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
	L.on(window, 'keydown', (e) => {
		if (!api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		const m = STEP[e.key];
		if (m) {
			e.preventDefault();
			if (stage.contains(document.activeElement) && cellOf({ target: document.activeElement })) {
				const x = Math.min(2, Math.max(0, (focus % 3) + m[0]));
				const y = Math.min(2, Math.max(0, Math.floor(focus / 3) + m[1]));
				focus = y * 3 + x;
			}
			cells[focus].el.focus({ preventScroll: true });
			return;
		}
		if (e.key === 'Enter' || e.key === ' ') {
			const el = cellOf(e);
			if (!el) return;
			e.preventDefault();
			if (!e.repeat) hit(cells[el.dataset.i]);
			return;
		}
		if (e.repeat) return;
		// e.code = the physical key, so Persian layouts work too.
		let i = KEYS.indexOf(e.code);
		const d = /^(?:Numpad|Digit)([1-9])$/.exec(e.code);
		if (d) i = PAD.indexOf(+d[1]);
		if (i >= 0) hit(cells[i]);
	});
	L.on(stage, 'keyup', (e) => e.key === ' ' && cellOf(e) && e.preventDefault());

	const fresh = () => ({ score: 0, lives: 3, combo: 0, best: 0, hits: 0, sets: 0, n: 1, got: new Set(), left: limitOf(1), sec: -1, next: 0, dry: 0, late: 0, clean: 0, careful: false, wrong: {}, first: true, phase: 'intro', wait: 1.5 });
	const show = () => {
		fxEl.innerHTML = '';
		cells.forEach(wipe);
		root.classList.remove('is-hurt', 'is-full', 'is-hurry');
		heads();
		tray();
		clock();
		say(HINT);
		banner(s.n > 1 ? `سفره ${fa(s.n)}` : 'فقط «سین»ها را بردار', s.n > 1 ? 'از همین سفره ادامه بده' : 'هر هفت سین را پیش از تحویل سال پیدا کن');
	};

	const inst = {
		start() {
			s = fresh();
			api.setScore(0);
			show();
			loop();
		},
		pause() {
			cancelAnimationFrame(raf);
			freeze(true);
		},
		resume() {
			if (!s || s.phase === 'over') return;
			freeze(false);
			loop();
		},
		destroy() {
			cancelAnimationFrame(raf);
			L.off();
			stage.innerHTML = '';
			s = null;
			delete stage.kmprDebug;
		},
		serialize() {
			if (!s || s.lives <= 0 || !s.hits) return null;
			const { score, lives, combo, best, hits, sets, n, left, late, clean, careful, wrong } = s;
			const d = { score, lives, combo, best, hits, sets, n, left, late, clean, careful, wrong, got: [...s.got] };
			// Saved while a finished sofreh is being celebrated: continue with the next one.
			return s.phase === 'full' ? { ...d, n: n + 1, got: [], left: limitOf(n + 1) } : d;
		},
		restore(d) {
			s = { ...fresh(), ...d, got: new Set(d.got) };
			show();
		},
		get state() {
			return s;
		},
		cells,
	};
	stage.kmprDebug = inst;
	s = fresh();
	heads();
	tray();
	clock();
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
