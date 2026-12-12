import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Globe,
  ImagePlus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { updateUserOwnProfile } from '../services/firestoreService';
import {
  deleteStorageFile,
  mapStorageErrorMessage,
  startProfileMediaUpload,
  type UploadProgressInfo,
} from '../services/storageService';
import {
  MOVIE_COUNTRIES,
  MOVIE_GENRES,
  type Language,
  type MovieCountry,
  type MovieGenre,
} from '../types';
import { Avatar } from './Avatar';

interface ProfileSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const PROFILE_ACCENT_PRESETS: Array<{
  hex: string;
  bannerGradientClass: string;
  swatchClass: string;
  label: string;
}> = [
  {
    hex: '#E50914',
    bannerGradientClass: 'bg-gradient-to-br from-[#E50914] via-[#991B1B] to-[#11161E]',
    swatchClass: 'bg-[#E50914]',
    label: 'Cinema Red',
  },
  {
    hex: '#5865F2',
    bannerGradientClass: 'bg-gradient-to-br from-[#5865F2] via-[#3730A3] to-[#11161E]',
    swatchClass: 'bg-[#5865F2]',
    label: 'Discord Blurple',
  },
  {
    hex: '#0EA5E9',
    bannerGradientClass: 'bg-gradient-to-br from-[#0EA5E9] via-[#0369A1] to-[#11161E]',
    swatchClass: 'bg-[#0EA5E9]',
    label: 'Electric Cyan',
  },
  {
    hex: '#10B981',
    bannerGradientClass: 'bg-gradient-to-br from-[#10B981] via-[#047857] to-[#11161E]',
    swatchClass: 'bg-[#10B981]',
    label: 'Emerald',
  },
  {
    hex: '#F59E0B',
    bannerGradientClass: 'bg-gradient-to-br from-[#F59E0B] via-[#B45309] to-[#11161E]',
    swatchClass: 'bg-[#F59E0B]',
    label: 'Amber Gold',
  },
  {
    hex: '#EC4899',
    bannerGradientClass: 'bg-gradient-to-br from-[#EC4899] via-[#9D174D] to-[#11161E]',
    swatchClass: 'bg-[#EC4899]',
    label: 'Neon Rose',
  },
];

export function getProfileBannerGradientClass(accentHex?: string): string {
  const match = PROFILE_ACCENT_PRESETS.find(
    (p) => p.hex.toLowerCase() === (accentHex || '').toLowerCase()
  );
  return (
    match?.bannerGradientClass ||
    PROFILE_ACCENT_PRESETS[0].bannerGradientClass
  );
}

export function ProfileSettingsModal({ open, onClose }: ProfileSettingsModalProps) {
  const { language, setLanguage, t } = useLanguage();
  const { firebaseUser, userProfile, isSuperAdmin } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [photoStoragePath, setPhotoStoragePath] = useState('');
  const [bannerURL, setBannerURL] = useState('');
  const [bannerStoragePath, setBannerStoragePath] = useState('');
  const [accentColor, setAccentColor] = useState('#E50914');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(language);
  const [favoriteCountries, setFavoriteCountries] = useState<MovieCountry[]>([]);
  const [favoriteGenres, setFavoriteGenres] = useState<MovieGenre[]>([]);

  const [avatarProgress, setAvatarProgress] = useState<UploadProgressInfo | null>(null);
  const [bannerProgress, setBannerProgress] = useState<UploadProgressInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Track newly uploaded assets so canceling cleans up unapplied uploads
  const [pendingNewPaths, setPendingNewPaths] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !userProfile) return;
    setDisplayName(userProfile.displayName || '');
    setBio(userProfile.bio || '');
    setPhotoURL(userProfile.photoURL || '');
    setPhotoStoragePath(userProfile.photoStoragePath || '');
    setBannerURL(userProfile.bannerURL || '');
    setBannerStoragePath(userProfile.bannerStoragePath || '');
    setAccentColor(userProfile.accentColor || '#E50914');
    setPreferredLanguage(userProfile.preferredLanguage || language);
    setFavoriteCountries(userProfile.favoriteCountries || []);
    setFavoriteGenres(userProfile.favoriteGenres || []);
    setAvatarProgress(null);
    setBannerProgress(null);
    setErrorMsg(null);
    setSavedNotice(false);
    setPendingNewPaths([]);
  }, [language, open, userProfile]);

  const handleCancel = useCallback(() => {
    for (const p of pendingNewPaths) {
      if (p) void deleteStorageFile(p);
    }
    onClose();
  }, [onClose, pendingNewPaths]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleCancel, open]);

  if (!open || !userProfile || !firebaseUser) {
    return null;
  }

  const roleLabel = isSuperAdmin
    ? t.auth.roleSuperAdmin
    : userProfile.role === 'admin'
      ? t.auth.roleAdmin
      : t.auth.roleUser;

  const isUploading =
    avatarProgress?.state === 'running' || bannerProgress?.state === 'running';

  const handleUploadMedia = async (kind: 'avatar' | 'banner', file: File | undefined) => {
    if (!file || !firebaseUser) return;
    setErrorMsg(null);
    setSavedNotice(false);

    const controller = startProfileMediaUpload({
      file,
      kind,
      uid: firebaseUser.uid,
      onProgress: (info) => {
        if (kind === 'avatar') setAvatarProgress(info);
        else setBannerProgress(info);
      },
    });

    try {
      const res = await controller.promise;
      setPendingNewPaths((prev) => [...prev, res.storagePath]);
      if (kind === 'avatar') {
        setPhotoURL(res.downloadUrl);
        setPhotoStoragePath(res.storagePath);
      } else {
        setBannerURL(res.downloadUrl);
        setBannerStoragePath(res.storagePath);
      }
    } catch (err) {
      setErrorMsg(mapStorageErrorMessage(err, language));
    }
  };

  const toggleCountryPref = (country: MovieCountry) => {
    setFavoriteCountries((prev) =>
      prev.includes(country)
        ? prev.filter((c) => c !== country)
        : [...prev, country]
    );
  };

  const toggleGenrePref = (genre: MovieGenre) => {
    setFavoriteGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      setErrorMsg(t.profile.nameRequiredError);
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);

    const oldPhotoPath = userProfile.photoStoragePath || '';
    const oldBannerPath = userProfile.bannerStoragePath || '';

    try {
      await updateUserOwnProfile(firebaseUser.uid, {
        displayName: displayName.trim(),
        photoURL: photoURL.trim(),
        photoStoragePath: photoStoragePath.trim(),
        bannerURL: bannerURL.trim(),
        bannerStoragePath: bannerStoragePath.trim(),
        bio: bio.trim(),
        accentColor,
        preferredLanguage,
        favoriteCountries,
        favoriteGenres,
      });

      if (preferredLanguage !== language) {
        setLanguage(preferredLanguage);
      }

      // Clean up replaced previous custom storage files & any intermediate unsaved uploads
      const keepPaths = new Set(
        [photoStoragePath.trim(), bannerStoragePath.trim()].filter(Boolean)
      );
      if (oldPhotoPath && !keepPaths.has(oldPhotoPath)) {
        void deleteStorageFile(oldPhotoPath);
      }
      if (oldBannerPath && !keepPaths.has(oldBannerPath)) {
        void deleteStorageFile(oldBannerPath);
      }
      for (const p of pendingNewPaths) {
        if (p && !keepPaths.has(p)) {
          void deleteStorageFile(p);
        }
      }

      setPendingNewPaths([]);
      setSavedNotice(true);
      window.setTimeout(() => {
        onClose();
      }, 650);
    } catch {
      setErrorMsg(t.profile.saveError);
    } finally {
      setSaving(false);
    }
  };

  const bannerGradientClass = getProfileBannerGradientClass(accentColor);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.profile.modalTitle}
    >
      <div className="w-full max-w-2xl bg-[#11161E] border border-white/10 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-white truncate">
              {t.profile.modalTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {t.profile.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label={t.admin.users.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Discord-Style Live Profile Card Preview */}
          <div className="rounded-2xl bg-[#0B0F14] border border-white/10 overflow-hidden shadow-xl">
            <div className={`relative h-28 sm:h-36 w-full overflow-hidden ${bannerGradientClass}`}>
              {bannerURL && (
                <img
                  src={bannerURL}
                  alt={t.profile.bannerLabel}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />

              {/* Floating Banner Quick Actions */}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 border border-white/20 text-xs font-medium text-white cursor-pointer backdrop-blur-sm">
                  <ImagePlus className="w-3.5 h-3.5 text-[#38A1FF]" />
                  <span>{t.profile.uploadBanner}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      void handleUploadMedia('banner', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>

                {bannerURL && (
                  <button
                    type="button"
                    onClick={() => {
                      setBannerURL('');
                      setBannerStoragePath('');
                    }}
                    title={t.profile.removeBanner}
                    className="p-1.5 rounded-lg bg-black/70 hover:bg-rose-600/80 border border-white/20 text-white cursor-pointer backdrop-blur-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/65 border border-white/15 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
                {t.profile.livePreview}
              </span>
            </div>

            <div className="px-5 pb-5">
              {/* Overlapping Discord Avatar */}
              <div className="relative -mt-10 sm:-mt-12 mb-3 flex items-end justify-between gap-3">
                <div className="relative group">
                  <Avatar
                    src={photoURL}
                    name={displayName || userProfile.displayName}
                    size="xl"
                    className="ring-4 ring-[#0B0F14] border-none shadow-2xl"
                  />
                  <label
                    title={t.profile.changeAvatar}
                    className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center justify-center text-white cursor-pointer transition-opacity"
                  >
                    <Camera className="w-6 h-6" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        void handleUploadMedia('avatar', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                  <label
                    aria-label={t.profile.changeAvatar}
                    className="sm:hidden absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#E50914] border-2 border-[#0B0F14] flex items-center justify-center text-white cursor-pointer shadow-lg"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        void handleUploadMedia('avatar', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <span className="text-[11px] font-semibold text-[#38A1FF] bg-[#38A1FF]/10 border border-[#38A1FF]/30 px-2.5 py-1 rounded-md">
                  {roleLabel}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-white truncate">
                  {displayName.trim() || userProfile.displayName}
                </h3>
                <p className="text-xs font-mono text-slate-400 truncate">
                  {userProfile.email}
                </p>
                {bio.trim() && (
                  <p className="text-xs sm:text-sm text-slate-300 pt-2 border-t border-white/[0.06] mt-2 whitespace-pre-line">
                    {bio.trim()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Active Upload Progress */}
          {isUploading && (
            <div className="p-3 rounded-xl bg-[#0B0F14] border border-white/10 space-y-2">
              <div className="flex justify-between text-xs text-slate-300">
                <span>{t.profile.uploadingMedia}</span>
                <span className="font-mono">
                  {avatarProgress?.state === 'running'
                    ? `${avatarProgress.percent}%`
                    : `${bannerProgress?.percent || 0}%`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#38A1FF] transition-all"
                  style={{
                    width: `${
                      avatarProgress?.state === 'running'
                        ? avatarProgress.percent
                        : bannerProgress?.percent || 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs sm:text-sm text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs sm:text-sm text-emerald-200 flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t.profile.saveSuccess}</span>
            </div>
          )}

          {/* Profile Customization Form */}
          <div className="space-y-4">
            {/* Display Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t.profile.displayName} *
              </label>
              <input
                type="text"
                maxLength={120}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder={t.profile.displayNamePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#E50914]"
              />
            </div>

            {/* Bio */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  {t.profile.bioLabel}
                </label>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {bio.length}/240
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t.profile.bioPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F14] border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#E50914] resize-none"
              />
            </div>

            {/* Avatar & Banner Upload Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#0B0F14] border border-white/10 space-y-2.5">
                <p className="text-xs font-semibold text-slate-200">
                  {t.profile.avatarLabel}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1F2833] hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white cursor-pointer">
                    <Camera className="w-3.5 h-3.5 text-[#E50914]" />
                    <span>{t.profile.changeAvatar}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        void handleUploadMedia('avatar', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  {firebaseUser.photoURL && photoURL !== firebaseUser.photoURL && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoURL(firebaseUser.photoURL || '');
                        setPhotoStoragePath('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/10 text-xs text-slate-300 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.profile.resetGoogleAvatar}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0B0F14] border border-white/10 space-y-2.5">
                <p className="text-xs font-semibold text-slate-200">
                  {t.profile.bannerLabel}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1F2833] hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#38A1FF]" />
                    <span>{t.profile.uploadBanner}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        void handleUploadMedia('banner', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>

                  {bannerURL && (
                    <button
                      type="button"
                      onClick={() => {
                        setBannerURL('');
                        setBannerStoragePath('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-xs text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>{t.profile.removeBanner}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Banner Accent Color Picker */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">
                {t.profile.accentColorLabel}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {PROFILE_ACCENT_PRESETS.map((preset) => {
                  const selected =
                    accentColor.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      onClick={() => setAccentColor(preset.hex)}
                      className={`w-9 h-9 rounded-full ${preset.swatchClass} flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${
                        selected
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#11161E]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {selected && <Check className="w-4 h-4 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preferred Language & Movie Taste Preferences */}
            <div className="pt-4 border-t border-white/[0.08] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-200">
                  {t.profile.tastesTitle}
                </p>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0F14] border border-white/10 self-start">
                  <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1" />
                  {(['so', 'en'] as const).map((langOpt) => (
                    <button
                      key={langOpt}
                      type="button"
                      onClick={() => setPreferredLanguage(langOpt)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        preferredLanguage === langOpt
                          ? 'bg-[#E50914] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {langOpt === 'so' ? 'Soomaali' : 'English'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400">
                  {t.profile.favoriteCountriesLabel}
                </p>
                <div className="flex flex-wrap gap-2">
                  {MOVIE_COUNTRIES.map((country) => {
                    const active = favoriteCountries.includes(country);
                    return (
                      <button
                        key={country}
                        type="button"
                        onClick={() => toggleCountryPref(country)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                            : 'bg-[#0B0F14] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {t.countries[country]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400">
                  {t.profile.favoriteGenresLabel}
                </p>
                <div className="flex flex-wrap gap-2">
                  {MOVIE_GENRES.map((genre) => {
                    const active = favoriteGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        onClick={() => toggleGenrePref(genre)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2196F3]/20 border-[#2196F3] text-white'
                            : 'bg-[#0B0F14] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {t.genres[genre]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-white/[0.08] flex items-center justify-end gap-3 bg-[#0B0F14]/60">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs sm:text-sm font-medium text-slate-300 cursor-pointer"
          >
            {t.admin.confirm.cancel}
          </button>
          <button
            type="button"
            disabled={saving || isUploading}
            onClick={() => void handleSave()}
            className="px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#B20710] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-red-600/20 cursor-pointer"
          >
            {saving ? t.profile.savingProfile : t.profile.saveProfile}
          </button>
        </div>
      </div>
    </div>
  );
}
