#!/usr/bin/env node
/**
 * Product roadmap reporter.
 *
 * Runs inside a product repo's GitHub Action (see .github/workflows/product-roadmap.yml): collects the commits of the
 * push, optionally turns them into Persian release items with Claude, and reports them HMAC-signed to the kmpr.ir
 * roadmap hook (themes/kmpr/inc/shop-roadmap.php), where they land in the product's inbox.
 *
 * Env: PRODUCT_KEY, ENDPOINT, KMPR_ROADMAP_SECRET, BEFORE, AFTER, REF, REPO, SERVER_URL, RUN_ID, RUN_ATTEMPT,
 *      ANTHROPIC_API_KEY (optional → no AI items), USE_AI ('false' disables AI), DRY_RUN ('1' → print the payload only).
 * Local dry run inside a repo:  DRY_RUN=1 PRODUCT_KEY=gilllda AFTER=HEAD BEFORE=HEAD~5 node report.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';

const env = process.env;
const MAX_COMMITS = 100;
const RELEVANT = new Set(['feat', 'fix', 'perf', 'security', 'ver', 'other']);
const KNOWN = new Set(['feat', 'fix', 'perf', 'security', 'refactor', 'docs', 'chore', 'style', 'test', 'ci', 'build', 'revert']);
const CC = /^(\w+)(?:\(([^)]*)\))?(!)?:\s*(.+)$/;
const VER = /^ver(?:sion)?\s+v?(\d+\.\d+(?:\.\d+)?)\b[\s:,-]*(.*)$/i;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trim();

function commitRange() {
  const after = env.AFTER || 'HEAD';
  const before = env.BEFORE || '';
  if ((env.REF || '').startsWith('refs/tags/')) {
    try {
      return [`${git('describe', '--tags', '--abbrev=0', `${after}^`)}..${after}`];
    } catch {
      return ['-n', '30', after];
    }
  }
  if (before && !/^0+$/.test(before)) {
    try {
      git('cat-file', '-e', `${before}^{commit}`);
      return [`${before}..${after}`];
    } catch {
      /* force-push or shallow history: fall back to the latest commits */
    }
  }
  return ['-n', '30', after];
}

function readCommits() {
  const raw = git('log', '--no-merges', `--max-count=${MAX_COMMITS}`, '--format=%H%x1f%s%x1f%b%x1f%cI%x1e', ...commitRange());
  const base = `${env.SERVER_URL || 'https://github.com'}/${env.REPO || ''}`;
  return raw.split('\x1e').map((r) => r.trim()).filter(Boolean).map((r) => {
    const [sha, subject = '', body = '', date = ''] = r.split('\x1f');
    let type = 'other';
    let scope = '';
    let text = subject.trim();
    let breaking = /BREAKING CHANGE/.test(body);
    let version = '';
    const ver = text.match(VER);
    const cc = text.match(CC);
    if (ver) {
      type = 'ver';
      version = ver[1];
      text = ver[2] || text;
    } else if (cc && KNOWN.has(cc[1].toLowerCase())) {
      type = cc[1].toLowerCase();
      scope = cc[2] || '';
      breaking = breaking || Boolean(cc[3]);
      text = cc[4];
    }
    let files = [];
    try {
      files = git('show', '--name-only', '--format=', sha).split('\n').filter(Boolean).slice(0, 15);
    } catch {
      /* ignore */
    }
    return { sha, type, scope, subject: text.slice(0, 300), body: body.trim().slice(0, 800), breaking, url: `${base}/commit/${sha}`, date, version, files };
  });
}

/** Highest version among the tag name and «ver x.y.z» commits ('' when none). */
function pickVersion(commits) {
  const found = commits.map((c) => c.version).filter(Boolean);
  if ((env.REF || '').startsWith('refs/tags/')) {
    found.push(env.REF.replace('refs/tags/', '').replace(/^v/i, ''));
  }
  const cmp = (a, b) => {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  };
  return found.filter((v) => /^\d+(\.\d+)*$/.test(v)).sort(cmp).pop() || '';
}

const SYSTEM = `You write the public changelog of a product that a freelance web developer sells to business owners (ready-made websites, web apps and WordPress plugins). You receive the commits of one push to the product's repository.

Group commits that belong to the same change into one item. For every item:
- title: in Persian, what the business owner or their customers get from the change, in plain words, at most 70 characters. No hype, and no numbers, results or claims that the commits do not state.
- desc: in Persian, one short sentence with the concrete detail.
- kind: "feature" (a new capability a customer would notice), "improvement" (an existing capability got faster, easier or better), "fix" (a bug was fixed), "security", or "internal" (refactors, docs, build, deploy, tooling, code style, anything a customer would not notice).
- importance: 3 = a headline capability worth announcing, or a security fix; 2 = a solid user-visible change; 1 = minor.
- addon_candidate: true only for a sizeable standalone capability that could be sold separately as a paid add-on.
- plan_hint: "" unless it is obvious which plan it belongs to ("starter", "pro" or "custom").
- shas: the full SHAs of the commits the item covers.

Never invent capabilities the commits do not show. If every commit is internal, return them as internal items.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'desc', 'kind', 'importance', 'addon_candidate', 'plan_hint', 'shas'],
        properties: {
          title: { type: 'string' },
          desc: { type: 'string' },
          kind: { type: 'string', enum: ['feature', 'improvement', 'fix', 'security', 'internal'] },
          importance: { type: 'integer' },
          addon_candidate: { type: 'boolean' },
          plan_hint: { type: 'string' },
          shas: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

/** Persian release items from Claude, or [] (no key, AI off, refusal, or any error → the server builds items from commits). */
async function aiItems(commits) {
  if (!env.ANTHROPIC_API_KEY || env.USE_AI === 'false' || !commits.length) {
    return [];
  }
  try {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic();
    const input = commits.map(({ sha, type, scope, subject, body, breaking, files }) => ({ sha, type, scope, subject, body, breaking, files }));
    const res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify({ product: env.PRODUCT_KEY, repo: env.REPO, commits: input }) }],
    });
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      console.warn(`AI summary skipped (stop_reason: ${res.stop_reason})`);
      return [];
    }
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    const items = JSON.parse(text).items || [];
    const known = new Set(commits.map((c) => c.sha));
    return items.map((it) => ({
      ...it,
      importance: Math.min(3, Math.max(1, Number(it.importance) || 1)),
      shas: (it.shas || []).filter((s) => known.has(s)),
    }));
  } catch (err) {
    console.warn(`AI summary failed, reporting commits only: ${err?.message || err}`);
    return [];
  }
}

async function post(payload) {
  const body = JSON.stringify(payload);
  const secret = env.KMPR_ROADMAP_SECRET || '';
  if (!secret) {
    throw new Error('KMPR_ROADMAP_SECRET is not set (add it to the repo secrets).');
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
    try {
      const res = await fetch(env.ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-kmpr-timestamp': ts, 'x-kmpr-signature': `sha256=${sig}`, 'user-agent': 'kmpr-product-roadmap/1' },
        body,
        signal: AbortSignal.timeout(30000),
      });
      const text = await res.text();
      if (res.ok || res.status === 409) { // 409 = this delivery was already processed (re-run)
        console.log(`Reported: HTTP ${res.status} ${text.slice(0, 300)}`);
        return;
      }
      if (res.status < 500 && res.status !== 429) {
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`); // auth/validation errors are not retried
      }
      console.warn(`Attempt ${attempt}: HTTP ${res.status}`);
    } catch (err) {
      if (/^HTTP 4/.test(err.message)) throw err;
      console.warn(`Attempt ${attempt}: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, attempt * 5000));
  }
  throw new Error('Roadmap hook unreachable after 3 attempts.');
}

async function main() {
  if (!env.KMPR_ROADMAP_SECRET && env.DRY_RUN !== '1') {
    console.log('::notice::KMPR_ROADMAP_SECRET is not set in this repo yet — skipping (copy it from wp-admin → فروشگاه → نقشه راه و اتصال).');
    return;
  }
  const commits = readCommits();
  const version = pickVersion(commits);
  const relevant = commits.filter((c) => RELEVANT.has(c.type));
  if (!relevant.length && !version) {
    console.log(`Nothing to report (${commits.length} commits, none user-facing).`);
    return;
  }
  const items = await aiItems(relevant);
  const payload = {
    product_key: env.PRODUCT_KEY,
    repo: env.REPO || '',
    ref: env.REF || '',
    before: env.BEFORE || '',
    after: env.AFTER || '',
    compare_url: env.BEFORE && !/^0+$/.test(env.BEFORE) ? `${env.SERVER_URL || 'https://github.com'}/${env.REPO}/compare/${env.BEFORE.slice(0, 12)}...${(env.AFTER || '').slice(0, 12)}` : '',
    version,
    delivery: `${env.REPO || 'local'}#${env.RUN_ID || Date.now()}-${env.RUN_ATTEMPT || 1}`,
    ai: items.length > 0,
    commits: commits.map(({ files, version: _v, ...c }) => c),
    items,
  };
  if (env.DRY_RUN === '1') {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }
  await post(payload);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
