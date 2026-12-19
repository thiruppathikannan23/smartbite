import { useEffect, useState } from 'react';

export interface CropBox {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sheet?: string;
  erasePatches?: Array<Array<[number, number]>>;
}

export interface AssetManifest {
  studioPlate: string;
  heroSheet: string;
  heroes: Record<string, CropBox>;
  packshotSheets: Record<string, string>;
  packshots: Record<string, CropBox>;
}

let cachedManifest: AssetManifest | null = null;

export function useAssetManifest(): AssetManifest | null {
  const [manifest, setManifest] = useState<AssetManifest | null>(cachedManifest);

  useEffect(() => {
    if (cachedManifest) return;
    fetch('/assets/manifest.json')
      .then((r) => r.json())
      .then((data: AssetManifest) => {
        cachedManifest = data;
        setManifest(data);
      })
      .catch(() => {
        // manifest optional fallback
      });
  }, []);

  return manifest;
}
