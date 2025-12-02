import React, { useMemo, useState } from 'react';
import { pickRandomImages } from '../data/galleryImages';

const baseStyles = [
  { id: 'solo', title: '独行', description: '打造属于你的独自旅行。' },
  { id: 'couple', title: '情侣/伴侣', description: '计划一段完美的浪漫之旅。' },
  { id: 'family', title: '家庭', description: '与家人一起创造难忘回忆。' },
];

const TailoredTravel: React.FC = () => {
  const [selectedStyle, setSelectedStyle] = useState<string>('solo');

  const imgs = useMemo(() => pickRandomImages(3), []);
  const travelStyles = baseStyles.map((s, i) => ({ ...s, image: imgs[i]?.url }));

  return (
    <section className="bg-white py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-4xl font-bold text-gray-900 mb-10 text-center">量身定制的出行风格</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {travelStyles.map((style) => (
            <div
              key={style.id}
              className={`group overflow-hidden rounded-2xl shadow-md border ${selectedStyle === style.id ? 'border-sky-400' : 'border-gray-200'} hover:shadow-2xl transition-all cursor-pointer`}
              onClick={() => setSelectedStyle(style.id)}
            >
              <div className="h-56 relative overflow-hidden">
                <img src={style.image} alt={style.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>
                <div className="absolute bottom-4 left-4">
                  <h3 className="text-2xl font-bold text-white">{style.title}</h3>
                </div>
              </div>
              <div className="p-6">
                <p className="text-gray-600">{style.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TailoredTravel;
