import { useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type { ActivityLog, Movie, UserProfile } from '../../types';

interface ActivityChartsProps {
  users: UserProfile[];
  logs: ActivityLog[];
  movies: Movie[];
}

interface DayBucket {
  key: string;
  label: string;
  registrations: number;
  logins: number;
  watches: number;
}

export function ActivityCharts({ users, logs, movies }: ActivityChartsProps) {
  const { language, t } = useLanguage();
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const buckets = useMemo<DayBucket[]>(() => {
    const now = new Date();
    const map = new Map<string, DayBucket>();
    const ordered: DayBucket[] = [];

    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const entry: DayBucket = {
        key,
        label,
        registrations: 0,
        logins: 0,
        watches: 0,
      };
      map.set(key, entry);
      ordered.push(entry);
    }

    for (const user of users) {
      if (!user.createdAt) continue;
      const key = user.createdAt.toISOString().slice(0, 10);
      const bucket = map.get(key);
      if (bucket) bucket.registrations += 1;
    }

    for (const log of logs) {
      if (!log.createdAt) continue;
      const key = log.createdAt.toISOString().slice(0, 10);
      const bucket = map.get(key);
      if (!bucket) continue;
      if (log.eventType === 'login') bucket.logins += 1;
      if (log.eventType === 'watch') bucket.watches += 1;
    }

    return ordered;
  }, [logs, rangeDays, users]);

  const maxVal = useMemo(() => {
    let m = 4;
    for (const b of buckets) {
      m = Math.max(m, b.registrations, b.logins, b.watches);
    }
    return m;
  }, [buckets]);

  const topMovies = useMemo(() => {
    return [...movies].sort((a, b) => b.totalViews - a.totalViews).slice(0, 5);
  }, [movies]);

  const maxMovieViews = Math.max(1, ...topMovies.map((m) => m.totalViews));

  const chartW = 640;
  const chartH = 210;
  const padL = 34;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const getPoint = (idx: number, val: number) => {
    const x =
      buckets.length <= 1
        ? padL + innerW / 2
        : padL + (idx / (buckets.length - 1)) * innerW;
    const y = padT + innerH - (val / maxVal) * innerH;
    return { x, y };
  };

  const buildPath = (selector: (b: DayBucket) => number) => {
    return buckets
      .map((b, i) => {
        const pt = getPoint(i, selector(b));
        return `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(' ');
  };

  const watchesPath = buildPath((b) => b.watches);
  const loginsPath = buildPath((b) => b.logins);
  const regsPath = buildPath((b) => b.registrations);

  const watchesArea = buckets.length
    ? `${watchesPath} L ${(padL + innerW).toFixed(1)} ${(padT + innerH).toFixed(
        1
      )} L ${padL.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
    : '';

  const hoveredBucket = hoveredIdx !== null ? buckets[hoveredIdx] : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <div className="xl:col-span-2 bg-[#1F2833] border border-slate-700/60 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              {t.admin.charts.activityTitle}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.admin.charts.activitySubtitle}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#141B22] border border-slate-700/60 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setRangeDays(7)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                rangeDays === 7
                  ? 'bg-[#2196F3] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.admin.charts.days7}
            </button>
            <button
              type="button"
              onClick={() => setRangeDays(30)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                rangeDays === 30
                  ? 'bg-[#2196F3] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.admin.charts.days30}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-blue-400 inline-block" />
            {t.admin.charts.watches}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
            {t.admin.charts.logins}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-emerald-400 inline-block" />
            {t.admin.charts.registrations}
          </span>
          {hoveredBucket && (
            <span className="ml-auto font-mono text-xs text-blue-300 tabular-nums">
              {hoveredBucket.label}: {hoveredBucket.watches} views ·{' '}
              {hoveredBucket.logins} logins · {hoveredBucket.registrations} reg
            </span>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-56 min-w-[480px]"
            role="img"
            aria-label={t.admin.charts.activityTitle}
          >
            <defs>
              <linearGradient id="kpWatchArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + innerH - ratio * innerH;
              const tickVal = Math.round(ratio * maxVal);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke="rgba(148, 163, 184, 0.12)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {tickVal}
                  </text>
                </g>
              );
            })}

            {watchesArea && <path d={watchesArea} fill="url(#kpWatchArea)" />}
            {watchesPath && (
              <path
                d={watchesPath}
                fill="none"
                stroke="#60A5FA"
                strokeWidth="2.2"
              />
            )}
            {loginsPath && (
              <path
                d={loginsPath}
                fill="none"
                stroke="#22D3EE"
                strokeWidth="1.8"
              />
            )}
            {regsPath && (
              <path
                d={regsPath}
                fill="none"
                stroke="#34D399"
                strokeWidth="1.8"
              />
            )}

            {buckets.map((b, i) => {
              const ptW = getPoint(i, b.watches);
              const showLabel =
                rangeDays === 7 ||
                i === 0 ||
                i === buckets.length - 1 ||
                i % 5 === 0;
              return (
                <g
                  key={b.key}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={ptW.x - innerW / (buckets.length * 2)}
                    y={padT}
                    width={innerW / Math.max(1, buckets.length)}
                    height={innerH}
                    fill="transparent"
                  />
                  {hoveredIdx === i && (
                    <line
                      x1={ptW.x}
                      y1={padT}
                      x2={ptW.x}
                      y2={padT + innerH}
                      stroke="rgba(96, 165, 250, 0.4)"
                      strokeWidth="1"
                    />
                  )}
                  <circle
                    cx={ptW.x}
                    cy={ptW.y}
                    r={hoveredIdx === i ? 4.5 : 2.5}
                    fill="#60A5FA"
                  />
                  {showLabel && (
                    <text
                      x={ptW.x}
                      y={chartH - 6}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {b.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Top Watched Movies Horizontal Bar Chart */}
      <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-100">
            {t.admin.charts.topMoviesTitle}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {t.admin.charts.topMoviesSubtitle}
          </p>
        </div>

        {topMovies.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">
            {t.admin.movieAdmin.noMoviesUploaded}
          </p>
        ) : (
          <div className="space-y-4 pt-2">
            {topMovies.map((movie) => {
              const title =
                language === 'so' && movie.titleSo ? movie.titleSo : movie.title;
              const pct = Math.max(
                6,
                Math.round((movie.totalViews / maxMovieViews) * 100)
              );
              return (
                <div key={movie.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-200 font-medium truncate">
                      {title}
                    </span>
                    <span className="font-mono text-[#38A1FF] tabular-nums shrink-0">
                      {movie.totalViews.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#141B22] overflow-hidden border border-slate-700/60">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E50914] to-[#2196F3] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
