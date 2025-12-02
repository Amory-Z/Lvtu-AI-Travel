import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Link as LinkIcon, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { parseMarkdownItinerary } from '../utils/itineraryParser';

type ImportMethod = 'file' | 'link' | null;

// 新增：Coze 配置（优先取环境变量，回退为用户提供的值）
const COZE_PAT = import.meta.env.VITE_COZE_PAT || 'pat_HXbA1xcxEd0bBT5LrHOHdw1Xu5mL3sqjf6lhWgO28ems6e9OLYitvn06ggKwfO48';
const COZE_BOT_ID = import.meta.env.VITE_COZE_BOT_ID || '7561398003488358443';
const COZE_USER_ID = import.meta.env.VITE_COZE_USER_ID || '123456789';

// 统一封装 Coze Chat v3 调用（增加域名回退）
const callCoze = async (content: string): Promise<string> => {
  const token = (COZE_PAT || '').trim();
  if (!token) throw new Error('缺少 Coze PAT/SAT，请在 .env 设置 VITE_COZE_PAT');
  const baseByToken = token.startsWith('cz') ? 'https://api.coze.cn' : 'https://api.coze.com';

  const payload = {
    bot_id: COZE_BOT_ID,
    user_id: COZE_USER_ID,
    stream: false,
    auto_save: true,
    parameters: {},
    additional_messages: [
      { role: 'user', content, content_type: 'text', type: 'question' },
    ],
  } as any;

  const requestOnce = async (base: string) => {
    return fetch(`${base}/v3/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  };

  let usedBase = baseByToken;
  let res = await requestOnce(usedBase);

  if (!res.ok) {
    const txt = await res.text();
    let code: any = undefined, logid: string | undefined = undefined;
    try {
      const j = JSON.parse(txt);
      code = j?.code ?? j?.error?.code;
      logid = j?.logid ?? j?.error?.logid;
    } catch {}
    const isTokenInvalid = /4101/.test(txt) || /Bearer token 不合法/i.test(txt);
    if (isTokenInvalid) {
      const altBase = usedBase.includes('.com') ? 'https://api.coze.cn' : 'https://api.coze.com';
      const res2 = await requestOnce(altBase);
      if (res2.ok) {
        res = res2;
        usedBase = altBase;
      } else {
        const txt2 = await res2.text();
        let code2: any = undefined, logid2: string | undefined = undefined;
        try {
          const j2 = JSON.parse(txt2);
          code2 = j2?.code ?? j2?.error?.code;
          logid2 = j2?.logid ?? j2?.error?.logid;
        } catch {}
        const hint = `${token.slice(0, 8)}...@${usedBase.replace('https://', '')}|fallback@${altBase.replace('https://','')}`;
        throw new Error(
          `Coze 认证失败（${hint}）\n# 主域：${res.status} ${res.statusText} code=${code ?? 'n/a'} logid=${logid ?? 'n/a'}\n${txt}\n# 备域：${res2.status} ${res2.statusText} code=${code2 ?? 'n/a'} logid=${logid2 ?? 'n/a'}\n${txt2}`
        );
      }
    } else {
      const hint = `${token.slice(0, 8)}...@${usedBase.replace('https://', '')}`;
      throw new Error(`Coze API 调用失败（${hint}） code=${code ?? 'n/a'} logid=${logid ?? 'n/a'}：${res.status} ${res.statusText}\n${txt}`);
    }
  }

  const json = await res.json().catch(async () => ({ raw: await res.text() }));
  const answer = json?.answer || json?.messages?.[0]?.content || json?.data?.[0]?.content || json?.raw || JSON.stringify(json);
  return typeof answer === 'string' ? answer : JSON.stringify(answer);
};

export default function ImportTrip() {
  const navigate = useNavigate();
  const [importMethod, setImportMethod] = useState<'file' | 'link' | null>(null);
  const [importText, setImportText] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  // 新增：预览状态（原始文本 + 解析结构）
  const [previewRaw, setPreviewRaw] = useState<string | null>(null);
  const [previewParsed, setPreviewParsed] = useState<any | null>(null);
  const [autoStarted, setAutoStarted] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setImportText(event.target?.result as string);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    setLoading(true);
    setResult(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      let cozeInput = '';
      let tripData: any = null;

      if (importMethod === 'file') {
        if (!importText.trim()) {
          setResult({ success: false, message: '请先上传并填写文件内容' });
          setLoading(false);
          return;
        }
        // 加强提示词：要求严格的 Markdown 行程结构
        cozeInput = [
          '你是一名专业旅行策划师。请将以下内容解析并严格输出为 Markdown 行程。要求：',
          '- 每一天以“第X天 城市”或“Day X 城市”为标题（例如：第1天 北京）',
          '- 每个活动一行，使用项目符号，例如："- 09:00 天安门广场打卡" 或 "- 全天 自由活动"',
          '- 保留具体地名与顺序，不输出解释或额外说明',
          '',
          '原始内容：',
          importText,
        ].join('\n');
        try { tripData = JSON.parse(importText); } catch {}
      } else if (importMethod === 'link') {
        if (!importUrl.trim()) {
          setResult({ success: false, message: '请先粘贴有效的链接' });
          setLoading(false);
          return;
        }
        // 加强提示词：要求严格的 Markdown 行程结构
        cozeInput = [
          '你是一名专业旅行策划师。请解析该链接并严格输出为 Markdown 行程。要求：',
          '- 每一天以“第X天 城市”或“Day X 城市”为标题（例如：第1天 北京）',
          '- 每个活动一行，使用项目符号，例如："- 09:00 活动" 或 "- 全天 活动"',
          '- 保留具体地名与顺序，不输出解释或额外说明',
          '',
          '链接：',
          importUrl,
        ].join('\n');
      } else {
        setResult({ success: false, message: '请选择导入方式' });
        setLoading(false);
        return;
      }

      // 优先调用后端 Edge Function 获取预览（离线模式跳过，避免 500）
      const duration = tripData?.duration || 3;
      const OFFLINE = import.meta.env.VITE_OFFLINE_AUTH === 'true';
      if (!OFFLINE) {
        try {
          const fnRes = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/import-trip`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              apikey: `${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify({
              method: importMethod,
              content: importMethod === 'file' ? importText : undefined,
              link: importMethod === 'link' ? importUrl : undefined,
              meta: {
                destination: tripData?.destination || '未知目的地',
                budget: tripData?.budget || 0,
                season: tripData?.season || 'summer',
                duration,
                preferences: tripData?.preferences || { nature: 33, food: 33, culture: 34 },
              },
            }),
          });

          if (fnRes.ok) {
            const data = await fnRes.json();
            const rawText = data?.rawText || '';
            let parsed = parseMarkdownItinerary(rawText, duration);
            // 兜底：若首次解析为空，尝试让 Coze 重写为标准 Markdown 再解析
            if (!parsed?.schedule?.length) {
              const reformatted = await callCoze([
                '请将以下文本重写为严格的 Markdown 行程（仅输出行程，不要解释）：',
                '- 每一天以“第X天 城市”或“Day X 城市”为标题',
                '- 每行一个活动，使用项目符号，例如 "- 09:00 活动" 或 "- 全天 活动"',
                '',
                rawText,
              ].join('\n'));
              parsed = parseMarkdownItinerary(reformatted, duration);
              if (parsed?.schedule?.length) {
                // 使用重写后的文本作为预览原文
                setPreviewRaw(reformatted);
              }
            }
            if (!parsed?.schedule?.length) {
              // 若仍失败，保留原文便于用户查看
              setPreviewRaw(rawText);
            }
            setPreviewParsed(parsed);
            const msg = data?.provider === 'deepseek' ? 'Coze不可用，已自动切换DeepSeek并生成预览' : '预览生成成功！请确认后保存为行程。';
            setResult({ success: true, message: msg });
            setLoading(false);
            return;
          }
        } catch (_) {
          // 回退到前端直接调用 Coze，以保障开发环境可用
        }
      }

      // 回退：直接调用 Coze（开发/本地场景）
      const cozeAnswer = await callCoze(cozeInput);
      let parsed = parseMarkdownItinerary(cozeAnswer, duration);
      if (!parsed?.schedule?.length) {
        const reformatted = await callCoze([
          '请将以下文本重写为严格的 Markdown 行程（仅输出行程，不要解释）：',
          '- 每一天以“第X天 城市”或“Day X 城市”为标题',
          '- 每行一个活动，使用项目符号，例如 "- 09:00 活动" 或 "- 全天 活动"',
          '',
          cozeAnswer,
        ].join('\n'));
        parsed = parseMarkdownItinerary(reformatted, duration);
        if (parsed?.schedule?.length) {
          setPreviewRaw(reformatted);
        } else {
          setPreviewRaw(cozeAnswer);
        }
      } else {
        setPreviewRaw(cozeAnswer);
      }
      setPreviewParsed(parsed);
      setResult({ success: true, message: '预览生成成功！请确认后保存为行程。' });
    } catch (error: any) {
      console.error('Import error:', error);
      const msg = error?.message || '导入失败，请稍后重试';
      setResult({ success: false, message: msg });
    }

    setLoading(false);
  };

  // 新增：保存为正式行程
  const handleSave = async () => {
    if (!previewParsed || !previewRaw) {
      setResult({ success: false, message: '请先生成预览后再保存' });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      const tripData: any = (() => { try { return JSON.parse(importText); } catch { return {}; } })();
      const duration = tripData?.duration || 3;
      const isAnonymous = !user;
      const userId = user?.id || null;

      const insertPayload: any = {
        user_id: userId,
        is_anonymous: isAnonymous,
        destination: tripData?.destination || '未知目的地',
        budget: tripData?.budget || 0,
        season: tripData?.season || 'summer',
        duration,
        preferences: tripData?.preferences || { nature: 33, food: 33, culture: 34 },
        parsed_itinerary: previewParsed,
        raw_itinerary_text: previewRaw,
        itinerary_generated_at: new Date().toISOString(),
        itinerary: { coze_raw: previewRaw, source_url: importUrl || undefined, source_file_preview: importText || undefined },
        status: 'planned',
      };

      const { data: inserted, error } = await supabase
        .from('trips')
        .insert(insertPayload)
        .select('id')
        .single();

      if (error) throw error;

      setResult({ success: true, message: '已保存为正式行程！' });
      setImportText('');
      setImportUrl('');
      setImportMethod(null);
      setPreviewRaw(null);
      setPreviewParsed(null);

      if (inserted?.id) {
        navigate(`/full-itinerary/${inserted.id}`);
      }
    } catch (error: any) {
      console.error('Save error:', error);
      const msg = error?.message || '保存失败，请稍后重试';
      setResult({ success: false, message: msg });
    }
  };

  // 自动测试：如果设置了 VITE_AUTO_TEST_LINK，则页面加载后自动执行链接导入
  const AUTO_TEST_LINK = import.meta.env.VITE_AUTO_TEST_LINK as string | undefined;
  useEffect(() => {
    if (!autoStarted && AUTO_TEST_LINK && !loading && !result && importMethod === null) {
      setImportMethod('link');
      setImportUrl(AUTO_TEST_LINK);
      setAutoStarted(true);
      setTimeout(() => { handleImport(); }, 0);
    }
  }, [autoStarted, AUTO_TEST_LINK, loading, result, importMethod]);

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-sky-50 to-white">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
            <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent">
              导入行程
            </span>
          </h1>
          <p className="text-xl text-gray-600">
            从其他平台导入你的旅行计划
          </p>
        </div>

        {/* Import Method Selection */}
        {!importMethod && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              onClick={() => setImportMethod('file')}
              className="group p-8 bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 border-2 border-transparent hover:border-sky-500"
            >
              <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <FileText className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">文件/文字导入</h3>
              <p className="text-gray-600">
                上传文件或直接粘贴文字（支持 JSON/文本）
              </p>
            </button>

            <button
              onClick={() => setImportMethod('link')}
              className="group p-8 bg-white rounded-2xl shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 border-2 border-transparent hover:border-emerald-500"
            >
              <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <LinkIcon className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">链接导入</h3>
              <p className="text-gray-600">
                通过小红书、马蜂窝等平台链接导入
              </p>
            </button>
          </div>
        )}

        {/* Import Form */}
        {importMethod && (
          <div className="bg-white rounded-2xl shadow-lg p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">
                {importMethod === 'file' ? '文件导入' : '链接导入'}
              </h2>
              <button
                onClick={() => {
                  setImportMethod(null);
                  setImportText('');
                  setImportUrl('');
                  setResult(null);
                  setPreviewRaw(null);
                  setPreviewParsed(null);
                }}
                className="text-gray-600 hover:text-gray-900 transition-colors"
              >
                返回
              </button>
            </div>

            {importMethod === 'file' && (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-sky-500 transition-colors">
                  <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <label className="cursor-pointer">
                    <span className="text-sky-600 font-semibold hover:text-sky-700">
                      点击上传文件
                    </span>
                    <input
                      type="file"
                      accept=".json,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  <p className="text-sm text-gray-500 mt-2">
                    支持 JSON/文本文件；也可在下方粘贴文字
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    粘贴或输入文字（可选）
                  </label>
                  <textarea
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="请粘贴原始内容或输入文字，支持 JSON/Markdown/纯文本"
                    rows={10}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent font-mono text-sm"
                  />
                </div>
              </div>
            )}

            {importMethod === 'link' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    粘贴链接
                  </label>
                  <input
                    type="url"
                    value={importUrl}
                    onChange={(e) => setImportUrl(e.target.value)}
                    placeholder="https://www.xiaohongshu.com/..."
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    支持：小红书、马蜂窝、携程等平台
                  </p>
                </div>
              </div>
            )}

            {/* 生成预览按钮 */}
            <div className="mt-6 flex items-center justify-end">
              <button
                onClick={handleImport}
                disabled={loading || (importMethod === 'file' ? !importText.trim() : !importUrl.trim())}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-semibold disabled:opacity-50 hover:shadow-md hover:scale-[1.01] transition-all"
              >
                {loading ? '生成预览中…' : '生成预览'}
              </button>
            </div>
          </div>
        )}

        {/* 预览区 */}
        {previewParsed && (
          <div className="mt-8 bg-white rounded-2xl shadow-lg p-8 border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">预览行程</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setPreviewRaw(null);
                    setPreviewParsed(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  清除预览
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-semibold hover:shadow-md"
                >
                  保存为行程
                </button>
              </div>
            </div>

            {/* 目的地概览 */}
            {previewParsed.destinations?.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {previewParsed.destinations.map((d: any, idx: number) => (
                  <div key={idx} className="p-4 rounded-xl border border-gray-200">
                    <div className="text-lg font-semibold text-gray-900">{d.city}</div>
                    <div className="text-sm text-gray-500">{d.dates}</div>
                    {d.highlights?.length > 0 && (
                      <div className="mt-2 text-sm text-gray-700">亮点：{d.highlights.join('、')}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 每日安排 */}
            {previewParsed.schedule?.length > 0 && (
              <div className="space-y-6">
                {previewParsed.schedule.map((day: any) => (
                  <div key={day.day} className="rounded-xl border border-gray-200">
                    <div className="px-4 py-3 bg-gray-50 rounded-t-xl flex items-center justify-between">
                      <div className="font-semibold text-gray-900">第 {day.day} 天 · {day.city}</div>
                      <div className="text-sm text-gray-500">{day.date}</div>
                    </div>
                    <div className="p-4 space-y-2">
                      {day.activities.map((a: any, i: number) => (
                        <div key={i} className="flex items-start gap-3">
                          <div className="min-w-[64px] text-sm text-gray-600">{a.time}</div>
                          <div className="flex-1">
                            <div className="text-gray-900">{a.title}</div>
                            {a.tags?.length > 0 && (
                              <div className="text-xs text-gray-500">{a.tags.join(' / ')}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 原始文本折叠区 */}
            {previewRaw && (
              <details className="mt-6">
                <summary className="cursor-pointer text-sm text-gray-600">查看原始文本</summary>
                <pre className="mt-2 p-3 bg-gray-50 rounded-lg text-xs text-gray-700 whitespace-pre-wrap">{previewRaw}</pre>
              </details>
            )}
          </div>
        )}

        {/* 结果反馈 */}
        {result && (
          <div className={`mt-6 p-3 rounded-lg flex items-center gap-2 ${result.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {result.success ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span className="text-sm">{result.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
