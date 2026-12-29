/**
 * A window (<dialog>) leaves softly: `d.close()` adds `is-closing` (styles in tailwind/custom/motion.css), waits for the fade and
 * closes it then; the `close` event comes after that, so whoever listens may remove the element. Esc and <form method="dialog">
 * go the same way. esc: false for a window that handles `cancel` itself. No imports: the account and support scripts use it too.
 */
const OUT = 170;
export function gentle(d, { esc = true } = {}) {
	const shut = HTMLDialogElement.prototype.close;
	let timer = 0;
	d.close = (value) => {
		if (!d.open || timer) return;
		const end = () => {
			timer = 0;
			d.classList.remove('is-closing');
			value === undefined ? shut.call(d) : shut.call(d, value);
		};
		if (!d.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
		d.classList.add('is-closing');
		timer = setTimeout(end, OUT);
	};
	if (esc) d.addEventListener('cancel', (e) => {
		if (e.target !== d) return; // a file input inside sends one as well
		e.preventDefault();
		d.close();
	});
	d.addEventListener('submit', (e) => {
		if (e.defaultPrevented || e.target.method !== 'dialog') return;
		e.preventDefault();
		d.close(e.submitter ? e.submitter.value : undefined);
	});
	return d;
}
