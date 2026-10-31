import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

const GLASS = ['#1d3f9e', '#2a5bd7', '#123080', '#a3122a', '#c42a3a', '#d9a21b', '#6b2a8c', '#1f7a5a'];
const LEAD = '#0d0907';

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function finish(c: HTMLCanvasElement) {
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** A rose window: concentric rings of coloured glass petals in lead tracery. */
export function roseTexture(seed: number) {
  const size = 512;
  const [c, g] = canvas(size, size);
  const rand = rng(seed);
  const mid = size / 2;
  g.fillStyle = LEAD;
  g.fillRect(0, 0, size, size);
  for (let ring = 0; ring < 5; ring++) {
    const inner = 22 + ring * 46;
    const outer = inner + 44;
    const segs = 12 * (ring + 1);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      g.beginPath();
      g.arc(mid, mid, outer, a0, a1);
      g.arc(mid, mid, inner, a1, a0, true);
      g.closePath();
      g.fillStyle = GLASS[Math.floor(rand() * (ring % 2 ? 3 : GLASS.length))];
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = LEAD;
      g.stroke();
    }
  }
  g.beginPath();
  g.arc(mid, mid, 22, 0, Math.PI * 2);
  g.fillStyle = '#d9a21b';
  g.fill();
  return finish(c);
}

/** A pointed lancet window with a mosaic of glass; outside the arch is transparent. */
export function lancetTexture(seed: number) {
  const w = 128;
  const h = 384;
  const [c, g] = canvas(w, h);
  const rand = rng(seed);
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(0, w * 0.6);
  g.quadraticCurveTo(0, 0, w / 2, 0);
  g.quadraticCurveTo(w, 0, w, w * 0.6);
  g.lineTo(w, h);
  g.closePath();
  g.save();
  g.clip();
  const cell = 16;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const r = rand();
      g.fillStyle = r < 0.55 ? GLASS[Math.floor(rand() * 3)] : GLASS[3 + Math.floor(rand() * 5)];
      g.fillRect(x, y, cell, cell);
    }
  }
  g.strokeStyle = LEAD;
  g.lineWidth = 2;
  for (let y = 0; y <= h; y += cell) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
  for (let x = 0; x <= w; x += cell) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  g.lineWidth = 6;
  g.strokeRect(0, 0, w, h);
  g.restore();
  return finish(c);
}

/** Two-tone stone flagstones for the cathedral floor. */
export function flagstoneTexture(repeatX: number, repeatY: number) {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#8d8579';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#6f675c';
  g.fillRect(0, 0, 64, 64);
  g.fillRect(64, 64, 64, 64);
  g.strokeStyle = '#4f483f';
  g.lineWidth = 2;
  g.strokeRect(0, 0, 128, 128);
  g.strokeRect(0, 0, 64, 64);
  g.strokeRect(64, 64, 64, 64);
  const tex = finish(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/** Paving for the square. */
export function pavingTexture(repeatX: number, repeatY: number) {
  const [c, g] = canvas(128, 128);
  const rand = rng(7);
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 128; x += 32) {
      const v = 190 + Math.floor(rand() * 18);
      g.fillStyle = `rgb(${v}, ${v - 8}, ${v - 22})`;
      g.fillRect(x, y, 32, 32);
    }
  }
  g.strokeStyle = 'rgba(90, 80, 65, 0.5)';
  g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 128);
    g.moveTo(0, i);
    g.lineTo(128, i);
    g.stroke();
  }
  const tex = finish(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/** Soft radial glow used as an additive halo around candle flames. */
export function glowTexture() {
  const [c, g] = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 210, 140, 1)');
  grad.addColorStop(0.25, 'rgba(255, 170, 80, 0.45)');
  grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return finish(c);
}
