/** «بدلکار» — the famous sequences by name (kit.js says what an act is). Every one of them is a film played by the rule of swap.js. */
import { swap } from './swap.js';
import { FILM as boulder } from './swap-boulder.js';
import { FILM as line } from './swap-line.js';
import { FILM as lift } from './swap-lift.js';
import { FILM as dance } from './swap-dance.js';
import { FILM as trench } from './swap-trench.js';
import { FILM as lemon } from './swap-lemon.js';
import { FILM as sand } from './swap-sand.js';
import { FILM as hallway } from './swap-hall.js';
export const ACTS = { boulder: swap(boulder), line: swap(line), lift: swap(lift), dance: swap(dance), trench: swap(trench), lemon: swap(lemon), sand: swap(sand), hallway: swap(hallway) };
export { DT } from './kit.js';
