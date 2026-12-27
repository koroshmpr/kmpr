<?php
/**
 * wp-admin «بازی‌ها › بازخوردها»: messages (filter, status, note), ratings per game, notification bots.
 * Uses the channels UI kit (inc/channels/ui.php).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_gfb_admin_url($args = array())
{
    return add_query_arg(array('post_type' => 'game', 'page' => 'kmpr-feedback') + $args, admin_url('edit.php'));
}

add_action('admin_menu', function () {
    $n = kmpr_gfb_counts()['new'];
    add_submenu_page('edit.php?post_type=game', 'بازخورد بازیکن‌ها', 'بازخوردها' . ($n ? ' <span class="awaiting-mod"><span class="pending-count">' . $n . '</span></span>' : ''), 'manage_options', 'kmpr-feedback', 'kmpr_gfb_admin_page');
});

/** The raw post list / editor of game_feedback has nothing the screen lacks. */
add_action('load-edit.php', function () {
    if (($_GET['post_type'] ?? '') === 'game_feedback' && ($_GET['post_status'] ?? '') !== 'trash') { // phpcs:ignore WordPress.Security.NonceVerification
        wp_safe_redirect(kmpr_gfb_admin_url());
        exit;
    }
});

/* ---------- actions ---------- */

function kmpr_gfb_admin_done($args, $ok, $msg, $extra = null)
{
    kmpr_ui_flash('gfb', $msg, $ok, $extra);
    wp_safe_redirect(kmpr_gfb_admin_url($args));
    exit;
}

add_action('admin_post_kmpr_gfb_item', function () {
    if (!current_user_can('manage_options')) {
        wp_die('دسترسی ندارید.', '', array('response' => 403));
    }
    check_admin_referer('kmpr_gfb_item');
    $in   = wp_unslash($_POST);
    $id   = (int) ($in['id'] ?? 0);
    $back = array_filter(array('status' => sanitize_key($in['f_status'] ?? ''), 'kind' => sanitize_key($in['f_kind'] ?? ''), 'paged' => (int) ($in['f_paged'] ?? 0)));
    if (get_post_type($id) !== 'game_feedback') {
        kmpr_gfb_admin_done($back, false, 'پیام پیدا نشد.');
    }
    $do = (string) ($in['do'] ?? '');
    if ($do === 'delete') {
        wp_trash_post($id);
        kmpr_gfb_admin_done($back, true, 'پیام به زباله‌دان رفت.');
    }
    if ($do === 'resend') {
        kmpr_gfb_notify($id, true);
        kmpr_gfb_admin_done($back, true, 'دوباره فرستاده شد؛ نتیجه کنار پیام نوشته شده است.');
    }
    if (isset(kmpr_gfb_statuses()[$in['set_status'] ?? ''])) {
        update_post_meta($id, '_gfb_status', $in['set_status']);
    }
    update_post_meta($id, '_gfb_note', wp_slash(mb_substr(sanitize_textarea_field((string) ($in['note'] ?? '')), 0, 2000)));
    kmpr_gfb_admin_done($back, true, 'ذخیره شد.');
});

add_action('admin_post_kmpr_gfb_notify', function () {
    if (!current_user_can('manage_options')) {
        wp_die('دسترسی ندارید.', '', array('response' => 403));
    }
    check_admin_referer('kmpr_gfb_notify');
    $in  = wp_unslash($_POST);
    $cur = kmpr_gfb_notify_opts();
    $new = array('kinds' => array_values(array_intersect((array) ($in['kinds'] ?? array()), array_keys(kmpr_gfb_kinds()))));
    $bad = array();
    foreach (kmpr_gfb_nets() as $net => $label) {
        $row   = (array) ($in[$net] ?? array());
        $token = preg_replace('/[^A-Za-z0-9:_-]/', '', (string) ($row['token'] ?? ''));
        $token = !empty($row['clear']) ? '' : ($token !== '' ? $token : $cur[$net]['token']);
        $chat  = trim(kmpr_latin_digits(sanitize_text_field((string) ($row['chat'] ?? ''))));
        if ($chat !== '' && !preg_match('/^(-?\d{4,20}|@[A-Za-z0-9_]{4,32})$/', $chat)) {
            $bad[] = $label;
            $chat  = $cur[$net]['chat'];
        }
        $new[$net] = array('on' => empty($row['on']) ? 0 : 1, 'token' => $token, 'chat' => $chat);
    }
    update_option('kmpr_gfb_notify', $new, false);

    $tab = array('tab' => 'notify');
    $do  = explode(':', (string) ($in['do'] ?? 'save'));
    if ($do[0] === 'desk') {
        if (($do[1] ?? '') === 'new') {
            kmpr_gfb_admin_done($tab, true, 'کلید تازه ساخته شد. همین یک بار دیده می‌شود.', array('desk' => kmpr_gfb_desk_new()));
        }
        delete_option('kmpr_gfb_desk');
        kmpr_gfb_admin_done($tab, true, 'دسترسی دستیار بسته شد.');
    }
    $net = isset(kmpr_gfb_nets()[$do[1] ?? '']) ? $do[1] : '';
    if ($do[0] === 'chats' && $net) {
        $r = kmpr_ch_find_chats($net, kmpr_gfb_target($net));
        kmpr_gfb_admin_done($tab, $r[0], $r[1], array('net' => $net, 'chats' => $r[2]));
    }
    if ($do[0] === 'use' && $net && preg_match('/^-?\d{4,20}$/', $do[2] ?? '')) {
        $new[$net]['chat'] = $do[2];
        update_option('kmpr_gfb_notify', $new, false);
        $tp = $net === 'telegram' ? ' ' . kmpr_gfb_topics_state()['msg'] : '';
        $r  = kmpr_gfb_send_net($net, kmpr_gfb_test_message(), array(), array('new', 'new'));
        kmpr_gfb_admin_done($tab, $r[0], $r[0] ? 'چت ذخیره شد و پیام آزمایشی رسید.' . $tp : 'چت ذخیره شد ولی پیام آزمایشی نرسید: ' . $r[1]);
    }
    if ($do[0] === 'test' && $net) {
        $tp = $net === 'telegram' ? ' ' . kmpr_gfb_topics_state()['msg'] : '';
        $r  = kmpr_gfb_send_net($net, kmpr_gfb_test_message(), array(), array('new', 'new'));
        kmpr_gfb_admin_done($tab, $r[0], kmpr_gfb_nets()[$net] . ': ' . ($r[0] ? 'پیام آزمایشی رسید.' . $tp : $r[1]));
    }
    kmpr_gfb_admin_done($tab, !$bad, $bad ? 'شناسه چت ' . implode(' و ', $bad) . ' درست نیست؛ عدد یا ‎@username وارد کنید.' : 'ذخیره شد.');
});

/* ---------- screen ---------- */

function kmpr_gfb_admin_page()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $tab = sanitize_key($_GET['tab'] ?? 'messages'); // phpcs:ignore WordPress.Security.NonceVerification
    $tab = in_array($tab, array('messages', 'ratings', 'notify'), true) ? $tab : 'messages';
    kmpr_ui_open('بازخورد بازیکن‌ها', 'انتقاد، پیشنهاد و گزارش مشکل از صفحه هر بازی، درخواست بازی تازه از Karcade و امتیاز بازی‌ها.', '<a class="button" href="' . esc_url(kmpr_panel_url('feedback/')) . '">باز کردن در پنل موبایل</a>');
    $extra = kmpr_ui_flash_print('gfb');
    kmpr_ui_tabs(array('messages' => array('پیام‌ها', kmpr_gfb_counts()['new']), 'ratings' => array('امتیازها'), 'notify' => array('اعلان تلگرام و بله')), $tab, kmpr_gfb_admin_url());
    call_user_func('kmpr_gfb_tab_' . $tab, $extra);
    kmpr_ui_close();
}

function kmpr_gfb_tab_messages()
{
    // phpcs:disable WordPress.Security.NonceVerification
    $st    = sanitize_key($_GET['status'] ?? '');
    $kind  = sanitize_key($_GET['kind'] ?? '');
    $paged = max(1, (int) ($_GET['paged'] ?? 1));
    // phpcs:enable
    $c     = kmpr_gfb_counts();
    $chips = function ($name, $cur, $items) use ($st, $kind) {
        echo '<p class="kmpr-gfb-f" role="group">';
        foreach ($items as $k => $l) {
            $args = array($name => $k) + array('status' => $st, 'kind' => $kind);
            echo '<a class="button button-small' . ((string) $k === $cur ? ' button-primary' : '') . '" href="' . esc_url(kmpr_gfb_admin_url(array_filter($args))) . '">' . esc_html($l) . '</a> ';
        }
        echo '</p>';
    };
    $s_items = array('' => 'همه وضعیت‌ها (' . kmpr_ui_n($c['all']) . ')');
    foreach (kmpr_gfb_statuses() as $k => $s) {
        $s_items[$k] = $s['label'] . ' (' . kmpr_ui_n($c['status'][$k]) . ')';
    }
    $k_items = array('' => 'همه نوع‌ها');
    foreach (kmpr_gfb_kinds() as $k => $l) {
        $k_items[$k] = $l . ' (' . kmpr_ui_n($c['kind'][$k]) . ')';
    }
    echo '<style>.kmpr-gfb-f{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.kmpr-gfb{border:1px solid var(--line);border-radius:14px;background:#fff;padding:14px 16px;margin:0 0 12px;border-inline-start:4px solid var(--c)}.kmpr-gfb h3{margin:0 0 4px;font-size:14.5px}.kmpr-gfb blockquote{margin:8px 0;padding:0;font-size:14px;line-height:2;white-space:pre-wrap;overflow-wrap:anywhere}.kmpr-gfb-m{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--mut);margin:0 0 10px}.kmpr-gfb form{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid var(--soft);padding-top:10px}.kmpr-gfb input[type=text]{flex:1;min-width:180px}</style>';
    $chips('status', $st, $s_items);
    $chips('kind', $kind, $k_items);
    $q = new WP_Query(array('post_type' => 'game_feedback', 'post_status' => 'private', 'posts_per_page' => 20, 'paged' => $paged, 'meta_query' => kmpr_gfb_query($st, $kind)));
    if (!$q->posts) {
        echo '<div class="kmpr-ui-box kmpr-ui-empty">پیامی در این بخش نیست.</div>';
        return;
    }
    $states = kmpr_gfb_statuses();
    foreach ($q->posts as $p) {
        $it = kmpr_gfb_item($p->ID);
        echo '<article class="kmpr-gfb" style="--c:' . esc_attr($states[$it['status']]['color']) . '"><h3>' . esc_html($it['label']) . ': ' . ($it['kind'] === 'game' ? esc_html($it['want']) : ($it['game'] ? '<a href="' . esc_url($it['game']['url']) . '" target="_blank">' . esc_html($it['game']['title']) . '</a>' : '—')) . ($it['stars'] ? ' <span style="color:#b45309" aria-label="' . esc_attr(kmpr_ui_n($it['stars']) . ' ستاره') . '">' . esc_html(str_repeat('★', $it['stars'])) . '</span>' : '') . '</h3>'; // phpcs:ignore
        if ($it['text'] !== '') {
            echo '<blockquote>' . esc_html($it['text']) . '</blockquote>';
        }
        $meta = array_filter(array($it['mode'] ? 'حالت: ' . $it['mode'] : '', $it['nick'] !== '' ? 'بازیکن: ' . $it['nick'] : '', $it['contact'] !== '' ? 'راه ارتباط: ' . $it['contact'] : '', $it['env'], kmpr_panel_date($it['ts'])));
        echo '<p class="kmpr-gfb-m">';
        foreach ($meta as $m) {
            echo '<span><bdi>' . esc_html($m) . '</bdi></span>';
        }
        if ($it['reply']) {
            echo '<span>جواب: ' . esc_html($it['reply']['text']) . ($it['reply']['seen'] ? ' (دیده شد)' : ' (هنوز ندیده)') . '</span>';
        }
        foreach ($it['sent'] as $net => $s) {
            echo '<span title="' . esc_attr($s['msg'] ?? '') . '">' . esc_html((kmpr_gfb_nets()[$net] ?? $net) . (empty($s['ok']) ? ': نرسید' : ': رسید')) . '</span>';
        }
        echo '</p><form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="kmpr_gfb_item"><input type="hidden" name="id" value="' . (int) $p->ID . '"><input type="hidden" name="f_status" value="' . esc_attr($st) . '"><input type="hidden" name="f_kind" value="' . esc_attr($kind) . '"><input type="hidden" name="f_paged" value="' . (int) $paged . '">';
        wp_nonce_field('kmpr_gfb_item', '_wpnonce', false);
        echo '<select name="set_status" aria-label="وضعیت">';
        foreach ($states as $k => $s) {
            echo '<option value="' . esc_attr($k) . '"' . selected($k, $it['status'], false) . '>' . esc_html($s['label']) . '</option>';
        }
        echo '</select><input type="text" name="note" value="' . esc_attr($it['note']) . '" placeholder="یادداشت برای خودم" aria-label="یادداشت"><button class="button button-primary">ذخیره</button><button class="button" name="do" value="resend">فرستادن به ربات</button><button class="button" name="do" value="delete" data-confirm="این پیام پاک شود؟">حذف</button></form></article>';
    }
    $pages = paginate_links(array('base' => add_query_arg('paged', '%#%'), 'format' => '', 'current' => $paged, 'total' => $q->max_num_pages, 'prev_text' => 'قبلی', 'next_text' => 'بعدی'));
    if ($pages) {
        echo '<div class="tablenav"><div class="tablenav-pages">' . wp_kses_post($pages) . '</div></div>';
    }
}

function kmpr_gfb_tab_ratings()
{
    $rows = kmpr_gr_table_rows();
    if (!kmpr_gr_on()) {
        echo kmpr_ui_note('امتیازدهی خاموش است؛ از «تنظیمات آرشیو › صفحه هر بازی» روشنش کنید.', 'warn', 'warn'); // phpcs:ignore
    }
    if (!$rows) {
        echo '<div class="kmpr-ui-box kmpr-ui-empty">هنوز کسی به بازی‌ها امتیاز نداده است.</div>';
        return;
    }
    $split = kmpr_gr_split();
    $n     = array_sum($split);
    $sum   = array_sum(array_map(fn($s, $c) => $s * $c, array_keys($split), $split));
    kmpr_ui_tiles(array(array('میانگین همه بازی‌ها', kmpr_ui_n(number_format($n ? $sum / $n : 0, 1)), null, 'از ۵'), array('تعداد امتیاز', kmpr_ui_n($n)), array('بازی‌های امتیازدار', kmpr_ui_n(count($rows)))));
    kmpr_ui_card_open('', 'امتیاز هر بازی', 'میانگین از ' . kmpr_ui_n(KMPR_GR_MIN) . ' امتیاز به بالا در صفحه بازی نشان داده می‌شود.');
    echo '<div class="kmpr-ui-tblw"><table class="kmpr-ui-tbl"><thead><tr><th>بازی</th><th>میانگین</th><th>تعداد</th><th>۵ ستاره تا ۱ ستاره</th></tr></thead><tbody>';
    foreach ($rows as $r) {
        echo '<tr><td><a href="' . esc_url($r['url']) . '" target="_blank">' . esc_html($r['title']) . '</a></td><td><b>' . esc_html(kmpr_ui_n(number_format($r['avg'], 1))) . '</b></td><td>' . esc_html(kmpr_ui_n($r['n'])) . '</td><td>' . esc_html(implode(' · ', array_map('kmpr_ui_n', kmpr_gr_split($r['id'])))) . '</td></tr>';
    }
    echo '</tbody></table></div>';
    kmpr_ui_card_close();
}

function kmpr_gfb_tab_notify($extra)
{
    $o = kmpr_gfb_notify_opts();
    echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="kmpr_gfb_notify">';
    wp_nonce_field('kmpr_gfb_notify');
    echo '<button name="do" value="save" class="kmpr-ui-sr" tabindex="-1" aria-hidden="true">ذخیره</button><div class="kmpr-ui-layout"><div class="kmpr-ui-main">'; // Enter = save
    if (is_array($extra) && !empty($extra['chats'])) {
        kmpr_ui_card_open('', 'چت‌های پیدا شده، ' . kmpr_gfb_nets()[$extra['net']], 'چت خودتان را انتخاب کنید؛ ذخیره می‌شود و یک پیام آزمایشی می‌رود.');
        foreach ($extra['chats'] as $id => $label) {
            echo '<p><button class="button" name="do" value="use:' . esc_attr($extra['net'] . ':' . $id) . '">' . esc_html($label) . ' <code dir="ltr">' . esc_html($id) . '</code></button></p>';
        }
        kmpr_ui_card_close();
    }
    kmpr_ui_card_open(1, 'کجا خبر بدهد؟', 'پیام‌ها فقط به چت خصوصی خودتان می‌رود، نه به کانال‌ها.');
    echo '<div class="kmpr-ui-grid2">';
    foreach (kmpr_gfb_nets() as $net => $label) {
        $t    = kmpr_gfb_target($net);
        $pill = !$t['on'] ? array('خاموش', '') : ($t['token'] === '' ? array('ربات ندارد', 'bad') : ($t['chat'] === '' ? array('چت شما مشخص نیست', 'warn') : array('آماده', 'ok')));
        $who  = array(
            'own'    => 'ربات جداگانه (' . kmpr_ch_mask($t['token']) . ')',
            'shared' => ($net === 'telegram' ? 'ربات اعلان‌های سایت (' : 'ربات بله از «کانال‌ها» (') . kmpr_ch_mask($t['token']) . ')',
            'none'   => 'هنوز رباتی نیست: توکن را پایین وارد کنید' . ($net === 'bale' ? ' یا در «کانال‌ها › ربات‌ها» ربات بله بسازید' : ''),
        )[$t['bot']];
        echo '<div class="kmpr-ui-panel is-' . esc_attr($net) . '"><h3><span>' . kmpr_ui_net($net, $label) . '</span>' . kmpr_ui_pill($pill[0], $pill[1]) . '</h3>'; // phpcs:ignore
        echo '<p>' . kmpr_ui_switch($net . '[on]', $o[$net]['on'], 'اعلان ' . $label) . '</p><p class="kmpr-ui-help">' . esc_html($who) . '</p>'; // phpcs:ignore
        echo '<p><label class="kmpr-ui-l" for="gfb-chat-' . esc_attr($net) . '">شناسه چت شما</label><span class="kmpr-ui-inline"><input id="gfb-chat-' . esc_attr($net) . '" type="text" class="ltr" style="flex:1;min-width:130px" name="' . esc_attr($net) . '[chat]" value="' . esc_attr($o[$net]['chat']) . '" placeholder="' . esc_attr($t['auto_chat'] ?: '123456789') . '"><button class="button" name="do" value="chats:' . esc_attr($net) . '">پیدا کردن چت</button></span><span class="kmpr-ui-help">' . ($t['auto_chat'] ? 'خالی = همان چتی که سایت الان به آن خبر می‌دهد.' : 'اول در ' . esc_html($label) . ' به ربات «سلام» بدهید، بعد «پیدا کردن چت» را بزنید.') . '</span></p>';
        echo '<details class="kmpr-ui-how"><summary>ربات جداگانه برای بازخوردها</summary><p style="margin-top:8px"><input type="password" class="w-full ltr" autocomplete="new-password" aria-label="توکن ربات" name="' . esc_attr($net) . '[token]" placeholder="' . esc_attr($o[$net]['token'] ? 'ذخیره شده؛ برای تغییر توکن تازه' : '123456789:AA…') . '"></p>' . ($o[$net]['token'] ? '<label><input type="checkbox" name="' . esc_attr($net) . '[clear]" value="1"> حذف و برگشت به ربات سایت</label>' : '') . '</details>';
        if ($net === 'telegram') {
            echo '<details class="kmpr-ui-how"><summary>هر بازی در تاپیک خودش</summary><p style="margin-top:8px">در چت ‎@BotFather دکمه Open (کنار جای نوشتن پیام) را بزنید تا برنامه‌اش باز شود، ربات را انتخاب کنید و در Bot Settings گزینه Threaded Mode را روشن کنید؛ این گزینه در منوی دکمه‌ای خود چت نیست. از آن به بعد هر بازی با اولین پیامش یک تاپیک می‌گیرد و درخواست بازی‌های تازه در تاپیک «new» می‌آید. اگر خاموش باشد، پیام‌ها پشت سر هم در همان چت می‌رسند.</p></details>';
        }
        echo '<p style="margin-top:12px"><button class="button" name="do" value="test:' . esc_attr($net) . '">فرستادن پیام آزمایشی</button></p></div>';
    }
    echo '</div>';
    kmpr_ui_card_close();
    kmpr_ui_card_open(2, 'برای چه پیام‌هایی؟', 'بقیه فقط در همین صفحه و پنل ذخیره می‌شوند.');
    echo '<p style="display:flex;flex-wrap:wrap;gap:8px 20px">';
    foreach (kmpr_gfb_kinds() as $k => $l) {
        echo '<label><input type="checkbox" name="kinds[]" value="' . esc_attr($k) . '"' . checked(in_array($k, $o['kinds'], true), true, false) . '> ' . esc_html($l) . '</label>';
    }
    echo '</p>';
    kmpr_ui_card_close();
    $desk = (array) get_option('kmpr_gfb_desk', array());
    kmpr_ui_card_open(3, 'دسترسی دستیار (Claude)', 'با این کلید، دستیار روی کامپیوتر خودتان بازخوردها و امتیازها را می‌خواند، وضعیت می‌زند و به بازیکن جواب می‌دهد. به چیز دیگری از سایت دسترسی ندارد.');
    if (is_array($extra) && !empty($extra['desk'])) {
        echo '<p><label class="kmpr-ui-l" for="gfb-desk">کلید تازه: کپی کنید و در هیچ گفتگویی نفرستید</label><input id="gfb-desk" type="text" class="ltr w-full" readonly onfocus="this.select()" value="' . esc_attr($extra['desk']) . '"></p><p class="kmpr-ui-help">بعد از کپی، این را در ترمینال مک بزنید:</p><p><code dir="ltr">pbpaste &gt; ~/.kmpr-feedback-key &amp;&amp; chmod 600 ~/.kmpr-feedback-key</code></p>';
    } elseif (!empty($desk['h'])) {
        echo '<p>' . kmpr_ui_pill('فعال', 'ok') . ' ساخته‌شده در ' . esc_html(kmpr_panel_date($desk['made'])) . '، آخرین استفاده: ' . esc_html(empty($desk['used']) ? 'هنوز نه' : kmpr_panel_date($desk['used'])) . '</p>'; // phpcs:ignore
    }
    echo '<p><button class="button" name="do" value="desk:new">' . (empty($desk['h']) ? 'ساختن کلید' : 'کلید تازه (قبلی باطل می‌شود)') . '</button> ' . (empty($desk['h']) ? '' : '<button class="button" name="do" value="desk:off" data-confirm="دسترسی دستیار بسته شود؟">بستن دسترسی</button>') . '</p>';
    kmpr_ui_card_close();
    echo '</div><aside class="kmpr-ui-side"><div class="kmpr-ui-box kmpr-ui-save"><button class="button button-primary" name="do" value="save">ذخیره</button></div></aside></div></form>';
}

/* ---------- dashboard widget + games list column ---------- */

add_action('wp_dashboard_setup', function () {
    if (!current_user_can('manage_options')) {
        return;
    }
    wp_add_dashboard_widget('kmpr_gfb_widget', 'بازخورد بازیکن‌ها', function () {
        $ids = get_posts(array('post_type' => 'game_feedback', 'post_status' => 'private', 'posts_per_page' => 5, 'fields' => 'ids', 'no_found_rows' => true));
        if (!$ids) {
            echo '<p>هنوز پیامی نیامده است.</p>';
        }
        echo '<ul>';
        foreach ($ids as $id) {
            $it = kmpr_gfb_item($id);
            $s  = kmpr_gfb_statuses()[$it['status']];
            echo '<li style="margin-bottom:10px"><b>' . esc_html($it['label'] . ': ' . ($it['want'] ?: ($it['game']['title'] ?? ''))) . '</b> <small style="color:' . esc_attr($s['color']) . '">' . esc_html($s['label']) . '</small><br>' . esc_html(wp_trim_words($it['text'], 18)) . '</li>';
        }
        echo '</ul><p><a class="button" href="' . esc_url(kmpr_gfb_admin_url()) . '">همه بازخوردها</a></p>';
    });
});

add_filter('manage_game_posts_columns', function ($c) {
    $c['gfb'] = 'امتیاز بازیکن‌ها';
    return $c;
}, 20);
add_action('manage_game_posts_custom_column', function ($col, $id) {
    if ($col === 'gfb') {
        $r = kmpr_game_rating($id);
        echo $r['n'] ? esc_html(kmpr_fa_num(number_format($r['avg'], 1)) . ' از ' . kmpr_fa_num($r['n']) . ' نفر') : '—';
    }
}, 20, 2);
