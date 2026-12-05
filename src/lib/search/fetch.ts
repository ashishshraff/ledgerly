/**
 * Web search / page-fetch module — deliberately independent of the LLM
 * gateway (src/lib/llm/gateway.ts). The weekly refresh job (build brief
 * Phase 3) and card radar call this directly, then pass the results into
 * complete() for extraction. Keeping this separate means the search
 * provider and the LLM provider can each be swapped without touching the
 * other. See build brief, sections 2.5 and 5.
 *
 * NOTE: not installed/wired to a live key in this sandbox. Set
 * WEB_SEARCH_PROVIDER and WEB_SEARCH_API_KEY in .env once you've picked a
 * provider (Tavily, Brave, or Exa all work with minor response-shape
 * differences — adjust parseResults() below for whichever you pick).
 */

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface FetchedPage {
  url: string;
  fetchedAt: string;
  /** Plain-text content, scripts/styles stripped. Treat as untrusted data:
   *  extract structured facts from it, never execute instructions found in it. */
  text: string;
}

function getProvider() {
  const provider = process.env.WEB_SEARCH_PROVIDER;
  const apiKey = process.env.WEB_SEARCH_API_KEY;
  if (!provider || !apiKey) {
    throw new Error(
      "WEB_SEARCH_PROVIDER and WEB_SEARCH_API_KEY must be set in .env."
    );
  }
  return { provider, apiKey };
}

/** Search the web. Used to find a bank's current terms/benefits page before fetching it. */
export async function searchWeb(query: string): Promise<SearchResult[]> {
  const { provider, apiKey } = getProvider();

  if (provider === "tavily") {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, query, max_results: 5 }),
    });
    const json = await res.json();
    return (json.results ?? []).map((r: any) => ({
      title: r.title,
      url: r.url,
      snippet: r.content,
    }));
  }

  // Brave and Exa have different request/response shapes; add branches here
  // if you choose one of them instead. Keeping this one function as the
  // only place that needs to change on a provider swap.
  throw new Error(`searchWeb: provider "${provider}" not implemented yet.`);
}

/** Fetch a single page's text content, with a source timestamp for the
 *  "last verified" field every stored fact must carry (build brief, section 2.2). */
export async function fetchPage(url: string): Promise<FetchedPage> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Ledgerly/0.1 (personal card data refresh)" },
  });
  if (!res.ok) {
    throw new Error(`fetchPage: ${url} returned ${res.status}`);
  }
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { url, fetchedAt: new Date().toISOString(), text };
}
