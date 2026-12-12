import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
  type FirebaseStorage,
  type UploadTask,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth, db, storage } from '../lib/firebase';

export type UploadTaskState =
  | 'running'
  | 'paused'
  | 'processing'
  | 'success'
  | 'canceled'
  | 'error';

export interface UploadProgressInfo {
  percent: number;
  bytesTransferred: number;
  totalBytes: number;
  bytesPerSecond: number;
  etaSeconds: number | null;
  state: UploadTaskState;
}

export interface UploadResult {
  downloadUrl: string;
  storagePath: string;
}

export interface ResumableUploadController {
  promise: Promise<UploadResult>;
  pause: () => boolean;
  resume: () => boolean;
  cancel: () => boolean;
}

type ServerMediaFolder = 'videos' | 'covers' | 'subtitles';
type PersistentFolder = 'videos' | 'covers' | 'subtitles' | 'avatars' | 'banners';

export const MAX_CLOUD_VIDEO_BYTES = 3 * 1024 * 1024 * 1024; // 3 GB permanent Cloud Firebase Storage limit
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_SUBTITLE_BYTES = 10 * 1024 * 1024;
const MAX_SAME_ORIGIN_SUBTITLE_BYTES = 2 * 1024 * 1024;
const MAX_FIRESTORE_ASSET_BYTES = 22 * 1024 * 1024; // 22 MB max permanent Firestore asset
const MAX_TRANSCODE_SOURCE_BYTES = 35 * 1024 * 1024; // Allows slightly larger MOV/AVI to transcode down <= 22 MB
const FIRESTORE_CHUNK_BYTES = 512 * 1024; // 512 KiB -> ~683 KB base64 (< 900k rule limit)
const SERVER_CHUNK_BYTES = 4 * 1024 * 1024;

export const FIREBASE_STORAGE_RULES_TEMPLATE = `rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /movies/{movieId}/{fileName} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.token.email_verified == true
        && (request.resource == null || (
          request.resource.size <= 3221225472
          && request.resource.contentType.matches('video/.*|application/octet-stream|application/vnd\\\\.apple\\\\.mpegurl|application/dash\\\\+xml')
        ));
    }
    match /images/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.token.email_verified == true
        && (request.resource == null || (
          request.resource.size <= 26214400
          && request.resource.contentType.matches('image/.*')
        ));
    }
    match /subtitles/{movieId}/{fileName} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.token.email_verified == true
        && (request.resource == null || request.resource.size <= 10485760);
    }
    match /profiles/{userId}/{fileName} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.uid == userId
        && (request.resource == null || (
          request.resource.size <= 26214400
          && request.resource.contentType.matches('image/.*')
        ));
    }
  }
}`;

let cachedStorageReadyResult: {
  ok: boolean;
  bucket: string | null;
  checkedAt: number;
} | null = null;

async function probeStorageBucket(bucket: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
        bucket
      )}/o?maxResults=1`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    return res.status !== 404;
  } catch {
    return false;
  }
}

export async function checkFirebaseStorageReady(
  forceRefresh = false
): Promise<boolean> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedStorageReadyResult?.ok &&
    now - cachedStorageReadyResult.checkedAt < 30000
  ) {
    return true;
  }

  const configuredBucket = (firebaseConfig as { storageBucket?: string }).storageBucket;
  const projectId = (firebaseConfig as { projectId?: string }).projectId;
  const candidates = Array.from(
    new Set(
      [
        configuredBucket,
        projectId ? `${projectId}.firebasestorage.app` : '',
        projectId ? `${projectId}.appspot.com` : '',
      ].filter((b): b is string => Boolean(b))
    )
  );

  for (const candidate of candidates) {
    if (await probeStorageBucket(candidate)) {
      cachedStorageReadyResult = { ok: true, bucket: candidate, checkedAt: Date.now() };
      return true;
    }
  }

  cachedStorageReadyResult = { ok: false, bucket: null, checkedAt: Date.now() };
  return false;
}

export function getActiveStorageBucketName(): string | null {
  return (
    cachedStorageReadyResult?.bucket ||
    (firebaseConfig as { storageBucket?: string }).storageBucket ||
    null
  );
}

function getActiveStorageInstance(): FirebaseStorage {
  const activeBucket = cachedStorageReadyResult?.bucket;
  const configuredBucket = (firebaseConfig as { storageBucket?: string }).storageBucket;
  if (activeBucket && activeBucket !== configuredBucket) {
    return getStorage(app, `gs://${activeBucket}`);
  }
  return storage;
}

export function getFirebaseStorageConsoleUrl(): string {
  const projectId = (firebaseConfig as { projectId?: string }).projectId;
  return projectId
    ? `https://console.firebase.google.com/project/${projectId}/storage`
    : 'https://console.firebase.google.com/';
}

function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 80) || 'media-file';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDurationLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1h 30m';
  const totalMins = Math.max(1, Math.round(seconds / 60));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) return `${hrs}h ${mins % 60}m`;
  return `${mins}m ${Math.floor(seconds % 60)}s`;
}

export function mapStorageErrorMessage(error: unknown, lang: 'en' | 'so'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'storage/canceled' || msg === 'Upload canceled') {
    return lang === 'so'
      ? 'Soo gelinta faylka waa la joojiyay.'
      : 'Upload was canceled.';
  }
  if (code === 'storage/file-too-large-3gb') {
    return lang === 'so'
      ? 'Muuqaalku wuxuu ka weyn yahay xadka ugu badan ee 3 GB ee Cloud Firebase Storage.'
      : 'Video exceeds the 3 GB maximum Cloud Firebase Storage limit.';
  }
  if (code === 'storage/bucket-not-found-large-file') {
    return lang === 'so'
      ? 'Muuqaallada ka weyn 22 MB ilaa 3 GB waxay u baahan yihiin in Cloud Firebase Storage laga furo Firebase Console (Storage → Get Started). Muuqaallada <= 22 MB, sawirrada, iyo qoraalka hoose si joogto ah ayay haddaba u keydsamaan.'
      : 'Permanent Cloud Storage for videos between 22 MB and 3 GB requires activating Firebase Storage in Firebase Console (Storage → Get Started). Videos <= 22 MB, posters, subtitles, and profiles already save permanently.';
  }
  if (code === 'storage/bucket-not-found') {
    return lang === 'so'
      ? 'Kaydka Cloud Firebase Storage weli lama hawlgelin mashruucan.'
      : 'Cloud Firebase Storage bucket is not activated yet on this project.';
  }
  if (code === 'storage/unauthorized') {
    return lang === 'so'
      ? 'Ogolaansho la’aan Cloud Firebase Storage. Fadlan koobiyee Storage Rules hoose oo ku dhaji Firebase Console → Storage → Rules.'
      : 'Permission denied by Firebase Storage Rules. Copy the Storage Rules below and publish them in Firebase Console → Storage → Rules.';
  }
  if (code === 'storage/quota-exceeded' || code === 'resource-exhausted') {
    return lang === 'so'
      ? 'Xadka kaydinta waa buuxsamay.'
      : 'Storage quota exceeded for this project.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return lang === 'so'
      ? 'Xiriirka internetka ayaa go’ay intii faylka la soo gelinayay. Riix Resume ama dib u soo geli.'
      : 'Network connection interrupted while uploading. Click Resume or retry once online.';
  }
  return msg || (lang === 'so' ? 'Cilad ayaa ka dhacday soo gelinta.' : 'Upload failed.');
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const sub = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

async function compressImageForWeb(
  file: File,
  options: { maxWidth: number; maxHeight: number; quality?: number }
): Promise<{ blob: Blob; filename: string; contentType: string }> {
  const safeBase = sanitizeFilename(file.name).replace(/\.[a-z0-9]+$/i, '') || 'image';

  // Keep small images under 350 KB intact if they are standard web formats
  if (
    file.size <= 350 * 1024 &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  ) {
    return {
      blob: file,
      filename: sanitizeFilename(file.name),
      contentType: file.type,
    };
  }

  try {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load error'));
        el.src = imgUrl;
      });

      const scale = Math.min(
        1,
        options.maxWidth / Math.max(1, img.naturalWidth),
        options.maxHeight / Math.max(1, img.naturalHeight)
      );
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const webpBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', options.quality ?? 0.86)
      );
      if (webpBlob && webpBlob.size > 0 && webpBlob.type === 'image/webp') {
        return {
          blob: webpBlob,
          filename: `${safeBase}.webp`,
          contentType: 'image/webp',
        };
      }

      const jpegBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', options.quality ?? 0.86)
      );
      if (jpegBlob && jpegBlob.size > 0) {
        return {
          blob: jpegBlob,
          filename: `${safeBase}.jpg`,
          contentType: 'image/jpeg',
        };
      }
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    // Fall back to original file if canvas decode fails (e.g. unsupported format)
  }

  return {
    blob: file,
    filename: sanitizeFilename(file.name),
    contentType: file.type || 'image/jpeg',
  };
}

async function persistBlobToFirestore(params: {
  folder: PersistentFolder;
  blob: Blob;
  filename: string;
  contentType: string;
  onProgress?: (info: UploadProgressInfo) => void;
  isCanceled?: () => boolean;
}): Promise<UploadResult> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with Google before uploading files.');
  }

  const totalBytes = Math.max(1, params.blob.size);
  if (totalBytes > MAX_FIRESTORE_ASSET_BYTES) {
    const err = new Error('File exceeds 22 MB permanent Firestore asset capacity.');
    (err as Error & { code?: string }).code = 'storage/bucket-not-found-large-file';
    throw err;
  }

  const assetId = `asset_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const safeFilename = sanitizeFilename(params.filename);
  const chunkCount = Math.max(1, Math.ceil(totalBytes / FIRESTORE_CHUNK_BYTES));

  params.onProgress?.({
    percent: 5,
    bytesTransferred: 0,
    totalBytes,
    bytesPerSecond: 0,
    etaSeconds: null,
    state: 'running',
  });

  await setDoc(doc(db, 'media_assets', assetId), {
    id: assetId,
    ownerId: uid,
    folder: params.folder,
    filename: safeFilename,
    contentType: params.contentType || 'application/octet-stream',
    totalBytes,
    chunkCount,
    createdAt: serverTimestamp(),
  });

  const writtenIndices: number[] = [];
  const startTime = Date.now();
  try {
    const batchSize = 4;
    for (let start = 0; start < chunkCount; start += batchSize) {
      if (params.isCanceled?.()) {
        throw new Error('Upload canceled');
      }

      const indices: number[] = [];
      for (let i = start; i < Math.min(chunkCount, start + batchSize); i += 1) {
        indices.push(i);
      }

      await Promise.all(
        indices.map(async (idx) => {
          const byteStart = idx * FIRESTORE_CHUNK_BYTES;
          const byteEnd = Math.min(totalBytes, byteStart + FIRESTORE_CHUNK_BYTES);
          const buf = await params.blob.slice(byteStart, byteEnd).arrayBuffer();
          const b64 = uint8ToBase64(new Uint8Array(buf));
          await setDoc(doc(db, 'media_chunks', `${assetId}_${idx}`), {
            assetId,
            ownerId: uid,
            index: idx,
            data: b64,
            createdAt: serverTimestamp(),
          });
          writtenIndices.push(idx);
        })
      );

      const transferred = Math.min(totalBytes, (start + indices.length) * FIRESTORE_CHUNK_BYTES);
      const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
      const rate = transferred / elapsedSec;
      const eta = rate > 0 && totalBytes > transferred ? (totalBytes - transferred) / rate : 0;
      const pct = Math.min(99, Math.max(10, Math.round((transferred / totalBytes) * 100)));

      params.onProgress?.({
        percent: pct,
        bytesTransferred: transferred,
        totalBytes,
        bytesPerSecond: rate,
        etaSeconds: eta,
        state: 'running',
      });
    }

    params.onProgress?.({
      percent: 100,
      bytesTransferred: totalBytes,
      totalBytes,
      bytesPerSecond: 0,
      etaSeconds: 0,
      state: 'success',
    });

    return {
      downloadUrl: `/api/media/persistent/${encodeURIComponent(assetId)}/${encodeURIComponent(
        safeFilename
      )}`,
      storagePath: `firestore:${assetId}`,
    };
  } catch (error) {
    await Promise.all(
      writtenIndices.map((idx) =>
        deleteDoc(doc(db, 'media_chunks', `${assetId}_${idx}`)).catch(() => {})
      )
    );
    await deleteDoc(doc(db, 'media_assets', assetId)).catch(() => {});
    throw error;
  }
}

function createServerVideoTranscodeController(
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): ResumableUploadController {
  let canceled = false;
  let paused = false;
  let resumeResolver: (() => void) | null = null;
  let abortController: AbortController | null = null;
  let uploadId = '';

  const emit = (
    percent: number,
    bytesTransferred: number,
    totalBytes: number,
    bytesPerSecond: number,
    etaSeconds: number | null,
    state: UploadTaskState
  ) => {
    onProgress?.({
      percent,
      bytesTransferred,
      totalBytes,
      bytesPerSecond,
      etaSeconds,
      state,
    });
  };

  const waitWhilePaused = async () => {
    while (paused && !canceled) {
      await new Promise<void>((resolve) => {
        resumeResolver = resolve;
      });
    }
  };

  const handleOnline = () => {
    if (paused && !canceled) {
      paused = false;
      resumeResolver?.();
      resumeResolver = null;
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  const cleanup = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
  };

  const promise = (async (): Promise<UploadResult> => {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Sign in with Google Admin account before uploading files.');
      }

      const folder: ServerMediaFolder = 'videos';
      const total = Math.max(1, file.size);
      emit(0, 0, total, 0, null, 'running');

      const initRes = await fetch('/api/media/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          folder,
          filename: file.name,
          contentType: file.type || 'application/octet-stream',
          totalBytes: total,
        }),
      });

      if (!initRes.ok) {
        const errBody = (await initRes.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error || `Upload initialization failed (${initRes.status})`);
      }

      const initData = (await initRes.json()) as { uploadId: string };
      uploadId = initData.uploadId;

      let offset = 0;
      let smoothedRate = 0;

      while (offset < total) {
        if (canceled) throw new Error('Upload canceled');
        if (paused) {
          emit(
            Math.round((offset / total) * 100),
            offset,
            total,
            0,
            null,
            'paused'
          );
          await waitWhilePaused();
          if (canceled) throw new Error('Upload canceled');
        }

        const end = Math.min(total, offset + SERVER_CHUNK_BYTES);
        const chunkBlob = file.slice(offset, end);
        const chunkBuffer = await chunkBlob.arrayBuffer();
        const chunkStart = Date.now();

        abortController = new AbortController();
        const activeToken = (await auth.currentUser?.getIdToken()) || token;

        const chunkRes = await fetch(
          `/api/media/chunk?uploadId=${encodeURIComponent(uploadId)}&offset=${offset}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/octet-stream',
              Authorization: `Bearer ${activeToken}`,
            },
            body: chunkBuffer,
            signal: abortController.signal,
          }
        );

        if (!chunkRes.ok) {
          const errBody = (await chunkRes.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errBody.error || `Chunk upload failed (${chunkRes.status})`);
        }

        const elapsedSec = Math.max(0.05, (Date.now() - chunkStart) / 1000);
        const instantRate = (end - offset) / elapsedSec;
        smoothedRate =
          smoothedRate > 0 ? smoothedRate * 0.6 + instantRate * 0.4 : instantRate;

        offset = end;
        const remaining = Math.max(0, total - offset);
        const eta = smoothedRate > 0 && remaining > 0 ? remaining / smoothedRate : 0;
        const pct = Math.min(95, Math.max(1, Math.round((offset / total) * 90)));
        emit(pct, offset, total, smoothedRate, eta, 'running');
      }

      const finalToken = (await auth.currentUser?.getIdToken()) || token;
      const completeRes = await fetch('/api/media/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finalToken}`,
        },
        body: JSON.stringify({ uploadId }),
      });

      if (!completeRes.ok) {
        const errBody = (await completeRes.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errBody.error || 'Failed to finalize uploaded file.');
      }

      const done = (await completeRes.json()) as UploadResult & {
        processing?: boolean;
        jobId?: string;
      };

      let processedResult: UploadResult = {
        downloadUrl: done.downloadUrl,
        storagePath: done.storagePath,
      };

      if (done.processing && done.jobId) {
        emit(95, total, total, 0, null, 'processing');
        const pollStart = Date.now();
        while (!canceled && Date.now() - pollStart < 30 * 60 * 1000) {
          await new Promise((r) => window.setTimeout(r, 1500));
          if (canceled) throw new Error('Upload canceled');
          const pollToken = (await auth.currentUser?.getIdToken()) || token;
          const jobRes = await fetch(
            `/api/media/job/${encodeURIComponent(done.jobId)}`,
            {
              headers: { Authorization: `Bearer ${pollToken}` },
            }
          );
          if (!jobRes.ok) break;
          const jobData = (await jobRes.json()) as {
            status: 'processing' | 'done' | 'error';
            downloadUrl?: string;
            storagePath?: string;
            error?: string;
          };
          if (jobData.status === 'done' && jobData.downloadUrl && jobData.storagePath) {
            processedResult = {
              downloadUrl: jobData.downloadUrl,
              storagePath: jobData.storagePath,
            };
            break;
          }
          if (jobData.status === 'error') {
            throw new Error(jobData.error || 'Video optimization failed.');
          }
        }
      }

      // Fetch processed MP4 and save permanently to Firestore so it survives all restarts
      emit(96, total, total, 0, null, 'processing');
      const processedRes = await fetch(processedResult.downloadUrl);
      if (!processedRes.ok) {
        throw new Error('Could not read processed video for permanent storage.');
      }
      const processedBlob = await processedRes.blob();
      const safeName = sanitizeFilename(file.name).replace(/\.[a-z0-9]+$/i, '') + '.mp4';

      try {
        const permanent = await persistBlobToFirestore({
          folder: 'videos',
          blob: processedBlob,
          filename: safeName,
          contentType: processedBlob.type || 'video/mp4',
          isCanceled: () => canceled,
        });
        // Delete temporary server copy once permanently persisted in Firestore
        await deleteStorageFile(processedResult.storagePath);
        emit(100, total, total, smoothedRate, 0, 'success');
        cleanup();
        return permanent;
      } catch (err) {
        await deleteStorageFile(processedResult.storagePath);
        throw err;
      }
    } catch (error) {
      cleanup();
      if (uploadId && canceled) {
        const token = await auth.currentUser?.getIdToken().catch(() => undefined);
        if (token) {
          void fetch(`/api/media/upload/${encodeURIComponent(uploadId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      }
      emit(
        0,
        0,
        file.size || 0,
        0,
        null,
        canceled ? 'canceled' : 'error'
      );
      throw error;
    }
  })();

  return {
    promise,
    pause: () => {
      paused = true;
      return true;
    },
    resume: () => {
      paused = false;
      resumeResolver?.();
      resumeResolver = null;
      return true;
    },
    cancel: () => {
      canceled = true;
      paused = false;
      resumeResolver?.();
      resumeResolver = null;
      abortController?.abort();
      return true;
    },
  };
}

function createFirebaseResumableController(
  storagePath: string,
  file: Blob,
  contentType: string | undefined,
  onProgress?: (info: UploadProgressInfo) => void
): ResumableUploadController {
  const storageInstance = getActiveStorageInstance();
  const storageRef = ref(storageInstance, storagePath);
  const task: UploadTask = uploadBytesResumable(storageRef, file, {
    contentType: contentType || file.type || undefined,
    cacheControl: 'public,max-age=31536000',
  });

  let startTimestamp = Date.now();
  let lastBytes = 0;
  let lastSpeedCheckTime = startTimestamp;
  let smoothedRate = 0;
  let userManuallyPaused = false;

  const handleOnline = () => {
    if (!userManuallyPaused && task.snapshot.state === 'paused') {
      task.resume();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  const cleanupListener = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
  };

  const promise = new Promise<UploadResult>((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        const now = Date.now();
        const total = snapshot.totalBytes || file.size || 1;
        const transferred = snapshot.bytesTransferred;
        const percent = Math.min(
          100,
          Math.max(0, Math.round((transferred / total) * 100))
        );

        const elapsedMs = now - lastSpeedCheckTime;
        if (elapsedMs >= 500 && transferred > lastBytes) {
          const instantRate = ((transferred - lastBytes) / elapsedMs) * 1000;
          smoothedRate =
            smoothedRate > 0 ? smoothedRate * 0.6 + instantRate * 0.4 : instantRate;
          lastBytes = transferred;
          lastSpeedCheckTime = now;
        } else if (smoothedRate === 0 && transferred > 0) {
          const totalElapsed = Math.max(1, now - startTimestamp);
          smoothedRate = (transferred / totalElapsed) * 1000;
        }

        const remainingBytes = Math.max(0, total - transferred);
        const etaSeconds =
          smoothedRate > 0 && remainingBytes > 0 ? remainingBytes / smoothedRate : null;

        const state: UploadTaskState =
          snapshot.state === 'paused' ? 'paused' : 'running';

        onProgress?.({
          percent,
          bytesTransferred: transferred,
          totalBytes: total,
          bytesPerSecond: smoothedRate,
          etaSeconds,
          state,
        });
      },
      (err) => {
        cleanupListener();
        const isCanceled = err.code === 'storage/canceled';
        onProgress?.({
          percent: 0,
          bytesTransferred: 0,
          totalBytes: file.size || 0,
          bytesPerSecond: 0,
          etaSeconds: null,
          state: isCanceled ? 'canceled' : 'error',
        });
        reject(err);
      },
      async () => {
        cleanupListener();
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          onProgress?.({
            percent: 100,
            bytesTransferred: file.size,
            totalBytes: file.size,
            bytesPerSecond: 0,
            etaSeconds: 0,
            state: 'success',
          });
          resolve({ downloadUrl, storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });

  return {
    promise,
    pause: () => {
      userManuallyPaused = true;
      return task.pause();
    },
    resume: () => {
      userManuallyPaused = false;
      startTimestamp = Date.now();
      return task.resume();
    },
    cancel: () => {
      cleanupListener();
      return task.cancel();
    },
  };
}

function createPermanentFirestoreAssetController(params: {
  folder: PersistentFolder;
  blob: Blob;
  filename: string;
  contentType: string;
  onProgress?: (info: UploadProgressInfo) => void;
}): ResumableUploadController {
  let canceled = false;

  const promise = persistBlobToFirestore({
    folder: params.folder,
    blob: params.blob,
    filename: params.filename,
    contentType: params.contentType,
    onProgress: params.onProgress,
    isCanceled: () => canceled,
  });

  return {
    promise,
    pause: () => false,
    resume: () => false,
    cancel: () => {
      canceled = true;
      return true;
    },
  };
}

/**
 * Uploads movie videos permanently:
 * - Up to 3 GB -> Cloud Firebase Storage (resumable permanent storage).
 * - If Cloud Firebase Storage is not activated yet on the project and file <= 22 MB (or <= 35 MB transcodable),
 *   optimizes and persists permanently in Firestore.
 */
export function startMovieVideoUpload(params: {
  file: File;
  movieId: string;
  onProgress?: (info: UploadProgressInfo) => void;
}): ResumableUploadController {
  const { file, movieId, onProgress } = params;
  if (file.size <= 0) {
    return {
      promise: Promise.reject(new Error('Selected video file is empty.')),
      pause: () => false,
      resume: () => false,
      cancel: () => false,
    };
  }

  if (file.size > MAX_CLOUD_VIDEO_BYTES) {
    const err = new Error('Video exceeds the 3 GB maximum Cloud Firebase Storage limit.');
    (err as Error & { code?: string }).code = 'storage/file-too-large-3gb';
    return {
      promise: Promise.reject(err),
      pause: () => false,
      resume: () => false,
      cancel: () => false,
    };
  }

  let activeDelegate: ResumableUploadController | null = null;
  let earlyCanceled = false;
  let earlyPaused = false;

  const safeName = sanitizeFilename(file.name);
  const firebasePath = `movies/${sanitizeFilename(movieId)}/${Date.now()}_${safeName}`;

  const promise = (async (): Promise<UploadResult> => {
    const firebaseReady = await checkFirebaseStorageReady(true);
    if (earlyCanceled) throw new Error('Upload canceled');

    if (firebaseReady) {
      const fb = createFirebaseResumableController(
        firebasePath,
        file,
        file.type || 'video/mp4',
        onProgress
      );
      activeDelegate = fb;
      if (earlyPaused) fb.pause();

      try {
        return await fb.promise;
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code || '')
            : '';
        // If Storage Rules deny permission, surface the real unauthorized error instead of saying bucket missing
        if (code === 'storage/unauthorized') {
          throw err;
        }
        if (code !== 'storage/bucket-not-found' && code !== 'storage/unknown') {
          throw err;
        }
        cachedStorageReadyResult = { ok: false, bucket: null, checkedAt: Date.now() };
      }
    }

    if (file.size > MAX_TRANSCODE_SOURCE_BYTES) {
      const err = new Error(
        'Permanent Cloud Storage for files between 22 MB and 3 GB requires Firebase Storage.'
      );
      (err as Error & { code?: string }).code = 'storage/bucket-not-found-large-file';
      throw err;
    }

    const srv = createServerVideoTranscodeController(file, onProgress);
    activeDelegate = srv;
    if (earlyPaused) srv.pause();
    return await srv.promise;
  })();

  return {
    promise,
    pause: () => {
      earlyPaused = true;
      return activeDelegate ? activeDelegate.pause() : true;
    },
    resume: () => {
      earlyPaused = false;
      return activeDelegate ? activeDelegate.resume() : true;
    },
    cancel: () => {
      earlyCanceled = true;
      return activeDelegate ? activeDelegate.cancel() : true;
    },
  };
}

export function startImageUpload(params: {
  file: File;
  folder: 'covers';
  itemId: string;
  onProgress?: (info: UploadProgressInfo) => void;
}): ResumableUploadController {
  const { file, folder, itemId, onProgress } = params;
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      promise: Promise.reject(new Error('Cover image exceeds the 25 MB limit.')),
      pause: () => false,
      resume: () => false,
      cancel: () => false,
    };
  }

  let activeDelegate: ResumableUploadController | null = null;
  let canceled = false;

  const promise = (async (): Promise<UploadResult> => {
    const compressed = await compressImageForWeb(file, {
      maxWidth: 960,
      maxHeight: 1440,
      quality: 0.86,
    });
    if (canceled) throw new Error('Upload canceled');

    const firebaseReady = await checkFirebaseStorageReady(false);
    if (firebaseReady) {
      const fbPath = `images/${folder}/${sanitizeFilename(itemId)}_${Date.now()}_${compressed.filename}`;
      const fb = createFirebaseResumableController(
        fbPath,
        compressed.blob,
        compressed.contentType,
        onProgress
      );
      activeDelegate = fb;
      try {
        return await fb.promise;
      } catch {
        cachedStorageReadyResult = { ok: false, bucket: null, checkedAt: Date.now() };
      }
    }

    const persistent = createPermanentFirestoreAssetController({
      folder: 'covers',
      blob: compressed.blob,
      filename: compressed.filename,
      contentType: compressed.contentType,
      onProgress,
    });
    activeDelegate = persistent;
    return await persistent.promise;
  })();

  return {
    promise,
    pause: () => (activeDelegate ? activeDelegate.pause() : false),
    resume: () => (activeDelegate ? activeDelegate.resume() : false),
    cancel: () => {
      canceled = true;
      return activeDelegate ? activeDelegate.cancel() : true;
    },
  };
}

export function startProfileMediaUpload(params: {
  file: File;
  kind: 'avatar' | 'banner';
  uid: string;
  onProgress?: (info: UploadProgressInfo) => void;
}): ResumableUploadController {
  const { file, kind, uid, onProgress } = params;
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      promise: Promise.reject(new Error('Selected image exceeds the 25 MB limit.')),
      pause: () => false,
      resume: () => false,
      cancel: () => false,
    };
  }

  let activeDelegate: ResumableUploadController | null = null;
  let canceled = false;

  const promise = (async (): Promise<UploadResult> => {
    const compressed = await compressImageForWeb(
      file,
      kind === 'avatar'
        ? { maxWidth: 512, maxHeight: 512, quality: 0.88 }
        : { maxWidth: 1280, maxHeight: 480, quality: 0.86 }
    );
    if (canceled) throw new Error('Upload canceled');

    const firebaseReady = await checkFirebaseStorageReady(false);
    if (firebaseReady) {
      const fbPath = `profiles/${sanitizeFilename(uid)}/${kind}_${Date.now()}_${compressed.filename}`;
      const fb = createFirebaseResumableController(
        fbPath,
        compressed.blob,
        compressed.contentType,
        onProgress
      );
      activeDelegate = fb;
      try {
        return await fb.promise;
      } catch {
        cachedStorageReadyResult = { ok: false, bucket: null, checkedAt: Date.now() };
      }
    }

    const persistent = createPermanentFirestoreAssetController({
      folder: kind === 'avatar' ? 'avatars' : 'banners',
      blob: compressed.blob,
      filename: compressed.filename,
      contentType: compressed.contentType,
      onProgress,
    });
    activeDelegate = persistent;
    return await persistent.promise;
  })();

  return {
    promise,
    pause: () => (activeDelegate ? activeDelegate.pause() : false),
    resume: () => (activeDelegate ? activeDelegate.resume() : false),
    cancel: () => {
      canceled = true;
      return activeDelegate ? activeDelegate.cancel() : true;
    },
  };
}

export function startSubtitleUpload(params: {
  file: File;
  movieId: string;
  onProgress?: (info: UploadProgressInfo) => void;
}): ResumableUploadController {
  const { file, movieId, onProgress } = params;
  if (file.size > MAX_SUBTITLE_BYTES) {
    return {
      promise: Promise.reject(new Error('Subtitle file exceeds the 10 MB limit.')),
      pause: () => false,
      resume: () => false,
      cancel: () => false,
    };
  }

  let activeDelegate: ResumableUploadController | null = null;
  let canceled = false;

  const safeName = sanitizeFilename(file.name);
  const isVtt = safeName.endsWith('.vtt');
  const contentType = isVtt ? 'text/vtt' : 'text/plain';

  const promise = (async (): Promise<UploadResult> => {
    // Store compact subtitles in same-origin Firestore hydration so fetch() in the video player never hits Storage CORS
    if (file.size <= MAX_SAME_ORIGIN_SUBTITLE_BYTES) {
      const persistent = createPermanentFirestoreAssetController({
        folder: 'subtitles',
        blob: file,
        filename: safeName,
        contentType,
        onProgress,
      });
      activeDelegate = persistent;
      return await persistent.promise;
    }

    const firebaseReady = await checkFirebaseStorageReady(false);
    if (canceled) throw new Error('Upload canceled');

    if (firebaseReady) {
      const fbPath = `subtitles/${sanitizeFilename(movieId)}/${Date.now()}_${safeName}`;
      const fb = createFirebaseResumableController(
        fbPath,
        file,
        contentType,
        onProgress
      );
      activeDelegate = fb;
      try {
        return await fb.promise;
      } catch {
        cachedStorageReadyResult = { ok: false, bucket: null, checkedAt: Date.now() };
      }
    }

    const persistent = createPermanentFirestoreAssetController({
      folder: 'subtitles',
      blob: file,
      filename: safeName,
      contentType,
      onProgress,
    });
    activeDelegate = persistent;
    return await persistent.promise;
  })();

  return {
    promise,
    pause: () => (activeDelegate ? activeDelegate.pause() : false),
    resume: () => (activeDelegate ? activeDelegate.resume() : false),
    cancel: () => {
      canceled = true;
      return activeDelegate ? activeDelegate.cancel() : true;
    },
  };
}

export async function deleteStorageFile(storagePath?: string): Promise<void> {
  if (!storagePath || !storagePath.trim()) return;
  const trimmed = storagePath.trim();

  if (trimmed.startsWith('firestore:')) {
    const assetId = trimmed.slice('firestore:'.length).trim();
    if (!assetId) return;
    try {
      const assetRef = doc(db, 'media_assets', assetId);
      const snap = await getDoc(assetRef);
      const chunkCount = snap.exists()
        ? Number(snap.data().chunkCount || 0)
        : 0;
      if (chunkCount > 0) {
        const batchSize = 10;
        for (let start = 0; start < chunkCount; start += batchSize) {
          const ops: Promise<void>[] = [];
          for (let i = start; i < Math.min(chunkCount, start + batchSize); i += 1) {
            ops.push(deleteDoc(doc(db, 'media_chunks', `${assetId}_${i}`)).catch(() => {}));
          }
          await Promise.all(ops);
        }
      }
      await deleteDoc(assetRef).catch(() => {});
    } catch (error) {
      console.warn('Firestore media cleanup skipped for', trimmed, error);
    }
    return;
  }

  if (trimmed.startsWith('server:')) {
    const rel = trimmed.slice('server:'.length);
    const [folder, filename] = rel.split('/');
    if (!folder || !filename) return;
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      await fetch(
        `/api/media/file/${encodeURIComponent(folder)}/${encodeURIComponent(
          filename
        )}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    } catch (error) {
      console.warn('Server file cleanup skipped for', trimmed, error);
    }
    return;
  }

  try {
    const fileRef = ref(getActiveStorageInstance(), trimmed);
    await deleteObject(fileRef);
  } catch (error) {
    console.warn('Storage cleanup skipped for', trimmed, error);
  }
}
