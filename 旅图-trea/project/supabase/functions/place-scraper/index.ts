import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// @ts-ignore: Deno global provided by Supabase Edge Runtime
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  // 包含大小写两种 apikey，避免浏览器预检失败
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, apikey",
};

interface ScrapeRequest {
  name: string;
  city?: string;
}

interface ScrapeResponse {
  success: boolean;
  data?: any;
  error?: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchBaiduBaikeSummary(name: string): Promise<{ summary?: string; url?: string }> {
  try {
    const baikeUrl = `https://baike.baidu.com/item/${encodeURIComponent(name)}`;
    const res = await fetch(baikeUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return {};
    const html = await res.text();
    // Try to extract lemma-summary
    const summaryMatch = html.match(/<div class="lemma-summary"[\s\S]*?<div class="basic-info cmn-clearfix">/);
    if (summaryMatch) {
      const summaryHtml = summaryMatch[0].replace(/<div class="basic-info cmn-clearfix">[\s\S]*/i, "");
      const text = stripHtml(summaryHtml);
      return { summary: text.substring(0, 600), url: baikeUrl };
    }
    // Fallback: first paragraph
    const pMatch = html.match(/<div class="lemma-summary"[\s\S]*?<p>[\s\S]*?<\/p>/);
    if (pMatch) {
      const text = stripHtml(pMatch[0]);
      return { summary: text.substring(0, 600), url: baikeUrl };
    }
    return { url: baikeUrl };
  } catch (_) {
    return {};
  }
}

async function fetchAmapPlace(name: string, city?: string) {
  const AMAP_API_KEY = Deno.env.get("AMAP_API_KEY");
  if (!AMAP_API_KEY) return {};
  try {
    const params = new URLSearchParams({
      keywords: name,
      key: AMAP_API_KEY,
      extensions: "all",
      offset: "1",
      page: "1",
    });
    if (city) params.set("city", city);

    const searchUrl = `https://restapi.amap.com/v3/place/text?${params.toString()}`;
    const searchRes = await fetch(searchUrl);
    if (!searchRes.ok) return {};
    const searchData = await searchRes.json();

    const poi = searchData.pois?.[0];
    if (!poi) return {};

    const detail = {
      id: poi.id,
      name: poi.name,
      type: poi.type,
      address: poi.address,
      location: poi.location,
      cityname: poi.cityname,
      adname: poi.adname,
      tel: poi.tel,
      rating: poi.biz_ext?.rating,
      cost: poi.biz_ext?.cost,
      opentime: poi.opentime,
      photos: poi.photos || [],
    };

    return { detail, url: searchUrl };
  } catch (_) {
    return {};
  }
}

// 从高德 PC 详情接口抓取更丰富的图片与评论
// 说明：该接口为网页自用接口，结构可能随时间调整，这里做了尽量稳健的解析与容错
async function fetchAmapWebDetail(poiId: string) {
  if (!poiId) return {} as any;
  const url = `https://www.amap.com/detail/get/detail?id=${encodeURIComponent(poiId)}`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0 Safari/537.36",
        Referer: "https://www.amap.com/",
      },
    });
    if (!res.ok) return { url };
    const json = await res.json().catch(() => ({}));

    // 提取图片（不同字段的容错）
    const imageCandidates: any[] = [];
    const pushImages = (arr: any) => {
      if (Array.isArray(arr)) {
        for (const it of arr) {
          if (typeof it === "string") imageCandidates.push({ url: it });
          else if (it && typeof it === "object") {
            const u = it.url || it.img || it.image || it.src;
            if (u) imageCandidates.push({ url: u, title: it.title || it.name || it.desc });
          }
        }
      }
    };
    // 尝试多个可能的路径
    pushImages(json?.data?.images);
    pushImages(json?.data?.image_list);
    pushImages(json?.data?.poi?.images);
    pushImages(json?.data?.photo_list);
    pushImages(json?.data?.photos);

    // 去重
    const images = Array.from(
      new Map(imageCandidates.filter(x => x?.url).map((x: any) => [x.url, x])).values()
    );

    // 提取评论：遍历对象，收集具有 content 字段的条目
    interface AmapReview { user?: string; rating?: number; content?: string; time?: string }
    const reviews: AmapReview[] = [];
    const seen = new Set<any>();
    const collectReviews = (obj: any) => {
      if (!obj || typeof obj !== "object" || seen.has(obj)) return;
      seen.add(obj);
      if (Array.isArray(obj)) {
        for (const item of obj) collectReviews(item);
        return;
      }
      // 满足：有 content，且同时带有 user/name/nick/username 中任一，以及可能的评分/时间
      const content = obj.content || obj.text || obj.review || obj.comment;
      const user = obj.user || obj.username || obj.user_name || obj.nick || obj.author || obj.reviewer;
      const ratingRaw = obj.rating || obj.score || obj.stars || obj.star || obj.rate;
      const time = obj.time || obj.date || obj.created_at || obj.add_time;
      if (typeof content === "string" && content.trim()) {
        if (typeof user === "string" || typeof ratingRaw === "number" || typeof time === "string") {
          const rating = typeof ratingRaw === "number" ? ratingRaw : undefined;
          reviews.push({ user, rating, content: content.trim(), time });
        }
      }
      for (const k of Object.keys(obj)) collectReviews(obj[k]);
    };
    collectReviews(json?.data?.comment);
    collectReviews(json?.data?.review);
    collectReviews(json?.data?.reviews);
    collectReviews(json?.data?.poi);

    // 去重与截断（最多 50 条，避免响应过大）
    const uniqueReviews = Array.from(
      new Map(reviews.map((r) => [r.user + "|" + r.content, r])).values()
    ).slice(0, 50);

    return { images, comments: uniqueReviews, url };
  } catch (_) {
    return { url };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: ScrapeRequest = await req.json();
    const { name, city } = body;
    if (!name) {
      return new Response(JSON.stringify({ success: false, error: "Missing 'name'" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const [baike, amap] = await Promise.all([
      fetchBaiduBaikeSummary(name),
      fetchAmapPlace(name, city),
    ]);

    let amapWeb: any = {};
    try {
      const poiId = (amap as any)?.detail?.id;
      if (poiId) {
        amapWeb = await fetchAmapWebDetail(poiId);
      }
    } catch (_) {}

    const data = {
      name,
      city,
      sources: {
        baidu_baike: baike,
        amap: { ...(amap || {}), web: amapWeb },
      },
    };

    const resp: ScrapeResponse = { success: true, data };
    return new Response(JSON.stringify(resp), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});