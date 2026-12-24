<?php
/**
 * Games — admin «بازیکنان» screen (WP_List_Table + per-player detail) and dashboard widget.
 * Reads only the lean counters (players row + per-game counter rows); no activity log exists.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('admin_menu', function () {
    add_submenu_page('edit.php?post_type=game', 'بازیکنان', 'بازیکنان', 'manage_options', 'kmpr-game-players', 'kmpr_game_players_screen');
});

/**
 * Relative + Jalali time.
 */
function kmpr_game_admin_when($mysql_gmt)
{
    if (!$mysql_gmt || strpos($mysql_gmt, '2000-01-01') === 0) {
        return '—';
    }
    $ts  = strtotime($mysql_gmt . ' UTC');
    $abs = function_exists('shamsi_date') ? shamsi_date('Y/m/d H:i', $ts) : wp_date('Y-m-d H:i', $ts);
    return esc_html(human_time_diff($ts, time()) . ' پیش') . '<br><small style="color:#646970">' . esc_html($abs) . '</small>';
}

function kmpr_game_admin_avatar($key, $nick)
{
    $a = kmpr_game_avatar_clean($key);
    $l = mb_substr(trim((string) $nick) ?: '؟', 0, 1);
    return '<span style="display:inline-grid;place-items:center;width:32px;height:32px;border-radius:9px;background:hsl(' . (int) $a['hue'] . ' 70% 45%);color:#fff;font-weight:700">' . esc_html($l) . '</span>';
}

if (is_admin() && !class_exists('WP_List_Table')) {
    require_once ABSPATH . 'wp-admin/includes/class-wp-list-table.php';
}

if (class_exists('WP_List_Table')) {
    class KMPR_Game_Players_Table extends WP_List_Table
    {
        public function __construct()
        {
            parent::__construct(array('singular' => 'player', 'plural' => 'players', 'ajax' => false));
        }

        public function get_columns()
        {
            $cols = array(
                'cb'         => '<input type="checkbox">',
                'nickname'   => 'بازیکن',
                'level'      => 'سطح / XP',
                'record'     => 'برد / باخت / مساوی',
                'plays'      => 'دفعات بازی',
                'favourite'  => 'بازی محبوب',
                'place'      => 'شهر (تقریبی)',
                'device'     => 'دستگاه',
                'last_seen'  => 'آخرین فعالیت',
                'first_seen' => 'اولین بازدید',
                'wp_user'    => 'کاربر وردپرس',
            );
            if (!function_exists('kmpr_env_on') || !kmpr_env_on()) {
                unset($cols['place'], $cols['device']);
            }
            return $cols;
        }

        protected function get_sortable_columns()
        {
            return array('level' => array('xp', true), 'plays' => array('plays_total', true), 'last_seen' => array('last_seen_at', true));
        }

        protected function get_views()
        {
            global $wpdb;
            $pt   = kmpr_games_players_table();
            $cur  = sanitize_key($_GET['view'] ?? ''); // phpcs:ignore
            $c    = $wpdb->get_row("SELECT SUM(plays_total > 0) played, SUM(user_id > 0) members, SUM((user_id IS NULL OR user_id = 0) AND plays_total > 0) guests, SUM(plays_total = 0) idle, COUNT(*) total FROM {$pt}"); // phpcs:ignore
            $base = admin_url('edit.php?post_type=game&page=kmpr-game-players');
            $mk   = function ($key, $label, $n) use ($cur, $base) {
                $url = $key === '' ? $base : add_query_arg('view', $key, $base);
                return '<a href="' . esc_url($url) . '"' . ($cur === $key ? ' class="current" aria-current="page"' : '') . '>' . esc_html($label) . ' <span class="count">(' . esc_html(number_format_i18n((int) $n)) . ')</span></a>';
            };
            return array(
                'played'  => $mk('', 'بازی کرده‌اند', $c->played ?? 0),
                'members' => $mk('members', 'با حساب کاربری', $c->members ?? 0),
                'guests'  => $mk('guests', 'مهمان (بدون حساب)', $c->guests ?? 0),
                'idle'    => $mk('idle', 'فقط سر زده‌اند', $c->idle ?? 0),
                'all'     => $mk('all', 'همه', $c->total ?? 0),
            );
        }

        protected function get_bulk_actions()
        {
            return array('merge' => 'ادغام در یک بازیکن (یک نفرند)', 'delete' => 'حذف بازیکن و رکوردهایش');
        }

        protected function column_cb($item)
        {
            return '<input type="checkbox" name="player[]" value="' . esc_attr($item['player_id']) . '">';
        }

        protected function column_nickname($item)
        {
            $url     = add_query_arg(array('post_type' => 'game', 'page' => 'kmpr-game-players', 'player' => $item['player_id']), admin_url('edit.php'));
            $del     = wp_nonce_url(add_query_arg(array('action' => 'kmpr_game_player_delete', 'player' => $item['player_id']), admin_url('admin-post.php')), 'kmpr_game_player_delete_' . $item['player_id']);
            $actions = array(
                'view'   => '<a href="' . esc_url($url) . '">جزئیات</a>',
                'delete' => '<a href="' . esc_url($del) . '" style="color:#b32d2e" onclick="return confirm(\'بازیکن و رکوردهایش حذف شود؟\')">حذف</a>',
            );
            $name = $item['nickname'] !== '' ? $item['nickname'] : '(بدون نام)';
            return '<span style="display:flex;gap:10px;align-items:center">' . kmpr_game_admin_avatar($item['avatar'], $name) . '<span><strong><a href="' . esc_url($url) . '">' . esc_html($name) . '</a></strong><br><code style="font-size:11px">' . esc_html(substr($item['player_id'], 0, 8)) . '</code></span></span>' . $this->row_actions($actions);
        }

        protected function column_default($item, $col)
        {
            switch ($col) {
                case 'level':
                    $l = kmpr_game_level($item['xp']);
                    return esc_html('سطح ' . number_format_i18n($l['level']) . ' · ' . number_format_i18n($item['xp']) . ' XP');
                case 'record':
                    return esc_html(number_format_i18n($item['wins']) . ' / ' . number_format_i18n($item['losses']) . ' / ' . number_format_i18n($item['draws']));
                case 'plays':
                    return esc_html(number_format_i18n($item['plays_total']));
                case 'favourite':
                    return $item['fav_game'] ? esc_html(get_the_title($item['fav_game']) . ' (' . number_format_i18n($item['fav_plays']) . ')') : '—';
                case 'place':
                    return esc_html(kmpr_env_place_label($item['env']));
                case 'device':
                    $more = kmpr_env_devices_label($item['env']);
                    return (!empty($item['env']['src']) ? '<strong>از ' . esc_html(kmpr_src_label($item['env']['src'])) . '</strong><br>' : '') . esc_html(kmpr_env_device_label($item['env'])) . ($more !== '' ? '<br><small style="color:#646970">همه: ' . esc_html($more) . '</small>' : '');
                case 'last_seen':
                    return kmpr_game_admin_when($item['last_seen_at']);
                case 'first_seen':
                    return kmpr_game_admin_when($item['first_seen']);
                case 'wp_user':
                    if (!$item['user_id']) {
                        return '—';
                    }
                    $u = get_userdata($item['user_id']);
                    return $u ? '<a href="' . esc_url(get_edit_user_link($u->ID)) . '">' . esc_html($u->display_name) . '</a><br><small style="color:#646970" dir="ltr">' . esc_html($u->user_email) . '</small>' : '—';
            }
            return '';
        }

        public function prepare_items()
        {
            global $wpdb;
            $pt       = kmpr_games_players_table();
            $st       = kmpr_games_table();
            $per_page = 30;
            $paged    = $this->get_pagenum();
            $orderby  = in_array($_GET['orderby'] ?? '', array('xp', 'plays_total', 'last_seen_at'), true) ? $_GET['orderby'] : 'last_seen_at'; // phpcs:ignore
            $order    = strtolower($_GET['order'] ?? 'desc') === 'asc' ? 'ASC' : 'DESC'; // phpcs:ignore
            $search   = isset($_REQUEST['s']) ? sanitize_text_field(wp_unslash($_REQUEST['s'])) : ''; // phpcs:ignore
            $conds    = array();
            if ($search !== '') {
                $conds[] = $wpdb->prepare('nickname LIKE %s', '%' . $wpdb->esc_like($search) . '%');
            }
            $view = sanitize_key($_GET['view'] ?? ''); // phpcs:ignore
            if ($view === 'members') {
                $conds[] = 'user_id > 0';
            } elseif ($view === 'guests') {
                $conds[] = '(user_id IS NULL OR user_id = 0) AND plays_total > 0';
            } elseif ($view === 'idle') {
                $conds[] = 'plays_total = 0';
            } elseif ($view !== 'all') {
                $conds[] = 'plays_total > 0'; // default: people who actually played
            }
            $where = $conds ? 'WHERE ' . implode(' AND ', $conds) : '';
            $total    = (int) $wpdb->get_var("SELECT COUNT(*) FROM {$pt} {$where}"); // phpcs:ignore
            $items    = $wpdb->get_results($wpdb->prepare("SELECT * FROM {$pt} {$where} ORDER BY {$orderby} {$order} LIMIT %d OFFSET %d", $per_page, ($paged - 1) * $per_page), ARRAY_A); // phpcs:ignore
            // Favourite game per player on this page (one query).
            $fav = array();
            if ($items) {
                $ids  = wp_list_pluck($items, 'player_id');
                $in   = implode(',', array_fill(0, count($ids), '%s'));
                $rows = $wpdb->get_results($wpdb->prepare("SELECT player_id, game_id, plays FROM {$st} WHERE player_id IN ({$in}) ORDER BY plays DESC", $ids), ARRAY_A); // phpcs:ignore
                foreach ((array) $rows as $r) {
                    if (!isset($fav[$r['player_id']])) {
                        $fav[$r['player_id']] = $r;
                    }
                }
            }
            $env = function_exists('kmpr_env_rows') && $items ? kmpr_env_rows(wp_list_pluck($items, 'player_id')) : array();
            foreach ($items as &$it) {
                $it['env']       = isset($env[$it['player_id']]) ? (array) $env[$it['player_id']] : null;
                $it['fav_game']  = isset($fav[$it['player_id']]) ? (int) $fav[$it['player_id']]['game_id'] : 0;
                $it['fav_plays'] = isset($fav[$it['player_id']]) ? (int) $fav[$it['player_id']]['plays'] : 0;
            }
            unset($it);
            $this->items           = $items;
            $this->_column_headers = array($this->get_columns(), array(), $this->get_sortable_columns());
            $this->set_pagination_args(array('total_items' => $total, 'per_page' => $per_page, 'total_pages' => (int) ceil($total / $per_page)));
        }

        public function no_items()
        {
            echo 'هنوز بازیکنی ثبت نشده است.';
        }
    }
}

/**
 * Delete players (+ their score/counter rows).
 */
function kmpr_game_delete_players($ids)
{
    global $wpdb;
    $ids = array_values(array_filter(array_map('strtolower', (array) $ids), 'kmpr_game_valid_player'));
    if (!$ids) {
        return 0;
    }
    $in = implode(',', array_fill(0, count($ids), '%s'));
    $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_games_table() . " WHERE player_id IN ({$in})", $ids)); // phpcs:ignore
    $n = (int) $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_games_players_table() . " WHERE player_id IN ({$in})", $ids)); // phpcs:ignore
    do_action('kmpr_players_deleted', $ids);
    delete_transient('kmpr_games_stats');
    delete_transient('kmpr_games_top_players');
    $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_glb_%'"); // phpcs:ignore
    return $n;
}

add_action('admin_post_kmpr_game_player_delete', function () {
    $pid = isset($_GET['player']) ? sanitize_text_field(wp_unslash($_GET['player'])) : '';
    if (!current_user_can('manage_options')) {
        wp_die('دسترسی ندارید.');
    }
    check_admin_referer('kmpr_game_player_delete_' . $pid);
    kmpr_game_delete_players(array($pid));
    wp_safe_redirect(add_query_arg(array('post_type' => 'game', 'page' => 'kmpr-game-players', 'deleted' => 1), admin_url('edit.php')));
    exit;
});

function kmpr_game_players_screen()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    global $wpdb;
    $base = admin_url('edit.php?post_type=game&page=kmpr-game-players');

    // Bulk delete.
    if (isset($_POST['player'], $_POST['_wpnonce']) && (($_POST['action'] ?? '') === 'delete' || ($_POST['action2'] ?? '') === 'delete') && wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_wpnonce'])), 'bulk-players')) { // phpcs:ignore
        $n = kmpr_game_delete_players(array_map('sanitize_text_field', wp_unslash((array) $_POST['player'])));
        echo '<div class="notice notice-success is-dismissible"><p>' . esc_html(number_format_i18n($n)) . ' بازیکن حذف شد.</p></div>';
    }

    // Bulk merge: several ids of one person → one player (scores = best, plays/XP summed).
    if (isset($_POST['player'], $_POST['_wpnonce']) && (($_POST['action'] ?? '') === 'merge' || ($_POST['action2'] ?? '') === 'merge') && wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_wpnonce'])), 'bulk-players') && function_exists('kmpr_players_merge')) { // phpcs:ignore
        $to = kmpr_players_merge(array_map('sanitize_text_field', wp_unslash((array) $_POST['player'])));
        echo is_wp_error($to)
            ? '<div class="notice notice-error is-dismissible"><p>' . esc_html($to->get_error_message()) . '</p></div>'
            : '<div class="notice notice-success is-dismissible"><p>بازیکن‌ها در یک بازیکن ادغام شدند (<code>' . esc_html(substr($to, 0, 8)) . '</code>). دستگاه‌های قبلی هم از این به بعد همین بازیکن حساب می‌شوند.</p></div>';
    }
    // Re-run the per-account clean-up.
    if (isset($_POST['kmpr_unify'], $_POST['_unify']) && wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['_unify'])), 'kmpr_unify') && function_exists('kmpr_players_unify_users')) { // phpcs:ignore
        $n = kmpr_players_unify_users();
        echo '<div class="notice notice-success is-dismissible"><p>' . esc_html(number_format_i18n($n)) . ' حساب که چند بازیکن داشتند یکی شدند.</p></div>';
    }

    $pid = isset($_GET['player']) ? strtolower(sanitize_text_field(wp_unslash($_GET['player']))) : ''; // phpcs:ignore
    if ($pid && kmpr_game_valid_player($pid)) {
        $p = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . kmpr_games_players_table() . ' WHERE player_id = %s', $pid), ARRAY_A); // phpcs:ignore
        $rows = $wpdb->get_results($wpdb->prepare('SELECT game_id, score, plays, created_at, last_played_at FROM ' . kmpr_games_table() . ' WHERE player_id = %s ORDER BY plays DESC', $pid), ARRAY_A); // phpcs:ignore
        echo '<div class="wrap"><h1>' . esc_html($p ? ($p['nickname'] ?: '(بدون نام)') : 'بازیکن') . ' <a class="page-title-action" href="' . esc_url($base) . '">همه بازیکنان</a></h1>';
        if (!$p) {
            echo '<p>بازیکن پیدا نشد.</p></div>';
            return;
        }
        $l = kmpr_game_level($p['xp']);
        echo '<table class="widefat striped" style="max-width:720px;margin:1em 0"><tbody>';
        $info = array(
            'شناسه'               => '<code>' . esc_html($p['player_id']) . '</code>',
            'سطح / XP'            => esc_html('سطح ' . number_format_i18n($l['level']) . ' · ' . number_format_i18n($p['xp']) . ' XP'),
            'بازی آنلاین (ب/ب/م)' => esc_html(number_format_i18n($p['wins']) . ' / ' . number_format_i18n($p['losses']) . ' / ' . number_format_i18n($p['draws'])),
            'کل دفعات بازی'       => esc_html(number_format_i18n($p['plays_total'])),
            'دستاوردها'           => esc_html(number_format_i18n($p['ach_count'])),
            'آخرین فعالیت'        => kmpr_game_admin_when($p['last_seen_at']),
        );
        if (function_exists('kmpr_env_rows')) {
            $e = kmpr_env_rows(array($pid));
            $e = isset($e[$pid]) ? (array) $e[$pid] : null;
            $info['شهر (تقریبی، از IP)'] = esc_html(kmpr_env_place_label($e));
            if (!empty($e['src'])) {
                $info['از کجا آمده'] = esc_html(kmpr_src_label($e['src']));
            }
            $info['دستگاه آخر']          = esc_html(kmpr_env_device_label($e));
            $more                         = kmpr_env_devices_label($e);
            if ($more !== '') {
                $info['همه دستگاه‌ها'] = esc_html($more);
            }
        }
        $info += array(
            'اولین بازدید'        => kmpr_game_admin_when($p['first_seen']),
        );
        foreach ($info as $k => $v) {
            echo '<tr><th style="width:200px">' . esc_html($k) . '</th><td>' . $v . '</td></tr>'; // phpcs:ignore -- values escaped above
        }
        echo '</tbody></table><h2>بازی‌ها</h2><table class="widefat striped" style="max-width:900px"><thead><tr><th>بازی</th><th>دفعات بازی</th><th>بهترین امتیاز</th><th>تاریخ رکورد</th><th>آخرین بازی</th></tr></thead><tbody>';
        if (!$rows) {
            echo '<tr><td colspan="5">هنوز بازی‌ای ثبت نشده است.</td></tr>';
        }
        foreach ((array) $rows as $r) {
            echo '<tr><td>' . esc_html(get_the_title($r['game_id']) ?: '#' . $r['game_id']) . '</td><td>' . esc_html(number_format_i18n($r['plays'])) . '</td><td>' . ((int) $r['score'] > 0 ? esc_html(number_format_i18n($r['score'])) : '—') . '</td><td>' . ((int) $r['score'] > 0 ? kmpr_game_admin_when($r['created_at']) : '—') . '</td><td>' . kmpr_game_admin_when($r['last_played_at']) . '</td></tr>'; // phpcs:ignore
        }
        echo '</tbody></table><p style="color:#646970">تاریخچه کامل، دستاوردها و تنظیمات فقط در مرورگر خود بازیکن نگه‌داری می‌شوند (برای سبک ماندن دیتابیس).</p></div>';
        return;
    }

    $table = new KMPR_Game_Players_Table();
    $table->prepare_items();
    echo '<div class="wrap"><h1 class="wp-heading-inline">بازیکنان</h1><hr class="wp-header-end">';
    if (!empty($_GET['deleted'])) { // phpcs:ignore
        echo '<div class="notice notice-success is-dismissible"><p>بازیکن حذف شد.</p></div>';
    }
    kmpr_games_storage_box();
    echo '<p style="color:#646970;max-width:760px">هر حساب کاربری = یک بازیکن روی همه دستگاه‌ها. اگر یک نفر قبل از ورود با چند مرورگر بازی کرده، ردیف‌هایش را تیک بزن و «ادغام» را بزن؛ امتیازها (بهترین)، دفعات بازی و XP جمع می‌شوند.</p>';
    if (function_exists('kmpr_players_unify_users')) {
        echo '<form method="post" style="margin:0 0 8px">' . wp_nonce_field('kmpr_unify', '_unify', false, false) . '<button class="button" name="kmpr_unify" value="1">یکی کردن بازیکن‌های هر حساب</button></form>';
    }
    $table->views();
    echo '<form method="get"><input type="hidden" name="post_type" value="game"><input type="hidden" name="page" value="kmpr-game-players">';
    if (!empty($_GET['view'])) { // phpcs:ignore
        echo '<input type="hidden" name="view" value="' . esc_attr(sanitize_key($_GET['view'])) . '">'; // phpcs:ignore
    }
    $table->search_box('جستجوی نام مستعار', 'kmpr-player');
    echo '</form><form method="post">';
    $table->display();
    echo '</form>';
    if (function_exists('kmpr_env_on') && kmpr_env_on()) {
        echo '<p style="color:#646970;font-size:12px">شهر از روی IP و روی همین سرور تخمین زده می‌شود (خود IP ذخیره نمی‌شود)؛ استان معمولاً درست است و شهر تقریبی. «فیلترشکن» = ساعت دستگاه به وقت ایران ولی IP خارجی؛ آن‌وقت آخرین شهر واقعی نگه داشته می‌شود. <a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a></p>';
    }
    echo '</div>';
}

/* ---------- dashboard widget ---------- */
add_action('wp_dashboard_setup', function () {
    if (!current_user_can('manage_options')) {
        return;
    }
    wp_add_dashboard_widget('kmpr_games_players_widget', 'بازیکنان امروز / این هفته', function () {
        global $wpdb;
        $pt    = kmpr_games_players_table();
        $st    = kmpr_games_table();
        $day   = gmdate('Y-m-d H:i:s', time() - DAY_IN_SECONDS);
        $week  = gmdate('Y-m-d H:i:s', time() - WEEK_IN_SECONDS);
        $today = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$pt} WHERE last_seen_at >= %s", $day)); // phpcs:ignore
        $wk    = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$pt} WHERE last_seen_at >= %s", $week)); // phpcs:ignore
        $new   = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$pt} WHERE first_seen >= %s", $week)); // phpcs:ignore
        // Approximation from counters: plays of rows active this week.
        $top = $wpdb->get_results($wpdb->prepare("SELECT game_id, SUM(plays) p, COUNT(*) n FROM {$st} WHERE last_played_at >= %s GROUP BY game_id ORDER BY n DESC, p DESC LIMIT 5", $week), ARRAY_A); // phpcs:ignore
        echo '<p style="display:flex;gap:18px;font-size:14px"><span>امروز: <strong>' . esc_html(number_format_i18n($today)) . '</strong></span><span>این هفته: <strong>' . esc_html(number_format_i18n($wk)) . '</strong></span><span>بازیکن جدید هفته: <strong>' . esc_html(number_format_i18n($new)) . '</strong></span></p>';
        echo '<h4 style="margin:12px 0 6px">پرطرفدارترین بازی‌های هفته</h4><ol style="margin:0 1.5em">';
        if (!$top) {
            echo '<li>هنوز بازی‌ای ثبت نشده است.</li>';
        }
        foreach ((array) $top as $t) {
            echo '<li>' . esc_html(get_the_title($t['game_id'])) . ' — ' . esc_html(number_format_i18n($t['n'])) . ' بازیکن فعال</li>';
        }
        echo '</ol>';
        $sum = function_exists('kmpr_env_summary') && kmpr_env_on() ? kmpr_env_summary(30) : null;
        if ($sum && $sum['total']) {
            $pc  = fn($n) => number_format_i18n(round(100 * $n / $sum['total'])) . '٪';
            $lab = array('mobile' => 'موبایل', 'tablet' => 'تبلت', 'desktop' => 'دسکتاپ', 'android' => 'اندروید', 'ios' => 'iOS', 'windows' => 'ویندوز', 'mac' => 'مک', 'linux' => 'لینوکس', 'chromeos' => 'ChromeOS', 'other' => 'دیگر');
            $row = function ($list) use ($pc, $lab) {
                return implode(' · ', array_map(fn($r) => esc_html(($lab[$r['k']] ?? $r['k']) . ' ' . $pc($r['n'])), $list));
            };
            echo '<h4 style="margin:12px 0 6px">بازیکنان ۳۰ روز اخیر (' . esc_html(number_format_i18n($sum['total'])) . ' نفر)</h4>';
            echo '<p style="margin:4px 0">دستگاه: ' . $row($sum['device']) . '</p>'; // phpcs:ignore -- escaped in $row
            echo '<p style="margin:4px 0">سیستم‌عامل: ' . $row($sum['os']) . ' · اپ نصب‌شده ' . esc_html($pc($sum['app'])) . '</p>'; // phpcs:ignore
            echo '<p style="margin:4px 0">استان‌ها: ' . (implode('، ', array_map(fn($r) => esc_html($r['k'] . ' ' . number_format_i18n($r['n'])), $sum['regions'])) ?: '—') . '</p>';
            echo '<p style="margin:4px 0;color:#646970">با فیلترشکن: ' . esc_html($pc($sum['vpn'])) . ' · خارج از ایران: ' . esc_html(number_format_i18n($sum['abroad'])) . ' نفر</p>';
        }
        echo '<p><a href="' . esc_url(admin_url('edit.php?post_type=game&page=kmpr-game-players')) . '">همه بازیکنان</a></p>';
    });
});
