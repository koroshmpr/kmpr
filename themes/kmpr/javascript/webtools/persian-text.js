/**
 * /tools/persian-text/ — fix and count Persian text (markup: template-parts/webtools/widgets/persian-text.php).
 * Rules are conservative: each only touches cases that are almost always wrong, so pasting the result
 * back into a document never makes it worse. Nothing leaves the browser.
 */

const ZW = '‌';
const L = 'آ-یءئؤإأۀةي‌ك'; // Persian/Arabic letters (+ZWNJ) for character classes
const B = `(?=$|[\\s،؛.!؟:,;?)\\]»"'\\-])`; // end of word

const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const n3 = (n) => fa(n.toLocaleString('en-US')).replace(/,/g, '٬');

/** Each rule: text → [text, number of changes]. */
function count(text, re, rep) {
  let n = 0;
  const out = text.replace(re, (...a) => { n++; return typeof rep === 'function' ? rep(...a) : rep.replace(/\$(\d)/g, (_, i) => a[i] ?? ''); });
  return [out, n];
}
const RULES = {
  yk: (t) => {
    let n = 0;
    t = t.replace(/[يى]/g, () => { n++; return 'ی'; }).replace(/ك/g, () => { n++; return 'ک'; });
    return [t, n];
  },
  zwnj: (t) => {
    let total = 0, n;
    [t, n] = count(t, new RegExp(`(^|[\\s(«])(ن?می) (?=[${L}])`, 'gm'), `$1$2${ZW}`); total += n;
    [t, n] = count(t, new RegExp(`([${L}]) (ها|های|هایی|هایم|هایت|هایش|هایمان|هایتان|هایشان)${B}`, 'g'), `$1${ZW}$2`); total += n;
    [t, n] = count(t, new RegExp(`([${L}]) (تر|ترین|تری|ترها)${B}`, 'g'), `$1${ZW}$2`); total += n;
    [t, n] = count(t, new RegExp(`(ه) (ام|ات|اش|ای|ایم|اید|اند)${B}`, 'g'), `$1${ZW}$2`); total += n;
    t = t.replace(/‌{2,}/g, ZW).replace(/ ‌|‌ /g, ' ');
    return [t, total];
  },
  punct: (t) => {
    let total = 0, n;
    [t, n] = count(t, new RegExp(`([${L}][^\\S\\n]*),|,(?=[^\\S\\n]*[${L}])`, 'g'), (m, a) => (a ? a + '،' : '،')); total += n;
    [t, n] = count(t, new RegExp(`([${L}][^\\S\\n]*)\\?`, 'g'), '$1؟'); total += n;
    [t, n] = count(t, new RegExp(`([${L}][^\\S\\n]*);`, 'g'), '$1؛'); total += n;
    return [t, total];
  },
  space: (t) => {
    let total = 0, n;
    [t, n] = count(t, /[ \t]{2,}/g, ' '); total += n;
    [t, n] = count(t, /[ \t]+([،؛.!؟:)\]»])/g, '$1'); total += n;
    [t, n] = count(t, /([(«[])[ \t]+/g, '$1'); total += n;
    [t, n] = count(t, new RegExp(`([،؛!؟])(?=[${L}A-Za-z0-9۰-۹])`, 'g'), '$1 '); total += n;
    [t, n] = count(t, new RegExp(`\\.(?=[${L}])`, 'g'), '. '); total += n;
    [t, n] = count(t, /[ \t]+$/gm, ''); total += n;
    return [t, total];
  },
  digits: (t) => {
    let n = 0;
    // Token by token: anything with Latin letters, @, / or : (links, e-mails, codes, times like 10:30 stay readable) is left alone.
    // Lines that are mostly English keep their digits too.
    t = t.split('\n').map((line) => ((line.match(/[A-Za-z]/g) || []).length > (line.match(/[آ-ی]/g) || []).length ? line : line.replace(/[^\s]+/g, (tok) => {
      if (/[A-Za-z@/\\:_=#]/.test(tok)) return tok;
      return tok.replace(/[0-9٠-٩]/g, (d) => { n++; const c = d.charCodeAt(0); return '۰۱۲۳۴۵۶۷۸۹'[c >= 1632 ? c - 1632 : c - 48]; });
    }))).join('\n');
    return [t, n];
  },
};
const ORDER = ['yk', 'punct', 'space', 'zwnj', 'digits'];

/* ---------- wrong keyboard language (standard Persian layout ⇄ US QWERTY) ---------- */
const EN = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,?H';
const FA = 'ضصثقفغعهخحجچشسیبلاتنمکگظطزرذدپو؟آ';
const TO_FA = new Map([...EN].map((c, i) => [c, FA[i]]).concat([['\\', 'پ'], ['C', 'ژ']]));
const TO_EN = new Map([...FA].map((c, i) => [c, EN[i]]).concat([['ژ', 'C'], ['ي', 'd'], ['ك', ';']]));
function swapKeyboard(t) {
  const latin = (t.match(/[A-Za-z]/g) || []).length;
  const persian = (t.match(/[آ-ی]/g) || []).length;
  if (latin >= persian) return [[...t].map((c) => TO_FA.get(c) ?? TO_FA.get(c.toLowerCase()) ?? c).join(''), 'fa'];
  return [[...t].map((c) => TO_EN.get(c) ?? c).join(''), 'en'];
}

function stats(t) {
  const words = (t.match(/\S+/g) || []).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  const chars = t.replace(/[\s‌]/g, '').length;
  const paras = t.split(/\n\s*\n/).filter((p) => p.trim()).length;
  return { words, chars, all: t.length, paras, min: Math.max(1, Math.round(words / 200)) };
}

const root = document.querySelector('[data-pt]');
if (root) init(root);

function init(el) {
  const $ = (s) => el.querySelector(s);
  $('[data-pt-js]').removeAttribute('hidden');
  const ta = $('[data-pt-text]');
  const msg = $('[data-pt-msg]');
  const undo = $('[data-pt-undo]');
  const toastEl = $('[data-pt-toast]');
  let prev = null, tt;

  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.add('opacity-0', 'translate-y-4'), 1800);
  }
  function say(text) { msg.textContent = text; msg.classList.toggle('hidden', !text); }
  function showStats() {
    const s = stats(ta.value);
    $('[data-pt-stats]').innerHTML = ta.value.trim()
      ? `<span><b class="text-white">${n3(s.words)}</b> کلمه</span><span><b class="text-white">${n3(s.chars)}</b> حرف بدون فاصله</span><span><b class="text-white">${n3(s.all)}</b> کاراکتر با فاصله</span><span><b class="text-white">${n3(s.paras)}</b> پاراگراف</span><span>حدود <b class="text-white">${fa(s.min)}</b> دقیقه خواندن</span>`
      : '<span class="text-slate-400">بعد از چسباندن متن، تعداد کلمه‌ها و حرف‌ها اینجا نوشته می‌شود.</span>';
  }
  function replaceText(next) {
    prev = ta.value;
    ta.value = next;
    undo.hidden = false;
    showStats();
  }

  ta.addEventListener('input', () => { showStats(); say(''); undo.hidden = true; });
  $('[data-pt-fix]').addEventListener('click', () => {
    if (!ta.value.trim()) { say('اول متنت را در کادر بالا بچسبان.'); ta.focus(); return; }
    const on = new Set([...el.querySelectorAll('[data-pt-opt]:checked')].map((c) => c.dataset.ptOpt));
    let t = ta.value, total = 0;
    for (const k of ORDER) {
      if (!on.has(k)) continue;
      const [nt, n] = RULES[k](t);
      t = nt; total += n;
    }
    if (!total || t === ta.value) { say('متن مشکلی نداشت؛ چیزی عوض نشد.'); return; }
    replaceText(t);
    say(`${n3(total)} مورد درست شد. حالا می‌توانی متن را کپی کنی.`);
  });
  $('[data-pt-kbd]').addEventListener('click', () => {
    if (!ta.value.trim()) { say('اول متنی که با کیبورد اشتباه تایپ شده را در کادر بالا بچسبان.'); ta.focus(); return; }
    const [t, to] = swapKeyboard(ta.value);
    replaceText(t);
    say(to === 'fa' ? 'حروف به فارسی برگشت.' : 'حروف به انگلیسی برگشت.');
  });
  undo.addEventListener('click', () => {
    if (prev === null) return;
    ta.value = prev; prev = null; undo.hidden = true; showStats(); say('متن قبلی برگشت.');
  });
  $('[data-pt-copy]').addEventListener('click', async () => {
    if (!ta.value.trim()) { say('کادر خالی است.'); return; }
    try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand('copy'); }
    toast('متن کپی شد');
  });
  showStats();
}

export { RULES, ORDER, swapKeyboard, stats }; // tests
