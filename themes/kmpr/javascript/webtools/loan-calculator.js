/**
 * /tools/loan-calculator/ — loan instalments (markup: template-parts/webtools/widgets/loan-calculator.php).
 * Main path: amount (toman) + yearly rate + months → the equal monthly instalment (reducing balance), total and
 * interest. Extras: dated payment table (print / copy for Excel), «how much can I borrow», and the real yearly
 * cost when a fee is taken or money stays blocked. Everything runs on the device.
 */
import { fa, normDigits, JM, todayD, d2j, jMonthLen } from './lib-calendar.js';

const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه', 'ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'هزار میلیارد'];
const MIN = 100000, MAX = 1e12, MAX_MONTHS = 480, MAX_RATE = 100;

const group = (s) => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
const money = (n) => fa(group(Math.round(n)));
const pct = (n, digits = 2) => fa(String(+n.toFixed(digits)).replace('.', '٫')) + '٪';

/** Whole number → Persian words (up to 999 thousand billion). */
function words(n) {
  if (!n) return 'صفر';
  const out = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const g = n % 1000, r = g % 100, p = [];
    if (!g) continue;
    if (g >= 100) p.push(HUNDREDS[Math.floor(g / 100)]);
    if (r && r < 20) p.push(ONES[r]);
    else if (r) { p.push(TENS[Math.floor(r / 10)]); if (r % 10) p.push(ONES[r % 10]); }
    out.unshift(g === 1 && (i === 1 || i === 4) ? SCALES[i] : [p.join(' و '), SCALES[i]].filter(Boolean).join(' '));
  }
  return out.join(' و ');
}

/** Money text → digits only ('' when empty). A pasted «.00» tail is dropped, every separator is ignored. */
function digits(raw) {
  return normDigits(String(raw || '')).trim().replace(/[.٫/]\d\d$/, '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15);
}
/** Rate text → number or NaN. «۲۳٫۵», «23.5» and «۲۳/۵» are the same. */
function rateOf(raw) {
  const s = normDigits(String(raw || '')).replace(/[\s٪%]/g, '').replace(/[٫/,،]/g, '.');
  return /^\d+\.?\d*$|^\.\d+$/.test(s) ? parseFloat(s) : NaN;
}

/** Equal monthly instalment (whole toman), total and interest. */
function loan(P, rate, n) {
  const r = rate / 1200;
  const exact = r ? (P * r) / -Math.expm1(-n * Math.log1p(r)) : P / n;
  const pay = Math.round(exact);
  const total = r ? pay * n : P;
  return { pay, total, interest: Math.max(0, total - P), exact, r };
}
/** Payment rows. Balances are rounded from the exact curve, so the principal column always adds up to P. */
function schedule(P, rate, n) {
  const { pay, r } = loan(P, rate, n);
  const grow = (k) => (r ? -Math.expm1(-k * Math.log1p(r)) : k); // closed form: stays exact for long, expensive loans
  const rows = [];
  let shown = P;
  for (let k = 1; k <= n; k++) {
    const left = Math.round((P * grow(n - k)) / grow(n)), principal = shown - left;
    rows.push({ k, principal, interest: r ? Math.max(0, pay - principal) : 0, left });
    shown = left;
  }
  return rows;
}
/** Reverse: the largest loan (rounded down to a thousand toman) whose instalment is not above `pay`. */
function principalFor(pay, rate, n) {
  const r = rate / 1200;
  return Math.floor((r ? (pay * -Math.expm1(-n * Math.log1p(r))) / r : pay * n) / 1000 + 1e-9) * 1000;
}
/**
 * Yearly rate (12 × monthly) that makes the cash flows equal: +(P − fee − block) today, −instalment every month,
 * +block with the last one. null = nothing is left in hand. Bisection; capped at 1200 % a year.
 */
function realRate(P, rate, n, fee, block) {
  const net = P - fee - block;
  if (net <= 0) return null;
  const { exact } = loan(P, rate, n);
  const f = (i) => net - (exact * -Math.expm1(-n * Math.log1p(i))) / i + block * Math.pow(1 + i, -n);
  if (rate === 0 && fee === 0) return 0;
  let lo = 1e-9, hi = 1;
  if (f(hi) < 0) return 1200;
  for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
  return hi * 1200;
}
/** Jalali date of instalment k (0 = the first one); «۳۱» becomes the last day of shorter months. */
function dueDate(first, k) {
  const t = first.m - 1 + k, y = first.y + Math.floor(t / 12), m = (t % 12) + 1;
  return { y, m, d: Math.min(first.d, jMonthLen(y, m)) };
}

/* ---------------- UI ---------------- */
const root = typeof document !== 'undefined' && document.querySelector('[data-ln]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  $('[data-ln-js]').removeAttribute('hidden');
  const input = { amount: $('[data-ln-amount]'), rate: $('[data-ln-rate]'), months: $('[data-ln-months]'), pay: $('[data-ln-pay]'), fee: $('[data-ln-fee]'), block: $('[data-ln-block]') };
  const answer = $('[data-ln-answer]'), facts = $('[data-ln-facts]'), table = $('[data-ln-table]'), tableRow = $('[data-ln-table-row]');
  const reverse = $('[data-ln-reverse]'), real = $('[data-ln-real]'), toastEl = $('[data-ln-toast]');
  const day = $('[data-ln-day]'), month = $('[data-ln-month]');
  const ICON = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  const PRINT = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5M7 17H4V8h16v9h-3"/><path d="M7 14h10v7H7z"/></svg>';
  const BTN = 'inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-4 text-sm font-bold';
  const GHOST = `${BTN} border border-white/15 text-slate-200 hover:bg-white/5`;
  const note = (t) => `<p class="text-sm leading-7 text-slate-400">${t}</p>`;
  const bad = (t) => `<p class="text-sm font-bold leading-7 text-rose-300">${t}</p>`;
  let state = null, showAll = false, tt;

  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 1600);
  }
  async function copy(text) {
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const back = document.activeElement, t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove();
      if (back) back.focus({ preventScroll: true });
    }
    toast(ok ? 'کپی شد' : 'کپی نشد؛ متن را دستی انتخاب کن');
  }

  /* ---------- reading the form ---------- */
  const num = (key) => Number(digits(input[key].value));
  /** Rate + months → {rate, months} or {error, key}. */
  function terms() {
    const rate = rateOf(input.rate.value), months = num('months');
    if (!input.rate.value.trim()) return { key: 'rate', error: 'سود سالانه را بنویس؛ اگر وام بی‌سود است، صفر بگذار.' };
    if (!(rate >= 0 && rate <= MAX_RATE)) return { key: 'rate', error: `سود سالانه باید عددی از ۰ تا ${fa(MAX_RATE)} باشد؛ مثلاً ۲۳ یا ۱۷٫۵.` };
    if (!(months >= 1 && months <= MAX_MONTHS)) return { key: 'months', error: `مدت وام را به ماه بنویس؛ از ۱ تا ${fa(MAX_MONTHS)} ماه.` };
    return { rate, months };
  }
  const yearsText = (n) => {
    const y = Math.floor(n / 12), m = n % 12;
    return y ? `(${fa(y)} سال${m ? ` و ${fa(m)} ماه` : ''})` : '';
  };
  const first = () => { const [y, m] = month.value.split('-').map(Number); return { y, m, d: Number(day.value) }; };
  const dateText = (d) => `${fa(d.d)} ${JM[d.m - 1]} ${fa(d.y)}`;

  /* ---------- the answer ---------- */
  function render() {
    const P = num('amount'), t = terms();
    const amountBad = !!input.amount.value && !(P >= MIN && P <= MAX);
    input.amount.setAttribute('aria-invalid', String(amountBad));
    input.rate.setAttribute('aria-invalid', String(t.key === 'rate'));
    input.months.setAttribute('aria-invalid', String(t.key === 'months'));
    const say = $('[data-ln-words]'), known = P > 0 && P <= MAX;
    say.textContent = known ? `${words(P)} تومان` : 'صفرها را جدا نکن؛ خودش سه‌رقم سه‌رقم جدا می‌شود.';
    say.className = `mt-2 min-h-6 text-sm leading-6 ${known ? 'font-bold text-amber-200' : 'text-slate-400'}`;
    $('[data-ln-years]').textContent = t.months ? yearsText(t.months) : '';
    el.querySelectorAll('[data-ln-set]').forEach((b) => {
      const v = b.dataset.lnSet === 'rate' ? rateOf(input.rate.value) : num('months');
      b.setAttribute('aria-pressed', String(v === Number(b.dataset.v)));
    });

    state = null;
    showAll = false;
    if (t.error) answer.innerHTML = `<p class="text-lg font-bold leading-8 text-rose-300">${t.error}</p>`;
    else if (!input.amount.value) {
      answer.innerHTML = '<p class="text-lg font-bold leading-8 text-slate-200">مبلغ وام را بنویس تا قسط ماهانه‌اش حساب شود.</p>'
        + `<p class="mt-2 text-sm leading-7 text-slate-400">مثلاً وام ۱۰۰ میلیون تومانی با سود ${pct(t.rate)} و ${fa(t.months)} قسط، ماهی حدود ${money(loan(1e8, t.rate, t.months).pay)} تومان می‌شود.</p>`;
    } else if (P > MAX) answer.innerHTML = '<p class="text-lg font-bold leading-8 text-rose-300">این مبلغ خیلی بزرگ است؛ تا هزار میلیارد تومان را حساب می‌کنم.</p>';
    else if (P < MIN) {
      const guess = P >= 1 && P < 10000 ? P * 1e6 : 0;
      answer.innerHTML = '<p class="text-lg font-bold leading-8 text-slate-200">مبلغ را کامل و به تومان بنویس؛ دست‌کم صد هزار تومان.</p>'
        + (guess ? `<button type="button" class="${GHOST} mt-3" data-ln-guess="${guess}">منظورم ${money(P)} میلیون تومان بود</button>` : '');
    } else {
      state = { P, ...t, ...loan(P, t.rate, t.months) };
      const s = state, share = s.total ? (s.interest / s.total) * 100 : 0, long = String(s.pay).length > 8;
      answer.innerHTML = `
        <span class="text-sm font-bold text-amber-300">قسط هر ماه:</span>
        <p class="mt-2 font-black leading-tight text-white ${long ? 'text-2xl md:text-4xl' : 'text-4xl md:text-5xl'}">${money(s.pay)} <span class="text-lg text-slate-300">تومان</span></p>
        <p class="mt-2 text-sm leading-7 text-slate-300">${fa(s.months)} قسط برابر، هر قسط معادل ${money(s.pay * 10)} ریال</p>
        <button type="button" class="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300 sm:w-auto" data-ln-copy="sum">${ICON}کپی نتیجه</button>`;
      facts.innerHTML = `
        <dl class="grid gap-3 sm:grid-cols-2">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3 sm:block"><dt class="text-sm text-slate-400">کل پولی که پس می‌دهی</dt><dd class="text-lg font-black text-slate-100 sm:mt-1">${money(s.total)} <span class="text-xs font-bold text-slate-400">تومان</span></dd></div>
          <div class="flex flex-wrap items-baseline justify-between gap-x-3 sm:block"><dt class="text-sm text-slate-400">سهم سود از این پول</dt><dd class="text-lg font-black text-amber-300 sm:mt-1">${money(s.interest)} <span class="text-xs font-bold text-slate-400">تومان</span></dd></div>
        </dl>
        <div class="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true"><span class="bg-slate-400" style="width:${100 - share}%"></span><span class="bg-amber-400" style="width:${share}%"></span></div>
        <p class="mt-2 text-xs leading-6 text-slate-400">${s.interest ? `از هر ۱۰۰ تومانی که می‌دهی، ${Math.round(share) ? `حدود ${fa(Math.round(share))} تومان` : 'کمتر از یک تومان'} سود است و بقیه اصل وام.` : 'این وام سود ندارد؛ فقط اصل پول را پس می‌دهی.'}</p>`;
    }
    if (!state) facts.innerHTML = '';
    renderTable();
    renderReverse(t);
    renderReal(t);
  }

  function summary() {
    const s = state;
    return [`وام ${money(s.P)} تومان، سود سالانه ${pct(s.rate)}، ${fa(s.months)} ماهه`, `قسط هر ماه: ${money(s.pay)} تومان`, `کل بازپرداخت: ${money(s.total)} تومان`, `کل سود: ${money(s.interest)} تومان`].join('\n');
  }

  /* ---------- payment table ---------- */
  function renderTable() {
    if (!tableRow.open) return;
    if (!state) { table.innerHTML = note('اول مبلغ، سود و مدت وام را در بالا کامل کن.'); return; }
    const all = schedule(state.P, state.rate, state.months), f = first();
    const rows = showAll || all.length <= 14 ? all : all.slice(0, 12);
    const td = 'border-t border-white/10 py-2.5 ps-2 text-[0.8125rem] sm:text-sm';
    table.innerHTML = `
      <div class="overflow-x-auto" tabindex="0" role="region" aria-label="جدول قسط‌ها">
        <table class="w-full whitespace-nowrap text-start text-slate-200">
          <caption class="pb-3 text-start text-sm leading-7 text-slate-300">هر قسط ${money(state.pay)} تومان؛ عددها به تومان</caption>
          <thead class="text-xs text-slate-400"><tr>${['قسط', 'اصل', 'سود', 'مانده وام'].map((h, i) => `<th scope="col" class="pb-2 text-start font-bold ${i ? 'ps-2' : ''}">${h}</th>`).join('')}</tr></thead>
          <tbody>${rows.map((r) => `<tr><th scope="row" class="border-t border-white/10 py-2.5 text-start text-sm font-black text-slate-100">${fa(r.k)}<span class="block text-xs font-normal leading-5 text-slate-400">${dateText(dueDate(f, r.k - 1))}</span></th><td class="${td}">${money(r.principal)}</td><td class="${td} text-amber-200">${money(r.interest)}</td><td class="${td} text-slate-300">${money(r.left)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div class="mt-4 flex flex-wrap gap-2">
        ${rows.length < all.length ? `<button type="button" class="${GHOST} w-full sm:w-auto" data-ln-all>نمایش هر ${fa(all.length)} قسط</button>` : ''}
        <button type="button" class="${GHOST} grow sm:grow-0" data-ln-print>${PRINT}چاپ جدول</button>
        <button type="button" class="${GHOST} grow sm:grow-0" data-ln-copy="table">${ICON}کپی برای اکسل</button>
      </div>`;
  }
  /** Tab-separated, Latin digits: pastes into Excel / Sheets as real numbers. */
  function tableText() {
    const f = first(), z = (n) => String(n).padStart(2, '0');
    return [['قسط', 'تاریخ', 'مبلغ قسط', 'اصل', 'سود', 'مانده وام'], ...schedule(state.P, state.rate, state.months).map((r) => {
      const d = dueDate(f, r.k - 1);
      return [r.k, `${d.y}/${z(d.m)}/${z(d.d)}`, state.rate ? state.pay : r.principal, r.principal, r.interest, r.left];
    })].map((r) => r.join('\t')).join('\n');
  }
  /** Prints only the table: a hidden sheet is shown and the page hidden while printing. */
  function print() {
    const s = state, f = first();
    const old = document.getElementById('ln-sheet');
    if (old) old.remove();
    const sheet = document.createElement('div');
    sheet.id = 'ln-sheet';
    sheet.innerHTML = `<style>#ln-sheet{display:none}@media print{body>*:not(#ln-sheet){display:none!important}html,body{background:#fff!important}#ln-sheet{display:block;direction:rtl;color:#000;font-size:11pt}#ln-sheet h1{font-size:16pt;font-weight:900;margin:0 0 6pt}#ln-sheet p{margin:0 0 8pt;line-height:1.9}#ln-sheet table{width:100%;border-collapse:collapse}#ln-sheet th,#ln-sheet td{border:1px solid #bbb;padding:4pt 6pt;text-align:start}#ln-sheet th{background:#eee}#ln-sheet tr{break-inside:avoid}}</style>
      <h1>جدول قسط‌های وام</h1><p>${summary().split('\n').join('<br>')}</p>
      <table><thead><tr>${['قسط', 'تاریخ', 'مبلغ قسط', 'اصل', 'سود', 'مانده وام'].map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${schedule(s.P, s.rate, s.months).map((r) => `<tr><td>${fa(r.k)}</td><td>${dateText(dueDate(f, r.k - 1))}</td><td>${money(s.rate ? s.pay : r.principal)}</td><td>${money(r.principal)}</td><td>${money(r.interest)}</td><td>${money(r.left)}</td></tr>`).join('')}</tbody></table><p>عددها به تومان است. محاسبه با ابزار قسط وام kmpr.ir؛ مبلغ نهایی همان است که در قرارداد بانک آمده.</p>`;
    document.body.appendChild(sheet);
    window.addEventListener('afterprint', () => sheet.remove(), { once: true });
    window.print();
  }

  /* ---------- reverse question ---------- */
  function renderReverse(t) {
    const pay = num('pay');
    if (t.error) { reverse.innerHTML = bad(t.error); return; }
    if (!input.pay.value) { reverse.innerHTML = note(`با همان سود ${pct(t.rate)} و ${fa(t.months)} ماه که بالا نوشته‌ای حساب می‌شود.`); return; }
    const P = principalFor(pay, t.rate, t.months);
    if (P < MIN) { reverse.innerHTML = note('مبلغ قسط را کامل و به تومان بنویس.'); return; }
    if (P > MAX) { reverse.innerHTML = bad('این مبلغ خیلی بزرگ است.'); return; }
    reverse.innerHTML = `
      <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
        <p class="text-sm text-slate-300">می‌توانی تا این مبلغ وام بگیری:</p>
        <p class="mt-1 text-2xl font-black text-white">${money(P)} <span class="text-sm text-slate-300">تومان</span></p>
        <p class="mt-1 text-sm leading-7 text-slate-400">با سود ${pct(t.rate)} و ${fa(t.months)} قسط ${money(pay)} تومانی</p>
        <button type="button" class="${GHOST} mt-3 w-full sm:w-auto" data-ln-use="${P}">حساب کردن همین وام</button>
      </div>`;
  }

  /* ---------- fee / blocked deposit ---------- */
  function renderReal(t) {
    if (!state) { real.innerHTML = t.error ? bad(t.error) : note('اول مبلغ وام را در بالا بنویس.'); return; }
    const fee = num('fee'), block = num('block'), s = state;
    if (!fee && !block) { real.innerHTML = note('هر کدام را که داری بنویس تا ببینی وام در عمل چند درصد برایت آب می‌خورد.'); return; }
    const y = realRate(s.P, s.rate, s.months, fee, block);
    if (y === null) { real.innerHTML = bad('با این عددها چیزی از وام به دستت نمی‌رسد؛ مبلغ‌ها را دوباره نگاه کن.'); return; }
    real.innerHTML = `
      <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
        <p class="text-sm text-slate-300">هزینه‌ی واقعی وام برای تو:</p>
        <p class="mt-1 text-2xl font-black text-white">${y > 200 ? 'بیشتر از ۲۰۰٪' : pct(y, 1)} <span class="text-sm text-slate-300">در سال، نه ${pct(s.rate)}</span></p>
        <dl class="mt-3 grid gap-2 text-sm">
          <div class="flex flex-wrap justify-between gap-x-3"><dt class="text-slate-400">پولی که واقعاً دستت می‌آید</dt><dd class="font-bold text-slate-100">${money(s.P - fee - block)} تومان</dd></div>
          <div class="flex flex-wrap justify-between gap-x-3"><dt class="text-slate-400">سود و کارمزد روی هم</dt><dd class="font-bold text-slate-100">${money(s.interest + fee)} تومان</dd></div>
        </dl>
        ${block ? '<p class="mt-3 text-xs leading-6 text-slate-400">فرض شده پول بلوکه سودی نمی‌گیرد و همراه قسط آخر پس داده می‌شود.</p>' : ''}
      </div>`;
    if (pct(y, 1) === pct(s.rate, 1)) real.querySelector('.text-2xl span').textContent = 'در سال؛ تقریباً همان سود قرارداد';
  }

  /* ---------- events ---------- */
  /** Persian digits + live separators; the caret stays after the same digit (so Backspace works across «٬»). */
  function formatMoney(i) {
    const right = normDigits(i.value.slice(i.selectionStart)).replace(/\D/g, '').length;
    const v = fa(group(digits(i.value)));
    i.value = v;
    let pos = v.length;
    for (let left = right; pos > 0 && (left > 0 || v[pos - 1] === '٬'); pos--) if (v[pos - 1] !== '٬') left--;
    if (document.activeElement === i) i.setSelectionRange(pos, pos);
  }
  function setMoney(key, n) { input[key].value = fa(group(n)); }
  /** Backspace / Delete next to a separator acts on the digit behind it. */
  function skipSeparator(e) {
    const i = e.target, at = i.selectionStart;
    if (at !== i.selectionEnd) return;
    if (e.inputType === 'deleteContentBackward' && i.value[at - 1] === '٬') i.setSelectionRange(at - 1, at - 1);
    if (e.inputType === 'deleteContentForward' && i.value[at] === '٬') i.setSelectionRange(at + 1, at + 1);
  }
  for (const key of ['amount', 'pay', 'fee', 'block']) input[key].addEventListener('beforeinput', skipSeparator);
  for (const key of ['amount', 'pay', 'fee', 'block']) input[key].addEventListener('input', () => { formatMoney(input[key]); render(); });
  input.months.addEventListener('input', () => { formatMoney(input.months); render(); });
  input.rate.addEventListener('input', () => {
    const i = input.rate, at = i.selectionStart;
    i.value = fa(normDigits(i.value).replace(/[./,،]/g, '٫').replace(/[^\d٫]/g, ''));
    i.setSelectionRange(at, at);
    render();
  });
  Object.values(input).forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); })); // closes the phone keyboard
  tableRow.addEventListener('toggle', renderTable);
  [day, month].forEach((s) => s.addEventListener('change', renderTable));

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.lnSet) { input[d.lnSet].value = fa(d.v); render(); }
    else if (d.lnCopy) copy(d.lnCopy === 'sum' ? summary() : tableText());
    else if (d.lnGuess || d.lnUse) {
      setMoney('amount', d.lnGuess || d.lnUse);
      render();
      if (d.lnUse) answer.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      input.amount.focus({ preventScroll: true });
    } else if ('lnAll' in d) { showAll = true; renderTable(); table.firstElementChild.focus({ preventScroll: true }); }
    else if ('lnPrint' in d) print();
  });

  // first instalment: one month from today by default, up to two years ahead
  const now = d2j(todayD());
  day.innerHTML = Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${i + 1 === now.d ? ' selected' : ''}>${fa(i + 1)}</option>`).join('');
  month.innerHTML = Array.from({ length: 25 }, (_, i) => {
    const d = dueDate({ ...now, d: 1 }, i);
    return `<option value="${d.y}-${d.m}"${i === 1 ? ' selected' : ''}>${JM[d.m - 1]} ${fa(d.y)}</option>`;
  }).join('');
  // values the browser restored after «back»
  for (const key of ['amount', 'pay', 'fee', 'block', 'months']) formatMoney(input[key]);
  render();
}

export { words, digits, rateOf, loan, schedule, principalFor, realRate, dueDate }; // tests
