import { useState } from 'react';
import { Film, Heart, Play, Star } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { Movie } from '../types';

interface MovieCardProps {
  movie: Movie;
  onSelect: (movie: Movie) => void;
  compact?: boolean;
  isFavorited?: boolean;
  onToggleFavorite?: (movie: Movie) => void;
}

export function MovieCard({
  movie,
  onSelect,
  compact = false,
  isFavorited = false,
  onToggleFavorite,
}: MovieCardProps) {
  const { language, t } = useLanguage();
  const [imgError, setImgError] = useState(false);

  const displayTitle =
    language === 'so' && movie.titleSo ? movie.titleSo : movie.title;

  const genreLabel = t.genres[movie.genre] || movie.genre;

  return (
    <div
      className={`group relative flex flex-col transition-transform duration-300 ease-out hover:-translate-y-1 ${
        compact ? 'w-[144px] sm:w-[172px] shrink-0' : 'w-full'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(movie)}
        className="w-full text-left flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-xl cursor-pointer"
      >
        <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#161D26] border border-white/[0.07] group-hover:border-white/25 transition-colors shadow-lg shadow-black/40">
          {movie.coverImage && !imgError ? (
            <img
              src={movie.coverImage}
              alt={displayTitle}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1C2430] via-[#11161D] to-[#0B0F14] flex flex-col items-center justify-center p-4 text-center gap-2">
              <Film className="w-8 h-8 text-slate-500" />
              <span className="text-xs font-semibold text-slate-300 line-clamp-3">
                {displayTitle}
              </span>
            </div>
          )}

          {/* Bottom cinema gradient scrim */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

          {/* Subtle Play hover affordance */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/30">
            <div className="w-11 h-11 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow-xl">
              <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
            </div>
          </div>
        </div>

        {/* Clean 2-line card typography */}
        <div className="pt-2.5 px-0.5 space-y-1">
          <h3 className="text-xs sm:text-sm font-semibold text-slate-100 group-hover:text-white transition-colors truncate">
            {displayTitle}
          </h3>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
            <span className="truncate">
              {movie.releaseYear} · {genreLabel}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-slate-200 shrink-0">
              <Star
                className="w-3 h-3 text-amber-400 shrink-0"
                fill="currentColor"
              />
              {movie.ratingAvg > 0 ? movie.ratingAvg.toFixed(1) : '—'}
            </span>
          </div>
        </div>
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(movie);
          }}
          aria-label={
            isFavorited ? t.catalog.removeFavoriteBtn : t.catalog.addFavoriteBtn
          }
          title={
            isFavorited ? t.catalog.removeFavoriteBtn : t.catalog.addFavoriteBtn
          }
          className={`absolute top-2 right-2 z-10 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg backdrop-blur-md border transition-all cursor-pointer ${
            isFavorited
              ? 'bg-[#E50914]/90 border-[#E50914] text-white opacity-100 shadow-md'
              : 'bg-black/65 border-white/15 text-slate-200 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-black/85 hover:text-white'
          }`}
        >
          <Heart
            className="w-4 h-4"
            fill={isFavorited ? 'currentColor' : 'none'}
          />
        </button>
      )}
    </div>
  );
}
