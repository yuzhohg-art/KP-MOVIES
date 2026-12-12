import { useMemo } from 'react';
import { Activity, Clock, Film, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { ActivityEventType, ActivityLog, Movie, UserProfile } from '../../types';
import { Avatar } from '../Avatar';

interface ActivityAnalyticsTabProps {
  users: UserProfile[];
  logs: ActivityLog[];
  movies: Movie[];
}

export function ActivityAnalyticsTab({
  users,
  logs,
  movies,
}: ActivityAnalyticsTabProps) {
  const { language, t } = useLanguage();

  const userMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) map.set(u.uid, u);
    return map;
  }, [users]);

  const recentlyActiveUsers = useMemo(() => {
    return [...users]
      .filter((u) => u.lastActiveAt !== null)
      .sort(
        (a, b) =>
          (b.lastActiveAt?.getTime() || 0) - (a.lastActiveAt?.getTime() || 0)
      )
      .slice(0, 8);
  }, [users]);

  const mostWatchedMovies = useMemo(() => {
    return [...movies].sort((a, b) => b.totalViews - a.totalViews).slice(0, 8);
  }, [movies]);

  const periodStats = useMemo(() => {
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
    let todayEvents = 0;
    let monthEvents = 0;
    let todayLogins = 0;
    let monthLogins = 0;

    for (const log of logs) {
      const ts = log.createdAt?.getTime() || 0;
      if (ts >= dayAgo) {
        todayEvents += 1;
        if (log.eventType === 'login') todayLogins += 1;
      }
      if (ts >= monthAgo) {
        monthEvents += 1;
        if (log.eventType === 'login') monthLogins += 1;
      }
    }
    return { todayEvents, monthEvents, todayLogins, monthLogins };
  }, [logs]);

  const eventLabel = (type: ActivityEventType) => {
    switch (type) {
      case 'register':
        return t.admin.analytics.eventRegister;
      case 'login':
        return t.admin.analytics.eventLogin;
      case 'watch':
        return t.admin.analytics.eventWatch;
      case 'rate':
        return t.admin.analytics.eventRate;
      case 'comment':
        return t.admin.analytics.eventComment;
      case 'role_change':
        return t.admin.analytics.eventRoleChange;
      case 'status_change':
        return t.admin.analytics.eventStatusChange;
      case 'account_deleted':
        return t.admin.analytics.eventAccountDeleted;
      case 'account_restored':
        return t.admin.analytics.eventAccountRestored;
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl bg-[#1F2833] border border-slate-700/60 flex items-start gap-3 text-xs text-slate-300">
        <ShieldCheck className="w-4 h-4 text-[#38A1FF] shrink-0 mt-0.5" />
        <p>{t.admin.analytics.privacyNotice}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-400">
            {t.admin.analytics.dailySummary}
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-100 mt-2 tabular-nums">
            {periodStats.todayEvents.toLocaleString()}
          </p>
        </div>
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-400">
            {t.admin.analytics.monthlySummary}
          </p>
          <p className="font-mono text-2xl font-semibold text-slate-100 mt-2 tabular-nums">
            {periodStats.monthEvents.toLocaleString()}
          </p>
        </div>
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-400">
            {t.admin.charts.logins} ({t.admin.analytics.dailySummary})
          </p>
          <p className="font-mono text-2xl font-semibold text-[#38A1FF] mt-2 tabular-nums">
            {periodStats.todayLogins.toLocaleString()}
          </p>
        </div>
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-4 sm:p-5">
          <p className="text-xs text-slate-400">
            {t.admin.charts.logins} ({t.admin.analytics.monthlySummary})
          </p>
          <p className="font-mono text-2xl font-semibold text-cyan-400 mt-2 tabular-nums">
            {periodStats.monthLogins.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#38A1FF]" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              {t.admin.analytics.recentlyActive}
            </h3>
          </div>

          {recentlyActiveUsers.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No user activity yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-700/50">
              {recentlyActiveUsers.map((u) => (
                <div
                  key={u.uid}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={u.photoURL} name={u.displayName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {u.displayName}
                      </p>
                      <p className="text-xs font-mono text-slate-400 truncate">
                        {u.email}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                    {u.lastActiveAt
                      ? u.lastActiveAt.toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#E50914]" />
            <h3 className="font-display text-base font-semibold text-slate-100">
              {t.admin.analytics.mostWatchedMovies}
            </h3>
          </div>
          {mostWatchedMovies.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              {t.admin.movieAdmin.noMoviesUploaded}
            </p>
          ) : (
            <div className="divide-y divide-slate-700/50">
              {mostWatchedMovies.map((m) => (
                <div
                  key={m.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="text-slate-200 truncate">
                      {language === 'so' && m.titleSo ? m.titleSo : m.title}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {m.releaseYear} · {t.countries[m.country] || m.country} ·{' '}
                      {t.genres[m.genre] || m.genre}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#38A1FF] tabular-nums shrink-0">
                    {m.totalViews.toLocaleString()} {t.player.views}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-700/60 flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#38A1FF]" />
          <h3 className="font-display text-base font-semibold text-slate-100">
            {t.admin.analytics.recentEvents}
          </h3>
        </div>
        <div className="divide-y divide-slate-700/50 max-h-96 overflow-y-auto">
          {logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No recorded events yet.
            </p>
          ) : (
            logs.slice(0, 40).map((log) => {
              const actor = userMap.get(log.userId);
              return (
                <div
                  key={log.id}
                  className="px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-medium text-[#38A1FF] shrink-0">
                      {eventLabel(log.eventType)}
                    </span>
                    <span className="text-slate-300 truncate">
                      {actor ? actor.email : log.userId}
                    </span>
                    {log.meta && (
                      <span className="text-slate-400 truncate hidden md:inline">
                        · {log.meta}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-slate-400 tabular-nums shrink-0">
                    {log.createdAt
                      ? log.createdAt.toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
