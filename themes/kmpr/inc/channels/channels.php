<?php
/**
 * «کانال‌ها» — publish the site's new content to Telegram and Bale channels.
 *
 * Ported from Gilda's channel module (same owner) and generalised to every section of kmpr:
 * articles / course lessons, shop products, product releases (roadmap), games, portfolio, services,
 * Tailwind components and AI prompts. Each channel row says which sources it receives.
 *
 *   options.php  settings (kmpr_ch_settings, no secrets), bots (kmpr_ch_bots, autoload off), sources, channel helpers
 *   compose.php  message per source (HTML caption ≤ 1024, hashtags, UTM buttons, JPEG photo ≤ 1280 px)
 *   send.php     Bot API transport (multipart upload + relay), dispatch + logs, posting window, per-channel gap,
 *                retries, pause/hold, release jobs, drip of older items, checks, chat finder
 *   ui.php       admin UI kit (kmpr_ui_*)
 *   admin.php    wp-admin «کانال‌ها» (dashboard, channels, bots, schedule, manual send, log), meta box, list column
 *   rest.php     owner panel REST (kmpr/v1/panel/channels*)
 *
 * Everything degrades: module off / paused / no bot / no channel → nothing is queued or sent and the site
 * renders exactly as before.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

if (defined('KMPR_CH_VERSION')) {
    return;
}
define('KMPR_CH_VERSION', '1.0.0');
define('KMPR_CH_DIR', __DIR__);
define('KMPR_CH_PAGE', 'kmpr-channels');

require KMPR_CH_DIR . '/options.php';
require KMPR_CH_DIR . '/compose.php';
require KMPR_CH_DIR . '/send.php';
require KMPR_CH_DIR . '/rest.php';

if (is_admin()) {
    require KMPR_CH_DIR . '/ui.php';
    require KMPR_CH_DIR . '/admin.php';
}
