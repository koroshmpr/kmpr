/**
 * /tools/size-guide/ — body measurements → shoe, clothes and ring size
 * (markup: template-parts/webtools/widgets/size-guide.php).
 * Shoes: Paris point (2/3 cm) and barleycorn (1/3 inch) scales on a last 1.5 cm longer than the foot.
 * Clothes: letters from the EN 13402-3 ranges, numbers from the common European (German) chart. Rings: ISO 8653.
 */
import { num, show, fa, card, start, error, rows, wire } from './lib-measure.js';

const EASE = 1.5;
const half = (n) => Math.round(n * 2) / 2;

function shoe(cm, who) {
  const eu = (cm + EASE) * 1.5;
  const near = Math.round(eu);
  const gap = Math.abs(eu - near) >= 0.2;
  const uk = half(((cm + EASE) / 2.54) * 3 - 25);
  const kidUk = half(((cm + EASE) / 2.54) * 3 - 12);
  return {
    eu: near, between: gap ? [Math.floor(eu), Math.ceil(eu)] : null,
    uk: who === 'kid' ? (kidUk > 13.5 ? half(uk) : kidUk) : uk,
    us: who === 'kid' ? null : uk + (who === 'men' ? 0.5 : 2),
  };
}
const footOf = (eu) => eu / 1.5 - EASE;

// size, bust, waist, hip (cm)
const WOMEN = [[34, 80, 65, 90], [36, 84, 68, 94], [38, 88, 72, 97], [40, 92, 76, 100], [42, 96, 80, 103], [44, 100, 84, 106], [46, 104, 88, 109], [48, 110, 94.5, 114], [50, 116, 100.5, 119], [52, 122, 106.5, 124], [54, 128, 112.5, 129]];
const wLetter = (s) => (s <= 34 ? 'XS' : s <= 38 ? 'S' : s <= 42 ? 'M' : s <= 46 ? 'L' : s <= 50 ? 'XL' : '2XL');
const ORDER = WOMEN.map((r) => r[0]);

/** Nearest row of a column (between two sizes → the bigger one); null outside the chart. */
function womenSize(v, col) {
  const first = WOMEN[0][col], last = WOMEN[WOMEN.length - 1][col];
  if (v < first - 6 || v > last + 3) return null;
  for (let i = 0; i < WOMEN.length - 1; i++) if (v < (WOMEN[i][col] + WOMEN[i + 1][col]) / 2) return ORDER[i];
  return ORDER[ORDER.length - 1];
}
function menTop(chest) {
  if (chest < 80 || chest > 136) return null;
  const letter = [[88, 'XS'], [96, 'S'], [104, 'M'], [112, 'L'], [120, 'XL'], [129, '2XL'], [137, '3XL']].find(([m]) => chest < m)[1];
  return { letter, eu: Math.round(chest / 4) * 2 };
}
const KIDS = [[50, 'نوزاد'], [56, 'تا ۲ ماه'], [62, '۲ تا ۴ ماه'], [68, '۴ تا ۶ ماه'], [74, '۶ تا ۹ ماه'], [80, '۹ تا ۱۲ ماه'], [86, '۱ تا ۱٫۵ سال'], [92, '۱٫۵ تا ۲ سال'], [98, '۲ تا ۳ سال'], [104, '۳ تا ۴ سال'], [110, '۴ تا ۵ سال'], [116, '۵ تا ۶ سال'], [122, '۶ تا ۷ سال'], [128, '۷ تا ۸ سال'], [134, '۸ تا ۹ سال'], [140, '۹ تا ۱۰ سال'], [146, '۱۰ تا ۱۱ سال'], [152, '۱۱ تا ۱۲ سال'], [158, '۱۲ تا ۱۳ سال'], [164, '۱۳ تا ۱۴ سال']];
const kid = (cm) => KIDS.find(([s]) => cm <= s) || null;

function ring(mm) { // inside circumference
  return { eu: Math.round(mm), dia: mm / Math.PI, us: half((mm - 36.5) / 2.55) };
}

const LTR = (s) => `<span dir="ltr">${s}</span>`;

/** Tab + numbers + choice → {start} | {error} | {title, value, note, rows, copy}. */
function solve(tab, v, pick) {
  if (tab === 'shoe') {
    if (v.foot === null) return { start: ['طول پایت را بنویس تا سایز کفش را ببینی.', 'مثلاً پای ۲۶٫۵ سانتی می‌شود سایز ۴۲.'] };
    const cm = v.foot >= 80 && v.foot <= 330 ? v.foot / 10 : v.foot; // typed in mm
    const [lo, hi] = pick.who === 'kid' ? [8, 24] : [20, 33];
    if (cm < lo || cm > hi) return { error: `طول پا را به سانت بنویس؛ برای ${pick.who === 'kid' ? 'بچه' : 'بزرگسال'} عددی بین ${fa(lo)} تا ${fa(hi)}.` };
    const s = shoe(cm, pick.who);
    return {
      title: `کفش برای پای ${show(cm, 1)} سانتی:`, value: `سایز ${fa(s.eu)}`,
      note: s.between ? `اندازه‌ات بین ${fa(s.between[0])} و ${fa(s.between[1])} است؛ اگر پایت پهن است یا جوراب کلفت می‌پوشی، ${fa(s.between[1])} را بردار.` : 'این سایز اروپایی است؛ همان که در بازار ایران می‌گویند.',
      rows: [['سایز انگلیس (UK)', fa(s.uk)], ...(s.us ? [[`سایز آمریکا (US) ${pick.who === 'men' ? 'مردانه' : 'زنانه'}`, fa(s.us)]] : [])],
    };
  }
  if (tab === 'women') {
    const { bust, waist, hip } = v;
    if (bust === null && waist === null && hip === null) return { start: ['دور سینه، کمر یا باسنت را بنویس؛ یکی هم کافی است.', 'مثلاً دور سینه‌ی ۹۲ سانت می‌شود سایز ۴۰.'] };
    const top = bust === null ? null : womenSize(bust, 1);
    const low = [[waist, 2], [hip, 3]].filter(([x]) => x !== null).map(([x, c]) => womenSize(x, c));
    if ((bust !== null && !top) || low.includes(null)) return { error: 'یکی از عددها بیرون از جدول است. دور بدن را به سانت بنویس؛ مثلاً ۹۲.' };
    const bottom = low.length ? Math.max(...low) : null;
    const t = (s) => `${fa(s)} (${LTR(wLetter(s))})`;
    const main = top || bottom;
    return {
      title: top ? 'بلوز، مانتو و پیراهن زنانه:' : 'شلوار و دامن زنانه:', value: `سایز ${fa(main)}، ${LTR(wLetter(main))}`, copy: `سایز ${fa(main)} (${wLetter(main)})`,
      note: top && bottom && top !== bottom ? 'بالاتنه و پایین‌تنه‌ات دو سایز متفاوت دارد؛ برای لباس یک‌سره سایز بزرگ‌تر را بردار.' : '',
      rows: top && bottom ? [['بلوز، مانتو و پیراهن', t(top)], ['شلوار و دامن', t(bottom)]] : [],
    };
  }
  if (tab === 'men') {
    const { chest, belly, neck } = v;
    if (chest === null && belly === null && neck === null) return { start: ['دور سینه، کمر یا گردنت را بنویس؛ یکی هم کافی است.', 'مثلاً دور سینه‌ی ۱۰۰ سانت می‌شود M.'] };
    const top = chest === null ? null : menTop(chest);
    if ((chest !== null && !top) || (belly !== null && (belly < 60 || belly > 140)) || (neck !== null && (neck < 33 || neck > 50))) return { error: 'یکی از عددها بیرون از جدول است. اندازه را به سانت بنویس؛ مثلاً سینه ۱۰۰، کمر ۸۶، گردن ۴۰.' };
    const jean = belly === null ? null : Math.round(belly / 2.54);
    const list = [];
    if (top) list.push(['کت و کاپشن', `سایز ${fa(top.eu)}`]);
    if (jean) list.push(['شلوار جین', `سایز ${fa(jean)}`]);
    if (neck !== null) list.push(['یقه‌ی پیراهن رسمی', `سایز ${fa(Math.ceil(neck))}`]);
    if (top) return { title: 'تی‌شرت و پیراهن مردانه:', value: LTR(top.letter), copy: top.letter, rows: list };
    const [k, val] = list.shift();
    return { title: `${k}:`, value: val, rows: list };
  }
  if (tab === 'kid') {
    if (v.tall === null) return { start: ['قد بچه را به سانت بنویس.', 'مثلاً قد ۱۰۸ سانت می‌شود سایز ۱۱۰.'] };
    const k = v.tall >= 40 ? kid(v.tall) : null;
    if (!k) return { error: 'قد را به سانت بنویس؛ عددی بین ۴۰ تا ۱۶۴. برای قد بلندتر، بخش زنانه یا مردانه را ببین.' };
    return { title: `لباس برای قد ${show(v.tall, 1)} سانت:`, value: `سایز ${fa(k[0])}`, note: `روی برچسب شاید سن نوشته باشد: معمولاً «${k[1]}». اگر سن و قد به هم نخورد، به قد اعتماد کن.`, rows: [] };
  }
  const raw = pick.by === 'dia' ? v.dia : v.round;
  if (raw === null) return { start: pick.by === 'dia' ? ['قطر داخل انگشترت را به میلی‌متر بنویس.', 'مثلاً قطر ۱۷٫۲ میلی‌متر می‌شود سایز ۵۴.'] : ['دور انگشتت را به میلی‌متر بنویس.', 'مثلاً ۵٫۴ سانت یعنی ۵۴ میلی‌متر و سایزش ۵۴ است.'] };
  const mm = pick.by === 'dia' ? (raw < 3 ? raw * 10 : raw) * Math.PI : raw < 9 ? raw * 10 : raw; // small = typed in cm
  if (mm < 38 || mm > 80) return { error: pick.by === 'dia' ? 'قطر داخل انگشتر معمولاً بین ۱۳ تا ۲۵ میلی‌متر است.' : 'دور انگشت معمولاً بین ۴۰ تا ۷۵ میلی‌متر است.' };
  const r = ring(mm);
  return {
    title: 'سایز انگشتر:', value: `سایز ${fa(r.eu)}`, note: 'به طلافروش بگو: «دور داخلش این‌قدر میلی‌متر باشد»؛ چون شماره‌ی سایزها در همه‌ی مغازه‌ها یکی نیست.',
    rows: [['دور داخل', `${show(mm, 1)} میلی‌متر`], ['قطر داخل', `${show(r.dia, 1)} میلی‌متر`], ['سایز آمریکا (US)', fa(r.us)]],
  };
}

const root = typeof document !== 'undefined' && document.querySelector('[data-sg]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  const $$ = (s) => [...el.querySelectorAll(s)];
  $('[data-ms-js]').removeAttribute('hidden');
  let tab = 'shoe';
  const pick = { who: 'women', by: 'round' };

  function render() {
    const v = {};
    $$('[data-ms-in]').forEach((i) => { v[i.dataset.msIn] = num(i.value); });
    const r = solve(tab, v, pick);
    $('[data-ms-answer]').innerHTML = r.start ? start(...r.start) : r.error ? error(r.error) : card(r);
    $('[data-ms-rows]').innerHTML = r.rows ? rows(r.rows) : '';
    const eu = v.eu, out = $('[data-sg-back]');
    out.textContent = eu === null ? '' : eu < 16 || eu > 50 ? 'سایز اروپایی را بنویس؛ عددی بین ۱۶ تا ۵۰.' : `سایز ${show(eu, 1)} برای پایی با طول حدود ${show(footOf(eu), 1)} سانت است.`;
  }
  function setTab(t) {
    tab = t;
    $$('[data-ms-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.msMode === t)));
    $$('[data-ms-pane]').forEach((p) => { p.hidden = p.dataset.msPane !== t; });
    $$('[data-ms-how]').forEach((p) => { p.hidden = p.dataset.msHow !== t; });
    render();
  }
  function setPick(k, val) {
    pick[k] = val;
    $$(`[data-sg-${k}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(`data-sg-${k}`) === val)));
    if (k === 'by') $$('[data-sg-field]').forEach((f) => { f.hidden = f.dataset.sgField !== val; });
    render();
  }
  wire(el, render);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.msMode) setTab(b.dataset.msMode);
    if (b.dataset.sgWho) setPick('who', b.dataset.sgWho);
    if (b.dataset.sgBy) setPick('by', b.dataset.sgBy);
  });
  // /tools/size-guide/#ring opens that tab
  const fromHash = () => { const h = location.hash.slice(1); if (el.querySelector(`[data-ms-mode="${CSS.escape(h)}"]`)) { setTab(h); el.scrollIntoView(); } };
  window.addEventListener('hashchange', fromHash);
  setTab('shoe');
  fromHash();
}

export { solve, shoe, footOf, womenSize, menTop, kid, ring }; // tests
