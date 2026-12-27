/**
 * Achievement icons — Karcade draws them as inline SVG (no emoji / icon fonts).
 * The catalog keeps its short emoji as the *key*; achIcon() maps it to one of the
 * stroke glyphs below (24×24, currentColor). Unknown keys fall back to the star.
 */
const P = {
	star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
	trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4v3h-4z"/>',
	crown: '<path d="m4 8 4 4 4-6 4 6 4-4-2 10H6zM6 21h12"/>',
	medal: '<path d="M8 3h3l1 4M16 3h-3l-1 4"/><circle cx="12" cy="14" r="6"/><path d="m12 11 1 2h2l-1.6 1.3.6 2.2-2-1.3-2 1.3.6-2.2L9 13h2z"/>',
	bolt: '<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>',
	target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
	rocket: '<path d="M12 3c3 2 5 5.5 5 9.5L15 16H9l-2-3.5C7 8.5 9 5 12 3z"/><circle cx="12" cy="10" r="1.8"/><path d="M9 16l-2.5 3.5M15 16l2.5 3.5M12 17v4"/>',
	globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
	signal: '<path d="M5 19v-3M10 19v-7M15 19V9M20 19V5"/>',
	brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
	hash: '<path d="M5 9h15M4 15h15M10 3 8 21M16 3l-2 18"/>',
	shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
	flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.6 3.9-8.3.5 2 1.6 3.2 2.6 3.7 0-3 1.3-5.5 3.2-7.2.3 3.4 3.3 5.6 3.3 10.3 0 4.6-2.7 7.7-6.5 7.7z"/><path d="M12 21c-1.6 0-2.8-1.1-2.8-2.8 0-1.8 1.6-2.7 2.8-4.4 1.2 1.7 2.8 2.6 2.8 4.4 0 1.7-1.2 2.8-2.8 2.8z"/>',
	coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M11 3v3M14 3v3"/>',
	blocks: '<rect x="3" y="13" width="8" height="7" rx="1"/><rect x="13" y="13" width="8" height="7" rx="1"/><rect x="8" y="4" width="8" height="7" rx="1"/>',
	puzzle: '<path d="M10 4a2 2 0 0 1 4 0v2h4v4h-2a2 2 0 0 0 0 4h2v4h-4v-2a2 2 0 0 0-4 0v2H6v-4h2a2 2 0 0 0 0-4H6V6h4z"/>',
	check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
	sparkle: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7zM19 15c.3 1.8 1.2 2.7 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.3 2.7-1.2 3-3z"/>',
	gem: '<path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l3 16M15 4l-3 16"/>',
	coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><path d="M12 9.5v5"/>',
	clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4M12 2v3"/>',
	users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5.5 5"/>',
	eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
	hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4.5a1.5 1.5 0 0 1 3 0V11M14 10V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-2.5 0-4-1-5.4-3L3 14.5a1.6 1.6 0 0 1 2.6-1.8L8 15"/>',
	run: '<circle cx="15" cy="4.5" r="2"/><path d="M5 20.5 8.5 16l3 1.5 1-4.5M6.5 10.5 9.5 8h4.5l1 3.5 3.5 1.5M12.5 13l3 2.5V21"/>',
	cards: '<rect x="3" y="6" width="10" height="15" rx="1"/><path d="M9 6V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-7M8 10.500l2 3-2 3-2-3z"/>',
	dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
	ticket: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3zM14 6v12"/>',
	music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
	bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M9 7a3 3 0 0 1 6 0M12 11v9M3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2"/>',
	ghost: '<path d="M5 20V11a7 7 0 0 1 14 0v9l-2.3-1.6L14.3 20 12 18.4 9.7 20l-2.4-1.6z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/>',
	fish: '<path d="M3 12c3-4 7-5.5 11-5 3 .4 5 2.5 7 5-2 2.5-4 4.6-7 5-4 .5-8-1-11-5zM3 12l-1-3M3 12l-1 3"/><circle cx="16" cy="11" r="1"/>',
	flag: '<path d="M5 21V4M5 4h13l-2.5 4L18 12H5"/>',
	ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10zM12 3v4M21 10.5l-5-.5M17.5 19.5l-3-5M6.5 19.5l3-5M3 10.5l5-.5"/>',
	brush: '<path d="M16 3.5 20.5 8 8 20.5H3.5V16zM13.5 6l4.5 4.5"/>',
	film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
	chess: '<circle cx="12" cy="5.5" r="2.5"/><path d="M10 8.5h4l-.6 4h-2.8zM9.5 12.5h5L16 18H8zM5.5 21h13v-3h-13z"/>',
	xo: '<path d="m4 4 6 6M10 4l-6 6"/><circle cx="17" cy="17" r="3.5"/>',
	car: '<path d="M5.5 16H3v-4l2.5-1L8 7h7.5l3 4 2.5 1v4h-2.5M9.5 16h5M8 11h10"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>',
	route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"/>',
	keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
	monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
	file: '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>',
	refresh: '<path d="M20 11a8 8 0 0 0-14.8-4M4 4v4h4M4 13a8 8 0 0 0 14.8 4M20 20v-4h-4"/>',
	link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
	home: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
	leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15zM5 19l8-8"/>',
	moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
	sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
	wave: '<path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
	food: '<path d="M4 11h16a8 8 0 0 1-16 0zM8 4c0 2 1.5 2 1.5 4M12 3c0 2 1.5 2 1.5 4M16 4c0 2 1.5 2 1.5 4M9 21h6"/>',
	broom: '<path d="M20 4 13.5 10.5M10 9.5l4.5 4.5M10 9.5c-3 0-5.5 2-6.5 5.5l5.5 5.5c3.5-1 5.5-3.5 5.5-6.5M7 17.5l3-3"/>',
	party: '<path d="M4 20 8 8l8 8zM12 3v2M17 5l-1.5 1.5M20 10h-2M15 9l3-3"/>',
	lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
};

const MAP = {
	trophy: '🏆',
	crown: '👑♚♛',
	medal: '🏅',
	star: '⭐🌠',
	bolt: '⚡💥',
	target: '🎯',
	rocket: '🚀🛸🪐',
	globe: '🌐🗺️🧭🇮🇷',
	signal: '📶📡',
	brain: '🧠🧬🧪',
	hash: '🔢🧮➕➗0️⃣1️⃣🔤',
	shield: '🛡️🧤',
	flame: '🔥',
	coffee: '☕',
	blocks: '🧱🏗️📦🟧🟦',
	puzzle: '🧩',
	check: '✅🟢💯',
	sparkle: '✨',
	gem: '💎',
	coin: '🪙',
	clock: '⏱️',
	users: '👥👨‍👩‍👧🧍',
	eye: '👀🤫',
	hand: '🖐️✌️✊✋',
	run: '🏃🧘',
	dice: '🎲🎴',
	cards: '🃏',
	ticket: '🎟️🎫',
	music: '🎼🎹🎶🎵🎧',
	bug: '🐞🐛🐍🐉',
	ghost: '👾',
	fish: '🐟🎣',
	flag: '🏁🪁',
	ball: '⚽🏀🏒',
	brush: '🖌️🎨✏️',
	film: '🎬',
	chess: '♟♞♜',
	xo: '⭕❌',
	car: '🚕🚌🚇',
	route: '🛣️🛤️🗼',
	keyboard: '⌨️',
	monitor: '🖥️💾🤖',
	file: '📄',
	refresh: '🔄',
	link: '🔗⛓️🧵',
	home: '🏠',
	leaf: '🌱🍏',
	moon: '🌙',
	sun: '🌅🌈',
	wave: '🌊',
	food: '🍝🧑‍🍳🧺',
	broom: '🧹',
	party: '🎉',
};

const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;
const strip = (s) => String(s || '').replace(/️/g, '');
const LOOKUP = {};
for (const [name, list] of Object.entries(MAP)) {
	const parts = seg ? [...seg.segment(list)].map((x) => x.segment) : Array.from(list);
	parts.forEach((e) => (LOOKUP[strip(e)] = name));
}

/** Inline SVG for a glyph name or a catalog emoji key. */
export function achIcon(key, size = 20) {
	const name = P[key] ? key : LOOKUP[strip(key)] || 'star';
	return `<svg class="ach-ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name]}</svg>`;
}

export const ACH_LOCK = achIcon('lock');
export const ACH_KEYS = LOOKUP;
