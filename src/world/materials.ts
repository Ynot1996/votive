import { AdditiveBlending, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, SpriteMaterial } from 'three';
import { glowTexture, lancetTexture, roseTexture } from './textures.ts';

export const stoneOuter = new MeshStandardMaterial({ color: '#c8bca6', roughness: 0.95 });
export const stoneInner = new MeshStandardMaterial({ color: '#9a8f80', roughness: 0.95, side: DoubleSide });
export const stoneDark = new MeshStandardMaterial({ color: '#7d7366', roughness: 0.95 });
export const shadowRecess = new MeshStandardMaterial({ color: '#2b2621', roughness: 1 });
export const roofLead = new MeshStandardMaterial({ color: '#5d6670', roughness: 0.7, metalness: 0.3 });
export const oak = new MeshStandardMaterial({ color: '#4a3020', roughness: 0.8 });
export const pewWood = new MeshStandardMaterial({ color: '#5b3a24', roughness: 0.75 });
export const iron = new MeshStandardMaterial({ color: '#2a2724', roughness: 0.5, metalness: 0.7 });
export const gold = new MeshStandardMaterial({ color: '#c9a24a', roughness: 0.35, metalness: 0.9 });
export const marble = new MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.4 });
export const iconPaint = new MeshStandardMaterial({ color: '#1f2c55', roughness: 0.8, emissive: '#1a1e33', emissiveIntensity: 0.4 });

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

export const roseMaterials = [1, 2, 3].map(
  (seed) => new MeshBasicMaterial({ map: roseTexture(seed), side: DoubleSide, toneMapped: false }),
);
export const lancetMaterials = [11, 12, 13, 14].map(
  (seed) => new MeshBasicMaterial({ map: lancetTexture(seed), alphaTest: 0.5, side: DoubleSide, toneMapped: false }),
);
