import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, Plane, Hotel, Utensils, Clock, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { parseMarkdownItinerary } from '../utils/itineraryParser';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';

interface Activity {
  id: string;
  time: string;
  title: string;
  description?: string;
  type: 'arrival' | 'hotel' | 'meal' | 'attraction' | 'activity' | 'transport';
  location?: string;
  image?: string;
  tags?: string[];
}

interface DaySchedule {
  day: number;
  date: string;
  city: string;
  activities: Activity[];
}

interface DestinationStop {
  city: string;
  dates: string;
  description: string;
  highlights: string[];
  image?: string;
}

// 新增：酒店与航班信息类型
interface HotelInfo {
  city: string;
  name: string;
  priceRange?: string;
  link?: string;
}

interface FlightInfo {
  from: string;
  to: string;
  airline?: string;
  flightNo?: string;
  depart?: string;
  arrive?: string;
  priceHint?: string;
}

interface Trip {
  id: string;
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  duration: number;
  generated_itinerary: string | null;
  parsed_itinerary: {
    destinations: DestinationStop[];
    schedule: DaySchedule[];
  } | null;
  // 新增：原始 final 结果 JSON 文本
  raw_itinerary_text?: string | null;
}

export default function FullItinerary() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [destinations, setDestinations] = useState<DestinationStop[]>([]);
  const [schedule, setSchedule] = useState<DaySchedule[]>([]);
  // 新增：酒店与航班数据
  const [hotels, setHotels] = useState<HotelInfo[]>([]);
  const [flights, setFlights] = useState<FlightInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const actionLockRef = useRef(false);

  useEffect(() => {
    if (id) {
      loadTrip();
    }
  }, [id]);

  // 当没有任何行程内容时，自动返回首页
  useEffect(() => {
    if (!loading && destinations.length === 0 && schedule.length === 0) {
      navigate('/');
    }
  }, [loading, destinations.length, schedule.length, navigate]);

  // 新增：根据 start_date 计算每日日期
  const computeDates = (baseDateStr: string | undefined, scheduleIn: DaySchedule[]): DaySchedule[] => {
    if (!baseDateStr) return scheduleIn;
    const base = new Date(baseDateStr);
    return scheduleIn.map((d) => {
      const date = new Date(base.getTime() + (d.day - 1) * 24 * 60 * 60 * 1000);
      // 使用 ISO 简单格式 YYYY-MM-DD
      const dateStr = date.toISOString().slice(0, 10);
      return { ...d, date: dateStr };
    });
  };

  const loadTrip = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error loading trip:', error);
      setLoading(false);
      return;
    }

    if (data) {
      setTrip(data);

      console.log('Loaded trip data:', {
        id: data.id,
        has_parsed_itinerary: !!data.parsed_itinerary,
        has_raw_itinerary: !!data.raw_itinerary_text,
        destinations_count: data.parsed_itinerary?.destinations?.length || 0,
        schedule_count: data.parsed_itinerary?.schedule?.length || 0
      });

      // 优先使用 parsed_itinerary，随后补充酒店与航班；并基于 start_date 填充每日日期
      if (data.parsed_itinerary) {
        console.log('Using parsed_itinerary from database');
        setDestinations(data.parsed_itinerary.destinations || []);
        const scheduleRaw = data.parsed_itinerary.schedule || [];
        setSchedule(computeDates(data.start_date, scheduleRaw));
        // 尝试从原始 JSON 中解析酒店与航班
        try {
          const plan = data.raw_itinerary_text ? JSON.parse(data.raw_itinerary_text) : null;
          setHotels(plan?.hotels || []);
          setFlights(plan?.flights || []);
        } catch (_) {
          setHotels([]);
          setFlights([]);
        }
      } else if (data.raw_itinerary_text) {
        console.log('Parsing raw_itinerary_text');
        const parsed = parseMarkdownItinerary(data.raw_itinerary_text, data.duration);
        setDestinations(parsed.destinations);
        setSchedule(computeDates(data.start_date, parsed.schedule));
        // 同样尝试直接按 JSON 解析酒店与航班（若为 JSON 字符串）
        try {
          const plan = JSON.parse(data.raw_itinerary_text);
          setHotels(plan?.hotels || []);
          setFlights(plan?.flights || []);
        } catch (_) {
          setHotels([]);
          setFlights([]);
        }
      } else {
        console.log('No itinerary data found');
        setHotels([]);
        setFlights([]);
      }
    }

    setLoading(false);
  };

  const getActivityIcon = (type: Activity['type']) => {
    switch (type) {
      case 'arrival':
      case 'transport':
        return <Plane className="w-5 h-5" />;
      case 'hotel':
        return <Hotel className="w-5 h-5" />;
      case 'meal':
        return <Utensils className="w-5 h-5" />;
      case 'attraction':
        return <MapPin className="w-5 h-5" />;
      default:
        return <Clock className="w-5 h-5" />;
    }
  };

  const getActivityColor = (type: Activity['type']) => {
    switch (type) {
      case 'arrival':
      case 'transport':
        return 'border-sky-200 bg-sky-50 text-sky-600';
      case 'hotel':
        return 'border-purple-200 bg-purple-50 text-purple-600';
      case 'meal':
        return 'border-orange-200 bg-orange-50 text-orange-600';
      case 'attraction':
        return 'border-emerald-200 bg-emerald-50 text-emerald-600';
      default:
        return 'border-gray-200 bg-gray-50 text-gray-600';
    }
  };

  // 添加/删除与持久化：在组件作用域定义，供按钮调用
  const persistSchedule = async (nextSchedule?: DaySchedule[]) => {
    if (!trip) return;
    try {
      const s = nextSchedule ?? schedule;
      const updatedParsed = {
        ...(trip.parsed_itinerary || { destinations, schedule: [] }),
        schedule: s,
      };
      await supabase
        .from('trips')
        .update({ parsed_itinerary: updatedParsed })
        .eq('id', trip.id);
      setTrip(prev => (prev ? { ...prev, parsed_itinerary: updatedParsed } : prev));
    } catch (e) {
      console.error('更新行程失败', e);
    }
  };

  const addActivity = async (dayIndex: number) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    const time = window.prompt('时间（如 09:00 或 全天）', '全天') || '全天';
    const title = window.prompt('活动标题', '新活动') || '新活动';
    const next = [...schedule];
    const day = next[dayIndex];
    const newAct: Activity = {
      id: `${day.day}-${Date.now()}`,
      time,
      title,
      type: 'activity',
    };
    day.activities = [...day.activities, newAct];
    setSchedule(next);
    await persistSchedule(next);
    actionLockRef.current = false;
  };

  const deleteActivity = async (dayIndex: number, actIndex: number) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    const next = [...schedule];
    next[dayIndex].activities = next[dayIndex].activities.filter((_, i) => i !== actIndex);
    setSchedule(next);
    await persistSchedule(next);
    actionLockRef.current = false;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">加载行程中...</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">未找到行程</p>
          <button
            onClick={() => navigate('/my-trips')}
            className="px-6 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700"
          >
            返回我的行程
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate(`/trip-planning/${id}`)}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="font-medium">返回规划</span>
            </button>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Calendar className="w-4 h-4" />
                <span>{trip.start_date} - {trip.end_date}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-sky-600 to-blue-700 text-white py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center gap-3 mb-4">
            <MapPin className="w-8 h-8" />
            <h1 className="text-4xl font-bold">{trip.title}</h1>
          </div>
          <div className="flex items-center gap-6 text-sky-100">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              <span>{trip.duration} 天行程</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              <span>{destinations.length} 个目的地</span>
            </div>
          </div>
        </div>
      </div>

      {/* Day Quick Nav */}
      {schedule.length > 0 && (
        <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-6 py-2 overflow-x-auto">
            <div className="flex items-center gap-2">
              {schedule.map((d) => (
                <button
                  key={d.day}
                  onClick={() => document.getElementById(`day-${d.day}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="px-3 py-1 text-sm rounded-full bg-gray-100 text-gray-700 hover:bg-sky-100 hover:text-sky-700"
                >
                  D{d.day}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Destinations Overview */}
        {destinations.length > 0 && (
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-8 flex items-center gap-3">
              <div className="w-1 h-10 bg-gradient-to-b from-sky-500 to-blue-600 rounded-full"></div>
              目的地概览
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinations.map((dest, index) => (
                <div
                  key={index}
                  className="bg-white rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 border border-gray-100"
                >
                  {/* Image */}
                  <div className="h-56 relative overflow-hidden">
                    {dest.image ? (
                      <img
                        src={dest.image}
                        alt={dest.city}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        loading="lazy"
                        onError={(e) => handleImageError(e, getDefaultTravelImage())}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center">
                        <MapPin className="w-16 h-16 text-white opacity-50" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
                    <div className="absolute bottom-4 left-4 right-4">
                      <h3 className="text-2xl font-bold text-white mb-1">{dest.city}</h3>
                      <p className="text-sm text-white/90">{dest.dates}</p>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-6">
                    <p className="text-gray-600 mb-4 line-clamp-2">{dest.description}</p>
                    <div className="flex flex-wrap gap-2">
                      {dest.highlights.slice(0, 3).map((highlight, hIdx) => (
                        <span
                          key={hIdx}
                          className="px-3 py-1 bg-sky-50 text-sky-700 text-sm rounded-full border border-sky-200"
                        >
                          {highlight}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 新增：酒店推荐板块 */}
        {hotels.length > 0 && (
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-8 flex items-center gap-3">
              <div className="w-1 h-10 bg-gradient-to-b from-amber-500 to-orange-600 rounded-full"></div>
              推荐酒店
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {hotels.map((h, idx) => (
                <div key={idx} className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-2xl transition-all">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl border border-purple-200 bg-purple-50 text-purple-600">
                      <Hotel className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-gray-600 mb-1">
                        <MapPin className="w-4 h-4" />
                        <span>{h.city}</span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900">{h.name}</h3>
                      {h.priceRange && (
                        <p className="text-sm text-gray-600 mt-1">价格区间：{h.priceRange}</p>
                      )}
                      {h.link && (
                        <a href={h.link} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 text-sky-600 hover:text-sky-700 text-sm">
                          查看详情链接 →
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 新增：航班信息板块 */}
        {flights.length > 0 && (
          <div className="mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-8 flex items-center gap-3">
              <div className="w-1 h-10 bg-gradient-to-b from-sky-500 to-blue-600 rounded-full"></div>
              航班信息
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {flights.map((f, idx) => (
                <div key={idx} className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-2xl transition-all">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl border border-sky-200 bg-sky-50 text-sky-600">
                      <Plane className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="text-gray-900 font-bold text-lg">{f.from} → {f.to}</div>
                      <div className="text-sm text-gray-600 mt-1">{[f.airline, f.flightNo].filter(Boolean).join(' · ')}</div>
                      <div className="text-sm text-gray-600 mt-1">出发：{f.depart} ｜ 到达：{f.arrive}</div>
                      {f.priceHint && (
                        <div className="text-sm text-gray-600 mt-1">价格提示：{f.priceHint}</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Daily Schedule */}
        {schedule.length > 0 && (
          <div>
            <h2 className="text-3xl font-bold text-gray-900 mb-8 flex items-center gap-3">
              <div className="w-1 h-10 bg-gradient-to-b from-purple-500 to-pink-600 rounded-full"></div>
              每日详细行程
            </h2>

            <div className="space-y-12">
              {schedule.map((day, dayIndex) => (
                <div id={`day-${day.day}`} key={day.day} className="relative">
                  {/* Day Header */}
                  <div className="flex items-center gap-4 mb-6">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 bg-gradient-to-br from-sky-500 to-blue-600 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg">
                        D{day.day}
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold text-gray-900">第 {day.day} 天</h3>
                        <p className="text-gray-600 flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          {day.city}
                        </p>
                        {/* 新增：显示具体日期 */}
                        {day.date && (
                          <p className="text-gray-500 flex items-center gap-2 mt-1">
                            <Calendar className="w-4 h-4" />
                            {day.date}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 操作按钮：添加活动（简洁） */}
                  <div className="ml-auto">
                    <button
                      onClick={() => addActivity(dayIndex)}
                      className="p-2 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-100"
                      title="添加"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Activities Timeline */}
                  <div className="ml-8 border-l-2 border-gray-200 pl-8 space-y-6">
                    {day.activities.map((activity, actIndex) => (
                      <div key={activity.id} className="relative">
                        {/* 删除按钮 */}
                        <div className="absolute -right-2 -top-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); deleteActivity(dayIndex, actIndex); }}
                            className="p-1 rounded-md text-gray-500 hover:bg-gray-100"
                            title="删除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        {/* Timeline Dot */}
                        <div className={`absolute left-[-41px] top-6 w-4 h-4 rounded-full ${
                          actIndex === 0 ? 'bg-sky-500' : 'bg-gray-300'
                        } ring-4 ring-white`}></div>

                        {/* Activity Card */}
                        <div
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              const placeName = activity.title || activity.location || '';
                              if (placeName) {
                                const cityParam = day.city || '';
                                navigate(`/place?name=${encodeURIComponent(placeName)}&city=${encodeURIComponent(cityParam)}`);
                              }
                            }
                          }}
                           className={`bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border-l-4 ${getActivityColor(activity.type)} ${(activity.title || activity.location) ? 'cursor-pointer group' : ''}`}
                           onClick={() => {
                             const placeName = activity.title || activity.location || '';
                             if (placeName) {
                               const cityParam = day.city || '';
                               navigate(`/place?name=${encodeURIComponent(placeName)}&city=${encodeURIComponent(cityParam)}`);
                             }
                           }}
                        >
                          <div className="p-6">
                            <div className="flex items-start gap-4">
                              {/* Activity Image or Icon */}
                              {activity.image && activity.type === 'attraction' ? (
                                <div className="w-40 h-32 flex-shrink-0 rounded-xl overflow-hidden">
                                  <img
                                    src={activity.image}
                                    alt={activity.title}
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    onError={(e) => handleImageError(e, getDefaultTravelImage())}
                                  />
                                </div>
                              ) : (
                                <div className={`p-3 rounded-xl ${getActivityColor(activity.type)}`}>
                                  {getActivityIcon(activity.type)}
                                </div>
                              )}

                              {/* Activity Details */}
                              <div className="flex-1">
                                <div className="flex items-start justify-between mb-2">
                                  <h4 className="text-xl font-bold text-gray-900">{activity.title}</h4>
                                  <div className="flex items-center gap-2 text-sm text-gray-500 font-medium whitespace-nowrap ml-4">
                                    <Clock className="w-4 h-4" />
                                    {activity.time}
                                  </div>
                                </div>
                                {activity.description && (
                                  <p className="text-gray-600 mb-3">{activity.description}</p>
                                )}
                                {activity.tags && activity.tags.length > 0 && (
                                  <div className="flex flex-wrap gap-2">
                                    {activity.tags.map((tag, tagIdx) => (
                                      <span
                                        key={tagIdx}
                                        className="text-sm px-3 py-1 bg-gray-100 text-gray-700 rounded-full"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* No Content */}
        {destinations.length === 0 && schedule.length === 0 && (
          <div className="text-center py-16">
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <MapPin className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">暂无行程内容</h3>
            <p className="text-gray-600 mb-6">请先生成行程规划</p>
            <button
              onClick={() => navigate(`/trip-planning/${id}`)}
              className="px-6 py-3 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors"
            >
              返回规划页面
            </button>
          </div>
        )}
      </div>

      {/* Footer Action */}
      <div className="bg-white border-t border-gray-200 py-6 sticky bottom-0">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              完整行程 · {destinations.length} 个目的地 · {schedule.length} 天
            </div>
            <button
              onClick={() => navigate(`/trip-planning/${id}`)}
              className="flex items-center gap-2 px-6 py-3 bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors"
            >
              <span>继续规划</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
