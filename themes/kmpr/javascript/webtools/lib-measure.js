/**
 * Shared by the measuring tools (length-converter, size-guide): reading and writing Persian numbers,
 * length units, and the answer card / copy button. No DOM work at import time.
 */

export const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]).replace('.', '٫');
export const latin = (s) => String(s).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);

/** Field text → number, null when empty. «1,250» and «۱٬۲۵۰» are thousands; «1,75», «1/75» and «۱٫۷۵» are decimals. */
export function num(raw) {
  let s = latin(raw || '').replace(/[\s٬]/g, '');
  if (/^[1-9]\d{0,2}([,،]\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/[,،]/g, '');
  s = s.replace(/[,،٫/]/g, '.').replace(/[^\d.]/g, '');
  const [i, ...r] = s.split('.');
  if (!i && !r.join('')) return null;
  return Number(`${i || '0'}.${r.join('') || '0'}`);
}

/** Number → Persian text with thousands marks; at most `dec` decimals, tiny values keep three real digits. */
export function show(n, dec = 2) {
  const small = n !== 0 && Math.abs(n) < 0.1 ? Math.min(12, 2 - Math.floor(Math.log10(Math.abs(n)))) : 0; // three real digits
  const s = n.toFixed(Math.max(dec, small));
  const [i, f = ''] = s.split('.');
  const t = f.replace(/0+$/, '');
  return fa(i.replace(/\B(?=(\d{3})+(?!\d))/g, '٬') + (t ? '.' + t : ''));
}

/** Everything in millimetres; inch = 25.4 mm exactly. */
export const UNITS = {
  mm: ['میلی‌متر', 1], cm: ['سانتی‌متر', 10], m: ['متر', 1000], km: ['کیلومتر', 1e6],
  in: ['اینچ', 25.4], ft: ['فوت', 304.8], yd: ['یارد', 914.4], mi: ['مایل', 1609344],
};
export const convert = (v, from, to) => (v * UNITS[from][1]) / UNITS[to][1];

/** Centimetres → feet and inches; `step` = inch precision (1 = whole inch, 0.1 = one decimal). */
export function feetInches(cm, step = 1) {
  const total = Math.round(cm / 2.54 / step) * step;
  const ft = Math.floor(total / 12 + 1e-9);
  return { ft, inch: Math.abs(Math.round((total - ft * 12) * 10) / 10) };
}

const ICON = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

/** The big answer. r = {title, value, note?, copy?} */
export const card = (r) => {
  const size = r.value.length > 18 ? 'text-2xl md:text-4xl' : 'text-4xl md:text-5xl';
  return `<span class="text-sm font-bold leading-7 text-amber-300">${r.title}</span>
    <p class="mt-2 break-words ${size} font-black leading-tight text-white">${r.value}</p>
    ${r.note ? `<p class="mt-3 text-base leading-8 text-slate-300">${r.note}</p>` : ''}
    <button type="button" class="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300 sm:w-auto" data-copy="${r.copy || r.value}">${ICON}کپی جواب</button>`;
};
export const start = (text, eg) => `<p class="text-lg font-bold leading-8 text-slate-200">${text}</p><p class="mt-2 text-sm leading-7 text-slate-400">${eg}</p>`;
export const error = (text) => `<p class="text-lg font-bold leading-8 text-rose-300">${text}</p>`;
export const rows = (list) => list.map(([k, v]) => `<li class="flex items-center justify-between gap-4 py-3"><span class="min-w-0 text-sm leading-6 text-slate-400">${k}</span><b class="shrink-0 text-base leading-7 text-slate-100">${v}</b></li>`).join('');

/** Copy buttons + Persian digits while typing + Enter goes to the next empty field. */
export function wire(el, onInput) {
  const toast = el.querySelector('[data-ms-toast]');
  let tt;
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch (x) {
      const a = document.createElement('textarea'); a.value = b.dataset.copy; a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove();
    }
    toast.textContent = 'کپی شد';
    toast.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toast.classList.add('opacity-0', 'translate-y-4'), 1600);
  });
  el.querySelectorAll('input[data-ms-in]').forEach((i) => {
    i.addEventListener('input', () => {
      const p = i.selectionStart;
      const v = latin(i.value).replace(/[^\d.,،٫٬/]/g, '');
      const next = v.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]).replace(/[./]/g, '٫');
      if (next !== i.value) { const cut = i.value.length - next.length; i.value = next; i.setSelectionRange(p - cut, p - cut); }
      onInput(i);
    });
    i.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      const n = [...i.closest('[data-ms-pane]').querySelectorAll('input[data-ms-in]')].find((x) => !x.value);
      if (n) n.focus(); else i.blur();
    });
  });
}
