import { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Heart,
  Info,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  MOVIE_COUNTRIES,
  MOVIE_GENRES,
  type Movie,
  type MovieCountry,
  type MovieGenre,
  type WatchProgress,
} from '../types';
import { MovieCard } from './MovieCard';

type SortOption = 'newest' | 'rating' | 'views' | 'year';

interface HomeViewProps {
  mode: 'discover' | 'movies' | 'top_rated' | 'favorites' | 'continue_watching';
  movies: Movie[];
  favoriteIds: string[];
  watchProgressList: WatchProgress[];
  loadingCatalog: boolean;
  searchTerm: string;
  sortMode: 'newest' | 'rating';
  onSelectMovie: (movie: Movie, autoplay?: boolean) => void;
  onToggleFavorite: (movie: Movie) => void;
  onRestartProgress: (progress: WatchProgress) => void;
  onRemoveProgress: (progress: WatchProgress) => void;
  onClearCompletedHistory?: () => void;
  onNavigateMovies: () => void;
  onOpenAdmin: () => void;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HomeView({
  mode,
  movies,
  favoriteIds,
  watchProgressList,
  loadingCatalog,
  searchTerm,
  sortMode,
  onSelectMovie,
  onToggleFavorite,
  onRestartProgress,
  onRemoveProgress,
  onClearCompletedHistory,
  onNavigateMovies,
  onOpenAdmin,
}: HomeViewProps) {
  const { t } = useLanguage();
  const { isAuthorizedAdmin, userProfile } = useAuth();

  const [selectedCountry, setSelectedCountry] = useState<'ALL' | MovieCountry>('ALL');
  const [selectedGenre, setSelectedGenre] = useState<'ALL' | MovieGenre>('ALL');
  const [localSort, setLocalSort] = useState<SortOption>(
    sortMode === 'rating' ? 'rating' : 'newest'
  );
  const [heroIndex, setHeroIndex] = useState(0);

  const effectiveSort: SortOption =
    mode === 'top_rated'
      ? 'rating'
      : sortMode === 'rating' && localSort === 'newest'
        ? 'rating'
        : localSort;

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    selectedCountry !== 'ALL' ||
    selectedGenre !== 'ALL';

  const preferredGenresSet = useMemo(
    () => new Set(userProfile?.favoriteGenres || []),
    [userProfile?.favoriteGenres]
  );
  const preferredCountriesSet = useMemo(
    () => new Set(userProfile?.favoriteCountries || []),
    [userProfile?.favoriteCountries]
  );

  const heroPool = useMemo(() => {
    const featured = movies.filter((m) => m.featured);
    if (featured.length > 0) return featured.slice(0, 6);
    return [...movies]
      .sort((a, b) => {
        const prefA =
          (preferredGenresSet.has(a.genre) ? 20 : 0) +
          (preferredCountriesSet.has(a.country) ? 15 : 0);
        const prefB =
          (preferredGenresSet.has(b.genre) ? 20 : 0) +
          (preferredCountriesSet.has(b.country) ? 15 : 0);
        return (
          b.ratingAvg * 10 +
          b.totalViews +
          prefB -
          (a.ratingAvg * 10 + a.totalViews + prefA)
        );
      })
      .slice(0, 5);
  }, [movies, preferredCountriesSet, preferredGenresSet]);

  const activeHero =
    heroPool.length > 0 ? heroPool[heroIndex % heroPool.length] : null;

  // Only show countries that actually exist in the catalog for clean quick tabs
  const availableCountries = useMemo(
    () =>
      MOVIE_COUNTRIES.filter((c) => movies.some((m) => m.country === c)),
    [movies]
  );

  const filteredMovies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = movies.filter((movie) => {
      if (mode === 'favorites' && !favoriteIds.includes(movie.id)) {
        return false;
      }
      if (selectedCountry !== 'ALL' && movie.country !== selectedCountry) {
        return false;
      }
      if (selectedGenre !== 'ALL' && movie.genre !== selectedGenre) {
        return false;
      }
      if (q) {
        const hay = [
          movie.title,
          movie.titleSo,
          movie.country,
          movie.genre,
          movie.language || '',
          String(movie.releaseYear),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...base].sort((a, b) => {
      if (effectiveSort === 'rating') {
        return b.ratingAvg - a.ratingAvg || b.totalViews - a.totalViews;
      }
      if (effectiveSort === 'views') {
        return b.totalViews - a.totalViews || b.ratingAvg - a.ratingAvg;
      }
      if (effectiveSort === 'year') {
        return (
          b.releaseYear - a.releaseYear ||
          (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
        );
      }
      return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
    });
  }, [
    effectiveSort,
    favoriteIds,
    mode,
    movies,
    searchTerm,
    selectedCountry,
    selectedGenre,
  ]);

  const activeContinueList = useMemo(
    () =>
      watchProgressList.filter(
        (p) => !p.completed && movies.some((m) => m.id === p.movieId)
      ),
    [movies, watchProgressList]
  );

  const completedHistoryList = useMemo(
    () =>
      watchProgressList.filter(
        (p) => p.completed && movies.some((m) => m.id === p.movieId)
      ),
    [movies, watchProgressList]
  );

  // Curated concise discovery rows (avoiding noisy duplication, boosted by onboarding tastes)
  const recommendedMovies = useMemo(() => {
    if (preferredGenresSet.size === 0 && preferredCountriesSet.size === 0) {
      return [];
    }
    return movies
      .filter(
        (m) =>
          preferredGenresSet.has(m.genre) || preferredCountriesSet.has(m.country)
      )
      .sort((a, b) => {
        const matchA =
          (preferredGenresSet.has(a.genre) ? 2 : 0) +
          (preferredCountriesSet.has(a.country) ? 1 : 0);
        const matchB =
          (preferredGenresSet.has(b.genre) ? 2 : 0) +
          (preferredCountriesSet.has(b.country) ? 1 : 0);
        return (
          matchB - matchA ||
          b.ratingAvg - a.ratingAvg ||
          b.totalViews - a.totalViews
        );
      })
      .slice(0, 14);
  }, [movies, preferredCountriesSet, preferredGenresSet]);

  const trendingMovies = useMemo(
    () =>
      [...movies]
        .sort((a, b) => {
          const prefA =
            (preferredGenresSet.has(a.genre) ? 20 : 0) +
            (preferredCountriesSet.has(a.country) ? 15 : 0);
          const prefB =
            (preferredGenresSet.has(b.genre) ? 20 : 0) +
            (preferredCountriesSet.has(b.country) ? 15 : 0);
          const scoreA =
            a.totalViews * 2 + a.ratingAvg * 15 + (a.featured ? 25 : 0) + prefA;
          const scoreB =
            b.totalViews * 2 + b.ratingAvg * 15 + (b.featured ? 25 : 0) + prefB;
          return scoreB - scoreA;
        })
        .slice(0, 14),
    [movies, preferredCountriesSet, preferredGenresSet]
  );

  const recentlyAdded = useMemo(
    () =>
      [...movies]
        .sort(
          (a, b) =>
            (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
        )
        .slice(0, 14),
    [movies]
  );

  const topRatedMovies = useMemo(
    () =>
      [...movies]
        .sort((a, b) => b.ratingAvg - a.ratingAvg || b.totalViews - a.totalViews)
        .slice(0, 14),
    [movies]
  );

  // Loading Skeleton State
  if (loadingCatalog) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-8 kp-page-enter">
        <div className="kp-skeleton h-[300px] sm:h-[420px] rounded-2xl border border-white/[0.06]" />
        {[0, 1].map((row) => (
          <div key={row} className="space-y-3">
            <div className="kp-skeleton h-6 w-44 rounded-md" />
            <div className="flex gap-4 overflow-hidden">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="w-[144px] sm:w-[172px] shrink-0 space-y-2">
                  <div className="kp-skeleton aspect-[2/3] rounded-xl" />
                  <div className="kp-skeleton h-3.5 w-3/4 rounded" />
                  <div className="kp-skeleton h-3 w-1/2 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Empty Database Catalog State
  if (movies.length === 0) {
    return (
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-14 kp-page-enter">
        <div className="max-w-xl mx-auto rounded-2xl bg-[#121821] border border-white/[0.08] p-8 sm:p-10 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#E50914]/15 border border-[#E50914]/30 text-[#E50914] flex items-center justify-center mx-auto">
            <Film className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-white">
              {t.catalog.noAdminMoviesTitle}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {t.catalog.noAdminMoviesBody}
            </p>
          </div>
          {isAuthorizedAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E50914] hover:bg-[#B20710] text-white text-sm font-semibold transition-all shadow-lg shadow-red-600/20 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.catalog.uploadFirstMovieBtn}</span>
            </button>
          )}
        </div>
      </main>
    );
  }

  // Continue Watching & History Page
  if (mode === 'continue_watching') {
    const nothingHere =
      activeContinueList.length === 0 && completedHistoryList.length === 0;

    return (
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 kp-page-enter">
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-white">
            {t.catalog.continueWatchingTitle}
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-400 mt-1">
            {t.catalog.continueWatchingSubtitle}
          </p>
        </div>

        {nothingHere ? (
          <EmptyStatePanel
            icon={<Clock className="w-8 h-8 text-slate-400" />}
            title={t.catalog.noContinueTitle}
            body={t.catalog.noContinueBody}
            ctaLabel={t.catalog.browseMovies}
            onCta={onNavigateMovies}
          />
        ) : (
          <>
            {activeContinueList.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeContinueList.map((prog) => {
                  const movie = movies.find((m) => m.id === prog.movieId);
                  if (!movie) return null;
                  return (
                    <ContinueWatchingCard
                      key={prog.id}
                      progress={prog}
                      movie={movie}
                      onResume={() => onSelectMovie(movie, true)}
                      onRestart={() => onRestartProgress(prog)}
                      onRemove={() => onRemoveProgress(prog)}
                    />
                  );
                })}
              </div>
            )}

            {completedHistoryList.length > 0 && (
              <section className="space-y-4 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    {t.catalog.completedHistoryTitle}
                  </h2>
                  {onClearCompletedHistory && (
                    <button
                      type="button"
                      onClick={onClearCompletedHistory}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-xs font-medium text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.catalog.clearHistory}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3.5 sm:gap-x-4 gap-y-6">
                  {completedHistoryList.map((prog) => {
                    const movie = movies.find((m) => m.id === prog.movieId);
                    if (!movie) return null;
                    return (
                      <div key={prog.id} className="space-y-2">
                        <MovieCard
                          movie={movie}
                          isFavorited={favoriteIds.includes(movie.id)}
                          onToggleFavorite={onToggleFavorite}
                          onSelect={(m) => onSelectMovie(m, false)}
                        />
                        <div className="flex items-center justify-between gap-1.5 px-0.5">
                          <button
                            type="button"
                            onClick={() => onRestartProgress(prog)}
                            className="min-h-[34px] flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-[#E50914] text-[11px] font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t.catalog.watchAgain}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveProgress(prog)}
                            title={t.catalog.removeProgress}
                            aria-label={t.catalog.removeProgress}
                            className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    );
  }

  // Favorites Empty Page
  if (mode === 'favorites' && filteredMovies.length === 0 && !hasActiveFilters) {
    return (
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 kp-page-enter">
        <EmptyStatePanel
          icon={<Heart className="w-8 h-8 text-[#E50914]" />}
          title={t.catalog.noFavoritesTitle}
          body={t.catalog.noFavoritesBody}
          ctaLabel={t.catalog.browseMovies}
          onCta={onNavigateMovies}
        />
      </main>
    );
  }

  const isDiscoverDefault = mode === 'discover' && !hasActiveFilters;
  const isSmallCatalog = movies.length <= 8;
  const showCompactFilterBar =
    mode === 'movies' || mode === 'top_rated' || hasActiveFilters;

  return (
    <main className="pb-12 kp-page-enter">
      {/* Streamlined Hero Banner */}
      {isDiscoverDefault && activeHero && (
        <FeaturedHeroBanner
          movie={activeHero}
          heroPoolCount={heroPool.length}
          heroIndex={heroIndex % heroPool.length}
          isFavorited={favoriteIds.includes(activeHero.id)}
          onSelectHero={setHeroIndex}
          onWatch={() => onSelectMovie(activeHero, true)}
          onMoreInfo={() => onSelectMovie(activeHero, false)}
          onToggleFavorite={() => onToggleFavorite(activeHero)}
        />
      )}

      <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 space-y-8 pt-5 sm:pt-6">
        {/* Quick Category Bar (Discover & Movies when countries exist) */}
        {(mode === 'discover' || mode === 'movies' || mode === 'top_rated') &&
          availableCountries.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto kp-no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedCountry('ALL');
                  setSelectedGenre('ALL');
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCountry === 'ALL' && selectedGenre === 'ALL'
                    ? 'bg-[#E50914] text-white'
                    : 'bg-white/[0.05] text-slate-300 hover:text-white hover:bg-white/[0.09]'
                }`}
              >
                {t.catalog.allCountries}
              </button>

              {availableCountries.map((country) => (
                <button
                  key={country}
                  type="button"
                  onClick={() =>
                    setSelectedCountry((prev) =>
                      prev === country ? 'ALL' : country
                    )
                  }
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCountry === country
                      ? 'bg-[#E50914] text-white font-semibold'
                      : 'bg-white/[0.05] text-slate-300 hover:text-white hover:bg-white/[0.09]'
                  }`}
                >
                  {t.countries[country]}
                </button>
              ))}
            </div>
          )}

        {/* Compact Filter Bar (Browse & Search Results) */}
        {showCompactFilterBar && (
          <section
            aria-label="Movie filters"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#11161E] border border-white/[0.07] px-4 py-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                {mode === 'top_rated'
                  ? t.catalog.topRatedTitle
                  : mode === 'favorites'
                    ? t.nav.favorites
                    : t.catalog.allMoviesTitle}
              </h1>
              <span className="text-xs font-mono text-slate-400 shrink-0 tabular-nums">
                ({filteredMovies.length})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCountry}
                onChange={(e) =>
                  setSelectedCountry(e.target.value as 'ALL' | MovieCountry)
                }
                aria-label={t.catalog.allCountries}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0B0F14] border border-white/10 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#E50914] cursor-pointer"
              >
                <option value="ALL">{t.catalog.allCountries}</option>
                {MOVIE_COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {t.countries[country]}
                  </option>
                ))}
              </select>

              <select
                value={selectedGenre}
                onChange={(e) =>
                  setSelectedGenre(e.target.value as 'ALL' | MovieGenre)
                }
                aria-label={t.catalog.allGenres}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0B0F14] border border-white/10 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#2196F3] cursor-pointer"
              >
                <option value="ALL">{t.catalog.allGenres}</option>
                {MOVIE_GENRES.map((genre) => (
                  <option key={genre} value={genre}>
                    {t.genres[genre]}
                  </option>
                ))}
              </select>

              <select
                value={effectiveSort}
                onChange={(e) => setLocalSort(e.target.value as SortOption)}
                aria-label="Sort movies"
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0B0F14] border border-white/10 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#E50914] cursor-pointer"
              >
                <option value="newest">{t.catalog.sortNewest}</option>
                <option value="rating">{t.catalog.sortTopRated}</option>
                <option value="views">{t.catalog.sortMostViewed}</option>
                <option value="year">{t.catalog.sortYear}</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCountry('ALL');
                    setSelectedGenre('ALL');
                  }}
                  aria-label={t.catalog.clearFilters}
                  className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/15 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t.catalog.clearFilters}</span>
                </button>
              )}
            </div>
          </section>
        )}

        {isDiscoverDefault ? (
          <div className="space-y-9">
            {/* Continue Watching Strip */}
            {activeContinueList.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#E50914]" />
                    <span>{t.catalog.continueWatchingTitle}</span>
                  </h2>
                </div>
                <div className="flex gap-3.5 sm:gap-4 overflow-x-auto kp-no-scrollbar pb-1">
                  {activeContinueList.map((prog) => {
                    const movie = movies.find((m) => m.id === prog.movieId);
                    if (!movie) return null;
                    return (
                      <div key={prog.id} className="w-[260px] sm:w-[295px] shrink-0">
                        <ContinueWatchingCard
                          progress={prog}
                          movie={movie}
                          onResume={() => onSelectMovie(movie, true)}
                          onRestart={() => onRestartProgress(prog)}
                          onRemove={() => onRemoveProgress(prog)}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {isSmallCatalog ? (
              /* Clean single grid when catalog has <= 8 movies (prevents duplicate carousel clutter) */
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
                    {t.catalog.allMoviesTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={onNavigateMovies}
                    className="text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {t.catalog.browseMovies}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3.5 sm:gap-x-4 gap-y-6">
                  {recentlyAdded.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      isFavorited={favoriteIds.includes(movie.id)}
                      onToggleFavorite={onToggleFavorite}
                      onSelect={(m) => onSelectMovie(m, false)}
                    />
                  ))}
                </div>
              </section>
            ) : (
              /* Concise discovery rows for larger catalogs */
              <>
                {recommendedMovies.length > 0 && (
                  <MovieCarouselRow
                    title={t.catalog.recommendedTitle}
                    movies={recommendedMovies}
                    favoriteIds={favoriteIds}
                    onToggleFavorite={onToggleFavorite}
                    onSelectMovie={(m) => onSelectMovie(m, false)}
                  />
                )}

                <MovieCarouselRow
                  title={t.catalog.trendingTitle}
                  movies={trendingMovies}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={onToggleFavorite}
                  onSelectMovie={(m) => onSelectMovie(m, false)}
                />

                <MovieCarouselRow
                  title={t.catalog.recentlyAddedTitle}
                  movies={recentlyAdded}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={onToggleFavorite}
                  onSelectMovie={(m) => onSelectMovie(m, false)}
                />

                <MovieCarouselRow
                  title={t.catalog.topRatedTitle}
                  movies={topRatedMovies}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={onToggleFavorite}
                  onSelectMovie={(m) => onSelectMovie(m, false)}
                />
              </>
            )}
          </div>
        ) : (
          <section className="space-y-5">
            {!showCompactFilterBar && (
              <div className="flex items-center justify-between">
                <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                  {mode === 'favorites'
                    ? t.nav.favorites
                    : t.catalog.allMoviesTitle}
                </h1>
                <span className="text-xs font-mono text-slate-400">
                  {filteredMovies.length} {t.catalog.resultsCount}
                </span>
              </div>
            )}

            {filteredMovies.length === 0 ? (
              <EmptyStatePanel
                icon={<Film className="w-8 h-8 text-slate-400" />}
                title={t.catalog.emptyTitle}
                body={t.catalog.emptyBody}
                ctaLabel={t.catalog.clearFilters}
                onCta={() => {
                  setSelectedCountry('ALL');
                  setSelectedGenre('ALL');
                }}
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3.5 sm:gap-x-4 gap-y-6">
                {filteredMovies.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    isFavorited={favoriteIds.includes(movie.id)}
                    onToggleFavorite={onToggleFavorite}
                    onSelect={(m) => onSelectMovie(m, false)}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function FeaturedHeroBanner({
  movie,
  heroPoolCount,
  heroIndex,
  isFavorited,
  onSelectHero,
  onWatch,
  onMoreInfo,
  onToggleFavorite,
}: {
  movie: Movie;
  heroPoolCount: number;
  heroIndex: number;
  isFavorited: boolean;
  onSelectHero: (idx: number) => void;
  onWatch: () => void;
  onMoreInfo: () => void;
  onToggleFavorite: () => void;
}) {
  const { language, t } = useLanguage();
  const title = language === 'so' && movie.titleSo ? movie.titleSo : movie.title;
  const desc =
    language === 'so' && movie.descriptionSo
      ? movie.descriptionSo
      : movie.description;

  const backdrop = movie.bannerImage || movie.coverImage;

  return (
    <section className="relative w-full min-h-[280px] sm:min-h-[360px] lg:min-h-[410px] flex items-end overflow-hidden bg-[#0B0F14] border-b border-white/[0.06]">
      {backdrop && (
        <img
          src={backdrop}
          alt={title}
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55 scale-[1.01]"
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/82 to-[#0B0F14]/25" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F14] via-[#0B0F14]/35 to-black/40" />

      <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-6 pt-10 pb-6 sm:pb-8 flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="flex items-end gap-5 max-w-2xl">
          {movie.coverImage && (
            <div className="hidden sm:block w-28 lg:w-36 aspect-[2/3] rounded-xl overflow-hidden border border-white/15 shadow-2xl shrink-0 bg-[#161D26]">
              <img
                src={movie.coverImage}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="space-y-2.5 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E50914]">
              {t.hero.featuredLabel}
            </p>

            <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-snug tracking-tight text-balance">
              {title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                <Star className="w-3.5 h-3.5 text-amber-400" fill="currentColor" />
                {movie.ratingAvg > 0 ? movie.ratingAvg.toFixed(1) : '—'}
              </span>
              <span>·</span>
              <span>{movie.releaseYear}</span>
              <span>·</span>
              <span>{t.countries[movie.country] || movie.country}</span>
              <span>·</span>
              <span>{t.genres[movie.genre] || movie.genre}</span>
              {movie.durationLabel && (
                <>
                  <span>·</span>
                  <span>{movie.durationLabel}</span>
                </>
              )}
            </div>

            {desc && (
              <p className="text-xs sm:text-[13px] text-slate-300/90 line-clamp-2 max-w-xl leading-relaxed">
                {desc}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onWatch}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-[#E50914] hover:bg-[#B20710] active:scale-[0.98] text-white text-xs sm:text-[13px] font-semibold shadow-lg shadow-red-600/25 transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" fill="currentColor" />
                <span>{t.hero.watchMovie}</span>
              </button>

              <button
                type="button"
                onClick={onToggleFavorite}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 backdrop-blur-sm text-white text-xs sm:text-[13px] font-medium transition-all cursor-pointer"
              >
                {isFavorited ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{isFavorited ? t.hero.favorited : t.hero.addFavorite}</span>
              </button>

              <button
                type="button"
                onClick={onMoreInfo}
                aria-label={t.hero.moreInfo}
                title={t.hero.moreInfo}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-black/50 hover:bg-black/75 border border-white/15 text-white text-xs sm:text-[13px] font-medium transition-all cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.hero.moreInfo}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hero Slide Selector Controls */}
        {heroPoolCount > 1 && (
          <div className="flex items-center gap-2 self-start md:self-end shrink-0">
            <button
              type="button"
              onClick={() =>
                onSelectHero((heroIndex - 1 + heroPoolCount) % heroPoolCount)
              }
              aria-label="Previous featured movie"
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 flex items-center justify-center text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-1">
              {Array.from({ length: heroPoolCount }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectHero(idx)}
                  aria-label={`Featured movie ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === heroIndex
                      ? 'w-6 bg-[#E50914]'
                      : 'w-2 bg-white/35 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => onSelectHero((heroIndex + 1) % heroPoolCount)}
              aria-label="Next featured movie"
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 flex items-center justify-center text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function MovieCarouselRow({
  title,
  movies,
  favoriteIds,
  onToggleFavorite,
  onSelectMovie,
}: {
  title: string;
  movies: Movie[];
  favoriteIds: string[];
  onToggleFavorite: (movie: Movie) => void;
  onSelectMovie: (movie: Movie) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  if (movies.length === 0) return null;

  const scrollRow = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: dir === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section className="space-y-3 group/row">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
          {title}
        </h2>
        <div className="hidden sm:flex items-center gap-1.5 opacity-80 group-hover/row:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => scrollRow('left')}
            aria-label={`Scroll ${title} left`}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollRow('right')}
            aria-label={`Scroll ${title} right`}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3.5 sm:gap-4 overflow-x-auto kp-no-scrollbar scroll-smooth pb-1"
      >
        {movies.map((movie) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            isFavorited={favoriteIds.includes(movie.id)}
            onToggleFavorite={onToggleFavorite}
            onSelect={onSelectMovie}
            compact
          />
        ))}
      </div>
    </section>
  );
}

function ContinueWatchingCard({
  progress,
  movie,
  onResume,
  onRestart,
  onRemove,
}: {
  progress: WatchProgress;
  movie: Movie;
  onResume: () => void;
  onRestart: () => void;
  onRemove: () => void;
}) {
  const { language, t } = useLanguage();
  const title =
    language === 'so' && movie.titleSo ? movie.titleSo : movie.title;
  const pct =
    progress.durationSeconds > 0
      ? Math.min(
          100,
          Math.max(4, Math.round((progress.positionSeconds / progress.durationSeconds) * 100))
        )
      : 15;

  return (
    <div className="rounded-xl overflow-hidden bg-[#121821] border border-white/[0.08] hover:border-white/20 transition-colors flex flex-col">
      <button
        type="button"
        onClick={onResume}
        className="relative aspect-video w-full bg-black overflow-hidden text-left group cursor-pointer"
      >
        {(movie.bannerImage || movie.coverImage) && (
          <img
            src={movie.bannerImage || movie.coverImage}
            alt={title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-11 h-11 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
            <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
          </div>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-xs text-white">
          <span className="font-semibold truncate">{title}</span>
          <span className="font-mono text-[11px] text-slate-300 shrink-0 tabular-nums">
            {formatClock(progress.positionSeconds)}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
          <div className="h-full bg-[#E50914]" style={{ width: `${pct}%` }} />
        </div>
      </button>

      <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs border-t border-white/[0.06]">
        <button
          type="button"
          onClick={onResume}
          className="font-semibold text-white hover:text-[#E50914] transition-colors cursor-pointer"
        >
          {t.catalog.resumeAt} · {formatClock(progress.positionSeconds)}
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRestart}
            title={t.catalog.restartAction}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            title={t.catalog.removeProgress}
            className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyStatePanel({
  icon,
  title,
  body,
  ctaLabel,
  onCta,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  ctaLabel: string;
  onCta: () => void;
}) {
  return (
    <div className="max-w-lg mx-auto rounded-2xl bg-[#121821] border border-white/[0.08] p-8 sm:p-10 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center mx-auto">
        {icon}
      </div>
      <div className="space-y-1.5">
        <h2 className="font-display text-xl font-bold text-white">{title}</h2>
        <p className="text-sm text-slate-400 leading-relaxed">{body}</p>
      </div>
      <button
        type="button"
        onClick={onCta}
        className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#B20710] text-white text-sm font-semibold transition-colors cursor-pointer"
      >
        {ctaLabel}
      </button>
    </div>
  );
}
