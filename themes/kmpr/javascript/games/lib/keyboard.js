/**
 * The keyboard of a phone covers the page without making it shorter (iOS, and Chrome since 108). `--kb` on <html> = how much of
 * the page's lower end it covers now: a sheet or a list that ends there takes it off its height (profile.css).
 */
let on = false;
export function watchKeyboard() {
	const v = window.visualViewport;
	if (on || !v) return;
	on = true;
	let last = 0;
	const put = () => {
		const under = v.scale > 1.05 ? 0 : Math.round(window.innerHeight - v.height - v.offsetTop); // pinched: not a keyboard
		const kb = under > 80 ? under : 0; // less: the address bar
		if (kb === last) return;
		last = kb;
		document.documentElement.style.setProperty('--kb', `${kb}px`);
	};
	v.addEventListener('resize', put);
	v.addEventListener('scroll', put);
	put();
}
