import React from 'react';
import { Link } from 'react-router-dom';

const Footer: React.FC = () => {
  return (
    <footer className="bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-gray-400 tracking-wider uppercase">产品</h3>
            <ul className="mt-4 space-y-4">
              <li><Link to="/regions" className="text-base text-gray-300 hover:text-white">热门目的地</Link></li>
              <li><Link to="/community" className="text-base text-gray-300 hover:text-white">社区</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-400 tracking-wider uppercase">公司</h3>
            <ul className="mt-4 space-y-4">
              <li><Link to="/about" className="text-base text-gray-300 hover:text-white">关于我们</Link></li>
              <li><a href="#" className="text-base text-gray-300 hover:text-white">博客</a></li>
              <li><a href="#" className="text-base text-gray-300 hover:text-white">加入我们</a></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-400 tracking-wider uppercase">法律</h3>
            <ul className="mt-4 space-y-4">
              <li><Link to="/privacy" className="text-base text-gray-300 hover:text-white">隐私政策</Link></li>
              <li><Link to="/terms" className="text-base text-gray-300 hover:text-white">服务条款</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-400 tracking-wider uppercase">联系</h3>
            <ul className="mt-4 space-y-4">
              <li><Link to="/contact" className="text-base text-gray-300 hover:text-white">联系我们</Link></li>
              <li><Link to="/help" className="text-base text-gray-300 hover:text-white">帮助中心</Link></li>
              <li><a href="#" className="text-base text-gray-300 hover:text-white">微博</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-gray-700 pt-8 md:flex md:items-center md:justify-between">
          <p className="mt-8 text-base text-gray-400 md:mt-0 md:order-1">&copy; 2024 旅图. 保留所有权利。</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;