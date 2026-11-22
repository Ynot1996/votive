import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

// Every texture here is drawn on a canvas at runtime, so the project ships no
// image files. Geometry in the world uses UVs measured in metres (see
// geometry.ts), so `tile(tex, m)` makes one copy of a texture cover m metres.

const GLASS = ['#1d3f9e', '#2a5bd7', '#123080', '#a3122a', '#c42a3a', '#d9a21b', '#6b2a8c', '#1f7a5a'];
const LEAD = '#0d0907';

export function rng(seed: number) {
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

function finish(c: HTMLCanvasElement, color = true) {
  const tex = new CanvasTexture(c);
  if (color) tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Repeat a texture so one copy spans `metres` (on geometry with metre UVs). */
export function tile<T extends Texture>(tex: T, metresX: number, metresY = metresX): T {
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1 / metresX, 1 / metresY);
  return tex;
}

/** Sprinkle per-pixel grain over whatever is already drawn. */
function grain(g: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number) {
  const rand = rng(seed);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

/** Soft blotches, for weathering and mottled plaster. */
function blotches(g: CanvasRenderingContext2D, w: number, h: number, n: number, color: string, maxR: number, seed: number) {
  const rand = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = maxR * (0.3 + rand() * 0.7);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
};

/**
 * Dressed stone laid in courses, with a matching bump map. One texture covers
 * `cols` blocks across and `rows` courses up.
 */
export function ashlarTexture(base: string, seed: number, cols = 4, rows = 6) {
  const W = 512;
  const H = 512;
  const [c, g] = canvas(W, H);
  const [bc, bg] = canvas(W, H);
  const rand = rng(seed);
  const bw = W / cols;
  const bh = H / rows;
  g.fillStyle = shade(base, 0.62);
  g.fillRect(0, 0, W, H);
  bg.fillStyle = '#202020';
  bg.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let i = -1; i < cols + 1; i++) {
      const x = i * bw + off;
      const y = r * bh;
      const k = 0.88 + rand() * 0.22;
      g.fillStyle = shade(base, k);
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      // A lighter top edge and darker bottom edge read as slightly proud stones.
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(x + 2, y + 2, bw - 4, 3);
      g.fillStyle = 'rgba(0,0,0,0.08)';
      g.fillRect(x + 2, y + bh - 6, bw - 4, 4);
      const v = 150 + Math.floor(rand() * 60);
      bg.fillStyle = `rgb(${v},${v},${v})`;
      bg.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }
  blotches(g, W, H, 26, 'rgba(60,50,40,0.10)', 90, seed + 1);
  blotches(g, W, H, 14, 'rgba(255,250,235,0.08)', 70, seed + 2);
  grain(g, W, H, 22, seed + 3);
  grain(bg, W, H, 50, seed + 4);
  return { map: finish(c), bump: finish(bc, false) };
}

/** Lime-washed or stucco wall: mottled, softly uneven. */
export function plasterTexture(base: string, seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  blotches(g, S, S, 40, 'rgba(120,100,80,0.07)', 120, seed);
  blotches(g, S, S, 30, 'rgba(255,255,255,0.10)', 90, seed + 1);
  grain(g, S, S, 12, seed + 2);
  return finish(c);
}

/** Board-formed concrete in 1.8 x 0.9 m panels with tie holes. Covers 3.6 x 3.6 m. */
export function concreteTexture(seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  const [bc, bg] = canvas(S, S);
  const rand = rng(seed);
  bg.fillStyle = '#a0a0a0';
  bg.fillRect(0, 0, S, S);
  const pw = S / 2;
  const ph = S / 4;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) {
      const v = 168 + Math.floor(rand() * 14);
      g.fillStyle = `rgb(${v}, ${v - 2}, ${v - 6})`;
      g.fillRect(x * pw, y * ph, pw, ph);
    }
  }
  blotches(g, S, S, 30, 'rgba(70,70,70,0.08)', 80, seed + 1);
  g.strokeStyle = 'rgba(60,60,60,0.35)';
  bg.strokeStyle = '#606060';
  g.lineWidth = bg.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) {
    for (const ctx of [g, bg]) {
      ctx.beginPath();
      ctx.moveTo(0, i * ph);
      ctx.lineTo(S, i * ph);
      ctx.stroke();
    }
  }
  for (let i = 0; i <= 2; i++) {
    for (const ctx of [g, bg]) {
      ctx.beginPath();
      ctx.moveTo(i * pw, 0);
      ctx.lineTo(i * pw, S);
      ctx.stroke();
    }
  }
  // Six tie holes per panel, as Tadao Ando lays them out.
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) {
      for (let k = 0; k < 6; k++) {
        const hx = x * pw + pw * (k % 3 === 0 ? 0.12 : k % 3 === 1 ? 0.5 : 0.88);
        const hy = y * ph + ph * (k < 3 ? 0.25 : 0.75);
        for (const [ctx, col] of [
          [g, 'rgba(70,70,70,0.75)'],
          [bg, '#303030'],
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(hx, hy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  grain(g, S, S, 16, seed + 2);
  grain(bg, S, S, 30, seed + 3);
  return { map: finish(c), bump: finish(bc, false) };
}

/** Polished marble with veins; used on its own or inside a floor pattern. */
function veins(g: CanvasRenderingContext2D, w: number, h: number, color: string, n: number, seed: number) {
  const rand = rng(seed);
  g.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    let x = rand() * w;
    let y = rand() * h;
    g.lineWidth = 0.6 + rand() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    const dir = rand() * Math.PI * 2;
    for (let s = 0; s < 30; s++) {
      x += Math.cos(dir + (rand() - 0.5) * 1.6) * 9;
      y += Math.sin(dir + (rand() - 0.5) * 1.6) * 9;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

export function marbleTexture(base: string, vein: string, seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  blotches(g, S, S, 20, 'rgba(0,0,0,0.04)', 120, seed);
  veins(g, S, S, vein, 14, seed + 1);
  grain(g, S, S, 6, seed + 2);
  return finish(c);
}

/** Black and white marble laid on the diagonal. One texture covers 2 x 2 tiles. */
export function checkerMarbleTexture(light: string, dark: string, seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = light;
  g.fillRect(0, 0, S, S);
  g.save();
  g.translate(S / 2, S / 2);
  g.rotate(Math.PI / 4);
  const d = S / Math.SQRT2 / 2;
  g.fillStyle = dark;
  for (let y = -2; y < 2; y++) for (let x = -2; x < 2; x++) if ((x + y) % 2 === 0) g.fillRect(x * d, y * d, d, d);
  g.restore();
  veins(g, S, S, 'rgba(120,120,120,0.25)', 18, seed);
  g.strokeStyle = 'rgba(40,30,20,0.35)';
  g.lineWidth = 1.5;
  grain(g, S, S, 6, seed + 1);
  return finish(c);
}

/** Byzantine opus sectile: roundels and squares of coloured stone in a pale field. Covers 4 x 4 m. */
export function opusSectileTexture(seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  const rand = rng(seed);
  g.fillStyle = '#d8d0c2';
  g.fillRect(0, 0, S, S);
  veins(g, S, S, 'rgba(140,130,120,0.25)', 20, seed);
  const cell = S / 2;
  const stones = ['#7a2430', '#2f5a48', '#8a6a3a', '#4a4f6a'];
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const cx = x * cell + cell / 2;
      const cy = y * cell + cell / 2;
      g.strokeStyle = '#6e6458';
      g.lineWidth = 6;
      g.strokeRect(x * cell + 10, y * cell + 10, cell - 20, cell - 20);
      g.fillStyle = stones[Math.floor(rand() * stones.length)];
      g.beginPath();
      g.arc(cx, cy, cell * 0.3, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#e8e0d0';
      g.lineWidth = 8;
      g.stroke();
      g.fillStyle = stones[Math.floor(rand() * stones.length)];
      g.beginPath();
      g.arc(cx, cy, cell * 0.14, 0, Math.PI * 2);
      g.fill();
    }
  }
  grain(g, S, S, 8, seed + 1);
  return finish(c);
}

/** Gold mosaic tesserae, slightly uneven so they catch the light. Covers 1 x 1 m. */
export function goldMosaicTexture(seed: number) {
  const S = 256;
  const [c, g] = canvas(S, S);
  const rand = rng(seed);
  g.fillStyle = '#3a2a10';
  g.fillRect(0, 0, S, S);
  const t = 8;
  for (let y = 0; y < S; y += t) {
    for (let x = 0; x < S; x += t) {
      const k = rand();
      const r = 190 + Math.floor(k * 60);
      g.fillStyle = `rgb(${r}, ${Math.floor(r * 0.78)}, ${Math.floor(r * 0.32)})`;
      g.fillRect(x + 1, y + 1, t - 1.5, t - 1.5);
    }
  }
  return finish(c);
}

/** A painted Baroque sky: deep blue at the crown, cloud banks toward the edges, a gilt frame. */
export function skyFrescoTexture(seed: number) {
  const W = 1024;
  const H = 1024;
  const [c, g] = canvas(W, H);
  // u runs across the vault (0 and 1 are the two springing lines), v along the nave.
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#e9d7b4');
  grad.addColorStop(0.25, '#8fb0d6');
  grad.addColorStop(0.5, '#4a77b8');
  grad.addColorStop(0.75, '#8fb0d6');
  grad.addColorStop(1, '#e9d7b4');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const rand = rng(seed);
  for (let i = 0; i < 160; i++) {
    const side = rand() < 0.5 ? rand() * 0.32 : 1 - rand() * 0.32;
    const x = side * W;
    const y = rand() * H;
    const r = 30 + rand() * 70;
    const cg = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
    cg.addColorStop(0, 'rgba(255,248,235,0.9)');
    cg.addColorStop(0.6, 'rgba(240,220,200,0.45)');
    cg.addColorStop(1, 'rgba(200,180,170,0)');
    g.fillStyle = cg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // A burst of golden light in the middle of the vault.
  const glory = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 260);
  glory.addColorStop(0, 'rgba(255,236,170,0.95)');
  glory.addColorStop(0.4, 'rgba(255,214,120,0.45)');
  glory.addColorStop(1, 'rgba(255,214,120,0)');
  g.fillStyle = glory;
  g.fillRect(0, 0, W, H);
  // Gilt frame bands near each springing line and across the ends.
  g.fillStyle = '#c9a24a';
  for (const x of [W * 0.12, W * 0.88 - 18]) g.fillRect(x, 0, 18, H);
  for (const y of [20, H - 38]) g.fillRect(W * 0.12, y, W * 0.76, 18);
  g.fillStyle = '#f5f0e6';
  g.fillRect(0, 0, W * 0.1, H);
  g.fillRect(W * 0.9, 0, W * 0.1, H);
  grain(g, W, H, 8, seed + 1);
  return finish(c);
}

/** A Romanesque apse: deep blue sky with gold stars. */
export function starryTexture(seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#1d2c5e';
  g.fillRect(0, 0, S, S);
  blotches(g, S, S, 20, 'rgba(10,20,50,0.25)', 90, seed);
  const rand = rng(seed + 1);
  g.fillStyle = '#d9b45a';
  for (let i = 0; i < 70; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 3 + rand() * 4;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const rr = k % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.fill();
  }
  grain(g, S, S, 10, seed + 2);
  return finish(c);
}

/** Wide oak boards. Covers 2 x 2 m. */
export function planksTexture(base: string, seed: number) {
  const S = 512;
  const [c, g] = canvas(S, S);
  const rand = rng(seed);
  const n = 8;
  const w = S / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = shade(base, 0.85 + rand() * 0.3);
    g.fillRect(i * w, 0, w, S);
    g.strokeStyle = 'rgba(0,0,0,0.12)';
    g.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      const x = i * w + rand() * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 6, S * 0.3, x - 6, S * 0.7, x + 2, S);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(i * w, 0, 2, S);
    const cut = rand() * S;
    g.fillRect(i * w, cut, w, 2);
  }
  grain(g, S, S, 14, seed + 1);
  return finish(c);
}

export function groundTexture(base: string, seed: number, speck: string) {
  const S = 256;
  const [c, g] = canvas(S, S);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  blotches(g, S, S, 30, speck, 40, seed);
  grain(g, S, S, 26, seed + 1);
  return finish(c);
}

/** Two-tone stone flagstones, a little worn. One texture covers 2 x 2 slabs. */
export function flagstoneTexture() {
  const S = 256;
  const [c, g] = canvas(S, S);
  const h = S / 2;
  const rand = rng(5);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const dark = (x + y) % 2 === 0;
      const k = 0.92 + rand() * 0.16;
      g.fillStyle = shade(dark ? '#6f675c' : '#a39a8c', k);
      g.fillRect(x * h, y * h, h, h);
    }
  }
  blotches(g, S, S, 12, 'rgba(255,245,225,0.08)', 60, 6);
  g.strokeStyle = '#3f3a33';
  g.lineWidth = 2;
  for (let i = 0; i <= 2; i++) {
    g.beginPath();
    g.moveTo(i * h, 0);
    g.lineTo(i * h, S);
    g.moveTo(0, i * h);
    g.lineTo(S, i * h);
    g.stroke();
  }
  grain(g, S, S, 14, 7);
  return finish(c);
}

/** Paving for a town square. One texture covers 4 x 4 setts. */
export function pavingTexture(base: string, seed: number) {
  const S = 256;
  const [c, g] = canvas(S, S);
  const rand = rng(seed);
  const n = 4;
  const w = S / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      g.fillStyle = shade(base, 0.9 + rand() * 0.14);
      g.fillRect(x * w, y * w, w, w);
    }
  }
  g.strokeStyle = 'rgba(70, 60, 50, 0.5)';
  g.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    g.beginPath();
    g.moveTo(i * w, 0);
    g.lineTo(i * w, S);
    g.moveTo(0, i * w);
    g.lineTo(S, i * w);
    g.stroke();
  }
  grain(g, S, S, 18, seed + 1);
  return finish(c);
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
  // Stone tracery: twelve spokes and petal rings.
  g.strokeStyle = '#3b332a';
  g.lineWidth = 7;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(mid + Math.cos(a) * 22, mid + Math.sin(a) * 22);
    g.lineTo(mid + Math.cos(a) * 252, mid + Math.sin(a) * 252);
    g.stroke();
  }
  for (const r of [112, 204, 252]) {
    g.beginPath();
    g.arc(mid, mid, r, 0, Math.PI * 2);
    g.stroke();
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
  // A stone mullion down the middle, as in a two-light window.
  g.fillStyle = '#3b332a';
  g.fillRect(w / 2 - 4, w * 0.35, 8, h);
  g.lineWidth = 6;
  g.strokeStyle = LEAD;
  g.strokeRect(0, 0, w, h);
  g.restore();
  return finish(c);
}

/** Soft radial glow used as an additive halo around flames and lamps. */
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

/**
 * A painted icon in the Byzantine manner: a haloed figure in a coloured mantle on
 * tooled gold, under a rounded arch. The seed picks the mantle and robe colours.
 */
export function iconTexture(seed: number) {
  const W = 256;
  const H = 384;
  const [c, g] = canvas(W, H);
  const rand = rng(seed);
  const MANTLES = ['#1d3a8a', '#8e1b25', '#1f5e46', '#5a2a78', '#b0641c'];
  const ROBES = ['#7a1520', '#203a7a', '#6b4a1c', '#2c2c5a'];
  const mantle = MANTLES[Math.floor(rand() * MANTLES.length)];
  const robe = ROBES[Math.floor(rand() * ROBES.length)];

  // Dark ground around the arch, then gold leaf inside it.
  g.fillStyle = '#2a1a10';
  g.fillRect(0, 0, W, H);
  const arch = () => {
    g.beginPath();
    g.moveTo(18, H - 14);
    g.lineTo(18, 128);
    g.arc(W / 2, 128, W / 2 - 18, Math.PI, 0);
    g.lineTo(W - 18, H - 14);
    g.closePath();
  };
  arch();
  const leaf = g.createLinearGradient(0, 0, W, H);
  leaf.addColorStop(0, '#f2d27a');
  leaf.addColorStop(0.5, '#c99a3a');
  leaf.addColorStop(1, '#e8c060');
  g.fillStyle = leaf;
  g.fill();
  g.save();
  arch();
  g.clip();
  blotches(g, W, H, 40, 'rgba(120, 80, 20, 0.12)', 30, seed + 1);

  // Halo: a gold disc with tooled rings.
  const hx = W / 2;
  const hy = 118;
  g.fillStyle = '#f6dc8c';
  g.beginPath();
  g.arc(hx, hy, 58, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(110, 70, 10, 0.7)';
  g.lineWidth = 2;
  for (const r of [58, 50]) {
    g.beginPath();
    g.arc(hx, hy, r, 0, Math.PI * 2);
    g.stroke();
  }

  // Robe, then the mantle draped over the shoulders and head.
  g.fillStyle = robe;
  g.beginPath();
  g.moveTo(hx - 34, 180);
  g.quadraticCurveTo(hx, 168, hx + 34, 180);
  g.lineTo(hx + 52, H);
  g.lineTo(hx - 52, H);
  g.closePath();
  g.fill();
  g.fillStyle = mantle;
  g.beginPath();
  g.moveTo(hx, 70);
  g.bezierCurveTo(hx - 52, 72, hx - 54, 140, hx - 44, 176);
  g.bezierCurveTo(hx - 92, 200, hx - 100, 300, hx - 104, H);
  g.lineTo(hx - 30, H);
  g.bezierCurveTo(hx - 34, 290, hx - 20, 230, hx - 8, 200);
  g.lineTo(hx + 8, 200);
  g.bezierCurveTo(hx + 20, 230, hx + 34, 290, hx + 30, H);
  g.lineTo(hx + 104, H);
  g.bezierCurveTo(hx + 100, 300, hx + 92, 200, hx + 44, 176);
  g.bezierCurveTo(hx + 54, 140, hx + 52, 72, hx, 70);
  g.closePath();
  g.fill();
  // Gold trim and folds on the mantle.
  g.strokeStyle = '#e6be5a';
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  g.lineWidth = 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(hx + s * (40 + i * 14), 210 + i * 10);
      g.quadraticCurveTo(hx + s * (56 + i * 14), 290, hx + s * (58 + i * 14), H);
      g.stroke();
    }
  }
  // Three stars on the mantle: brow and shoulders.
  g.fillStyle = '#f4d47a';
  for (const [sx, sy] of [[hx, 82], [hx - 40, 196], [hx + 40, 196]]) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? 2.5 : 6;
      g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    g.fill();
  }

  // Face: an oval with soft shading and simple features.
  const face = g.createRadialGradient(hx - 6, 116, 4, hx, 122, 34);
  face.addColorStop(0, '#e2b48a');
  face.addColorStop(1, '#a8714a');
  g.fillStyle = face;
  g.beginPath();
  g.ellipse(hx, 124, 25, 33, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#4a2a18';
  g.lineWidth = 2;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(hx + s * 10, 118, 5, 2.5, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(hx + s * 4, 109);
    g.quadraticCurveTo(hx + s * 11, 105, hx + s * 17, 110);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(hx, 118);
  g.lineTo(hx - 2, 134);
  g.lineTo(hx + 3, 135);
  g.stroke();
  g.strokeStyle = '#7a3020';
  g.beginPath();
  g.moveTo(hx - 6, 144);
  g.quadraticCurveTo(hx, 146, hx + 6, 144);
  g.stroke();
  g.restore();

  // Inner border along the arch, then age.
  arch();
  g.strokeStyle = '#7a2418';
  g.lineWidth = 5;
  g.stroke();
  grain(g, W, H, 18, seed + 2);
  return finish(c);
}

/** Awning canvas: vertical stripes in two colours with a scalloped hem. */
export function stripeTexture(a: string, b: string) {
  const [c, g] = canvas(256, 128);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect(i * 32, 0, 32, 128);
  }
  // Soft shading toward the hem, as if the fabric curves down.
  const shade = g.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'rgba(255,255,255,0.12)');
  shade.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 256, 128);
  return finish(c);
}

/** A painted shop sign: the name in a serif face, on a coloured board with a thin border. */
export function signTexture(text: string, board: string, ink: string) {
  const [c, g] = canvas(512, 112);
  g.fillStyle = board;
  g.fillRect(0, 0, 512, 112);
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.strokeRect(10, 10, 492, 92);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 58;
  do {
    g.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
    size -= 2;
  } while (g.measureText(text).width > 450 && size > 20);
  g.fillText(text, 256, 60);
  return finish(c);
}

/** A beam of light: bright where it enters (top), fading toward the floor, soft at the edges. */
export function shaftTexture() {
  const W = 64;
  const H = 256;
  const [c, g] = canvas(W, H);
  const across = g.createLinearGradient(0, 0, W, 0);
  across.addColorStop(0, 'rgba(255,255,255,0)');
  across.addColorStop(0.3, 'rgba(255,255,255,1)');
  across.addColorStop(0.7, 'rgba(255,255,255,1)');
  across.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = across;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';
  const along = g.createLinearGradient(0, 0, 0, H);
  along.addColorStop(0, 'rgba(0,0,0,0.9)');
  along.addColorStop(0.6, 'rgba(0,0,0,0.35)');
  along.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = along;
  g.fillRect(0, 0, W, H);
  return finish(c, false);
}

/** A soft pool of light where a beam lands on the floor. */
export function poolTexture() {
  const [c, g] = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return finish(c, false);
}
