// Sound with no audio files: every effect is synthesised with WebAudio —
// a referee's whistle, the thump of a kick on a wet night, the ding off
// a post, a shootout sting, and a crowd cheer for a goal. The context
// starts on the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, gain, when) {
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, gain, filterFreq, when, swell) {
    const t0 = ctx.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const g = ctx.createGain();
    if (swell) {
      g.gain.setValueAtTime(0.001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + seconds * 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    } else {
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    }
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },

    whistle(long) {
      if (!ensure()) return;
      const blasts = long ? [0, 0.32, 0.64] : [0, 0.24];
      for (const at of blasts) {
        tone(2350, 2250, long ? 0.26 : 0.16, 'square', 0.06, at);
        noise(long ? 0.26 : 0.16, 0.05, 2600, at, false);
      }
    },

    kick(power) {
      if (!ensure()) return;
      const p = Math.min(1, Math.max(0, power || 0.4));
      tone(150 - 60 * p, 48, 0.14, 'sine', 0.35 + 0.3 * p, 0);
      noise(0.06, 0.12, 750, 0, false);
    },

    pass() {
      if (!ensure()) return;
      tone(220, 90, 0.07, 'sine', 0.16, 0);
    },

    post() {
      if (!ensure()) return;
      tone(1850, 1700, 0.3, 'triangle', 0.18, 0);
      tone(2790, 2600, 0.18, 'sine', 0.08, 0);
    },

    save() {
      if (!ensure()) return;
      tone(120, 55, 0.16, 'sine', 0.3, 0);
      noise(0.09, 0.14, 600, 0, false);
    },

    goal() {
      if (!ensure()) return;
      noise(1.6, 0.32, 1200, 0, true);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.14, 0.08 + i * 0.09));
    },

    /** A low drum sting when the final goes to penalties. */
    shootout() {
      if (!ensure()) return;
      tone(98, 65, 0.5, 'sine', 0.4, 0);
      tone(147, 98, 0.5, 'sine', 0.3, 0.18);
      noise(0.8, 0.14, 900, 0.1, true);
    },
  };
}
