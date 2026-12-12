export type UserRole = 'super_admin' | 'admin' | 'user';
export type AccountStatus = 'active' | 'suspended';
export type Language = 'en' | 'so';

export type QualityKey =
  | 'auto'
  | '144p'
  | '240p'
  | '360p'
  | '480p'
  | '720p'
  | '1080p'
  | '1440p'
  | '2160p';
export type QualityUrls = Partial<Record<QualityKey, string>>;

export const MOVIE_COUNTRIES = [
  'Indian',
  'American',
  'Korean',
  'Japanese',
  'Chinese',
  'Turkish',
  'Other',
] as const;

export type MovieCountry = (typeof MOVIE_COUNTRIES)[number];

export const MOVIE_GENRES = [
  'Action',
  'Romance',
  'Comedy',
  'Horror',
  'Adventure',
  'Drama',
  'Sci-Fi',
  'Other',
] as const;

export type MovieGenre = (typeof MOVIE_GENRES)[number];

export interface SubtitleTrack {
  lang: string;
  label: string;
  url: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  photoStoragePath?: string;
  bannerURL?: string;
  bannerStoragePath?: string;
  bio?: string;
  accentColor?: string;
  profileCustomized?: boolean;
  onboardingCompleted?: boolean;
  favoriteGenres?: MovieGenre[];
  favoriteCountries?: MovieCountry[];
  role: UserRole;
  status: AccountStatus;
  preferredLanguage: Language;
  createdAt: Date | null;
  lastActiveAt: Date | null;
}

export interface DeletedAccountRecord {
  uid: string;
  email: string;
  deletedBy: string;
  reason: string;
  deletedAt: Date | null;
}

export interface Movie {
  id: string;
  title: string;
  titleSo: string;
  description: string;
  descriptionSo: string;
  country: MovieCountry;
  genre: MovieGenre;
  releaseYear: number;
  language?: string;
  durationLabel: string;
  coverImage: string;
  coverStoragePath?: string;
  bannerImage: string;
  videoUrl: string;
  videoStoragePath?: string;
  qualityUrls?: QualityUrls;
  subtitleUrl?: string;
  subtitleStoragePath?: string;
  subtitleLabel?: string;
  ratingAvg: number;
  ratingCount: number;
  totalViews: number;
  featured: boolean;
  published: boolean;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface WatchProgress {
  id: string;
  userId: string;
  movieId: string;
  movieTitle: string;
  movieTitleSo: string;
  coverImage: string;
  positionSeconds: number;
  durationSeconds: number;
  completed: boolean;
  updatedAt: Date | null;
}

export interface CommentItem {
  id: string;
  movieId: string;
  parentId?: string;
  userId: string;
  authorName: string;
  authorPhoto: string;
  content: string;
  likesCount: number;
  reportsCount: number;
  status: 'visible' | 'hidden';
  createdAt: Date | null;
}

export interface RatingItem {
  id: string;
  userId: string;
  movieId: string;
  score: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type ActivityEventType =
  | 'register'
  | 'login'
  | 'watch'
  | 'rate'
  | 'comment'
  | 'role_change'
  | 'status_change'
  | 'account_deleted'
  | 'account_restored';

export interface ActivityLog {
  id: string;
  eventType: ActivityEventType;
  userId: string;
  movieId: string;
  meta: string;
  createdAt: Date | null;
}
