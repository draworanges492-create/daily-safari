/**
 * Minimal MediaWiki API client for the data scripts: page views (last 60
 * days, averaged per day), disambiguation flags and redirect resolution.
 */
const API = 'https://en.wikipedia.org/w/api.php';
const UA = 'animal-word-game-data-script/1.0 (offline build tooling)';

export interface PageInfo {
  title: string;
  views: number | null; // average daily views
  disambiguation: boolean;
  missing: boolean;
}

type ApiPage = { title: string; missing?: boolean; pageprops?: { disambiguation?: string }; pageviews?: Record<string, number | null> };
type ApiResponse = {
  continue?: Record<string, string>;
  query?: { normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[]; pages?: ApiPage[] };
};

async function call(params: URLSearchParams): Promise<ApiResponse> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as ApiResponse;
  }
  throw new Error('rate limited');
}

async function query(titles: string[]): Promise<Map<string, PageInfo>> {
  const base = {
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'pageviews|pageprops',
    ppprop: 'disambiguation',
    pvipdays: '60',
    redirects: '1',
    titles: titles.join('|'),
  };
  const alias = new Map<string, string>();
  const pages = new Map<string, ApiPage>();
  let cont: Record<string, string> | undefined = {};
  // Page views come back for a limited number of pages per response; follow
  // `continue` until every page has its numbers.
  while (cont) {
    const json = await call(new URLSearchParams({ ...base, ...cont }));
    const q = json.query ?? {};
    for (const n of q.normalized ?? []) alias.set(n.from, n.to);
    for (const r of q.redirects ?? []) alias.set(r.from, r.to);
    for (const p of q.pages ?? []) {
      const prev = pages.get(p.title);
      pages.set(p.title, {
        ...prev,
        ...p,
        pageprops: p.pageprops ?? prev?.pageprops,
        pageviews: { ...(prev?.pageviews ?? {}), ...(p.pageviews ?? {}) },
      });
    }
    cont = json.continue;
    if (cont) await new Promise((r) => setTimeout(r, 400));
  }
  const byTitle = new Map<string, PageInfo>();
  for (const p of pages.values()) {
    const days = Object.values(p.pageviews ?? {}).filter((v): v is number => typeof v === 'number');
    byTitle.set(p.title, {
      title: p.title,
      views: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
      disambiguation: !!p.pageprops && 'disambiguation' in p.pageprops,
      missing: !!p.missing,
    });
  }
  const out = new Map<string, PageInfo>();
  for (const t of titles) {
    let key = t;
    for (let i = 0; i < 3 && alias.has(key); i++) key = alias.get(key)!;
    const info = byTitle.get(key);
    if (info) out.set(t, info);
  }
  return out;
}

export async function lookupAll(titles: string[]): Promise<Map<string, PageInfo>> {
  const all = new Map<string, PageInfo>();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    for (const [k, v] of await query(batch)) all.set(k, v);
    process.stdout.write(`  ${Math.min(i + 50, unique.length)}/${unique.length}\r`);
    await new Promise((r) => setTimeout(r, 1500));
  }
  process.stdout.write('\n');
  return all;
}

