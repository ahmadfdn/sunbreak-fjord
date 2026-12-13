// Procedural Web Audio API soundscape and tactile tackle cues (100% offline, zero external files).

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let lastClickAt = 0;
  let humOsc = null;
  let humGain = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, endFreq, duration, type = 'sine', volume = 0.08) {
    const c = ensureContext();
    if (!c || muted) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, filterFreq, volume = 0.07) {
    const c = ensureContext();
    if (!c || muted) return;
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;
    const gain = c.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
  }

  function stopHum() {
    if (humGain && ctx) {
      humGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
    }
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (muted) stopHum();
    },
    isMuted() {
      return muted;
    },
    playCastWhoosh() {
      playNoiseBurst(0.22, 1200, 0.06);
      playTone(320, 140, 0.18, 'triangle', 0.04);
    },
    playWaterPlop(heavy = false) {
      playTone(heavy ? 240 : 340, heavy ? 95 : 150, heavy ? 0.22 : 0.14, 'sine', heavy ? 0.11 : 0.07);
      playNoiseBurst(heavy ? 0.25 : 0.14, 720, heavy ? 0.08 : 0.05);
    },
    playNibbleTick() {
      playTone(540, 440, 0.08, 'sine', 0.05);
    },
    playStrikeSplash() {
      playNoiseBurst(0.32, 950, 0.11);
      playTone(220, 480, 0.16, 'triangle', 0.09);
    },
    playBreachSplash() {
      playNoiseBurst(0.38, 1100, 0.12);
      playTone(180, 390, 0.24, 'sine', 0.09);
    },
    updateFightAudio(reeling, tensionRatio, behavior) {
      const c = ensureContext();
      if (!c || muted) return;
      const now = performance.now();
      if (reeling && now - lastClickAt > 85) {
        lastClickAt = now;
        playTone(460 + tensionRatio * 260, 380, 0.03, 'square', 0.02);
      }
      if (!humOsc && !humGain) {
        humOsc = c.createOscillator();
        humGain = c.createGain();
        humOsc.type = 'sine';
        humGain.gain.value = 0.0001;
        humOsc.connect(humGain).connect(c.destination);
        humOsc.start();
      }
      if (humOsc && humGain) {
        const targetFreq = 160 + tensionRatio * 340 + (behavior === 'surging' ? 60 : 0);
        const targetVol = tensionRatio > 0.45 ? (tensionRatio - 0.45) * 0.065 : 0.0001;
        humOsc.frequency.setTargetAtTime(targetFreq, c.currentTime, 0.04);
        humGain.gain.setTargetAtTime(targetVol, c.currentTime, 0.05);
      }
    },
    stopFightAudio() {
      stopHum();
    },
    playCatchChord(isTrophy = false) {
      stopHum();
      const notes = isTrophy ? [392, 493.88, 587.33, 783.99] : [392, 493.88, 587.33];
      notes.forEach((freq, idx) => {
        setTimeout(() => playTone(freq, freq * 1.005, 0.36, 'triangle', 0.08), idx * 70);
      });
    },
    playSnapTwang() {
      stopHum();
      playTone(420, 95, 0.28, 'sawtooth', 0.09);
    },
    playCoinSell() {
      playTone(660, 880, 0.12, 'triangle', 0.07);
      setTimeout(() => playTone(880, 1174, 0.16, 'triangle', 0.06), 65);
    },
  };
}
