/* Every place kmpr_me_rows() gives, for every player with a score, against a plain count on the board. */
global $wpdb;
$t = kmpr_games_table();
$games = kmpr_me_games();
$boards = kmpr_me_boards(array_keys($games));
$n = $bad = 0;
$rows = $wpdb->get_results("SELECT id, game_id, player_id, score, created_at FROM {$t} WHERE score > 0 ORDER BY game_id, score DESC, created_at, id");
$place = $of = array();
foreach ($rows as $r) {
    if (!isset($games[(int) $r->game_id])) continue;
    $of[$r->game_id] = ($of[$r->game_id] ?? 0) + 1;
    $place[$r->player_id][(int) $r->game_id] = array($of[$r->game_id], (int) $r->score);
}
foreach ($place as $pid => $list) {
    $got = array_column(kmpr_me_rows($pid, $games, $boards), null, 'game');
    foreach ($list as $g => [$rank, $score]) {
        $n++;
        $x = $got[$g] ?? null;
        if (!$x || $x['rank'] !== $rank || $x['best'] !== $score || $x['of'] !== $of[$g] || ($rank > 1) !== (bool) $x['above']) { $bad++; echo $games[$g], " {$rank} ", wp_json_encode($x), "\n"; }
        foreach (array('all', 'week') as $period) {
            $since = kmpr_ranks_since($period);
            $one = kmpr_me_rows($pid, array($g => $games[$g]), $boards, true, $since)[0];
            $want = 0;
            foreach ($rows as $r) if ((int) $r->game_id === $g && ($since === '' || $r->created_at >= $since)) { $want++; if ($r->player_id === $pid) { $want = -$want; break; } }
            if ($one['rank'] !== ($want < 0 ? -$want : null)) { $bad++; echo $period, ' ', $games[$g], ' ', $want, ' ', wp_json_encode($one), "\n"; }
        }
    }
}
echo "checked {$n} boards, {$bad} wrong\n";
