import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';

interface FloatingToastProps {
  message: string | null;
  onClose: () => void;
  durationMs?: number;
  loading?: boolean;
  tone?: 'success' | 'info' | 'warning' | 'error';
}

interface DynamicIslandAnchor {
  left: string;
  top: string;
}

interface ToastSnapshot {
  message: string;
  loading: boolean;
  tone?: 'success' | 'info' | 'warning' | 'error';
}

const EXIT_DURATION_MS = 320;
const ISLAND_REVEAL_DELAY_MS = 110;

let activeDynamicIslandToastCount = 0;

function updateDocumentIslandFlag(delta: number) {
  if (typeof document === 'undefined') return;
  activeDynamicIslandToastCount = Math.max(0, activeDynamicIslandToastCount + delta);
  if (activeDynamicIslandToastCount > 0) {
    document.documentElement.dataset.diToastActive = '1';
  } else {
    delete document.documentElement.dataset.diToastActive;
  }
}

function measureDynamicIslandAnchor(): DynamicIslandAnchor {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { left: '50%', top: '14px' };
  }
  const islandEl = document.querySelector<HTMLElement>('[data-testid="header-dynamic-island"]');
  const rect = islandEl?.getBoundingClientRect();
  if (rect && rect.width > 0 && rect.height > 0) {
    const maxHalfWidth = Math.min(220, Math.max(120, (window.innerWidth - 24) / 2));
    const rawCenter = rect.left + rect.width / 2;
    const clampedCenter = Math.max(
      maxHalfWidth + 12,
      Math.min(rawCenter, window.innerWidth - maxHalfWidth - 12)
    );
    return {
      left: `${Math.round(clampedCenter)}px`,
      top: `${Math.max(10, Math.round(rect.top))}px`,
    };
  }
  return {
    left: '50%',
    top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
  };
}

/**
 * Apple iOS Dynamic Island Live Activity notification pill (top-center).
 * Morphs smoothly out of the header Dynamic Island on enter, cross-fades on live
 * updates, and retracts cleanly back into the notch pill on exit.
 */
export const FloatingToast: React.FC<FloatingToastProps> = ({
  message,
  onClose,
  durationMs = 4000,
  loading = false,
  tone,
}) => {
  const [rendered, setRendered] = useState<ToastSnapshot | null>(() =>
    message ? { message, loading, tone } : null
  );
  const [phase, setPhase] = useState<'idle' | 'enter' | 'exit'>(() =>
    message ? 'enter' : 'idle'
  );
  const [swapCount, setSwapCount] = useState(0);
  const [anchor, setAnchor] = useState<DynamicIslandAnchor>(() => measureDynamicIslandAnchor());

  const hasFlagRef = useRef(false);
  const revealTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const prevStateKeyRef = useRef<string>('');
  const pillRef = useRef<HTMLDivElement | null>(null);
  const contourGradId = useId();
  const [pillSize, setPillSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const clearExitTimers = () => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
  };

  const acquireFlag = () => {
    if (!hasFlagRef.current) {
      hasFlagRef.current = true;
      updateDocumentIslandFlag(1);
    }
  };

  const releaseFlag = () => {
    if (hasFlagRef.current) {
      hasFlagRef.current = false;
      updateDocumentIslandFlag(-1);
    }
  };

  // Drive smooth enter -> active -> exit lifecycle
  useEffect(() => {
    if (message) {
      clearExitTimers();
      acquireFlag();
      const nextKey = `${message}::${loading ? '1' : '0'}::${tone || 'success'}`;
      if (rendered && phase === 'enter' && prevStateKeyRef.current && prevStateKeyRef.current !== nextKey) {
        setSwapCount((c) => c + 1);
      }
      prevStateKeyRef.current = nextKey;
      setRendered({ message, loading, tone });
      setPhase('enter');
    } else if (rendered) {
      clearExitTimers();
      setPhase('exit');
      revealTimerRef.current = window.setTimeout(() => {
        revealTimerRef.current = null;
        releaseFlag();
      }, ISLAND_REVEAL_DELAY_MS);
      unmountTimerRef.current = window.setTimeout(() => {
        unmountTimerRef.current = null;
        releaseFlag();
        prevStateKeyRef.current = '';
        setSwapCount(0);
        setRendered(null);
        setPhase('idle');
      }, EXIT_DURATION_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, loading, tone]);

  // Cleanup timers and global flag on unmount
  useEffect(() => {
    return () => {
      clearExitTimers();
      releaseFlag();
    };
  }, []);

  // Auto-dismiss timer (paused while loading)
  useEffect(() => {
    if (!message || loading) return;
    const timer = window.setTimeout(onClose, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, loading, onClose]);

  useLayoutEffect(() => {
    if (!rendered) return;
    const update = () => setAnchor(measureDynamicIslandAnchor());
    update();
    window.addEventListener('resize', update);
    const islandEl = document.querySelector<HTMLElement>('[data-testid="header-dynamic-island"]');
    let ro: ResizeObserver | null = null;
    if (islandEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      ro.observe(islandEl);
    }
    return () => {
      window.removeEventListener('resize', update);
      ro?.disconnect();
    };
  }, [Boolean(rendered), rendered?.message]);

  useLayoutEffect(() => {
    const el = pillRef.current;
    if (!rendered || !el) {
      setPillSize({ w: 0, h: 0 });
      return;
    }
    const measurePill = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w > 0 && h > 0) {
        setPillSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    measurePill();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measurePill);
    ro.observe(el);
    return () => ro.disconnect();
  }, [Boolean(rendered), rendered?.message, rendered?.loading]);

  if (!rendered || typeof document === 'undefined') return null;

  const hasSvgContour = pillSize.w > 12 && pillSize.h > 12;
  const strokeInset = 0.875;
  const outerRadius = hasSvgContour ? Math.min(22, pillSize.h / 2) : 22;
  const svgRx = Math.max(1, outerRadius - strokeInset);

  const isWarning = rendered.tone === 'warning' || rendered.tone === 'error';
  const rotDur = rendered.loading ? '2.4s' : isWarning ? '3.0s' : '3.8s';
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const toneClass = rendered.loading
    ? 'tps-dynamic-island-toast--loading'
    : isWarning
      ? 'tps-dynamic-island-toast--warning'
      : '';
  const phaseClass =
    phase === 'exit'
      ? 'tps-dynamic-island-toast--exit'
      : 'tps-dynamic-island-toast--enter';
  const contentClass =
    swapCount > 0 && phase !== 'exit'
      ? 'tps-dynamic-island-toast__content--swap'
      : 'tps-dynamic-island-toast__content';

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      data-testid="floating-toast"
      data-di-phase={phase}
      className="fixed z-[2400] pointer-events-none"
      style={{
        left: anchor.left,
        top: anchor.top,
        transform: 'translateX(-50%)',
        width: 'max-content',
        maxWidth: 'calc(100vw - 1.25rem)',
      }}
    >
      <div
        ref={pillRef}
        className={`tps-dynamic-island-toast ${hasSvgContour ? 'tps-dynamic-island-toast--svg' : ''} ${toneClass} ${phaseClass} pointer-events-auto min-w-[220px] max-w-[440px] rounded-[22px] px-3.5 py-2 text-[12px] font-semibold`}
      >
        {hasSvgContour && (
          <svg
            className="tps-di-contour-svg"
            width={pillSize.w}
            height={pillSize.h}
            viewBox={`0 0 ${pillSize.w} ${pillSize.h}`}
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={contourGradId}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1={pillSize.h / 2}
                x2={pillSize.w}
                y2={pillSize.h / 2}
              >
                <stop offset="0%" stopColor="var(--di-c1)" />
                <stop offset="28%" stopColor="var(--di-c2)" />
                <stop offset="50%" stopColor="var(--di-c3)" />
                <stop offset="72%" stopColor="var(--di-c2)" />
                <stop offset="100%" stopColor="var(--di-c1)" />
                {!reduceMotion && (
                  <animateTransform
                    attributeName="gradientTransform"
                    type="rotate"
                    from={`0 ${pillSize.w / 2} ${pillSize.h / 2}`}
                    to={`360 ${pillSize.w / 2} ${pillSize.h / 2}`}
                    dur={rotDur}
                    repeatCount="indefinite"
                  />
                )}
              </linearGradient>
            </defs>
            <rect
              x={strokeInset}
              y={strokeInset}
              width={Math.max(1, pillSize.w - strokeInset * 2)}
              height={Math.max(1, pillSize.h - strokeInset * 2)}
              rx={svgRx}
              ry={svgRx}
              fill="none"
              stroke={`url(#${contourGradId})`}
              strokeWidth="3.2"
              className="tps-di-contour-glow"
            />
            <rect
              x={strokeInset}
              y={strokeInset}
              width={Math.max(1, pillSize.w - strokeInset * 2)}
              height={Math.max(1, pillSize.h - strokeInset * 2)}
              rx={svgRx}
              ry={svgRx}
              fill="none"
              stroke={`url(#${contourGradId})`}
              strokeWidth="1.75"
              className="tps-di-contour-ring"
            />
          </svg>
        )}
        <div key={swapCount} className={`${contentClass} relative z-10 flex items-center gap-2.5`}>
          <span
            className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
              rendered.loading
                ? 'bg-[#0A84FF]/15 text-[#0A84FF]'
                : isWarning
                  ? 'bg-[#FF9F0A]/15 text-[#FF9F0A]'
                  : 'bg-[#30D158]/16 text-[#30D158]'
            }`}
            aria-hidden="true"
          >
            {rendered.loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isWarning ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
          </span>
          <span className="tps-di-text leading-snug flex-1 min-w-0 break-words">
            {rendered.message}
          </span>
          {!rendered.loading && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide notificarea"
              className="tps-di-icon-btn tps-di-toast-close w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
