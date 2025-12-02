import React from 'react';

export default function Privacy() {
  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-sky-50 to-white">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 mb-6">隐私政策</h1>
        <p className="text-gray-600 mb-8">最后更新：2024-10-09</p>

        <div className="space-y-6 text-gray-700">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">我们收集的信息</h2>
            <p>当你使用旅图平台时，我们可能会收集以下信息：</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>账户信息（邮箱、昵称等）</li>
              <li>你创建的行程及偏好设置</li>
              <li>与AI助手的对话内容（用于改进服务体验）</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">信息的使用</h2>
            <p>我们使用这些信息为你提供个性化旅行规划、社区交流及相关功能，并用于产品改进与安全保障。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">数据安全</h2>
            <p>我们采用行业标准的安全措施保护你的数据安全，并仅在必要时访问或处理你的数据。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">你的权利</h2>
            <p>你可以随时查看、导出、修改或删除你的个人信息。如需帮助，请前往联系我们页面与我们取得联系。</p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">联系我们</h2>
            <p>若你对隐私政策有任何疑问，请访问“联系我们”页面反馈问题。</p>
          </section>
        </div>
      </div>
    </div>
  );
}