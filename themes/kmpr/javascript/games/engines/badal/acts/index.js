/**
 * «بدلکار» — the famous sequences by name (kit.js says what an act is). Every one of them is a film played by the rule of swap.js.
 * The first film is part of the game, the others come one by one: load(name) → a promise of true (it is in ACTS) or false (no connection).
 */
import { swap } from './swap.js';
import { FILM as boulder } from './swap-boulder.js';

export const ACTS = { boulder: swap(boulder) };
const FILES = {
	line: () => import('./swap-line.js'), lift: () => import('./swap-lift.js'), dance: () => import('./swap-dance.js'), trench: () => import('./swap-trench.js'), lemon: () => import('./swap-lemon.js'),
	kitchen: () => import('./swap-kitchen.js'), poles: () => import('./swap-poles.js'), glide: () => import('./swap-glide.js'), feast: () => import('./swap-feast.js'), ship: () => import('./swap-ship.js'), hedge: () => import('./swap-hedge.js'), diner: () => import('./swap-diner.js'), boom: () => import('./swap-boom.js'), epic: () => import('./swap-epic.js'), rain: () => import('./swap-rain.js'), again: () => import('./swap-again.js'), trike: () => import('./swap-trike.js'), crows: () => import('./swap-crows.js'), mirror: () => import('./swap-mirror.js'),
	sand: () => import('./swap-sand.js'), hallway: () => import('./swap-hall.js'),
};
const coming = {};
export const load = (name) => (ACTS[name] ? Promise.resolve(true) : (coming[name] ||= (FILES[name] ? FILES[name]() : Promise.reject(new Error(name))).then((m) => { if (!m.FILM) throw new Error(name); ACTS[name] = swap(m.FILM); return true; }).catch(() => { delete coming[name]; return false; })));
export const loadAll = () => Promise.all(Object.keys(FILES).map(load));
export { DT } from './kit.js';
