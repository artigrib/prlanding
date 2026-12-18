// Polite page fetching for the tracker: robots.txt is obeyed, one request per host at a time with a pause between
// requests, an honest User-Agent, a timeout, no retries in a loop. Runs in GitHub Actions (shops are not reachable
// from the cloud sessions that develop the site).

export const USER_AGENT = 'printedrobotics-price-check/1.0 (+https://printedrobotics.cz/; weekly check of listed parts, no orders)';
export const UA_TOKEN = 'printedrobotics-price-check';

/**
 * robots.txt → a function path → allowed. Groups for our token win over "*"; inside a group the longest matching
 * Allow / Disallow rule wins, Allow on a tie (RFC 9309). "*" and "$" in rules are supported.
 */
export function robotsAllows(txt, token = UA_TOKEN) {
  const groups = [];
  let cur = null, lastWasAgent = false;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (key === 'allow' || key === 'disallow')) cur.rules.push({ allow: key === 'allow', path: val });
    }
  }
  const t = token.toLowerCase();
  const ours = groups.filter((g) => g.agents.some((a) => a !== '*' && t.includes(a)));
  const rules = (ours.length ? ours : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);
  const re = (p) => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$'));
  return (path) => {
    let best = null;
    for (const r of rules) {
      if (r.path === '') continue;                     // "Disallow:" with no path allows everything
      if (!re(r.path).test(path)) continue;
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
    }
    return !best || best.allow;
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A fetcher that keeps a robots.txt cache and a per-host pause.
 * @param {{ gapMs?: number, timeoutMs?: number, fetchImpl?: typeof fetch }} opts
 * @returns {(url: string) => Promise<{ ok: true, body: string, status: number } | { ok: false, error: string }>}
 */
export function politeFetcher({ gapMs = 8000, timeoutMs = 25000, fetchImpl = fetch } = {}) {
  const robots = new Map();      // origin → Promise<(path) => bool>
  const lastAt = new Map();      // host → time of the last request
  const get = async (url, accept) => {
    const host = new URL(url).host;
    const wait = (lastAt.get(host) || 0) + gapMs - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt.set(host, Date.now());
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      return await fetchImpl(url, { headers: { 'user-agent': USER_AGENT, accept, 'accept-language': 'en,cs;q=0.8,de;q=0.5' }, redirect: 'follow', signal: ctl.signal });
    } finally { clearTimeout(t); }
  };
  const allowed = (u) => {
    if (!robots.has(u.origin)) {
      robots.set(u.origin, get(u.origin + '/robots.txt', 'text/plain').then(
        async (r) => (r.ok ? robotsAllows(await r.text()) : r.status >= 500 ? () => false : () => true),   // 5xx: assume all disallowed (RFC 9309)
        () => () => false));
    }
    return robots.get(u.origin).then((f) => f(u.pathname + u.search));
  };
  return async (url) => {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:') return { ok: false, error: 'not https' };
      if (!(await allowed(u))) return { ok: false, error: 'robots.txt disallows this page' };
      const r = await get(url, url.endsWith('.js') ? 'application/json' : 'text/html,application/xhtml+xml');
      if (!r.ok) return { ok: false, error: `HTTP ${r.status}` };
      return { ok: true, status: r.status, body: await r.text() };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'timeout' : e.message };
    }
  };
}
