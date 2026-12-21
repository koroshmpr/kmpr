/**
 * /tools/age-calculator/ — exact age + everyday questions (markup: template-parts/webtools/widgets/age-calculator.php).
 * Ages are counted in the calendar the birth date was given in (a Jalali birthday turns over on its Jalali date).
 * Nothing is stored or sent.
 */
import { fa, pad, div, mod, j2d, d2j, g2d, d2g, toD, fromD, monthLen, monthNames, valid, normDigits, todayD, weekday, WD, JM, GM, BURJ, YEAR_RANGE } from './lib-calendar.js';

const ANIMALS = ['موش', 'گاو', 'پلنگ', 'خرگوش', 'نهنگ', 'مار', 'اسب', 'گوسفند', 'میمون', 'مرغ', 'سگ', 'خوک'];
const n3 = (n) => fa(Math.abs(n).toLocaleString('en-US')).replace(/,/g, '٬');
const ICON_COPY = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

/** Whole years/months/days from a to b (a ≤ b), counted in calendar c. */
function ymdIn(c, a, b) {
  const x = fromD(c, a), z = fromD(c, b);
  let y = z.y - x.y, m = z.m - x.m, d = z.d - x.d;
  if (d < 0 && z.d === monthLen(c, z.y, z.m)) d = 0; // born on the 30th/31st: the month's last day completes it
  else if (d < 0) {
    m -= 1;
    const pm = z.m === 1 ? 12 : z.m - 1;
    d += monthLen(c, z.m === 1 ? z.y - 1 : z.y, pm);
  }
  if (m < 0) { y -= 1; m += 12; }
  return [y, m, d];
}
function ymdText([y, m, d], short) {
  const p = [];
  if (y) p.push(`${fa(y)} سال`);
  if (m) p.push(`${fa(m)} ماه`);
  if ((d || !p.length) && !short) p.push(`${fa(d)} روز`);
  if (!p.length) p.push(`${fa(d)} روز`);
  return p.join(' و ');
}
/** JDN of the day someone born on `birth` turns `n` (calendar c); Esfand 30 / Feb 29 → last day of that month. */
function nthBirthday(c, birth, n) {
  const x = fromD(c, birth);
  const y = x.y + n;
  return toD(c, y, x.m, Math.min(x.d, monthLen(c, y, x.m)));
}
const dateText = (c, jdn) => { const x = fromD(c, jdn); return `${fa(x.d)} ${monthNames(c)[x.m - 1]} ${fa(x.y)}`; };
const both = (c, jdn) => `${dateText(c, jdn)} <span class="text-slate-400">(${dateText(c === 'j' ? 'g' : 'j', jdn)})</span>`;

const root = document.querySelector('[data-ag]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  const today = todayD();
  let cal = 'j';
  let birth = null;
  $('[data-ag-js]').removeAttribute('hidden');

  let tt;
  const toastEl = $('[data-ag-toast]');
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toastEl.textContent = `کپی شد: ${text}`;
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 1800);
  }

  /* ----- date pickers (birth, other, on) share the chosen calendar ----- */
  const pickers = {};
  el.querySelectorAll('[data-ag-date]').forEach((w) => {
    pickers[w.dataset.agDate] = { d: w.querySelector('[data-p="d"]'), m: w.querySelector('[data-p="m"]'), y: w.querySelector('[data-p="y"]') };
  });
  function fill(p, keepJdn) {
    const prev = keepJdn ?? null;
    // No silent defaults: an unpicked day/month shows «روز» / «ماه», so an age is never computed from a guessed 1 Farvardin.
    const x = prev !== null ? fromD(cal, prev) : null;
    const keepM = x ? x.m : parseInt(p.m.value, 10) || 0;
    p.m.innerHTML = (keepM ? '' : '<option value="" selected disabled>ماه</option>') + monthNames(cal).map((n, i) => `<option value="${i + 1}">${n}</option>`).join('');
    if (keepM) p.m.value = String(keepM);
    if (x) p.y.value = fa(x.y);
    days(p, x ? x.y : 1400, keepM || 1, x ? x.d : 0);
  }
  function days(p, y, m, keep) {
    const n = monthLen(cal, y || (cal === 'j' ? 1400 : 2020), m || 1);
    const cur = keep || parseInt(p.d.value, 10) || 0;
    p.d.innerHTML = (cur ? '' : '<option value="" selected disabled>روز</option>') + Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${fa(i + 1)}</option>`).join('');
    if (cur) p.d.value = String(Math.min(cur, n));
  }
  /** Picker → JDN, or null (+ reason) when incomplete/invalid. */
  function read(p) {
    const y = parseInt(normDigits(p.y.value), 10);
    const m = parseInt(p.m.value, 10);
    if (!y || String(y).length < 4 || !m || !parseInt(p.d.value, 10)) return { jdn: null, why: 'empty' };
    days(p, y, m);
    const d = parseInt(p.d.value, 10);
    if (y < YEAR_RANGE[cal][0] || y > YEAR_RANGE[cal][1] || !valid(cal, y, m, d)) return { jdn: null, why: 'bad' };
    return { jdn: toD(cal, y, m, d) };
  }
  const state = { other: null, on: today };
  fill(pickers.birth);
  fill(pickers.other);
  fill(pickers.on, today);

  el.querySelectorAll('[data-ag-cal]').forEach((b) => b.addEventListener('click', () => {
    if (cal === b.dataset.agCal) return;
    cal = b.dataset.agCal;
    el.querySelectorAll('[data-ag-cal]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fill(pickers.birth, birth);
    fill(pickers.other, state.other);
    fill(pickers.on, state.on);
    update();
  }));
  Object.values(pickers).forEach((p) => {
    p.y.addEventListener('focus', () => setTimeout(() => p.y.select(), 0));
    p.y.addEventListener('input', () => { p.y.value = fa(normDigits(p.y.value).replace(/\D/g, '').slice(0, 4)); update(); });
    p.d.addEventListener('change', update);
    p.m.addEventListener('change', update);
  });
  $('[data-ag-name]').addEventListener('input', update);
  const nIn = $('[data-ag-n]');
  nIn.addEventListener('focus', () => setTimeout(() => nIn.select(), 0));
  nIn.addEventListener('input', () => { nIn.value = fa(normDigits(nIn.value).replace(/\D/g, '').slice(0, 3)); update(); });
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy); });

  const err = $('[data-ag-err]');
  const answer = $('[data-ag-answer]');
  const facts = $('[data-ag-facts]');
  const more = $('[data-ag-more]');
  const out = (k) => $(`[data-ag-out="${k}"]`);

  // «Which number goes on the cake?» — the most asked question: next birthday = completed years + 1.
  function candle(c, b, age) {
    const bdayToday = nthBirthday(c, b, age[0]) === today && age[0] > 0;
    const n = bdayToday ? age[0] : age[0] + 1;
    const days = bdayToday ? 0 : nthBirthday(c, b, age[0] + 1) - today;
    const head = bdayToday ? `امروز شمع <b class="text-amber-300">${fa(n)}</b> را فوت کن!` : `تولد بعدی، شمع <b class="text-amber-300">${fa(n)}</b> را فوت می‌کنی`;
    const sub = bdayToday
      ? `امروز ${fa(n)} سالت تمام شد و وارد سال ${fa(n + 1)}ام زندگی‌ات شدی. تولدت مبارک!`
      : `الان ${fa(age[0])} سال تمام داری و در سال ${fa(n)}ام زندگی‌ات هستی؛ ${fa(days)} روز دیگر ${fa(n)} ساله می‌شوی.`;
    return `<div class="mt-6 flex items-center gap-4 rounded-2xl border border-white/10 bg-slate-900 p-4" data-ag-candle>
      <span class="relative inline-grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-2xl font-black text-slate-950" aria-hidden="true">${fa(n)}<svg width="14" height="22" viewBox="0 0 14 22" class="absolute -top-4 left-1/2 -translate-x-1/2"><path d="M7 1c2.6 3 2.6 5.6 0 7.2C4.4 6.6 4.4 4 7 1Z" fill="#f59e0b"/><rect x="5.5" y="9" width="3" height="12" rx="1.2" fill="#fde68a"/></svg></span>
      <span class="min-w-0"><span class="block text-lg font-black leading-8 text-white">${head}</span><span class="mt-1 block text-sm leading-7 text-slate-300">${sub}</span></span>
    </div>`;
  }

  function update() {
    const r = read(pickers.birth);
    birth = r.jdn;
    err.classList.toggle('hidden', r.why !== 'bad' && !(birth !== null && birth > today));
    err.textContent = r.why === 'bad' ? 'این تاریخ وجود ندارد؛ روز و ماه را دوباره نگاه کن.' : 'این تاریخ هنوز نرسیده؛ تاریخ تولد باید قبل از امروز باشد.';
    const ok = birth !== null && birth <= today;
    facts.classList.toggle('hidden', !ok);
    more.classList.toggle('hidden', !ok);
    if (!ok) {
      answer.innerHTML = `<p class="text-lg font-bold text-slate-200">روز، ماه و سال تولدت را انتخاب کن تا سن دقیقت را ببینی.</p><p class="mt-2 text-sm leading-7 text-slate-400">سال را چهار رقمی بنویس؛ مثلاً ${cal === 'j' ? '۱۳۷۰' : '۱۹۹۱'}.</p>`;
      return;
    }
    const age = ymdIn(cal, birth, today);
    const ageTxt = ymdText(age);
    answer.innerHTML = `
      <span class="text-sm font-bold text-amber-300">سن دقیق تو:</span>
      <p class="mt-2 text-3xl font-black leading-tight text-white md:text-4xl">${ageTxt}</p>
      <p class="mt-3 text-base leading-7 text-slate-300">متولد ${WD[weekday(birth)]} ${both(cal, birth)}</p>
      <button type="button" class="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300 sm:w-auto" data-copy="${ageTxt}">${ICON_COPY}کپی سن</button>
      ${candle(cal, birth, age)}`;

    // next birthday
    let next = nthBirthday(cal, birth, age[0] + 1);
    const isToday = nthBirthday(cal, birth, age[0]) === today && age[0] > 0;
    const lived = today - birth;
    const nextK = (div(lived, 1000) + 1) * 1000;
    const bj = d2j(birth);
    const rows = [
      isToday
        ? ['تولدت:', `امروز است! ${fa(age[0])} ساله شدی؛ تولدت مبارک`]
        : ['تولد بعدی:', `${n3(next - today)} روز دیگر، ${WD[weekday(next)]} ${dateText(cal, next)}؛ ${fa(age[0] + 1)} ساله می‌شوی`],
      ['تا امروز زندگی کرده‌ای:', `${n3(lived)} روز، یعنی حدود ${n3(div(lived, 7))} هفته`],
      [`${n3(nextK)} روزگی‌ات:`, `${dateText(cal, birth + nextK)} <span class="text-slate-400">(${n3(birth + nextK - today)} روز دیگر)</span>`],
      ['برج تولد:', BURJ[bj.m - 1]],
      ['سال تولد در تقویم حیوانی:', `سال ${ANIMALS[mod(bj.y + 5, 12)]}`],
    ];
    facts.innerHTML = rows.map(([k, v]) => `<li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"><span class="text-sm text-slate-400">${k}</span><b class="text-sm leading-7 text-slate-100">${v}</b></li>`).join('');

    // someone else
    const o = read(pickers.other);
    state.other = o.jdn;
    const name = $('[data-ag-name]').value.trim() || 'او';
    const oEl = out('other');
    if (o.jdn === null) oEl.innerHTML = o.why === 'bad' ? '<p class="text-rose-300">این تاریخ وجود ندارد.</p>' : '<p class="text-slate-400">تاریخ تولد او را وارد کن.</p>';
    else if (o.jdn === birth) oEl.innerHTML = `<p>تو و ${esc(name)} دقیقاً هم‌سن هستید؛ هر دو در یک روز به دنیا آمده‌اید.</p>`;
    else {
      const older = o.jdn < birth; // the other person is older
      const gap = ymdText(ymdIn(cal, Math.min(o.jdn, birth), Math.max(o.jdn, birth)));
      const ageAtOther = ymdText(ymdIn(cal, Math.min(o.jdn, birth), Math.max(o.jdn, birth)), true);
      const lines = [
        `<b class="text-white">${esc(name)} ${gap} از تو ${older ? 'بزرگ‌تر' : 'کوچک‌تر'} است.</b>`,
        older ? `وقتی تو به دنیا آمدی، ${esc(name)} ${ageAtOther} داشت.` : `وقتی ${esc(name)} به دنیا آمد، تو ${ageAtOther} داشتی.`,
      ];
      if (o.jdn <= today) lines.push(`${esc(name)} الان ${ymdText(ymdIn(cal, o.jdn, today))} دارد.`);
      oEl.innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
    }

    // «if at N years old…»
    const n = parseInt(normDigits(nIn.value), 10);
    const nEl = out('n');
    if (!n || n > 120) nEl.innerHTML = '<p class="text-slate-400">یک سن بنویس؛ مثلاً ۱۷.</p>';
    else {
      const at = nthBirthday(cal, birth, n);
      const end = nthBirthday(cal, birth, n + 1) - 1;
      if (at <= today) {
        const kid = ymdIn(cal, at, today);
        nEl.innerHTML = `<p>${fa(n)} سالگی‌ات از ${both(cal, at)} شروع شد.</p>
          <p class="mt-1"><b class="text-white">اگر در ${fa(n)} سالگی بچه‌دار می‌شدی، بچه‌ات الان ${ymdText(kid, true)} داشت.</b></p>
          <p class="mt-1 text-slate-300">وقتی آن بچه به سن الان تو (${fa(age[0])} سال) برسد، تو ${fa(n + age[0])} ساله خواهی بود.</p>`;
      } else {
        nEl.innerHTML = `<p><b class="text-white">${dateText(cal, at)} ${fa(n)} ساله می‌شوی</b>؛ یعنی ${ymdText(ymdIn(cal, today, at), true)} دیگر.</p>
          <p class="mt-1 text-slate-300">${fa(n)} سالگی‌ات تا ${dateText(cal, end)} ادامه دارد.</p>`;
      }
    }

    // age on a given date
    const on = read(pickers.on);
    state.on = on.jdn ?? state.on;
    const onEl = out('on');
    if (on.jdn === null) onEl.innerHTML = '<p class="text-slate-400">تاریخ را کامل وارد کن.</p>';
    else if (on.jdn < birth) onEl.innerHTML = '<p class="text-slate-300">آن روز هنوز به دنیا نیامده بودی.</p>';
    else {
      const a = ymdText(ymdIn(cal, birth, on.jdn));
      onEl.innerHTML = `<p><b class="text-white">در ${dateText(cal, on.jdn)} سن تو ${a} ${on.jdn < today ? 'بود' : on.jdn > today ? 'خواهد بود' : 'است'}.</b></p>
        <button type="button" class="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-bold text-slate-200 hover:bg-white/5" data-copy="${a}">${ICON_COPY}کپی</button>`;
    }
  }
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  update();
}

export { ymdIn, nthBirthday }; // tests
