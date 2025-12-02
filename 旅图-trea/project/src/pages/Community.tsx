import { useEffect, useState } from 'react';
import { Heart, MessageCircle, Share2, Search, TrendingUp, Clock, PlusCircle } from 'lucide-react';
import { supabase, type CommunityPost, type PostComment } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import ShareTripModal from '../components/ShareTripModal';

export default function Community() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');
  const [visibleComments, setVisibleComments] = useState<Record<string, boolean>>({});
  const [showShareModal, setShowShareModal] = useState(false);

  useEffect(() => {
    loadPosts();
  }, [sortBy]);

  const loadPosts = async () => {
    setLoading(true);

    try {
      let query = supabase
        .from('community_posts')
        .select('*');

      if (sortBy === 'latest') {
        query = query.order('created_at', { ascending: false });
      } else {
        query = query.order('likes_count', { ascending: false });
      }

      const { data: postsData, error: postsError } = await query;

      if (postsError) {
        console.error('Error loading posts:', postsError);
        setPosts([]);
        setLoading(false);
        return;
      }

      const postsWithProfiles = await Promise.all(
        (postsData || []).map(async (post) => {
          const { data: profile } = await supabase
            .from('user_profiles')
            .select('username, avatar_url')
            .eq('id', post.user_id)
            .maybeSingle();

          return {
            ...post,
            user_profiles: profile || { username: '匿名用户', avatar_url: null }
          };
        })
      );

      setPosts(postsWithProfiles);
    } catch (error) {
      console.error('Error loading posts:', error);
      setPosts([]);
    }

    setLoading(false);
  };

  const handleLike = async (postId: string) => {
    if (!user) {
      alert('请先登录');
      return;
    }

    // Optimistic UI update
    const originalPosts = [...posts];
    const updatedPosts = posts.map(p => {
      if (p.id === postId) {
        const userLiked = p.liked_by_user;
        return {
          ...p,
          likes_count: p.likes_count + (userLiked ? -1 : 1),
          liked_by_user: !userLiked
        };
      }
      return p;
    });
    setPosts(updatedPosts);

    try {
      if (updatedPosts.find(p => p.id === postId)?.liked_by_user) {
        // Add like
        const { error } = await supabase.rpc('increment_like_count', { post_id_arg: postId, user_id_arg: user.id });
        if (error) throw error;
      } else {
        // Remove like
        const { error } = await supabase.rpc('decrement_like_count', { post_id_arg: postId, user_id_arg: user.id });
        if (error) throw error;
      }
    } catch (error) {
      console.error('Error handling like:', error);
      // Revert UI on error
      setPosts(originalPosts);
      alert('操作失败，请重试');
    }
  };

  const handleCommentSubmit = async (postId: string, content: string) => {
    if (!user) {
      alert('请先登录');
      return;
    }
    if (!content.trim()) {
      return;
    }

    try {
      const { data, error } = await supabase
        .from('post_comments')
        .insert({ post_id: postId, user_id: user.id, content })
        .select('*, user_profiles(*)')
        .single();

      if (error) throw error;

      const newComment = data as PostComment;

      const updatedPosts = posts.map(p => {
        if (p.id === postId) {
          return {
            ...p,
            comments_count: p.comments_count + 1,
            comments: [...(p.comments || []), newComment]
          };
        }
        return p;
      });
      setPosts(updatedPosts);

    } catch (error) {
      console.error('Error submitting comment:', error);
      alert('评论失败，请重试');
    }
  };

  const toggleComments = (postId: string) => {
    setVisibleComments(prev => ({ ...prev, [postId]: !prev[postId] }));
  };

  const filteredPosts = posts.filter((post) =>
    post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 7) return `${diffDays}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-sky-50 to-white">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
            <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent">
              旅行社区
            </span>
          </h1>
          <p className="text-xl text-gray-600">
            分享你的旅行故事，发现他人的精彩经历
          </p>
        </div>

        {/* Action Bar */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
          {user && (
            <button
              onClick={() => setShowShareModal(true)}
              className="flex items-center justify-center space-x-2 px-6 py-3 bg-gradient-to-r from-sky-600 to-emerald-600 text-white rounded-lg hover:from-sky-700 hover:to-emerald-700 transition-all font-medium shadow-lg hover:shadow-xl"
            >
              <PlusCircle className="w-5 h-5" />
              <span>分享旅行故事</span>
            </button>
          )}
        </div>

        {/* Search and Sort */}
        <div className="mb-8 flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索帖子、标签..."
              className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-transparent"
            />
          </div>

          {/* Sort Buttons */}
          <div className="flex bg-white rounded-lg border border-gray-300 p-1">
            <button
              onClick={() => setSortBy('latest')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md font-medium transition-all ${
                sortBy === 'latest'
                  ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                  : 'text-gray-700 hover:text-sky-600'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>最新</span>
            </button>
            <button
              onClick={() => setSortBy('popular')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md font-medium transition-all ${
                sortBy === 'popular'
                  ? 'bg-gradient-to-r from-sky-600 to-emerald-600 text-white'
                  : 'text-gray-700 hover:text-sky-600'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>热门</span>
            </button>
          </div>
        </div>

        {/* Posts Grid */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-sky-500 border-t-transparent" />
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="text-center py-16">
            <MessageCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-xl text-gray-600">暂无社区帖子</p>
            <p className="text-gray-500 mt-2">成为第一个分享旅行故事的人吧！</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPosts.map((post) => (
              <div
                key={post.id}
                className="group bg-white rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2"
              >
                {/* Image Preview */}
                {post.images.length > 0 && (
                  <div className="relative h-48 bg-gradient-to-br from-sky-200 to-emerald-200 overflow-hidden">
                    <img
                      src={post.images[0]}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  </div>
                )}

                {/* Content */}
                <div className="p-6">
                  {/* Author Info */}
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center text-white font-semibold">
                      {post.user_profiles?.avatar_url ? (
                        <img
                          src={post.user_profiles.avatar_url}
                          alt={post.user_profiles.username}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        post.user_profiles?.username?.charAt(0).toUpperCase() || 'U'
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {post.user_profiles?.username || '匿名用户'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDate(post.created_at)}
                      </p>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2 group-hover:text-sky-600 transition-colors">
                    {post.title}
                  </h3>

                  {/* Content */}
                  <p className="text-gray-600 text-sm mb-4 line-clamp-3">
                    {post.content}
                  </p>

                  {/* Tags */}
                  {post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {post.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-1 bg-sky-50 text-sky-700 text-xs font-medium rounded-full"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center space-x-4 text-gray-600 text-sm">
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <button
                        onClick={() => handleLike(post.id)}
                        className={`flex items-center space-x-1 hover:text-red-500 transition-colors ${
                          post.liked_by_user ? 'text-red-500' : ''
                        }`}
                      >
                        <Heart className="w-4 h-4" />
                        <span>{post.likes_count}</span>
                      </button>
                      <button
                        onClick={() => toggleComments(post.id)}
                        className="flex items-center space-x-1 hover:text-blue-500 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{post.comments_count}</span>
                      </button>
                      <div className="flex items-center space-x-1">
                        <Share2 className="w-4 h-4" />
                        <span>分享</span>
                      </div>
                    </div>
                  </div>
                  {visibleComments[post.id] && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <h4 className="text-lg font-semibold mb-2">评论</h4>
                      <div className="space-y-4">
                        {(post.comments || []).map((comment: PostComment) => (
                          <div key={comment.id} className="flex items-start space-x-3">
                            <img
                              src={comment.user_profiles?.avatar_url || `https://i.pravatar.cc/150?u=${comment.user_id}`}
                              alt={comment.user_profiles?.full_name || 'User'}
                              className="w-8 h-8 rounded-full"
                            />
                            <div className="flex-1">
                              <p className="font-semibold">{comment.user_profiles?.full_name || 'User'}</p>
                              <p className="text-gray-700">{comment.content}</p>
                              <p className="text-xs text-gray-500">{new Date(comment.created_at).toLocaleString()}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const formData = new FormData(e.currentTarget);
                          const content = formData.get('comment') as string;
                          handleCommentSubmit(post.id, content);
                          e.currentTarget.reset();
                        }}
                        className="mt-4 flex items-center space-x-2"
                      >
                        <input
                          type="text"
                          name="comment"
                          placeholder="添加评论..."
                          className="flex-grow border border-gray-300 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="submit"
                          className="bg-blue-500 text-white rounded-full px-4 py-2 hover:bg-blue-600 transition-colors"
                        >
                          发送
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {showShareModal && (
          <ShareTripModal
            onClose={() => setShowShareModal(false)}
            onSuccess={() => {
              setShowShareModal(false);
              loadPosts();
            }}
          />
        )}
      </div>
    </div>
  );
}
