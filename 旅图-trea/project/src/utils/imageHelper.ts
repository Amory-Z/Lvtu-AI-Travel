// Predefined high-quality images for popular Chinese cities and attractions
const cityImages: Record<string, string> = {
  '昆明': 'https://images.unsplash.com/photo-1590073242678-70ee3fc28e8e?w=800&h=600&fit=crop',
  '大理': 'https://images.unsplash.com/photo-1590159845815-8f038dd5d0e1?w=800&h=600&fit=crop',
  '丽江': 'https://images.unsplash.com/photo-1598965675045-dc2ab8f04458?w=800&h=600&fit=crop',
  '香格里拉': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
  '泸沽湖': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
  '北京': 'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&h=600&fit=crop',
  '上海': 'https://images.unsplash.com/photo-1548919973-5cef591cdbc9?w=800&h=600&fit=crop',
  '成都': 'https://images.unsplash.com/photo-1590159845815-8f038dd5d0e1?w=800&h=600&fit=crop',
  '西安': 'https://images.unsplash.com/photo-1508964942454-1a56651d54ac?w=800&h=600&fit=crop',
  '杭州': 'https://images.unsplash.com/photo-1589483232748-515c00508e8f?w=800&h=600&fit=crop',
  '苏州': 'https://images.unsplash.com/photo-1589483232748-515c00508e8f?w=800&h=600&fit=crop',
  '桂林': 'https://images.unsplash.com/photo-1590073242678-70ee3fc28e8e?w=800&h=600&fit=crop',
  '张家界': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
  '三亚': 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800&h=600&fit=crop',
  '厦门': 'https://images.unsplash.com/photo-1564868798694-29b77fdadd89?w=800&h=600&fit=crop',
  '青岛': 'https://images.unsplash.com/photo-1527004013197-933c4bb611b3?w=800&h=600&fit=crop',
  '拉萨': 'https://images.unsplash.com/photo-1519904981063-b0cf448d479e?w=800&h=600&fit=crop',
  '重庆': 'https://images.unsplash.com/photo-1590159845815-8f038dd5d0e1?w=800&h=600&fit=crop',
  '南京': 'https://images.unsplash.com/photo-1589483232748-515c00508e8f?w=800&h=600&fit=crop',
  '武汉': 'https://images.unsplash.com/photo-1590073242678-70ee3fc28e8e?w=800&h=600&fit=crop',
};

// Fallback images for different categories
const fallbackImages = {
  city: 'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&h=600&fit=crop',
  nature: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
  temple: 'https://images.unsplash.com/photo-1508964942454-1a56651d54ac?w=600&h=400&fit=crop',
  lake: 'https://images.unsplash.com/photo-1590159845815-8f038dd5d0e1?w=600&h=400&fit=crop',
  mountain: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop',
  food: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&h=400&fit=crop',
  hotel: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600&h=400&fit=crop',
};

// Helper function to get city image URL
export function getCityImageUrl(cityName: string): string {
  // Remove common suffixes
  const cleanCityName = cityName.replace(/市|省|自治区|特别行政区/g, '').trim();

  // Check if we have a predefined image
  if (cityImages[cleanCityName]) {
    return cityImages[cleanCityName];
  }

  // Return fallback city image
  return fallbackImages.city;
}

// Helper function to get attraction image URL
export function getAttractionImageUrl(attractionName: string, cityName?: string): string {
  // Try to match attraction type and return appropriate image
  const name = attractionName.toLowerCase();

  if (name.includes('寺') || name.includes('庙') || name.includes('宫')) {
    return fallbackImages.temple;
  }
  if (name.includes('湖') || name.includes('河') || name.includes('江')) {
    return fallbackImages.lake;
  }
  if (name.includes('山') || name.includes('峰') || name.includes('岭')) {
    return fallbackImages.mountain;
  }
  if (name.includes('公园') || name.includes('园')) {
    return fallbackImages.nature;
  }

  // If city name is provided, try to use city image
  if (cityName) {
    const cleanCityName = cityName.replace(/市|省|自治区|特别行政区/g, '').trim();
    if (cityImages[cleanCityName]) {
      return cityImages[cleanCityName];
    }
  }

  // Default to nature image
  return fallbackImages.nature;
}

// Helper function to get activity image based on type
export function getActivityImageUrl(activityType: string, location?: string): string {
  switch (activityType) {
    case 'meal':
      return fallbackImages.food;
    case 'hotel':
      return fallbackImages.hotel;
    case 'attraction':
      return fallbackImages.nature;
    default:
      return fallbackImages.city;
  }
}

// Fallback for default travel image
export function getDefaultTravelImage(): string {
  return fallbackImages.nature;
}

// Function to add image error handling
export function handleImageError(event: React.SyntheticEvent<HTMLImageElement>, fallbackUrl?: string): void {
  const img = event.currentTarget;
  if (fallbackUrl && img.src !== fallbackUrl) {
    img.src = fallbackUrl;
  } else {
    img.src = fallbackImages.nature;
  }
}

// Alternative: Use Pexels API (requires API key but provides better quality)
// You can switch to this if you want to integrate Pexels
export async function fetchPexelsImage(query: string, apiKey: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1`,
      {
        headers: {
          'Authorization': apiKey,
        },
      }
    );

    const data = await response.json();
    if (data.photos && data.photos.length > 0) {
      return data.photos[0].src.large;
    }

    return null;
  } catch (error) {
    console.error('Error fetching Pexels image:', error);
    return null;
  }
}

// Multi-source aggregator: fetch diversified images via Supabase Edge Function
export interface AggregatedImageItem {
  url: string;
  source: string;
  title?: string;
  author?: string;
  pageUrl?: string;
}

export async function fetchMultiSourceImages(
  query: string,
  city?: string,
  count: number = 6,
  sources?: string[]
): Promise<{ urls: string[]; items?: AggregatedImageItem[] }> {
  try {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fetch-place-images`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        apikey: `${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ query, city, count, sources }),
    });
    if (!res.ok) throw new Error(`fetch-place-images ${res.status}`);
    const json = await res.json();
    const urls: string[] = Array.isArray(json?.urls) ? json.urls : [];
    const items: AggregatedImageItem[] | undefined = Array.isArray(json?.items) ? json.items : undefined;
    return { urls, items };
  } catch (err) {
    console.error('fetchMultiSourceImages error:', err);
    return { urls: [] };
  }
}
