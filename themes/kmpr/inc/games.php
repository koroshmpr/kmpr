<?php
/**
 * Games module: CPT `game` + taxonomy, ACF fields & archive options,
 * player data table, REST API (scores / leaderboards / player stats),
 * admin score manager, asset loading and template helpers.
 *
 * Anti-cheat (kept deliberately simple — it is a portfolio arcade):
 *  - every run starts with POST /games/start which returns an HMAC-signed run token (game + issue time);
 *  - a score must carry a valid, unused token whose age covers the reported duration;
 *  - per-engine caps: max score, max points-per-second and minimum run length;
 *  - honeypot field, per-player and per-IP rate limits (transients), IPs only stored as salted hashes.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

define('KMPR_GAMES_DB_VERSION', '3.0.0');
define('KMPR_GAMES_REWRITE_VERSION', '1.0.0-2');

require_once __DIR__ . '/games-online.php';
require_once __DIR__ . '/games-storage.php'; // wp-admin: ceiling of the players' data, daily database backups, restore
require_once __DIR__ . '/games-admin-players.php';
require_once __DIR__ . '/games-pwa.php';
require_once __DIR__ . '/games-off.php';
require_once __DIR__ . '/games-source.php';
require_once __DIR__ . '/games-sends.php'; // «فرستادن بازی برای دوست»: who sent it, who came
require_once __DIR__ . '/games-bibo.php'; // «دنیای بیبو», his own page
require_once __DIR__ . '/games-me.php'; // «پروفایل من»: the player's page and ranks
require_once __DIR__ . '/games-ranks.php'; // «رتبه‌ها»: the leaderboards, /games/ranks/
require_once __DIR__ . '/games-secrets.php'; // who found and played the secret games
require_once __DIR__ . '/games-dice.php';
require_once __DIR__ . '/games-takhte.php';
require_once __DIR__ . '/games-film-duel.php';
require_once __DIR__ . '/games-style.php';
require_once __DIR__ . '/games-badal.php';
require_once __DIR__ . '/games-sky.php';
require_once __DIR__ . '/games-air-hockey.php'; // two people + the wire; loads games-air-hockey-table.php (two against two)
require_once __DIR__ . '/games-golchin.php';
require_once __DIR__ . '/games-rafigh.php';
require_once __DIR__ . '/games-pasur.php';
require_once __DIR__ . '/games-panj-dast.php';
require_once __DIR__ . '/games-hokm.php'; // rules + two players; loads games-hokm-table.php (four-hand table)
require_once __DIR__ . '/games-mench.php'; // online table of «منچ»
require_once __DIR__ . '/games-khal-akhar.php'; // online table of «خال آخر»
require_once __DIR__ . '/games-texts.php'; // guide/controls text updates for existing game posts
require_once __DIR__ . '/games-feedback.php'; // stars, criticism / suggestions, new-game requests
if (file_exists(__DIR__ . '/games-rooms-extra.php')) {
    require_once __DIR__ . '/games-rooms-extra.php';
}

/* =========================================================================
 * Engines registry (JS modules in javascript/games/engines/*)
 * ====================================================================== */

/**
 * slug => label, max score, max points per second, minimum run length (ms).
 */
function kmpr_game_engines()
{
    return array(
        'korosh-run'   => array('label' => 'کوروش دیباگر (پلتفرمر)', 'max' => 1500000, 'pps' => 1500, 'min_ms' => 8000),
        'jota'         => array('label' => 'سفر فضانورد (JotA)', 'max' => 500000, 'pps' => 900, 'min_ms' => 4000),
        'bug-hunter'   => array('label' => 'شکارچی باگ', 'max' => 200000, 'pps' => 600, 'min_ms' => 4000),
        'type-code'    => array('label' => 'پنجه آتشین', 'max' => 20000, 'pps' => 60, 'min_ms' => 8000),
        'stack-memory' => array('label' => 'حافظه استک', 'max' => 100000, 'pps' => 400, 'min_ms' => 5000),
        'pixel-runner' => array('label' => 'رانر پیکسلی', 'max' => 500000, 'pps' => 600, 'min_ms' => 3000),
        'hex-hunter'   => array('label' => 'معمای رنگ', 'max' => 100000, 'pps' => 600, 'min_ms' => 4000),
        'snake'        => array('label' => 'مار نئونی', 'max' => 100000, 'pps' => 300, 'min_ms' => 3000),
        'sky-shooter'  => array('label' => 'گشنه‌سواران (آنلاین)', 'max' => 500000, 'pps' => 2000, 'min_ms' => 4000, 'online' => true),
        'firewall'     => array('label' => 'فایروال', 'max' => 500000, 'pps' => 700, 'min_ms' => 4000),
        'xo'           => array('label' => 'ایکس‌او (آنلاین)', 'max' => 5000, 'pps' => 400, 'min_ms' => 1500, 'online' => true),
        'rps15'        => array('label' => 'سنگ کاغذ قیچی ۱۵ حالته (آنلاین)', 'max' => 10000, 'pps' => 400, 'min_ms' => 2000, 'online' => true),
        'chess'        => array('label' => 'شطرنج (آنلاین)', 'max' => 20000, 'pps' => 200, 'min_ms' => 8000, 'online' => true),
        'color-race'   => array('label' => 'رنگ‌بازی (آنلاین)', 'max' => 20000, 'pps' => 600, 'min_ms' => 5000, 'online' => true),
        'iran-quiz'    => array('label' => 'ایران‌گرد', 'max' => 60000, 'pps' => 400, 'min_ms' => 8000),
        'haft-sin'     => array('label' => 'سفره هفت‌سین', 'max' => 100000, 'pps' => 500, 'min_ms' => 4000),
        'air-hockey'   => array('label' => 'ایرهاکی (آنلاین)', 'max' => 20000, 'pps' => 400, 'min_ms' => 8000, 'online' => true),
        'penalty'      => array('label' => 'ضربات پنالتی (دو نفره)', 'max' => 10000, 'pps' => 300, 'min_ms' => 8000),
        'basket'       => array('label' => 'پرتاب سه‌امتیازی (چند نفره)', 'max' => 20000, 'pps' => 300, 'min_ms' => 5000),
        'slide-puzzle' => array('label' => 'پازل کشویی', 'max' => 60000, 'pps' => 200, 'min_ms' => 6000),
        'sudoku'       => array('label' => 'سودوکو ۶×۶', 'max' => 100000, 'pps' => 150, 'min_ms' => 4000),
        'hanoi'        => array('label' => 'برج‌های هانوی', 'max' => 60000, 'pps' => 300, 'min_ms' => 5000),
        'tehran-metro' => array('label' => 'کوروش در مترو تهران', 'max' => 200000, 'pps' => 400, 'min_ms' => 3000),
        'qahvechi'     => array('label' => 'قهوه‌چی', 'max' => 150000, 'pps' => 300, 'min_ms' => 5000),
        'debugger'     => array('label' => 'دیباگر', 'max' => 100000, 'pps' => 300, 'min_ms' => 5000),
        'foosball'     => array('label' => 'فوتبال دستی (دو نفره)', 'max' => 20000, 'pps' => 400, 'min_ms' => 8000),
        'esm-famil'    => array('label' => 'اسم‌فامیل سریع', 'max' => 100000, 'pps' => 400, 'min_ms' => 5000),
        'rhythm-code'  => array('label' => 'ریتم کد', 'max' => 300000, 'pps' => 3000, 'min_ms' => 8000),
        'math-sprint'  => array('label' => 'درست یا غلط', 'max' => 120000, 'pps' => 600, 'min_ms' => 5000),
        'tehran-taxi'  => array('label' => 'تاکسی تهران', 'max' => 200000, 'pps' => 400, 'min_ms' => 3000),
        'caspian-fishing' => array('label' => 'ماهیگیری خزر', 'max' => 60000, 'pps' => 300, 'min_ms' => 5000),
        'mench'        => array('label' => 'منچ (آنلاین)', 'max' => 6000, 'pps' => 60, 'min_ms' => 30000, 'online' => true),
        'naqqash'      => array('label' => 'نقاش‌باشی (نقاشی و حدس آنلاین)', 'max' => 20000, 'pps' => 300, 'min_ms' => 5000, 'online' => true),
        'ice-caravan'  => array('label' => 'کاروان یخ', 'max' => 200000, 'pps' => 400, 'min_ms' => 3000),
        'bi-seda' => array('label' => 'بی‌صدا', 'max' => 40000, 'pps' => 900, 'min_ms' => 3000),
        'jump-scene' => array('label' => 'نمای پرش', 'max' => 200000, 'pps' => 900, 'min_ms' => 3000),
        'laleh-zar' => array('label' => 'معماهای خاله ریزبین', 'max' => 150000, 'pps' => 300, 'min_ms' => 3000),
        'desert-train' => array('label' => 'آخرین قطار کویر', 'max' => 300000, 'pps' => 500, 'min_ms' => 3000),
        'simorgh-station' => array('label' => 'ایستگاه سیمرغ', 'max' => 20000, 'pps' => 300, 'min_ms' => 3000),
        'cheragh' => array('label' => 'چراغ‌قوه', 'max' => 40000, 'pps' => 900, 'min_ms' => 3000),
        'cut-scene' => array('label' => 'بدلکار (آنلاین)', 'max' => 200000, 'pps' => 900, 'min_ms' => 3000, 'online' => true),
        'ramz-name' => array('label' => 'رمزنامه', 'max' => 150000, 'pps' => 300, 'min_ms' => 3000),
        'server-ping'  => array('label' => 'پینگ سرور', 'max' => 200000, 'pps' => 600, 'min_ms' => 1500),
        'bits'         => array('label' => 'صفر و یک', 'max' => 30000, 'pps' => 150, 'min_ms' => 8000),
        'cinema-quiz'  => array('label' => 'فیلم‌باز', 'max' => 6000, 'pps' => 300, 'min_ms' => 8000),
        'piano'        => array('label' => 'پیانو', 'max' => 30000, 'pps' => 1500, 'min_ms' => 5000),
        'dice-poker'   => array('label' => 'پوکر تاس (آنلاین)', 'max' => 5000, 'pps' => 400, 'min_ms' => 8000, 'online' => true),
        'bug-breaker'  => array('label' => 'باگ‌شکن', 'max' => 400000, 'pps' => 900, 'min_ms' => 4000),
        'dor' => array('label' => 'دور (دورهمی)', 'max' => 1000, 'pps' => 20, 'min_ms' => 30000),
        'style' => array('label' => 'استایل روز (آنلاین)', 'max' => 800, 'pps' => 500, 'min_ms' => 1000, 'online' => true),
        'film-duel' => array('label' => 'دوئل فیلم (آنلاین)', 'max' => 6000, 'pps' => 200, 'min_ms' => 8000, 'online' => true),
        'golchin' => array('label' => 'گل‌چین (آنلاین)', 'max' => 60000, 'pps' => 30, 'min_ms' => 8000, 'online' => true),
        'rafigh' => array('label' => 'منو می‌شناسی؟ (آنلاین)', 'max' => 10, 'pps' => 1, 'min_ms' => 30000, 'online' => true),
        'hokm' => array('label' => 'حکم (آنلاین)', 'max' => 8000, 'pps' => 90, 'min_ms' => 20000, 'online' => true),
        'pasur' => array('label' => 'پاسور (آنلاین)', 'max' => 5000, 'pps' => 90, 'min_ms' => 20000, 'online' => true),
        'panj-dast' => array('label' => 'دست پنهان (آنلاین)', 'max' => 8000, 'pps' => 60, 'min_ms' => 40000, 'online' => true),
        'khal-akhar' => array('label' => 'خال آخر (آنلاین)', 'max' => 4000, 'pps' => 30, 'min_ms' => 150000, 'online' => true), // the score is only for three minutes alone
        'takhte' => array('label' => 'تخته‌نرد (آنلاین)', 'max' => 8000, 'pps' => 60, 'min_ms' => 40000, 'online' => true),
        'vazhe' => array('label' => 'واژه روز', 'max' => 20000, 'pps' => 200, 'min_ms' => 4000),
        'merge' => array('label' => 'مرج', 'max' => 400000, 'pps' => 900, 'min_ms' => 4000),
        'haft-sang' => array('label' => 'هفت‌سنگ', 'max' => 100000, 'pps' => 400, 'min_ms' => 6000),
        'kashi' => array('label' => 'کاشی‌کار', 'max' => 60000, 'pps' => 300, 'min_ms' => 5000),
    );
}

/**
 * Accent palette (select value => hex + Tailwind-ish names used in templates).
 */
function kmpr_game_accents()
{
    return array(
        'amber'   => array('label' => 'کهربایی', 'hex' => '#f59e0b'),
        'sky'     => array('label' => 'آسمانی', 'hex' => '#38bdf8'),
        'emerald' => array('label' => 'زمردی', 'hex' => '#34d399'),
        'violet'  => array('label' => 'بنفش', 'hex' => '#a78bfa'),
        'rose'    => array('label' => 'صورتی', 'hex' => '#fb7185'),
    );
}

function kmpr_game_difficulties()
{
    return array('easy' => 'آسان', 'medium' => 'متوسط', 'hard' => 'سخت');
}

/* =========================================================================
 * CPT + taxonomy
 * ====================================================================== */
add_action('init', function () {
    register_taxonomy('game_category', 'game', array(
        'labels'            => array(
            'name'          => 'ژانر بازی',
            'singular_name' => 'ژانر',
            'menu_name'     => 'ژانرها',
            'all_items'     => 'همه ژانرها',
            'edit_item'     => 'ویرایش ژانر',
            'add_new_item'  => 'افزودن ژانر',
            'search_items'  => 'جستجوی ژانر',
        ),
        'hierarchical'      => true,
        'public'            => true,
        'show_in_rest'      => true,
        'show_admin_column' => true,
        'rewrite'           => array('slug' => 'games/genre', 'with_front' => false),
    ));

    register_post_type('game', array(
        'labels'        => array(
            'name'               => 'بازی‌ها',
            'singular_name'      => 'بازی',
            'menu_name'          => 'بازی‌ها',
            'add_new'            => 'افزودن بازی',
            'add_new_item'       => 'افزودن بازی جدید',
            'edit_item'          => 'ویرایش بازی',
            'new_item'           => 'بازی جدید',
            'view_item'          => 'مشاهده بازی',
            'view_items'         => 'مشاهده بازی‌ها',
            'search_items'       => 'جستجوی بازی',
            'not_found'          => 'بازی‌ای پیدا نشد',
            'not_found_in_trash' => 'بازی‌ای در زباله‌دان نیست',
            'all_items'          => 'همه بازی‌ها',
            'archives'           => 'آرشیو بازی‌ها',
        ),
        'public'        => true,
        'has_archive'   => 'games',
        'rewrite'       => array('slug' => 'games', 'with_front' => false),
        'menu_icon'     => 'dashicons-games',
        'menu_position' => 22,
        'show_in_rest'  => true,
        'supports'      => array('title', 'editor', 'excerpt', 'thumbnail', 'custom-fields'),
    ));

    // One-time rewrite flush after the CPT is registered.
    if (get_option('kmpr_games_rewrite_flushed') !== KMPR_GAMES_REWRITE_VERSION) {
        flush_rewrite_rules(false);
        update_option('kmpr_games_rewrite_flushed', KMPR_GAMES_REWRITE_VERSION, true);
    }
}, 9);

/* =========================================================================
 * Player data table
 * ====================================================================== */
function kmpr_games_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_game_scores';
}

/**
 * Scores table v2 — ONE row per (game, player): the player's best run + a play counter.
 * v1 → v2 migration (one-time, version-gated): dedupe to best-per-player, sum plays, drop meta/ip_hash.
 */
add_action('init', function () {
    if (get_option('kmpr_games_db_version') === KMPR_GAMES_DB_VERSION) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $table   = kmpr_games_table();
    $charset = $wpdb->get_charset_collate();
    $exists  = $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s', $table)) === $table;

    if ($exists) {
        $cols = $wpdb->get_col("SHOW COLUMNS FROM {$table}"); // phpcs:ignore
        if (!in_array('plays', $cols, true)) {
            $wpdb->query("ALTER TABLE {$table} ADD COLUMN plays int(10) unsigned NOT NULL DEFAULT 1 AFTER duration_ms"); // phpcs:ignore
            // Fold every player's run count into their best row, then delete the other runs.
            $wpdb->query("UPDATE {$table} s JOIN (SELECT game_id, player_id, COUNT(*) c FROM {$table} GROUP BY game_id, player_id) x ON x.game_id = s.game_id AND x.player_id = s.player_id SET s.plays = x.c"); // phpcs:ignore
        }
        $wpdb->query("DELETE s FROM {$table} s JOIN {$table} b ON b.game_id = s.game_id AND b.player_id = s.player_id AND (b.score > s.score OR (b.score = s.score AND b.id < s.id))"); // phpcs:ignore
        foreach (array('meta', 'ip_hash') as $col) {
            if (in_array($col, $cols, true)) {
                $wpdb->query("ALTER TABLE {$table} DROP COLUMN {$col}"); // phpcs:ignore
            }
        }
        foreach (array('player', 'created') as $idx) {
            if ($wpdb->get_var($wpdb->prepare("SHOW INDEX FROM {$table} WHERE Key_name = %s", $idx))) { // phpcs:ignore
                $wpdb->query("ALTER TABLE {$table} DROP INDEX {$idx}"); // phpcs:ignore
            }
        }
    }
    dbDelta("CREATE TABLE {$table} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  game_id bigint(20) unsigned NOT NULL,
  player_id char(36) NOT NULL,
  nickname varchar(32) NOT NULL DEFAULT '',
  score int(10) unsigned NOT NULL DEFAULT 0,
  duration_ms int(10) unsigned NOT NULL DEFAULT 0,
  plays int(10) unsigned NOT NULL DEFAULT 1,
  user_id bigint(20) unsigned NULL DEFAULT NULL,
  created_at datetime NOT NULL,
  last_played_at datetime NOT NULL DEFAULT '2000-01-01 00:00:00',
  PRIMARY KEY  (id),
  UNIQUE KEY game_player (game_id,player_id),
  KEY game_score (game_id,score)
) {$charset};");
    $wpdb->query("UPDATE {$table} SET last_played_at = created_at WHERE last_played_at < '2001-01-01'"); // phpcs:ignore
    update_option('kmpr_games_db_version', KMPR_GAMES_DB_VERSION, true);
}, 5);

/**
 * Storage mode: 'light' (default — bests, leaderboards, XP on the server) or 'local' (browser only).
 */
function kmpr_games_storage_mode()
{
    $v = function_exists('get_field') ? get_field('gs_storage', 'option') : '';
    return $v === 'local' ? 'local' : 'light';
}
function kmpr_games_server_scores()
{
    return kmpr_games_storage_mode() === 'light';
}

/* =========================================================================
 * ACF: per-game fields + archive options page
 * ====================================================================== */
function kmpr_games_defaults()
{
    return array(
        'ga_kicker'        => 'آرکید کوروش',
        'ga_title'         => 'بازی‌هایی که برای سرگرمی و تمرین کد نوشته‌ام',
        'ga_text'          => 'هر بازی را از صفر با جاوااسکریپت خالص و Canvas ساخته‌ام؛ بدون فریم‌ورک سنگین، روان روی موبایل و دسکتاپ. امتیازتان ذخیره می‌شود و می‌توانید اسم‌تان را به جدول برترین‌ها برسانید.',
        'ga_featured'      => 'بازی ویژه',
        'ga_grid_title'    => 'همه بازی‌ها',
        'ga_grid_text'     => 'یکی را انتخاب کنید، رکورد بزنید و دوباره برگردید.',
        'ga_cta_title'     => 'برای کسب‌وکارتان هم چیزی تعاملی می‌خواهید؟',
        'ga_cta_text'      => 'از گیمیفیکیشن کمپین و مسابقه آنلاین تا ابزارهای تعاملی سایت؛ همین دقت را برای پروژه شما هم به کار می‌برم.',
        'ga_cta_btn'       => 'شروع پروژه با من',
        'gs_how_title'     => 'چطور بازی کنم؟',
        'gs_lb_title'      => 'جدول برترین‌ها',
        'gs_tech_title'    => 'پشت صحنه فنی',
        'gs_more_title'    => 'بازی‌های دیگر',
        'gs_privacy'       => 'برای ثبت امتیاز فقط یک نام مستعار می‌خواهم؛ هیچ اطلاعات شخصی ذخیره نمی‌شود.',
    );
}

/**
 * Usage line for the settings page (only queried on that screen).
 */
function kmpr_games_usage_message()
{
    if (!is_admin() || ($_GET['page'] ?? '') !== 'kmpr-games-settings' || !function_exists('kmpr_games_storage_bytes')) { // phpcs:ignore
        return '';
    }
    ob_start();
    kmpr_games_storage_box();
    return ob_get_clean();
}

function kmpr_game_opt($name)
{
    $d = kmpr_games_defaults();
    return function_exists('kmpr_field') ? kmpr_field($name, $d[$name] ?? '', 'option') : ($d[$name] ?? '');
}

add_action('acf/init', function () {
    if (function_exists('acf_add_options_sub_page')) {
        acf_add_options_sub_page(array(
            'page_title'  => 'تنظیمات صفحه بازی‌ها',
            'menu_title'  => 'تنظیمات آرشیو',
            'menu_slug'   => 'kmpr-games-settings',
            'parent_slug' => 'edit.php?post_type=game',
            'capability'  => 'edit_posts',
        ));
    }
});

add_action('acf/include_fields', function () {
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }
    $engines = array();
    foreach (kmpr_game_engines() as $slug => $e) {
        $engines[$slug] = $e['label'];
    }
    $accents = array();
    foreach (kmpr_game_accents() as $k => $a) {
        $accents[$k] = $a['label'];
    }

    $g = function ($key, $name, $label, $type = 'text', $extra = array()) {
        return array_merge(array('key' => 'field_kmpr_game_' . $key, 'name' => $name, 'label' => $label, 'type' => $type), $extra);
    };
    $tab = function ($key, $label) {
        return array('key' => 'field_kmpr_game_' . $key, 'label' => $label, 'type' => 'tab', 'placement' => 'top');
    };

    acf_add_local_field_group(array(
        'key'      => 'group_kmpr_game',
        'title'    => 'تنظیمات بازی',
        'fields'   => array(
            $tab('tab_main', 'بازی'),
            $g('engine', 'game_engine', 'موتور بازی (ماژول JS)', 'select', array('choices' => $engines, 'required' => 1, 'default_value' => 'jota', 'instructions' => 'کدام ماژول جاوااسکریپت در این صفحه اجرا شود.')),
            $g('tagline', 'game_tagline', 'شعار کوتاه', 'text', array('maxlength' => 90)),
            $g('difficulty', 'game_difficulty', 'سختی', 'select', array('choices' => kmpr_game_difficulties(), 'default_value' => 'medium')),
            $g('accent', 'game_accent', 'رنگ شاخص', 'select', array('choices' => $accents, 'default_value' => 'amber')),
            $g('featured', 'game_is_featured', 'بازی ویژه آرشیو', 'true_false', array('ui' => 1)),
            $g('off', 'game_off', 'بسته برای کار فنی', 'true_false', array('ui' => 1, 'instructions' => 'صفحه بازی می‌ماند ولی به‌جای بازی پیام «فعلاً بسته است» نشان می‌دهد و بازی از فهرست‌ها برداشته می‌شود. از پنل هم با کلید «روشن» عوض می‌شود.')),
            $tab('tab_how', 'راهنما'),
            $g('how', 'game_how_to_play', 'چطور بازی کنم؟ (هر خط یک مرحله)', 'textarea', array('rows' => 5, 'new_lines' => '')),
            $g('controls_desktop', 'game_controls_desktop', 'کنترل‌ها در دسکتاپ (هر خط: کلید | کار)', 'textarea', array('rows' => 4, 'new_lines' => '')),
            $g('controls_mobile', 'game_controls_mobile', 'کنترل‌ها در موبایل (هر خط یک مورد)', 'textarea', array('rows' => 3, 'new_lines' => '')),
            $tab('tab_tech', 'فنی'),
            $g('tech', 'game_tech_used', 'تکنولوژی‌ها (هر خط یکی)', 'textarea', array('rows' => 4, 'new_lines' => '')),
            $g('github', 'game_github_url', 'لینک گیت‌هاب', 'url'),
        ),
        'location' => array(array(array('param' => 'post_type', 'operator' => '==', 'value' => 'game'))),
        'position' => 'normal',
    ));

    $d = kmpr_games_defaults();
    $o = function ($name, $label, $type = 'text', $extra = array()) use ($d) {
        return array_merge(array('key' => 'field_kmpr_game_opt_' . $name, 'name' => $name, 'label' => $label, 'type' => $type, 'default_value' => $d[$name] ?? ''), $extra);
    };
    acf_add_local_field_group(array(
        'key'      => 'group_kmpr_game_archive',
        'title'    => 'محتوای صفحه بازی‌ها',
        'fields'   => array(
            array('key' => 'field_kmpr_game_opt_tab1', 'label' => 'هدر آرشیو', 'type' => 'tab'),
            $o('ga_kicker', 'برچسب بالای تیتر'),
            $o('ga_title', 'تیتر اصلی (H1)'),
            $o('ga_text', 'توضیح', 'textarea', array('rows' => 3, 'new_lines' => '')),
            $o('ga_featured', 'برچسب بازی ویژه'),
            $o('ga_grid_title', 'تیتر لیست بازی‌ها'),
            $o('ga_grid_text', 'توضیح لیست بازی‌ها'),
            array('key' => 'field_kmpr_game_opt_tab2', 'label' => 'دعوت به همکاری', 'type' => 'tab'),
            $o('ga_cta_title', 'تیتر'),
            $o('ga_cta_text', 'توضیح', 'textarea', array('rows' => 2, 'new_lines' => '')),
            $o('ga_cta_btn', 'متن دکمه'),
            array('key' => 'field_kmpr_game_opt_tab3', 'label' => 'صفحه هر بازی', 'type' => 'tab'),
            $o('gs_how_title', 'تیتر راهنما'),
            $o('gs_lb_title', 'تیتر جدول برترین‌ها'),
            $o('gs_tech_title', 'تیتر بخش فنی'),
            $o('gs_more_title', 'تیتر بازی‌های دیگر'),
            $o('gs_privacy', 'یادداشت حریم خصوصی زیر جدول', 'textarea', array('rows' => 2, 'new_lines' => '')),
            $o('gs_rating_on', 'امتیاز ستاره‌ای بازی‌ها', 'true_false', array('ui' => 1, 'default_value' => 1, 'instructions' => 'ستاره‌ها در صفحه هر بازی و صفحه پایان. میانگین از ۳ امتیاز به بالا نشان داده می‌شود.')),
            $o('gs_feedback_on', 'انتقاد و پیشنهاد در صفحه هر بازی', 'true_false', array('ui' => 1, 'default_value' => 1, 'instructions' => 'فرم «انتقاد و پیشنهاد». پیام‌ها در «بازی‌ها › بازخوردها» و پنل ذخیره و به تلگرام و بله فرستاده می‌شوند.')),
            $o('gs_suggest_on', 'پیشنهاد بازی تازه در Karcade', 'true_false', array('ui' => 1, 'default_value' => 1, 'instructions' => 'فرم «چه بازی‌ای بسازم؟» پایین صفحه بازی‌ها.')),
            $o('gs_rtc_on', 'ایرهاکی آنلاین: اتصال مستقیم دو مرورگر', 'true_false', array('ui' => 1, 'default_value' => 1, 'instructions' => 'اگر شبکه دو نفر اجازه بدهد، دیسک مستقیم بین مرورگرها می‌رود و روان‌تر دیده می‌شود. در اتصال مستقیم، مرورگر هر نفر نشانی شبکه (IP) دیگری را می‌گیرد. اگر وصل نشود یا خاموش باشد، بازی از همین سایت می‌گذرد.')),
            $o('gs_rtc_stun', 'سرور STUN (اختیاری)', 'text', array('placeholder' => 'stun:example.com:3478', 'instructions' => 'خالی = هیچ سرور دیگری در کار نیست و فقط دستگاه‌های یک شبکه (مثلاً یک وای‌فای) مستقیم وصل می‌شوند. با یک سرور STUN، دو نفر از دو اینترنت جدا هم شانس اتصال مستقیم دارند؛ آن سرور نشانی شبکه بازیکن‌ها را می‌بیند. چند نشانی را با فاصله جدا کن.')),
            $o('gs_install_offer_on', 'پیشنهاد نصب به کسانی که از اینستاگرام می‌آیند', 'true_false', array('ui' => 1, 'default_value' => 1, 'instructions' => 'داخل اینستاگرام و برنامه‌های مانند آن، اول پیشنهاد باز کردن در مرورگر گوشی و بعد نصب Karcade روی صفحه اصلی نشان داده می‌شود. لینک با ?install=1 هم همین راهنمای نصب را باز می‌کند.')),
            array('key' => 'field_kmpr_game_opt_tab4', 'label' => 'ذخیره‌سازی', 'type' => 'tab'),
            array('key' => 'field_kmpr_game_opt_gs_storage', 'name' => 'gs_storage', 'label' => 'حالت ذخیره‌سازی', 'type' => 'radio', 'layout' => 'vertical', 'default_value' => 'light', 'choices' => array(
                'light' => 'سبک (پیش‌فرض): فقط رکوردها و جدول برترین‌ها روی سرور',
                'local' => 'فقط مرورگر: هیچ امتیازی روی سرور ذخیره نشود',
            ), 'instructions' => 'دستاوردها، تاریخچه و تنظیمات همیشه فقط در مرورگر بازیکن ذخیره می‌شوند. اتاق‌های آنلاین موقت‌اند و در هر دو حالت کار می‌کنند.'),
            array('key' => 'field_kmpr_game_opt_gs_snap', 'name' => 'gs_snapshot_hours', 'label' => 'مدت نگهداری بازی نیمه‌تمام (ساعت)', 'type' => 'number', 'default_value' => 12, 'min' => 0, 'max' => 720, 'instructions' => 'بازی نیمه‌تمام فقط در مرورگر بازیکن ذخیره می‌شود. ۰ = همیشه. اتاق‌های آنلاین همیشه ۳۰ دقیقه.'),
            array('key' => 'field_kmpr_game_opt_gs_keep', 'name' => 'gs_keep_top', 'label' => 'حداکثر رکورد نگه‌داشته‌شده برای هر بازی', 'type' => 'number', 'default_value' => 200, 'min' => 10, 'max' => 5000),
            array('key' => 'field_kmpr_game_opt_gs_usage', 'name' => '', 'label' => 'فضای اشغال‌شده', 'type' => 'message', 'message' => kmpr_games_usage_message()),
        ),
        'location' => array(array(array('param' => 'options_page', 'operator' => '==', 'value' => 'kmpr-games-settings'))),
    ));
});

/* =========================================================================
 * Data helpers
 * ====================================================================== */

/**
 * Raw meta read that works with or without ACF.
 */
function kmpr_game_meta($post_id, $name, $default = '')
{
    // Every field of a game is plain text or yes/no: the stored value is the value. ACF's own way (field, filters, format) for some
    // 600 values took half the time of the game center; it is asked only for a field that was never saved (its default).
    $v = get_post_meta($post_id, $name, true);
    if ($v === '' && function_exists('get_field') && !metadata_exists('post', (int) $post_id, $name)) {
        $v = get_field($name, $post_id);
    }
    return ($v === null || $v === false || $v === '') ? $default : $v;
}

/**
 * Karcade pictures shipped with the theme. Gameplay screenshot: public/images/arcade/shots/{post-slug}.webp (800×500),
 * optional {post-slug}-wide.webp (1600×1000) for the hub hero. Card poster (cover with the title, made by
 * wp-content/tools/posters): public/images/arcade/posters/{post-slug}.webp (800×500).
 *
 * @param int    $post_id Game post id.
 * @param string $size    'card' | 'wide' | 'poster' (wide and poster fall back to the card shot).
 * @return string URL or ''.
 */
function kmpr_game_shot_url($post_id, $size = 'card')
{
    $slug = get_post_field('post_name', $post_id);
    if (!$slug) {
        return '';
    }
    $name = sanitize_file_name($slug);
    $base = '/public/images/arcade/shots/' . $name;
    if ($size === 'blur' && file_exists(get_template_directory() . '/public/images/arcade/blur/' . $name . '.jpg')) { // tools/posters/blur.sh
        return get_template_directory_uri() . '/public/images/arcade/blur/' . $name . '.jpg?v=' . filemtime(get_template_directory() . '/public/images/arcade/blur/' . $name . '.jpg');
    }
    $try  = $size === 'wide' ? array($base . '-wide.webp', $base . '.webp') : array($base . '.webp');
    if ($size === 'poster') { // cover made by tools/posters; the screenshot until a game has one
        array_unshift($try, '/public/images/arcade/posters/' . $name . '.webp');
    }
    foreach ($try as $file) {
        if (file_exists(get_template_directory() . $file)) {
            return get_template_directory_uri() . $file . '?v=' . filemtime(get_template_directory() . $file);
        }
    }
    return '';
}

/**
 * srcset + sizes for a poster or screenshot of the theme that stands in a small tile: a 480 px copy beside the 800 px one
 * (tools/posters/small.sh). '' when there is no copy.
 *
 * @param string $url   What kmpr_game_shot_url() returned ('card' or 'poster').
 * @param string $sizes Width of the tile, as in the `sizes` attribute.
 */
function kmpr_game_srcset($url, $sizes)
{
    if (!preg_match('#/public/images/arcade/(posters|shots)/([\w-]+\.webp)#', (string) $url, $m)) {
        return '';
    }
    $f = '/public/images/arcade/small/' . $m[1] . '/' . $m[2];
    if (!file_exists(get_template_directory() . $f)) {
        return '';
    }
    $small = get_template_directory_uri() . $f . '?v=' . filemtime(get_template_directory() . $f);
    return ' srcset="' . esc_url($small) . ' 480w, ' . esc_url($url) . ' 800w" sizes="' . esc_attr($sizes) . '"';
}

/**
 * The hub hero: $n games, different on every visit. Cookie `kc_seen` (written by hub.js, ids, last shown at the end)
 * says what this browser has had: games never shown come first, then the ones shown longest ago.
 * One «ویژه» game always has a place, never the first one.
 *
 * @param int[] $ids games on the page
 * @return int[]
 */
function kmpr_games_hero_picks($ids, $n = 5)
{
    $ids   = array_map('intval', $ids);
    $seen  = array_map('intval', explode('.', substr((string) wp_unslash($_COOKIE['kc_seen'] ?? ''), 0, 1500)));
    $seen  = array_values(array_intersect($seen, $ids));
    $fresh = array_values(array_diff($ids, $seen));
    shuffle($fresh);
    // everything was shown: mix the older half, so the same five never come back together
    $old = array_slice($seen, 0, max($n, (int) ceil(count($seen) / 2)));
    $rest = array_slice($seen, count($old));
    shuffle($old);
    $line  = array_merge($fresh, $old, $rest);
    $picks = array_slice($line, 0, $n);
    $star  = array_values(array_filter($line, fn($id) => (bool) kmpr_game_meta($id, 'game_is_featured', false)));
    if ($star && count($picks) > 1) {
        $picks = array_values(array_diff($picks, $star));
        $picks = array_slice(array_merge($picks, array_diff($line, $picks, $star)), 0, $n - 1);
        if ($picks) {
            array_splice($picks, wp_rand(1, count($picks)), 0, array($star[0]));
        } else {
            $picks = array_slice($star, 0, $n);
        }
    }
    return $picks;
}

/** Look of a game's poster for the live hero: [colour a, colour b, pattern, focus x, focus y, zoom]. */
function kmpr_game_poster_look($post_id)
{
    static $all = null;
    $all  = $all ?? (array) include __DIR__ . '/games-posters.php';
    $slug = (string) get_post_field('post_name', $post_id);
    return $all[$slug] ?? array('#3f6fe8', '#16204d', 'dots', 50, 50, 1);
}

/** The list of games in a new order on every visit; the hero's games come after the first ten. */
function kmpr_games_mixed($ids, $hero = array())
{
    $ids   = array_map('intval', $ids);
    $other = array_values(array_diff($ids, $hero));
    shuffle($other);
    $tail = array_merge(array_slice($other, 10), array_intersect($hero, $ids));
    shuffle($tail);
    return array_merge(array_slice($other, 0, 10), $tail);
}

/**
 * Normalised data for a game post.
 */
function kmpr_game_data($post_id = null, $cover_size = 'large')
{
    $post_id  = $post_id ?: get_the_ID();
    $engines  = kmpr_game_engines();
    $engine   = (string) kmpr_game_meta($post_id, 'game_engine', 'jota');
    $engine   = isset($engines[$engine]) ? $engine : 'jota';
    $accents  = kmpr_game_accents();
    $accent   = (string) kmpr_game_meta($post_id, 'game_accent', 'amber');
    $accent   = isset($accents[$accent]) ? $accent : 'amber';
    $diffs    = kmpr_game_difficulties();
    $diff     = (string) kmpr_game_meta($post_id, 'game_difficulty', 'medium');
    $diff     = isset($diffs[$diff]) ? $diff : 'medium';
    $terms    = get_the_terms($post_id, 'game_category');
    $genre    = ($terms && !is_wp_error($terms)) ? $terms[0] : null;
    $main     = $genre ? (string) get_post_meta($post_id, '_kmpr_main_cat', true) : ''; // terms come in the order of their names
    foreach ($main ? $terms : array() as $t) {
        $genre = $t->slug === $main ? $t : $genre;
    }
    $cover    = null;
    if (has_post_thumbnail($post_id)) {
        $tid = get_post_thumbnail_id($post_id);
        $src = wp_get_attachment_image_src($tid, $cover_size);
        if ($src) {
            $cover = array('url' => $src[0], 'width' => (int) $src[1], 'height' => (int) $src[2], 'alt' => get_post_meta($tid, '_wp_attachment_image_alt', true) ?: get_the_title($post_id));
        }
    }
    $controls = array();
    foreach (kmpr_lines(kmpr_game_meta($post_id, 'game_controls_desktop')) as $line) {
        $parts      = array_map('trim', explode('|', $line, 2));
        $controls[] = array('key' => $parts[0], 'action' => $parts[1] ?? '');
    }

    return array(
        'id'          => $post_id,
        'title'       => get_the_title($post_id),
        'url'         => get_permalink($post_id),
        'excerpt'     => has_excerpt($post_id) ? get_the_excerpt($post_id) : wp_trim_words(wp_strip_all_tags(get_post_field('post_content', $post_id)), 26),
        'engine'      => $engine,
        'tagline'     => (string) kmpr_game_meta($post_id, 'game_tagline'),
        'accent'      => $accent,
        'accent_hex'  => $accents[$accent]['hex'],
        'difficulty'  => $diff,
        'diff_label'  => $diffs[$diff],
        'diff_level'  => array_search($diff, array_keys($diffs), true) + 1,
        'genre'       => $genre ? $genre->name : '',
        'genre_url'   => $genre ? get_term_link($genre) : '',
        'cover'       => $cover,
        'shot'        => kmpr_game_shot_url($post_id),
        'poster'      => kmpr_game_shot_url($post_id, 'poster'),
        'featured'    => (bool) kmpr_game_meta($post_id, 'game_is_featured', false),
        'how'         => kmpr_lines(kmpr_game_meta($post_id, 'game_how_to_play')),
        'controls'    => $controls,
        'mobile'      => kmpr_lines(kmpr_game_meta($post_id, 'game_controls_mobile')),
        'tech'        => kmpr_lines(kmpr_game_meta($post_id, 'game_tech_used')),
        'github'      => (string) kmpr_game_meta($post_id, 'game_github_url'),
    );
}

/** Karcade on Instagram (its own page, not the owner's). */
const KMPR_KARCADE_INSTAGRAM = 'https://www.instagram.com/kmarcade/';

function kmpr_instagram_icon($size = 20)
{
    return '<svg width="' . (int) $size . '" height="' . (int) $size . '" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><path d="M16.8 7.200h.01"/></svg>';
}

/** Karcade mark: an arcade joystick is the stem of the «K»; next to the word «arcade» the two read as one name. */
function kmpr_karcade_mark($size = 34) {
    $n = (int) $size;
    return '<svg width="' . $n . '" height="' . $n . '" class="gh__mark shrink-0" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        . '<path d="M14 15v21M6 41h16" stroke="#e8edf5" stroke-width="6"/><path d="M38 12 25 25l13 13" stroke="#f5a524" stroke-width="8"/>'
        . '<circle cx="14" cy="11" r="8" fill="#f0483e"/><circle cx="11.300" cy="8.300" r="2" fill="#fff" opacity=".8"/></svg>';
}

/**
 * Is a page a games page (enqueue gate)?
 */
function kmpr_is_games_page()
{
    return is_singular('game') || is_post_type_archive('game') || is_tax('game_category') || (function_exists('kmpr_is_support_page') && kmpr_is_support_page()) || (function_exists('kmpr_is_bibo_page') && kmpr_is_bibo_page()) || (function_exists('kmpr_is_me_page') && (kmpr_is_me_page() || kmpr_is_ranks_page()));
}

/* =========================================================================
 * Assets: games bundle only on game pages
 * ====================================================================== */
/** Games without «بیبو» in their guide (the owner's wish): a plain list of rules. */
function kmpr_game_no_bibo($engine)
{
    return in_array($engine, array('cut-scene'), true);
}

/** Engine → its CSS file in public/css/games/ ('' = canvas only, nothing to load). Built by games-css.js. */
function kmpr_games_css_file($engine)
{
    $cine   = array('bi-seda', 'jump-scene', 'laleh-zar', 'desert-train', 'simorgh-station', 'cheragh', 'cut-scene', 'ramz-name'); // engines/cine-kit.js
    $shared = array('slide-puzzle' => 'puzzles', 'sudoku' => 'puzzles', 'hanoi' => 'puzzles');
    $file   = '/public/css/games/' . sanitize_file_name(in_array($engine, $cine, true) ? 'cine' : ($shared[$engine] ?? $engine)) . '.css';
    return file_exists(get_template_directory() . $file) ? $file : '';
}

// Before style.css (priority 10): Tailwind utilities keep the last word over the games' own classes.
add_action('wp_enqueue_scripts', function () {
    if (!kmpr_is_games_page()) {
        return;
    }
    $files = array('kmpr-games' => '/public/css/games.css');
    if (is_singular('game')) {
        $files['kmpr-game-engine'] = kmpr_games_css_file((string) kmpr_game_meta(get_queried_object_id(), 'game_engine', 'jota'));
    }
    if (function_exists('kmpr_is_bibo_page') && kmpr_is_bibo_page()) {
        $files['kmpr-bibo'] = '/public/css/games/bibo-world.css';
    }
    if (function_exists('kmpr_is_me_page') && (kmpr_is_me_page() || kmpr_is_ranks_page())) {
        $files['kmpr-me'] = '/public/css/games/profile.css';
    }
    foreach (array_filter($files) as $handle => $f) {
        $path = get_template_directory() . $f;
        if (file_exists($path)) {
            wp_enqueue_style($handle, get_template_directory_uri() . $f, array(), (string) filemtime($path));
        }
    }
}, 5);

add_action('wp_enqueue_scripts', function () {
    if (!kmpr_is_games_page()) {
        return;
    }
    $file = get_template_directory() . '/public/js/games/index.js';
    wp_enqueue_script('kmpr-games', get_template_directory_uri() . '/public/js/games/index.js', array(), file_exists($file) ? (string) filemtime($file) : KMPR_VERSION, array(
        'in_footer' => true,
        'strategy'  => 'defer',
    ));
    // «بیبو» may ask for a loan in «استایل روز» (style-bibo.js)
    $loan = is_singular('game') && get_queried_object()->post_name === 'style' && function_exists('kmpr_coffee_on') && kmpr_coffee_on() ? kmpr_coffee_url('style') : '';
    $user = wp_get_current_user();
    wp_localize_script('kmpr-games', 'kmprGames', array(
        'rest'     => esc_url_raw(rest_url('kmpr/v1/games')),
        'nonce'    => is_user_logged_in() ? wp_create_nonce('wp_rest') : '',
        'storage'  => kmpr_games_storage_mode(),
        'styleCoffee' => $loan,
        'img'      => get_template_directory_uri() . '/public/images/',
        'appIcon'  => get_template_directory_uri() . '/public/images/arcade/icon-192.png',
        'installOffer' => kmpr_arcade_install_offer() ? '1' : '0',
        'snapTtl'  => (function () {
            $v = function_exists('get_field') ? get_field('gs_snapshot_hours', 'option') : null;
            return ($v === null || $v === '' || $v === false) ? 12 : max(0, (float) $v);
        })(),
        'rtc'      => is_singular('game') && kmpr_game_engine_for(get_queried_object_id()) === KMPR_AH ? kmpr_ah_rtc() : null, // «ایرهاکی»: browser to browser
        'userName' => $user && $user->exists() ? (function_exists('kmpr_acct_game_name') ? kmpr_acct_game_name($user) : $user->display_name) : '',
    ));
}, 20);

/**
 * The games bundle is an ES module with lazily-imported per-game chunks.
 */
add_filter('script_loader_tag', function ($tag, $handle) {
    if ($handle === 'kmpr-games' && strpos($tag, 'type="module"') === false) {
        $tag = str_replace('<script ', '<script type="module" ', $tag);
    }
    return $tag;
}, 10, 2);

/* =========================================================================
 * Leaderboards (shared by REST + templates)
 * ====================================================================== */

/**
 * Top players (best score per player) for a game.
 *
 * @return array<int, array{nickname:string, score:int, created_at:string, player:string}>
 */
function kmpr_game_leaderboard($game_id, $period = 'all', $limit = 10)
{
    global $wpdb;
    if (!kmpr_games_server_scores()) {
        return array();
    }
    $game_id = (int) $game_id;
    $period  = $period === 'week' ? 'week' : 'all';
    $key     = 'kmpr_glb_' . $game_id . '_' . $period;
    $cached  = get_transient($key);
    if (is_array($cached)) {
        return array_slice($cached, 0, $limit);
    }
    $table = kmpr_games_table();
    $where = $wpdb->prepare('game_id = %d AND score > 0', $game_id);
    if ($period === 'week') {
        $where .= $wpdb->prepare(' AND created_at >= %s', gmdate('Y-m-d H:i:s', time() - WEEK_IN_SECONDS));
    }
    $rows = $wpdb->get_results("SELECT player_id, nickname, score, created_at FROM {$table} WHERE {$where} ORDER BY score DESC, created_at ASC, id ASC LIMIT 20", ARRAY_A); // phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- $where is prepared above.
    $out  = array();
    foreach ((array) $rows as $r) {
        $out[] = kmpr_game_board_row($r);
    }
    set_transient($key, $out, 60);
    return array_slice($out, 0, $limit);
}

/** One line of a leaderboard as the pages get it. $r = player_id, nickname, score, created_at */
function kmpr_game_board_row($r)
{
    return array(
        'nickname'   => $r['nickname'] !== '' ? $r['nickname'] : 'بازیکن ناشناس',
        'score'      => (int) $r['score'],
        'created_at' => mysql_to_rfc3339($r['created_at']),
        'player'     => substr(hash('sha256', $r['player_id']), 0, 10), // public, non-reversible id for "is this me"
        // Extension point (e.g. a "supporter" badge): array of short text labels.
        'badges'     => array_values(array_filter(array_map('strval', (array) apply_filters('kmpr_game_player_badges', array(), $r)))),
    );
}

function kmpr_game_bust_cache($game_id)
{
    delete_transient('kmpr_glb_' . (int) $game_id . '_all');
    delete_transient('kmpr_glb_' . (int) $game_id . '_week');
    delete_transient('kmpr_games_stats');
    delete_transient('kmpr_me_boards');
    delete_transient('kmpr_rb_' . (int) $game_id . '_all');
    delete_transient('kmpr_rb_' . (int) $game_id . '_week');
}

/**
 * Plays count + champion per game (archive hub).
 */
function kmpr_games_stats()
{
    $cached = get_transient('kmpr_games_stats');
    if (is_array($cached)) {
        return $cached;
    }
    global $wpdb;
    $table = kmpr_games_table();
    $rows  = kmpr_games_server_scores() ? $wpdb->get_results("SELECT game_id, SUM(plays) plays, COUNT(*) players FROM {$table} GROUP BY game_id", ARRAY_A) : array(); // phpcs:ignore
    $out   = array('games' => array(), 'plays' => 0, 'players' => 0);
    // All champions with one query (the first who reached the best score). Never the boards of all games one by one here: with ~50
    // games that was 430 queries, and the visitor who came after every new score waited for them.
    $top   = array();
    $best  = $rows ? $wpdb->get_results("SELECT s.game_id, s.player_id, s.nickname, s.score, s.created_at FROM {$table} s JOIN (SELECT game_id, MAX(score) m FROM {$table} WHERE score > 0 GROUP BY game_id) b ON b.game_id = s.game_id AND b.m = s.score ORDER BY s.game_id, s.created_at, s.id", ARRAY_A) : array(); // phpcs:ignore
    foreach ((array) $best as $r) {
        $id       = (int) $r['game_id'];
        $top[$id] = $top[$id] ?? kmpr_game_board_row($r);
    }
    foreach ((array) $rows as $r) {
        $out['games'][(int) $r['game_id']] = array('plays' => (int) $r['plays'], 'players' => (int) $r['players'], 'top' => $top[(int) $r['game_id']] ?? null);
        $out['plays'] += (int) $r['plays'];
    }
    $out['players'] = kmpr_games_server_scores() ? (int) $wpdb->get_var("SELECT COUNT(DISTINCT player_id) FROM {$table}") : 0; // phpcs:ignore
    set_transient('kmpr_games_stats', $out, 120);
    return $out;
}

/* =========================================================================
 * REST API — kmpr/v1/games
 * ====================================================================== */
function kmpr_game_ip_hash()
{
    $ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '0.0.0.0';
    return hash_hmac('sha256', $ip, wp_salt('auth'));
}

function kmpr_game_error($message, $status = 400, $code = 'kmpr_game_error')
{
    return new WP_REST_Response(array('ok' => false, 'code' => $code, 'message' => $message), $status);
}

/**
 * Resolve a published game post → engine slug, or null.
 */
function kmpr_game_engine_for($game_id)
{
    $post = get_post((int) $game_id);
    if (!$post || $post->post_type !== 'game' || $post->post_status !== 'publish') {
        return null;
    }
    $engine = (string) kmpr_game_meta($post->ID, 'game_engine', '');
    $all    = kmpr_game_engines();
    return isset($all[$engine]) ? $engine : null;
}

function kmpr_game_sign($payload)
{
    return hash_hmac('sha256', $payload, wp_salt('nonce') . 'kmpr-games');
}

function kmpr_game_valid_player($id)
{
    return is_string($id) && preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i', $id);
}

add_action('rest_api_init', function () {
    $ns = 'kmpr/v1';

    register_rest_route($ns, '/games/start', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            $game_id = (int) $req->get_param('game');
            if (!kmpr_game_engine_for($game_id)) {
                return kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
            }
            // Light rate limit: 150 starts / 10 min per IP (shared NATs, rapid rematches).
            $ipkey = 'kmpr_gst_' . substr(kmpr_game_ip_hash(), 0, 20);
            $count = (int) get_transient($ipkey);
            if ($count > 150) {
                return kmpr_game_error('کمی آهسته‌تر!', 429, 'rate');
            }
            set_transient($ipkey, $count + 1, 10 * MINUTE_IN_SECONDS);
            // Counters only (no activity log): online matches are counted when they finish instead.
            $pid = strtolower((string) $req->get_param('player_id'));
            if (kmpr_game_valid_player($pid) && !$req->get_param('online')) {
                kmpr_game_count_play($game_id, $pid, (string) $req->get_param('nickname'));
            }
            $payload = $game_id . '.' . time() . '.' . wp_generate_password(10, false);
            return array('ok' => true, 'token' => $payload . '.' . kmpr_game_sign($payload));
        },
    ));

    register_rest_route($ns, '/games/score', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => 'kmpr_game_rest_score',
    ));

    register_rest_route($ns, '/games/leaderboard', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'args'                => array(
            'game'   => array('required' => true, 'sanitize_callback' => 'absint'),
            'period' => array('default' => 'all', 'enum' => array('all', 'week')),
        ),
        'callback'            => function (WP_REST_Request $req) {
            $game_id = (int) $req->get_param('game');
            if (!kmpr_game_engine_for($game_id)) {
                return kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
            }
            $period = $req->get_param('period') === 'week' ? 'week' : 'all';
            $res    = rest_ensure_response(array('ok' => true, 'game' => $game_id, 'period' => $period, 'rows' => kmpr_game_leaderboard($game_id, $period, 10)));
            $res->header('Cache-Control', 'public, max-age=30');
            return $res;
        },
    ));

    register_rest_route($ns, '/games/player', array(
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            $pid = (string) $req->get_param('player_id');
            if (!kmpr_game_valid_player($pid)) {
                return kmpr_game_error('شناسه بازیکن معتبر نیست.', 400, 'bad_player');
            }
            global $wpdb;
            $table   = kmpr_games_table();
            $games   = array();
            $total   = 0;
            $profile = function_exists('kmpr_game_profile_public') ? kmpr_game_profile_public(kmpr_game_profile_row($pid)) : null;
            if (kmpr_games_server_scores()) {
                $rows = $wpdb->get_results($wpdb->prepare("SELECT game_id, score, plays FROM {$table} WHERE player_id = %s", $pid), ARRAY_A); // phpcs:ignore
                foreach ((array) $rows as $r) {
                    $gid = (int) $r['game_id'];
                    if (get_post_status($gid) !== 'publish') {
                        continue;
                    }
                    // Compact: engine slug → best / plays (titles & history live in the browser).
                    $games[] = array('engine' => (string) kmpr_game_meta($gid, 'game_engine'), 'best' => (int) $r['score'], 'plays' => (int) $r['plays']);
                    $total  += (int) $r['plays'];
                }
            }
            return array('ok' => true, 'player' => substr(hash('sha256', $pid), 0, 10), 'nickname' => $profile['nickname'] ?? '', 'total_plays' => $total, 'games' => $games, 'profile' => $profile, 'storage' => kmpr_games_storage_mode());
        },
    ));
});

/**
 * POST /games/score
 */
function kmpr_game_rest_score(WP_REST_Request $req)
{
    global $wpdb;

    // Honeypot: bots fill every field. Pretend success, store nothing.
    if (trim((string) $req->get_param('website')) !== '') {
        return array('ok' => true, 'stored' => false);
    }
    // Browser-only storage mode: nothing is written on the server.
    if (!kmpr_games_server_scores()) {
        return array('ok' => true, 'stored' => false, 'local' => true);
    }

    $game_id = (int) $req->get_param('game');
    $engine  = kmpr_game_engine_for($game_id);
    if (!$engine) {
        return kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
    }
    $client_engine = (string) $req->get_param('engine');
    if ($client_engine !== '' && $client_engine !== $engine) {
        return kmpr_game_error('موتور بازی با این صفحه هم‌خوانی ندارد.', 400, 'engine_mismatch');
    }

    $player = (string) $req->get_param('player_id');
    if (!kmpr_game_valid_player($player)) {
        return kmpr_game_error('شناسه بازیکن معتبر نیست.', 400, 'bad_player');
    }
    $player = strtolower($player);

    $conf     = kmpr_game_engines()[$engine];
    $score    = (int) $req->get_param('score');
    $duration = (int) $req->get_param('duration_ms');
    if ($score <= 0) {
        return kmpr_game_error('امتیاز صفر ثبت نمی‌شود.', 400, 'zero');
    }
    $score = min($score, (int) $conf['max']);

    // Run token: signed by /start, single use, must be at least as old as the run.
    $token = (string) $req->get_param('token');
    $parts = explode('.', $token);
    if (count($parts) !== 4) {
        return kmpr_game_error('توکن بازی معتبر نیست.', 400, 'token');
    }
    list($t_game, $t_time, $t_rand, $t_sig) = $parts;
    if (!hash_equals(kmpr_game_sign($t_game . '.' . $t_time . '.' . $t_rand), $t_sig) || (int) $t_game !== $game_id) {
        return kmpr_game_error('توکن بازی معتبر نیست.', 400, 'token');
    }
    $age_ms = (time() - (int) $t_time) * 1000;
    if ($age_ms > 6 * HOUR_IN_SECONDS * 1000) {
        return kmpr_game_error('زمان بازی با توکن هم‌خوانی ندارد.', 400, 'token_time');
    }
    // The token can reach a slow phone well after the run began: count only the time the token vouches for
    // (its age + slack) instead of refusing an honest run; the speed check below uses that shorter time.
    $duration = min($duration, $age_ms + 15000);
    if ($duration < $conf['min_ms'] || $duration > 6 * HOUR_IN_SECONDS * 1000) {
        return kmpr_game_error('مدت بازی معتبر نیست.', 400, 'duration');
    }
    // Impossibly fast runs (points per second over the engine's ceiling, small slack).
    if ($score > ($conf['pps'] * ($duration / 1000)) + 50) {
        return kmpr_game_error('این امتیاز با این سرعت ممکن نیست!', 400, 'too_fast');
    }
    // No per-run "used token" rows: a replayed token can only re-submit a score already within
    // its own signed time window and the per-engine caps, and the table keeps only the best per player.

    if (kmpr_store_blocks($player)) {
        return kmpr_game_error('رکوردت در همین مرورگر ماند. برای رفتن به جدول، یک حساب رایگان بساز.', 403, 'full');
    }

    // Rate limits.
    $ip_hash = kmpr_game_ip_hash();
    $p_key   = 'kmpr_gsp_' . md5($player);
    if (get_transient($p_key)) {
        return kmpr_game_error('چند ثانیه صبر کنید و دوباره تلاش کنید.', 429, 'rate');
    }
    $ip_key = 'kmpr_gsi_' . substr($ip_hash, 0, 24);
    $ip_cnt = (int) get_transient($ip_key);
    if ($ip_cnt >= 60) {
        return kmpr_game_error('تعداد ثبت امتیاز از این شبکه زیاد است؛ کمی بعد دوباره تلاش کنید.', 429, 'rate');
    }

    // Nickname.
    $user_id = get_current_user_id();
    $nick    = wp_strip_all_tags((string) $req->get_param('nickname'));
    $nick    = preg_replace('~https?://\S+|www\.\S+~i', '', $nick);
    $nick    = trim(preg_replace('/\s+/u', ' ', sanitize_text_field($nick)));
    $nick    = mb_substr($nick, 0, 24);
    if ($nick === '' && $user_id) {
        $nick = mb_substr(wp_get_current_user()->display_name, 0, 24);
    }
    if ($nick === '') {
        $nick = 'بازیکن ناشناس';
    }

    // Upsert: one row per (game, player) — keep the best run, count every play.
    $table = kmpr_games_table();
    $now   = current_time('mysql', true);
    $ok    = $wpdb->query($wpdb->prepare(
        "INSERT INTO {$table} (game_id, player_id, nickname, score, duration_ms, plays, user_id, created_at, last_played_at) VALUES (%d, %s, %s, %d, %d, 1, " . ($user_id ? '%d' : 'NULL') . ", %s, %s)
        ON DUPLICATE KEY UPDATE
            last_played_at = VALUES(last_played_at),
            nickname = VALUES(nickname),
            user_id = COALESCE(VALUES(user_id), user_id),
            duration_ms = IF(VALUES(score) > score, VALUES(duration_ms), duration_ms),
            created_at = IF(VALUES(score) > score, VALUES(created_at), created_at),
            score = GREATEST(score, VALUES(score))", // phpcs:ignore
        ...array_values(array_filter(array($game_id, $player, $nick, $score, $duration, $user_id ?: null, $now, $now), fn($v) => $v !== null))
    ));
    if ($ok === false) {
        return kmpr_game_error('ذخیره امتیاز ناموفق بود.', 500, 'db');
    }

    $xp = function_exists('kmpr_game_run_xp') ? kmpr_game_run_xp($engine, $score) : 0;
    if ($xp && function_exists('kmpr_game_profile_add')) {
        kmpr_game_profile_add($player, $xp, '', $nick !== 'بازیکن ناشناس' ? $nick : '');
    }
    set_transient($p_key, 1, 3);
    set_transient($ip_key, $ip_cnt + 1, HOUR_IN_SECONDS);
    kmpr_game_bust_cache($game_id);

    $best  = (int) $wpdb->get_var($wpdb->prepare("SELECT score FROM {$table} WHERE game_id = %d AND player_id = %s", $game_id, $player)); // phpcs:ignore
    $board = kmpr_game_leaderboard($game_id, 'all', 10);
    $me    = substr(hash('sha256', $player), 0, 10);
    $rank  = 0;
    foreach ($board as $i => $row) {
        if ($row['player'] === $me) {
            $rank = $i + 1;
            break;
        }
    }
    return array('ok' => true, 'stored' => true, 'xp' => $xp, 'score' => $score, 'best' => $best, 'rank' => $rank, 'nickname' => $nick, 'rows' => $board);
}

/* =========================================================================
 * Admin: scores screen + dashboard widget
 * ====================================================================== */
add_action('admin_menu', function () {
    add_submenu_page('edit.php?post_type=game', 'امتیازهای بازیکنان', 'امتیازها و بازیکنان', 'edit_posts', 'kmpr-game-scores', 'kmpr_game_scores_screen');
});

add_action('admin_post_kmpr_game_score_delete', function () {
    if (!current_user_can('edit_posts')) {
        wp_die('دسترسی ندارید.');
    }
    $id = isset($_GET['id']) ? absint($_GET['id']) : 0;
    check_admin_referer('kmpr_game_score_delete_' . $id);
    global $wpdb;
    $game_id = (int) $wpdb->get_var($wpdb->prepare('SELECT game_id FROM ' . kmpr_games_table() . ' WHERE id = %d', $id)); // phpcs:ignore
    $wpdb->delete(kmpr_games_table(), array('id' => $id), array('%d'));
    kmpr_game_bust_cache($game_id);
    wp_safe_redirect(add_query_arg(array('post_type' => 'game', 'page' => 'kmpr-game-scores', 'deleted' => 1), admin_url('edit.php')));
    exit;
});

function kmpr_game_scores_screen()
{
    global $wpdb;
    $table   = kmpr_games_table();
    $game    = isset($_GET['game']) ? absint($_GET['game']) : 0; // phpcs:ignore WordPress.Security.NonceVerification
    $paged   = max(1, isset($_GET['paged']) ? absint($_GET['paged']) : 1); // phpcs:ignore WordPress.Security.NonceVerification
    $per     = 50;
    $where   = $game ? $wpdb->prepare('WHERE game_id = %d', $game) : '';
    $total   = (int) $wpdb->get_var("SELECT COUNT(*) FROM {$table} {$where}"); // phpcs:ignore
    $rows    = $wpdb->get_results($wpdb->prepare("SELECT * FROM {$table} {$where} ORDER BY id DESC LIMIT %d OFFSET %d", $per, ($paged - 1) * $per)); // phpcs:ignore
    $counts  = $wpdb->get_results("SELECT game_id, SUM(plays) plays, COUNT(*) players, MAX(score) best FROM {$table} GROUP BY game_id ORDER BY plays DESC"); // phpcs:ignore
    $base    = admin_url('edit.php?post_type=game&page=kmpr-game-scores');
    ?>
    <div class="wrap">
        <h1>امتیازها و بازیکنان</h1>
        <?php kmpr_games_storage_box(); ?>
        <?php if (!empty($_GET['deleted'])) : // phpcs:ignore ?>
            <div class="notice notice-success is-dismissible"><p>امتیاز حذف شد.</p></div>
        <?php endif; ?>

        <h2>آمار هر بازی</h2>
        <table class="widefat striped" style="max-width:820px">
            <thead><tr><th>بازی</th><th>تعداد بازی</th><th>بازیکن یکتا</th><th>بهترین امتیاز</th><th></th></tr></thead>
            <tbody>
            <?php if (!$counts) : ?>
                <tr><td colspan="5">هنوز امتیازی ثبت نشده است.</td></tr>
            <?php endif; ?>
            <?php foreach ((array) $counts as $c) : ?>
                <tr>
                    <td><?= esc_html(get_the_title($c->game_id) ?: '#' . $c->game_id); ?></td>
                    <td><?= esc_html(number_format_i18n($c->plays)); ?></td>
                    <td><?= esc_html(number_format_i18n($c->players)); ?></td>
                    <td><?= esc_html(number_format_i18n($c->best)); ?></td>
                    <td><a href="<?= esc_url(add_query_arg('game', (int) $c->game_id, $base)); ?>">فقط این بازی</a></td>
                </tr>
            <?php endforeach; ?>
            </tbody>
        </table>

        <h2 style="margin-top:2em">رکوردهای بازیکنان (یک ردیف برای هر بازیکن در هر بازی) <?= $game ? '— ' . esc_html(get_the_title($game)) . ' <a class="page-title-action" href="' . esc_url($base) . '">همه</a>' : ''; ?></h2>
        <table class="widefat striped">
            <thead><tr><th>#</th><th>بازی</th><th>نام مستعار</th><th>بهترین امتیاز</th><th>مدت</th><th>کاربر</th><th>بازیکن</th><th>دفعات</th><th>تاریخ رکورد</th><th></th></tr></thead>
            <tbody>
            <?php if (!$rows) : ?>
                <tr><td colspan="10">موردی نیست.</td></tr>
            <?php endif; ?>
            <?php foreach ((array) $rows as $r) :
                $del = wp_nonce_url(admin_url('admin-post.php?action=kmpr_game_score_delete&id=' . (int) $r->id), 'kmpr_game_score_delete_' . (int) $r->id); ?>
                <tr>
                    <td><?= (int) $r->id; ?></td>
                    <td><?= esc_html(get_the_title($r->game_id)); ?></td>
                    <td><?= esc_html($r->nickname); ?></td>
                    <td><strong><?= esc_html(number_format_i18n($r->score)); ?></strong></td>
                    <td><?= esc_html(round($r->duration_ms / 1000, 1)); ?> ث</td>
                    <td><?= $r->user_id ? esc_html(get_the_author_meta('display_name', $r->user_id)) : '—'; ?></td>
                    <td><code><?= esc_html(substr($r->player_id, 0, 8)); ?></code></td>
                    <td><?= esc_html(number_format_i18n($r->plays)); ?></td>
                    <td><?= esc_html(function_exists('shamsi_date') ? shamsi_date('Y/m/d H:i', strtotime($r->created_at . ' UTC')) : $r->created_at); ?></td>
                    <td><a href="<?= esc_url($del); ?>" style="color:#b32d2e" onclick="return confirm('این امتیاز حذف شود؟');">حذف</a></td>
                </tr>
            <?php endforeach; ?>
            </tbody>
        </table>
        <?php
        $pages = (int) ceil($total / $per);
        if ($pages > 1) {
            echo '<div class="tablenav"><div class="tablenav-pages">' . wp_kses_post(paginate_links(array('base' => add_query_arg('paged', '%#%', $game ? add_query_arg('game', $game, $base) : $base), 'format' => '', 'current' => $paged, 'total' => $pages))) . '</div></div>';
        }
        ?>
    </div>
    <?php
}

add_action('wp_dashboard_setup', function () {
    if (!current_user_can('edit_posts')) {
        return;
    }
    wp_add_dashboard_widget('kmpr_games_widget', 'آرکید — آمار بازی‌ها', function () {
        $s = kmpr_games_stats();
        echo '<p>کل دست‌های ثبت‌شده: <strong>' . esc_html(number_format_i18n($s['plays'])) . '</strong> — بازیکن یکتا: <strong>' . esc_html(number_format_i18n($s['players'])) . '</strong></p><ul>';
        foreach ($s['games'] as $gid => $g) {
            echo '<li>' . esc_html(get_the_title($gid)) . ': ' . esc_html(number_format_i18n($g['plays'])) . ' دست' . ($g['top'] ? ' — قهرمان: ' . esc_html($g['top']['nickname']) . ' (' . esc_html(number_format_i18n($g['top']['score'])) . ')' : '') . '</li>';
        }
        echo '</ul><p><a href="' . esc_url(admin_url('edit.php?post_type=game&page=kmpr-game-scores')) . '">مدیریت امتیازها</a></p>';
    });
});

/* =========================================================================
 * Archive query: all games, featured first handled in template
 * ====================================================================== */
add_action('pre_get_posts', function ($q) {
    if (is_admin() || !$q->is_main_query()) {
        return;
    }
    if ($q->is_post_type_archive('game') || $q->is_tax('game_category')) {
        $q->set('posts_per_page', 100); // the hub shows the whole catalogue (grouped by category), no pagination
        $q->set('orderby', array('menu_order' => 'ASC', 'date' => 'DESC'));
    }
});

/* =========================================================================
 * Schema.org VideoGame JSON-LD (single game)
 * ====================================================================== */
function kmpr_game_schema($post_id)
{
    $d     = kmpr_game_data($post_id, 'full');
    $stats = kmpr_games_stats();
    $g     = $stats['games'][$post_id] ?? null;
    $data  = array(
        '@context'            => 'https://schema.org',
        '@type'               => array('VideoGame', 'WebApplication'),
        '@id'                 => $d['url'] . '#game',
        'name'                => $d['title'],
        'url'                 => $d['url'],
        'description'         => html_entity_decode(wp_strip_all_tags($d['excerpt']), ENT_QUOTES, 'UTF-8'),
        'inLanguage'          => 'fa-IR',
        'applicationCategory' => 'GameApplication',
        'operatingSystem'     => 'Any (web browser)',
        'gamePlatform'        => array('Web browser', 'Desktop', 'Mobile'),
        'playMode'            => 'SinglePlayer',
        'genre'               => $d['genre'] ?: null,
        'isAccessibleForFree' => true,
        'offers'              => array('@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'IRR'),
        'author'              => kmpr_seo_active() ? array('@id' => KMPR_Schema_Manager::person_id()) : array('@type' => 'Person', 'name' => 'کوروش محمدپور', 'alternateName' => 'Korosh Mpr', 'url' => home_url('/')),
        'datePublished'       => get_the_date('c', $post_id),
        'dateModified'        => get_the_modified_date('c', $post_id),
        'image'               => $d['cover']['url'] ?? null,
        'keywords'            => implode(', ', $d['tech']),
    );
    if (!empty($d['github'])) {
        $data['codeRepository'] = $d['github'];
        $data['sameAs']         = $d['github'];
    }
    if ($g && $g['plays'] > 0) {
        $data['interactionStatistic'] = array('@type' => 'InteractionCounter', 'interactionType' => 'https://schema.org/PlayAction', 'userInteractionCount' => (int) $g['plays']);
    }
    $rating = kmpr_game_rating($post_id);
    if ($rating['show'] && kmpr_gr_on()) { // only what the page itself shows
        $data['aggregateRating'] = array('@type' => 'AggregateRating', 'ratingValue' => $rating['avg'], 'ratingCount' => $rating['n'], 'bestRating' => 5, 'worstRating' => 1);
    }
    $crumbs = array(
        '@context'        => 'https://schema.org',
        '@type'           => 'BreadcrumbList',
        'itemListElement' => array(
            array('@type' => 'ListItem', 'position' => 1, 'name' => 'خانه', 'item' => home_url('/')),
            array('@type' => 'ListItem', 'position' => 2, 'name' => 'بازی‌ها', 'item' => get_post_type_archive_link('game')),
            array('@type' => 'ListItem', 'position' => 3, 'name' => $d['title'], 'item' => $d['url']),
        ),
    );
    return '<script type="application/ld+json">' . wp_json_encode(array_filter($data, fn($v) => $v !== null && $v !== ''), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>'
        . (kmpr_seo_active() ? '' : '<script type="application/ld+json">' . wp_json_encode($crumbs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>'); // the page graph has the breadcrumb
}

/**
 * ItemList JSON-LD for the archive.
 */
function kmpr_games_archive_schema($ids)
{
    if (kmpr_seo_active()) {
        return ''; // the page graph lists the games already (schema-manager.php)
    }
    $items = array();
    foreach (array_values($ids) as $i => $id) {
        $items[] = array('@type' => 'ListItem', 'position' => $i + 1, 'url' => get_permalink($id), 'name' => get_the_title($id));
    }
    $data = array(
        '@context'        => 'https://schema.org',
        '@type'           => 'CollectionPage',
        'name'            => wp_strip_all_tags(kmpr_game_opt('ga_title')),
        'url'             => get_post_type_archive_link('game'),
        'inLanguage'      => 'fa-IR',
        'mainEntity'      => array('@type' => 'ItemList', 'itemListElement' => $items),
    );
    return '<script type="application/ld+json">' . wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>';
}

/* =========================================================================
 * Daily challenge (deterministic per site-day)
 * ====================================================================== */
function kmpr_games_daily()
{
    $targets = array('jota' => 6000, 'bug-hunter' => 3000, 'type-code' => 450, 'stack-memory' => 4000, 'pixel-runner' => 2500, 'hex-hunter' => 3000, 'snake' => 900, 'sky-shooter' => 4000);
    $games   = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 50, 'orderby' => 'ID', 'order' => 'ASC', 'fields' => 'ids', 'no_found_rows' => true));
    $pool    = array();
    foreach ($games as $id) {
        $engine = (string) kmpr_game_meta($id, 'game_engine');
        if (isset($targets[$engine])) {
            $pool[] = array('id' => $id, 'engine' => $engine);
        }
    }
    if (!$pool) {
        return null;
    }
    $date = wp_date('Y-m-d');
    $pick = $pool[abs(crc32('kmpr-daily-' . $date)) % count($pool)];
    // ±25% variation, rounded to a friendly number.
    $mult   = 0.75 + (abs(crc32('t' . $date)) % 51) / 100;
    $target = (int) (round($targets[$pick['engine']] * $mult / 50) * 50);
    return array('id' => $pick['id'], 'engine' => $pick['engine'], 'target' => max(50, $target), 'date' => $date);
}

/**
 * Render player badges (from the kmpr_game_player_badges filter) as small chips.
 */
function kmpr_game_badges_html($badges)
{
    $out = '';
    foreach ((array) $badges as $b) {
        $out .= ' <span class="game-badge">' . esc_html($b) . '</span>';
    }
    return $out;
}

/**
 * Persian-formatted integer with Persian thousands separator.
 */
function kmpr_game_num($n)
{
    return kmpr_fa_num(number_format((float) $n, 0, '.', '٬'));
}

/**
 * Body class for Game Center pages (arcade header/footer swap in header.php / footer.php).
 */
add_filter('body_class', function ($classes) {
    if (kmpr_is_games_page()) {
        $classes[] = 'is-arcade';
    }
    return $classes;
});

/**
 * One-time seed of game posts for engines added in code (runs once per seed version, admin only).
 * Skips an engine when any post (any status) already uses it, so deleting/drafting is respected.
 */
add_action('admin_init', function () {
    $ver = 20;
    if ((int) get_option('kmpr_games_seed', 0) >= $ver || !current_user_can('manage_options')) {
        return;
    }
    update_option('kmpr_games_seed', $ver, false);
    $seed = array(
        'iran-quiz' => array(
            'title'   => 'ایران‌گرد',
            'slug'    => 'iran-gard',
            'content' => 'یک مسابقه سریع دور ایران: مرکز استان‌ها، سوغات شهرها و جاذبه‌های تاریخی را در ۶۰ ثانیه حدس بزن. هر جواب درست ۲ ثانیه وقت اضافه می‌دهد.',
            'tagline' => 'مرکز استان، سوغات و جاذبه‌ها را در ۶۰ ثانیه حدس بزن',
            'how'     => "سؤال را بخوان و از ۴ گزینه جواب درست را بزن\nهر جواب درست ۲ ثانیه وقت اضافه و ضریب امتیاز می‌دهد\nجواب غلط ۳ ثانیه از وقتت کم می‌کند",
            'desk'    => "۱ تا ۴ | انتخاب گزینه\nEsc | توقف",
            'mob'     => 'روی گزینه درست ضربه بزن',
            'accent'  => 'emerald',
            'diff'    => 'easy',
            'cat'     => 'iranian',
        ),
        'haft-sin' => array(
            'title'   => 'سفره هفت‌سین',
            'slug'    => 'haft-sin',
            'content' => 'روی سفره چیزهای مختلفی ظاهر می‌شود؛ فقط آن‌هایی را بردار که با «س» شروع می‌شوند. هر هفت سین اصلی را جمع کن تا سفره کامل شود و امتیاز ویژه بگیری.',
            'tagline' => 'فقط سین‌ها را بردار و سفره را کامل کن',
            'how'     => "فقط آیتم‌هایی که با «س» شروع می‌شوند را بزن\nزدن آیتم اشتباه یک جان کم می‌کند (۳ جان)\nهر ۷ سین اصلی = سفره کامل و ۷۰۰ امتیاز",
            'desk'    => "کلیک | برداشتن\nاعداد ۱ تا ۹ (نام‌پد) | خانه‌ها",
            'mob'     => 'روی سین‌ها ضربه بزن',
            'accent'  => 'rose',
            'diff'    => 'medium',
            'cat'     => 'iranian',
        ),
        'air-hockey' => array(
            'title'   => 'ایرهاکی',
            'slug'    => 'air-hockey',
            'content' => 'ایرهاکی سریع: با مهره‌ات دیسک را به دروازه حریف بزن. یک به یک یا دو به دو، با ربات، روی یک گوشی یا آنلاین با دوستت. در لیگ هم شش جام و کلی قیافه تازه برای مهره‌ات منتظر توست.',
            'tagline' => 'یک به یک، دو به دو یا لیگ؛ با ربات یا آنلاین',
            'how'     => "مهره‌ات را با انگشت یا موس حرکت بده\nدیسک را به دروازه آبی بزن\nدیسک بیشتر از ۷ ثانیه در یک نیمه بماند، به حریف می‌رسد\nدو به دو: هر کس گوشه خودش را دارد؛ جای خالی را ربات پر می‌کند\nلیگ: پنج حریف را ببر، اول شو و یک قیافه تازه باز کن",
            'desk'    => "موس | حرکت مهره\nجهت‌نماها یا W A S D | حرکت مهره\nدو نفره | جهت‌نماها و W A S D\nP | مکث",
            'mob'     => "انگشتت را روی میز بکش؛ مهره کمی جلوتر از انگشتت است\nدو نفره: هر نفر نیمه خودش را لمس کند",
            'accent'  => 'sky',
            'diff'    => 'medium',
            'cat'     => 'sport',
        ),
        'penalty' => array(
            'title'   => 'ضربات پنالتی',
            'slug'    => 'penalty',
            'content' => 'ضربات پنالتی ۵ به ۵ و بعد گل طلایی. شوت بزن، دروازه‌بانی کن و حواست به نگاه حریف باشد. مقابل ربات یا دو نفره.',
            'tagline' => '۵ ضربه، بعد گل طلایی؛ مقابل ربات یا دو نفره',
            'how'     => "وقتی شوت می‌زنی یکی از ۶ گوشه دروازه را بزن\nوقتی دروازه‌بانی، به یکی از گوشه‌ها شیرجه بزن\nربات قبل از شوت به یک گوشه نگاه می‌کند؛ همیشه راست نمی‌گوید!",
            'desk'    => "کلیک | انتخاب گوشه\n۷ ۸ ۹ / ۴ ۵ ۶ | گوشه‌های دروازه",
            'mob'     => 'روی گوشه دروازه ضربه بزن',
            'accent'  => 'emerald',
            'diff'    => 'easy',
            'cat'     => 'sport',
        ),
        'basket' => array(
            'title'   => 'پرتاب سه‌امتیازی',
            'slug'    => 'basket-shot',
            'content' => 'بسکتبال دوبعدی: توپ را بکش و رها کن تا وارد سبد شود. تک‌نفره ۶۰ ثانیه، یا ۲ تا ۴ نفره به‌نوبت روی یک دستگاه.',
            'tagline' => 'بکش، رها کن، تور! تا ۴ نفر به‌نوبت',
            'how'     => "توپ را بگیر و به عقب بکش؛ خط‌چین مسیر را نشان می‌دهد\nرها کن تا پرتاب شود\nبدون برخورد به حلقه = ۳ امتیاز، با برخورد = ۲",
            'desk'    => "کشیدن و رها کردن موس | پرتاب",
            'mob'     => 'توپ را بکش و رها کن',
            'accent'  => 'amber',
            'diff'    => 'easy',
            'cat'     => 'sport',
        ),
        'slide-puzzle' => array(
            'title'   => 'پازل کشویی',
            'slug'    => 'slide-puzzle',
            'content' => 'خانه‌ها را بلغزان تا اعداد مرتب شوند. از ۳×۳ شروع می‌شود و تا ۵×۵ سخت‌تر می‌شود؛ ۱۸۰ ثانیه وقت داری.',
            'tagline' => 'اعداد را مرتب کن؛ از ۳×۳ تا ۵×۵',
            'how'     => "روی خانه‌ای که کنار جای خالی است بزن\nاعداد را به ترتیب ۱، ۲، ۳… مرتب کن\nهر تخته حل‌شده ۱۵ ثانیه وقت اضافه می‌دهد",
            'desk'    => "کلیک | لغزاندن\nجهت‌نماها | لغزاندن",
            'mob'     => 'روی خانه‌ها ضربه بزن',
            'accent'  => 'violet',
            'diff'    => 'medium',
            'cat'     => 'puzzle',
        ),
        'sudoku' => array(
            'title'   => 'سودوکو ۶×۶',
            'slug'    => 'sudoku',
            'content' => 'سودوکوی کوچک و سریع: هر ردیف، ستون و جعبه ۲×۳ باید اعداد ۱ تا ۶ را یک‌بار داشته باشد. ۳ اشتباه = پایان.',
            'tagline' => 'سودوکوی کوچک و سریع برای هر روز',
            'how'     => "یک خانه خالی را انتخاب کن و عدد بزن\nهر ردیف، ستون و جعبه ۱ تا ۶ را یک‌بار دارد\nسه اشتباه = پایان دور",
            'desk'    => "۱ تا ۶ | وارد کردن عدد\nجهت‌نماها | جابه‌جایی\nBackspace | پاک کردن",
            'mob'     => 'خانه را بزن، بعد عدد را',
            'accent'  => 'sky',
            'diff'    => 'medium',
            'cat'     => 'puzzle',
        ),
        'hanoi' => array(
            'title'   => 'برج‌های هانوی',
            'slug'    => 'hanoi',
            'content' => 'معمای کلاسیک: کل برج را به آخرین میله منتقل کن؛ دیسک بزرگ هیچ‌وقت روی کوچک نمی‌نشیند. از ۳ تا ۷ دیسک.',
            'tagline' => 'معمای کلاسیک؛ با کمترین حرکت ببر',
            'how'     => "یک میله را انتخاب کن، بعد میله مقصد را\nدیسک بزرگ‌تر روی کوچک‌تر نمی‌رود\nکمترین حرکت = بیشترین امتیاز",
            'desk'    => "۱ ۲ ۳ | انتخاب میله",
            'mob'     => 'روی میله‌ها ضربه بزن',
            'accent'  => 'amber',
            'diff'    => 'hard',
            'cat'     => 'puzzle',
        ),
    );
    $seed['korosh-run'] = array(
        'title'   => 'کوروش ران',
        'slug'    => 'korosh-run',
        'content' => 'ماجراجویی پلتفرمر دوبعدی با شخصیت پیکسلی کوروش: عینک آفتابی، ریش و قهوه همیشگی! از خیابان‌های تهران تا دفتر شبانه و کویر تخت جمشید بدو، روی باگ‌ها بپر، از بلوک‌های کد سکه و قهوه بگیر و خودت را به موشک دیپلوی برسان. موسیقی چیپ‌تیون اختصاصی هر دنیا.',
        'tagline' => 'بپر، قهوه بخور، باگ‌ها را له کن و دیپلوی کن!',
        'how'     => "با جهت‌ها حرکت کن و با پرش روی دشمن‌ها فرود بیا\nبه بلوک‌های «{ }» از زیر ضربه بزن تا سکه یا قهوه بدهد\nقهوه تو را بزرگ می‌کند و می‌توانی دانه قهوه پرتاب کنی\nبه موشک DEPLOY آخر مرحله برس؛ سه دنیا و شش مرحله",
        'desk'    => "← → یا A D | حرکت\nSpace / ↑ / W | پرش (نگه داشتن = پرش بلندتر)\nShift | دویدن\nX یا J | پرتاب دانه قهوه",
        'mob'     => 'دکمه‌های پایین صفحه: چپ/راست، پرش و قهوه (گوشی را افقی کنید)',
        'accent'  => 'amber',
        'diff'    => 'medium',
        'cat'     => 'adventure',
        'featured' => true,
    );
    $seed['tehran-metro'] = array('title' => 'کوروش در مترو تهران', 'slug' => 'tehran-metro', 'content' => 'کوروش با قهوه‌اش در تونل‌های مترو تهران می‌دود: از روی گیت‌ها بپر، زیر تابلوها سُر بخور و بلیت جمع کن. هر ایستگاه سرعت بیشتر می‌شود.', 'tagline' => 'از تجریش تا کهریزک بدو؛ بپر، سُر بخور، بلیت جمع کن', 'how' => "از روی گیت‌ها و جعبه‌ها بپر\nزیر تابلوهای زرد سُر بخور\nقهوه یک بار از تو محافظت می‌کند", 'desk' => "Space / ↑ | پرش\n↓ | سُر خوردن", 'mob' => 'ضربه = پرش · کشیدن به پایین = سُر خوردن', 'accent' => 'rose', 'diff' => 'medium', 'cat' => 'adventure');
    $seed['qahvechi'] = array('title' => 'قهوه‌چی', 'slug' => 'qahvechi', 'content' => 'کافه کوروش شلوغ است! سفارش هر مشتری را ببین، مواد را در فنجان بریز و قبل از تمام شدن حوصله‌اش سرو کن. هر روز نوشیدنی‌های جدید اضافه می‌شود.', 'tagline' => 'سفارش‌ها را درست و سریع سرو کن', 'how' => "سفارش مشتری را روی حباب بخوان\nمواد را بزن تا در فنجان ریخته شود\nروی همان مشتری بزن تا سرو شود؛ ۳ مشتری از دست رفته = پایان", 'desk' => "۱ تا ۶ | مواد\nQ W E | سرو به صندلی ۱ تا ۳\nBackspace | خالی کردن فنجان", 'mob' => 'روی مواد و بعد روی مشتری ضربه بزن', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'arcade');
    $seed['debugger'] = array('title' => 'دیباگر', 'slug' => 'debugger', 'content' => 'کد خراب شده! قطعه‌های مسیر اجرا را بچرخان تا جریان داده از main() به return برسد و Build پاس شود. تخته‌ها کم‌کم بزرگ‌تر می‌شوند.', 'tagline' => 'قطعه‌ها را بچرخان تا Build پاس شود', 'how' => "روی هر خانه بزن تا ۹۰ درجه بچرخد\nمسیر روشن را از main() به return برسان\nهر باگ رفع‌شده ۲۵ ثانیه وقت اضافه می‌دهد", 'desk' => "کلیک | چرخاندن خانه", 'mob' => 'روی خانه‌ها ضربه بزن', 'accent' => 'sky', 'diff' => 'medium', 'cat' => 'puzzle');
    $seed['foosball'] = array('title' => 'فوتبال دستی', 'slug' => 'foosball', 'content' => 'فوتبال دستی روی یک گوشی: هر نفر نیمه خودش را لمس می‌کند و میله‌ها را جابه‌جا می‌کند. مقابل ربات در سه سطح یا دو نفره با دوستت.', 'tagline' => 'دو نفره روی یک گوشی یا مقابل ربات', 'how' => "انگشتت را در نیمه خودت بکش تا میله‌ها حرکت کنند\nلمس = ضربه قدرتی\nاولین کسی که به تعداد گل برسد برنده است", 'desk' => "← → | میله‌های قرمز\nSpace | ضربه\nA D / S | بازیکن آبی (دو نفره)", 'mob' => 'هر نفر نیمه خودش را لمس کند', 'accent' => 'emerald', 'diff' => 'easy', 'cat' => 'sport');
    $seed['esm-famil'] = array('title' => 'اسم‌فامیل سریع', 'slug' => 'esm-famil', 'content' => 'اسم‌فامیل همیشگی، این بار سریع و تک‌نفره: حرف و دسته می‌آید، از چهار گزینه کلمه درست را انتخاب کن و برگه را کامل کن.', 'tagline' => 'حرف، دسته، جواب؛ سریع‌تر از همه!', 'how' => "حرف و دسته (اسم، شهر، حیوان، …) نمایش داده می‌شود\nکلمه‌ای را بزن که هم در آن دسته است و هم با آن حرف شروع می‌شود\nجواب درست ۲ ثانیه وقت اضافه می‌دهد", 'desk' => "۱ تا ۴ | انتخاب گزینه", 'mob' => 'روی گزینه درست ضربه بزن', 'accent' => 'violet', 'diff' => 'easy', 'cat' => 'iranian');
    $seed['korosh-run']['refresh'] = true;
    $seed['korosh-run']['title'] = 'کوروش دیباگر';
    $seed['korosh-run']['content'] = 'پلتفرمری بر اساس شب‌های واقعی کاری کوروش: شبی که سایت کمپین ماست سون کاله درست قبل از قرعه‌کشی از دسترس خارج شد و کوروش تا صبح سایت را از نو ساخت (و سایت قبلی درست همان موقع برگشت!)، روز قرعه‌کشی و هجوم مردم، فروشگاه گیلدا که درست وقتی مشتری‌ها آمدند درگاهش قطع شد، و قیمت‌های زنده خانه سرمایه. داستان کمیک هر مرحله را دنبال کن، با قهوه، لپ‌تاپ و جت‌پک باگ‌ها را دیباگ کن، باس‌ها را شکست بده و دکمه DEPLOY را بزن.';
    $seed['korosh-run']['tagline'] = 'شب دیپلوی، ارتش باگ‌ها و یک لیوان قهوه؛ دیباگشان کن!';
    $seed['korosh-run']['how']  = "بپر، باگ‌ها را له کن و به بلوک‌های «{ }» از زیر ضربه بزن\nقهوه ☕ = دانه قهوه، لپ‌تاپ 💻 = شلیک کد، جت‌پک 🚀 = پرش دوبل؛ هر بار فقط یکی\nسرورهای ▼ و بلوک‌های نامرئی راز دارند؛ آخر هر دنیا یک باس منتظر است";
    $seed['korosh-run']['desk'] = "← → | حرکت\nSpace / ↑ | پرش\nShift | دویدن\nX | قدرت\n↓ | ورود به سرور مخفی";
    $seed['rhythm-code'] = array('title' => 'ریتم کد', 'slug' => 'rhythm-code', 'content' => 'نت‌ها روی چهار خط پایین می‌آیند؛ درست وقتی به خط ضربه رسیدند بزن. موسیقی چیپ‌تیون اختصاصی، هر آهنگ سریع‌تر از قبلی.', 'tagline' => 'همراه موسیقی بزن، کمبو بساز', 'how' => "نت‌ها روی چهار خط پایین می‌آیند\nوقتی نت به دایره رسید، کلید همان خط را بزن\nدقت ۶۰٪ = آهنگ بعدی سریع‌تر", 'desk' => "D F J K | چهار خط", 'mob' => 'روی خط‌ها ضربه بزن', 'accent' => 'violet', 'diff' => 'medium', 'cat' => 'skill');
    $seed['math-sprint'] = array('title' => 'درست یا غلط', 'slug' => 'math-sprint', 'content' => 'یک معادله می‌بینی؛ درست است یا غلط؟ سریع جواب بده. اول جمع و تفریق، بعد ضرب و تقسیم با عددهای بزرگ‌تر.', 'tagline' => 'حساب ذهنی سریع: درست یا غلط؟', 'how' => "معادله را ببین و تصمیم بگیر درست است یا غلط\nجواب درست ۱ ثانیه وقت اضافه می‌دهد، غلط ۲ ثانیه کم می‌کند\nهر ۸ جواب درست، سطح بالا می‌رود", 'desk' => "→ | درست\n← | غلط", 'mob' => 'روی درست یا غلط ضربه بزن', 'accent' => 'sky', 'diff' => 'easy', 'cat' => 'puzzle');
    $seed['tehran-taxi'] = array('title' => 'تاکسی تهران', 'slug' => 'tehran-taxi', 'content' => 'با تاکسی زرد از وسط ترافیک تهران رد شو: از ماشین‌ها، اتوبوس‌ها و چاله‌ها جا خالی بده، مسافر سوار کن و بنزین بگیر.', 'tagline' => 'در ترافیک تهران جا خالی بده و مسافر بزن', 'how' => "بین سه لاین جابه‌جا شو و به ماشین‌ها نخور\nمسافرها را سوار کن تا امتیاز بگیری\nبنزین یک جان برمی‌گرداند؛ سه تصادف = پایان", 'desk' => "← → | تغییر لاین", 'mob' => 'سمت چپ/راست صفحه را بزن یا بکش', 'accent' => 'amber', 'diff' => 'medium', 'cat' => 'adventure');
    $seed['caspian-fishing'] = array('title' => 'ماهیگیری خزر', 'slug' => 'caspian-fishing', 'content' => 'یک غروب آرام کنار دریای خزر: قلاب را پایین بفرست، صبر کن ماهی نوک بزند و در لحظه درست بکش. کیلکا، سفید، کپور، قزل‌آلا و اگر خوش‌شانس باشی، تاس‌ماهی!', 'tagline' => 'آرام بگیر، قلاب بینداز، خاویار بگیر', 'how' => "نگه دار تا قلاب پایین برود، رها کن تا بایستد\nوقتی ماهی نوک زد، وقتی عقربه در ناحیه سبز است بزن\nپوتین کهنه ۵ ثانیه وقت کم می‌کند!", 'desk' => "Space / ↓ | پایین بردن قلاب و کشیدن\n↑ | بالا آوردن قلاب", 'mob' => 'نگه دار و در لحظه درست ضربه بزن', 'accent' => 'sky', 'diff' => 'easy', 'cat' => 'casual');
    $seed['mench'] = array('title' => 'منچ', 'slug' => 'mench', 'content' => 'همان منچ دورهمی‌های خانوادگی، این بار روی گوشی: مهره‌ها را با تاس از خانه بیرون بیاور، دور صفحه بچرخان، مهره حریف را بزن و هر چهار مهره را به مرکز برسان. مقابل ربات در سه سطح، دو و چهار نفره روی یک گوشی، یا آنلاین با دو تا چهار نفر که هر کس با گوشی خودش بازی می‌کند.', 'tagline' => 'تاس بریز، بزن، برسون خونه!', 'how' => "تاس را بزن؛ با ۶ مهره از خانه بیرون می‌آید و دوباره می‌ریزی\nروی مهره حریف بنشینی، او به خانه برمی‌گردد (خانه‌های ستاره امن‌اند)\nهر چهار مهره را زودتر از بقیه به مرکز برسان", 'desk' => "Space / Enter | ریختن تاس\n۱ تا ۴ | انتخاب مهره", 'mob' => 'روی تاس وسط صفحه بزن، بعد مهره روشن را لمس کن', 'accent' => 'rose', 'diff' => 'easy', 'cat' => 'iranian');
    $seed['server-ping'] = array('title' => 'پینگ سرور', 'slug' => 'server-ping', 'content' => 'بسته داده دور سرور می‌چرخد؛ درست وقتی داخل پورت سبز است ضربه بزن تا پینگ برسد. هر پینگ مسیر را برعکس و سرعت را بیشتر می‌کند و پورت‌ها تنگ‌تر می‌شوند. بازی یک‌انگشتی و سریع برای رکوردزدن.', 'tagline' => 'یک انگشت، یک لحظه دقیق؛ پینگ را از دست نده', 'how' => "هر جای صفحه بزن وقتی بسته داخل پورت سبز است\nوسط پورت = ضربه دقیق و ضریب امتیاز بیشتر\nزود بزنی یا بسته از پورت رد شود، Timeout می‌شوی", 'desk' => "Space / Enter | پینگ", 'mob' => 'هر جای صفحه ضربه بزن', 'accent' => 'emerald', 'diff' => 'medium', 'cat' => 'arcade');
    $seed['bits'] = array('title' => 'صفر و یک', 'slug' => 'bits', 'content' => 'پازل منطقی باینری برای برنامه‌نویس‌ها: جدول را با ۰ و ۱ پر کن؛ سه رقم یکسان کنار هم نیاید، تعداد صفر و یک هر ردیف و ستون برابر باشد و هیچ دو ردیفی یکی نباشد. از ۶×۶ تا ۸×۸ و هر بورد با زمان خودش.', 'tagline' => 'جدول بیت‌ها را بدون باگ کامپایل کن', 'how' => "روی خانه بزن: خالی ← ۰ ← ۱\nسه رقم یکسان کنار هم ممنوع؛ هر ردیف و ستون نصف ۰ و نصف ۱\nدو ردیف یا دو ستون نباید عین هم باشند", 'desk' => "جهت‌نماها | جابه‌جایی\n۰ / ۱ | نوشتن بیت\nBackspace | پاک کردن\nH | راهنما", 'mob' => 'روی خانه‌ها ضربه بزن تا ۰ و ۱ عوض شود', 'accent' => 'emerald', 'diff' => 'medium', 'cat' => 'puzzle');
    $seed['naqqash'] = array('title' => 'نقاش‌باشی', 'slug' => 'naqqash', 'content' => 'دورهمی آنلاین نقاشی و حدس: هر نوبت یک نفر نقاش‌باشیِ جمع می‌شود و کلمه‌ای مخفی را می‌کشد، بقیه با تایپ حدس می‌زنند. هرچه زودتر حدس بزنی امتیاز بیشتری می‌گیری و نقاش هم برای هر حدس درست امتیاز می‌برد. ۲ تا ۸ نفر با کد اتاق، لینک دعوت یا بازی سریع.', 'tagline' => 'بکش، حدس بزن، نقاش‌باشی جمع شو!', 'how' => "یک اتاق بساز و لینکش را برای دوستانت بفرست (۲ تا ۸ نفر)\nنقاش یکی از سه کلمه را انتخاب می‌کند و می‌کشد؛ بقیه حدس را تایپ می‌کنند\nحدس سریع‌تر = امتیاز بیشتر؛ آخر دورها سکوی برنده‌ها", 'desk' => "موس | کشیدن\nEnter | ارسال حدس\nCtrl+Z | برگرداندن خط", 'mob' => 'با انگشت روی بوم بکش؛ حدس را پایین صفحه تایپ کن', 'accent' => 'sky', 'diff' => 'easy', 'cat' => 'casual');
    $seed['cinema-quiz'] = array('title' => 'فیلم‌باز', 'slug' => 'cinema-quiz', 'content' => 'معمای سینمایی: فیلم را فقط از روی چند ایموجی حدس بزن. اگر گیر کردی سرنخ بگیر؛ اول داستان فیلم در یک جمله، بعد کارگردانش. از سینمای ایران (فرهادی، مجیدی، کیارستمی، مهرجویی و…) تا سینمای جهان و انیمیشن‌ها. هرچه سرنخ کمتر و جواب سریع‌تر، امتیاز بیشتر.', 'tagline' => 'از روی ایموجی فیلم را حدس بزن', 'how' => "ایموجی‌ها را ببین و از چهار گزینه فیلم درست را انتخاب کن\nسرنخ اول داستان را نشان می‌دهد و سرنخ دوم کارگردان را؛ هر سرنخ امتیاز را کم می‌کند\n۲۰ ثانیه وقت داری؛ جواب غلط یک پاپ‌کورن (جان) کم می‌کند", 'desk' => "۱ تا ۴ | انتخاب گزینه\nH | سرنخ", 'mob' => 'روی گزینه درست ضربه بزن؛ دکمه سرنخ پایین صفحه است', 'accent' => 'rose', 'diff' => 'easy', 'cat' => 'puzzle');
    $seed['dice-poker'] = array('title' => 'پوکر تاس', 'slug' => 'dice-poker', 'content' => 'یک دست تاس در قهوه‌خانه: پنج تاس داری و سه بار می‌توانی بریزی؛ بین هر بار تاس‌های خوب را نگه دار و بهترین دست را بساز، از جفت و دو جفت تا ردیف، فول و پنج‌تایی. مقابل هوش مصنوعی، دو نفره روی یک گوشی یا آنلاین با دوستانت؛ در بازی آنلاین تاس‌ها روی سرور ریخته می‌شوند.', 'tagline' => 'پنج تاس، سه بار ریختن، بهترین دست می‌برد', 'how' => "تاس بریز؛ روی تاس‌های خوب بزن تا نگه داشته شوند و دوباره بریز (حداکثر ۳ بار)\nدست‌ها از ضعیف به قوی: جفت، دو جفت، سه‌تایی، ردیف، فول، چهارتایی، پنج‌تایی\nهر دست دست بهتر می‌برد؛ اکثریت دست‌ها = برنده مسابقه", 'desk' => "Space / Enter | ریختن تاس\n۱ تا ۵ | نگه‌داشتن تاس\nS | بایست", 'mob' => 'روی تاس‌ها بزن تا نگه داشته شوند؛ دکمه‌ها برای ریختن و ایستادن', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'casual');
    $seed['bug-breaker'] = array('title' => 'باگ‌شکن', 'slug' => 'bug-breaker', 'content' => 'ویرایشگر کد پر از باگ شده! با لپ‌تاپ توپ کد «{ }» را برگردان و باگ‌ها را بشکن. باگ‌های سرسخت دو ضربه می‌خواهند و دیوار فایروال نمی‌شکند. قهوه لپ‌تاپ را پهن می‌کند، مالتی‌ترد توپ را سه تا می‌کند و هات‌فیکس یک بار نجاتت می‌دهد.', 'tagline' => 'توپ کد را برگردان، همه باگ‌ها را بشکن', 'how' => "با لپ‌تاپ توپ را برگردان تا به باگ‌ها بخورد\nهرچه ضربه‌های پشت‌سرهم بیشتر، ضریب امتیاز بیشتر\nپاورآپ‌ها را بگیر؛ اگر توپ از پایین بیفتد یک جان کم می‌شود", 'desk' => "← → / موس | حرکت لپ‌تاپ\nSpace / کلیک | پرتاب توپ", 'mob' => 'انگشتت را بکش تا لپ‌تاپ حرکت کند؛ ضربه = پرتاب', 'accent' => 'emerald', 'diff' => 'easy', 'cat' => 'arcade');
    $seed['piano'] = array('title' => 'پیانو', 'slug' => 'piano', 'content' => 'یک پیانوی واقعی روی گوشی و کامپیوتر: آزاد بنواز، با چند انگشت آکورد بگیر و با پدال صدا را نگه دار. در بخش یادگیری نت‌ها روی کلیدها پایین می‌آیند؛ قدم‌به‌قدم یاد بگیر، گوش بده یا با ریتم بزن و ستاره جمع کن. از «چشمک بزن ستاره کوچولو» و «سرود شادی» تا «تولدت مبارک» و دو آهنگ ایرانی ساخته گیم‌سنتر.', 'tagline' => 'بنواز، یاد بگیر، ستاره جمع کن', 'how' => "در «نواختن آزاد» هر کلیدی را بزن؛ چند انگشت = آکورد\nدر «یادگیری» یک آهنگ و روش را انتخاب کن؛ کلید روشن را بزن\nحالت «با ریتم» دقت را می‌سنجد و امتیاز و ستاره می‌دهد", 'desk' => "Z تا M و Q تا ] | کلیدهای پیانو (قابل تنظیم با «کلیدها»)\nSpace | پدال\n← → | اکتاو", 'mob' => 'روی کلیدها بزن؛ چند انگشت با هم = آکورد. گوشی را افقی کنی کلیدها بیشتر می‌شود', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'skill');
    $seed['dor'] = array('title' => 'دور', 'slug' => 'dor', 'content' => 'بازی دورهمی حدس کلمه با یک گوشی: ۴، ۶ یا ۸ نفر دور هم می‌نشینید و هر کس با نفر روبه‌رویش هم‌تیم است. کلمه را بدون گفتن خودش به هم‌تیمی‌ات برسان؛ تا وقتی حدس نزده زمان تیم شما خرج می‌شود و بعد گوشی به نفر کناری می‌رسد. آخر بازی، تیمی که کمترین زمان را خرج کرده برنده است.', 'tagline' => 'کلمه را نگو، فقط برسان؛ زمان تیمت دارد می‌رود', 'how' => "از ۴ تا ۸ نفر دور هم بنشینید؛ هر کس با نفر روبه‌رویش هم‌تیم است\nکلمه را ببین و بدون گفتن خود کلمه یا هم‌خانواده‌اش به هم‌تیمی‌ات برسان\nتا نگوید، زمان تیم شما خرج می‌شود؛ آخر بازی تیمی برنده است که زمان کمتری خرج کرده", 'desk' => "Space / Enter | درست گفت\nS | رد کردن\nF | خطا", 'mob' => 'گوشی را دست‌به‌دست کنید؛ دکمه بزرگ یعنی هم‌تیمی درست گفت', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'casual');
    $seed['style'] = array('title' => 'استایل روز', 'slug' => 'style', 'content' => 'یک مغازه لباس داری و هر روز سه مشتری: یکی شام خانه مادرشوهر دعوت است، یکی خواستگاری دارد که نمی‌خواهد، یکی سی‌وشش ساعت است نخوابیده. به حرفشان گوش بده، خواسته‌های پنهانشان را بفهم، لباسشان را عوض کن و چند ساعت بعد پیامشان را بخوان. هر روز یک موضوع مشترک هم هست که استایلت را برایش روی رانوی می‌فرستی تا بقیه رأی بدهند، و می‌توانی با یک دوست دوئل کنی.', 'tagline' => 'مغازه لباس خودت، با مشتری‌هایی که هر کدام یک ماجرا دارند', 'how' => "ماجرای مشتری را بشنو و لباسش را عوض کن\nسه خواسته پنهانش را از حرف‌هایش بفهم، یا روی قلب‌ها بزن و بپرس\nاستایل روزت را روی رانوی بفرست یا با دوستت دوئل کن", 'desk' => "موس | انتخاب لباس، رنگ و طرح\nCtrl+Z | یک قدم برگشت", 'mob' => 'روی لباس و رنگ بزن؛ ردیف‌ها را با انگشت بکش', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'casual');
    $seed['film-duel'] = array('title' => 'دوئل فیلم', 'slug' => 'film-duel', 'content' => 'مسابقه دو نفره اطلاعات سینمایی با سؤال‌های چهارگزینه‌ای: موضوع را انتخاب کن، هم‌زمان با حریفت آنلاین جواب بده یا کنار هم یک گوشی را دست‌به‌دست کنید. سینمای ایران، سینمای جهان، انیمیشن، کارگردان‌ها، شخصیت‌ها و چند موضوع دیگر.', 'tagline' => 'دو نفر، یک موضوع؛ کی بیشتر فیلم دیده؟', 'how' => "با دوستت آنلاین بازی کن یا یک گوشی را دست‌به‌دست کنید\nهر دور یک موضوع سینمایی و چند سؤال چهارگزینه‌ای\nجواب درست بیشتر می‌برد؛ در تساوی، هر کس زودتر تمام کرده برنده است", 'desk' => "۱ تا ۴ | انتخاب گزینه\nEnter | ادامه", 'mob' => 'روی گزینه درست بزن؛ سریع‌تر = امتیاز بیشتر', 'accent' => 'rose', 'diff' => 'medium', 'cat' => 'puzzle');
    $seed['golchin'] = array('title' => 'گل‌چین', 'slug' => 'golchin', 'content' => 'یک گل‌فروشی آرام با گلدان‌هایی که گل‌هایشان قاطی شده. نرگس، لاله، شقایق، زنبق و هشت گل دیگر را جابه‌جا کن تا در هر گلدان فقط یک گل بماند؛ گلدان مرتب دسته‌گل می‌شود و از قفسه می‌رود. نه وقت داری نه جان، هر وقت خواستی برگرد عقب. قفسه‌ها تمام نمی‌شوند و کم‌کم غنچه‌های بسته، سفارش مشتری و گلدان روبان‌دار هم از راه می‌رسند. با یک دوست هم می‌توانی آنلاین روی سه قفسه یکسان مسابقه بدهی.', 'tagline' => 'گل‌های قاطی را مرتب کن و دسته‌گل ببند', 'how' => "روی یک گلدان بزن تا گل جلویی‌اش بیرون بیاید، بعد روی گلدان مقصد بزن\nنوبت گل‌ها از جلو به عقب است: اول پایین‌ترین گل که روشن‌تر است، آخر از همه بالایی\nگل فقط کنار گل هم‌نوع خودش یا در گلدان خالی می‌نشیند؛ هر گلدان ۴ شاخه جا دارد\nچهار شاخه از یک گل، دسته‌گل می‌شود؛ همه را ببند تا قفسه جمع شود", 'desk' => "موس | برداشتن و گذاشتن گل\nجهت‌نماها و Enter | بازی با کیبورد\nU | یک قدم عقب", 'mob' => 'روی گلدان بزن تا گل جلویی را برداری، بعد روی گلدان مقصد بزن', 'accent' => 'emerald', 'diff' => 'easy', 'cat' => 'casual');
    $seed['rafigh'] = array('title' => 'منو می‌شناسی؟', 'slug' => 'rafigh', 'content' => 'یک بازی برای دو نفر که همدیگر را دوست دارند. هر دور یک سؤال درباره یکی از شماست: او جواب خودش را می‌زند، دیگری حدس می‌زند، و بعد هر دو جواب را با هم می‌بینید. ده سؤال از چهار دسته روزمره، سفر و خوراکی، دل و رفاقت و خنده‌دار، و آخرش یک کارت که می‌گوید چقدر هم را می‌شناسید. با یک گوشی دست‌به‌دست کنید، یا لینک را برای دوستت بفرست و هر کس با گوشی خودش بازی کند. جواب‌ها تا آخر هر سؤال پنهان می‌مانند و جایی نگه داشته نمی‌شوند.', 'tagline' => 'ده سؤال درباره خودتان؛ ببین دوستت چند تا را درست حدس می‌زند', 'how' => "دو نفر لازم است: با یک گوشی کنار هم، یا آنلاین با لینک دعوت\nسؤال درباره یکی از شماست؛ او جواب خودش را می‌زند و دیگری پنهانی حدس می‌زند\nبعد هر دو جواب را می‌بینید و نوبت عوض می‌شود؛ بعد از ده سؤال کارت نتیجه آماده است", 'desk' => "موس | انتخاب جواب\n۱ تا ۴ | انتخاب با کیبورد\nEnter | سؤال بعدی", 'mob' => 'روی جواب بزن؛ در حالت یک گوشی، هر وقت بازی گفت گوشی را به دوستت بده', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'casual');
    $seed['hokm'] = array('title' => 'حکم', 'slug' => 'hokm', 'content' => 'محبوب‌ترین بازی ورق ایرانی، دونفره، سه‌نفره یا چهارنفره. دونفره رودررو بازی می‌کنی و برگ‌هایت را خودت یکی‌یکی از روی دسته انتخاب می‌کنی. سه‌نفره هر کس برای خودش است و چهارنفره با یارت مقابل دو حریف می‌نشینی. همه را می‌توانی با ربات یا آنلاین با آدم واقعی بازی کنی؛ سر میز سه‌نفره و چهارنفره جای خالی را ربات پر می‌کند.', 'tagline' => 'دونفره، سه‌نفره یا چهارنفره، با ربات یا آنلاین با دوستانت', 'how' => "اول انتخاب کن دونفره، سه‌نفره یا چهارنفره؛ حاکم از روی پنج برگ اول، خال حکم را انتخاب می‌کند\nباید هم‌خال زمین بازی کنی؛ اگر نداشتی می‌توانی با حکم ببُری\nدونفره: حاکم سه برگ و حریف دو برگ می‌سوزاند، بعد نوبتی از روی دسته برمی‌دارید و حاکم شروع می‌کند\nبرگ رو را بخواهی، برگ بعدی می‌سوزد؛ نخواهی، برگ بعدی هر چه باشد مال توست\nسه‌نفره: دوی گشنیز کنار می‌رود و هر کس با هفده برگ برای خودش بازی می‌کند؛ برنده هر دور، حاکم دور بعد است\nهر که زودتر هفت دست بگیرد دور را می‌برد؛ اگر بقیه هیچ دستی نداشته باشند «کُت» است و امتیاز بیشتری دارد\nسه‌نفره یک استثنا دارد: همین که دو نفر شش‌تایی شوند دور تمام است و نفر سوم آن را می‌برد", 'desk' => "موس | انتخاب یا کشیدن برگ\n← → | جابه‌جایی بین برگ‌ها و دکمه‌ها\nEnter | بازی کردن برگ\nSpace | رد کردن حرکت برگ‌ها", 'mob' => 'روی برگ بزن تا بازی شود؛ برگ‌های مجاز روشن‌اند. برگ روی دسته را می‌توانی به دستت یا به سوخته‌ها بکشی', 'accent' => 'rose', 'diff' => 'medium', 'cat' => 'iranian');
    $seed['pasur'] = array('title' => 'پاسور', 'slug' => 'pasur', 'content' => 'همان بازی شب‌نشینی‌های خودمان که به آن «یازده» (۱۱)، «چهاربرگ» و «هفت‌خاج» هم می‌گویند: کارت‌هایی را از زمین بردار که با کارت تو یازده می‌شوند، خاج‌ها را جمع کن و با یک کارت زمین را خالی کن تا «سور» بزنی. مقابل ربات در سه سطح، یا آنلاین با دوستت یا یک حریف تازه؛ یک دست کوتاه یا بازی کامل تا ۶۲ امتیاز. آخر هر دست امتیازها را خط به خط می‌بینی.', 'tagline' => 'یازده بساز، خاج جمع کن، سور بزن', 'how' => "کارتی بزن که با کارت‌های زمین یازده شود (آس یعنی یک)؛ بی‌بی، بی‌بی را می‌برد، شاه، شاه را و سرباز همه را جز شاه و بی‌بی\nاگر با یک کارت زمین خالی شود «سور» است و پنج امتیاز دارد؛ با سرباز و در دور آخر سور حساب نیست\nهفت خاج: ۷ امتیاز، ده خشت: ۳، دو خاج: ۲، هر آس و هر سرباز: ۱", 'desk' => "موس | انتخاب یا کشیدن کارت\n← → | جابه‌جایی بین کارت‌ها\nEnter | بازی کردن کارت\nEsc | برگشت از انتخاب", 'mob' => 'روی کارتت بزن یا آن را روی زمین بکش؛ اگر چند انتخاب بود، یکی را لمس کن', 'accent' => 'rose', 'diff' => 'easy', 'cat' => 'iranian');
    $seed['panj-dast'] = array('title' => 'دست پنهان', 'slug' => 'panj-dast', 'content' => 'یک بازی ورق دونفره که حواس و حدس می‌خواهد. هر نفر پنج دست می‌سازد: چهار دست جلوی چشم حریف و یکی پنهان توی دست خودش. هر نوبت یک کارت می‌کشی و یکی را زمین می‌گذاری، و هر چه بگذاری دیگر برنمی‌گردد. یک بار هم می‌توانی کارتی را بسوزانی تا حریف نفهمد چه بود. آخر کار دست‌ها روبه‌روی هم مقایسه می‌شوند و دست‌های پنهان رو می‌شوند. به این سبک پوکر چینی هم می‌گویند؛ اینجا فقط امتیاز جمع می‌کنی. آنلاین با دوستت یا یک حریف تازه بازی کن، یا مقابل ربات در سه سطح.', 'tagline' => 'چهار دست رو، یک دست پنهان؛ هر کس بیشتر برد برنده است', 'how' => "به هر نفر پنج کارت می‌رسد که فقط خودش می‌بیند؛ این دست پنجم است و آخر بازی رو می‌شود\nهر نوبت یک کارت از دسته به دستت می‌آید؛ یکی از شش کارت را روی یکی از چهار جای خودت بگذار تا هر جا پنج کارتی شود\nکارتی که گذاشتی دیگر جابه‌جا نمی‌شود و حریف هم آن را می‌بیند\nدر هر دست یک بار می‌توانی یک کارت را بسوزانی؛ حریف نمی‌فهمد کدام بود\nآخر کار دست‌های روبه‌رو با هم مقایسه می‌شوند و بعد دو دست پنهان؛ هر کس دست‌های بیشتری برد، برنده است\nاز ضعیف به قوی: کارت بلند، جفت، دو جفت، سه‌تایی، استریت (پنج کارت پشت سر هم)، رنگ (پنج کارت هم‌خال)، فول (سه‌تایی و جفت)، چهارتایی، استریت رنگ", 'desk' => "موس | انتخاب یا کشیدن کارت\n← → | جابه‌جایی بین کارت‌ها\n۱ تا ۴ | گذاشتن کارت روی جای خودت\nB | سوزاندن کارت\nSpace | جلو زدن مقایسه آخر", 'mob' => 'روی کارت بزن و بعد جای روشن را لمس کن، یا کارت را بکش و رها کن', 'accent' => 'emerald', 'diff' => 'medium', 'cat' => 'board');
    $seed['takhte'] = array('title' => 'تخته‌نرد', 'slug' => 'takhte', 'content' => 'تخته‌نرد کلاسیک با میز چوبی و قانون‌های آشنا: تاس بریز، مهره‌ها را به خانه برسان، مهره تک حریف را بزن و زودتر همه را بیرون ببر. با دوستت یا یک حریف تازه آنلاین بازی کن، مقابل ربات در سه سطح، یا دو نفره روی یک گوشی.', 'tagline' => 'تاس بریز، بزن، زودتر از همه بیرون ببر', 'how' => "مهره‌ها را با عدد تاس‌ها به سمت خانه خودت ببر؛ جفت یعنی چهار حرکت\nمهره تک حریف را می‌توانی بزنی؛ باید از اول وارد شود\nوقتی همه مهره‌ها در خانه‌اند، آن‌ها را بیرون ببر؛ اولین نفر برنده است", 'desk' => "موس | انتخاب مهره و مقصد\nSpace | ریختن تاس\nU | برگرداندن حرکت\nجهت‌ها و Enter | بازی با کیبورد", 'mob' => 'روی مهره بزن و بعد خانه روشن را لمس کن، یا مهره را بکش', 'accent' => 'amber', 'diff' => 'medium', 'cat' => 'iranian');
    $seed['vazhe'] = array('title' => 'واژه روز', 'slug' => 'vazhe', 'content' => 'هر روز یک واژه پنج‌حرفی فارسی برای همه: با شش حدس پیدایش کن. بعد از هر حدس می‌فهمی کدام حرف‌ها درست و کدام جابه‌جا هستند. نتیجه را بدون لو دادن جواب برای دوستانت بفرست و زنجیره روزهایت را نگه دار؛ در تمرین آزاد هم هر چقدر خواستی بازی کن.', 'tagline' => 'هر روز یک واژه، شش حدس، همه با هم', 'how' => "یک واژه پنج‌حرفی بنویس و ثبت کن\nسبز یعنی حرف سر جایش است؛ زرد یعنی هست ولی جای دیگر\nشش حدس داری؛ فردا واژه تازه می‌آید", 'desk' => "کیبورد فارسی | نوشتن حرف\nEnter | ثبت حدس\nBackspace | پاک کردن", 'mob' => 'با کیبورد روی صفحه بنویس و «ثبت» را بزن', 'accent' => 'emerald', 'diff' => 'medium', 'cat' => 'puzzle');
    $seed['merge'] = array('title' => 'مرج', 'slug' => 'merge', 'content' => 'شاخه‌های هم‌اندازه را روی هم بکش تا مرج شوند: ۱ بایت، ۲ بایت، ۴ بایت… تا کیلوبایت و بالاتر. گاهی «کانفلیکت» راه را می‌بندد و باید کنارش مرج کنی تا باز شود. ساده شروع می‌شود و دست برداشتن از آن سخت است.', 'tagline' => 'بایت‌ها را مرج کن تا به کیلوبایت برسی', 'how' => "به هر طرف بکش؛ همه کاشی‌ها به همان سمت می‌روند\nدو کاشی هم‌اندازه یکی می‌شوند و دو برابر می‌شوند\nکانفلیکت با دو مرج کنارش باز می‌شود و کپی همان مرج می‌شود؛ صفحه پر شود بازی تمام است", 'desk' => "جهت‌نماها | حرکت کاشی‌ها\nU | برگشت", 'mob' => 'به چهار طرف بکش؛ دکمه برگشت پایین صفحه است', 'accent' => 'sky', 'diff' => 'easy', 'cat' => 'puzzle');
    $seed['haft-sang'] = array('title' => 'هفت‌سنگ', 'slug' => 'haft-sang', 'content' => 'بازی کوچه‌های بچگی: با توپ برج هفت سنگ را بریز، بعد زیر پرتاب‌های تیم حریف بدو، سنگ‌ها را یکی‌یکی جمع کن و دوباره بچین. دور به دور حریف‌ها تندتر می‌شوند.', 'tagline' => 'بریز، بدو، دوباره بچین!', 'how' => "نشانه بگیر و توپ را به برج سنگ‌ها بزن\nسنگ‌های ریخته را جمع کن و به وسط برگردان\nحواست به توپ حریف باشد؛ سه جان داری و سه پرتاب خطا هم یک جان کم می‌کند", 'desk' => "موس | نشانه و پرتاب\nجهت‌نماها / WASD | دویدن\nSpace | جاخالی", 'mob' => 'بکش و رها کن برای پرتاب؛ بعد با انگشت بدو و دکمه جاخالی را بزن', 'accent' => 'amber', 'diff' => 'medium', 'cat' => 'iranian');
    $seed['ice-caravan'] = array('title' => 'کاروان یخ', 'slug' => 'ice-caravan', 'content' => 'شهر آن طرف کویر جشن تابستان دارد و شربت بی‌یخ مانده است. با کامیون تارا یا سه‌چرخه یونس یخ‌های یخچال خشتی را از دشت نمک، دره کلوت‌ها، باد و شن و شب کویر رد کن. خان‌سالار، که یخ را گران می‌فروشد، وانت‌های بستنی و قوری‌های غول‌پیکرش را سر راهت می‌فرستد؛ با گلوله برفی جوابشان را بده، از جاده بیرونشان کن و نگذار بارت آب شود.', 'tagline' => 'یخ را از دل کویر به جشن برسان، پیش از اینکه آب شود', 'how' => "ماشین خودش جلو می‌رود؛ جابه‌جا شو و به سنگ و جعبه نخور\nگلوله برفی خودکار پرتاب می‌شود؛ با تنه از پهلو رقیب را از جاده بیرون کن\nدبه سبز سوخت است و هر ضربه یخ را آب می‌کند؛ با قراضه‌ها بین راه ماشین را بهتر کن", 'desk' => "← → ↑ ↓ / WASD | راندن\nموس | بکش و بران\nSpace | توربو", 'mob' => 'انگشتت را بکش تا ماشین برود؛ دکمه قرمز توربو است', 'accent' => 'sky', 'diff' => 'medium', 'cat' => 'film', 'also' => 'adventure');
    $seed['bi-seda'] = array('title' => 'بی‌صدا', 'slug' => 'bi-seda', 'content' => 'نیکا مرمت‌کار سفال است. خریدار موزه تکه‌های کاسه‌های فیروزه‌ای اصلی را پنهان کرده و جایشان بدل گذاشته است. شبانه وارد شش تالار شو، از نگاه نگهبان‌ها و دوربین‌ها دور بمان، تکه‌ها را جمع کن و بی‌صدا بیرون برو.', 'tagline' => 'ماموریت شبانه نیکا: کاسه‌های فیروزه‌ای را برگردان', 'how' => "سه تکه کاسه هر تالار را بردار و از در سبز بیرون برو\nدر نور زرد نگهبان و نور قرمز دوربین نمان؛ لیزر که خاموش شد رد شو\nدویدن تندتر است ولی نگهبان نزدیک صدایت را می‌شنود", 'desk' => "← → ↑ ↓ / WASD | پاورچین رفتن\nShift | دویدن", 'mob' => 'انگشتت را بکش؛ کشیدن کوتاه پاورچین، بلند دویدن', 'accent' => 'sky', 'diff' => 'medium', 'cat' => 'film', 'also' => 'adventure');
    $seed['laleh-zar'] = array('title' => 'معماهای خاله ریزبین', 'slug' => 'laleh-zar', 'content' => 'در راسته تماشاخانه‌های تهران قدیم هر شب چیزی گم می‌شود. «خاله ریزبین»، پیرزن ریزنقشی با عینک گرد و ذره‌بین و بافتنی، هیچ چیز از چشمش پنهان نمی‌ماند و تو دستیارش هستی. پاسبان، درشکه‌چی، گل‌فروش، واکسی و خواننده هر کدام چیزی دیده‌اند؛ می‌پرسی، یادداشت می‌کنی و چهره‌ها را خط می‌زنی تا فقط مقصر بماند. پرونده‌ها کم‌کم پیچیده می‌شوند: شاهد نامطمئن، شاهد حواس‌پرت، شاهد دروغ‌گو، مقصری که قیافه‌اش را عوض کرده و دو نفری که دست‌به‌یکی کرده‌اند. هر پرونده فقط یک جواب دارد و همیشه با منطق پیدا می‌شود.', 'tagline' => 'با «خاله ریزبین» از شاهدها بپرس و مقصر را پیدا کن', 'how' => "روی آدم‌های خیابان بزن و بپرس چه دیده‌اند؛ هر نشانه توی دفترچه نوشته می‌شود\nروی عکس هر نفر بزن و انتخاب کن: «دستگیرش کن» یا «این نیست»\nمقصر با همه نشانه‌ها جور است؛ دستگیری اشتباه یک جان و ۱۵ ثانیه می‌برد\nهر سؤال ۴ ثانیه وقت می‌برد؛ لازم نیست از همه بپرسی\nدر پرونده‌های بعدی یک شاهد دروغ می‌گوید؛ روی حرفش در دفترچه بزن تا خط بخورد", 'desk' => "موس | انتخاب شاهد و عکس\n۱ تا ۵ | پرسیدن از شاهدها\nجهت‌ها و Enter | انتخاب عکس و دکمه‌ها\nX | این نیست", 'mob' => 'روی شاهد بزن تا حرف بزند؛ روی عکس بزن و «دستگیرش کن» یا «این نیست» را انتخاب کن', 'accent' => 'amber', 'diff' => 'medium', 'cat' => 'film', 'also' => 'puzzle');
    $seed['desert-train'] = array('title' => 'آخرین قطار کویر', 'slug' => 'desert-train', 'content' => 'قطار پست شب از کویر می‌گذرد و واگن‌های آخرش دارند جدا می‌شوند. آتش، مأمور جوان قطار، باید روی سقف واگن‌ها تا لوکوموتیو بدود و نامه‌ها را نجات بدهد: غروب، شب و سپیده.', 'tagline' => 'روی سقف قطار بدو و نامه‌ها را به مقصد برسان', 'how' => "از فاصله واگن‌ها، صندوق‌ها و دودکش‌ها بپر\nزیر میله‌های سیگنال و کلاغ‌ها دراز بکش\nنامه‌ها را جمع کن و به لوکوموتیو برس؛ سه جان داری", 'desk' => "↑ / Space | پرش\n↓ | دراز کشیدن", 'mob' => 'بالا بکش یا ضربه بزن: پرش؛ پایین بکش: دراز کشیدن', 'accent' => 'amber', 'diff' => 'medium', 'cat' => 'film', 'also' => 'arcade');
    $seed['simorgh-station'] = array('title' => 'ایستگاه سیمرغ', 'slug' => 'simorgh-station', 'content' => 'سحر تنها مهندس ایستگاهی فضایی به شکل سیمرغ است. لوله‌ها نشتی دارند، سیم‌ها جدا شده‌اند و هوا کم می‌شود. از این اتاق به آن اتاق برو و خرابی‌ها را درست کن تا سفینه نجات برسد.', 'tagline' => 'بیست خرابی تا رسیدن سفینه نجات', 'how' => "روی اتاقی که چشمک می‌زند بزن تا سحر آنجا برود\nلوله، سیم، عقربه یا رمز را درست کن\nهر خرابی هوا را کم می‌کند و هر تعمیر کمی هوا برمی‌گرداند", 'desk' => "موس | انتخاب اتاق و تعمیر\n۱ تا ۶ | رفتن به اتاق\nجهت‌نماها و Space | تعمیر با کیبورد", 'mob' => 'روی اتاق و قطعه‌ها بزن؛ برای عقربه نگه دار', 'accent' => 'violet', 'diff' => 'medium', 'cat' => 'film', 'also' => 'skill');
    $seed['cheragh'] = array('title' => 'چراغ‌قوه', 'slug' => 'cheragh', 'content' => 'برق چاپخانه قدیمی رفته و مانی فقط یک چراغ‌قوه دارد. در راهروهای تاریک سه فیوز پیدا کن و به جعبه برق برسان. سایه‌هایی در تاریکی نزدیک می‌شوند که از نور فرار می‌کنند؛ وقتی چراغ‌ها روشن شد می‌فهمی چه کسانی بودند.', 'tagline' => 'سه فیوز، یک چراغ و چند سایه بازیگوش', 'how' => "سه فیوز زرد را پیدا کن و به جعبه برق برس\nنور را روی سایه‌ها نگه دار تا فرار کنند\nباتری کم می‌شود؛ باتری‌های سبز را جمع کن", 'desk' => "← → ↑ ↓ / WASD | راه رفتن و چرخاندن نور", 'mob' => 'انگشتت را بکش تا راه بروی؛ نور همان طرف می‌افتد', 'accent' => 'violet', 'diff' => 'medium', 'cat' => 'film', 'also' => 'adventure');
    $seed['cut-scene'] = array('title' => 'بدلکار', 'slug' => 'cut-scene', 'content' => 'تو بدلکاری! از بام می‌پری، از بند رخت و لوستر و خفاش آویزان می‌شوی، دینامیت و هندوانه می‌شکنی و باید سالم روی تشک فرود بیایی. پشت دوربین هم «استیون اسپیل‌برگر» نشسته، یا «مارتین اسکورسبزی» یا «کوئنتین تهرانتینو»؛ هر کارگردان اخلاق خودش را دارد و هرچه سخت‌گیرتر باشد صحنه‌اش سخت‌تر است. با ستاره‌ها فیلم‌های تازه و بازیگرهایی مثل «در پیت»، «جکی خان» و «جانی دبه» باز می‌شوند، و آخر هر فیلم می‌توانی برداشت‌های خودت را روی پرده ببینی.', 'tagline' => '۲۲ کارگردان سخت‌گیر، ۶۶ صحنه، یک بدلکار بی‌کله', 'how' => "انگشتت را به عقب بکش و رها کن تا بدلکار بپرد؛ نقطه‌ها راه پرش را نشان می‌دهند\nنزدیک میله، سیم یا لوستر که برسد خودش آن را می‌گیرد؛ هر وقت راهش سبز شد یک ضربه بزن تا رها کند\nراه سبز یعنی سالم می‌رسد، راه طلایی یعنی خواستهٔ کارگردان هم انجام می‌شود\nروی بام، قبل از لبه ضربه بزن تا بپرد؛ در هوا صفحه را نگه دار تا پشتک بزند\nروی تشک، در حوض یا پشت کامیون فرود بیا\nسه ستاره: فرود سالم، خواستهٔ کارگردان و سه حلقهٔ فیلم\nصحنه‌ها و فیلم‌ها پشت سر هم می‌آیند و ستاره‌ها فیلم‌ها و بازیگرهای تازه را باز می‌کنند", 'desk' => "موس | کشیدن به عقب و رها کردن = پرش\nکلیک یا Space | رها کردن میله و پرش از بام\nنگه داشتن در هوا | پشتک\nجهت‌ها | نشانه‌گیری با کیبورد", 'mob' => "به عقب بکش و رها کن = پرش\nیک ضربه = رها کردن میله یا پرش از بام\nنگه دار = پشتک در هوا", 'accent' => 'rose', 'diff' => 'medium', 'cat' => 'adventure', 'also' => 'film');
    $seed['ramz-name'] = array('title' => 'رمزنامه', 'slug' => 'ramz-name', 'content' => 'نامه‌های محرمانه قفل شده‌اند. هر حرف در الفبا چند خانه جابه‌جا شده است؛ چرخ را بچرخان تا نوشته خوانا شود. نامه از نشانه‌های یک نفر می‌گوید؛ پیدایش کن. از نامه پنجم رمز آینه‌ای هم اضافه می‌شود.', 'tagline' => 'چرخ رمز را بچرخان و پیک را بشناس', 'how' => "چرخ را بچرخان تا نامه خوانا شود\nنشانه‌ها را بخوان و صاحبشان را از شش چهره انتخاب کن\nاگر با چرخاندن خوانا نشد «آینه» را بزن", 'desk' => "← → | چرخاندن چرخ\nX | آینه\nموس | انتخاب چهره", 'mob' => 'چرخ را بچرخان یا + و − را بزن؛ بعد روی چهره بزن', 'accent' => 'emerald', 'diff' => 'medium', 'cat' => 'film', 'also' => 'puzzle');
    $seed['khal-akhar'] = array('title' => 'خال آخر', 'slug' => 'khal-akhar', 'content' => 'ارزن، مرغ عشق کنار خیابان، از جعبه‌اش کارت می‌کشد و تو قبل از رو شدن هر کارت باید حدس بزنی: قرمز است یا مشکی؟ از کارت اول بیشتر است یا کمتر؟ بین دو کارت می‌افتد یا بیرون؟ و آخر سر، خالش چیست؟ هر چهار حدس که پشت سر هم درست باشد یک امتیاز می‌گیری؛ یکی که اشتباه شود، نوبت نفر بعد است. تکی در سه دقیقه رکورد بزن، دو تا چهار نفره روی یک گوشی بازی کنید، یا آنلاین با دوستانت سر یک میز بنشین.', 'tagline' => 'رنگ، کمتر یا بیشتر، داخل یا بیرون، خال؛ چهار حدس درست، یک امتیاز', 'how' => "هر نوبت چهار حدس دارد و بعد از هر حدس یک کارت رو می‌شود\nحدس اول رنگ کارت است: قرمز یا مشکی\nحدس دوم: کارت بعدی از کارت اول کمتر است یا بیشتر؟ آس از همه بالاتر است\nحدس سوم: کارت بعدی بین دو کارت قبلی می‌افتد یا بیرون از آن‌ها؟\nحدس چهارم خال کارت آخر است: پیک، دل، گشنیز یا خشت\nکارت هم‌عدد نه درست است و نه غلط؛ کنار می‌رود و یکی دیگر می‌آید\nهر چهار حدس درست باشد یک امتیاز می‌گیری؛ با اولین اشتباه نوبت نفر بعد است\nکارت‌هایی که رو شده‌اند تا بُر زدن بعدی برنمی‌گردند؛ یادت بماند چه آمده", 'desk' => "← → | دکمه چپ یا راست\n↑ ↓ | بیشتر یا کمتر\n۱ تا ۴ | حدس، از راست\nSpace | جلو زدن کارت", 'mob' => 'حدست را از دکمه‌های پایین بزن؛ با لمس صفحه کارت زودتر رو می‌شود', 'accent' => 'amber', 'diff' => 'easy', 'cat' => 'board');
    $seed['kashi'] = array('title' => 'کاشی‌کار', 'slug' => 'kashi', 'content' => 'یک پازل آرام از دل کاشی‌کاری ایرانی: کاشی‌ها را بچرخان تا خط‌های اسلیمی و ستاره‌های هشت‌پر به هم برسند و نقش متقارن کامل شود. هر نقش رنگ و هندسه خودش را دارد و مرحله‌به‌مرحله بزرگ‌تر می‌شود.', 'tagline' => 'کاشی‌ها را بچرخان تا نقش کامل شود', 'how' => "روی هر کاشی بزن تا یک‌چهارم دور بچرخد\nخط‌های هر کاشی باید به کاشی کناری برسند\nنقش که کامل شد، کاشی‌ها روشن می‌شوند و نقش بعدی می‌آید", 'desk' => "موس | چرخاندن کاشی\nجهت‌نماها | جابه‌جایی\nSpace | چرخاندن\nH | راهنما", 'mob' => 'روی کاشی ضربه بزن تا بچرخد', 'accent' => 'sky', 'diff' => 'medium', 'cat' => 'iranian');
    // quiet: no news of it in the public channels until the owner sends it by hand
    $seed['firewall'] = array('quiet' => true, 'title' => 'فایروال', 'slug' => 'firewall', 'content' => 'شب است، باران می‌بارد و مأمورها و گانگسترها شهر را گرفته‌اند. پشت ماشین پناه بگیر، نشانه برو و زودتر از آن‌ها بزن. نقطه‌چین نشان می‌دهد چه کسی تو را نشانه گرفته و حلقه‌ای که دورش بسته می‌شود می‌گوید کی شلیک می‌کند؛ همان لحظه جاخالی بده یا بنشین. از خیابان و پشت‌بام تا ایستگاه مترو، بندر و برج سرور ده مرحله راه است و بالای برج، رئیس منتظر است. برای رکورد هم «شب بی‌پایان» هست که هر موجش سخت‌تر می‌شود. خونی در کار نیست: هر کس تیر بخورد به کد تبدیل می‌شود و فرو می‌ریزد.', 'tagline' => 'پناه بگیر، نشانه برو، زودتر بزن', 'how' => "روی دشمن بزن تا شلیک کنی؛ سر دو برابر امتیاز دارد\nنقطه‌چین یعنی تو را نشانه گرفته؛ حلقه که بسته شد شلیک می‌کند\nپناه که بگیری تیر به تو نمی‌خورد و خشاب هم پر می‌شود\nبا جاخالی از سر راه تیر کنار برو؛ در این لحظه زمان کند می‌شود\nبمب از بالای پناه رد می‌شود؛ توی هوا بزنش یا جاخالی بده\nهر مرحله سه ستاره دارد: تمام کردن، تیر نخوردن و دقت بالا", 'desk' => "کلیک | شلیک\nکلیک راست، S یا ↓ | پناه و پر کردن خشاب\nA و D یا ← → | جاخالی\nEsc | توقف", 'mob' => "روی دشمن بزن = شلیک\nدکمهٔ پناه = نشستن و پر کردن خشاب\nفلش‌ها = جاخالی\nایستاده و خوابیده، هر دو بازی می‌شود", 'accent' => 'amber', 'diff' => 'medium', 'cat' => 'arcade');
    $cats = array('arcade' => 'آرکید', 'skill' => 'مهارتی', 'casual' => 'کژوال و آرامش', 'adventure' => 'ماجراجویی و سرعت', 'sport' => 'ورزشی', 'puzzle' => 'فکری و معمایی', 'iranian' => 'ایرانی', 'board' => 'دونفره / رومیزی', 'film' => 'فیلم');
    $term = function ($slug) use ($cats) {
        $t = get_term_by('slug', $slug, 'game_category');
        if (!$t) {
            $r = wp_insert_term($cats[$slug], 'game_category', array('slug' => $slug));
            return is_wp_error($r) ? 0 : (int) $r['term_id'];
        }
        return (int) $t->term_id;
    };
    $accents = kmpr_game_accents();
    foreach ($seed as $engine => $g) {
        $exists = get_posts(array('post_type' => 'game', 'post_status' => 'any', 'meta_key' => 'game_engine', 'meta_value' => $engine, 'fields' => 'ids', 'numberposts' => 1));
        if ($exists) {
            if (!empty($g['refresh'])) {
                wp_update_post(array('ID' => $exists[0], 'post_title' => $g['title'], 'post_content' => $g['content']));
                update_post_meta($exists[0], 'game_tagline', $g['tagline']);
                update_post_meta($exists[0], 'game_how_to_play', $g['how']);
                update_post_meta($exists[0], 'game_controls_desktop', $g['desk']);
            }
            $tid = $term($g['cat']);
            if ($tid && !has_term('', 'game_category', $exists[0])) {
                wp_set_object_terms($exists[0], array($tid), 'game_category');
            }
            continue;
        }
        $id = wp_insert_post(array('post_type' => 'game', 'post_status' => 'publish', 'post_title' => $g['title'], 'post_name' => $g['slug'], 'post_content' => $g['content'], 'meta_input' => empty($g['quiet']) ? array() : array('_kmpr_ch_skip' => 1)), true);
        if (is_wp_error($id)) {
            continue;
        }
        $tid = $term($g['cat']);
        if ($tid) {
            wp_set_object_terms($id, array_filter(array($tid, !empty($g['also']) ? $term($g['also']) : 0)), 'game_category');
        }
        if (!empty($g['featured'])) {
            update_post_meta($id, 'game_is_featured', 1);
            update_post_meta($id, '_game_is_featured', 'field_kmpr_game_featured');
            wp_update_post(array('ID' => $id, 'menu_order' => -10));
        }
        $meta = array(
            'engine' => array('game_engine', $engine),
            'tagline' => array('game_tagline', $g['tagline']),
            'difficulty' => array('game_difficulty', $g['diff']),
            'accent' => array('game_accent', isset($accents[$g['accent']]) ? $g['accent'] : 'amber'),
            'how' => array('game_how_to_play', $g['how']),
            'controls_desktop' => array('game_controls_desktop', $g['desk']),
            'controls_mobile' => array('game_controls_mobile', $g['mob']),
        );
        foreach ($meta as $key => $m) {
            update_post_meta($id, $m[0], $m[1]);
            update_post_meta($id, '_' . $m[0], 'field_kmpr_game_' . $key);
        }
    }
});

/* =========================================================================
 * Genres v2 (2026-12): no one-game genres. Runs once on any site (prod data lives in its DB).
 * music → skill, education → puzzle, racing → adventure («ماجراجویی و سرعت»), board → «دونفره / رومیزی».
 * Old genre URLs 301 to the genre that now holds their games.
 * ====================================================================== */
function kmpr_games_genre_moves()
{
    return array('music' => 'skill', 'education' => 'puzzle', 'racing' => 'adventure');
}

add_action('init', function () {
    if ((int) get_option('kmpr_games_genres_v', 0) >= 2 || get_transient('kmpr_games_genres_lock')) {
        return;
    }
    set_transient('kmpr_games_genres_lock', 1, 60);
    $rename = array('adventure' => 'ماجراجویی و سرعت', 'board' => 'دونفره / رومیزی');
    foreach ($rename as $slug => $name) {
        $t = get_term_by('slug', $slug, 'game_category');
        if ($t) {
            wp_update_term($t->term_id, 'game_category', array('name' => $name));
        }
    }
    foreach (kmpr_games_genre_moves() as $from => $to) {
        $old = get_term_by('slug', $from, 'game_category');
        $new = get_term_by('slug', $to, 'game_category');
        if (!$old || !$new) {
            continue;
        }
        $ids = get_posts(array('post_type' => 'game', 'post_status' => 'any', 'fields' => 'ids', 'numberposts' => -1, 'tax_query' => array(array('taxonomy' => 'game_category', 'terms' => $old->term_id))));
        foreach ($ids as $id) {
            wp_remove_object_terms($id, $old->term_id, 'game_category');
            wp_add_object_terms($id, $new->term_id, 'game_category');
        }
        wp_delete_term($old->term_id, 'game_category');
    }
    update_option('kmpr_games_genres_v', 2);
    delete_transient('kmpr_games_stats');
    do_action('kmpr_purge_cache');
}, 99);

/**
 * Genre «فیلم» (2026-12, owner's request): cinematic games + the two film quizzes. Runs once; later edits in the panel stay.
 */
add_action('init', function () {
    if (get_option('kmpr_games_film_genre') || get_transient('kmpr_games_genres_lock')) {
        return;
    }
    set_transient('kmpr_games_genres_lock', 1, 60);
    $t   = get_term_by('slug', 'film', 'game_category');
    $tid = $t ? (int) $t->term_id : 0;
    if (!$tid) {
        $r   = wp_insert_term('فیلم', 'game_category', array('slug' => 'film', 'description' => 'بازی‌های سینمایی گیم‌سنتر: داستان‌های تازه با حال‌وهوای فیلم، و مسابقه برای فیلم‌بازها.'));
        $tid = is_wp_error($r) ? 0 : (int) $r['term_id'];
    }
    if (!$tid) {
        return;
    }
    // Quizzes move here; «کاروان یخ» is also an adventure.
    foreach (array('cinema-quiz' => false, 'film-duel' => false, 'ice-caravan' => true) as $engine => $keep) {
        foreach (get_posts(array('post_type' => 'game', 'post_status' => 'any', 'meta_key' => 'game_engine', 'meta_value' => $engine, 'fields' => 'ids', 'numberposts' => 1, 'suppress_filters' => true)) as $id) {
            wp_set_object_terms($id, array($tid), 'game_category', $keep);
        }
    }
    update_option('kmpr_games_film_genre', 1);
    delete_transient('kmpr_games_stats');
    do_action('kmpr_purge_cache');
}, 100);

add_action('template_redirect', function () {
    if (!is_404()) {
        return;
    }
    $path = trim((string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH), '/');
    if (!preg_match('#^games/genre/([a-z0-9-]+)$#', urldecode($path), $m)) {
        return;
    }
    $moves = kmpr_games_genre_moves();
    if (isset($moves[$m[1]])) {
        $t = get_term_by('slug', $moves[$m[1]], 'game_category');
        wp_safe_redirect($t ? get_term_link($t) : get_post_type_archive_link('game'), 301);
        exit;
    }
});

