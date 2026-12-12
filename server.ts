import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type NextFunction, type Request, type Response } from 'express';

const execFileAsync = promisify(execFile);

const PORT = 3000;
const SUPER_ADMIN_EMAIL = 'akai905149657@gmail.com';
const MEDIA_ROOT = path.resolve(process.cwd(), 'uploads');
const TMP_ROOT = path.resolve(MEDIA_ROOT, '.tmp');
const PERSISTENT_ROOT = path.resolve(MEDIA_ROOT, 'persistent');

type MediaFolder = 'videos' | 'covers' | 'subtitles';

interface FirebaseConfigFile {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

interface VerifiedAdmin {
  uid: string;
  email: string;
}

interface UploadSession {
  uploadId: string;
  uid: string;
  folder: MediaFolder;
  targetFilename: string;
  tempPath: string;
  finalPath: string;
  totalBytes: number;
  bytesWritten: number;
  contentType: string;
  createdAt: number;
}

interface MediaJob {
  jobId: string;
  uid: string;
  status: 'processing' | 'done' | 'error';
  downloadUrl?: string;
  storagePath?: string;
  error?: string;
  createdAt: number;
}

const ALLOWED_FOLDERS = new Set<MediaFolder>(['videos', 'covers', 'subtitles']);
const ALLOWED_EXTENSIONS: Record<MediaFolder, Set<string>> = {
  videos: new Set([
    '.mp4',
    '.m4v',
    '.webm',
    '.mov',
    '.mkv',
    '.avi',
    '.3gp',
    '.flv',
    '.wmv',
    '.ts',
    '.mts',
    '.m2ts',
    '.mpg',
    '.mpeg',
    '.ogv',
  ]),
  covers: new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']),
  subtitles: new Set(['.vtt', '.srt']),
};

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.3gp': 'video/3gpp',
  '.flv': 'video/x-flv',
  '.wmv': 'video/x-ms-wmv',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
  '.ogv': 'video/ogg',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.mts': 'video/mp2t',
  '.m2ts': 'video/mp2t',
  '.mpd': 'application/dash+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
};

const QUALITY_HEIGHT_MAP: Record<string, number> = {
  '144p': 144,
  '240p': 240,
  '360p': 360,
  '480p': 480,
  '720p': 720,
  '1080p': 1080,
  '1440p': 1440,
  '2160p': 2160,
};

const activeUploads = new Map<string, UploadSession>();
const mediaJobs = new Map<string, MediaJob>();
const inFlightQualityJobs = new Map<string, Promise<string>>();
const inFlightHydrations = new Map<
  string,
  Promise<{ fullPath: string; contentType: string } | null>
>();

function loadFirebaseConfig(): FirebaseConfigFile | null {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) return null;
  try {
    const raw = fs.readFileSync(cfgPath, 'utf8');
    return JSON.parse(raw) as FirebaseConfigFile;
  } catch {
    return null;
  }
}

const firebaseConfig = loadFirebaseConfig();

function ensureUploadDirs(): void {
  fs.mkdirSync(TMP_ROOT, { recursive: true });
  fs.mkdirSync(PERSISTENT_ROOT, { recursive: true });
  for (const folder of ALLOWED_FOLDERS) {
    fs.mkdirSync(path.resolve(MEDIA_ROOT, folder), { recursive: true });
  }
}

ensureUploadDirs();

// Periodically purge stale abandoned upload sessions and completed jobs (> 6 hours)
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const [id, session] of activeUploads.entries()) {
    if (session.createdAt < cutoff) {
      activeUploads.delete(id);
      fs.promises.unlink(session.tempPath).catch(() => {});
    }
  }
  for (const [id, job] of mediaJobs.entries()) {
    if (job.createdAt < cutoff) {
      mediaJobs.delete(id);
    }
  }
}, 30 * 60 * 1000).unref();

async function verifyAdminCaller(req: Request): Promise<VerifiedAdmin | null> {
  if (!firebaseConfig?.apiKey || !firebaseConfig?.projectId) {
    return null;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) return null;
    const lookupData = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };

    const account = lookupData.users?.[0];
    if (!account?.localId || !account.email) return null;

    const uid = account.localId;
    const email = account.email.toLowerCase();

    if (email === SUPER_ADMIN_EMAIL.toLowerCase() && account.emailVerified !== false) {
      return { uid, email };
    }

    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const userDocRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseConfig.projectId
      )}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(
        uid
      )}`,
      {
        headers: { Authorization: `Bearer ${idToken}` },
      }
    );

    if (!userDocRes.ok) return null;
    const docData = (await userDocRes.json()) as {
      fields?: {
        role?: { stringValue?: string };
        status?: { stringValue?: string };
      };
    };

    const role = docData.fields?.role?.stringValue;
    const status = docData.fields?.status?.stringValue;
    if ((role === 'admin' || role === 'super_admin') && status === 'active') {
      return { uid, email };
    }
    return null;
  } catch {
    return null;
  }
}

async function requireAdminMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const admin = await verifyAdminCaller(req);
  if (!admin) {
    res.status(403).json({ error: 'Admin authorization required.' });
    return;
  }
  (req as Request & { verifiedAdmin?: VerifiedAdmin }).verifiedAdmin = admin;
  next();
}

function getSafeFileExtension(filename: string, folder: MediaFolder): string {
  const ext = path.extname(String(filename || '')).toLowerCase();
  const allowed = ALLOWED_EXTENSIONS[folder];
  if (allowed.has(ext)) return ext;
  if (folder === 'videos') return '.mp4';
  if (folder === 'covers') return '.jpg';
  return '.vtt';
}

function resolveConfinedMediaPath(
  folder: string,
  filename: string
): { fullPath: string; ext: string } | null {
  if (!ALLOWED_FOLDERS.has(folder as MediaFolder)) return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;

  const baseDir = path.resolve(MEDIA_ROOT, folder);
  const fullPath = path.resolve(baseDir, filename);
  if (!fullPath.startsWith(baseDir + path.sep)) {
    return null;
  }
  return { fullPath, ext: path.extname(filename).toLowerCase() };
}

function resolveConfinedPersistentPath(
  assetId: string,
  filename: string
): { assetDir: string; fullPath: string; tmpPath: string; ext: string } | null {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(assetId)) return null;
  if (!/^[a-zA-Z0-9._-]{1,128}$/.test(filename)) return null;

  const assetDir = path.resolve(PERSISTENT_ROOT, assetId);
  if (!assetDir.startsWith(PERSISTENT_ROOT + path.sep)) return null;

  const fullPath = path.resolve(assetDir, filename);
  if (!fullPath.startsWith(assetDir + path.sep)) return null;

  const tmpName = `${filename}.hydrating-${crypto.randomUUID().slice(0, 8)}`;
  const tmpPath = path.resolve(assetDir, tmpName);
  if (!tmpPath.startsWith(assetDir + path.sep)) return null;

  return { assetDir, fullPath, tmpPath, ext: path.extname(filename).toLowerCase() };
}

async function hydratePersistentAsset(
  assetId: string,
  filename: string
): Promise<{ fullPath: string; contentType: string } | null> {
  const resolved = resolveConfinedPersistentPath(assetId, filename);
  if (!resolved) return null;

  if (fs.existsSync(resolved.fullPath)) {
    return {
      fullPath: resolved.fullPath,
      contentType: MIME_BY_EXT[resolved.ext] || 'application/octet-stream',
    };
  }

  const inflightKey = `${assetId}/${filename}`;
  const existingJob = inFlightHydrations.get(inflightKey);
  if (existingJob) {
    return existingJob;
  }

  const task = (async (): Promise<{ fullPath: string; contentType: string } | null> => {
    if (!firebaseConfig?.projectId) return null;
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(dbId)}/documents`;

    try {
      const metaRes = await fetch(
        `${baseDocUrl}/media_assets/${encodeURIComponent(assetId)}`
      );
      if (!metaRes.ok) return null;
      const metaDoc = (await metaRes.json()) as {
        fields?: {
          chunkCount?: { integerValue?: string; doubleValue?: number };
          contentType?: { stringValue?: string };
        };
      };
      const chunkCount = Number(
        metaDoc.fields?.chunkCount?.integerValue ||
          metaDoc.fields?.chunkCount?.doubleValue ||
          0
      );
      if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 45) {
        return null;
      }

      const contentType =
        metaDoc.fields?.contentType?.stringValue ||
        MIME_BY_EXT[resolved.ext] ||
        'application/octet-stream';

      await fs.promises.mkdir(resolved.assetDir, { recursive: true });
      const handle = await fs.promises.open(resolved.tmpPath, 'w');
      try {
        const batchSize = 6;
        for (let start = 0; start < chunkCount; start += batchSize) {
          const indices: number[] = [];
          for (let i = start; i < Math.min(chunkCount, start + batchSize); i += 1) {
            indices.push(i);
          }
          const buffers = await Promise.all(
            indices.map(async (idx) => {
              const chunkId = `${assetId}_${idx}`;
              const chunkRes = await fetch(
                `${baseDocUrl}/media_chunks/${encodeURIComponent(chunkId)}`
              );
              if (!chunkRes.ok) {
                throw new Error(`Missing chunk ${chunkId}`);
              }
              const chunkDoc = (await chunkRes.json()) as {
                fields?: { data?: { stringValue?: string } };
              };
              const b64 = chunkDoc.fields?.data?.stringValue;
              if (!b64) {
                throw new Error(`Empty chunk ${chunkId}`);
              }
              return Buffer.from(b64, 'base64');
            })
          );
          for (const buf of buffers) {
            await handle.write(buf);
          }
        }
      } finally {
        await handle.close();
      }

      await fs.promises.rename(resolved.tmpPath, resolved.fullPath);
      return { fullPath: resolved.fullPath, contentType };
    } catch {
      await fs.promises.unlink(resolved.tmpPath).catch(() => {});
      return null;
    } finally {
      inFlightHydrations.delete(inflightKey);
    }
  })();

  inFlightHydrations.set(inflightKey, task);
  return task;
}

interface ProbeSummary {
  videoCodec: string | null;
  audioCodec: string | null;
  pixFmt: string | null;
  width: number;
  height: number;
}

async function probeMediaCodecs(filePath: string): Promise<ProbeSummary> {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_type,codec_name,pix_fmt,width,height',
        '-of',
        'json',
        filePath,
      ],
      { timeout: 15000, maxBuffer: 1024 * 1024 }
    );
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{
        codec_type?: string;
        codec_name?: string;
        pix_fmt?: string;
        width?: number;
        height?: number;
      }>;
    };
    const streams = parsed.streams || [];
    const video = streams.find((s) => s.codec_type === 'video');
    const audio = streams.find((s) => s.codec_type === 'audio');
    return {
      videoCodec: video?.codec_name?.toLowerCase() || null,
      audioCodec: audio?.codec_name?.toLowerCase() || null,
      pixFmt: video?.pix_fmt?.toLowerCase() || null,
      width: Number(video?.width || 0),
      height: Number(video?.height || 0),
    };
  } catch {
    return { videoCodec: null, audioCodec: null, pixFmt: null, width: 0, height: 0 };
  }
}

function isStandard8BitYuv420(pixFmt: string | null): boolean {
  return pixFmt === 'yuv420p' || pixFmt === 'yuvj420p';
}

function needsWebTranscodeOrRemux(ext: string, probe: ProbeSummary): boolean {
  if (!probe.videoCodec) return true;
  if (ext === '.webm') {
    const webmVideoOk = probe.videoCodec === 'vp8' || probe.videoCodec === 'vp9';
    const webmAudioOk =
      !probe.audioCodec ||
      probe.audioCodec === 'opus' ||
      probe.audioCodec === 'vorbis';
    return !(webmVideoOk && webmAudioOk);
  }
  if (ext === '.mp4' || ext === '.m4v') {
    const mp4VideoOk =
      probe.videoCodec === 'h264' && isStandard8BitYuv420(probe.pixFmt);
    const mp4AudioOk =
      !probe.audioCodec ||
      probe.audioCodec === 'aac' ||
      probe.audioCodec === 'mp3';
    return !(mp4VideoOk && mp4AudioOk);
  }
  // All other containers (.mov, .mkv, .avi, .3gp, .flv, .wmv, .ts, .mpg, .ogv, etc.)
  return true;
}

async function runVideoCompatibilityJob(params: {
  job: MediaJob;
  sourcePath: string;
  targetMp4Filename: string;
  targetMp4Path: string;
  fallbackFilename: string;
  probe: ProbeSummary;
}): Promise<void> {
  const { job, sourcePath, targetMp4Filename, targetMp4Path, fallbackFilename, probe } = params;

  try {
    const canCopyVideo =
      probe.videoCodec === 'h264' && isStandard8BitYuv420(probe.pixFmt);
    const canCopyAudio = !probe.audioCodec || probe.audioCodec === 'aac';

    const args = ['-y', '-i', sourcePath];
    if (canCopyVideo) {
      args.push('-c:v', 'copy');
    } else {
      args.push(
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '22',
        '-profile:v',
        'main',
        '-level',
        '4.1',
        '-pix_fmt',
        'yuv420p'
      );
    }

    if (!probe.audioCodec) {
      args.push('-an');
    } else if (canCopyAudio) {
      args.push('-c:a', 'copy');
    } else {
      args.push('-c:a', 'aac', '-b:a', '192k', '-ac', '2');
    }

    args.push('-movflags', '+faststart', targetMp4Path);

    await execFileAsync('ffmpeg', args, {
      timeout: 30 * 60 * 1000,
      maxBuffer: 4 * 1024 * 1024,
    });

    await fs.promises.unlink(sourcePath).catch(() => {});

    job.status = 'done';
    job.downloadUrl = `/api/media/file/videos/${targetMp4Filename}`;
    job.storagePath = `server:videos/${targetMp4Filename}`;
  } catch {
    // Keep original file as fallback if transcode fails
    await fs.promises.unlink(targetMp4Path).catch(() => {});
    job.status = 'done';
    job.downloadUrl = `/api/media/file/videos/${fallbackFilename}`;
    job.storagePath = `server:videos/${fallbackFilename}`;
  }
}

async function ensureQualityVariant(
  sourcePath: string,
  sourceFilename: string,
  quality: string,
  targetHeight: number
): Promise<string> {
  const ext = path.extname(sourceFilename);
  const baseName = path.basename(sourceFilename, ext);
  const variantFilename = `${baseName}-q${targetHeight}.mp4`;
  const videosDir = path.resolve(MEDIA_ROOT, 'videos');
  const variantPath = path.resolve(videosDir, variantFilename);
  if (!variantPath.startsWith(videosDir + path.sep)) {
    throw new Error('Invalid quality target path.');
  }

  if (fs.existsSync(variantPath)) {
    return variantPath;
  }

  const jobKey = `${sourceFilename}:${quality}`;
  const existing = inFlightQualityJobs.get(jobKey);
  if (existing) {
    return existing;
  }

  const task = (async () => {
    const tmpOut = `${variantPath}.tmp.mp4`;
    try {
      const probe = await probeMediaCodecs(sourcePath);
      const args = [
        '-y',
        '-i',
        sourcePath,
        '-vf',
        `scale=-2:${targetHeight}`,
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-crf',
        targetHeight >= 1080 ? '22' : '24',
        '-profile:v',
        'main',
        '-pix_fmt',
        'yuv420p',
      ];
      if (!probe.audioCodec) {
        args.push('-an');
      } else {
        args.push('-c:a', 'aac', '-b:a', targetHeight <= 360 ? '96k' : '128k', '-ac', '2');
      }
      args.push('-movflags', '+faststart', tmpOut);

      await execFileAsync('ffmpeg', args, {
        timeout: 15 * 60 * 1000,
        maxBuffer: 4 * 1024 * 1024,
      });
      await fs.promises.rename(tmpOut, variantPath);
      return variantPath;
    } catch (err) {
      await fs.promises.unlink(tmpOut).catch(() => {});
      throw err;
    } finally {
      inFlightQualityJobs.delete(jobKey);
    }
  })();

  inFlightQualityJobs.set(jobKey, task);
  return task;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  const jsonParser = express.json({ limit: '1mb' });
  const rawChunkParser = express.raw({
    type: 'application/octet-stream',
    limit: '8mb',
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Initialize a chunked resumable upload (Admins / Super Admin only)
  app.post(
    '/api/media/init',
    jsonParser,
    requireAdminMiddleware,
    async (req: Request, res: Response) => {
      const admin = (req as Request & { verifiedAdmin: VerifiedAdmin }).verifiedAdmin;
      const folderRaw = String(req.body?.folder || '');
      const filenameRaw = String(req.body?.filename || 'file');
      const totalBytes = Number(req.body?.totalBytes || 0);
      const contentType = String(req.body?.contentType || 'application/octet-stream');

      if (!ALLOWED_FOLDERS.has(folderRaw as MediaFolder)) {
        res.status(400).json({ error: 'Invalid upload folder.' });
        return;
      }
      if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
        res.status(400).json({ error: 'Invalid file size.' });
        return;
      }

      const folder = folderRaw as MediaFolder;
      const ext = getSafeFileExtension(filenameRaw, folder);
      const uploadId = crypto.randomUUID();
      const targetFilename = `${Date.now()}-${uploadId.slice(0, 8)}${ext}`;

      const tempPath = path.resolve(TMP_ROOT, `${uploadId}.part`);
      if (!tempPath.startsWith(TMP_ROOT + path.sep)) {
        res.status(400).json({ error: 'Invalid temp path.' });
        return;
      }

      const folderDir = path.resolve(MEDIA_ROOT, folder);
      const finalPath = path.resolve(folderDir, targetFilename);
      if (!finalPath.startsWith(folderDir + path.sep)) {
        res.status(400).json({ error: 'Invalid target path.' });
        return;
      }

      await fs.promises.writeFile(tempPath, Buffer.alloc(0));

      activeUploads.set(uploadId, {
        uploadId,
        uid: admin.uid,
        folder,
        targetFilename,
        tempPath,
        finalPath,
        totalBytes,
        bytesWritten: 0,
        contentType,
        createdAt: Date.now(),
      });

      res.json({ uploadId });
    }
  );

  // 2. Append / write a binary chunk at exact byte offset (Admins / Super Admin only)
  app.put(
    '/api/media/chunk',
    requireAdminMiddleware,
    rawChunkParser,
    async (req: Request, res: Response) => {
      const admin = (req as Request & { verifiedAdmin: VerifiedAdmin }).verifiedAdmin;
      const uploadId = String(req.query.uploadId || '');
      const offset = Number(req.query.offset ?? 0);

      const session = activeUploads.get(uploadId);
      if (!session || session.uid !== admin.uid) {
        res.status(404).json({ error: 'Upload session not found.' });
        return;
      }
      if (!Number.isInteger(offset) || offset < 0) {
        res.status(400).json({ error: 'Invalid chunk offset.' });
        return;
      }

      const chunk = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (chunk.length === 0) {
        res.status(400).json({ error: 'Empty chunk payload.' });
        return;
      }

      const handle = await fs.promises.open(session.tempPath, 'r+');
      try {
        await handle.write(chunk, 0, chunk.length, offset);
      } finally {
        await handle.close();
      }

      session.bytesWritten = Math.max(session.bytesWritten, offset + chunk.length);
      res.json({ ok: true, bytesWritten: session.bytesWritten });
    }
  );

  // 3. Finalize upload, move into streamable directory, and transcode AVI/MKV/MOV when needed
  app.post(
    '/api/media/complete',
    jsonParser,
    requireAdminMiddleware,
    async (req: Request, res: Response) => {
      const admin = (req as Request & { verifiedAdmin: VerifiedAdmin }).verifiedAdmin;
      const uploadId = String(req.body?.uploadId || '');
      const session = activeUploads.get(uploadId);
      if (!session || session.uid !== admin.uid) {
        res.status(404).json({ error: 'Upload session not found.' });
        return;
      }

      await fs.promises.rename(session.tempPath, session.finalPath);
      activeUploads.delete(uploadId);

      const ext = path.extname(session.targetFilename).toLowerCase();
      if (session.folder === 'videos') {
        const probe = await probeMediaCodecs(session.finalPath);
        if (needsWebTranscodeOrRemux(ext, probe)) {
          const baseName = path.basename(session.targetFilename, ext);
          const targetMp4Filename = `${baseName}-web.mp4`;
          const videosDir = path.resolve(MEDIA_ROOT, 'videos');
          const targetMp4Path = path.resolve(videosDir, targetMp4Filename);

          if (targetMp4Path.startsWith(videosDir + path.sep)) {
            const jobId = crypto.randomUUID();
            const job: MediaJob = {
              jobId,
              uid: admin.uid,
              status: 'processing',
              createdAt: Date.now(),
            };
            mediaJobs.set(jobId, job);

            void runVideoCompatibilityJob({
              job,
              sourcePath: session.finalPath,
              targetMp4Filename,
              targetMp4Path,
              fallbackFilename: session.targetFilename,
              probe,
            });

            res.json({
              processing: true,
              jobId,
              downloadUrl: `/api/media/file/${session.folder}/${session.targetFilename}`,
              storagePath: `server:${session.folder}/${session.targetFilename}`,
            });
            return;
          }
        }
      }

      res.json({
        processing: false,
        downloadUrl: `/api/media/file/${session.folder}/${session.targetFilename}`,
        storagePath: `server:${session.folder}/${session.targetFilename}`,
      });
    }
  );

  // 3b. Poll video transcoding/remuxing job status (Admins / Super Admin only)
  app.get(
    '/api/media/job/:jobId',
    requireAdminMiddleware,
    (req: Request, res: Response) => {
      const admin = (req as Request & { verifiedAdmin: VerifiedAdmin }).verifiedAdmin;
      const jobId = String(req.params.jobId || '');
      const job = mediaJobs.get(jobId);
      if (!job || job.uid !== admin.uid) {
        res.status(404).json({ error: 'Processing job not found.' });
        return;
      }
      res.json({
        status: job.status,
        downloadUrl: job.downloadUrl,
        storagePath: job.storagePath,
        error: job.error,
      });
    }
  );

  // 4. Cancel active upload and clean temp file
  app.delete(
    '/api/media/upload/:uploadId',
    requireAdminMiddleware,
    async (req: Request, res: Response) => {
      const admin = (req as Request & { verifiedAdmin: VerifiedAdmin }).verifiedAdmin;
      const uploadId = String(req.params.uploadId || '');
      const session = activeUploads.get(uploadId);
      if (session && session.uid === admin.uid) {
        activeUploads.delete(uploadId);
        await fs.promises.unlink(session.tempPath).catch(() => {});
      }
      res.json({ ok: true });
    }
  );

  // 5. Stream uploaded video, poster, or subtitle file with HTTP Range support
  app.get('/api/media/file/:folder/:filename', (req: Request, res: Response) => {
    const resolved = resolveConfinedMediaPath(
      String(req.params.folder || ''),
      String(req.params.filename || '')
    );
    if (!resolved || !fs.existsSync(resolved.fullPath)) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }

    const mime = MIME_BY_EXT[resolved.ext] || 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    res.sendFile(resolved.fullPath);
  });

  // 5b. Stream or transcode specific quality variant (144p..2160p) for server-hosted videos
  app.get(
    '/api/media/quality/:folder/:filename/:quality',
    async (req: Request, res: Response) => {
      const folder = String(req.params.folder || '');
      const filename = String(req.params.filename || '');
      const quality = String(req.params.quality || '').toLowerCase();
      const targetHeight = QUALITY_HEIGHT_MAP[quality];

      if (folder !== 'videos' || !targetHeight) {
        res.status(400).json({ error: 'Invalid quality request.' });
        return;
      }

      const resolved = resolveConfinedMediaPath(folder, filename);
      if (!resolved || !fs.existsSync(resolved.fullPath)) {
        res.status(404).json({ error: 'Media file not found.' });
        return;
      }

      try {
        const variantPath = await ensureQualityVariant(
          resolved.fullPath,
          filename,
          quality,
          targetHeight
        );
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Cache-Control', 'public, max-age=31536000');
        res.sendFile(variantPath);
      } catch {
        res.setHeader('Content-Type', MIME_BY_EXT[resolved.ext] || 'video/mp4');
        res.sendFile(resolved.fullPath);
      }
    }
  );

  // 5c. Stream permanent Firestore-backed asset (hydrates local cache transparently on restart)
  app.get(
    '/api/media/persistent/:assetId/:filename',
    async (req: Request, res: Response) => {
      const assetId = String(req.params.assetId || '');
      const filename = String(req.params.filename || '');
      const hydrated = await hydratePersistentAsset(assetId, filename);
      if (!hydrated) {
        res.status(404).json({ error: 'Persistent media file not found.' });
        return;
      }
      res.setHeader('Content-Type', hydrated.contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      res.sendFile(hydrated.fullPath);
    }
  );

  // 5d. Stream or transcode quality variant (144p..2160p) for permanent Firestore-backed videos
  app.get(
    '/api/media/persistent-quality/:assetId/:filename/:quality',
    async (req: Request, res: Response) => {
      const assetId = String(req.params.assetId || '');
      const filename = String(req.params.filename || '');
      const quality = String(req.params.quality || '').toLowerCase();
      const targetHeight = QUALITY_HEIGHT_MAP[quality];

      if (!targetHeight) {
        res.status(400).json({ error: 'Invalid quality request.' });
        return;
      }

      const hydrated = await hydratePersistentAsset(assetId, filename);
      if (!hydrated) {
        res.status(404).json({ error: 'Persistent media file not found.' });
        return;
      }

      try {
        const variantPath = await ensureQualityVariant(
          hydrated.fullPath,
          `${assetId}-${filename}`,
          quality,
          targetHeight
        );
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Cache-Control', 'public, max-age=31536000');
        res.sendFile(variantPath);
      } catch {
        res.setHeader('Content-Type', hydrated.contentType);
        res.sendFile(hydrated.fullPath);
      }
    }
  );

  // 6. Delete uploaded media file (Admins / Super Admin only)
  app.delete(
    '/api/media/file/:folder/:filename',
    requireAdminMiddleware,
    async (req: Request, res: Response) => {
      const resolved = resolveConfinedMediaPath(
        String(req.params.folder || ''),
        String(req.params.filename || '')
      );
      if (!resolved) {
        res.status(400).json({ error: 'Invalid file reference.' });
        return;
      }
      await fs.promises.unlink(resolved.fullPath).catch(() => {});
      res.json({ ok: true });
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KP Movies server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
