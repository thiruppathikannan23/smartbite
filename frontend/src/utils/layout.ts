import { useEffect, useState } from 'react';

export type LayoutMode = 'wide' | 'short' | 'stacked';

export interface LayoutMetrics {
  mode: LayoutMode;
  width: number;
  height: number;
  u: number;
  reducedMotion: boolean;
}

export function computeLayoutMetrics(): LayoutMetrics {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const aspect = width / Math.max(1, height);

  let mode: LayoutMode;
  if (height < 540 && aspect > 1.15) {
    mode = 'short';
  } else if (aspect > 1.08 && width >= 900) {
    mode = 'wide';
  } else {
    mode = 'stacked';
  }

  const u =
    mode === 'stacked'
      ? Math.min(width / 760, height / 1100)
      : Math.min(width / 1440, height / 900);

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return { mode, width, height, u, reducedMotion };
}

export function useLayoutMetrics(): LayoutMetrics {
  const [metrics, setMetrics] = useState<LayoutMetrics>(() => computeLayoutMetrics());

  useEffect(() => {
    const update = () => {
      const next = computeLayoutMetrics();
      document.documentElement.style.setProperty('--u', `${next.u}px`);
      setMetrics(next);
    };
    update();
    window.addEventListener('resize', update);
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return metrics;
}
