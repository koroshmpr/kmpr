/**
 * Hidden input shared by the word modes: phone keyboards, Persian IMEs and a hardware keyboard on the wrong layout all work.
 * onText(value) gets the normalized text; the mode answers with the text to keep.
 */
import { listeners } from '../../lib/util.js';
import { KEY, norm } from './classic.js';

export function createTyper(root, api, { lang, onText, onKey }) {
	const L = listeners();
	const el = document.createElement('input');
	Object.assign(el, { type: 'text', className: 'tw-input', autocomplete: 'off', spellcheck: false });
	for (const [a, b] of [['autocorrect', 'off'], ['autocapitalize', 'off'], ['enterkeyhint', 'done'], ['aria-label', 'محل تایپ']]) el.setAttribute(a, b);
	const wake = document.createElement('p');
	wake.className = 'tw-wake';
	wake.textContent = api.touch ? 'اینجا بزن تا کیبورد باز شود' : 'کلیک کن و تایپ را ادامه بده';
	root.append(el, wake);
	let on = false, layout = '', later = 0;
	const isOn = () => on && api.running;

	const read = () => {
		if (!isOn()) return;
		const v = norm(el.value).replace(/^ +/, '');
		const keep = onText(v);
		if (el.value !== keep) el.value = keep;
	};
	L.on(el, 'input', read);
	L.on(el, 'keydown', (e) => {
		if (e.key === 'Enter' || /^(Arrow|Home|End|Page)/.test(e.key)) return e.preventDefault();
		if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || !isOn()) return;
		if (/[\u0621-\u06cc]/.test(e.key)) layout = 'fa';
		else if (/[a-z]/i.test(e.key)) layout = 'js';
		const want = lang(), k = KEY[e.code];
		if (!k || !layout || layout === want) return;
		const ch = k[want][e.shiftKey ? 1 : 0] || k[want][0];
		if (!ch || ch === ' ') return;
		e.preventDefault();
		el.value += ch;
		read();
	});
	const toEnd = () => { const n = el.value.length; if (el.selectionStart !== n) el.setSelectionRange(n, n); };
	['click', 'focus', 'select', 'keyup'].forEach((t) => L.on(el, t, toEnd));
	['paste', 'drop', 'contextmenu'].forEach((t) => L.on(el, t, (e) => e.preventDefault()));
	L.on(el, 'focus', () => root.classList.add('is-focus'));
	L.on(el, 'blur', () => root.classList.remove('is-focus'));
	const focus = () => {
		el.disabled = false;
		el.focus({ preventScroll: true }); // inside the tap, or iOS keeps the keyboard closed
		clearTimeout(later);
		later = setTimeout(() => isOn() && document.activeElement !== el && el.focus({ preventScroll: true }), 80);
	};
	L.on(root, 'pointerdown', (e) => {
		if (!isOn() || e.target.closest('button')) return;
		if (e.target !== el) e.preventDefault();
		onKey && onKey(e);
		focus();
	});
	L.on(window, 'keydown', (e) => {
		if (!isOn() || e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea, select, dialog')) return;
		e.stopPropagation();
		el.focus({ preventScroll: true });
	}, true);

	return {
		el, focus,
		set(v) { el.value = v; },
		start() { on = true; el.value = ''; el.lang = lang() === 'fa' ? 'fa' : 'en'; el.dir = lang() === 'fa' ? 'rtl' : 'ltr'; focus(); },
		stop() { on = false; clearTimeout(later); el.disabled = true; },
		destroy() { on = false; clearTimeout(later); L.off(); el.remove(); wake.remove(); },
	};
}
