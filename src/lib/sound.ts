"use client";

/** Synthesized 108-BPM bed and stings. No samples, nothing copyrighted. Starts only after unlock() from a user gesture. */
export type SoundHandle = {
  unlocked: boolean;
  muted: boolean;
  unlock: () => void;
  setMuted: (v: boolean) => void;
  tick: () => void;
  whoosh: () => void;
  sting: () => void;
  dispose: () => void;
};

const BPM = 108;
const BEAT = 60 / BPM;

export function createSound(): SoundHandle {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let music: GainNode | null = null;
  let muted = false;
  let unlocked = false;
  let clock: number | null = null;
  let beat = 0;

  const attach = () => {
    if (!ctx || ctx.state === "closed") {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.72;
      master.connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = 0;
      music.connect(master);
    }
  };

  const env = (dest: AudioNode, t: number, a: number, d: number, peak: number) => {
    if (!ctx) return null;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(dest);
    return g;
  };

  const osc = (dest: AudioNode, freq: number, dur: number, type: OscillatorType, peak: number, at = 0, glide?: number) => {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(40, glide), t + dur);
    const g = env(dest, t, 0.01, dur, peak);
    if (!g) return;
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.04);
  };

  const noise = (dest: AudioNode, dur: number, peak: number, freq: number, at = 0) => {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const n = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = 0.8;
    const g = env(dest, t, 0.008, dur, peak);
    if (!g) return;
    n.connect(f);
    f.connect(g);
    n.start(t);
    n.stop(t + dur + 0.04);
  };

  const pulse = () => {
    if (!ctx || !music || muted) return;
    const n = beat % 16;
    beat++;
    // kick on 0, 8
    if (n === 0 || n === 8) osc(music, 72, 0.18, "sine", 0.09, 0, 42);
    // hat on off-beats
    if (n % 2 === 1) noise(music, 0.05, 0.03, 4000);
    // arp
    const notes = [196, 233.08, 261.63, 311.13, 349.23, 311.13, 261.63, 233.08];
    osc(music, notes[n % notes.length], 0.22, "triangle", n % 4 === 0 ? 0.05 : 0.028);
    if (n % 4 === 2) osc(music, notes[n % notes.length] * 2, 0.16, "sine", 0.02);
  };

  const startClock = () => {
    if (!ctx || !music || clock != null) return;
    music.gain.cancelScheduledValues(ctx.currentTime);
    music.gain.setTargetAtTime(1, ctx.currentTime, 0.35);
    pulse();
    clock = window.setInterval(pulse, BEAT * 1000);
  };

  const stopClock = () => {
    if (clock != null) {
      clearInterval(clock);
      clock = null;
    }
    if (ctx && music) music.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  };

  return {
    get unlocked() {
      return unlocked;
    },
    get muted() {
      return muted;
    },
    unlock() {
      attach();
      if (!ctx) return;
      void ctx.resume();
      unlocked = true;
      if (!muted) startClock();
    },
    setMuted(v: boolean) {
      muted = v;
      if (!ctx || !master) return;
      master.gain.setTargetAtTime(v ? 0 : 0.72, ctx.currentTime, 0.05);
      if (v) stopClock();
      else if (unlocked) startClock();
    },
    tick() {
      if (!unlocked || muted || !master) return;
      osc(master, 988, 0.06, "square", 0.04);
      osc(master, 1480, 0.05, "sine", 0.025, 0.01);
    },
    whoosh() {
      if (!unlocked || muted || !master) return;
      noise(master, 0.24, 0.09, 700);
      osc(master, 196, 0.2, "sine", 0.035, 0, 110);
    },
    sting() {
      if (!unlocked || muted || !master) return;
      osc(master, 261.63, 0.4, "triangle", 0.11);
      osc(master, 329.63, 0.45, "triangle", 0.1, 0.05);
      osc(master, 392, 0.55, "sine", 0.12, 0.1);
      osc(master, 523.25, 0.6, "sine", 0.09, 0.14);
      noise(master, 0.18, 0.05, 1600, 0.02);
    },
    dispose() {
      stopClock();
      if (ctx && ctx.state !== "closed") void ctx.close();
      ctx = null;
      master = null;
      music = null;
      unlocked = false;
    },
  };
}
