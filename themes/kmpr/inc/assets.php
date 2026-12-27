<?php
/**
 * Enqueue scripts, styles, and font preloading
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Enqueue styles and scripts
 */
function kmpr_theme_scripts()
{
    // Main Tailwind CSS Output (handle: 'style' as in original theme)
    wp_enqueue_style('style', get_stylesheet_directory_uri() . '/public/css/style.css', array(), (string) filemtime(get_template_directory() . '/public/css/style.css'));

    // Bundled Main JS (Alpine.js, Swiper, Axios)
    $ver = (string) filemtime(get_template_directory() . '/public/js/app.js'); // cache-bust on every build
    wp_enqueue_script('main-js', get_template_directory_uri() . '/public/js/app.js', array(), $ver, array(
        'in_footer' => true,
        'strategy'  => 'defer'
    ));

    // Localize Script Data for Search & REST API
    wp_localize_script('main-js', 'jsData', array(
        'root_url' => get_site_url(),
        'theme_url' => get_template_directory_uri(),
        'nonce'    => wp_create_nonce('my-nonce'),
        'stamp'    => kpc_stamp(), // javascript/fresh.js
    ));
}
add_action('wp_enqueue_scripts', 'kmpr_theme_scripts');

/**
 * Fonts: preload every weight the layout uses (4 × ~19KB woff2) and declare @font-face inline, so the
 * font-display strategy is switchable from «تنظیمات کلی سایت → سرعت و انیمیشن».
 * Default "optional": text never re-flows when the web font arrives late (the cause of the page-start jump);
 * the font is cached for the next page. Weight map: 400 Regular, 500–600 Medium, 700 Bold, 800–900 Heavy.
 */
function kmpr_font_faces()
{
    return array(
        '400'     => 'Yekan-Bakh-FaNum-Regular',
        '500 600' => 'Yekan_Bakh_FaNum_05_Medium',
        '700'     => 'Yekan_Bakh_FaNum_06_Bold',
        '800 900' => 'Yekan_Bakh_FaNum_07_Heavy',
    );
}

function kmpr_theme_preload_fonts()
{
    $font_dir = get_template_directory_uri() . '/public/fonts/yekanBakh/';
    $display  = function_exists('kmpr_field') ? kmpr_field('font_display', 'optional', 'option') : 'optional';
    $display  = in_array($display, array('optional', 'swap'), true) ? $display : 'optional';
    $css      = '';
    foreach (kmpr_font_faces() as $weight => $file) {
        echo '<link rel="preload" href="' . esc_url($font_dir . $file . '.woff2') . '" as="font" type="font/woff2" crossorigin="anonymous">' . "\n";
        $css .= '@font-face{font-family:yekanBakh;font-style:normal;font-weight:' . $weight . ';font-display:' . $display
            . ';src:url(' . esc_url($font_dir . $file . '.woff2') . ') format("woff2"),url(' . esc_url($font_dir . $file . '.woff') . ') format("woff")}';
    }
    echo '<style id="kmpr-fonts">' . $css . "</style>\n";

    // Dashboard switches for motion (see header.php bootstrap + javascript/motion.js).
    if (function_exists('kmpr_option_on') && !kmpr_option_on('page_transitions')) {
        echo "<style>@view-transition{navigation:none}</style>\n";
    } else {
        kmpr_vt_shared_script();
    }
    if (function_exists('kmpr_option_on') && !kmpr_option_on('motion_entrances')) {
        echo "<script>window.KMPR_NO_MOTION=true</script>\n";
    }
}
add_action('wp_head', 'kmpr_theme_preload_fonts', 1);

/**
 * Loader on a tapped game card (javascript/games/lib/going.js), inline so that it answers from the first moment (≈1.5KB).
 */
add_action('wp_head', function () {
    $file = get_template_directory() . '/public/js/going.js';
    if (is_readable($file)) {
        echo '<script id="kmpr-going">' . file_get_contents($file) . "</script>\n";
    }
}, 5);

/**
 * Shared-element page transitions (cross-document View Transitions, Chrome/Edge 126+, Safari 18.2+; others just navigate).
 * Old page (pageswap): the clicked card's title / picture get the names vt-title / vt-media.
 * New page (pagereveal): the page H1 ([data-vt-title], else main h1) and [data-vt-media] take the same names,
 * so the card title grows into the page title and the screenshot flies into the page's showcase.
 * Cards opt in with data-vt-card; inside, [data-vt-title] / [data-vt-media] pick the parts (else first heading / img).
 * While the pages slide the browser finds nothing under a finger (every tap lands on <html>): the first touch ends the slide
 * at once and the tap is handed to the link or button that stands there.
 * Inline + parser-blocking in <head> on purpose: pagereveal fires before the deferred bundle runs.
 */
function kmpr_vt_shared_script()
{
    ?>
<script>(function(){if(!('onpagereveal' in window))return;var last=null,N=['vt-title','vt-media'];
function clear(){document.querySelectorAll('[style*="view-transition-name"]').forEach(function(el){if(N.indexOf(el.style.viewTransitionName)>-1)el.style.viewTransitionName='';});}
function name(el,n){if(el&&el.getClientRects().length){el.style.viewTransitionName=n;}}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');last=a?{a:a,card:a.closest('[data-vt-card]')||(a.hasAttribute('data-vt-card')?a:null)}:null;},true);
addEventListener('pageswap',function(e){clear();try{sessionStorage.removeItem('vtc')}catch(x){}if(!e.viewTransition||!last||!last.card)return;var to=e.activation&&e.activation.entry&&e.activation.entry.url;if(to&&last.a.href.split('#')[0]!==to.split('#')[0])return;var c=last.card;
name(c.querySelector('[data-vt-title]')||c.querySelector('h2,h3'),'vt-title');name(c.querySelector('[data-vt-media]')||c.querySelector('img'),'vt-media');try{sessionStorage.setItem('vtc','1')}catch(x){}
e.viewTransition.finished.finally(clear);});
// Which way the page moves: back in the history, up to a parent, or to an earlier item of the menu = vt-back.
function way(v){var a=window.navigation&&navigation.activation;if(!a||!a.from)return;if(a.navigationType==='reload')return v.types.add('vt-still');if(a.navigationType==='traverse'){if(a.entry.index<a.from.index)v.types.add('vt-back');return;}
var f=new URL(a.from.url||location.href).pathname,t=location.pathname,at=function(p){var n=-1,l=0;document.querySelectorAll('#header nav a[href]').forEach(function(x,i){var q=new URL(x.href).pathname;if(x.origin===location.origin&&(q===p||(q!=='/'&&p.indexOf(q)===0&&q.length>l))){if(q===p&&l!==1e9){n=i;l=1e9;}else if(l<q.length){n=i;l=q.length;}}});return n;};
if(f===t)return v.types.add('vt-still');if(f!==t&&f.indexOf(t)===0)return v.types.add('vt-back');if(t.indexOf(f)===0)return;var i=at(f),j=at(t);if(i>-1&&j>-1&&j<i)v.types.add('vt-back');}
var vt=null,hit=0;
addEventListener('pointerdown',function(){if(vt){hit=Date.now();vt.skipTransition();}},true);
addEventListener('click',function(e){var at=hit;hit=0;if(!at||!e.isTrusted||Date.now()-at>900||e.target!==document.documentElement)return;var x=e.clientX,y=e.clientY;requestAnimationFrame(function(){var el=document.elementFromPoint(x,y);el=el&&el.closest('a[href],button,summary,label,input,[role=button]');if(el)el.click();});},true);
addEventListener('pagereveal',function(e){if(!e.viewTransition)return;vt=e.viewTransition;vt.finished.finally(function(){vt=null;});var card=0;try{card=sessionStorage.getItem('vtc');sessionStorage.removeItem('vtc')}catch(x){}
if(!card){if(e.viewTransition.types)way(e.viewTransition);return;}if(e.viewTransition.types)e.viewTransition.types.add('vt-card');var t=document.querySelector('[data-vt-title]')||document.querySelector('main h1');name(t,'vt-title');name(document.querySelector('main [data-vt-media]'),'vt-media');
e.viewTransition.finished.finally(clear);});})();</script>
    <?php
}

/**
 * Theme files carry their own time as ?ver=. On the live host something adds a second number to every version («.1796163047»), so
 * the address in the page was not the one in modulepreload and in the service worker: files came twice. One address per file.
 */
function kmpr_asset_src($src)
{
    return is_string($src) && strpos($src, '/themes/' . get_template() . '/public/') !== false
        ? preg_replace('/([?&]ver=\d{10})\.\d+(?=$|&|#)/', '$1', $src) : $src;
}
add_filter('script_loader_src', 'kmpr_asset_src', PHP_INT_MAX);
add_filter('style_loader_src', 'kmpr_asset_src', PHP_INT_MAX);

/**
 * app.js is an ES module (code-split chunks are loaded on demand).
 */
add_filter('script_loader_tag', function ($tag, $handle) {
    if ($handle === 'main-js' && strpos($tag, 'type="module"') === false) {
        $tag = str_replace('<script ', '<script type="module" ', $tag);
    }
    return $tag;
}, 10, 2);

/**
 * Motion layer inline at the end of <body>: runs synchronously right after the content is parsed,
 * so split headings / counters / reveal targets are prepared before the first paint (≈4KB, 1.7KB gz).
 */
add_action('wp_footer', function () {
    $file = get_template_directory() . '/public/js/motion.js';
    if (is_readable($file)) {
        echo '<script id="kmpr-motion">' . file_get_contents($file) . "</script>\n";
    }
}, 1);
