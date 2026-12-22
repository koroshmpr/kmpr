/**
 * /tools/image-resizer/ — make photos smaller on the device (markup: template-parts/webtools/widgets/image-resizer.php).
 * Main path: pick photos → a goal («under 200 KB», «under 1 MB», 3×4 crop, custom) → new size + download.
 * - Target size: highest quality that fits; below a readable floor the dimensions shrink instead (fit()).
 * - A file that already fits is not re-encoded: only its metadata is cut out (stripMeta()), so quality is untouched.
 * - Memory: one photo at a time, one decoded photo kept at most, bitmaps / canvases / object URLs released.
 * 1 KB = 1000 bytes here, so «under 200 KB» is also true where 1 KB = 1024.
 */

const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
const MAX_PIXELS = 16777216; // iOS canvas limit
const MAX_SIDE = 8192;
const MAX_FILES = 30;

/** Typed number → integer, null (empty) or NaN. Persian / Arabic / Latin digits; ٬ ، , and spaces are separators, ٫ . / decimal. */
function num(raw) {
  const s = latin(raw || '').replace(/[\s\u200c\u200e\u200f,٬،_']/g, '').replace(/[٫/]/g, '.');
  if (!s) return null;
  return /^\d+(\.\d*)?$/.test(s) ? Math.floor(parseFloat(s)) : NaN;
}

/** Bytes → «۱۹۷ کیلوبایت». */
function sizeText(b) {
  if (b < 1000) return `${fa(b)} بایت`;
  if (b < 9950) return `${fa((b / 1000).toFixed(1).replace(/\.0$/, '')).replace('.', '٫')} کیلوبایت`;
  if (b < 999500) return `${fa(Math.round(b / 1000))} کیلوبایت`;
  return `${fa((b / 1e6).toFixed(b < 9.95e6 ? 1 : 0).replace(/\.0$/, '')).replace('.', '٫')} مگابایت`;
}

/* ---------------- file bytes ---------------- */
const tag = (u, o, n = 4) => String.fromCharCode(...u.subarray(o, o + n));

/** Real type from the first bytes (names and mime types from phones are not reliable). */
function sniff(u) {
  if (u[0] === 0xff && u[1] === 0xd8) return 'jpeg';
  if (u[0] === 0x89 && tag(u, 1, 3) === 'PNG') return 'png';
  if (tag(u, 0) === 'RIFF' && tag(u, 8) === 'WEBP') return 'webp';
  if (tag(u, 0, 3) === 'GIF') return 'gif';
  if (tag(u, 0, 2) === 'BM') return 'bmp';
  if (tag(u, 4) === 'ftyp') {
    const brands = tag(u, 8, Math.min(u.length - 8, 40));
    if (/avi[fs]/.test(brands)) return 'avif';
    if (/hei[cxms]|hev[cx]|mif1|msf1/.test(brands)) return 'heic';
  }
  return '';
}

/** TIFF block of an Exif segment → {o: orientation 1–8, gps}. */
function readTiff(u, p) {
  const r = { o: 1, gps: false };
  const le = tag(u, p, 2) === 'II';
  if (!le && tag(u, p, 2) !== 'MM') return r;
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  try {
    let at = p + v.getUint32(p + 4, le);
    for (let n = v.getUint16(at, le); n > 0; n--, at += 12) {
      const id = v.getUint16(at + 2, le);
      if (id === 0x112) { const o = v.getUint16(at + 10, le); if (o > 0 && o < 9) r.o = o; }
      if (id === 0x8825) r.gps = v.getUint16(p + v.getUint32(at + 10, le), le) > 1; // 1 = only the version tag
    }
  } catch (e) { /* cut-off Exif: keep what was read */ }
  return r;
}

function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  parts.forEach((p) => { out.set(p, at); at += p.length; });
  return out;
}

/** Exif segment that holds nothing but the orientation. */
const orientSegment = (o) => new Uint8Array([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);

/**
 * JPEG → {data without metadata, o, gps, meta}. Pixels are copied bit for bit; colour profile and orientation stay.
 * Everything after the end marker (second pictures, motion photos) is dropped too, as it can carry its own location.
 */
function stripJpeg(u) {
  const parts = [u.subarray(0, 2)];
  const info = { o: 1, gps: false, meta: false };
  let i = 2;
  while (i + 4 <= u.length) {
    if (u[i] !== 0xff) return null;
    const m = u[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xd9) break;
    const end = i + 2 + (u[i + 2] << 8 | u[i + 3]);
    if (end > u.length) return null;
    if (m === 0xda) {
      let e = end;
      while (e + 1 < u.length && !(u[e] === 0xff && u[e + 1] !== 0 && u[e + 1] !== 0xff && (u[e + 1] < 0xd0 || u[e + 1] > 0xd7))) e++;
      if (e + 1 >= u.length) return null; // cut-off file
      parts.push(u.subarray(i, e));
      i = e;
      continue;
    }
    const icc = m === 0xe2 && tag(u, i + 4, 11) === 'ICC_PROFILE';
    if (m === 0xe1 && tag(u, i + 4) === 'Exif') { const x = readTiff(u, i + 10); info.o = x.o; info.gps = x.gps; }
    if ((m >= 0xe1 && m <= 0xef && m !== 0xee && !icc) || m === 0xfe) info.meta = true;
    else parts.push(u.subarray(i, end));
    i = end;
  }
  if (u[i] !== 0xff || u[i + 1] !== 0xd9) return null;
  parts.push(u.subarray(i, i + 2));
  if (info.o > 1) parts.splice(1, 0, orientSegment(info.o));
  return { data: join(parts), ...info };
}

/** Same for PNG (text, time and Exif chunks). */
function stripPng(u) {
  const parts = [u.subarray(0, 8)];
  const info = { o: 1, gps: false, meta: false };
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength);
  for (let i = 8; i + 12 <= u.length;) {
    const t = tag(u, i + 4), end = i + 12 + v.getUint32(i);
    if (end > u.length) return null;
    if (t === 'eXIf') Object.assign(info, readTiff(u, i + 8));
    if (/^(eXIf|tEXt|zTXt|iTXt|tIME)$/.test(t)) info.meta = true;
    else parts.push(u.subarray(i, end));
    if (t === 'IEND') return { data: join(parts), ...info };
    i = end;
  }
  return null;
}
const stripMeta = (u, type) => (type === 'jpeg' ? stripJpeg(u) : type === 'png' ? stripPng(u) : null);

/** Files → one ZIP without compression (photos are already compressed). files: [{name, data: Uint8Array}] */
let crcT;
function crc32(u) {
  if (!crcT) crcT = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  let c = -1;
  for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function zip(files, now = new Date()) {
  const body = [], dir = [];
  let at = 0, dirLen = 0;
  const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
  const date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
  files.forEach(({ name, data }) => {
    const n = new TextEncoder().encode(name);
    const head = (central) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30));
      const k = central ? 2 : 0;
      v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
      if (central) v.setUint16(4, 20, true);
      [20, 0x800, 0, time, date].forEach((x, j) => v.setUint16(4 + k + j * 2, x, true)); // 0x800 = UTF-8 names
      [crc32(data), data.length, data.length].forEach((x, j) => v.setUint32(14 + k + j * 4, x, true));
      v.setUint16(26 + k, n.length, true);
      if (central) v.setUint32(42, at, true);
      return new Uint8Array(v.buffer);
    };
    dir.push(head(true), n);
    dirLen += 46 + n.length;
    body.push(head(false), n, data);
    at += 30 + n.length + data.length;
  });
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, dirLen, true);
  e.setUint32(16, at, true);
  return [...body, ...dir, new Uint8Array(e.buffer)];
}

/* ---------------- decisions ---------------- */
/** Output type. Photos → JPG; see-through pictures keep their transparency; a 3×4 photo is always JPG on white. */
function outType(src, alpha, want, goal, webp) {
  if (want !== 'auto' && (want !== 'webp' || webp)) return want;
  if (goal === '3x4' || !alpha) return 'jpeg';
  return src === 'webp' && webp ? 'webp' : 'png';
}

/** 3:4 window inside a w×h photo. x, y = wanted centre (0–1), z = zoom ≥ 1; always inside the photo. */
function cropRect(w, h, { x, y, z }) {
  const cw = Math.min(w, h * 0.75) / z, ch = cw / 0.75;
  const keep = (c, len, full) => Math.min(Math.max(c * full - len / 2, 0), full - len);
  return { x: keep(x, cw, w), y: keep(y, ch, h), w: cw, h: ch };
}

/**
 * Find the best version of a w×h picture under `target` bytes.
 * encode(w, h, q) → {size, …}. lossless: quality has no effect, only dimensions. fixed: dimensions must stay.
 * Returns {r, w, h, q, ok}; ok = false when even the smallest version is bigger than the target.
 */
async function fit({ w, h, target, maxQ, lossless, fixed, encode }) {
  const floor = Math.min(maxQ, fixed ? 0.3 : 0.68);
  const lo = lossless ? 1 : floor;
  let s = 1, best = null, cur, failed = 0, fine = 0;
  for (let i = 0; i < 24; i++) {
    const W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
    const r = await encode(W, H, lo);
    cur = { r, w: W, h: H, q: lo, ok: r.size <= target };
    if (cur.ok) {
      best = cur;
      if (!lossless) break;
      if (!failed || ++fine > 3 || failed / s < 1.05) break; // PNG: climb back towards the last size that failed
      cur.s = s;
      s = (s + failed) / 2;
      continue;
    }
    if (best) { failed = s; if (++fine > 3) break; s = (best.s + s) / 2; continue; }
    if (fixed || Math.max(W, H) <= 32) return cur;
    failed = s;
    s *= Math.min(0.92, Math.max(0.2, Math.sqrt(target / r.size) * 0.93));
  }
  if (!best || lossless || best.q >= maxQ) return best || cur;
  const { w: W, h: H } = best;
  const top = await encode(W, H, maxQ);
  if (top.size <= target) return { r: top, w: W, h: H, q: maxQ, ok: true };
  for (let a = floor, b = maxQ, i = 0; i < 5 && best.r.size < target * 0.96; i++) {
    const q = (a + b) / 2;
    const r = await encode(W, H, q);
    if (r.size <= target) { best = { r, w: W, h: H, q, ok: true }; a = q; } else b = q;
  }
  return best;
}

/** «IMG_1.HEIC» → «IMG_1-small.jpg», unique inside `used`. */
function outName(name, type, goal, used = new Set()) {
  const base = (name.replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim().slice(0, 80) || 'photo') + (goal === '3x4' ? '-3x4' : '-small');
  const ext = type === 'jpeg' ? 'jpg' : type;
  let n = `${base}.${ext}`;
  for (let i = 2; used.has(n); i++) n = `${base}-${i}.${ext}`;
  used.add(n);
  return n;
}

/* ---------------- canvas ---------------- */
const free = (c) => { if (c) { c.width = 0; c.height = 0; } };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (!x) throw new Error('memory');
  x.imageSmoothingQuality = 'high';
  return [c, x];
}

/** Part of `src` → W×H canvas, halving step by step so fine detail (text, hair) does not turn jagged. */
function scaled(src, rect, W, H, white) {
  let { x, y, w, h } = rect, cur = src;
  while (w / W > 2.01 && h / H > 2.01) {
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    const [c, g] = canvas(hw, hh);
    g.drawImage(cur, x, y, w, h, 0, 0, hw, hh);
    if (cur !== src) free(cur);
    cur = c; x = 0; y = 0; w = hw; h = hh;
  }
  const [c, g] = canvas(W, H);
  if (white) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
  g.drawImage(cur, x, y, w, h, 0, 0, W, H);
  if (cur !== src) free(cur);
  return c;
}

const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('memory'))), 'image/' + type, type === 'png' ? undefined : q));

/** File → upright canvas (Exif orientation applied by the browser), at most MAX_PIXELS. */
async function decode(file) {
  let pic, url;
  try {
    try { pic = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
      url = URL.createObjectURL(file);
      pic = new Image();
      pic.src = url;
      await pic.decode();
    }
    const w = pic.naturalWidth || pic.width, h = pic.naturalHeight || pic.height;
    if (!w || !h) throw new Error('decode');
    const s = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)), MAX_SIDE / Math.max(w, h));
    const [c, g] = canvas(Math.max(1, Math.floor(w * s)), Math.max(1, Math.floor(h * s)));
    g.drawImage(pic, 0, 0, c.width, c.height);
    return { c, w, h };
  } finally {
    if (pic && pic.close) pic.close();
    if (url) URL.revokeObjectURL(url);
  }
}

function hasAlpha(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

/* ---------------- UI ---------------- */
const root = typeof document !== 'undefined' && document.querySelector('[data-ir]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(`[data-ir-${s}]`);
  const $$ = (s) => [...el.querySelectorAll(`[data-ir-${s}]`)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const svg = (d) => `<svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const DOWN = svg('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>');
  const SHARE = svg('<path d="M12 15V4M8 7.5 12 3.5l4 4M7 11H6a2 2 0 0 0-2 2v5.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-1"/>');
  const CROSS = svg('<path d="m6 6 12 12M18 6 6 18"/>');
  const SPIN = '<svg width="22" height="22" class="shrink-0 text-amber-300 motion-safe:animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const BIG = 'inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-black sm:w-auto';
  const MAIN = `${BIG} bg-amber-400 text-slate-950 hover:bg-amber-300`;
  const SECOND = `${BIG} border border-white/15 text-slate-100 hover:bg-white/5`;
  const AGAIN = '<button type="button" class="inline-flex min-h-13 items-center justify-center rounded-2xl px-4 text-sm font-bold text-slate-400 hover:text-slate-200" data-k="clear">از اول</button>';
  const dims = (w, h) => `<span dir="ltr">${fa(w)}×${fa(h)}</span>`;

  const file = $('file'), pick = $('pick'), answer = $('answer'), list = $('list'), frame = $('frame'), zoom = $('zoom');
  const [probe] = canvas(1, 1);
  const WEBP = probe.toDataURL('image/webp').startsWith('data:image/webp');
  const touch = matchMedia('(pointer: coarse)').matches;
  const opt = { goal: '200', type: 'auto', w34: 300, kb34: 200, kb: 500, w: null, q: 85 };
  let items = [], sel = null, uid = 0, gen = 0, busy = false, held = null, show = false, idle, wait, zipUrl;
  if (!WEBP) $$('type').find((b) => b.dataset.irType === 'webp').remove();
  $('js').removeAttribute('hidden');

  const drop = (url) => setTimeout(() => URL.revokeObjectURL(url), 3000); // an <img> or a download may still be reading it
  const say = (t) => { $('live').textContent = t; };
  const ready = (i) => i.out && !i.err;

  /* ----- decoded photo: the last one is kept for a short while so cropping and changing the goal feel instant ----- */
  function release() { if (held) free(held.c); held = null; }
  async function pixels(it) {
    clearTimeout(idle);
    if (!held || held.id !== it.id) { release(); held = { id: it.id, ...(await decode(it.file)) }; }
    return held.c;
  }

  /* ----- work ----- */
  const target = () => { const k = { 200: 200, 1000: 1000, '3x4': opt.kb34, custom: opt.kb }[opt.goal]; return k ? k * 985 : Infinity; };

  async function open(it) { // first look: real type, metadata, size and a light preview
    const bytes = new Uint8Array(await it.file.arrayBuffer());
    it.src = sniff(bytes);
    const s = stripMeta(bytes, it.src);
    if (s) { it.clean = new Blob([s.data], { type: 'image/' + it.src }); it.gps = s.gps; it.meta = s.meta; }
    const c = await pixels(it);
    it.w = held.w;
    it.h = held.h;
    const k = Math.min(1, 1400 / Math.max(c.width, c.height));
    const p = scaled(c, { x: 0, y: 0, w: c.width, h: c.height }, Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
    it.alpha = it.src !== 'jpeg' && it.src !== 'bmp' && hasAlpha(p);
    it.pre = URL.createObjectURL(await toBlob(p, it.alpha ? 'png' : 'jpeg', 0.92));
    free(p);
  }

  async function make(it) {
    if (!it.pre) await open(it);
    const { goal } = opt, max = target(), type = outType(it.src, it.alpha, opt.type, goal, WEBP);
    const o = { goal, type };
    const custom = goal === 'custom';
    const width = custom && opt.w && opt.w < it.w ? opt.w : it.w;
    // the file as it is (minus metadata) may already be the answer
    const same = goal !== '3x4' && width === it.w && (type === it.src || opt.type === 'auto') && it.clean && it.clean.size <= max
      && { goal, type: it.src, blob: it.clean, w: it.w, h: it.h, ok: true, same: true };
    if (same && !custom) return same;

    const c = await pixels(it);
    let rect = { x: 0, y: 0, w: c.width, h: c.height }, W = Math.min(width, c.width), H;
    if (goal === '3x4') {
      rect = cropRect(c.width, c.height, it.crop);
      W = opt.w34;
      H = Math.round(W / 0.75);
      o.blur = rect.w < W * 0.8;
    } else H = Math.max(1, Math.round((W * c.height) / c.width));
    let cv, key;
    const encode = (w, h, q) => {
      if (key !== w) { free(cv); cv = scaled(c, rect, w, h, type === 'jpeg'); key = w; }
      return toBlob(cv, type, q);
    };
    try {
      const f = await fit({ w: W, h: H, target: max, maxQ: custom ? opt.q / 100 : /webp|avif/.test(it.src) ? 0.82 : 0.92, // those are tight already: do not grow them
        lossless: type === 'png', fixed: goal === '3x4', encode });
      if (same && f.r.size >= it.clean.size) return same;
      return { ...o, blob: f.r, w: f.w, h: f.h, ok: f.ok, shrunk: f.w < W };
    } finally { free(cv); }
  }

  const WHY = {
    heic: 'این عکس با قالب HEIC آیفون ذخیره شده و این مرورگر آن را باز نمی‌کند. همین صفحه را در خود آیفون با Safari باز کن. برای عکس‌های بعدی هم در آیفون برو به Settings، بعد Camera، بعد Formats و «Most Compatible» را بزن تا JPG ذخیره شود.',
    memory: 'حافظه‌ی دستگاه برای این عکس کم آمد. برنامه‌ها و صفحه‌های دیگر را ببند و دوباره امتحان کن.',
    bad: 'این فایل باز نشد؛ شاید خراب است یا عکس نیست. عکس JPG، PNG یا WebP انتخاب کن.',
  };

  async function run() {
    if (busy) return;
    busy = true;
    for (;;) {
      const it = (sel && sel.gen !== gen && sel) || items.find((i) => i.gen !== gen);
      if (!it) break;
      const g = gen, crop = JSON.stringify(it.crop);
      await new Promise((ok) => setTimeout(ok)); // let the page paint between photos
      let o = null, err = '';
      try { o = await make(it); } catch (e) {
        release();
        err = !it.pre && it.src === 'heic' ? 'heic' : e.message === 'memory' || e instanceof RangeError ? 'memory' : 'bad';
      }
      if (!items.includes(it)) { if (it.pre) drop(it.pre); continue; } // removed meanwhile
      if (g !== gen || crop !== JSON.stringify(it.crop)) continue; // options changed meanwhile: do it again
      if (it.out) drop(it.out.url);
      it.out = o;
      it.err = err;
      if (o) o.url = URL.createObjectURL(o.blob);
      it.gen = g;
      if (err && !it.pre) { items = items.filter((i) => i !== it); if (sel === it) sel = items[0] || null; fail(it.file.name, WHY[err]); }
      render();
    }
    busy = false;
    idle = setTimeout(release, 45000);
    const n = items.filter(ready).length;
    const main = n && show && opt.goal !== '3x4' && answer.querySelector('[data-k]');
    show = false;
    if (main) { // phones: bring the download button out from under the fold and the site's bottom bar
      const by = main.getBoundingClientRect().bottom - (innerHeight - 100);
      if (by > 0) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    if (n) say(n === 1 && items.length === 1 ? `آماده شد: ${sizeText(items[0].out.blob.size)}` : `${fa(n)} عکس آماده شد`);
  }

  function redo(ms = 0) { clearTimeout(wait); wait = setTimeout(() => { gen++; render(); run(); }, ms); }

  function fail(name, text) {
    $('errors').insertAdjacentHTML('beforeend', `<p class="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm leading-7 text-rose-100">${name ? `<b class="block truncate text-right" dir="auto">${esc(name)}</b>` : ''}${text}</p>`);
  }

  function add(files) {
    files = [...files];
    if (!files.length) return;
    $('errors').innerHTML = '';
    const room = MAX_FILES - items.length;
    if (files.length > room) { fail('', `هر بار تا ${fa(MAX_FILES)} عکس را می‌شود کوچک کرد؛ بقیه را بعد از این‌ها انتخاب کن.`); files = files.slice(0, room); }
    const fresh = files.filter((f) => {
      if (f.size && (!f.type || (f.type.startsWith('image/') && f.type !== 'image/svg+xml'))) return true;
      fail(f.name, WHY.bad);
      return false;
    }).map((f) => ({ id: ++uid, file: f, crop: { x: 0.5, y: 0.4, z: 1 }, gen: -1 }));
    items.push(...fresh);
    if (fresh.length) { sel = fresh[0]; show = true; }
    render();
    run();
  }

  function remove(it) {
    items = items.filter((i) => i !== it);
    if (it.out) drop(it.out.url);
    if (it.pre) { drop(it.pre); it.pre = null; }
    if (held && held.id === it.id && !busy) release();
    if (sel === it) sel = items[0] || null;
    render();
  }

  /* ----- drawing ----- */
  function notes(it) {
    const o = it.out, n = [];
    const goal = { 200: '۲۰۰ کیلوبایت', 1000: '۱ مگابایت' }[o.goal] || sizeText((target() / 985) * 1000);
    if (!o.ok) n.push(`به ${goal} نرسید؛ این کوچک‌ترین نسخه‌ای است که از این عکس درمی‌آید.${o.goal === '3x4' ? ' عرض کمتری بنویس تا سبک‌تر شود.' : ''}`);
    if (o.same) n.push(o.goal === 'custom' ? 'با این تنظیم حجمش کمتر نمی‌شد؛ کیفیت عکس دست نخورد.' : `این عکس از اول هم کمتر از ${goal} بود؛ کیفیتش دست نخورد.`);
    if (o.blur) n.push('این تکه از عکس اصلی کوچک است و ممکن است کمی تار شود. بزرگ‌نمایی را کم کن یا عکس بزرگ‌تری بردار.');
    if (o.goal === 'custom' && opt.w > it.w) n.push(`عرض این عکس ${fa(it.w)} پیکسل است و بزرگ‌ترش نکردیم، چون تار می‌شد.`);
    if (it.alpha && o.type === 'jpeg') n.push('پس‌زمینه‌ی شفاف عکس، سفید شد.');
    if (o.type === 'png' && o.shrunk) n.push('فایل PNG فقط با کوچک شدن ابعاد سبک می‌شود.');
    if (o.type === 'jpeg' && /webp|avif|heic/.test(it.src)) n.push(`نوع فایل از ${it.src === 'webp' ? 'WebP' : it.src.toUpperCase()} به JPG عوض شد تا همه‌جا باز شود.`);
    if (it.src === 'gif') n.push('از فایل GIF فقط تصویر اولش ماند.');
    if (it.gps) n.push('محل عکس‌برداری داخل این عکس ذخیره شده بود؛ در فایل جدید نیست.');
    return n;
  }

  function drawAnswer() {
    const done = items.filter(ready), many = items.length > 1;
    const left = items.filter((i) => i.gen !== gen).length;
    answer.style.minHeight = left && answer.querySelector('[data-k]') ? `${answer.offsetHeight}px` : left ? answer.style.minHeight : ''; // no jump while working
    if (!items.length) {
      answer.innerHTML = '<p class="text-lg font-bold text-slate-200">عکس کم‌حجم اینجا آماده می‌شود.</p><p class="mt-2 text-sm leading-7 text-slate-400">یک عکس انتخاب کن؛ حجم قبل و بعدش را می‌بینی و همان‌جا دانلودش می‌کنی.</p>';
      return;
    }
    if (left) {
      answer.innerHTML = `<p class="flex items-center gap-3 text-lg font-bold text-slate-200">${SPIN}<span>${many ? `در حال آماده کردن… (${fa(items.length - left)} از ${fa(items.length)})` : 'در حال آماده کردن عکس…'}</span></p>`;
      return;
    }
    if (many) {
      const names = new Set(), a = done.reduce((s, i) => s + i.file.size, 0), b = done.reduce((s, i) => s + i.out.blob.size, 0);
      done.forEach((i) => { i.name = outName(i.file.name, i.out.type, i.out.goal, names); });
      answer.innerHTML = `
        <span class="text-sm font-bold text-amber-300">${fa(done.length)} عکس آماده است؛ روی هم:</span>
        <p class="mt-1 text-3xl font-black leading-[1.5] text-white md:text-4xl">${sizeText(b)}</p>
        <p class="mt-1 text-sm leading-7 text-slate-300">قبلاً ${sizeText(a)} بود${less(a, b)}.</p>
        <div class="mt-4 flex flex-wrap gap-2">${done.length ? `<button type="button" class="${MAIN}" data-k="zip">${DOWN}دانلود همه (فایل ZIP)</button>` : ''}${AGAIN}</div>`;
      return;
    }
    const it = items[0];
    if (it.err) { answer.innerHTML = `<p class="text-base font-bold leading-8 text-rose-200">${WHY[it.err]}</p>${AGAIN}`; return; }
    const o = it.out;
    it.name = outName(it.file.name, o.type, o.goal);
    const f = touch && navigator.canShare && new File([o.blob], it.name, { type: o.blob.type });
    answer.innerHTML = `
      <span class="text-sm font-bold text-amber-300">حجم جدید عکس:</span>
      <p class="mt-1 text-3xl font-black leading-[1.5] text-white md:text-4xl" data-ir-new>${sizeText(o.blob.size)}</p>
      <p class="mt-1 text-sm leading-7 text-slate-300">قبلاً ${sizeText(it.file.size)} بود${less(it.file.size, o.blob.size)}. ${o.w === it.w && o.h === it.h ? `اندازه‌اش همان ${dims(o.w, o.h)} پیکسل است` : `اندازه‌اش از ${dims(it.w, it.h)} به ${dims(o.w, o.h)} پیکسل رسید`}.</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <a class="${MAIN}" data-k="dl" href="${o.url}" download="${esc(it.name)}">${DOWN}دانلود عکس</a>
        ${f && navigator.canShare({ files: [f] }) ? `<button type="button" class="${SECOND}" data-k="share">${SHARE}فرستادن یا ذخیره</button>` : ''}${AGAIN}
      </div>
      ${noteList(it)}`;
  }
  const less = (a, b) => { const p = Math.floor((1 - b / a) * 100); return p > 0 ? `؛ ${fa(p)}٪ کمتر شد` : ''; };
  const noteList = (it) => { const n = notes(it); return n.length ? `<ul class="mt-4 grid gap-1 border-t border-white/10 pt-3 text-sm leading-7 text-slate-300">${n.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''; };

  function drawList() {
    if (items.length < 2) { list.innerHTML = ''; return; }
    const SQ = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl';
    list.innerHTML = items.map((i) => {
      const o = i.out, wip = i.gen !== gen, nm = esc(i.file.name);
      const st = i.err && !wip ? 'آماده نشد' : wip || !o ? 'در نوبت…' : `<span class="text-slate-400">${sizeText(i.file.size)}</span> ← <b class="whitespace-nowrap text-slate-100">${sizeText(o.blob.size)}</b>`;
      return `<li class="py-2">
        <div class="flex items-center gap-1">
          <button type="button" class="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-start hover:bg-white/5 aria-pressed:bg-amber-400/10" data-k="s${i.id}" aria-pressed="${i === sel}" aria-label="دیدن ${nm}">
            <span class="size-12 shrink-0 overflow-hidden rounded-lg border bg-slate-800 ${i === sel ? 'border-amber-400' : 'border-white/10'}">${i.pre ? `<img alt="" class="size-full object-cover" src="${i.pre}">` : ''}</span>
            <span class="min-w-0 flex-1"><span class="block truncate text-right text-xs text-slate-400" dir="auto">${nm}</span><span class="mt-1 block text-xs leading-5 text-slate-300">${st}</span></span>
          </button>
          ${ready(i) && !wip ? `<a class="${SQ} bg-amber-400 text-slate-950 hover:bg-amber-300" data-k="d${i.id}" href="${o.url}" download="${esc(i.name || outName(i.file.name, o.type, o.goal))}" aria-label="دانلود ${nm}">${DOWN}</a>` : ''}
          <button type="button" class="${SQ} text-slate-400 hover:bg-white/5 hover:text-slate-100" data-k="x${i.id}" aria-label="برداشتن ${nm} از فهرست">${CROSS}</button>
        </div>
        ${i === sel && !wip ? (i.err ? `<p class="pb-2 text-sm leading-7 text-rose-200">${WHY[i.err]}</p>` : o ? noteList(i).replace('mt-4', 'mt-1') : '') : ''}
      </li>`;
    }).join('');
  }

  function drawPreview() {
    const it = sel, o = it && it.out, cmp = $('compare'), crop = opt.goal === '3x4';
    $('crop').hidden = !(crop && it && it.pre);
    if (crop && it && it.pre) drawCrop();
    if (!it) ['before', 'after', 'cimg'].forEach((k) => $(k).removeAttribute('src'));
    if (!o || it.err || (o.goal === '3x4') !== crop) { cmp.hidden = true; return; }
    cmp.hidden = false;
    // height limit through the width, so the box keeps the photo's own shape
    Object.assign($('box').style, { aspectRatio: `${o.w}/${o.h}`, width: `min(100%, calc(${(o.goal === '3x4' ? 20 : 28)}rem * ${(o.w / o.h).toFixed(4)}), ${Math.max(160, o.w)}px)` });
    set($('after'), o.url);
    [$('box'), $('old')].forEach((x) => { x.style.background = o.type === 'png' || o.type === 'webp' ? 'repeating-conic-gradient(#cbd5e1 0 25%,#fff 0 50%) 0 0/20px 20px' : ''; }); // chequered = see-through
    const pair = !crop && !o.same;
    if (pair) set($('before'), it.pre);
    [$('old'), $('marks'), $('split')].forEach((x) => { x.hidden = !pair; });
    $('cap').textContent = pair ? 'خط وسط را بکش تا قبل و بعد را مقایسه کنی.' : crop ? 'عکس آماده‌ی دانلود' : 'خود عکس تغییری نکرده است.';
  }
  const set = (img, url) => { if (img.getAttribute('src') !== url) img.src = url; };

  function drawCrop() {
    const it = sel, r = cropRect(it.w, it.h, it.crop), img = $('cimg');
    set(img, it.pre);
    Object.assign(img.style, { width: `${(it.w / r.w) * 100}%`, height: `${(it.h / r.h) * 100}%`, left: `${(-r.x / r.w) * 100}%`, top: `${(-r.y / r.h) * 100}%` });
    zoom.value = it.crop.z;
  }

  function render() {
    const k = el.contains(document.activeElement) && document.activeElement.dataset.k;
    if (zipUrl) { drop(zipUrl); zipUrl = null; }
    drawAnswer();
    drawList();
    drawPreview();
    const on = items.length > 0;
    pick.toggleAttribute('data-small', on);
    $('pick-t').textContent = !on ? 'انتخاب عکس' : 'اضافه کردن عکس';
    $('pick-t').classList.toggle('text-lg', !on);
    $('pick-s').hidden = on;
    if (k) { const b = el.querySelector(`[data-k="${k}"]`); if (b) b.focus({ preventScroll: true }); else if (k[0] === 'x') pick.focus({ preventScroll: true }); }
  }

  /* ----- crop: drag, two fingers, arrow keys, slider ----- */
  const ptr = new Map();
  let spread = 0;
  function move(dx, dy) { // in crop-window widths / heights
    const it = sel, r = cropRect(it.w, it.h, it.crop);
    it.crop.x = (r.x + r.w / 2 - dx * r.w) / it.w;
    it.crop.y = (r.y + r.h / 2 - dy * r.h) / it.h;
    const c = cropRect(it.w, it.h, it.crop); // do not run past the edge
    it.crop.x = (c.x + c.w / 2) / it.w;
    it.crop.y = (c.y + c.h / 2) / it.h;
    drawCrop();
  }
  const one = () => { if (sel) sel.gen = -1; clearTimeout(wait); wait = setTimeout(() => { render(); run(); }, 250); };
  const zoomTo = (z) => { if (!sel) return; sel.crop.z = Math.min(4, Math.max(1, z)); drawCrop(); };
  const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  frame.addEventListener('pointerdown', (e) => {
    if (!sel || ptr.size > 1) return;
    try { frame.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ }
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptr.size === 2) spread = gap() / sel.crop.z;
  });
  frame.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId);
    if (!p || !sel) return;
    const b = frame.getBoundingClientRect(), k = ptr.size;
    move((e.clientX - p.x) / b.width / k, (e.clientY - p.y) / b.height / k);
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (k === 2) zoomTo(gap() / spread);
  });
  ['pointerup', 'pointercancel'].forEach((n) => frame.addEventListener(n, (e) => { if (ptr.delete(e.pointerId) && !ptr.size) one(); }));
  frame.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !sel) return;
    e.preventDefault();
    move(d[0] * 0.03, d[1] * 0.03);
    one();
  });
  zoom.addEventListener('input', () => { zoomTo(+zoom.value); one(); });

  /* ----- options ----- */
  const press = (k, v) => $$(k).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(`data-ir-${k}`) === String(v))));
  const RULES = { kb: [5, 50000, 'حجم'], w: [16, MAX_SIDE, 'عرض'], w34: [60, 3000, 'عرض'], kb34: [5, 50000, 'حجم'] };
  const fields = Object.fromEntries($$('in').map((i) => [i.dataset.irIn, i]));
  function check() {
    let msg = '';
    (opt.goal === '3x4' ? ['w34', 'kb34'] : opt.goal === 'custom' ? ['kb', 'w'] : []).forEach((k) => {
      const v = num(fields[k].value), [a, b, label] = RULES[k];
      const bad = v === null ? k === 'w34' : !(v >= a && v <= b);
      fields[k].setAttribute('aria-invalid', String(bad));
      if (bad) msg = msg || `${label} را عددی بین ${fa(a)} و ${fa(b)} بنویس.`;
      else opt[k] = v;
    });
    $('inerr').textContent = msg;
    $('inerr').hidden = !msg;
    press('w34', opt.w34);
    return !msg;
  }
  const typing = {};
  Object.entries(fields).forEach(([k, i]) => i.addEventListener('input', () => {
    const at = i.selectionStart;
    i.value = fa(latin(i.value));
    i.setSelectionRange(at, at);
    clearTimeout(typing.t);
    typing.t = setTimeout(() => { if (check()) redo(); }, 600); // wait for the whole number before complaining
  }));

  $('q').addEventListener('input', (e) => { opt.q = +e.target.value; $('qv').textContent = `${fa(opt.q)}٪`; redo(300); });
  $('split').addEventListener('input', (e) => $('box').style.setProperty('--p', `${e.target.value}%`));

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button, a');
    if (!b) return;
    const d = b.dataset, k = d.k;
    if (b === pick) file.click();
    if (d.irGoal) {
      opt.goal = d.irGoal;
      press('goal', opt.goal);
      $$('panel').forEach((p) => { p.hidden = p.dataset.irPanel !== opt.goal; });
      check();
      redo();
    }
    if (d.irW34) { fields.w34.value = fa(d.irW34); if (check()) redo(); }
    if (d.irType) { opt.type = d.irType; press('type', opt.type); redo(); }
    if (!k) return;
    const it = items.find((i) => i.id === +k.slice(1));
    if (k[0] === 's' && it) { sel = it; render(); }
    if (k[0] === 'x' && it) remove(it);
    if (k === 'clear') { [...items].forEach(remove); $('errors').innerHTML = ''; pick.focus(); }
    if (k === 'share') {
      const i = items[0];
      navigator.share({ files: [new File([i.out.blob], i.name, { type: i.out.blob.type })] }).catch(() => {});
    }
    if (k === 'zip') {
      if (!zipUrl) {
        const g = gen, files = [];
        b.disabled = true;
        for (const i of items.filter(ready)) files.push({ name: i.name, data: new Uint8Array(await i.out.blob.arrayBuffer()) });
        b.disabled = false;
        if (g !== gen) return;
        zipUrl = URL.createObjectURL(new Blob(zip(files), { type: 'application/zip' }));
      }
      const a = document.createElement('a');
      a.href = zipUrl;
      a.download = 'photos.zip';
      a.click();
    }
  });
  file.addEventListener('change', () => { add(file.files); file.value = ''; });

  /* ----- drop and paste ----- */
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  el.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); pick.toggleAttribute('data-over', true); } });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) pick.removeAttribute('data-over'); });
  el.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); pick.removeAttribute('data-over'); add(e.dataTransfer.files); });
  document.addEventListener('paste', (e) => {
    const f = e.clipboardData && [...e.clipboardData.files].filter((x) => x.type.startsWith('image/'));
    if (f && f.length) { e.preventDefault(); add(f); }
  });
  render();
}

export { num, sizeText, sniff, readTiff, stripMeta, zip, crc32, outType, cropRect, fit, outName }; // tests
