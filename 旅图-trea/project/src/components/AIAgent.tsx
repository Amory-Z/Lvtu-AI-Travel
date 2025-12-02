import React from 'react';
import { Zap, Clock, Star } from 'lucide-react';
import { Link } from 'react-router-dom';

const features = [
  { icon: Zap, title: '秒级生成行程', description: '秒级生成完整旅行计划，含机票、酒店与活动。' },
  { icon: Clock, title: '实时价格与库存', description: '实时查询价格与库存，帮你获取更优选择。' },
  { icon: Star, title: '个性化推荐', description: 'AI学习你的旅行偏好，推荐更贴合的行程。' },
];

const AIAgent: React.FC = () => {
  return (
    <section className="bg-gray-800 text-white py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent mb-6">
            拥有 AI 超能力的私人旅行管家
          </h2>
          <p className="max-w-3xl mx-auto text-lg md:text-xl text-gray-300">
            我们将资深旅行顾问的经验与 AI 能力结合，带来前所未有的智能旅行规划体验。
          </p>
          <div className="mt-8">
            <Link
              to="/trip-planning"
              className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 transition-all shadow-lg">
              <span className="font-semibold">立即体验 AI 旅行助手</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
          {features.map((feature, index) => (
            <div key={index} className="text-center p-6 bg-gray-900/50 rounded-lg">
              <div className="flex justify-center items-center mb-4">
                <div className="p-3 bg-blue-600/20 rounded-full">
                  <feature.icon className="w-8 h-8 text-blue-400" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">{feature.title}</h3>
              <p className="text-gray-300">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default AIAgent;