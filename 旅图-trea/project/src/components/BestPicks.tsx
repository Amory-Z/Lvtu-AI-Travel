import React, { useMemo } from 'react';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';
import { pickRandomImages } from '../data/galleryImages';

const BestPicks: React.FC = () => {
  const imgs = useMemo(() => pickRandomImages(3), []);

  return (
    <section className="bg-gray-900 text-white py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
        <div className="text-center md:text-left">
          <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-6">
            从海量选择到精心臻选
          </h2>
          <p className="text-lg md:text-xl text-gray-300">
            我们为你精选优质酒店、美食与活动，让你少花时间规划，多花时间享受旅程。
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
          <div className="group relative overflow-hidden rounded-lg shadow-lg col-span-1 md:col-span-1">
            <img
              src={imgs[0]?.url}
              alt={imgs[0]?.title || '酒店'}
              className="object-cover w-full h-full"
              loading="lazy"
              onError={(e) => handleImageError(e, getDefaultTravelImage())}
            />
          </div>
          <div className="group relative overflow-hidden rounded-lg shadow-lg col-span-1 md:col-span-2">
            <img
              src={imgs[1]?.url}
              alt={imgs[1]?.title || '餐厅'}
              className="object-cover w-full h-full"
              loading="lazy"
              onError={(e) => handleImageError(e, getDefaultTravelImage())}
            />
          </div>
          <div className="group relative overflow-hidden rounded-lg shadow-lg col-span-2 md:col-span-3">
            <img
              src={imgs[2]?.url}
              alt={imgs[2]?.title || '户外活动'}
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

export default BestPicks;
