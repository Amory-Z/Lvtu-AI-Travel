import React, { useMemo } from 'react';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';
import { pickRandomImages } from '../data/galleryImages';

const DreamTrip: React.FC = () => {
  const imgs = useMemo(() => pickRandomImages(4), []);

  return (
    <section className="bg-gray-900 text-white py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto text-center">
        <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-6">
          你的理想旅程，一分钟即可就绪。
        </h2>
        <p className="max-w-3xl mx-auto text-lg md:text-xl text-gray-300 mb-12">
          秒级生成包含机票、酒店与活动的完整行程，并可自由按喜好微调。
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          <div className="group relative overflow-hidden rounded-lg shadow-lg">
            <img
              src={imgs[0]?.url}
              alt={imgs[0]?.title || '海滩度假'}
              className="object-cover w-full h-full"
              loading="lazy"
              onError={(e) => handleImageError(e, getDefaultTravelImage())}
            />
          </div>
          <div className="group relative overflow-hidden rounded-lg shadow-lg">
            <img
              src={imgs[1]?.url}
              alt={imgs[1]?.title || '山地探险'}
              className="object-cover w-full h-full"
              loading="lazy"
              onError={(e) => handleImageError(e, getDefaultTravelImage())}
            />
          </div>
          <div className="group relative overflow-hidden rounded-lg shadow-lg">
            <img
              src={imgs[2]?.url}
              alt={imgs[2]?.title || '城市探索'}
              className="object-cover w-full h-full"
              loading="lazy"
              onError={(e) => handleImageError(e, getDefaultTravelImage())}
            />
          </div>
          <div className="group relative overflow-hidden rounded-lg shadow-lg">
            <img
              src={imgs[3]?.url}
              alt={imgs[3]?.title || '文化体验'}
              className="object-cover w-full h-full"
              loading="lazy"
              onError={(e) => handleImageError(e, getDefaultTravelImage())}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default DreamTrip;
