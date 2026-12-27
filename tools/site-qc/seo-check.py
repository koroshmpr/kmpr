#!/usr/bin/env python3
"""What search engines and shared links see, on every kind of page. Only GET requests.

  python3 -I tools/site-qc/seo-check.py [base] [--save a.json] [--compare a.json] [--all] [--show]

base: default http://localhost:10039 (the lab). For the live site: https://kmpr.ir (add --ip 1.2.3.4 where DNS fails).
Pages: every special page, all games, and 6 of each sub-sitemap (--all: everything in the sitemaps).
--save writes the values, --compare lists what differs from a saved run (e.g. Yoast against Rank Math).
"""
import html, json, re, socket, sys, urllib.parse, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

arg = sys.argv[1:]
def opt(name):
    return arg[arg.index(name) + 1] if name in arg else None
vals = {opt(n) for n in ('--save', '--compare', '--ip')}
BASE = next((a for a in arg if not a.startswith('--') and a not in vals), 'http://localhost:10039').rstrip('/')
if opt('--ip'):
    real = socket.getaddrinfo
    host = urllib.parse.urlsplit(BASE).hostname
    socket.getaddrinfo = lambda h, *a, **k: real(opt('--ip') if h == host else h, *a, **k)

def get(url):
    parts = urllib.parse.urlsplit(url)
    url = urllib.parse.urlunsplit(parts._replace(path=urllib.parse.quote(parts.path, safe='/%'), query=urllib.parse.quote(parts.query, safe='=&%')))
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 seo-check'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read(), r.geturl(), r.headers.get('Content-Type', '')
    except urllib.error.HTTPError as e:
        return e.code, e.read(), url, e.headers.get('Content-Type', '')

def attrs(tag):
    return {k.lower(): html.unescape(a or b) for k, a, b in re.findall(r'([\w:-]+)\s*=\s*(?:"([^"]*)"|\'([^\']*)\')', tag)}

def read(url):
    status, body, final, _ = get(url)
    t = body.decode('utf-8', 'replace')
    head = re.sub(r'<svg.*?</svg>', '', t, flags=re.S)
    r = {'status': status, 'moved': final.rstrip('/') != url.rstrip('/') and urllib.parse.unquote(final).rstrip('/') != urllib.parse.unquote(url).rstrip('/') and final}
    r['title'] = [html.unescape(x).strip() for x in re.findall(r'<title[^>]*>(.*?)</title>', head, re.S)]
    metas = [attrs(m) for m in re.findall(r'<meta\b[^>]*>', head)]
    for key in ('description', 'robots', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'):
        r[key] = [m.get('content', '') for m in metas if m.get('name') == key]
    for key in ('og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt', 'og:site_name', 'article:published_time', 'article:author'):
        r[key] = [m.get('content', '') for m in metas if m.get('property') == key]
    r['canonical'] = [a.get('href', '') for a in map(attrs, re.findall(r'<link\b[^>]*>', head)) if a.get('rel') == 'canonical']
    r['generator'] = 'yoast' if 'yoast' in t.lower() else ''
    nodes, broken = [], 0
    for s in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', t, re.S):
        try:
            d = json.loads(s)
            nodes.append(d.get('@graph', [d]))
        except ValueError:
            broken += 1
    r['graphs'] = sum(1 for n in nodes if any(x.get('@type') == 'WebSite' for x in n))
    flat = [x for n in nodes for x in n]
    r['types'] = sorted('+'.join(x['@type']) if isinstance(x.get('@type'), list) else str(x.get('@type')) for x in flat)
    r['ld_broken'] = broken
    ids = [x.get('@id') for x in flat if x.get('@id')]
    r['same_id'] = sorted({i for i in ids if ids.count(i) > 1})
    for n in flat:
        for k in ('datePublished', 'dateModified', 'dateCreated'):
            if k in n and not re.match(r'\d{4}-\d\d-\d\dT', str(n[k])):
                r['ld_broken'] += 1  # not a date
        if n.get('@type') == 'BreadcrumbList':
            r.setdefault('crumbs', []).append(' › '.join(str(i.get('name') or (i.get('item') or {}).get('name')) for i in n['itemListElement']))
    return r

def locs(url):
    s, b, _, _ = get(url)
    return s, [html.unescape(x) for x in re.findall(r'<loc>\s*(.*?)\s*</loc>', re.sub(r'<image:image>.*?</image:image>', '', b.decode('utf-8', 'replace'), flags=re.S))]

problems = []
def bad(url, text):
    problems.append((urllib.parse.unquote(url.replace(BASE, '')) or '/', text))

# ---------- sitemaps ----------
code, subs = locs(BASE + '/sitemap_index.xml')
if code != 200 or not subs:
    bad('/sitemap_index.xml', f'answers {code} with {len(subs)} maps')
sitemap = {}
for s in subs:
    if not s.startswith(BASE):
        bad(s, 'sitemap address is not ' + BASE)
    c, u = locs(s)
    if c != 200:
        bad(s, f'answers {c}')
    sitemap[s.rsplit('/', 1)[-1]] = u
    for x in u:
        if not x.startswith(BASE):
            bad(x, 'address in the sitemap is not ' + BASE)
            break

# ---------- pages ----------
SPECIAL = ['/', '/blog/', '/blog/page/2/', '/games/', '/services/', '/portfolios/', '/shop/', '/tools/', '/tailwind-components/', '/ai-prompts/',
           '/games/ranks/', '/games/ranks/neon-snake/', '/games/ranks/hokm/', '/games/me/', '/games/me/ranks/', '/games/me/medals/', '/games/me/settings/',
           '/games/bibo/', '/games/support/', '/account/', '/?s=طراحی', '/no-such-page-here/']
NOINDEX = ('/games/me/', '/games/bibo/', '/games/support/', '/account/', '/?s=', '/no-such')
urls = [BASE + p for p in SPECIAL]
for name, u in sitemap.items():
    urls += u if '--all' in arg or name.startswith('game-') else u[:6]
urls = list(dict.fromkeys(urls))
with ThreadPoolExecutor(6) as ex:
    pages = dict(zip(urls, ex.map(read, urls)))

images = {}
seen = {'title': {}, 'description': {}}
for u, r in pages.items():
    path = u.replace(BASE, '') or '/'
    gone = '/no-such' in path
    hide = path.startswith(NOINDEX) or (r['robots'] and 'noindex' in r['robots'][0])
    if r['status'] != (404 if gone else 200):
        bad(u, f"answers {r['status']}")
        continue
    if r['moved']:
        bad(u, 'sent on to ' + r['moved'])
        continue
    for k in ('title', 'robots'):
        if len(r[k]) != 1:
            bad(u, f'{len(r[k])} × {k}')
    if path.startswith(NOINDEX) and 'noindex' not in ''.join(r['robots']):
        bad(u, 'should be noindex')
    if u in sum(sitemap.values(), []) and 'noindex' in ''.join(r['robots']):
        bad(u, 'in the sitemap but noindex')
    if len(r['title'][0] if r['title'] else '') > 65 and path.startswith(('/games', '/shop/')):
        bad(u, f"title has {len(r['title'][0])} letters: {r['title'][0]}")
    if gone:
        continue
    for k in ('description', 'og:title', 'og:image', 'og:type', 'twitter:card', 'og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt', 'og:site_name'):
        if len(r[k]) != 1 or not r[k][0]:
            bad(u, f'{len(r[k])} × {k}')
    if '?s=' not in path:
        if len(r['og:url']) != 1 or r['og:url'][0].rstrip('/') != u.rstrip('/') and urllib.parse.unquote(r['og:url'][0]).rstrip('/') != urllib.parse.unquote(u).rstrip('/'):
            bad(u, f"og:url {r['og:url']}")
    if not hide and (len(r['canonical']) != 1 or urllib.parse.unquote(r['canonical'][0]) != urllib.parse.unquote(u)):
        bad(u, f"canonical {r['canonical']}")
    if len(r['canonical']) > 1:
        bad(u, 'more than one canonical')
    if r['description'] and not 50 <= len(r['description'][0]) <= 170:
        bad(u, f"description has {len(r['description'][0])} letters")
    if r['ld_broken'] or r['same_id'] and path != '/resume/':  # the résumé adds its facts to the same Person on purpose
        bad(u, f"schema: broken {r['ld_broken']}, same @id {r['same_id']}")
    if r['graphs'] != (0 if path.startswith(NOINDEX[:4]) else 1):
        bad(u, f"{r['graphs']} page graphs")
    if r['types'].count('BreadcrumbList') > 1 or sum('WebPage' in t or 'CollectionPage' in t for t in r['types']) > 1:
        bad(u, f"schema twice: {r['types']}")
    for i in r['og:image'] + r['twitter:image']:
        images.setdefault(i, []).append(u)
    if r['og:image'] and 'og-default' in r['og:image'][0] and path not in ('/', '/faq/', '/privacy-policy/') and '?s=' not in path:
        bad(u, 'shares the default image')
    if r['twitter:image'] and r['og:image'] and r['twitter:image'] != r['og:image']:
        bad(u, 'twitter:image differs')
    if not hide:
        for k in seen:
            if r[k]:
                seen[k].setdefault(r[k][0], []).append(path)
for k, d in seen.items():
    for text, p in d.items():
        if len(p) > 1:
            bad(p[0], f'{k} used {len(p)} times ({", ".join(map(urllib.parse.unquote, p[1:4]))}): {text[:60]}')
def image(i):
    s, b, _, t = get(i)
    return i, s, t, len(b)
with ThreadPoolExecutor(6) as ex:
    for i, s, t, n in ex.map(image, images):
        if s != 200 or not t.startswith('image/'):
            bad(images[i][0], f'image answers {s} {t}: {i}')

for p in ('/robots.txt', '/llms.txt', '/llms-full.txt'):
    s, b, _, _ = get(BASE + p)
    if s != 200:
        bad(p, f'answers {s}')
    if p == '/robots.txt' and (b.decode().lower().count('sitemap: ') != 1 or BASE + '/sitemap_index.xml' not in b.decode()):
        bad(p, 'sitemap line: ' + str(re.findall(r'(?im)^sitemap:.*$', b.decode())))

state = {'pages': {u.replace(BASE, ''): r for u, r in pages.items()}, 'sitemap': {k: sorted(x.replace(BASE, '') for x in v) for k, v in sitemap.items()}}
if '--show' in arg:
    for u, r in state['pages'].items():
        print(urllib.parse.unquote(u) or '/', '\n   ', r['title'], '\n   ', r['description'], '\n   ', [i.replace(BASE, '').replace('/wp-content', '') for i in r['og:image']], r['robots'], r.get('crumbs'))
if opt('--save'):
    json.dump(state, open(opt('--save'), 'w'), ensure_ascii=False, indent=1)
if opt('--compare'):
    old = json.load(open(opt('--compare')))
    all_old, all_new = (set(sum(x['sitemap'].values(), [])) for x in (old, state))
    print(f'sitemap: {len(old["sitemap"])} → {len(state["sitemap"])} maps, {len(all_old)} → {len(all_new)} addresses')
    for x in sorted(all_old - all_new)[:20]: print('  gone', urllib.parse.unquote(x))
    for x in sorted(all_new - all_old)[:20]: print('  new ', urllib.parse.unquote(x))
    diff = {}
    for u, r in state['pages'].items():
        o = old['pages'].get(u)
        for k in r if o else ():
            a, b = o.get(k), r[k]
            if k == 'robots':
                a, b = (['noindex' in ''.join(x), 'nofollow' in ''.join(x)] for x in (a, b))
            if a != b and k not in ('generator',):
                diff.setdefault(k, []).append((u, a, b))
    for k, d in diff.items():
        print(f'{k}: {len(d)} pages differ')
        for u, a, b in d[:6]:
            print('   ', urllib.parse.unquote(u), '\n       ', str(a)[:260], '\n       ', str(b)[:260])
print(f'\n{len(pages)} pages, {len(sitemap)} sitemaps with {sum(map(len, sitemap.values()))} addresses, {len(images)} share images; {len(problems)} problems')
grouped = {}
for u, t in problems:
    grouped.setdefault(t, []).append(u)
for t, u in list(grouped.items())[:70]:
    print(' ✗', t, '←', ', '.join(u[:4]), f'(+{len(u) - 4})' if len(u) > 4 else '')
sys.exit(1 if problems else 0)
