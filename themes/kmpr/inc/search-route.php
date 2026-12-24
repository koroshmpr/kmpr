<?php
/**
 * Live search REST route: GET /wp-json/search/v1/search?term=…
 * Ranking and index: inc/search-engine.php. Returns { all: [...], <type>: [...], counts: {...}, did: 'corrected query' };
 * one item = { id, type, typeName, title, url, img, icon, excerpt, meta }.
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once KMPR_INC . 'search-engine.php';

/** Searchable types → Persian label (one item). */
function kmpr_search_types()
{
    return array_map(function ($v) {
        return $v[0];
    }, kmpr_search_labels());
}

add_action('rest_api_init', function () {
    register_rest_route('search/v1', 'search', array(
        'methods'             => WP_REST_Server::READABLE,
        'callback'            => 'kmpr_search_rest',
        'permission_callback' => '__return_true',
        'args'                => array('term' => array('type' => 'string', 'required' => false)),
    ));
});

function kmpr_search_rest($data)
{
    $run     = kmpr_search_run(sanitize_text_field((string) ($data['term'] ?? '')));
    $results = array('all' => array_slice($run['items'], 0, 60));
    $counts  = array('all' => count($run['items']));
    foreach (kmpr_search_types() as $t => $label) {
        $mine        = array_values(array_filter($run['items'], function ($i) use ($t) {
            return $i['type'] === $t;
        }));
        $results[$t] = array_slice($mine, 0, 60);
        $counts[$t]  = count($mine);
    }
    return $results + array('counts' => $counts, 'did' => $run['did']);
}
