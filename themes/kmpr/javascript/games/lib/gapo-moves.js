/**
 * The second half of what «بیبو» dances (lib/gapo-dance.js has the first): Persian steps, floor work and a few numbers with a thing in
 * his hands. Every move is four beats. k = the kit of dancer(): run, part, body, front, show, travel, aim, px, parts, way(), prop(rows, x, y).
 * All transforms are written for the foot point 50% 100%, so a turn about his middle is translate(0,-20px) rotate() translate(0,20px).
 */
import { BEAT } from './gapo-dance.js';

const HAT = ['...kkkkkk...', '..kkkkkkkk..', '..krrrrrrk..', 'kkkkkkkkkkkk'];
const CLOTH = ['ww.....', 'wrwr...', '.wwwww.', '..wrwrw', '...wwww', '....ww.'];
export const GUITAR = ['..............kk', '............kbbk', '..........kdddk.', '.kkkk...kdddk...', 'koooookdddk.....', 'koookkoddk......', 'kookwwkook......', 'koookkoook......', '.kooooook.......', '..kkkkkk........'];
const DECK = ['.kkkkk....kkkkk.', 'kksssskkkksssskk', 'ksskksskksskkssk', 'kksssskkkksssskk', 'kkkkkkkkkkkkkkkk', 'knnnntnnnntnnnnk', 'knnnnnnnnnnnnnnk', 'kkkkkkkkkkkkkkkk'];
/** Always the same list of functions, or the browser blends the matrices and he shrinks on the way. */
const turn = (a, y = 0, sx = 1, sy = 1) => `translateY(${-20 - y}px) rotate(${a}deg) translateY(20px) scale(${sx},${sy})`;

export const moves = (k) => {
	const { run, part, body, front, show, travel, aim, px, prop } = k, { armL, armR, footL, footR } = k.parts;
	const up = (y, x = 0) => [[x, y], [x, y]];
	return {
		/** «بندری»: shoulders that never stand still, feet that hardly leave the floor */
		async bandari() {
			front(true);
			part(armL, [[0, -0.6], [-0.4, -2.6], [0, -0.6]], 0.5, 8);
			part(armR, [[0, -0.6], [0.4, -2.6], [0, -0.6]], 0.5, 8, 0.5);
			part(footL, [[0, 0], [-0.7, -0.7], [0, 0]], 0.5, 8);
			part(footR, [[0, 0], [0.7, -0.7], [0, 0]], 0.5, 8, 0.5);
			body(['skewX(-4deg)', 'skewX(4deg) translateY(-2px)', 'skewX(-4deg)'], 0.5, 8);
			const [to, s] = aim(46, k.way());
			k.way(s);
			await travel(to, 4, true);
		},
		/** «باباکرم»: hat on, a kerchief in the hand, one shoulder at a time and plenty of attitude */
		async karam() {
			front();
			const hat = prop(HAT, -24, -30), cloth = prop(CLOTH, 24, -20);
			part(armR, up(-1.6), 4, 1);
			part(armL, [[0, 0], [0, -2.2], [0, 0], [0, 0], [0, 0]], 2, 2);
			run(cloth, [{ transform: 'rotate(-20deg)' }, { transform: 'rotate(40deg) translateY(-5px)' }, { transform: 'rotate(-20deg)' }], { duration: BEAT, iterations: 4 });
			run(hat, [0, 0, 0, -7, -7, 0].map((y, i) => ({ transform: `translateY(${y}px) rotate(${y ? 9 : 0}deg)`, offset: [0, 0.6, 0.72, 0.78, 0.9, 1][i] })), { duration: BEAT * 4 });
			await body(['none', 'rotate(-7deg) skewX(5deg)', 'rotate(-7deg) skewX(5deg) translateY(-3px)', 'none', 'rotate(7deg) skewX(-5deg)', 'rotate(7deg) skewX(-5deg) translateY(-3px)', 'none'], 4);
		},
		/** «قِر»: both hands over the head, the hips do the talking, one slow turn */
		async gher() {
			front(true);
			part(armL, [[1, -4.4], [0.2, -5], [1, -4.4]], 1, 4);
			part(armR, [[-1, -5], [-0.2, -4.4], [-1, -5]], 1, 4);
			if (!(await body(['none', 'translateX(-4px) skewX(9deg)', 'none', 'translateX(4px) skewX(-9deg)', 'none'], 1, 3))) return;
			part(armL, up(-4.6, 0.6), 1, 1);
			part(armR, up(-4.6, -0.6), 1, 1);
			await body(['scaleX(1)', 'scaleX(.1)', 'scaleX(-1)', 'scaleX(-.1)', 'scaleX(1)'], 1);
		},
		/** «قزاقی»: down on his heels, arms folded, legs flying */
		async cossack() {
			front();
			part(armL, up(0.6, 2.2), 4, 1);
			part(armR, up(0.6, -2.2), 4, 1);
			part(footL, [[-3.4, -0.8], [-3.4, -0.8], [0, 0], [0, 0], [-3.4, -0.8]], 1, 4);
			part(footR, [[0, 0], [0, 0], [3.4, -0.8], [3.4, -0.8], [0, 0]], 1, 4);
			await body(['scale(1.12,.74)', 'scale(1.04,.86) translateY(-6px)', 'scale(1.12,.74)'], 0.5, 8);
		},
		/** tips over onto his leaf and spins there, feet in the air */
		async headspin() {
			front(true);
			if (!(await body([turn(0), turn(0, 0, 1.1, 0.85), turn(100, 6), turn(180)], 1))) return;
			part(footL, [[0, 0], [-1.6, 0.8], [0, 0]], 0.5, 5);
			part(footR, [[0, 0], [1.6, 0.8], [0, 0]], 0.5, 5, 0.5);
			part(armL, up(-1, -0.6), 2.5, 1);
			part(armR, up(-1, 0.6), 2.5, 1);
			if (!(await body([1, 0.1, -1, -0.1, 1].map((v) => turn(180, 0, v)), 0.625, 4))) return;
			await body([turn(180), turn(280, 10), turn(360, 0, 1.18, 0.74), turn(360)], 0.5);
		},
		/** a caterpillar on its belly */
		async worm() {
			const [to, s] = aim(110, k.way());
			k.way(s);
			show('front');
			const lie = (a, y = 0, sx = 1, sy = 1) => `translateY(${y}px) scaleX(${s}) translateY(-20px) rotate(${a}deg) translateY(20px) scale(${sx},${sy})`;
			if (!(await body([lie(0), lie(92)], 0.5))) return;
			body([lie(92), lie(74, -7), lie(90, -9, 0.88, 1.1), lie(108, -6), lie(92)], 1, 3);
			if (!(await travel(to, 3))) return;
			await body([lie(92), lie(30, -12), lie(0, 0, 1.12, 0.84), lie(0)], 0.5);
		},
		/** one finger to the ceiling, one to the floor, and across */
		async disco() {
			front();
			part(armR, [[-2.4, 2.4], [1.8, -5], [1.8, -5], [-2.4, 2.4], [-2.4, 2.4]], 2, 2);
			part(armL, up(1, 0.6), 4, 1);
			part(footL, [[0, 0], [-0.8, 0], [0, 0]], 1, 4);
			await body(['none', 'rotate(9deg) translateY(-3px)', 'rotate(9deg)', 'rotate(-8deg) translateY(2px)', 'none'], 2, 2);
		},
		/** a solo on a guitar bigger than himself */
		async guitar() {
			front(true);
			const g = prop(GUITAR, -26, -14);
			part(armR, [[-2, 1], [-3, 2.6], [-2, 1]], 0.5, 8);
			part(armL, up(-0.6), 4, 1);
			run(g, [{ transform: 'rotate(-6deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(-6deg)' }], { duration: BEAT, iterations: 4 });
			if (!(await body(['none', 'rotate(-10deg) scaleY(.94)', 'rotate(8deg)', 'none'], 1, 3))) return;
			await body(['none', 'scale(1.12,.8)', 'translateY(-26px) rotate(-14deg)', 'translateY(-20px) rotate(-6deg)', 'scale(1.14,.8)', 'none'], 1);
		},
		/** at the decks: one hand scratches, the other asks for noise */
		async dj() {
			front(true);
			const deck = prop(DECK, -32, 4), up = 'translateY(-16px)'; // the machine stands on the board, he stands behind it on something: nothing of it hangs below the floor
			part(armL, [[-0.6, 1.4], [0.8, 1.4], [-0.6, 1.4]], 0.25, 8);
			part(armR, [[0, -4], [0, -2.4], [0, -4]], 1, 2);
			run(deck, [{ transform: 'none' }, { transform: 'translateY(1.5px)' }, { transform: 'none' }], { duration: BEAT, iterations: 4 });
			if (!(await body([up, `${up} scaleY(.94)`, up], 1, 2))) return;
			part(armR, [[0.6, 1.4], [-0.8, 1.4], [0.6, 1.4]], 0.25, 8);
			part(armL, [[0, -4], [0, -2.4], [0, -4]], 1, 2);
			await body([up, `${up} scaleY(.94)`, up], 1, 2);
		},
		/** a backflip, and he shows that he meant it */
		async flip() {
			front();
			if (!(await body(['none', 'scale(1.16,.76)', 'scale(1.16,.76)'], 0.9))) return;
			part(armL, up(-2), 1, 1);
			part(armR, up(-2), 1, 1);
			if (!(await body([turn(0, 0, 1.16, 0.76), turn(-90, 20), turn(-200, 26), turn(-310, 12), turn(-360, 0, 1.2, 0.72)], 1))) return;
			show('front');
			part(armL, up(-3.6, -0.8), 2, 1);
			part(armR, up(-3.6, 0.8), 2, 1);
			await body(['scale(1.2,.72)', 'scale(.94,1.08)', 'none', 'none', 'translateY(-4px)', 'none'], 2);
		},
	};
};
