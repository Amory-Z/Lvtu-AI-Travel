export interface GalleryImageItem {
  url: string;
  source: string;
  title?: string;
  author?: string;
  pageUrl?: string;
}

const topics = [
  'landscape',
  'nature',
  'mountain',
  'lake',
  'river',
  'temple',
  'ancient town',
  'old street',
  'architecture',
  'museum',
  'park',
  'city skyline',
  'night city',
  'bridge',
  'coast',
  'desert',
  'grassland',
  'forest',
  'canyon',
  'snow mountain',
  'island',
  'harbor',
  'historic site',
  'cultural festival',
  'street food',
  'national park',
  'beach sunrise',
  'beach sunset',
  'historic architecture',
  'city night view',
];

export const galleryImages: GalleryImageItem[] = Array.from({ length: 500 }).map((_, i) => {
  const t = topics[i % topics.length];
  const size = i % 3 === 0 ? '1920x1280' : i % 3 === 1 ? '1600x1067' : '2048x1365';
  const url = `https://source.unsplash.com/${size}/?${encodeURIComponent(t)}&sig=${i + 1}`;
  return { url, source: 'unsplash_cdn', title: t };
});

export function pickRandomImages(n: number): GalleryImageItem[] {
  const arr = [...galleryImages];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr.slice(0, Math.min(n, arr.length));
}
