import { useMemo, type ReactNode } from 'react';
import {
  BoxGeometry,
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Path,
  Shape,
  Vector2,
  type Material,
} from 'three';

// Geometry helpers shared by every church. All UVs are in metres, so a
// texture tiled with `tile(tex, 2)` looks the same size on every surface.

export type Range = [number, number];

export const both = (fn: (s: 1 | -1) => ReactNode) => (
  <>
    {fn(-1)}
    {fn(1)}
  </>
);
export const mirror = ([a, b]: Range, s: 1 | -1): Range => (s === 1 ? [a, b] : [-b, -a]);

/** Scale a geometry's 0–1 UVs by su, sv (e.g. to its size in metres). */
export function metreUV<G extends BufferGeometry>(g: G, su: number, sv: number): G {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return g;
}

const boxes = new Map<string, BoxGeometry>();

/** A box whose six faces each have metre UVs. Cached by size. */
export function box(w: number, h: number, d: number): BoxGeometry {
  const key = `${w},${h},${d}`;
  let g = boxes.get(key);
  if (!g) {
    g = new BoxGeometry(w, h, d);
    // Faces in BoxGeometry order: +x, -x, +y, -y, +z, -z; four vertices each.
    const scale = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      for (let v = 0; v < 4; v++) {
        const i = f * 4 + v;
        uv.setXY(i, uv.getX(i) * scale[f][0], uv.getY(i) * scale[f][1]);
      }
    }
    boxes.set(key, g);
  }
  return g;
}

/** An axis-aligned box given by its extents on each axis. */
export function Slab({ x, y, z, m }: { x: Range; y: Range; z: Range; m: Material }) {
  return (
    <mesh
      position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]}
      geometry={box(x[1] - x[0], y[1] - y[0], z[1] - z[0])}
      material={m}
    />
  );
}

/** Points along a pointed (two-centred) Gothic arch, from (-a, 0) over the apex to (a, 0). */
export function pointedArch(a: number, rise: number, segs = 12): Vector2[] {
  const cx = (rise * rise - a * a) / (2 * a);
  const r = a + cx;
  const apex = Math.acos(-cx / r);
  const left: Vector2[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = Math.PI + ((apex - Math.PI) * i) / segs;
    left.push(new Vector2(cx + r * Math.cos(t), r * Math.sin(t)));
  }
  const right = left.slice(0, -1).reverse().map((p) => new Vector2(-p.x, p.y));
  return [...left, ...right];
}

/** Points along a semicircular (Roman) arch from (-a, 0) to (a, 0). */
export function roundArch(a: number, segs = 20, rise = a): Vector2[] {
  return Array.from({ length: segs + 1 }, (_, i) => {
    const t = Math.PI - (Math.PI * i) / segs;
    return new Vector2(a * Math.cos(t), rise * Math.sin(t));
  });
}

const shift = (pts: Vector2[], dx: number, dy: number) => pts.map((p) => new Vector2(p.x + dx, p.y + dy));

/**
 * Sweep a profile in the x–y plane along z, like a barrel vault. UVs run along
 * the profile and along z, in metres, or 0–1 across the whole surface with `unit`.
 */
export function sweep(profile: Vector2[], z0: number, z1: number, unit = false): BufferGeometry {
  const lengths = [0];
  for (let i = 1; i < profile.length; i++) lengths.push(lengths[i - 1] + profile[i].distanceTo(profile[i - 1]));
  const total = lengths[lengths.length - 1];
  const pos: number[] = [];
  const uv: number[] = [];
  profile.forEach((p, i) => {
    pos.push(p.x, p.y, z0, p.x, p.y, z1);
    const u = unit ? lengths[i] / total : lengths[i];
    uv.push(u, 0, u, unit ? 1 : z1 - z0);
  });
  const index: number[] = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const a = i * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A band of the given thickness following a curve (such as an arch), extruded `depth` along z. */
export function band(curve: Vector2[], thickness: number, depth: number): ExtrudeGeometry {
  const outer = curve.map((p, i) => {
    const a = curve[Math.max(0, i - 1)];
    const b = curve[Math.min(curve.length - 1, i + 1)];
    const t = new Vector2().subVectors(b, a).normalize();
    return new Vector2(p.x - t.y * thickness, p.y + t.x * thickness);
  });
  const shape = new Shape([...curve, ...outer.reverse()]);
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
}

export interface Opening {
  /** Centre along the wall. */
  at: number;
  halfWidth: number;
  /** Height where the arch starts. */
  spring: number;
  kind: 'round' | 'pointed' | 'square';
  rise?: number;
  /** Bottom of the opening; 0 means it reaches the floor (a door or arcade). */
  sill?: number;
}

function openingOutline(o: Opening): Vector2[] {
  const top =
    o.kind === 'square' ? [new Vector2(-o.halfWidth, 0), new Vector2(o.halfWidth, 0)]
    : o.kind === 'round' ? roundArch(o.halfWidth, 20, o.rise ?? o.halfWidth)
    : pointedArch(o.halfWidth, o.rise ?? o.halfWidth * 1.4);
  return shift(top, o.at, o.spring);
}

/**
 * A wall in its own u–y plane, from u0 to u1 and up to `height` (or along
 * `top`, given right to left, for a gable). Openings that reach the floor are
 * cut into the outline; the others become holes. Extruded `thickness` along +z.
 */
export function wall(u0: number, u1: number, height: number, thickness: number, openings: Opening[] = [], top?: Vector2[]) {
  const floor = openings.filter((o) => !o.sill).sort((a, b) => a.at - b.at);
  const pts: Vector2[] = [new Vector2(u0, 0)];
  for (const o of floor) {
    pts.push(new Vector2(o.at - o.halfWidth, 0), ...openingOutline(o), new Vector2(o.at + o.halfWidth, 0));
  }
  pts.push(new Vector2(u1, 0));
  pts.push(...(top ?? [new Vector2(u1, height), new Vector2(u0, height)]));
  const shape = new Shape(pts);
  for (const o of openings.filter((o) => o.sill)) {
    const outline = openingOutline(o);
    shape.holes.push(new Path([new Vector2(o.at - o.halfWidth, o.sill!), ...outline, new Vector2(o.at + o.halfWidth, o.sill!)]));
  }
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
}

/** Memoised geometry for components; `deps` should list everything the factory reads. */
export const useGeometry = <G extends BufferGeometry>(factory: () => G, deps: unknown[] = []) => useMemo(factory, deps);
