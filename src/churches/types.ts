import type { ComponentType } from 'react';
import type { ChurchInfo } from '../../shared/churches.ts';
import type { Pew } from '../../shared/layout.ts';

export interface Circle {
  x: number;
  z: number;
  r: number;
}

export interface Box {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

/** A beam of daylight through a window, from where it enters to where it lands. */
export interface Shaft {
  from: [number, number, number];
  to: [number, number, number];
  width: number;
  color: string;
  /** 0–1; defaults to 1. */
  strength?: number;
}

/** Everything the shared scene, collision, crowd and audio need to know about one church. */
export interface ChurchWorld {
  info: ChurchInfo;
  /** The building, inside and out, plus anything unique on its grounds. */
  Building: ComponentType<{ doorsOpen: boolean }>;
  spawn: { x: number; z: number };
  /** Walkable ground outside, in front of the door. */
  grounds: {
    minX: number;
    maxX: number;
    minZ: number;
    surface: 'paving' | 'grass' | 'travertine' | 'gravel';
    surround: string;
    trees: { kind: 'plane' | 'cypress' | 'oak'; x: number; z: number }[];
    obstacles?: (Circle | Box)[];
    /** Rope barriers for the queue at the door; on unless set to false. */
    queue?: boolean;
  };
  interior: {
    /** True if (x, z) is inside the walls; checked only past the doorway. */
    contains: (x: number, z: number) => boolean;
    obstacles: (Circle | Box)[];
  };
  pews: Pew[];
  /** Where other visitors stand when there are no pews, or once the pews are full. */
  standing: { x: number; z: number }[];
  light: {
    sky: string;
    /** Background and fog colour once inside. */
    air: string;
    insideSun: number;
    insideHemi: number;
    fogInside: number;
  };
  shafts: Shaft[];
  /** Places outside you can use when standing close, such as café counters. */
  spots?: { id: string; x: number; z: number }[];
  sound: { reverbSeconds: number; music: 'organ' | 'chant' | 'none' };
}
