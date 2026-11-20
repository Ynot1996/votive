import { createStore } from './store.ts';

// Every sound is synthesised with the Web Audio API, so there are no audio
// files. Signals run dry to the speakers and through a convolution reverb whose
// impulse response is generated to match the size of each church.
//
//   footsteps ─┬────────────────► master ─► speakers
//   bell       ├─► reverb send ─► convolver ─┘
//   music ─────┘
//   room tone / street (crossfaded on entering)

export type Music = 'organ' | 'chant' | 'none';

function loadMuted() {
  try {
    return localStorage.getItem('votive:muted') === '1';
  } catch {
    return false;
  }
}

export const sound = createStore({ muted: loadMuted(), started: false });

let ctx: AudioContext | null = null;
let master: GainNode;
let reverb: ConvolverNode;
let reverbIn: GainNode;
let room: GainNode;
let street: GainNode;
let musicBus: GainNode;
let noise: AudioBuffer;

let profile: { reverbSeconds: number; music: Music } = { reverbSeconds: 3, music: 'none' };
let inside = false;
let musicTimer: ReturnType<typeof setTimeout> | null = null;

/** Browsers only allow audio after the person interacts with the page; call this from a click or key press. */
export function startAudio() {
  if (ctx) {
    void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = sound.get().muted ? 0 : 0.9;
  master.connect(ctx.destination);

  reverb = ctx.createConvolver();
  reverbIn = ctx.createGain();
  reverbIn.connect(reverb);
  const wet = ctx.createGain();
  wet.gain.value = 0.8;
  reverb.connect(wet).connect(master);

  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const d = noise.getChannelData(0);
  // Brown noise: integrated white noise, a soft low rumble.
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }

  room = ambience(260, 0.0);
  street = ambience(900, 0.0);

  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(master);
  musicBus.connect(reverbIn);

  applyProfile();
  setInside(inside);
  sound.set({ started: true });
}

function ambience(cutoff: number, level: number) {
  const src = ctx!.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const lp = ctx!.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  const g = ctx!.createGain();
  g.gain.value = level;
  src.connect(lp).connect(g).connect(master);
  src.start();
  return g;
}

/** Decaying stereo noise: a believable room response for a space of this size. */
function impulse(seconds: number) {
  const rate = ctx!.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx!.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return buf;
}

function applyProfile() {
  if (!ctx) return;
  reverb.buffer = impulse(profile.reverbSeconds);
  scheduleMusic();
}

export function setChurchSound(p: { reverbSeconds: number; music: Music }) {
  profile = p;
  applyProfile();
}

export function setInside(value: boolean) {
  inside = value;
  if (!ctx) return;
  const t = ctx.currentTime;
  room.gain.setTargetAtTime(value ? 0.05 : 0, t, 1.2);
  street.gain.setTargetAtTime(value ? 0.008 : 0.05, t, 1.2);
  musicBus.gain.setTargetAtTime(value && profile.music !== 'none' ? 1 : 0, t, 2.5);
}

export function setMuted(muted: boolean) {
  sound.set({ muted });
  try {
    localStorage.setItem('votive:muted', muted ? '1' : '0');
  } catch {
    // Storage can be unavailable (private mode); muting still works for this visit.
  }
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.1);
}

/** A footstep: a short burst of filtered noise, echoing more indoors. */
export function footstep() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 380 + Math.random() * 380;
  bp.Q.value = 1.3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(inside ? 0.7 : 0.45, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  src.connect(bp).connect(g);
  g.connect(master);
  const send = ctx.createGain();
  send.gain.value = inside ? 0.5 : 0.03;
  g.connect(send).connect(reverbIn);
  src.start(t, Math.random() * 3, 0.15);
}

/** A small hand bell, struck when a candle is lit. Partials follow a real bell's ratios. */
export function bell() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const f = 880;
  const partials: [number, number, number][] = [
    [0.5, 0.35, 3.5],
    [1, 0.5, 2.8],
    [1.2, 0.25, 2.2],
    [1.5, 0.18, 1.8],
    [2, 0.22, 1.4],
    [2.74, 0.1, 0.9],
    [3.76, 0.06, 0.6],
  ];
  for (const [ratio, amp, decay] of partials) {
    const o = ctx.createOscillator();
    o.frequency.value = f * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp * 0.25, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g);
    g.connect(master);
    g.connect(reverbIn);
    o.start(t);
    o.stop(t + decay + 0.1);
  }
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// A slow, quiet progression for the organ (D minor: i–VI–III–VII), in MIDI notes.
const ORGAN_CHORDS = [
  [38, 50, 57, 62, 65],
  [34, 46, 53, 62, 65],
  [41, 53, 57, 60, 65],
  [36, 48, 55, 64, 67],
];
// A Dorian chant line over a held drone on D.
const CHANT = [62, 64, 65, 64, 62, 60, 62, 65, 67, 65, 64, 62];

function scheduleMusic() {
  if (musicTimer) clearTimeout(musicTimer);
  musicTimer = null;
  if (!ctx || profile.music === 'none') return;
  let step = 0;
  const tick = () => {
    if (!ctx) return;
    if (profile.music === 'organ') {
      organChord(ORGAN_CHORDS[step % ORGAN_CHORDS.length], 8);
      musicTimer = setTimeout(tick, 7000);
    } else {
      if (step % CHANT.length === 0) voice(hz(50), 2.4 * CHANT.length, 0.5);
      voice(hz(CHANT[step % CHANT.length]), 2.6, 0.35);
      musicTimer = setTimeout(tick, step % CHANT.length === CHANT.length - 1 ? 6000 : 2400);
    }
    step++;
  };
  tick();
}

/** Flue pipes: a sine with a quieter octave above, swelling in and dying away. */
function organChord(notes: number[], seconds: number) {
  const t = ctx!.currentTime;
  const lp = ctx!.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1600;
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.022, t + 2.2);
  g.gain.setValueAtTime(0.022, t + seconds - 2.5);
  g.gain.linearRampToValueAtTime(0, t + seconds);
  lp.connect(g).connect(musicBus);
  for (const n of notes) {
    for (const [mult, type, level] of [
      [1, 'sine', 1],
      [2, 'triangle', 0.35],
    ] as const) {
      const o = ctx!.createOscillator();
      o.type = type;
      o.frequency.value = hz(n) * mult;
      o.detune.value = (Math.random() - 0.5) * 6;
      const lg = ctx!.createGain();
      lg.gain.value = level;
      o.connect(lg).connect(lp);
      o.start(t);
      o.stop(t + seconds + 0.1);
    }
  }
}

/** A sung "oh": a sawtooth shaped by two vowel formants, with a gentle vibrato. */
function voice(freq: number, seconds: number, level: number) {
  const t = ctx!.currentTime;
  const o = ctx!.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = freq;
  const vib = ctx!.createOscillator();
  vib.frequency.value = 5;
  const vibDepth = ctx!.createGain();
  vibDepth.gain.value = freq * 0.006;
  vib.connect(vibDepth).connect(o.frequency);
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.012 * level, t + 0.4);
  g.gain.setValueAtTime(0.012 * level, t + seconds - 0.6);
  g.gain.linearRampToValueAtTime(0, t + seconds);
  for (const [f, q] of [
    [450, 6],
    [800, 8],
  ]) {
    const bp = ctx!.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    o.connect(bp).connect(g);
  }
  g.connect(musicBus);
  o.start(t);
  vib.start(t);
  o.stop(t + seconds + 0.1);
  vib.stop(t + seconds + 0.1);
}
