/**
 * /tools/date-converter/ — Jalali ⇄ Gregorian ⇄ Hijri (markup: template-parts/webtools/widgets/date-converter.php).
 * Engine: ./lib-calendar.js. State in the URL (?d=1403-05-12&c=j) so a result can be shared.
 */
import {
  BREAKS, BURJ, CAL, FA, GM, GM_EN, HM, HM_EN, JM, JM_EN, NAME_INDEX, SEASON, WD, WD_EN, YEAR_RANGE, clean, d2g, d2h, d2j, dToHCivil, dToHUmm, div, fa, fromD, g2d, gLeap, gMonthLen, h2d, hCivilToD, hMonthLen, hOff, hUmmToD, j2d, jLeap, jMonthLen, jalCal, mod, monthLen, monthNames, normDigits, pad, parse, setHOff, toD, todayD, utc, valid, weekday
} from './lib-calendar.js';

/* ---------------- formats (plain labels: the page is for everyone, not only developers) ---------------- */
function title(c, x, jdn) {
  return `${WD[weekday(jdn)]} ${fa(x.d)} ${monthNames(c)[x.m - 1]} ${fa(x.y)}`;
}
/** The one numeric form shown under the answer and copied by the big button. */
function numeric(c, x) {
  const s = `${x.y}/${pad(x.m)}/${pad(x.d)}`;
  return c === 'g' ? s : fa(s);
}
function others(c, x) {
  const n = `${x.y}/${pad(x.m)}/${pad(x.d)}`;
  if (c === 'j') return [[fa(n), 'با عدد فارسی'], [n, 'با عدد انگلیسی'], [`${fa(x.d)} ${JM[x.m - 1]} ${fa(x.y)}`, 'با اسم ماه']];
  if (c === 'g') return [[n, 'سال/ماه/روز'], [`${pad(x.d)}/${pad(x.m)}/${x.y}`, 'روز/ماه/سال'], [`${x.y}-${pad(x.m)}-${pad(x.d)}`, 'با خط تیره'], [`${fa(x.d)} ${GM[x.m - 1]} ${fa(x.y)}`, 'با اسم ماه'], [`${GM_EN[x.m - 1]} ${x.d}, ${x.y}`, 'انگلیسی']];
  return [[fa(n), 'با عدد فارسی'], [n, 'با عدد انگلیسی'], [`${fa(x.d)} ${HM[x.m - 1]} ${fa(x.y)}`, 'با اسم ماه']];
}
function batchFmt(c, x, f) {
  if (f === 'fanum') return fa(`${x.y}/${pad(x.m)}/${pad(x.d)}`);
  if (f === 'long') return `${fa(x.d)} ${monthNames(c)[x.m - 1]} ${fa(x.y)}`;
  return `${x.y}/${pad(x.m)}/${pad(x.d)}`;
}

/** Y/M/D difference between two JDNs, counted in the Jalali calendar. */
function ymd(a, b) {
  if (a > b) [a, b] = [b, a];
  const x = d2j(a), z = d2j(b);
  let y = z.y - x.y, m = z.m - x.m, d = z.d - x.d;
  if (d < 0) { m -= 1; const pm = z.m === 1 ? 12 : z.m - 1; d += jMonthLen(z.m === 1 ? z.y - 1 : z.y, pm); }
  if (m < 0) { y -= 1; m += 12; }
  return [y, m, d];
}
function spanText(a, b) {
  const [y, m, d] = ymd(a, b);
  const parts = [];
  if (y) parts.push(`${fa(y)} سال`);
  if (m) parts.push(`${fa(m)} ماه`);
  if (d || !parts.length) parts.push(`${fa(d)} روز`);
  return parts.join(' و ');
}

const ICON_COPY = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
const TARGETS = { j: ['g', 'h'], g: ['j', 'h'], h: ['j', 'g'] }; // [main answer, second answer]

/* ---------------- UI ---------------- */
const root = document.querySelector('[data-dc]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  const $$ = (s) => [...el.querySelectorAll(s)];
  const ui = {
    d: $('[data-dc-d]'), m: $('[data-dc-m]'), y: $('[data-dc-y]'), err: $('[data-dc-err]'),
    answer: $('[data-dc-answer]'), second: $('[data-dc-second]'), facts: $('[data-dc-facts]'), more: $('[data-dc-more-list]'),
    grid: $('[data-dc-cal-grid]'), hist: $('[data-dc-hist]'), toast: $('[data-dc-toast]'),
    bin: $('[data-dc-bin]'), bout: $('[data-dc-bout]'), bto: $('[data-dc-bto]'), bfmt: $('[data-dc-bfmt]'), bstat: $('[data-dc-bstat]'),
  };
  const today = todayD();
  let cal = 'j';
  let jdn = today;
  let view = null;

  $$('[data-dc-js]').forEach((n) => n.removeAttribute('hidden'));
  $$('[data-dc-nojs]').forEach((n) => n.remove());

  /* ----- toast + copy ----- */
  let tt;
  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => ui.toast.classList.add('opacity-0', 'translate-y-4'), 1800);
  }
  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toast(`کپی شد: ${label || text}`);
  }

  /* ----- inputs ----- */
  function fillMonths() {
    ui.m.innerHTML = monthNames(cal).map((n, i) => `<option value="${i + 1}">${n}</option>`).join('');
  }
  function fillDays(y, m) {
    const n = monthLen(cal, y, m);
    const cur = parseInt(ui.d.value, 10) || 1;
    ui.d.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${fa(i + 1)}</option>`).join('');
    ui.d.value = String(Math.min(cur, n));
  }
  function syncInputs() {
    const x = fromD(cal, jdn);
    fillDays(x.y, x.m);
    ui.m.value = String(x.m);
    ui.d.value = String(x.d);
    if (document.activeElement !== ui.y) ui.y.value = fa(x.y);
  }
  function setCal(c) {
    cal = c;
    $$('[data-dc-cal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dcCal === c)));
    $$('[data-dc-to]').forEach((n) => { n.textContent = CAL[TARGETS[c][0]]; });
    fillMonths();
    syncInputs();
    error('');
    render();
  }
  function error(msg) {
    ui.err.textContent = msg || '';
    ui.err.classList.toggle('hidden', !msg);
  }
  function fromSelects() {
    const y = parseInt(normDigits(ui.y.value), 10);
    const m = parseInt(ui.m.value, 10);
    if (!y) { error('سال را بنویس؛ مثلاً ' + (cal === 'g' ? '۲۰۲۴' : cal === 'h' ? '۱۴۴۶' : '۱۴۰۳')); return; }
    if (y < YEAR_RANGE[cal][0] || y > YEAR_RANGE[cal][1] || String(y).length < 3) { error('سال را کامل و چهار رقمی بنویس.'); return; }
    fillDays(y, m);
    const d = parseInt(ui.d.value, 10);
    if (!valid(cal, y, m, d)) { error('این روز در این ماه وجود ندارد.'); return; }
    error('');
    jdn = toD(cal, y, m, d);
    render();
  }

  /* ----- output ----- */
  function render() {
    const [to, to2] = TARGETS[cal];
    const a = fromD(to, jdn);
    const b = fromD(to2, jdn);
    const aNum = numeric(to, a);
    ui.answer.innerHTML = `
      <span class="text-sm font-bold text-amber-300">به ${CAL[to]} می‌شود:</span>
      <p class="mt-2 text-3xl font-black leading-tight text-white md:text-4xl">${title(to, a, jdn)}</p>
      <p class="mt-2 text-lg text-slate-300" dir="${to === 'g' ? 'ltr' : 'rtl'}" style="text-align:start">${aNum}</p>
      <button type="button" class="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300 sm:w-auto" data-copy="${aNum}">${ICON_COPY}کپی تاریخ</button>`;
    ui.second.innerHTML = `
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0"><span class="text-xs text-slate-400">به ${CAL[to2]}:</span><p class="mt-1 font-bold text-slate-100">${title(to2, b, jdn)}</p></div>
        <button type="button" class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/5" data-copy="${numeric(to2, b)}" aria-label="کپی تاریخ ${CAL[to2]}">${ICON_COPY}</button>
      </div>`;
    facts();
    more();
    monthGrid();
    const x = fromD(cal, jdn);
    const u = new URL(location.href);
    u.searchParams.set('d', `${x.y}-${pad(x.m)}-${pad(x.d)}`);
    u.searchParams.set('c', cal);
    history.replaceState(null, '', u);
  }
  function facts() {
    const x = d2j(jdn);
    const first = j2d(x.y, 1, 1);
    const len = jLeap(x.y) ? 366 : 365;
    const doy = jdn - first + 1;
    const diff = jdn - today;
    const rows = [
      diff === 0 ? ['', 'همین امروز است'] : diff < 0 ? ['از آن روز گذشته:', spanText(jdn, today)] : ['تا آن روز مانده:', spanText(jdn, today)],
      ['روز چندم سال:', `روز ${fa(doy)} از ${fa(len)}`],
      ['فصل:', SEASON[div(x.m - 1, 3)]],
      ['سال ' + fa(x.y) + ':', jLeap(x.y) ? 'کبیسه (اسفند ۳۰ روز)' : 'کبیسه نیست'],
    ];
    ui.facts.innerHTML = rows.map(([k, v]) => `<li class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3"><span class="text-sm text-slate-400">${k}</span><b class="text-sm text-slate-100">${v}</b></li>`).join('');
  }
  function more() {
    ui.more.innerHTML = ['j', 'g', 'h'].map((c) => {
      const x = fromD(c, jdn);
      return `<div><span class="text-xs font-bold text-slate-400">${CAL[c]}</span><ul class="mt-2 flex flex-wrap gap-2">${others(c, x).map(([v, l]) => `<li><button type="button" class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-3 text-sm text-slate-200 hover:border-amber-400/50" data-copy="${v}"><span dir="auto">${v}</span><span class="text-xs text-slate-500">${l}</span></button></li>`).join('')}</ul></div>`;
    }).join('');
  }
  function monthGrid() {
    const x = d2j(jdn);
    if (!view || view.y !== x.y || view.m !== x.m) view = { y: x.y, m: x.m };
    const first = j2d(view.y, view.m, 1);
    const n = jMonthLen(view.y, view.m);
    const lead = mod(weekday(first) + 1, 7);
    const g1 = d2g(first), g2 = d2g(first + n - 1);
    const gLabel = g1.m === g2.m ? `${GM[g1.m - 1]} ${fa(g1.y)}` : `${GM[g1.m - 1]}${g1.y !== g2.y ? ' ' + fa(g1.y) : ''} – ${GM[g2.m - 1]} ${fa(g2.y)}`;
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let d = 1; d <= n; d++) {
      const k = first + d - 1;
      const sel = k === jdn, now = k === today, fri = weekday(k) === 5;
      cells += `<button type="button" data-jdn="${k}" class="flex min-h-11 flex-col items-center justify-center rounded-lg text-sm leading-none ${sel ? 'bg-amber-400 font-black text-slate-950' : now ? 'ring-1 ring-amber-400/70 text-slate-100' : fri ? 'text-rose-300 hover:bg-white/5' : 'text-slate-200 hover:bg-white/5'}" aria-label="${fa(d)} ${JM[view.m - 1]}${now ? ' (امروز)' : ''}"${sel ? ' aria-current="date"' : ''}>${fa(d)}<span class="mt-1 text-[10px] ${sel ? 'text-slate-800' : 'text-slate-500'}">${d2g(k).d}</span></button>`;
    }
    ui.grid.innerHTML = `<div class="flex items-center justify-between gap-2">
        <button type="button" class="inline-grid size-11 place-items-center rounded-xl text-slate-300 hover:bg-white/5" data-dc-mon="-1" aria-label="ماه قبل"><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
        <div class="text-center"><b class="block text-sm text-slate-100">${JM[view.m - 1]} ${fa(view.y)}</b><span class="text-xs text-slate-500">${gLabel}</span></div>
        <button type="button" class="inline-grid size-11 place-items-center rounded-xl text-slate-300 hover:bg-white/5" data-dc-mon="1" aria-label="ماه بعد"><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>
      </div>
      <div class="mt-2 grid grid-cols-7 gap-0.5 text-center text-[11px] text-slate-500" aria-hidden="true">${['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="mt-1 grid grid-cols-7 gap-0.5">${cells}</div>
      <p class="mt-2 text-center text-[11px] text-slate-500">عدد کوچک زیر هر روز = روز میلادی</p>`;
  }
  function summary() {
    return ['j', 'g', 'h'].map((c) => `${CAL[c]}: ${title(c, fromD(c, jdn), jdn)}`).join('\n');
  }

  /* ----- recent dates ----- */
  const HK = 'kmpr_dc_hist';
  const loadHist = () => { try { return JSON.parse(localStorage.getItem(HK) || '[]'); } catch (e) { return []; } };
  function remember() {
    const h = loadHist().filter((v) => v !== jdn && v !== today);
    if (jdn !== today) h.unshift(jdn);
    try { localStorage.setItem(HK, JSON.stringify(h.slice(0, 5))); } catch (e) { /* private mode */ }
    drawHist();
  }
  function drawHist() {
    const h = loadHist().filter((v) => Number.isInteger(v));
    ui.hist.classList.toggle('hidden', !h.length);
    ui.hist.classList.toggle('flex', !!h.length);
    ui.hist.innerHTML = h.length
      ? `<span class="text-xs text-slate-500">تاریخ‌های اخیر:</span>${h.map((v) => { const x = d2j(v); return `<button type="button" data-jdn="${v}" class="min-h-10 rounded-full border border-white/10 px-3 text-xs text-slate-300 hover:border-white/25 hover:text-white">${fa(x.d)} ${JM[x.m - 1]} ${fa(x.y)}</button>`; }).join('')}<button type="button" class="min-h-10 px-2 text-xs text-slate-500 hover:text-slate-300" data-dc-hclear>پاک کردن</button>`
      : '';
  }

  /* ----- many dates ----- */
  function batch() {
    const lines = ui.bin.value.split(/\r?\n/);
    const to = ui.bto.value, f = ui.bfmt.value;
    let ok = 0, bad = 0;
    ui.bout.value = lines.map((l) => {
      if (!l.trim()) return '';
      const p = parse(l, to === 'j' ? 'g' : 'j');
      if (!p || !valid(p.c, p.y, p.m, p.d)) { bad++; return '؟'; }
      ok++;
      return batchFmt(to, fromD(to, toD(p.c, p.y, p.m, p.d)), f);
    }).join('\n');
    ui.bstat.textContent = ok || bad ? `${fa(ok)} تاریخ تبدیل شد${bad ? `، ${fa(bad)} خط را نفهمیدم (با ؟ مشخص شده)` : ''}` : '';
  }

  /* ----- events ----- */
  el.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t || !el.contains(t)) return;
    if (t.dataset.dcCal) { setCal(t.dataset.dcCal); return; }
    if (t.dataset.copy !== undefined) { copy(t.dataset.copy); remember(); return; }
    if (t.dataset.jdn) { jdn = parseInt(t.dataset.jdn, 10); error(''); syncInputs(); render(); return; }
    if (t.dataset.dcStep) { jdn += parseInt(t.dataset.dcStep, 10); error(''); syncInputs(); render(); return; }
    if (t.dataset.dcMon) {
      const x = d2j(jdn);
      let m = x.m + parseInt(t.dataset.dcMon, 10), y = x.y;
      if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
      jdn = j2d(y, m, Math.min(x.d, jMonthLen(y, m)));
      syncInputs(); render(); return;
    }
    if (t.dataset.dcHoff) {
      setHOff(Math.max(-1, Math.min(1, hOff + parseInt(t.dataset.dcHoff, 10))));
      try { localStorage.setItem('kmpr_dc_hoff', String(hOff)); } catch (er) { /* ignore */ }
      $('[data-dc-hoff-val]').textContent = hOff === 0 ? 'بدون تغییر' : hOff > 0 ? 'یک روز جلوتر' : 'یک روز عقب‌تر';
      if (cal === 'h') syncInputs();
      render(); return;
    }
    if (t.hasAttribute('data-dc-today')) { jdn = today; error(''); syncInputs(); render(); return; }
    if (t.hasAttribute('data-dc-copy-all')) { copy(summary(), 'هر سه تاریخ'); return; }
    if (t.hasAttribute('data-dc-copy-link')) {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ title: document.title, url: location.href }).catch(() => {}); return; }
      copy(location.href, 'لینک این تاریخ'); return;
    }
    if (t.hasAttribute('data-dc-hclear')) { localStorage.removeItem(HK); drawHist(); return; }
    if (t.hasAttribute('data-dc-bcopy')) { if (ui.bout.value.trim()) copy(ui.bout.value, 'نتیجه'); }
  });
  el.addEventListener('change', (e) => {
    if (e.target === ui.d || e.target === ui.m) fromSelects();
    if (e.target === ui.bto || e.target === ui.bfmt) batch();
  });
  ui.y.addEventListener('input', () => {
    ui.y.value = fa(normDigits(ui.y.value).replace(/\D/g, '').slice(0, 4));
    if (ui.y.value.length === 4) fromSelects(); else error('');
  });
  ui.y.addEventListener('focus', () => setTimeout(() => ui.y.select(), 0)); // tap → whole year selected, ready to retype
  ui.y.addEventListener('blur', () => { if (ui.y.value.length === 4) syncInputs(); else fromSelects(); });
  let tb;
  ui.bin.addEventListener('input', () => { clearTimeout(tb); tb = setTimeout(batch, 250); });

  /* ----- start: ?d=YYYY-MM-DD&c=j|g|h, else today ----- */
  const q = new URLSearchParams(location.search);
  const qc = ['j', 'g', 'h'].includes(q.get('c')) ? q.get('c') : 'j';
  const qd = /^(\d{1,4})-(\d{1,2})-(\d{1,2})$/.exec(q.get('d') || '');
  if (qd && valid(qc, +qd[1], +qd[2], +qd[3])) jdn = toD(qc, +qd[1], +qd[2], +qd[3]);
  $('[data-dc-hoff-val]').textContent = hOff === 0 ? 'بدون تغییر' : hOff > 0 ? 'یک روز جلوتر' : 'یک روز عقب‌تر';
  setCal(qc);
  if (!qd) history.replaceState(null, '', location.pathname + location.hash);
  drawHist();
}

export { j2d, d2j, g2d, d2g, parse, valid, toD, fromD }; // for tests (dropped by the IIFE build)
