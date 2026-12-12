import * as dashjs from 'dashjs';
import Hls from 'hls.js';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Captions,
  Check,
  Gauge,
  Keyboard,
  Lock,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Proportions,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { Movie, QualityKey, SubtitleTrack } from '../types';

interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

interface AdaptiveLevel {
  index: number;
  height: number;
  label: string;
}

interface CinematicVideoPlayerProps {
  movie: Movie;
  initialPositionSeconds?: number;
  savedResumeSeconds?: number;
  initialQuality?: QualityKey;
  autoPlayOnOpen?: boolean;
  fullscreenOverlay?: boolean;
  theaterMode?: boolean;
  onToggleTheaterMode?: () => void;
  onClosePlayer?: () => void;
  onFirstPlay: () => void;
  onProgressSave: (position: number, duration: number, completed: boolean) => void;
  onTimeChange?: (position: number) => void;
  onEnded?: () => void;
}

const PREFERRED_QUALITY_STORAGE_KEY = 'kp_preferred_quality';
const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const QUALITY_ORDER: QualityKey[] = [
  'auto',
  '2160p',
  '1440p',
  '1080p',
  '720p',
  '480p',
  '360p',
  '240p',
  '144p',
];

function isValidQualityKey(value: string | null | undefined): value is QualityKey {
  return Boolean(value && QUALITY_ORDER.includes(value as QualityKey));
}

function readStoredPreferredQuality(fallback: QualityKey): QualityKey {
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(PREFERRED_QUALITY_STORAGE_KEY);
    if (isValidQualityKey(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

function persistPreferredQuality(quality: QualityKey): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFERRED_QUALITY_STORAGE_KEY, quality);
  } catch {
    // Ignore storage access errors
  }
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseTimestamp(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  if (parts.length === 2) {
    return Number(parts[0]) * 60 + Number(parts[1]);
  }
  return Number(cleaned) || 0;
}

function stripCueMarkup(line: string): string {
  return line.replace(/<[^>]*>/g, '').trim();
}

/**
 * Supports both WebVTT (.vtt) and SubRip (.srt) subtitle files.
 */
function parseSubtitles(rawText: string): SubtitleCue[] {
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r/g, '');
  const lines = normalized.split('\n');
  const cues: SubtitleCue[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.includes('-->')) {
      const [startRaw, endRaw] = line.split('-->');
      const start = parseTimestamp(startRaw);
      const end = parseTimestamp(endRaw.trim().split(/\s+/)[0]);
      i += 1;
      const textLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== '') {
        const clean = stripCueMarkup(lines[i]);
        if (clean) textLines.push(clean);
        i += 1;
      }
      if (textLines.length > 0 && Number.isFinite(start) && Number.isFinite(end)) {
        cues.push({ start, end, text: textLines.join('\n') });
      }
    }
    i += 1;
  }
  return cues;
}

function getHeightLabel(height: number, tPlayer: ReturnType<typeof useLanguage>['t']['player']): string {
  if (height >= 2160) return tPlayer.quality2160p;
  if (height >= 1440) return tPlayer.quality1440p;
  if (height >= 1080) return tPlayer.quality1080p;
  if (height >= 720) return tPlayer.quality720p;
  if (height >= 480) return tPlayer.quality480p;
  if (height >= 360) return tPlayer.quality360p;
  if (height >= 240) return tPlayer.quality240p;
  if (height > 0) return `${height}p`;
  return tPlayer.qualityAuto;
}

function getQualityKeyLabel(
  q: QualityKey,
  tPlayer: ReturnType<typeof useLanguage>['t']['player']
): string {
  switch (q) {
    case 'auto':
      return tPlayer.qualityAuto;
    case '144p':
      return tPlayer.quality144p;
    case '240p':
      return tPlayer.quality240p;
    case '360p':
      return tPlayer.quality360p;
    case '480p':
      return tPlayer.quality480p;
    case '720p':
      return tPlayer.quality720p;
    case '1080p':
      return tPlayer.quality1080p;
    case '1440p':
      return tPlayer.quality1440p;
    case '2160p':
      return tPlayer.quality2160p;
  }
}

export function CinematicVideoPlayer({
  movie,
  initialPositionSeconds = 0,
  savedResumeSeconds = 0,
  initialQuality = 'auto',
  autoPlayOnOpen = true,
  fullscreenOverlay = false,
  theaterMode = false,
  onToggleTheaterMode,
  onClosePlayer,
  onFirstPlay,
  onProgressSave,
  onTimeChange,
  onEnded,
}: CinematicVideoPlayerProps) {
  const { language, t } = useLanguage();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const seekTrackRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<dashjs.MediaPlayerClass | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const gestureTimerRef = useRef<number | null>(null);
  const lastSavedPosRef = useRef<number>(0);
  const pendingSeekRef = useRef<number | null>(null);
  const resumeAutoPlayRef = useRef<boolean>(autoPlayOnOpen);
  const firstPlayTriggeredRef = useRef<boolean>(false);
  const playbackRateRef = useRef<number>(1);
  const isScrubbingRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [streamErrorMessage, setStreamErrorMessage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(0.95);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [selectedQuality, setSelectedQuality] = useState<QualityKey>(() =>
    readStoredPreferredQuality(initialQuality)
  );
  const [adaptiveLevels, setAdaptiveLevels] = useState<AdaptiveLevel[]>([]);
  const [selectedAdaptiveLevel, setSelectedAdaptiveLevel] = useState<number>(-1);
  const [selectedSubtitle, setSelectedSubtitle] = useState<string>(
    movie.subtitleUrl ? 'primary' : 'off'
  );
  const [activeCues, setActiveCues] = useState<SubtitleCue[]>([]);
  type ScreenSizeMode =
    | 'fill'
    | 'fit'
    | 'stretch'
    | 'zoom'
    | '16:9'
    | '4:3'
    | '21:9';

  const [controlsVisible, setControlsVisible] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [isViewportPortrait, setIsViewportPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [videoScaleMode, setVideoScaleMode] = useState<ScreenSizeMode>('fill');
  const [settingsPanel, setSettingsPanel] = useState<
    'none' | 'speed' | 'quality' | 'subtitles' | 'volume' | 'size' | 'shortcuts'
  >('none');
  const [hoverSeek, setHoverSeek] = useState<{
    time: number;
    pct: number;
  } | null>(null);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [resumedBanner, setResumedBanner] = useState<string | null>(null);
  const [gestureHud, setGestureHud] = useState<string | null>(null);

  const lastTouchEndTimeRef = useRef<number>(0);
  const wasTouchGestureRef = useRef<boolean>(false);
  const didDoubleTapRef = useRef<boolean>(false);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    startMediaTime: number;
    startVolume: number;
    mode: 'none' | 'seek' | 'volume';
  } | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);

  const isFullscreen = isNativeFullscreen || isPseudoFullscreen || fullscreenOverlay;
  const isRotatedLandscape = isFullscreen && isViewportPortrait;
  const isExpandedUi = isFullscreen;

  const displayTitle =
    language === 'so' && movie.titleSo ? movie.titleSo : movie.title;

  const pipSupported =
    typeof document !== 'undefined' &&
    Boolean(
      (document as Document & { pictureInPictureEnabled?: boolean })
        .pictureInPictureEnabled
    );

  const serverVideoInfo = useMemo(() => {
    const baseUrl = movie.qualityUrls?.auto || movie.videoUrl || '';
    const persistentMatch = baseUrl.match(
      /\/api\/media\/persistent\/([a-zA-Z0-9_-]+)\/([^?#]+)/
    );
    if (persistentMatch?.[1] && persistentMatch?.[2]) {
      return {
        kind: 'persistent' as const,
        assetId: decodeURIComponent(persistentMatch[1]),
        filename: decodeURIComponent(persistentMatch[2]),
      };
    }
    const fileMatch = baseUrl.match(/\/api\/media\/file\/videos\/([^?#]+)/);
    if (fileMatch?.[1]) {
      return {
        kind: 'server' as const,
        filename: decodeURIComponent(fileMatch[1]),
      };
    }
    return null;
  }, [movie.qualityUrls, movie.videoUrl]);

  const availableQualities = useMemo<QualityKey[]>(() => {
    if (serverVideoInfo) {
      return [...QUALITY_ORDER];
    }
    const map = movie.qualityUrls || {};
    const found = QUALITY_ORDER.filter((q) => q === 'auto' || Boolean(map[q]));
    return found.length > 0 ? found : ['auto'];
  }, [movie.qualityUrls, serverVideoInfo]);

  const availableSubtitles = useMemo<SubtitleTrack[]>(() => {
    const list: SubtitleTrack[] = [];
    if (movie.subtitleUrl) {
      list.push({
        lang: 'primary',
        label: movie.subtitleLabel?.trim() || t.player.subtitles,
        url: movie.subtitleUrl,
      });
    }
    return list;
  }, [movie.subtitleLabel, movie.subtitleUrl, t.player.subtitles]);

  const activeStreamUrl = useMemo(() => {
    const map = movie.qualityUrls || {};
    if (selectedQuality !== 'auto' && map[selectedQuality]) {
      return map[selectedQuality] as string;
    }
    if (selectedQuality !== 'auto' && serverVideoInfo) {
      if (serverVideoInfo.kind === 'persistent') {
        return `/api/media/persistent-quality/${encodeURIComponent(
          serverVideoInfo.assetId
        )}/${encodeURIComponent(serverVideoInfo.filename)}/${selectedQuality}`;
      }
      return `/api/media/quality/videos/${encodeURIComponent(
        serverVideoInfo.filename
      )}/${selectedQuality}`;
    }
    return map.auto || movie.videoUrl;
  }, [movie.qualityUrls, movie.videoUrl, selectedQuality, serverVideoInfo]);

  const showGestureHud = useCallback((label: string) => {
    setGestureHud(label);
    if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = window.setTimeout(() => setGestureHud(null), 950);
  }, []);

  const scheduleAutoHide = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    if (isPlaying && settingsPanel === 'none' && !isScrubbingRef.current) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3200);
    }
  }, [isPlaying, settingsPanel]);

  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  useEffect(() => {
    scheduleAutoHide();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [scheduleAutoHide]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    const video = videoRef.current;
    if (video) {
      video.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Reset state when switching movies or initial playback position changes intentionally
  useEffect(() => {
    firstPlayTriggeredRef.current = false;
    resumeAutoPlayRef.current = autoPlayOnOpen;
    setStreamErrorMessage(null);
    setIsBuffering(true);
    setSettingsPanel('none');
    const preferred = readStoredPreferredQuality(initialQuality);
    setSelectedQuality(preferred);
    setSelectedAdaptiveLevel(-1);
    setAdaptiveLevels([]);
    setSelectedSubtitle(movie.subtitleUrl ? 'primary' : 'off');
    setCurrentTime(initialPositionSeconds > 5 ? initialPositionSeconds : 0);
    lastSavedPosRef.current = initialPositionSeconds;

    if (initialPositionSeconds > 5) {
      pendingSeekRef.current = initialPositionSeconds;
      setResumedBanner(
        `${t.player.resumedFrom} ${formatTime(initialPositionSeconds)}`
      );
      const timer = window.setTimeout(() => setResumedBanner(null), 5000);
      return () => window.clearTimeout(timer);
    }
    pendingSeekRef.current = null;
    setResumedBanner(null);
  }, [
    movie.id,
    movie.subtitleUrl,
    initialPositionSeconds,
    initialQuality,
    autoPlayOnOpen,
    t.player.resumedFrom,
  ]);

  const applyPendingSeek = useCallback(() => {
    const video = videoRef.current;
    if (!video || pendingSeekRef.current === null) return;
    const target = pendingSeekRef.current;
    const maxDur = Number.isFinite(video.duration) && video.duration > 0
      ? video.duration
      : Infinity;
    if (target < maxDur - 2 && target >= 0) {
      try {
        video.currentTime = target;
        setCurrentTime(target);
      } catch {
        return;
      }
      if (Math.abs(video.currentTime - target) <= 2 || video.readyState >= 2) {
        pendingSeekRef.current = null;
      }
    } else {
      pendingSeekRef.current = null;
    }
  }, []);

  const destroyAdaptiveEngines = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (dashRef.current) {
      try {
        dashRef.current.reset();
      } catch {
        // Ignore dash reset error
      }
      dashRef.current = null;
    }
  }, []);

  const mapMediaErrorToMessage = useCallback(
    (code?: number): string => {
      if (code === 2) return t.player.errorNetwork;
      if (code === 3 || code === 4) return t.player.errorFormat;
      if (code === 1) return t.player.errorAborted;
      return t.player.streamError;
    },
    [t.player.errorAborted, t.player.errorFormat, t.player.errorNetwork, t.player.streamError]
  );

  // Attach MP4 / MKV / MOV / WebM / AVI or adaptive HLS (.m3u8) / DASH (.mpd) stream
  const loadStream = useCallback(() => {
    const video = videoRef.current;
    if (!video || !activeStreamUrl) return;

    setStreamErrorMessage(null);
    setIsBuffering(true);
    destroyAdaptiveEngines();

    const lowerUrl = activeStreamUrl.toLowerCase();
    const isHls =
      lowerUrl.includes('.m3u8') ||
      lowerUrl.includes('application/vnd.apple.mpegurl');
    const isDash =
      lowerUrl.includes('.mpd') || lowerUrl.includes('application/dash+xml');

    const storedPreferred = readStoredPreferredQuality(selectedQuality);
    const preferredHeight =
      storedPreferred !== 'auto'
        ? Number.parseInt(storedPreferred.replace('p', ''), 10)
        : 0;

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hlsRef.current = hls;
      hls.loadSource(activeStreamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        const levels: AdaptiveLevel[] = data.levels
          .map((lvl, idx) => ({
            index: idx,
            height: lvl.height || 0,
            label: lvl.height
              ? getHeightLabel(lvl.height, t.player)
              : `Stream ${idx + 1}`,
          }))
          .sort((a, b) => b.height - a.height);

        setAdaptiveLevels(levels);

        if (preferredHeight > 0) {
          const match = levels.find((l) => l.height === preferredHeight);
          if (match) {
            hls.currentLevel = match.index;
            setSelectedAdaptiveLevel(match.index);
          } else {
            hls.currentLevel = -1;
            setSelectedAdaptiveLevel(-1);
          }
        } else {
          hls.currentLevel = -1;
          setSelectedAdaptiveLevel(-1);
        }

        video.playbackRate = playbackRateRef.current;
        setIsBuffering(false);
        applyPendingSeek();
        if (resumeAutoPlayRef.current) {
          void video.play().catch(() => {
            setIsBuffering(false);
            setIsPlaying(false);
          });
        }
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            setStreamErrorMessage(t.player.errorNetwork);
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            setStreamErrorMessage(t.player.errorFormat);
          } else {
            setStreamErrorMessage(t.player.streamError);
          }
          setIsBuffering(false);
        }
      });
    } else if (isDash) {
      const player = dashjs.MediaPlayer().create();
      dashRef.current = player;
      player.updateSettings({
        streaming: {
          abr: {
            autoSwitchBitrate: { video: true, audio: true },
          },
        },
      });
      player.initialize(video, activeStreamUrl, false);

      player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
        const reps = player.getRepresentationsByType('video') || [];
        const levels: AdaptiveLevel[] = reps
          .map((rep, idx) => {
            const height = rep.height || 0;
            return {
              index: idx,
              height,
              label: height
                ? getHeightLabel(height, t.player)
                : rep.bandwidth
                  ? `${Math.round(rep.bandwidth / 1000)} kbps`
                  : `Stream ${idx + 1}`,
            };
          })
          .sort((a, b) => b.height - a.height);

        setAdaptiveLevels(levels);

        if (preferredHeight > 0) {
          const match = levels.find((l) => l.height === preferredHeight);
          if (match) {
            player.updateSettings({
              streaming: { abr: { autoSwitchBitrate: { video: false } } },
            });
            player.setRepresentationForTypeByIndex('video', match.index, true);
            setSelectedAdaptiveLevel(match.index);
          } else {
            setSelectedAdaptiveLevel(-1);
          }
        } else {
          setSelectedAdaptiveLevel(-1);
        }

        video.playbackRate = playbackRateRef.current;
        setIsBuffering(false);
        applyPendingSeek();
        if (resumeAutoPlayRef.current) {
          void video.play().catch(() => {
            setIsBuffering(false);
            setIsPlaying(false);
          });
        }
      });

      player.on(dashjs.MediaPlayer.events.ERROR, (evt) => {
        const err = evt as { error?: { code?: number } };
        if (err?.error?.code === 25 || err?.error?.code === 27) {
          setStreamErrorMessage(t.player.errorNetwork);
        } else {
          setStreamErrorMessage(t.player.streamError);
        }
        setIsBuffering(false);
      });
    } else {
      setAdaptiveLevels([]);
      setSelectedAdaptiveLevel(-1);
      video.src = activeStreamUrl;
      video.load();
      video.playbackRate = playbackRateRef.current;
      if (resumeAutoPlayRef.current) {
        void video.play().catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
        });
      }
    }
  }, [
    activeStreamUrl,
    applyPendingSeek,
    destroyAdaptiveEngines,
    selectedQuality,
    t.player,
  ]);

  useEffect(() => {
    loadStream();
    return () => {
      destroyAdaptiveEngines();
    };
  }, [destroyAdaptiveEngines, loadStream]);

  // Load and parse .vtt or .srt subtitle track
  useEffect(() => {
    let active = true;
    async function loadSubs() {
      if (selectedSubtitle === 'off') {
        setActiveCues([]);
        return;
      }
      const track = availableSubtitles.find((tr) => tr.lang === selectedSubtitle);
      if (!track || !track.url) {
        setActiveCues([]);
        return;
      }
      try {
        const res = await fetch(track.url);
        if (res.ok) {
          const text = await res.text();
          const parsed = parseSubtitles(text);
          if (active) setActiveCues(parsed);
          return;
        }
      } catch {
        // Ignore CORS/fetch error on external subtitle URLs
      }
      if (active) setActiveCues([]);
    }
    void loadSubs();
    return () => {
      active = false;
    };
  }, [availableSubtitles, selectedSubtitle]);

  const displayedTime = scrubTime !== null ? scrubTime : currentTime;

  const activeSubtitleText = useMemo(() => {
    if (selectedSubtitle === 'off' || activeCues.length === 0) return '';
    const cue = activeCues.find(
      (c) => displayedTime >= c.start && displayedTime <= c.end
    );
    return cue?.text || '';
  }, [activeCues, displayedTime, selectedSubtitle]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = muted ? 0 : volume;
    video.muted = muted;
  }, [muted, volume]);

  useEffect(() => {
    const syncOrientationState = () => {
      setIsViewportPortrait(window.innerHeight > window.innerWidth);
    };
    const handleFsChange = () => {
      const nativeFs = Boolean(document.fullscreenElement);
      setIsNativeFullscreen(nativeFs);
      syncOrientationState();
      if (!nativeFs) {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        orientation?.unlock?.();
      }
    };
    syncOrientationState();
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('resize', syncOrientationState);
    window.addEventListener('orientationchange', syncOrientationState);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('resize', syncOrientationState);
      window.removeEventListener('orientationchange', syncOrientationState);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const togglePlayPause = useCallback(() => {
    if (isLocked) {
      resetHideTimer();
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      resumeAutoPlayRef.current = true;
      void video.play().catch(() => {
        setIsBuffering(false);
        setIsPlaying(false);
      });
    } else {
      resumeAutoPlayRef.current = false;
      video.pause();
    }
    resetHideTimer();
  }, [isLocked, resetHideTimer]);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      if (isLocked) return;
      const video = videoRef.current;
      if (!video) return;
      const maxDur = video.duration || duration || 0;
      const target = Math.max(0, Math.min(maxDur, video.currentTime + deltaSeconds));
      video.currentTime = target;
      setCurrentTime(target);
      showGestureHud(
        `${deltaSeconds >= 0 ? '+' : ''}${Math.round(deltaSeconds)}s · ${formatTime(target)}`
      );
      resetHideTimer();
    },
    [duration, isLocked, resetHideTimer, showGestureHud]
  );

  const handleRestartMovie = useCallback(() => {
    if (isLocked) return;
    const video = videoRef.current;
    if (!video) return;
    pendingSeekRef.current = null;
    video.currentTime = 0;
    setCurrentTime(0);
    setResumedBanner(null);
    lastSavedPosRef.current = 0;
    onProgressSave(0, video.duration || duration, false);
    resumeAutoPlayRef.current = true;
    void video.play().catch(() => {
      setIsBuffering(false);
      setIsPlaying(false);
    });
    showGestureHud(t.player.restartMovie);
    resetHideTimer();
  }, [duration, isLocked, onProgressSave, resetHideTimer, showGestureHud, t.player.restartMovie]);

  const handleResumeSaved = useCallback(() => {
    if (isLocked || savedResumeSeconds <= 5) return;
    const video = videoRef.current;
    if (!video) return;
    const target = Math.min(video.duration || duration || savedResumeSeconds, savedResumeSeconds);
    video.currentTime = target;
    setCurrentTime(target);
    resumeAutoPlayRef.current = true;
    void video.play().catch(() => {
      setIsBuffering(false);
      setIsPlaying(false);
    });
    showGestureHud(`${t.player.resumedFrom} ${formatTime(target)}`);
    resetHideTimer();
  }, [duration, isLocked, resetHideTimer, savedResumeSeconds, showGestureHud, t.player.resumedFrom]);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    if (!container) return;

    if (isPseudoFullscreen || document.fullscreenElement) {
      setIsPseudoFullscreen(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore fullscreen exit failure
        }
      }
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      orientation?.unlock?.();
      resetHideTimer();
      return;
    }

    let enteredNative = false;
    if (container.requestFullscreen) {
      try {
        await container.requestFullscreen();
        enteredNative = Boolean(document.fullscreenElement);
        setIsNativeFullscreen(enteredNative);
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
        };
        if (orientation?.lock) {
          await orientation.lock('landscape').catch(() => {});
        }
      } catch {
        enteredNative = false;
      }
    }

    if (!enteredNative) {
      setIsPseudoFullscreen(true);
    }
    setIsViewportPortrait(window.innerHeight > window.innerWidth);
    resetHideTimer();
  }, [isPseudoFullscreen, resetHideTimer]);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current as
      | (HTMLVideoElement & {
          requestPictureInPicture?: () => Promise<unknown>;
        })
      | null;
    if (!video || !pipSupported) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP error
    }
  }, [pipSupported]);

  const handleQualityChange = (q: QualityKey) => {
    const video = videoRef.current;
    if (video) {
      pendingSeekRef.current = video.currentTime;
      resumeAutoPlayRef.current = !video.paused && !video.ended;
    }
    persistPreferredQuality(q);
    setSelectedQuality(q);
    setSettingsPanel('none');
    resetHideTimer();
  };

  const handleAdaptiveLevelChange = (levelIndex: number) => {
    setSelectedAdaptiveLevel(levelIndex);
    const level = adaptiveLevels.find((l) => l.index === levelIndex);
    if (level && level.height > 0) {
      const candidate = `${level.height}p`;
      if (isValidQualityKey(candidate)) {
        persistPreferredQuality(candidate);
        setSelectedQuality(candidate);
      }
    } else if (levelIndex === -1) {
      persistPreferredQuality('auto');
      setSelectedQuality('auto');
    }

    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    } else if (dashRef.current) {
      if (levelIndex === -1) {
        dashRef.current.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: true } } },
        });
      } else {
        dashRef.current.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: false } } },
        });
        dashRef.current.setRepresentationForTypeByIndex('video', levelIndex, true);
      }
    }
    setSettingsPanel('none');
    resetHideTimer();
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (isLocked) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
        e.preventDefault();
        seekBy(10);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((prev) => !prev);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === '?') {
        e.preventDefault();
        setControlsVisible(true);
        setSettingsPanel((prev) =>
          prev === 'shortcuts' ? 'none' : 'shortcuts'
        );
      } else if (e.key === 'Escape') {
        if (settingsPanel !== 'none') {
          setSettingsPanel('none');
        } else if (isPseudoFullscreen) {
          setIsPseudoFullscreen(false);
        } else if (onClosePlayer && !document.fullscreenElement) {
          onClosePlayer();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    isLocked,
    isPseudoFullscreen,
    onClosePlayer,
    seekBy,
    settingsPanel,
    toggleFullscreen,
    togglePlayPause,
  ]);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    setDuration(video.duration || 0);
    video.playbackRate = playbackRateRef.current;
    if (video.readyState >= 2 || video.paused) {
      setIsBuffering(false);
    }
    applyPendingSeek();
  };

  const handleCanPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRateRef.current;
    applyPendingSeek();
    setIsBuffering(false);
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || isScrubbingRef.current) return;
    setIsBuffering(false);
    const pos = video.currentTime;
    const dur = video.duration || 0;
    setCurrentTime(pos);
    onTimeChange?.(pos);
    if (video.buffered.length > 0) {
      setBufferedEnd(video.buffered.end(video.buffered.length - 1));
    }
    if (Math.abs(pos - lastSavedPosRef.current) >= 10) {
      lastSavedPosRef.current = pos;
      const completed = dur > 0 && pos / dur >= 0.94;
      onProgressSave(pos, dur, completed);
    }
  };

  const handleVideoPlay = () => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = playbackRateRef.current;
      if (video.readyState >= 3) {
        setIsBuffering(false);
      }
    }
    setIsPlaying(true);
    if (!firstPlayTriggeredRef.current) {
      firstPlayTriggeredRef.current = true;
      onFirstPlay();
    }
  };

  const handleVideoPause = () => {
    setIsPlaying(false);
    setIsBuffering(false);
    setControlsVisible(true);
    const video = videoRef.current;
    if (video && video.currentTime > 1) {
      lastSavedPosRef.current = video.currentTime;
      const dur = video.duration || 0;
      onProgressSave(
        video.currentTime,
        dur,
        dur > 0 && video.currentTime / dur >= 0.94
      );
    }
  };

  const handleVideoEnded = () => {
    setIsPlaying(false);
    setControlsVisible(true);
    const video = videoRef.current;
    const dur = video?.duration || duration || 0;
    onProgressSave(dur, dur, true);
    onEnded?.();
  };

  // Accurate Mouse + Touch Pointer Scrubbing (supports 90deg rotated landscape mode)
  const computeSeekFromPointer = useCallback(
    (clientX: number, clientY: number): { target: number; pct: number } => {
      const track = seekTrackRef.current;
      if (!track || duration <= 0) return { target: 0, pct: 0 };
      const rect = track.getBoundingClientRect();
      const rawPct = isRotatedLandscape
        ? (clientY - rect.top) / Math.max(1, rect.height)
        : (clientX - rect.left) / Math.max(1, rect.width);
      const pct = Math.max(0, Math.min(1, rawPct));
      return { target: pct * duration, pct: pct * 100 };
    },
    [duration, isRotatedLandscape]
  );

  const handleSeekPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isLocked || duration <= 0) return;
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { target, pct } = computeSeekFromPointer(e.clientX, e.clientY);
    setScrubTime(target);
    setHoverSeek({ time: target, pct });
    resetHideTimer();
  };

  const handleSeekPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isLocked || duration <= 0) return;
    const { target, pct } = computeSeekFromPointer(e.clientX, e.clientY);
    setHoverSeek({ time: target, pct });
    if (isScrubbingRef.current) {
      setScrubTime(target);
    }
  };

  const handleSeekPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
    const { target } = computeSeekFromPointer(e.clientX, e.clientY);
    if (videoRef.current && duration > 0) {
      videoRef.current.currentTime = target;
    }
    setCurrentTime(target);
    setScrubTime(null);
    resetHideTimer();
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    lastTouchEndTimeRef.current = Date.now();
    wasTouchGestureRef.current = false;
    didDoubleTapRef.current = false;

    if (isLocked || e.touches.length !== 1) return;
    if (isScrubbingRef.current) return;
    const touch = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    const visualRelX = isRotatedLandscape
      ? touch.clientY - rect.top
      : touch.clientX - rect.left;
    const visualWidth = isRotatedLandscape ? rect.height : rect.width;
    const side = visualRelX < visualWidth / 2 ? 'left' : 'right';
    const now = Date.now();

    if (
      lastTapRef.current &&
      now - lastTapRef.current.time < 260 &&
      lastTapRef.current.side === side
    ) {
      didDoubleTapRef.current = true;
      seekBy(side === 'left' ? -10 : 10);
      lastTapRef.current = null;
      return;
    }
    lastTapRef.current = { time: now, side };

    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      startMediaTime: currentTime,
      startVolume: volume,
      mode: 'none',
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (isLocked || isScrubbingRef.current || !touchStartRef.current || e.touches.length !== 1) {
      return;
    }
    const touch = e.touches[0];
    const rawDx = touch.clientX - touchStartRef.current.x;
    const rawDy = touch.clientY - touchStartRef.current.y;
    const rect = e.currentTarget.getBoundingClientRect();

    const vDx = isRotatedLandscape ? rawDy : rawDx;
    const vDy = isRotatedLandscape ? -rawDx : rawDy;
    const visualWidth = isRotatedLandscape ? rect.height : rect.width;
    const visualHeight = isRotatedLandscape ? rect.width : rect.height;
    const startVisualX = isRotatedLandscape
      ? touchStartRef.current.y - rect.top
      : touchStartRef.current.x - rect.left;

    if (touchStartRef.current.mode === 'none') {
      if (Math.abs(vDx) > 24 && Math.abs(vDx) > Math.abs(vDy)) {
        touchStartRef.current.mode = 'seek';
        wasTouchGestureRef.current = true;
      } else if (
        Math.abs(vDy) > 24 &&
        Math.abs(vDy) > Math.abs(vDx) &&
        startVisualX > visualWidth * 0.55
      ) {
        touchStartRef.current.mode = 'volume';
        wasTouchGestureRef.current = true;
      }
    }

    if (touchStartRef.current.mode === 'seek' && duration > 0) {
      const deltaSeconds = (vDx / Math.max(1, visualWidth)) * 90;
      const target = Math.max(
        0,
        Math.min(duration, touchStartRef.current.startMediaTime + deltaSeconds)
      );
      if (videoRef.current) videoRef.current.currentTime = target;
      setCurrentTime(target);
      showGestureHud(`${t.player.swipeSeekHint}: ${formatTime(target)}`);
    } else if (touchStartRef.current.mode === 'volume') {
      const nextVol = Math.max(
        0,
        Math.min(1, touchStartRef.current.startVolume - vDy / (Math.max(1, visualHeight) * 0.7))
      );
      setMuted(false);
      setVolume(nextVol);
      showGestureHud(`${t.player.swipeVolumeHint}: ${Math.round(nextVol * 100)}%`);
    }
  };

  const handleTouchEnd = () => {
    lastTouchEndTimeRef.current = Date.now();
    touchStartRef.current = null;
  };

  const handleBackdropTap = () => {
    if (wasTouchGestureRef.current) {
      wasTouchGestureRef.current = false;
      return;
    }
    if (didDoubleTapRef.current) {
      didDoubleTapRef.current = false;
      return;
    }
    if (settingsPanel !== 'none') {
      setSettingsPanel('none');
      scheduleAutoHide();
      return;
    }
    if (isLocked) {
      setControlsVisible((prev) => {
        const next = !prev;
        if (next) {
          if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = window.setTimeout(() => {
            setControlsVisible(false);
          }, 2600);
        } else if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
        }
        return next;
      });
      return;
    }

    const isTouchInteraction =
      Date.now() - lastTouchEndTimeRef.current < 700 ||
      (typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768));

    if (isTouchInteraction) {
      setControlsVisible((prev) => {
        const next = !prev;
        if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
        if (next && isPlaying) {
          hideTimerRef.current = window.setTimeout(() => {
            setControlsVisible(false);
          }, 3200);
        }
        return next;
      });
    } else {
      togglePlayPause();
    }
  };

  const progressPct =
    duration > 0 ? Math.min(100, (displayedTime / duration) * 100) : 0;
  const bufferedPct =
    duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  const qualityBadgeLabel =
    adaptiveLevels.length > 0
      ? selectedAdaptiveLevel === -1
        ? t.player.qualityAuto
        : adaptiveLevels.find((l) => l.index === selectedAdaptiveLevel)?.label ||
          t.player.qualityAuto
      : getQualityKeyLabel(selectedQuality, t.player);

  const wrapperClassName = isFullscreen
    ? 'fixed inset-0 z-[100] bg-black flex items-center justify-center select-none overflow-hidden w-screen h-[100dvh]'
    : theaterMode
      ? 'relative w-full aspect-video max-h-[82vh] bg-black flex items-center justify-center overflow-hidden select-none rounded-none sm:rounded-2xl border-y sm:border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
      : 'relative -mx-3 sm:mx-0 w-[calc(100%+1.5rem)] sm:w-full aspect-video bg-black flex items-center justify-center overflow-hidden select-none rounded-none sm:rounded-2xl border-y sm:border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.75)]';

  const stageClassName = isRotatedLandscape
    ? 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 w-[100dvh] h-[100dvw] bg-black flex items-center justify-center overflow-hidden select-none touch-none'
    : `relative w-full h-full bg-black flex items-center justify-center overflow-hidden select-none ${
        isFullscreen ? 'touch-none' : ''
      }`;

  const videoSizeClass = useMemo(() => {
    switch (videoScaleMode) {
      case 'fit':
        return 'w-full h-full object-contain';
      case 'stretch':
        return 'w-full h-full object-fill';
      case 'zoom':
        return 'w-full h-full object-cover scale-[1.18]';
      case '16:9':
        return 'w-full max-h-full aspect-video object-cover mx-auto my-auto';
      case '4:3':
        return 'h-full max-w-full aspect-[4/3] object-cover mx-auto my-auto';
      case '21:9':
        return 'w-full max-h-full aspect-[21/9] object-cover mx-auto my-auto';
      case 'fill':
      default:
        return 'w-full h-full object-cover';
    }
  }, [videoScaleMode]);

  const sizeOptions: Array<{ id: ScreenSizeMode; label: string }> = [
    { id: 'fill', label: t.player.sizeFill },
    { id: 'fit', label: t.player.sizeFit },
    { id: 'stretch', label: t.player.sizeStretch },
    { id: 'zoom', label: t.player.sizeZoom },
    { id: '16:9', label: t.player.size16x9 },
    { id: '4:3', label: t.player.size4x3 },
    { id: '21:9', label: t.player.size21x9 },
  ];

  return (
    <div ref={containerRef} className={wrapperClassName}>
      <div
        onMouseMove={() => {
          if (Date.now() - lastTouchEndTimeRef.current < 700) return;
          resetHideTimer();
        }}
        onMouseLeave={() => {
          if (isPlaying && settingsPanel === 'none' && !isScrubbingRef.current) {
            setControlsVisible(false);
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleBackdropTap}
        className={stageClassName}
      >
      <video
        ref={videoRef}
        poster={movie.bannerImage || movie.coverImage}
        playsInline
        preload="auto"
        onLoadedMetadata={handleLoadedMetadata}
        onLoadedData={() => setIsBuffering(false)}
        onCanPlay={handleCanPlay}
        onCanPlayThrough={() => setIsBuffering(false)}
        onSeeked={() => setIsBuffering(false)}
        onTimeUpdate={handleTimeUpdate}
        onPlay={handleVideoPlay}
        onPause={handleVideoPause}
        onEnded={handleVideoEnded}
        onWaiting={(e) => {
          const vid = e.currentTarget;
          if (!vid.paused && !vid.ended && vid.readyState < 3) {
            setIsBuffering(true);
          }
        }}
        onPlaying={() => setIsBuffering(false)}
        onError={(e) => {
          const code = e.currentTarget.error?.code;
          if (selectedQuality !== 'auto') {
            if (videoRef.current) {
              pendingSeekRef.current = videoRef.current.currentTime;
            }
            persistPreferredQuality('auto');
            setSelectedQuality('auto');
            showGestureHud(t.player.qualityAuto);
            return;
          }
          setIsBuffering(false);
          if (activeStreamUrl.startsWith('/api/media/')) {
            void fetch(activeStreamUrl, { method: 'HEAD' })
              .then((res) => {
                if (res.status === 404) {
                  setStreamErrorMessage(t.player.errorNotFound);
                } else {
                  setStreamErrorMessage(mapMediaErrorToMessage(code));
                }
              })
              .catch(() => {
                setStreamErrorMessage(mapMediaErrorToMessage(code));
              });
          } else {
            setStreamErrorMessage(mapMediaErrorToMessage(code));
          }
        }}
        className={`bg-black cursor-pointer transition-all duration-200 ${videoSizeClass}`}
      />

      {/* Subtitle Overlay */}
      {activeSubtitleText && (
        <div
          className={`pointer-events-none absolute inset-x-4 flex justify-center transition-all duration-200 z-20 ${
            controlsVisible && !isLocked
              ? 'bottom-28 sm:bottom-32'
              : 'bottom-6 sm:bottom-10'
          }`}
        >
          <p className="max-w-2xl text-center px-4 py-1.5 rounded-lg bg-black/82 text-white text-sm sm:text-base font-medium leading-snug shadow-xl whitespace-pre-line border border-white/10">
            {activeSubtitleText}
          </p>
        </div>
      )}

      {/* Resumed Playback Quick Notice */}
      {resumedBanner && !isLocked && (
        <div
          className={`${
            isExpandedUi ? 'flex' : 'hidden sm:flex'
          } absolute top-16 left-4 z-30 items-center gap-3 px-3.5 py-2 rounded-lg bg-black/90 backdrop-blur-md border border-[#E50914]/50 text-xs text-slate-100 shadow-xl`}
        >
          <span className="font-mono tabular-nums">{resumedBanner}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleRestartMovie();
            }}
            className="inline-flex items-center gap-1 text-[#38A1FF] hover:text-white font-semibold cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.player.restartMovie}</span>
          </button>
        </div>
      )}

      {/* Center Gesture / Seek HUD */}
      {gestureHud && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 px-4 py-2 rounded-xl bg-black/85 backdrop-blur-md border border-white/15 text-xs sm:text-sm font-mono tabular-nums text-white shadow-2xl">
          {gestureHud}
        </div>
      )}

      {/* Sleek Minimal Buffering Ring */}
      {isBuffering && isPlaying && !streamErrorMessage && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div className="w-9 h-9 rounded-full border-2 border-[#E50914] border-t-transparent animate-spin shadow-lg" />
        </div>
      )}

      {/* Stream Error Overlay with Diagnostics */}
      {streamErrorMessage && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/92 backdrop-blur-sm p-6 text-center gap-3 z-30">
          <AlertCircle className="w-10 h-10 text-rose-400" />
          <p className="text-sm sm:text-base font-medium text-slate-100 max-w-md">
            {streamErrorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {onClosePlayer && (
              <button
                type="button"
                onClick={onClosePlayer}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                {t.player.backToMovies}
              </button>
            )}
            <button
              type="button"
              onClick={loadStream}
              className="px-5 py-2 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-white text-xs font-semibold shadow-lg shadow-red-600/25 cursor-pointer"
            >
              {t.player.retryStream}
            </button>
          </div>
        </div>
      )}

      {/* Locked State Screen Guard */}
      {isLocked && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            resetHideTimer();
          }}
          className="absolute inset-0 z-30 flex items-end justify-center pb-6"
        >
          {controlsVisible && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsLocked(false);
                resetHideTimer();
              }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-black/90 backdrop-blur-md border border-white/25 text-white text-xs font-semibold shadow-2xl cursor-pointer hover:border-[#E50914]"
            >
              <Lock className="w-4 h-4 text-[#E50914]" />
              <span>{t.player.unlock}</span>
            </button>
          )}
        </div>
      )}

      {/* Top Cinematic Bar */}
      {!isLocked && (
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/85 via-black/40 to-transparent ${
            isExpandedUi ? 'pt-3.5 pb-6 px-5' : 'pt-2 pb-4 sm:pt-4 sm:pb-8 px-2.5 sm:px-6'
          } flex items-center justify-between gap-2 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center gap-2.5 min-w-0"
          >
            {(onClosePlayer || isFullscreen) && (
              <button
                type="button"
                onClick={() => {
                  if (isFullscreen) {
                    void toggleFullscreen();
                  } else {
                    onClosePlayer?.();
                  }
                }}
                aria-label={isFullscreen ? t.player.exitFullscreen : t.player.backToMovies}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-white hover:bg-white/15 cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className={isExpandedUi ? 'w-5 h-5' : 'w-4 h-4 sm:w-5 sm:h-5'} />
              </button>
            )}
            {movie.coverImage && (
              <img
                src={movie.coverImage}
                alt={displayTitle}
                className={`${
                  isExpandedUi ? 'block' : 'hidden sm:block'
                } w-8 h-11 rounded object-cover border border-white/20 shrink-0`}
              />
            )}
            <div className="min-w-0">
              <p
                className={`${
                  isExpandedUi ? 'text-base' : 'text-xs sm:text-base'
                } font-semibold text-white truncate`}
              >
                {displayTitle}
              </p>
              <p
                className={`${
                  isExpandedUi ? 'block' : 'hidden sm:block'
                } text-[11px] text-slate-300 tabular-nums truncate`}
              >
                {movie.releaseYear} · {t.countries[movie.country] || movie.country} ·{' '}
                {t.genres[movie.genre] || movie.genre}
              </p>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center justify-end gap-0.5 sm:gap-1 shrink-0"
          >
            {savedResumeSeconds > 5 && currentTime < 5 && (
              <button
                type="button"
                onClick={handleResumeSaved}
                className={`${
                  isExpandedUi ? 'inline-flex' : 'hidden md:inline-flex'
                } items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E50914] hover:bg-[#B20710] text-white text-xs font-semibold cursor-pointer mr-1 whitespace-nowrap`}
              >
                <Play className="w-3.5 h-3.5" fill="currentColor" />
                <span>
                  {t.catalog.resumeAt} {formatTime(savedResumeSeconds)}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSettingsPanel((prev) => (prev === 'size' ? 'none' : 'size'));
                resetHideTimer();
              }}
              title={t.player.sizeLabel}
              aria-label={t.player.sizeLabel}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-white/15 cursor-pointer transition-colors ${
                settingsPanel === 'size' || videoScaleMode !== 'fill'
                  ? 'text-[#38A1FF]'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <Proportions className="w-4 h-4" />
            </button>
            {pipSupported && (
              <button
                type="button"
                onClick={() => void togglePiP()}
                title={t.player.pip}
                aria-label={t.player.pip}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/15 cursor-pointer transition-colors"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            )}
            {onToggleTheaterMode && !isFullscreen && (
              <button
                type="button"
                onClick={onToggleTheaterMode}
                title={theaterMode ? t.player.exitTheaterMode : t.player.theaterMode}
                aria-label={
                  theaterMode ? t.player.exitTheaterMode : t.player.theaterMode
                }
                className={`hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full hover:bg-white/15 cursor-pointer transition-colors ${
                  theaterMode ? 'text-[#38A1FF]' : 'text-white/85 hover:text-white'
                }`}
              >
                <RectangleHorizontal className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? t.player.exitFullscreen : t.player.fullscreen}
              aria-label={
                isFullscreen ? t.player.exitFullscreen : t.player.fullscreen
              }
              className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-full text-white/90 hover:text-white hover:bg-white/15 cursor-pointer transition-colors"
            >
              {isFullscreen ? (
                <Minimize className="w-5 h-5" />
              ) : (
                <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Center Touch Controls: Rewind 10s, Play/Pause, Forward 10s */}
      {!isLocked && !(isBuffering && isPlaying) && !streamErrorMessage && (
        <div
          className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center ${
            isExpandedUi ? 'gap-12 sm:gap-14' : 'gap-6 sm:gap-14'
          } transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              seekBy(-10);
            }}
            aria-label={t.player.rewind10}
            className={`${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            } relative ${
              isExpandedUi
                ? 'min-h-[52px] min-w-[52px]'
                : 'min-h-[44px] min-w-[44px] sm:min-h-[52px] sm:min-w-[52px]'
            } flex items-center justify-center rounded-full text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer`}
          >
            <RotateCcw
              className={isExpandedUi ? 'w-10 h-10 sm:w-11 sm:h-11' : 'w-7 h-7 sm:w-11 sm:h-11'}
              strokeWidth={1.6}
            />
            <span
              className={`absolute ${
                isExpandedUi ? 'text-xs' : 'text-[9px] sm:text-xs'
              } font-bold tabular-nums mt-0.5`}
            >
              10
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            aria-label={isPlaying ? t.player.pause : t.player.play}
            className={`${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            } ${
              isExpandedUi
                ? 'min-h-[60px] min-w-[60px] sm:min-h-[64px] sm:min-w-[64px]'
                : 'min-h-[48px] min-w-[48px] sm:min-h-[64px] sm:min-w-[64px]'
            } flex items-center justify-center rounded-full bg-black/55 backdrop-blur-sm border border-white/25 text-white hover:bg-[#E50914] hover:border-[#E50914] active:scale-95 transition-all cursor-pointer shadow-2xl`}
          >
            {isPlaying ? (
              <Pause
                className={isExpandedUi ? 'w-8 h-8 sm:w-10 sm:h-10' : 'w-6 h-6 sm:w-10 sm:h-10'}
                fill="currentColor"
              />
            ) : (
              <Play
                className={`${
                  isExpandedUi ? 'w-8 h-8 sm:w-10 sm:h-10' : 'w-6 h-6 sm:w-10 sm:h-10'
                } ml-0.5`}
                fill="currentColor"
              />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              seekBy(10);
            }}
            aria-label={t.player.forward10}
            className={`${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            } relative ${
              isExpandedUi
                ? 'min-h-[52px] min-w-[52px]'
                : 'min-h-[44px] min-w-[44px] sm:min-h-[52px] sm:min-w-[52px]'
            } flex items-center justify-center rounded-full text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer`}
          >
            <RotateCw
              className={isExpandedUi ? 'w-10 h-10 sm:w-11 sm:h-11' : 'w-7 h-7 sm:w-11 sm:h-11'}
              strokeWidth={1.6}
            />
            <span
              className={`absolute ${
                isExpandedUi ? 'text-xs' : 'text-[9px] sm:text-xs'
              } font-bold tabular-nums mt-0.5`}
            >
              10
            </span>
          </button>
        </div>
      )}

      {/* Scrollable Popover Menus (Mobile Landscape Safe) */}
      {settingsPanel !== 'none' && !isLocked && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute z-30 overflow-y-auto bg-[#0F141B]/96 backdrop-blur-md border border-white/15 rounded-xl shadow-2xl p-2 text-xs text-slate-200 ${
            isExpandedUi
              ? 'top-auto bottom-24 right-5 w-56 max-h-[240px]'
              : 'top-2 bottom-16 right-2 sm:top-auto sm:bottom-24 sm:right-6 w-52 sm:w-60 max-w-[85vw] sm:max-h-[260px]'
          }`}
        >
          {settingsPanel === 'size' && (
            <div className="space-y-1">
              <p className="px-3 py-1.5 font-semibold text-slate-400 border-b border-white/10">
                {t.player.sizeLabel}
              </p>
              {sizeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setVideoScaleMode(opt.id);
                    setSettingsPanel('none');
                    showGestureHud(opt.label);
                    resetHideTimer();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    videoScaleMode === opt.id
                      ? 'bg-[#E50914] text-white font-semibold'
                      : 'hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <span>{opt.label}</span>
                  {videoScaleMode === opt.id && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}

          {settingsPanel === 'speed' && (
            <div className="space-y-1">
              <p className="px-3 py-1.5 font-semibold text-slate-400 border-b border-white/10">
                {t.player.speed}
              </p>
              {SPEED_OPTIONS.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(rate);
                    setSettingsPanel('none');
                    resetHideTimer();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg font-mono tabular-nums cursor-pointer transition-colors ${
                    playbackRate === rate
                      ? 'bg-[#E50914] text-white font-semibold'
                      : 'hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <span>{rate === 1 ? '1x (Normal)' : `${rate}x`}</span>
                  {playbackRate === rate && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}

          {settingsPanel === 'quality' && (
            <div className="space-y-1">
              <p className="px-3 py-1.5 font-semibold text-slate-400 border-b border-white/10">
                {t.player.quality}
              </p>
              {adaptiveLevels.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleAdaptiveLevelChange(-1)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      selectedAdaptiveLevel === -1
                        ? 'bg-[#E50914] text-white font-semibold'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <span>{t.player.qualityAuto}</span>
                    {selectedAdaptiveLevel === -1 && <Check className="w-3.5 h-3.5" />}
                  </button>
                  {adaptiveLevels.map((lvl) => (
                    <button
                      key={lvl.index}
                      type="button"
                      onClick={() => handleAdaptiveLevelChange(lvl.index)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg font-mono tabular-nums cursor-pointer transition-colors ${
                        selectedAdaptiveLevel === lvl.index
                          ? 'bg-[#E50914] text-white font-semibold'
                          : 'hover:bg-white/10 text-slate-200'
                      }`}
                    >
                      <span>{lvl.label}</span>
                      {selectedAdaptiveLevel === lvl.index && (
                        <Check className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ))}
                </>
              ) : (
                availableQualities.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleQualityChange(q)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg font-mono tabular-nums cursor-pointer transition-colors ${
                      selectedQuality === q
                        ? 'bg-[#E50914] text-white font-semibold'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <span>{getQualityKeyLabel(q, t.player)}</span>
                    {selectedQuality === q && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))
              )}
            </div>
          )}

          {settingsPanel === 'subtitles' && (
            <div className="space-y-1">
              <p className="px-3 py-1.5 font-semibold text-slate-400 border-b border-white/10">
                {t.player.subtitles}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedSubtitle('off');
                  setSettingsPanel('none');
                  resetHideTimer();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                  selectedSubtitle === 'off'
                    ? 'bg-[#E50914] text-white font-semibold'
                    : 'hover:bg-white/10 text-slate-200'
                }`}
              >
                <span>{t.player.subtitlesOff}</span>
                {selectedSubtitle === 'off' && <Check className="w-3.5 h-3.5" />}
              </button>
              {availableSubtitles.map((track) => (
                <button
                  key={track.lang}
                  type="button"
                  onClick={() => {
                    setSelectedSubtitle(track.lang);
                    setSettingsPanel('none');
                    resetHideTimer();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    selectedSubtitle === track.lang
                      ? 'bg-[#E50914] text-white font-semibold'
                      : 'hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <span>{track.label}</span>
                  {selectedSubtitle === track.lang && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
              ))}
            </div>
          )}

          {settingsPanel === 'volume' && (
            <div className="p-2 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-300">{t.player.volume}</span>
                <span className="font-mono tabular-nums text-white">
                  {muted ? '0%' : `${Math.round(volume * 100)}%`}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#38A1FF]" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setMuted(next === 0);
                    setVolume(next);
                  }}
                  aria-label={t.player.volume}
                  className="w-full accent-[#E50914] cursor-pointer"
                />
              </div>
            </div>
          )}

          {settingsPanel === 'shortcuts' && (
            <div className="p-2 space-y-2 w-60 sm:w-64">
              <p className="px-1 pb-1.5 font-semibold text-slate-200 border-b border-white/10">
                {t.player.shortcutsTitle}
              </p>
              <div className="space-y-1.5 text-[11px] sm:text-xs">
                {[
                  { keys: 'Space / K', label: t.player.shortcutPlayPause },
                  { keys: '← → / J L', label: t.player.shortcutSeek },
                  { keys: 'F', label: t.player.shortcutFullscreen },
                  { keys: 'M', label: t.player.shortcutMute },
                  { keys: 'Esc', label: t.player.shortcutBack },
                ].map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-2 px-1 py-0.5"
                  >
                    <span className="text-slate-300">{item.label}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 font-mono text-[10px] text-white shrink-0">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Timeline & Action Bar */}
      {!isLocked && (
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent ${
            isExpandedUi
              ? 'pt-6 pb-3.5 px-5 space-y-2'
              : 'pt-4 sm:pt-7 pb-2 sm:pb-3.5 px-2.5 sm:px-6 space-y-1 sm:space-y-2'
          } transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Pointer-Draggable Timeline */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={`${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            } flex items-center gap-2.5 sm:gap-3`}
          >
            <span className="text-[11px] sm:text-xs font-mono text-white tabular-nums shrink-0">
              {formatTime(displayedTime)}
            </span>

            <div
              ref={seekTrackRef}
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={handleSeekPointerUp}
              onPointerCancel={handleSeekPointerUp}
              onMouseLeave={() => {
                if (!isScrubbingRef.current) setHoverSeek(null);
              }}
              className="group relative flex-1 h-6 sm:h-7 flex items-center cursor-pointer touch-none"
              role="slider"
              aria-label="Seek movie"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(displayedTime)}
            >
              {hoverSeek && (
                <div
                  style={{ left: `${hoverSeek.pct}%` }}
                  className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-[#0F141B] border border-white/20 text-[11px] font-mono tabular-nums text-white pointer-events-none shadow-lg"
                >
                  {formatTime(hoverSeek.time)}
                </div>
              )}
              <div className="w-full h-1 sm:h-1.5 group-hover:h-2 transition-all rounded-full bg-white/25 overflow-hidden relative">
                <div
                  className="absolute inset-y-0 left-0 bg-white/40"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#E50914]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div
                className="absolute w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-[#E50914] ring-2 ring-white/90 shadow-md -translate-x-1/2 pointer-events-none transition-transform group-hover:scale-110"
                style={{ left: `${progressPct}%` }}
              />
            </div>

            <span className="text-[11px] sm:text-xs font-mono text-slate-300 tabular-nums shrink-0">
              {formatTime(duration)}
            </span>
          </div>

          {/* Bottom Control Row */}
          <div className="flex items-center justify-between gap-2 text-white text-xs font-medium">
            {/* Left Transport + Volume Cluster */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={`${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              } flex items-center ${isExpandedUi ? 'gap-2' : 'gap-1 sm:gap-2'} shrink-0`}
            >
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? t.player.pause : t.player.play}
                className={`${
                  isExpandedUi ? 'flex' : 'hidden sm:flex'
                } min-h-[38px] min-w-[38px] items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer`}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5" fill="currentColor" />
                ) : (
                  <Play className="w-5 h-5" fill="currentColor" />
                )}
              </button>

              <button
                type="button"
                onClick={() => seekBy(-10)}
                aria-label={t.player.rewind10}
                className={`${
                  isExpandedUi ? 'flex' : 'hidden md:flex'
                } min-h-[38px] min-w-[38px] items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer`}
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(10)}
                aria-label={t.player.forward10}
                className={`${
                  isExpandedUi ? 'flex' : 'hidden md:flex'
                } min-h-[38px] min-w-[38px] items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer`}
              >
                <RotateCw className="w-4 h-4" />
              </button>

              {/* Inline Volume + Mute */}
              <div
                className={`${
                  isExpandedUi ? 'flex' : 'hidden sm:flex'
                } items-center gap-1.5 group/vol`}
              >
                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  aria-label={muted ? t.player.unmute : t.player.mute}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setMuted(next === 0);
                    setVolume(next);
                  }}
                  aria-label={t.player.volume}
                  className={`${
                    isExpandedUi ? 'w-20' : 'w-16 lg:w-20'
                  } accent-[#E50914] cursor-pointer`}
                />
              </div>

              {/* Mobile Portrait Volume Popover Button */}
              <button
                type="button"
                onClick={() =>
                  setSettingsPanel((prev) => (prev === 'volume' ? 'none' : 'volume'))
                }
                aria-label={t.player.volume}
                className={`${
                  isExpandedUi ? 'hidden' : 'sm:hidden'
                } min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer ${
                  settingsPanel === 'volume' ? 'text-[#38A1FF]' : ''
                }`}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Right Utility Cluster */}
            <div
              onClick={(e) => e.stopPropagation()}
              className={`${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              } flex items-center gap-1.5 sm:gap-2 overflow-x-auto kp-no-scrollbar`}
            >
              <button
                type="button"
                onClick={() =>
                  setSettingsPanel((prev) => (prev === 'speed' ? 'none' : 'speed'))
                }
                className={`inline-flex items-center gap-1 px-2 min-h-[36px] sm:min-h-[38px] rounded-lg hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer ${
                  settingsPanel === 'speed' ? 'bg-white/15 text-[#38A1FF]' : ''
                }`}
              >
                <Gauge className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="tabular-nums font-mono">{playbackRate}x</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSettingsPanel((prev) =>
                    prev === 'quality' ? 'none' : 'quality'
                  )
                }
                className={`inline-flex items-center gap-1 px-2 min-h-[36px] sm:min-h-[38px] rounded-lg hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer ${
                  settingsPanel === 'quality' ? 'bg-white/15 text-[#38A1FF]' : ''
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="tabular-nums">{qualityBadgeLabel}</span>
              </button>

              {availableSubtitles.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSettingsPanel((prev) =>
                      prev === 'subtitles' ? 'none' : 'subtitles'
                    )
                  }
                  aria-label={t.player.subtitles}
                  className={`inline-flex items-center gap-1 px-2 min-h-[36px] sm:min-h-[38px] rounded-lg hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedSubtitle !== 'off' ? 'text-[#E50914]' : ''
                  }`}
                >
                  <Captions className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className={isExpandedUi ? 'inline' : 'hidden md:inline'}>
                    {t.player.subtitles}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setSettingsPanel((prev) =>
                    prev === 'shortcuts' ? 'none' : 'shortcuts'
                  )
                }
                title={t.player.shortcutsTitle}
                aria-label={t.player.shortcutsTitle}
                className={`hidden sm:inline-flex items-center justify-center px-2 min-h-[38px] rounded-lg hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer ${
                  settingsPanel === 'shortcuts' ? 'bg-white/15 text-[#38A1FF]' : ''
                }`}
              >
                <Keyboard className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSettingsPanel('none');
                  setIsLocked(true);
                }}
                aria-label={t.player.lock}
                className="inline-flex items-center gap-1 px-2 min-h-[36px] sm:min-h-[38px] rounded-lg hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className={isExpandedUi ? 'inline' : 'hidden md:inline'}>
                  {t.player.lock}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
