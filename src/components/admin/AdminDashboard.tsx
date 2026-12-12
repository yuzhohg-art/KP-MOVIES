import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  BarChart3,
  CheckCircle2,
  Eye,
  Film,
  LayoutDashboard,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  fetchActivityLogsAdmin,
  fetchAllCommentsAdmin,
  fetchAllUsersAdmin,
  fetchDeletedAccountsSuperAdmin,
  fetchMovieCatalog,
} from '../../services/firestoreService';
import type {
  ActivityLog,
  CommentItem,
  DeletedAccountRecord,
  Movie,
  UserProfile,
} from '../../types';
import { ActivityAnalyticsTab } from './ActivityAnalyticsTab';
import { ActivityCharts } from './ActivityCharts';
import { ModerationTab } from './ModerationTab';
import { MoviesManagementTab } from './MoviesManagementTab';
import { UsersManagementTab } from './UsersManagementTab';

type AdminTab = 'overview' | 'users' | 'movies' | 'moderation' | 'analytics';

interface AdminDashboardProps {
  onBackHome: () => void;
  onCatalogUpdated: () => Promise<void>;
}

export function AdminDashboard({
  onBackHome,
  onCatalogUpdated,
}: AdminDashboardProps) {
  const { t } = useLanguage();
  const { authReady, isAuthorizedAdmin, isSuperAdmin, userProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [deletedAccounts, setDeletedAccounts] = useState<DeletedAccountRecord[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const loadAdminData = useCallback(async () => {
    if (!authReady || !isAuthorizedAdmin) return;
    setLoading(true);
    try {
      const [u, m, c, l, d] = await Promise.all([
        fetchAllUsersAdmin(),
        fetchMovieCatalog(true),
        fetchAllCommentsAdmin(),
        fetchActivityLogsAdmin(),
        isSuperAdmin ? fetchDeletedAccountsSuperAdmin() : Promise.resolve([]),
      ]);
      setUsers(u);
      setMovies(m);
      setComments(c);
      setLogs(l);
      setDeletedAccounts(d);
    } finally {
      setLoading(false);
    }
  }, [authReady, isAuthorizedAdmin, isSuperAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadAdminData(), onCatalogUpdated()]);
    } finally {
      setRefreshing(false);
    }
  };

  const kpis = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const blockedUsers = users.filter((u) => u.status === 'suspended').length;
    const newToday = users.filter(
      (u) => u.createdAt && u.createdAt.getTime() >= startOfToday
    ).length;
    const newMonth = users.filter(
      (u) => u.createdAt && u.createdAt.getTime() >= startOfMonth
    ).length;

    const totalMovies = movies.length;
    const publishedMovies = movies.filter((m) => m.published).length;
    const totalViews = movies.reduce((sum, m) => sum + m.totalViews, 0);

    return {
      totalUsers,
      activeUsers,
      blockedUsers,
      totalMovies,
      publishedMovies,
      totalViews,
      newToday,
      newMonth,
    };
  }, [movies, users]);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center text-slate-400">
        Loading workspace...
      </div>
    );
  }

  if (!isAuthorizedAdmin || !userProfile) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20">
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-100">
            {t.admin.accessDeniedTitle}
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {t.admin.accessDeniedBody}
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="px-5 py-2.5 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-white text-sm font-medium cursor-pointer"
          >
            {t.admin.backHome}
          </button>
        </div>
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { id: 'overview', label: t.admin.tabs.overview, icon: LayoutDashboard },
    { id: 'movies', label: t.admin.tabs.movies, icon: Film },
    { id: 'users', label: t.admin.tabs.users, icon: Users },
    { id: 'moderation', label: t.admin.tabs.moderation, icon: MessageSquare },
    { id: 'analytics', label: t.admin.tabs.analytics, icon: BarChart3 },
  ];

  const kpiCards = [
    {
      label: t.admin.kpis.totalUsers,
      value: kpis.totalUsers,
      icon: Users,
      accent: 'text-[#38A1FF]',
    },
    {
      label: t.admin.kpis.activeUsers,
      value: kpis.activeUsers,
      icon: UserCheck,
      accent: 'text-emerald-400',
    },
    {
      label: t.admin.kpis.blockedUsers,
      value: kpis.blockedUsers,
      icon: Ban,
      accent: 'text-rose-400',
    },
    {
      label: t.admin.kpis.totalMovies,
      value: kpis.totalMovies,
      icon: Film,
      accent: 'text-[#E50914]',
    },
    {
      label: t.admin.kpis.publishedMovies,
      value: kpis.publishedMovies,
      icon: CheckCircle2,
      accent: 'text-emerald-300',
    },
    {
      label: t.admin.kpis.totalViews,
      value: kpis.totalViews,
      icon: Eye,
      accent: 'text-[#38A1FF]',
    },
    {
      label: t.admin.kpis.newToday,
      value: kpis.newToday,
      icon: UserPlus,
      accent: 'text-emerald-300',
    },
    {
      label: t.admin.kpis.newMonth,
      value: kpis.newMonth,
      icon: Activity,
      accent: 'text-cyan-300',
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-6 sm:py-8 kp-page-enter">
      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
        <aside className="w-full lg:w-64 shrink-0 bg-[#161D26] border border-slate-700/60 rounded-xl p-4 space-y-4">
          <div className="pb-3 border-b border-slate-700/60">
            <p className="text-xs font-medium text-[#38A1FF]">
              {isSuperAdmin ? t.auth.roleSuperAdmin : t.auth.roleAdmin}
            </p>
            <p className="text-sm font-semibold text-slate-100 truncate mt-0.5">
              {userProfile.displayName}
            </p>
            <p className="text-xs font-mono text-slate-400 truncate">
              {userProfile.email}
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#E50914] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/40'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-700/60">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-100">
                {t.admin.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {t.admin.subtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                disabled={refreshing || loading}
                onClick={() => void handleManualRefresh()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161D26] border border-slate-700/70 hover:border-[#38A1FF]/60 disabled:opacity-50 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#38A1FF]' : ''}`}
                />
                <span>
                  {refreshing ? t.admin.refreshingBtn : t.admin.refreshBtn}
                </span>
              </button>

              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#161D26] border border-slate-700/70 hover:border-slate-500 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
              >
                {t.admin.backHome}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="kp-skeleton h-24 sm:h-28 rounded-xl border border-slate-700/60"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {kpiCards.map((card) => {
                      const Icon = card.icon;
                      return (
                        <div
                          key={card.label}
                          className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-2"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <p className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">
                              {card.label}
                            </p>
                            <p className="font-mono text-xl sm:text-2xl font-semibold text-slate-100 tabular-nums">
                              {card.value.toLocaleString()}
                            </p>
                          </div>
                          <div
                            className={`p-2 rounded-lg bg-[#141B22] border border-slate-700/60 shrink-0 ${card.accent}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <ActivityCharts users={users} logs={logs} movies={movies} />
                </div>
              )}

              {activeTab === 'movies' && (
                <MoviesManagementTab
                  movies={movies}
                  onRefresh={async () => {
                    await loadAdminData();
                    await onCatalogUpdated();
                  }}
                />
              )}

              {activeTab === 'users' && (
                <UsersManagementTab
                  users={users}
                  deletedAccounts={deletedAccounts}
                  logs={logs}
                  onUsersChanged={loadAdminData}
                />
              )}

              {activeTab === 'moderation' && (
                <ModerationTab
                  comments={comments}
                  movies={movies}
                  onRefresh={loadAdminData}
                />
              )}

              {activeTab === 'analytics' && (
                <ActivityAnalyticsTab
                  users={users}
                  logs={logs}
                  movies={movies}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
