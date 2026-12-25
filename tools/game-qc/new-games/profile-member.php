/* A page of the game center as a member sees it, for profile-box.js (QC_PATH = address, QC_ADMIN=1 = with the WordPress bar): accounts switched on and a made-up user, both only in memory
   (no option, no user and no session is written). Run: tools/accounts-qc/wp.sh "$(tail -n +2 profile-member.php)" */
add_filter('pre_option_options_acct_on', fn() => '1');
add_filter('acf/load_value/name=acct_on', fn() => 1);
$qc = new WP_User((object) array('ID' => 990001, 'user_login' => 'qc-member', 'user_nicename' => 'qc-member', 'user_email' => 'qc@example.com', 'display_name' => 'QC عضو', 'user_registered' => '2026-01-01 00:00:00', 'user_status' => 0, 'user_pass' => '', 'user_url' => '', 'user_activation_key' => ''));
$qc->allcaps = getenv('QC_ADMIN') ? array('read' => true, 'manage_options' => true, 'edit_posts' => true) : array('read' => true);
$GLOBALS['current_user'] = $qc;
add_filter('pre_get_blogs_of_user', fn() => array(1 => (object) array('userblog_id' => 1, 'blogname' => 'QC', 'domain' => '', 'path' => '', 'site_id' => 1, 'siteurl' => home_url(), 'archived' => 0, 'spam' => 0, 'deleted' => 0)));
add_filter('show_admin_bar', fn() => (bool) getenv('QC_ADMIN'));
$_SERVER['REQUEST_URI'] = getenv('QC_PATH') ?: '/games/me/';
parse_str((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_QUERY), $_GET);
$_SERVER['SERVER_NAME'] = 'localhost';
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['QUERY_STRING'] = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_QUERY);
$_SERVER['HTTP_USER_AGENT'] = 'Mozilla/5.0 AppleWebKit/537.36 Chrome/140.0 Safari/537.36'; // without it the WordPress bar prints a warning before the doctype
$_SERVER['SERVER_PROTOCOL'] = 'HTTP/1.1';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
define('WP_USE_THEMES', true);
wp();
require ABSPATH . WPINC . '/template-loader.php';
