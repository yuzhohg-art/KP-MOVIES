import { useEffect, useRef, useState } from 'react';
import { Film, Pause, Play } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface CinematicIntroTheaterProps {
  activeStep: number; // 0 = sign-in gate, 1..3 = onboarding questions
  accentColor?: string;
  compact?: boolean;
}

export function CinematicIntroTheater({
  activeStep,
  accentColor = '#E50914',
  compact = false,
}: CinematicIntroTheaterProps) {
  const { t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [reelProgress, setReelProgress] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let time = 0;
    let lastTs = performance.now();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Deterministic cinema dust particles
    const particles = Array.from({ length: 44 }).map((_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 0.8 + (i % 4) * 0.55,
      speed: 0.012 + (i % 5) * 0.005,
      alpha: 0.16 + (i % 4) * 0.09,
    }));

    // Floating film frames representing cinema reels
    const frames = Array.from({ length: 6 }).map((_, i) => ({
      offset: i / 6,
      lane: i % 2 === 0 ? -1 : 1,
      scale: 0.85 + (i % 3) * 0.14,
    }));

    const drawScene = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (playing && !prefersReduced) {
        time += dt;
      }

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w <= 0 || h <= 0) {
        rafId = requestAnimationFrame(drawScene);
        return;
      }

      const loopDur = 12;
      const phase = (time % loopDur) / loopDur;
      if (playing) {
        setReelProgress(Math.round(phase * 100));
      }

      // Deep obsidian theater canvas
      const bgGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        w * 0.05,
        w * 0.5,
        h * 0.5,
        w * 0.78
      );
      bgGrad.addColorStop(0, '#171D28');
      bgGrad.addColorStop(0.55, '#0D121A');
      bgGrad.addColorStop(1, '#070A0F');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Sweeping anamorphic projector beams
      const sweep1 = Math.sin(time * 0.55 + activeStep * 0.8) * 0.18;
      const sweep2 = Math.cos(time * 0.42 - activeStep * 0.6) * 0.16;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Primary accent beam
      const beam1 = ctx.createRadialGradient(
        w * (0.28 + sweep1),
        h * 0.28,
        10,
        w * (0.35 + sweep1),
        h * 0.45,
        w * 0.65
      );
      beam1.addColorStop(0, `${accentColor}44`);
      beam1.addColorStop(0.45, `${accentColor}18`);
      beam1.addColorStop(1, 'transparent');
      ctx.fillStyle = beam1;
      ctx.fillRect(0, 0, w, h);

      // Secondary sapphire cinema beam
      const beam2 = ctx.createRadialGradient(
        w * (0.72 + sweep2),
        h * 0.68,
        10,
        w * (0.68 + sweep2),
        h * 0.55,
        w * 0.58
      );
      beam2.addColorStop(0, 'rgba(33, 150, 243, 0.28)');
      beam2.addColorStop(0.5, 'rgba(33, 150, 243, 0.08)');
      beam2.addColorStop(1, 'transparent');
      ctx.fillStyle = beam2;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Kinetic film-strip cards drifting across the cinema stage
      ctx.save();
      for (const f of frames) {
        const progress = (phase + f.offset) % 1;
        const x = w * (-0.2 + progress * 1.4);
        const y =
          h * 0.5 +
          f.lane * h * 0.15 +
          Math.sin(progress * Math.PI * 2 + f.offset * 6) * 14;
        const cardW = Math.max(66, w * 0.16) * f.scale;
        const cardH = cardW * 0.62;
        const alpha = Math.sin(progress * Math.PI) * 0.34;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.lane * -0.05 + Math.sin(time * 0.4 + f.offset * 10) * 0.03);

        // Card backdrop
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.28})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.7})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 10);
        ctx.fill();
        ctx.stroke();

        // Film sprocket holes on top & bottom edge
        ctx.fillStyle = `rgba(11, 15, 20, ${Math.min(0.85, alpha * 2.2)})`;
        const holeCount = 5;
        const stepX = cardW / (holeCount + 1);
        for (let k = 1; k <= holeCount; k++) {
          const hx = -cardW / 2 + k * stepX - 3;
          ctx.fillRect(hx, -cardH / 2 + 4, 6, 4);
          ctx.fillRect(hx, cardH / 2 - 8, 6, 4);
        }
        ctx.restore();
      }
      ctx.restore();

      // Central animated cinema lens iris rings
      const cx = w * 0.5;
      const cy = h * 0.5;
      const baseRadius = Math.min(w, h) * 0.24;
      const pulse = 1 + Math.sin(time * 1.8) * 0.04;

      ctx.save();
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const radius = baseRadius * (1 + rIdx * 0.34) * pulse;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          rIdx === 0
            ? `${accentColor}66`
            : rIdx === 1
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(56, 161, 255, 0.20)';
        ctx.lineWidth = rIdx === 0 ? 1.8 : 1;
        if (rIdx === 1) {
          ctx.setLineDash([6, 10]);
          ctx.lineDashOffset = -time * 24;
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Atmospheric drifting cinema projector dust
      ctx.save();
      for (const p of particles) {
        const py = (p.y - time * p.speed + 10) % 1;
        const px = (p.x + Math.sin(time * 0.6 + p.y * 8) * 0.02 + 1) % 1;
        ctx.beginPath();
        ctx.arc(px * w, py * h, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 245, 249, ${p.alpha})`;
        ctx.fill();
      }
      ctx.restore();

      // Subtle cinema letterbox bars top & bottom
      const barH = Math.max(10, h * 0.065);
      ctx.fillStyle = 'rgba(5, 7, 10, 0.9)';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawScene);
      }
    };

    rafId = requestAnimationFrame(drawScene);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [activeStep, accentColor, playing]);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#070A0F] ${
        compact
          ? 'h-[136px] sm:h-[164px] border-b border-white/[0.08]'
          : 'aspect-[16/9] min-h-[200px] rounded-2xl border border-white/10 shadow-xl'
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="w-full h-full block"
      />

      {/* Center Kinetic Theater Emblem */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <div
          className={`${
            compact ? 'w-9 h-9 text-sm rounded-xl' : 'w-11 h-11 text-base rounded-xl'
          } bg-[#E50914] text-white font-display font-bold flex items-center justify-center shadow-xl shadow-red-600/35 ring-2 ring-white/15`}
        >
          KP
        </div>
        <p
          className={`mt-2 font-display font-semibold tracking-tight text-white ${
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
          }`}
        >
          {t.brand}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-300/90 flex items-center gap-1.5">
          <Film className="w-3 h-3 text-[#38A1FF]" />
          <span>{t.onboarding.theaterCaption}</span>
        </p>
      </div>

      {/* Bottom Interactive Cinema Reel Control + Animated Progress Bar */}
      <div className="absolute inset-x-0 bottom-0 px-3.5 pb-2.5 pt-6 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPlaying((prev) => !prev)}
          aria-label={playing ? t.onboarding.pauseReel : t.onboarding.playReel}
          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
        >
          {playing ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
          )}
        </button>

        <div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#E50914] to-[#38A1FF] transition-[width] duration-150 ease-linear"
            style={{ width: `${Math.max(4, reelProgress)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
