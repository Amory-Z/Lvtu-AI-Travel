import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// 声明 Deno 以通过本地 TypeScript 校验（Supabase Edge Runtime 会在运行时提供全局 Deno）
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  // 添加小写 apikey 以避免浏览器预检失败
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, apikey",
};

const COZE_PAT = (Deno.env.get("COZE_PAT") || "").trim();
const COZE_BOT_ID = Deno.env.get("COZE_BOT_ID");
const COZE_USER_ID = Deno.env.get("COZE_USER_ID") || "anonymous-user";
const COZE_BASE = COZE_PAT.startsWith("cz") ? "https://api.coze.cn" : "https://api.coze.com";
const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY");
const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";

interface ImportTripRequest {
  method: "file" | "link";
  content?: string; // 当 method = file 时提供
  link?: string;    // 当 method = link 时提供
  meta?: {
    destination?: string;
    budget?: number;
    season?: string; // 如 "summer" | "winter"
    duration?: number; // 天数
    preferences?: Record<string, unknown>;
  };
}

// 新增：从混合文本中提取第一个 URL
const extractFirstUrl = (text: string): string => {
  const t = (text || '').trim();
  const match = t.match(/https?:\/\/[^\s)]+/i);
  return match ? match[0] : t;
};

// 新增：尝试展开短链（如 xhslink），优先获取最终 Location
async function resolveFinalUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'manual' as any });
    const loc = res.headers.get('location') || res.headers.get('Location');
    if (loc) {
      if (/^https?:\/\//i.test(loc)) return loc;
      try {
        const u = new URL(url);
        const abs = new URL(loc, `${u.protocol}//${u.host}`).toString();
        return abs;
      } catch (_) {
        return loc;
      }
    }
  } catch (_) {}
  return url;
}

// 新增：通过 Jina Reader 抓取正文（同时尝试 https/http），过滤登录页
async function getReaderText(targetUrl: string): Promise<string | null> {
  try {
    const normalized = targetUrl.replace(/^https?:\/\//, '');
    for (const scheme of ['https', 'http']) {
      const readerUrl = `https://r.jina.ai/${scheme}://${normalized}`;
      const res = await fetch(readerUrl, { method: 'GET' });
      if (res.ok) {
        const txt = await res.text();
        if (txt && txt.length > 0) {
          const isLoginGate = /小红书|登录后|扫码|手机号登录/i.test(txt);
          if (!isLoginGate) return txt;
        }
      }
    }
  } catch (_) {}
  return null;
}

// 日志记录辅助函数
const logInfo = (msg: string, data?: any) => {
  console.log(`[ImportTrip] ${msg}`, data ? JSON.stringify(data) : '');
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    logInfo("开始处理导入请求");
    if (!COZE_PAT || !COZE_BOT_ID) {
      logInfo("缺少 COZE_PAT 或 COZE_BOT_ID，检查是否有 DeepSeek API Key");
      if (!DEEPSEEK_API_KEY) {
        logInfo("也缺少 DEEPSEEK_API_KEY，无法继续");
        return new Response(
          JSON.stringify({ success: false, error: "Missing COZE_PAT or COZE_BOT_ID" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ success: false, error: "Method Not Allowed" }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload: ImportTripRequest = await req.json();
    const { method, content, link, meta } = payload || {};

    if (!method || (method !== "file" && method !== "link")) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid method" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (method === "file" && !content?.trim()) {
      logInfo("文件模式下缺少内容");
      return new Response(
        JSON.stringify({ success: false, error: "Missing file content" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (method === "link" && !link?.trim()) {
      logInfo("链接模式下缺少链接");
      return new Response(
        JSON.stringify({ success: false, error: "Missing link" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 若为链接，增强：提取 URL、展开短链并通过 Jina Reader 抓取正文
    let linkText: string | null = null;
    let readerUsed = false;
    let resolvedLink: string | undefined = link;
    if (method === "link" && link) {
      try {
        logInfo("开始处理链接模式");
        const extracted = extractFirstUrl(link);
        logInfo("提取到的URL", { original: link, extracted });
        resolvedLink = await resolveFinalUrl(extracted);
        logInfo("解析后的最终URL", { resolved: resolvedLink });
        const txt = (await getReaderText(resolvedLink)) || (await getReaderText(extracted));
        // 过滤过长文本以避免模型输入超限，保留更多内容以提高解析质量
        linkText = txt ? txt.slice(0, 12000) : null;
        readerUsed = !!linkText;
        logInfo("正文抓取结果", { readerUsed, length: linkText?.length });
      } catch (err: any) {
        logInfo("正文抓取失败", { error: err.message || '未知错误' });
        // 忽略抓取失败，回退到原始链接
        readerUsed = false;
      }
    }

    const formatGuide = [
      '你是一名专业旅行策划师。请解析输入并严格输出为 Markdown 行程。要求：',
      '- 每一天以“第X天 城市”或“Day X 城市”为标题（例如：第1天 北京）',
      '- 每个活动一行，使用项目符号，例如："- 09:00 天安门广场打卡" 或 "- 全天 自由活动"',
      '- 保留具体地名与顺序，不输出解释或额外说明',
      '',
    ].join('\n');

    const cozeInput = method === "file"
      ? [formatGuide, '原始内容：', content!].join('\n')
      : readerUsed && linkText
        ? [formatGuide, '原始内容：', linkText].join('\n')
        : [formatGuide, '链接：', (resolvedLink || link)!].join('\n');

    const cozePayload = {
      bot_id: COZE_BOT_ID,
      user_id: COZE_USER_ID,
      stream: false,
      auto_save: true,
      parameters: {},
      additional_messages: [{ role: "user", content: cozeInput, content_type: "text", type: "question" }],
    } as any;

    // 域名回退：根据 token 推断优先域，遇到 4101/Bearer 不合法自动尝试另一域
    const requestOnce = async (base: string) => {
      return fetch(`${base}/v3/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          Authorization: `Bearer ${COZE_PAT}`,
        },
        body: JSON.stringify(cozePayload),
      });
    };

    let usedBase = COZE_BASE;
    logInfo("开始调用 Coze API", { base: usedBase });
    let cozeRes = await requestOnce(usedBase);

    if (!cozeRes.ok) {
      const txt = await cozeRes.text();
      logInfo("Coze API 调用失败", { status: cozeRes.status, body: txt.substring(0, 200) });
      const isTokenInvalid = /4101/.test(txt) || /Bearer token 不合法/i.test(txt) || cozeRes.status === 401;
      if (isTokenInvalid) {
        const altBase = usedBase.includes('.com') ? 'https://api.coze.cn' : 'https://api.coze.com';
        logInfo("尝试备用域名", { original: usedBase, fallback: altBase });
        const cozeRes2 = await requestOnce(altBase);
        if (cozeRes2.ok) {
          logInfo("备用域名调用成功");
          cozeRes = cozeRes2;
          usedBase = altBase;
        } else {
          logInfo("备用域名也调用失败");
          if (!DEEPSEEK_API_KEY) {
            const txt2 = await cozeRes2.text();
            const hint = `${COZE_PAT.slice(0, 8)}...@${usedBase.replace('https://','')}|fallback@${altBase.replace('https://','')}`;
            return new Response(
              JSON.stringify({ success: false, error: `Coze 认证失败（${hint}）`, details: { primary: { status: cozeRes.status, statusText: cozeRes.statusText, body: txt }, fallback: { status: cozeRes2.status, statusText: cozeRes2.statusText, body: txt2 } } }),
              { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          const systemPrompt = '你是一位专业的中文旅行规划助手。请将输入内容转换为严格的 Markdown 行程：每一天以“第X天 城市”或“Day X 城市”为标题；每个活动一行，使用项目符号；只输出行程文本。';
          const userMessage = cozeInput;
          logInfo("开始调用 DeepSeek API 作为回退方案");
          const dsRes = await fetch(DEEPSEEK_API_URL, {
            method: "POST",
            headers: { Authorization: `Bearer ${DEEPSEEK_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "deepseek-chat", messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userMessage }], temperature: 0.7, max_tokens: 3500, stream: false }),
          });
          if (!dsRes.ok) {
            const dsTxt = await dsRes.text();
            logInfo("DeepSeek API 调用失败", { status: dsRes.status, body: dsTxt.substring(0, 200) });
            const txt2 = await cozeRes2.text();
            const hint = `${COZE_PAT.slice(0, 8)}...@${usedBase.replace('https://','')}|fallback@${altBase.replace('https://','')}`;
            return new Response(
              JSON.stringify({ success: false, error: `Coze 认证失败且 DeepSeek 不可用（${hint}）`, details: { primary: { status: cozeRes.status, statusText: cozeRes.statusText, body: txt }, fallback: { status: cozeRes2.status, statusText: cozeRes2.statusText, body: txt2 } } }),
              { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          const dsJson = await dsRes.json();
          const dsContent = dsJson?.choices?.[0]?.message?.content?.trim() || '';
          logInfo("DeepSeek API 调用成功", { contentLength: dsContent.length });
          const result = {
            success: true,
            source: { method, link, resolvedUrl: resolvedLink, readerUsed, extractedLength: linkText?.length || 0, contentSummary: (content ? content.slice(0, 200) : undefined), apiBase: 'deepseek' },
            meta: {
              destination: meta?.destination || "未知目的地",
              budget: meta?.budget ?? 0,
              season: meta?.season || "summer",
              duration: meta?.duration ?? 3,
              preferences: meta?.preferences || { nature: 33, food: 33, culture: 34 },
            },
            rawText: dsContent,
            provider: 'deepseek',
          };
          return new Response(JSON.stringify(result), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      } else {
        logInfo("非认证错误，尝试 DeepSeek 回退");
        if (!DEEPSEEK_API_KEY) {
          const hint = `${COZE_PAT.slice(0, 8)}...@${usedBase.replace('https://','')}`;
          return new Response(
            JSON.stringify({ success: false, error: `Coze API ${cozeRes.status}（${hint}）`, details: txt }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const systemPrompt = '你是一位专业的中文旅行规划助手。请将输入内容转换为严格的 Markdown 行程：每一天以“第X天 城市”或“Day X 城市”为标题；每个活动一行，使用项目符号；只输出行程文本。';
        const userMessage = cozeInput;
        logInfo("开始调用 DeepSeek API 作为回退方案");
        const dsRes = await fetch(DEEPSEEK_API_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${DEEPSEEK_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: "deepseek-chat", messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userMessage }], temperature: 0.7, max_tokens: 3500, stream: false }),
        });
        if (!dsRes.ok) {
          const dsTxt = await dsRes.text();
          logInfo("DeepSeek API 调用失败", { status: dsRes.status, body: dsTxt.substring(0, 200) });
          const hint = `${COZE_PAT.slice(0, 8)}...@${usedBase.replace('https://','')}`;
          return new Response(
            JSON.stringify({ success: false, error: `Coze API ${cozeRes.status}（${hint}）且 DeepSeek 不可用`, details: txt }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const dsJson = await dsRes.json();
        const dsContent = dsJson?.choices?.[0]?.message?.content?.trim() || '';
        logInfo("DeepSeek API 调用成功", { contentLength: dsContent.length });
        const result = {
          success: true,
          source: { method, link, resolvedUrl: resolvedLink, readerUsed, extractedLength: linkText?.length || 0, contentSummary: (content ? content.slice(0, 200) : undefined), apiBase: 'deepseek' },
          meta: {
            destination: meta?.destination || "未知目的地",
            budget: meta?.budget ?? 0,
            season: meta?.season || "summer",
            duration: meta?.duration ?? 3,
            preferences: meta?.preferences || { nature: 33, food: 33, culture: 34 },
          },
          rawText: dsContent,
          provider: 'deepseek',
        };
        return new Response(JSON.stringify(result), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    const json = await cozeRes.json().catch(async () => ({ raw: await cozeRes.text() }));
    const answer = json?.answer || json?.messages?.[0]?.content || json?.data?.[0]?.content || json?.raw || JSON.stringify(json);
    const rawText = typeof answer === "string" ? answer : JSON.stringify(answer);
    logInfo("Coze API 调用成功", { contentLength: rawText.length });

    // 预览数据不在后端进行结构化解析（避免与前端解析工具重复），
    // 直接返回原始文本和基本元数据，由前端使用 parseMarkdownItinerary 进行可视化预览。
    const result = {
      success: true,
      source: { method, link, resolvedUrl: resolvedLink, readerUsed, extractedLength: linkText?.length || 0, contentSummary: (content ? content.slice(0, 200) : undefined), apiBase: usedBase },
      meta: {
        destination: meta?.destination || "未知目的地",
        budget: meta?.budget ?? 0,
        season: meta?.season || "summer",
        duration: meta?.duration ?? 3,
        preferences: meta?.preferences || { nature: 33, food: 33, culture: 34 },
      },
      rawText,
    };

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    logInfo("发生未处理的错误", { error: (error as Error).message });
    return new Response(
      JSON.stringify({ success: false, error: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
