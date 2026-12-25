/** Small messages at the bottom of the page: toast(html, [{ label, run, ghost }], ms) → element. */
import { esc } from './ui.js';

export function toast(html, actions = [], ms = 0) {
	let wrap = document.querySelector('.ka-toasts');
	if (!wrap) {
		wrap = document.createElement('div');
		wrap.className = 'ka-toasts';
		wrap.setAttribute('aria-live', 'polite');
		document.body.appendChild(wrap);
	}
	const t = document.createElement('div');
	t.className = 'ka-toast';
	t.innerHTML = `<p>${html}</p><div class="ka-toast__a">${actions.map((a, i) => `<button type="button" class="ka-btn ${a.ghost ? 'ka-btn--ghost' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>`;
	t.addEventListener('click', (e) => {
		const b = e.target.closest('[data-i]');
		if (!b) return;
		actions[Number(b.dataset.i)].run?.();
		t.remove();
	});
	wrap.appendChild(t);
	if (ms) setTimeout(() => t.remove(), ms);
	return t;
}
