import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutMode } from '../utils/layout';
import './Queue.css';

export interface QueueItem {
  id: string;
  name: string;
  pillText: string;
  announcement: string;
  sheetUrl: string;
  crop: { x: number; y: number; w: number; h: number };
  erasePatches?: Array<Array<[number, number]>>;
  cutoutWhiteBg?: boolean;
  bgThreshold?: number;
}

interface QueueProps {
  items: QueueItem[];
  activeIndex: number;
  onSelectIndex: (index: number, source: 'user' | 'auto') => void;
  onFrontAction?: (item: QueueItem) => void;
  layoutMode: LayoutMode;
  reducedMotion: boolean;
  autoplay?: boolean;
  pauseAutoplay?: boolean;
  lastPanelTouchAt?: number;
  studioPlateUrl?: string;
  headerSlot?: React.ReactNode;
  headlineSlot?: React.ReactNode;
  bannerSlot?: React.ReactNode;
}

interface RenderedPose {
  x: number;
  footY: number;
  scale: number;
  opacity: number;
  blur: number;
  zIndex: number;
}

// Ramp geometry: prominent front hero (1.0) vs noticeably smaller trailing outlets with clear spacing
const BASE_SLOTS = [
  { xWide: 0.79, xStacked: 0.785, footRise: 0.0, scale: 1.0, opacity: 1.0, z: 10 },
  { xWide: 0.47, xStacked: 0.47, footRise: 0.08, scale: 0.45, opacity: 0.92, z: 9 },
  { xWide: 0.275, xStacked: 0.275, footRise: 0.12, scale: 0.33, opacity: 0.78, z: 8 },
  { xWide: 0.11, xStacked: 0.115, footRise: 0.15, scale: 0.24, opacity: 0.56, z: 7 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Evaluate cubic-bezier(x1, y1, x2, y2) at t via Newton-Raphson
function cubicBezier(x1: number, y1: number, x2: number, y2: number, t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let u = t;
  for (let i = 0; i < 5; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u - t;
    const dx =
      3 * (1 - u) * (1 - u) * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
    if (Math.abs(dx) < 1e-5) break;
    u = Math.max(0, Math.min(1, u - x / dx));
  }
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
}

function getSlotTable(n: number) {
  if (n <= 4) return BASE_SLOTS.slice(0, Math.max(1, n));
  const out = [];
  for (let i = 0; i < n; i++) {
    const pos = (i / Math.max(1, n - 1)) * 3;
    const lo = Math.min(2, Math.floor(pos));
    const frac = pos - lo;
    const a = BASE_SLOTS[lo];
    const b = BASE_SLOTS[lo + 1];
    out.push({
      xWide: lerp(a.xWide, b.xWide, frac),
      xStacked: lerp(a.xStacked, b.xStacked, frac),
      footRise: lerp(a.footRise, b.footRise, frac),
      scale: lerp(a.scale, b.scale, frac),
      opacity: lerp(a.opacity, b.opacity, frac),
      z: Math.round(lerp(a.z, b.z, frac)),
    });
  }
  return out;
}

function samplePoseForFloatSlot(
  floatSlot: number,
  n: number,
  stageW: number,
  stageH: number,
  S: number,
  floorY: number,
  isStacked: boolean
): RenderedPose {
  const table = getSlotTable(n);
  const wrapped = ((floatSlot % n) + n) % n;
  const idxA = Math.floor(wrapped) % n;
  const idxB = (idxA + 1) % n;
  const frac = wrapped - Math.floor(wrapped);

  const a = table[idxA];
  const b = table[idxB];
  // Wrap-around from back slot (n-1) to front slot (0) moves behind the line
  const isWrap = idxA === n - 1 && idxB === 0;
  const xFracA = isStacked ? a.xStacked : a.xWide;
  const xFracB = isStacked ? b.xStacked : b.xWide;

  const x = lerp(xFracA, xFracB, frac) * stageW;
  const footY = floorY - lerp(a.footRise, b.footRise, frac) * S;
  const scale = lerp(a.scale, b.scale, frac);
  const opacity = isWrap ? lerp(a.opacity, 0.2, Math.sin(frac * Math.PI)) : lerp(a.opacity, b.opacity, frac);
  const blur = isWrap ? Math.sin(frac * Math.PI) * 5 : 0;
  const zIndex = isWrap ? 4 : Math.round(lerp(a.z, b.z, frac));

  return { x, footY, scale, opacity, blur, zIndex };
}

// Load image with 3 attempts, 700ms apart (Section 4)
const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadSheetWithRetry(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing) return existing;

  const promise = (async () => {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = (e) => reject(e);
          el.src = url;
        });
        return img;
      } catch (err) {
        lastErr = err;
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 700));
        }
      }
    }
    throw lastErr;
  })();

  imageCache.set(url, promise);
  return promise;
}

/**
 * Adaptive edge-connected background removal:
 * Samples the actual perimeter color of each crop (whether #FFFFFF logos or #D9D3C4 food sheets)
 * and flood-fills inward from the edges so the studio background becomes clean alpha
 * while white porcelain plates, bowls, rice, curd, or food interiors remain completely intact.
 */
function floodFillEdgeCutout(ctx: CanvasRenderingContext2D, w: number, h: number, _threshold = 242): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample perimeter points (2px inset) to compute median background RGB
  const sampleRs: number[] = [];
  const sampleGs: number[] = [];
  const sampleBs: number[] = [];
  const inset = Math.min(3, Math.floor(Math.min(w, h) / 10));
  const stepX = Math.max(1, Math.floor(w / 10));
  const stepY = Math.max(1, Math.floor(h / 10));

  for (let x = inset; x < w - inset; x += stepX) {
    const pTop = (inset * w + x) * 4;
    const pBot = ((h - 1 - inset) * w + x) * 4;
    sampleRs.push(data[pTop], data[pBot]);
    sampleGs.push(data[pTop + 1], data[pBot + 1]);
    sampleBs.push(data[pTop + 2], data[pBot + 2]);
  }
  for (let y = inset; y < h - inset; y += stepY) {
    const pLeft = (y * w + inset) * 4;
    const pRight = (y * w + (w - 1 - inset)) * 4;
    sampleRs.push(data[pLeft], data[pRight]);
    sampleGs.push(data[pLeft + 1], data[pRight + 1]);
    sampleBs.push(data[pLeft + 2], data[pRight + 2]);
  }

  sampleRs.sort((a, b) => a - b);
  sampleGs.sort((a, b) => a - b);
  sampleBs.sort((a, b) => a - b);
  const mid = Math.floor(sampleRs.length / 2);
  const bgR = sampleRs[mid] ?? 230;
  const bgG = sampleGs[mid] ?? 225;
  const bgB = sampleBs[mid] ?? 215;

  const visited = new Uint8Array(w * h);
  const distArr = new Float32Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const colorDist = (p: number) => {
    const dr = data[p] - bgR;
    const dg = data[p + 1] - bgG;
    const db = data[p + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const isBgPixel = (idx: number) => {
    const p = idx * 4;
    const d = colorDist(p);
    distArr[idx] = d;
    if (d <= 28) return true;
    // Allow subtle neutral studio shadow gradient near the background tone
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const bgChroma = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
    return d <= 46 && Math.abs(chroma - bgChroma) <= 14 && r <= bgR + 10;
  };

  const pushIfBg = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (isBgPixel(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    const d = distArr[idx];
    if (d <= 24) {
      data[p + 3] = 0;
    } else {
      // Smooth feather across studio shadow transition (24 -> 46)
      const t = Math.min(1, Math.max(0, (d - 24) / 22));
      data[p + 3] = Math.round(data[p + 3] * t * 0.45);
    }
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  // Soft 1px anti-alias feather on pixels bordering erased background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!visited[idx]) {
        if (visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w]) {
          const p = idx * 4;
          if (colorDist(p) <= 68) {
            data[p + 3] = Math.round(data[p + 3] * 0.55);
          }
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export const Queue: React.FC<QueueProps> = ({
  items,
  activeIndex,
  onSelectIndex,
  onFrontAction,
  layoutMode,
  reducedMotion,
  autoplay = false,
  pauseAutoplay = false,
  lastPanelTouchAt = 0,
  studioPlateUrl,
  headerSlot,
  headlineSlot,
  bannerSlot,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const headlineRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastPaintedScaleRef = useRef<number[]>([]);

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [pillState, setPillState] = useState<{ text: string; left: number; top: number; visible: boolean }>({
    text: '',
    left: 0,
    top: 0,
    visible: false,
  });

  // Animation engine state kept in mutable refs so the single rAF loop never triggers React re-renders per frame
  const animRef = useRef({
    P: activeIndex,
    targetP: activeIndex,
    velP: 0,
    mode: 'idle' as 'idle' | 'timed' | 'spring' | 'drag',
    // Motion A state
    timedStartMs: 0,
    timedDelayMs: 33,
    timedDurationMs: 780,
    timedFromP: activeIndex,
    timedToP: activeIndex,
    outgoingIdx: -1,
    popIdx: -1,
    popDurationMs: 75,
    slot1GrowStartMs: 0,
    // Blend takeover (280ms)
    blendStartMs: 0,
    blendFromPoses: [] as RenderedPose[],
    currentPoses: [] as RenderedPose[],
    // Pointer drag & flick state
    dragging: false,
    dragMoved: false,
    dragPointerId: -1,
    dragStartX: 0,
    dragStartP: 0,
    dragSamples: [] as Array<{ t: number; x: number }>,
    lastWheelSnapMs: 0,
    lastUserInteractionMs: 0,
    fastScrolling: false,
    stageW: 900,
    stageH: 600,
    S: 320,
    floorY: 500,
  });

  // Sync external activeIndex changes (e.g. "Beat the queue" banner) with smooth glide
  useEffect(() => {
    const a = animRef.current;
    const n = Math.max(1, items.length);
    const curMod = ((Math.round(a.targetP) % n) + n) % n;
    if (curMod !== activeIndex && a.mode === 'idle') {
      triggerTimedAdvance(activeIndex, 'auto');
    }
  }, [activeIndex, items.length]);

  // Paint hero canvases when images load or hero height changes significantly
  useEffect(() => {
    let cancelled = false;
    items.forEach((item, idx) => {
      loadSheetWithRetry(item.sheetUrl)
        .then((img) => {
          if (cancelled) return;
          const canvas = canvasRefs.current[idx];
          if (!canvas) return;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const backingScale = Math.min(1, (img.naturalHeight * dpr) / Math.max(1, item.crop.h));
          const targetW = Math.max(1, Math.round(item.crop.w * backingScale));
          const targetH = Math.max(1, Math.round(item.crop.h * backingScale));

          if (canvas.width !== targetW || canvas.height !== targetH || lastPaintedScaleRef.current[idx] !== backingScale) {
            canvas.width = targetW;
            canvas.height = targetH;
            lastPaintedScaleRef.current[idx] = backingScale;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) return;
            ctx.clearRect(0, 0, targetW, targetH);
            ctx.drawImage(
              img,
              item.crop.x,
              item.crop.y,
              item.crop.w,
              item.crop.h,
              0,
              0,
              targetW,
              targetH
            );

            // Optional polygon erase patches hook
            if (item.erasePatches && item.erasePatches.length > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'destination-out';
              for (const poly of item.erasePatches) {
                if (poly.length < 3) continue;
                ctx.beginPath();
                ctx.moveTo(poly[0][0] * backingScale, poly[0][1] * backingScale);
                for (let p = 1; p < poly.length; p++) {
                  ctx.lineTo(poly[p][0] * backingScale, poly[p][1] * backingScale);
                }
                ctx.closePath();
                ctx.fill();
              }
              ctx.restore();
            }

            if (item.cutoutWhiteBg) {
              floodFillEdgeCutout(ctx, targetW, targetH, item.bgThreshold ?? 238);
            }
          }
        })
        .catch(() => {
          // Graceful fallback drawing on canvas if offline/missing
          const canvas = canvasRefs.current[idx];
          if (!canvas) return;
          canvas.width = 400;
          canvas.height = 400;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.fillStyle = '#E7E0CF';
          ctx.beginPath();
          ctx.arc(200, 220, 145, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#12372A';
          ctx.font = '600 22px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(item.name, 200, 225);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [items]);

  // Trigger Motion A timed advance to target item index
  const triggerTimedAdvance = (targetIdx: number, source: 'user' | 'auto') => {
    const n = items.length;
    if (n <= 1) return;
    const a = animRef.current;

    const currentMod = ((Math.round(a.P) % n) + n) % n;
    if (targetIdx === currentMod && a.mode === 'idle') {
      if (source === 'user' && onFrontAction) {
        onFrontAction(items[targetIdx]);
      }
      return;
    }

    // Shortest forward or backward delta in modulo space
    let delta = ((targetIdx - (a.P % n)) + n) % n;
    if (delta > n / 2) delta -= n;
    if (delta === 0) delta = 0;

    if (reducedMotion) {
      a.P = a.P + delta;
      a.targetP = a.P;
      a.mode = 'idle';
      onSelectIndex(targetIdx, source);
      if (source === 'user') setLiveAnnouncement(items[targetIdx].announcement);
      return;
    }

    // Save current poses for seamless interruption blending
    if (a.mode !== 'idle' && a.currentPoses.length === n) {
      a.blendFromPoses = a.currentPoses.map((p) => ({ ...p }));
      a.blendStartMs = performance.now();
    }

    const prevFront = ((Math.round(a.P) % n) + n) % n;
    const slotClicked = ((targetIdx - prevFront) + n) % n;

    a.outgoingIdx = prevFront;
    a.popIdx = slotClicked >= 2 ? targetIdx : -1;
    a.timedFromP = a.P;
    a.timedToP = a.P + (slotClicked > 0 ? slotClicked : delta);
    a.timedStartMs = performance.now();
    a.slot1GrowStartMs = performance.now() + 33 + 520;
    a.mode = 'timed';
    a.targetP = a.timedToP;
    a.velP = 0;

    onSelectIndex(targetIdx, source);
    if (source === 'user') {
      a.lastUserInteractionMs = performance.now();
      setLiveAnnouncement(items[targetIdx].announcement);
    }
  };

  // Autoplay interval (4000ms on Welcome & Home only)
  useEffect(() => {
    if (!autoplay || reducedMotion || items.length <= 1) return;
    const timer = window.setInterval(() => {
      if (document.hidden || pauseAutoplay) return;
      const now = performance.now();
      const a = animRef.current;
      if (a.dragging || a.mode !== 'idle') return;
      if (now - a.lastUserInteractionMs < 6000) return;
      if (lastPanelTouchAt > 0 && now - lastPanelTouchAt < 6000) return;
      const current = ((Math.round(a.P) % items.length) + items.length) % items.length;
      triggerTimedAdvance((current + 1) % items.length, 'auto');
    }, 4000);
    return () => window.clearInterval(timer);
  }, [autoplay, reducedMotion, pauseAutoplay, lastPanelTouchAt, items.length]);

  // Single rAF loop driving ramp geometry, Motion A, Motion B, spring physics, and pill placement
  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      const stageEl = stageRef.current;
      const n = items.length;
      if (stageEl && n > 0) {
        const rect = stageEl.getBoundingClientRect();
        const W = Math.max(240, rect.width);
        const H = Math.max(220, rect.height);
        const isStacked = layoutMode === 'stacked';
        const floorY = isStacked ? H - Math.max(14, H * 0.045) : H * 0.838;

        let titleBottom = 100;
        if (headlineRef.current) {
          const hRect = headlineRef.current.getBoundingClientRect();
          titleBottom = Math.max(40, hRect.bottom - rect.top);
        }

        const slotTable = getSlotTable(n);
        const maxAspect = Math.max(
          0.65,
          ...items.map((it) => it.crop.w / Math.max(1, it.crop.h))
        );
        const dxWide = n > 1 ? Math.max(0.12, slotTable[0].xWide - slotTable[1].xWide) : 0.3;
        const dxStacked = n > 1 ? Math.max(0.12, slotTable[0].xStacked - slotTable[1].xStacked) : 0.3;
        const halfFactor = n > 1 ? 0.5 * (slotTable[0].scale + slotTable[1].scale) : 0.5;
        const spacingCapWide = ((dxWide - 0.045) * W) / (halfFactor * maxAspect);
        const spacingCapStacked = ((dxStacked - 0.045) * W) / (halfFactor * maxAspect);

        const S = isStacked
          ? Math.max(80, Math.min((floorY - titleBottom - 28) / 1.015, W * 0.58, spacingCapStacked))
          : Math.max(80, Math.min(H * 0.62, W * 0.48, spacingCapWide));

        const a = animRef.current;
        a.stageW = W;
        a.stageH = H;
        a.S = S;
        a.floorY = floorY;

        // Advance P based on active motion mode
        if (a.mode === 'timed') {
          const elapsed = now - a.timedStartMs;
          if (elapsed < a.timedDelayMs) {
            // 33ms delay before glide
          } else {
            const rawT = (elapsed - a.timedDelayMs) / a.timedDurationMs;
            if (rawT >= 1) {
              a.P = a.timedToP;
              a.mode = 'idle';
              a.outgoingIdx = -1;
              a.popIdx = -1;
            } else {
              const eased = cubicBezier(0.75, 0, 0.3, 0.95, rawT);
              a.P = lerp(a.timedFromP, a.timedToP, eased);
            }
          }
        } else if (a.mode === 'spring') {
          // Critically damped spring omega = 8.5 / s, zeta = 1
          const omega = 8.5;
          const x = a.P - a.targetP;
          const accel = -omega * omega * x - 2 * omega * a.velP;
          a.velP += accel * dt;
          a.P += a.velP * dt;
          a.fastScrolling = Math.abs(a.velP) > 2.2;
          if (Math.abs(a.P - a.targetP) < 0.0015 && Math.abs(a.velP) < 0.015) {
            a.P = a.targetP;
            a.velP = 0;
            a.mode = 'idle';
            a.fastScrolling = false;
          }
        }

        // Compute pose for each item
        const poses: RenderedPose[] = [];
        const blendElapsed = now - a.blendStartMs;
        const blendFactor = a.blendFromPoses.length === n && blendElapsed < 280 ? smoothstep(blendElapsed / 280) : 1;

        for (let i = 0; i < n; i++) {
          const floatSlot = ((i - a.P) % n + n) % n;
          let pose = samplePoseForFloatSlot(floatSlot, n, W, H, S, floorY, isStacked);

          // Motion A special choreography: outgoing ghost & slot 2+ pop & slot 1 grow
          if (a.mode === 'timed') {
            const elapsed = now - a.timedStartMs;
            const tGlide = Math.max(0, Math.min(1, (elapsed - a.timedDelayMs) / a.timedDurationMs));

            // Outgoing front travels behind the line as a blurred translucent ghost
            if (i === a.outgoingIdx) {
              pose.zIndex = 3;
              pose.blur = Math.sin(tGlide * Math.PI) * 7.5;
              pose.opacity = lerp(0.85, getSlotTable(n)[n - 1].opacity, tGlide);
            }

            // Click on slot 2+ pops to front size in place in 75ms before gliding
            if (i === a.popIdx && elapsed < a.popDurationMs + a.timedDelayMs) {
              const popT = smoothstep(elapsed / a.popDurationMs);
              pose.scale = lerp(pose.scale, 1.0, popT * 0.65);
              pose.zIndex = 11;
            }

            // New slot 1 settles with a 230ms smoothstep grow
            const newSlot1 = ((Math.round(a.timedToP) + 1) % n + n) % n;
            if (i === newSlot1 && now >= a.slot1GrowStartMs) {
              const growT = smoothstep((now - a.slot1GrowStartMs) / 230);
              const targetScale = getSlotTable(n)[Math.min(1, n - 1)].scale;
              pose.scale = lerp(targetScale * 0.94, targetScale, growT);
            }
          }

          if (blendFactor < 1 && a.blendFromPoses[i]) {
            const prev = a.blendFromPoses[i];
            pose = {
              x: lerp(prev.x, pose.x, blendFactor),
              footY: lerp(prev.footY, pose.footY, blendFactor),
              scale: lerp(prev.scale, pose.scale, blendFactor),
              opacity: lerp(prev.opacity, pose.opacity, blendFactor),
              blur: lerp(prev.blur, pose.blur, blendFactor),
              zIndex: pose.zIndex,
            };
          }

          poses.push(pose);

          // Apply transforms directly to DOM node, canvas size, floor shadow, and accessible slot button
          const node = nodeRefs.current[i];
          const canvas = canvasRefs.current[i];
          const btn = btnRefs.current[i];
          const item = items[i];
          const aspect = item.crop.w / Math.max(1, item.crop.h);
          const heroH = S * pose.scale;
          const heroW = heroH * aspect;
          // Keep hero comfortably inside horizontal stage edges so front logo never clips
          const clampedX = Math.max(heroW * 0.5 + 10, Math.min(W - heroW * 0.5 - 14, pose.x));
          pose.x = clampedX;

          if (node) {
            node.style.transform = `translate3d(${clampedX - heroW / 2}px, ${pose.footY - heroH}px, 0)`;
            node.style.width = `${heroW}px`;
            node.style.height = `${heroH}px`;
            node.style.opacity = `${pose.opacity}`;
            node.style.zIndex = `${pose.zIndex}`;
            node.style.filter = pose.blur > 0.1 ? `blur(${pose.blur.toFixed(2)}px)` : 'none';

            const shadowEl = node.querySelector('.sb-hero-shadow') as HTMLDivElement | null;
            if (shadowEl) {
              shadowEl.style.width = `${heroW * 0.84}px`;
              shadowEl.style.height = `${Math.max(8, heroH * 0.09)}px`;
              shadowEl.style.bottom = `${-heroH * 0.025}px`;
              shadowEl.style.opacity = `${Math.min(1, pose.opacity)}`;
            }
          }
          if (canvas) {
            canvas.style.width = `${heroW}px`;
            canvas.style.height = `${heroH}px`;
          }
          if (btn) {
            btn.style.left = `${clampedX - heroW / 2}px`;
            btn.style.top = `${pose.footY - heroH}px`;
            btn.style.width = `${heroW}px`;
            btn.style.height = `${heroH}px`;
            btn.style.zIndex = `${pose.zIndex + 2}`;
          }
        }
        a.currentPoses = poses;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [items, layoutMode, reducedMotion]);

  // Update hovered/focused pill position cleanly
  useEffect(() => {
    const activePillIdx = hoveredIndex ?? focusedIndex;
    const a = animRef.current;
    if (activePillIdx === null || a.dragging || a.fastScrolling || !a.currentPoses[activePillIdx]) {
      setPillState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const pose = a.currentPoses[activePillIdx];
    const item = items[activePillIdx];
    if (!item) return;

    const heroH = a.S * pose.scale;
    const rawTop = pose.footY - heroH - 10;
    const clampedTop = Math.max(42, Math.min(a.stageH - 12, rawTop));
    const clampedLeft = Math.max(90, Math.min(a.stageW - 90, pose.x));

    setPillState({
      text: item.pillText,
      left: clampedLeft,
      top: clampedTop,
      visible: true,
    });
  }, [hoveredIndex, focusedIndex, activeIndex, items]);

  // Motion B: Wheel handler (1 notch = 1 outlet, 130ms settle-snap)
  const wheelAccumRef = useRef(0);
  const wheelSnapTimerRef = useRef<number | null>(null);

  const handleWheel = (e: React.WheelEvent) => {
    if (items.length <= 1) return;
    // Only capture wheel on the stage itself
    const a = animRef.current;
    a.lastUserInteractionMs = performance.now();
    wheelAccumRef.current += e.deltaY;

    if (Math.abs(wheelAccumRef.current) >= 36) {
      const dir = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;

      if (a.mode !== 'spring' && a.currentPoses.length === items.length) {
        a.blendFromPoses = a.currentPoses.map((p) => ({ ...p }));
        a.blendStartMs = performance.now();
      }

      const nextTarget = Math.round(a.targetP) + dir;
      a.targetP = nextTarget;
      a.mode = reducedMotion ? 'idle' : 'spring';
      if (reducedMotion) a.P = nextTarget;

      const n = items.length;
      const nextMod = ((nextTarget % n) + n) % n;
      onSelectIndex(nextMod, 'user');
      setLiveAnnouncement(items[nextMod].announcement);
    }

    if (wheelSnapTimerRef.current) window.clearTimeout(wheelSnapTimerRef.current);
    wheelSnapTimerRef.current = window.setTimeout(() => {
      wheelAccumRef.current = 0;
    }, 130);
  };

  // Motion B: Pointer drag with 6px threshold, 100ms flick velocity (max +-2), click swallow
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || items.length <= 1) return;
    const a = animRef.current;
    a.dragging = true;
    a.dragMoved = false;
    a.dragPointerId = e.pointerId;
    a.dragStartX = e.clientX;
    a.dragStartP = a.P;
    a.dragSamples = [{ t: performance.now(), x: e.clientX }];
    a.lastUserInteractionMs = performance.now();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const a = animRef.current;
    if (!a.dragging || e.pointerId !== a.dragPointerId) return;
    const dx = e.clientX - a.dragStartX;
    if (!a.dragMoved && Math.abs(dx) >= 6) {
      a.dragMoved = true;
      if (a.mode === 'timed' && a.currentPoses.length === items.length) {
        a.blendFromPoses = a.currentPoses.map((p) => ({ ...p }));
        a.blendStartMs = performance.now();
      }
      a.mode = 'drag';
      setHoveredIndex(null);
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (a.dragMoved) {
      const pixelsPerLook = Math.max(140, a.stageW * 0.28);
      // Dragging left moves next item toward front (+P)
      a.P = a.dragStartP - dx / pixelsPerLook;
      const now = performance.now();
      a.dragSamples.push({ t: now, x: e.clientX });
      a.dragSamples = a.dragSamples.filter((s) => now - s.t <= 100);
    }
  };

  const finishDrag = (e: React.PointerEvent) => {
    const a = animRef.current;
    if (!a.dragging || e.pointerId !== a.dragPointerId) return;
    a.dragging = false;

    if (a.dragMoved) {
      const now = performance.now();
      const recent = a.dragSamples.filter((s) => now - s.t <= 100);
      let flickSteps = 0;
      if (recent.length >= 2) {
        const dtMs = Math.max(16, recent[recent.length - 1].t - recent[0].t);
        const vx = (recent[recent.length - 1].x - recent[0].x) / dtMs; // px/ms
        const looksVel = (-vx * 220) / Math.max(140, a.stageW * 0.28);
        flickSteps = Math.max(-2, Math.min(2, Math.round(looksVel)));
      }
      const snapped = Math.round(a.P) + flickSteps;
      a.targetP = snapped;
      a.mode = reducedMotion ? 'idle' : 'spring';
      if (reducedMotion) a.P = snapped;

      const n = items.length;
      const nextMod = ((snapped % n) + n) % n;
      onSelectIndex(nextMod, 'user');
      setLiveAnnouncement(items[nextMod].announcement);

      // Keep dragMoved true briefly so the immediately following click is swallowed
      window.setTimeout(() => {
        animRef.current.dragMoved = false;
      }, 40);
    }
  };

  const studioStyle = useMemo(
    () =>
      studioPlateUrl
        ? { backgroundImage: `url(${studioPlateUrl})` }
        : { background: 'radial-gradient(circle at 72% 44%, rgba(224,122,47,.14), transparent 56%)' },
    [studioPlateUrl]
  );

  return (
    <section
      ref={stageRef}
      className="sb-queue-stage"
      aria-label="Campus outlet showcase queue"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      <div className="sb-studio-plate" style={studioStyle} aria-hidden="true" />
      <div className="sb-studio-wash" aria-hidden="true" />

      {headerSlot && <div className="sb-queue-header">{headerSlot}</div>}

      {headlineSlot && (
        <div ref={headlineRef} className="sb-queue-headline-wrap">
          {headlineSlot}
          {bannerSlot}
        </div>
      )}

      {/* Ramp heroes */}
      <div className="sb-queue-ramp">
        {items.map((item, idx) => (
          <React.Fragment key={item.id}>
            <div
              ref={(el) => {
                nodeRefs.current[idx] = el;
              }}
              className="sb-hero-node"
              aria-hidden="true"
            >
              <div className="sb-hero-shadow" />
              <canvas
                ref={(el) => {
                  canvasRefs.current[idx] = el;
                }}
                className="sb-hero-canvas"
              />
            </div>

            <button
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              className="sb-slot-btn"
              aria-label={
                idx === activeIndex
                  ? `${item.name}, current selection`
                  : `Show ${item.name}`
              }
              aria-pressed={idx === activeIndex}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex((cur) => (cur === idx ? null : cur))}
              onFocus={() => setFocusedIndex(idx)}
              onBlur={() => setFocusedIndex((cur) => (cur === idx ? null : cur))}
              onClick={(e) => {
                if (animRef.current.dragMoved) {
                  e.preventDefault();
                  return;
                }
                triggerTimedAdvance(idx, 'user');
              }}
            />
          </React.Fragment>
        ))}
      </div>

      {/* Hover / focus tooltip pill */}
      {pillState.visible && (
        <div
          className="sb-queue-pill"
          style={{ left: `${pillState.left}px`, top: `${pillState.top}px` }}
          role="status"
        >
          {pillState.text}
        </div>
      )}

      {/* Compact indicator dots */}
      {items.length > 1 && (
        <div className="sb-queue-dots" aria-label="Select item in queue">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className="sb-queue-dot"
              data-active={idx === activeIndex}
              aria-label={`Jump to ${item.name}`}
              onClick={() => triggerTimedAdvance(idx, 'user')}
            />
          ))}
        </div>
      )}

      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>
    </section>
  );
};
