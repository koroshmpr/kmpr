<?php
/**
 * One-time: removes the Gravity Forms plugin with its forms, entries, settings and uploads (the owner's decision, 2026-12-27:
 * no page uses it and every entry was spam). Runs on the first dashboard pages an administrator opens, then never again
 * (option `kmpr_gf_removed`). This file can be deleted from the theme once that is done on the live site.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('admin_init', function () {
    if (get_option('kmpr_gf_removed') || wp_doing_ajax() || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || !current_user_can('delete_plugins')) {
        return;
    }
    $file = 'gravityforms/gravityforms.php';
    if (is_plugin_active($file)) {
        deactivate_plugins($file); // its code still runs in this request: the files go in the next one
        wp_safe_redirect(admin_url('plugins.php'));
        exit;
    }
    require_once ABSPATH . 'wp-admin/includes/file.php';
    if (is_dir(WP_PLUGIN_DIR . '/gravityforms')) {
        if (get_filesystem_method() !== 'direct' || delete_plugins(array($file)) !== true) {
            add_action('admin_notices', function () {
                echo '<div class="notice notice-warning"><p>افزونهٔ Gravity Forms خاموش شد، ولی فایل‌هایش خودکار پاک نشد. در «افزونه‌ها» روی «حذف» آن بزن؛ بعد از آن اطلاعاتش هم پاک می‌شود.</p></div>';
            });
            return;
        }
    }

    global $wpdb;
    // Exactly the plugin's own tables (GFFormsModel::get_tables() and the ones from before version 2.3).
    foreach (array('gf_draft_submissions', 'gf_entry', 'gf_entry_meta', 'gf_entry_notes', 'gf_form', 'gf_form_meta', 'gf_form_revisions', 'gf_form_view', 'gf_addon_feed', 'gf_addon_payment_transaction', 'gf_addon_payment_callback', 'gf_rest_api_keys', 'rg_form', 'rg_form_meta', 'rg_form_view', 'rg_lead', 'rg_lead_detail', 'rg_lead_detail_long', 'rg_lead_meta', 'rg_lead_notes', 'rg_incomplete_submissions') as $t) {
        $wpdb->query("DROP TABLE IF EXISTS `{$wpdb->prefix}{$t}`"); // phpcs:ignore WordPress.DB
    }
    $names = $wpdb->get_col("SELECT option_name FROM {$wpdb->options} WHERE option_name REGEXP '^(gform_|rg_gforms_|gravityformsaddon_)' OR option_name REGEXP '^_(site_)?transient_(timeout_)?(gform_|rg_gforms_|t15s-registry-gforms)' OR option_name IN ('gf_db_version', 'gf_previous_db_version', 'gf_upgrade_lock', 'rg_form_version', 'widget_gform_widget')"); // phpcs:ignore WordPress.DB
    foreach ($names as $name) {
        delete_option($name);
    }
    wp_unschedule_hook('gravityforms_cron');

    $dir = wp_upload_dir()['basedir'] . '/gravity_forms';
    if (is_dir($dir) && WP_Filesystem()) {
        $GLOBALS['wp_filesystem']->delete($dir, true);
    }
    update_option('kmpr_gf_removed', time(), false);
    add_action('admin_notices', function () {
        echo '<div class="notice notice-success is-dismissible"><p>Gravity Forms با همهٔ فرم‌ها و ورودی‌هایش پاک شد.</p></div>';
    });
}, 99);
