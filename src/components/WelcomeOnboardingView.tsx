import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe,
  LogOut,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { completeUserOnboarding } from '../services/firestoreService';
import {
  MOVIE_COUNTRIES,
  MOVIE_GENRES,
  type Language,
  type MovieCountry,
  type MovieGenre,
} from '../types';
import { Avatar } from './Avatar';
import { CinematicIntroTheater } from './CinematicIntroTheater';

const ACCENT_OPTIONS = [
  '#E50914',
  '#2196F3',
  '#7C3AED',
  '#059669',
  '#D97706',
  '#DB2777',
];

export function WelcomeOnboardingView() {
  const { language, setLanguage, t } = useLanguage();
  const {
    firebaseUser,
    userProfile,
    signingIn,
    authError,
    signInWithGoogle,
    logout,
    clearAuthError,
  } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [selectedCountries, setSelectedCountries] = useState<MovieCountry[]>([
    'American',
    'Indian',
  ]);
  const [selectedGenres, setSelectedGenres] = useState<MovieGenre[]>([
    'Action',
    'Drama',
  ]);
  const [displayName, setDisplayName] = useState('');
  const [accentColor, setAccentColor] = useState('#E50914');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedLang(language);
  }, [language]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      if (userProfile.accentColor) {
        setAccentColor(userProfile.accentColor);
      }
      if (userProfile.favoriteCountries?.length) {
        setSelectedCountries(userProfile.favoriteCountries);
      }
      if (userProfile.favoriteGenres?.length) {
        setSelectedGenres(userProfile.favoriteGenres);
      }
    }
  }, [userProfile]);

  const isAuthenticatedPendingOnboarding = Boolean(firebaseUser && userProfile);

  const toggleCountry = (country: MovieCountry) => {
    setSelectedCountries((prev) =>
      prev.includes(country)
        ? prev.length > 1
          ? prev.filter((c) => c !== country)
          : prev
        : [...prev, country]
    );
  };

  const toggleGenre = (genre: MovieGenre) => {
    setSelectedGenres((prev) =>
      prev.includes(genre)
        ? prev.length > 1
          ? prev.filter((g) => g !== genre)
          : prev
        : [...prev, genre]
    );
  };

  const handleChooseLanguage = (lang: Language) => {
    setSelectedLang(lang);
    setLanguage(lang);
  };

  const handleCompleteOnboarding = async () => {
    if (!firebaseUser || !userProfile) return;
    setSaving(true);
    setSaveError(null);
    const trimmedName = displayName.trim() || userProfile.displayName;
    const nameChanged =
      Boolean(trimmedName) && trimmedName !== userProfile.displayName;

    try {
      await completeUserOnboarding(firebaseUser.uid, {
        displayName: trimmedName,
        preferredLanguage: selectedLang,
        favoriteCountries: selectedCountries,
        favoriteGenres: selectedGenres,
        accentColor,
        nameCustomized: nameChanged,
      });
      setLanguage(selectedLang);
    } catch (error) {
      console.error('Onboarding completion failed:', error);
      setSaveError(t.profile.saveError);
      setSaving(false);
    }
  };

  const firstName =
    (displayName || userProfile?.displayName || '').trim().split(/\s+/)[0] ||
    'Viewer';

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Subtle Ambient Theater Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 w-[780px] h-[340px] rounded-full blur-[130px] opacity-20"
        style={{ backgroundColor: accentColor }}
      />

      {/* Minimal Header */}
      <header className="relative z-10 max-w-5xl w-full mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#E50914] text-white font-display font-bold text-xs flex items-center justify-center shadow-md shadow-red-600/25">
            KP
          </span>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            {t.brand}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              handleChooseLanguage(selectedLang === 'en' ? 'so' : 'en')
            }
            className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 hover:border-white/25 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#38A1FF]" />
            <span>{selectedLang === 'en' ? 'EN' : 'SO'}</span>
          </button>

          {isAuthenticatedPendingOnboarding && (
            <button
              type="button"
              onClick={() => void logout()}
              aria-label={t.auth.signOut}
              title={t.auth.signOut}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 hover:border-rose-500/40 text-xs font-medium text-slate-300 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.auth.signOut}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Centered Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-4 sm:py-8">
        {!isAuthenticatedPendingOnboarding ? (
          /* STEP 0: UNIFIED GOOGLE ACCOUNT SIGN-IN GATE */
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center rounded-2xl bg-[#11161E]/85 border border-white/[0.08] p-4 sm:p-6 shadow-2xl"
          >
            <div className="lg:col-span-7">
              <CinematicIntroTheater activeStep={0} accentColor="#E50914" />
            </div>

            <div className="lg:col-span-5 flex flex-col justify-center space-y-5 px-1 sm:px-2 py-2">
              <div className="space-y-2.5">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug tracking-tight text-balance">
                  {t.onboarding.welcomeTitle}
                </h1>
                <p className="text-[13px] sm:text-sm text-slate-300/95 leading-relaxed">
                  {t.onboarding.welcomeSubtitle}
                </p>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 flex items-start gap-2.5 text-xs text-rose-200">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1">{authError}</div>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="text-rose-300 hover:text-white font-semibold cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void signInWithGoogle()}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.99] disabled:opacity-65 text-slate-950 text-[13px] sm:text-sm font-semibold flex items-center justify-center gap-2.5 shadow-lg shadow-black/25 transition-all cursor-pointer"
                >
                  <GoogleIcon />
                  <span>
                    {signingIn
                      ? t.auth.signingIn
                      : t.onboarding.continueWithGoogle}
                  </span>
                </button>

                <p className="text-center text-[11px] text-slate-400">
                  {t.onboarding.googleRequiredNote}
                </p>
              </div>
            </div>
          </motion.div>
        ) : (
          /* STEPS 1–3: UNIFIED ANIMATED WELCOME + CLEAN MEDIUM-SCALE QUESTIONS */
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl w-full rounded-2xl overflow-hidden bg-[#11161E]/95 border border-white/[0.08] shadow-2xl"
          >
            {/* Integrated Top Animated Cinema Theater */}
            <CinematicIntroTheater
              activeStep={step}
              accentColor={accentColor}
              compact
            />

            <div className="p-5 sm:p-6 space-y-5">
              {/* Header Bar: Greeting + Step + Skip */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    src={userProfile?.photoURL}
                    name={displayName || userProfile?.displayName || 'User'}
                    size="sm"
                    className="w-8 h-8"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-200 truncate">
                      {t.onboarding.greetingPrefix}, {firstName}
                    </p>
                    <p className="text-[11px] font-mono text-[#38A1FF] tabular-nums">
                      {t.onboarding.stepLabel} {step} / 3
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleCompleteOnboarding()}
                  className="text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  {t.onboarding.skip}
                </button>
              </div>

              {/* Clean Segmented Progress */}
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-1 rounded-full bg-white/10 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: step >= idx ? '100%' : '0%',
                        backgroundColor:
                          step >= idx ? accentColor : 'transparent',
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Questions */}
              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div className="space-y-1">
                      <h1 className="font-display text-base sm:text-lg font-bold text-white">
                        {t.onboarding.q1Title}
                      </h1>
                      <p className="text-xs text-slate-400">
                        {t.onboarding.q1Subtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(
                        [
                          { code: 'so', title: 'Af-Soomaali', sub: 'Somali Interface' },
                          { code: 'en', title: 'English', sub: 'International English' },
                        ] as const
                      ).map((opt) => {
                        const active = selectedLang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => handleChooseLanguage(opt.code)}
                            className={`min-h-[56px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                              active
                                ? 'bg-white/[0.08] border-[#E50914]'
                                : 'bg-[#0B0F14]/70 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div>
                              <p className="text-sm font-semibold text-white">
                                {opt.title}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {opt.sub}
                              </p>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                                active
                                  ? 'bg-[#E50914] border-[#E50914] text-white'
                                  : 'border-white/20 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-3.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h1 className="font-display text-base sm:text-lg font-bold text-white">
                          {t.onboarding.q2Title}
                        </h1>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {t.onboarding.selectHint}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        {t.onboarding.q2Subtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MOVIE_COUNTRIES.map((country) => {
                        const active = selectedCountries.includes(country);
                        return (
                          <button
                            key={country}
                            type="button"
                            onClick={() => toggleCountry(country)}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-[13px] font-medium flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#E50914]/15 border-[#E50914] text-white'
                                : 'bg-[#0B0F14]/70 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <span className="truncate">
                              {t.countries[country]}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[#E50914] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <div className="space-y-1">
                      <h1 className="font-display text-base sm:text-lg font-bold text-white">
                        {t.onboarding.q3Title}
                      </h1>
                      <p className="text-xs text-slate-400">
                        {t.onboarding.q3Subtitle}
                      </p>
                    </div>

                    {/* Genres Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {MOVIE_GENRES.map((genre) => {
                        const active = selectedGenres.includes(genre);
                        return (
                          <button
                            key={genre}
                            type="button"
                            onClick={() => toggleGenre(genre)}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-1.5 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#2196F3]/20 border-[#2196F3] text-white'
                                : 'bg-[#0B0F14]/70 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <span className="truncate">{t.genres[genre]}</span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[#38A1FF] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Display Name + Accent Swatches */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div className="space-y-1">
                        <label
                          htmlFor="onboarding-display-name"
                          className="block text-[11px] font-medium text-slate-300"
                        >
                          {t.onboarding.yourNameLabel}
                        </label>
                        <input
                          id="onboarding-display-name"
                          type="text"
                          value={displayName}
                          maxLength={120}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder={t.profile.displayNamePlaceholder}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0B0F14] border border-white/15 focus:border-[#E50914] text-xs sm:text-[13px] text-white placeholder-slate-500 focus:outline-none transition-colors"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-slate-300">
                          {t.onboarding.themeAccentLabel}
                        </span>
                        <div className="flex items-center gap-2 min-h-[40px]">
                          {ACCENT_OPTIONS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Select accent ${hex}`}
                              onClick={() => setAccentColor(hex)}
                              className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                                accentColor === hex
                                  ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#11161E]'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {saveError && (
                <p className="text-xs text-rose-400 font-medium">{saveError}</p>
              )}

              {/* Footer Step Controls */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
                {step > 1 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t.onboarding.back}</span>
                  </button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#B20710] text-white text-xs sm:text-[13px] font-semibold shadow-lg shadow-red-600/20 transition-all cursor-pointer"
                  >
                    <span>{t.onboarding.next}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleCompleteOnboarding()}
                    className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#E50914] hover:bg-[#B20710] disabled:opacity-60 text-white text-xs sm:text-[13px] font-semibold shadow-lg shadow-red-600/25 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" fill="currentColor" />
                    <span>
                      {saving ? t.onboarding.finishing : t.onboarding.finish}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.23 1.15-3.25 0-6.01-2.19-7-5.14H1.01v3.14C3.04 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5 14c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.14H1.01C.37 7.42 0 8.87 0 10.36c0 1.49.37 2.94 1.01 4.22L5 14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.29 0 12 0 7.21 0 3.04 2.82 1.01 6.14L5 9.28c.99-2.95 3.75-4.53 7-4.53Z"
      />
    </svg>
  );
}
