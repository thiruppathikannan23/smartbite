import React, { useEffect, useRef } from 'react';
import { CropBox } from '../utils/assets';

interface PackshotBoxProps {
  crop?: CropBox;
  alt: string;
  className?: string;
  children?: React.ReactNode;
}

const packSheetCache = new Map<string, Promise<HTMLImageElement>>();

function loadPackSheet(url: string): Promise<HTMLImageElement> {
  const existing = packSheetCache.get(url);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
  packSheetCache.set(url, p);
  return p;
}

/**
 * Renders an exact dish crop from its 4x2 studio packshot sheet inside a seamless --pack container.
 */
export const PackshotBox: React.FC<PackshotBoxProps> = ({ crop, alt, className, children }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!crop?.sheet) return;
    let active = true;
    loadPackSheet(crop.sheet)
      .then((img) => {
        if (!active) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const size = 240;
        if (canvas.width !== size || canvas.height !== size) {
          canvas.width = size;
          canvas.height = size;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, size, size);

        // Soft feathered edge blending sheet tone (#D9D3C4) into --pack (#E7E0CF)
        const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size * 0.52);
        grad.addColorStop(0, 'rgba(231, 224, 207, 0)');
        grad.addColorStop(1, 'rgba(231, 224, 207, 0.92)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [crop?.sheet, crop?.x, crop?.y, crop?.w, crop?.h]);

  return (
    <div className={className} aria-label={alt}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          objectFit: 'contain',
          borderRadius: 'inherit',
        }}
      />
      {children}
    </div>
  );
};
