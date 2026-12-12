import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BarChart2,
  Clock,
  Film,
  Heart,
  Home,
  LogOut,
  Pencil,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Avatar } from './Avatar';
import {
  getProfileBannerGradientClass,
  ProfileSettingsModal,
} from './ProfileSettingsModal';

export type AppView =
  | 'discover'
  | 'movies'
  | 'top_rated'
  | 'favorites'
  | 'continue_watching'
  | 'watch'
  | 'admin';

interface NavbarProps {
  currentView: AppView;
  searchOpen: boolean;
  searchTerm: string;
  sortMode: 'newest' | 'rating';
  onSearchOpenChange: (open: boolean) => void;
  onSearchTermChange: (val: string) => void;
  onToggleSort: () => void;
  onNavigate: (view: AppView) => void;
}

interface NavDestination {
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: ReactNode;
  isActive: boolean;
  accent?: 'red' | 'blue';
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const TAB_SPRING = { type: 'spring' as const, stiffness: 460, damping: 36 };

export function Navbar({
  currentView,
  searchOpen,
  searchTerm,
  sortMode,
  onSearchOpenChange,
  onSearchTermChange,
  onToggleSort,
  onNavigate,
}: NavbarProps) {
  const { language, t } = useLanguage();
  const {
    userProfile,
    firebaseUser,
    signingIn,
    isAuthorizedAdmin,
    isSuperAdmin,
    signInWithGoogle,
    logout,
    syncLanguagePreference,
  } = useAuth();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Close drawer with Escape and lock background scroll while open
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen]);

  const handleNav = (view: AppView) => {
    setDrawerOpen(false);
    if (view !== 'movies' && view !== 'top_rated') {
      onSearchOpenChange(false);
    }
    onNavigate(view);
  };

  const primaryDestinations = useMemo<NavDestination[]>(() => {
    const items: NavDestination[] = [
      {
        id: 'discover',
        label: t.nav.home,
        mobileLabel: t.nav.home,
        icon: <Home className="w-5 h-5" />,
        isActive: currentView === 'discover',
      },
      {
        id: 'movies',
        label: t.nav.movies,
        mobileLabel: t.nav.movies,
        icon: <Film className="w-5 h-5" />,
        isActive: currentView === 'movies' || currentView === 'top_rated',
      },
      {
        id: 'favorites',
        label: t.nav.favorites,
        mobileLabel: t.nav.favorites,
        icon: <Heart className="w-5 h-5" />,
        isActive: currentView === 'favorites',
      },
      {
        id: 'continue_watching',
        label: t.nav.continueShort,
        mobileLabel: t.nav.continueShort,
        icon: <Clock className="w-5 h-5" />,
        isActive: currentView === 'continue_watching',
      },
    ];

    if (isAuthorizedAdmin) {
      items.push({
        id: 'admin',
        label: t.nav.adminShort,
        mobileLabel: t.nav.adminShort,
        icon: <ShieldCheck className="w-5 h-5" />,
        isActive: currentView === 'admin',
        accent: 'blue',
      });
    }

    return items;
  }, [currentView, isAuthorizedAdmin, t]);

  const roleLabel = isSuperAdmin
    ? t.auth.roleSuperAdmin
    : userProfile?.role === 'admin'
      ? t.auth.roleAdmin
      : t.auth.roleUser;

  if (currentView === 'watch') {
    return null;
  }

  const isBrowseView = currentView !== 'admin';

  return (
    <>
      {/* Top App Bar — 3-Zone Contract on Desktop, Compact 52px on Mobile */}
      <header className="sticky top-0 z-40 bg-[#0B0F14]/92 backdrop-blur-md border-b border-white/[0.07]">
        <AnimatePresence mode="wait" initial={false}>
          {searchOpen && isBrowseView ? (
            <motion.div
              key="header-search"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15, ease: EASE_OUT_EXPO }}
              className="max-w-[1440px] mx-auto px-2.5 sm:px-6 h-[52px] sm:h-16 flex items-center gap-1.5 sm:gap-2.5"
            >
              <button
                type="button"
                onClick={() => {
                  onSearchOpenChange(false);
                  onSearchTermChange('');
                }}
                aria-label={t.player.backToMovies}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      onSearchOpenChange(false);
                      onSearchTermChange('');
                    }
                  }}
                  placeholder={t.catalog.enterMovieName}
                  className="w-full h-10 bg-white/[0.06] border border-white/10 focus:border-[#E50914] rounded-xl pl-10 pr-3 text-sm sm:text-[15px] text-slate-100 placeholder-slate-400 focus:outline-none transition-colors"
                />
              </div>

              {searchTerm && (
                <button
                  type="button"
                  onClick={() => onSearchTermChange('')}
                  aria-label={t.catalog.clearFilters}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onToggleSort}
                aria-label="Sort movies"
                title={
                  sortMode === 'rating'
                    ? t.catalog.sortTopRated
                    : t.catalog.sortNewest
                }
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl active:scale-95 transition-all cursor-pointer shrink-0 ${
                  sortMode === 'rating'
                    ? 'text-[#E50914] bg-[#E50914]/15 border border-[#E50914]/30'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <ArrowUpDown className="w-5 h-5" />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="header-standard"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15, ease: EASE_OUT_EXPO }}
              className="max-w-[1440px] mx-auto px-3 sm:px-6 h-[52px] sm:h-16 flex items-center justify-between gap-3 sm:gap-8"
            >
              {/* Zone 1: Brand Wordmark */}
              <button
                type="button"
                onClick={() => handleNav('discover')}
                className="min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
              >
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#E50914] text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center shadow-lg shadow-red-600/20 group-hover:scale-105 transition-transform">
                  KP
                </span>
                <span className="font-display text-base sm:text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                  {t.brand}
                </span>
              </button>

              {/* Zone 2: Desktop Single-Line Navigation with Smooth Active Pill */}
              <nav
                aria-label="Primary navigation"
                className="hidden lg:flex items-center gap-1 bg-white/[0.04] border border-white/[0.07] rounded-xl p-1"
              >
                {primaryDestinations.map((item) => {
                  const isBlue = item.accent === 'blue';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      aria-current={item.isActive ? 'page' : undefined}
                      className={`relative px-3.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        item.isActive
                          ? isBlue
                            ? 'text-[#60B6FF] font-semibold'
                            : 'text-white font-semibold'
                          : isBlue
                            ? 'text-sky-300/85 hover:text-sky-200'
                            : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {item.isActive && (
                        <motion.span
                          layoutId="kp-desktop-nav-pill"
                          transition={TAB_SPRING}
                          className={`absolute inset-0 rounded-lg ${
                            isBlue
                              ? 'bg-[#2196F3]/20 border border-[#38A1FF]/35'
                              : 'bg-[#E50914] shadow-sm shadow-red-600/30'
                          }`}
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        {isBlue && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* Zone 3: Streamlined Right Controls */}
              <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
                {isBrowseView && (
                  <button
                    type="button"
                    onClick={() => onSearchOpenChange(true)}
                    aria-label={t.catalog.enterMovieName}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-200 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
                  >
                    <Search className="w-5 h-5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void syncLanguagePreference(language === 'en' ? 'so' : 'en')
                  }
                  aria-label={t.nav.languageLabel}
                  className="min-h-[44px] sm:min-h-[38px] min-w-[44px] px-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-semibold text-slate-200 hover:border-white/30 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center"
                >
                  {language === 'en' ? 'EN' : 'SO'}
                </button>

                {firebaseUser && userProfile ? (
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    aria-label="Account menu"
                    className="min-h-[44px] sm:min-h-[40px] min-w-[44px] flex items-center justify-center gap-2 px-1.5 sm:pr-3 rounded-xl bg-white/[0.06] border border-white/10 hover:border-white/25 active:scale-95 transition-all cursor-pointer"
                  >
                    <Avatar
                      src={userProfile.photoURL}
                      name={userProfile.displayName}
                      size="sm"
                    />
                    <span className="hidden sm:inline text-xs font-medium text-slate-100 max-w-[110px] truncate">
                      {userProfile.displayName}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 rounded-xl bg-[#E50914] hover:bg-[#B20710] disabled:opacity-60 text-white text-xs font-semibold active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 sm:hidden" />
                    <span>{signingIn ? t.auth.signingIn : t.auth.signInGoogle}</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile & Tablet Fixed Bottom Tab Bar — Thumb-Zone Ergonomic Anchor */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B0F14]/94 backdrop-blur-lg border-t border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
      >
        <div
          className={`grid ${
            isAuthorizedAdmin ? 'grid-cols-5' : 'grid-cols-4'
          } max-w-xl mx-auto`}
        >
          {primaryDestinations.map((item) => {
            const isBlue = item.accent === 'blue';
            const activeTextColor = isBlue ? 'text-[#38A1FF]' : 'text-white';
            const activeIconColor = isBlue
              ? 'text-[#38A1FF]'
              : 'text-[#E50914]';
            const indicatorBg = isBlue ? 'bg-[#38A1FF]' : 'bg-[#E50914]';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={item.isActive ? 'page' : undefined}
                className={`relative min-h-[54px] flex flex-col items-center justify-center gap-1 px-1 py-1.5 active:scale-95 transition-all cursor-pointer select-none ${
                  item.isActive
                    ? activeTextColor
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.isActive && (
                  <motion.span
                    layoutId="kp-mobile-tab-indicator"
                    transition={TAB_SPRING}
                    className={`absolute top-0 inset-x-3.5 h-[2.5px] rounded-full ${indicatorBg}`}
                  />
                )}
                <span
                  className={`transition-transform duration-150 ${
                    item.isActive
                      ? `${activeIconColor} scale-105`
                      : 'text-slate-400'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="text-[11px] font-medium leading-none truncate max-w-full whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Animated Account & Quick Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="relative z-10 w-[300px] sm:w-[330px] max-w-[88vw] h-full bg-[#11161D] border-l border-white/10 flex flex-col justify-between shadow-2xl overflow-y-auto"
              aria-label="Account and navigation menu"
            >
              <div>
                {firebaseUser && userProfile ? (
                  <div className="relative">
                    <div
                      className={`relative h-24 w-full overflow-hidden ${getProfileBannerGradientClass(
                        userProfile.accentColor
                      )}`}
                    >
                      {userProfile.bannerURL && (
                        <img
                          src={userProfile.bannerURL}
                          alt={userProfile.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />

                      <button
                        type="button"
                        onClick={() => setDrawerOpen(false)}
                        aria-label="Close menu"
                        className="absolute top-2 right-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/55 text-slate-200 hover:text-white hover:bg-black/80 cursor-pointer backdrop-blur-sm"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="px-5 pb-4">
                      <div className="relative -mt-9 mb-2.5 flex items-end justify-between gap-2">
                        <Avatar
                          src={userProfile.photoURL}
                          name={userProfile.displayName}
                          size="lg"
                          className="ring-4 ring-[#11161D] border-none shadow-xl"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerOpen(false);
                            setProfileModalOpen(true);
                          }}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/15 border border-white/15 text-xs font-semibold text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#38A1FF]" />
                          <span>{t.profile.editProfile}</span>
                        </button>
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-white truncate">
                          {userProfile.displayName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {userProfile.email}
                        </p>
                        <p className="text-xs font-medium text-[#38A1FF] pt-0.5">
                          {roleLabel}
                        </p>
                        {userProfile.bio && (
                          <p className="text-xs text-slate-300 pt-1.5 line-clamp-2">
                            {userProfile.bio}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 pb-4 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => void signInWithGoogle()}
                      className="space-y-3 text-left group cursor-pointer"
                    >
                      <div className="w-16 h-16 rounded-full bg-white/[0.06] border border-white/15 flex items-center justify-center text-slate-300 group-hover:border-[#E50914] transition-colors">
                        <User className="w-8 h-8" />
                      </div>
                      <p className="text-sm font-medium text-slate-200 group-hover:text-white transition-colors">
                        {signingIn ? t.auth.signingIn : t.nav.tapToSignIn}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Close menu"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                )}

                <div className="border-t border-white/10 py-2.5 px-2.5 space-y-0.5">
                  <DrawerItem
                    icon={<Home className="w-5 h-5" />}
                    label={t.nav.home}
                    active={currentView === 'discover'}
                    onClick={() => handleNav('discover')}
                  />
                  <DrawerItem
                    icon={<Film className="w-5 h-5" />}
                    label={t.nav.movies}
                    active={currentView === 'movies'}
                    onClick={() => handleNav('movies')}
                  />
                  <DrawerItem
                    icon={<BarChart2 className="w-5 h-5" />}
                    label={t.nav.topRated}
                    active={currentView === 'top_rated'}
                    onClick={() => handleNav('top_rated')}
                  />
                  <DrawerItem
                    icon={<Heart className="w-5 h-5" />}
                    label={t.nav.favorites}
                    active={currentView === 'favorites'}
                    onClick={() => handleNav('favorites')}
                  />
                  <DrawerItem
                    icon={<Clock className="w-5 h-5" />}
                    label={t.nav.continueWatching}
                    active={currentView === 'continue_watching'}
                    onClick={() => handleNav('continue_watching')}
                  />
                </div>

                {isAuthorizedAdmin && (
                  <div className="border-t border-white/10 py-2.5 px-2.5">
                    <DrawerItem
                      icon={<ShieldCheck className="w-5 h-5" />}
                      label={t.nav.admin}
                      active={currentView === 'admin'}
                      onClick={() => handleNav('admin')}
                    />
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-400">
                    {t.nav.languageLabel}
                  </span>
                  <div className="flex items-center gap-1 bg-[#0B0F14] p-1 rounded-lg border border-white/10">
                    <button
                      type="button"
                      onClick={() => void syncLanguagePreference('en')}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                        language === 'en'
                          ? 'bg-[#E50914] text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => void syncLanguagePreference('so')}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                        language === 'so'
                          ? 'bg-[#E50914] text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Soomaali
                    </button>
                  </div>
                </div>

                {firebaseUser && userProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      void logout();
                    }}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.auth.signOut}</span>
                  </button>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <ProfileSettingsModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </>
  );
}

function DrawerItem({
  icon,
  label,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full min-h-[44px] flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-left text-sm font-medium transition-colors cursor-pointer ${
        active
          ? 'bg-[#E50914]/15 text-white'
          : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
      }`}
    >
      <span className={active ? 'text-[#E50914]' : 'text-slate-400'}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}
