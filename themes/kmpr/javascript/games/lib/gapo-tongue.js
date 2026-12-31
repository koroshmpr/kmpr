/**
 * The language of «بیبو». A letter is one syllable: its body is the consonant (k p t m r b s l h), the mark under it the vowel
 * (a i o e u). «n» came later: he only ever says it in one name. Shape and sound always go together (the voice: speak() in foley.js).
 * Words are written together, a space stands between two words. Every word has one meaning (gapo-dictionary.js) and four rules hold:
 *   1. who – what he does – to what: «tu kisu bibo» = you touch me.   2. «pe» in front says no: «pe hosi» = not see.
 *   3. «ma» at the end asks: «loli ma» = friend?   4. said twice = more of it: «mita mita» = come on, come on.
 * A new phrase uses these words, or adds its word to the dictionary; the test «bibo-tongue» checks it.
 */
const BODY = {
	k: ['#...#', '#..#.', '###..', '#..#.', '#...#'],
	p: ['#####', '#...#', '#...#', '.....', '..#..'],
	t: ['..#..', '..#..', '#####', '#...#', '#...#'],
	m: ['#.#.#', '#.#.#', '#.#.#', '#####', '.....'],
	b: ['####.', '#..#.', '#####', '#...#', '#####'],
	r: ['####.', '...#.', '.####', '.#...', '.####'],
	s: ['#####', '.....', '.###.', '.....', '#####'],
	l: ['#....', '#....', '#..#.', '#....', '#####'],
	h: ['.###.', '#...#', '#...#', '#...#', '.###.'],
	n: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
};
const MARK = { a: '#...#', i: '..#..', o: '.###.', e: '##...', u: '...##' };

/** 'bibo tika' → ['bi', 'bo', ' ti', 'ka']: the space stays with the first syllable of the next word, for the ear and for the eye. */
export const syllables = (words) => words.match(/ ?[a-z]{2}/g) || [];
/** letter('ka') = a syllable · letter('k') only its body · letter(' ka') stands a little apart, a new word */
export const letter = (q) => {
	const s = q.trim(), rows = [...BODY[s[0]], '.....', MARK[s[1]] || '.....'];
	let d = '';
	rows.forEach((r, y) => [...r].forEach((c, x) => c === '#' && (d += `M${x} ${y}h1v1h-1z`)));
	return `<svg viewBox="0 0 5 7" width="15" height="21" shape-rendering="crispEdges"${s === q ? '' : ' style="margin-left:.5em"'}><path d="${d}"/></svg>`;
};

export const SOUNDS = [Object.keys(BODY), Object.keys(MARK)];
/** The mark of a vowel alone. */
export const mark = (v) => `<svg viewBox="0 0 5 1" width="30" height="6" shape-rendering="crispEdges"><path d="${[...MARK[v]].map((c, x) => (c === '#' ? `M${x} 0h1v1h-1z` : '')).join('')}"/></svg>`;

/** reaction → phrases [mood, words]. What they mean for the visitor: MEAN in gapo-words.js. */
export const PHRASE = {
	tune: [['glad', 'lo rali bibo'], ['glad', 'rali bibo lila']], // this song is mine!
	sing: [['glad', 'la la lila la'], ['glad', 'lila la la rali']], // la la la
	please: [['sad', 'sapi sapi'], ['sad', 'sapi tu miro']], // please, please
	mute: [['angry', 'bibo bira'], ['angry', 'raku bibo bira']], // hey, I was dancing
	chain: [['angry', 'bibo kori paka'], ['sly', 'kori kori paka']], // I know how to use it
	sword: [['angry', 'mita ti tu hosi'], ['sly', 'ti ti mita']], // one more step…
	gun: [['angry', 'pati lepi'], ['sly', 'pati pati lepi']], // hands up
	box: [['calm', 'bibo kimu'], ['ask', 'kimu bibo']], // I am a box
	cry: [['sad', 'tu pumo bibo'], ['sad', 'pumo pumo']], // you made me cry
	boxer: [['angry', 'tili tili paka ti'], ['sly', 'tili paka']], // ding ding, round one
	karate: [['angry', 'tora so kata'], ['calm', 'tora tora kata']], // respect first, then the board
	crane: [['calm', 'pe hebi'], ['angry', 'susu pe hebi']], // do not breathe
	ninja: [['sly', 'tu pe hosi bibo'], ['ask', 'hosi ma pe']], // you never saw me
	sumo: [['angry', 'lo bolo bibo'], ['angry', 'bolo bibo']], // this ring is mine
	punch: [['angry', 'mita mita'], ['sly', 'mita paka']], // come on then
	charge: [['angry', 'ruma ruma tu'], ['sly', 'tu ruma']], // out of my way
	ghost: [['calm', 'susu pe hosi'], ['ask', 'tu hosi ma']], // you cannot see me
	bow: [['sly', 'tora sapi mako'], ['calm', 'tora tora sapi']], // your majesty (he does not mean it)
	mega: [['angry', 'himi pola hosi kisu'], ['angry', 'himi himi hosi']], // everybody, look who is poking me
	mime: [['ask', 'lo tabu'], ['ask', 'tabu tabu lo']], // there is a wall here!
	huh: [['ask', 'tu hosi mako'], ['ask', 'mako mako']], // what are you looking at
	yum: [['glad', 'moma lila'], ['glad', 'lila lila moma']], // tasty
	oops: [['angry', 'tu tepu'], ['sad', 'tepu tu raku']], // that was your fault
	rob: [['sly', 'so lo bibo'], ['glad', 'bame bibo hoho']], // mine now
	bored: [['ask', 'so ma tebo'], ['calm', 'tebo tebo']], // well? write
	ate: [['glad', 'moma hapo'], ['sly', 'hapo lila moma']], // tasted good
	dodge: [['glad', 'lipo lipo'], ['glad', 'pe paka hoho']], // missed me
	turn: [['ask', 'bibo ruma'], ['calm', 'ruma bibo']], // I am off
	glare: [['angry', 'pe kisu bibo'], ['angry', 'pe pe kisu']], // don't touch me
	bite: [['sly', 'tu moma lila'], ['sly', 'tu lila moma']], // you look tasty
	faint: [['sad', 'bibo tepu'], ['sad', 'pumo bibo tepu']], // I lost
	hide: [['ask', 'pe himi lo'], ['calm', 'lo pe himi']], // nobody here
	bribe: [['sly', 'bame pika so ruma'], ['glad', 'bame pika']], // take the coin
	spin: [['glad', 'riru riru'], ['sad', 'riru riru bibo']], // dizzy
	sulk: [['angry', 'raku raku'], ['angry', 'raku pe hila']], // enough!
	nino: [['sad', 'nino'], ['ask', 'nino']], // the sound of her steps; not in the dictionary, on purpose
	back: [['ask', 'loli ma'], ['calm', 'tu bibo loli']], // friends?
	// the teacher (secret/maestro)
	bravo: [['glad', 'lila lila tu'], ['glad', 'hoho lila']], // beautiful!
	moved: [['sad', 'lila bibo pumo'], ['calm', 'lila lila pumo']], // so beautiful it hurts
	thanks: [['calm', 'tora tora'], ['glad', 'tora tu']], // thank you, thank you
	wrong: [['ask', 'lo mako'], ['ask', 'mako lo mako']], // what was that?
	loud: [['angry', 'hulo tepu'], ['sad', 'hulo hulo bibo']], // my ears!
	fed: [['angry', 'raku'], ['angry', 'so raku']], // enough!
	forgot: [['ask', 'mako pemu'], ['ask', 'pemu pemu']], // how did it go…
	found: [['glad', 'ha hosi lo'], ['sly', 'ha ha lo']], // there it is
	// the dancer (secret/dance)
	dance: [['glad', 'bitu bira'], ['glad', 'bira bira']], // let us dance!
	sorry: [['sad', 'miro miro'], ['ask', 'miro loli']], // sorry, sorry!
	phew: [['calm', 'hapo pe tepu'], ['sad', 'hapo hapo']], // that was close
	like: [['glad', 'hosi ma bibo tu'], ['sly', 'tu bibo hoho']], // see? just like you
	// with «گوبی» (lib/gapo-gobi.js); «kobi» is how he says his name
	gobi: [['glad', 'kobi kobi bibo mita'], ['glad', 'kobi mita mita']], // Gobi! coming, coming
	keep: [['glad', 'bame rali bibo tika'], ['calm', 'rali tu ruma tika']], // the music is yours now, I am off to play
	start: [['glad', 'sapi rali ma ruma tika'], ['calm', 'rali ma bibo tika']], // play some music if you like, I am off to play
	fun: [['glad', 'bitu tika lila'], ['glad', 'lila lila tika']], // that was fun
	whyoff: [['ask', 'mako pe rali hila'], ['sad', 'rali rali hila']], // why did you switch it off? on again, please
	// the hour of the day (lib/gapo-hours.js)
	am1: [['glad', 'sola lila mulu ma'], ['ask', 'sola ma mulu ma']], // good morning! or is it still last night
	am2: [['ask', 'mako kape ha pati']], // where is my coffee? ah, in my hand
	am3: [['calm', 'pe mumu pemu mako']], // up early, no idea why
	am4: [['glad', 'moma ma bibo titi']], // had breakfast? I had it twice
	noon1: [['sad', 'loka loka bibo moma']], // I am cooking, soon I am stewed apple
	noon2: [['calm', 'mita seri bibo']], // come into my shade
	noon3: [['ask', 'moma mako sapi pola']], // what is for lunch? I want all of it
	noon4: [['ask', 'pemu moma hila moma']], // did I have lunch? I forgot, once more then
	pm1: [['glad', 'hela so tika']], // tea and a game
	pm2: [['sly', 'ti tika so tika tika']], // one game, and then one more
	pm3: [['ask', 'mako pemu so tika']], // there was something to do… never mind, play
	pm4: [['ask', 'bibo hela hela mako']], // I made tea; where did I put it
	eve1: [['glad', 'mulu lila pe seti']], // good night! no, too early
	eve2: [['calm', 'lo sola lila pemu']], // today was lovely; what was it
	eve3: [['glad', 'lume lume lila']], // the lights are on, how pretty
	eve4: [['ask', 'mulu moma ma bame']], // had dinner? keep some for me
	late1: [['calm', 'ti tika so mumu']], // one more game, then bed
	late2: [['calm', 'bebe tititi pemu']], // I counted sheep: three, or four
	late3: [['calm', 'susu himi mumu']], // hush, everybody sleeps
	late4: [['ask', 'tu mako pe mumu']], // why are you awake
};
