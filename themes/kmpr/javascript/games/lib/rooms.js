/**
 * Online room client — REST polling with a version number (server answers
 * { changed:false } quickly when nothing moved). Token per seat kept in sessionStorage
 * so a reload re-attaches to the same seat.
 */
import { online } from './api.js';
import { store } from './store.js';

const SKEY = 'kmpr_room_tokens';
const tokens = () => {
	try {
		return JSON.parse(sessionStorage.getItem(SKEY) || '{}');
	} catch (e) {
		return {};
	}
};
export const tokenOf = (code) => tokens()[code] || '';
const saveToken = (code, token) => {
	try {
		const t = tokens();
		t[code] = token;
		sessionStorage.setItem(SKEY, JSON.stringify(t));
	} catch (e) {
		/* ignore */
	}
};

export class Room {
	/** `net`: other routes with the same calls (online.roomsAt) = a table for more than two people. */
	constructor({ gameId, onState, onPresence, onError, net, pace }) {
		this.gameId = gameId;
		this.net = net || online;
		this.table = !!net;
		this.pace = pace || null; // a quick game: (view) → ms until the next poll
		this.heard = 0; // performance.now() of the last answer
		this.onState = onState || (() => {});
		this.onPresence = onPresence || (() => {});
		this.onError = onError || (() => {});
		this.onReact = () => {}; // lib/reactions.js
		this.code = '';
		this.token = '';
		this.seat = null;
		this.view = null;
		this.v = 0;
		this.timer = 0;
		this.alive = false;
		this.dead = false; // left or destroyed: late replies are ignored
		this.busy = false;
		this.fails = 0;
		this._vis = () => {
			if (!document.hidden && this.alive) this.poll(true);
		};
		document.addEventListener('visibilitychange', this._vis);
	}

	me() {
		const p = store.player;
		return { player_id: p.id, nickname: p.nickname || '', avatar: p.avatar || { style: 'blocks', hue: 32 } };
	}

	async create(isPublic, options = {}) {
		return this._adopt(await this.net.create({ game: this.gameId, public: isPublic, options, ...this.me() }));
	}
	async quick() {
		return this._adopt(await this.net.quick({ game: this.gameId, ...this.me() }));
	}
	async join(code) {
		const q = new URLSearchParams(window.location.search); // an invitation says who invites (tables with partners)
		const by = (q.get('room') || '').toUpperCase() === code && q.get('by') ? { by: q.get('by') } : {};
		return this._adopt(await this.net.join(code, { ...this.me(), ...by }));
	}

	_adopt(res) {
		if (!res || !res.ok) return res || { ok: false };
		this.code = res.code;
		this.token = res.token || this.token;
		this.seat = res.seat;
		if (this.token) saveToken(this.code, this.token);
		this._apply(res);
		this.alive = true;
		this._schedule();
		return res;
	}

	_apply(res) {
		if (this.dead || !res || !res.ok) return;
		this.heard = performance.now();
		if (res.re) this.onReact(res.re, res.now, res.seat ?? this.seat);
		if (res.changed === false) {
			if (this.view && res.online) {
				let changed = false;
				this.view.players.forEach((p) => {
					const on = !!res.online[p.seat];
					if (p.online !== on) changed = true;
					p.online = on;
				});
				if (changed) this.onPresence(this.view);
			}
			return;
		}
		if (this.view && res.code === this.code && res.v < this.v) return; // an older reply arrived late
		this.v = res.v;
		this.view = res;
		this.seat = res.seat ?? this.seat;
		this.onState(res);
	}

	_schedule() {
		clearTimeout(this.timer);
		if (!this.alive) return;
		// Hidden tab: slow heartbeat only (keeps the seat from being treated as abandoned).
		const pace = this.pace || this.net.pace, own = !document.hidden && pace && this.view ? pace(this.view) : 0; // a table may need fewer polls
		const base = document.hidden ? 15000 : own || (this.view && this.view.status === 'waiting' ? 1500 : 850);
		this.timer = setTimeout(() => this.poll(), base + Math.min(8000, this.fails * 1500));
	}

	async poll(now = false) {
		if (!this.alive || !this.code) return;
		if (now) clearTimeout(this.timer);
		try {
			const res = await this.net.state(this.code, this.token, this.v);
			if (res && res.ok) {
				this.fails = 0;
				this._apply(res);
			} else {
				this.fails++;
				if (res && (res.code === 'no_room' || (this.table && res.code === 'auth'))) {
					this.alive = false;
					this.onError(res);
					return;
				}
			}
		} catch (e) {
			this.fails++;
		}
		this._schedule();
	}

	async move(move) {
		if (this.busy) return { ok: false, code: 'busy' };
		this.busy = true;
		try {
			const res = await this.net.move(this.code, this.token, this.v, move, this.pace ? 5000 : undefined); // only games that may send a move twice have `pace`
			if (res && res.ok) {
				this._apply(res);
				if (this.pace) this._schedule(); // the answer has just brought everything: the next look can wait
			} else {
				this.onError(res);
				this.poll(true);
			}
			return res;
		} finally {
			this.busy = false;
		}
	}
	/** A face for the others to see; games whose handler has `react`. */
	async react(key) {
		const res = await this.net.react(this.code, this.token, key).catch(() => null);
		if (res && res.ok && !this.dead) this.onReact(res.re, res.now, this.seat);
		return res;
	}
	async rematch() {
		const res = await online.rematch(this.code, this.token);
		if (res && res.ok) this._apply(res);
		return res;
	}
	async leave() {
		this.dead = true;
		this.alive = false;
		clearTimeout(this.timer);
		if (!this.code || !this.token) return;
		try {
			await this.net.leave(this.code, this.token);
		} catch (e) {
			/* ignore */
		}
	}
	/** Re-attach with a token saved in this tab (reload). */
	static savedToken(code) {
		return tokens()[code] || '';
	}
	destroy() {
		this.dead = true;
		this.alive = false;
		clearTimeout(this.timer);
		document.removeEventListener('visibilitychange', this._vis);
	}
}
