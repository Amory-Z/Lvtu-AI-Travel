import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Map, Menu, X, LogIn, User, LogOut, Sparkles, Upload } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface NavigationProps {
  onStartTrip?: () => void;
}

export default function Navigation({ onStartTrip }: NavigationProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-gray-900/80 backdrop-blur-md border-b border-gray-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 group">
            <div className="relative">
              <Map className="w-8 h-8 text-blue-400 transform group-hover:scale-110 transition-transform duration-300" />
            </div>
            <span className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              旅图
            </span>
          </Link>

          {/* Desktop Nav & CTA */}
          <div className="hidden md:flex items-center space-x-6">
            <Link to="/regions" className="text-gray-300 hover:text-white font-medium transition-colors">热门目的地</Link>
            <Link to="/community" className="text-gray-300 hover:text-white font-medium transition-colors">社区</Link>
            <Link to="/my-trips" className="text-gray-300 hover:text-white font-medium transition-colors">我的行程</Link>
            {/* 新增：开始行程 / 导入行程 */}
            <button
              onClick={() => onStartTrip ? onStartTrip() : navigate('/trip-planning')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold hover:shadow-md hover:scale-[1.02] transition-all"
            >
              <Sparkles className="w-4 h-4" /> 开始行程
            </button>
            <button
              onClick={() => navigate('/import-trip')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-sky-500 text-sky-200 hover:bg-sky-600/20 transition-all"
            >
              <Upload className="w-4 h-4" /> 导入行程
            </button>
            {user ? (
              <div className="relative">
                <button onClick={() => setIsUserMenuOpen(!isUserMenuOpen)} className="flex items-center space-x-2">
                  <User className="w-6 h-6 text-gray-300" />
                  <span className="text-gray-300 font-medium">{user.email}</span>
                </button>
                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-gray-800 rounded-md shadow-lg py-1">
                    <button onClick={handleSignOut} className="flex items-center w-full px-4 py-2 text-sm text-gray-300 hover:bg-gray-700">
                      <LogOut className="w-4 h-4 mr-2" />
                      注销
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  to="/login"
                  className="px-4 py-2 text-gray-300 hover:text-white font-medium transition-colors"
                >
                  登录
                </Link>
                <Link
                  to="/register"
                  className="px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-full hover:bg-blue-700 transition-all duration-300"
                >
                  注册
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-gray-300 hover:bg-gray-800 transition-colors"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden py-4 space-y-2 animate-fadeIn">
            {user ? (
              <div className="flex flex-col space-y-2 mt-4">
                <Link to="/regions" onClick={() => setIsMobileMenuOpen(false)} className="block px-4 py-2 text-gray-300 hover:bg-gray-800 rounded-md">热门目的地</Link>
                <Link to="/community" onClick={() => setIsMobileMenuOpen(false)} className="block px-4 py-2 text-gray-300 hover:bg-gray-800 rounded-md">社区</Link>
                <Link to="/my-trips" onClick={() => setIsMobileMenuOpen(false)} className="block px-4 py-2 text-gray-300 hover:bg-gray-800 rounded-md">我的行程</Link>
                {/* 新增：移动端开始/导入 */}
                <button onClick={() => { onStartTrip ? onStartTrip() : navigate('/trip-planning'); setIsMobileMenuOpen(false); }} className="w-full flex items-center justify-center space-x-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold rounded-full hover:shadow-md transition-all duration-300">
                  <Sparkles className="w-4 h-4" />
                  <span>开始行程</span>
                </button>
                <button onClick={() => { navigate('/import-trip'); setIsMobileMenuOpen(false); }} className="w-full flex items-center justify-center space-x-2 px-6 py-3 border-2 border-sky-600 text-sky-300 font-semibold rounded-full hover:bg-sky-600/20 transition-all duration-300">
                  <Upload className="w-4 h-4" />
                  <span>导入行程</span>
                </button>
                <button onClick={() => { handleSignOut(); setIsMobileMenuOpen(false); }} className="w-full flex items-center justify-center space-x-2 px-6 py-3 border-2 border-red-600 text-red-400 font-semibold rounded-full hover:bg-red-600/20 transition-all duration-300">
                  <LogOut className="w-4 h-4" />
                  <span>注销</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col space-y-2 mt-4">
                <Link
                  to="/regions"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-4 py-2 text-gray-300 hover:bg-gray-800 rounded-md"
                >
                  热门目的地
                </Link>
                <Link
                  to="/community"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-4 py-2 text-gray-300 hover:bg-gray-800 rounded-md"
                >
                  社区
                </Link>
                {/* 新增：移动端开始/导入 */}
                <button onClick={() => { onStartTrip ? onStartTrip() : navigate('/trip-planning'); setIsMobileMenuOpen(false); }} className="w-full flex items-center justify-center space-x-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold rounded-full hover:shadow-md transition-all duration-300">
                  <Sparkles className="w-4 h-4" />
                  <span>开始行程</span>
                </button>
                <button onClick={() => { navigate('/import-trip'); setIsMobileMenuOpen(false); }} className="w-full flex items-center justify-center space-x-2 px-6 py-3 border-2 border-sky-600 text-sky-300 font-semibold rounded-full hover:bg-sky-600/20 transition-all duration-300">
                  <Upload className="w-4 h-4" />
                  <span>导入行程</span>
                </button>
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center space-x-2 px-6 py-3 border-2 border-blue-600 text-blue-400 font-semibold rounded-full hover:bg-blue-600/20 transition-all duration-300"
                >
                  <LogIn className="w-4 h-4" />
                  <span>登录</span>
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full px-6 py-3 bg-blue-600 text-white font-semibold rounded-full hover:bg-blue-700 transition-all duration-300 text-center"
                >
                  注册
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
