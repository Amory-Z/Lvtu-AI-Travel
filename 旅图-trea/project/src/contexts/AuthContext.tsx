import { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, username: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Offline auth helpers
const OFFLINE_AUTH = import.meta.env.VITE_OFFLINE_AUTH === 'true';
const OFFLINE_USERS_KEY = 'offline_auth_users';
const OFFLINE_SESSION_KEY = 'offline_auth_session';

type OfflineUserRecord = { id: string; email: string; password: string; username?: string };

function loadOfflineUsers(): Record<string, OfflineUserRecord> {
  try {
    const raw = localStorage.getItem(OFFLINE_USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveOfflineUsers(users: Record<string, OfflineUserRecord>) {
  localStorage.setItem(OFFLINE_USERS_KEY, JSON.stringify(users));
}

function getOfflineSessionEmail(): string | null {
  return localStorage.getItem(OFFLINE_SESSION_KEY);
}

function setOfflineSessionEmail(email: string) {
  localStorage.setItem(OFFLINE_SESSION_KEY, email);
}

function clearOfflineSessionEmail() {
  localStorage.removeItem(OFFLINE_SESSION_KEY);
}

function makeFakeUser(email: string, id: string): User {
  // Minimal fake user object for UI usage
  const u: any = {
    id,
    email,
    user_metadata: { offline: true },
  };
  return u as User;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (OFFLINE_AUTH) {
      console.log('🔍 离线认证模式启用');
      const email = getOfflineSessionEmail();
      console.log('📧 从 localStorage 获取的邮箱:', email);
      if (email) {
        const users = loadOfflineUsers();
        console.log('👥 离线用户数据:', users);
        const rec = users[email];
        if (rec) {
          console.log('✅ 找到用户记录，设置用户状态');
          setUser(makeFakeUser(email, rec.id));
        } else {
          console.log('❌ 未找到用户记录');
        }
      } else {
        console.log('📧 localStorage 中没有保存的邮箱');
      }
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      (async () => {
        setUser(session?.user ?? null);
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    if (OFFLINE_AUTH) {
      console.log('🔐 离线登录尝试:', email);
      const users = loadOfflineUsers();
      console.log('👥 当前离线用户:', Object.keys(users));
      const rec = users[email];
      if (!rec || rec.password !== password) {
        console.log('❌ 登录失败: 邮箱或密码不正确');
        throw new Error('邮箱或密码不正确（离线模式）');
      }
      console.log('✅ 登录成功，保存会话');
      setOfflineSessionEmail(email);
      setUser(makeFakeUser(email, rec.id));
      console.log('🎉 用户状态已更新');
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, username: string) => {
    if (OFFLINE_AUTH) {
      console.log('📝 离线注册尝试:', email);
      if (!email || !password) throw new Error('请输入邮箱和密码（离线模式）');
      if (password.length < 6) throw new Error('密码至少6位（离线模式）');
      const users = loadOfflineUsers();
      if (users[email]) {
        console.log('❌ 注册失败: 邮箱已存在');
        throw new Error('该邮箱已注册（离线模式）');
      }
      const id = 'offline-' + btoa(email);
      users[email] = { id, email, password, username };
      saveOfflineUsers(users);
      console.log('✅ 用户注册成功，保存会话');
      setOfflineSessionEmail(email);
      setUser(makeFakeUser(email, id));
      console.log('🎉 注册完成，用户状态已更新');
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) throw error;

    let userId = data.user?.id || null;
    let session = data.session || null;

    // 如果未返回会话，尝试自动登录以获取会话（本地环境通常无需邮箱确认）
    if (!session) {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (!signInError) {
        session = signInData.session || null;
        userId = signInData.user?.id || userId;
      } else {
        console.error('Auto sign-in after signUp failed:', signInError);
      }
    }

    if (userId) {
      const { error: profileError } = await supabase
        .from('user_profiles')
        .upsert(
          {
            id: userId,
            username,
            bio: '',
          },
          { onConflict: 'id' }
        );
      if (profileError) {
        console.error('Error creating/upserting profile:', profileError);
      }
    }
  };

  const signOut = async () => {
    if (OFFLINE_AUTH) {
      clearOfflineSessionEmail();
      setUser(null);
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
