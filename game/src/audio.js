// No samples, no files: WebAudio builds every sound on the spot —
// the referee's peep, a boot thumping a wet ball, metal singing off
// the post, drums before spot kicks, and a roar when the net bulges.
// Browsers insist on a gesture first, so the context wakes lazily.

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
      // Full time gets three peeps; kickoff and restarts settle for two.
      const blasts = long ? [0, 0.3, 0.62] : [0, 0.22];
      for (const at of blasts) {
        tone(2380, 2260, long ? 0.25 : 0.15, 'square', 0.06, at);
        noise(long ? 0.25 : 0.15, 0.05, 2650, at, false);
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
      noise(1.7, 0.32, 1250, 0, true);
      // A little major-key climb rides over the crowd swell.
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.13, 0.08 + i * 0.085));
    },

    /** Two deep drum hits as the shootout takers walk to the spot. */
    shootout() {
      if (!ensure()) return;
      tone(96, 62, 0.52, 'sine', 0.4, 0);
      tone(144, 96, 0.52, 'sine', 0.3, 0.2);
      tone(72, 49, 0.6, 'sine', 0.22, 0.42);
      noise(0.85, 0.14, 920, 0.12, true);
    },
  };
}
