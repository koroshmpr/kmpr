/**
 * /tools/length-converter/ — height (cm ↔ feet and inches), any length unit, and screen size
 * (markup: template-parts/webtools/widgets/length-converter.php).
 */
import { num, show, fa, UNITS, convert, feetInches, card, start, error, rows, wire } from './lib-measure.js';

const ftText = (f) => (f.inch ? `${fa(f.ft)} فوت و ${fa(f.inch)} اینچ` : `${fa(f.ft)} فوت`);

/** Mode + raw numbers → {start} | {error} | {title, value, note, rows}. */
function solve(mode, v) {
  if (mode === 'cm') {
    if (v.cm === null) return { start: ['قدت را به سانت بنویس تا فوت و اینچش را ببینی.', 'مثلاً ۱۷۵ سانت می‌شود ۵ فوت و ۹ اینچ.'] };
    const cm = v.cm > 0 && v.cm < 3 ? v.cm * 100 : v.cm; // «1.75» is metres
    if (cm < 30 || cm > 280) return { error: 'قد را به سانت بنویس؛ مثلاً ۱۷۵.' };
    return {
      title: `قد ${show(cm, 1)} سانت:`, value: ftText(feetInches(cm)),
      rows: [['دقیق‌تر', ftText(feetInches(cm, 0.1))], ['فقط به اینچ', `${show(cm / 2.54, 1)} اینچ`], ['به متر', `${show(cm / 100, 3)} متر`]],
    };
  }
  if (mode === 'ft') {
    if (v.ft === null) return { start: ['فوت و اینچ را بنویس تا قد را به سانت ببینی.', 'مثلاً ۵ فوت و ۷ اینچ می‌شود ۱۷۰ سانت.'] };
    const inch = v.inch || 0;
    if (!Number.isInteger(v.ft)) return { error: 'فوت را عدد کامل بنویس و اینچ را در کادر کناری؛ مثلاً ۵ و ۹.' };
    if (inch >= 12) return { error: 'اینچ باید کمتر از ۱۲ باشد؛ هر ۱۲ اینچ یک فوت است.' };
    const cm = (v.ft * 12 + inch) * 2.54;
    if (cm < 30 || cm > 280) return { error: 'این عدد به قد آدم نمی‌خورد؛ مثلاً ۵ فوت و ۹ اینچ.' };
    return {
      title: `قد ${ftText({ ft: v.ft, inch })}:`, value: `${show(cm, 0)} سانت`,
      rows: [['دقیق‌تر', `${show(cm, 2)} سانت`], ['به متر', `${show(cm / 100, 2)} متر`]],
    };
  }
  if (mode === 'len') {
    if (v.n === null) return { start: ['یک عدد بنویس و واحدش را انتخاب کن.', 'مثلاً ۱۰ اینچ می‌شود ۲۵٫۴ سانتی‌متر.'] };
    if (v.n > 1e12) return { error: 'عدد خیلی بزرگ است.' };
    const to = v.to === v.from ? (v.from === 'cm' ? 'in' : 'cm') : v.to;
    const out = (u) => `${show(convert(v.n, v.from, u), 4)} ${UNITS[u][0]}`;
    return {
      title: `${show(v.n, 6)} ${UNITS[v.from][0]} می‌شود:`, value: out(to),
      rows: Object.keys(UNITS).filter((u) => u !== v.from && u !== to).map((u) => [`به ${UNITS[u][0]}`, out(u)]),
    };
  }
  if (v.d === null) return { start: ['چند اینچ است؟ عددش را بنویس.', 'مثلاً تلویزیون ۵۵ اینچ حدود ۱۲۲ سانت عرض دارد.'] };
  if (v.d < 1 || v.d > 200) return { error: 'اندازه‌ی صفحه را به اینچ بنویس؛ مثلاً ۵۵.' };
  const cm = v.d * 2.54, k = Math.hypot(16, 9);
  return {
    title: `صفحه‌ی ${show(v.d, 1)} اینچ:`, value: `${show((cm * 16) / k, 0)} در ${show((cm * 9) / k, 0)} سانت`,
    note: 'عرض در ارتفاعِ خود صفحه است؛ قاب و پایه کمی به آن اضافه می‌کند.',
    rows: [['قطر صفحه', `${show(cm, 0)} سانت`], ...(v.d >= 24 ? [['فاصله‌ی نشستن', `حدود ${show((cm * 1.5) / 100, 1)} تا ${show((cm * 2.5) / 100, 1)} متر`]] : [])],
  };
}

const root = typeof document !== 'undefined' && document.querySelector('[data-lc]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  const $$ = (s) => [...el.querySelectorAll(s)];
  $('[data-ms-js]').removeAttribute('hidden');
  let mode = 'cm';

  function render() {
    const v = {};
    $$('[data-ms-in]').forEach((i) => { v[i.dataset.msIn] = i.tagName === 'SELECT' ? i.value : num(i.value); });
    const r = solve(mode, v);
    $('[data-ms-answer]').innerHTML = r.start ? start(...r.start) : r.error ? error(r.error) : card(r);
    $('[data-ms-rows]').innerHTML = r.rows ? rows(r.rows) : '';
  }
  function setMode(m) {
    mode = m;
    $$('[data-ms-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.msMode === m)));
    $$('[data-ms-pane]').forEach((p) => { p.hidden = p.dataset.msPane !== m; });
    $('[data-ms-how]').hidden = m !== 'cm' && m !== 'ft';
    render();
  }
  wire(el, render);
  $$('select[data-ms-in]').forEach((s) => s.addEventListener('change', render));
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.msMode) setMode(b.dataset.msMode);
    if (b.hasAttribute('data-ms-swap')) {
      const f = $('[data-ms-in="from"]'), t = $('[data-ms-in="to"]');
      [f.value, t.value] = [t.value, f.value];
      render();
    }
  });
  setMode('cm');
}

export { solve }; // tests
