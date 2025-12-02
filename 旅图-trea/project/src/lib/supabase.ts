import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Region = {
  id: string;
  name: string;
  country: string;
  description: string;
  image_url: string | null;
  tags: string[];
  featured: boolean;
  created_at: string;
};

export type Trip = {
  id: string;
  user_id: string;
  destination: string;
  budget: number;
  season: string;
  duration: number;
  preferences: {
    nature: number;
    food: number;
    culture: number;
    // 新增：是否首次到访与其他要求（可选）
    firstTimeVisit?: '是' | '不是' | '团队中有人第一次去';
    otherRequirements?: string;
  };
  itinerary: any;
  status: 'draft' | 'planned' | 'completed';
  created_at: string;
  updated_at: string;
  planning_messages?: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
  }>;
  planning_stage?: 'initial' | 'route_selection' | 'detail_planning' | 'completed';
  parsed_itinerary?: {
    destinations: Array<{
      city: string;
      country: string;
      dates: string;
      description: string;
      highlights: string[];
      image?: string;
    }>;
    schedule: Array<{
      day: number;
      date: string;
      city: string;
      activities: Array<{
        id: string;
        time: string;
        title: string;
        description?: string;
        type: 'arrival' | 'hotel' | 'meal' | 'attraction' | 'activity' | 'transport';
        location?: string;
        image?: string;
        tags?: string[];
      }>;
    }>;
  };
  itinerary_generated_at?: string;
  raw_itinerary_text?: string;
};

export type CommunityPost = {
  id: string;
  user_id: string;
  trip_id: string | null;
  title: string;
  content: string;
  images: string[];
  tags: string[];
  likes_count: number;
  comments_count: number;
  created_at: string;
  updated_at: string;
  user_profiles?: UserProfile;
  liked_by_user?: boolean;
  comments?: PostComment[];
};

export type PostComment = {
  id: string;
  user_id: string;
  post_id: string;
  content: string;
  created_at: string;
  user_profiles?: UserProfile;
};

export type PlaceComment = {
  id: string;
  user_id: string;
  trip_id?: string | null;
  place_name: string;
  city?: string | null;
  content: string;
  created_at: string;
  user_profiles?: UserProfile;
};

export type UserProfile = {
  id: string;
  updated_at: string | null;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  website: string | null;
};
