
export type AccessibilityMode = 'standard' | 'audio' | 'low-vision' | 'distraction-free';
export type ContrastMode = 'normal' | 'yellow-on-black' | 'white-on-black';
export type FontFamily = 'sans' | 'opendyslexic';

export interface AppSettings {
  mode: AccessibilityMode;
  contrast: ContrastMode;
  fontSize: number; // Percentage (e.g., 100, 150, 200)
  fontFamily: FontFamily;
  bionicReading: boolean;
  motionEnabled: boolean;
  isPremium: boolean;
  voiceNavEnabled: boolean;
}

export interface NewsArticle {
  id: string;
  title: string;
  snippet: string;
  content: string; // Full text or extended snippet for AI summary
  source: string;
  url: string;
  image: string;
  date: string;
  category: string;
}

export interface SmartBrief {
  summary: string;
  disclaimer: string;
}
