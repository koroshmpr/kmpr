/**
 * /tools/invoice-maker/ — simple invoice / pre-invoice (markup: template-parts/webtools/widgets/invoice-maker.php).
 * Main path: item rows → payable total → print / save as PDF. The preview and the printed sheet share the same HTML.
 * Money is BigInt, so big totals stay exact. The draft, the seller and the logo live in localStorage only.
 */
import { fa, normDigits, JM, todayD, d2j, jMonthLen } from './lib-calendar.js';

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون', 'کوینتیلیون'];
const UNIT = { toman: 'تومان', rial: 'ریال' };
const TYPE = { inv: 'فاکتور', pre: 'پیش‌فاکتور' };
const MAX_ROWS = 100, PRICE_DIGITS = 12;

const group = (s) => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
const money = (n) => fa(group(n));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Persian digits, except in Latin names and codes («A4», «iPhone 13»). */
const faText = (s) => normDigits(String(s)).replace(/[A-Za-z][\w.\-/]*(?:\s+\d[\w.\-/]*)?|\d/g, (m) => (/[A-Za-z]/.test(m) ? m : fa(m)));

/** Whole BigInt → Persian words. */
function words(n) {
  n = BigInt(n);
  if (!n) return 'صفر';
  const out = [];
  for (let i = 0; n > 0n; i++, n /= 1000n) {
    const g = Number(n % 1000n), r = g % 100, p = [];
    if (!g) continue;
    if (g >= 100) p.push(HUNDREDS[Math.floor(g / 100)]);
    if (r && r < 20) p.push(ONES[r]);
    else if (r) { p.push(TENS[Math.floor(r / 10)]); if (r % 10) p.push(ONES[r % 10]); }
    out.unshift(g === 1 && i === 1 ? SCALES[1] : [p.join(' و '), SCALES[i]].filter(Boolean).join(' '));
  }
  return out.join(' و ');
}

/** Money text → digits only ('' when empty). A pasted «.00» tail is dropped, every separator is ignored. */
const digits = (raw) => normDigits(String(raw || '')).trim().replace(/[.٫/]\d\d$/, '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, PRICE_DIGITS);

/**
 * Decimal text → BigInt scaled by 10^places, or null when it is not a clear number. ٫ . / and a lone comma are the
 * decimal point; «1,500» and «۱٬۵۰۰» are thousands.
 */
function dec(raw, places) {
  let s = normDigits(String(raw || '')).replace(/[\s٬٪%]/g, '').replace(/،/g, ',');
  s = /^\d{1,3}(,\d{3})+([.٫/]\d*)?$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  const m = /^(\d{0,6})(?:[.٫/](\d*))?$/.exec(s);
  if (!m || !(m[1] || m[2])) return null;
  const f = (m[2] || '').replace(/0+$/, '');
  if (f.length > places) return null;
  return BigInt((m[1] || '0') + f.padEnd(places, '0'));
}
/** Scaled decimal → «۱٬۵۰۰٫۲۵». */
function decText(v, places) {
  const s = String(v).padStart(places + 1, '0'), f = s.slice(-places).replace(/0+$/, '');
  return fa(group(s.slice(0, -places)) + (f ? '٫' + f : ''));
}
const share = (n, by, of) => (n * by + of / 2n) / of; // rounded half up

/** All numbers of an invoice. `errors` name what the person has to fix; a broken part counts as zero. */
function calc(d) {
  const errors = [], rows = [];
  let sub = 0n;
  d.rows.forEach((r, i) => {
    const name = r.n.trim(), p = digits(r.p);
    if (!name && !p) return;
    const q = dec(r.q, 3), k = fa(i + 1);
    if (!q) errors.push({ i, f: 'q', t: `تعداد ردیف ${k} را درست بنویس.` });
    if (!p) errors.push({ i, f: 'p', t: `قیمت ردیف ${k} را ننوشته‌ای.` });
    if (!name) errors.push({ i, f: 'n', t: `اسم ردیف ${k} را ننوشته‌ای.` });
    const price = BigInt(p || 0), total = share(price, q || 0n, 1000n);
    sub += total;
    rows.push({ i, name, q: q || 0n, price, total });
  });
  let disc = 0n, tax = 0n, discPct = null, taxPct = null;
  if (rows.length && d.disc.trim()) {
    if (d.discMode === 'pct') {
      discPct = dec(d.disc, 2);
      if (discPct === null || discPct > 10000n) { errors.push({ f: 'disc', t: 'درصد تخفیف باید بین ۰ تا ۱۰۰ باشد.' }); discPct = null; } else disc = share(sub, discPct, 10000n);
    } else {
      disc = BigInt(digits(d.disc) || 0);
      if (disc > sub) { errors.push({ f: 'disc', t: 'تخفیف از جمع فاکتور بیشتر است.' }); disc = 0n; }
    }
  }
  if (rows.length && d.tax.trim()) {
    taxPct = dec(d.tax, 2);
    if (taxPct === null || taxPct > 10000n) { errors.push({ f: 'tax', t: 'درصد مالیات باید بین ۰ تا ۱۰۰ باشد.' }); taxPct = null; } else tax = share(sub - disc, taxPct, 10000n);
  }
  return { rows, sub, disc, discPct, tax, taxPct, total: sub - disc + tax, errors };
}

/** «12» → «13», «A-009» → «A-010», no digits → «… 2». */
function nextNo(no) {
  const s = normDigits(String(no)).trim();
  if (!s) return '1';
  const m = /^(.*?)(\d+)(\D*)$/.exec(s);
  return m ? m[1] + String(BigInt(m[2]) + 1n).padStart(m[2].length, '0') + m[3] : `${s} 2`;
}

const party = () => ({ name: '', phone: '', addr: '', id: '' });
const blankRow = () => ({ n: '', q: '1', p: '' });
const blank = () => ({ type: 'inv', unit: 'toman', no: '1', date: null, seller: { ...party(), card: '' }, buyer: party(), rows: [blankRow()], disc: '', discMode: 'amount', tax: '', note: '' });

/** Stored JSON → a safe draft (unknown keys dropped, every value a short string). */
function restore(raw) {
  const d = blank();
  let o;
  try { o = JSON.parse(raw); } catch (e) { return d; }
  if (!o || typeof o !== 'object') return d;
  const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null);
  for (const k of ['no', 'disc', 'tax', 'note']) d[k] = text(o[k], 600) ?? d[k];
  for (const k of ['seller', 'buyer']) for (const f in d[k]) d[k][f] = text((o[k] || {})[f], 200) ?? '';
  if (TYPE[o.type]) d.type = o.type;
  if (UNIT[o.unit]) d.unit = o.unit;
  if (o.discMode === 'pct') d.discMode = 'pct';
  if (Array.isArray(o.rows) && o.rows.length) d.rows = o.rows.slice(0, MAX_ROWS).map((r) => ({ n: text(r?.n, 160) ?? '', q: text(r?.q, 12) ?? '1', p: digits(text(r?.p, 30)) }));
  const t = o.date;
  if (Array.isArray(t) && t.length === 3 && t.every(Number.isInteger) && t[0] > 1300 && t[0] < 1600 && t[1] >= 1 && t[1] <= 12 && t[2] >= 1 && t[2] <= jMonthLen(t[0], t[1])) d.date = t;
  return d;
}
/** Card number in groups of four; everything else as written. */
const cardText = (s) => {
  const c = normDigits(s).replace(/[\s\-]/g, '');
  return /^\d{16}$/.test(c) ? c.replace(/(\d{4})(?=\d)/g, '$1 ') : /^IR\d{24}$/i.test(c) ? c.toUpperCase().replace(/(.{4})(?=.)/g, '$1 ') : normDigits(s).trim();
};
const dateText = (t) => `${fa(t[2])} ${JM[t[1] - 1]} ${fa(t[0])}`;

/** Plain text for a chat message. */
function plain(d, c, date) {
  const u = UNIT[d.unit], L = [`${TYPE[d.type]}${d.no.trim() ? ` شماره ${faText(d.no.trim())}` : ''} - ${dateText(date)}`];
  if (d.seller.name.trim()) L.push(`فروشنده: ${faText(d.seller.name.trim())}`);
  if (d.buyer.name.trim()) L.push(`خریدار: ${faText(d.buyer.name.trim())}`);
  L.push('');
  c.rows.forEach((r, i) => L.push(`${fa(i + 1)}. ${faText(r.name) || 'کالا'}: ${decText(r.q, 3)} × ${money(r.price)} = ${money(r.total)} ${u}`));
  L.push('');
  if (c.disc || c.tax) L.push(`جمع: ${money(c.sub)} ${u}`);
  if (c.disc) L.push(`تخفیف: ${money(c.disc)} ${u}`);
  if (c.tax) L.push(`مالیات (${decText(c.taxPct, 2)}٪): ${money(c.tax)} ${u}`);
  L.push(`قابل پرداخت: ${money(c.total)} ${u}`, `به حروف: ${words(c.total)} ${u}`);
  if (d.seller.card.trim()) L.push(`شماره کارت یا شبا: ${cardText(d.seller.card)}`);
  if (d.note.trim()) L.push('', faText(d.note.trim()));
  return L.join('\n');
}

/** The sheet itself: light paper, fixed px sizes (794px = A4 width), used by the preview and by print. */
function sheet(d, c, date, logo) {
  const u = UNIT[d.unit];
  const box = (title, p) => {
    const line = (k, v, ltr) => (v.trim() ? `<p class="mt-[4px] flex gap-[6px]"><span class="shrink-0 text-slate-500">${k}:</span><span class="min-w-0 whitespace-pre-line"${ltr ? ' dir="ltr"' : ''}>${esc(faText(v.trim()))}</span></p>` : '');
    return `<div class="min-w-0 flex-1 rounded-[8px] border border-slate-300 px-[14px] py-[10px] text-[13px] leading-[22px] wrap-anywhere">
      <p class="flex gap-[6px]"><span class="shrink-0 text-slate-500">${title}:</span><b class="min-w-0 text-[15px] font-bold">${esc(faText(p.name.trim())) || '<span class="font-normal text-slate-300">......................................</span>'}</b></p>
      ${line('تلفن', p.phone, 1)}${line('نشانی', p.addr)}${line('کد ملی یا اقتصادی', p.id, 1)}</div>`;
  };
  const cell = 'border border-slate-300 px-[8px] py-[8px]';
  const num = `${cell} text-center whitespace-nowrap`;
  const rows = c.rows.length ? c.rows.map((r, i) => `<tr class="break-inside-avoid"><td class="${num}">${fa(i + 1)}</td><td class="${cell} wrap-anywhere">${esc(faText(r.name)) || '-'}</td><td class="${num}">${decText(r.q, 3)}</td><td class="${num}">${money(r.price)}</td><td class="${num} font-bold">${money(r.total)}</td></tr>`).join('')
    : [1, 2, 3].map((i) => `<tr><td class="${num} text-slate-300">${fa(i)}</td>${`<td class="${cell}">&nbsp;</td>`.repeat(4)}</tr>`).join('');
  const sum = (k, v) => `<p class="flex justify-between gap-[12px] px-[14px] py-[7px]"><span class="text-slate-600">${k}</span><span class="whitespace-nowrap">${v}</span></p>`;
  return `<div class="text-[13px] leading-[22px] text-slate-900" dir="rtl">
    <div class="flex items-center justify-between gap-[24px] border-b-2 border-slate-900 pb-[16px]">
      <div class="flex min-w-0 items-center gap-[14px]">${logo ? `<img src="${esc(logo)}" alt="" class="h-[72px] w-auto max-w-[180px] shrink-0 object-contain">` : ''}<p class="min-w-0 text-[20px] leading-[30px] font-black wrap-anywhere">${esc(faText(d.seller.name.trim()))}</p></div>
      <div class="shrink-0 text-end"><p class="text-[24px] leading-[34px] font-black">${TYPE[d.type]}</p>
        ${d.no.trim() ? `<p><span class="text-slate-500">شماره:</span> <b>${esc(faText(d.no.trim()))}</b></p>` : ''}<p><span class="text-slate-500">تاریخ:</span> <b>${dateText(date)}</b></p></div>
    </div>
    <div class="mt-[16px] flex items-stretch gap-[12px]">${box('فروشنده', d.seller)}${box('خریدار', d.buyer)}</div>
    <table class="mt-[16px] w-full border-collapse"><thead><tr class="bg-slate-100 font-bold"><th scope="col" class="${num} w-[44px]">ردیف</th><th scope="col" class="${cell} text-start">شرح کالا یا خدمت</th><th scope="col" class="${num} min-w-[64px]">تعداد</th><th scope="col" class="${num} min-w-[110px]">قیمت واحد (${u})</th><th scope="col" class="${num} min-w-[120px]">مبلغ (${u})</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="mt-[16px] flex break-inside-avoid items-start justify-between gap-[20px]">
      <div class="min-w-0 flex-1 pt-[7px]">${c.rows.length ? `<p class="text-slate-500">مبلغ به حروف:</p><p class="mt-[2px] text-[14px] leading-[26px] font-bold">${words(c.total)} ${u}</p>` : ''}
        ${d.seller.card.trim() ? `<p class="mt-[10px] text-slate-500">شماره کارت یا شبا:</p><p class="mt-[2px] text-[14px] font-bold"><bdi dir="ltr">${esc(fa(cardText(d.seller.card)))}</bdi></p>` : ''}</div>
      <div class="w-[330px] shrink-0 divide-y divide-slate-300 overflow-hidden rounded-[8px] border border-slate-300">
        ${c.disc || c.tax ? sum('جمع', money(c.sub)) : ''}${c.disc ? sum(`تخفیف${c.discPct ? ` (${decText(c.discPct, 2)}٪)` : ''}`, money(c.disc)) : ''}${c.tax ? sum(`مالیات (${decText(c.taxPct, 2)}٪)`, money(c.tax)) : ''}
        <p class="flex items-center justify-between gap-[12px] bg-slate-100 px-[14px] py-[10px] font-black"><span>قابل پرداخت</span><span class="text-[17px] whitespace-nowrap">${money(c.total)} <span class="text-[12px]">${u}</span></span></p>
      </div>
    </div>
    ${d.note.trim() ? `<div class="mt-[16px] break-inside-avoid rounded-[8px] border border-slate-300 px-[14px] py-[10px]"><p class="text-slate-500">یادداشت:</p><p class="whitespace-pre-line wrap-anywhere">${esc(faText(d.note.trim()))}</p></div>` : ''}
    <div class="mt-[32px] flex h-[90px] break-inside-avoid justify-around text-slate-600"><p>مهر و امضای فروشنده</p><p>امضای خریدار</p></div>
  </div>`;
}

/* ---------------- UI ---------------- */
const root = typeof document !== 'undefined' && document.querySelector('[data-iv]');
if (root) init(root);

function init(el) {
  const $ = (n) => el.querySelector(`[data-iv-${n}]`);
  const all = (s) => el.querySelectorAll(s);
  const KEY = 'kmpr_inv_draft', LOGO = 'kmpr_inv_logo';
  const load = (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const store = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; } catch (e) { return false; } };

  $('js').removeAttribute('hidden');
  const rowsEl = $('rows'), answer = $('answer'), frame = $('frame'), paper = $('paper'), toastEl = $('toast'), undoBtn = $('undo'), file = $('logo');
  const sel = { d: el.querySelector('[data-iv-d=d]'), m: el.querySelector('[data-iv-d=m]'), y: el.querySelector('[data-iv-d=y]') };
  const today = () => { const t = d2j(todayD()); return [t.y, t.m, t.d]; };
  let D = restore(load(KEY));
  let logo = load(LOGO), prev = null, C, tt, zoom = false;
  if (!/^data:image\/(png|jpeg);base64,[\w+/=]+$/.test(logo)) logo = '';
  const date = () => D.date || today();

  function toast(t) {
    toastEl.textContent = t;
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 2600);
  }
  const save = () => store(KEY, JSON.stringify(D));

  /* ---------- fields ---------- */
  const at = (path) => { const [a, b] = path.split('.'); return b ? [D[a], b] : [D, a]; };
  const kindOf = (i) => (i.dataset.ivF === 'disc' && D.discMode === 'pct' ? 'dec' : i.dataset.kind);
  const show = (kind, v) => (kind === 'money' ? fa(group(digits(v))) : kind === 'dec' || kind === 'num' ? fa(normDigits(v)) : v);
  /** What was typed, with Persian digits and live separators; the caret stays after the same digit. */
  function format(i, kind) {
    if (!kind) return i.value;
    const typed = i.value;
    let next, pos = i.selectionStart;
    if (kind === 'money') {
      const before = normDigits(typed.slice(0, pos)).replace(/\D/g, '').length;
      next = show(kind, typed);
      if (before === normDigits(typed).replace(/\D/g, '').length) pos = next.length;
      else for (let n = 0, k = (pos = 0); k < next.length && n < before; k++) { if (next[k] !== '٬') n++; pos = k + 1; }
    } else {
      next = fa(normDigits(typed));
      if (kind === 'dec') next = next.replace(/[^۰-۹٫.,،/٬]/g, '');
      if (next.length !== typed.length) pos -= typed.length - next.length;
    }
    if (next !== typed) {
      i.value = next;
      if (document.activeElement === i) i.setSelectionRange(pos, pos);
    }
    return kind === 'money' ? digits(next) : normDigits(next);
  }

  const INPUT = 'min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-base font-bold text-slate-100 outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-amber-400/70 aria-[invalid=true]:border-rose-400/70';
  function drawRows() {
    const one = D.rows.length === 1;
    rowsEl.innerHTML = D.rows.map((r, i) => {
      const k = fa(i + 1);
      return `<li class="min-w-0 rounded-2xl border border-white/10 bg-slate-950/40 p-3" data-row="${i}">
        <div class="flex min-w-0 items-center gap-2">
          <input type="text" class="${INPUT}" data-r="n" maxlength="160" autocomplete="off" enterkeyhint="next" aria-label="اسم کالا یا خدمت، ردیف ${k}" placeholder="${i ? 'اسم کالا یا خدمت' : 'اسم کالا؛ مثلاً لیوان سرامیکی'}" value="${esc(r.n)}">
          <button type="button" class="grid size-12 shrink-0 place-items-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/5 hover:text-rose-300" data-del="${i}" aria-label="حذف ردیف ${k}"${one ? ' hidden' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>
        </div>
        <div class="mt-2 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
          <label class="block"><span class="mb-1 block text-xs leading-6 text-slate-400">تعداد</span><input type="text" inputmode="decimal" class="${INPUT} text-center" data-r="q" data-kind="dec" maxlength="10" autocomplete="off" enterkeyhint="next" aria-label="تعداد، ردیف ${k}" value="${show('dec', r.q)}"></label>
          <label class="block"><span class="mb-1 block text-xs leading-6 text-slate-400">قیمت هر واحد (<span data-iv-unit></span>)</span><input type="text" inputmode="numeric" class="${INPUT}" data-r="p" data-kind="money" autocomplete="off" enterkeyhint="next" aria-label="قیمت هر واحد، ردیف ${k}" placeholder="۲۵۰٬۰۰۰" value="${show('money', r.p)}"></label>
        </div>
        <p class="mt-2 text-sm text-slate-300 empty:hidden" data-line></p>
      </li>`;
    }).join('');
    $('add').hidden = D.rows.length >= MAX_ROWS;
  }
  function fillDate() {
    const [y, m, d] = date(), now = today()[0], opt = (v, t, on) => `<option value="${v}"${on ? ' selected' : ''}>${t}</option>`;
    const from = Math.min(y, now - 2), to = Math.max(y, now + 1);
    sel.y.innerHTML = Array.from({ length: to - from + 1 }, (_, i) => opt(from + i, fa(from + i), from + i === y)).join('');
    sel.m.innerHTML = JM.map((n, i) => opt(i + 1, n, i + 1 === m)).join('');
    sel.d.innerHTML = Array.from({ length: jMonthLen(y, m) }, (_, i) => opt(i + 1, fa(i + 1), i + 1 === d)).join('');
  }
  /** State → the whole form (first load, new invoice, undo). */
  function fill() {
    drawRows();
    all('[data-iv-f]').forEach((i) => { const [o, k] = at(i.dataset.ivF); i.value = show(kindOf(i), o[k]); });
    fillDate();
    drawLogo();
    render();
  }

  /* ---------- output ---------- */
  function fit() {
    const h = paper.offsetHeight, w = frame.clientWidth;
    if (!w) return;
    const s = zoom ? Math.max(1, w / 794) : w / 794;
    paper.style.transform = s === 1 ? '' : `scale(${s})`;
    frame.style.height = zoom && w < 794 ? 'min(75vh, 600px)' : `${Math.round(h * s)}px`;
    frame.style.overflow = zoom && w < 794 ? 'auto' : '';
    $('zoom').hidden = !zoom && w >= 700;
    $('pages').hidden = h <= 1124;
  }
  function render() {
    const u = UNIT[D.unit];
    C = calc(D);
    all('[data-iv-unit]').forEach((s) => { s.textContent = u; });
    all('[data-iv-set]').forEach((b) => b.setAttribute('aria-pressed', String(D[b.dataset.ivSet] === b.dataset.v)));
    const bad = (sel2, on) => { const i = el.querySelector(sel2); if (i) i.setAttribute('aria-invalid', String(on)); };
    const has = (f, i) => C.errors.some((e) => e.f === f && e.i === i);
    bad('[data-iv-f=disc]', has('disc'));
    bad('[data-iv-f=tax]', has('tax'));
    rowsEl.querySelectorAll('[data-row]').forEach((li, i) => {
      const r = C.rows.find((x) => x.i === i);
      li.querySelector('[data-line]').innerHTML = r && r.total ? `جمع این ردیف: <b class="text-slate-100">${money(r.total)}</b> ${u}` : '';
      li.querySelector('[data-r=q]').setAttribute('aria-invalid', String(has('q', i)));
    });
    $('meta').textContent = `${D.no.trim() ? `شماره \u2068${faText(D.no.trim())}\u2069، ` : ''}${dateText(date())}`;
    answer.innerHTML = C.rows.length
      ? `<span class="text-sm font-bold text-amber-300">مبلغ قابل پرداخت:</span>
        <p class="mt-1 ${money(C.total).length > 15 ? 'text-xl' : 'text-3xl'} leading-[1.5] font-black wrap-anywhere text-white">${money(C.total)} <span class="text-lg">${u}</span></p>
        <p class="mt-1 text-sm leading-7 text-slate-300">${words(C.total)} ${u}</p>
        ${C.errors.length ? `<p class="mt-2 text-sm leading-7 font-bold text-rose-300">${C.errors[0].t}${C.errors.length > 1 ? ` (و ${fa(C.errors.length - 1)} مورد دیگر)` : ''}</p>` : ''}`
      : '<p class="text-lg leading-8 font-bold text-slate-200">اسم کالا و قیمتش را بنویس تا فاکتور ساخته شود.</p><p class="mt-1 text-sm leading-7 text-slate-400">جمع، تخفیف، مالیات و مبلغ به حروف خودش حساب می‌شود.</p>';
    paper.innerHTML = `<div class="min-h-[1123px] bg-white p-[45px]">${sheet(D, C, date(), logo)}</div>`;
    fit();
  }

  /* ---------- print ---------- */
  const PRINT_CSS = '@page{size:A4;margin:0}#iv-print{display:none}@media print{html,body{background:#fff!important;height:auto!important;min-height:0!important;overflow:visible!important;margin:0!important;padding:0!important}body::before,body::after,body>*:not(#iv-print){display:none!important}#iv-print{display:block!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}#iv-print thead{display:table-header-group}#iv-print tfoot{display:table-footer-group}}';
  /**
   * The printed sheet sits next to the page and replaces it on paper. The outer table's empty head / foot repeat on
   * every page: they are the paper margins, so the browser has no room for its own address / date lines.
   */
  function buildSheet() {
    let s = document.getElementById('iv-print');
    if (!C.rows.length) { if (s) s.remove(); return null; }
    if (!s) { s = document.createElement('div'); s.id = 'iv-print'; document.body.appendChild(s); }
    const html = `<style>${PRINT_CSS}</style><table role="presentation" class="w-full"><thead><tr><td class="h-[12mm] p-0"></td></tr></thead><tfoot><tr><td class="h-[12mm] p-0"></td></tr></tfoot><tbody><tr><td class="px-[12mm] py-0">${sheet(D, C, date(), logo)}</td></tr></tbody></table>`;
    if (s.ivHtml !== html) { s.innerHTML = html; s.ivHtml = html; }
    return s;
  }
  let title = null;
  // Also covers Ctrl+P. The sheet is left in place afterwards: phones report «afterprint» before the page is captured.
  window.addEventListener('beforeprint', () => {
    if (!buildSheet() || title !== null) return;
    title = document.title; // browsers use the title as the PDF file name
    document.title = [TYPE[D.type], faText(D.no.trim()), D.buyer.name.trim()].filter(Boolean).join(' ').replace(/[\\/:*?"<>|\n]+/g, '-');
  });
  window.addEventListener('afterprint', () => { if (title !== null) { document.title = title; title = null; } });
  function needRow() {
    if (C.rows.length) return false;
    toast('اول اسم و قیمت یک کالا را بنویس.');
    rowsEl.querySelector('[data-r=n]').focus();
    return true;
  }
  async function print() {
    if (needRow()) return;
    if (!D.date) { D.date = today(); save(); } // a printed invoice keeps its date
    const s = buildSheet();
    await Promise.all([...s.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    try { window.print(); } catch (e) { toast('این مرورگر چاپ ندارد؛ صفحه را در کروم یا سافاری باز کن.'); }
  }

  async function copy() {
    if (needRow()) return;
    const text = plain(D, C, date());
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toast('متن فاکتور کپی شد');
  }

  /* ---------- logo ---------- */
  function drawLogo() {
    $('logo-box').hidden = $('logo-del').hidden = !logo;
    if (logo) $('logo-img').src = logo; else $('logo-img').removeAttribute('src');
    $('logo-pick').textContent = logo ? 'عوض کردن لوگو' : 'انتخاب عکس لوگو';
  }
  /** Shrinks the picture in the browser (it is printed 19 mm high), so it fits in localStorage. */
  function readLogo(f) {
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 300, h = img.naturalHeight || 300, s = Math.min(1, 540 / w, 300 / h);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      logo = c.toDataURL('image/png');
      if (logo.length > 250000) { // a photo: white behind it, then JPEG
        g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        logo = c.toDataURL('image/jpeg', 0.85);
      }
      URL.revokeObjectURL(url);
      const ok = store(LOGO, logo);
      drawLogo(); render();
      toast(ok ? 'لوگو اضافه شد' : 'لوگو روی برگه آمد، ولی مرورگر ذخیره‌اش نکرد.');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('این عکس باز نشد؛ یک عکس PNG یا JPG انتخاب کن.'); };
    img.src = url;
  }

  /* ---------- events ---------- */
  function touched() { if (prev) { prev = null; undoBtn.hidden = true; } save(); render(); }
  function replace(next, keepLogo, msg) {
    prev = { D, logo };
    D = next;
    if (!keepLogo) { logo = ''; store(LOGO, ''); }
    undoBtn.hidden = false;
    fill();
    toast(msg);
  }
  function addRow() {
    if (D.rows.length >= MAX_ROWS) { toast(`تا ${fa(MAX_ROWS)} ردیف جا می‌شود.`); return; }
    D.rows.push(blankRow());
    drawRows(); touched();
    rowsEl.lastElementChild.querySelector('[data-r=n]').focus();
  }

  el.addEventListener('input', (e) => {
    const i = e.target, li = i.closest('[data-row]');
    if (li && i.dataset.r) D.rows[+li.dataset.row][i.dataset.r] = format(i, i.dataset.kind);
    else if (i.dataset.ivF) { const [o, k] = at(i.dataset.ivF); o[k] = format(i, kindOf(i)); } else return;
    touched();
  });
  // Enter walks name → quantity → price → next row (a new one after the last)
  rowsEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.dataset.r) return;
    e.preventDefault();
    const list = [...rowsEl.querySelectorAll('[data-r]')], next = list[list.indexOf(e.target) + 1];
    if (next) { next.focus(); next.select(); } else if (D.rows[D.rows.length - 1].n.trim() || D.rows[D.rows.length - 1].p) addRow();
  });
  el.addEventListener('change', (e) => {
    if (e.target === file) { if (file.files[0]) readLogo(file.files[0]); file.value = ''; return; }
    if (!e.target.dataset.ivD) return;
    const y = +sel.y.value, m = +sel.m.value;
    D.date = [y, m, Math.min(+sel.d.value, jMonthLen(y, m))];
    fillDate(); touched();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const s = b.dataset;
    if (s.ivSet) {
      if (D[s.ivSet] === s.v) return;
      D[s.ivSet] = s.v;
      if (s.ivSet === 'discMode') { D.disc = ''; const i = el.querySelector('[data-iv-f=disc]'); i.value = ''; i.placeholder = s.v === 'pct' ? '۱۰' : '۵۰٬۰۰۰'; i.focus(); }
      touched();
    } else if (s.del) {
      const k = +s.del;
      D.rows.splice(k, 1);
      drawRows(); touched();
      rowsEl.children[Math.min(k, D.rows.length - 1)].querySelector('[data-r=n]').focus();
    } else if ('ivAdd' in s) addRow();
    else if ('ivPrint' in s) print();
    else if ('ivCopy' in s) copy();
    else if ('ivNew' in s) {
      const n = blank();
      replace({ ...n, type: D.type, unit: D.unit, seller: { ...D.seller }, tax: D.tax, note: D.note, no: C.rows.length ? nextNo(D.no) : D.no }, true, 'فاکتور جدید آماده است؛ مشخصات فروشنده ماند.');
      save();
      rowsEl.querySelector('[data-r=n]').focus();
    } else if ('ivClear' in s) {
      replace(blank(), false, 'همه‌ی اطلاعات از این مرورگر پاک شد.');
      store(KEY, '');
    } else if ('ivUndo' in s) {
      D = prev.D; logo = prev.logo; prev = null; undoBtn.hidden = true;
      store(LOGO, logo); save(); fill();
      toast('فاکتور قبلی برگشت');
      $('new').focus();
    } else if ('ivLogoPick' in s) file.click();
    else if ('ivLogoDel' in s) { logo = ''; store(LOGO, ''); drawLogo(); render(); $('logo-pick').focus(); }
    else if ('ivZoom' in s) {
      zoom = !zoom;
      b.setAttribute('aria-pressed', String(zoom));
      b.textContent = zoom ? 'کوچک کن' : 'بزرگ‌تر ببین';
      if (zoom) frame.tabIndex = 0; else frame.removeAttribute('tabindex');
      fit();
    }
  });
  new ResizeObserver(fit).observe(frame);
  if (D.discMode === 'pct') el.querySelector('[data-iv-f=disc]').placeholder = '۱۰';
  fill();
}

export { words, digits, dec, decText, calc, nextNo, restore, cardText, faText, plain, blank }; // tests
