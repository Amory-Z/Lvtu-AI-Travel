import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Link as LinkIcon, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { parseMarkdownItinerary } from '../utils/itineraryParser';

type ImportMethod = 'file' | 'link';

export default function ImportTripInline() {
  const navigate = useNavigate();
  const [importMethod, setImportMethod] = useState<ImportMethod>('file');
  const [importText, setImportText] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  // 新增：Coze 配置（优先取环境变量，回退到用户提供的值）
  const COZE_PAT = import.meta.env.VITE_COZE_PAT || 'pat_HXbA1xcxEd0bBT5LrHOHdw1Xu5mL3sqjf6lhWgO28ems6e9OLYitvn06ggKwfO48';
  const COZE_BOT_ID = import.meta.env.VITE_COZE_BOT_ID || '7561398003488358443';
  const COZE_USER_ID = import.meta.env.VITE_COZE_USER_ID || '123456789';

  // 统一封装调用 Coze Chat v3
  const callCoze = async (content: string): Promise<string> => {
    const apiUrl = 'https://api.coze.cn/v3/chat';
    const payload = {
      bot_id: COZE_BOT_ID,
      user_id: COZE_USER_ID,
      stream: false,
      auto_save: true,
      additional_messages: [
        { role: 'user', content }
      ],
    } as any;

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${COZE_PAT}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Coze API 调用失败：${res.status} ${res.statusText}\n${txt}`);
    }

    const json = await res.json().catch(async () => ({ raw: await res.text() }));
    const answer = json?.answer || json?.messages?.[0]?.content || json?.data?.[0]?.content || json?.raw || JSON.stringify(json);
    return typeof answer === 'string' ? answer : JSON.stringify(answer);
  };

  const callDeepSeek = async (content: string): Promise<string> => {
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/deepseek-chat`;
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: content, conversationHistory: [], stream: false }),
    });
    if (!res.ok) throw new Error(`DeepSeek API 调用失败：${res.status} ${res.statusText}`);
    const json = await res.json();
    return json?.message || '';
  };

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
      let cozeInput = '';
      let duration = 3;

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
        try { const json = JSON.parse(importText); duration = json?.duration || 3; } catch {}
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
          '- 每个活动一行，使用项目符号，例如："- 09:00 天安门广场打卡" 或 "- 全天 自由活动"',
          '- 保留具体地名与顺序，不输出解释或额外说明',
          '',
          '链接：',
          importUrl,
        ].join('\n');
      }

      let cozeAnswer = '';
      try {
        cozeAnswer = await callCoze(cozeInput);
      } catch (_) {
        cozeAnswer = await callDeepSeek(cozeInput);
      }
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
          setResult({ success: true, message: '预览生成成功！请确认后保存为行程。' });
        } else {
          setResult({ success: false, message: '解析失败，请更换文本或链接重试' });
        }
      } else {
        setResult({ success: true, message: '预览生成成功！请确认后保存为行程。' });
      }

      // 页面上展示由父层或当前组件负责，这里只更新结果提示
    } catch (error: any) {
      console.error('Inline import error:', error);
      const msg = error?.message || '导入失败，请稍后重试';
      setResult({ success: false, message: msg });
    }

    setLoading(false);
  };

  return (
    <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-100">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 flex items-center justify-center text-white shadow-sm">
          <Upload className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-bold text-gray-900">导入行程</h3>
      </div>
      <p className="text-gray-600 mb-6">直接在首页上传文件导入你的计划。</p>

      {/* 方法切换 */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => setImportMethod('file')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border transition-all ${importMethod === 'file' ? 'bg-sky-50 border-sky-400 text-sky-700 shadow-sm' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}
        >
          <FileText className="w-4 h-4" /> 文件导入
        </button>
        <button
          onClick={() => setImportMethod('link')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border transition-all ${importMethod === 'link' ? 'bg-emerald-50 border-emerald-400 text-emerald-700 shadow-sm' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}
        >
          <LinkIcon className="w-4 h-4" /> 链接导入
        </button>
      </div>

      {/* 文件导入 */}
      {importMethod === 'file' && (
        <div className="space-y-5">
          <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center hover:border-sky-500 transition-colors bg-gray-50/50">
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <label className="cursor-pointer">
              <span className="text-sky-600 font-semibold hover:text-sky-700">点击上传文件</span>
              <input type="file" accept=".json,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
            <p className="text-sm text-gray-500 mt-2">支持 JSON 格式文件</p>
          </div>

          {importText && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">文件内容预览</label>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={8}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent font-mono text-xs"
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="text-xs text-gray-500">
              JSON 格式示例：{"{"}destination: '云南大理', duration: 5{"}"}
            </div>
            <button
              onClick={handleImport}
              disabled={loading || !importText.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-semibold disabled:opacity-50 hover:shadow-md hover:scale-[1.01] transition-all"
            >
              {loading ? '导入中…' : '导入行程'}
            </button>
          </div>
        </div>
      )}

      {/* 链接导入改为可用状态 */}
      {importMethod === 'link' && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">粘贴链接</label>
            <input
              type="url"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="https://www.xiaohongshu.com/..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
          </div>
          <div className="text-sm text-gray-500">例如：小红书、马蜂窝等文章链接</div>
          <button
            onClick={handleImport}
            disabled={loading || !importUrl.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-semibold disabled:opacity-50"
          >
            {loading ? '导入中…' : '导入行程'}
          </button>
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
  );
}
