import React from 'react';
import { Link } from 'react-router-dom';

export default function Help() {
  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-purple-50 to-white">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 mb-6">帮助中心</h1>
        <p className="text-gray-600 mb-8">在这里你可以找到常见问题的答案与使用指南。</p>

        <div className="space-y-8">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">常见问题（FAQ）</h2>
            <ul className="list-disc list-inside text-gray-700 space-y-2">
              <li>如何创建新的行程？前往“我的行程”点击“开始规划”。</li>
              <li>如何分享行程？在行程详情页点击“分享”即可生成链接。</li>
              <li>无法登录怎么办？请尝试重置密码或联系支持。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">使用指南</h2>
            <ol className="list-decimal list-inside text-gray-700 space-y-2">
              <li>探索热门目的地，收藏你想去的地方。</li>
              <li>在“我的行程”中创建计划，添加每日安排与预算。</li>
              <li>完成后可导出行程或分享给好友。</li>
            </ol>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">需要更多帮助？</h2>
            <p className="text-gray-700">你可以通过以下页面获取更多信息：</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to="/contact" className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700">联系我们</Link>
              <Link to="/privacy" className="px-4 py-2 rounded-md bg-gray-100 text-gray-900 hover:bg-gray-200">隐私政策</Link>
              <Link to="/terms" className="px-4 py-2 rounded-md bg-gray-100 text-gray-900 hover:bg-gray-200">服务条款</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}