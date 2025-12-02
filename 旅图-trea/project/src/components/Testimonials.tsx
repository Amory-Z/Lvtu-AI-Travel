import React, { useMemo } from 'react';
import { handleImageError, getDefaultTravelImage } from '../utils/imageHelper';

const baseTestimonials = [
  { quote: '这就是旅行规划的未来。我在几分钟内就制定好了日本的整趟行程！', author: 'John Doe' },
  { quote: '以前我需要花好几个小时来规划行程，现在午休时间就能搞定，太不可思议了！', author: 'Jane Smith' },
  { quote: '推荐非常精准，感觉这个应用比我更了解我自己。', author: 'Sam Wilson' },
];

const Testimonials: React.FC = () => {
  const faces = useMemo(() => baseTestimonials.map((_, i) => `https://source.unsplash.com/300x300/?portrait,face&sig=${i + Math.floor(Math.random()*10000)}`), []);
  const testimonials = baseTestimonials.map((t, i) => ({ ...t, image: faces[i] }));

  return (
    <section className="bg-gray-900 text-white py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-6">
            用户怎么说
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <div key={index} className="bg-gray-800/50 p-8 rounded-lg shadow-lg">
              <p className="text-lg text-gray-300 mb-6">"{testimonial.quote}"</p>
              <div className="flex items-center">
                <img
                  src={testimonial.image}
                  alt={testimonial.author}
                  className="w-12 h-12 rounded-full mr-4 object-cover"
                  loading="lazy"
                  onError={(e) => handleImageError(e, getDefaultTravelImage())}
                />
                <div>
                  <p className="font-semibold text-white">{testimonial.author}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
