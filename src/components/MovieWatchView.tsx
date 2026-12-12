import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Flag,
  Heart,
  MessageSquare,
  Play,
  Plus,
  RectangleHorizontal,
  RotateCcw,
  Send,
  Share2,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchCommentsForMovie,
  fetchRatingsForMovie,
  fetchUserCommentLikes,
  fetchUserCommentReports,
  postMovieComment,
  recordMovieWatch,
  removeComment,
  reportComment,
  saveWatchProgress,
  setCommentModerationStatus,
  submitMovieRating,
  toggleCommentLike,
} from '../services/firestoreService';
import type { CommentItem, Movie, WatchProgress } from '../types';
import { Avatar } from './Avatar';
import { CinematicVideoPlayer } from './CinematicVideoPlayer';
import { MovieCard } from './MovieCard';

interface MovieWatchViewProps {
  movie: Movie;
  allMovies: Movie[];
  autoPlay?: boolean;
  watchProgressList: WatchProgress[];
  favoriteIds?: string[];
  isFavorited: boolean;
  onToggleFavorite: (movie: Movie) => void;
  onSelectMovie: (movie: Movie, autoPlay?: boolean) => void;
  onBack: () => void;
  onViewRecorded: () => void;
  onProgressUpdated: () => void;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MovieWatchView({
  movie,
  allMovies,
  autoPlay = true,
  watchProgressList,
  favoriteIds = [],
  isFavorited,
  onToggleFavorite,
  onSelectMovie,
  onBack,
  onViewRecorded,
  onProgressUpdated,
}: MovieWatchViewProps) {
  const { language, t } = useLanguage();
  const {
    firebaseUser,
    userProfile,
    isAuthorizedAdmin,
    signInWithGoogle,
  } = useAuth();

  const [playerActive, setPlayerActive] = useState(autoPlay);
  const [startFromBeginning, setStartFromBeginning] = useState(false);
  const [playbackSessionNonce, setPlaybackSessionNonce] = useState(0);
  const [livePosition, setLivePosition] = useState(0);
  const [theaterMode, setTheaterMode] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [reportedIds, setReportedIds] = useState<string[]>([]);
  const [commentText, setCommentText] = useState('');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [myRating, setMyRating] = useState<number>(0);
  const [ratingAvg, setRatingAvg] = useState(movie.ratingAvg);
  const [ratingCount, setRatingCount] = useState(movie.ratingCount);
  const [shareCopied, setShareCopied] = useState(false);
  const [upNextOpen, setUpNextOpen] = useState(false);
  const [upNextSeconds, setUpNextSeconds] = useState(8);

  const displayTitle =
    language === 'so' && movie.titleSo ? movie.titleSo : movie.title;
  const displayDesc =
    language === 'so' && movie.descriptionSo
      ? movie.descriptionSo
      : movie.description;

  const savedProgress = useMemo(
    () => watchProgressList.find((p) => p.movieId === movie.id),
    [movie.id, watchProgressList]
  );

  const resumeSeconds =
    !startFromBeginning && savedProgress && !savedProgress.completed
      ? savedProgress.positionSeconds
      : 0;

  const relatedMovies = useMemo(() => {
    return allMovies
      .filter((m) => m.id !== movie.id)
      .sort((a, b) => {
        const scoreA =
          (a.genre === movie.genre ? 2 : 0) +
          (a.country === movie.country ? 1 : 0);
        const scoreB =
          (b.genre === movie.genre ? 2 : 0) +
          (b.country === movie.country ? 1 : 0);
        return scoreB - scoreA || b.ratingAvg - a.ratingAvg;
      })
      .slice(0, 12);
  }, [allMovies, movie.country, movie.genre, movie.id]);

  const loadSocialState = useCallback(async () => {
    const [commentItems, ratingItems] = await Promise.all([
      fetchCommentsForMovie(movie.id, isAuthorizedAdmin),
      fetchRatingsForMovie(movie.id),
    ]);
    setComments(commentItems);
    if (ratingItems.length > 0) {
      const sum = ratingItems.reduce((acc, r) => acc + r.score, 0);
      setRatingAvg(Number((sum / ratingItems.length).toFixed(2)));
      setRatingCount(ratingItems.length);
    } else {
      setRatingAvg(movie.ratingAvg);
      setRatingCount(movie.ratingCount);
    }

    if (firebaseUser) {
      const own = ratingItems.find((r) => r.userId === firebaseUser.uid);
      setMyRating(own?.score || 0);
      const [likes, reports] = await Promise.all([
        fetchUserCommentLikes(firebaseUser.uid),
        fetchUserCommentReports(firebaseUser.uid),
      ]);
      setLikedIds(likes);
      setReportedIds(reports);
    } else {
      setMyRating(0);
      setLikedIds([]);
      setReportedIds([]);
    }
  }, [
    firebaseUser,
    isAuthorizedAdmin,
    movie.id,
    movie.ratingAvg,
    movie.ratingCount,
  ]);

  const upNextMovie = relatedMovies[0] || null;

  useEffect(() => {
    setPlayerActive(autoPlay);
    setStartFromBeginning(false);
    setUpNextOpen(false);
    setUpNextSeconds(8);
    setLivePosition(
      savedProgress && !savedProgress.completed ? savedProgress.positionSeconds : 0
    );
    setPlaybackSessionNonce((n) => n + 1);
    void loadSocialState();
  }, [autoPlay, loadSocialState, movie.id]);

  useEffect(() => {
    if (!upNextOpen || !upNextMovie) return;
    if (upNextSeconds <= 0) {
      setUpNextOpen(false);
      onSelectMovie(upNextMovie, true);
      return;
    }
    const timer = window.setTimeout(() => {
      setUpNextSeconds((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [onSelectMovie, upNextMovie, upNextOpen, upNextSeconds]);

  const handleFirstPlay = useCallback(async () => {
    if (!firebaseUser || !userProfile || userProfile.status !== 'active') return;
    await recordMovieWatch(firebaseUser.uid, movie);
    onViewRecorded();
  }, [firebaseUser, movie, onViewRecorded, userProfile]);

  const handleProgressSave = useCallback(
    async (position: number, duration: number, completed: boolean) => {
      if (!firebaseUser || !userProfile || userProfile.status !== 'active') return;
      await saveWatchProgress({
        userId: firebaseUser.uid,
        movie,
        positionSeconds: position,
        durationSeconds: duration,
        completed,
      });
      onProgressUpdated();
    },
    [firebaseUser, movie, onProgressUpdated, userProfile]
  );

  const handleRate = async (score: number) => {
    if (!firebaseUser || !userProfile) {
      await signInWithGoogle();
      return;
    }
    if (userProfile.status !== 'active') return;
    setMyRating(score);
    const updated = await submitMovieRating(firebaseUser.uid, movie.id, score);
    setRatingAvg(updated.ratingAvg);
    setRatingCount(updated.ratingCount);
    onViewRecorded();
  };

  const handlePostComment = async (parentId?: string) => {
    const content = parentId ? replyText.trim() : commentText.trim();
    if (!content) return;
    if (!firebaseUser || !userProfile) {
      await signInWithGoogle();
      return;
    }
    if (userProfile.status !== 'active') return;

    setSubmittingComment(true);
    try {
      await postMovieComment({
        movieId: movie.id,
        parentId,
        user: userProfile,
        content,
      });
      if (parentId) {
        setReplyText('');
        setReplyTargetId(null);
      } else {
        setCommentText('');
      }
      await loadSocialState();
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleLikeComment = async (cmt: CommentItem) => {
    if (!firebaseUser || !userProfile) {
      await signInWithGoogle();
      return;
    }
    if (userProfile.status !== 'active') return;
    const isLiked = likedIds.includes(cmt.id);
    await toggleCommentLike(firebaseUser.uid, cmt, isLiked);
    await loadSocialState();
  };

  const handleReportComment = async (cmt: CommentItem) => {
    if (!firebaseUser || !userProfile) {
      await signInWithGoogle();
      return;
    }
    if (userProfile.status !== 'active') return;
    await reportComment(firebaseUser.uid, cmt);
    await loadSocialState();
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?movie=${encodeURIComponent(
      movie.id
    )}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: displayTitle,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2400);
    } catch {
      // Fallback ignored
    }
  };

  const topComments = useMemo(
    () => comments.filter((c) => !c.parentId),
    [comments]
  );

  const repliesByParent = useMemo(() => {
    const map = new Map<string, CommentItem[]>();
    for (const c of comments) {
      if (c.parentId) {
        const list = map.get(c.parentId) || [];
        list.push(c);
        map.set(c.parentId, list);
      }
    }
    return map;
  }, [comments]);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 overflow-x-hidden kp-page-enter">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B0F14]/92 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.player.backToMovies}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(movie)}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isFavorited
                  ? 'bg-[#E50914]/15 border-[#E50914]/50 text-white'
                  : 'bg-white/[0.05] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              {isFavorited ? (
                <Heart className="w-4 h-4 text-[#E50914]" fill="currentColor" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>{t.player.myList}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/10 hover:border-white/25 text-xs font-medium text-slate-200 cursor-pointer"
            >
              {shareCopied ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              <span>{shareCopied ? t.player.copiedLink : t.player.share}</span>
            </button>
          </div>
        </div>
      </header>

      {playerActive && movie.videoUrl && theaterMode && (
        <div className="w-full bg-black border-b border-white/10 py-2 sm:py-4">
          <div className="max-w-[1680px] mx-auto px-0 sm:px-6 space-y-3">
            <CinematicVideoPlayer
              key={`${movie.id}-${playbackSessionNonce}`}
              movie={movie}
              initialPositionSeconds={resumeSeconds}
              savedResumeSeconds={
                savedProgress && !savedProgress.completed
                  ? savedProgress.positionSeconds
                  : 0
              }
              autoPlayOnOpen
              theaterMode
              onToggleTheaterMode={() => setTheaterMode(false)}
              onClosePlayer={() => {
                setTheaterMode(false);
                setPlayerActive(false);
              }}
              onFirstPlay={() => void handleFirstPlay()}
              onProgressSave={(pos, dur, completed) =>
                void handleProgressSave(pos, dur, completed)
              }
              onTimeChange={(pos) => setLivePosition(pos)}
              onEnded={() => {
                if (upNextMovie) {
                  setUpNextSeconds(8);
                  setUpNextOpen(true);
                }
              }}
            />
          </div>
        </div>
      )}

      <div className="max-w-[1320px] mx-auto px-3 sm:px-6 pt-0 pb-8 sm:py-8 space-y-6 sm:space-y-8">
        {/* Video Player Stage OR Cinematic Poster Showcase */}
        {playerActive && movie.videoUrl ? (
          <section className="space-y-3">
            {!theaterMode && (
              <CinematicVideoPlayer
                key={`${movie.id}-${playbackSessionNonce}`}
                movie={movie}
                initialPositionSeconds={resumeSeconds}
                savedResumeSeconds={
                  savedProgress && !savedProgress.completed
                    ? savedProgress.positionSeconds
                    : 0
                }
                autoPlayOnOpen
                theaterMode={false}
                onToggleTheaterMode={() => setTheaterMode(true)}
                onClosePlayer={() => setPlayerActive(false)}
                onFirstPlay={() => void handleFirstPlay()}
                onProgressSave={(pos, dur, completed) =>
                  void handleProgressSave(pos, dur, completed)
                }
                onTimeChange={(pos) => setLivePosition(pos)}
                onEnded={() => {
                  if (upNextMovie) {
                    setUpNextSeconds(8);
                    setUpNextOpen(true);
                  }
                }}
              />
            )}

            {upNextOpen && upNextMovie && (
              <div className="rounded-xl bg-[#11161E] border border-white/15 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-xl">
                <div className="flex items-center gap-3 min-w-0">
                  {upNextMovie.coverImage && (
                    <img
                      src={upNextMovie.coverImage}
                      alt={
                        language === 'so' && upNextMovie.titleSo
                          ? upNextMovie.titleSo
                          : upNextMovie.title
                      }
                      referrerPolicy="no-referrer"
                      className="w-11 h-16 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#38A1FF]">
                      {t.player.upNextLabel} · {t.player.playingIn} {upNextSeconds}s
                    </p>
                    <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                      {language === 'so' && upNextMovie.titleSo
                        ? upNextMovie.titleSo
                        : upNextMovie.title}
                    </p>
                    <p className="text-xs text-slate-400">
                      {upNextMovie.releaseYear} · {t.genres[upNextMovie.genre] || upNextMovie.genre}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => setUpNextOpen(false)}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/15 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    {t.player.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUpNextOpen(false);
                      onSelectMovie(upNextMovie, true);
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-xs font-semibold text-white cursor-pointer shadow-lg shadow-red-600/20"
                  >
                    <Play className="w-3.5 h-3.5" fill="currentColor" />
                    <span>{t.player.playNextNow}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Clean Inline Playback Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                {savedProgress &&
                  !savedProgress.completed &&
                  savedProgress.positionSeconds > 5 &&
                  livePosition < savedProgress.positionSeconds - 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartFromBeginning(false);
                        setUpNextOpen(false);
                        setLivePosition(savedProgress.positionSeconds);
                        setPlaybackSessionNonce((n) => n + 1);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" fill="currentColor" />
                      <span className="tabular-nums">
                        {t.player.resumeMovie} (
                        {formatClock(savedProgress.positionSeconds)})
                      </span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    setStartFromBeginning(true);
                    setUpNextOpen(false);
                    setLivePosition(0);
                    setPlaybackSessionNonce((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-slate-100 text-xs font-medium cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#38A1FF]" />
                  <span>{t.player.restartMovie}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setTheaterMode((prev) => !prev)}
                className={`hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  theaterMode
                    ? 'bg-[#38A1FF]/15 border-[#38A1FF]/50 text-[#38A1FF]'
                    : 'bg-white/[0.05] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                }`}
              >
                <RectangleHorizontal className="w-4 h-4" />
                <span>
                  {theaterMode ? t.player.exitTheaterMode : t.player.theaterMode}
                </span>
              </button>
            </div>
          </section>
        ) : (
          <section className="relative rounded-2xl overflow-hidden bg-[#11161E] border border-white/[0.08] p-5 sm:p-8">
            {(movie.bannerImage || movie.coverImage) && (
              <img
                src={movie.bannerImage || movie.coverImage}
                alt={displayTitle}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-20"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F14] via-[#0B0F14]/88 to-transparent" />

            <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-start sm:items-end">
              {movie.coverImage && (
                <img
                  src={movie.coverImage}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  className="w-36 sm:w-44 aspect-[2/3] object-cover rounded-xl border border-white/15 shadow-2xl shrink-0"
                />
              )}

              <div className="space-y-4 flex-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {displayTitle}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-300 tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                    <Star className="w-4 h-4 text-amber-400" fill="currentColor" />
                    {ratingAvg > 0 ? ratingAvg.toFixed(1) : '—'}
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

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setStartFromBeginning(false);
                      setPlayerActive(true);
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E50914] hover:bg-[#B20710] text-white text-sm font-semibold shadow-lg shadow-red-600/25 cursor-pointer"
                  >
                    <Play className="w-4 h-4" fill="currentColor" />
                    <span>
                      {resumeSeconds > 5
                        ? `${t.player.resumeMovie} (${formatClock(resumeSeconds)})`
                        : t.player.watchMovie}
                    </span>
                  </button>

                  {resumeSeconds > 5 && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartFromBeginning(true);
                        setPlayerActive(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t.player.restartMovie}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Movie Details, Synopsis & Rating Bar */}
        <section className="rounded-2xl bg-[#11161E] border border-white/[0.08] p-4 sm:p-7 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 lg:gap-8">
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              {movie.coverImage && (
                <img
                  src={movie.coverImage}
                  alt={displayTitle}
                  className="hidden sm:block w-24 aspect-[2/3] object-cover rounded-lg border border-white/10 shrink-0"
                />
              )}
              <div className="space-y-2 min-w-0">
                <h1 className="font-display text-lg sm:text-2xl font-bold text-white">
                  {displayTitle}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-400 tabular-nums">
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
                  {movie.language && (
                    <>
                      <span>·</span>
                      <span>
                        {t.player.languageLabel}: {movie.language}
                      </span>
                    </>
                  )}
                  <span>·</span>
                  <span>
                    {movie.totalViews.toLocaleString()} {t.player.views}
                  </span>
                </div>
              </div>
            </div>

            {displayDesc && (
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">
                {displayDesc}
              </p>
            )}

            {!firebaseUser && (
              <div className="border-t border-white/[0.08] pt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                <span>{t.player.signInToWatchNote}</span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-3.5 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-white font-semibold cursor-pointer"
                >
                  {t.auth.signInGoogle}
                </button>
              </div>
            )}
          </div>

          {/* Interactive Rating Column (Separated cleanly via divider) */}
          <div className="border-t lg:border-t-0 lg:border-l border-white/[0.08] pt-5 lg:pt-0 lg:pl-8 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-400">{t.player.communityRating}</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                    {ratingAvg > 0 ? ratingAvg.toFixed(1) : '—'}
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    / 5 ({ratingCount} {t.player.usersCount})
                  </span>
                </div>
              </div>
              <Star className="w-7 h-7 sm:w-8 sm:h-8 text-amber-400 shrink-0" fill="currentColor" />
            </div>

            <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
              <p className="text-xs font-medium text-slate-300">
                {myRating > 0
                  ? `${t.player.yourRating}: ${myRating}/5`
                  : t.player.addRating}
              </p>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => void handleRate(star)}
                    aria-label={`Rate ${star} stars`}
                    className={`p-2 rounded-lg transition-transform hover:scale-110 cursor-pointer ${
                      star <= myRating
                        ? 'text-amber-400 bg-amber-500/10'
                        : 'text-slate-500 hover:text-amber-300 bg-white/[0.03]'
                    }`}
                  >
                    <Star
                      className="w-5 h-5"
                      fill={star <= myRating ? 'currentColor' : 'none'}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* More Like This */}
        {relatedMovies.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              {t.player.moreLikeThis}
            </h2>
            <div className="flex gap-4 overflow-x-auto kp-no-scrollbar pb-2">
              {relatedMovies.map((item) => (
                <MovieCard
                  key={item.id}
                  movie={item}
                  isFavorited={
                    item.id === movie.id
                      ? isFavorited
                      : favoriteIds.includes(item.id)
                  }
                  onToggleFavorite={onToggleFavorite}
                  onSelect={(m) => onSelectMovie(m, false)}
                  compact
                />
              ))}
            </div>
          </section>
        )}

        {/* Viewer Reviews & Comments */}
        <section className="rounded-2xl bg-[#11161E] border border-white/[0.08] p-5 sm:p-7 space-y-6">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-[#E50914]" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              {t.player.commentsTitle}
            </h2>
            <span className="text-xs font-mono text-slate-400">
              ({comments.length})
            </span>
          </div>

          {firebaseUser && userProfile ? (
            <div className="flex items-start gap-3">
              <Avatar
                src={userProfile.photoURL}
                name={userProfile.displayName}
                size="sm"
              />
              <div className="flex-1 space-y-2">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t.player.commentPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#E50914] resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={submittingComment || !commentText.trim()}
                    onClick={() => void handlePostComment()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#B20710] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t.player.postComment}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="border-y border-white/[0.08] py-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-300">{t.player.signInToComment}</p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-white text-xs font-semibold cursor-pointer"
              >
                {t.auth.signInGoogle}
              </button>
            </div>
          )}

          {topComments.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">{t.player.noComments}</p>
          ) : (
            <div className="space-y-4">
              {topComments.map((cmt) => {
                const replies = repliesByParent.get(cmt.id) || [];
                const isLiked = likedIds.includes(cmt.id);
                const isReported = reportedIds.includes(cmt.id);
                const canDelete =
                  isAuthorizedAdmin || firebaseUser?.uid === cmt.userId;

                return (
                  <div
                    key={cmt.id}
                    className={`rounded-xl p-4 border ${
                      cmt.status === 'hidden'
                        ? 'bg-rose-950/20 border-rose-500/30'
                        : 'bg-[#0B0F14] border-white/[0.06]'
                    } space-y-3`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          src={cmt.authorPhoto}
                          name={cmt.authorName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-white truncate">
                            {cmt.authorName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {cmt.createdAt ? cmt.createdAt.toLocaleDateString() : ''}
                          </p>
                        </div>
                      </div>

                      {isAuthorizedAdmin && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await setCommentModerationStatus(
                                cmt.id,
                                cmt.status === 'hidden' ? 'visible' : 'hidden'
                              );
                              await loadSocialState();
                            }}
                            title={
                              cmt.status === 'hidden'
                                ? t.admin.moderation.restore
                                : t.admin.moderation.hide
                            }
                            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            {cmt.status === 'hidden' ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeComment(cmt.id);
                              await loadSocialState();
                            }}
                            title={t.player.deleteComment}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-white/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-sm text-slate-200 whitespace-pre-line">
                      {cmt.content}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <button
                        type="button"
                        onClick={() => void handleLikeComment(cmt)}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          isLiked ? 'text-[#E50914] font-semibold' : 'hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{cmt.likesCount || 0}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setReplyTargetId((prev) =>
                            prev === cmt.id ? null : cmt.id
                          )
                        }
                        className="hover:text-white cursor-pointer"
                      >
                        {t.player.reply}
                      </button>

                      {!isAuthorizedAdmin && canDelete && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removeComment(cmt.id);
                            await loadSocialState();
                          }}
                          className="hover:text-rose-400 cursor-pointer"
                        >
                          {t.player.deleteComment}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleReportComment(cmt)}
                        className={`inline-flex items-center gap-1 cursor-pointer ${
                          isReported ? 'text-amber-400' : 'hover:text-amber-300'
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>
                          {isReported ? t.player.reported : t.player.report}
                        </span>
                      </button>
                    </div>

                    {replyTargetId === cmt.id && (
                      <div className="pl-4 border-l border-white/10 space-y-2 pt-1">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={t.player.replyPlaceholder}
                          className="w-full px-3 py-2 rounded-lg bg-[#11161E] border border-white/10 text-xs text-white focus:outline-none focus:border-[#E50914]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!replyText.trim() || submittingComment}
                            onClick={() => void handlePostComment(cmt.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#E50914] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {t.player.postReply}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTargetId(null);
                              setReplyText('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-slate-300 text-xs cursor-pointer"
                          >
                            {t.player.cancel}
                          </button>
                        </div>
                      </div>
                    )}

                    {replies.length > 0 && (
                      <div className="pl-4 border-l border-white/10 space-y-3 pt-2">
                        {replies.map((rep) => (
                          <div key={rep.id} className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Avatar
                                  src={rep.authorPhoto}
                                  name={rep.authorName}
                                  size="sm"
                                />
                                <span className="text-xs font-semibold text-white">
                                  {rep.authorName}
                                </span>
                              </div>
                              {(isAuthorizedAdmin ||
                                firebaseUser?.uid === rep.userId) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await removeComment(rep.id);
                                    await loadSocialState();
                                  }}
                                  className="text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-300 pl-8">
                              {rep.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
