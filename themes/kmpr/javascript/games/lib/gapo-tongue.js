/**
 * The language of «بیبو». A letter is one syllable: its body is the consonant (k p t m r b), the mark under it the vowel
 * (a i o e u). Shape and sound always go together and every phrase always means the same, so a curious player can learn it.
 */
const BODY = {
	k: ['#...#', '#..#.', '###..', '#..#.', '#...#'],
	p: ['#####', '#...#', '#...#', '.....', '..#..'],
	t: ['..#..', '..#..', '#####', '#...#', '#...#'],
	m: ['#.#.#', '#.#.#', '#.#.#', '#####', '.....'],
	b: ['####.', '#..#.', '#####', '#...#', '#####'],
	r: ['####.', '...#.', '.####', '.#...', '.####'],
};
const MARK = { a: '#...#', i: '..#..', o: '.###.', e: '##...', u: '...##' };

export const letter = (s) => {
	const rows = [...BODY[s[0]], '.....', MARK[s[1]]];
	let d = '';
	rows.forEach((r, y) => [...r].forEach((c, x) => c === '#' && (d += `M${x} ${y}h1v1h-1z`)));
	return `<svg viewBox="0 0 5 7" width="15" height="21" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
};

/** reaction → phrases [mood, syllables]. What they mean stays his secret (the notes are for us). */
export const PHRASE = {
	tune: [['glad', 'bi bo bi bo ra'], ['glad', 'ti ra bi bo']], // that's my song!
	mute: [['angry', 'ko mu te'], ['angry', 'ra ku bo']], // hey, I was dancing
	chain: [['angry', 'bi bo ka ta ka ta'], ['sly', 'ka ta bi bo']], // I know how to use it
	sword: [['angry', 'pa ra ti bo'], ['sly', 'ti ra ko bi']], // one more step…
	gun: [['angry', 'mo pe ku bi bo'], ['sly', 'ku pe mo ti']], // hands up
	box: [['calm', 'ki mu bo'], ['ask', 'bo ki']], // I am a box
	cry: [['sad', 'pu mo re bi bo'], ['sad', 'mo te mo']], // you made me cry
	punch: [['angry', 'ka pa ka pa'], ['sly', 'pa ta bi bo']], // come on then
	charge: [['angry', 'ra ra ti'], ['sly', 'ku ra ti ra']], // out of my way
	ghost: [['calm', 'mu mu'], ['ask', 'pe mu ru']], // you cannot see me
	bow: [['sly', 'ma mi to ra'], ['calm', 'to ra mi']], // your majesty (he does not mean it)
	mega: [['angry', 'ko ra ku ma te ko ra'], ['angry', 'ra ku bi bo ku ma']], // everybody, look who is poking me
	mime: [['ask', 'pa pa ma'], ['ask', 'ta pa ko']], // there is a wall here!
	huh: [['ask', 'te ma'], ['ask', 'ma ko']], // what are you looking at
	yum: [['glad', 'mo ma'], ['glad', 'ma mi mo']], // tasty
	oops: [['angry', 'ko te bo'], ['sad', 'pu bo']], // that was your fault
	rob: [['sly', 'ma bo ti'], ['glad', 'bi bo ma']], // mine now
	bored: [['ask', 'te ma ko'], ['calm', 'bo re mu']], // well? write
	ate: [['glad', 'mo ma mi bi bo'], ['sly', 'mu ma ti']], // tasted good
	dodge: [['glad', 'ti ka to'], ['glad', 'pi ri ti ka']], // missed me
	turn: [['ask', 'ma ko pe'], ['calm', 'ru ma ko']], // I'm off
	glare: [['angry', 'ko ra ku ma'], ['angry', 'ra ku ma te ko']], // don't touch me
	bite: [['sly', 'mo ma mi'], ['sly', 'mu ma ti pa']], // you look tasty
	faint: [['sad', 'pu mo re'], ['sad', 'te pu mo']], // I lost
	hide: [['ask', 'ki mu'], ['calm', 'pe ki mu to']], // nobody here
	bribe: [['sly', 'ta ro ka pi'], ['glad', 'ta ro mi']], // take the token
	spin: [['glad', 'ri ru ri ru pa'], ['sad', 'ru ri mo']], // dizzy
	sulk: [['angry', 'ku ma ko ra tu ku'], ['angry', 'ra ra ku ma']], // enough!
	back: [['ask', 'mi ta bi bo'], ['calm', 'mi ta ro']], // friends?
};
