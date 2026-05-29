import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Volume2, 
  Type, 
  Eye, 
  Settings as SettingsIcon, 
  ArrowRight, 
  ArrowLeft, 
  ExternalLink,
  Mic,
  Zap,
  CheckCircle,
  Play,
  Pause,
  Crown,
  ChevronRight,
  RefreshCw,
  Globe,
  Loader2,
  Info,
  Heart,
  X,
  Search
} from 'lucide-react';
import { AccessibilityMode, AppSettings, NewsArticle, SmartBrief } from './types';
import { APP_THEMES, FALLBACK_NEWS } from './constants';
import { generateSmartBrief, speakText, fetchLiveNews } from './services/geminiService';
import BionicText from './components/BionicText';

type ViewState = 'home' | 'news-feed' | 'article' | 'category-feed';

const App: React.FC = () => {
  // View State
  const [view, setView] = useState<ViewState>('home');
  const [isModeModalOpen, setIsModeModalOpen] = useState(false);
  const [pendingView, setPendingView] = useState<ViewState | null>(null);
  
  // Navigation History State
  const [returnView, setReturnView] = useState<ViewState>('news-feed');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>({
    mode: 'standard',
    contrast: 'normal',
    fontSize: 100,
    fontFamily: 'sans',
    bionicReading: false,
    motionEnabled: true,
    isPremium: false,
    voiceNavEnabled: false
  });
  
  // News Data State
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [isFetchingNews, setIsFetchingNews] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isListening, setIsListening] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeBrief, setActiveBrief] = useState<SmartBrief | null>(null);
  const [isLoadingBrief, setIsLoadingBrief] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [gapTime, setGapTime] = useState(0);

  const voiceRecognitionRef = useRef<any>(null);

  // Fetch News on Mount
  useEffect(() => {
    loadNews();
  }, []);

  const loadNews = async () => {
    setIsFetchingNews(true);
    setFetchError(false);
    try {
      const news = await fetchLiveNews();
      if (news && news.length > 0) {
        setArticles(news);
      } else {
        setArticles(FALLBACK_NEWS);
        setFetchError(true);
      }
    } catch (e) {
      setArticles(FALLBACK_NEWS);
      setFetchError(true);
    } finally {
      setIsFetchingNews(false);
    }
  };

  // Voice Navigation & Commands
  useEffect(() => {
    if (settings.voiceNavEnabled && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.lang = 'en-US';
      
      recognition.onresult = (event: any) => {
        const lastResult = event.results[event.results.length - 1][0].transcript.toLowerCase();
        
        // Navigation commands
        if (lastResult.includes('next')) handleNext();
        if (lastResult.includes('back') || lastResult.includes('previous')) handlePrev();
        if (lastResult.includes('read')) handleRead();
        if (lastResult.includes('home')) goHome();
        if (lastResult.includes('close') && view === 'article') closeArticle();
        if (lastResult.includes('news')) {
            if (view === 'home') handleGoToNewsStories();
        }
      };

      recognition.start();
      voiceRecognitionRef.current = recognition;
    } else {
      voiceRecognitionRef.current?.stop();
    }
    return () => voiceRecognitionRef.current?.stop();
  }, [settings.voiceNavEnabled, currentIndex, view, articles]);

  // Voice Search Functionality
  const startVoiceSearch = () => {
    if ('webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      setIsListening(true);

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setSearchQuery(transcript);
        setIsListening(false);
        
        // If we are on home, go to news feed to show results
        if (view === 'home') {
          setPendingView('news-feed');
          setIsModeModalOpen(true);
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } else {
      alert("Voice input is not supported in this browser.");
    }
  };

  const handleModeSelect = (mode: AccessibilityMode) => {
    // Apply presets based on mode
    const newSettings: AppSettings = {
        ...settings,
        mode: mode,
        // Reset defaults first
        voiceNavEnabled: false,
        contrast: 'normal',
        fontSize: 100,
        bionicReading: false,
        motionEnabled: true,
    };

    if (mode === 'audio') {
      newSettings.voiceNavEnabled = true;
    } else if (mode === 'low-vision') {
      newSettings.fontSize = 150;
      newSettings.contrast = 'yellow-on-black';
    } else if (mode === 'distraction-free') {
      newSettings.motionEnabled = false;
      newSettings.bionicReading = true;
    }

    setSettings(newSettings);
    setIsModeModalOpen(false);

    if (pendingView) {
        setView(pendingView);
        setPendingView(null);
    }
  };

  const handleGoToNewsStories = () => {
    setPendingView('news-feed');
    setIsModeModalOpen(true);
  };

  const handleOpenSettings = () => {
    setPendingView(null); // No navigation, just change settings in place
    setIsModeModalOpen(true);
  };

  const handleNext = useCallback(() => {
    if (currentIndex < articles.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setActiveBrief(null);
      setIsAudioPlaying(false);
      setGapTime(0);
    }
  }, [currentIndex, articles.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setActiveBrief(null);
      setIsAudioPlaying(false);
      setGapTime(0);
    }
  }, [currentIndex]);

  const goHome = useCallback(() => {
    setView('home');
    setActiveBrief(null);
    setIsAudioPlaying(false);
    setGapTime(0);
    setSearchQuery('');
  }, []);

  const openArticle = (id: string) => {
    const index = articles.findIndex(a => a.id === id);
    if (index !== -1) {
      setCurrentIndex(index);
      setReturnView(view); // Save current view to return to
      setView('article');
      setActiveBrief(null);
    }
  };

  const closeArticle = () => {
    setView(returnView);
    setActiveBrief(null);
    setIsAudioPlaying(false);
    // If returning to news feed or category feed, ensure scroll is handled if needed
    window.scrollTo(0,0);
  };

  const viewCategory = (category: string) => {
    setActiveCategory(category);
    setView('category-feed');
    window.scrollTo(0,0);
  };

  const backToMainFeed = () => {
    setActiveCategory(null);
    setView('news-feed');
    window.scrollTo(0,0);
  };

  const handleGetBrief = async () => {
    if (!settings.isPremium) {
      alert("Smart Brief is a Premium Feature. Upgrade for $4.99/mo.");
      return;
    }
    if (!articles[currentIndex]) return;
    setIsLoadingBrief(true);
    // Pass title and snippet to help the model search for the full story
    const brief = await generateSmartBrief(articles[currentIndex].title, articles[currentIndex].snippet);
    setActiveBrief(brief);
    setIsLoadingBrief(false);
  };

  const handleRead = async () => {
    if (!articles[currentIndex]) return;
    setIsAudioPlaying(true);
    const textToRead = activeBrief ? activeBrief.summary : (articles[currentIndex]?.snippet || '');
    await speakText(textToRead);
    
    if (currentIndex < articles.length - 1) {
      setGapTime(5);
    }
  };

  useEffect(() => {
    let interval: any;
    if (gapTime > 0) {
      interval = setInterval(() => {
        setGapTime(prev => {
          if (prev <= 1) {
            handleNext();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [gapTime, handleNext]);

  const togglePremium = () => {
    setSettings(prev => ({ ...prev, isPremium: !prev.isPremium }));
  };

  const currentArticle = articles[currentIndex];
  const themeClass = APP_THEMES[settings.contrast];
  const fontSizeStyle = { fontSize: `${settings.fontSize}%` };
  const fontFamilyClass = settings.fontFamily === 'opendyslexic' ? 'font-dyslexic' : 'font-sans';

  // Search Logic
  const filteredArticles = articles.filter(a => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return a.title.toLowerCase().includes(q) || a.snippet.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
  });

  // Group articles by category for Home View (only if no search query)
  const categories = Array.from(new Set(articles.map(a => a.category)));

  const renderHeader = () => (
    <header className="flex items-center justify-between p-4 border-b bg-inherit sticky top-0 z-50 shadow-sm transition-all z-40">
      <div className="flex items-center gap-4">
        <button 
          onClick={goHome} 
          className="font-black text-2xl tracking-tighter hover:opacity-70 transition-opacity flex items-center gap-2"
          aria-label="Home"
        >
          NA <span className="text-xs font-normal opacity-50 hidden sm:inline-block">| NewsAccess</span>
        </button>
      </div>
      <div className="flex gap-4 items-center">
        <button 
          onClick={togglePremium}
          className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${settings.isPremium ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'}`}
        >
          <Crown size={14} />
          {settings.isPremium ? 'PREMIUM' : 'FREE'}
        </button>
        <button 
          onClick={handleOpenSettings}
          aria-label="Settings"
          className="p-3 hover:bg-black/5 rounded-full transition-colors"
        >
          <SettingsIcon size={24} />
        </button>
      </div>
    </header>
  );

  const renderModeModal = () => (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 ${settings.contrast === 'yellow-on-black' ? 'bg-gray-900 border-2 border-yellow-400' : ''}`}>
        <div className="p-6 border-b flex justify-between items-center">
            <h2 className={`text-2xl font-bold ${settings.contrast === 'yellow-on-black' ? 'text-yellow-400' : 'text-gray-900'}`}>Choose Reading Mode</h2>
            <button onClick={() => setIsModeModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                <X size={24} className={settings.contrast === 'yellow-on-black' ? 'text-yellow-400' : 'text-gray-500'} />
            </button>
        </div>
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
            <button 
              onClick={() => handleModeSelect('audio')}
              className={`w-full p-6 border-4 rounded-2xl flex items-center gap-6 hover:scale-[1.02] transition-all text-left group ${settings.mode === 'audio' ? 'border-blue-600 bg-blue-50' : 'border-gray-100 hover:border-blue-300'}`}
            >
              <div className={`p-4 rounded-full ${settings.mode === 'audio' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}`}>
                  <Volume2 className="w-8 h-8" />
              </div>
              <div>
                <span className={`text-xl font-bold block ${settings.contrast === 'yellow-on-black' ? 'text-yellow-400' : 'text-gray-900'}`}>Listen</span>
                <span className={settings.contrast === 'yellow-on-black' ? 'text-yellow-200' : 'text-gray-500'}>Audio-first with voice navigation.</span>
              </div>
            </button>
            
            <button 
              onClick={() => handleModeSelect('low-vision')}
              className={`w-full p-6 border-4 rounded-2xl flex items-center gap-6 hover:scale-[1.02] transition-all text-left group ${settings.mode === 'low-vision' ? 'border-blue-600 bg-blue-50' : 'border-gray-100 hover:border-blue-300'}`}
            >
              <div className={`p-4 rounded-full ${settings.mode === 'low-vision' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}`}>
                  <Type className="w-8 h-8" />
              </div>
              <div>
                <span className={`text-xl font-bold block ${settings.contrast === 'yellow-on-black' ? 'text-yellow-400' : 'text-gray-900'}`}>Large Text</span>
                <span className={settings.contrast === 'yellow-on-black' ? 'text-yellow-200' : 'text-gray-500'}>High contrast and 150% scaling.</span>
              </div>
            </button>
            
            <button 
              onClick={() => handleModeSelect('distraction-free')}
              className={`w-full p-6 border-4 rounded-2xl flex items-center gap-6 hover:scale-[1.02] transition-all text-left group ${settings.mode === 'distraction-free' ? 'border-blue-600 bg-blue-50' : 'border-gray-100 hover:border-blue-300'}`}
            >
               <div className={`p-4 rounded-full ${settings.mode === 'distraction-free' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}`}>
                  <Zap className="w-8 h-8" />
              </div>
              <div>
                <span className={`text-xl font-bold block ${settings.contrast === 'yellow-on-black' ? 'text-yellow-400' : 'text-gray-900'}`}>Distraction Free</span>
                <span className={settings.contrast === 'yellow-on-black' ? 'text-yellow-200' : 'text-gray-500'}>Calm UI, no motion, Bionic Reading.</span>
              </div>
            </button>

            <button 
              onClick={() => handleModeSelect('standard')}
              className={`w-full p-6 border-4 rounded-2xl flex items-center gap-6 hover:scale-[1.02] transition-all text-left group ${settings.mode === 'standard' ? 'border-blue-600 bg-blue-50' : 'border-gray-100 hover:border-blue-300'}`}
            >
               <div className={`p-4 rounded-full ${settings.mode === 'standard' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-blue-100 group-hover:text-blue-600'}`}>
                  <Eye className="w-8 h-8" />
              </div>
              <div>
                <span className={`text-xl font-bold block ${settings.contrast === 'yellow-on-black' ? 'text-yellow-400' : 'text-gray-900'}`}>Standard</span>
                <span className={settings.contrast === 'yellow-on-black' ? 'text-yellow-200' : 'text-gray-500'}>Default view.</span>
              </div>
            </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`h-screen flex flex-col transition-all duration-300 ${themeClass} ${fontFamilyClass}`} style={fontSizeStyle}>
      {renderHeader()}
      {isModeModalOpen && renderModeModal()}

      <main className="flex-1 relative overflow-hidden flex flex-col">
        {view === 'home' ? (
          /* HOME INTRO VIEW */
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center max-w-2xl mx-auto animate-in fade-in duration-700">
             <div className="mb-8 p-6 bg-blue-100 rounded-full text-blue-600">
               <Heart size={64} fill="currentColor" />
             </div>
             <h1 className="text-4xl md:text-5xl font-black mb-6 leading-tight">News for Everyone</h1>
             <p className="text-xl md:text-2xl opacity-70 mb-8 leading-relaxed">
               NewsAccess bridges the gap for readers with different needs. By offering specialized reading modes—Audio, Large Text, and Distraction-Free—we ensure everyone stays informed, regardless of ability.
             </p>
             <div className="grid gap-4 w-full max-w-md">
                <button 
                  onClick={handleGoToNewsStories}
                  className="w-full py-6 bg-blue-600 text-white text-xl font-bold rounded-2xl shadow-lg hover:bg-blue-700 hover:scale-[1.02] transition-all flex items-center justify-center gap-3"
                >
                  Go to News Stories <ArrowRight size={24} />
                </button>
                <button 
                  onClick={startVoiceSearch}
                  className="w-full py-4 bg-gray-100 text-gray-800 text-lg font-bold rounded-2xl hover:bg-gray-200 transition-all flex items-center justify-center gap-3"
                >
                   {isListening ? (
                     <span className="flex items-center gap-2 text-red-600 animate-pulse"><Mic size={24} /> Listening...</span>
                   ) : (
                     <><Mic size={24} /> Voice Search</>
                   )}
                </button>
                <div className="flex justify-center gap-4 text-sm opacity-50 mt-4">
                  <span className="flex items-center gap-1"><CheckCircle size={14}/> Screen Reader Ready</span>
                  <span className="flex items-center gap-1"><CheckCircle size={14}/> High Contrast</span>
                </div>
             </div>
          </div>
        ) : view === 'news-feed' ? (
          /* NEWS FEED VIEW */
          <div className="flex-1 overflow-y-auto p-6 space-y-8 animate-in fade-in duration-500">
            
            <div className="flex flex-col gap-4">
               <div className="flex items-center justify-between">
                 <h1 className="text-3xl font-black">Top Headlines</h1>
                 <button onClick={loadNews} disabled={isFetchingNews} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors" aria-label="Refresh News">
                    <RefreshCw size={20} className={isFetchingNews ? "animate-spin" : ""} />
                 </button>
               </div>
               
               {/* Search Bar */}
               <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="text-gray-400" size={20} />
                  </div>
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search news..."
                    className="w-full pl-10 pr-12 py-3 rounded-xl border-2 border-gray-200 focus:border-blue-500 focus:outline-none bg-inherit"
                  />
                  <button 
                    onClick={startVoiceSearch}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-blue-600"
                  >
                    {isListening ? <Mic size={20} className="text-red-500 animate-pulse" /> : <Mic size={20} />}
                  </button>
               </div>
            </div>

            {isFetchingNews ? (
              <div className="flex flex-col items-center justify-center h-64 opacity-50 space-y-4">
                <Loader2 size={48} className="animate-spin text-blue-600" />
                <p>Curating the latest news from The Hindu, Telegraph & TOI...</p>
              </div>
            ) : fetchError ? (
               <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-2">
                 <Info size={20} />
                 Unable to fetch latest news. Showing offline fallback.
               </div>
            ) : searchQuery ? (
                /* SEARCH RESULTS VIEW */
                <div className="space-y-4">
                  <h2 className="text-xl font-bold opacity-60">Search Results for "{searchQuery}"</h2>
                   {filteredArticles.length === 0 ? (
                     <p className="opacity-50 italic">No stories found. Try a different search term.</p>
                   ) : (
                     <div className="grid gap-6">
                        {filteredArticles.map(article => (
                          <button 
                            key={article.id}
                            onClick={() => openArticle(article.id)}
                            className={`group w-full text-left rounded-3xl border-4 overflow-hidden transition-all hover:border-blue-500 active:scale-[0.98] ${themeClass === APP_THEMES.normal ? 'bg-white border-gray-100 shadow-sm' : 'border-current opacity-90'}`}
                          >
                            <div className="flex flex-col md:flex-row h-full">
                              <img src={article.image} alt="" className="w-full md:w-1/3 h-48 md:h-auto object-cover" />
                              <div className="p-6 flex-1 flex flex-col justify-between">
                                  <div>
                                    <div className="flex justify-between items-center text-xs opacity-60 mb-2 uppercase font-bold tracking-widest">
                                      <span className="flex items-center gap-1"><Globe size={12}/> {article.source}</span>
                                      <span>{article.date}</span>
                                    </div>
                                    <h3 className="text-xl font-bold mb-3 leading-tight group-hover:text-blue-600 transition-colors">
                                      <BionicText text={`${article.title || ''}`} enabled={settings.bionicReading} />
                                    </h3>
                                    <p className="line-clamp-2 text-base opacity-70">
                                      <BionicText text={`${article.snippet || ''}`} enabled={settings.bionicReading} />
                                    </p>
                                  </div>
                              </div>
                            </div>
                          </button>
                        ))}
                    </div>
                   )}
                </div>
            ) : (
              /* CATEGORY VIEW */
              categories.map(category => {
                const categoryArticles = articles.filter(a => a.category === category);
                // Show 3 items per category in main feed
                const visibleArticles = categoryArticles.slice(0, 3);
                
                if (categoryArticles.length === 0) return null;

                return (
                  <div key={category} className="space-y-4 pb-4 border-b border-gray-100 last:border-0">
                    <div className="flex items-center justify-between">
                       <h2 className="text-xl font-bold uppercase tracking-wider opacity-60 flex items-center gap-2">
                         {category}
                         <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full text-gray-500 font-normal normal-case tracking-normal">{categoryArticles.length}</span>
                       </h2>
                    </div>
                    
                    <div className="grid gap-6">
                        {visibleArticles.map(article => (
                          <button 
                            key={article.id}
                            onClick={() => openArticle(article.id)}
                            className={`group w-full text-left rounded-3xl border-4 overflow-hidden transition-all hover:border-blue-500 active:scale-[0.98] ${themeClass === APP_THEMES.normal ? 'bg-white border-gray-100 shadow-sm' : 'border-current opacity-90'}`}
                          >
                            <div className="flex flex-col md:flex-row h-full">
                              <img src={article.image} alt="" className="w-full md:w-1/3 h-48 md:h-auto object-cover" />
                              <div className="p-6 flex-1 flex flex-col justify-between">
                                  <div>
                                    <div className="flex justify-between items-center text-xs opacity-60 mb-2 uppercase font-bold tracking-widest">
                                      <span className="flex items-center gap-1"><Globe size={12}/> {article.source}</span>
                                      <span>{article.date}</span>
                                    </div>
                                    <h3 className="text-xl font-bold mb-3 leading-tight group-hover:text-blue-600 transition-colors">
                                      <BionicText text={`${article.title || ''}`} enabled={settings.bionicReading} />
                                    </h3>
                                    <p className="line-clamp-2 text-base opacity-70">
                                      <BionicText text={`${article.snippet || ''}`} enabled={settings.bionicReading} />
                                    </p>
                                  </div>
                                  <div className="flex items-center text-blue-600 font-bold gap-2 mt-4 text-sm">
                                    Read Full Story <ChevronRight size={16} />
                                  </div>
                              </div>
                            </div>
                          </button>
                        ))}
                    </div>

                    <button 
                      onClick={() => viewCategory(category)}
                      className="w-full py-4 mt-2 bg-blue-50 border-2 border-blue-100 hover:bg-blue-100 rounded-xl font-bold text-blue-700 transition-colors flex items-center justify-center gap-2 text-lg shadow-sm"
                    >
                        Show All {categoryArticles.length} Articles <ChevronRight size={20} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        ) : view === 'category-feed' ? (
          /* CATEGORY FEED VIEW */
          <div className="flex-1 overflow-y-auto p-6 space-y-8 animate-in fade-in duration-500">
            <div className="flex items-center gap-4 mb-6">
               <button onClick={backToMainFeed} className="p-3 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors">
                  <ArrowLeft size={24} />
               </button>
               <h1 className="text-3xl font-black">{activeCategory}</h1>
            </div>

            <div className="grid gap-6">
                {articles.filter(a => a.category === activeCategory).map(article => (
                  <button 
                    key={article.id}
                    onClick={() => openArticle(article.id)}
                    className={`group w-full text-left rounded-3xl border-4 overflow-hidden transition-all hover:border-blue-500 active:scale-[0.98] ${themeClass === APP_THEMES.normal ? 'bg-white border-gray-100 shadow-sm' : 'border-current opacity-90'}`}
                  >
                    <div className="flex flex-col md:flex-row h-full">
                      <img src={article.image} alt="" className="w-full md:w-1/3 h-48 md:h-auto object-cover" />
                      <div className="p-6 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-center text-xs opacity-60 mb-2 uppercase font-bold tracking-widest">
                              <span className="flex items-center gap-1"><Globe size={12}/> {article.source}</span>
                              <span>{article.date}</span>
                            </div>
                            <h3 className="text-xl font-bold mb-3 leading-tight group-hover:text-blue-600 transition-colors">
                              <BionicText text={`${article.title || ''}`} enabled={settings.bionicReading} />
                            </h3>
                            <p className="line-clamp-2 text-base opacity-70">
                              <BionicText text={`${article.snippet || ''}`} enabled={settings.bionicReading} />
                            </p>
                          </div>
                          <div className="flex items-center text-blue-600 font-bold gap-2 mt-4 text-sm">
                            Read Full Story <ChevronRight size={16} />
                          </div>
                      </div>
                    </div>
                  </button>
                ))}
            </div>
            
            <div className="text-center opacity-50 text-sm mt-8 pb-8">
               End of {activeCategory} stories
            </div>
          </div>
        ) : (
          /* ARTICLE VIEW */
          <div className={`flex-1 overflow-y-auto p-6 transition-opacity ${settings.motionEnabled ? 'duration-500' : 'duration-0'}`}>
            <div className="flex justify-end mb-4 sticky top-0 z-50">
               <button 
                 onClick={closeArticle}
                 className="p-3 bg-gray-100/80 backdrop-blur-md rounded-full hover:bg-red-100 hover:text-red-600 transition-all shadow-md"
                 aria-label="Close Article"
               >
                 <X size={28} />
               </button>
            </div>

            {!activeBrief ? (
              <div className="space-y-6">
                <img src={currentArticle?.image} alt="" className={`w-full h-48 object-cover rounded-2xl mb-4 ${!settings.motionEnabled ? 'grayscale' : ''}`} />
                <div className="flex justify-between items-center text-sm opacity-60">
                  <span className="font-bold">{currentArticle?.source}</span>
                  <span>{currentArticle?.date}</span>
                </div>
                <div className="inline-block px-3 py-1 bg-gray-100 rounded-full text-xs font-bold uppercase tracking-wide opacity-70 mb-2">
                  {currentArticle?.category}
                </div>
                <h1 className="text-3xl font-extrabold leading-tight">
                  <BionicText text={`${currentArticle?.title || ''}`} enabled={settings.bionicReading} />
                </h1>
                <p className="text-xl leading-relaxed opacity-80">
                  <BionicText text={`${currentArticle?.snippet || ''}`} enabled={settings.bionicReading} />
                </p>

                <div className="pt-8 space-y-4">
                  <button 
                    disabled={isLoadingBrief}
                    onClick={handleGetBrief}
                    className="w-full py-5 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-lg target-size-large hover:bg-blue-700 transition-colors"
                  >
                    {isLoadingBrief ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                    ) : (
                      <><Zap size={24} /> Get Smart Brief</>
                    )}
                  </button>
                  <button 
                    onClick={() => window.open(currentArticle?.url, '_blank')}
                    className="w-full py-5 border-2 border-gray-200 rounded-2xl font-bold flex items-center justify-center gap-3 target-size-large hover:bg-gray-50 transition-colors"
                  >
                    <ExternalLink size={24} /> Visit Website
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center gap-2 text-blue-600 font-bold mb-4">
                  <CheckCircle size={20} /> Smart Brief Summary
                </div>
                <h2 className="text-2xl font-bold">{currentArticle?.title}</h2>
                <div className="text-xl leading-relaxed space-y-4">
                  <BionicText text={`${activeBrief?.summary || ''}`} enabled={settings.bionicReading} />
                </div>
                <div className="bg-gray-100 p-4 rounded-xl text-sm italic opacity-60 text-gray-700">
                  <BionicText text={`${activeBrief?.disclaimer || ''}`} enabled={settings.bionicReading} />
                </div>
                <button 
                  onClick={() => setActiveBrief(null)}
                  className="w-full py-4 border-2 border-dashed border-gray-300 rounded-xl font-bold opacity-60 flex items-center justify-center gap-2 hover:bg-gray-50 hover:opacity-100 transition-all"
                >
                  <ArrowLeft size={18} /> Back to Snippet
                </button>
              </div>
            )}
          </div>
        )}

        {gapTime > 0 && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-white p-12 text-center z-50">
            <h3 className="text-2xl font-bold mb-2">Next story in {gapTime}s...</h3>
            <p className="mb-8 opacity-70">Say "Stop" or tap anywhere to pause playback.</p>
            <div className="w-20 h-20 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
            <button 
              onClick={() => setGapTime(0)}
              className="mt-12 px-8 py-4 bg-white text-black rounded-full font-bold"
            >
              PAUSE NOW
            </button>
          </div>
        )}
      </main>

      {view === 'article' && (
        <footer className="h-[18vh] bg-gray-50 border-t flex items-stretch p-2 gap-2 shadow-inner">
          <button 
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className={`flex-1 flex flex-col items-center justify-center rounded-2xl transition-colors target-size-large ${currentIndex === 0 ? 'opacity-20' : 'bg-white hover:bg-gray-100 active:scale-95'}`}
          >
            <ArrowLeft size={32} />
            <span className="text-xs font-bold uppercase mt-1">Prev</span>
          </button>
          
          <button 
            onClick={handleRead}
            className="flex-1 flex flex-col items-center justify-center bg-blue-50 text-blue-700 rounded-2xl hover:bg-blue-100 active:scale-95 transition-all target-size-large"
          >
            {isAudioPlaying ? <Pause size={32} /> : <Play size={32} />}
            <span className="text-xs font-bold uppercase mt-1">{isAudioPlaying ? 'Stop' : 'Read'}</span>
          </button>

          <button 
            onClick={handleNext}
            disabled={currentIndex === articles.length - 1}
            className={`flex-1 flex flex-col items-center justify-center rounded-2xl transition-colors target-size-large ${currentIndex === articles.length - 1 ? 'opacity-20' : 'bg-white hover:bg-gray-100 active:scale-95'}`}
          >
            <ArrowRight size={32} />
            <span className="text-xs font-bold uppercase mt-1">Next</span>
          </button>
        </footer>
      )}

      {settings.voiceNavEnabled && (
        <div className="fixed bottom-24 right-4 bg-red-500 text-white p-3 rounded-full shadow-lg animate-pulse z-40">
          <Mic size={24} />
        </div>
      )}
    </div>
  );
};

export default App;