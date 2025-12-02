import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, DollarSign, Trash2, Eye, Clock, Filter, Share2 } from 'lucide-react';
import { supabase, type Trip } from '../lib/supabase';
import ShareTripModal from '../components/ShareTripModal';

export default function MyTrips() {
  const navigate = useNavigate();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | 'draft' | 'planned' | 'completed'>('all');
  const [shareModalTripId, setShareModalTripId] = useState<string | null>(null);

  useEffect(() => {
    loadTrips();
  }, []);

  const loadTrips = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading trips:', error);
    } else {
      setTrips(data || []);
    }
    setLoading(false);
  };

  const deleteTrip = async (tripId: string) => {
    if (!confirm('确定要删除这个行程吗？')) return;

    const { error } = await supabase
      .from('trips')
      .delete()
      .eq('id', tripId);

    if (error) {
      console.error('Error deleting trip:', error);
      alert('删除失败，请重试');
    } else {
      setTrips(trips.filter((t) => t.id !== tripId));
    }
  };

  const filteredTrips = filterStatus === 'all'
    ? trips
    : trips.filter((trip) => trip.status === filterStatus);

  const getStatusBadge = (status: Trip['status']) => {
    const config = {
      draft: { label: '草稿', className: 'bg-gray-100 text-gray-700' },
      planned: { label: '已规划', className: 'bg-sky-100 text-sky-700' },
      completed: { label: '已完成', className: 'bg-emerald-100 text-emerald-700' },
    };
    return config[status];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-sky-50 to-white">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
            <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent">
              我的行程
            </span>
          </h1>
          <p className="text-xl text-gray-600">
            管理和查看你的所有旅行计划
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="mb-8 flex flex-wrap gap-2 justify-center">
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-6 py-2 rounded-full font-medium transition-all ${
              filterStatus === 'all'
                ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:border-sky-500'
            }`}
          >
            全部 ({trips.length})
          </button>
          <button
            onClick={() => setFilterStatus('draft')}
            className={`px-6 py-2 rounded-full font-medium transition-all ${
              filterStatus === 'draft'
                ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:border-sky-500'
            }`}
          >
            草稿 ({trips.filter((t) => t.status === 'draft').length})
          </button>
          <button
            onClick={() => setFilterStatus('planned')}
            className={`px-6 py-2 rounded-full font-medium transition-all ${
              filterStatus === 'planned'
                ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:border-sky-500'
            }`}
          >
            已规划 ({trips.filter((t) => t.status === 'planned').length})
          </button>
          <button
            onClick={() => setFilterStatus('completed')}
            className={`px-6 py-2 rounded-full font-medium transition-all ${
              filterStatus === 'completed'
                ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                : 'bg-white border border-gray-300 text-gray-700 hover:border-sky-500'
            }`}
          >
            已完成 ({trips.filter((t) => t.status === 'completed').length})
          </button>
        </div>

        {/* Trips List */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-sky-500 border-t-transparent" />
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="text-center py-16">
            <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-xl text-gray-600">
              {filterStatus === 'all' ? '还没有创建任何行程' : `没有${getStatusBadge(filterStatus as any).label}的行程`}
            </p>
            <p className="text-gray-500 mt-2">点击顶部"开始行程"按钮创建你的第一个行程</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTrips.map((trip) => {
              const statusBadge = getStatusBadge(trip.status);
              return (
                <div
                  key={trip.id}
                  className="group bg-white rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2"
                >
                  {/* Header with gradient */}
                  <div className="h-32 bg-gradient-to-br from-sky-500 to-emerald-500 relative overflow-hidden">
                    <div className="absolute inset-0 bg-black/10" />
                    <div className="relative p-6 h-full flex flex-col justify-between">
                      <div className="flex justify-between items-start">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusBadge.className}`}>
                          {statusBadge.label}
                        </span>
                      </div>
                      <h3 className="text-2xl font-bold text-white">
                        {trip.destination}
                      </h3>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-6">
                    {/* Trip Details */}
                    <div className="space-y-3 mb-4">
                      <div className="flex items-center space-x-2 text-gray-600">
                        <DollarSign className="w-4 h-4 text-emerald-600" />
                        <span className="text-sm">预算：¥{trip.budget.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center space-x-2 text-gray-600">
                        <Clock className="w-4 h-4 text-sky-600" />
                        <span className="text-sm">时长：{trip.duration}天</span>
                      </div>
                      <div className="flex items-center space-x-2 text-gray-600">
                        <Calendar className="w-4 h-4 text-amber-600" />
                        <span className="text-sm">
                          季节：{trip.season === 'spring' ? '春季' : trip.season === 'summer' ? '夏季' : trip.season === 'autumn' ? '秋季' : '冬季'}
                        </span>
                      </div>
                    </div>

                    {/* Preferences */}
                    <div className="mb-4">
                      <p className="text-xs text-gray-500 mb-2">旅行偏好</p>
                      <div className="flex space-x-2">
                        <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-cyan-500"
                            style={{ width: `${trip.preferences.nature}%` }}
                          />
                        </div>
                        <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
                            style={{ width: `${trip.preferences.food}%` }}
                          />
                        </div>
                        <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-500 to-orange-500"
                            style={{ width: `${trip.preferences.culture}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>自然 {trip.preferences.nature}%</span>
                        <span>美食 {trip.preferences.food}%</span>
                        <span>人文 {trip.preferences.culture}%</span>
                      </div>
                    </div>

                    {/* Date */}
                    <p className="text-xs text-gray-500 mb-4">
                      创建于 {formatDate(trip.created_at)}
                    </p>

                    {/* Actions */}
                    <div className="flex space-x-2">
                      {(trip.status === 'planned' || trip.status === 'completed') && (
                        <button
                          onClick={() => navigate(`/full-itinerary/${trip.id}`)}
                          className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-medium rounded-lg hover:shadow-lg transition-all"
                        >
                          <Eye className="w-4 h-4" />
                          <span>查看</span>
                        </button>
                      )}
                      {(trip.status === 'draft' || trip.status === 'planned') && (
                        <button
                          onClick={() => navigate(`/trip-planning/${trip.id}`)}
                          className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-medium rounded-lg hover:shadow-lg transition-all"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" />
                            <path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" />
                          </svg>
                          <span>{trip.status === 'draft' ? '继续规划' : '编辑'}</span>
                        </button>
                      )}
                      {trip.status === 'completed' && (
                        <button
                          onClick={() => setShareModalTripId(trip.id)}
                          className="px-4 py-2 bg-emerald-50 text-emerald-600 font-medium rounded-lg hover:bg-emerald-100 transition-colors"
                          title="分享到社区"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => deleteTrip(trip.id)}
                        className="px-4 py-2 bg-red-50 text-red-600 font-medium rounded-lg hover:bg-red-100 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {shareModalTripId && (
          <ShareTripModal
            tripId={shareModalTripId}
            onClose={() => setShareModalTripId(null)}
            onSuccess={() => {
              setShareModalTripId(null);
              alert('分享成功！');
            }}
          />
        )}
      </div>
    </div>
  );
}
