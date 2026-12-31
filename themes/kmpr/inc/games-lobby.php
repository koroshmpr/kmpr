<?php
/**
 * Game Center lobby: live presence («چه کسی آنلاین است») + generated 2D cover art for games without an image.
 *
 * Presence = one short-lived transient (≤ 60 rows, 70s TTL per row). Clients (javascript/games/pwa.js) heartbeat
 * while the tab is visible (every 8 s in the lobby, 12 s elsewhere, 25 s during a game) and get the online list and the
 * public rooms that wait for somebody back in the same request — no extra polling endpoint. `bye` = the tab was closed.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PRESENCE_TTL = 70;

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/presence', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => 'kmpr_games_rest_presence',
    ));
});

function kmpr_games_rest_presence(WP_REST_Request $req)
{
    global $wpdb;
    $pid  = strtolower((string) $req->get_param('player_id'));
    $lock = $wpdb->get_var("SELECT GET_LOCK('kmpr_presence', 1)"); // two at the same moment: nobody falls off the list
    $list = get_transient('kmpr_presence');
    $list = is_array($list) ? $list : array();
    $now  = time();
    foreach ($list as $k => $row) {
        if ($now - (int) $row['t'] > KMPR_PRESENCE_TTL) {
            unset($list[$k]);
        }
    }
    $me = '';
    if (preg_match('/^[0-9a-f-]{36}$/', $pid)) {
        $me    = substr(hash('sha256', $pid), 0, 10); // same public id as leaderboards / lobby
        if (function_exists('kmpr_env_touch')) {
            kmpr_env_touch($pid, $req);
        }
        $nick  = mb_substr(sanitize_text_field((string) $req->get_param('nickname')), 0, 24);
        $where = sanitize_key((string) $req->get_param('where'));
        $where = ($where === 'hub' || isset(kmpr_game_engines()[$where])) ? $where : 'hub';
        if ($req->get_param('bye')) {
            if (($list[$me]['w'] ?? '') === $where && $now - (int) $list[$me]['t'] > 1) { // not when the next page already said hello
                unset($list[$me]);
            }
        } elseif ($nick !== '') {
            $list[$me] = array(
                'n' => $nick,
                'a' => function_exists('kmpr_game_avatar_clean') ? kmpr_game_avatar_clean($req->get_param('avatar')) : array(),
                'w' => $where,
                't' => $now,
            );
        }
        if (count($list) > 60) {
            uasort($list, fn($a, $b) => $b['t'] <=> $a['t']);
            $list = array_slice($list, 0, 60, true);
        }
        set_transient('kmpr_presence', $list, KMPR_PRESENCE_TTL * 2);
    }
    if ($lock) {
        $wpdb->query("DO RELEASE_LOCK('kmpr_presence')");
    }
    $titles = array();
    $out    = array();
    uasort($list, fn($a, $b) => $b['t'] <=> $a['t']);
    foreach ($list as $k => $row) {
        $w = $row['w'];
        if ($w !== 'hub' && !isset($titles[$w])) {
            $titles[$w] = kmpr_game_engines()[$w]['label'] ?? $w;
            $titles[$w] = preg_replace('/\s*\(.*\)$/u', '', $titles[$w]);
        }
        $out[] = array('id' => $k, 'nick' => $row['n'], 'avatar' => $row['a'], 'where' => $w, 'title' => $w === 'hub' ? 'در لابی' : $titles[$w], 'me' => $k === $me);
    }
    $rooms = kmpr_games_waiting_rooms();
    $res   = rest_ensure_response(array(
        'ok'      => true,
        'count'   => count($out),
        'online'  => array_slice($out, 0, 40),
        'waiting' => array_values(array_filter($rooms, fn($r) => $r['player'] !== $me)),
        'asks'    => $me !== '' && !$req->get_param('bye') ? kmpr_asks_for($me) : array(), // «درخواست بازی» for me (inc/games-asks.php)
        'replies' => $me !== '' && !$req->get_param('bye') && function_exists('kmpr_gfb_replies_for') ? kmpr_gfb_replies_for($me) : array(), // answers to feedback (inc/games-feedback-reply.php)
        'hosting' => $me !== '' && in_array($me, array_column($rooms, 'player'), true), // waits himself: no invitations over it
    ));
    $res->header('Cache-Control', 'no-store');
    return $res;
}

/**
 * 2D cover art (inline, no request) for games without a featured image.
 */
function kmpr_game_glyph($engine)
{
    $map = array(
        'korosh-run' => '🕶️', 'tehran-metro' => '🚇', 'qahvechi' => '☕', 'debugger' => '🐛', 'bug-breaker' => '🧱', 'dice-poker' => '🎲', 'cinema-quiz' => '🎬', 'piano' => '🎹', 'foosball' => '⚽', 'esm-famil' => '✏️', 'rhythm-code' => '🎵', 'math-sprint' => '➗', 'tehran-taxi' => '🚕', 'caspian-fishing' => '🎣', 'mench' => '🎲', 'naqqash' => '🖌️', 'ice-caravan' => '🧊', 'bi-seda' => '🤫', 'jump-scene' => '🎬', 'laleh-zar' => '🔎', 'desert-train' => '🚂', 'simorgh-station' => '🛰️', 'cheragh' => '🔦', 'cut-scene' => '🎬', 'ramz-name' => '🗝️', 'server-ping' => '📶', 'bits' => '0️⃣', 'jota' => '🚀', 'bug-hunter' => '🐞', 'type-code' => '⌨️', 'stack-memory' => '🧠', 'pixel-runner' => '🏃', 'hex-hunter' => '🎨',
        'snake' => '🐍', 'sky-shooter' => '🤠', 'firewall' => '🎯', 'xo' => '❌', 'rps15' => '✊', 'chess' => '♟️', 'color-race' => '🟧',
        'iran-quiz' => '🧭', 'haft-sin' => '🌱', 'air-hockey' => '🏒', 'penalty' => '⚽', 'basket' => '🏀',
        'slide-puzzle' => '🧩', 'sudoku' => '🔢', 'hanoi' => '🗼', 'dor' => '🔄', 'style' => '👗', 'film-duel' => '🎬', 'golchin' => '💐', 'rafigh' => '☕', 'hokm' => '👑', 'takhte' => '🎲', 'pasur' => '🃏', 'panj-dast' => '🃏', 'khal-akhar' => '🃏', 'vazhe' => '✏️', 'merge' => '🔗', 'haft-sang' => '🎯', 'kashi' => '🧩',
    );
    return $map[$engine] ?? '🎮';
}

function kmpr_game_art_html($g, $class = '')
{
    return '<span class="gc-art ' . esc_attr($class) . '" style="--accent:' . esc_attr($g['accent_hex']) . '" aria-hidden="true"><span class="gc-art__grid"></span><span class="gc-art__glyph">' . kmpr_game_icon_svg($g['engine']) . '</span></span>';
}

/**
 * Cartoon 2D icons (inline SVG, 64×64, thick dark outline, flat bright fills) — one per engine.
 * Rendered inside .gc-card__icon (accent gradient tile). Emoji glyph stays as the text fallback.
 */
function kmpr_game_icon_svg($engine)
{
    $o = 'stroke="#16120f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
    $i = array(
        'korosh-run'   => '<circle cx="32" cy="34" r="17" fill="#e0a77f" ' . $o . '/><path d="M15 30c0-12 8-17 17-17s17 5 17 17c-4-5-9-7-17-7s-13 2-17 7z" fill="#2a1f1a" ' . $o . '/><rect x="17" y="31" width="12" height="8" rx="3" fill="#111" ' . $o . '/><rect x="35" y="31" width="12" height="8" rx="3" fill="#111" ' . $o . '/><path d="M29 34h6" ' . $o . '/><path d="M19 42c3 8 8 10 13 10s10-2 13-10c-4 3-8 4-13 4s-9-1-13-4z" fill="#3a2a20" ' . $o . '/><circle cx="21" cy="33" r="1.5" fill="#fff"/>',
        'jota'         => '<circle cx="32" cy="30" r="16" fill="#f1f5f9" ' . $o . '/><rect x="21" y="23" width="22" height="13" rx="6" fill="#38bdf8" ' . $o . '/><path d="M24 27c2-2 5-2 7 0" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M20 44l-4 10h32l-4-10" fill="#f1f5f9" ' . $o . '/><circle cx="50" cy="12" r="3" fill="#fde047"/>',
        'bug-hunter'   => '<ellipse cx="32" cy="35" rx="17" ry="15" fill="#ef4444" ' . $o . '/><path d="M32 20v30" ' . $o . '/><circle cx="32" cy="18" r="7" fill="#16120f"/><circle cx="24" cy="32" r="3" fill="#16120f"/><circle cx="40" cy="38" r="3" fill="#16120f"/><path d="M26 13l-4-5M38 13l4-5M15 30l-6-3M49 30l6-3M15 42l-6 3M49 42l6 3" ' . $o . '/>',
        'type-code'    => '<rect x="8" y="16" width="48" height="32" rx="6" fill="#e2e8f0" ' . $o . '/><rect x="14" y="22" width="8" height="7" rx="2" fill="#fff" ' . $o . '/><rect x="28" y="22" width="8" height="7" rx="2" fill="#fbbf24" ' . $o . '/><rect x="42" y="22" width="8" height="7" rx="2" fill="#fff" ' . $o . '/><rect x="18" y="36" width="28" height="7" rx="2" fill="#fff" ' . $o . '/>',
        'stack-memory' => '<rect x="10" y="18" width="26" height="34" rx="5" fill="#a78bfa" ' . $o . ' transform="rotate(-10 23 35)"/><rect x="28" y="14" width="26" height="34" rx="5" fill="#fff" ' . $o . ' transform="rotate(8 41 31)"/><path d="M37 26l4 6-4 6M45 26l-4 0" stroke="#7c3aed" stroke-width="3" fill="none" stroke-linecap="round"/>',
        'pixel-runner' => '<circle cx="38" cy="14" r="6" fill="#fbbf24" ' . $o . '/><path d="M36 22l-8 12 8 6-4 14M28 34l-10 4M34 28l10 4 6-6" fill="none" ' . $o . ' stroke-width="5"/><path d="M8 56h48" ' . $o . '/>',
        'hex-hunter'   => '<path d="M32 10c14 0 24 9 24 20 0 7-6 9-11 9-4 0-6 3-4 7 2 5-2 8-9 8-14 0-24-10-24-22S18 10 32 10z" fill="#fde68a" ' . $o . '/><circle cx="22" cy="24" r="4" fill="#ef4444" ' . $o . '/><circle cx="34" cy="19" r="4" fill="#22c55e" ' . $o . '/><circle cx="45" cy="26" r="4" fill="#3b82f6" ' . $o . '/><circle cx="21" cy="38" r="4" fill="#a855f7" ' . $o . '/>',
        'snake'        => '<path d="M14 46c0-8 8-10 16-10s16-2 16-10-8-10-14-10" fill="none" stroke="#16120f" stroke-width="13" stroke-linecap="round"/><path d="M14 46c0-8 8-10 16-10s16-2 16-10-8-10-14-10" fill="none" stroke="#4ade80" stroke-width="8" stroke-linecap="round"/><circle cx="28" cy="14" r="2" fill="#16120f"/><path d="M22 16l-5 2" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>',
        'firewall'     => '<path d="M12 60c1-13 8-19 20-19s19 6 20 19z" fill="#26345c" ' . $o . '/><path d="M18 32c0 10 6 15 14 15s14-5 14-15z" fill="#e0a77f" ' . $o . '/><path d="M20 24 23 9c1-4 5-5 9-3 4-2 8-1 9 3l3 15z" fill="#1a2342" ' . $o . '/><path d="M6 28c8-6 16-7 26-7s18 1 26 7c-8 4-16 5-26 5S14 32 6 28z" fill="#1a2342" ' . $o . '/><path d="M20 22c8 2 16 2 24 0" fill="none" stroke="#f5a524" stroke-width="4"/><circle cx="49" cy="49" r="9" fill="none" stroke="#16120f" stroke-width="7"/><path d="M49 35v8M49 55v8M35 49h8M55 49h8" stroke="#16120f" stroke-width="7"/><circle cx="49" cy="49" r="9" fill="none" stroke="#f5a524" stroke-width="3"/><path d="M49 36v7M49 55v7M36 49h7M55 49h7" stroke="#f5a524" stroke-width="3"/>',
        'sky-shooter'  => '<path d="M3 34c8 8 18 11 29 11s21-3 29-11c-4-4-9-3-14-1l-4-19c-1-5-5-7-8-4l-3 3-3-3c-3-3-7-1-8 4l-4 19c-5-2-10-3-14 1Z" fill="#c9803f" ' . $o . '/><path d="M17 32c9 5 21 5 30 0l-1.500-7c-8 4-19 4-27 0Z" fill="#2f7bff" ' . $o . '/><path d="M14 55h24M52 50h-8q-6 0-6 5t6 5h8M38 55h14" fill="none" ' . $o . '/>',
        'xo'           => '<path d="M12 14l16 16M28 14L12 30" stroke="#16120f" stroke-width="9" stroke-linecap="round"/><path d="M12 14l16 16M28 14L12 30" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/><circle cx="42" cy="42" r="10" fill="none" stroke="#16120f" stroke-width="9"/><circle cx="42" cy="42" r="10" fill="none" stroke="#38bdf8" stroke-width="5"/>',
        'rps15'        => '<path d="M18 30c0-6 4-8 7-8h14c4 0 7 3 7 7v9c0 9-6 14-14 14h-3c-7 0-11-5-11-12z" fill="#fcd34d" ' . $o . '/><path d="M25 22v-6c0-2 2-3 3.5-3S32 14 32 16v6M32 22v-7c0-2 2-3 3.5-3s3.5 1 3.5 3v7" fill="#fcd34d" ' . $o . '/><path d="M18 34h10" ' . $o . '/>',
        'chess'        => '<circle cx="32" cy="16" r="7" fill="#f8fafc" ' . $o . '/><path d="M26 23h12l3 18H23z" fill="#f8fafc" ' . $o . '/><rect x="17" y="41" width="30" height="9" rx="3" fill="#f8fafc" ' . $o . '/>',
        'color-race'   => '<path d="M22 10c6 10 12 16 12 23a12 12 0 0 1-24 0c0-7 6-13 12-23z" fill="#fb923c" ' . $o . '/><path d="M44 22c4 7 8 11 8 16a8 8 0 0 1-16 0c0-5 4-9 8-16z" fill="#2dd4bf" ' . $o . '/>',
        'iran-quiz'    => '<circle cx="32" cy="32" r="22" fill="#fef3c7" ' . $o . '/><path d="M32 14l6 18-6 18-6-18z" fill="#ef4444" ' . $o . '/><path d="M32 32l6 0-6 18-6-18z" fill="#94a3b8" stroke="#16120f" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="32" r="3" fill="#16120f"/>',
        'haft-sin'     => '<path d="M14 36h36l-4 18H18z" fill="#c084fc" ' . $o . '/><path d="M20 36c0-10 2-18 6-24M28 36c0-12 2-20 4-26M36 36c0-12 0-20 2-26M44 36c0-10-2-18-4-24" stroke="#16120f" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M20 36c0-10 2-18 6-24M28 36c0-12 2-20 4-26M36 36c0-12 0-20 2-26M44 36c0-10-2-18-4-24" stroke="#4ade80" stroke-width="3" stroke-linecap="round" fill="none"/>',
        'air-hockey'   => '<ellipse cx="34" cy="44" rx="16" ry="7" fill="#f43f5e" ' . $o . '/><ellipse cx="34" cy="40" rx="16" ry="7" fill="#fb7185" ' . $o . '/><circle cx="34" cy="34" r="6" fill="#fda4af" ' . $o . '/><ellipse cx="16" cy="18" rx="9" ry="4" fill="#1e293b" ' . $o . '/>',
        'penalty'      => '<circle cx="32" cy="32" r="20" fill="#fff" ' . $o . '/><path d="M32 22l8 6-3 9h-10l-3-9z" fill="#16120f"/><path d="M32 12v10M40 28l9-4M37 37l6 8M27 37l-6 8M24 28l-9-4" stroke="#16120f" stroke-width="2.5"/>',
        'basket'       => '<circle cx="30" cy="34" r="18" fill="#f97316" ' . $o . '/><path d="M12 34h36M30 16v36M17 21c8 6 8 20 0 26M43 21c-8 6-8 20 0 26" fill="none" stroke="#16120f" stroke-width="2.5"/><path d="M40 10h18v5H40z" fill="#ef4444" ' . $o . '/>',
        'slide-puzzle' => '<rect x="10" y="10" width="20" height="20" rx="4" fill="#a78bfa" ' . $o . '/><rect x="34" y="10" width="20" height="20" rx="4" fill="#a78bfa" ' . $o . '/><rect x="10" y="34" width="20" height="20" rx="4" fill="#a78bfa" ' . $o . '/><rect x="34" y="34" width="20" height="20" rx="4" fill="#1e1b4b" stroke="#16120f" stroke-width="3" stroke-dasharray="4 4"/><path d="M44 18v4M18 42v4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
        'sudoku'       => '<rect x="10" y="10" width="44" height="44" rx="6" fill="#e0f2fe" ' . $o . '/><path d="M24.7 10v44M39.3 10v44M10 24.7h44M10 39.3h44" stroke="#16120f" stroke-width="2"/><text x="17.3" y="22" font-size="10" font-weight="900" text-anchor="middle" fill="#0369a1" font-family="monospace">4</text><text x="32" y="37" font-size="10" font-weight="900" text-anchor="middle" fill="#0369a1" font-family="monospace">1</text><text x="46.7" y="51" font-size="10" font-weight="900" text-anchor="middle" fill="#0369a1" font-family="monospace">6</text>',
        'hanoi'        => '<path d="M10 54h44" ' . $o . '/><path d="M32 14v40" ' . $o . '/><rect x="14" y="44" width="36" height="9" rx="4" fill="#ef4444" ' . $o . '/><rect x="19" y="35" width="26" height="9" rx="4" fill="#f59e0b" ' . $o . '/><rect x="24" y="26" width="16" height="9" rx="4" fill="#22c55e" ' . $o . '/>',
        'tehran-metro' => '<rect x="12" y="10" width="40" height="38" rx="10" fill="#e2e8f0" ' . $o . '/><rect x="18" y="16" width="28" height="14" rx="4" fill="#38bdf8" ' . $o . '/><circle cx="22" cy="38" r="3.5" fill="#fde047" ' . $o . '/><circle cx="42" cy="38" r="3.5" fill="#fde047" ' . $o . '/><path d="M18 48l-5 8M46 48l5 8" ' . $o . '/><rect x="12" y="30" width="40" height="3" fill="#ef4444"/>',
        'qahvechi'     => '<path d="M14 24h32v14c0 9-7 16-16 16s-16-7-16-16z" fill="#fff" ' . $o . '/><path d="M46 28h4a6 6 0 0 1 0 12h-4" fill="none" ' . $o . '/><path d="M18 30h24" stroke="#92400e" stroke-width="5"/><path d="M24 8c-3 4 3 6 0 10M34 8c-3 4 3 6 0 10" fill="none" ' . $o . '/>',
        'debugger'     => '<rect x="8" y="12" width="36" height="28" rx="5" fill="#1e293b" ' . $o . '/><path d="M15 21l-4 5 4 5M25 21l4 5-4 5" stroke="#22d3ee" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="42" cy="40" r="10" fill="#e0f2fe" ' . $o . '/><path d="M49 47l7 7" ' . $o . ' stroke-width="5"/><circle cx="42" cy="40" r="3" fill="#ef4444"/>',
        'foosball'     => '<path d="M6 30h52" stroke="#16120f" stroke-width="7" stroke-linecap="round"/><path d="M6 30h52" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/><circle cx="22" cy="20" r="6" fill="#ef4444" ' . $o . '/><rect x="17" y="25" width="10" height="16" rx="3" fill="#ef4444" ' . $o . '/><circle cx="42" cy="20" r="6" fill="#ef4444" ' . $o . '/><rect x="37" y="25" width="10" height="16" rx="3" fill="#ef4444" ' . $o . '/><circle cx="32" cy="52" r="5" fill="#fff" ' . $o . '/>',
        'rhythm-code' => '<path d="M24 46V16l26-6v30" fill="none" ' . $o . '/><ellipse cx="18" cy="46" rx="8" ry="6" fill="#a855f7" ' . $o . '/><ellipse cx="44" cy="40" rx="8" ry="6" fill="#ec4899" ' . $o . '/><path d="M24 22l26-6" ' . $o . '/>',
        'math-sprint' => '<rect x="10" y="8" width="44" height="48" rx="8" fill="#e0f2fe" ' . $o . '/><rect x="16" y="14" width="32" height="12" rx="3" fill="#0f172a" ' . $o . '/><path d="M20 36h8M24 32v8M38 36h8M20 48l6-6M26 48l-6-6M38 46h8M42 43v.1M42 49v.1" ' . $o . '/>',
        'tehran-taxi' => '<rect x="10" y="24" width="44" height="22" rx="7" fill="#facc15" ' . $o . '/><path d="M18 24l5-10h18l5 10" fill="#facc15" ' . $o . '/><rect x="25" y="17" width="14" height="6" rx="1" fill="#93c5fd"/><rect x="26" y="8" width="12" height="6" rx="2" fill="#16120f"/><circle cx="20" cy="47" r="5" fill="#334155" ' . $o . '/><circle cx="44" cy="47" r="5" fill="#334155" ' . $o . '/><path d="M10 34h44" stroke="#16120f" stroke-width="2" stroke-dasharray="4 4"/>',
        'caspian-fishing' => '<path d="M6 40c8-4 12 4 20 0s12-4 20 0 10 2 12 0v16H6z" fill="#38bdf8" ' . $o . '/><path d="M44 8v24" ' . $o . '/><path d="M44 32a5 5 0 1 1-5 5" fill="none" ' . $o . '/><path d="M14 30c6-6 16-6 22 0-6 6-16 6-22 0zM36 30l7-5v10z" fill="#fb923c" ' . $o . '/><circle cx="20" cy="29" r="1.6" fill="#16120f"/>',
        'mench'        => '<rect x="8" y="8" width="48" height="48" rx="6" fill="#fff7ed" ' . $o . '/><rect x="8" y="8" width="18" height="18" rx="3" fill="#ef4444" ' . $o . '/><rect x="38" y="8" width="18" height="18" rx="3" fill="#22c55e" ' . $o . '/><rect x="38" y="38" width="18" height="18" rx="3" fill="#facc15" ' . $o . '/><rect x="8" y="38" width="18" height="18" rx="3" fill="#3b82f6" ' . $o . '/><rect x="24" y="24" width="16" height="16" rx="4" fill="#fff" ' . $o . '/><circle cx="28.5" cy="28.5" r="1.8" fill="#16120f"/><circle cx="35.5" cy="35.5" r="1.8" fill="#16120f"/><circle cx="32" cy="32" r="1.8" fill="#16120f"/>',
        'khal-akhar' => '<rect x="8" y="14" width="24" height="34" rx="3" fill="#fff6e0" transform="rotate(-10 20 31)" ' . $o . '/><path d="M20 38c-4-4-7-6-7-10a3.6 3.6 0 0 1 7-1.500 3.600 3.600 0 0 1 7 1.500c0 4-3 6-7 10z" fill="#d6394a" transform="rotate(-10 20 31)"/><path d="M36 30c-3 14 1 26 11 26 9 0 13-8 10-17-2-6-8-10-12-11z" fill="#86c543" ' . $o . '/><circle cx="43" cy="22" r="12" fill="#ffd440" ' . $o . '/><path d="M32 19c-6 0-9 4-7 9 4 0 7-2 8-5z" fill="#f08a4b" ' . $o . '/><circle cx="39" cy="20" r="2.600" fill="#16120f"/><path d="M47 38c6 0 10 5 10 12-6 0-11-3-12-8z" fill="#4c9a3f" ' . $o . '/>',
        'bi-seda' => '<path d="M14 14h36l-5 26a13 13 0 0 1-26 0Z" fill="#19c2b2" ' . $o . '/><path d="M14 14h36" ' . $o . '/><path d="m30 14 5 11-7 7 5 12" fill="none" ' . $o . '/><path d="M24 53h16" ' . $o . '/>',
        'jump-scene' => '<path d="M6 52 34 30v22Z" fill="#f59e0b" ' . $o . '/><circle cx="32" cy="22" r="6.5" fill="#334155" ' . $o . '/><circle cx="52" cy="13" r="6.5" fill="#334155" ' . $o . '/><path d="m32 22 7-10 13 1-9 8Z" fill="#f43f5e" ' . $o . '/><path d="M42 52h16" ' . $o . '/>',
        'laleh-zar' => '<circle cx="27" cy="27" r="17" fill="#dff3ff" ' . $o . '/><path d="m40 40 14 14" stroke="#16120f" stroke-width="9" stroke-linecap="round"/><path d="M15 25c6-3 18-3 24 0" ' . $o . '/><path d="M19 24c1-9 15-9 16 0Z" fill="#8a4b9a" ' . $o . '/>',
        'desert-train' => '<path d="M10 24h26v22H10Z" fill="#b23a48" ' . $o . '/><path d="M36 14h18v32H36Z" fill="#274690" ' . $o . '/><rect x="41" y="20" width="9" height="9" fill="#ffe39a" ' . $o . '/><path d="M15 24v-9h9v9" fill="#56607a" ' . $o . '/><circle cx="19" cy="49" r="6" fill="#94a3b8" ' . $o . '/><circle cx="44" cy="49" r="6" fill="#94a3b8" ' . $o . '/>',
        'simorgh-station' => '<path d="M32 30 6 14l5 24 21 6Z" fill="#477fd0" ' . $o . '/><path d="m32 30 26-16-5 24-21 6Z" fill="#3a6fbd" ' . $o . '/><circle cx="32" cy="34" r="12" fill="#ffce4a" ' . $o . '/><path d="M32 28v12M26 34h12" ' . $o . '/><circle cx="32" cy="13" r="3" fill="#ff5d6c"/>',
        'cheragh' => '<path d="M34 22 60 8v44L34 40Z" fill="#fff0a8"/><rect x="6" y="25" width="22" height="12" rx="3" fill="#64748b" ' . $o . '/><path d="m28 22 10-5v28l-10-5Z" fill="#fbbf24" ' . $o . '/><circle cx="18" cy="31" r="2.500" fill="#fff"/>',
        'cut-scene' => '<path d="M21 46c-6 1-10 5-13 11 6-3 9-2 12-1 1-4 2-6 5-7Z" fill="#2fb5b0" ' . $o . '/><circle cx="33" cy="30" r="21" fill="#ffc93c" ' . $o . '/><path d="M25 26c0-5 4-8 10-8h13c4 5 6 10 5 16-2 9-9 14-17 14-7 0-11-5-11-11Z" fill="#ffd9b4" ' . $o . '/><path d="M24 24h27" stroke="#5a3420" stroke-width="6" stroke-linecap="round"/><circle cx="36" cy="34" r="2.6" fill="#16120f"/><circle cx="46" cy="34" r="2.6" fill="#16120f"/><path d="M37 41c3 3 6 3 8 0" fill="none" ' . $o . '/><path d="M19 17c3-4 7-5 10-6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
        'ramz-name' => '<rect x="7" y="17" width="50" height="33" rx="5" fill="#f6e7c6" ' . $o . '/><path d="m8 20 24 18 24-18" fill="none" ' . $o . '/><circle cx="32" cy="37" r="9" fill="#c0392b" ' . $o . '/><path d="M32 34v6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
        'ice-caravan'  => '<rect x="8" y="22" width="30" height="24" rx="4" fill="#17c3b2" ' . $o . '/><path d="M38 28h9l8 9v9H38z" fill="#ffd23f" ' . $o . '/><path d="M43 32h4l4 5h-8z" fill="#bff0ff"/><rect x="12" y="13" width="11" height="11" rx="2" fill="#bff0ff" ' . $o . '/><rect x="24" y="13" width="11" height="11" rx="2" fill="#e6faff" ' . $o . '/><circle cx="18" cy="47" r="5.5" fill="#334155" ' . $o . '/><circle cx="46" cy="47" r="5.5" fill="#334155" ' . $o . '/>',
        'server-ping'  => '<circle cx="32" cy="32" r="22" fill="none" stroke="#16120f" stroke-width="9"/><circle cx="32" cy="32" r="22" fill="none" stroke="#334155" stroke-width="5"/><path d="M14 20a22 22 0 0 1 12-9" fill="none" stroke="#22c55e" stroke-width="6" stroke-linecap="round"/><rect x="23" y="22" width="18" height="20" rx="4" fill="#475569" ' . $o . '/><circle cx="28" cy="29" r="1.8" fill="#4ade80"/><circle cx="33" cy="29" r="1.8" fill="#38bdf8"/><rect x="42" y="42" width="14" height="11" rx="3" fill="#38bdf8" ' . $o . '/>',
        'naqqash'      => '<rect x="8" y="10" width="44" height="34" rx="5" fill="#fff" ' . $o . '/><path d="M15 34c5-10 10 2 15-8s9 4 13-4" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/><path d="M40 50 56 22l4 3-16 27-6 2z" fill="#f59e0b" ' . $o . '/>',
        'piano'        => '<rect x="6" y="14" width="52" height="36" rx="6" fill="#fff" ' . $o . '/><path d="M18.5 14v36M31 14v36M43.5 14v36" stroke="#16120f" stroke-width="2.5"/><rect x="14" y="14" width="8" height="20" rx="2" fill="#16120f"/><rect x="39.5" y="14" width="8" height="20" rx="2" fill="#16120f"/><rect x="27" y="14" width="8" height="20" rx="2" fill="#a78bfa" ' . $o . '/>',
        'cinema-quiz'  => '<rect x="8" y="22" width="48" height="32" rx="4" fill="#1e293b" ' . $o . '/><path d="M8 22 12 10l44 0-4 12z" fill="#f8fafc" ' . $o . '/><path d="M20 10l-4 12M32 10l-4 12M44 10l-4 12" stroke="#16120f" stroke-width="5"/><path d="M27 31v14l12-7z" fill="#fb7185" ' . $o . '/>',
        'dice-poker'   => '<rect x="8" y="14" width="28" height="28" rx="6" fill="#fff" ' . $o . ' transform="rotate(-12 22 28)"/><circle cx="16" cy="22" r="3" fill="#16120f"/><circle cx="23" cy="29" r="3" fill="#16120f"/><circle cx="30" cy="36" r="3" fill="#16120f"/><rect x="30" y="24" width="26" height="26" rx="6" fill="#2dd4bf" ' . $o . ' transform="rotate(10 43 37)"/><circle cx="38" cy="31" r="3" fill="#16120f"/><circle cx="48" cy="43" r="3" fill="#16120f"/><circle cx="38" cy="43" r="3" fill="#16120f"/><circle cx="48" cy="31" r="3" fill="#16120f"/>',
        'bug-breaker'  => '<rect x="8" y="10" width="14" height="9" rx="2" fill="#a3e635" ' . $o . '/><rect x="25" y="10" width="14" height="9" rx="2" fill="#f472b6" ' . $o . '/><rect x="42" y="10" width="14" height="9" rx="2" fill="#a3e635" ' . $o . '/><circle cx="34" cy="34" r="6" fill="#fff" ' . $o . '/><rect x="18" y="46" width="28" height="8" rx="4" fill="#94a3b8" ' . $o . '/>',
        'dor' => '<circle cx="32" cy="34" r="21" fill="#fff" ' . $o . '/><path d="M32 34V21M32 34l9 6" fill="none" stroke="#16120f" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="8" r="5" fill="#fbbf24" ' . $o . '/><circle cx="56" cy="34" r="5" fill="#38bdf8" ' . $o . '/><circle cx="32" cy="58" r="5" fill="#fbbf24" ' . $o . '/><circle cx="8" cy="34" r="5" fill="#38bdf8" ' . $o . '/>',
        'style' => '<path d="M32 17v-3a5 5 0 1 0-5-5" fill="none" ' . $o . '/><path d="M32 17 12 28l-4 24 9 2 2-15v17h26V39l2 15 9-2-4-24z" fill="#d59f31" ' . $o . '/><path d="M25 20.500 32 33l7-12.500-7-3.500z" fill="#fff" ' . $o . '/><path d="M32 33v23" ' . $o . '/><path d="M19 41h26" stroke="#1f6453" stroke-width="5"/>',
        'film-duel' => '<rect x="6" y="14" width="36" height="26" rx="5" fill="#38bdf8" ' . $o . '/><rect x="22" y="26" width="36" height="26" rx="5" fill="#fb7185" ' . $o . '/><path d="M36 33v12l10-6z" fill="#fff" ' . $o . '/>',
        'golchin' => '<path d="M22 34h20l-3 22H25z" fill="#f3e3c7" ' . $o . '/><path d="M32 34V22M27 35l-9-12M37 35l9-12" stroke="#16120f" stroke-width="3" stroke-linecap="round"/><path d="M32 4c4 3 5 5 5 8 3-2 6-1 8 1-1 6-6 11-13 11s-12-5-13-11c2-2 5-3 8-1 0-3 1-5 5-8z" fill="#e23b2e" ' . $o . '/><circle cx="15" cy="22" r="8" fill="#ffd23f" ' . $o . '/><circle cx="15" cy="22" r="2.8" fill="#7c4a22"/><circle cx="49" cy="22" r="8" fill="#8f82ee" ' . $o . '/><circle cx="49" cy="22" r="2.8" fill="#ffd23f"/>',
        'rafigh' => '<path d="M10 24h22v18q0 8-8 8h-6q-8 0-8-8z" fill="#d65a31" ' . $o . '/><path d="M10 29H6q-3 0-3 5t3 5h4" fill="none" ' . $o . '/><path d="M34 27h22c0 15-4 23-11 23s-11-8-11-23z" fill="#1f9aa6" ' . $o . '/><path d="M56 31c6-1 6 9-2 10" fill="none" ' . $o . '/><path d="M17 34v1M25 34v1M41 36v1M49 36v1" stroke="#16120f" stroke-width="4" stroke-linecap="round"/><path d="M18 41q3 3 6 0M42 43q3 2 6 0" fill="none" stroke="#16120f" stroke-width="2.6" stroke-linecap="round"/><path d="M19 17q-4-4 0-8M45 19q4-4 0-8M32 15V6" stroke="#ffd23f" stroke-width="4" stroke-linecap="round" fill="none"/>',
        'hokm' => '<rect x="10" y="14" width="26" height="38" rx="4" fill="#fff" ' . $o . ' transform="rotate(-12 23 33)"/><rect x="26" y="12" width="28" height="40" rx="4" fill="#fff" ' . $o . ' transform="rotate(8 40 32)"/><path d="M40 24c-3-5-10-2-8 3 1 3 5 6 7 9 3-2 7-5 8-8 2-5-5-8-7-4z" fill="#ef4444" ' . $o . '/>',
        'pasur' => '<rect x="6" y="8" width="52" height="48" rx="4" fill="#b3202f" ' . $o . '/><path d="M12 14h40v36H12z" fill="none" stroke="#fcd34d" stroke-width="2.5" stroke-dasharray="4 3"/><rect x="16" y="18" width="20" height="28" rx="3" fill="#fff" ' . $o . ' transform="rotate(-10 26 32)"/><rect x="30" y="17" width="20" height="28" rx="3" fill="#fff" ' . $o . ' transform="rotate(9 40 31)"/><path d="M40 22.500a4 4 0 0 0-3.400 6.100 4 4 0 1 0 2.700 6.300L38.500 39h3.800l-1-4.200a4 4 0 1 0 2.300-6.300A4 4 0 0 0 40 22.500z" fill="#16120f"/><path d="M26 26l5 6.500-5 6.500-5-6.500z" fill="#ef4444"/>',
        'panj-dast' => '<rect x="5" y="16" width="20" height="30" rx="2.5" fill="#fff" ' . $o . ' transform="rotate(-24 15 31)"/><rect x="12" y="11" width="20" height="31" rx="2.5" fill="#fff" ' . $o . ' transform="rotate(-12 22 26)"/><rect x="22" y="9" width="20" height="31" rx="2.5" fill="#fff" ' . $o . '/><rect x="32" y="11" width="20" height="31" rx="2.5" fill="#fff" ' . $o . ' transform="rotate(12 42 26)"/><rect x="39" y="16" width="20" height="30" rx="2.5" fill="#0f5c63" ' . $o . ' transform="rotate(24 49 31)"/><path d="M32 17c-3-4.500-9-1.500-7.500 3 1 3 5 5.500 7.500 8 2.500-2.500 6.500-5 7.500-8 1.500-4.500-4.500-7.500-7.500-3z" fill="#e23b2e"/><path d="M32 38c2 5 8 7 8 14a8 8 0 0 1-16 0c0-4 2-5 3-8 1 1.500 2 2.500 3 2.500 1-2.500.500-5 2-8.500z" fill="#ff9d2e" ' . $o . '/>',
        'takhte' => '<rect x="7" y="10" width="50" height="44" rx="5" fill="#92400e" ' . $o . '/><path d="M12 14l5 17 5-17zM24 14l5 17 5-17zM36 50l5-17 5 17zM24 50l5-17 5 17z" fill="#fde68a"/><circle cx="47" cy="21" r="6" fill="#fff" ' . $o . '/><circle cx="17" cy="43" r="6" fill="#16120f" ' . $o . '/>',
        'vazhe' => '<rect x="6" y="20" width="16" height="22" rx="4" fill="#22c55e" ' . $o . '/><rect x="24" y="20" width="16" height="22" rx="4" fill="#fbbf24" ' . $o . '/><rect x="42" y="20" width="16" height="22" rx="4" fill="#94a3b8" ' . $o . '/>',
        'merge' => '<rect x="8" y="8" width="22" height="22" rx="5" fill="#38bdf8" ' . $o . '/><rect x="34" y="8" width="22" height="22" rx="5" fill="#38bdf8" ' . $o . '/><rect x="16" y="34" width="32" height="22" rx="5" fill="#fbbf24" ' . $o . '/><path d="M19 30l8 8M45 30l-8 8" ' . $o . ' fill="none"/>',
        'haft-sang' => '<ellipse cx="32" cy="52" rx="20" ry="6" fill="#94a3b8" ' . $o . '/><ellipse cx="32" cy="43" rx="17" ry="6" fill="#d6b48a" ' . $o . '/><ellipse cx="32" cy="34" rx="14" ry="5" fill="#94a3b8" ' . $o . '/><ellipse cx="32" cy="26" rx="11" ry="5" fill="#d6b48a" ' . $o . '/><circle cx="50" cy="15" r="7" fill="#ef4444" ' . $o . '/>',
        'kashi' => '<rect x="8" y="8" width="48" height="48" rx="6" fill="#0e7490" ' . $o . '/><path d="M32 13l6 13 13 6-13 6-6 13-6-13-13-6 13-6z" fill="#fbbf24" ' . $o . '/><circle cx="32" cy="32" r="5" fill="#fff" ' . $o . '/>',
        'bits'         => '<rect x="8" y="8" width="48" height="48" rx="8" fill="#0f172a" ' . $o . '/><rect x="13" y="13" width="17" height="17" rx="4" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2.5"/><rect x="34" y="13" width="17" height="17" rx="4" fill="#78350f" stroke="#fbbf24" stroke-width="2.5"/><rect x="13" y="34" width="17" height="17" rx="4" fill="#78350f" stroke="#fbbf24" stroke-width="2.5"/><rect x="34" y="34" width="17" height="17" rx="4" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2.5"/><text x="21.5" y="26.5" font-size="12" font-weight="900" text-anchor="middle" fill="#e0f2fe" font-family="monospace">0</text><text x="42.5" y="26.5" font-size="12" font-weight="900" text-anchor="middle" fill="#fef3c7" font-family="monospace">1</text><text x="21.5" y="47.5" font-size="12" font-weight="900" text-anchor="middle" fill="#fef3c7" font-family="monospace">1</text><text x="42.5" y="47.5" font-size="12" font-weight="900" text-anchor="middle" fill="#e0f2fe" font-family="monospace">0</text>',
        'esm-famil'    => '<rect x="12" y="8" width="34" height="46" rx="4" fill="#fff" ' . $o . '/><path d="M18 20h20M18 28h20M18 36h12" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><path d="M40 50l14-26 5 3-14 26-6 3z" fill="#fbbf24" ' . $o . '/>',
    );
    $body = $i[$engine] ?? '<rect x="10" y="18" width="44" height="28" rx="12" fill="#e2e8f0" ' . $o . '/><circle cx="22" cy="32" r="4" fill="#16120f"/><circle cx="42" cy="28" r="3" fill="#ef4444"/><circle cx="46" cy="35" r="3" fill="#22c55e"/>';
    return '<svg class="gc-ico shrink-0" width="44" height="44" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' . $body . '</svg>';
}
