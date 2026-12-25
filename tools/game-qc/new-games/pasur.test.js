/**
 * QC of «پاسور» (pasur).
 *   node pasur.test.js --rules [--games=400]     2, 3 and 4 players: PHP ↔ JS card for card, hidden cards, points, robot, time of a turn, old rooms
 *   node pasur.test.js --api                     REST: the room for two and the tables, reactions, silence, partners, rematch (one run at a time)
 * The screen has a test of its own: pasur-screen.js.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const has = (k) => process.argv.includes(k);
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `=${d}`).split('=')[1];
const ID = ['aaaaaaaa-9999-4999-8999-0000000a5001', 'aaaaaaaa-9999-4999-8999-0000000a5002'];
let fails = 0;
const wp = (code) => {
	const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')), 'run.php');
	fs.writeFileSync(f, '<?php\n' + code);
	// wp.sh has one temp file for everybody: another agent may be in it just now
	for (let i = 0; ; i++) {
		try {
			return execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), `include "${f}";`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
		} catch (e) {
			if (i > 30 || !/File exists/.test(String(e.stderr))) throw e;
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 400);
		}
	}
};

/* ---------- rules, robot, server: pasur-server.js, pasur-tables.php ---------- */
const Server = require('./pasur-server.js');

/** Rows of this test (rooms, scores, players). */
const clean = () => wp(`global $wpdb; $ids = "'${ID.join("','")}'"; $r = $wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE engine = 'pasur' AND (players LIKE '%${ID[0]}%' OR players LIKE '%${ID[1]}%')"); $s = $wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE player_id IN ($ids)"); $g = get_page_by_path("pasur", OBJECT, "game"); $s += $g ? $wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE game_id = {$g->ID} AND player_id = '11111111-2222-4333-8444-555555555555'") : 0; $p = $wpdb->query("DELETE FROM " . kmpr_games_players_table() . " WHERE player_id IN ($ids)"); echo "cleaned: $r rooms, $s scores, $p players";`);

(async () => {
	if (has('--rules')) fails += await Server.all(Number(arg('games', 400)));
	if (has('--api')) fails += await Server.api();
	if (has('--api') || has('--clean')) console.log('     ' + clean().trim());
	console.log(fails ? `\n${fails} FAILED` : '\nall passed');
	process.exit(fails ? 1 : 0);
})();
