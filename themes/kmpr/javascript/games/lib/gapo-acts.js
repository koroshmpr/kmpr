/**
 * What «بیبو» does to somebody who touches him: reactions shared by the running board of the hub (lib/gapo.js) and his own
 * game (secret/bibo.js). acts(c): c.btn (moves, translate only), c.px (his body), c.arm (what he holds), c.tok (a token),
 * c.dance (lib/gapo-dance.js), c.x / c.dir (where he is, where he looks), c.room(d) (turns him when there is no room for d px
 * ahead), c.side() (1 or -1: where things come out), c.inside(x), c.look(), c.put(), c.face(name, joy),
 * c.play(el, frames, ms, easing), c.wait(ms), c.sound(name, options).
 */
import { letter } from './gapo-tongue.js';

/** Pixel art from rows of letters, 4px a pixel like himself. */
const INK = { r: '#ff4d5a', k: '#05070f', w: '#fff', s: '#9fb0cc', o: '#f5a524', b: '#7a4a24', d: '#4d2c14', t: '#38e0c8' };
const pix = (rows, cls = '') => `<svg class="${cls}" width="${rows[0].length * 4}" height="${rows.length * 4}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${rows.map((l, y) => [...l].map((c, x) => (INK[c] ? `<path fill="${INK[c]}" d="M${x} ${y}h1v1h-1z"/>` : '')).join('')).join('')}</svg>`;
const STICK = ['kkkkkkkk', 'kobbbbok', 'kddddddk', 'kkkkkkkk'];
const PALM = ['.kkkkk.', 'ktktktk', 'ktktktk', 'ktttttk', 'ktttttk', '.ktttk.', '..kkk..'];
export const ARMS = {
	point: () => pix(['.kkkk.', 'kttttk', 'kttttk', 'kttttk', '.kttk.', '.kttk.', '..kk..'], 'is-1'),
	glass: () => pix(PALM, 'is-l') + pix(PALM, 'is-r') + pix(['....w..w', '...w..w.', '..w..w..', '.w..w...', 'w..w....'], 'is-s'),
	chain: () => pix(STICK, 'is-1') + `<i>${pix(STICK)}</i>`,
	box: () => pix(['kkkkkkkkkkkkk', 'kbbbbooobbbbk', 'kbbbbooobbbbk', 'kdddddddddddk', 'kbbbbbbbbbbbk', 'kbbkkbbbkkbbk', 'kbbkkbbbkkbbk', 'kbbbbbbbbbbbk', 'kbbbbbbbbbbbk', 'kbbbbbbbbbbbk', 'kbbbbbbbbbbbk', 'kdddddddddddk', 'kkkkkkkkkkkkk'], 'is-1'),
	ball: () => pix(['.kkkkk.', 'kttttwk', 'kttttwk', 'kttttwk', 'ktttttk', '.ktttk.', '..kkk..', '...w...', '...w...', '...w...', '...w...', '...w...', '...w...', '...w...'], 'is-1'),
	tears: () => pix(['.t......t.', '.t......t.', '..........', 't........t', 't........t'], 'is-1'),
	lids: () => pix(['.rrr..rrr.', '.rrr..rrr.', '.kkk..kkk.'], 'is-1'),
	horn: () => pix(['.......kk', '....kkkok', 'kkkkoowok', 'kdkooowok', 'kkkkoowok', '.kk.kkkok', '.......kk'], 'is-1'),
	snack: () => pix(['.kkk.', 'kowok', 'kowok', 'koook', '.kkk.'], 'is-1'),
	sword: () => pix(['..kk..........', '..ok..........', 'kkokkkkkkkkkk.', 'bdowwwwwwwwwwk', 'dbosssssssssk.', 'kkokkkkkkkkk..', '..ok..........', '..kk..........'], 'is-1'),
	gun: () => pix(['kkkkkkkkkk', 'kttttttwwk', 'ktkkkkkkkk', 'kookk.....', 'kook......', 'kkkk......'], 'is-1') + `<b>${letter('bi')}${letter('bo')}</b>`,
};

export function acts(c) {
	const { btn, px, arm, tok, dance, face, look, put, play, wait, inside, sound } = c;
	/** He faces you and pulls something out on the side with more room. */
	const draw = async (kind, f = 'angry') => {
		arm.innerHTML = ARMS[kind]();
		arm.dataset.kind = kind;
		arm.style.transform = `scaleX(${c.side()})`;
		arm.hidden = false;
		px.style.transform = 'none';
		face(f);
		await play(arm.firstChild, [{ transform: 'translateX(-20px) scale(.2)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], 240);
	};
	const stow = async () => { await play(arm, [{ opacity: 1 }, { opacity: 0 }], 160); arm.hidden = true; };

	/** Mime: an invisible pane between him and you. He feels his way along it, runs his head into it and leans on it. */
	const mime = () => {
		let L, R, G;
		const at = { l: [0, 0], r: [0, 0] }, T = ([a, b], s = 1) => ({ transform: `translate(${a}px,${b}px) scale(${s})` });
		/** One palm lifts off, moves and is pressed flat; the glass glints there. */
		const touch = (k, a, b) => async () => {
			const el = k === 'l' ? L : R, from = at[k];
			at[k] = [a, b];
			el.style.transform = T(at[k]).transform;
			play(px, [{ transform: 'none' }, { transform: `rotate(${k === 'l' ? -4 : 4}deg)` }, { transform: 'none' }], 300);
			await play(el, [T(from), { ...T([(from[0] + a) / 2, (from[1] + b) / 2 + 3], 0.8), offset: 0.5 }, { ...T([a, b], 1.15), offset: 0.85 }, T([a, b])], 260);
			G.style.transform = `translate(${a + (k === 'l' ? -20 : 18)}px,${b - 12}px)`;
			play(G, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], 420);
			await wait(150);
		};
		const slide = (d) => () => { const a = c.x; c.x = inside(c.x + d); put(); return play(btn, [{ transform: `translateX(${a}px)` }, { transform: `translateX(${c.x}px)` }], 420, 'steps(6)'); };
		return [
			() => { px.style.transform = 'none'; face('front'); return wait(250); },
			() => { arm.innerHTML = ARMS.glass(); arm.dataset.kind = 'glass'; arm.style.transform = 'none'; [L, R, G] = arm.children; arm.hidden = false; return play(arm, [{ opacity: 0 }, { opacity: 1 }], 120); },
			touch('l', -2, 0), touch('r', 2, -2),
			() => wait(250),
			touch('l', -4, -13), touch('r', 5, -14), touch('l', -3, 5), touch('r', 3, 5),
			slide(18), touch('r', 8, -6), touch('l', 2, -8), slide(16), touch('r', 8, 3), touch('l', -2, 1),
			// steps back and walks straight into it
			() => play(px, [{ transform: 'none' }, { transform: 'scale(.9)' }, { transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'none' }], 620, 'ease-in'),
			() => { sound('n_wood', { vol: 0.12, rate: 0.5 }); face('dizzy'); G.style.transform = 'translate(-14px,-22px)'; play(G, [{ opacity: 1 }, { opacity: 0 }], 600); return wait(800); },
			() => { face('front'); return wait(250); },
			() => { px.style.transform = 'rotate(12deg)'; return play(px, [{ transform: 'none' }, { transform: 'rotate(12deg)' }], 260); }, // leans on it
			() => { face('front', true); return wait(1100); },
			() => { px.style.transform = 'none'; return play(arm, [{ opacity: 1 }, { opacity: 0 }], 160); },
			() => { arm.hidden = true; },
		];
	};

	const ACT = {
		async mime() { for (const step of mime()) await step(); },
		/** Two sticks on a chain, whirled faster and faster, and in the end one lands on his own head. */
		async chain() {
			await draw('chain');
			const b = arm.children[1];
			for (const ms of [420, 300, 220, 170, 170, 170]) { sound('flip', { vol: 0.05, rate: 0.6 }); await play(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], ms, 'linear'); }
			await play(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(-165deg)' }], 150, 'ease-in');
			b.style.transform = 'rotate(-165deg)';
			sound('n_wood', { vol: 0.16, rate: 0.6 });
			face('dizzy');
			await play(px, [{ transform: 'none' }, { transform: 'scale(1.25,.6)' }, { transform: 'none' }], 260);
			await wait(900);
			await stow();
		},
		/** Points it at you, two cuts through the air, and stares. */
		async sword() {
			await draw('sword');
			const b = arm.firstChild, turn = (a, z, ms) => play(b, [{ transform: `rotate(${a}deg)` }, { transform: `rotate(${z}deg)` }], ms, 'ease-in');
			sound('n_glass', { vol: 0.05, rate: 1.5 });
			b.style.transform = 'rotate(-78deg)';
			await turn(0, -78, 260);
			await wait(380);
			for (const [a, z] of [[-78, 24], [24, -60]]) { sound('flip', { vol: 0.07, rate: 0.5 }); arm.classList.add('is-cut'); b.style.transform = `rotate(${z}deg)`; await turn(a, z, 130); arm.classList.remove('is-cut'); await wait(170); }
			b.style.transform = 'none';
			await turn(-60, 0, 200);
			await wait(900);
			await stow();
		},
		/** Takes aim, shakes a little, pulls the trigger: a flag with his name drops out. */
		async gun() {
			await draw('gun');
			const b = arm.firstChild;
			await play(b, Array.from({ length: 9 }, (_, i) => ({ transform: `translateY(${i % 2 ? 1.5 : -1.5}px)` })), 900, 'linear');
			sound('n_wood', { vol: 0.14, rate: 0.75 });
			arm.classList.add('is-shot');
			await Promise.all([play(b, [{ transform: 'translateX(-10px) rotate(-14deg)' }, { transform: 'none' }], 240), play(arm.children[1], [{ transform: 'scale(0)' }, { transform: 'scale(1.2)' }, { transform: 'none' }], 260)]);
			await wait(500);
			face('front');
			await wait(1100);
			await stow();
			arm.classList.remove('is-shot');
		},
		/** Jumps clear and lands a little further. */
		async dodge() {
			c.room(130);
			const to = inside(c.x + c.dir * 130);
			look();
			face('open');
			await play(btn, [{ transform: `translate(${c.x}px,0)` }, { transform: `translate(${(c.x + to) / 2}px,-30px)`, easing: 'ease-in' }, { transform: `translate(${to}px,0)` }], 520);
			c.x = to;
			put();
			await play(px, [{ transform: `scale(${c.dir * 1.2},.7)` }, { transform: `scale(${c.dir},1)` }], 160);
		},
		/** Puts a crate over himself and sneaks off under it. */
		async box() {
			await draw('box', 'front');
			sound('n_wood', { vol: 0.1, rate: 0.5 });
			await wait(500);
			for (let i = 0; i < 3; i++) {
				c.room(38);
				const from = c.x;
				c.x += c.dir * 38;
				put();
				play(arm.firstChild, [{ transform: 'none' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'none' }], 420);
				await play(btn, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${c.x}px)` }], 420, 'steps(5)');
				await wait(420);
			}
			await play(arm.firstChild, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-46px) rotate(25deg)', opacity: 0 }], 380);
			arm.hidden = true;
			await wait(300);
		},
		async cry() {
			await draw('tears', 'front');
			px.style.transform = 'scale(1.06,.9)';
			for (let i = 0; i < 5; i++) await play(arm.firstChild, [{ transform: 'translateY(-4px)', opacity: 1 }, { transform: 'translateY(18px)', opacity: 0 }], 360, 'ease-in');
			px.style.transform = 'none';
			await stow();
		},
		/** Fists up, a quick row of punches at you. */
		async punch() {
			px.style.transform = 'none';
			face('bop');
			const { armL, armR } = dance.parts;
			play(px, Array.from({ length: 13 }, (_, i) => ({ transform: i % 12 ? `translate(${i % 2 ? 2 : -2}px,-3px)` : 'none' })), 1500, 'linear');
			for (let i = 0; i < 6; i++) { sound('flip', { vol: 0.035, rate: 0.55 }); await play(i % 2 ? armL : armR, [{ transform: 'none' }, { transform: `translate(${i % 2 ? 3 : -3}px,-3px) scale(1.5)`, transformOrigin: '5px 5px' }, { transform: 'none' }], 230); }
			face('angry');
			await wait(700);
		},
		/** Backs up, scrapes the ground, storms past you and brakes hard. */
		async charge() {
			c.room(170);
			look();
			px.removeAttribute('data-lips');
			face('walk');
			for (let i = 0; i < 3; i++) await play(px, [{ transform: `scaleX(${c.dir})` }, { transform: `translateX(${-c.dir * 7}px) scaleX(${c.dir}) rotate(-8deg)` }, { transform: `scaleX(${c.dir})` }], 260);
			const from = c.x;
			c.x = inside(c.x + c.dir * 170);
			put();
			await play(btn, [{ transform: `translateX(${from}px)` }, { transform: `translateX(${c.x}px)` }], 420, 'cubic-bezier(.5,0,.4,1)');
			await play(px, [{ transform: `scaleX(${c.dir}) rotate(16deg)` }, { transform: `scaleX(${c.dir})` }], 300);
			px.style.transform = 'none';
			face('front');
			await wait(700);
		},
		/** Goes see-through and stands very still. */
		async ghost() {
			px.style.transform = 'none';
			face('front');
			px.style.opacity = '0.22';
			await play(px, [{ opacity: 1 }, { opacity: 0.22 }], 260, 'steps(4)');
			await wait(1700);
			px.style.opacity = '';
			await play(px, [{ opacity: 0.22 }, { opacity: 1 }], 260, 'steps(4)');
		},
		/** A deep bow, much too deep. */
		async bow() {
			px.style.transform = 'none';
			face('bop');
			play(dance.parts.armL, [{ transform: 'none' }, { transform: 'translate(3px,2px)' }, { transform: 'translate(3px,2px)' }, { transform: 'none' }], 1500);
			await play(px, [{ transform: 'none' }, { transform: 'scaleY(.55) rotate(9deg)' }, { transform: 'scaleY(.55) rotate(9deg)' }, { transform: 'none' }], 1500);
			face('angry');
			await wait(500);
		},
		/** Tells the whole arcade about you. */
		async mega() {
			await draw('horn', 'open');
			await play(arm.firstChild, Array.from({ length: 13 }, (_, i) => ({ transform: i % 12 ? `scale(${i % 2 ? 1.18 : 1}) rotate(${i % 2 ? -5 : 2}deg)` : 'none' })), 1500, 'linear');
			await wait(300);
			await stow();
		},
		/** Stops, faces you, frowns, taps his foot. */
		async glare() {
			px.style.transform = 'none';
			face('angry');
			await wait(300);
			for (let i = 0; i < 3; i++) await play(px, [{ transform: 'none' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], 230);
			await wait(700);
		},
		/** Crouches, then hops forward snapping his teeth three times, and chews. He keeps his size: growing read as a glitch. */
		async bite() {
			c.room(60);
			look();
			px.removeAttribute('data-lips');
			face('');
			await play(px, [{ transform: `scaleX(${c.dir})` }, { transform: `scale(${c.dir * 1.08},.8)` }], 260);
			for (let i = 0; i < 3; i++) {
				const from = c.x;
				c.x = inside(c.x + c.dir * 18);
				put();
				face('open');
				await play(btn, [{ transform: `translate(${from}px,0)` }, { transform: `translate(${(from + c.x) / 2}px,-10px)` }, { transform: `translate(${c.x}px,0)` }], 200);
				face('');
				sound('n_wood', { vol: 0.09, rate: 1.1 });
				await wait(130);
			}
			px.setAttribute('data-lips', '');
			for (let i = 0; i < 3; i++) await play(px, [{ transform: `scaleX(${c.dir})` }, { transform: `scale(${c.dir},.9)` }, { transform: `scaleX(${c.dir})` }], 230);
			await wait(300);
		},
		/** Falls over like a lost game, then gets up. */
		async faint() {
			sound('hit', { vol: 0.16 });
			face('dizzy');
			px.style.transform = 'rotate(90deg)';
			await play(px, [{ transform: 'none' }, { transform: 'rotate(100deg)' }, { transform: 'rotate(84deg)' }, { transform: 'rotate(90deg)' }], 420);
			await wait(1300);
			px.style.transform = 'none';
			await play(px, [{ transform: 'rotate(90deg)' }, { transform: 'translateY(-10px)' }, { transform: 'none' }], 320);
		},
		/** Throws a token at you. */
		async bribe() {
			face('open');
			sound('coin', { vol: 0.12 });
			tok.hidden = false;
			await play(tok, [{ transform: `translate(${c.x + 12}px,-14px)`, opacity: 1 }, { transform: `translate(${c.x + 12 + c.dir * 46}px,-52px) rotate(400deg)`, opacity: 1, easing: 'ease-in' }, { transform: `translate(${c.x + 12 + c.dir * 84}px,-8px) rotate(760deg)`, opacity: 0 }], 900);
			tok.hidden = true;
			px.style.transform = 'none';
			face('front', true);
			await wait(700);
		},
		async spin() {
			for (let i = 0; i < 4; i++) await play(px, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }, { transform: 'scaleX(1)' }], 190, 'linear');
			face('dizzy');
			await wait(700);
		},
	};
	return { ACT, draw, stow, mime };
}
