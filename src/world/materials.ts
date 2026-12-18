import { AdditiveBlending, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, SpriteMaterial } from 'three';
import { glowTexture, iconTexture, planksTexture, tile } from './textures.ts';

/** Build something the first time it's asked for, so each church only makes the materials it uses. */
export function once<T>(make: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= make());
}

// Shared by every church: furniture, metalwork and candles.
export const oak = new MeshStandardMaterial({ color: '#4a3020', roughness: 0.8 });
export const pewWood = once(
  () => new MeshStandardMaterial({ color: '#6b4429', roughness: 0.6, map: tile(planksTexture('#7a4e2e', 3), 2) }),
);
export const iron = new MeshStandardMaterial({ color: '#2a2724', roughness: 0.5, metalness: 0.7 });
export const gold = new MeshStandardMaterial({ color: '#d4aa4f', roughness: 0.28, metalness: 1, emissive: '#3a2808', emissiveIntensity: 0.6 });
export const marble = new MeshStandardMaterial({ color: '#ece6da', roughness: 0.3 });
export const iconPaint = new MeshStandardMaterial({ color: '#1f2c55', roughness: 0.8, emissive: '#1a1e33', emissiveIntensity: 0.4 });
const icons = new Map<string, MeshStandardMaterial>();
/** The painted icon above a candle stand; each stand gets its own, lit faintly so it reads in a dark chapel. */
export function iconMaterial(standId: string) {
  let m = icons.get(standId);
  if (!m) {
    let seed = 7;
    for (const ch of standId) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const map = iconTexture(seed);
    m = new MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.55, metalness: 0.2 });
    icons.set(standId, m);
  }
  return m;
}
export const shadowRecess = new MeshStandardMaterial({ color: '#2b2621', roughness: 1 });

export const wax = new MeshStandardMaterial({ color: '#f3ead8', roughness: 0.6, emissive: '#ffb46b', emissiveIntensity: 0.15 });
export const tinCup = new MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.3, metalness: 0.9, side: DoubleSide });
export const redGlass = new MeshStandardMaterial({
  color: '#a3121e',
  emissive: '#c21a1a',
  emissiveIntensity: 0.8,
  transparent: true,
  opacity: 0.7,
  side: DoubleSide,
});
export const flame = new MeshBasicMaterial({ color: '#ffd38a', toneMapped: false });
export const flameGlow = new SpriteMaterial({
  map: glowTexture(),
  blending: AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});
export const bulb = new MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
/** Clear glass with daylight behind it. */
export const daylight = new MeshBasicMaterial({ color: '#fff4dc', toneMapped: false, side: DoubleSide });
