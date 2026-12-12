import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Captions,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteMovie,
  sanitizeId,
  saveMovie,
  toggleMoviePublished,
} from '../../services/firestoreService';
import {
  checkFirebaseStorageReady,
  deleteStorageFile,
  FIREBASE_STORAGE_RULES_TEMPLATE,
  formatBytes,
  formatDurationLabel,
  formatEta,
  getActiveStorageBucketName,
  getFirebaseStorageConsoleUrl,
  mapStorageErrorMessage,
  startImageUpload,
  startMovieVideoUpload,
  startSubtitleUpload,
  type ResumableUploadController,
  type UploadProgressInfo,
} from '../../services/storageService';
import {
  MOVIE_COUNTRIES,
  MOVIE_GENRES,
  type Movie,
  type MovieCountry,
  type MovieGenre,
  type QualityKey,
  type QualityUrls,
} from '../../types';
import { ConfirmModal } from './ConfirmModal';

interface MoviesManagementTabProps {
  movies: Movie[];
  onRefresh: () => Promise<void>;
}

interface MovieFormState {
  id: string;
  title: string;
  titleSo: string;
  description: string;
  descriptionSo: string;
  country: MovieCountry;
  genre: MovieGenre;
  releaseYear: number;
  language: string;
  durationLabel: string;
  coverImage: string;
  coverStoragePath: string;
  videoUrl: string;
  videoStoragePath: string;
  qualityUrls: QualityUrls;
  subtitleUrl: string;
  subtitleStoragePath: string;
  subtitleLabel: string;
  featured: boolean;
  published: boolean;
}

const OPTIONAL_QUALITIES: Exclude<QualityKey, 'auto'>[] = [
  '144p',
  '240p',
  '360p',
  '480p',
  '720p',
  '1080p',
  '1440p',
  '2160p',
];

const createEmptyForm = (): MovieFormState => ({
  id: `movie-${Date.now()}`,
  title: '',
  titleSo: '',
  description: '',
  descriptionSo: '',
  country: 'American',
  genre: 'Action',
  releaseYear: new Date().getFullYear(),
  language: '',
  durationLabel: '1h 45m',
  coverImage: '',
  coverStoragePath: '',
  videoUrl: '',
  videoStoragePath: '',
  qualityUrls: {},
  subtitleUrl: '',
  subtitleStoragePath: '',
  subtitleLabel: 'English',
  featured: false,
  published: true,
});

export function MoviesManagementTab({
  movies,
  onRefresh,
}: MoviesManagementTabProps) {
  const { language, t } = useLanguage();
  const { firebaseUser } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [countryFilter, setCountryFilter] = useState<'ALL' | MovieCountry>('ALL');
  const [genreFilter, setGenreFilter] = useState<'ALL' | MovieGenre>('ALL');
  const [publishFilter, setPublishFilter] = useState<'all' | 'published' | 'draft'>(
    'all'
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);
  const [form, setForm] = useState<MovieFormState>(createEmptyForm);
  const [showSomaliFields, setShowSomaliFields] = useState(false);
  const [showQualityFields, setShowQualityFields] = useState(false);
  const [attemptedSave, setAttemptedSave] = useState(false);

  const [coverProgress, setCoverProgress] = useState<UploadProgressInfo | null>(
    null
  );
  const [videoProgress, setVideoProgress] = useState<UploadProgressInfo | null>(
    null
  );
  const [subtitleProgress, setSubtitleProgress] =
    useState<UploadProgressInfo | null>(null);
  const [localVideoPreviewUrl, setLocalVideoPreviewUrl] = useState<string>('');

  const [coverError, setCoverError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [subtitleError, setSubtitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [capturingPoster, setCapturingPoster] = useState(false);

  const titleSectionRef = useRef<HTMLDivElement | null>(null);
  const coverSectionRef = useRef<HTMLDivElement | null>(null);
  const videoSectionRef = useRef<HTMLDivElement | null>(null);
  const videoPreviewElRef = useRef<HTMLVideoElement | null>(null);

  const videoControllerRef = useRef<ResumableUploadController | null>(null);
  const coverControllerRef = useRef<ResumableUploadController | null>(null);
  const subtitleControllerRef = useRef<ResumableUploadController | null>(null);

  const [saving, setSaving] = useState(false);
  const [busyMovieId, setBusyMovieId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Movie | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [firebaseStorageReady, setFirebaseStorageReady] = useState<boolean | null>(
    null
  );
  const [checkingStorage, setCheckingStorage] = useState(false);
  const [rulesCopied, setRulesCopied] = useState(false);

  const handleCopyStorageRules = async () => {
    try {
      await navigator.clipboard.writeText(FIREBASE_STORAGE_RULES_TEMPLATE);
      setRulesCopied(true);
      window.setTimeout(() => setRulesCopied(false), 2600);
    } catch {
      // Ignore clipboard write failure
    }
  };

  const refreshStorageStatus = async (forceRefresh = true) => {
    setCheckingStorage(true);
    try {
      const ok = await checkFirebaseStorageReady(forceRefresh);
      setFirebaseStorageReady(ok);
    } finally {
      setCheckingStorage(false);
    }
  };

  useEffect(() => {
    void refreshStorageStatus(true);
  }, []);

  const filteredMovies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return movies.filter((m) => {
      if (countryFilter !== 'ALL' && m.country !== countryFilter) return false;
      if (genreFilter !== 'ALL' && m.genre !== genreFilter) return false;
      if (publishFilter === 'published' && !m.published) return false;
      if (publishFilter === 'draft' && m.published) return false;
      if (q) {
        const hay = `${m.title} ${m.titleSo} ${m.country} ${m.genre} ${m.releaseYear}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [countryFilter, genreFilter, movies, publishFilter, searchTerm]);

  const resetActiveUploads = () => {
    videoControllerRef.current?.cancel();
    coverControllerRef.current?.cancel();
    subtitleControllerRef.current?.cancel();
    videoControllerRef.current = null;
    coverControllerRef.current = null;
    subtitleControllerRef.current = null;
    setCoverProgress(null);
    setVideoProgress(null);
    setSubtitleProgress(null);
    setCoverError(null);
    setVideoError(null);
    setSubtitleError(null);
    setFormError(null);
    setAttemptedSave(false);
    if (localVideoPreviewUrl) {
      URL.revokeObjectURL(localVideoPreviewUrl);
      setLocalVideoPreviewUrl('');
    }
  };

  const openNewMovieForm = () => {
    resetActiveUploads();
    setEditingMovie(null);
    setForm(createEmptyForm());
    setShowSomaliFields(false);
    setShowQualityFields(false);
    setStatusBanner(null);
    setEditorOpen(true);
  };

  const openEditMovieForm = (movie: Movie) => {
    resetActiveUploads();
    setEditingMovie(movie);
    const existingQualities = movie.qualityUrls || {};
    setForm({
      id: movie.id,
      title: movie.title,
      titleSo: movie.titleSo || '',
      description: movie.description,
      descriptionSo: movie.descriptionSo || '',
      country: movie.country,
      genre: movie.genre,
      releaseYear: movie.releaseYear,
      language: movie.language || '',
      durationLabel: movie.durationLabel || '1h 45m',
      coverImage: movie.coverImage,
      coverStoragePath: movie.coverStoragePath || '',
      videoUrl: movie.videoUrl,
      videoStoragePath: movie.videoStoragePath || '',
      qualityUrls: { ...existingQualities },
      subtitleUrl: movie.subtitleUrl || '',
      subtitleStoragePath: movie.subtitleStoragePath || '',
      subtitleLabel: movie.subtitleLabel || 'English',
      featured: movie.featured,
      published: movie.published,
    });
    setShowSomaliFields(
      Boolean(
        (movie.titleSo && movie.titleSo !== movie.title) ||
          (movie.descriptionSo && movie.descriptionSo !== movie.description)
      )
    );
    setShowQualityFields(
      OPTIONAL_QUALITIES.some((q) => Boolean(existingQualities[q]))
    );
    setStatusBanner(null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    resetActiveUploads();
    setEditorOpen(false);
    setEditingMovie(null);
  };

  const handleCoverFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    setFormError(null);
    const prevStoragePath = form.coverStoragePath;
    const movieKey = form.title.trim() ? sanitizeId(form.title) : form.id;

    const controller = startImageUpload({
      file,
      folder: 'covers',
      itemId: movieKey,
      onProgress: (info) => setCoverProgress(info),
    });
    coverControllerRef.current = controller;

    try {
      const res = await controller.promise;
      setForm((prev) => ({
        ...prev,
        coverImage: res.downloadUrl,
        coverStoragePath: res.storagePath,
      }));
      if (prevStoragePath && prevStoragePath !== res.storagePath) {
        void deleteStorageFile(prevStoragePath);
      }
    } catch (error) {
      setCoverError(mapStorageErrorMessage(error, language));
    } finally {
      coverControllerRef.current = null;
    }
  };

  const handleCaptureFramePoster = async () => {
    const videoEl = videoPreviewElRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      setCoverError(
        language === 'so'
          ? 'Fadlan sug inta muuqaalka horudhaca ah furmayo kadibna mar kale riix.'
          : 'Play or wait for the video preview to load a frame first, then tap Capture Frame.'
      );
      return;
    }
    setCapturingPoster(true);
    setCoverError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
      );
      if (!blob) throw new Error('Could not capture video frame');
      const posterFile = new File([blob], `poster-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      await handleCoverFileSelected(posterFile);
    } catch (error) {
      setCoverError(
        error instanceof Error ? error.message : 'Failed to capture poster frame.'
      );
    } finally {
      setCapturingPoster(false);
    }
  };

  const handleVideoFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setVideoError(null);
    setFormError(null);

    if (localVideoPreviewUrl) {
      URL.revokeObjectURL(localVideoPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalVideoPreviewUrl(objectUrl);

    const prevVideoPath = form.videoStoragePath;
    const movieKey = form.title.trim() ? sanitizeId(form.title) : form.id;

    const controller = startMovieVideoUpload({
      file,
      movieId: movieKey,
      onProgress: (info) => setVideoProgress(info),
    });
    videoControllerRef.current = controller;

    try {
      const res = await controller.promise;
      setForm((prev) => ({
        ...prev,
        videoUrl: res.downloadUrl,
        videoStoragePath: res.storagePath,
      }));
      if (prevVideoPath && prevVideoPath !== res.storagePath) {
        void deleteStorageFile(prevVideoPath);
      }
    } catch (error) {
      setVideoError(mapStorageErrorMessage(error, language));
    } finally {
      videoControllerRef.current = null;
    }
  };

  const handleSubtitleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setSubtitleError(null);
    const prevSubPath = form.subtitleStoragePath;
    const movieKey = form.title.trim() ? sanitizeId(form.title) : form.id;

    const controller = startSubtitleUpload({
      file,
      movieId: movieKey,
      onProgress: (info) => setSubtitleProgress(info),
    });
    subtitleControllerRef.current = controller;

    try {
      const res = await controller.promise;
      setForm((prev) => ({
        ...prev,
        subtitleUrl: res.downloadUrl,
        subtitleStoragePath: res.storagePath,
        subtitleLabel: prev.subtitleLabel || 'English',
      }));
      if (prevSubPath && prevSubPath !== res.storagePath) {
        void deleteStorageFile(prevSubPath);
      }
    } catch (error) {
      setSubtitleError(mapStorageErrorMessage(error, language));
    } finally {
      subtitleControllerRef.current = null;
    }
  };

  const handleSaveMovie = async () => {
    if (!firebaseUser) return;
    setAttemptedSave(true);
    setFormError(null);

    const missingParts: string[] = [];
    if (!form.title.trim()) missingParts.push(t.admin.movieAdmin.movieTitle);
    if (!form.coverImage.trim()) missingParts.push(t.admin.movieAdmin.coverImage);
    if (!form.videoUrl.trim()) missingParts.push(t.admin.movieAdmin.videoFileTitle);

    if (missingParts.length > 0) {
      setFormError(
        `${t.admin.movieAdmin.missingMediaError} (${missingParts.join(', ')})`
      );
      if (!form.title.trim()) {
        titleSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else if (!form.coverImage.trim()) {
        coverSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else {
        videoSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
      return;
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      const targetId = editingMovie
        ? editingMovie.id
        : sanitizeId(`${form.title}-${form.releaseYear}`);

      await saveMovie(
        {
          id: targetId,
          title: form.title,
          titleSo: form.titleSo || form.title,
          description: form.description,
          descriptionSo: form.descriptionSo || form.description,
          country: form.country,
          genre: form.genre,
          releaseYear: form.releaseYear,
          language: form.language,
          durationLabel: form.durationLabel,
          coverImage: form.coverImage,
          coverStoragePath: form.coverStoragePath,
          bannerImage: form.coverImage,
          videoUrl: form.videoUrl,
          videoStoragePath: form.videoStoragePath,
          qualityUrls: { ...form.qualityUrls, auto: form.videoUrl },
          subtitleUrl: form.subtitleUrl,
          subtitleStoragePath: form.subtitleStoragePath,
          subtitleLabel: form.subtitleLabel,
          featured: form.featured,
          published: form.published,
          createdBy: editingMovie?.createdBy || firebaseUser.uid,
        },
        !editingMovie
      );

      setStatusBanner({
        type: 'success',
        text: t.admin.movieAdmin.saveSuccess,
      });
      closeEditor();
      await onRefresh();
    } catch {
      setFormError(t.admin.movieAdmin.saveError);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (movie: Movie) => {
    setBusyMovieId(movie.id);
    try {
      await toggleMoviePublished(movie.id, !movie.published);
      await onRefresh();
    } finally {
      setBusyMovieId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyMovieId(deleteTarget.id);
    try {
      await deleteMovie(deleteTarget);
      setDeleteTarget(null);
      await onRefresh();
    } finally {
      setBusyMovieId(null);
    }
  };

  const isUploadingMedia =
    videoProgress?.state === 'running' ||
    videoProgress?.state === 'paused' ||
    videoProgress?.state === 'processing' ||
    coverProgress?.state === 'running' ||
    subtitleProgress?.state === 'running';

  const titleMissing = attemptedSave && !form.title.trim();
  const coverMissing = attemptedSave && !form.coverImage.trim();
  const videoMissing = attemptedSave && !form.videoUrl.trim();

  return (
    <div className="space-y-6">
      <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            {t.admin.movieAdmin.studioTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {t.admin.movieAdmin.studioSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openNewMovieForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#B20710] text-white text-xs sm:text-sm font-semibold shadow-lg shadow-red-600/20 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.admin.movieAdmin.uploadNewMovie}</span>
        </button>
      </div>

      {/* Permanent Storage Status Indicator */}
      {firebaseStorageReady !== null && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            firebaseStorageReady
              ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-200'
              : 'bg-[#161D26] border-[#38A1FF]/35 text-slate-200'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Database
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                firebaseStorageReady ? 'text-emerald-400' : 'text-[#38A1FF]'
              }`}
            />
            <div className="space-y-0.5">
              {firebaseStorageReady ? (
                <>
                  <p className="font-medium">{t.admin.movieAdmin.storagePermanentCloud}</p>
                  {getActiveStorageBucketName() && (
                    <p className="font-mono text-[11px] text-emerald-300/80">
                      gs://{getActiveStorageBucketName()}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-semibold text-white">
                    {t.admin.movieAdmin.storageHybridTitle}
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    {t.admin.movieAdmin.storageHybridBody}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={checkingStorage}
              onClick={() => void refreshStorageStatus(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-xs font-medium text-slate-100 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checkingStorage ? 'animate-spin' : ''}`}
              />
              <span>{t.admin.movieAdmin.recheckStorageBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyStorageRules()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-xs font-medium text-slate-100 cursor-pointer"
            >
              {rulesCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#38A1FF]" />
              )}
              <span>
                {rulesCopied
                  ? t.admin.movieAdmin.copiedStorageRulesBtn
                  : t.admin.movieAdmin.copyStorageRulesBtn}
              </span>
            </button>

            {!firebaseStorageReady && (
              <a
                href={getFirebaseStorageConsoleUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2196F3] hover:bg-[#1976D2] text-xs font-semibold text-white"
              >
                <span>{t.admin.movieAdmin.openFirebaseStorageBtn}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {statusBanner && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-1 rounded hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {editorOpen && (
        <section className="bg-[#161D26] border border-slate-700/70 rounded-2xl p-5 sm:p-7 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-700/60">
            <h3 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Film className="w-5 h-5 text-[#E50914]" />
              <span>
                {editingMovie
                  ? t.admin.movieAdmin.editMovie
                  : t.admin.movieAdmin.uploadNewMovie}
              </span>
            </h3>
            <button
              type="button"
              onClick={closeEditor}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Core Movie Details */}
            <div className="space-y-4">
              <div ref={titleSectionRef}>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t.admin.movieAdmin.movieTitle} *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, title: e.target.value }));
                    setFormError(null);
                  }}
                  placeholder="e.g. Inception"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border text-sm text-white focus:outline-none focus:border-[#E50914] ${
                    titleMissing ? 'border-rose-500' : 'border-slate-700'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.admin.movieAdmin.releaseYear} *
                  </label>
                  <input
                    type="number"
                    min={1950}
                    max={2100}
                    value={form.releaseYear}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        releaseYear: Number(e.target.value) || 2026,
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white font-mono focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.admin.movieAdmin.country} *
                  </label>
                  <select
                    value={form.country}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        country: e.target.value as MovieCountry,
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#E50914]"
                  >
                    {MOVIE_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {t.countries[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.admin.movieAdmin.genre} *
                  </label>
                  <select
                    value={form.genre}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        genre: e.target.value as MovieGenre,
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#E50914]"
                  >
                    {MOVIE_GENRES.map((g) => (
                      <option key={g} value={g}>
                        {t.genres[g]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.admin.movieAdmin.languageOptional}
                  </label>
                  <input
                    type="text"
                    value={form.language}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, language: e.target.value }))
                    }
                    placeholder="English, Hindi, Korean..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.admin.movieAdmin.durationLabel}
                  </label>
                  <input
                    type="text"
                    value={form.durationLabel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        durationLabel: e.target.value,
                      }))
                    }
                    placeholder="2h 18m"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white font-mono focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t.admin.movieAdmin.description}
                </label>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Write a compelling movie synopsis..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#E50914] resize-y"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowSomaliFields((prev) => !prev)}
                className="text-xs font-medium text-[#38A1FF] hover:text-blue-300 cursor-pointer"
              >
                {showSomaliFields ? '− ' : '+ '}
                {t.admin.movieAdmin.optionalBilingualToggle}
              </button>

              {showSomaliFields && (
                <div className="space-y-3 p-4 rounded-xl bg-[#0B0F14]/70 border border-slate-700/60">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t.admin.movieAdmin.movieTitleSo}
                    </label>
                    <input
                      type="text"
                      value={form.titleSo}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, titleSo: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      {t.admin.movieAdmin.descriptionSo}
                    </label>
                    <textarea
                      rows={3}
                      value={form.descriptionSo}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          descriptionSo: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0B0F14] border border-slate-700 text-sm text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-5 pt-2">
                <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, featured: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#E50914] rounded"
                  />
                  <span>{t.admin.movieAdmin.featured}</span>
                </label>

                <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, published: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#E50914] rounded"
                  />
                  <span>{t.admin.movieAdmin.publishedLabel}</span>
                </label>
              </div>
            </div>

            {/* Right Column: Cover Image, Large Resumable Video Upload & Subtitles */}
            <div className="space-y-5">
              {/* Cover Image Upload */}
              <div
                ref={coverSectionRef}
                className={`p-4 rounded-xl bg-[#0B0F14] border space-y-3 ${
                  coverMissing || coverError
                    ? 'border-rose-500/80'
                    : 'border-slate-700/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    {t.admin.movieAdmin.coverImage} *
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {(localVideoPreviewUrl || form.videoUrl) && (
                      <button
                        type="button"
                        disabled={capturingPoster}
                        onClick={() => void handleCaptureFramePoster()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#38A1FF]" />
                        <span>
                          {capturingPoster
                            ? '...'
                            : language === 'so'
                              ? 'Ka qaad Muuqaalka'
                              : 'Capture Frame'}
                        </span>
                      </button>
                    )}

                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1F2833] hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white cursor-pointer">
                      <ImagePlus className="w-4 h-4 text-[#E50914]" />
                      <span>{t.admin.movieAdmin.uploadCoverBtn}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          void handleCoverFileSelected(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {coverProgress && coverProgress.state === 'running' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-slate-400">
                      <span>{t.admin.movieAdmin.uploadingLabel}</span>
                      <span>{coverProgress.percent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#E50914]"
                        style={{ width: `${coverProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {coverError && (
                  <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{coverError}</span>
                  </div>
                )}

                <input
                  type="text"
                  value={form.coverImage}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, coverImage: e.target.value }));
                    setCoverError(null);
                    setFormError(null);
                  }}
                  placeholder="https://... (uploaded automatically or paste image URL)"
                  className="w-full px-3 py-2 rounded-lg bg-[#161D26] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-[#E50914]"
                />

                {form.coverImage && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={form.coverImage}
                      alt={t.admin.movieAdmin.coverPreviewLabel}
                      className="w-16 h-24 object-cover rounded-lg border border-white/15"
                    />
                    <span className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {t.admin.movieAdmin.coverPreviewLabel}
                    </span>
                  </div>
                )}
              </div>

              {/* Large Resumable Movie Video Upload */}
              <div
                ref={videoSectionRef}
                className={`p-4 rounded-xl bg-[#0B0F14] border space-y-3 ${
                  videoMissing || videoError
                    ? 'border-rose-500/80'
                    : 'border-slate-700/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-200">
                      {t.admin.movieAdmin.videoFileTitle} *
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {t.admin.movieAdmin.videoFileHint}
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-xs font-semibold text-white cursor-pointer shrink-0">
                    <UploadCloud className="w-4 h-4" />
                    <span>
                      {form.videoUrl
                        ? t.admin.movieAdmin.replaceVideoBtn
                        : t.admin.movieAdmin.chooseVideoBtn}
                    </span>
                    <input
                      type="file"
                      accept="video/*,.mp4,.webm,.mov,.mkv,.avi,.m4v,.3gp,.flv,.wmv,.ts,.mts,.m2ts,.mpg,.mpeg,.ogv"
                      onChange={(e) => {
                        void handleVideoFileSelected(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Resumable Upload Progress + Speed + ETA + Pause/Resume */}
                {videoProgress &&
                  (videoProgress.state === 'running' ||
                    videoProgress.state === 'paused' ||
                    videoProgress.state === 'processing') && (
                    <div className="p-3 rounded-xl bg-[#161D26] border border-slate-700 space-y-2.5">
                      {videoProgress.state === 'processing' ? (
                        <div className="flex items-center gap-2.5 text-xs text-slate-200">
                          <div className="w-4 h-4 rounded-full border-2 border-[#38A1FF] border-t-transparent animate-spin shrink-0" />
                          <span>{t.admin.movieAdmin.processingVideoLabel}</span>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">
                              {videoProgress.state === 'paused'
                                ? t.admin.movieAdmin.uploadPausedLabel
                                : t.admin.movieAdmin.uploadingLabel}{' '}
                              ({videoProgress.percent}%)
                            </span>
                            <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                              {formatBytes(videoProgress.bytesTransferred)} /{' '}
                              {formatBytes(videoProgress.totalBytes)}
                            </span>
                          </div>

                          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-[#E50914] transition-all duration-200"
                              style={{ width: `${videoProgress.percent}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                            <span>
                              {videoProgress.bytesPerSecond > 0
                                ? `${formatBytes(videoProgress.bytesPerSecond)}/s`
                                : '—'}
                              {videoProgress.etaSeconds
                                ? ` · ETA ${formatEta(videoProgress.etaSeconds)}`
                                : ''}
                            </span>
                            <div className="flex items-center gap-2 font-sans">
                              {videoProgress.state === 'running' ? (
                                <button
                                  type="button"
                                  onClick={() => videoControllerRef.current?.pause()}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                                >
                                  <Pause className="w-3 h-3" />
                                  <span>{t.admin.movieAdmin.pauseUpload}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => videoControllerRef.current?.resume()}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2196F3] text-white cursor-pointer"
                                >
                                  <Play className="w-3 h-3" />
                                  <span>{t.admin.movieAdmin.resumeUpload}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => videoControllerRef.current?.cancel()}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                <span>{t.admin.movieAdmin.cancelUpload}</span>
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                {videoError && (
                  <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{videoError}</span>
                  </div>
                )}

                {videoProgress?.state === 'success' && form.videoUrl && (
                  <p className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.admin.movieAdmin.uploadComplete}</span>
                  </p>
                )}

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {t.admin.movieAdmin.videoUrlLabel}
                  </label>
                  <input
                    type="text"
                    value={form.videoUrl}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, videoUrl: e.target.value }));
                      setVideoError(null);
                      setFormError(null);
                    }}
                    placeholder="https://... (.mp4, .m3u8, .mpd, or uploaded stream URL)"
                    className="w-full px-3 py-2 rounded-lg bg-[#161D26] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-[#E50914]"
                  />
                </div>

                {/* Optional Multi-Resolution Quality Streams (144p - 2160p 4K) */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowQualityFields((prev) => !prev)}
                    className="text-xs font-medium text-[#38A1FF] hover:text-blue-300 cursor-pointer"
                  >
                    {showQualityFields ? '− ' : '+ '}
                    {t.admin.movieAdmin.multiQualityTitle}
                  </button>

                  {showQualityFields && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#161D26] border border-slate-700/70 space-y-2.5">
                      <p className="text-[11px] text-slate-400">
                        {t.admin.movieAdmin.multiQualityHint}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {OPTIONAL_QUALITIES.map((q) => (
                          <div key={q} className="flex items-center gap-2">
                            <span className="w-12 text-[11px] font-mono text-slate-300 shrink-0">
                              {q}
                            </span>
                            <input
                              type="text"
                              value={form.qualityUrls[q] || ''}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  qualityUrls: {
                                    ...prev.qualityUrls,
                                    [q]: e.target.value,
                                  },
                                }))
                              }
                              placeholder="https://..."
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#0B0F14] border border-slate-700 text-[11px] text-slate-200 focus:outline-none focus:border-[#E50914]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Video Preview + Auto Runtime Extraction */}
                {(localVideoPreviewUrl || form.videoUrl) && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-400">
                      {t.admin.movieAdmin.videoPreviewLabel}
                    </p>
                    <video
                      ref={videoPreviewElRef}
                      controls
                      preload="metadata"
                      src={localVideoPreviewUrl || form.videoUrl}
                      onLoadedMetadata={(e) => {
                        const dur = e.currentTarget.duration;
                        if (Number.isFinite(dur) && dur > 30) {
                          setForm((prev) => ({
                            ...prev,
                            durationLabel: formatDurationLabel(dur),
                          }));
                        }
                      }}
                      className="w-full aspect-video rounded-lg bg-black border border-white/10"
                    />
                  </div>
                )}
              </div>

              {/* Optional Subtitles (.vtt / .srt) */}
              <div className="p-4 rounded-xl bg-[#0B0F14] border border-slate-700/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                    <Captions className="w-4 h-4 text-[#38A1FF]" />
                    {t.admin.movieAdmin.subtitleFileTitle}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F2833] hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white cursor-pointer">
                      <span>{t.admin.movieAdmin.uploadSubtitleBtn}</span>
                      <input
                        type="file"
                        accept=".vtt,.srt,text/vtt,text/plain"
                        onChange={(e) => {
                          void handleSubtitleFileSelected(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {form.subtitleUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          if (form.subtitleStoragePath) {
                            void deleteStorageFile(form.subtitleStoragePath);
                          }
                          setForm((prev) => ({
                            ...prev,
                            subtitleUrl: '',
                            subtitleStoragePath: '',
                          }));
                        }}
                        className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        {t.admin.movieAdmin.clearSubtitle}
                      </button>
                    )}
                  </div>
                </div>

                {subtitleProgress && subtitleProgress.state === 'running' && (
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#38A1FF]"
                      style={{ width: `${subtitleProgress.percent}%` }}
                    />
                  </div>
                )}

                {subtitleError && (
                  <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{subtitleError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-2">
                  <input
                    type="text"
                    value={form.subtitleLabel}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        subtitleLabel: e.target.value,
                      }))
                    }
                    placeholder={t.admin.movieAdmin.subtitleLanguageLabel}
                    className="px-3 py-2 rounded-lg bg-[#161D26] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-[#E50914]"
                  />
                  <input
                    type="text"
                    value={form.subtitleUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, subtitleUrl: e.target.value }))
                    }
                    placeholder={t.admin.movieAdmin.subtitleUrlLabel}
                    className="px-3 py-2 rounded-lg bg-[#161D26] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer Validation / Save Action */}
          <div className="pt-4 border-t border-slate-700/60 space-y-3">
            {formError && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/50 text-xs sm:text-sm text-rose-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeEditor}
                className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs sm:text-sm font-medium text-slate-300 cursor-pointer"
              >
                {t.admin.confirm.cancel}
              </button>
              <button
                type="button"
                disabled={saving || isUploadingMedia}
                onClick={() => void handleSaveMovie()}
                className="px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#B20710] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-red-600/20 cursor-pointer"
              >
                {saving
                  ? '...'
                  : isUploadingMedia
                    ? `${t.admin.movieAdmin.uploadingLabel}... ${
                        videoProgress?.state === 'running'
                          ? `${videoProgress.percent}%`
                          : ''
                      }`
                    : t.admin.movieAdmin.saveMovie}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Uploaded Movies Library Filter + List */}
      <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-700/60 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.admin.movieAdmin.searchMovies}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#141B22] border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#E50914]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={countryFilter}
              onChange={(e) =>
                setCountryFilter(e.target.value as 'ALL' | MovieCountry)
              }
              className="px-3 py-2 rounded-lg bg-[#141B22] border border-slate-700 text-xs text-slate-200"
            >
              <option value="ALL">{t.catalog.allCountries}</option>
              {MOVIE_COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {t.countries[c]}
                </option>
              ))}
            </select>

            <select
              value={genreFilter}
              onChange={(e) =>
                setGenreFilter(e.target.value as 'ALL' | MovieGenre)
              }
              className="px-3 py-2 rounded-lg bg-[#141B22] border border-slate-700 text-xs text-slate-200"
            >
              <option value="ALL">{t.catalog.allGenres}</option>
              {MOVIE_GENRES.map((g) => (
                <option key={g} value={g}>
                  {t.genres[g]}
                </option>
              ))}
            </select>

            <select
              value={publishFilter}
              onChange={(e) =>
                setPublishFilter(e.target.value as 'all' | 'published' | 'draft')
              }
              className="px-3 py-2 rounded-lg bg-[#141B22] border border-slate-700 text-xs text-slate-200"
            >
              <option value="all">{t.admin.movieAdmin.allPublishedStates}</option>
              <option value="published">{t.admin.movieAdmin.publishedStatus}</option>
              <option value="draft">{t.admin.movieAdmin.draftStatus}</option>
            </select>
          </div>
        </div>

        {filteredMovies.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <Film className="w-10 h-10 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {t.admin.movieAdmin.noMoviesUploaded}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-700/50">
            {filteredMovies.map((movie) => {
              const title =
                language === 'so' && movie.titleSo ? movie.titleSo : movie.title;
              return (
                <div
                  key={movie.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/25"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {movie.coverImage ? (
                      <img
                        src={movie.coverImage}
                        alt={title}
                        className="w-12 h-16 object-cover rounded-lg border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-16 rounded-lg bg-[#141B22] border border-slate-700 flex items-center justify-center shrink-0">
                        <Film className="w-5 h-5 text-slate-500" />
                      </div>
                    )}

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-white truncate">
                          {title}
                        </p>
                        <span
                          className={`text-[11px] font-semibold ${
                            movie.published ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          ·{' '}
                          {movie.published
                            ? t.admin.movieAdmin.publishedStatus
                            : t.admin.movieAdmin.draftStatus}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            movie.videoUrl.startsWith('/api/media/file/')
                              ? 'text-rose-400'
                              : 'text-[#38A1FF]'
                          }`}
                        >
                          ·{' '}
                          {movie.videoUrl.startsWith('/api/media/file/')
                            ? t.admin.movieAdmin.badgeTemporary
                            : t.admin.movieAdmin.badgePermanent}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                        <span>{movie.releaseYear}</span>
                        <span>·</span>
                        <span>{t.countries[movie.country] || movie.country}</span>
                        <span>·</span>
                        <span>{t.genres[movie.genre] || movie.genre}</span>
                        <span>·</span>
                        <span>{movie.durationLabel}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <Star
                            className="w-3 h-3 text-amber-400"
                            fill="currentColor"
                          />
                          {movie.ratingAvg > 0 ? movie.ratingAvg.toFixed(1) : '—'}
                        </span>
                        <span>·</span>
                        <span>
                          {movie.totalViews.toLocaleString()} {t.player.views}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyMovieId === movie.id}
                      onClick={() => void handleTogglePublished(movie)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700 text-xs font-medium text-slate-200 hover:border-[#2196F3] cursor-pointer"
                    >
                      {movie.published ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>{t.admin.movieAdmin.unpublishAction}</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{t.admin.movieAdmin.publishAction}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditMovieForm(movie)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700 text-xs font-medium text-slate-200 hover:border-white/30 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.admin.movieAdmin.edit}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyMovieId === movie.id}
                      onClick={() => setDeleteTarget(movie)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.admin.movieAdmin.delete}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t.admin.confirm.deleteMovieTitle}
        body={t.admin.confirm.deleteMovieBody}
        confirmLabel={t.admin.confirm.confirm}
        cancelLabel={t.admin.confirm.cancel}
        destructive
        busy={Boolean(deleteTarget && busyMovieId === deleteTarget.id)}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
