<?php
// Test only, as auto_prepend_file of the local PHP server: no request and no mail leaves the computer, what would have been sent goes to out.log (KMPR_QC_OUT).
$GLOBALS['wp_filter'] = array(
 'pre_http_request' => array(1 => array('t' => array('function' => function ($r, $a, $u) { file_put_contents((getenv('KMPR_QC_OUT') ?: '/tmp/kmpr-out.log'), preg_replace('~bot[^/]+~','bot…',$u).' '.json_encode($a['body'] ?? '', JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND); return array('headers'=>array(),'body'=>'{"ok":true}','response'=>array('code'=>200,'message'=>'OK'),'cookies'=>array(),'filename'=>null); }, 'accepted_args' => 3))),
 'pre_wp_mail' => array(1 => array('t' => array('function' => function ($r, $a) { file_put_contents((getenv('KMPR_QC_OUT') ?: '/tmp/kmpr-out.log'), 'MAIL '.json_encode($a, JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND); return true; }, 'accepted_args' => 2))),
);
if (!defined('DISABLE_WP_CRON')) define('DISABLE_WP_CRON', true);
define('KMPR_TG_BOT_TOKEN', 'test:token'); define('KMPR_TG_CHAT_ID', '1');
