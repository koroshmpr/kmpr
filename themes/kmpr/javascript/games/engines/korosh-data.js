/** «کوروش دیباگر» shared data: worlds, stage ids, saves and the star challenges (see KOROSH-DEBUGGER.md). */
import { fa } from './korosh-kit.js';
export const T = 16, ROWS = 15, VH = ROWS * T, CAM_TOP = 48, VIEW_H = VH - CAM_TOP, G = 0.42, GY = 13;
export const SAVE = 'kmpr_kr_progress';
export const STAGES_PER = 3;
export const WORLDS = [
	{ name: 'سایت کاله', sky: ['#4cc3ff', '#c8f1ff'], dirt: '#c8743a', dirtD: '#8a4a1f', top: '#5ccf3d', topD: '#2f8f23', theme: 'plains', foes: ['bug', 'bug', 'hopper', 'spam'], boss: 'megabug', bossName: 'باگ دامنه منقضی' },
	{ name: 'سرورهای قرعه‌کشی', sky: ['#05060f', '#141a3a'], dirt: '#2b4c9b', dirtD: '#172b5e', top: '#5b8cff', topD: '#2b4c9b', theme: 'under', foes: ['bug', 'clock', 'turret', 'hopper'], boss: 'server', bossName: 'سرور هنگ‌کرده زیر بار' },
	{ name: 'بازار گیلدا', sky: ['#ff9d3c', '#ffe3a1'], dirt: '#e2a65a', dirtD: '#a8692c', top: '#f4c27a', topD: '#c98a3e', theme: 'desert', foes: ['virus', 'hopper', 'clock', 'spam'], boss: 'scorpion', bossName: 'غول درگاه قطع' },
	{ name: 'برج قیمت‌های زنده', sky: ['#0b1033', '#2a2f72'], dirt: '#6b7280', dirtD: '#374151', top: '#9ca3af', topD: '#4b5563', theme: 'night', foes: ['virus', 'turret', 'clock', 'hopper', 'spam'], boss: 'deadline', bossName: 'ارباب ددلاین' },
	// side story (not counted in progress): drive the L90, then reach Maedeh on foot
	{ name: 'ترافیک تهران', sky: ['#f97316', '#fde68a'], dirt: '#3f3f46', dirtD: '#27272a', top: '#71717a', topD: '#fafafa', theme: 'drive', song: 'plains', foes: [] },
	{ name: 'کوچه مائده', sky: ['#4c1d95', '#f9a8d4'], dirt: '#78716c', dirtD: '#57534e', top: '#d6d3d1', topD: '#a8a29e', theme: 'date', song: 'night', foes: [] },
	{ name: 'بومهن تا پاسداران', sky: ['#475569', '#fdba74'], dirt: '#3f3f46', dirtD: '#27272a', top: '#78716c', topD: '#e7e5e4', theme: 'war', song: 'boss', foes: [] },
	{ name: 'باران منوچهری', sky: ['#1e293b', '#94a3b8'], dirt: '#57534e', dirtD: '#44403c', top: '#78716c', topD: '#a8a29e', theme: 'rain', song: 'under', foes: [] },
	{ name: 'صبح · ترافیک و پارکینگ', sky: ['#fbbf24', '#bae6fd'], dirt: '#3f3f46', dirtD: '#27272a', top: '#71717a', topD: '#fafafa', theme: 'drive', song: 'plains', foes: [] },
	{ name: 'دفتر پند · QC ترلو', sky: ['#e0f2fe', '#f8fafc'], dirt: '#64748b', dirtD: '#475569', top: '#94a3b8', topD: '#cbd5e1', theme: 'office', song: 'room', foes: [] },
	{ name: 'دفتر پند · آقای بخشی', sky: ['#cbd5e1', '#f1f5f9'], dirt: '#64748b', dirtD: '#475569', top: '#94a3b8', topD: '#cbd5e1', theme: 'office', song: 'boss', foes: [], boss: 'bakhshi', bossName: 'آقای بخشی' },
	{ name: 'بیورزونانس · OCR', sky: ['#ecfdf5', '#a7f3d0'], dirt: '#0f766e', dirtD: '#115e59', top: '#5eead4', topD: '#99f6e4', theme: 'office', song: 'room', foes: [] },
	{ name: 'بیورزونانس · ۲۵٬۰۰۰ مقاله', sky: ['#ecfdf5', '#d1fae5'], dirt: '#0f766e', dirtD: '#115e59', top: '#5eead4', topD: '#99f6e4', theme: 'office', song: 'plains', foes: [] },
	{ name: 'بیورزونانس · آقای عزیزی', sky: ['#d1fae5', '#f0fdf4'], dirt: '#0f766e', dirtD: '#115e59', top: '#5eead4', topD: '#99f6e4', theme: 'office', song: 'boss', foes: [], boss: 'azizi', bossName: 'آقای عزیزی' },
	{ name: 'سربازی · نامه‌رسانی', sky: ['#7dd3fc', '#fef3c7'], dirt: '#78716c', dirtD: '#57534e', top: '#a8a29e', topD: '#d6d3d1', theme: 'drive', song: 'plains', foes: [] },
	{ name: 'سربازی · پمپ‌بنزین شهریار', sky: ['#fcd34d', '#fef3c7'], dirt: '#78716c', dirtD: '#57534e', top: '#a8a29e', topD: '#d6d3d1', theme: 'drive', song: 'plains', foes: [] },
	{ name: 'سربازی · جاده مراغه', sky: ['#fb923c', '#1e293b'], dirt: '#3f3f46', dirtD: '#27272a', top: '#71717a', topD: '#fafafa', theme: 'drive', song: 'night', foes: [] },
];
export const MAIN_WORLDS = 4, SIDE0 = 100, WAR = 102, RAIN = 103, PAND0 = 104, BIO0 = 107, ARMY0 = 110, SHIFT0 = 200; // 110 courier · 111 fuel dialog · 112 Maragheh run · 107 OCR puzzle · 108 articles · 109 WordPress + boss Azizi · 104 parking · 105 Trello QC · 106 boss Bakhshi // side stages: 100 drive + 101 on foot (Maedeh), 102 the war-days mission
export const TOTAL = MAIN_WORLDS * STAGES_PER;
export const H_SMALL = 22, H_BIG = 32, P_W = 12;
export const STAR_SAVE = 'kmpr_kr_stars';
export const readStars = () => { try { return JSON.parse(localStorage.getItem(STAR_SAVE) || '{}'); } catch (e) { return {}; } };
export const CHALLENGE = {
	0: ['هیچ خط سالمی را نبند و هیچ لوپی رد نشود', (s) => s.leaked <= 3, (s) => !s.wrong && !s.leaked],
	1: ['بدون اشتباه تا ۱ بامداد', (s) => s.miss <= 1, (s) => s.miss === 0],
	2: ['دامنه را زیر ۲۰ ثانیه پس بگیر', (s) => s.t < 35, (s) => s.t < 20],
	3: ['بدون از دست دادن حتی یک ❤', (s) => s.hearts >= 2, (s) => s.hearts === 3],
	4: ['۳۰ قرعه‌کشی بدون خطا', (s) => s.miss <= 1, (s) => s.miss === 0],
	6: ['۲۰ کیف، ۴ مدل، زیر ۸۵٪ بودجه', (s) => s.spent <= s.budget * 0.95, (s) => s.spent <= s.budget * 0.85 && s.types >= 4],
	7: ['همه انتخاب‌ها مطابق بریف', (s) => s.score >= s.max - 2, (s) => s.score === s.max],
	8: ['درگاه وصل شود و هیچ مشتری‌ای نرود', (s) => s.lost <= 1, (s) => s.lost === 0],
	9: ['همه صفحه‌ها بدون اشتباه', (s) => s.miss <= 1, (s) => s.miss === 0],
	10: ['بدون شکایت و بدون ۴۲۹', (s) => s.strikes <= 1, (s) => !s.strikes && !s.r429],
	11: ['۱۰ تیکت بدون حتی یک باگ در پروداکشن', (s) => s.bugs <= 1, (s) => s.bugs === 0],
	5: ['ری‌استارت بدون مردن', (s) => s.bossTries <= 1, (s) => !s.bossTries],
	100: ['بدون تصادف تا کوچه مائده', (s) => s.crashes <= 2, (s) => s.crashes === 0],
	101: ['حوصله مائده بالای نصف بماند', (s) => s.pat >= 25, (s) => s.pat >= 50],
	102: ['بدون آسیب از انفجارها', (s) => s.hp >= 2, (s) => s.hp === 3],
	103: ['همه تسک‌ها به موقع', (s) => s.tasksDone >= 3, (s) => s.tasksDone >= 3 && !s.taskFails],
	104: ['قبل از ۷:۵۰ برسید', (s) => s.clock < 477, (s) => s.clock < 470],
	105: ['زنجیره ×۱۵ بدون خطا', (s) => s.miss <= 3, (s) => s.best >= 15],
	106: ['رتبه ۱ بدون مردن', (s) => s.bossTries <= 1, (s) => !s.bossTries],
	107: ['همه غلط‌های OCR را پیدا کن', (s) => s.found >= s.total * 0.8, (s) => s.found === s.total],
	108: ['بدون آسیب', (s) => s.timeLeft > 100, (s) => s.flawless],
	109: ['۶ از ۶ جواب درست', (s) => s.miss <= 1, (s) => s.ok === 6],
	110: ['ماموریت زیر ۹۰ ثانیه', (s) => s.timeLeft > 40, (s) => s.timeLeft > 70],
	111: ['بدون اینکه مسئول پمپ شک کند', () => true, (s) => !s.sus],
	112: ['بدون تصادف تا مراغه', (s) => s.crashes <= 2, (s) => s.crashes === 0],
};
export const challengeOf = (n) => CHALLENGE[n] || ['بدون آسیب', (s) => s.timeLeft > 120, (s) => s.flawless];
export const SIDE_SAVE = 'kmpr_kr_side';
export const WAR_SAVE = 'kmpr_kr_war', RAIN_SAVE = 'kmpr_kr_rain', PAND_SAVE = 'kmpr_kr_pand';
export const BIO_SAVE = 'kmpr_kr_bio', ARMY_SAVE = 'kmpr_kr_army';
export const SHIFT_NAMES = ['شکاف‌های کاله', 'باگ دامنه منقضی', 'زیرزمین سرورها', 'بازار آفتابی', 'غول درگاه قطع', 'برج قیمت‌ها', 'ارباب ددلاین'];
export const stageLabel = (n) => (n >= SHIFT0 ? `شیفت ${fa(n - SHIFT0 + 1)}` : n >= ARMY0 ? `سربازی ${fa(n - ARMY0 + 1)}` : n >= BIO0 ? `بیورزونانس ${fa(n - BIO0 + 1)}` : n >= PAND0 ? `پند ${fa(n - PAND0 + 1)}` : n === RAIN ? 'زیپ کیف' : n === WAR ? 'جنگ' : n >= SIDE0 ? `مائده ${fa(n - SIDE0 + 1)}` : `${fa(n + 1)} از ${fa(TOTAL)}`);
export const readArmy = () => { try { return Number(localStorage.getItem(ARMY_SAVE)) || 0; } catch (e) { return 0; } };
export const readBio = () => { try { return Number(localStorage.getItem(BIO_SAVE)) || 0; } catch (e) { return 0; } };
export const readPand = () => { try { return Number(localStorage.getItem(PAND_SAVE)) || 0; } catch (e) { return 0; } };
export const readRain = () => { try { return localStorage.getItem(RAIN_SAVE) === '1'; } catch (e) { return false; } };
export const readWar = () => { try { return localStorage.getItem(WAR_SAVE) === '1'; } catch (e) { return false; } };
export const readSide = () => { try { return Number(localStorage.getItem(SIDE_SAVE)) || 0; } catch (e) { return 0; } };
export const writeSide = (v) => { try { if (v > readSide()) localStorage.setItem(SIDE_SAVE, String(v)); } catch (e) { /* ignore */ } };
export const readProgress = () => { try { return Math.max(0, Math.min(TOTAL - 1, Number(localStorage.getItem(SAVE)) || 0)); } catch (e) { return 0; } };
export const writeProgress = (n) => { if (n >= SIDE0) return; try { if (n > readProgress()) localStorage.setItem(SAVE, String(Math.min(TOTAL - 1, n))); } catch (e) { /* ignore */ } };

/** «شیفت شب»: the classic platform levels of the four worlds (indexes for buildLevel); stage id = SHIFT0 + position. */
export const SHIFT = [1, 2, 4, 7, 8, 10, 11];
export const SHIFT_SAVE = 'kmpr_kr_shift';
export const readShift = () => { try { return Number(localStorage.getItem(SHIFT_SAVE)) || 0; } catch (e) { return 0; } };
/** World index of a stage id (for its name, colours and song). */
export const worldOf = (n) => (n >= SHIFT0 ? Math.floor(SHIFT[n - SHIFT0] / STAGES_PER) : n >= SIDE0 ? MAIN_WORLDS + (n - SIDE0) : Math.floor(n / STAGES_PER));
