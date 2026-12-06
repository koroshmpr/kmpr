<?php
/**
 * Admin UI kit for the theme's own settings screens (kmpr_ui_*), ported from Gilda's gl_ui_* kit:
 * header + lead, tabs, status tiles, steps, numbered cards, labelled fields, switches, pills, notes, tables,
 * a sticky side column and flash messages. kmpr look: slate ink, amber accent, rounded 12/16 px surfaces, RTL.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

if (function_exists('kmpr_ui_open')) {
    return;
}

/** Small monochrome icons. */
function kmpr_ui_icon($name, $size = 18)
{
    $paths = array(
        'info'  => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
        'check' => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        'warn'  => '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
        'send'  => '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
        'clock' => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'pause' => '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
        'play'  => '<path d="M7 5v14l12-7z"/>',
        'link'  => '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
        'plus'  => '<path d="M12 5v14M5 12h14"/>',
        'trash' => '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
        'eye'   => '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'chat'  => '<path d="M4 5h16v11H9l-5 4z"/>',
    );
    $p = $paths[$name] ?? $paths['info'];
    return '<svg class="kmpr-ui-ic shrink-0" width="' . (int) $size . '" height="' . (int) $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
}

/** Telegram / Bale glyphs (brand colour via currentColor). */
function kmpr_ui_net_icon($net, $size = 16)
{
    $s = (int) $size;
    if ($net === 'bale') {
        return '<svg class="shrink-0" width="' . $s . '" height="' . $s . '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-8.3 14.1L2.5 21.5l5-1.2A9.5 9.5 0 1 0 12 2.5Zm-1.3 13.2-3.6-3.6 1.4-1.4 2.2 2.2 5-5 1.4 1.4-6.4 6.4Z"/></svg>';
    }
    return '<svg class="shrink-0" width="' . $s . '" height="' . $s . '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.2-8.3c.4-.4-.1-.6-.6-.2L6.2 13.4l-4.9-1.5c-1-.3-1.1-1 .2-1.6L20.6 3c.9-.3 1.6.2 1.3 1.6Z"/></svg>';
}

function kmpr_ui_n($n)
{
    return strtr((string) $n, array('0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹'));
}

function kmpr_ui_css()
{
    return '<style id="kmpr-ui-css">
.kmpr-ui{--ink:#0f172a;--mut:#475569;--line:#e2e8f0;--soft:#f1f5f9;--acc:#d97706;--ok:#15803d;--bad:#b91c1c;--warn:#b45309;--tg:#229ED9;--bl:#00A884;max-width:1280px;color:var(--ink)}
.kmpr-ui *{box-sizing:border-box}
.kmpr-ui-ic{flex:none}
.kmpr-ui-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin:14px 0 14px;flex-wrap:wrap}
.kmpr-ui-head h1{font-size:22px;font-weight:800;margin:0 0 4px;padding:0;line-height:1.5;color:var(--ink);display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.kmpr-ui-head p{margin:0;color:var(--mut);font-size:13px;max-width:820px;line-height:1.9}
.kmpr-ui-head-actions{display:flex;gap:8px;flex-wrap:wrap;flex:none}
.kmpr-ui .notice{margin:0 0 16px}
.kmpr-ui-tabs{display:flex;gap:4px;overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:14px;padding:4px;margin:0 0 16px;scrollbar-width:thin}
.kmpr-ui-tabs a{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;min-height:40px;padding:0 14px;border-radius:10px;color:var(--mut);text-decoration:none;font-weight:700;font-size:13px}
.kmpr-ui-tabs a:hover{background:var(--soft);color:var(--ink)}
.kmpr-ui-tabs a.is-on{background:var(--ink);color:#fff}
.kmpr-ui-tabs a:focus{box-shadow:0 0 0 2px var(--acc);outline:0}
.kmpr-ui-tabs .kmpr-ui-count{background:var(--bad);color:#fff;border-radius:999px;font-size:11px;padding:0 6px;line-height:18px}
.kmpr-ui-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:0 0 16px}
.kmpr-ui-tile{background:#fff;border:1px solid var(--line);border-radius:16px;padding:12px 16px;min-width:0;color:inherit;text-decoration:none;display:block;box-shadow:0 1px 2px rgba(15,23,42,.04)}
a.kmpr-ui-tile:hover{border-color:var(--ink);color:inherit}
.kmpr-ui-tile span{display:block;font-size:12px;color:var(--mut)}
.kmpr-ui-tile b{display:flex;align-items:center;gap:6px;font-size:17px;margin:4px 0 2px;line-height:1.5}
.kmpr-ui-tile small{display:block;font-size:12px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kmpr-ui-dot{width:8px;height:8px;border-radius:50%;background:#94a3b8;flex:none;display:inline-block}
.kmpr-ui-dot.is-ok{background:var(--ok)}.kmpr-ui-dot.is-bad{background:var(--bad)}.kmpr-ui-dot.is-warn{background:var(--warn)}
.kmpr-ui-flow{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));background:#fff;border:1px solid var(--line);border-radius:16px;margin:0 0 16px;overflow:hidden}
.kmpr-ui-step{padding:14px 16px;border-inline-start:1px solid var(--soft)}
.kmpr-ui-step:first-child{border-inline-start:0}
.kmpr-ui-step em{font-style:normal;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:var(--ink);color:#fff;font-size:12px;margin-inline-end:6px}
.kmpr-ui-step b{font-size:13px}
.kmpr-ui-step p{margin:6px 0 0;font-size:12px;color:var(--mut);line-height:1.9}
.kmpr-ui-layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start}
.kmpr-ui-side{position:sticky;top:46px;display:flex;flex-direction:column;gap:12px;min-width:0}
.kmpr-ui-card{background:#fff;border:1px solid var(--line);border-radius:16px;margin:0 0 16px;scroll-margin-top:50px;box-shadow:0 1px 2px rgba(15,23,42,.04);min-width:0}
.kmpr-ui-card>header{display:flex;gap:12px;align-items:flex-start;padding:14px 18px;border-bottom:1px solid var(--soft)}
.kmpr-ui-card>header>div{flex:1;min-width:0}
.kmpr-ui-num{flex:none;width:30px;height:30px;border-radius:10px;background:var(--soft);color:var(--ink);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px}
.kmpr-ui-card h2{font-size:15px;margin:2px 0;padding:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.kmpr-ui-card>header p{margin:0;font-size:12.5px;color:var(--mut);line-height:1.9}
.kmpr-ui-card>header .kmpr-ui-aside{flex:none;padding-top:2px}
.kmpr-ui-body{padding:14px 18px}
.kmpr-ui-field{display:grid;grid-template-columns:190px minmax(0,1fr);gap:4px 16px;padding:12px 0;border-top:1px solid var(--soft)}
.kmpr-ui-field:first-child{border-top:0;padding-top:2px}
.kmpr-ui-lab{font-weight:700;font-size:13px;padding:6px 0 0;line-height:1.6}
.kmpr-ui-help{display:block;font-size:12px;color:var(--mut);line-height:1.9;margin-top:4px;font-style:normal}
.kmpr-ui input[type=text],.kmpr-ui input[type=url],.kmpr-ui input[type=password],.kmpr-ui input[type=number],.kmpr-ui input[type=search],.kmpr-ui select,.kmpr-ui textarea{border:1px solid var(--line);border-radius:10px;min-height:40px;box-shadow:none;max-width:100%}
.kmpr-ui input:focus,.kmpr-ui select:focus,.kmpr-ui textarea:focus{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink);outline:0}
.kmpr-ui input[type=number]{width:90px}
.kmpr-ui .regular-text{width:100%;max-width:420px}
.kmpr-ui .w-full{width:100%;max-width:640px}
.kmpr-ui textarea{font-family:inherit;font-size:13px;line-height:1.9;width:100%;max-width:640px}
.kmpr-ui select{background-position:left 8px top 55%;padding:0 10px 0 28px}
.kmpr-ui .ltr{direction:ltr;text-align:left}
.kmpr-ui-checks{display:flex;flex-wrap:wrap;gap:6px}
.kmpr-ui-checks label{display:inline-flex;gap:6px;align-items:center;font-size:13px;line-height:1.6;border:1px solid var(--line);border-radius:999px;padding:6px 12px;min-height:36px;cursor:pointer;background:#fff}
.kmpr-ui-checks label:has(input:checked){border-color:var(--ink);background:var(--soft);font-weight:700}
.kmpr-ui-checks input{margin:0}
.kmpr-ui-inline{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.kmpr-ui .button{border-radius:12px;min-height:40px;line-height:38px;padding:0 16px;border-color:var(--line);color:var(--ink);background:#fff;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.kmpr-ui .button:hover{border-color:var(--ink);color:var(--ink);background:#f8fafc}
.kmpr-ui .button-small{min-height:34px;line-height:32px;padding:0 12px;font-size:12px}
.kmpr-ui .button-primary{background:var(--ink);border-color:var(--ink);color:#fff}
.kmpr-ui .button-primary:hover,.kmpr-ui .button-primary:focus{background:var(--acc);border-color:var(--acc);color:#fff}
.kmpr-ui .button-danger{color:var(--bad);border-color:#fecaca}
.kmpr-ui .button-danger:hover{background:#fef2f2;border-color:var(--bad);color:var(--bad)}
.kmpr-ui-pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;border-radius:999px;padding:2px 10px;background:var(--soft);color:var(--mut);white-space:nowrap;font-weight:700;line-height:1.7}
.kmpr-ui-pill.is-ok{background:#ecfdf3;color:var(--ok)}.kmpr-ui-pill.is-bad{background:#fef2f2;color:var(--bad)}.kmpr-ui-pill.is-warn{background:#fff7ed;color:var(--warn)}
.kmpr-ui-net{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:800;border-radius:999px;padding:2px 10px 2px 8px;white-space:nowrap;line-height:1.7;color:#fff}
.kmpr-ui-net.is-telegram{background:var(--tg)}.kmpr-ui-net.is-bale{background:var(--bl)}
.kmpr-ui-sw{position:relative;display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;white-space:nowrap;min-height:36px}
.kmpr-ui-sw input{position:absolute;opacity:0;width:1px;height:1px}
.kmpr-ui-sw i{width:40px;height:24px;border-radius:999px;background:#cbd5e1;position:relative;transition:background .15s;flex:none}
.kmpr-ui-sw i:after{content:"";position:absolute;top:3px;right:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}
.kmpr-ui-sw input:checked+i{background:var(--ok)}
.kmpr-ui-sw input:checked+i:after{transform:translateX(-16px)}
.kmpr-ui-sw input:focus-visible+i{outline:2px solid var(--acc);outline-offset:2px}
.kmpr-ui-note{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;line-height:1.9;background:#f8fafc;border-radius:12px;padding:8px 12px;margin:0 0 12px;color:var(--ink);border:1px solid var(--soft)}
.kmpr-ui-note .kmpr-ui-ic{color:var(--mut);margin-top:3px}
.kmpr-ui-note.is-warn{background:#fff7ed;border-color:#fed7aa}.kmpr-ui-note.is-warn .kmpr-ui-ic{color:var(--warn)}
.kmpr-ui-note.is-bad{background:#fef2f2;border-color:#fecaca}.kmpr-ui-note.is-bad .kmpr-ui-ic{color:var(--bad)}
.kmpr-ui-note.is-ok{background:#ecfdf3;border-color:#bbf7d0}.kmpr-ui-note.is-ok .kmpr-ui-ic{color:var(--ok)}
.kmpr-ui-note>span{min-width:0;overflow-wrap:anywhere}
.kmpr-ui-tblw{overflow-x:auto;-webkit-overflow-scrolling:touch}
.kmpr-ui-tbl{width:100%;border-collapse:collapse;font-size:13px}
.kmpr-ui-tbl th{text-align:right;font-weight:700;color:var(--mut);font-size:12px;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
.kmpr-ui-tbl td{padding:8px;border-bottom:1px solid var(--soft);vertical-align:middle;line-height:1.8}
.kmpr-ui-tbl tr:last-child td{border-bottom:0}
.kmpr-ui-tbl .err{display:block;font-size:12px;color:var(--bad);max-width:420px;overflow-wrap:anywhere}
.kmpr-ui .muted{color:var(--mut)}
.kmpr-ui-sub{font-size:13px;font-weight:800;margin:16px 0 8px}
.kmpr-ui-sub:first-child{margin-top:0}
.kmpr-ui-grid2{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.kmpr-ui-panel{border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:#fff;min-width:0;position:relative}
.kmpr-ui-panel.is-off{background:#fafafa}
.kmpr-ui-panel.is-off .kmpr-ui-panel-body{opacity:.7}
.kmpr-ui-panel h3{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 10px;font-size:14px;flex-wrap:wrap}
.kmpr-ui-panel h3>span{display:inline-flex;align-items:center;gap:8px;min-width:0}
.kmpr-ui-panel.is-telegram{border-top:3px solid var(--tg)}.kmpr-ui-panel.is-bale{border-top:3px solid var(--bl)}
.kmpr-ui-panel p{margin:0 0 10px}
.kmpr-ui-panel label.kmpr-ui-l{display:block;font-size:12px;font-weight:700;color:var(--mut);margin:0 0 4px}
.kmpr-ui-stat{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--mut);margin:0 0 8px}
.kmpr-ui-stat b{color:var(--ink);font-size:15px;margin-inline-end:3px}
.kmpr-ui-box{background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px;min-width:0}
.kmpr-ui-box h2{font-size:14px;margin:0 0 6px;padding:0}
.kmpr-ui-box>p{margin:0 0 8px;font-size:12px;color:var(--mut);line-height:1.8}
.kmpr-ui-save .button-primary{width:100%;justify-content:center;min-height:44px;font-size:14px}
.kmpr-ui code{font-size:12px;background:var(--soft);border-radius:6px;padding:1px 5px}
.kmpr-ui details.kmpr-ui-how{margin-top:12px;border:1px solid var(--soft);border-radius:12px;padding:8px 12px;background:#fafbfc}
.kmpr-ui details.kmpr-ui-how summary{cursor:pointer;font-weight:700;font-size:13px;min-height:28px}
.kmpr-ui-preview{white-space:pre-wrap;font-size:12.5px;line-height:1.9;background:#e7f0f7;border-radius:14px;padding:10px 12px;max-height:460px;overflow:auto;overflow-wrap:anywhere}
.kmpr-ui-preview img{display:block;width:100%;height:auto;border-radius:10px;margin-bottom:8px}
.kmpr-ui-preview a{color:#1d6fa5}
.kmpr-ui-preview .btns span{display:block;text-align:center;background:#fff;border-radius:10px;margin-top:6px;padding:6px;font-weight:700;color:#1d6fa5}
.kmpr-ui-empty{text-align:center;padding:22px 12px;color:var(--mut);font-size:13px}
.kmpr-ui-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media (max-width:1180px){.kmpr-ui-layout{grid-template-columns:1fr}.kmpr-ui-side{position:static}}
@media (max-width:900px){.kmpr-ui-field{grid-template-columns:1fr}.kmpr-ui-step{border-inline-start:0;border-top:1px solid var(--soft)}}
@media (max-width:782px){.kmpr-ui-head h1{font-size:19px}.kmpr-ui-body{padding:12px}.kmpr-ui-card>header{padding:12px}.kmpr-ui-grid2{grid-template-columns:1fr}.kmpr-ui .button{min-height:44px;line-height:42px}.kmpr-ui-tbl.is-stack thead{display:none}.kmpr-ui-tbl.is-stack tr{display:block;border-bottom:1px solid var(--line);padding:6px 0}.kmpr-ui-tbl.is-stack td{display:block;border:0;padding:2px 4px}}
</style>';
}

/** Dim a panel when its switch is off; confirm destructive buttons; clone template rows. */
function kmpr_ui_js()
{
    return '<script>(function(){document.querySelectorAll("[data-ui-switch]").forEach(function(t){var c=t.closest(".kmpr-ui-card,.kmpr-ui-panel");if(!c)return;t.addEventListener("change",function(){c.classList.toggle("is-off",!t.checked);});});document.addEventListener("click",function(e){var b=e.target.closest("[data-confirm]");if(b&&!window.confirm(b.getAttribute("data-confirm"))){e.preventDefault();}});})();</script>';
}

/** Open a screen. */
function kmpr_ui_open($title, $lead = '', $actions = '', $badge = '')
{
    echo kmpr_ui_css(); // phpcs:ignore
    echo '<div class="wrap kmpr-ui" dir="rtl"><div class="kmpr-ui-head"><div><h1>' . esc_html($title) . $badge . '</h1>' . ($lead ? '<p>' . wp_kses_post($lead) . '</p>' : '') . '</div>' . ($actions ? '<div class="kmpr-ui-head-actions">' . $actions . '</div>' : '') . '</div><hr class="wp-header-end">'; // phpcs:ignore
}

function kmpr_ui_close()
{
    echo '</div>' . kmpr_ui_js(); // phpcs:ignore
}

/**
 * Tabs.
 *
 * @param array  $tabs key => [label, count?]
 * @param string $cur  Current key.
 * @param string $base URL without the tab argument.
 */
function kmpr_ui_tabs($tabs, $cur, $base)
{
    echo '<nav class="kmpr-ui-tabs" aria-label="بخش‌ها">';
    foreach ($tabs as $k => $t) {
        $count = (int) ($t[1] ?? 0);
        echo '<a href="' . esc_url(add_query_arg('tab', $k, $base)) . '"' . ($k === $cur ? ' class="is-on" aria-current="page"' : '') . '>' . esc_html($t[0]) . ($count ? '<span class="kmpr-ui-count">' . esc_html(kmpr_ui_n($count)) . '</span>' : '') . '</a>';
    }
    echo '</nav>';
}

/** Status tiles: [label, value, state ok|bad|warn|null, sub, url?]. */
function kmpr_ui_tiles($tiles)
{
    echo '<div class="kmpr-ui-tiles">';
    foreach ($tiles as $t) {
        $url = $t[4] ?? '';
        echo ($url ? '<a href="' . esc_url($url) . '"' : '<div') . ' class="kmpr-ui-tile"><span>' . esc_html($t[0]) . '</span><b>';
        if (isset($t[2]) && $t[2] !== null) {
            echo '<i class="kmpr-ui-dot' . ($t[2] ? ' is-' . esc_attr($t[2]) : '') . '"></i>';
        }
        echo '<bdi>' . esc_html($t[1]) . '</bdi></b>' . (!empty($t[3]) ? '<small title="' . esc_attr($t[3]) . '">' . esc_html($t[3]) . '</small>' : '') . ($url ? '</a>' : '</div>');
    }
    echo '</div>';
}

/** «How it works» steps: [title, html]. */
function kmpr_ui_steps($steps)
{
    echo '<div class="kmpr-ui-flow" aria-label="روند کار">';
    foreach ($steps as $i => $st) {
        echo '<div class="kmpr-ui-step"><em>' . esc_html(kmpr_ui_n($i + 1)) . '</em><b>' . esc_html($st[0]) . '</b><p>' . wp_kses_post($st[1]) . '</p></div>';
    }
    echo '</div>';
}

function kmpr_ui_card_open($num, $title, $desc = '', $id = '', $aside = '')
{
    echo '<section class="kmpr-ui-card"' . ($id ? ' id="' . esc_attr($id) . '"' : '') . '><header>' . ((string) $num !== '' ? '<span class="kmpr-ui-num">' . esc_html(kmpr_ui_n($num)) . '</span>' : '') . '<div><h2>' . esc_html($title) . '</h2>' . ($desc ? '<p>' . wp_kses_post($desc) . '</p>' : '') . '</div>' . ($aside ? '<div class="kmpr-ui-aside">' . $aside . '</div>' : '') . '</header><div class="kmpr-ui-body">'; // phpcs:ignore
}

function kmpr_ui_card_close()
{
    echo '</div></section>';
}

/** Labelled field row ($html is trusted markup built by the caller). */
function kmpr_ui_field($label, $html, $help = '', $for = '')
{
    $lab = $for ? '<label class="kmpr-ui-lab" for="' . esc_attr($for) . '">' . esc_html($label) . '</label>' : '<span class="kmpr-ui-lab">' . esc_html($label) . '</span>';
    echo '<div class="kmpr-ui-field">' . $lab . '<div>' . $html . ($help ? '<span class="kmpr-ui-help">' . wp_kses_post($help) . '</span>' : '') . '</div></div>'; // phpcs:ignore
}

function kmpr_ui_note($html, $type = '', $icon = 'info')
{
    return '<div class="kmpr-ui-note' . ($type ? ' is-' . esc_attr($type) : '') . '" role="' . ($type === 'bad' ? 'alert' : 'status') . '">' . kmpr_ui_icon($icon) . '<span>' . wp_kses_post($html) . '</span></div>';
}

function kmpr_ui_pill($text, $state = '')
{
    return '<span class="kmpr-ui-pill' . ($state ? ' is-' . esc_attr($state) : '') . '">' . esc_html($text) . '</span>';
}

/** Network badge (Telegram blue / Bale green). */
function kmpr_ui_net($net, $label)
{
    return '<span class="kmpr-ui-net is-' . esc_attr($net) . '">' . kmpr_ui_net_icon($net, 14) . esc_html($label) . '</span>';
}

/** Switch (checkbox value 1). $dim = dims the surrounding card / panel when off. */
function kmpr_ui_switch($name, $on, $label = '', $dim = false)
{
    return '<label class="kmpr-ui-sw"><input type="checkbox" name="' . esc_attr($name) . '" value="1" ' . checked((bool) $on, true, false) . ($dim ? ' data-ui-switch' : '') . '><i></i>' . ($label !== '' ? '<span>' . esc_html($label) . '</span>' : '') . '</label>';
}

/** Flash message for admin-post redirects (per user, read once). */
function kmpr_ui_flash($key, $msg = null, $ok = true, $extra = null)
{
    $k = 'kmpr_ui_flash_' . $key . '_' . get_current_user_id();
    if ($msg !== null) {
        set_transient($k, array((bool) $ok, (string) $msg, $extra), 180);
        return null;
    }
    $m = get_transient($k);
    if ($m) {
        delete_transient($k);
        return $m;
    }
    return null;
}

/** Print the flash notice; returns its extra payload (e.g. found chats). */
function kmpr_ui_flash_print($key)
{
    $m = kmpr_ui_flash($key);
    if ($m) {
        echo kmpr_ui_note(esc_html($m[1]), $m[0] ? 'ok' : 'bad', $m[0] ? 'check' : 'warn'); // phpcs:ignore
        return $m[2] ?? null;
    }
    return null;
}
