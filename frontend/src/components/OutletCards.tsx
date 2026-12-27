import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './OutletCards.css';

export interface CardOutlet {
  id: string;
  code: string;
  name: string;
  tagline: string;
  description: string;
  predictedWaitMin: number;
  crowdLevel: string;
  queueLength: number;
  menu: unknown[];
}

interface OutletCardsProps<T extends CardOutlet> {
  outlets: T[];
  reducedMotion: boolean;
  tools: React.ReactNode;
  detailTools: React.ReactNode;
  renderMenu: (outlet: T) => React.ReactNode;
}

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const SHEET_EASE = 'cubic-bezier(.76,0,.18,1)';

/** Logos with their white backgrounds removed. */
const LOGOS: Record<string, string> = {
  'outlet-zc': '/assets/logo-zc-cut.png',
  'outlet-ct': '/assets/logo-ct-cut.png',
  'outlet-ccd': '/assets/logo-ccd-cut.png',
  'outlet-sf': '/assets/logo-sf-cut.png',
};

/** Ink blots that reveal the poster: [cx, cy, delay ms]. */
const BLOBS: Array<[number, number, number]> = [
  [190, 220, 0],
  [430, 400, 120],
  [316, 80, 220],
  [114, 506, 300],
  [506, 166, 360],
  [330, 573, 420],
  [290, 313, 180],
];

/** A bag / search / AI sheet is open on top of the page. */
const sheetOpen = () => Boolean(document.querySelector('.sb-sheet-backdrop'));

const waitText = (o: CardOutlet) => `~${o.predictedWaitMin} min wait / ${o.crowdLevel}`;

const Wordmark: React.FC = () => (
  <span className="ks-logo">
    <img src="/logo-mark.png" className="ks-logo-mark" alt="" />
    <span className="ks-logo-text">
      <span className="ks-logo-main">Smart<em>Bite</em></span>
      <span className="ks-logo-sub">Campus kitchens</span>
    </span>
  </span>
);

/** The outlet's logo on a light plate, drawn in a 600 x 600 space. */
const OutletArt: React.FC<{ outlet: CardOutlet }> = ({ outlet }) => (
  <>
    <rect className="oc-ground" width="600" height="600" />
    <circle className="oc-shade" cx="316" cy="318" r="214" />
    <g className="oc-plate">
      <circle className="oc-dish" cx="300" cy="300" r="214" />
      {LOGOS[outlet.id] && <image href={LOGOS[outlet.id]} x="157" y="157" width="286" height="286" />}
    </g>
  </>
);

export function OutletCards<T extends CardOutlet>({
  outlets,
  reducedMotion,
  tools,
  detailTools,
  renderMenu,
}: OutletCardsProps<T>) {
  const [opened, setOpened] = useState<number | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const detailRef = useRef<HTMLDivElement>(null);
  const blobRefs = useRef<Array<SVGCircleElement | null>>([]);
  const inkRef = useRef<SVGGElement>(null);
  const closing = useRef(false);
  const maskId = 'ink' + useId().replace(/[^a-zA-Z0-9]/g, '');

  /** Clip from the card's own rectangle to the full screen. */
  const sheetFrames = useCallback((i: number): Keyframe[] => {
    const b = cardRefs.current[i]?.getBoundingClientRect() ?? new DOMRect();
    const W = window.innerWidth;
    const H = window.innerHeight;
    return [
      { clipPath: `inset(${b.top}px ${W - b.right}px ${H - b.bottom}px ${b.left}px)` },
      { clipPath: 'inset(0px 0px 0px 0px)' },
    ];
  }, []);

  const closeDetail = useCallback(() => {
    const el = detailRef.current;
    if (!el || opened === null || closing.current) return;
    closing.current = true;
    el.animate(sheetFrames(opened).reverse(), {
      duration: reducedMotion ? 1 : 700,
      easing: SHEET_EASE,
      fill: 'both',
    }).onfinish = () => {
      closing.current = false;
      setOpened(null);
      requestAnimationFrame(() => cardRefs.current[opened]?.focus({ preventScroll: true }));
    };
  }, [opened, reducedMotion, sheetFrames]);

  /* ---------- open sequence ---------- */
  useLayoutEffect(() => {
    const el = detailRef.current;
    if (opened === null || !el) return;
    const anims: Animation[] = [];
    const sheet = el.animate(sheetFrames(opened), {
      duration: reducedMotion ? 1 : 900,
      easing: SHEET_EASE,
      fill: 'both',
    });
    // Drop the finished animation so it leaves no transform or clip behind.
    sheet.onfinish = () => sheet.cancel();
    anims.push(sheet);
    el.querySelectorAll<HTMLElement>('.ks-rise > *').forEach((line, i) => {
      anims.push(
        line.animate([{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }], {
          duration: reducedMotion ? 1 : 900,
          delay: reducedMotion ? 0 : 480 + i * 75,
          easing: EASE,
          fill: 'backwards',
        })
      );
    });
    el.querySelector<HTMLElement>('.ks-close')?.focus({ preventScroll: true });

    const ink = inkRef.current;
    let raf = 0;
    if (reducedMotion) {
      ink?.removeAttribute('mask');
    } else {
      ink?.setAttribute('mask', `url(#${maskId})`);
      const t0 = performance.now() + 380;
      const grow = (now: number) => {
        BLOBS.forEach(([, , delay], i) => {
          const p = Math.min(1, Math.max(0, (now - t0 - delay) / 1250));
          blobRefs.current[i]?.setAttribute('r', String(720 * (1 - (1 - p) ** 3)));
        });
        if (now - t0 < 1900) raf = requestAnimationFrame(grow);
        else ink?.removeAttribute('mask');
      };
      raf = requestAnimationFrame(grow);
    }
    return () => {
      cancelAnimationFrame(raf);
      anims.forEach((a) => a.cancel());
    };
  }, [opened, reducedMotion, sheetFrames, maskId]);

  useEffect(() => {
    if (opened === null) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !sheetOpen()) closeDetail();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opened, closeDetail]);

  const fastest = outlets.reduce(
    (best, o, i) => (o.predictedWaitMin < outlets[best].predictedWaitMin ? i : best),
    0
  );
  const detail = opened === null ? null : outlets[opened];

  return (
    <>
      <main className="oc-root" inert={opened !== null}>
        <header className="ks-top">
          <Wordmark />
          <div className="ks-tools">{tools}</div>
        </header>

        <h1 className="oc-heading">Where are you eating today?</h1>

        <div className="oc-grid">
          {outlets.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              type="button"
              className="oc-card"
              onClick={() => setOpened(i)}
            >
              <span className="oc-art">
                <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                  <OutletArt outlet={o} />
                </svg>
              </span>
              <span className="oc-body">
                <span className="oc-name">{o.name}</span>
                <span className="oc-tagline">{o.tagline}</span>
                <span className="oc-wait">
                  {waitText(o)}
                  {i === fastest && <span className="oc-fastest">Fastest now</span>}
                </span>
                <span className="oc-cta">Open menu</span>
              </span>
            </button>
          ))}
        </div>
        <div className="ks-grain" aria-hidden="true" />
      </main>

      {detail && (
        <div
          ref={detailRef}
          className="ks-detail"
          role="dialog"
          aria-modal="true"
          aria-label={`${detail.name} menu`}
        >
          <div className="ks-detail-top">
            <Wordmark />
            <div className="ks-tools">
              {detailTools}
              <button type="button" className="ks-box ks-close" onClick={closeDetail}>
                Close
              </button>
            </div>
          </div>

          <div className="ks-info">
            <svg className="ks-poster" viewBox="0 0 600 600" aria-hidden="true">
              <defs>
                <filter id={`${maskId}f`} filterUnits="userSpaceOnUse" x="-200" y="-200" width="1000" height="1000">
                  <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves={3} seed={7} />
                  <feDisplacementMap in="SourceGraphic" scale={120} xChannelSelector="R" yChannelSelector="G" />
                </filter>
                <mask id={maskId} maskUnits="userSpaceOnUse" x="-200" y="-200" width="1000" height="1000">
                  <g filter={`url(#${maskId}f)`}>
                    {BLOBS.map(([bx, by], i) => (
                      <circle
                        key={i}
                        ref={(el) => {
                          blobRefs.current[i] = el;
                        }}
                        cx={bx}
                        cy={by}
                        r={0}
                        fill="#fff"
                      />
                    ))}
                  </g>
                </mask>
              </defs>
              <g ref={inkRef}>
                <OutletArt outlet={detail} />
              </g>
            </svg>
            <div className="ks-copy">
              <div className="ks-rise">
                <h2 className="ks-title">{detail.name}</h2>
              </div>
              <div className="ks-rise">
                <p className="ks-lbl ks-accent">{waitText(detail)}</p>
              </div>
              <div className="ks-rise">
                <p className="ks-lbl ks-muted">
                  {detail.menu.length} dishes / {detail.queueLength} in queue
                </p>
              </div>
              <div className="ks-rise">
                <p className="ks-desc">{detail.description}</p>
              </div>
            </div>
          </div>

          <div className="ks-menu ks-rise">
            <div className="ks-menu-inner">{renderMenu(detail)}</div>
          </div>
        </div>
      )}
    </>
  );
}
