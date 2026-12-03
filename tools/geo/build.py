#!/usr/bin/env python3
"""
Build the compact IP → place files used by themes/kmpr/inc/games-player-env.php.

Source: DB-IP «IP to City Lite» (CC BY 4.0, https://db-ip.com), monthly. Usage:
    curl -o city.csv.gz https://download.db-ip.com/free/dbip-city-lite-YYYY-MM.csv.gz
    python3 -I tools/geo/build.py city.csv.gz
Output (themes/kmpr/inc/data/geo/): ip4.bin (4-byte start + 2-byte label), ip6.bin (8-byte /64 prefix + 2-byte
label), labels.json ("CC|province (fa)|city"). Iran keeps province + city; other countries keep the country only.
"""
import csv, gzip, io, ipaddress, json, os, re, struct, sys, unicodedata

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'themes', 'kmpr', 'inc', 'data', 'geo')

PROV = {
    'tehran': 'تهران', 'fars': 'فارس', 'isfahan': 'اصفهان', 'razavi khorasan': 'خراسان رضوی', 'khuzestan': 'خوزستان',
    'east azerbaijan': 'آذربایجان شرقی', 'west azerbaijan': 'آذربایجان غربی', 'alborz': 'البرز', 'mazandaran': 'مازندران',
    'kerman': 'کرمان', 'gilan': 'گیلان', 'hormozgan': 'هرمزگان', 'bushehr': 'بوشهر', 'markazi': 'مرکزی', 'yazd': 'یزد',
    'sistan and baluchestan': 'سیستان و بلوچستان', 'kurdistan': 'کردستان', 'qom': 'قم', 'semnan': 'سمنان',
    'golestan': 'گلستان', 'kermanshah': 'کرمانشاه', 'zanjan': 'زنجان', 'hamadan': 'همدان', 'lorestan': 'لرستان',
    'ardabil': 'اردبیل', 'qazvin': 'قزوین', 'ilam': 'ایلام', 'chaharmahal and bakhtiari': 'چهارمحال و بختیاری',
    'north khorasan': 'خراسان شمالی', 'south khorasan': 'خراسان جنوبی', 'kohgiluyeh and boyer-ahmad': 'کهگیلویه و بویراحمد',
}

def plain(s):
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r'\s*\(.*?\)', '', s).replace(' Province', '').strip()
    return s

def main(src):
    labels, index = [''], {'': 0}
    v4, v6 = [], []
    with gzip.open(src, 'rt', encoding='utf-8', newline='') as fh:
        for row in csv.reader(fh):
            start, end, _, cc, prov, city = row[:6]
            if cc == 'IR':
                p = plain(prov)
                lab = 'IR|%s|%s' % (PROV.get(p.lower(), p), plain(city))
            elif cc in ('ZZ', ''):
                lab = ''
            else:
                lab = cc + '||'
            if lab not in index:
                index[lab] = len(labels)
                labels.append(lab)
            i = index[lab]
            a, b = ipaddress.ip_address(start), ipaddress.ip_address(end)
            (v4 if a.version == 4 else v6).append((int(a), int(b), i))
    def pack(rows, bits, keybytes):
        rows.sort()
        out, prev_end, prev_lab = [], -1, None
        shift = bits - keybytes * 8
        for a, b, i in rows:
            if a > prev_end + 1 and prev_lab != 0:
                out.append((prev_end + 1, 0)); prev_lab = 0          # gap = unknown
            if i != prev_lab:
                out.append((a, i)); prev_lab = i
            prev_end = max(prev_end, b)
        res, last_key = bytearray(), None
        for a, i in out:
            k = a >> shift
            if k == last_key:
                res[-2:] = struct.pack('>H', i)                        # several ranges in one /64: last wins
                continue
            res += k.to_bytes(keybytes, 'big') + struct.pack('>H', i); last_key = k
        return bytes(res)
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, 'ip4.bin'), 'wb').write(pack(v4, 32, 4))
    open(os.path.join(OUT, 'ip6.bin'), 'wb').write(pack(v6, 128, 8))
    json.dump(labels, open(os.path.join(OUT, 'labels.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('labels', len(labels), {f: os.path.getsize(os.path.join(OUT, f)) for f in ('ip4.bin', 'ip6.bin', 'labels.json')})

if __name__ == '__main__':
    main(sys.argv[1])
