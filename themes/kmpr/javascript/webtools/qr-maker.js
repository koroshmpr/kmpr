/**
 * /tools/qr-maker/ — QR code maker (markup: template-parts/webtools/widgets/qr-maker.php).
 * Link/text, WhatsApp chat, Wi-Fi, phone call and contact card → PNG / SVG, all inside the browser.
 * Contains its own encoder: ISO/IEC 18004 model 2, byte mode (UTF-8), versions 1–40, levels L M Q H, best of 8 masks.
 */

/* ---------------- QR encoder ---------------- */
// Per level, versions 1…40: error-correction codewords in each block, and the number of blocks.
const EC_LEN = {
  L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const BLOCKS = {
  L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
const LEVEL_BITS = { L: 1, M: 0, Q: 3, H: 2 };
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

// GF(256), polynomial 0x11D
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rsGenerator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(g.length + 1).fill(0);
    g.forEach((v, j) => { next[j] ^= v; next[j + 1] ^= mul(v, EXP[i]); });
    g = next;
  }
  return g.slice(1);
}
function rsRemainder(data, gen) {
  const r = new Array(gen.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    gen.forEach((g, i) => { r[i] ^= mul(g, f); });
  }
  return r;
}

/** Codewords (data + EC) that fit in a version. */
function rawCodewords(v) {
  let bits = (16 * v + 128) * v + 64;
  if (v > 1) {
    const n = Math.floor(v / 7) + 2;
    bits -= (25 * n - 10) * n - 55;
    if (v > 6) bits -= 36;
  }
  return bits >> 3;
}
const dataCodewords = (v, l) => rawCodewords(v) - EC_LEN[l][v - 1] * BLOCKS[l][v - 1];
/** Bytes of text that fit (mode indicator 4 bits + length 8/16 bits). */
const capacity = (v, l) => dataCodewords(v, l) - (v < 10 ? 2 : 3);

function alignment(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, last = 4 * v + 10;
  const step = v === 32 ? 26 : Math.ceil((4 * v + 4) / (2 * n - 2)) * 2;
  const out = [];
  for (let i = 0; i < n - 1; i++) out.unshift(last - i * step);
  return [6, ...out];
}

function codewords(bytes, v, level) {
  const total = dataCodewords(v, level);
  const len = bytes.length;
  // mode 0100, length, data, 0000 terminator: everything after the first nibble is nibble-shifted
  const head = v < 10 ? [len] : [len >> 8, len & 255];
  const src = [...head, ...bytes];
  const data = [];
  let carry = 4;
  for (const b of src) { data.push((carry << 4) | (b >> 4)); carry = b & 15; }
  data.push(carry << 4);
  for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) data.push(pad);

  const nb = BLOCKS[level][v - 1], ec = EC_LEN[level][v - 1];
  const short = Math.floor(total / nb), nShort = nb - (total % nb);
  const gen = rsGenerator(ec);
  const blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = data.slice(k, (k += short + (i < nShort ? 0 : 1)));
    blocks.push([d, rsRemainder(d, gen)]);
  }
  const out = [];
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b[0].length) out.push(b[0][i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b[1][i]);
  return out;
}

function penalty(m) {
  const n = m.length;
  let score = 0, dark = 0;
  for (let dir = 0; dir < 2; dir++) {
    for (let a = 0; a < n; a++) {
      let run = 0, prev = -1, hist = 0;
      for (let b = 0; b < n; b++) {
        const x = dir ? m[b][a] : m[a][b];
        if (x === prev) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else { run = 1; prev = x; }
        // finder-like 1011101 with four light modules on one side
        hist = ((hist << 1) | x) & 0x7ff;
        if (b >= 10 && (hist === 0x5d0 || hist === 0x05d)) score += 40;
        if (!dir) dark += x;
      }
    }
  }
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) if (m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) score += 3;
  return score + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
}

/** Text → { m: rows of 0/1, n, version, level, mask } or null when it does not fit. */
function encode(text, level = 'M') {
  const bytes = new TextEncoder().encode(text);
  let v = 1;
  while (v <= 40 && capacity(v, level) < bytes.length) v++;
  if (v > 40) return null;

  const n = 17 + 4 * v;
  const m = Array.from({ length: n }, () => new Uint8Array(n));
  const fixed = Array.from({ length: n }, () => new Uint8Array(n));
  const set = (r, c, x) => { if (r >= 0 && c >= 0 && r < n && c < n) { m[r][c] = x ? 1 : 0; fixed[r][c] = 1; } };

  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [r0, c0] of [[3, 3], [3, n - 4], [n - 4, 3]]) {
    for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) { const d = Math.max(Math.abs(r), Math.abs(c)); set(r0 + r, c0 + c, d !== 2 && d !== 4); }
  }
  const al = alignment(v), last = al.length - 1;
  al.forEach((r0, i) => al.forEach((c0, j) => {
    if ((!i && !j) || (!i && j === last) || (i === last && !j)) return;
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  }));
  if (v > 6) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    const bits = (v << 12) | rem;
    for (let i = 0; i < 18; i++) { const b = (bits >> i) & 1, a = n - 11 + (i % 3), k = Math.floor(i / 3); set(a, k, b); set(k, a, b); }
  }
  const format = (mask) => {
    const d = (LEVEL_BITS[level] << 3) | mask;
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    const bits = ((d << 10) | rem) ^ 0x5412;
    const b = (i) => (bits >> i) & 1;
    for (let i = 0; i < 6; i++) set(i, 8, b(i));
    set(7, 8, b(6)); set(8, 8, b(7)); set(8, 7, b(8));
    for (let i = 9; i < 15; i++) set(8, 14 - i, b(i));
    for (let i = 0; i < 8; i++) set(8, n - 1 - i, b(i));
    for (let i = 8; i < 15; i++) set(n - 15 + i, 8, b(i));
    set(n - 8, 8, 1);
  };
  format(0); // reserves the area

  const cw = codewords(bytes, v, level);
  let k = 0;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    const up = ((right + 1) & 2) === 0;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const c of [right, right - 1]) {
        if (!fixed[r][c] && k < cw.length * 8) { m[r][c] = (cw[k >> 3] >> (7 - (k & 7))) & 1; k++; }
      }
    }
  }

  const flip = (mask) => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!fixed[r][c] && MASKS[mask](r, c)) m[r][c] ^= 1; };
  let best = 0, low = Infinity;
  for (let i = 0; i < 8; i++) {
    flip(i); format(i);
    const p = penalty(m);
    if (p < low) { low = p; best = i; }
    flip(i);
  }
  flip(best); format(best);
  return { m, n, version: v, level, mask: best };
}

/* ---------------- what goes inside the code ---------------- */
const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
const clean = (s) => String(s || '').replace(/\p{Cs}/gu, '').replace(/\r\n?/g, '\n');
/** Invisible direction marks that come along when text is pasted from chat apps. */
const unmark = (s) => clean(s).replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '');
const isMail = (s) => /^[^\s@,;:<>()"]+@[^\s@.,;:/?]+(\.[^\s@.,;:/?]+)+$/.test(s);

/** «0912 345 6789», «+98…», «0098…», «912…», «021…», «+44…» → «+989123456789»; null when it is not a full number. */
function phone(raw) {
  let s = latin(unmark(raw)).replace(/[\s\-–—_.()/٫٬،,\u00a0]/g, '');
  // «09123456789+» happens when a plus is typed in a right-to-left field
  if (/^\d+\+$/.test(s)) s = '+' + s.slice(0, -1);
  if (!/^\+?\d+$/.test(s)) return null;
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (/^98\d{10}$/.test(s) || /^980\d{10}$/.test(s)) s = '+' + s;
  if (s.startsWith('+98')) {
    s = s.slice(3).replace(/^0/, '');
    return /^[1-9]\d{9}$/.test(s) ? '+98' + s : null;
  }
  if (s[0] === '+') return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
  if (/^0[1-9]\d{9}$/.test(s)) return '+98' + s.slice(1);
  return /^9\d{9}$/.test(s) ? '+98' + s : null;
}
/** Shown to the user: Iranian numbers the way people write them. */
const showPhone = (p) => fa(p.startsWith('+98') ? '0' + p.slice(3) : p);

/** A web address, completed with https:// and safe characters; '' when the text is not an address. */
function link(raw) {
  let s = unmark(raw).trim();
  if (!s || /\s/.test(s)) return '';
  if (!/^https?:\/\//i.test(s)) {
    if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s)) return '';
    s = 'https://' + s;
  }
  try {
    const u = new URL(s);
    return /^[\x21-\x7e]+$/.test(s) ? s : u.href;
  } catch (e) { return ''; }
}

const wifiEsc = (s) => s.replace(/([\\;,:"])/g, '\\$1');
const cardEsc = (s) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([;,])/g, '\\$1');
const bytesOf = (s) => new TextEncoder().encode(s).length;
const BAD_PHONE = 'شماره کامل نیست. مثلاً ۰۹۱۲۳۴۵۶۷۸۹ یا ۰۲۱۱۲۳۴۵۶۷۸؛ شماره‌ی خارج از ایران را با + و کد کشور بنویس.';

/**
 * Field values → { empty: hint } | { error, at: field } | { data, say: what a scan does, show: the value, ltr, note, file }.
 */
function payload(type, f) {
  if (type === 'text') {
    const t = clean(f.text).trim();
    if (!t) return { empty: 'لینک یا متن را بنویس تا کد همین‌جا ساخته شود.' };
    const u = link(t);
    if (u) return { data: u, say: 'با اسکن این کد، این صفحه باز می‌شود:', show: u, ltr: 1, file: 'link' };
    if (/^https?:\/\//i.test(t) && !/\s/.test(t)) return { error: 'این لینک کامل نیست. دوباره از نوار بالای مرورگر کپی‌اش کن.', at: 'text' };
    const mail = unmark(t);
    if (isMail(mail)) return { data: 'mailto:' + mail, say: 'با اسکن این کد، نوشتن ایمیل به این آدرس باز می‌شود:', show: mail, ltr: 1, file: 'email' };
    return { data: t, say: 'با اسکن این کد، این متن نشان داده می‌شود:', show: t, file: 'text' };
  }
  if (type === 'wa') {
    if (!unmark(f.wa).trim()) return { empty: 'شماره‌ی واتساپ را بنویس تا کد ساخته شود.' };
    const p = phone(f.wa);
    if (!p) return { error: BAD_PHONE, at: 'wa' };
    const msg = clean(f.wam).trim();
    return { data: `https://wa.me/${p.slice(1)}${msg ? '?text=' + encodeURIComponent(msg) : ''}`, say: msg ? 'با اسکن این کد، واتساپ با پیام آماده باز می‌شود برای:' : 'با اسکن این کد، گفت‌وگوی واتساپ باز می‌شود با:', show: showPhone(p), ltr: 1, file: 'whatsapp' };
  }
  if (type === 'wifi') {
    const ssid = clean(f.ssid).replace(/\n/g, '');
    if (!ssid.trim()) return { empty: f.open ? 'نام وای‌فای را بنویس تا کد ساخته شود.' : 'نام و رمز وای‌فای را بنویس تا کد ساخته شود.' };
    if (bytesOf(ssid) > 32) return { error: 'نام وای‌فای این‌قدر بلند نمی‌شود. همان نامی را بنویس که در گوشی می‌بینی.', at: 'ssid' };
    const pass = latin(clean(f.pass)).replace(/\n/g, '');
    if (!f.open) {
      if (!pass) return { empty: 'حالا رمز وای‌فای را بنویس. اگر رمز ندارد، تیکش را بزن.' };
      if (pass.length < 8) return { error: 'رمز وای‌فای دست‌کم ۸ حرف یا عدد دارد.', at: 'pass' };
      if (bytesOf(pass) > 64) return { error: 'رمز وای‌فای بیشتر از ۶۳ حرف نمی‌شود.', at: 'pass' };
    }
    let note = '';
    if (!f.open && /[^\x20-\x7e]/.test(pass)) note = 'در رمز حرف غیرانگلیسی هست. رمز وای‌فای معمولاً انگلیسی است؛ زبان صفحه‌کلید را نگاه کن.';
    else if (ssid !== ssid.trim()) note = 'اول یا آخر نام وای‌فای یک فاصله هست. اگر اشتباهی آمده، پاکش کن.';
    else if (!f.open && pass !== pass.trim()) note = 'اول یا آخر رمز یک فاصله هست. اگر اشتباهی آمده، پاکش کن.';
    return {
      data: `WIFI:T:${f.open ? 'nopass' : 'WPA'};S:${wifiEsc(ssid)};${f.open ? '' : `P:${wifiEsc(pass)};`}${f.hid ? 'H:true;' : ''};`,
      say: 'با اسکن این کد، گوشی به این وای‌فای وصل می‌شود:', show: ssid, ltr: 1, note, file: 'wifi',
    };
  }
  if (type === 'tel') {
    if (!unmark(f.tel).trim()) return { empty: 'شماره تلفن را بنویس تا کد ساخته شود.' };
    const short = latin(unmark(f.tel)).replace(/[\s-]/g, '');
    const p = /^[1-9]\d{2,5}$/.test(short) ? short : phone(f.tel);
    if (!p) return { error: BAD_PHONE, at: 'tel' };
    return { data: 'tel:' + p, say: 'با اسکن این کد، گوشی آماده‌ی تماس می‌شود با:', show: showPhone(p), ltr: 1, file: 'call' };
  }
  // contact card, vCard 3.0
  const g = (k) => clean(f[k]).replace(/\s+/g, ' ').trim();
  const fn = g('fn'), ln = g('ln'), org = g('org'), mail = unmark(g('mail')), site = unmark(g('site'));
  const full = [fn, ln].filter(Boolean).join(' ') || org;
  if (!full) return { empty: 'نام و شماره را بنویس تا کارت ویزیت ساخته شود.' };
  const v = ['BEGIN:VCARD', 'VERSION:3.0', `N:${cardEsc(ln)};${cardEsc(fn)};;;`, `FN:${cardEsc(full)}`];
  for (const [k, t] of [['mob', 'CELL'], ['land', 'WORK,VOICE']]) {
    if (!unmark(f[k]).trim()) continue;
    const p = phone(f[k]);
    if (!p) return { error: BAD_PHONE, at: k };
    v.push(`TEL;TYPE=${t}:${p}`);
  }
  if (org) v.push('ORG:' + cardEsc(org));
  if (g('job')) v.push('TITLE:' + cardEsc(g('job')));
  if (mail) {
    if (!isMail(mail)) return { error: 'ایمیل درست نیست. باید شبیه name@example.com باشد.', at: 'mail' };
    v.push('EMAIL:' + mail);
  }
  if (site) {
    const u = link(site);
    if (!u) return { error: 'آدرس سایت درست نیست. باید شبیه example.com باشد.', at: 'site' };
    v.push('URL:' + u);
  }
  if (g('adr')) v.push(`ADR;TYPE=WORK:;;${cardEsc(g('adr'))};;;;`);
  if (v.length === 4) return { empty: 'حالا شماره موبایل را هم بنویس.' };
  v.push('END:VCARD', '');
  return { data: v.join('\r\n'), say: 'با اسکن این کد، گوشی پیشنهاد می‌دهد این مخاطب ذخیره شود:', show: full, file: 'contact' };
}

/* ---------------- colours + drawing ---------------- */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** '' when phones can read the pair, otherwise the reason. */
function colourProblem(fg, bg) {
  const a = luminance(fg), b = luminance(bg);
  if (a >= b) return 'این رنگ را نگذاشتیم، چون کد باید از زمینه پررنگ‌تر باشد؛ وگرنه خیلی از گوشی‌ها آن را نمی‌خوانند.';
  return (b + 0.05) / (a + 0.05) < 4.5 ? 'این رنگ را نگذاشتیم، چون کد و زمینه خیلی به هم نزدیک می‌شدند و گوشی کد را نمی‌خواند. یکی پررنگ‌تر یا دیگری کم‌رنگ‌تر لازم است.' : '';
}

const QUIET = 4; // light margin the standard asks for, in modules

/** Horizontal runs of dark modules: [row, column, length]. */
function runs({ m, n }) {
  const out = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) { const s = c; while (c < n && m[r][c]) c++; out.push([r, s, c - s]); }
  return out;
}
function svg(q, fg, bg) {
  const s = q.n + QUIET * 2;
  const d = runs(q).map(([r, c, l]) => `M${c + QUIET} ${r + QUIET}h${l}v1h-${l}z`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges"><path fill="${bg}" d="M0 0h${s}v${s}H0z"/><path fill="${fg}" d="${d}"/></svg>`;
}
function draw(q, fg, bg, min) {
  const s = q.n + QUIET * 2, k = Math.ceil(min / s);
  const c = document.createElement('canvas');
  c.width = c.height = s * k;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg;
  runs(q).forEach(([r, col, l]) => x.fillRect((col + QUIET) * k, (r + QUIET) * k, l * k, k));
  return c;
}

/* ---------------- UI ---------------- */
const root = typeof document !== 'undefined' && document.querySelector('[data-qr]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];
  $('[data-qr-js]').removeAttribute('hidden');
  const img = $('[data-qr-img]'), ghost = $('[data-qr-ghost]'), msg = $('[data-qr-msg]'), acts = $('[data-qr-acts]');
  const toastEl = $('[data-qr-toast]'), cmsg = $('[data-qr-cmsg]');
  const fields = {};
  $$('[data-qr-f]').forEach((i) => { fields[i.dataset.qrF] = i; });
  const col = { fg: '#000000', bg: '#ffffff' };
  const COLOUR_HINT = cmsg.textContent;
  let type = 'text', level = 'M', cur = null, timer, tt;

  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), text.length > 30 ? 4000 : 1800);
  }
  const line = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; };
  const press = (sel, on) => $$(sel).forEach((b) => b.setAttribute('aria-pressed', String(on(b))));

  /** `quiet`: the field is still being typed in, so an unfinished value gets a hint instead of a red error. */
  function render(quiet) {
    clearTimeout(timer);
    const v = {};
    Object.entries(fields).forEach(([k, i]) => { v[k] = i.type === 'checkbox' ? i.checked : i.value; i.removeAttribute('aria-invalid'); });
    let p = payload(type, v);
    let q = null;
    if (p.data) {
      q = encode(p.data, level);
      if (!q) p = { error: level === 'L' ? 'این متن برای یک کد خیلی بلند است؛ کوتاهش کن یا لینکش را بگذار.' : 'این متن برای یک کد خیلی بلند است؛ کوتاهش کن یا مقاومت کد را روی «کم» بگذار.', at: { wa: 'wam', card: 'adr' }[type] || type };
    }
    const typing = quiet && p.at && document.activeElement === fields[p.at] && fields[p.at].tagName === 'INPUT';
    if (p.error && !typing) fields[p.at].setAttribute('aria-invalid', 'true');
    cur = q ? { q, file: p.file } : null;
    img.hidden = acts.hidden = !q;
    ghost.toggleAttribute('hidden', !!q);
    ghost.style.display = q ? 'none' : '';
    msg.textContent = '';
    if (!q) {
      msg.append(line('text-lg font-bold leading-8 ' + (p.error && !typing ? 'text-rose-300' : 'text-slate-200'), p.error || p.empty));
      return;
    }
    img.src = draw(q, col.fg, col.bg, 800).toDataURL('image/png');
    img.alt = `کد QR. ${p.say} ${p.show}`.slice(0, 200);
    msg.append(line('text-sm font-bold leading-7 text-amber-300', p.say));
    const b = line('mt-1 line-clamp-3 text-lg font-black leading-8 text-white [overflow-wrap:anywhere]', p.show);
    b.dir = p.ltr ? 'ltr' : 'auto';
    if (p.ltr) {
      b.style.textAlign = 'right';
      if (/^(link|email|wifi)$/.test(p.file)) b.style.fontFamily = 'ui-monospace,Menlo,Consolas,monospace'; // real Latin digits, as typed
    }
    msg.append(b);
    const note = p.note || (q.version > 11 ? 'نوشته بلند است و خانه‌های کد ریز شده. کد را بزرگ چاپ کن یا نوشته را کوتاه‌تر کن.' : '');
    if (note) msg.append(line('mt-2 text-sm leading-7 text-amber-200', note));
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(() => render(true), 150); };

  function save(blob, ext) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `qr-${cur.file}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast('فایل دانلود شد');
  }
  const png = () => new Promise((ok, no) => draw(cur.q, col.fg, col.bg, 1600).toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'));

  async function act(what) {
    render(); // a pending keystroke must not give the previous code
    if (!cur) return;
    if (what === 'svg') return save(new Blob([svg(cur.q, col.fg, col.bg)], { type: 'image/svg+xml' }), 'svg');
    if (what === 'png') return save(await png(), 'png');
    try {
      // the promise goes straight into ClipboardItem: Safari only allows the write inside the click
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
      toast('عکس کد کپی شد');
    } catch (e) { toast('مرورگرت اجازه‌ی کپی عکس نداد؛ دکمه‌ی دانلود را بزن.'); }
  }

  function setColour(key, hex) {
    const next = { ...col, [key]: hex.toLowerCase() };
    const bad = colourProblem(next.fg, next.bg);
    cmsg.textContent = bad || COLOUR_HINT;
    cmsg.classList.toggle('text-rose-300', !!bad);
    cmsg.classList.toggle('text-slate-400', !bad);
    if (bad) return;
    Object.assign(col, next);
    press('[data-qr-ink]', (b) => b.dataset.qrInk === col.fg);
    later();
  }

  el.addEventListener('input', (e) => { if (e.target.matches('[data-qr-f]')) later(); else if (e.target.matches('[data-qr-c]')) setColour(e.target.dataset.qrC, e.target.value); });
  el.addEventListener('change', (e) => {
    if (e.target.matches('[data-qr-f]')) {
      if (e.target === fields.open) $('[data-qr-passbox]').hidden = e.target.checked;
      render();
    } else if (e.target.matches('[data-qr-c]')) { setColour(e.target.dataset.qrC, e.target.value); $$('[data-qr-c]').forEach((i) => { i.value = col[i.dataset.qrC]; }); }
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.qrType) {
      type = d.qrType;
      press('[data-qr-type]', (x) => x === b);
      $$('[data-qr-panel]').forEach((p) => { p.hidden = p.dataset.qrPanel !== type; });
      render();
    } else if (d.qrInk) { setColour('fg', d.qrInk); $('[data-qr-c=fg]').value = col.fg; } else if (d.qrLevel) {
      level = d.qrLevel;
      press('[data-qr-level]', (x) => x === b);
      render();
    } else if (d.qrDo) act(d.qrDo);
  });
  // browsers put old values back after «back» / reload
  $('[data-qr-passbox]').hidden = fields.open.checked;
  $$('[data-qr-c]').forEach((i) => { i.value = col[i.dataset.qrC]; });
  render();
}

export { encode, capacity, payload, phone, link, colourProblem, svg, QUIET }; // tests
