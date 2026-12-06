/** Small helpers shared by the shop components. */
const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isRtl = (el) => getComputedStyle(el).direction === 'rtl';
/** Latin → Persian digits (display). */
export const fa = (v) => String(v).replace(/\d/g, (d) => FA[d]);
/** Persian/Arabic → Latin digits (input). */
export const latin = (s) => String(s || '').replace(/[۰-۹]/g, (d) => FA.indexOf(d)).replace(/[٠-٩]/g, (d) => AR.indexOf(d));

/* Body scroll lock shared by the lightbox and the request dialog (ref-counted) */
let locks = 0;
export const lockScroll = (on) => {
	locks = Math.max(0, locks + (on ? 1 : -1));
	document.documentElement.style.overflow = locks ? 'hidden' : '';
};

export async function copyText(text) {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch (e) {
		const ta = Object.assign(document.createElement('textarea'), { value: text });
		ta.setAttribute('readonly', '');
		ta.style.cssText = 'position:fixed;opacity:0;top:0';
		document.body.appendChild(ta);
		ta.select();
		let ok = false;
		try { ok = document.execCommand('copy'); } catch (err) { /* noop */ }
		ta.remove();
		return ok;
	}
}
