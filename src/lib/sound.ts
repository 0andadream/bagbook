"use client";

/**
 * Tiny WebAudio engine. All tones are synthesized here — no samples, nothing copyrighted.
 * Sound starts only after unlock() which must run from a user gesture.
 */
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

export function createSound(): SoundHandle {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let music: GainNode | null = null;
  let muted = false;
  let unlocked = false;
  let musicTimer: number | null = null;
  let step = 0;

  const attach = () => {
    if (!ctx || ctx.state === "closed") {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      master.connect(ctx.destination);
      music = ctx.createGain();
      music.gain.value = 0.0;
      music.connect(master);
    }
  };

  const env = (t: number, a: number, d: number, peak: number) => {
    if (!ctx || !master) return null;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(master);
    return g;
  };

  const tone = (freq: number, dur: number, type: OscillatorType, peak: number, at = 0) => {
    if (!ctx || !master || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const g = env(t, 0.012, dur, peak);
    if (!g) return;
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  const noise = (dur: number, peak: number, freq = 800) => {
    if (!ctx || !master || muted) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = 0.7;
    const g = env(t, 0.01, dur, peak);
    if (!g) return;
    n.connect(f);
    f.connect(g);
    n.start(t);
    n.stop(t + dur + 0.05);
  };

  const startMusic = () => {
    if (!ctx || !music || musicTimer != null) return;
    const notes = [196, 246.94, 293.66, 329.63, 392, 329.63, 293.66, 246.94]; // G minor-ish pentatonic walk
    const pulse = () => {
      if (!ctx || !music || muted) return;
      const t = ctx.currentTime;
      const freq = notes[step % notes.length];
      step++;
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      o.connect(g);
      g.connect(music);
      o.start(t);
      o.stop(t + 1.2);
      // soft pad fifth
      const p = ctx.createOscillator();
      p.type = "triangle";
      p.frequency.setValueAtTime(freq * 1.5, t);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, t);
      pg.gain.exponentialRampToValueAtTime(0.015, t + 0.08);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      p.connect(pg);
      pg.connect(music);
      p.start(t);
      p.stop(t + 1.35);
    };
    music.gain.cancelScheduledValues(ctx.currentTime);
    music.gain.setTargetAtTime(1, ctx.currentTime, 0.4);
    pulse();
    musicTimer = window.setInterval(pulse, 1400);
  };

  const stopMusic = () => {
    if (musicTimer != null) {
      clearInterval(musicTimer);
      musicTimer = null;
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
      if (!muted) startMusic();
    },
    setMuted(v: boolean) {
      muted = v;
      if (!ctx || !master) return;
      master.gain.setTargetAtTime(v ? 0 : 0.7, ctx.currentTime, 0.05);
      if (v) stopMusic();
      else if (unlocked) startMusic();
    },
    tick() {
      if (!unlocked || muted) return;
      tone(880, 0.07, "square", 0.05);
      tone(1320, 0.05, "sine", 0.03, 0.01);
    },
    whoosh() {
      if (!unlocked || muted) return;
      noise(0.22, 0.08, 600);
      tone(220, 0.18, "sine", 0.03);
    },
    sting() {
      if (!unlocked || muted) return;
      // short bright fanfare — original, not a quote of anything
      tone(392, 0.35, "triangle", 0.12);
      tone(493.88, 0.4, "triangle", 0.1, 0.04);
      tone(587.33, 0.5, "sine", 0.12, 0.08);
      tone(784, 0.55, "sine", 0.08, 0.12);
      noise(0.15, 0.04, 1200);
    },
    dispose() {
      stopMusic();
      if (ctx && ctx.state !== "closed") void ctx.close();
      ctx = null;
      master = null;
      music = null;
      unlocked = false;
    },
  };
}
