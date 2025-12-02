import React from 'react';

const About: React.FC = () => {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-4xl font-bold mb-4">关于我们</h1>
      <p className="text-lg mb-4">
        欢迎来到旅图！我们致力于帮助您轻松规划和分享您的旅行。
      </p>
      <p className="text-lg mb-4">
        我们的平台利用人工智能，根据您的兴趣和偏好，为您生成个性化的旅行计划。您还可以与社区分享您的旅行故事，并从其他旅行者那里获得灵感。
      </p>
      <p className="text-lg">
        无论您是计划一次周末短途旅行，还是一次环球探险，旅图都将是您的得力助手。
      </p>
    </div>
  );
};

export default About;