// Synthesised sound effects with plain WebAudio: no audio files, no
// network. Everything is guarded so the game still runs where audio is
// unavailable (headless screenshots) or before the first user gesture.

export function makeAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx || muted) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        muted = true;
        return null;
      }
      ctx = new AC();
    } catch {
      muted = true;
      ctx = null;
    }
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c) return;
    try {
      if (c.state === 'suspended') void c.resume();
      const t = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the fight.
    }
  }
  function noise(dur, vol, lowpass) {
    const c = ensure();
    if (!c) return;
    try {
      if (c.state === 'suspended') void c.resume();
      const t = c.currentTime;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start(t);
    } catch {
      // Sound is garnish: a failure here must never break the fight.
    }
  }
  return {
    unlock() {
      ensure();
    },
    jab() {
      noise(0.07, 0.25, 900);
      tone(180, 0.07, 'square', 0.12, 90);
    },
    kick() {
      noise(0.12, 0.35, 600);
      tone(120, 0.12, 'square', 0.16, 50);
    },
    block() {
      tone(320, 0.06, 'triangle', 0.14, 240);
    },
    blast() {
      noise(0.25, 0.22, 2400);
      tone(660, 0.25, 'sawtooth', 0.1, 180);
    },
    jump() {
      tone(280, 0.12, 'sine', 0.08, 520);
    },
    ko() {
      tone(90, 0.7, 'sawtooth', 0.22, 30);
      noise(0.5, 0.3, 400);
    },
    round() {
      tone(440, 0.12, 'square', 0.12);
      tone(660, 0.2, 'square', 0.12);
    },
    win() {
      const c = ensure();
      if (!c) return;
      // A three-note rise, scheduled on the audio clock.
      try {
        if (c.state === 'suspended') void c.resume();
        [523, 659, 784].forEach((freq, i) => {
          const t = c.currentTime + i * 0.13;
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.1, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          osc.connect(gain).connect(c.destination);
          osc.start(t);
          osc.stop(t + 0.24);
        });
      } catch {
        // Sound is garnish: a failure here must never break the fight.
      }
    },
  };
}
