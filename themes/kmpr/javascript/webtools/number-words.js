/**
 * /tools/number-to-words/ — number → Persian words (markup: template-parts/webtools/widgets/number-words.php).
 * Main path: type a number (Persian or English digits, with or without separators), pick rial / toman / none,
 * get the words + one copy button, and the other currency's amount underneath. BigInt, so up to 21 digits are exact.
 */

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون', 'کوینتیلیون'];
const FRACTION = ['', 'دهم', 'صدم', 'هزارم'];
const MAX_DIGITS = 21;

const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');

/** 0–999 → words ('' for 0). */
function three(n) {
  const h = Math.floor(n / 100), r = n % 100, parts = [];
  if (h) parts.push(HUNDREDS[h]);
  if (r >= 10 && r < 20) parts.push(TEENS[r - 10]);
  else {
    if (r >= 20) parts.push(TENS[Math.floor(r / 10)]);
    if (r % 10) parts.push(ONES[r % 10]);
  }
  return parts.join(' و ');
}

/** Non-negative integer string → words. */
function intWords(digits) {
  digits = digits.replace(/^0+/, '');
  if (!digits) return 'صفر';
  const groups = [];
  for (let i = digits.length; i > 0; i -= 3) groups.unshift(parseInt(digits.slice(Math.max(0, i - 3), i), 10));
  const parts = [];
  groups.forEach((g, i) => {
    if (!g) return;
    const scale = SCALES[groups.length - 1 - i];
    parts.push(scale === 'هزار' && g === 1 ? 'هزار' : [three(g), scale].filter(Boolean).join(' '));
  });
  return parts.join(' و ');
}

/** «۱۲۳» → «صد و بیست و سوم». */
function ordinal(words) {
  if (words.endsWith('یک')) return words === 'یک' ? 'یکم' : words + 'م';
  if (words.endsWith('سه')) return words.slice(0, -2) + 'سوم';
  if (words.endsWith('ی')) return words + '‌ام';
  return words + 'م';
}

/** Raw input → {neg, int, frac} or {error}. Accepts Persian/Arabic digits, ٬ , and spaces as separators, ٫ . / as decimal point. */
function parse(raw) {
  let s = latin(String(raw || '')).trim().replace(/[\s,٬_']/g, '').replace(/[٫/]/g, '.');
  if (!s) return { empty: true };
  let neg = false;
  if (/^[-−–]/.test(s)) { neg = true; s = s.slice(1); }
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return { error: 'فقط عدد بنویس؛ مثلاً ۱۲۵۰۰۰۰ یا ۱۲٬۵۰۰٬۰۰۰' };
  let [i = '', f = ''] = s.split('.');
  i = i.replace(/^0+(?=\d)/, '') || '0';
  f = f.replace(/0+$/, '');
  if (i.length > MAX_DIGITS) return { error: `عدد خیلی بزرگ است؛ تا ${fa(MAX_DIGITS)} رقم را می‌شود به حروف نوشت.` };
  if (f.length > 3) return { error: 'بعد از ممیز حداکثر سه رقم بنویس.' };
  return { neg: neg && (i !== '0' || f !== ''), int: i, frac: f };
}

function toWords(p) {
  let w = intWords(p.int);
  if (p.frac) {
    const fw = intWords(p.frac) + ' ' + FRACTION[p.frac.length];
    w = p.int === '0' ? fw : `${w} و ${fw}`;
  }
  return (p.neg ? 'منفی ' : '') + w;
}
const numText = (p) => (p.neg ? '−' : '') + fa(group(p.int)) + (p.frac ? '٫' + fa(p.frac) : '');

/* ---------------- UI ---------------- */
const root = document.querySelector('[data-nw]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  $('[data-nw-js]').removeAttribute('hidden');
  const input = $('[data-nw-in]');
  const answer = $('[data-nw-answer]');
  const extra = $('[data-nw-extra]');
  const toastEl = $('[data-nw-toast]');
  let unit = 'rial', tt;
  const ICON = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  const UNIT = { rial: 'ریال', toman: 'تومان', none: '' };

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toastEl.textContent = 'کپی شد';
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 1600);
  }

  function render() {
    const p = parse(input.value);
    if (p.empty || p.error) {
      answer.innerHTML = p.error
        ? `<p class="text-lg font-bold text-rose-300">${p.error}</p>`
        : '<p class="text-lg font-bold text-slate-200">یک عدد یا مبلغ بنویس تا به حروف نوشته شود.</p><p class="mt-2 text-sm leading-7 text-slate-400">مثلاً ۲۵۰۰۰۰۰ ؛ جداکننده‌ی سه‌رقمی خودش اضافه می‌شود.</p>';
      extra.innerHTML = '';
      return;
    }
    const words = toWords(p);
    const full = UNIT[unit] ? `${words} ${UNIT[unit]}` : words;
    answer.innerHTML = `
      <span class="text-sm font-bold text-amber-300">${numText(p)} ${UNIT[unit]} به حروف:</span>
      <p class="mt-2 text-2xl font-black leading-[1.6] text-white md:text-3xl">${full}</p>
      <button type="button" class="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300 sm:w-auto" data-copy="${full}">${ICON}کپی به حروف</button>`;

    const rows = [];
    // the same amount in the other currency (1 toman = 10 rial)
    if (unit === 'rial' && !p.frac) {
      const t = p.int.length > 1 ? p.int.slice(0, -1) : '0';
      const last = p.int.slice(-1);
      const tp = { neg: p.neg, int: t, frac: last === '0' ? '' : last };
      rows.push(['به تومان', `${numText(tp)} تومان`, `${toWords(tp)} تومان`]);
    }
    if (unit === 'toman' && !p.frac) {
      const rp = { neg: p.neg, int: p.int === '0' ? '0' : p.int + '0', frac: '' };
      rows.push(['به ریال', `${numText(rp)} ریال`, `${toWords(rp)} ریال`]);
    }
    if (!p.neg && !p.frac && p.int !== '0' && p.int.length <= 6) rows.push(['ترتیبی (چندم)', '', ordinal(intWords(p.int))]);
    rows.push(['عدد با جداکننده', '', `${numText(p)}`]);
    extra.innerHTML = rows.map(([k, sub, v]) => `
      <li class="flex items-center justify-between gap-3 py-3">
        <span class="min-w-0"><span class="block text-xs text-slate-400">${k}${sub ? ` <span class="text-slate-500">(${sub})</span>` : ''}</span><b class="mt-1 block text-base leading-7 text-slate-100">${v}</b></span>
        <button type="button" class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/5" data-copy="${v}" aria-label="کپی ${k}">${ICON}</button>
      </li>`).join('');
  }

  input.addEventListener('input', () => {
    // keep what the user typed, only show it with Persian digits and live thousand separators
    const caretFromEnd = input.value.length - input.selectionStart;
    const raw = latin(input.value).replace(/[^\d.٫\-−]/g, '');
    const [i, ...rest] = raw.replace('٫', '.').split('.');
    const sign = /^[-−]/.test(i) ? '−' : '';
    const intPart = i.replace(/\D/g, '');
    input.value = sign + fa(group(intPart)) + (rest.length ? '٫' + fa(rest.join('').replace(/\D/g, '')) : '');
    const pos = Math.max(0, input.value.length - caretFromEnd);
    input.setSelectionRange(pos, pos);
    render();
  });
  el.querySelectorAll('[data-nw-unit]').forEach((b) => b.addEventListener('click', () => {
    unit = b.dataset.nwUnit;
    el.querySelectorAll('[data-nw-unit]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }));
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy); });
  render();
}

export { intWords, toWords, parse, ordinal }; // tests
