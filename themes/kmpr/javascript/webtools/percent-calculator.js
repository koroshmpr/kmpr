/**
 * /tools/percent-calculator/ — percent, discount and VAT (markup: template-parts/webtools/widgets/percent-calculator.php).
 * Main path: pick the question, fill two fields → one big answer + copy. Closed rows hold the reverse questions.
 * Every value is an exact fraction of two BigInts and is rounded only when it is written, so 0.1 + 0.2 style errors never show.
 */

const MAX_INT = 15; // digits before the decimal point
const MAX_FRAC = 4;

const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
const group = (s, sep) => s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);

/* ---------------- numbers ---------------- */

/**
 * Raw text → plain «123.45» string. Amounts: , ، ٬ are thousand separators. Percents: , and ، mean a decimal point (12,5).
 * ٫ / . are decimal points, except «1.250.000» and «450.000», which people write for thousands.
 */
function clean(raw, pct) {
  let s = latin(raw || '').replace(/[٫/]/g, '.');
  s = pct ? s.replace(/[,،]/g, '.') : s;
  s = s.replace(/[^\d.]/g, '');
  if (!pct && (/^\d{1,3}(\.\d{3}){2,}$/.test(s) || /^[1-9]\d{0,2}\.000$/.test(s))) s = s.replace(/\./g, '');
  const [i, ...rest] = s.split('.');
  const int = i.replace(/^0+(?=\d)/, '');
  return rest.length ? `${int || '0'}.${rest.join('').slice(0, MAX_FRAC)}` : int;
}

/** «1234.5» → «۱٬۲۳۴٫۵» for the field. */
function show(plain, pct) {
  const [i, f] = plain.split('.');
  return fa(pct ? i : group(i, '٬')) + (f === undefined ? '' : '٫' + fa(f));
}

const frac = (n, d = 1n) => ({ n, d });
const add = (a, b) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a, b) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a, b) => frac(a.n * b.n, a.d * b.d);
const div = (a, b) => frac(a.n * b.d, a.d * b.n);
const abs = (a) => frac(a.n < 0n ? -a.n : a.n, a.d);
const ONE = frac(1n), HUNDRED = frac(100n);
const pc = (p) => div(p, HUNDRED);
const less = (p) => sub(ONE, pc(p));
const more = (p) => add(ONE, pc(p));

/** Field text → fraction, null when empty, NaN when too long to be a real amount. */
function read(raw, pct) {
  const s = clean(raw, pct);
  if (!s) return null;
  const [i, f = ''] = s.split('.');
  if (i.length > MAX_INT) return NaN;
  return frac(BigInt(i + f), 10n ** BigInt(f.length));
}

/** Non-negative fraction → text, half up to 2 decimals (more only when the value would vanish to 0). */
function write(r) {
  let k = 2, q;
  const round = () => (r.n * 10n ** BigInt(k) * 2n + r.d) / (r.d * 2n);
  while ((q = round()) === 0n && r.n !== 0n && k < 12) k++;
  const s = String(q).padStart(k + 1, '0');
  const int = s.slice(0, -k), dec = s.slice(-k).replace(/0+$/, '');
  return {
    fa: fa(group(int, '٬')) + (dec ? '٫' + fa(dec) : ''),
    en: int + (dec ? '.' + dec : ''),
    exact: q * r.d === r.n * 10n ** BigInt(k),
  };
}

/* ---------------- questions ---------------- */

const BIG = 'عدد خیلی بزرگ است؛ حداکثر ۱۵ رقم بنویس.';
const OVER = 'تخفیف یا کاهش نمی‌تواند بیشتر از ۱۰۰٪ باشد.';
const t = (r) => write(r).fa;
const RTL = '\u061C'; // invisible mark: keeps «٪» on the left of the number, also at the start of a line
const pt = (r) => RTL + t(r) + '٪';

/** What each question needs. */
const NEEDS = {
  off: ['a', 'p'], of: ['a', 'p'], what: ['x', 'a'], ud: ['a', 'p'], vat: ['a', 'v'],
  chg: ['a', 'b'], rev: ['a', 'p'], net: ['a', 'p'], two: ['a', 'p', 'q'],
};

/**
 * One question → {empty} | {error} | {title, value, pct?, note?, rows?}. `v` = fractions by field name.
 * rows: [label, fraction].
 */
function solve(mode, v, dir) {
  const vals = NEEDS[mode].map((k) => v[k]);
  if (vals.some((x) => typeof x === 'number')) return { error: BIG };
  if (vals.some((x) => !x)) return { empty: true };
  const { a, b, p, q, x } = v;
  const tooMuch = (r) => r.n > 100n * r.d;

  switch (mode) {
    case 'off': {
      if (tooMuch(p)) return { error: OVER };
      const value = mul(a, less(p));
      return { title: `قیمت بعد از ${pt(p)} تخفیف:`, value, rows: [['چقدر ارزان‌تر می‌شود', sub(a, value)]] };
    }
    case 'of':
      return { title: `${pt(p)} از ${t(a)} می‌شود:`, value: mul(a, pc(p)) };
    case 'what':
      if (!a.n) return { error: 'عدد کل نمی‌تواند صفر باشد.' };
      return { title: `${t(x)} از ${t(a)} می‌شود:`, value: mul(div(x, a), HUNDRED), pct: true };
    case 'ud': {
      if (dir === 'down' && tooMuch(p)) return { error: OVER };
      const value = mul(a, dir === 'down' ? less(p) : more(p));
      return {
        title: `${t(a)} با ${pt(p)} ${dir === 'down' ? 'کاهش' : 'افزایش'}:`, value,
        rows: [[dir === 'down' ? 'چقدر کم می‌شود' : 'چقدر زیاد می‌شود', abs(sub(value, a))]],
      };
    }
    case 'vat': {
      const tax = mul(a, pc(v.v));
      return { title: `قیمت با ${pt(v.v)} مالیات:`, value: add(a, tax), rows: [['مبلغ مالیات', tax]] };
    }
    case 'chg': {
      if (!a.n) return { error: 'قیمت قبلی نمی‌تواند صفر باشد.' };
      const d = sub(b, a);
      if (!d.n) return { title: 'فرقی نکرده:', value: frac(0n), pct: true };
      return { title: d.n < 0n ? 'ارزان‌تر شده:' : 'گران‌تر شده:', value: mul(div(abs(d), a), HUNDRED), pct: true, note: `یعنی ${t(abs(d))} ${d.n < 0n ? 'کمتر' : 'بیشتر'}.` };
    }
    case 'rev': {
      if (tooMuch(p)) return { error: OVER };
      if (p.n === 100n * p.d) return { error: 'با ۱۰۰٪ تخفیف، قیمت اصلی را نمی‌شود پیدا کرد.' };
      const value = div(a, less(p));
      return { title: 'قیمت قبل از تخفیف:', value, note: `یعنی ${t(sub(value, a))} تخفیف خورده.` };
    }
    case 'net': {
      const value = div(a, more(p));
      return { title: 'قیمت بدون مالیات:', value, note: `مالیاتش ${t(sub(a, value))} است.` };
    }
    default: { // two
      if (tooMuch(p) || tooMuch(q)) return { error: OVER };
      const k = mul(less(p), less(q));
      return { title: 'قیمت بعد از هر دو تخفیف:', value: mul(a, k), note: `روی هم مثل ${pt(mul(sub(ONE, k), HUNDRED))} تخفیف است، نه ${pt(add(p, q))}.` };
    }
  }
}

/* ---------------- UI ---------------- */

/** Field labels, placeholders, hint and the first message for each main question. */
const UNIT = 'تومان یا ریال فرقی ندارد؛ جواب با همان واحد است.';
const TEXT = {
  off: { a: ['قیمت اصلی', '۴۵۰٬۰۰۰'], p: ['درصد تخفیف', '۲۰'], hint: UNIT, start: 'قیمت و درصد تخفیف را بنویس تا قیمت نهایی را ببینی.', eg: 'مثلاً ۴۵۰٬۰۰۰ با ۲۰٪ تخفیف می‌شود ۳۶۰٬۰۰۰.' },
  of: { a: ['از چه عددی؟', '۸۰۰٬۰۰۰'], p: ['چند درصد؟', '۱۵'], hint: 'برای پورسانت، انعام یا سهم هر نفر.', start: 'عدد و درصد را بنویس تا ببینی چقدر می‌شود.', eg: 'مثلاً ۱۵٪ از ۸۰۰٬۰۰۰ می‌شود ۱۲۰٬۰۰۰.' },
  what: { x: ['چه مقدار؟', '۴۵'], a: ['از کلِ چند؟', '۶۰'], hint: 'برای نمره‌ی آزمون، سهم از خرج یا پیشرفت کار.', start: 'مقدار و کل را بنویس تا درصدش را ببینی.', eg: 'مثلاً ۴۵ از ۶۰ می‌شود ۷۵٪.' },
  ud: { a: ['عدد', '۲٬۰۰۰٬۰۰۰'], p: ['چند درصد؟', '۲۵'], hint: 'برای گران شدن، افزایش حقوق یا اضافه کردن سود.', start: 'عدد و درصد را بنویس تا عدد جدید را ببینی.', eg: 'مثلاً ۲٬۰۰۰٬۰۰۰ با ۲۵٪ افزایش می‌شود ۲٬۵۰۰٬۰۰۰.' },
  vat: { a: ['قیمت بدون مالیات', '۱٬۰۰۰٬۰۰۰'], v: ['نرخ مالیات', '۱۰'], hint: 'نرخ مالیات هر سال ممکن است عوض شود؛ اگر برای تو فرق دارد، عددش را تغییر بده.', start: 'قیمت بدون مالیات را بنویس تا قیمت نهایی را ببینی.', eg: 'مثلاً ۱٬۰۰۰٬۰۰۰ با ۱۰٪ مالیات می‌شود ۱٬۱۰۰٬۰۰۰.' },
};

const root = document.querySelector('[data-pc]');
if (root) init(root);

function init(el) {
  const $ = (s, from = el) => from.querySelector(s);
  const $$ = (s, from = el) => [...from.querySelectorAll(s)];
  $('[data-pc-js]').removeAttribute('hidden');
  const main = $('[data-pc-form="main"]');
  const answer = $('[data-pc-answer]');
  const extra = $('[data-pc-extra]');
  const toastEl = $('[data-pc-toast]');
  let mode = 'off', dir = 'up', tt;
  const ICON = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  const small = (text, label) => `<button type="button" class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/5" data-copy="${text}" aria-label="کپی ${label}">${ICON}</button>`;
  const isPct = (i) => i.hasAttribute('data-pc-pct');
  const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(on(b))));

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const a = document.createElement('textarea'); a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove();
    }
    toastEl.textContent = 'کپی شد';
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 1600);
  }

  const values = (form) => Object.fromEntries($$('[data-pc-in]', form).map((i) => [i.dataset.pcIn, read(i.value, isPct(i))]));
  const rounded = '<p class="mt-2 text-xs leading-6 text-slate-400">جواب تا دو رقم بعد از ممیز گرد شده است.</p>';

  function renderMain() {
    const v = values(main);
    const r = solve(mode, v, dir);
    press($$('[data-pc-chip]'), (b) => !!v.p && v.p.n === BigInt(b.dataset.pcChip) * v.p.d);
    if (r.empty || r.error) {
      answer.innerHTML = r.error
        ? `<p class="text-lg font-bold leading-8 text-rose-300">${r.error}</p>`
        : `<p class="text-lg font-bold leading-8 text-slate-200">${TEXT[mode].start}</p><p class="mt-2 text-sm leading-7 text-slate-400">${TEXT[mode].eg}</p>`;
      extra.innerHTML = '';
      return;
    }
    const w = write(r.value);
    const full = w.fa + (r.pct ? '٪' : '');
    const size = full.length > 16 ? 'text-2xl md:text-4xl' : full.length > 11 ? 'text-3xl md:text-5xl' : 'text-5xl md:text-6xl';
    answer.innerHTML = `
      <span class="text-sm font-bold leading-7 text-amber-300">${r.title}</span>
      <p class="mt-2 break-words ${size} font-black leading-tight text-white">${RTL}${full}</p>
      ${w.exact ? '' : rounded}
      <button type="button" class="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300 sm:w-auto" data-copy="${full}">${ICON}کپی جواب</button>`;
    const rows = (r.rows || []).map(([k, x]) => [k, t(x), t(x)]);
    rows.push(['بدون جداکننده (برای اکسل)', w.en, w.en]);
    extra.innerHTML = rows.map(([k, text, c]) => `
      <li class="flex items-center justify-between gap-3 py-3">
        <span class="min-w-0"><span class="block text-xs text-slate-400">${k}</span><b class="mt-1 block break-words text-lg leading-7 text-slate-100">${text}</b></span>
        ${small(c, k)}
      </li>`).join('');
  }

  function renderRow(form) {
    const r = solve(form.dataset.pcForm, values(form));
    const out = $('[data-pc-out]', form);
    if (r.empty) { out.innerHTML = ''; return; }
    if (r.error) { out.innerHTML = `<p class="text-base font-bold leading-7 text-rose-300">${r.error}</p>`; return; }
    const w = write(r.value), full = w.fa + (r.pct ? '٪' : '');
    out.innerHTML = `
      <div class="flex items-center justify-between gap-3 rounded-xl bg-slate-950/60 p-4">
        <div class="min-w-0"><span class="block text-sm text-amber-300">${r.title}</span><b class="mt-1 block break-words text-2xl font-black leading-9 text-white">${RTL}${full}</b>${r.note ? `<span class="mt-1 block text-sm leading-7 text-slate-300">${r.note}</span>` : ''}${w.exact ? '' : rounded}</div>
        ${small(full, 'جواب')}
      </div>`;
  }

  const render = (form) => (form === main ? renderMain() : renderRow(form));

  function setMode(m) {
    mode = m;
    press($$('[data-pc-mode]'), (b) => b.dataset.pcMode === m);
    const tx = TEXT[m];
    $$('[data-pc-in]', main).forEach((i) => {
      const label = i.closest('label'), c = tx[i.dataset.pcIn];
      label.hidden = !c;
      if (!c) return;
      $('[data-pc-label]', label).textContent = c[0];
      i.placeholder = c[1];
    });
    // two amounts share the row equally; an amount next to a percent gets most of it
    main.classList.toggle('grid-cols-2', m === 'what');
    main.classList.toggle('grid-cols-[minmax(0,1fr)_7rem]', m !== 'what');
    $('[data-pc-dirs]').hidden = m !== 'ud';
    $('[data-pc-chips]').hidden = !tx.p;
    $('[data-pc-hint]').textContent = tx.hint;
    renderMain();
  }

  /** Persian digits + live separators; the caret stays next to the same digit. */
  function format(i) {
    const keep = (s) => s.replace(/[٬,،\s]/g, '').length;
    let after = keep(i.value.slice(i.selectionStart));
    i.value = show(clean(i.value, isPct(i)), isPct(i));
    if (document.activeElement !== i) return;
    let pos = i.value.length;
    while (after > 0 && pos > 0) { pos--; if (i.value[pos] !== '٬') after--; }
    i.setSelectionRange(pos, pos);
  }

  $$('[data-pc-in]').forEach((i) => {
    const form = i.closest('[data-pc-form]');
    if (i.value) format(i); // values the browser restored after going back
    i.addEventListener('beforeinput', (e) => {
      // deleting «٬» alone would put it straight back: step over it so the digit goes
      const s = i.selectionStart;
      if (s !== i.selectionEnd) return;
      if (e.inputType === 'deleteContentBackward' && i.value[s - 1] === '٬') i.setSelectionRange(s - 1, s - 1);
      if (e.inputType === 'deleteContentForward' && i.value[s] === '٬') i.setSelectionRange(s + 1, s + 1);
    });
    i.addEventListener('input', () => { format(i); render(form); });
    i.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const next = $$('[data-pc-in]', form).filter((x) => !x.closest('label').hidden && !x.value)[0];
      next ? next.focus() : i.blur(); // blur closes the phone keyboard, the answer is under it
    });
    if (form !== main) renderRow(form);
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.copy) copy(d.copy);
    else if (d.pcMode) setMode(d.pcMode);
    else if (d.pcDir) { dir = d.pcDir; press($$('[data-pc-dir]'), (x) => x === b); renderMain(); }
    else if (d.pcChip) { $('[data-pc-in="p"]', main).value = fa(d.pcChip); renderMain(); }
  });
  setMode('off');
}

export { clean, show, read, write, solve }; // tests
