// Synthesized match sound: kicks, whistle, posts and the crowd swell, silent on any failure.
export function createSound() {
  let context = null;
  let muted = false;

  function ensureContext() {
    try {
      const AudioCtor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!context) context = new AudioCtor();
      if (context.state === 'suspended') context.resume();
      return context;
    } catch {
      return null;
    }
  }

  function tone(freqStart, freqEnd, seconds, gainValue, type = 'sine') {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), now + seconds);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Sound is decoration: a broken audio stack stays silent, never fatal.
    }
  }

  function noiseSwell(seconds, gainValue) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 12345;
      for (let i = 0; i < length; i += 1) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        data[i] = (seed / 2147483648) * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainValue, now + seconds * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(now);
    } catch {
      // Silent fallback, as above.
    }
  }

  return {
    get muted() { return muted; },
    setMuted(value) { muted = Boolean(value); },
    toggleMute() { muted = !muted; return muted; },
    kick() { tone(140, 55, 0.12, 0.25, 'triangle'); },
    pass() { tone(220, 120, 0.07, 0.12, 'triangle'); },
    post() { tone(1250, 1180, 0.28, 0.16, 'square'); },
    save() { tone(320, 180, 0.1, 0.14, 'triangle'); },
    whistle() { tone(2200, 2150, 0.35, 0.08, 'square'); },
    goal() { noiseSwell(1.6, 0.3); tone(523, 784, 0.4, 0.12, 'triangle'); },
    tick() { tone(660, 660, 0.04, 0.05, 'sine'); },
  };
}
