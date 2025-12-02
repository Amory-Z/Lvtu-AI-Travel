import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import Hero from '../components/Hero';
import DreamTrip from '../components/DreamTrip';
import TailoredTravel from '../components/TailoredTravel';
import AIAgent from '../components/AIAgent';
import BestPicks from '../components/BestPicks';
import Inspired from '../components/Inspired';
import Testimonials from '../components/Testimonials';
import TripModal from '../components/TripModal';
import ImportTripInline from '../components/ImportTripInline';

const Home: React.FC = () => {
  const [isTripModalOpen, setIsTripModalOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <main className="flex-grow">
      {/* 顶部：Hero + 首屏加入开始方式 */}
      <Hero onStartTrip={() => setIsTripModalOpen(true)} />

      {/* 首屏：选择你的开始方式，直接可见 */}
      <section className="bg-gradient-to-b from-sky-50 to-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900">选择你的开始方式</h2>
            <p className="text-gray-600 mt-2">可以导入已有计划，或直接由 AI 为你定制新行程</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* 左侧：首页内嵌导入行程 */}
            <ImportTripInline />

            {/* 右侧：直接开始行程卡片 */}
            <div className="group bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-200 rounded-2xl p-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-white">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-gray-900">直接开始行程</h3>
              </div>
              <p className="text-gray-700 mb-6">无需准备，填写偏好即可由 AI 生成你的专属计划。</p>
              <button
                onClick={() => setIsTripModalOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold hover:shadow-md hover:scale-[1.02] transition-all"
              >
                立即开始
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 继续介绍 AI 旅行管家 */}
      <AIAgent />

      {/* 其他内容保持原顺序 */}
      <DreamTrip />
      <TailoredTravel />
      <BestPicks />
      <Inspired />
      <Testimonials />
      {isTripModalOpen && (
        <TripModal isOpen={isTripModalOpen} onClose={() => setIsTripModalOpen(false)} />
      )}
    </main>
  );
};

export default Home;
