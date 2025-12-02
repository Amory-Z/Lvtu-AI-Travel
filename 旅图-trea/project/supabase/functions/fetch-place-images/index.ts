import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// 声明 Deno 以通过本地 TypeScript 校验（Supabase Edge Runtime 会在运行时提供全局 Deno）
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface RequestBody {
  query: string;
  city?: string;
  count?: number; // number of images to return
  sources?: string[]; // optional: ['unsplash','pexels','pixabay','flickr','wikicommons']
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { query, city, count, sources }: RequestBody = await req.json();

    if (!query) {
      return new Response(
        JSON.stringify({ error: "Query parameter is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Build search query - combine city and attraction name for better results
    const q = (city ? `${city} ${query}` : query).trim();
    const size = Math.max(1, Math.min(18, count || 6));

    // Decide sources order; default to a diversified mix
    const wanted = (sources && sources.length > 0)
      ? sources
      : ["unsplash_api", "pexels", "pixabay", "flickr", "wikicommons", "unsplash_cdn"];

    const tasks: Promise<ImageItem[]>[] = [];
    for (const s of wanted) {
      if (s === "unsplash_api") tasks.push(fromUnsplashApi(q, size));
      else if (s === "pexels") tasks.push(fromPexels(q, size));
      else if (s === "pixabay") tasks.push(fromPixabay(q, size));
      else if (s === "flickr") tasks.push(fromFlickr(q, size));
      else if (s === "wikicommons") tasks.push(fromWikiCommons(q, size));
      else if (s === "unsplash_cdn") tasks.push(fromUnsplashCdn(q, size));
    }

    // Gather with best-effort; flatten and dedupe
    const results = await Promise.all(tasks.map(p => p.catch(() => [] as ImageItem[])));
    let items = dedupe(results.flat());

    // Fallback if empty: at least provide Unsplash CDN variants
    if (items.length === 0) {
      items = await fromUnsplashCdn(q, size);
    }

    // Trim to requested size and return both urls and rich metadata
    const trimmed = items.slice(0, size);
    const urls = trimmed.map(i => i.url);

    const imageData = {
      urls,
      items: trimmed,
      query: q,
      source: "multi",
      count: urls.length,
    };

    return new Response(JSON.stringify(imageData), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching image:", error);

    return new Response(
      JSON.stringify({ 
        error: "Failed to fetch image",
        details: error instanceof Error ? error.message : "Unknown error"
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

// New: unified image item type for multi-source results
interface ImageItem {
  url: string;
  source: string;
  title?: string;
  author?: string;
  pageUrl?: string;
}

function dedupe(items: ImageItem[]): ImageItem[] {
  const map = new Map<string, ImageItem>();
  for (const it of items) {
    if (!it?.url) continue;
    const key = it.url.replace(/([?#]).*$/, "");
    if (!map.has(key)) map.set(key, it);
  }
  return Array.from(map.values());
}

// Unsplash CDN (no key) fallback with varied keywords and seeds
async function fromUnsplashCdn(q: string, size: number): Promise<ImageItem[]> {
  const variants = [
    `${q},landmark`,
    `${q},travel`,
    `${q},street`,
    `${q},architecture`,
    `${q},night`,
    `${q},aerial`,
    `${q},food`,
    `${q},museum`,
    `${q},park`,
  ];
  const out: ImageItem[] = [];
  for (let i = 0; i < size; i++) {
    const kw = variants[i % variants.length];
    const url = `https://source.unsplash.com/${i % 2 === 0 ? '800x600' : '900x600'}/?${encodeURIComponent(kw)}&sig=${i + 1}`;
    out.push({ url, source: 'unsplash_cdn', title: kw });
  }
  return out;
}

// Unsplash official API (requires UNSPLASH_ACCESS_KEY)
async function fromUnsplashApi(q: string, size: number): Promise<ImageItem[]> {
  const key = (Deno as any).env.get("UNSPLASH_ACCESS_KEY");
  if (!key) return [];
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=${Math.min(30, Math.max(1, size))}`;
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${key}` } });
  if (!res.ok) return [];
  const json = await res.json().catch(() => ({}));
  const results = Array.isArray(json?.results) ? json.results : [];
  return results.map((r: any) => ({
    url: r?.urls?.regular || r?.urls?.small || r?.urls?.thumb,
    source: 'unsplash_api',
    title: r?.alt_description || r?.description || undefined,
    author: r?.user?.name,
    pageUrl: r?.links?.html,
  })).filter((x: ImageItem) => !!x.url);
}

// Pexels API (requires PEXELS_API_KEY)
async function fromPexels(q: string, size: number): Promise<ImageItem[]> {
  const key = (Deno as any).env.get("PEXELS_API_KEY");
  if (!key) return [];
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=${Math.min(30, Math.max(1, size))}`;
  const res = await fetch(url, { headers: { Authorization: key } });
  if (!res.ok) return [];
  const json = await res.json().catch(() => ({}));
  const photos = Array.isArray(json?.photos) ? json.photos : [];
  return photos.map((p: any) => ({
    url: p?.src?.large || p?.src?.medium || p?.src?.small,
    source: 'pexels',
    title: p?.alt,
    author: p?.photographer,
    pageUrl: p?.url,
  })).filter((x: ImageItem) => !!x.url);
}

// Pixabay API (requires PIXABAY_API_KEY)
async function fromPixabay(q: string, size: number): Promise<ImageItem[]> {
  const key = (Deno as any).env.get("PIXABAY_API_KEY");
  if (!key) return [];
  const url = `https://pixabay.com/api/?key=${key}&q=${encodeURIComponent(q)}&image_type=photo&per_page=${Math.min(50, Math.max(1, size))}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json().catch(() => ({}));
  const hits = Array.isArray(json?.hits) ? json.hits : [];
  return hits.map((h: any) => ({
    url: h?.largeImageURL || h?.webformatURL,
    source: 'pixabay',
    title: h?.tags,
    author: h?.user,
    pageUrl: h?.pageURL,
  })).filter((x: ImageItem) => !!x.url);
}

// Flickr API (requires FLICKR_API_KEY)
async function fromFlickr(q: string, size: number): Promise<ImageItem[]> {
  const key = (Deno as any).env.get("FLICKR_API_KEY");
  if (!key) return [];
  const url = `https://api.flickr.com/services/rest/?method=flickr.photos.search&api_key=${key}&text=${encodeURIComponent(q)}&per_page=${Math.min(50, Math.max(1, size))}&format=json&nojsoncallback=1&sort=relevance&content_type=1&safe_search=1`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json().catch(() => ({}));
  const photos = Array.isArray(json?.photos?.photo) ? json.photos.photo : [];
  return photos.map((p: any) => ({
    url: `https://live.staticflickr.com/${p.server}/${p.id}_${p.secret}_b.jpg`,
    source: 'flickr',
    title: p?.title,
    author: undefined,
    pageUrl: `https://www.flickr.com/photos/${p.owner}/${p.id}`,
  })).filter((x: ImageItem) => !!x.url);
}

// Wikimedia Commons (no key)
async function fromWikiCommons(q: string, size: number): Promise<ImageItem[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=${Math.min(30, Math.max(1, size))}&prop=imageinfo&iiprop=url&format=json&origin=*`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json().catch(() => ({}));
  const pages = json?.query?.pages ? Object.values(json.query.pages) : [];
  const items = [] as ImageItem[];
  for (const p of pages as any[]) {
    const info = Array.isArray(p?.imageinfo) ? p.imageinfo[0] : undefined;
    const u = info?.url;
    if (u) items.push({ url: u, source: 'wikicommons', title: p?.title, pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p?.title || '')}` });
  }
  return items;
}