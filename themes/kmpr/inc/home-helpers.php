<?php
/**
 * Shared presentation helpers (home page, archives, cards).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Years of professional experience, computed from one source of truth.
 * Set ACF option `career_start_year` (Jalali, e.g. 1392) to change it.
 */
function kmpr_years_experience()
{
    $start = function_exists('get_field') ? (int) get_field('career_start_year', 'option') : 0;
    $start = $start > 1300 ? $start : 1392;
    $now   = (int) wp_date('Y') - 621 - ((int) wp_date('n') < 3 || ((int) wp_date('n') === 3 && (int) wp_date('j') < 21) ? 1 : 0);
    return max(1, $now - $start);
}

/**
 * Persian digits.
 */
function kmpr_fa_num($value)
{
    return strtr((string) $value, array('0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹'));
}

/**
 * URL of the project request wizard.
 */
function kmpr_request_url()
{
    $contact = get_page_by_path('contact-us');
    $base    = $contact ? get_permalink($contact) : home_url('/contact-us/');
    return $base . '#smart-configurator';
}

/**
 * Best cover image for a portfolio item: desktop/laptop screenshot → featured image → null.
 * Returns array( url, width, height, alt ) or null.
 */
function kmpr_portfolio_cover($post_id = null, $size = 'large', $device = 'laptop')
{
    $post_id = $post_id ?: get_the_ID();
    $pick    = null;

    if (function_exists('have_rows') && have_rows('screenshot', $post_id)) {
        $fallback = null;
        while (have_rows('screenshot', $post_id)) {
            the_row();
            $img = get_sub_field('screenshot-image');
            $sz  = get_sub_field('screen-size') ?: 'laptop';
            if (!$img) {
                continue;
            }
            if ($sz === $device && !$pick) {
                $pick = $img;
            }
            $fallback = $fallback ?: $img;
        }
        $pick = $pick ?: $fallback;
    }

    if (!$pick && has_post_thumbnail($post_id)) {
        $pick = get_post_thumbnail_id($post_id);
    }
    if (!$pick) {
        return null;
    }

    $id = is_array($pick) ? ($pick['ID'] ?? $pick['id'] ?? 0) : (is_numeric($pick) ? (int) $pick : attachment_url_to_postid($pick));
    if ($id) {
        $src = wp_get_attachment_image_src($id, $size);
        if ($src) {
            return array(
                'id'     => $id,
                'url'    => $src[0],
                'width'  => $src[1],
                'height' => $src[2],
                'alt'    => get_post_meta($id, '_wp_attachment_image_alt', true) ?: get_the_title($post_id),
            );
        }
    }
    $url = is_array($pick) ? ($pick['url'] ?? '') : (string) $pick;
    return $url ? array('url' => $url, 'width' => 1440, 'height' => 900, 'alt' => get_the_title($post_id)) : null;
}

/**
 * Sharp project screenshot for the home «selected work» cards.
 * Portfolio screenshots are full-page captures (e.g. 2160×10000), so WordPress' «large» size (longest side 1024)
 * comes out ~220–480px wide and looks blurry when shown ~700px wide. This makes two crops of the TOP of the image
 * with the same ratio — 720w and 1440w, at most 1:2.22 tall — once per image (stored in the attachment metadata as
 * kmpr-shot-720 / kmpr-shot-1440), and returns [src, srcset, width, height] for a responsive <img>.
 * Falls back to the given cover when the image can't be processed.
 */
function kmpr_work_shot($cover)
{
    $id = (int) ($cover['id'] ?? 0);
    $fallback = array('src' => $cover['url'], 'srcset' => '', 'width' => (int) $cover['width'], 'height' => (int) $cover['height']);
    $meta     = $id ? wp_get_attachment_metadata($id) : null;
    if (!$meta || empty($meta['width']) || empty($meta['height'])) {
        return $fallback;
    }
    $fw    = (int) $meta['width'];
    $fh    = (int) $meta['height'];
    $ratio = min($fh / $fw, 3200 / 1440);
    $base  = trailingslashit(dirname(wp_get_attachment_url($id)));
    $out   = array();
    foreach (array(720, 1440) as $w) {
        $key = 'kmpr-shot-' . $w;
        $tw  = min($w, $fw);
        $th  = (int) round($tw * $ratio);
        if (empty($meta['sizes'][$key]) && !get_transient('kmpr_shot_lock_' . $id)) {
            set_transient('kmpr_shot_lock_' . $id, 1, 300); // one try per 5 minutes if the server can't do it
            $ed = wp_get_image_editor(get_attached_file($id));
            $ok = false;
            if (!is_wp_error($ed) && !is_wp_error($ed->crop(0, 0, $fw, (int) round($fw * $ratio), $tw, $th))) {
                $ed->set_quality(82);
                $saved = $ed->save($ed->generate_filename('shot' . $tw));
                if (!is_wp_error($saved)) {
                    $meta['sizes'][$key] = array('file' => $saved['file'], 'width' => $saved['width'], 'height' => $saved['height'], 'mime-type' => $saved['mime-type']);
                    wp_update_attachment_metadata($id, $meta);
                    delete_transient('kmpr_shot_lock_' . $id);
                    $ok = true;
                }
            }
            if (!$ok) {
                set_transient('kmpr_shot_lock_' . $id, 1, DAY_IN_SECONDS); // server can't process it: keep the fallback, retry tomorrow
            }
        }
        if (!empty($meta['sizes'][$key])) {
            $out[$tw] = $meta['sizes'][$key];
        }
    }
    if (!$out) {
        return $fallback;
    }
    ksort($out);
    $big    = end($out);
    $srcset = array();
    foreach ($out as $w => $sz) {
        $srcset[] = $base . $sz['file'] . ' ' . (int) $sz['width'] . 'w';
    }
    return array('src' => $base . $big['file'], 'srcset' => implode(', ', $srcset), 'width' => (int) $big['width'], 'height' => (int) $big['height']);
}

/**
 * First category / term name for a post-like item.
 */
function kmpr_primary_term($post_id, $taxonomy)
{
    $terms = get_the_terms($post_id, $taxonomy);
    return ($terms && !is_wp_error($terms)) ? $terms[0] : null;
}
