/**
 * The language of «بیبو». A letter is one syllable: its body is the consonant (k p t m r b), the mark under it the vowel
 * (a i o e u). «n» came later: he only ever says it in one name. Shape and sound always go together and every phrase always means the same, so a curious player can learn it.
 */
const BODY = {
	k: ['#...#', '#..#.', '###..', '#..#.', '#...#'],
	p: ['#####', '#...#', '#...#', '.....', '..#..'],
	t: ['..#..', '..#..', '#####', '#...#', '#...#'],
	m: ['#.#.#', '#.#.#', '#.#.#', '#####', '.....'],
	b: ['####.', '#..#.', '#####', '#...#', '#####'],
	n: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
	r: ['####.', '...#.', '.####', '.#...', '.####'],
};
const MARK = { a: '#...#', i: '..#..', o: '.###.', e: '##...', u: '...##' };

/** letter('ka') = a syllable · letter('k') only its body */
export const letter = (s) => {
	const rows = [...BODY[s[0]], '.....', MARK[s[1]] || '.....'];
	let d = '';
	rows.forEach((r, y) => [...r].forEach((c, x) => c === '#' && (d += `M${x} ${y}h1v1h-1z`)));
	return `<svg viewBox="0 0 5 7" width="15" height="21" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
};

export const SOUNDS = [Object.keys(BODY), Object.keys(MARK)];
/** The mark of a vowel alone. */
export const mark = (v) => `<svg viewBox="0 0 5 1" width="30" height="6" shape-rendering="crispEdges"><path d="${[...MARK[v]].map((c, x) => (c === '#' ? `M${x} 0h1v1h-1z` : '')).join('')}"/></svg>`;

/** reaction → phrases [mood, syllables]. What they mean stays his secret (the notes are for us). */
export const PHRASE = {
	tune: [['glad', 'bi bo bi bo ra'], ['glad', 'ti ra bi bo']], // that's my song!
	sing: [['glad', 'ra ra ri ra ra'], ['glad', 'ti ra ri ra']], // la la la
	please: [['sad', 'pi ri bo'], ['sad', 'pi ri mi bo']], // please, please
	mute: [['angry', 'ko mu te'], ['angry', 'ra ku bo']], // hey, I was dancing
	chain: [['angry', 'bi bo ka ta ka ta'], ['sly', 'ka ta bi bo']], // I know how to use it
	sword: [['angry', 'pa ra ti bo'], ['sly', 'ti ra ko bi']], // one more step…
	gun: [['angry', 'mo pe ku bi bo'], ['sly', 'ku pe mo ti']], // hands up
	box: [['calm', 'ki mu bo'], ['ask', 'bo ki']], // I am a box
	cry: [['sad', 'pu mo re bi bo'], ['sad', 'mo te mo']], // you made me cry
	boxer: [['angry', 'pa ka pa ka'], ['sly', 'ta pa bi bo']], // ding ding, round one
	karate: [['angry', 'ki ra ka ta'], ['calm', 'to ra ka']], // respect first, then the board
	crane: [['calm', 'mu ra mi'], ['angry', 'ki ra ra']], // do not breathe
	ninja: [['sly', 'pe ki ru'], ['ask', 'ki mu ra']], // you never saw me
	sumo: [['angry', 'bo ko mo'], ['angry', 'mo ku bo']], // this ring is mine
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
	nino: [['sad', 'ni no'], ['ask', 'ni no']], // the sound of her steps
	back: [['ask', 'mi ta bi bo'], ['calm', 'mi ta ro']], // friends?
	// the teacher (secret/maestro)
	bravo: [['glad', 'bi bo ma ra'], ['glad', 'ma ri ma']], // beautiful!
	moved: [['sad', 'ma ri ma'], ['calm', 'ma ri ma ro']], // so beautiful it hurts
	thanks: [['calm', 'to ra mi'], ['glad', 'to ra ma']], // thank you, thank you
	wrong: [['ask', 'ma ko ti'], ['ask', 'ko ti']], // what was that?
	loud: [['angry', 'ka ra ku'], ['sad', 'ra ku mo']], // my ears!
	fed: [['angry', 'ko ra ku'], ['angry', 'ku ma ko ra']], // enough!
	forgot: [['ask', 'pe mu ti'], ['ask', 'ti pe mu']], // how did it go…
	found: [['glad', 'to pi bo'], ['sly', 'bi bo to pi']], // there they are
	// the dancer (secret/dance)
	dance: [['glad', 'ra bi ra bo'], ['glad', 'ti ra bi ra']], // let's dance!
	sorry: [['sad', 'pu mi ro'], ['ask', 'mi ro pu']], // sorry, sorry!
	phew: [['calm', 'mo pu ra'], ['sad', 'mo pu']], // that was close
	like: [['glad', 'bi bo ti ki'], ['sly', 'ti ki bi bo']], // see? just like you
	// with «گوبی» (lib/gapo-gobi.js); «ko bi» is how he says his name
	gobi: [['glad', 'ko bi ko bi'], ['glad', 'ko bi ti ra']], // Gobi! coming, coming
	keep: [['glad', 'bi bo mi ta ru'], ['calm', 'bi bo ta ro ru']], // the music is yours now, I'm off
	start: [['glad', 'ti ra mi ta ru'], ['calm', 'ti ra ta ro ru']], // play some music if you like, I'm off
	fun: [['glad', 'ko bi ra ra bo'], ['glad', 'ra ra ko bi']], // that was fun
	whyoff: [['ask', 'ma ko bi bo'], ['sad', 'bi bo ma ko']], // why did you switch it off? on again, please
	// the hour of the day (lib/gapo-hours.js)
	am1: [['glad', 'to ra bi'], ['ask', 'to ra bi ma']], // good morning! or is it still last night
	am2: [['ask', 'ka pe ma ko']], // where is my coffee? ah, in my hand
	am3: [['calm', 'mu ra pe mu']], // up early, no idea why
	am4: [['glad', 'mo ma mo ma bo']], // had breakfast? I had it twice
	noon1: [['sad', 'pu ka ra mo']], // I am cooking, soon I am stewed apple
	noon2: [['calm', 'mi ta ku ra']], // come into my shade
	noon3: [['ask', 'mo ma ti ma']], // what is for lunch? I take all of it
	noon4: [['ask', 'mo ma pe mu']], // did I have lunch? I forgot, once more then
	pm1: [['glad', 'ta ki bi bo']], // tea and a game
	pm2: [['sly', 'ti ka ti ka bo']], // one game, and then one more
	pm3: [['ask', 'pe mu ti ka']], // there was something to do… never mind, play
	pm4: [['ask', 'ta ki ma ko']], // I made tea; where did I put it
	eve1: [['glad', 'to ra mu']], // good night! no, too early
	eve2: [['calm', 'bi bo pe mu']], // today was lovely; what was it
	eve3: [['glad', 'ti ti ri ra']], // the lights are on, how pretty
	eve4: [['ask', 'mo ma mi ta']], // had dinner? keep some for me
	late1: [['calm', 'mu mu ti ka']], // one more game, then bed
	late2: [['calm', 'mu be mu be ma']], // I counted sheep: three, or four
	late3: [['calm', 'pe pe mu']], // hush, everybody sleeps
	late4: [['ask', 'ma ko mu mu']], // why are you awake
};
