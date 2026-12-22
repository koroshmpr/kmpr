/**
 * Shared calendar engine for the /tools/ widgets (date converter, age calculator, …).
 * Internal unit = Julian Day Number. Jalali: Borkowski break-year algorithm (= jalaali-js, years -61…3177,
 * matches the official Iranian calendar). Hijri: Umm al-Qura via Intl + tabular fallback, with a ±1 day
 * offset for Iran's sighting-based calendar (setHOff, saved in localStorage by the caller).
 */
export const FA = '۰۱۲۳۴۵۶۷۸۹';
export const fa = (v) => String(v).replace(/\d/g, (d) => FA[d]);
export const pad = (n, l = 2) => String(n).padStart(l, '0');
export const div = (a, b) => ~~(a / b);
export const mod = (a, b) => a - ~~(a / b) * b;

/* ---------------- calendars ---------------- */
export const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

export function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
}
export function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  return { y: div(j, 1461) - 100100 + div(8 - gm, 6), m: gm, d: gd };
}
export function jalCal(jy) {
  let jp = BREAKS[0], jump = 0, leapJ = -14;
  const gy = jy + 621;
  for (let i = 1; i < BREAKS.length; i++) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
export const j2d = (jy, jm, jd) => { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; };
export function d2j(jdn) {
  const gy = d2g(jdn).y;
  let jy = gy - 621;
  const r = jalCal(jy);
  let k = jdn - g2d(gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { y: jy, m: 1 + div(k, 31), d: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { y: jy, m: 7 + div(k, 30), d: mod(k, 30) + 1 };
}
export const jLeap = (jy) => jalCal(jy).leap === 0;
export const jMonthLen = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : jLeap(jy) ? 30 : 29);
export const gLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const gMonthLen = (y, m) => [31, gLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

// Hijri: tabular (civil) arithmetic + Intl Umm al-Qura when the browser has it.
export const hCivilToD = (y, m, d) => d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439;
export function dToHCivil(jdn) {
  const y = Math.floor((30 * (jdn - 1948440) + 10646) / 10631);
  const m = Math.min(12, Math.ceil((jdn - (29 + hCivilToD(y, 1, 1))) / 29.5) + 1);
  return { y, m, d: jdn - hCivilToD(y, m, 1) + 1 };
}
export let HF = null;
try {
  const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
  if (/islamic/.test(f.resolvedOptions().calendar)) HF = f;
} catch (e) { /* tabular fallback */ }
export function utc(jdn) {
  const g = d2g(jdn);
  const t = new Date(Date.UTC(2000, 0, 1, 12));
  t.setUTCFullYear(g.y, g.m - 1, g.d);
  return t;
}
export const hCache = new Map();
export function dToHUmm(jdn) {
  if (!HF) return dToHCivil(jdn);
  if (hCache.has(jdn)) return hCache.get(jdn);
  const p = {};
  for (const x of HF.formatToParts(utc(jdn))) p[x.type] = x.value;
  const r = { y: parseInt(p.year, 10), m: parseInt(p.month, 10), d: parseInt(p.day, 10) };
  if (!r.y || !r.m || !r.d) return dToHCivil(jdn);
  hCache.set(jdn, r);
  return r;
}
export function hUmmToD(y, m, d) {
  const est = hCivilToD(y, m, d);
  for (let k = 0; k <= 4; k++) {
    for (const s of k ? [k, -k] : [0]) {
      const h = dToHUmm(est + s);
      if (h.y === y && h.m === m && h.d === d) return est + s;
    }
  }
  return null;
}
const savedOff = () => { try { return localStorage.getItem('kmpr_dc_hoff'); } catch (e) { return ''; } }; // storage may be blocked
export let hOff = parseInt(savedOff() || '0', 10) || 0; // Iran calendar = Umm al-Qura of (jdn + hOff)
export const d2h = (jdn) => dToHUmm(jdn + hOff);
export const h2d = (y, m, d) => { const r = hUmmToD(y, m, d); return r === null ? null : r - hOff; };
export const hMonthLen = (y, m) => { const a = h2d(y, m, 1); const b = m === 12 ? h2d(y + 1, 1, 1) : h2d(y, m + 1, 1); return a !== null && b !== null ? b - a : 30; };

/* ---------------- names ---------------- */
export const JM = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
export const JM_EN = ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'];
export const GM = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
export const GM_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const HM = ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'];
export const HM_EN = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'];
export const WD = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
export const WD_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const BURJ = ['حمل', 'ثور', 'جوزا', 'سرطان', 'اسد', 'سنبله', 'میزان', 'عقرب', 'قوس', 'جدی', 'دلو', 'حوت'];
export const SEASON = ['بهار', 'تابستان', 'پاییز', 'زمستان'];
export const CAL = { j: 'شمسی', g: 'میلادی', h: 'قمری' };
export const weekday = (jdn) => mod(jdn + 1, 7); // 0 = Sunday

/* ---------------- conversion API ---------------- */
export const toD = (c, y, m, d) => (c === 'j' ? j2d(y, m, d) : c === 'g' ? g2d(y, m, d) : h2d(y, m, d));
export const fromD = (c, jdn) => (c === 'j' ? d2j(jdn) : c === 'g' ? d2g(jdn) : d2h(jdn));
export const monthLen = (c, y, m) => (c === 'j' ? jMonthLen(y, m) : c === 'g' ? gMonthLen(y, m) : hMonthLen(y, m));
export const monthNames = (c) => (c === 'j' ? JM : c === 'g' ? GM : HM);
export const YEAR_RANGE = { j: [1, 3177], g: [622, 3798], h: [1, 3300] };

export function valid(c, y, m, d) {
  if (!(y >= YEAR_RANGE[c][0] && y <= YEAR_RANGE[c][1] && m >= 1 && m <= 12 && d >= 1)) return false;
  if (d > monthLen(c, y, m)) return false;
  if (c === 'h') { const x = h2d(y, m, d); return x !== null; }
  return true;
}

export function todayD() {
  // Tehran wall clock (UTC+3:30, no DST since 1401) — the site's audience; falls back to the device date.
  let t;
  try {
    const p = {};
    for (const x of new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date())) p[x.type] = x.value;
    t = { y: +p.year, m: +p.month, d: +p.day };
  } catch (e) {
    const n = new Date();
    t = { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
  }
  return g2d(t.y, t.m, t.d);
}

/* ---------------- parsing free text ---------------- */
export function normDigits(s) {
  return s.replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
}
export const clean = (s) => s.toLowerCase().replace(/[‌\s\-_]+/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا');
export const NAME_INDEX = (() => {
  const list = [];
  const add = (c, names) => names.forEach((n, i) => list.push([clean(n), c, i + 1]));
  add('j', JM); add('j', JM_EN); add('g', GM); add('g', GM_EN); add('h', HM); add('h', HM_EN);
  add('g', ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']);
  add('g', ['ژانویه', 'فوریه', 'مارچ', 'اپریل', 'می', 'جون', 'جولای', 'آگوست', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر']);
  add('h', ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الآخر', 'جمادی‌الاولی', 'جمادی‌الآخره', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذیقعده', 'ذیحجه']);
  add('j', ['', '', '', '', 'امرداد', '', '', '', '', '', '', '']);
  return list.filter((x) => x[0]).sort((a, b) => b[0].length - a[0].length);
})();

/** Text → {c, y, m, d} | null. `pref` = calendar to assume for ambiguous numeric input. */
export function parse(text, pref) {
  let s = normDigits(String(text || '')).trim();
  if (!s) return null;
  if (/^(امروز|today|now)$/i.test(s)) { const d = fromD(pref, todayD()); return { c: pref, ...d }; }
  let mc = null, mm = null;
  const words = s.replace(/[,،]/g, ' ').split(/[\s/.\-]+/).filter(Boolean);
  const nums = [];
  // Whole-name match on the joined text first (longest wins), so two-word names («ربیع الاول») stay whole.
  const all = clean(s.replace(/[\d/.,،]/g, ''));
  const whole = all && NAME_INDEX.find((x) => x[0].length >= 4 && all.includes(x[0]));
  if (whole) { mc = whole[1]; mm = whole[2]; }
  for (const w of words) {
    if (/^\d+$/.test(w)) { nums.push(parseInt(w, 10)); continue; }
    if (/^\d+(st|nd|rd|th|م|ام)$/i.test(w)) { nums.push(parseInt(w, 10)); continue; }
    if (mm !== null) continue;
    const cw = clean(w.replace(/\.$/, ''));
    const hit = NAME_INDEX.find((x) => x[0] === cw) || (cw.length >= 3 ? NAME_INDEX.find((x) => x[0].startsWith(cw) && x[0].length - cw.length <= 6) : null);
    if (hit) { mc = hit[1]; mm = hit[2]; }
  }
  let y, m, d;
  if (mm !== null) {
    if (nums.length < 2) return null;
    const yi = nums.findIndex((n) => n > 31);
    y = yi >= 0 ? nums[yi] : nums[1];
    d = yi === 0 ? nums[1] : nums[0];
    m = mm;
  } else {
    if (nums.length !== 3) return null;
    if (String(words[0]).length >= 3 || nums[0] > 31) [y, m, d] = nums;
    else { [d, m, y] = nums; if (m > 12 && d <= 12) [d, m] = [m, d]; }
  }
  if (y < 100 && !mc) y += y < 50 ? 1400 : 1300; // «۲/۵/۰۳» style short Jalali years
  let c = mc || pref;
  if (!mc) {
    if (y >= 1700) c = 'g';
    else if (y >= 1300 && y < 1500) c = pref === 'h' ? 'h' : 'j';
    else if (pref === 'g' && y < 1300) c = 'j';
  }
  return { c, y, m, d };
}


export function setHOff(v) {
  hOff = v;
}
