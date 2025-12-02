import { Sparkles, ArrowRight } from 'lucide-react';

import { Search } from 'lucide-react';

interface HeroProps {
  onStartTrip?: () => void;
}

export default function Hero({ onStartTrip }: HeroProps) {
  return (
    <section className="relative bg-gray-900 text-white pt-48 pb-32 px-4 sm:px-6 lg:px-8 flex items-center justify-center min-h-screen">
      {/* Background Animation */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-gray-900 via-gray-800 to-black"></div>
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse animation-delay-2000"></div>
      </div>

      <div className="relative z-10 text-center max-w-4xl mx-auto">
        {/* Main Heading */}
        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 animate-fadeInUp">
          <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            你的AI旅行管家
          </span>
        </h1>

        {/* Subheading */}
        <p className="text-xl sm:text-2xl text-gray-300 mb-12 max-w-2xl mx-auto leading-relaxed animate-fadeInUp animation-delay-200">
          无表单、无表格、无需打开一堆标签页。
          <br />
          只需开启你的下一段旅程。
        </p>

        {/* CTA Button */}
        <div className="relative max-w-2xl mx-auto animate-fadeInUp animation-delay-400">
          <button
            type="button"
            onClick={onStartTrip}
            className="w-full px-6 py-4 bg-gradient-to-r from-sky-600 to-blue-600 rounded-full font-semibold text-white shadow-lg hover:from-sky-700 hover:to-blue-700 hover:shadow-xl transition-all flex items-center justify-center gap-2"
          >
            <Sparkles className="w-5 h-5" />
            开始行程
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
