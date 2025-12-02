import React from 'react';

export default function Terms() {
  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-sky-50 to-white">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 mb-6">服务条款</h1>
        <p className="text-gray-600 mb-8">最后更新：2024-10-09</p>

        <div className="space-y-6 text-gray-700">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">接受条款</h2>
            <p>当你使用旅图平台提供的服务，即表示你同意遵守本服务条款以及平台发布的其他政策。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">用户责任</h2>
            <p>你承诺在平台上发布的内容真实合法，不侵犯任何第三方权益，不包含违法或不当信息。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">服务变更</h2>
            <p>我们可能会不时更新或调整平台功能，以提升用户体验。对于重大变更，我们会提前通知。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">免责声明</h2>
            <p>旅图平台提供的信息仅供参考，行程安排可能受天气、交通等因素影响。由此产生的风险和损失由用户自行承担。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">联系我们</h2>
            <p>关于服务条款的任何问题，欢迎前往“联系我们”页面与我们取得联系。</p>
          </section>
        </div>
      </div>
    </div>
  );
}