import { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, LogOut, ShieldAlert, Wifi, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { MovieWatchView } from './components/MovieWatchView';
import { Navbar, type AppView } from './components/Navbar';
import { WelcomeOnboardingView } from './components/WelcomeOnboardingView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import {
  clearCompletedWatchProgress,
  fetchMovieCatalog,
  fetchUserFavorites,
  fetchUserWatchProgress,
  removeWatchProgress,
  saveWatchProgress,
  toggleFavoriteMovie,
} from './services/firestoreService';
import type { Movie, WatchProgress } from './types';

const RESTORABLE_VIEWS: AppView[] = [
  'discover',
  'movies',
  'top_rated',
  'favorites',
  'continue_watching',
  'admin',
];

function KpMoviesShell() {
  const { language, t } = useLanguage();
  const {
    authReady,
    firebaseUser,
    userProfile,
    authError,
    blockReason,
    signInWithGoogle,
    logout,
    clearAuthError,
  } = useAuth();

  const [currentView, setCurrentView] = useState<AppView>('discover');
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [watchAutoPlay, setWatchAutoPlay] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<'newest' | 'rating'>('newest');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [watchProgressList, setWatchProgressList] = useState<WatchProgress[]>(
    []
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [backOnlineVisible, setBackOnlineVisible] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const list = await fetchMovieCatalog(false);
      setMovies(list);
      setSelectedMovie((prev) =>
        prev ? list.find((m) => m.id === prev.id) || null : null
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadUserLists = useCallback(async () => {
    if (!authReady || !firebaseUser || userProfile?.status !== 'active') {
      setFavoriteIds([]);
      setWatchProgressList([]);
      return;
    }
    const [favs, progress] = await Promise.all([
      fetchUserFavorites(firebaseUser.uid),
      fetchUserWatchProgress(firebaseUser.uid),
    ]);
    setFavoriteIds(favs);
    setWatchProgressList(progress);
  }, [authReady, firebaseUser, userProfile?.status]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    void loadUserLists();
  }, [loadUserLists]);

  // Real online/offline network awareness
  useEffect(() => {
    const onOffline = () => {
      setIsOnline(false);
      setBackOnlineVisible(false);
    };
    const onOnline = () => {
      setIsOnline(true);
      setBackOnlineVisible(true);
      void loadCatalog();
      void loadUserLists();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [loadCatalog, loadUserLists]);

  useEffect(() => {
    if (!backOnlineVisible) return;
    const timer = window.setTimeout(() => setBackOnlineVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, [backOnlineVisible]);

  const syncUrl = useCallback(
    (view: AppView, movie: Movie | null, mode: 'push' | 'replace' = 'push') => {
      const url = new URL(window.location.href);
      url.searchParams.delete('movie');
      url.searchParams.delete('view');
      if (view === 'watch' && movie) {
        url.searchParams.set('movie', movie.id);
      } else if (view !== 'discover') {
        url.searchParams.set('view', view);
      }
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const currentHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref === currentHref) return;
      if (mode === 'replace') {
        window.history.replaceState({}, '', nextHref);
      } else {
        window.history.pushState({}, '', nextHref);
      }
    },
    []
  );

  const moviesRef = useRef<Movie[]>(movies);
  moviesRef.current = movies;
  const initialDeepLinkHandledRef = useRef(false);

  // Restore deep links (?movie=... or ?view=...) once catalog loads, and sync Back/Forward navigation
  const applyLocationState = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const movieParam = params.get('movie');
    const viewParam = params.get('view') as AppView | null;
    if (movieParam) {
      const match = moviesRef.current.find((m) => m.id === movieParam);
      if (match) {
        setSelectedMovie((prev) => {
          if (prev?.id !== match.id) {
            setWatchAutoPlay(false);
          }
          return match;
        });
        setCurrentView('watch');
        return;
      }
    }
    if (viewParam && RESTORABLE_VIEWS.includes(viewParam)) {
      setSelectedMovie(null);
      setCurrentView(viewParam);
    } else {
      setSelectedMovie(null);
      setCurrentView('discover');
    }
  }, []);

  useEffect(() => {
    if (loadingCatalog || initialDeepLinkHandledRef.current) return;
    initialDeepLinkHandledRef.current = true;
    applyLocationState();
  }, [applyLocationState, loadingCatalog]);

  useEffect(() => {
    window.addEventListener('popstate', applyLocationState);
    return () => window.removeEventListener('popstate', applyLocationState);
  }, [applyLocationState]);

  // Dynamic page title
  useEffect(() => {
    if (currentView === 'watch' && selectedMovie) {
      const title =
        language === 'so' && selectedMovie.titleSo
          ? selectedMovie.titleSo
          : selectedMovie.title;
      document.title = `${title} — ${t.brand}`;
    } else if (currentView === 'movies') {
      document.title = `${t.nav.movies} — ${t.brand}`;
    } else if (currentView === 'top_rated') {
      document.title = `${t.nav.topRated} — ${t.brand}`;
    } else if (currentView === 'favorites') {
      document.title = `${t.nav.favorites} — ${t.brand}`;
    } else if (currentView === 'continue_watching') {
      document.title = `${t.nav.continueWatching} — ${t.brand}`;
    } else if (currentView === 'admin') {
      document.title = `${t.nav.admin} — ${t.brand}`;
    } else {
      document.title = `${t.brand} — ${t.footer.tagline}`;
    }
  }, [currentView, language, selectedMovie, t]);

  const navigateView = useCallback(
    (view: AppView) => {
      setCurrentView(view);
      if (view !== 'watch') {
        setSelectedMovie(null);
      }
      syncUrl(view, view === 'watch' ? selectedMovie : null, 'push');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [selectedMovie, syncUrl]
  );

  const handleSelectMovie = (movie: Movie, autoplay = true) => {
    setSelectedMovie(movie);
    setWatchAutoPlay(autoplay);
    setCurrentView('watch');
    syncUrl('watch', movie, 'push');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestartProgress = async (prog: WatchProgress) => {
    if (!firebaseUser || !userProfile) return;
    const movie = movies.find((m) => m.id === prog.movieId);
    if (!movie) return;
    await saveWatchProgress({
      userId: firebaseUser.uid,
      movie,
      positionSeconds: 0,
      durationSeconds: prog.durationSeconds,
      completed: false,
    });
    await loadUserLists();
    handleSelectMovie(movie, true);
  };

  const handleRemoveProgress = async (prog: WatchProgress) => {
    if (!firebaseUser) return;
    setWatchProgressList((prev) => prev.filter((p) => p.id !== prog.id));
    await removeWatchProgress(firebaseUser.uid, prog.movieId);
  };

  const handleClearCompletedHistory = async () => {
    if (!firebaseUser) return;
    const snapshot = watchProgressList;
    setWatchProgressList((prev) => prev.filter((p) => !p.completed));
    await clearCompletedWatchProgress(firebaseUser.uid, snapshot);
  };

  const handleToggleFavorite = async (movie: Movie) => {
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    if (!userProfile || userProfile.status !== 'active') {
      return;
    }
    const currentlyFav = favoriteIds.includes(movie.id);
    setFavoriteIds((prev) =>
      currentlyFav ? prev.filter((id) => id !== movie.id) : [...prev, movie.id]
    );
    await toggleFavoriteMovie(firebaseUser.uid, movie.id, currentlyFav);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#E50914] text-white font-display font-bold text-xl flex items-center justify-center shadow-2xl shadow-red-600/30 animate-pulse">
            KP
          </div>
        </div>
      </div>
    );
  }

  if (blockReason === 'suspended') {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#121821] border border-white/10 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <Ban className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-100">
            {t.auth.suspendedTitle}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {t.auth.suspendedBody}
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.auth.signOut}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !userProfile || !userProfile.onboardingCompleted) {
    return (
      <>
        {blockReason === 'deleted' && (
          <div className="bg-rose-950/90 border-b border-rose-700/50 px-4 py-3 text-center text-xs text-rose-200">
            <span className="font-semibold">{t.auth.deletedTitle}:</span>{' '}
            <span>{t.auth.deletedBody}</span>
          </div>
        )}
        <WelcomeOnboardingView />
      </>
    );
  }

  const activeShellKey =
    currentView === 'admin'
      ? 'admin'
      : currentView === 'watch' && selectedMovie
        ? `watch-${selectedMovie.id}`
        : currentView;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col ${
          currentView !== 'watch'
            ? 'pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pb-0'
            : ''
        }`}
      >
        <Navbar
          currentView={currentView}
          searchOpen={searchOpen}
          searchTerm={searchTerm}
          sortMode={sortMode}
          onSearchOpenChange={setSearchOpen}
          onSearchTermChange={(val) => {
            setSearchTerm(val);
            if (val.trim() && currentView === 'continue_watching') {
              navigateView('movies');
            }
          }}
          onToggleSort={() =>
            setSortMode((prev) => (prev === 'newest' ? 'rating' : 'newest'))
          }
          onNavigate={navigateView}
        />

        {(!isOnline || backOnlineVisible) && (
          <div
            role="status"
            className={`px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b ${
              !isOnline
                ? 'bg-amber-950/90 border-amber-500/30 text-amber-200'
                : 'bg-emerald-950/85 border-emerald-500/30 text-emerald-200'
            }`}
          >
            {!isOnline ? (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Wifi className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {!isOnline
                ? t.network.offlineNotice
                : t.network.backOnlineNotice}
            </span>
          </div>
        )}

        {(authError || blockReason === 'deleted') && (
          <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 pt-4">
            <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-rose-200">
                    {blockReason === 'deleted' ? t.auth.deletedTitle : authError}
                  </p>
                  {blockReason === 'deleted' && (
                    <p className="text-rose-300/90 text-xs mt-1">
                      {t.auth.deletedBody}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                className="p-1 rounded-lg text-rose-300 hover:bg-rose-900/40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeShellKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {currentView === 'admin' ? (
                <AdminDashboard
                  onBackHome={() => navigateView('discover')}
                  onCatalogUpdated={loadCatalog}
                />
              ) : currentView === 'watch' && selectedMovie ? (
                <MovieWatchView
                  movie={selectedMovie}
                  allMovies={movies}
                  autoPlay={watchAutoPlay}
                  watchProgressList={watchProgressList}
                  favoriteIds={favoriteIds}
                  isFavorited={favoriteIds.includes(selectedMovie.id)}
                  onToggleFavorite={(m) => void handleToggleFavorite(m)}
                  onSelectMovie={handleSelectMovie}
                  onBack={() => navigateView('discover')}
                  onViewRecorded={() => void loadCatalog()}
                  onProgressUpdated={() => void loadUserLists()}
                />
              ) : (
                <HomeView
                  mode={
                    currentView === 'favorites'
                      ? 'favorites'
                      : currentView === 'movies'
                        ? 'movies'
                        : currentView === 'top_rated'
                          ? 'top_rated'
                          : currentView === 'continue_watching'
                            ? 'continue_watching'
                            : 'discover'
                  }
                  movies={movies}
                  favoriteIds={favoriteIds}
                  watchProgressList={watchProgressList}
                  loadingCatalog={loadingCatalog}
                  searchTerm={searchTerm}
                  sortMode={sortMode}
                  onSelectMovie={handleSelectMovie}
                  onToggleFavorite={(m) => void handleToggleFavorite(m)}
                  onRestartProgress={(p) => void handleRestartProgress(p)}
                  onRemoveProgress={(p) => void handleRemoveProgress(p)}
                  onClearCompletedHistory={() =>
                    void handleClearCompletedHistory()
                  }
                  onNavigateMovies={() => navigateView('movies')}
                  onOpenAdmin={() => navigateView('admin')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {currentView !== 'watch' && (
          <footer className="border-t border-white/[0.06] bg-[#0B0F14] py-6">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
              <span>{t.footer.rights}</span>
              <span>{t.footer.tagline}</span>
            </div>
          </footer>
        )}
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <KpMoviesShell />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
