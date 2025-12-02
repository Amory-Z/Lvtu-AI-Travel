import { MapPin, ChevronRight, Plane, Calendar, DollarSign, Clock, Hotel, MapPin as MapPinIcon, Utensils } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';
import { pickRandomImages } from '../data/galleryImages';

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

interface LiveTripOverviewProps {
  tripId: string;
  title: string;
  dateRange?: string;
  destinations: DestinationStop[];
  schedule: DaySchedule[];
  totalCost?: number;
  flightCount?: number;
  hotelNights?: number;
  canViewFull: boolean;
  onActivityClick?: (activity: Activity, context: { day: DaySchedule; index: number }) => void;
  progressive?: boolean;
  progressSpeedMs?: number;
}

export default function LiveTripOverview({
  tripId,
  title,
  dateRange,
  destinations,
  schedule,
  totalCost,
  canViewFull,
  onActivityClick,
  progressive = false,
  progressSpeedMs,
}: LiveTripOverviewProps) {
  const navigate = useNavigate();

  const hasContent = destinations.length > 0 || schedule.length > 0;

  const [visibleActivities, setVisibleActivities] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!progressive || schedule.length === 0) {
      // show all
      const all: Record<number, number> = {};
      schedule.forEach((d) => (all[d.day] = d.activities.length));
      setVisibleActivities(all);
      return;
    }
    const counts: Record<number, number> = {};
    schedule.forEach((d) => (counts[d.day] = 0));
    setVisibleActivities(counts);
    const totalActs = schedule.reduce((acc, d) => acc + d.activities.length, 0);
    const step = Math.max(80, Math.min(300, Math.floor((progressSpeedMs ?? 120) * (totalActs > 0 ? 1 : 0))));
    let dayIdx = 0;
    const timer = setInterval(() => {
      // advance one activity per tick, cycling days
      let updated = false;
      for (let i = 0; i < schedule.length; i++) {
        const idx = (dayIdx + i) % schedule.length;
        const d = schedule[idx];
        const current = counts[d.day];
        if (current < d.activities.length) {
          counts[d.day] = current + 1;
          updated = true;
          dayIdx = idx + 1;
          break;
        }
      }
      setVisibleActivities({ ...counts });
      if (!updated) {
        clearInterval(timer);
      }
    }, step);
    return () => clearInterval(timer);
  }, [progressive, schedule, progressSpeedMs]);

  const getActivityIcon = (type: Activity['type']) => {
    switch (type) {
      case 'arrival':
      case 'transport':
        return <Plane className="w-4 h-4" />;
      case 'hotel':
        return <Hotel className="w-4 h-4" />;
      case 'meal':
        return <Utensils className="w-4 h-4" />;
      case 'attraction':
        return <MapPinIcon className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getActivityColor = (type: Activity['type']) => {
    switch (type) {
      case 'arrival':
      case 'transport':
        return 'bg-sky-100 text-sky-700 border-sky-200';
      case 'hotel':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'meal':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'attraction':
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-gray-50 to-white">
      {/* Header */}
      <div className="p-6 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">{title}</h2>
            {dateRange && (
              <div className="flex items-center gap-4 flex-wrap text-sm text-gray-600">
                <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-50 to-blue-50 rounded-xl border border-sky-200">
                  <Calendar className="w-4 h-4 text-sky-600" />
                  <span className="font-medium text-sky-900">{dateRange}</span>
                </div>
                {totalCost && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-200">
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                    <span className="font-medium text-emerald-900">预算：¥{totalCost.toLocaleString()}</span>
                  </div>
                )}
                {typeof flightCount === 'number' && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-50 to-violet-50 rounded-xl border border-indigo-200">
                    <Plane className="w-4 h-4 text-indigo-600" />
                    <span className="font-medium text-indigo-900">{flightCount} 次航班</span>
                  </div>
                )}
                {typeof hotelNights === 'number' && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-50 to-fuchsia-50 rounded-xl border border-purple-200">
                    <Hotel className="w-4 h-4 text-purple-600" />
                    <span className="font-medium text-purple-900">{hotelNights} 晚酒店</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            onClick={() => navigate(`/full-itinerary/${tripId}`)}
            disabled={!canViewFull}
            className={`px-6 py-3 font-semibold rounded-xl transition-all flex items-center gap-2 shadow-md ${
              canViewFull
                ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:from-sky-600 hover:to-blue-700 hover:shadow-lg cursor-pointer'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
          >
            查看完整行程
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {destinations.length === 0 && schedule.length === 0 ? (
          <div className="flex items-center justify-center h-full p-12">
            <div className="text-center max-w-md">
              <div className="w-24 h-24 bg-gradient-to-br from-sky-400 via-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse shadow-xl">
                <MapPin className="w-12 h-12 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">AI 正在规划您的行程</h3>
              <p className="text-gray-600 mb-2">正在为您精心设计独特的旅行体验...</p>
              <div className="flex items-center justify-center gap-2 mt-4">
                <div className="w-2 h-2 bg-sky-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-8">
            {/* Overview Section */}
            <div>
              <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <div className="w-1 h-8 bg-gradient-to-b from-sky-500 to-blue-600 rounded-full"></div>
                行程概览
              </h3>

              {/* Destination Cards */}
              {destinations.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                  {destinations.map((dest, index) => (
                    <div
                      key={index}
                      className="group bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-2xl transition-all duration-300 border border-gray-100 hover:border-sky-200 animate-fadeIn"
                      style={{ animationDelay: `${index * 100}ms` }}
                    >
                      {/* Image */}
                      <div className="h-48 relative overflow-hidden">
                        <img
                          src={dest.image || pickRandomImages(1)[0]?.url}
                          alt={dest.city}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          onError={(e) => handleImageError(e, getDefaultTravelImage())}
                          loading="lazy"
                        />
                        <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-bold text-gray-700">
                          第 {index + 1} 站
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-5">
                        <div className="flex items-baseline gap-2 mb-2">
                          <h4 className="text-2xl font-bold text-gray-900">{dest.city}</h4>
                          {/* 移除硬编码国家标签，避免误导 */}
                        </div>
                        <p className="text-sm text-sky-600 font-medium mb-3 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {dest.dates}
                        </p>

                        <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                          {dest.description}
                        </p>

                        {dest.highlights && dest.highlights.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-4">
                            {dest.highlights.slice(0, 2).map((highlight, idx) => (
                              <span
                                key={idx}
                                className="text-xs px-2 py-1 bg-sky-50 text-sky-700 rounded-lg border border-sky-100"
                              >
                                {highlight.substring(0, 20)}
                              </span>
                            ))}
                          </div>
                        )}

                        <button
                          onClick={() => navigate(`/full-itinerary/${tripId}`)}
                          disabled={!canViewFull}
                          className={`text-sm font-semibold transition-colors flex items-center gap-1 group ${
                            canViewFull
                              ? 'text-sky-600 hover:text-sky-700 cursor-pointer'
                              : 'text-gray-400 cursor-not-allowed'
                          }`}
                        >
                          查看详细计划
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Daily Schedule - Timeline View */}
            {schedule.length > 0 && (
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <div className="w-1 h-8 bg-gradient-to-b from-purple-500 to-pink-600 rounded-full"></div>
                  详细行程
                </h3>

                <div className="space-y-6">
                  {schedule.map((day, dayIndex) => (
                    <div key={day.day} className="relative animate-fadeInUp" style={{ animationDelay: `${dayIndex * 150}ms` }}>
                      {/* Day Header */}
                      <div className="flex items-center gap-4 mb-4 sticky top-0 bg-white/80 backdrop-blur-sm z-10 py-2">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg">
                            D{day.day}
                          </div>
                          <div>
                            <h4 className="text-lg font-bold text-gray-900">第 {day.day} 天</h4>
                            <p className="text-sm text-gray-600">{day.city}</p>
                          </div>
                        </div>
                      </div>

                      {/* Activities Timeline */}
                      <div className="ml-6 space-y-4 relative">
                        {/* Vertical line */}
                        {dayIndex < schedule.length - 1 && (
                          <div className="absolute left-0 top-0 bottom-0 w-px bg-gradient-to-b from-sky-200 to-transparent"></div>
                        )}

                        {day.activities.slice(0, visibleActivities[day.day] ?? day.activities.length).map((activity, actIndex) => (
                          <div key={activity.id} className="relative pl-8">
                            {/* Timeline dot */}
                            <div className={`absolute left-[-4px] top-4 w-3 h-3 rounded-full ${
                              actIndex === 0 ? 'bg-sky-500' : 'bg-gray-300'
                            } ring-4 ring-white`}></div>

                            {/* Activity Card */}
                            <div
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  onActivityClick && onActivityClick(activity, { day, index: actIndex });
                                }
                              }}
                              className={`bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all border ${getActivityColor(activity.type)} border-l-4 cursor-pointer`}
                              onClick={() => onActivityClick && onActivityClick(activity, { day, index: actIndex })}
                            >
                              <div className="flex items-start gap-3 p-4">
                                {/* Activity Image - only for attractions */}
                                {activity.type === 'attraction' && (
                                  <div className="w-32 h-24 flex-shrink-0 rounded-lg overflow-hidden">
                                    <img
                                      src={activity.image || pickRandomImages(1)[0]?.url}
                                      alt={activity.title}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                      onError={(e) => handleImageError(e, getDefaultTravelImage())}
                                    />
                                  </div>
                                )}

                                {/* Icon for non-attraction activities */}
                                {activity.type !== 'attraction' && (
                                  <div className={`p-2 rounded-lg ${getActivityColor(activity.type)}`}>
                                    {getActivityIcon(activity.type)}
                                  </div>
                                )}

                                <div className="flex-1">
                                  <div className="flex items-start justify-between mb-1">
                                    <h5 className="font-semibold text-gray-900">{activity.title}</h5>
                                    <span className="text-xs text-gray-500 font-medium whitespace-nowrap ml-2">
                                      {activity.time}
                                    </span>
                                  </div>
                                  {activity.description && (
                                    <p className="text-sm text-gray-600 mb-2">{activity.description}</p>
                                  )}
                                  {activity.tags && activity.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {activity.tags.map((tag, tagIdx) => (
                                        <span
                                          key={tagIdx}
                                          className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded"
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
                        ))}
                        {(visibleActivities[day.day] ?? day.activities.length) < day.activities.length && (
                          <div className="relative pl-8">
                            <div className="absolute left-[-4px] top-4 w-3 h-3 rounded-full bg-gray-300 ring-4 ring-white"></div>
                            <div className="bg-white rounded-xl overflow-hidden border border-gray-200 p-4">
                              <div className="animate-pulse flex items-start gap-3">
                                <div className="w-32 h-24 bg-gray-200 rounded-lg" />
                                <div className="flex-1 space-y-2">
                                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                                  <div className="h-3 bg-gray-200 rounded w-2/3" />
                                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State for Schedule */}
            {destinations.length > 0 && schedule.length === 0 && (
              <div className="bg-gradient-to-br from-sky-50 to-blue-50 rounded-2xl p-8 text-center border-2 border-dashed border-sky-200">
                <Clock className="w-12 h-12 text-sky-400 mx-auto mb-3" />
                <p className="text-gray-600 font-medium">详细的每日行程安排正在生成中...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
