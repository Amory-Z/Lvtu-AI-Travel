import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// 声明 Deno 以通过本地 TypeScript 校验（Supabase Edge Runtime 会在运行时提供全局 Deno）
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  // 添加小写 apikey 以避免浏览器预检失败
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, apikey",
};

const DEEPSEEK_API_KEY = Deno.env.get("DEEPSEEK_API_KEY");
const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";

interface Duration {
  value: number;
  unit: "天" | "周";
}

interface Preferences {
  nature: number; // 1-100
  cuisine: number; // 1-100
  culture: number; // 1-100
}

type Stage = "start" | "initial" | "final";

interface PlanRequest {
  stage: Stage;
  destination?: string; // 若未知则不传或传空
  budget?: number; // 单位：元
  season?: "春" | "夏" | "秋" | "冬";
  duration?: Duration;
  preferences?: Preferences;
  unknownDestination?: boolean; // 当用户输入“不知道去哪”时 true
  userNotes?: string; // 其它补充说明
  answerSelections?: Array<{ questionId: string; answers: string[] }>; // 第一阶段选择题的用户作答
  context?: {
    chosenDestination?: string; // 第一阶段最终选择的目的地
    routeChoice?: "A" | "B"; // 第二阶段选择的路线
  };
  stream?: boolean; // 目前不做流式输出，兼容字段
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (!DEEPSEEK_API_KEY) {
      return new Response(JSON.stringify({ success: false, error: "Missing DEEPSEEK_API_KEY" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (req.method !== "POST") {
      return new Response(JSON.stringify({ success: false, error: "Method Not Allowed" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload: PlanRequest = await req.json();
    const {
      stage,
      destination,
      budget,
      season,
      duration,
      preferences,
      unknownDestination,
      userNotes,
      answerSelections,
      context,
    } = payload;

    if (!stage || !["start", "initial", "final"].includes(stage)) {
      return new Response(JSON.stringify({ success: false, error: "Invalid stage" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const inputSummary = {
      destination: destination || context?.chosenDestination || "",
      budget,
      season,
      duration,
      preferences,
      unknownDestination: !!unknownDestination,
      userNotes,
      answerSelections,
      routeChoice: context?.routeChoice,
    };

    const systemPrompt = `你是一位专业的中文旅行规划助手。请严格按“阶段化输出规范”返回机器可解析的 JSON，不要输出除 JSON 外的任何内容。\n\n=== 阶段化输出规范 ===\n[阶段 start]\n- 若 unknownDestination=true 或目的地为空：返回 exactly 3 个目的地建议。\n- 字段：{\n  "unknownDestination": boolean,\n  "suggestedDestinations": [{"name": string, "why": string, "highlights": string[]}], // 3项\n  "followUpQuestions": [{"id": string, "type": "single"|"multi", "question": string, "options": string[]}] // 1-3题\n}\n- 目的地建议需结合预算、天数、季节与偏好（自然/美食/人文），每项提供2-3个亮点。\n\n[阶段 initial]\n- 在用户已确定目的地后（从输入或 context.chosenDestination），给出两个初步路线：A 与 B。\n- 字段：{\n  "routes": [{\n    "id": "A"|"B",\n    "title": string,\n    "days": [{"day": number, "city": string, "summary": string, "keyStops": string[]}]\n  }],\n  "rationale": string // 说明参考了季节、天气、平台口碑等因素，且兼顾偏好\n}\n- 需体现对平台口碑（小红书、携程、高德等）的参考与季节/天气因素的考虑（无需真实抓取数据，基于常识归纳）。\n\n[阶段 final]\n- 在用户选择了路线后（context.routeChoice），给出细化的完整规划。\n- 字段：{\n  "itinerary": [{\n    "day": number,\n    "city": string,\n    "activities": [{"time": string, "title": string, "details": string, "costHint": string, "transport": string}]\n  }],\n  "hotels": [{"city": string, "name": string, "priceRange": string, "link": string}],\n  "flights": [{"from": string, "to": string, "airline": string, "flightNo": string, "depart": string, "arrive": string, "priceHint": string}],\n  "reminders": string[],\n  "packingList": string[],\n  "weatherClothingAdvice": string,\n  "notes": string\n}\n- 输出需结合预算、季节、偏好给出合理化建议（示例价格区间等可为常识性估算）。\n\n=== 风格与约束 ===\n- 只返回 JSON，确保合法可解析。\n- 中文输出，简练结构化，避免冗长免责声明。\n- 若信息不足可在 followUpQuestions 中提出关键问题。`;

    const userMessage = `阶段: ${stage}\n输入概要: ${JSON.stringify(inputSummary, null, 2)}\n请按规范返回 JSON。`;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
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
        max_tokens: 2500,
        stream: false,
      }),
    });

    if (!deepseekResponse.ok) {
      const txt = await deepseekResponse.text();
      return new Response(JSON.stringify({ success: false, error: `DeepSeek API ${deepseekResponse.status}`, details: txt }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await deepseekResponse.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    let parsed: unknown = null;
    try {
      parsed = content ? JSON.parse(content) : null;
    } catch (e) {
      // 如果模型返回非严格 JSON，尝试提取 JSON 块
      // 首先尝试提取 ```json 代码块
      let jsonMatch = content?.match(/```json\s*([\s\S]*?)\s*```/);
      if (!jsonMatch) {
        // 如果没有 ```json，尝试提取任何 ``` 代码块
        jsonMatch = content?.match(/```\s*([\s\S]*?)\s*```/);
      }
      if (!jsonMatch) {
        // 最后尝试提取从第一个 { 到最后一个 } 的内容
        jsonMatch = content?.match(/(\{[\s\S]*\})/);
      }
      
      if (jsonMatch && jsonMatch[1]) {
        try { 
          parsed = JSON.parse(jsonMatch[1].trim()); 
        } catch (_) {
          console.error('Failed to parse extracted JSON:', jsonMatch[1]);
        }
      }
    }

    if (!parsed) {
      return new Response(JSON.stringify({ success: false, error: "LLM response not JSON-parsable", raw: content }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, stage, result: parsed }), {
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