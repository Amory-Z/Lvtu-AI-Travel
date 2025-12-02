import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, Loader2, Sparkles, ArrowLeft, Check, MapPin, DollarSign, Calendar } from 'lucide-react';
import { supabase, type Trip } from '../lib/supabase';
import { parseMarkdown } from '../utils/markdown';
import { parseMarkdownItinerary } from '../utils/itineraryParser';
import LiveTripOverview from '../components/LiveTripOverview';
import { fetchMultiSourceImages, getAttractionImageUrl } from '../utils/imageHelper';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

type PlanningStage = 'initial' | 'route_selection' | 'detail_planning' | 'completed';

export default function TripPlanning() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [stage, setStage] = useState<PlanningStage>('initial');
  const [streamingMessage, setStreamingMessage] = useState('');
  const [parsedItinerary, setParsedItinerary] = useState<{destinations: any[], schedule: any[]}>({destinations: [], schedule: []});
  const [displaySchedule, setDisplaySchedule] = useState<any[]>([]);
  const [isRevealing, setIsRevealing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const imageCacheRef = useRef<Record<string, string[]>>({});
  // 新增：流式输出模式开关
  const [streamMode, setStreamMode] = useState(true);
  const [genProgress, setGenProgress] = useState<{ active: boolean; percent: number; label: string }>({ active: false, percent: 0, label: '' });

  const startProgress = (label: string) => setGenProgress({ active: true, percent: 5, label });
  const updateProgress = (percent: number, label?: string) => setGenProgress((p) => ({ active: true, percent, label: label ?? p.label }));
  const finishProgress = () => setGenProgress({ active: false, percent: 100, label: '' });

  // New state for the creation form
  const [destination, setDestination] = useState('');
  const [duration, setDuration] = useState(7);
  const [budget, setBudget] = useState(5000);
  const [season, setSeason] = useState('春季');
  const [preferences, setPreferences] = useState({
    nature: 33,
    food: 100,
    culture: 34
  });
  // 新增：是否首次到访与其他要求
  const [firstTimeVisit, setFirstTimeVisit] = useState<'是' | '不是' | '团队中有人第一次去'>('是');
  const [otherRequirements, setOtherRequirements] = useState<string>('');
  // 新增：trip-planner 阶段状态
  const [routeOptions, setRouteOptions] = useState<RouteOption[] | null>(null);
  const [initialRationale, setInitialRationale] = useState<string>('');
  const [selectedRoute, setSelectedRoute] = useState<'A' | 'B' | null>(null);
  const [finalPlan, setFinalPlan] = useState<FinalPlanResponse | null>(null);

  const [selectedActivity, setSelectedActivity] = useState<any | null>(null);
  const [placeDetail, setPlaceDetail] = useState<any | null>(null);
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  // 评论区状态
  const [placeComments, setPlaceComments] = useState<PlaceComment[]>([]);
  const [newPlaceComment, setNewPlaceComment] = useState<string>('');
  const [loadingComments, setLoadingComments] = useState<boolean>(false);

  const fetchPlaceDetail = async (name: string, city?: string) => {
    try {
      setLoadingPlace(true);
      setPlaceError(null);
      setPlaceDetail(null);
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/place-scraper`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          apikey: `${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ name, city }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'place-scraper failed');
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'scraper returned error');
      setPlaceDetail(data.data);
    } catch (err: any) {
      setPlaceError(err.message || '无法获取地点详情');
    } finally {
      setLoadingPlace(false);
    }
  };

  const handleActivityClick = (activity: any, context: { day: any; index: number }) => {
    setSelectedActivity({ activity, context });
    const city = context?.day?.city || trip?.destination;
    const name = activity.title || activity.location || '';
    if (name) fetchPlaceDetail(name, city);
  };

  // 加载地点评论
  const loadPlaceComments = async (placeName: string, tripId?: string | null, city?: string | null) => {
    if (!placeName) return;
    setLoadingComments(true);
    try {
      const { data, error } = await supabase
        .from('place_comments')
        .select('id, user_id, trip_id, place_name, city, content, created_at, user_profiles:profiles(*)')
        .eq('place_name', placeName)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPlaceComments((data || []) as any);
    } catch (e) {
      console.error('loadPlaceComments error', e);
    } finally {
      setLoadingComments(false);
    }
  };

  // 提交评论
  const submitPlaceComment = async () => {
    if (!selectedActivity || !newPlaceComment.trim()) return;
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) {
      alert('请先登录再发表评论');
      return;
    }
    const placeName = selectedActivity.activity?.title || '';
    const city = selectedActivity.context?.day?.city || null;
    try {
      const { error } = await supabase
        .from('place_comments')
        .insert({
          user_id: user.id,
          trip_id: trip?.id || null,
          place_name: placeName,
          city,
          content: newPlaceComment.trim(),
        });
      if (error) throw error;
      setNewPlaceComment('');
      await loadPlaceComments(placeName, trip?.id || null, city);
    } catch (e) {
      console.error('submitPlaceComment error', e);
      alert('评论提交失败');
    }
  };

  // 在选择活动时加载评论
  useEffect(() => {
    if (selectedActivity?.activity?.title) {
      loadPlaceComments(
        selectedActivity.activity.title,
        trip?.id || null,
        selectedActivity.context?.day?.city || null
      );
    }
  }, [selectedActivity?.activity?.title]);

  useEffect(() => {
    if (id) {
      loadTrip();
    } else {
      setLoading(false);
    }
  }, [id]);

  // 载入输入草稿（本地缓存）
  useEffect(() => {
    if (!id) return;
    try {
      const draft = localStorage.getItem(`trip_${id}_draft`);
      if (draft !== null) {
        setInputMessage(draft);
      }
    } catch (_) {}
  }, [id]);

  // 同步输入草稿到本地缓存
  useEffect(() => {
    if (!id) return;
    try {
      localStorage.setItem(`trip_${id}_draft`, inputMessage);
    } catch (_) {}
  }, [id, inputMessage]);

  useEffect(() => {
    if (shouldAutoScrollRef.current && messagesEndRef.current) {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  }, [messages, streamingMessage]);

  useEffect(() => {
    const full = parsedItinerary.schedule || [];
    if (!full.length) {
      setDisplaySchedule([]);
      setIsRevealing(false);
      return;
    }
    setIsRevealing(true);
    setDisplaySchedule([]);
    let i = 0;
    const total = full.length;
    const stepMs = Math.max(120, Math.min(400, 800 / total));
    const timer = setInterval(() => {
      i++;
      setDisplaySchedule(full.slice(0, i));
      if (i >= total) {
        clearInterval(timer);
        setIsRevealing(false);
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [parsedItinerary.schedule]);

  // Real-time streaming parser with debounce to prevent flickering
  useEffect(() => {
    if (streamingMessage && trip) {
      const hasDayInfo = streamingMessage.match(/第\s*[1-9一二三四五六七八九十\d]+\s*天|Day\s*\d+|D\d+/);
      if (hasDayInfo) {
        // Debounce parsing to reduce flickering
        const timeoutId = setTimeout(() => {
          try {
            const parsed = parseMarkdownItinerary(streamingMessage, trip.duration);
            // Only update if there's actual new content
            if (parsed.destinations.length > 0 || parsed.schedule.length > 0) {
              setParsedItinerary(prev => {
                // Prevent unnecessary re-renders if content hasn't changed
                const hasChanged =
                  prev.destinations.length !== parsed.destinations.length ||
                  prev.schedule.length !== parsed.schedule.length;
                return hasChanged ? parsed : prev;
              });
            }
          } catch (error) {
            // Ignore errors during streaming
          }
        }, 300); // 300ms debounce

        return () => clearTimeout(timeoutId);
      }
    }
  }, [streamingMessage, trip]);

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('trips')
        .insert({
          destination,
          duration,
          budget,
          status: 'draft',
          preferences: {
            nature: preferences.nature,
            food: preferences.food,
            culture: preferences.culture,
            firstTimeVisit,
            otherRequirements: otherRequirements.trim(),
          },
          season,
          is_anonymous: true,
        })
        .select()
        .single();

      if (error || !data) {
        console.error('Error creating trip:', error);
        const localTrip: Trip = {
          id: `local_${Date.now()}`,
          user_id: '',
          destination,
          budget,
          season,
          duration,
          preferences: {
            nature: preferences.nature,
            food: preferences.food,
            culture: preferences.culture,
            firstTimeVisit,
            otherRequirements: otherRequirements.trim(),
          },
          itinerary: {},
          status: 'draft',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as any;

        setTrip(localTrip);
        setStage('initial');
        await startInitialConversation(localTrip as any);
        alert('后端暂时不可用，已启用本地预览模式');
        return;
      }

      localStorage.setItem(`trip_${data.id}_owner`, '1');
      setTrip(data as Trip);
      setStage('initial');
      await startInitialConversation(data as Trip);
    } catch (err) {
      console.error('Error creating trip:', err);
      const localTrip: Trip = {
        id: `local_${Date.now()}`,
        user_id: '',
        destination,
        budget,
        season,
        duration,
        preferences: {
          nature: preferences.nature,
          food: preferences.food,
          culture: preferences.culture,
          firstTimeVisit,
          otherRequirements: otherRequirements.trim(),
        },
        itinerary: {},
        status: 'draft',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as any;
      setTrip(localTrip);
      setStage('initial');
      await startInitialConversation(localTrip as any);
      alert('网络异常，已启用本地预览模式');
    } finally {
      setLoading(false);
    }
  };

  const loadTrip = async () => {
    setLoading(true);
    
    // 读取本地拥有者标记
    const ownerMark = localStorage.getItem(`trip_${id}_owner`);
    
    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      console.error('Error loading trip:', error);
      navigate('/trip-planning');
      return;
    }

    // 匿名访问校验：仅允许在本地拥有者标记存在时访问
    if (data.is_anonymous && !ownerMark) {
      console.error('无权访问此行程');
      navigate('/trip-planning');
      return;
    }

    setTrip(data);

    // 优先从数据库填充阶段；若数据库没有则回退到 initial
    const stageFromDb: PlanningStage = (data.planning_stage as PlanningStage) || 'initial';
    setStage(stageFromDb);

    // 载入已解析行程；若缺失但有原始文本，则本地解析以用于预览
    if (data.parsed_itinerary) {
      setParsedItinerary(data.parsed_itinerary);
    } else if (data.raw_itinerary_text) {
      try {
        const parsed = parseMarkdownItinerary(data.raw_itinerary_text, data.duration);
        setParsedItinerary(parsed);
      } catch (e) {
        console.error('解析 raw_itinerary_text 失败：', e);
      }
    }

    // 加载已有消息（如有）
    if (data.planning_messages && data.planning_messages.length > 0) {
      console.log('Loading existing messages:', data.planning_messages.length);
      setMessages(
        data.planning_messages.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
        }))
      );
    } else {
      // 尝试从本地缓存恢复消息
      try {
        const cached = localStorage.getItem(`trip_${id}_messages`);
        if (cached) {
          const parsedCached: Message[] = JSON.parse(cached).map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp),
          }));
          if (parsedCached.length > 0) {
            setMessages(parsedCached);
            console.log('Loaded messages from local cache');
          }
        }
      } catch (_) {}

      // 当且仅当：没有消息、阶段为 initial、且不存在已生成行程时，才自动开启首轮对话
      const hasItinerary = !!data.parsed_itinerary || !!data.raw_itinerary_text;
      if (!hasItinerary && stageFromDb === 'initial') {
        console.log('No existing messages and no itinerary, starting initial conversation');
        startInitialConversation(data);
      } else {
        console.log('Skip starting conversation: itinerary exists or stage is not initial');
      }
    }

    setLoading(false);
  };

  // 新增：trip-planner 返回类型与路由选项结构
  interface RouteDaySummary {
    day: number;
    city: string;
    summary: string;
    keyStops: string[];
  }

  interface RouteOption {
    id: 'A' | 'B';
    title: string;
    days: RouteDaySummary[];
  }

  interface FinalItineraryActivity {
    time: string;
    title: string;
    details: string;
    costHint?: string;
    transport?: string;
  }

  interface FinalItineraryDay {
    day: number;
    city: string;
    activities: FinalItineraryActivity[];
  }

  interface FinalPlanResponse {
    itinerary: FinalItineraryDay[];
    hotels: Array<{ city: string; name: string; priceRange: string; link: string }>;
    flights: Array<{ from: string; to: string; airline: string; flightNo: string; depart: string; arrive: string; priceHint: string }>;
    reminders: string[];
    packingList: string[];
    weatherClothingAdvice: string;
    notes: string;
  }

  // 评论相关类型
  interface UserProfile {
    id?: string;
    username?: string;
    full_name?: string;
    avatar_url?: string;
  }

  interface PlaceComment {
    id: string;
    user_id: string;
    trip_id?: string | null;
    place_name: string;
    city?: string | null;
    content: string;
    created_at: string;
    user_profiles?: UserProfile | null;
  }

  // removed erroneous global initial message block

const sendMessageToDeepSeek = async (message: string, isSystem: boolean = false, useStream: boolean = true) => {
  // 先准备会话快照，确保包含本次用户消息，避免 setState 异步导致丢失
  let conversationSnapshot = messages as Message[];

  if (!isSystem) {
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: message,
      timestamp: new Date(),
    };

    // 将当前输入加入本地快照
    conversationSnapshot = [...messages, userMessage];

    // 同步到 UI 与数据库
    setMessages((prev) => {
      const updated = [...prev, userMessage];
      supabase.from('trips').update({ planning_messages: updated }).eq('id', id);
      // 本地缓存消息，确保导航返回后立即恢复
      try {
        localStorage.setItem(`trip_${id}_messages`, JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });
    setInputMessage('');
  }

  setSending(true);
  setStreamingMessage('');

  try {
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/deepseek-chat`;
    console.log('Sending to DeepSeek:', { apiUrl, message });

    // 构造会话历史（包含刚刚的用户消息）
    const conversationHistory = conversationSnapshot.map((m) => ({ role: m.role, content: m.content }));

    // 注入会话上下文：沿用之前用户输入的基础信息
    const prefs: any = trip?.preferences || {};
    const firstExp = prefs.firstTimeVisit ? `；是否首次到访：${prefs.firstTimeVisit}` : '';
    const otherReq = prefs.otherRequirements ? `；其他要求：${prefs.otherRequirements}` : '';
    const baseContext = trip
      ? `基础信息：目的地：${trip.destination || '不确定'}；天数：${trip.duration}天；预算：¥${trip.budget}；季节：${(trip as any).season || '未提供'}；偏好：自然${prefs.nature ?? 50}、美食${prefs.cuisine ?? prefs.food ?? 50}、人文${prefs.culture ?? 50}${firstExp}${otherReq}。请严格基于上述背景继续规划，并参考先前对话内容。`
      : '';

    const conversationHistoryWithContext = baseContext
      ? [{ role: 'system', content: baseContext }, ...conversationHistory]
      : conversationHistory;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        conversationHistory: conversationHistoryWithContext,
        stream: useStream,
      }),
    });

    console.log('Response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Supabase request failed', {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      });
      const errorMessage: Message = {
        id: (Date.now() + 2).toString(),
        role: 'assistant',
        content: `抱歉，服务出现错误（${response.status} ${response.statusText}）。请稍后重试。\n\n详情：${errorText}`,
        timestamp: new Date(),
      };
      setMessages((prev) => (isSystem ? [errorMessage] : [...prev, errorMessage]));
      throw new Error(`API Error ${response.status}: ${errorText}`);
    }

    if (useStream) {
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';

      if (!reader) {
        throw new Error('No response body');
      }

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const jsonData = JSON.parse(line.slice(6));
              if (jsonData.content) {
                fullContent += jsonData.content;
                setStreamingMessage(fullContent);
                // Parsing is now handled by useEffect with debounce to prevent flickering
              }
            } catch (e) {
              console.error('Error parsing stream data:', e);
            }
          }
        }
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: fullContent,
        timestamp: new Date(),
      };

      setMessages((prev) => {
        const updatedMessages = isSystem ? [assistantMessage] : [...prev, assistantMessage];

        // Save assistant message and stage to database
        supabase
          .from('trips')
          .update({
            planning_messages: updatedMessages,
            planning_stage: determineStage(fullContent),
          })
          .eq('id', id)
          .then(() => console.log('Messages saved to database'), (err: any) => console.error('Error saving messages:', err));

        // 本地缓存消息
        try {
          localStorage.setItem(`trip_${id}_messages`, JSON.stringify(updatedMessages));
        } catch (_) {}

        return updatedMessages;
      });

      setStreamingMessage('');
      const newStage = determineStage(fullContent);
      setStage(newStage);

      const hasDayInfo = fullContent.match(/第\s*[1-9一二三四五六七八九十]\s*天|Day\s*\d+|D\d+/);
      console.log('AI Response contains day info:', hasDayInfo);

      if (hasDayInfo) {
        console.log('Attempting to parse and save itinerary...');
        await saveStructuredItinerary(fullContent);
      }
    } else {
      // 非流式：一次性返回完整 JSON
      const data = await response.json();
      const content = data?.message || '抱歉，我现在无法生成回复，请稍后再试。';

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content,
        timestamp: new Date(),
      };

      setMessages((prev) => {
        const updatedMessages = isSystem ? [assistantMessage] : [...prev, assistantMessage];

        supabase
          .from('trips')
          .update({
            planning_messages: updatedMessages,
            planning_stage: determineStage(content),
          })
          .eq('id', id)
          .then(() => console.log('Messages saved to database'), (err: any) => console.error('Error saving messages:', err));

        // 本地缓存消息
        try {
          localStorage.setItem(`trip_${id}_messages`, JSON.stringify(updatedMessages));
        } catch (_) {}

        return updatedMessages;
      });

      const newStage = determineStage(content);
      setStage(newStage);

      const hasDayInfo = content.match(/第\s*[1-9一二三四五六七八九十]\s*天|Day\s*\d+|D\d+/);
      if (hasDayInfo) {
        await saveStructuredItinerary(content);
      }
    }
  } catch (error) {
    console.error('Error sending message:', error);
    const errorMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '抱歉，连接AI助手时出现了问题。请稍后再试。',
      timestamp: new Date(),
    };
    setMessages((prev) => isSystem ? [errorMessage] : [...prev, errorMessage]);
  } finally {
    setSending(false);
  }
};

const saveStructuredItinerary = async (aiResponse: string) => {
  if (!trip) {
    console.log('No trip found, cannot save itinerary');
    return;
  }

  try {
    console.log('Parsing AI response with duration:', trip.duration);
    console.log('AI response length:', aiResponse.length);

    const parsed = parseMarkdownItinerary(aiResponse, trip.duration);

    console.log('Parsed itinerary destinations:', parsed.destinations.length);
    console.log('Parsed itinerary schedule days:', parsed.schedule.length);
    console.log('Full parsed data:', JSON.stringify(parsed, null, 2));

    // Update local state immediately for display
    const enriched = await enrichParsedItineraryWithImages(parsed);
    setParsedItinerary(enriched);
    console.log('Local state updated with parsed itinerary (images enriched)');

    await supabase
      .from('trips')
      .update({
        parsed_itinerary: enriched,
        raw_itinerary_text: aiResponse,
        itinerary_generated_at: new Date().toISOString(),
        status: 'planned',
      })
      .eq('id', trip.id);

    // Update local trip state
    setTrip(prev => prev ? {
      ...prev,
      parsed_itinerary: enriched,
      raw_itinerary_text: aiResponse,
      itinerary_generated_at: new Date().toISOString(),
      status: 'planned',
    } : null);

    console.log('Itinerary saved to database');
  } catch (error) {
    console.error('Error saving structured itinerary:', error);
  }
};

const determineStage = (message: string): PlanningStage => {
  if (message.includes('路线') || message.includes('方案') || message.includes('选择')) {
    return 'route_selection';
  }
  if (message.includes('第1天') || message.includes('第一天') || message.includes('行程安排')) {
    return 'detail_planning';
  }
  return 'initial';
};

const handleSendMessage = async () => {
  if (!inputMessage.trim() || sending) return;
  await sendMessageToDeepSeek(inputMessage, false, streamMode);
};

const handleCompleteAsItinerary = async () => {
  if (!trip) return;

  // Update status to completed
  await supabase
    .from('trips')
    .update({
      status: 'planned',
      planning_stage: 'completed',
    })
    .eq('id', id);

  setStage('completed');
  navigate(`/full-itinerary/${id}`);
};

const parseItinerary = (content: string, duration: number) => {
  const days = [];
  for (let i = 1; i <= duration; i++) {
    const dayRegex = new RegExp(`第\\s*${i}\\s*天[：:](.*?)(?=第\\s*${i + 1}\\s*天|$)`, 's');
    const match = content.match(dayRegex);

    if (match) {
      const dayContent = match[1].trim();
      const lines = dayContent.split('\n').filter(line => line.trim());

      days.push({
        day: i,
        location: `第${i}天`,
        activities: lines.slice(0, 5),
        highlights: lines[0] || '精彩体验',
      });
    } else {
      days.push({
        day: i,
        location: `第${i}天`,
        activities: ['待规划'],
        highlights: '精彩体验',
      });
    }
  }
  return days;
};


// === Trip Planner Integration Helpers ===
const getPlannerPreferences = () => {
  const prefs: any = trip?.preferences || {};
  return {
    nature: prefs.nature ?? 50,
    cuisine: prefs.cuisine ?? prefs.food ?? 50,
    culture: prefs.culture ?? 50,
  };
};

const callTripPlanner = async (payload: any) => {
  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/trip-planner`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      'apikey': `${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const txt = await response.text();
    throw new Error(`trip-planner error ${response.status}: ${txt}`);
  }
  const data = await response.json();
  if (!data.success) {
    throw new Error(data.error || 'trip-planner returned failure');
  }
  return data; // { success: true, stage, result }
};

const mapFinalPlanToParsed = (plan: FinalPlanResponse) => {
  // 汇总目的地：按 city 连续天数合并，生成日期标签与亮点
  const itinerary = plan.itinerary || [];
  const destinations: Array<{ city: string; dates: string; description: string; highlights: string[]; image?: string }> = [];
  let currentCity = '';
  let startDay = 0;
  let endDay = 0;
  let cityActivities: string[] = [];

  const flushCity = () => {
    if (!currentCity) return;
    const dates = startDay === endDay ? `第 ${startDay} 天` : `第 ${startDay}-${endDay} 天`;
    const description = `在 ${dates} 于 ${currentCity} 的行程安排`;
    const highlights = cityActivities.slice(0, 4);
    destinations.push({ city: currentCity, dates, description, highlights });
  };

  itinerary.forEach((day) => {
    if (day.city !== currentCity) {
      // flush previous city block
      flushCity();
      currentCity = day.city;
      startDay = day.day;
      endDay = day.day;
      cityActivities = day.activities.map(a => a.title);
    } else {
      endDay = day.day;
      cityActivities.push(...day.activities.map(a => a.title));
    }
  });
  flushCity();

  // 每日详细行程：构造 typed activities
  const schedule = itinerary.map((day) => {
    const activities = day.activities.map((a, idx) => {
      // 简单类型推断
      const t = `${a.title} ${a.details} ${a.transport || ''}`;
      let type: 'arrival' | 'hotel' | 'meal' | 'attraction' | 'activity' | 'transport' = 'activity';
      if (/抵达|到达|出发|集合|机场|航班/.test(t)) type = 'arrival';
      else if (/酒店|入住|check[- ]?in/i.test(t)) type = 'hotel';
      else if (/早餐|午餐|晚餐|早饭|午饭|晚饭|餐厅|美食/.test(t)) type = 'meal';
      else if (/火车|地铁|公交|巴士|出租车|步行|自驾|交通|转乘|航班/.test(t) || a.transport) type = 'transport';
      else if (/景点|博物馆|公园|海滩|地标|观景台|古镇|市集/.test(t)) type = 'attraction';

      return {
        id: `${day.day}-${idx}-${Math.random().toString(36).slice(2,8)}`,
        time: a.time,
        title: a.title,
        description: [a.details, a.costHint, a.transport].filter(Boolean).join(' ｜ '),
        type,
        location: undefined,
        image: undefined,
        tags: [],
      };
    });

    return {
      day: day.day,
      date: '',
      city: day.city,
      activities,
    };
  });

  return { destinations, schedule };
};

// 新增：多源图片注入，限制并发并缓存结果
const enrichParsedItineraryWithImages = async (parsed: { destinations: any[]; schedule: any[] }) => {
  const cache = imageCacheRef.current;

  const limit = (n: number) => {
    let active = 0;
    const queue: (() => void)[] = [];
    const next = () => {
      active--;
      if (queue.length) queue.shift()!();
    };
    return async function<T>(fn: () => Promise<T>): Promise<T> {
      if (active >= n) {
        await new Promise<void>((resolve) => queue.push(resolve));
      }
      active++;
      try {
        const res = await fn();
        return res;
      } finally {
        next();
      }
    };
  };
  const runLimited = limit(4);

  const tryFetch = async (q: string, city?: string): Promise<string | undefined> => {
    const key = `${q.trim()}__${city || ''}`;
    if (cache[key]?.length) return cache[key][0];
    const { urls } = await fetchMultiSourceImages(q, city, 3);
    if (urls?.length) {
      cache[key] = urls;
      return urls[0];
    }
    return undefined;
  };

  // 克隆结构，避免直接变更原 state
  const dests = parsed.destinations.map(d => ({ ...d }));
  const sched = parsed.schedule.map(day => ({
    ...day,
    activities: day.activities.map((a: any) => ({ ...a })),
  }));

  await Promise.all([
    // 目的地图片
    ...dests.map(d => runLimited(async () => {
      const url = await tryFetch(d.city, d.city);
      if (url) d.image = url;
    })),
    // 景点图片
    ...sched.flatMap(day =>
      day.activities
        .filter((a: any) => a.type === 'attraction')
        .map((a: any) => runLimited(async () => {
          const url = await tryFetch(a.title, day.city);
          if (url) {
            a.image = url;
          } else if (!a.image) {
            a.image = getAttractionImageUrl(a.title, day.city);
          }
        }))
    ),
  ]);

  return { destinations: dests, schedule: sched };
};

// 确认路线并生成最终行程（含图片注入）
const handleConfirmRouteSelection = async () => {
  if (!trip || !selectedRoute) return;
  setSending(true);
  startProgress('正在生成详细行程');
  try {
    const payload = {
      stage: 'final',
      destination: trip.destination && trip.destination !== '不确定' ? trip.destination : undefined,
      budget: trip.budget,
      duration: { value: trip.duration, unit: '天' },
      preferences: getPlannerPreferences(),
      context: { routeChoice: selectedRoute },
    };
    updateProgress(25, '正在请求AI生成');
    const data = await callTripPlanner(payload);
    updateProgress(60, '已获取AI规划，正在解析');
    const plan: FinalPlanResponse = data.result;
    setFinalPlan(plan);

    const assistantMessage: Message = {
      id: (Date.now() + 3).toString(),
      role: 'assistant',
      content: '已根据你的路线选择生成了详细行程规划。右侧概览已更新，你可以点击下方“确认行程并查看详情”。',
      timestamp: new Date(),
    };
    setMessages((prev: Message[]) => {
      const updated = [...prev, assistantMessage];
      supabase.from('trips').update({ planning_messages: updated, planning_stage: 'detail_planning' }).eq('id', id);
      try {
        localStorage.setItem(`trip_${id}_messages`, JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });

    const parsed = mapFinalPlanToParsed(plan);
    updateProgress(75, '正在注入图片与资源');
    const enriched = await enrichParsedItineraryWithImages(parsed);
    setParsedItinerary(enriched);

    await supabase
      .from('trips')
      .update({
        parsed_itinerary: enriched,
        raw_itinerary_text: JSON.stringify(plan),
        itinerary_generated_at: new Date().toISOString(),
        status: 'planned',
        planning_stage: 'detail_planning',
      })
      .eq('id', id);

    setStage('detail_planning');
    updateProgress(95, '正在保存与更新界面');
    updateProgress(100, '完成');
    setTimeout(() => finishProgress(), 400);
  } catch (e) {
    console.error(e);
    const errorMessage: Message = {
      id: (Date.now() + 4).toString(),
      role: 'assistant',
      content: '抱歉，生成详细行程时出现问题，请稍后重试。',
      timestamp: new Date(),
    };
    setMessages((prev: Message[]) => [...prev, errorMessage]);
  } finally {
    setSending(false);
  }
};

const startInitialConversation = async (tripData: Trip) => {
  try {
    startProgress('正在生成候选路线');
    const prefs = (tripData.preferences || {}) as any;
    const payloadBase = {
      budget: tripData.budget,
      duration: { value: tripData.duration, unit: '天' },
      preferences: {
        nature: prefs.nature ?? 50,
        cuisine: prefs.cuisine ?? prefs.food ?? 50,
        culture: prefs.culture ?? 50,
      },
    };

    if (tripData.destination && tripData.destination !== '不确定') {
      // 直接进入 initial 阶段，返回 A/B 路线供选择
      updateProgress(20, '正在请求AI生成');
      const data = await callTripPlanner({
        stage: 'initial',
        destination: tripData.destination,
        ...payloadBase,
        context: {
          firstTimeVisit: prefs.firstTimeVisit,
          otherRequirements: prefs.otherRequirements,
        },
      });
      updateProgress(65, '已获取候选路线，正在解析');
      const result = data.result as { routes: RouteOption[]; rationale: string };
      setRouteOptions(result.routes);
      setInitialRationale(result.rationale);
      setStage('route_selection');

      // 注入一条结构化的助手消息，便于在消息流中查看
      const summaryLines = result.routes.map(r => `路线${r.id}：${r.title}\n` + r.days.map(d => `- 第${d.day}天 · ${d.city}：${d.summary}`).join('\n')).join('\n\n');
      const assistantMessage: Message = {
        id: (Date.now() + 2).toString(),
        role: 'assistant',
        content: `我为你准备了两条候选路线，结合季节/天气与平台口碑做了权衡：\n\n${summaryLines}\n\n说明：${result.rationale}\n\n请在下方选择路线 A 或 B，并点击“生成详细行程”。`,
        timestamp: new Date(),
      };
      setMessages(prev => {
        const updated = [assistantMessage];
        supabase.from('trips').update({ planning_messages: updated, planning_stage: 'route_selection' }).eq('id', id);
        try {
          localStorage.setItem(`trip_${id}_messages`, JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });
      updateProgress(100, '完成');
      setTimeout(() => finishProgress(), 400);
    } else {
      // 目的地不确定，进入 start 阶段，返回目的地建议与追问
      updateProgress(20, '正在请求AI生成');
      const data = await callTripPlanner({
        stage: 'start',
        unknownDestination: true,
        ...payloadBase,
        context: {
          firstTimeVisit: prefs.firstTimeVisit,
          otherRequirements: prefs.otherRequirements,
        },
      });
      updateProgress(65, '已获取目的地建议，正在解析');
      const result = data.result as any;
      const suggestions: Array<any> = result.suggestedDestinations || [];
      const questions: Array<any> = result.followUpQuestions || [];
      const text = [
        '你暂未确定目的地。我给出以下 3 个建议：',
        ...suggestions.map((s: any, idx: number) => `${idx + 1}. ${s.name}（亮点：${(s.highlights || []).join('、')}）\n缘由：${s.why}`),
        '',
        '为更精准规划，请回答：',
        ...questions.map((q: any) => `- ${q.question} 备选：${(q.options || []).join(' / ')}`),
      ].join('\n');
      const assistantMessage: Message = {
        id: (Date.now() + 2).toString(),
        role: 'assistant',
        content: text,
        timestamp: new Date(),
      };
      setMessages(prev => {
        const updated = [assistantMessage];
        supabase.from('trips').update({ planning_messages: updated, planning_stage: 'initial' }).eq('id', id);
        try {
          localStorage.setItem(`trip_${id}_messages`, JSON.stringify(updated));
        } catch (_) {}
        return updated;
      });
      setStage('initial');
      updateProgress(100, '完成');
      setTimeout(() => finishProgress(), 400);
    }
  } catch (err) {
    console.error('Failed to start initial conversation:', err);
    const errorMessage: Message = {
      id: (Date.now() + 5).toString(),
      role: 'assistant',
      content: '抱歉，初始化规划时出现问题，请稍后重试。',
      timestamp: new Date(),
    };
    setMessages([errorMessage]);
    finishProgress();
  }
};

if (!trip) {
  return (
    <div className="min-h-screen pt-16 bg-gray-50 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-sky-100 rounded-xl flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-sky-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">创建你的专属行程</h1>
            <p className="text-gray-600">让AI为你规划完美旅程</p>
          </div>
        </div>

        <form onSubmit={handleCreateTrip} className="space-y-6">
          {/* 目的地 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              目的地
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="输入城市名称，如：上海"
              className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
              required
            />
          </div>

          {/* 预算 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              预算（元）
            </label>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              min={0}
              step={100}
              className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
              required
            />
          </div>

          {/* 季节 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              季节
            </label>
            <select
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                required
              >
                <option value="春季">春季</option>
                <option value="夏季">夏季</option>
                <option value="秋季">秋季</option>
                <option value="冬季">冬季</option>
              </select>
          </div>

          {/* 行程时长 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              行程时长
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                min={1}
                max={30}
                className="flex-1 px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all"
                required
              />
              <div className="flex">
                <button
                  type="button"
                  className={`px-4 py-2 border border-gray-300 ${
                    true ? 'bg-sky-500 text-white' : 'text-gray-700'
                  } rounded-l-xl transition-colors`}
                >
                  天
                </button>
                <button
                  type="button"
                  className={`px-4 py-2 border-t border-b border-r border-gray-300 ${
                    false ? 'bg-sky-500 text-white' : 'text-gray-700'
                  } rounded-r-xl transition-colors`}
                >
                  周
                </button>
              </div>
            </div>
          </div>

          {/* 旅行偏好 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-4">
              旅行偏好
            </label>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-2">
                  <span>自然风光</span>
                  <span>33%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={preferences.nature}
                  onChange={(e) => setPreferences(prev => ({ ...prev, nature: Number(e.target.value) }))}
                  className="w-full accent-sky-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-2">
                  <span>美食探索</span>
                  <span>{preferences.food}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={preferences.food}
                  onChange={(e) => setPreferences(prev => ({ ...prev, food: Number(e.target.value) }))}
                  className="w-full accent-sky-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-gray-600 mb-2">
                  <span>人文历史</span>
                  <span>{preferences.culture}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={preferences.culture}
                  onChange={(e) => setPreferences(prev => ({ ...prev, culture: Number(e.target.value) }))}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-sky-500 to-emerald-500 text-white font-semibold py-4 rounded-xl hover:from-sky-600 hover:to-emerald-600 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>创建中...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <Sparkles className="w-5 h-5" />
                <span>生成我的行程</span>
              </div>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

const hasGeneratedPlan = parsedItinerary.destinations.length > 0 || parsedItinerary.schedule.length > 0;
const canViewFull = hasGeneratedPlan;

return (
    <div className="min-h-screen pt-16 bg-gray-50">
      <div className="h-[calc(100vh-64px)] flex">
        {/* Left Panel - Chat */}
        <div className="w-[450px] bg-white border-r border-gray-200 flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-gray-600 hover:text-sky-600 mb-4 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm font-medium">返回首页</span>
            </button>

          <h1 className="text-xl font-bold text-gray-900 mb-2">
            {trip.destination && trip.destination !== '不确定'
              ? `${trip.destination}之旅`
              : '探索未知目的地'}
          </h1>

          <div className="flex flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-1 text-gray-600">
              <Calendar className="w-3 h-3" />
              <span>{trip.duration} 天</span>
            </div>
            <div className="flex items-center gap-1 text-gray-600">
              <DollarSign className="w-3 h-3" />
              <span>¥{trip.budget.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                  message.role === 'user'
                    ? 'bg-sky-500 text-white'
                    : 'bg-gray-100 text-gray-800'
                }`}
              >
                {message.role === 'assistant' ? (
                  <div
                    className="prose prose-sm max-w-none prose-headings:text-gray-900 prose-headings:mt-3 prose-headings:mb-2 prose-p:text-gray-700 prose-p:my-2 prose-strong:text-gray-900 prose-ul:text-gray-700 prose-ul:my-2 prose-ol:text-gray-700 prose-ol:my-2 prose-li:my-1"
                    dangerouslySetInnerHTML={{ __html: parseMarkdown(message.content) }}
                  />
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
                <p className={`text-xs mt-2 ${
                  message.role === 'user' ? 'text-sky-100' : 'text-gray-500'
                }`}>
                  {message.timestamp.toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
            </div>
          ))}
          {streamingMessage && (
            <div className="flex justify-start">
              <div className="max-w-[80%] bg-gray-100 text-gray-800 rounded-2xl px-4 py-3 min-h-[100px]">
                <div
                  className="prose prose-sm max-w-none prose-headings:text-gray-900 prose-headings:mt-3 prose-headings:mb-2 prose-p:text-gray-700 prose-p:my-2 prose-strong:text-gray-900 prose-ul:text-gray-700 prose-ul:my-2 prose-ol:text-gray-700 prose-ol:my-2 prose-li:my-1"
                  dangerouslySetInnerHTML={{ __html: parseMarkdown(streamingMessage) }}
                />
                <div className="flex items-center gap-2 mt-3">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                  <span className="text-xs text-gray-500">生成中...</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-gray-100 p-4 sticky bottom-0 bg-white z-10">
          {genProgress.active && (
            <div className="mb-3">
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                <span>{genProgress.label}</span>
                <span className="ml-auto">{Math.min(100, Math.max(0, Math.round(genProgress.percent)))}%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded">
                <div
                  className="h-2 bg-gradient-to-r from-sky-500 to-emerald-500 rounded"
                  style={{ width: `${Math.min(100, Math.max(0, genProgress.percent))}%` }}
                />
              </div>
            </div>
          )}
          {stage === 'detail_planning' && (
            <button
              onClick={handleCompleteAsItinerary}
              className="w-full mb-3 bg-green-500 hover:bg-green-600 text-white rounded-xl py-3 font-medium transition-colors flex items-center justify-center gap-2"
            >
              <Check className="w-5 h-5" />
              确认行程并查看详情
            </button>
          )}

          {stage === 'route_selection' && routeOptions && (
            <div className="mb-3 p-3 border border-sky-200 rounded-xl bg-sky-50 max-h-[60vh] overflow-y-auto">
              <p className="text-sm text-gray-700 mb-2">请在下方选择路线：</p>
              <div className="space-y-2">
                {routeOptions.map((route) => (
                  <label key={route.id} className={`block p-3 rounded-lg border ${selectedRoute === route.id ? 'border-sky-500 bg-white' : 'border-gray-200 bg-white'} cursor-pointer`}>
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="routeChoice"
                        checked={selectedRoute === route.id}
                        onChange={() => setSelectedRoute(route.id)}
                      />
                      <span className="text-sm font-medium">路线{route.id}：{route.title}</span>
                    </div>
                    <ul className="mt-2 text-xs text-gray-600 list-disc list-inside">
                      {route.days.map(d => (
                        <li key={d.day}>第{d.day}天 · {d.city}：{d.summary}</li>
                      ))}
                    </ul>
                  </label>
                ))}
              </div>
              {initialRationale && (
                <p className="mt-2 text-xs text-gray-500">说明：{initialRationale}</p>
              )}
              <button
                onClick={handleConfirmRouteSelection}
                disabled={!selectedRoute || sending}
                className="mt-3 w-full bg-sky-500 hover:bg-sky-600 disabled:bg-gray-300 text-white rounded-xl py-2 text-sm"
              >
                生成详细行程
              </button>
            </div>
          )}

          <div className="flex gap-2">
            {/* 流式模式开关 */}
            <label className="flex items-center gap-2 text-xs text-gray-600">
              <input
                type="checkbox"
                checked={streamMode}
                onChange={(e) => setStreamMode(e.target.checked)}
              />
              <span>流式输出</span>
            </label>
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
              placeholder="输入您的需求或选择..."
              className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:border-sky-400 transition-colors bg-white text-gray-900 placeholder-gray-500 caret-sky-500"
              disabled={sending}
            />
            <button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || sending}
              className="bg-sky-500 hover:bg-sky-600 disabled:bg-gray-300 text-white rounded-xl px-6 transition-colors flex items-center gap-2"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Panel - Live Trip Overview */}
      <div className="flex-1 flex gap-4">
        <div className="flex-1 bg-white border-l border-gray-200 shadow-sm rounded-xl p-4 overflow-y-auto">
          {isRevealing && (
            <div className="mb-2 flex items-center gap-2 text-xs text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
              <span>正在逐步填充每日安排...</span>
            </div>
          )}
          {!selectedActivity ? (
            <LiveTripOverview
              tripId={trip.id}
              title={trip.destination && trip.destination !== '不确定'
                ? `${trip.destination}之旅`
                : '精彩旅程规划中'}
              dateRange={`${trip.duration} 天行程`}
              destinations={parsedItinerary.destinations}
              schedule={displaySchedule}
              totalCost={trip.budget}
              flightCount={parsedItinerary.destinations.length > 1 ? parsedItinerary.destinations.length - 1 : undefined}
              hotelNights={trip.duration - 1}
              canViewFull={canViewFull}
              onActivityClick={handleActivityClick}
              progressive={isRevealing}
              progressSpeedMs={120}
            />
          ) : (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h4 className="text-lg font-bold text-gray-900">{selectedActivity.activity.title}</h4>
                  <p className="text-xs text-gray-500">{selectedActivity.context.day.city} · {selectedActivity.activity.time}</p>
                </div>
                <button
                  onClick={() => setSelectedActivity(null)}
                  className="px-3 py-1.5 text-sm rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  返回概览
                </button>
              </div>

              {loadingPlace && (
                <div className="text-sm text-gray-600">正在获取地点详情...</div>
              )}
              {placeError && (
                <div className="text-sm text-red-600">{placeError}</div>
              )}

              {placeDetail && (
                <div className="space-y-4">
                  {/* Baidu Baike summary */}
                  {placeDetail.sources?.baidu_baike?.summary && (
                    <div className="bg-sky-50 border border-sky-200 rounded-lg p-3">
                      <div className="text-xs text-sky-700 font-semibold mb-1">百度百科简介</div>
                      <p className="text-sm text-gray-800">{placeDetail.sources.baidu_baike.summary}</p>
                      {placeDetail.sources.baidu_baike.url && (
                        <a href={placeDetail.sources.baidu_baike.url} target="_blank" rel="noreferrer" className="text-xs text-sky-600 hover:text-sky-700">查看来源</a>
                      )}
                    </div>
                  )}

                  {/* Amap detail */}
                  {placeDetail.sources?.amap?.detail && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                      <div className="text-xs text-emerald-700 font-semibold mb-1">高德地图信息</div>
                      <div className="text-sm text-gray-800 space-y-1">
                        <div>地址：{placeDetail.sources.amap.detail.address}</div>
                        <div>电话：{placeDetail.sources.amap.detail.tel || '暂无'}</div>
                        <div>开放时间：{placeDetail.sources.amap.detail.opentime || '未知'}</div>
                        <div>评分：{placeDetail.sources.amap.detail.rating || '暂无'}</div>
                      </div>
                    </div>
                  )}

                  {/* 评论区 */}
                  <div className="space-y-2">
                    <h5 className="text-sm font-semibold text-gray-800">评论</h5>
                    {/* 发表评论 */}
                    <div className="space-y-2">
                      <textarea
                        value={newPlaceComment}
                        onChange={(e) => setNewPlaceComment(e.target.value)}
                        placeholder="添加评论..."
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={submitPlaceComment}
                          className="px-4 py-2 text-sm bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors"
                        >
                          提交评论
                        </button>
                      </div>
                    </div>

                    {/* 评论列表 */}
                    <div className="space-y-2">
                      {loadingComments ? (
                        <div className="text-sm text-gray-600">正在加载评论...</div>
                      ) : (
                        placeComments.length === 0 ? (
                          <div className="text-xs text-gray-500">暂无评论，快来抢沙发吧～</div>
                        ) : (
                          <ul className="space-y-2">
                            {placeComments.map((c) => (
                              <li key={c.id} className="bg-white border border-gray-200 rounded-lg p-3">
                                <div className="text-xs text-gray-500 mb-1">
                                  {c.user_profiles?.full_name || c.user_profiles?.username || '用户'} · {new Date(c.created_at).toLocaleString()}
                                </div>
                                <p className="text-sm text-gray-800 whitespace-pre-wrap">{c.content}</p>
                              </li>
                            ))}
                          </ul>
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  </div>
  );
};
