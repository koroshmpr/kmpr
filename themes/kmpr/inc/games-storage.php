<?php
/**
 * «بازی‌ها › حافظه و بکاپ»: how much room the players' data takes, its ceiling, and daily backups of the database.
 *
 * Ceiling (option kmpr_store: cap, MB): counts the game tables + the players' user meta.
 *   ≥ 80 %  → the owner is told once a week, the hourly cleanup becomes stricter for GUESTS.
 *   ≥ 100 % → no rows for guests the server has not seen before (they still play; the record stays in their browser).
 *   Members (people with an account) are never cleaned away and always saved.
 *
 * Backups: every day one .sql.gz of the whole database (without the firewall's logs, sessions and transients), written row by
 * row, one statement per line. Kept: `daily` newest + one per week for `weekly` weeks, inside `bk_cap` MB, never fewer than 2.
 * Folder wp-content/kmpr-backups-{random}/ (closed by .htaccess, random file names, not in git: THE REPO IS PUBLIC).
 * Restore: every table is first filled beside the live one (…_kr) and swapped in one RENAME; a failure changes nothing.
 * A copy on the same host does not survive the host: the screen counts the days since the last download.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_BK_END = '-- kmpr-backup-complete';

function kmpr_store_opt($k = null)
{
    $o = array_merge(array('cap' => 150, 'bk_on' => 1, 'daily' => 7, 'weekly' => 4, 'bk_cap' => 250, 'remind' => 14, 'host' => 2048), (array) get_option('kmpr_store', array()));
    return $k === null ? $o : $o[$k];
}

/* =========================================================================
 * Usage and ceiling
 * ====================================================================== */

/** User meta that belongs to the game center (everything of a member that is not WordPress's own). */
function kmpr_store_meta_where()
{
    return "(meta_key LIKE 'kmpr\\_%' OR meta_key LIKE '\\_kmpr\\_%')";
}

/** {tables: name → {rows, bytes}, meta, total, cap, part 0…}; measured at most every 10 minutes. */
function kmpr_store_usage($fresh = false)
{
    global $wpdb;
    $u = $fresh ? false : get_transient('kmpr_store_usage');
    if (!is_array($u)) {
        $quiet = $wpdb->suppress_errors(true);
        $wpdb->query('SET SESSION information_schema_stats_expiry = 0'); // MySQL 8 answers from yesterday otherwise; MariaDB does not know it
        $wpdb->suppress_errors($quiet);
        $rows = $wpdb->get_results($wpdb->prepare(
            'SELECT table_name AS t, table_rows AS r, data_length + index_length AS b FROM information_schema.TABLES WHERE table_schema = %s AND table_name LIKE %s ORDER BY 3 DESC',
            DB_NAME,
            $wpdb->esc_like($wpdb->prefix . 'kmpr_') . '%'
        ), ARRAY_A);
        $u = array('tables' => array(), 'total' => 0);
        foreach ((array) $rows as $r) {
            $u['tables'][substr($r['t'], strlen($wpdb->prefix . 'kmpr_'))] = array('rows' => (int) $r['r'], 'bytes' => (int) $r['b']);
            $u['total'] += (int) $r['b'];
        }
        $m             = $wpdb->get_row("SELECT COUNT(DISTINCT user_id) c, COALESCE(SUM(LENGTH(meta_value) + LENGTH(meta_key) + 40), 0) b FROM {$wpdb->usermeta} WHERE " . kmpr_store_meta_where(), ARRAY_A); // phpcs:ignore
        $u['meta']     = array('rows' => (int) $m['c'], 'bytes' => (int) $m['b']);
        $u['total']   += (int) $m['b'];
        $u['db']       = (int) $wpdb->get_var($wpdb->prepare('SELECT SUM(data_length + index_length) FROM information_schema.TABLES WHERE table_schema = %s', DB_NAME));
        set_transient('kmpr_store_usage', $u, 10 * MINUTE_IN_SECONDS);
    }
    $u['cap']  = max(20, (int) kmpr_store_opt('cap')) * MB_IN_BYTES;
    $u['part'] = $u['total'] / $u['cap'];
    return $u;
}

/** Full, and this visitor is a guest the server does not know yet: nothing new is stored for them. */
function kmpr_store_blocks($pid)
{
    global $wpdb;
    if (get_current_user_id() || get_option('kmpr_store_full') !== '1') {
        return false;
    }
    return !$wpdb->get_var($wpdb->prepare('SELECT 1 FROM ' . kmpr_games_players_table() . ' WHERE player_id = %s', $pid)); // phpcs:ignore
}

/** SQL: the player ids of members, whatever happens these stay. */
function kmpr_store_members_sql()
{
    global $wpdb;
    return "SELECT meta_value FROM {$wpdb->usermeta} WHERE meta_key = 'kmpr_pid'";
}

/** After the ordinary hourly cleanup: look at the ceiling, clean stricter when it comes near. */
function kmpr_store_guard()
{
    global $wpdb;
    $u = kmpr_store_usage(true);
    if ($u['part'] >= 0.8) {
        $st   = kmpr_games_table();
        $pt   = kmpr_games_players_table();
        $mem  = kmpr_store_members_sql();
        $gone = 0;
        // Guests who left long ago first; stops as soon as there is room again.
        foreach (array(array(120, 40), array(60, 20), array(30, 8), array(14, 3)) as list($days, $plays)) {
            $cut   = gmdate('Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS);
            $gone += (int) $wpdb->query($wpdb->prepare("DELETE FROM {$pt} WHERE last_seen_at < %s AND plays_total < %d AND user_id IS NULL AND player_id NOT IN ({$mem})", $cut, $plays)); // phpcs:ignore
            $gone += (int) $wpdb->query($wpdb->prepare("DELETE s FROM {$st} s LEFT JOIN {$pt} p ON p.player_id = s.player_id WHERE p.player_id IS NULL AND s.user_id IS NULL AND s.last_played_at < %s AND s.player_id NOT IN ({$mem})", $cut)); // phpcs:ignore
            if ($gone) {
                $wpdb->query("OPTIMIZE TABLE {$st}, {$pt}"); // phpcs:ignore -- gives the room back to the disk
            }
            $u = kmpr_store_usage(true);
            if ($u['part'] < 0.7) {
                break;
            }
        }
        if ($u['part'] >= 0.8) {
            kmpr_store_tell('cap', 'حافظه‌ی بازی‌های کاربران ' . kmpr_store_fa(round($u['part'] * 100)) . '٪ پر شده است (' . kmpr_store_size($u['total']) . ' از ' . kmpr_store_size($u['cap']) . '). هاست را ارتقا بده یا سقف را از «بازی‌ها › حافظه و بکاپ» بیشتر کن.');
        }
    }
    $full = $u['part'] >= 1 ? '1' : '0';
    if (get_option('kmpr_store_full', '0') !== $full) {
        update_option('kmpr_store_full', $full, true);
    }
    return $u;
}
add_action('kmpr_games_cleanup', 'kmpr_store_guard', 90);

/** A message to the owner's own bot, at most once a week for the same reason. */
function kmpr_store_tell($why, $text)
{
    $k = 'kmpr_store_told_' . $why;
    if (get_transient($k) || !function_exists('kmpr_tg_send')) {
        return;
    }
    set_transient($k, 1, WEEK_IN_SECONDS);
    kmpr_owner_news('trouble', 'حافظه و بکاپ', $text, 'arcade/', 'store');
    kmpr_tg_send('<b>حافظه و بکاپ</b>' . "\n" . esc_html($text));
}

function kmpr_store_fa($n)
{
    return function_exists('kmpr_fa_num') ? kmpr_fa_num((string) $n) : (string) $n;
}

function kmpr_store_size($b)
{
    $u = $b >= GB_IN_BYTES ? array(GB_IN_BYTES, 'گیگابایت') : ($b >= MB_IN_BYTES ? array(MB_IN_BYTES, 'مگابایت') : array(KB_IN_BYTES, 'کیلوبایت'));
    $n = $b / $u[0];
    return kmpr_store_fa(str_replace('.', '٫', (string) round($n, $n < 10 ? 1 : 0))) . ' ' . $u[1];
}

/** Folder sizes of this site, counted once a day by the backup job (never on a page view). */
function kmpr_store_disk()
{
    $sum = function ($dir) {
        $b     = 0;
        $until = microtime(true) + 15;
        try {
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::LEAVES_ONLY, RecursiveIteratorIterator::CATCH_GET_CHILD) as $f) {
                if (!$f->isLink()) {
                    $b += $f->getSize();
                }
                if (microtime(true) > $until) {
                    break;
                }
            }
        } catch (Exception $e) {
            return $b;
        }
        return $b;
    };
    $d = array('site' => $sum(ABSPATH), 'uploads' => $sum(wp_upload_dir()['basedir']), 'at' => time());
    kmpr_bk_closed();
    update_option('kmpr_store_disk', $d, false);
    return $d;
}

/* =========================================================================
 * Backups
 * ====================================================================== */

/** The closed folder; made on first use. '' when it cannot be written. */
function kmpr_bk_dir()
{
    $name = (string) get_option('kmpr_bk_dir', '');
    if (!preg_match('/^kmpr-backups-[a-z0-9]{16}$/', $name)) {
        $found = glob(WP_CONTENT_DIR . '/kmpr-backups-*', GLOB_ONLYDIR); // the option was lost with the database, the files were not
        $name  = $found && preg_match('/^kmpr-backups-[a-z0-9]{16}$/', basename($found[0])) ? basename($found[0]) : 'kmpr-backups-' . strtolower(wp_generate_password(16, false));
        update_option('kmpr_bk_dir', $name, false);
    }
    $dir = WP_CONTENT_DIR . '/' . $name;
    if (!wp_mkdir_p($dir) || !wp_is_writable($dir)) {
        return '';
    }
    if (!file_exists($dir . '/.htaccess')) {
        file_put_contents($dir . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n"); // phpcs:ignore
        file_put_contents($dir . '/index.php', "<?php // closed\n"); // phpcs:ignore
    }
    return $dir;
}

/** Asks this site for a backup by its address: it must refuse. Remembered for the screen (servers without .htaccess). */
function kmpr_bk_closed()
{
    $l = kmpr_bk_list();
    if (!$l) {
        return true;
    }
    $r = wp_remote_head(content_url(get_option('kmpr_bk_dir') . '/' . $l[0]['file']), array('timeout' => 10, 'sslverify' => false));
    if (is_wp_error($r)) {
        return true; // no answer is not an open door
    }
    $s         = (array) get_option('kmpr_bk_state', array());
    $s['open'] = wp_remote_retrieve_response_code($r) === 200 ? 1 : 0;
    update_option('kmpr_bk_state', $s, false);
    return !$s['open'];
}

/** Newest first: [{file, bytes, at, kind auto|hand|before}] */
function kmpr_bk_list()
{
    $dir = kmpr_bk_dir();
    $out = array();
    foreach ($dir ? (array) glob($dir . '/kmpr-*.sql.gz') : array() as $f) {
        if (preg_match('/^kmpr-(\d{8}-\d{6})-(auto|hand|before)-[a-z0-9]{10}\.sql\.gz$/', basename($f), $m)) {
            $out[] = array('file' => basename($f), 'bytes' => (int) filesize($f), 'at' => (int) DateTime::createFromFormat('Ymd-His', $m[1], new DateTimeZone('UTC'))->getTimestamp(), 'kind' => $m[2]);
        }
    }
    usort($out, fn($a, $b) => $b['at'] <=> $a['at']);
    return $out;
}

/** Tables worth keeping: everything of this site but logs, queues and sessions that fill themselves again. */
function kmpr_bk_tables()
{
    global $wpdb;
    $p   = preg_quote($wpdb->prefix, '/');
    $out = array();
    foreach ((array) $wpdb->get_results("SHOW FULL TABLES LIKE '" . $wpdb->esc_like($wpdb->prefix) . "%'", ARRAY_N) as $r) { // phpcs:ignore
        if ($r[1] === 'BASE TABLE' && !preg_match('/^' . $p . '(wf|actionscheduler_|woocommerce_sessions$|wc_product_meta_lookup$|kmpr_draw_)/i', $r[0]) && !preg_match('/_(kr|kro)$/', $r[0])) {
            $out[] = $r[0];
        }
    }
    return $out;
}

/**
 * Writes one backup. Returns {ok, file?, bytes?, message?}. Rows are streamed: memory stays flat however large the tables are.
 */
function kmpr_bk_make($kind = 'auto')
{
    global $wpdb;
    $dir = kmpr_bk_dir();
    if (!$dir) {
        return kmpr_bk_done(false, 'پوشه‌ی بکاپ ساخته نشد؛ دسترسی نوشتن wp-content را بررسی کن.');
    }
    if (!function_exists('gzopen') || !($wpdb->dbh instanceof mysqli)) {
        return kmpr_bk_done(false, 'این هاست افزونه‌ی zlib یا mysqli را ندارد.');
    }
    if (!add_option('kmpr_bk_lock', time(), '', false)) {
        if (time() - (int) get_option('kmpr_bk_lock') < 15 * MINUTE_IN_SECONDS) {
            return array('ok' => false, 'busy' => true, 'message' => 'یک بکاپ همین حالا در حال ساخت است.');
        }
        update_option('kmpr_bk_lock', time(), false);
    }
    ignore_user_abort(true);
    if (function_exists('set_time_limit')) {
        @set_time_limit(300); // phpcs:ignore
    }
    foreach ((array) glob($dir . '/*.part') as $old) {
        wp_delete_file($old);
    }
    $tables = kmpr_bk_tables();
    $name   = 'kmpr-' . gmdate('Ymd-His') . '-' . $kind . '-' . strtolower(wp_generate_password(10, false)) . '.sql.gz';
    $tmp    = $dir . '/' . $name . '.part';
    $db     = $wpdb->dbh;
    $gz     = gzopen($tmp, 'wb6');
    $err    = $gz ? '' : 'فایل بکاپ ساخته نشد.';
    $put    = function ($s) use ($gz, &$err) {
        if ($err === '' && gzwrite($gz, $s) !== strlen($s)) {
            $err = 'فضای هاست پر است.';
        }
    };
    if ($gz) {
        $put('-- KMPR ' . home_url() . ' ' . gmdate('Y-m-d H:i:s') . " UTC\n-- prefix {$wpdb->prefix}\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\nSET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\n");
        $wpdb->query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $wpdb->query('START TRANSACTION WITH CONSISTENT SNAPSHOT'); // every table as it was at one moment
        foreach ($tables as $t) {
            $create = $wpdb->get_row("SHOW CREATE TABLE `{$t}`", ARRAY_N); // phpcs:ignore
            $types  = array();
            foreach ((array) $wpdb->get_results("SHOW COLUMNS FROM `{$t}`", ARRAY_A) as $c) { // phpcs:ignore
                $types[] = preg_match('/int|decimal|float|double/i', $c['Type']) ? 'n' : (preg_match('/blob|binary|bit/i', $c['Type']) ? 'x' : 's');
            }
            if (!$create || !$types) {
                $err = 'جدول ' . $t . ' خوانده نشد.';
                break;
            }
            $put("DROP TABLE IF EXISTS `{$t}`;\n" . preg_replace('/\s*\n\s*/', ' ', $create[1]) . ";\n");
            $where = $t === $wpdb->options ? " WHERE option_name NOT LIKE '\\_transient\\_%' AND option_name NOT LIKE '\\_site\\_transient\\_%' AND option_name <> 'kmpr_bk_lock'" : '';
            $res   = mysqli_query($db, "SELECT * FROM `{$t}`{$where}", MYSQLI_USE_RESULT); // phpcs:ignore
            if (!$res) {
                $err = 'جدول ' . $t . ' خوانده نشد.';
                break;
            }
            $line = '';
            while ($err === '' && ($row = mysqli_fetch_row($res))) { // phpcs:ignore
                $v = array();
                foreach ($row as $i => $x) {
                    $v[] = $x === null ? 'NULL' : ($types[$i] === 'n' ? $x : ($types[$i] === 'x' ? ($x === '' ? "''" : '0x' . bin2hex($x)) : "'" . mysqli_real_escape_string($db, $x) . "'")); // phpcs:ignore
                }
                $line .= ($line === '' ? "INSERT INTO `{$t}` VALUES (" : ',(') . implode(',', $v) . ')';
                if (strlen($line) > 200000) {
                    $put($line . ";\n");
                    $line = '';
                }
            }
            if ($err === '' && mysqli_errno($db)) { // phpcs:ignore
                $err = 'خواندن جدول ' . $t . ' نیمه‌کاره ماند.';
            }
            mysqli_free_result($res); // phpcs:ignore
            if ($line !== '') {
                $put($line . ";\n");
            }
            if ($err !== '') {
                break;
            }
        }
        $wpdb->query('COMMIT');
        $put("SET FOREIGN_KEY_CHECKS=1;\n" . KMPR_BK_END . "\n");
        if (!gzclose($gz) && $err === '') {
            $err = 'فضای هاست پر است.';
        }
    }
    if ($err === '' && !kmpr_bk_check($tmp)) {
        $err = 'فایل ساخته‌شده کامل نبود.';
    }
    if ($err === '' && !rename($tmp, $dir . '/' . $name)) { // phpcs:ignore
        $err = 'فایل بکاپ ذخیره نشد.';
    }
    delete_option('kmpr_bk_lock');
    if ($err !== '') {
        wp_delete_file($tmp);
        return kmpr_bk_done(false, $err);
    }
    @chmod($dir . '/' . $name, 0600); // phpcs:ignore
    kmpr_bk_prune();
    return array('file' => $name, 'bytes' => (int) filesize($dir . '/' . $name)) + kmpr_bk_done(true, count($tables) . ' جدول');
}

function kmpr_bk_done($ok, $message)
{
    $s = (array) get_option('kmpr_bk_state', array());
    if ($ok) {
        $s['ok'] = time();
        unset($s['err']);
    } else {
        $s['err'] = array('at' => time(), 'text' => $message);
        kmpr_store_tell('bk', 'بکاپ خودکار ساخته نشد: ' . $message);
    }
    update_option('kmpr_bk_state', $s, false);
    return array('ok' => $ok, 'message' => $message);
}

/** The whole file can be read and ends with the closing line. */
function kmpr_bk_check($path)
{
    $gz = @gzopen($path, 'rb'); // phpcs:ignore
    if (!$gz) {
        return false;
    }
    $tail = '';
    while (!gzeof($gz)) {
        $x = gzread($gz, 262144);
        if ($x === false) {
            break;
        }
        $tail = substr($tail . $x, -64);
    }
    gzclose($gz);
    return substr(rtrim($tail), -strlen(KMPR_BK_END)) === KMPR_BK_END;
}

/** Keeps the newest `daily` files + the newest of each of the last `weekly` weeks; over the ceiling the oldest go, two always stay. */
function kmpr_bk_prune()
{
    $o    = kmpr_store_opt();
    $keep = array();
    $wk   = array();
    foreach (kmpr_bk_list() as $i => $b) {
        $w = gmdate('oW', $b['at']);
        if ($i < max(2, (int) $o['daily']) || (!isset($wk[$w]) && count($wk) <= (int) $o['weekly'])) {
            $keep[] = $b;
        } else {
            wp_delete_file(kmpr_bk_dir() . '/' . $b['file']);
        }
        $wk[$w] = 1;
    }
    $sum = array_sum(array_column($keep, 'bytes'));
    while (count($keep) > 2 && $sum > (int) $o['bk_cap'] * MB_IN_BYTES) {
        $b    = array_pop($keep);
        $sum -= $b['bytes'];
        wp_delete_file(kmpr_bk_dir() . '/' . $b['file']);
    }
}

/** A name from a form → the full path of an existing backup, or ''. */
function kmpr_bk_path($file)
{
    foreach (kmpr_bk_list() as $b) {
        if (hash_equals($b['file'], (string) $file)) {
            return kmpr_bk_dir() . '/' . $b['file'];
        }
    }
    return '';
}

/** Tables of the scope «players»: the game center, accounts, friends and synced progress. */
function kmpr_bk_player_tables($tables)
{
    global $wpdb;
    return array_values(array_filter($tables, fn($t) => $t === $wpdb->users || $t === $wpdb->usermeta || strpos($t, $wpdb->prefix . 'kmpr_') === 0));
}

/**
 * Puts a backup back. $scope: players | all. First a backup of now, then every table is filled beside the live one, then all
 * are exchanged at once.
 */
function kmpr_bk_restore($file, $scope = 'players')
{
    global $wpdb;
    $path = kmpr_bk_path($file);
    if (!$path || !kmpr_bk_check($path)) {
        return array('ok' => false, 'message' => 'این فایل کامل نیست و برگردانده نشد.');
    }
    $keep = $path . '.keep';
    copy($path, $keep); // the backup of now may push this very file out of the folder
    $now = kmpr_bk_make('before');
    if (!$now['ok']) {
        wp_delete_file($keep);
        return array('ok' => false, 'message' => 'اول باید از وضعیت الان بکاپ گرفته می‌شد و نشد: ' . $now['message']);
    }
    if (function_exists('set_time_limit')) {
        @set_time_limit(600); // phpcs:ignore
    }
    ignore_user_abort(true);
    $db   = $wpdb->dbh;
    $gz   = gzopen($keep, 'rb');
    $want = array();
    $err  = '';
    $line = '';
    mysqli_query($db, 'SET FOREIGN_KEY_CHECKS=0'); // phpcs:ignore
    $mode = $wpdb->get_var('SELECT @@SESSION.sql_mode');
    mysqli_query($db, "SET SESSION sql_mode='NO_AUTO_VALUE_ON_ZERO'"); // phpcs:ignore
    while ($err === '' && !gzeof($gz)) {
        $x = gzgets($gz, 1048576);
        if ($x === false) {
            break;
        }
        $line .= $x;
        if (substr($x, -1) !== "\n") {
            continue;
        }
        $sql  = rtrim($line, ";\r\n");
        $line = '';
        if (!preg_match('/^(CREATE TABLE|INSERT INTO) `([A-Za-z0-9_]+)`/', $sql, $m)) {
            continue; // comments, SET, DROP: this function never drops a live table
        }
        $t = $m[2];
        if ($scope !== 'all' && !kmpr_bk_player_tables(array($t))) {
            continue;
        }
        if (strpos($t, $wpdb->prefix) !== 0 || strlen($t) > 60) {
            $err = 'این بکاپ مال سایت دیگری است.';
            break;
        }
        if ($m[1] === 'CREATE TABLE') {
            mysqli_query($db, "DROP TABLE IF EXISTS `{$t}_kr`"); // phpcs:ignore
            $want[] = $t;
        }
        $sql = $m[1] . " `{$t}_kr`" . substr($sql, strlen($m[0]));
        if (!in_array($t, $want, true) || !mysqli_query($db, $sql)) { // phpcs:ignore
            $err = 'جدول ' . $t . ' برنگشت: ' . mysqli_error($db); // phpcs:ignore
        }
    }
    gzclose($gz);
    wp_delete_file($keep);
    if ($err === '' && !in_array($wpdb->users, $want, true)) {
        $err = 'در این بکاپ جدول کاربران نبود.';
    }
    if ($err === '' && !$wpdb->get_var("SELECT COUNT(*) FROM `{$wpdb->users}_kr`")) { // phpcs:ignore
        $err = 'جدول کاربران این بکاپ خالی است.';
    }
    if ($err === '') {
        $swap = array();
        foreach ($want as $t) {
            mysqli_query($db, "DROP TABLE IF EXISTS `{$t}_kro`"); // phpcs:ignore
            if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($t))) === $t) {
                $swap[] = "`{$t}` TO `{$t}_kro`";
            }
            $swap[] = "`{$t}_kr` TO `{$t}`";
        }
        if (!mysqli_query($db, 'RENAME TABLE ' . implode(', ', $swap))) { // phpcs:ignore
            $err = 'جابه‌جایی جدول‌ها انجام نشد: ' . mysqli_error($db); // phpcs:ignore
        }
    }
    foreach ($want as $t) {
        mysqli_query($db, "DROP TABLE IF EXISTS `{$t}_kr`, `{$t}_kro`"); // phpcs:ignore
    }
    mysqli_query($db, "SET SESSION sql_mode='" . mysqli_real_escape_string($db, (string) $mode) . "'"); // phpcs:ignore
    mysqli_query($db, 'SET FOREIGN_KEY_CHECKS=1'); // phpcs:ignore
    wp_cache_flush();
    if ($err !== '') {
        return array('ok' => false, 'message' => $err . ' هیچ‌چیز سایت عوض نشد.');
    }
    $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '\\_transient\\_kmpr\\_%' OR option_name LIKE '\\_transient\\_timeout\\_kmpr\\_%'"); // phpcs:ignore -- ranks and counts of before
    delete_option('kmpr_bk_lock');
    return array('ok' => true, 'message' => count($want) . ' جدول برگشت. اگر لازم شد، بکاپِ «قبل از برگرداندن» بالای فهرست است.');
}

/* ---------- daily job ---------- */

add_action('init', function () {
    $next = wp_next_scheduled('kmpr_bk_daily');
    if (kmpr_store_opt('bk_on') && !$next) {
        wp_schedule_event((new DateTime('tomorrow 04:30', wp_timezone()))->getTimestamp(), 'daily', 'kmpr_bk_daily'); // the quiet hour
    } elseif (!kmpr_store_opt('bk_on') && $next) {
        wp_clear_scheduled_hook('kmpr_bk_daily');
    }
});

add_action('kmpr_bk_daily', function () {
    $o = kmpr_store_opt();
    $r = kmpr_bk_make('auto');
    kmpr_store_disk();
    $down = (int) (((array) get_option('kmpr_bk_state', array()))['down'] ?? 0);
    if (!empty($r['ok']) && $o['remind'] && time() - $down > (int) $o['remind'] * DAY_IN_SECONDS) {
        kmpr_store_tell('down', $down ? 'مدتی است بکاپ سایت را روی کامپیوتر خودت نگرفته‌ای. از «بازی‌ها › حافظه و بکاپ» یک نسخه دانلود کن تا اگر هاست مشکلی پیدا کرد، اطلاعات کاربران بماند.' : 'بکاپ خودکار روشن است، ولی هنوز نسخه‌ای روی کامپیوتر خودت نداری. از «بازی‌ها › حافظه و بکاپ» یکی دانلود کن.');
    }
});

/* =========================================================================
 * Screen
 * ====================================================================== */

function kmpr_store_url($args = array())
{
    return add_query_arg(array('post_type' => 'game', 'page' => 'kmpr-storage') + $args, admin_url('edit.php'));
}

add_action('admin_menu', function () {
    add_submenu_page('edit.php?post_type=game', 'حافظه و بکاپ', 'حافظه و بکاپ', 'manage_options', 'kmpr-storage', 'kmpr_store_screen');
}, 30);

function kmpr_store_back($ok, $msg)
{
    kmpr_ui_flash('store', $msg, $ok);
    wp_safe_redirect(kmpr_store_url());
    exit;
}

add_action('admin_post_kmpr_store', function () {
    if (!current_user_can('manage_options')) {
        wp_die('دسترسی ندارید.', '', array('response' => 403));
    }
    check_admin_referer('kmpr_store');
    $in   = wp_unslash($_POST);
    $do   = (string) ($in['do'] ?? '');
    $file = (string) ($in['file'] ?? '');
    if ($do === 'save') {
        $n = fn($k, $min, $max) => max($min, min($max, (int) (function_exists('kmpr_latin_digits') ? kmpr_latin_digits((string) ($in[$k] ?? 0)) : ($in[$k] ?? 0))));
        update_option('kmpr_store', array('cap' => $n('cap', 20, 5000), 'host' => $n('host', 100, 500000), 'bk_on' => empty($in['bk_on']) ? 0 : 1, 'daily' => $n('daily', 2, 30), 'weekly' => $n('weekly', 0, 26), 'bk_cap' => $n('bk_cap', 20, 5000), 'remind' => $n('remind', 0, 90)), true);
        delete_transient('kmpr_store_told_cap');
        kmpr_store_guard();
        kmpr_bk_prune();
        kmpr_store_back(true, 'ذخیره شد.');
    }
    if ($do === 'clean') {
        $r = kmpr_games_cleanup_run();
        do_action('kmpr_games_cleanup');
        $n = array_sum(array_map('intval', $r));
        kmpr_store_back(true, $n ? 'پاک‌سازی شد: ' . kmpr_store_fa($n) . ' ردیف قدیمی رفت.' : 'چیز اضافه‌ای برای پاک کردن نبود.');
    }
    if ($do === 'make') {
        $r = kmpr_bk_make('hand');
        kmpr_store_disk();
        kmpr_store_back($r['ok'], $r['ok'] ? 'بکاپ ساخته شد (' . kmpr_store_size($r['bytes']) . '). حالا دانلودش کن.' : 'بکاپ ساخته نشد: ' . $r['message']);
    }
    $path = kmpr_bk_path($file);
    if (!$path) {
        kmpr_store_back(false, 'این بکاپ دیگر نیست.');
    }
    if ($do === 'down') {
        $s         = (array) get_option('kmpr_bk_state', array());
        $s['down'] = time();
        update_option('kmpr_bk_state', $s, false);
        while (ob_get_level()) {
            ob_end_clean();
        }
        nocache_headers();
        header('Content-Type: application/gzip');
        header('Content-Disposition: attachment; filename="' . basename($path) . '"');
        header('Content-Length: ' . filesize($path));
        header('X-LiteSpeed-Cache-Control: no-cache');
        readfile($path); // phpcs:ignore
        exit;
    }
    if ($do === 'del') {
        if (count(kmpr_bk_list()) <= 1) {
            kmpr_store_back(false, 'این تنها بکاپ است؛ اول یکی تازه بساز.');
        }
        wp_delete_file($path);
        kmpr_store_back(true, 'بکاپ پاک شد.');
    }
    if ($do === 'back') {
        if (trim((string) ($in['sure'] ?? '')) !== 'برگردان') {
            kmpr_store_back(false, 'برای برگرداندن باید کلمه‌ی «برگردان» را بنویسی؛ هیچ‌چیز عوض نشد.');
        }
        $r = kmpr_bk_restore($file, ($in['scope'] ?? '') === 'all' ? 'all' : 'players');
        kmpr_store_back($r['ok'], $r['message']);
    }
    kmpr_store_back(false, 'کاری انتخاب نشد.');
});

/** How long ago, in simple words. */
function kmpr_store_ago($t)
{
    $m = (int) round((time() - $t) / 60);
    if (!$t || $m < 2) {
        return $t ? 'همین حالا' : 'هنوز هیچ‌وقت';
    }
    return kmpr_store_fa($m < 60 ? $m : ($m < 1440 ? round($m / 60) : round($m / 1440))) . ($m < 60 ? ' دقیقه' : ($m < 1440 ? ' ساعت' : ' روز')) . ' پیش';
}

function kmpr_store_screen()
{
    $o     = kmpr_store_opt();
    $u     = kmpr_store_usage(true);
    $list  = kmpr_bk_list();
    $s     = (array) get_option('kmpr_bk_state', array());
    $disk  = (array) get_option('kmpr_store_disk', array());
    $part  = min(100, max(0.4, $u['part'] * 100));
    $state = $u['part'] >= 1 ? 'bad' : ($u['part'] >= 0.8 ? 'warn' : 'ok');
    $bytes = array_sum(array_column($list, 'bytes'));
    $down  = (int) ($s['down'] ?? 0);
    $old   = !$list || time() - $list[0]['at'] > 3 * DAY_IN_SECONDS;
    $btn   = function ($do, $label, $file = '', $class = 'button', $confirm = '') {
        return '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="display:inline-block;margin:0"><input type="hidden" name="action" value="kmpr_store"><input type="hidden" name="do" value="' . esc_attr($do) . '"><input type="hidden" name="file" value="' . esc_attr($file) . '">' . wp_nonce_field('kmpr_store', '_wpnonce', true, false) . '<button class="' . esc_attr($class) . '"' . ($confirm ? ' data-confirm="' . esc_attr($confirm) . '"' : '') . '>' . esc_html($label) . '</button></form>';
    };
    kmpr_ui_open('حافظه و بکاپ', 'اطلاعات کاربران چقدر جا گرفته، تا کجا اجازه دارد بزرگ شود، و نسخه‌ی پشتیبان سایت.', $btn('make', 'بکاپ همین الان', '', 'button button-primary'));
    echo '<style>.kmpr-ui .widefat th,.kmpr-ui .widefat td{text-align:right;vertical-align:middle}.kmpr-ui summary{cursor:pointer;min-height:36px;line-height:36px;font-weight:700}</style>';
    kmpr_ui_flash_print('store');
    if (!empty($s['err'])) {
        echo kmpr_ui_note('آخرین بکاپ ساخته نشد (' . esc_html(kmpr_store_ago($s['err']['at'])) . '): ' . esc_html($s['err']['text']), 'bad', 'warn'); // phpcs:ignore
    }
    if (!empty($s['open'])) {
        echo kmpr_ui_note('پوشه‌ی بکاپ روی این سرور بسته نیست: کسی که نشانی کامل فایل را بداند می‌تواند بگیردش (نام فایل‌ها تصادفی است). از پشتیبان هاست بخواه دسترسی به پوشه‌ی kmpr-backups را ببندد.', 'bad', 'warn'); // phpcs:ignore
    }
    if (time() - $down > 30 * DAY_IN_SECONDS) {
        echo kmpr_ui_note('بکاپ‌ها روی همین هاست‌اند. اگر خود هاست خراب شود، آن‌ها هم می‌روند؛ هر چند وقت یک بار یکی را روی کامپیوترت دانلود کن.', 'warn', 'warn'); // phpcs:ignore
    }
    $site = (int) ($disk['site'] ?? 0) + (int) $u['db'];
    kmpr_ui_tiles(array(
        array('اطلاعات کاربران و بازی‌ها', kmpr_store_size($u['total']), $state, kmpr_store_fa(round($u['part'] * 100, $u['part'] < 0.1 ? 1 : 0)) . '٪ از سقف ' . kmpr_store_size($u['cap'])),
        array('کاربرانی که حساب دارند', kmpr_ui_n($u['meta']['rows']), null, 'هر نفر حدود ' . kmpr_store_size($u['meta']['rows'] ? $u['meta']['bytes'] / $u['meta']['rows'] : 0)),
        array('آخرین بکاپ', $list ? kmpr_store_ago($list[0]['at']) : 'ندارد', $o['bk_on'] ? ($old ? 'warn' : 'ok') : 'bad', kmpr_ui_n(count($list)) . ' نسخه، ' . kmpr_store_size($bytes)),
        array('آخرین دانلود', kmpr_store_ago($down), time() - $down > 30 * DAY_IN_SECONDS ? 'warn' : 'ok', 'نسخه‌ی بیرون از هاست'),
        array('کل این سایت روی هاست', $site > MB_IN_BYTES * 5 && !empty($disk['at']) ? kmpr_store_size($site) : 'فردا حساب می‌شود', null, !empty($disk['at']) ? kmpr_store_fa(round($site / ($o['host'] * MB_IN_BYTES) * 100)) . '٪ هاست، غیر از سایت‌های دیگرش' : 'با اولین بکاپ'),
    ));

    kmpr_ui_card_open(1, 'سقف حافظه', 'از ۸۰٪ به بالا خبرت می‌کند و بازیکن‌های مهمانِ قدیمی را زودتر پاک می‌کند. اگر پر شد، برای مهمانِ تازه چیزی روی سرور ذخیره نمی‌شود (بازی می‌کند و رکوردش در مرورگر خودش می‌ماند). اطلاعات کسی که حساب دارد هیچ‌وقت پاک نمی‌شود.');
    $col = array('ok' => 'var(--ok)', 'warn' => 'var(--warn)', 'bad' => 'var(--bad)')[$state];
    echo '<div role="img" aria-label="' . esc_attr(round($u['part'] * 100, 1) . ' درصد پر') . '" style="height:12px;border-radius:6px;background:var(--soft);overflow:hidden;margin-bottom:12px"><i style="display:block;height:100%;width:' . esc_attr(round($part, 1)) . '%;background:' . esc_attr($col) . '"></i></div>';
    $names = array('game_players' => 'بازیکن‌ها', 'game_scores' => 'امتیازها', 'game_rooms' => 'اتاق‌های آنلاین', 'game_looks' => 'استایل روز', 'game_ratings' => 'ستاره‌ی بازی‌ها', 'game_secrets' => 'بازی‌های مخفی', 'chat' => 'گفت‌وگوی لابی', 'player_env' => 'گوشی و شهر بازیکن‌ها', 'draw_ev' => 'نقاش‌باشی', 'draw_seen' => 'نقاش‌باشی (حضور)');
    echo '<details><summary>ریز حافظه</summary><table class="widefat striped" style="margin:10px 0;max-width:640px"><thead><tr><th>بخش</th><th>تعداد</th><th>حجم</th></tr></thead><tbody>';
    echo '<tr><td>پیشرفت، دوستان و تنظیمات اعضا</td><td>' . esc_html(kmpr_ui_n($u['meta']['rows'])) . ' نفر</td><td>' . esc_html(kmpr_store_size($u['meta']['bytes'])) . '</td></tr>';
    foreach ($u['tables'] as $t => $x) {
        echo '<tr><td>' . esc_html($names[$t] ?? $t) . '</td><td>' . esc_html(kmpr_ui_n($x['rows'])) . '</td><td>' . esc_html(kmpr_store_size($x['bytes'])) . '</td></tr>';
    }
    echo '</tbody></table></details><p style="margin:12px 0 0">' . $btn('clean', 'پاک‌سازی همین الان') . '</p>'; // phpcs:ignore
    kmpr_ui_card_close();

    kmpr_ui_card_open(2, 'بکاپ‌ها', 'هر روز حوالی ۴:۳۰ صبح از همه‌ی اطلاعات سایت (کاربران، امتیازها، دوستی‌ها، نوشته‌ها، تنظیمات). عکس‌ها و فایل‌های آپلودشده داخلش نیستند؛ نسخه‌ی آن‌ها را از بکاپ هاست بگیر.');
    if (!$list) {
        echo '<p>هنوز بکاپی نیست؛ با دکمه‌ی بالای صفحه اولی را بساز.</p>';
    } else {
        $kinds = array('auto' => 'خودکار', 'hand' => 'دستی', 'before' => 'قبل از برگرداندن');
        echo '<div style="overflow-x:auto"><table class="widefat striped"><thead><tr><th>زمان</th><th>نوع</th><th>حجم</th><th></th></tr></thead><tbody>';
        foreach ($list as $b) {
            echo '<tr><td>' . esc_html(kmpr_store_ago($b['at'])) . '<br><small>' . esc_html(kmpr_store_fa(wp_date('H:i', $b['at'])) . ' ' . (function_exists('shamsi_date') ? shamsi_date('Y/m/d', $b['at']) : wp_date('Y-m-d', $b['at']))) . '</small></td><td>' . esc_html($kinds[$b['kind']]) . '</td><td>' . esc_html(kmpr_store_size($b['bytes'])) . '</td><td style="text-align:left;white-space:nowrap">' . $btn('down', 'دانلود', $b['file'], 'button button-primary') . ' ' . $btn('del', 'پاک کردن', $b['file'], 'button', 'این بکاپ پاک شود؟') . '</td></tr>'; // phpcs:ignore
        }
        echo '</tbody></table></div>';
        echo '<details style="margin-top:14px"><summary>برگرداندن یک بکاپ</summary>' . kmpr_ui_note('هر چیزی که بعد از آن بکاپ ثبت شده از بین می‌رود. پیش از شروع، از وضعیت الان هم یک نسخه می‌گیرد تا بتوانی برگردی.', 'warn', 'warn'); // phpcs:ignore
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="kmpr_store"><input type="hidden" name="do" value="back">' . wp_nonce_field('kmpr_store', '_wpnonce', true, false); // phpcs:ignore
        $op = '';
        foreach ($list as $b) {
            $op .= '<option value="' . esc_attr($b['file']) . '">' . esc_html(kmpr_store_ago($b['at']) . '، ' . $kinds[$b['kind']]) . '</option>';
        }
        kmpr_ui_field('کدام بکاپ', '<select name="file" id="st-file">' . $op . '</select>', '', 'st-file');
        kmpr_ui_field('چه چیزی برگردد', '<label style="display:block;margin-bottom:6px"><input type="radio" name="scope" value="players" checked> فقط کاربران و بازی‌ها (حساب، امتیاز، دوستی، پیشرفت)</label><label><input type="radio" name="scope" value="all"> کل سایت (نوشته‌ها و تنظیمات هم)</label>');
        kmpr_ui_field('تأیید', '<input type="text" name="sure" id="st-sure" autocomplete="off" placeholder="برگردان">', 'برای اطمینان کلمه‌ی «برگردان» را بنویس.', 'st-sure');
        echo '<p><button class="button">برگرداندن</button></p></form></details>';
    }
    kmpr_ui_card_close();

    kmpr_ui_card_open(3, 'تنظیمات');
    echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="kmpr_store"><input type="hidden" name="do" value="save">' . wp_nonce_field('kmpr_store', '_wpnonce', true, false); // phpcs:ignore
    $num = fn($k, $unit, $min, $max) => '<input type="number" id="st-' . $k . '" name="' . $k . '" value="' . (int) $o[$k] . '" min="' . $min . '" max="' . $max . '" style="width:110px"> ' . esc_html($unit);
    kmpr_ui_field('سقف حافظه‌ی کاربران و بازی‌ها', $num('cap', 'مگابایت', 20, 5000), 'با هاست ۲ گیگابایتی ۱۵۰ مگابایت مناسب است؛ جای ده‌ها هزار بازیکن را دارد.', 'st-cap');
    kmpr_ui_field('حجم هاست', $num('host', 'مگابایت', 100, 500000), 'هاست را که ارتقا دادی این عدد و سقف بالا را بیشتر کن.', 'st-host');
    kmpr_ui_field('بکاپ روزانه', kmpr_ui_switch('bk_on', $o['bk_on'], 'روشن'));
    kmpr_ui_field('چند روز آخر بماند', $num('daily', 'نسخه', 2, 30), '', 'st-daily');
    kmpr_ui_field('و از هر هفته یکی، تا', $num('weekly', 'هفته', 0, 26), '', 'st-weekly');
    kmpr_ui_field('سقف حجم بکاپ‌ها', $num('bk_cap', 'مگابایت', 20, 5000), 'بیشتر که شد قدیمی‌ترین‌ها می‌روند؛ دو نسخه‌ی آخر همیشه می‌ماند.', 'st-bk_cap');
    kmpr_ui_field('یادآوری دانلود', $num('remind', 'روز یک بار', 0, 90), 'با ربات تلگرام خودت. صفر یعنی یادآوری نکن.', 'st-remind');
    echo '<p><button class="button button-primary">ذخیره</button></p></form>';
    kmpr_ui_card_close();
    kmpr_ui_close();
}

/** One line on the dashboard's game screens when something needs the owner. */
add_action('admin_notices', function () {
    if (!current_user_can('manage_options') || (get_current_screen()->post_type ?? '') !== 'game' || ($_GET['page'] ?? '') === 'kmpr-storage') { // phpcs:ignore
        return;
    }
    if (get_option('kmpr_store_full') === '1') {
        echo '<div class="notice notice-error"><p>حافظه‌ی کاربران و بازی‌ها پر شده است. <a href="' . esc_url(kmpr_store_url()) . '">حافظه و بکاپ</a></p></div>';
    }
});
