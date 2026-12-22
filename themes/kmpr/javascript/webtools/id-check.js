/**
 * /tools/id-check/ — national code + bank card checker (markup: template-parts/webtools/widgets/id-check.php).
 * One field: 10 digits → national code checksum, 16 digits → Luhn + issuing bank from the first six digits.
 * Everything runs here; no network call, no storage, and the tool never suggests a "corrected" number.
 */

const SEPAH = 'بانک سپه', MELLI = 'بانک ملی ایران';
const toSepah = (old) => [SEPAH, old, `این کارت با نام ${old} صادر شده؛ ${old} در بانک سپه ادغام شده است.`];

/**
 * First six digits → [bank, former name, note]. Checked Dec 2026: every prefix is in at least three separate
 * published lists. Prefixes with weaker sources (505809, 505426, 170019, 588947, …) are left out on purpose.
 */
const BANKS = {
  603799: [MELLI],
  589210: [SEPAH],
  610433: ['بانک ملت'], 991975: ['بانک ملت'],
  627353: ['بانک تجارت'], 585983: ['بانک تجارت'],
  603769: ['بانک صادرات ایران'],
  603770: ['بانک کشاورزی'], 639217: ['بانک کشاورزی'],
  628023: ['بانک مسکن'],
  589463: ['بانک رفاه کارگران'],
  627760: ['پست بانک ایران'],
  502908: ['بانک توسعه تعاون'],
  627648: ['بانک توسعه صادرات ایران'], 207177: ['بانک توسعه صادرات ایران'],
  627961: ['بانک صنعت و معدن'],
  622106: ['بانک پارسیان'], 627884: ['بانک پارسیان'], 639194: ['بانک پارسیان'],
  502229: ['بانک پاسارگاد'], 639347: ['بانک پاسارگاد'],
  621986: ['بانک سامان', '', 'کارت‌های بلوبانک هم همین شش رقم را دارند، چون بلو زیرمجموعه‌ی بانک سامان است.'],
  627412: ['بانک اقتصاد نوین'],
  627488: ['بانک کارآفرین'], 502910: ['بانک کارآفرین'],
  639607: ['بانک سرمایه'],
  639346: ['بانک سینا'],
  502806: ['بانک شهر'], 504706: ['بانک شهر'],
  502938: ['بانک دی'],
  505416: ['بانک گردشگری'],
  505785: ['بانک ایران زمین'],
  585947: ['بانک خاورمیانه'],
  606373: ['بانک قرض‌الحسنه مهر ایران'],
  504172: ['بانک قرض‌الحسنه رسالت'],
  606256: ['مؤسسه اعتباری ملل'],
  636795: ['بانک مرکزی'],
  627381: toSepah('بانک انصار'),
  639599: toSepah('بانک قوامین'),
  636949: toSepah('بانک حکمت ایرانیان'),
  639370: toSepah('بانک مهر اقتصاد'),
  505801: toSepah('مؤسسه اعتباری کوثر'),
  636214: [MELLI, 'بانک آینده', 'این کارت با نام بانک آینده صادر شده؛ بانک آینده از آبان ۱۴۰۴ به بانک ملی سپرده شده است.'],
  507677: [MELLI, 'مؤسسه اعتباری نور', 'این کارت با نام مؤسسه اعتباری نور صادر شده؛ این مؤسسه از آذر ۱۴۰۲ به بانک ملی منتقل شده است.'],
  628157: ['مؤسسه اعتباری توسعه', '', 'این مؤسسه منحل شده است.'],
};

const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
const onlyDigits = (s) => latin(s || '').replace(/\D/g, '');
const same = (s) => /^(\d)\1+$/.test(s);
const four = (s) => s.replace(/(\d{4})(?=\d)/g, '$1 ');

/** Iranian national code: weights 10…2 on the first nine digits, remainder mod 11 against the last one. */
function nationalOk(d) {
  if (!/^\d{10}$/.test(d) || same(d)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += d[i] * (10 - i);
  const r = sum % 11;
  return +d[9] === (r < 2 ? r : 11 - r);
}

/** Luhn check for a 16-digit card number. */
function cardOk(d) {
  if (!/^\d{16}$/.test(d) || same(d)) return false;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    const n = d[i] * (i % 2 ? 1 : 2);
    sum += n > 9 ? n - 9 : n;
  }
  return sum % 10 === 0;
}

const bankOf = (d) => BANKS[d.slice(0, 6)] || null;

/** Raw text → what it is. kind: empty | sheba | mobile | short | code | card | partial | long. */
function check(raw) {
  const d = onlyDigits(raw), n = d.length;
  if (!n) return { kind: 'empty', d };
  if (/ir/i.test(raw) || n === 24) return { kind: 'sheba', d };
  if (n === 10) return { kind: 'code', d, ok: nationalOk(d), bank: bankOf(d) };
  if (n === 16) return { kind: 'card', d, ok: cardOk(d), bank: bankOf(d) };
  if (n > 16) return { kind: 'long', d };
  if (n === 11 && /^09/.test(d)) return { kind: 'mobile', d };
  return { kind: n < 10 ? 'short' : 'partial', d, bank: bankOf(d) };
}

/** Field text: card-like numbers in groups of four, a national code as one piece. */
const pretty = (d) => fa(d.length > 10 || (d.length > 5 && bankOf(d)) ? four(d) : d);

/* ---------------- UI ---------------- */
const root = typeof document !== 'undefined' && document.querySelector('[data-ic]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  $('[data-ic-js]').removeAttribute('hidden');
  const input = $('[data-ic-in]');
  const answer = $('[data-ic-answer]');
  const live = $('[data-ic-live]');
  const clear = $('[data-ic-clear]');
  const toastEl = $('[data-ic-toast]');
  let last = '', isSheba = false, wait, say, tt;

  const svg = (cls, size, d) => `<svg width="${size}" height="${size}" class="shrink-0 ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const COPY = svg('', 18, '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>');
  const OK = svg('text-emerald-300', 32, '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.3 2.8 2.8L16.2 9.5"/>');
  const BAD = svg('text-rose-300', 32, '<circle cx="12" cy="12" r="9.5"/><path d="m9 9 6 6M15 9l-6 6"/>');
  const BTN = 'mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-black sm:w-auto';

  async function copy(text) {
    let done = true;
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); done = document.execCommand('copy'); t.remove();
    }
    toastEl.textContent = done ? 'کپی شد' : 'کپی نشد؛ خودت انتخاب و کپی کن';
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 1600);
  }

  /** tone: '' | ok | bad. Lines are our own fixed strings plus digits, so innerHTML is safe. */
  function show({ tone = '', label = '', big, lines = [], button = '' }) {
    answer.dataset.tone = tone;
    answer.innerHTML = `
      ${label ? `<p class="text-sm font-bold ${tone === 'bad' ? 'text-rose-300' : tone === 'ok' ? 'text-emerald-300' : 'text-amber-300'}">${label}</p>` : ''}
      <div class="flex items-start gap-3 ${label ? 'mt-2' : ''}">
        ${tone ? `<span class="mt-1.5">${tone === 'ok' ? OK : BAD}</span>` : ''}
        <p class="min-w-0 ${tone ? 'text-2xl md:text-3xl' : 'text-lg'} font-black leading-[1.6] text-white">${big}</p>
      </div>
      ${lines.map((l) => `<p class="mt-2 text-sm leading-7 text-slate-300">${l}</p>`).join('')}
      ${button}`;
    // Spoken once typing pauses, not on every digit.
    clearTimeout(say);
    say = setTimeout(() => { live.textContent = [label, big, ...lines].join(' ').replace(/<[^>]+>/g, ''); }, 700);
  }

  const num = (t) => `<span dir="ltr" class="inline-block whitespace-nowrap">${fa(t)}</span>`;
  const copyBtn = `<button type="button" class="${BTN} bg-amber-400 text-slate-950 hover:bg-amber-300" data-ic-copy>${COPY}کپی بدون فاصله</button>`;
  const againBtn = `<button type="button" class="${BTN} border border-white/15 text-slate-100 hover:bg-white/5" data-ic-again>پاک کن و دوباره بنویس</button>`;

  function render(r) {
    const n = r.d.length;
    const bank = r.bank;
    const left = `${fa(16 - n)} رقم دیگر مانده`;
    if (r.kind === 'empty') return show({ big: 'شماره را بنویس تا همین‌جا ببینی درست است یا نه.', lines: ['اگر شماره کارت باشد، نام بانکش را هم می‌گوید.'] });
    if (r.kind === 'sheba') return show({ big: 'این شبیه شماره شبا است.', lines: ['این ابزار فقط کد ملی (۱۰ رقم) و شماره کارت (۱۶ رقم) را بررسی می‌کند.'], button: againBtn });
    if (r.kind === 'mobile') return show({ big: 'این شبیه شماره موبایل است.', lines: ['کد ملی ۱۰ رقم دارد و شماره کارت ۱۶ رقم. اگر داری شماره کارت می‌نویسی، ادامه بده.'] });
    if (r.kind === 'long') return show({ tone: 'bad', label: `${fa(n)} رقم نوشته‌ای`, big: 'تعداد رقم‌ها زیاد است', lines: ['شماره کارت ۱۶ رقم دارد. ببین رقمی دو بار نوشته نشده باشد.'], button: againBtn });
    if (r.kind === 'partial' || (r.kind === 'short' && bank)) {
      return show({ label: `شماره کارت؛ ${fa(n)} رقم از ۱۶ رقم`, big: bank ? `${bank[1] || bank[0]}؛ ${left}` : left, lines: bank ? ['بانک از شش رقم اول پیدا شد. بقیه را هم بنویس تا درستی شماره بررسی شود.'] : ['بقیه را هم بنویس تا درستی شماره بررسی شود.'] });
    }
    if (r.kind === 'short') {
      const pad = n >= 8 ? `<button type="button" class="${BTN} border border-white/15 text-slate-100 hover:bg-white/5" data-ic-pad>${n === 9 ? 'یک صفر' : 'دو صفر'} به اولش اضافه کن</button>` : '';
      return show({ label: `${fa(n)} رقم نوشته‌ای`, big: 'کد ملی ۱۰ رقم دارد و شماره کارت ۱۶ رقم.', lines: pad ? ['اگر کد ملی است، شاید صفرهای اولش جا افتاده باشد. این در فایل‌های اکسل زیاد پیش می‌آید.'] : [], button: pad });
    }
    if (r.kind === 'code') {
      const label = `کد ملی ${num(r.d.replace(/^(\d{3})(\d{6})(\d)$/, '$1-$2-$3'))}`;
      if (r.ok) return show({ tone: 'ok', label, big: 'رقم‌های این کد ملی درست است', lines: ['یعنی با فرمول کد ملی می‌خواند. این ثابت نمی‌کند که کد برای کسی صادر شده یا مال چه کسی است.'], button: copyBtn });
      return show({ tone: 'bad', label, big: 'این کد ملی درست نیست', lines: [same(r.d) ? 'ده رقم تکراری به‌عنوان کد ملی پذیرفته نمی‌شود.' : 'دست‌کم یک رقم اشتباه یا جابه‌جا نوشته شده. رقم‌ها را یکی‌یکی با کارت ملی مقایسه کن.', ...(bank ? [`اگر شماره کارت ${bank[1] || bank[0]} است، ادامه بده؛ ${left}.`] : [])], button: againBtn });
    }
    const label = `شماره کارت ${num(four(r.d))}`;
    if (!r.ok) return show({ tone: 'bad', label, big: 'این شماره کارت درست نیست', lines: [same(r.d) ? 'شانزده رقم تکراری شماره کارت نیست.' : 'دست‌کم یک رقم اشتباه یا جابه‌جا نوشته شده. رقم‌ها را چهارتا چهارتا با روی کارت مقایسه کن.', ...(bank ? [`شش رقم اولش مال ${bank[1] || bank[0]} است.`] : [])], button: againBtn });
    const proof = 'رقم‌های کارت با هم می‌خوانند. این ثابت نمی‌کند که کارت فعال است یا مال چه کسی است.';
    if (!bank) return show({ tone: 'ok', label, big: 'رقم‌های کارت درست است', lines: ['شش رقم اولش در فهرست بانک‌های ما نیست؛ نام بانک را از روی خود کارت بخوان.', proof], button: copyBtn });
    return show({ tone: 'ok', label, big: bank[0], lines: [...(bank[2] ? [bank[2]] : []), proof], button: copyBtn });
  }

  function update(raw) {
    const r = check(raw);
    last = r.d;
    clear.hidden = !r.d;
    clearTimeout(wait);
    // A card number passes through 10 digits while being typed: wait a moment before calling it a wrong national code.
    if (r.kind === 'code' && !r.ok) wait = setTimeout(() => render(r), 650);
    else render(r);
  }

  function set(d) {
    isSheba = false;
    input.value = pretty(d);
    update(d);
    input.focus();
  }

  input.addEventListener('input', (e) => {
    const raw = input.value;
    let d = onlyDigits(raw).slice(0, 26);
    let before = onlyDigits(raw.slice(0, input.selectionStart)).length;
    // Deleting only the space between two groups should delete the digit next to it.
    if (d === last && before && e.inputType === 'deleteContentBackward') { d = d.slice(0, before - 1) + d.slice(before); before--; }
    else if (d === last && e.inputType === 'deleteContentForward') d = d.slice(0, before) + d.slice(before + 1);
    // The «IR» of a pasted Sheba is dropped from the field but remembered until the field is short again.
    isSheba = /ir/i.test(raw) || (isSheba && d.length > 16);
    const text = pretty(d);
    input.value = text;
    let pos = 0;
    for (let c = 0; pos < text.length && c < before; pos++) if (text[pos] !== ' ') c++;
    input.setSelectionRange(pos, pos);
    update((isSheba ? 'IR' : '') + d);
  });

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ic-copy')) copy(last);
    else if (b.hasAttribute('data-ic-pad')) set(last.padStart(10, '0'));
    else if (b.hasAttribute('data-ic-again') || b === clear) set('');
  });

  // Bank list, grouped by the name printed on the card.
  const rows = new Map();
  Object.entries(BANKS).forEach(([bin, [name, old]]) => {
    const key = old || name;
    if (!rows.has(key)) rows.set(key, { bins: [], now: old ? name : '' });
    rows.get(key).bins.push(bin);
  });
  $('[data-ic-list]').innerHTML = [...rows].sort((a, b) => a[0].localeCompare(b[0], 'fa')).map(([name, r]) => `
    <li class="flex items-center justify-between gap-3 border-b border-white/5 py-2.5 text-sm leading-6">
      <span class="min-w-0 text-slate-100">${name}${r.now ? `<span class="block text-xs text-slate-400">اکنون ${r.now}</span>` : ''}</span>
      <span class="shrink-0 text-end font-bold text-slate-300">${r.bins.map((b) => `<span class="block">${fa(b)}</span>`).join('')}</span>
    </li>`).join('');

  update(input.value);
}

export { BANKS, nationalOk, cardOk, check, onlyDigits, pretty }; // tests
