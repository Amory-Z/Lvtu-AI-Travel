import { useEffect, useState } from 'react';
import { MapPin, Search, Filter, Star } from 'lucide-react';
import { supabase, type Region } from '../lib/supabase';
import RegionDetail from '../components/RegionDetail';

export default function Regions() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);

  useEffect(() => {
    loadRegions();
  }, []);

  const loadRegions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('regions')
      .select('*')
      .order('featured', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading regions:', error);
    } else {
      setRegions(data || []);
    }
    setLoading(false);
  };

  const allTags = Array.from(
    new Set(regions.flatMap((region) => region.tags))
  );

  const filteredRegions = regions.filter((region) => {
    const matchesSearch =
      region.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      region.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
      region.description.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesTags =
      selectedTags.length === 0 ||
      selectedTags.some((tag) => region.tags.includes(tag));

    return matchesSearch && matchesTags;
  });

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-sky-50 to-white">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
            <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent">
              热门目的地
            </span>
          </h1>
          <p className="text-xl text-gray-600">
            探索精选旅行目的地，发现你的下一段旅程
          </p>
        </div>

        {/* Search and Filter */}
        <div className="mb-8 space-y-4">
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索目的地、国家..."
              className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
          </div>

          {/* Tags Filter */}
          {allTags.length > 0 && (
            <div className="flex items-center space-x-2 flex-wrap gap-2">
              <Filter className="w-5 h-5 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">筛选：</span>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                    selectedTags.includes(tag)
                      ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                      : 'bg-white border border-gray-300 text-gray-700 hover:border-sky-500'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Regions Grid */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-sky-500 border-t-transparent" />
          </div>
        ) : filteredRegions.length === 0 ? (
          <div className="text-center py-16">
            <MapPin className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-xl text-gray-600">暂无目的地信息</p>
            <p className="text-gray-500 mt-2">请稍后再试或调整搜索条件</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRegions.map((region) => (
              <div
                key={region.id}
                onClick={() => setSelectedRegion(region)}
                className="group relative bg-white rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 cursor-pointer"
              >
                {/* Featured Badge */}
                {region.featured && (
                  <div className="absolute top-4 right-4 z-10 px-3 py-1 bg-amber-500 text-white text-xs font-semibold rounded-full flex items-center space-x-1">
                    <Star className="w-3 h-3" />
                    <span>精选</span>
                  </div>
                )}

                {/* Image */}
                <div className="relative h-48 bg-gradient-to-br from-sky-200 to-emerald-200 overflow-hidden">
                  {region.image_url ? (
                    <img
                      src={region.image_url}
                      alt={region.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <MapPin className="w-16 h-16 text-sky-600 opacity-50" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-6">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-xl font-bold text-gray-900 group-hover:text-sky-600 transition-colors">
                      {region.name}
                    </h3>
                    <span className="text-sm text-gray-500 whitespace-nowrap ml-2">
                      {region.country}
                    </span>
                  </div>

                  <p className="text-gray-600 mb-4 line-clamp-2">
                    {region.description}
                  </p>

                  {/* Tags */}
                  {region.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {region.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-1 bg-sky-50 text-sky-700 text-xs font-medium rounded-full"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedRegion && (
          <RegionDetail
            region={selectedRegion}
            onClose={() => setSelectedRegion(null)}
          />
        )}
      </div>
    </div>
  );
}
