import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { deleteStorageFile } from './storageService';
import {
  MOVIE_COUNTRIES,
  MOVIE_GENRES,
  type AccountStatus,
  type ActivityEventType,
  type ActivityLog,
  type CommentItem,
  type DeletedAccountRecord,
  type Movie,
  type MovieCountry,
  type MovieGenre,
  type QualityUrls,
  type RatingItem,
  type UserProfile,
  type UserRole,
  type WatchProgress,
} from '../types';

export function toDateOrNull(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return cleaned || `movie-${Date.now()}`;
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeCountry(value: string): MovieCountry {
  return (MOVIE_COUNTRIES as readonly string[]).includes(value)
    ? (value as MovieCountry)
    : 'Other';
}

export function sanitizeGenre(value: string): MovieGenre {
  return (MOVIE_GENRES as readonly string[]).includes(value)
    ? (value as MovieGenre)
    : 'Other';
}

export function sanitizeQualityUrls(urls?: QualityUrls): QualityUrls {
  if (!urls) return {};
  const allowed: (keyof QualityUrls)[] = [
    'auto',
    '144p',
    '240p',
    '360p',
    '480p',
    '720p',
    '1080p',
    '1440p',
    '2160p',
  ];
  const clean: QualityUrls = {};
  for (const key of allowed) {
    const val = urls[key]?.trim();
    if (val) {
      clean[key] = val.slice(0, 1024);
    }
  }
  return clean;
}

export async function logActivityEvent(params: {
  eventType: ActivityEventType;
  userId: string;
  movieId?: string;
  meta?: string;
}): Promise<void> {
  const path = 'activity_logs';
  try {
    await addDoc(collection(db, path), {
      eventType: params.eventType,
      userId: sanitizeText(params.userId, 128),
      movieId: sanitizeText(params.movieId || '', 128),
      meta: sanitizeText(params.meta || '', 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Activity log skipped:', error);
  }
}

function mapMovieDoc(id: string, data: Record<string, unknown>): Movie {
  const rawQuality = (data.qualityUrls || {}) as QualityUrls;
  return {
    id,
    title: String(data.title || ''),
    titleSo: String(data.titleSo || data.title || ''),
    description: String(data.description || ''),
    descriptionSo: String(data.descriptionSo || data.description || ''),
    country: sanitizeCountry(String(data.country || 'Other')),
    genre: sanitizeGenre(String(data.genre || 'Other')),
    releaseYear: Number(data.releaseYear || 2026),
    language: data.language ? String(data.language) : undefined,
    durationLabel: String(data.durationLabel || '1h 45m'),
    coverImage: String(data.coverImage || ''),
    coverStoragePath: data.coverStoragePath ? String(data.coverStoragePath) : undefined,
    bannerImage: String(data.bannerImage || data.coverImage || ''),
    videoUrl: String(data.videoUrl || ''),
    videoStoragePath: data.videoStoragePath ? String(data.videoStoragePath) : undefined,
    qualityUrls: rawQuality,
    subtitleUrl: data.subtitleUrl ? String(data.subtitleUrl) : undefined,
    subtitleStoragePath: data.subtitleStoragePath
      ? String(data.subtitleStoragePath)
      : undefined,
    subtitleLabel: data.subtitleLabel ? String(data.subtitleLabel) : undefined,
    ratingAvg: Number(data.ratingAvg || 0),
    ratingCount: Number(data.ratingCount || 0),
    totalViews: Number(data.totalViews || 0),
    featured: Boolean(data.featured),
    published: data.published !== false,
    createdBy: String(data.createdBy || ''),
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
  };
}

export async function fetchMovieCatalog(includeUnpublished = false): Promise<Movie[]> {
  const path = 'movies';
  try {
    const q = includeUnpublished
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(150))
      : query(collection(db, path), where('published', '==', true), limit(150));

    const snap = await getDocs(q);
    const items = snap.docs
      .map((d) => mapMovieDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));

    return includeUnpublished ? items : items.filter((m) => m.published);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMovie(
  input: Omit<
    Movie,
    'createdAt' | 'updatedAt' | 'ratingAvg' | 'ratingCount' | 'totalViews'
  >,
  isNew: boolean
): Promise<void> {
  const movieId = sanitizeId(input.id);
  const path = `movies/${movieId}`;
  const cleanCoverStoragePath = sanitizeText(input.coverStoragePath || '', 512);
  const cleanVideoStoragePath = sanitizeText(input.videoStoragePath || '', 512);
  const cleanSubtitleStoragePath = sanitizeText(input.subtitleStoragePath || '', 512);
  const cleanQualityUrls = sanitizeQualityUrls({
    ...input.qualityUrls,
    auto: input.videoUrl,
  });

  try {
    const payloadBase = {
      title: sanitizeText(input.title, 160) || 'Untitled Movie',
      titleSo: sanitizeText(input.titleSo || input.title, 160) || 'Filim',
      description: sanitizeText(input.description, 2500) || 'No description provided.',
      descriptionSo:
        sanitizeText(input.descriptionSo || input.description, 2500) ||
        'Faahfaahin lama hayo.',
      country: sanitizeCountry(input.country),
      genre: sanitizeGenre(input.genre),
      releaseYear: Math.min(2100, Math.max(1950, Number(input.releaseYear) || 2026)),
      language: sanitizeText(input.language || '', 80),
      durationLabel: sanitizeText(input.durationLabel, 24) || '1h 45m',
      coverImage: sanitizeText(input.coverImage, 1024),
      coverStoragePath: cleanCoverStoragePath,
      bannerImage: sanitizeText(input.bannerImage || input.coverImage, 1024),
      videoUrl: sanitizeText(input.videoUrl, 1024),
      videoStoragePath: cleanVideoStoragePath,
      qualityUrls: cleanQualityUrls,
      subtitleUrl: sanitizeText(input.subtitleUrl || '', 1024),
      subtitleStoragePath: cleanSubtitleStoragePath,
      subtitleLabel: sanitizeText(input.subtitleLabel || '', 80),
      featured: Boolean(input.featured),
      published: input.published !== false,
    };

    if (isNew) {
      await setDoc(doc(db, 'movies', movieId), {
        id: movieId,
        ...payloadBase,
        ratingAvg: 0,
        ratingCount: 0,
        totalViews: 0,
        createdBy: input.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'movies', movieId), {
        ...payloadBase,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleMoviePublished(
  movieId: string,
  published: boolean
): Promise<void> {
  const path = `movies/${movieId}`;
  try {
    await updateDoc(doc(db, 'movies', movieId), {
      published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMovie(movie: Movie): Promise<void> {
  const path = `movies/${movie.id}`;
  try {
    await deleteDoc(doc(db, 'movies', movie.id));
    await Promise.all([
      deleteStorageFile(movie.coverStoragePath),
      deleteStorageFile(movie.videoStoragePath),
      deleteStorageFile(movie.subtitleStoragePath),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordMovieWatch(userId: string, movie: Movie): Promise<void> {
  const path = `movies/${movie.id}`;
  try {
    const movieRef = doc(db, 'movies', movie.id);
    const snap = await getDoc(movieRef);
    if (snap.exists()) {
      const currentTotal = Number(snap.data().totalViews || 0);
      await updateDoc(movieRef, {
        totalViews: currentTotal + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await logActivityEvent({
      eventType: 'watch',
      userId,
      movieId: movie.id,
      meta: `${movie.title} (${movie.country})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// Continue Watching & Watch Progress
// =========================================================================

export async function fetchUserWatchProgress(userId: string): Promise<WatchProgress[]> {
  const path = 'watch_progress';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || ''),
          movieId: String(data.movieId || ''),
          movieTitle: String(data.movieTitle || ''),
          movieTitleSo: String(data.movieTitleSo || data.movieTitle || ''),
          coverImage: String(data.coverImage || ''),
          positionSeconds: Number(data.positionSeconds || 0),
          durationSeconds: Number(data.durationSeconds || 0),
          completed: Boolean(data.completed),
          updatedAt: toDateOrNull(data.updatedAt),
        };
      })
      .sort((a, b) => (b.updatedAt?.getTime() || 0) - (a.updatedAt?.getTime() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWatchProgress(params: {
  userId: string;
  movie: Movie;
  positionSeconds: number;
  durationSeconds: number;
  completed?: boolean;
}): Promise<void> {
  const progressId = `${params.userId}_${params.movie.id}`;
  const path = `watch_progress/${progressId}`;
  const duration = Math.max(0, Math.min(86400, Math.round(params.durationSeconds)));
  const position = Math.max(0, Math.min(86400, Math.round(params.positionSeconds)));
  const isCompleted =
    params.completed ?? (duration > 0 && position / duration >= 0.94);

  try {
    await setDoc(doc(db, 'watch_progress', progressId), {
      userId: params.userId,
      movieId: params.movie.id,
      movieTitle: sanitizeText(params.movie.title, 160),
      movieTitleSo: sanitizeText(params.movie.titleSo || params.movie.title, 160),
      coverImage: sanitizeText(params.movie.coverImage, 1024),
      positionSeconds: position,
      durationSeconds: duration,
      completed: isCompleted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeWatchProgress(
  userId: string,
  movieId: string
): Promise<void> {
  const progressId = `${userId}_${movieId}`;
  const path = `watch_progress/${progressId}`;
  try {
    await deleteDoc(doc(db, 'watch_progress', progressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCompletedWatchProgress(
  userId: string,
  progressItems: WatchProgress[]
): Promise<void> {
  const completed = progressItems.filter((p) => p.completed);
  if (completed.length === 0) return;
  try {
    await Promise.all(
      completed.map((item) =>
        deleteDoc(doc(db, 'watch_progress', `${userId}_${item.movieId}`))
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'watch_progress');
  }
}

// =========================================================================
// Favorites & Movie Ratings
// =========================================================================

export async function fetchUserFavorites(userId: string): Promise<string[]> {
  const path = 'favorites';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().movieId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFavoriteMovie(
  userId: string,
  movieId: string,
  currentlyFavorited: boolean
): Promise<void> {
  const favId = `${userId}_${movieId}`;
  const path = `favorites/${favId}`;
  try {
    if (currentlyFavorited) {
      await deleteDoc(doc(db, 'favorites', favId));
    } else {
      await setDoc(doc(db, 'favorites', favId), {
        userId,
        movieId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      currentlyFavorited ? OperationType.DELETE : OperationType.CREATE,
      path
    );
  }
}

export async function fetchRatingsForMovie(movieId: string): Promise<RatingItem[]> {
  const path = 'ratings';
  try {
    const q = query(collection(db, path), where('movieId', '==', movieId), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || ''),
        movieId: String(data.movieId || ''),
        score: Number(data.score || 0),
        createdAt: toDateOrNull(data.createdAt),
        updatedAt: toDateOrNull(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitMovieRating(
  userId: string,
  movieId: string,
  score: number
): Promise<{ ratingAvg: number; ratingCount: number }> {
  const ratingId = `${movieId}_${userId}`;
  const path = `ratings/${ratingId}`;
  const boundedScore = Math.min(5, Math.max(1, Math.round(score)));
  try {
    const ref = doc(db, 'ratings', ratingId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        score: boundedScore,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId,
        movieId,
        score: boundedScore,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const allRatings = await fetchRatingsForMovie(movieId);
    const ratingCount = allRatings.length;
    const ratingAvg =
      ratingCount > 0
        ? Number(
            (
              allRatings.reduce((sum, r) => sum + r.score, 0) / ratingCount
            ).toFixed(2)
          )
        : boundedScore;

    await updateDoc(doc(db, 'movies', movieId), {
      ratingAvg,
      ratingCount,
      updatedAt: serverTimestamp(),
    });

    await logActivityEvent({
      eventType: 'rate',
      userId,
      movieId,
      meta: `Rated movie ${boundedScore}/5`,
    });

    return { ratingAvg, ratingCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// Comments, Replies, Likes & Reports
// =========================================================================

export async function fetchCommentsForMovie(
  movieId: string,
  includeHidden: boolean
): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const q = includeHidden
      ? query(collection(db, path), where('movieId', '==', movieId), limit(150))
      : query(
          collection(db, path),
          where('movieId', '==', movieId),
          where('status', '==', 'visible'),
          limit(150)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          movieId: String(data.movieId || ''),
          parentId: data.parentId ? String(data.parentId) : undefined,
          userId: String(data.userId || ''),
          authorName: String(data.authorName || 'Viewer'),
          authorPhoto: String(data.authorPhoto || ''),
          content: String(data.content || ''),
          likesCount: Number(data.likesCount || 0),
          reportsCount: Number(data.reportsCount || 0),
          status: data.status === 'hidden' ? ('hidden' as const) : ('visible' as const),
          createdAt: toDateOrNull(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCommentsAdmin(): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        movieId: String(data.movieId || ''),
        parentId: data.parentId ? String(data.parentId) : undefined,
        userId: String(data.userId || ''),
        authorName: String(data.authorName || 'Viewer'),
        authorPhoto: String(data.authorPhoto || ''),
        content: String(data.content || ''),
        likesCount: Number(data.likesCount || 0),
        reportsCount: Number(data.reportsCount || 0),
        status: data.status === 'hidden' ? ('hidden' as const) : ('visible' as const),
        createdAt: toDateOrNull(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function postMovieComment(params: {
  movieId: string;
  parentId?: string;
  user: UserProfile;
  content: string;
}): Promise<void> {
  const commentId = `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `comments/${commentId}`;
  const cleanContent = sanitizeText(params.content, 1000);
  if (!cleanContent) return;
  try {
    await setDoc(doc(db, 'comments', commentId), {
      id: commentId,
      movieId: params.movieId,
      parentId: sanitizeText(params.parentId || '', 128),
      userId: params.user.uid,
      authorName: sanitizeText(params.user.displayName, 120) || 'Viewer',
      authorPhoto: sanitizeText(params.user.photoURL, 1024),
      content: cleanContent,
      likesCount: 0,
      reportsCount: 0,
      status: 'visible',
      createdAt: serverTimestamp(),
    });
    await logActivityEvent({
      eventType: 'comment',
      userId: params.user.uid,
      movieId: params.movieId,
      meta: cleanContent.slice(0, 80),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserCommentLikes(userId: string): Promise<string[]> {
  const path = 'comment_likes';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserCommentReports(userId: string): Promise<string[]> {
  const path = 'comment_reports';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleCommentLike(
  userId: string,
  comment: CommentItem,
  currentlyLiked: boolean
): Promise<void> {
  const likeId = `${comment.id}_${userId}`;
  const likePath = `comment_likes/${likeId}`;
  try {
    if (currentlyLiked) {
      await deleteDoc(doc(db, 'comment_likes', likeId));
      await updateDoc(doc(db, 'comments', comment.id), {
        likesCount: Math.max(0, (comment.likesCount || 0) - 1),
      });
    } else {
      await setDoc(doc(db, 'comment_likes', likeId), {
        userId,
        commentId: comment.id,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'comments', comment.id), {
        likesCount: (comment.likesCount || 0) + 1,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, likePath);
  }
}

export async function reportComment(
  userId: string,
  comment: CommentItem,
  reason = 'Inappropriate content'
): Promise<void> {
  const reportId = `${comment.id}_${userId}`;
  const reportPath = `comment_reports/${reportId}`;
  try {
    const existing = await getDoc(doc(db, 'comment_reports', reportId));
    if (existing.exists()) return;
    await setDoc(doc(db, 'comment_reports', reportId), {
      userId,
      commentId: comment.id,
      reason: sanitizeText(reason, 300),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'comments', comment.id), {
      reportsCount: (comment.reportsCount || 0) + 1,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, reportPath);
  }
}

export async function setCommentModerationStatus(
  commentId: string,
  status: 'visible' | 'hidden'
): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'comments', commentId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// Admin & Super Admin Governance Operations
// =========================================================================

export async function updateUserOwnProfile(
  uid: string,
  input: {
    displayName: string;
    photoURL: string;
    photoStoragePath?: string;
    bannerURL?: string;
    bannerStoragePath?: string;
    bio?: string;
    accentColor?: string;
    preferredLanguage?: 'en' | 'so';
    favoriteCountries?: MovieCountry[];
    favoriteGenres?: MovieGenre[];
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      displayName: sanitizeText(input.displayName, 120) || 'Viewer',
      photoURL: sanitizeText(input.photoURL || '', 1024),
      photoStoragePath: sanitizeText(input.photoStoragePath || '', 512),
      bannerURL: sanitizeText(input.bannerURL || '', 1024),
      bannerStoragePath: sanitizeText(input.bannerStoragePath || '', 512),
      bio: sanitizeText(input.bio || '', 240),
      accentColor: sanitizeText(input.accentColor || '#E50914', 32),
      profileCustomized: true,
      lastActiveAt: serverTimestamp(),
    };
    if (input.preferredLanguage) {
      payload.preferredLanguage = input.preferredLanguage === 'so' ? 'so' : 'en';
    }
    if (input.favoriteCountries) {
      payload.favoriteCountries = Array.from(
        new Set(input.favoriteCountries.map((c) => sanitizeCountry(c)))
      ).slice(0, 7);
    }
    if (input.favoriteGenres) {
      payload.favoriteGenres = Array.from(
        new Set(input.favoriteGenres.map((g) => sanitizeGenre(g)))
      ).slice(0, 8);
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeUserOnboarding(
  uid: string,
  input: {
    displayName: string;
    preferredLanguage: 'en' | 'so';
    favoriteCountries: MovieCountry[];
    favoriteGenres: MovieGenre[];
    accentColor?: string;
    nameCustomized?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanCountries = Array.from(
    new Set(input.favoriteCountries.map((c) => sanitizeCountry(c)))
  ).slice(0, 7);
  const cleanGenres = Array.from(
    new Set(input.favoriteGenres.map((g) => sanitizeGenre(g)))
  ).slice(0, 8);

  try {
    const payload: Record<string, unknown> = {
      displayName: sanitizeText(input.displayName, 120) || 'Viewer',
      preferredLanguage: input.preferredLanguage === 'so' ? 'so' : 'en',
      favoriteCountries: cleanCountries,
      favoriteGenres: cleanGenres,
      accentColor: sanitizeText(input.accentColor || '#E50914', 32),
      onboardingCompleted: true,
      lastActiveAt: serverTimestamp(),
    };
    if (input.nameCustomized) {
      payload.profileCustomized = true;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Unknown User'),
        photoURL: String(data.photoURL || ''),
        photoStoragePath: data.photoStoragePath
          ? String(data.photoStoragePath)
          : undefined,
        bannerURL: data.bannerURL ? String(data.bannerURL) : undefined,
        bannerStoragePath: data.bannerStoragePath
          ? String(data.bannerStoragePath)
          : undefined,
        bio: data.bio ? String(data.bio) : undefined,
        accentColor: data.accentColor ? String(data.accentColor) : '#E50914',
        profileCustomized: Boolean(data.profileCustomized),
        onboardingCompleted: Boolean(data.onboardingCompleted),
        favoriteGenres: Array.isArray(data.favoriteGenres)
          ? (data.favoriteGenres.map((g) => sanitizeGenre(String(g))) as MovieGenre[])
          : [],
        favoriteCountries: Array.isArray(data.favoriteCountries)
          ? (data.favoriteCountries.map((c) => sanitizeCountry(String(c))) as MovieCountry[])
          : [],
        role:
          data.role === 'super_admin' || data.role === 'admin'
            ? (data.role as UserRole)
            : 'user',
        status: data.status === 'suspended' ? 'suspended' : 'active',
        preferredLanguage: data.preferredLanguage === 'so' ? 'so' : 'en',
        createdAt: toDateOrNull(data.createdAt),
        lastActiveAt: toDateOrNull(data.lastActiveAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchActivityLogsAdmin(): Promise<ActivityLog[]> {
  const path = 'activity_logs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        eventType: data.eventType as ActivityEventType,
        userId: String(data.userId || ''),
        movieId: String(data.movieId || ''),
        meta: String(data.meta || ''),
        createdAt: toDateOrNull(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleSuperAdmin(
  superAdminUid: string,
  targetUser: UserProfile,
  newRole: 'admin' | 'user'
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), { role: newRole });
    await logActivityEvent({
      eventType: 'role_change',
      userId: superAdminUid,
      meta: `${targetUser.email} -> ${newRole}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserStatusSuperAdmin(
  superAdminUid: string,
  targetUser: UserProfile,
  newStatus: AccountStatus
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), { status: newStatus });
    await logActivityEvent({
      eventType: 'status_change',
      userId: superAdminUid,
      meta: `${targetUser.email} -> ${newStatus}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function permanentlyDeleteUserSuperAdmin(
  superAdminUid: string,
  targetUser: UserProfile
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    await setDoc(doc(db, 'deleted_accounts', targetUser.uid), {
      uid: targetUser.uid,
      email: sanitizeText(targetUser.email, 254),
      deletedBy: superAdminUid,
      reason: 'Deleted by Super Admin',
      deletedAt: serverTimestamp(),
    });
    await deleteDoc(doc(db, 'users', targetUser.uid));
    await logActivityEvent({
      eventType: 'account_deleted',
      userId: superAdminUid,
      meta: `Deleted ${targetUser.email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchDeletedAccountsSuperAdmin(): Promise<DeletedAccountRecord[]> {
  const path = 'deleted_accounts';
  try {
    const q = query(collection(db, path), orderBy('deletedAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        deletedBy: String(data.deletedBy || ''),
        reason: String(data.reason || ''),
        deletedAt: toDateOrNull(data.deletedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function restoreDeletedAccountSuperAdmin(
  superAdminUid: string,
  record: DeletedAccountRecord
): Promise<void> {
  const path = `deleted_accounts/${record.uid}`;
  try {
    await deleteDoc(doc(db, 'deleted_accounts', record.uid));
    await logActivityEvent({
      eventType: 'account_restored',
      userId: superAdminUid,
      meta: `Restored access for ${record.email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
