
import { NewsArticle } from './types';

export const APP_THEMES = {
  'yellow-on-black': 'bg-black text-yellow-400 border-yellow-500',
  'white-on-black': 'bg-black text-white border-white',
  'normal': 'bg-white text-gray-900 border-gray-200'
};

// Fallback data in case API fails entirely
export const FALLBACK_NEWS: NewsArticle[] = [
  {
    id: 'fallback-1',
    title: 'Welcome to NewsAccess',
    snippet: 'We are currently fetching the latest stories for you. If this persists, please check your internet connection.',
    content: 'Welcome content.',
    source: 'System',
    url: '#',
    image: 'https://picsum.photos/seed/fallback/800/400',
    date: 'Just now',
    category: 'System'
  }
];
