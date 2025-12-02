import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, MapPin, DollarSign, Calendar, Clock, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface TripModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TripFormData {
  destination: string;
  budget: string;
  season: string;
  duration: string;
  durationType: 'days' | 'weeks';
  preferences: {
    nature: number;
    food: number;
    culture: number;
    // 新增字段
    firstTimeVisit?: '是' | '不是' | '团队中有人第一次去';
    otherRequirements?: string;
  };
}

interface SuggestedDestination {
  name: string;
  why: string;
  highlights: string[];
}

interface FollowUpQuestion {
  id: string;
  type: 'single' | 'multi';
  question: string;
  options: string[];
}

export default function TripModal({ isOpen, onClose }: TripModalProps) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<TripFormData>({
    destination: '',
    budget: '',
    season: '',
    duration: '',
    durationType: 'days',
    preferences: {
      nature: 33,
      food: 33,
      culture: 34,
      firstTimeVisit: undefined,
      otherRequirements: '',
    },
  });

  const [startSuggestions, setStartSuggestions] = useState<SuggestedDestination[]>([]);
  const [followUpQuestions, setFollowUpQuestions] = useState<FollowUpQuestion[]>([]);
  const [selectedDestination, setSelectedDestination] = useState<string>('');
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string[]>>({});
  const [fetchingStartPlan, setFetchingStartPlan] = useState(false);

  if (!isOpen) return null;

  const handlePreferenceChange = (type: keyof TripFormData['preferences'], value: any) => {
    setFormData(prev => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        [type]: value,
      },
    }));
  };

  const seasonZhMap: Record<string, string> = {
    spring: '春',
    summer: '夏',
    autumn: '秋',
    winter: '冬',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const destination = formData.destination.trim();
    const season = formData.season;

    const budgetNum = Number(formData.budget);
    const durationNumRaw = Number(formData.duration);
    const durationDays = durationNumRaw * (formData.durationType === 'weeks' ? 7 : 1);

    if (!Number.isFinite(budgetNum) || budgetNum < 0) {
      alert('请填写有效的预算（非负整数）');
      return;
    }
    if (!Number.isFinite(durationNumRaw) || durationNumRaw <= 0) {
      alert('请填写有效的旅行时长（正整数）');
      return;
    }

    // 当用户“不知道去哪”时，先调用后端函数获取目的地建议与附加问题
    const isUnknownDest = !destination || /不知道|不确定|unknown/i.test(destination);
    if (isUnknownDest) {
      try {
        setFetchingStartPlan(true);
        const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/trip-planner`;
        const preferences = {
          nature: formData.preferences.nature,
          cuisine: formData.preferences.food,
          culture: formData.preferences.culture,
        };
        const payload = {
          stage: 'start',
          budget: Math.round(budgetNum),
          season: seasonZhMap[season] || season,
          duration: { value: Math.round(durationNumRaw), unit: formData.durationType === 'weeks' ? '周' : '天' },
          preferences,
          unknownDestination: true,
          stream: false,
          // 新增：上下文信息
          context: {
            firstTimeVisit: formData.preferences.firstTimeVisit,
            otherRequirements: formData.preferences.otherRequirements,
          },
        };

        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'apikey': `${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const txt = await res.text();
          throw new Error(`获取目的地建议失败：${res.status} ${res.statusText}\n${txt}`);
        }

        const json = await res.json();
        if (!json?.success || !json?.result) {
          throw new Error('服务返回异常，请稍后重试');
        }

        const suggested: SuggestedDestination[] = json.result.suggestedDestinations || [];
        const questions: FollowUpQuestion[] = json.result.followUpQuestions || [];
        if (suggested.length === 0) {
          alert('暂未获得目的地建议，请稍后再试或填写具体目的地');
        }
        setStartSuggestions(suggested);
        setFollowUpQuestions(questions);
        // 保持表单打开，等待用户选择目的地并回答问题
        return;
      } catch (err: any) {
        console.error(err);
        alert(err?.message || '暂时无法获取建议，请稍后重试');
      } finally {
        setFetchingStartPlan(false);
      }
      return;
    }

    // 正常流程：目的地已明确，直接创建行程并跳转
    if (!season) {
      alert('请选择季节');
      return;
    }

    try {
      const { data: newTrip, error } = await supabase
        .from('trips')
        .insert({
          destination,
          budget: Math.round(budgetNum),
          season,
          duration: Math.round(durationDays),
          preferences: formData.preferences,
          status: 'draft',
          is_anonymous: true,
        })
        .select()
        .single();

      if (error) throw error;

      if (newTrip?.id) {
        localStorage.setItem(`trip_${newTrip.id}_owner`, '1');
      }

      onClose();
      if (newTrip) {
        navigate(`/trip-planning/${newTrip.id}`);
      }
    } catch (err: any) {
      console.error('Error creating trip:', err);
      const msg = err?.message || err?.error_description || err?.details || '创建失败，请重试';
      alert(msg);
    }
  };

  const finalizeCreateTrip = async () => {
    // 当存在目的地建议时，用户必须选择一个
    if (startSuggestions.length > 0 && !selectedDestination) {
      alert('请先从建议中选择一个目的地');
      return;
    }

    const destinationFinal = startSuggestions.length > 0 ? selectedDestination : formData.destination.trim();
    const season = formData.season;

    const budgetNum = Number(formData.budget);
    const durationNumRaw = Number(formData.duration);
    const durationDays = durationNumRaw * (formData.durationType === 'weeks' ? 7 : 1);

    try {
      const { data: newTrip, error } = await supabase
        .from('trips')
        .insert({
          destination: destinationFinal,
          budget: Math.round(budgetNum),
          season,
          duration: Math.round(durationDays),
          preferences: formData.preferences,
          status: 'draft',
          is_anonymous: true,
        })
        .select()
        .single();

      if (error) throw error;

      if (newTrip?.id) {
        localStorage.setItem(`trip_${newTrip.id}_owner`, '1');
      }

      onClose();
      if (newTrip) {
        navigate(`/trip-planning/${newTrip.id}`);
      }
    } catch (err: any) {
      console.error('Error creating trip:', err);
      const msg = err?.message || err?.error_description || err?.details || '创建失败，请重试';
      alert(msg);
    }
  };

  const toggleAnswer = (qid: string, opt: string, multi: boolean) => {
    setQuestionAnswers(prev => {
      const current = prev[qid] || [];
      let next: string[];
      if (multi) {
        next = current.includes(opt) ? current.filter(v => v !== opt) : [...current, opt];
      } else {
        next = [opt];
      }
      return { ...prev, [qid]: next };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto animate-scaleIn" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-sky-600 to-emerald-600 text-white px-8 py-6 rounded-t-2xl">
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="flex items-center space-x-3">
            <Sparkles className="w-8 h-8" />
            <div>
              <h2 className="text-2xl font-bold">创建你的专属行程</h2>
              <p className="text-sky-100 text-sm mt-1">告诉我们你的旅行偏好，让AI为你规划完美旅程</p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {/* Destination */}
          <div className="space-y-2">
            <label className="flex items-center space-x-2 text-sm font-semibold text-gray-700">
              <MapPin className="w-4 h-4 text-sky-600" />
              <span>目的地</span>
            </label>
            <input
              type="text"
              value={formData.destination}
              onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
              placeholder="例如：日本东京、云南大理（也可以填‘不知道去哪’让AI推荐目的地）"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all text-gray-900 placeholder-gray-400"
              required
            />
          </div>

          {/* Budget & Season */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-semibold text-gray-700">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>预算（元）</span>
              </label>
              <input
                type="number"
                value={formData.budget}
                onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                placeholder="3000"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all text-gray-900 placeholder-gray-400"
                required
                min="0"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2 text-sm font-semibold text-gray-700">
                <Calendar className="w-4 h-4 text-amber-600" />
                <span>季节</span>
              </label>
              <select
                value={formData.season}
                onChange={(e) => setFormData({ ...formData, season: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all appearance-none bg-white text-gray-900"
                required
              >
                <option value="">选择季节</option>
                <option value="spring">春季</option>
                <option value="summer">夏季</option>
                <option value="autumn">秋季</option>
                <option value="winter">冬季</option>
              </select>
            </div>
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <label className="flex items-center space-x-2 text-sm font-semibold text-gray-700">
              <Clock className="w-4 h-4 text-sky-600" />
              <span>旅行时长</span>
            </label>
            <div className="flex space-x-3">
              <input
                type="number"
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                placeholder="3"
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all text-gray-900 placeholder-gray-400"
                required
                min="1"
              />
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, durationType: 'days' })}
                  className={`px-6 py-2 rounded-md font-medium transition-all ${
                    formData.durationType === 'days'
                      ? 'bg-white text-sky-600 shadow-sm'
                      : 'text-gray-600 hover:text-sky-600'
                  }`}
                >
                  天
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, durationType: 'weeks' })}
                  className={`px-6 py-2 rounded-md font-medium transition-all ${
                    formData.durationType === 'weeks'
                      ? 'bg-white text-sky-600 shadow-sm'
                      : 'text-gray-600 hover:text-sky-600'
                  }`}
                >
                  周
                </button>
              </div>
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-4 pt-4 border-t border-gray-200">
            <h3 className="text-sm font-semibold text-gray-700">旅行偏好</h3>

            {/* Nature */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm text-gray-600 flex items-center space-x-2">
                  <span>🏔️</span>
                  <span>自然风光</span>
                </label>
                <span className="text-sm font-semibold text-sky-600">{formData.preferences.nature}%</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                value={formData.preferences.nature}
                onChange={(e) => handlePreferenceChange('nature', parseInt(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-thumb-sky"
              />
            </div>

            {/* Food */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm text-gray-600 flex items-center space-x-2">
                  <span>🍜</span>
                  <span>美食探索</span>
                </label>
                <span className="text-sm font-semibold text-emerald-600">{formData.preferences.food}%</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                value={formData.preferences.food}
                onChange={(e) => handlePreferenceChange('food', parseInt(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-thumb-emerald"
              />
            </div>

            {/* Culture */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm text-gray-600 flex items-center space-x-2">
                  <span>🏛️</span>
                  <span>人文历史</span>
                </label>
                <span className="text-sm font-semibold text-amber-600">{formData.preferences.culture}%</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                value={formData.preferences.culture}
                onChange={(e) => handlePreferenceChange('culture', parseInt(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-thumb-amber"
              />
            </div>

            {/* 新增：是否首次到访 */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700">是否首次到访该目的地？</label>
              <select
                value={formData.preferences.firstTimeVisit || ''}
                onChange={(e) => handlePreferenceChange('firstTimeVisit', e.target.value as TripFormData['preferences']['firstTimeVisit'])}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all appearance-none bg-white text-gray-900"
              >
                <option value="">选择</option>
                <option value="是">是</option>
                <option value="不是">不是</option>
                <option value="团队中有人第一次去">团队中有人第一次去</option>
              </select>
            </div>

            {/* 新增：其他要求 */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-gray-700">其他要求</label>
              <textarea
                value={formData.preferences.otherRequirements || ''}
                onChange={(e) => handlePreferenceChange('otherRequirements', e.target.value)}
                placeholder="例如：希望住宿更安静、避免过多步行、带孩子需要适合亲子活动等"
                rows={3}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all text-gray-900 placeholder-gray-400"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full mt-8 px-8 py-4 bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-semibold rounded-lg hover:shadow-xl hover:scale-[1.02] transition-all duration-300 flex items-center justify-center space-x-2"
            disabled={fetchingStartPlan}
          >
            <Sparkles className="w-5 h-5" />
            <span>{startSuggestions.length > 0 ? '已获取建议（可在上方选择）' : '生成我的行程'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
