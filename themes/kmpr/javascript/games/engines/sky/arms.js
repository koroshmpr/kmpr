/**
 * «گشنه‌سواران» — what the two shoot with. Kitchen and toys, nothing real in them (the long rifle shoots kebab skewers, the shotgun peas, the
 * Winchester corn, the ray gun fell off a flying saucer); each one is good at something else.
 * shots, reload (seconds) · back = a hit gives the shot back · dmg = hits it counts for · reach = extra radius of every shot ·
 * wide / many = how far round the point it also catches, and how many · auto = seconds between shots while the finger stays down ·
 * kick = how hard it jumps in the hands · speed = of what flies, units a second · load = the sound of a full magazine ·
 * at = the level that opens it (-1 = from the start). In the game for two all of them are open to both.
 */
export const ARMS = {
	sling: { name: 'تیرکمان و چنگال', hint: 'بزنی، چنگالت برمی‌گردد', shots: 6, reload: 1, back: true, dmg: 1, reach: 0, many: 2, kick: 0.35, speed: 2500, at: -1, sfx: 'twang' },
	bow: { name: 'کمان', hint: 'هر تیر دو ضربه است؛ برای غول‌ها و پوست‌کلفت‌ها', shots: 4, reload: 1.1, back: true, dmg: 2, reach: 6, many: 2, kick: 0.4, speed: 3200, at: 5, sfx: 'bow' },
	cork: { name: 'تفنگ چوب‌پنبه‌ای', hint: 'سه چوب‌پنبه با هم؛ دوروبرش را هم می‌زند', shots: 3, reload: 1.4, back: true, dmg: 1, reach: 2, wide: 46, many: 3, kick: 0.8, speed: 2800, at: 11, sfx: 'cork' },
	snipe: { name: 'اسنایپ سیخ‌کباب', hint: 'دوربین دارد؛ هر سیخ سه ضربه است و از چند تا رد می‌شود', shots: 3, reload: 1.5, back: true, dmg: 3, reach: 16, many: 3, kick: 1.6, speed: 7000, load: 'bolt', at: 17, sfx: 'snipe' },
	// each of them has his own: Billy a double-barrel that opens and throws its two shells out, Joe a Winchester that he spins round his hand
	west: { name: 'دولول و وینچستر', hint: 'بیلی پوکه می‌پراند، جو وینچستر را می‌چرخاند؛ هر تیر دو ضربه', shots: 4, reload: 1.2, back: true, dmg: 2, reach: 6, wide: 24, many: 2, kick: 1.25, speed: 4600, load: 'bolt', at: 23, sfx: ['double', 'winch'] },
	laser: { name: 'تفنگ لیزری', hint: 'از بشقاب‌پرنده افتاده! انگشتت را نگه دار و بکش روی شکارها', shots: 12, reload: 1.5, back: false, dmg: 1, reach: 2, many: 1, auto: 0.12, kick: 0.22, speed: 12000, at: 29, sfx: 'laser' },
};
/** What this one of the two holds when the arm is `id`. */
export const held = (id, who) => (id === 'west' ? (who ? 'winch' : 'double') : id);
export const bang = (id, who) => { const s = ARMS[id].sfx; return typeof s === 'string' ? s : s[who]; };
export const ARM_IDS = Object.keys(ARMS);
