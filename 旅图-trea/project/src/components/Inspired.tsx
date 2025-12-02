import React, { useMemo } from 'react';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';
import { pickRandomImages } from '../data/galleryImages';

const Inspired: React.FC = () => {
  const img = useMemo(() => pickRandomImages(1)[0], []);

  return (
    <section className="bg-gray-800 text-white py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
        <div className="relative h-96">
          {/* Phone mockup will go here */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-[500px] bg-gray-900 rounded-3xl border-8 border-gray-700 shadow-2xl">
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-16 h-4 bg-gray-900 rounded-full"></div>
            <div className="absolute inset-0 bg-black rounded-3xl p-1">
              <div className="w-full h-full overflow-hidden rounded-[1.2rem]">
                <img
                  src={img?.url}
                  alt={img?.title || '应用截图'}
                  className="object-cover w-full h-full"
                  loading="lazy"
                  onError={(e) => handleImageError(e, getDefaultTravelImage())}
                />
              </div>
            </div>
          </div>
        </div>
        <div className="text-center md:text-left">
          <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-6">
            随时随地获得灵感？
          </h2>
          <p className="text-lg md:text-xl text-gray-300">
            移动端可随时查看行程、获取实时更新，并发现新的目的地与玩法。
          </p>
        </div>
      </div>
    </section>
  );
};

export default Inspired;
