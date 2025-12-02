import { X, MapPin, Star, Info } from 'lucide-react';
import type { Region } from '../lib/supabase';

interface RegionDetailProps {
  region: Region | null;
  onClose: () => void;
}

interface Attraction {
  name: string;
  description: string;
  type: string;
}

export default function RegionDetail({ region, onClose }: RegionDetailProps) {
  if (!region) return null;

  const attractions: Attraction[] = Array.isArray(region.attractions)
    ? region.attractions
    : [];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto relative">
        <button
          onClick={onClose}
          className="sticky top-4 right-4 float-right z-10 p-2 bg-white rounded-full shadow-lg hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {region.image_url && (
          <div className="h-64 bg-gradient-to-br from-sky-200 to-emerald-200 overflow-hidden">
            <img
              src={region.image_url}
              alt={region.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="flex items-center space-x-3 mb-2">
                <h2 className="text-3xl font-bold text-gray-900">{region.name}</h2>
                {region.featured && (
                  <span className="px-3 py-1 bg-amber-500 text-white text-sm font-semibold rounded-full flex items-center space-x-1">
                    <Star className="w-4 h-4" />
                    <span>精选</span>
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-2 text-gray-600">
                <MapPin className="w-4 h-4" />
                <span>
                  {region.province && `${region.province}`}
                  {region.city && region.city !== region.name && ` · ${region.city}`}
                </span>
              </div>
            </div>
            {region.rating && region.rating > 0 && (
              <div className="flex items-center space-x-1 bg-amber-50 px-4 py-2 rounded-lg">
                <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                <span className="text-lg font-bold text-amber-600">{region.rating}</span>
              </div>
            )}
          </div>

          <div className="mb-6">
            <div className="flex items-start space-x-2 bg-sky-50 p-4 rounded-lg">
              <Info className="w-5 h-5 text-sky-600 flex-shrink-0 mt-0.5" />
              <p className="text-gray-700 leading-relaxed">{region.description}</p>
            </div>
          </div>

          {region.tags && region.tags.length > 0 && (
            <div className="mb-8">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">特色标签</h3>
              <div className="flex flex-wrap gap-2">
                {region.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-4 py-2 bg-gradient-to-r from-sky-500 to-emerald-500 text-white text-sm font-medium rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {attractions.length > 0 && (
            <div>
              <h3 className="text-2xl font-bold text-gray-900 mb-4">主要景点</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {attractions.map((attraction, index) => (
                  <div
                    key={index}
                    className="border border-gray-200 rounded-xl p-4 hover:border-sky-500 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-lg font-bold text-gray-900">{attraction.name}</h4>
                      <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-xs font-medium rounded-full whitespace-nowrap ml-2">
                        {attraction.type}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {attraction.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
