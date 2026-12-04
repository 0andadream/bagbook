"use client";

/**
 * Background loop + soft reveal SFX for the story.
 * The loop ("Bag House", 120 BPM) is an original track rendered by scripts/make-loop.py, no samples.
 * Nothing plays until the listener turns music on from a tap or click.
 */
export const TRACK = { title: "BAG HOUSE", src: "/audio/bag-house.mp3", bpm: 120, seconds: 32 };

export type Music = {
  on: () => boolean;
  setOn: (v: boolean) => Promise<void>;
  whoosh: () => void;
  tick: () => void;
  pop: () => void;
  sting: () => void;
  dispose: () => void;
};

export function createMusic(onChange?: (on: boolean) => void): Music {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let bed: GainNode | null = null;
  let sfx: GainNode | null = null;
  let src: AudioBufferSourceNode | null = null;
  let buf: AudioBuffer | null = null;
  let loading: Promise<AudioBuffer | null> | null = null;
  let isOn = false;

  const ensure = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    bed = ctx.createGain();
    bed.gain.value = 0;
    bed.connect(master);
    sfx = ctx.createGain();
    sfx.gain.value = 0.55;
    sfx.connect(master);
    return ctx;
  };

  const load = () => {
    if (buf) return Promise.resolve(buf);
    loading ??= fetch(TRACK.src)
      .then((r) => r.arrayBuffer())
      .then((a) => ensure().decodeAudioData(a))
      .then((b) => (buf = b))
      .catch(() => null);
    return loading;
  };

  /** MP3 decoders may add leading silence; start the loop at the first real sample. */
  const loopPoints = (b: AudioBuffer) => {
    const d = b.getChannelData(0);
    let i = 0;
    while (i < Math.min(d.length, b.sampleRate) && Math.abs(d[i]) < 1e-4) i++;
    const start = i / b.sampleRate;
    return { start, end: Math.min(b.duration, start + TRACK.seconds) };
  };

  const startBed = async () => {
    const c = ensure();
    if (c.state === "suspended") await c.resume().catch(() => {});
    const b = await load();
    if (!b || !isOn || src) return;
    const { start, end } = loopPoints(b);
    src = c.createBufferSource();
    src.buffer = b;
    src.loop = true;
    src.loopStart = start;
    src.loopEnd = end;
    src.connect(bed!);
    src.start(c.currentTime + 0.02, start);
    bed!.gain.cancelScheduledValues(c.currentTime);
    bed!.gain.setValueAtTime(0.0001, c.currentTime);
    bed!.gain.exponentialRampToValueAtTime(0.85, c.currentTime + 0.8);
  };

  const stopBed = () => {
    if (!ctx || !src) return;
    const s = src;
    src = null;
    bed!.gain.cancelScheduledValues(ctx.currentTime);
    bed!.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    s.stop(ctx.currentTime + 0.5);
  };

  const env = (t: number, a: number, d: number, peak: number) => {
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(sfx!);
    return g;
  };

  const tone = (f: number, dur: number, type: OscillatorType, peak: number, glide?: number, at = 0) => {
    if (!isOn || !ctx) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    o.connect(env(t, 0.006, dur, peak));
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  const air = (dur: number, peak: number, from: number, to: number) => {
    if (!isOn || !ctx) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    n.connect(f);
    f.connect(env(t, dur * 0.45, dur * 0.55, peak));
    n.start(t);
    n.stop(t + dur + 0.05);
  };

  return {
    on: () => isOn,
    async setOn(v) {
      isOn = v;
      onChange?.(v);
      if (v) await startBed();
      else stopBed();
    },
    whoosh: () => air(0.32, 0.18, 500, 3200),
    tick: () => tone(1320, 0.05, "square", 0.025),
    pop: () => tone(660, 0.12, "triangle", 0.08, 990),
    sting: () => {
      tone(523.25, 0.5, "triangle", 0.07);
      tone(659.25, 0.5, "triangle", 0.06, undefined, 0.06);
      tone(783.99, 0.7, "triangle", 0.06, undefined, 0.12);
    },
    dispose() {
      stopBed();
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
