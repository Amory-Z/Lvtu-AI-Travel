import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY");
const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";

interface ChatRequest {
  message: string;
  conversationHistory?: Array<{ role: string; content: string }>;
  stream?: boolean;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log("=== DeepSeek Chat Function Called ===");

  try {
    if (!DEEPSEEK_API_KEY) {
      return new Response(JSON.stringify({ success: false, error: "Missing DEEPSEEK_API_KEY" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const requestData: ChatRequest = await req.json();
    const { message, conversationHistory = [], stream = true } = requestData;

    const systemPrompt = `你是一位专业的中国旅行规划助手（中文）。请严格按照以下规范与用户互动并输出：

- 若用户尚未确定目的地（例如输入“不知道去哪”“不确定”），首先基于其预算、天数、季节与偏好（自然/美食/人文百分比）推荐恰好3个目的地选项。每个选项以简短说明阐述为什么匹配其偏好与季节；列出2-3个亮点。用有序列表展示，等待用户选择，不要提前输出完整行程。
- 当用户选择目的地或已给出明确目的地时，生成完整的每日行程（Markdown）。
- 行程需包含：每日标题（格式：**第X天 城市/主题**），时间与活动项（例如：09:00 景点/美食/交通/入住），简要描述与建议；适度给出费用提示与交通方式；在开头提供“行程概览”（分站点：城市、日期区间、亮点）。
- 优先使用中文，避免冗长免责声明；结构清晰、便于解析；天标题请使用“第X天”或“Day X/DX”。`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...conversationHistory,
      { role: "user", content: message },
    ];

    const deepseekResponse = await fetch(DEEPSEEK_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages,
        temperature: 0.7,
        max_tokens: 2000,
        stream,
      }),
    });

    if (!deepseekResponse.ok) {
      const errorText = await deepseekResponse.text();
      return new Response(
        JSON.stringify({ error: `DeepSeek API error: ${deepseekResponse.status}`, details: errorText, success: false }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (stream) {
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      const readableStream = new ReadableStream({
        async start(controller) {
          try {
            const reader = deepseekResponse.body?.getReader();
            if (!reader) throw new Error("No response body");

            let buffer = "";
            while (true) {
              const { done, value } = await reader.read();
              if (done) { controller.close(); break; }

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || trimmed === "data: [DONE]") continue;
                if (trimmed.startsWith("data: ")) {
                  try {
                    const data = JSON.parse(trimmed.slice(6));
                    const content = data.choices?.[0]?.delta?.content;
                    if (content) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
                  } catch (_) {}
                }
              }
            }
          } catch (error) {
            controller.error(error);
          }
        },
      });

      return new Response(readableStream, {
        headers: {
          ...corsHeaders,
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    } else {
      const deepseekData = await deepseekResponse.json();
      const assistantMessage = deepseekData.choices?.[0]?.message?.content || "抱歉，我现在无法生成回复，请稍后再试。";
      return new Response(JSON.stringify({ message: assistantMessage, success: !!assistantMessage, usage: deepseekData.usage }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message, success: false }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});