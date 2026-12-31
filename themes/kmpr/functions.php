<?php
/**
 * KMPR Theme Functions & Definitions
 *
 * Highly modular, clean architecture. All core features are separated
 * into dedicated modules inside the /inc directory.
 *
 * @package KMPR
 * @version 2.0.0
 * @author Korosh Mpr
 * @link https://kmpr.ir
 */

if (!defined('ABSPATH')) {
    exit;
}

// =========================================================================
// 1. Theme Constants
// =========================================================================
define('KMPR_VERSION', '2.0.0');
define('KMPR_DIR', get_template_directory());
define('KMPR_URI', get_template_directory_uri());
define('KMPR_INC', KMPR_DIR . '/inc/');

// =========================================================================
// 2. Load Core Modules (inc/)
// =========================================================================

/**
 * Theme Setup: Supports, navigation menus, ACF options pages, Gravity Forms
 */
require_once KMPR_INC . 'setup.php';

/**
 * Custom post types & taxonomies: portfolio, services, rating (formerly mu-plugins/custom-post-types.php)
 */
require_once KMPR_INC . 'post-types.php';

/**
 * Assets & Fonts: Tailwind CSS, deferred Alpine/Swiper JS, font preloading
 */
require_once KMPR_INC . 'assets.php';

/**
 * Performance & Optimization: Emojis disable, cleanup head scripts, bloatware removal
 */
require_once KMPR_INC . 'optimize.php';
require_once KMPR_INC . 'lean.php'; // login page at its own address + lean head (took over from the Perfmatters plugin)
require_once KMPR_INC . 'gf-remove.php';

/**
 * Navigation: Dynamic active menu detection for single/archive pages
 */
require_once KMPR_INC . 'navigation.php';

/**
 * Table of Contents: Auto heading IDs, semantic structure, center-scroll tracking
 */
require_once KMPR_INC . 'toc.php';

/**
 * Native Shamsi / Jalali Date: Zero-plugin, high-performance Persian date formatting
 */
require_once KMPR_INC . 'shamsi-date.php';

/**
 * Post Utilities & Metrics: Reading time, view counter, AJAX rating, rewrite rules, breadcrumbs
 */
require_once KMPR_INC . 'post-helpers.php';

/**
 * REST API Endpoints: Live modal search engine & filter routes
 */
require_once KMPR_INC . 'search-route.php';
// require_once KMPR_INC . 'filter-route.php';

/**
 * Advanced SEO Schema Manager: Deep JSON-LD graph compatible with Yoast SEO
 */
require_once KMPR_INC . 'schema-manager.php';

/**
 * LLMs & AI: /llms.txt, /llms-full.txt, per-page Markdown (<url>.md), AI-crawler policy (heavy parts lazy-loaded from inc/llms/)
 */
require_once KMPR_INC . 'llms-manager.php';

/**
 * Online Resume Manager: ACF field groups, dynamic data, and PDF sync for /resume/
 */
require_once KMPR_INC . 'resume-manager.php';

/**
 * Project Requests: lead capture CPT, secured REST endpoint, Telegram Bot notifications & admin workflow
 */
require_once KMPR_INC . 'project-requests.php';
require_once KMPR_INC . 'requests-settings.php'; // Telegram settings page, relay, delivery log, e-mail copy mode
require_once KMPR_INC . 'request-thread.php'; // /track/: the customer follows a request, the owner answers (Telegram, panel, wp-admin, desk)

/**
 * Presentation helpers: experience years, portfolio covers, request URL
 */
require_once KMPR_INC . 'home-helpers.php';

/**
 * ACF schema in code + kmpr_field()/kmpr_contact() helpers (all front-end copy editable from the panel)
 */
require_once KMPR_INC . 'acf-fields.php';

/**
 * Feature modules: blog (course/series engine + fields), portfolio & services extra fields
 */
require_once KMPR_INC . 'acf-blog.php';
require_once KMPR_INC . 'blog-features.php';
require_once KMPR_INC . 'article-banners.php'; // [kmpr_banner] in-article banners + «بنر» editor button
require_once KMPR_INC . 'acf-portfolio-extra.php';
require_once KMPR_INC . 'acf-services-extra.php';
require_once KMPR_INC . 'games.php';
require_once KMPR_INC . 'tool-pages.php'; // shared routing + SEO for the virtual tool sections below
require_once KMPR_INC . 'ui-kit.php';
require_once KMPR_INC . 'prompts.php'; // /ai-prompts/ ready-made AI prompts + footer menu seed for both tool pages (switch: prompts_on) // /tailwind-components/ copyable Tailwind components (switch: uikit_on)
require_once KMPR_INC . 'web-tools.php'; // /tools/ free online tools hub (date converter, …) linking the two collections above (switch: webtools_on)
require_once KMPR_INC . 'shop.php'; // /shop/ ready-made sites & plugins: no payment, purchase requests → Telegram + wp-admin (switch: shop_on; + shop-admin.php, shop-schema.php)
require_once KMPR_INC . 'games-draw.php'; // «نقاش‌باشی» online draw-and-guess rooms (own events table, dashboard switch)
require_once KMPR_INC . 'games-lobby.php'; // lobby presence + generated 2D cover art
require_once KMPR_INC . 'games-chat.php'; // public lobby chat (24 h, 200 messages)
require_once KMPR_INC . 'games-player-env.php'; // player city (IP, local lookup) + device
require_once KMPR_INC . 'games-promo.php'; // «یک دست بازی» strip: 404, end of articles, [kmpr_games] (dashboard switches)
require_once KMPR_INC . 'arcade-subscription.php'; // «پاس آرکید» real subscription: plans, manual/Zarinpal payment, approvals, perks (one master switch)
require_once KMPR_INC . 'arcade-monetize.php'; // Game Center demand test: «پاس آرکید», support, sponsors, advergame funnel
require_once KMPR_INC . 'arcade-support.php'; // /games/support/ (goal + supporters) and the «لذت بردی؟» dialog
require_once KMPR_INC . 'arcade-coffee.php'; // /games/coffee/: «بیبو» on the way to the donation page; who clicked, when, who came back
require_once KMPR_INC . 'arcade-supporters.php'; // who really paid: read from the owner's public page at «کافی بده»
require_once KMPR_INC . 'accounts.php'; // visitor accounts: password login, one identity + synced data on every device (master switch)
require_once KMPR_INC . 'player-names.php'; // one name = one player in the game center
require_once KMPR_INC . 'player-link.php'; // one player on several devices without e-mail: code, QR, hand-over to the browser (needs accounts.php)
require_once KMPR_INC . 'accounts-friends.php'; // friends list, online status, «دعوت به بازی» (needs accounts.php)
require_once KMPR_INC . 'games-asks.php'; // «درخواست بازی» to anybody in the lobby
require_once KMPR_INC . 'accounts-invites.php'; // an invitation on its way: states, notification, settings of the invited
require_once KMPR_INC . 'accounts-push.php'; // Web Push: keys, encryption, devices, sending

/**
 * Content sync bridge: applies queued kmpr_sync_* meta written by remote tools (MCP) via core APIs
 */
require_once KMPR_INC . 'content-sync.php';
require_once KMPR_INC . 'content-packs.php'; // content/packs/*.json → courses, lessons, covers (applied once per file hash)

/**
 * Performance: speculative prefetch on hover, speculative-request detection
 */
require_once KMPR_INC . 'page-cache.php'; // ready pages for guests, https, freshness of open pages
require_once KMPR_INC . 'performance.php';
require_once KMPR_INC . 'play-nudge.php';
require_once KMPR_INC . 'nav-icons.php';

/**
 * Technical SEO on top of Rank Math or Yoast: titles, descriptions, robots, share images, sitemaps, robots.txt, manifest
 */
if (file_exists(KMPR_INC . 'share-images.php')) {
    require_once KMPR_INC . 'share-images.php'; // the drawn picture of each page
}
require_once KMPR_INC . 'seo.php';
require_once KMPR_INC . 'seo-pages.php';    // every page: title, description, address, image, schema graph; plugin-neutral fields
require_once KMPR_INC . 'seo-rankmath.php'; // Rank Math's filters → the rules above
require_once KMPR_INC . 'seo-migrate.php';  // Yoast → Rank Math, by itself on activation

/**
 * Owner panel: mobile-first app-like control panel at /panel/ (REST kmpr/v1/panel/*, own PWA)
 */
require_once KMPR_INC . 'owner-panel.php';

/**
 * «کانال‌ها»: new content → Telegram / Bale channels (window, gap, retries, drip), wp-admin page + owner panel REST
 */
require_once KMPR_INC . 'channels/channels.php';
