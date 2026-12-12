import { useMemo, useState } from 'react';
import { Eye, EyeOff, MessageSquare, Search, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  removeComment,
  setCommentModerationStatus,
} from '../../services/firestoreService';
import type { CommentItem, Movie } from '../../types';
import { Avatar } from '../Avatar';
import { ConfirmModal } from './ConfirmModal';

type ModerationFilter = 'all' | 'reported' | 'hidden';

interface ModerationTabProps {
  comments: CommentItem[];
  movies: Movie[];
  onRefresh: () => Promise<void>;
}

export function ModerationTab({
  comments,
  movies,
  onRefresh,
}: ModerationTabProps) {
  const { language, t } = useLanguage();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ModerationFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteTarget, setConfirmDeleteTarget] =
    useState<CommentItem | null>(null);

  const movieTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of movies) {
      map.set(m.id, language === 'so' && m.titleSo ? m.titleSo : m.title);
    }
    return map;
  }, [language, movies]);

  const filteredComments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...comments]
      .filter((cmt) => {
        if (filter === 'reported' && (cmt.reportsCount || 0) === 0) {
          return false;
        }
        if (filter === 'hidden' && cmt.status !== 'hidden') {
          return false;
        }
        if (q) {
          const movieName = (movieTitleMap.get(cmt.movieId) || cmt.movieId).toLowerCase();
          const hay = `${cmt.authorName} ${cmt.content} ${movieName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          (b.reportsCount || 0) - (a.reportsCount || 0) ||
          (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
      );
  }, [comments, filter, movieTitleMap, searchTerm]);

  const reportedCount = useMemo(
    () => comments.filter((c) => (c.reportsCount || 0) > 0).length,
    [comments]
  );
  const hiddenCount = useMemo(
    () => comments.filter((c) => c.status === 'hidden').length,
    [comments]
  );

  const handleToggleStatus = async (cmt: CommentItem) => {
    setBusyId(cmt.id);
    try {
      await setCommentModerationStatus(
        cmt.id,
        cmt.status === 'visible' ? 'hidden' : 'visible'
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setBusyId(confirmDeleteTarget.id);
    try {
      await removeComment(confirmDeleteTarget.id);
      setConfirmDeleteTarget(null);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-[#1F2833] border border-slate-700/60 rounded-xl overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-slate-700/60 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              {t.admin.moderation.title}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.admin.moderation.subtitle}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
            {filteredComments.length} / {comments.length}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'all' as const,
                  label: `${t.admin.moderation.filterAll} (${comments.length})`,
                },
                {
                  id: 'reported' as const,
                  label: `${t.admin.moderation.filterReported} (${reportedCount})`,
                },
                {
                  id: 'hidden' as const,
                  label: `${t.admin.moderation.filterHidden} (${hiddenCount})`,
                },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#E50914] text-white'
                    : 'bg-[#141B22] border border-slate-700/70 text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.admin.moderation.searchComments}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#38A1FF]"
            />
          </div>
        </div>
      </div>

      {filteredComments.length === 0 ? (
        <div className="py-12 text-center space-y-2 text-slate-400">
          <MessageSquare className="w-8 h-8 mx-auto text-slate-600" />
          <p className="text-sm">{t.admin.moderation.noComments}</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-700/50">
          {filteredComments.map((cmt) => {
            const movieTitle = movieTitleMap.get(cmt.movieId) || cmt.movieId;
            return (
              <div
                key={cmt.id}
                className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/20"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar
                    src={cmt.authorPhoto}
                    name={cmt.authorName}
                    size="md"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-semibold text-slate-100 text-sm">
                        {cmt.authorName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-200 font-medium truncate max-w-[220px]">
                        {movieTitle}
                      </span>
                      {cmt.createdAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {cmt.createdAt.toLocaleDateString()}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          cmt.status === 'visible'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }
                      >
                        {cmt.status === 'visible'
                          ? t.admin.moderation.visible
                          : t.admin.moderation.hidden}
                      </span>
                      {cmt.reportsCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-rose-400 font-medium tabular-nums">
                            {cmt.reportsCount} {t.admin.moderation.reportsLabel}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-slate-300 break-words">
                      {cmt.content}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === cmt.id}
                    onClick={() => void handleToggleStatus(cmt)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141B22] border border-slate-700/70 text-xs font-medium text-slate-200 hover:border-[#2196F3]/60 cursor-pointer"
                  >
                    {cmt.status === 'visible' ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{t.admin.moderation.hide}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.admin.moderation.restore}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busyId === cmt.id}
                    onClick={() => setConfirmDeleteTarget(cmt)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.admin.moderation.delete}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteTarget)}
        title={t.admin.moderation.confirmDeleteTitle}
        body={t.admin.moderation.confirmDeleteBody}
        confirmLabel={t.admin.moderation.delete}
        cancelLabel={t.admin.confirm.cancel}
        destructive
        busy={busyId === confirmDeleteTarget?.id}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteTarget(null)}
      />
    </div>
  );
}
