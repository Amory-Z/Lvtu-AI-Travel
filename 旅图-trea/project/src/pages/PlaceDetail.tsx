import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, Phone, Star, Clock, Image as ImageIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { geocodeAddress, getDistrictAdcode, getWeather, formatDistance, formatDuration } from '../utils/amap';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';

interface AmapPhoto { url?: string; title?: string }
interface AmapDetail {
  id?: string;
  name?: string;
  type?: string;
  address?: string;
  location?: string;
  cityname?: string;
  adname?: string;
  tel?: string;
  rating?: string;
  cost?: string;
  opentime?: string;
  photos?: AmapPhoto[];
}

interface ScraperData {
  name: string;
  city?: string;
  sources?: {
    baidu_baike?: { summary?: string; url?: string };
    amap?: { 
      detail?: AmapDetail; 
      url?: string; 
      web?: { 
        images?: Array<{ url: string; title?: string }>; 
        comments?: Array<{ user?: string; rating?: number; content?: string; time?: string }>; 
        url?: string; 
      } 
    };
  };
}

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

export default function PlaceDetail() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const placeName = params.get('name') || '';
  const city = params.get('city') || '';

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ScraperData | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [placeComments, setPlaceComments] = useState<PlaceComment[]>([]);
  const [newComment, setNewComment] = useState<string>('');
  const [loadingComments, setLoadingComments] = useState<boolean>(false);
  // AMap extras
  const [amapAddress, setAmapAddress] = useState<string>('');
  const [amapLocation, setAmapLocation] = useState<{ lng: number; lat: number } | null>(null);
  const [amapWeather, setAmapWeather] = useState<{ weather?: string; temperature?: string; winddirection?: string; windpower?: string; humidity?: string; reporttime?: string } | null>(null);
  const [adcode, setAdcode] = useState<string | null>(null);

  const fetchPlaceDetail = async (name: string, city?: string) => {
    setLoading(true);
    setError(null);
    try {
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
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'scraper returned error');
      setData(json.data);
      // Build gallery: prefer AMap Web images + AMap API photos; fallback到 Unsplash
      const amapPhotos: string[] = (json.data?.sources?.amap?.detail?.photos || [])
        .map((p: any) => p?.url)
        .filter((u: string | undefined) => !!u);
      const amapWebImages: string[] = (json.data?.sources?.amap?.web?.images || [])
        .map((p: any) => (typeof p === 'string' ? p : p?.url))
        .filter((u: string | undefined) => !!u);
      const combined = Array.from(new Set([...(amapWebImages || []), ...(amapPhotos || [])]));
      if (combined.length >= 3) {
        setImages(combined.slice(0, 6));
      } else {
        try {
          const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fetch-place-images`;
          const resImg = await fetch(url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
              apikey: `${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            },
            body: JSON.stringify({ query: name, city, count: 6 }),
          });
          const imgJson = await resImg.json();
          const urls: string[] = Array.isArray(imgJson?.urls) ? imgJson.urls : (imgJson?.url ? [imgJson.url] : []);
          const uniq = Array.from(new Set([...(combined || []), ...urls])).slice(0, 6);
          setImages(uniq.length > 0 ? uniq : [getDefaultTravelImage()]);
        } catch (_) {
          setImages(combined.length > 0 ? combined : (amapPhotos.length > 0 ? amapPhotos : [getDefaultTravelImage()]));
        }
      }
    } catch (e: any) {
      setError(e.message || '获取地点详情失败');
    } finally {
      setLoading(false);
    }
  };

  const loadPlaceComments = async (name: string) => {
    if (!name) return;
    setLoadingComments(true);
    try {
      const { data, error } = await supabase
        .from('place_comments')
        .select('id, user_id, trip_id, place_name, city, content, created_at, user_profiles:profiles(*)')
        .eq('place_name', name)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPlaceComments((data || []) as any);
    } catch (e) {
      console.error('loadPlaceComments error', e);
    } finally {
      setLoadingComments(false);
    }
  };

  const submitComment = async () => {
    if (!placeName || !newComment.trim()) return;
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) {
      alert('请先登录再发表评论');
      return;
    }
    try {
      const { error } = await supabase
        .from('place_comments')
        .insert({
          user_id: user.id,
          trip_id: null,
          place_name: placeName,
          city: city || null,
          content: newComment.trim(),
        });
      if (error) throw error;
      setNewComment('');
      await loadPlaceComments(placeName);
    } catch (e) {
      console.error('submitComment error', e);
      alert('评论提交失败');
    }
  };

  useEffect(() => {
    if (placeName) {
      fetchPlaceDetail(placeName, city || undefined);
      loadPlaceComments(placeName);
    }
  }, [placeName, city]);

  // Fetch AMap geocode and weather
  useEffect(() => {
    const run = async () => {
      if (!placeName) return;
      try {
        // 1) Geocode address
        const geo = await geocodeAddress(placeName, city || undefined);
        if (geo) {
          if (geo.formatted_address) setAmapAddress(geo.formatted_address);
          if (geo.location) setAmapLocation(geo.location);
        }

        // 2) Resolve adcode and fetch weather
        const cityKey = city || data?.sources?.amap?.detail?.cityname || data?.sources?.amap?.detail?.adname || '';
        if (cityKey) {
          const code = await getDistrictAdcode(cityKey);
          if (code) setAdcode(code);
          const w = await getWeather(code || cityKey, 'base');
          if (w) setAmapWeather({
            weather: w.weather,
            temperature: w.temperature,
            winddirection: w.winddirection,
            windpower: w.windpower,
            humidity: w.humidity,
            reporttime: w.reporttime,
          });
        }
      } catch (e) {
        // swallow errors silently to avoid interrupting main content
        console.warn('AMap enrich error', e);
      }
    };
    run();
  }, [placeName, city, data?.sources?.amap?.detail?.cityname, data?.sources?.amap?.detail?.adname]);

  const amapDetail = data?.sources?.amap?.detail;
  const heroImage = images[0] || (amapDetail?.photos && amapDetail.photos[0]?.url) || getDefaultTravelImage();

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-blue-50">
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-600 hover:text-gray-900">
              <ArrowLeft className="w-5 h-5" />
              <span className="font-medium">返回</span>
            </button>
            <div className="flex items-center gap-3 text-sm text-gray-600">
              {city && (
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  <span>{city}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hero */}
      <div className="relative h-64 md:h-80 lg:h-96 overflow-hidden">
        <img src={heroImage} alt={placeName} className="w-full h-full object-cover" onError={(e) => handleImageError(e, getDefaultTravelImage())} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
        <div className="absolute bottom-6 left-6 right-6">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">{placeName}</h1>
          {amapDetail?.type && <p className="text-white/90">{amapDetail.type}</p>}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-10">
        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">正在获取地点资料...</p>
            </div>
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">{error}</div>
        )}

        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Info */}
            <div className="lg:col-span-2 space-y-6">
              {/* Baidu Baike */}
              {data.sources?.baidu_baike?.summary && (
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <ImageIcon className="w-5 h-5 text-sky-600" />
                    <h2 className="text-lg font-bold text-gray-900">百度百科简介</h2>
                  </div>
                  <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{data.sources.baidu_baike.summary}</p>
                  {data.sources.baidu_baike.url && (
                    <a href={data.sources.baidu_baike.url} target="_blank" rel="noreferrer" className="inline-block mt-3 text-sky-600 hover:text-sky-700 text-sm">查看来源 →</a>
                  )}
                </div>
              )}

      {/* Gallery */}
      {images.length > 0 && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
          <div className="flex items-center gap-2 mb-3">
            <ImageIcon className="w-5 h-5 text-sky-600" />
            <h2 className="text-lg font-bold text-gray-900">图片集锦</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {images.slice(0, 6).map((u, idx) => (
              <div key={idx} className="relative rounded-xl overflow-hidden">
                <img src={u || getDefaultTravelImage()} alt={placeName} className="w-full h-40 object-cover" onError={(e) => handleImageError(e, getDefaultTravelImage())} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 高德网友评论 */}
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-3">高德网友评论</h2>
        {Array.isArray(data?.sources?.amap?.web?.comments) && data!.sources!.amap!.web!.comments!.length > 0 ? (
          <ul className="space-y-4">
            {data!.sources!.amap!.web!.comments!.slice(0, 10).map((c: any, idx: number) => (
              <li key={idx} className="border-b last:border-b-0 border-gray-100 pb-4">
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <span className="font-medium text-gray-800">{c.user || '匿名用户'}</span>
                  {typeof c.rating === 'number' && (
                    <span className="text-amber-600">{`⭐️ ${c.rating}`}</span>
                  )}
                </div>
                <p className="mt-1 text-gray-800 whitespace-pre-wrap">{c.content}</p>
                {c.time && <div className="mt-1 text-xs text-gray-500">{c.time}</div>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-600">暂无高德网友评论</p>
        )}
      </div>

              {/* Comments */}
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-3">评论</h2>
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="添加评论..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-sky-500 focus:border-transparent text-gray-900 placeholder-gray-400"
                />
                <div className="flex justify-end mt-2">
                  <button onClick={submitComment} className="px-4 py-2 text-sm bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors">提交评论</button>
                </div>
                <div className="mt-4">
                  {loadingComments ? (
                    <div className="text-sm text-gray-600">正在加载评论...</div>
                  ) : (
                    placeComments.length === 0 ? (
                      <div className="text-xs text-gray-500">暂无评论，快来抢沙发吧～</div>
                    ) : (
                      <ul className="space-y-3">
                        {placeComments.map((c) => (
                          <li key={c.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3">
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

            {/* Side Info */}
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <MapPin className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-gray-900">地点信息</h2>
                </div>
                <div className="text-sm text-gray-700 space-y-2">
                  <div>地址：{amapAddress || amapDetail?.address || '暂无'}</div>
                  <div className="flex items-center gap-2"><Phone className="w-4 h-4" /> <span>{amapDetail?.tel || '暂无'}</span></div>
                  <div className="flex items-center gap-2"><Clock className="w-4 h-4" /> <span>开放时间：{amapDetail?.opentime || '未知'}</span></div>
                  <div className="flex items-center gap-2"><Star className="w-4 h-4" /> <span>评分：{amapDetail?.rating || '暂无'}</span></div>
                  {amapDetail?.cost && <div>人均消费：{amapDetail.cost}</div>}
                  {amapLocation && (
                    <div>坐标：{amapLocation.lng.toFixed(6)}, {amapLocation.lat.toFixed(6)}</div>
                  )}
                  {amapWeather && (
                    <div className="mt-2 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                      <div className="text-xs text-emerald-700">天气：{amapWeather.weather || '未知'}｜温度：{amapWeather.temperature ? `${amapWeather.temperature}°C` : '未知'}｜湿度：{amapWeather.humidity || '—'}</div>
                      <div className="text-xs text-emerald-700">风向/风力：{amapWeather.winddirection || '—'} / {amapWeather.windpower || '—'}（更新时间：{amapWeather.reporttime || '—'}）</div>
                    </div>
                  )}
                </div>
              </div>

              {data.sources?.amap?.url && (
                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                  <h3 className="text-sm font-semibold text-gray-800 mb-2">数据来源</h3>
                  <a href={data.sources.amap.url} target="_blank" rel="noreferrer" className="text-xs text-emerald-600 hover:text-emerald-700">查看高德搜索结果 →</a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}