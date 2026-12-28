<?php
/**
 * «بدلکار» (engine `cut-scene`) — the stunt on the server, «صحنهٔ روز» and the online duel.
 *
 * Kmpr_Bd_Take mirrors javascript/games/engines/badal/physics.js: a take is its input {v:[vx, vy], keys:[[tick, hold]…]}, and
 * the server plays it again to count it. Change both or none; tools/game-qc/new-games/badal.php.mjs compares them take by take.
 * Scenes: inc/data/badal.json, generated together with engines/badal/pool.js (never edit it by hand, never reorder it).
 *
 * Scene of the day: one row per player and day in `kmpr_game_stunts`, 5 takes, the best one counts. The takes of others can be
 * watched only when one's own five are used up (they would be a recipe). Rows live for 3 days.
 *
 * Duel (room handler, 2 seats): best of 3 scenes, both at the same time, up to 3 takes each. phase shoot → show → shoot … → over.
 * Moves: {a:'take', r, v, keys} · {a:'done', r} · {a:'next', r} · {a:'tick'}. No cron: every move first applies deadlines.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_BD_DB     = '1';
const KMPR_BD_TAKES  = 5;      // a day
const KMPR_BD_TRIES  = 3;      // per scene of a duel
const KMPR_BD_INTRO  = 3500;
const KMPR_BD_SHOOT  = 75000;
const KMPR_BD_GRACE  = 9000;   // a take that began in time may still end (slow motion included)
const KMPR_BD_SHOW   = 25000;

/* =========================================================================
 * The stunt
 * ====================================================================== */
final class Kmpr_Bd_Take
{
    const DT  = 1 / 120;
    const G   = 1150;
    const TAU = M_PI * 2;
    const STICKS = array(array(0, 1, 17), array(1, 2, 32), array(1, 3, 18), array(3, 4, 18), array(1, 5, 18), array(5, 6, 18), array(2, 7, 21), array(7, 8, 22), array(2, 9, 21), array(9, 10, 22), array(0, 2, 47));
    const FOLDS  = array(array(8, 2, 17), array(10, 2, 17), array(4, 1, 14), array(6, 1, 14), array(0, 8, 34), array(0, 10, 34), array(7, 9, 6));
    const SIZE   = array(14, 9, 9, 5, 5, 5, 5, 6, 6, 6, 6);
    const POSE   = array(array(0, -37), array(0, -20), array(0, 12), array(12, -10), array(22, 2), array(-12, -10), array(-20, 4), array(8, 28), array(4, 46), array(-6, 30), array(-12, 48));
    const PTS    = array('grab' => 150, 'giant' => 260, 'flip' => 220, 'bounce' => 120, 'break' => 110, 'birds' => 90, 'roll' => 160, 'foot' => 60, 'jump' => 40, 'wind' => 70, 'reel' => 150, 'dive' => 350, 'centre' => 200);
    const MOST   = array('giant' => 2, 'flip' => 5);

    public $mode = 'aim', $ok = false, $n = 0, $x, $y, $near = 0, $log = array();
    private $props, $ground, $gy, $sway;
    private $t = 0.0, $vx = 0.0, $vy = 0.0, $a = 0.0, $w = 0.0, $hold = false, $bar = -1, $lastBar = -1, $barT = -9, $turned = 0.0, $len = 0.0, $swung = 0.0;
    private $dir = 1, $roof = -1, $rolling = 0.0, $rag = array(), $ragT = 0.0, $still = 0.0, $low = false, $lucky = false;

    public function __construct($scene)
    {
        $this->props  = array_map(fn($p) => $p + array('off' => false, 'hit' => -9), $scene['props']);
        $this->ground = $scene['ground'];
        $this->gy     = self::G * ($scene['g'] ?? 1);
        $this->sway   = $scene['sway'] ?? null;
        $this->x      = 170;
        $this->y      = 470 - 46;
    }

    /** The last digits of these three differ from machine to machine: cut them off. */
    private static function cut($v)
    {
        return floor($v * 1e9 + 0.5) / 1e9;
    }

    private static function norm($a)
    {
        return $a - self::TAU * floor(($a + M_PI) / self::TAU);
    }

    private static function clamp($v, $a, $b)
    {
        return $v < $a ? $a : ($v > $b ? $b : $v);
    }

    private function note($what, $limp = false)
    {
        $this->log[] = array($what, $limp);
    }

    private function crash($nx, $ny)
    {
        if ($this->mode === 'rag' || $this->mode === 'done') {
            return;
        }
        $sa   = self::cut(sin($this->a));
        $ca   = self::cut(cos($this->a));
        $into = $this->vx * $nx + $this->vy * $ny;
        if ($into < 0) {
            $this->vx -= 1.45 * $into * $nx;
            $this->vy -= 1.45 * $into * $ny;
        }
        foreach (self::POSE as $i => list($px, $py)) {
            $x  = $this->x + $px * $ca - $py * $sa;
            $y  = $this->y + $px * $sa + $py * $ca;
            $vx = $this->vx - $this->w * ($y - $this->y) * 0.6;
            $vy = $this->vy + $this->w * ($x - $this->x) * 0.6;
            $this->rag[$i] = array($x, $y, $x - $vx * self::DT, $y - $vy * self::DT);
        }
        $this->mode = 'rag';
        $this->bar  = -1;
        $this->ragT = $this->t;
        $this->note('crash');
    }

    private function finish($goal, $lucky)
    {
        $tilt       = self::norm($this->a);
        $this->near = (int) floor(100 * max(0, 1 - abs($this->x - ($goal['x'] + $goal['w'] / 2)) / ($goal['w'] / 2)) + 0.5);
        $this->ok   = true;
        $this->mode = 'done';
        $this->note('land');
        if (($goal['kind'] === 'hoz' || $goal['kind'] === 'shark') && !$lucky && abs(abs($tilt) - M_PI) < 0.75) {
            $this->note('dive');
        }
        if (abs($this->x - ($goal['x'] + $goal['w'] / 2)) < $goal['w'] * 0.2) {
            $this->note('centre');
        }
    }

    private function fly()
    {
        $want        = $this->hold ? 10.5 * $this->dir : 1.15 * $this->dir;
        $this->w    += ($want - $this->w) * ($this->hold ? 0.085 : 0.06);
        $this->a    += $this->w * self::DT;
        $this->turned += abs($this->w) * self::DT;
        if ($this->turned > self::TAU * 0.93) {
            $this->turned -= self::TAU;
            $this->note('flip');
        }
        foreach ($this->props as $i => $p) {
            if ($p['type'] === 'wind' && $this->x > $p['x'] && $this->x < $p['x'] + $p['w'] && $this->y > $p['y'] && $this->y < $p['y'] + $p['h']) {
                $this->vy -= $p['up'] * self::DT;
                $this->vx += ($p['push'] ?? 0) * self::DT;
                if ($p['hit'] < $this->t - 1) {
                    $this->props[$i]['hit'] = $this->t;
                    $this->note('wind');
                }
            }
        }
        $this->vy = min($this->vy + $this->gy * self::DT, 1250);
        if ($this->sway) {
            $this->vx += $this->sway[0] * self::cut(sin(($this->t / $this->sway[1]) * self::TAU)) * self::DT;
        }
        $this->x += $this->vx * self::DT;
        $this->y += $this->vy * self::DT;
        if (!$this->hold) {
            return;
        }
        foreach ($this->props as $i => $p) {
            if ($p['type'] !== 'bar' || ($i === $this->lastBar && $this->t - $this->barT < 0.45)) {
                continue;
            }
            $dx = $this->x - $p['x'];
            $dy = $this->y - $p['y'];
            $d  = sqrt($dx * $dx + $dy * $dy);
            if ($d > 86 || $d < 1) {
                continue;
            }
            $this->mode = 'swing';
            $this->bar  = $i;
            $this->len  = max($d, 30);
            $tx         = $dy / $d;
            $ty         = -$dx / $d;
            $along      = $this->vx * $tx + $this->vy * $ty;
            $v          = sqrt($this->vx * $this->vx + $this->vy * $this->vy);
            $sp         = self::clamp(max(abs($along), $v * 0.88), 330, 820) * ($along == 0 ? $this->dir : ($along > 0 ? 1 : -1));
            $this->vx    = $tx * $sp;
            $this->vy    = $ty * $sp;
            $this->swung = 0.0;
            $this->note('grab');
            return;
        }
    }

    private function swing()
    {
        $p          = $this->props[$this->bar];
        $this->len += (62 - $this->len) * 0.1;
        $this->vy  += $this->gy * self::DT;
        $this->x   += $this->vx * self::DT;
        $this->y   += $this->vy * self::DT;
        $dx = $this->x - $p['x'];
        $dy = $this->y - $p['y'];
        $d  = sqrt($dx * $dx + $dy * $dy);
        $d  = $d == 0 ? 1 : $d;
        $dx /= $d;
        $dy /= $d;
        $this->x   = $p['x'] + $dx * $this->len;
        $this->y   = $p['y'] + $dy * $this->len;
        $out       = $this->vx * $dx + $this->vy * $dy;
        $this->vx -= $out * $dx;
        $this->vy -= $out * $dy;
        $before    = $this->a;
        $this->a   = self::cut(atan2(-$dx, $dy));
        $da        = self::norm($this->a - $before);
        $this->swung += $da;
        $this->w      = $da / self::DT;
        if (abs($this->swung) > self::TAU) {
            $this->swung -= ($this->swung > 0 ? 1 : -1) * self::TAU;
            $this->note('giant');
        }
        $this->dir = $this->vx < 0 ? -1 : 1;
        if (!$this->hold) {
            $this->mode    = 'fly';
            $this->lastBar = $this->bar;
            $this->barT    = $this->t;
            $this->bar     = -1;
            $this->vx     *= 1.06;
            $this->vy     *= 1.06;
            $this->w       = self::clamp($this->w, -6, 6);
            $this->turned  = 0.0;
            $this->note('let');
        }
    }

    private function run()
    {
        $p         = $this->props[$this->roof];
        $this->vx += (330 * $this->dir - $this->vx) * 0.03;
        $this->x  += $this->vx * self::DT;
        $this->y   = $p['y'] - 46;
        $this->a   = $this->rolling > 0 ? $this->a + 13 * $this->dir * self::DT : 0.0;
        if ($this->rolling > 0 && ($this->rolling -= self::DT) <= 0) {
            $this->a = 0.0;
        }
        if ($this->x > $p['x'] + $p['w'] + 6 || $this->x < $p['x'] - 6) {
            $this->mode   = 'fly';
            $this->vy     = -150;
            $this->w      = 0.6 * $this->dir;
            $this->turned = 0.0;
            $this->note('edge');
        }
    }

    private function touch()
    {
        foreach ($this->props as $i => $p) {
            if ($p['off']) {
                continue;
            }
            $type = $p['type'];
            if ($type === 'reel') {
                $dx = $this->x - $p['x'];
                $dy = $this->y - $p['y'];
                if ($dx * $dx + $dy * $dy < 48 * 48) {
                    $this->props[$i]['off'] = true;
                    $this->note('reel');
                }
            } elseif ($type === 'break' || $type === 'birds') {
                if ($this->x + 20 > $p['x'] && $this->x - 20 < $p['x'] + $p['w'] && $this->y + 20 > $p['y'] && $this->y - 20 < $p['y'] + $p['h']) {
                    $this->props[$i]['off'] = true;
                    if ($type === 'break') {
                        $this->vx *= 0.9;
                        $this->vy *= 0.9;
                    }
                    $this->note($type);
                }
            } elseif ($type === 'awn') {
                if ($this->mode !== 'fly' || $this->vy <= 0) {
                    continue;
                }
                $k = ($this->x - $p['x']) / $p['w'];
                if ($k < -0.06 || $k > 1.06) {
                    continue;
                }
                $top = $p['y'] + self::clamp($k, 0, 1) * ($p['fall'] ?? 0);
                if ($this->y + 26 > $top && $this->y - 10 < $top + 14 && $this->y + 26 - $this->vy * self::DT <= $top + 16) {
                    $this->vy     = -self::clamp($this->vy * 0.9, 430, 900) * ($p['up'] ?? 1);
                    $this->vx     = $this->vx * 0.94 + ($p['push'] ?? 0);
                    $this->y      = $top - 27;
                    $this->turned = 0.0;
                    $this->note('bounce');
                }
            } elseif ($type === 'goal') {
                if ($this->vy > -50) {
                    $depth = $p['kind'] === 'hoz' || $p['kind'] === 'shark' ? 6 : -22;
                    if ($this->x > $p['x'] + 4 && $this->x < $p['x'] + $p['w'] - 4 && $this->y > $p['y'] + $depth && $this->y < $p['y'] + $depth + 46) {
                        $this->finish($p, false);
                        return;
                    }
                }
            } elseif ($type === 'roof') {
                $nx   = self::clamp($this->x, $p['x'], $p['x'] + $p['w']);
                $ny   = self::clamp($this->y, $p['y'], $p['y'] + $p['h']);
                $foot = $this->y + 40;
                if ($this->mode === 'fly' && $this->vy > 0 && $this->x > $p['x'] - 4 && $this->x < $p['x'] + $p['w'] + 4 && $foot >= $p['y'] && $foot - $this->vy * self::DT <= $p['y'] + 12) {
                    if ($this->hold || (abs(self::norm($this->a)) < 1.05 && $this->vy <= 760)) {
                        $this->mode    = 'run';
                        $this->roof    = $i;
                        $this->y       = $p['y'] - 46;
                        $this->rolling = $this->hold ? 0.46 : 0.0;
                        $this->dir     = $this->vx < 0 ? -1 : 1;
                        $this->note($this->hold ? 'roll' : 'foot');
                        if (!$this->hold) {
                            $this->a = 0.0;
                        }
                        $this->vy = 0.0;
                        return;
                    }
                    $this->crash(0, -1);
                    return;
                }
                $dx = $this->x - $nx;
                $dy = $this->y - $ny;
                $d2 = $dx * $dx + $dy * $dy;
                if ($d2 < 400) {
                    $d = sqrt($d2);
                    if ($d > 0.01) {
                        $this->crash($dx / $d, $dy / $d);
                    } else {
                        $this->crash($this->vx > 0 ? -1 : 1, 0);
                    }
                    return;
                }
            }
        }
        if ($this->y + 24 > $this->ground) {
            $this->crash(0, -1);
            $this->low = true;
        }
    }

    private function rag()
    {
        $P    = $this->rag;
        $move = 0.0;
        $fall = $this->gy * self::DT * self::DT;
        foreach ($P as $i => $q) {
            $vx   = ($q[0] - $q[2]) * 0.9985;
            $vy   = ($q[1] - $q[3]) * 0.9985;
            $P[$i] = array($q[0] + $vx, $q[1] + ($vy + $fall), $q[0], $q[1]);
            $move += abs($vx) + abs($vy);
        }
        $walls = array();
        foreach ($this->props as $o) {
            if ($o['type'] === 'roof' || $o['type'] === 'goal') {
                $walls[] = array($o['x'], $o['y'], $o['w'], $o['type'] === 'goal' ? $this->ground - $o['y'] + 40 : $o['h'], $o['type'] === 'goal');
            }
        }
        for ($n = 0; $n < 5; $n++) {
            foreach (self::STICKS as list($a, $b, $len)) {
                $dx = $P[$b][0] - $P[$a][0];
                $dy = $P[$b][1] - $P[$a][1];
                $d  = sqrt($dx * $dx + $dy * $dy);
                $d  = $d == 0 ? 0.01 : $d;
                $k  = (($d - $len) / $d) * 0.5;
                $P[$a][0] += $dx * $k;
                $P[$a][1] += $dy * $k;
                $P[$b][0] -= $dx * $k;
                $P[$b][1] -= $dy * $k;
            }
            foreach (self::FOLDS as list($a, $b, $min)) {
                $dx = $P[$b][0] - $P[$a][0];
                $dy = $P[$b][1] - $P[$a][1];
                $d  = sqrt($dx * $dx + $dy * $dy);
                $d  = $d == 0 ? 0.01 : $d;
                if ($d < $min) {
                    $k = (($d - $min) / $d) * 0.5;
                    $P[$a][0] += $dx * $k;
                    $P[$a][1] += $dy * $k;
                    $P[$b][0] -= $dx * $k;
                    $P[$b][1] -= $dy * $k;
                }
            }
            foreach (self::SIZE as $i => $r) {
                $q = $P[$i];
                if ($q[1] + $r > $this->ground) {
                    $this->low = true;
                    $q = self::rub($q, 0, -1, $q[1] + $r - $this->ground);
                }
                foreach ($walls as list($x, $y, $w, $h, $goal)) {
                    if ($goal && !$this->low) {
                        continue;
                    }
                    if ($q[0] + $r > $x && $q[0] - $r < $x + $w && $q[1] + $r > $y && $q[1] - $r < $y + $h) {
                        $l  = $q[0] + $r - $x;
                        $rr = $x + $w - $q[0] + $r;
                        $t  = $q[1] + $r - $y;
                        $b  = $y + $h - $q[1] + $r;
                        $m  = min($l, $rr, $t, $b);
                        $q  = $m == $t ? self::rub($q, 0, -1, $t) : ($m == $l ? self::rub($q, -1, 0, $l) : ($m == $rr ? self::rub($q, 1, 0, $rr) : self::rub($q, 0, 1, $b)));
                    }
                }
                $P[$i] = $q;
            }
        }
        $this->x  = ($P[1][0] + $P[2][0]) / 2;
        $this->y  = ($P[1][1] + $P[2][1]) / 2;
        $this->vx = ($P[2][0] - $P[2][2]) / self::DT;
        $this->vy = ($P[2][1] - $P[2][3]) / self::DT;
        foreach ($this->props as $i => $p) {
            if ($p['off']) {
                continue;
            }
            if ($p['type'] === 'break' && $this->x + 20 > $p['x'] && $this->x - 20 < $p['x'] + $p['w'] && $this->y + 26 > $p['y'] && $this->y - 20 < $p['y'] + $p['h']) {
                $this->props[$i]['off'] = true;
                $this->note('break', true);
            }
            if ($p['type'] === 'awn' && $this->vy > 60 && $this->x > $p['x'] && $this->x < $p['x'] + $p['w']) {
                $top = $p['y'] + (($this->x - $p['x']) / $p['w']) * ($p['fall'] ?? 0);
                if ($this->y + 12 > $top && $this->y - 14 < $top) {
                    foreach ($P as $j => $q) {
                        $P[$j][3] = $q[1] + (4.2 + abs($q[1] - $q[3]) * 0.5);
                        $P[$j][2] = $q[0] - ($q[0] - $q[2]) - 0.4;
                    }
                    $this->note('bounce', true);
                }
            }
            if ($p['type'] === 'goal' && !$this->low && $this->vy > -40 && $this->x > $p['x'] + 6 && $this->x < $p['x'] + $p['w'] - 6 && $this->y > $p['y'] - 12 && $this->y < $p['y'] + 60) {
                $this->finish($p, true);
                return;
            }
        }
        $this->rag   = $P;
        $this->still = $move < 1.1 ? $this->still + self::DT : 0.0;
        if ($this->still > 0.35 || $this->t - $this->ragT > 3.4) {
            $this->mode = 'done';
        }
    }

    private static function rub($q, $nx, $ny, $deep)
    {
        $q[0] += $nx * $deep;
        $q[1] += $ny * $deep;
        $vx = $q[0] - $q[2];
        $vy = $q[1] - $q[3];
        $vn = $vx * $nx + $vy * $ny;
        $tx = $vx - $vn * $nx;
        $ty = $vy - $vn * $ny;
        $q[2] = $q[0] - ($tx * 0.86 - $vn * $nx * 0.32);
        $q[3] = $q[1] - ($ty * 0.86 - $vn * $ny * 0.32);
        return $q;
    }

    private function press($on)
    {
        if ($on && !$this->hold && $this->mode === 'run' && $this->rolling <= 0.12) {
            $this->mode    = 'fly';
            $this->rolling = 0.0;
            $this->a       = 0.0;
            $this->vx      = max(abs($this->vx), 330) * 1.08 * $this->dir;
            $this->vy      = -500;
            $this->w       = 0.6 * $this->dir;
            $this->turned  = 0.0;
            $this->note('jump');
            return;
        }
        $this->hold = $on;
    }

    /** The whole take. */
    public function play($v, $keys)
    {
        $s          = sqrt($v[0] * $v[0] + $v[1] * $v[1]);
        $k          = $s > 800 ? 800 / $s : 1;
        $this->vx   = $v[0] * $k;
        $this->vy   = $v[1] * $k;
        $this->dir  = $this->vx < 0 ? -1 : 1;
        $this->mode = 'fly';
        $this->w    = 0.6 * $this->dir;
        $q          = 0;
        $c          = count($keys);
        while ($this->mode !== 'done' && $this->n < 4000) {
            while ($q < $c && $keys[$q][0] <= $this->n) {
                $this->press((bool) $keys[$q++][1]);
            }
            $this->t += self::DT;
            $this->n++;
            if ($this->mode === 'rag') {
                $this->rag();
                continue;
            }
            if ($this->mode === 'fly') {
                $this->fly();
            } elseif ($this->mode === 'swing') {
                $this->swing();
            } elseif ($this->mode === 'run') {
                $this->run();
            }
            $this->touch_if_free();
            if ($this->t > 30 && $this->mode !== 'done') {
                $this->mode = 'done';
            }
        }
        return $this;
    }

    private function touch_if_free()
    {
        if ($this->mode === 'fly' || $this->mode === 'swing' || $this->mode === 'run') {
            $this->touch();
        }
    }

    /** array(points, stars, landed) — rate() in physics.js. */
    public function rate($wish, $level)
    {
        $sum   = 0;
        $kinds = array();
        $seen  = array();
        $did   = 0;
        $reels = 0;
        foreach ($this->log as list($what, $limp)) {
            if ($limp) {
                continue;
            }
            $did   += $what === $wish['what'] || ($wish['what'] === 'foot' && $what === 'roll') ? 1 : 0;
            $reels += $what === 'reel' ? 1 : 0;
            if (!isset(self::PTS[$what])) {
                continue;
            }
            $seen[$what] = ($seen[$what] ?? 0) + 1;
            if ($seen[$what] > (self::MOST[$what] ?? 6)) {
                continue;
            }
            if ($what !== 'reel') {
                $kinds[$what] = 1;
            }
            $sum += (int) floor(self::PTS[$what] * (1 + min($kinds ? count($kinds) - 1 : 0, 8) * 0.25) + 0.5);
        }
        $sum   = $this->ok ? $sum + 300 : (int) floor($sum * 0.25 + 0.5);
        $stars = $this->ok ? 1 + ($did >= ($wish['n'] ?? 1) ? 1 : 0) + ($reels >= 3 ? 1 : 0) : 0;
        return array((int) floor(($sum * (4 + $level) * ($this->ok ? 3 + $stars : 4)) / 20 + 0.5) + ($this->ok ? $this->near : 0), $stars, $this->ok);
    }
}

function kmpr_bd_pool()
{
    static $d = null;
    if ($d === null) {
        $d = (array) json_decode((string) file_get_contents(__DIR__ . '/data/badal.json'), true);
    }
    return $d;
}

/** The input of a take as it came from a phone → array(v, keys), or null when it cannot be one. */
function kmpr_bd_input($v, $keys)
{
    if (!is_array($v) || !is_array($keys) || count($v) !== 2 || count($keys) > 80 || !isset($v[0], $v[1]) || !is_numeric($v[0]) || !is_numeric($v[1]) || abs($v[0]) > 900 || abs($v[1]) > 900) {
        return null;
    }
    $out  = array();
    $last = 0;
    foreach (array_values($keys) as $k) {
        if (!is_array($k) || count($k) !== 2 || !isset($k[0], $k[1]) || !is_numeric($k[0]) || (int) $k[0] < $last || (int) $k[0] > 4000) {
            return null;
        }
        $last  = (int) $k[0];
        $out[] = array($last, (bool) $k[1]);
    }
    // three digits, as the page rounds them before it plays
    return array(array(floor($v[0] * 1000 + 0.5) / 1000, floor($v[1] * 1000 + 0.5) / 1000), $out);
}

/** The chosen actor: only a word here, the page knows the faces. */
function kmpr_bd_who($who)
{
    return is_string($who) && preg_match('/^[a-z]{2,12}$/D', $who) ? $who : 'stunt';
}

/** array(points, stars, landed) of an input on a scene of the pool. */
function kmpr_bd_play($scene, $in)
{
    static $memo = array(); // a room move may run again when two arrive together
    $key = $scene . wp_json_encode($in);
    if (!isset($memo[$key])) {
        $sc         = kmpr_bd_pool()[$scene];
        $memo[$key] = (new Kmpr_Bd_Take($sc))->play($in[0], $in[1])->rate($sc['wish'], $sc['lv']);
    }
    return $memo[$key];
}

/* =========================================================================
 * Scene of the day
 * ====================================================================== */
/** Days since 1970 in Tehran, the same clock as «استایل روز». */
function kmpr_bd_day()
{
    return kmpr_st_day();
}

/** Neighbouring days get another director (pool.js: sceneOf() counts the same way). */
function kmpr_bd_scene($day)
{
    $n = count(kmpr_bd_pool());
    $k = 37;
    while ($n % $k === 0) {
        $k += 2;
    }
    return ($day * $k) % $n;
}

function kmpr_bd_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_game_stunts';
}

add_action('init', function () {
    if (get_option('kmpr_bd_db') === KMPR_BD_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $t = kmpr_bd_table();
    dbDelta("CREATE TABLE {$t} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  day int(10) unsigned NOT NULL,
  player_id char(36) NOT NULL,
  nick varchar(24) NOT NULL DEFAULT '',
  avatar varchar(24) NOT NULL DEFAULT '',
  tries tinyint(3) unsigned NOT NULL DEFAULT 0,
  best int(10) unsigned NOT NULL DEFAULT 0,
  stars tinyint(3) unsigned NOT NULL DEFAULT 0,
  at int(10) unsigned NOT NULL DEFAULT 0,
  take varchar(1800) NOT NULL DEFAULT '',
  PRIMARY KEY  (id),
  UNIQUE KEY one (day,player_id),
  KEY top (day,best)
) {$wpdb->get_charset_collate()};");
    update_option('kmpr_bd_db', KMPR_BD_DB, true);
}, 7);

add_action('kmpr_games_cleanup', function () {
    global $wpdb;
    $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_bd_table() . ' WHERE day < %d', kmpr_bd_day() - 2)); // phpcs:ignore
}, 21);

function kmpr_bd_row_out($r, $pid, $with_take)
{
    $out = array('nick' => $r['nick'], 'avatar' => kmpr_game_avatar_clean($r['avatar']), 'player' => substr(hash('sha256', $r['player_id']), 0, 10), 'pts' => (int) $r['best'], 'stars' => (int) $r['stars'], 'me' => $r['player_id'] === $pid);
    return $with_take ? $out + array('take' => json_decode($r['take'], true)) : $out;
}

/** What the page of the day needs. Takes of today travel only to somebody who has none left. */
function kmpr_bd_reply($day, $pid, $extra = array())
{
    global $wpdb;
    $t     = kmpr_bd_table();
    $me    = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE day = %d AND player_id = %s", $day, $pid), ARRAY_A); // phpcs:ignore
    $tries = (int) ($me['tries'] ?? 0);
    $rows  = (array) $wpdb->get_results($wpdb->prepare("SELECT * FROM {$t} WHERE day = %d AND best > 0 ORDER BY best DESC, at ASC, id ASC LIMIT 10", $day), ARRAY_A); // phpcs:ignore
    $was   = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE day = %d AND stars > 0 ORDER BY best DESC, at ASC, id ASC LIMIT 1", $day - 1), ARRAY_A); // phpcs:ignore
    $rank  = 0;
    if ($me && (int) $me['best'] > 0) {
        $rank = 1 + (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE day = %d AND (best > %d OR (best = %d AND (at < %d OR (at = %d AND id < %d))))", $day, $me['best'], $me['best'], $me['at'], $me['at'], $me['id'])); // phpcs:ignore
    }
    return $extra + array(
        'ok'    => true,
        'day'   => $day,
        'scene' => kmpr_bd_scene($day),
        'tries' => $tries,
        'takes' => KMPR_BD_TAKES,
        'best'  => (int) ($me['best'] ?? 0),
        'stars' => (int) ($me['stars'] ?? 0),
        'rank'  => $rank,
        'of'    => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE day = %d AND best > 0", $day)), // phpcs:ignore
        'top'   => array_map(fn($r) => kmpr_bd_row_out($r, $pid, $tries >= KMPR_BD_TAKES), $rows),
        'was'   => $was ? array('scene' => kmpr_bd_scene($day - 1)) + kmpr_bd_row_out($was, $pid, true) : null,
    );
}

add_action('rest_api_init', function () {
    $route = function ($path, $rate, callable $fn) {
        register_rest_route('kmpr/v1', '/games/badal/' . $path, array(
            'methods'             => 'POST',
            'permission_callback' => '__return_true',
            'callback'            => function (WP_REST_Request $req) use ($path, $rate, $fn) {
                // Many phones share one address here: the limit per address is wide, the real one is five takes per player.
                if (!kmpr_room_rate('bd' . $path, $rate, 10 * MINUTE_IN_SECONDS)) {
                    return kmpr_game_error('کمی آهسته‌تر! چند دقیقه دیگر دوباره امتحان کن.', 429, 'rate');
                }
                $pid = strtolower((string) $req->get_param('player_id'));
                if (!kmpr_game_valid_player($pid)) {
                    return kmpr_game_error('شناسه بازیکن معتبر نیست.', 400, 'bad_player');
                }
                $res = rest_ensure_response($fn($req, $pid, kmpr_bd_day()));
                $res->header('Cache-Control', 'no-store');
                return $res;
            },
        ));
    };

    $route('day', 400, fn($req, $pid, $day) => kmpr_bd_reply($day, $pid));

    $route('take', 200, function ($req, $pid, $day) {
        global $wpdb;
        if ((int) $req->get_param('day') !== $day) {
            return kmpr_game_error('روز عوض شد و صحنهٔ تازه آمد.', 409, 'day');
        }
        $in = kmpr_bd_input($req->get_param('v'), $req->get_param('keys'));
        $k  = (int) $req->get_param('k'); // takes gone before this one, as the phone counts them (one that was given up counts too)
        if (!$in || $k < 0) {
            return kmpr_game_error('این برداشت خوانده نشد.', 400, 'take');
        }
        $me = kmpr_room_player_input($req);
        if (is_wp_error($me)) {
            return kmpr_game_error($me->get_error_message(), 400, 'bad_player');
        }
        $nick = kmpr_game_clean_nick($me['nick']);
        $nick = $nick === '' || kmpr_st_rude($nick) ? 'مهمان' : mb_substr($nick, 0, 24);
        $t    = kmpr_bd_table();
        $wpdb->query($wpdb->prepare("INSERT IGNORE INTO {$t} (day, player_id) VALUES (%d, %s)", $day, $pid)); // phpcs:ignore
        // One statement decides whether a take is left; the same one sent twice changes no row.
        if ($k >= KMPR_BD_TAKES || !$wpdb->query($wpdb->prepare("UPDATE {$t} SET tries = %d, nick = %s, avatar = %s WHERE day = %d AND player_id = %s AND tries <= %d", $k + 1, $nick, $me['avatar'], $day, $pid, $k))) { // phpcs:ignore
            return kmpr_bd_reply($day, $pid, array('counted' => false));
        }
        list($pts, $stars) = kmpr_bd_play(kmpr_bd_scene($day), $in);
        $wpdb->query($wpdb->prepare("UPDATE {$t} SET best = %d, stars = %d, at = %d, take = %s WHERE day = %d AND player_id = %s AND best < %d", $pts, $stars, time(), wp_json_encode(array('v' => $in[0], 'keys' => $in[1], 'who' => kmpr_bd_who($req->get_param('who')))), $day, $pid, $pts)); // phpcs:ignore
        return kmpr_bd_reply($day, $pid, array('counted' => true, 'pts' => $pts));
    });
});

/* =========================================================================
 * Duel
 * ====================================================================== */
add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['cut-scene'] = array('init' => 'kmpr_room_bd_init', 'move' => 'kmpr_room_bd_move', 'view' => 'kmpr_room_bd_view', 'concurrent' => true);
    return $handlers;
});

/** Three scenes, each harder than the one before, by three directors, none from the match before. */
function kmpr_bd_draw($old = array())
{
    $out   = array();
    $films = array();
    foreach (array(array(1, 2), array(2, 3), array(3)) as $lv) {
        $can = array_keys(array_filter(kmpr_bd_pool(), fn($p, $i) => in_array($p['lv'], $lv, true) && !in_array($p['f'], $films, true) && !in_array($i, $old, true), ARRAY_FILTER_USE_BOTH));
        $i   = $can[wp_rand(0, count($can) - 1)];
        $out[]   = $i;
        $films[] = kmpr_bd_pool()[$i]['f'];
    }
    return $out;
}

function kmpr_room_bd_init($opts, $prev = null)
{
    return kmpr_bd_open(array(
        'm'      => (int) ($prev['m'] ?? 0) + 1,
        'sc'     => kmpr_bd_draw((array) ($prev['sc'] ?? array())),
        'round'  => -1,
        'hist'   => array(),
        'wins'   => array(0, 0),
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
    ), kmpr_st_now());
}

function kmpr_bd_open($s, $now)
{
    $s['round']++;
    $s['phase'] = 'shoot';
    $s['at']    = $now + KMPR_BD_INTRO;
    $s['until'] = $s['at'] + KMPR_BD_SHOOT;
    $s['n']     = array(0, 0);
    $s['best']  = array(null, null);
    $s['ready'] = array(0, 0);
    return $s;
}

/** Both are done (or time is up): compare, reveal, maybe finish. */
function kmpr_bd_close($s, $now)
{
    $p   = array_map(fn($b) => $b ? $b['p'] : 0, $s['best']);
    $cmp = $p[0] <=> $p[1];
    if ($cmp !== 0) {
        $s['wins'][$cmp > 0 ? 0 : 1]++;
    }
    $s['hist'][] = array('c' => $s['sc'][$s['round']], 'b' => $s['best'], 'w' => $cmp === 0 ? null : ($cmp > 0 ? 0 : 1));
    $s['phase']  = 'show';
    $s['until']  = $now + KMPR_BD_SHOW;
    $s['ready']  = array(0, 0);
    $s['best']   = array(null, null);
    if (max($s['wins']) >= 2 || $s['round'] >= 2) {
        $sum = fn($x) => array_sum(array_map(fn($h) => $h['b'][$x]['p'] ?? 0, $s['hist']));
        $end = $s['wins'][0] <=> $s['wins'][1] ?: $sum(0) <=> $sum(1);
        $s['winner'] = $end === 0 ? 'draw' : ($end > 0 ? 0 : 1);
        $s['over']   = true;
        $k           = $end === 0 ? 2 : $s['winner'];
        $s['series'][$k] = (int) ($s['series'][$k] ?? 0) + 1;
    }
    return $s;
}

/** Apply a deadline that has passed. Returns array(state, changed). */
function kmpr_bd_tick($s, $now)
{
    if (!$s['over'] && $s['phase'] === 'shoot' && (array_sum($s['ready']) === 2 || $now > $s['until'] + KMPR_BD_GRACE)) {
        return array(kmpr_bd_close($s, $now), true);
    }
    if (!$s['over'] && $s['phase'] === 'show' && (array_sum($s['ready']) === 2 || $now >= $s['until'])) {
        return array(kmpr_bd_open($s, $now), true);
    }
    return array($s, false);
}

function kmpr_room_bd_move($s, $seat, $move, $r = array())
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    $now = kmpr_st_now();
    list($s, $changed) = kmpr_bd_tick($s, $now);
    $a  = (string) ($move['a'] ?? '');
    $ok = false;
    if (empty($s['over']) && (int) ($move['r'] ?? -1) === $s['round'] && !$s['ready'][$seat]) {
        // `k` = number of the take: the same one sent twice by a bad connection counts once
        if ($a === 'take' && $s['phase'] === 'shoot' && (int) ($move['k'] ?? -1) === $s['n'][$seat]) {
            $in = kmpr_bd_input($move['v'] ?? null, $move['keys'] ?? null);
            if (!$in) {
                return new WP_Error('take', 'این برداشت خوانده نشد.');
            }
            list($pts, $stars) = kmpr_bd_play($s['sc'][$s['round']], $in);
            if (!$s['best'][$seat] || $s['best'][$seat]['p'] < $pts) {
                $s['best'][$seat] = array('v' => $in[0], 'keys' => $in[1], 'who' => kmpr_bd_who($move['who'] ?? ''), 'p' => $pts, 's' => $stars);
            }
            $s['n'][$seat]++;
            $s['ready'][$seat] = $s['n'][$seat] >= KMPR_BD_TRIES ? 1 : 0;
            $ok                = true;
        } elseif (($a === 'done' && $s['phase'] === 'shoot') || ($a === 'next' && $s['phase'] === 'show')) {
            $s['ready'][$seat] = 1;
            $ok                = true;
        }
        if ($ok) {
            list($s) = kmpr_bd_tick($s, $now);
        }
    }
    return $ok || $changed ? $s : new WP_Error('stale', '');
}

/** What one seat may know: of the other one only how many takes are gone and whether one of them landed. */
function kmpr_room_bd_view($s, $seat)
{
    return array(
        'm'       => $s['m'],
        'now'     => kmpr_st_now(),
        'phase'   => $s['phase'],
        'round'   => $s['round'],
        'scene'   => $s['sc'][$s['round']],
        'at'      => $s['at'],
        'until'   => $s['until'],
        'ready'   => $s['ready'],
        'n'       => $s['n'],
        'landed'  => array_map(fn($b) => $b && $b['s'] ? 1 : 0, $s['best']),
        'mine'    => $s['best'][$seat]['p'] ?? 0,
        'hist'    => $s['hist'],
        'wins'    => $s['wins'],
        'winner'  => $s['winner'],
        'over'    => $s['over'],
        'forfeit' => $s['forfeit'] ?? null,
        'series'  => $s['series'],
    );
}
