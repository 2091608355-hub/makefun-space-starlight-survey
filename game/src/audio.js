// Starlight Survey — every sound is synthesised with WebAudio.
// No audio files, nothing downloaded: oscillators, noise and envelopes.

/** Build the sound bank. Call resume() from a user gesture first. */
export function createAudio() {
  let ctx = null;
  let muted = false;
  let drone = null;

  function ensure() {
    if (ctx !== null) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
  }

  return {
    /** Must be called from a click / key press before any sound plays. */
    resume() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') void ac.resume();
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopDrone();
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A soft two-note chime when a beacon scan completes. */
    scanDone() {
      tone(880, 0.18, 'sine', 0.16);
      setTimeout(() => tone(1318, 0.28, 'sine', 0.14), 110);
    },
    /** A rising blip while a scan charges. */
    scanTick() {
      tone(1200, 0.05, 'square', 0.05);
    },
    /** A bright ping when a fuel cell is collected. */
    pickup() {
      tone(660, 0.1, 'triangle', 0.16, 990);
    },
    /** A dull thud plus noise when a rock hits the hull. */
    impact() {
      noise(0.22, 0.3, 420);
      tone(90, 0.22, 'sine', 0.28, 45);
    },
    /** A short warning buzz inside a solar flare. */
    flareWarn() {
      tone(220, 0.3, 'sawtooth', 0.07, 180);
    },
    /** A soft click for setting a waypoint. */
    waypoint() {
      tone(1500, 0.06, 'sine', 0.08);
    },
    /** The docking chime when the survey is brought home. */
    docked() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.14), i * 130));
    },
    /** A low descending tone for losing the ship. */
    lost() {
      tone(320, 0.7, 'sawtooth', 0.12, 70);
    },
    /** A quiet ambient drone under the game; start once, stop on mute/end. */
    startDrone() {
      if (muted || drone !== null) return;
      const ac = ensure();
      if (!ac) return;
      const osc = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = 55;
      osc2.type = 'sine';
      osc2.frequency.value = 55.7;
      gain.gain.value = 0.035;
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc2.start();
      drone = { osc, osc2, gain };
    },
    stopDrone() {
      if (drone === null) return;
      try {
        drone.osc.stop();
        drone.osc2.stop();
      } catch {
        /* already stopped */
      }
      drone = null;
    },
  };
}
