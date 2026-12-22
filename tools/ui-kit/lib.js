/**
 * Shared vocabulary of the copyable components (themes/kmpr/ui-kit/*.html).
 * Write a component once in src/*.js with these helpers → build.js expands them to plain HTML with Tailwind classes,
 * so every button, field and card in the set is the same. Only shadcn/ui token names are used for colour
 * (plus emerald/amber for «done»/«warning»), no gradients, no glow, radius md for controls and xl for cards.
 */
const P = {
	check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
	search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
	down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m18 15-6-6-6 6"/>', left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', updown: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
	aleft: '<path d="M19 12H5M11 18l-6-6 6-6"/>', aup: '<path d="M12 19V5M6 11l6-6 6 6"/>', adown: '<path d="M12 5v14M18 13l-6 6-6-6"/>', ext: '<path d="M7 17 17 7M8 7h9v9"/>',
	bag: '<path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>', heart: '<path d="M12 20s-7.5-4.6-9-9.3C2 7.300 4.200 4.500 7.300 4.500c2 0 3.700 1.100 4.700 2.900 1-1.800 2.700-2.900 4.700-2.900 3.100 0 5.300 2.800 4.300 6.200C19.500 15.400 12 20 12 20Z"/>',
	user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-3.500 4-5 7.500-5s6.500 1.500 7.500 5"/>', users: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 19.500c.8-3.200 3.300-4.500 6.500-4.500s5.700 1.300 6.500 4.500M16 5a3.500 3.500 0 0 1 0 6.500M18 15c2 .6 3.100 2 3.500 4.500"/>',
	mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>', phone: '<path d="M5 4h4l1.500 5-2.300 1.500a12 12 0 0 0 5.300 5.300L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.600 1.500C10.500 20 4 13.500 3.500 5.600A1.500 1.500 0 0 1 5 4Z"/>',
	mobile: '<rect x="7" y="2.500" width="10" height="19" rx="2"/><path d="M11 18.500h2"/>', pin: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.500"/>',
	clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', cal: '<rect x="3.500" y="5" width="17" height="15.500" rx="2"/><path d="M3.500 10h17M8 3v4M16 3v4"/>',
	bell: '<path d="M6 10a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6ZM10 20h4"/>', home: '<path d="m4 11 8-7 8 7v8.500a1 1 0 0 1-1 1h-4.500V15h-5v5.500H5a1 1 0 0 1-1-1Z"/>',
	box: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9L12 3ZM4 7.500l8 4.500 8-4.500M12 12v9"/>', chart: '<path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6"/>', file: '<path d="M6 3h8l5 5v13H6ZM14 3v5h5M9 13h6M9 17h6"/>',
	dl: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>', ul: '<path d="M12 16V5M7 9l5-5 5 5M4 20h16"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
	eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.800"/>', lock: '<rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
	card: '<rect x="3" y="5.500" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>', truck: '<path d="M3 6h11v10H3ZM14 10h4l3 3v3h-7Z"/><circle cx="7.500" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
	shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>', alert: '<path d="M12 4 2.500 20h19L12 4ZM12 10v4M12 17h.01"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
	play: '<path d="M8 5.500v13l10.500-6.500L8 5.500Z"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
	send: '<path d="M20 4 3 11l7 3 3 7 7-17ZM10 14l4-4"/>', clip: '<path d="m19 11-7.500 7.500a4.500 4.500 0 0 1-6.400-6.400L13 4.300a3 3 0 0 1 4.200 4.200l-7.500 7.500a1.400 1.400 0 0 1-2-2L14.500 7"/>',
	out: '<path d="M14 4H5v16h9M10 12h10M17 9l3 3-3 3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13 7l4 4"/>', link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700L12 17"/>',
	trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', image: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.600"/><path d="m5 18 5-5 3 3 3-3 4 4"/>', tag: '<path d="M4 4h8l8 8-8 8-8-8V4ZM8 8h.01"/>',
	grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1"/>',
	wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11M16 13.500h.01"/>', refund: '<path d="M4 10h11a5 5 0 0 1 0 10H9M8 6l-4 4 4 4"/>', chat: '<path d="M4 5h16v11H10l-5 4v-4H4Z"/>', layers: '<path d="m12 4 9 5-9 5-9-5 9-5ZM3 14l9 5 9-5"/>',
	insta: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><circle cx="12" cy="12" r="3.600"/><path d="M16.500 7.500h.01"/>', in: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 11v5M8 8h.01M12 16v-5M12 13c0-2.500 4-2.500 4 0v3"/>', dash: '<path d="M12 4v5M12 15v5M4 12h5M15 12h5"/>',
	sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', zap: '<path d="M13 3 5 13.500h6L10 21l8-10.500h-6L13 3Z"/>',
};
Object.keys(P).forEach((k) => { P[k] = P[k].replace(/(\.\d)00(?=\D)/g, '$1').replace(/(\.\d)0(?=\D)/g, '$1'); });
/** icon: i('check'), i('check', 'size-5 text-muted-foreground') */
const i = (n, cls = 'size-4') => {
	if (!P[n]) throw new Error('icon ' + n);
	return `<svg class="${cls}${/shrink/.test(cls) ? '' : ' shrink-0'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
};
const star = (cls = 'size-4') => `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.500 2.900 6.200 6.600.8-4.900 4.600 1.300 6.700L12 17.500l-5.900 3.300 1.300-6.700L2.500 9.500l6.600-.8Z"/></svg>`.replace(/(\.\d)00/g, '$1');
const F = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';
const B = `inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 text-sm font-medium transition-colors ${F} disabled:pointer-events-none disabled:opacity-50 sm:h-10`;
const c = {
	F,
	b: `${B} bg-primary text-primary-foreground hover:bg-primary/90`,
	bo: `${B} border border-input bg-background hover:bg-accent hover:text-accent-foreground`,
	bs: `${B} bg-secondary text-secondary-foreground hover:bg-secondary/80`,
	bg: `${B} hover:bg-accent hover:text-accent-foreground`,
	bd: `${B} bg-destructive text-white hover:bg-destructive/90`,
	ic: `inline-grid size-11 shrink-0 place-items-center rounded-md transition-colors ${F} hover:bg-accent hover:text-accent-foreground sm:size-9`,
	inp: 'h-11 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:opacity-50 sm:h-10 md:text-sm',
	area: 'min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2.5 text-base leading-7 outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm',
	lab: 'text-sm font-medium',
	card: 'rounded-xl border bg-card text-card-foreground',
	m: 'text-sm text-muted-foreground',
	link: `rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground ${F}`,
	badge: 'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium',
	chk: 'size-4 shrink-0 rounded accent-primary',
};
/** native select with our own arrow */
const select = (id, opts, cls = '') => `<div class="relative">
<select id="${id}" class="${c.inp} appearance-none pe-9${cls}">
${opts.map((o) => `  <option>${o}</option>`).join('\n')}
</select>
${i('down', 'pointer-events-none absolute inset-y-0 end-3 my-auto size-4 text-muted-foreground')}
</div>`;
const av = (t, cls = 'size-9 text-sm') => `<span class="grid ${cls} shrink-0 place-items-center rounded-full bg-muted font-medium text-muted-foreground" aria-hidden="true">${t}</span>`;
const img = (n, alt, cls) => `<img src="%UI%/${n}.svg" alt="${alt}" width="800" height="600" loading="lazy" class="${cls}">`;
const head = (h, p, cls = '') => `<div class="max-w-2xl${cls}">
<h2 class="text-2xl font-bold md:text-3xl">${h}</h2>${p ? `\n<p class="mt-3 leading-7 text-muted-foreground">${p}</p>` : ''}
</div>`;
module.exports = { i, star, c, select, av, img, head };
