// Rules of inc/arcade-supporters.php:  sh tools/accounts-qc/wp.sh "$(cat tools/game-qc/new-games/coffee-paid.php)"
$t = function ($v, $s) { echo ($v ? 'ok   ' : 'FAIL ') . $s . "\n"; };
$html = fn($l) => '<a class="rb-tier"></a><div class="rb-supporters">' . implode('', array_map(fn($x) => "<div class=\"rb-supporter\"><div class=\"rb-supporter-line\">\n<span>{$x[0]}</span>\n <span class=\"rb-supporter-amount\">{$x[1]} تومان</span></div></div>", $l)) . '</div>';
$p = kmpr_paid_parse($html([['عرفان', '۱۱۵,۳۹۲'], ['&lt;b&gt;علی', '۶۷,۳۹۲']]));
$t($p[0] === ['عرفان', 115392] && $p[1][1] === 67392 && strpos($p[1][0], '<') === false, 'names and amounts are read');
$t(kmpr_paid_parse($html([['&#x633;', '&#x6F1;&#x6F2;,&#x6F0;&#x6F0;&#x6F0;']])) === [['س', 12000]], 'digits written as entities, as the real page has them');
$t(kmpr_paid_parse('<html>404</html>') === null && kmpr_paid_parse('rb-tier rb-supporters new look') === null, 'another page is no empty list');
$t(kmpr_paid_parse('<a class="rb-tier">') === [], 'nobody yet');
$a = kmpr_paid_merge([], [['الف', 10], ['ب', 20]], 0, 100);
$t(count($a) === 2 && $a[0]['after'] === 0, 'first look: known, without a time');
$t(kmpr_paid_merge($a, [['ب', 20], ['الف', 10]], 100, 200) === $a, 'another order changes nothing');
$b = kmpr_paid_merge($a, [['الف', 10], ['الف', 10], ['ب', 20]], 100, 200);
$t(count($b) === 3 && $b[2]['at'] === 200 && $b[2]['after'] === 100, 'the same name and amount again is a second payment');
$c = kmpr_paid_merge($a, [['الف', 35], ['ب', 20]], 100, 200);
$t(count($c) === 2 && $c[0]['sum'] === 35 && $c[0]['at'] === 200, 'a sum that grew is the same person paying again');
$t(count(kmpr_paid_merge($a, [['پ', 5]], 100, 200)) === 3, 'who left the page stays');
