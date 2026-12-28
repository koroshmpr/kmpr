/**
 * What time «بیبو» thinks it is, and how long he lasts. The hour is the visitor's own (the page is cached, so PHP cannot know it)
 * and is read again every time, so a page that stays open goes from noon to evening with him.
 */
export const clock = { fake: null, hour() { return this.fake ?? new Date().getHours(); } }; // fake: only the test event kmpr:gapo-hour sets it

/** [name, from this hour on]; the night goes on until five. */
const PARTS = [['morning', 5], ['noon', 11], ['afternoon', 15], ['evening', 19], ['night', 23]];
export const part = (h = clock.hour()) => (h < 5 ? 'night' : PARTS.filter(([, from]) => h >= from).pop()[0]);

/** When he gets tired. dances: how many before he is out of breath, then again after more … more + spread (a heavy one counts twice).
 *  The rest in ms: his first nap on the board and the next ones (who still has to find his dream), a nap among his moods. night: late at night all of it comes sooner. */
export const TIRED = { dances: 18, more: 14, spread: 4, napFirst: 20e3, napAgain: 140e3, napWoken: 25e3, napMood: 240e3, night: 0.65 };
export const lasts = (k) => TIRED[k] * (part() === 'night' ? TIRED.night : 1);
