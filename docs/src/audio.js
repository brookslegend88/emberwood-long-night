// EMBERWOOD: The Long Night — procedural WebAudio sounds. No audio files.
(function (EW) {
  const S = {
    ctx: null, master: null, muted: false, rainNode: null, crackleTimer: 0,
  };
  EW.Sound = S;

  S.ensure = function () {
    if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      S.ctx = new AC();
      S.master = S.ctx.createGain();
      S.master.gain.value = 0.5;
      S.master.connect(S.ctx.destination);
    } catch (e) { S.ctx = null; }
  };

  S.toggleMute = function () {
    S.muted = !S.muted;
    if (S.master) S.master.gain.value = S.muted ? 0 : 0.5;
    return S.muted;
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!S.ctx || S.muted) return;
    const t = S.ctx.currentTime;
    const o = S.ctx.createOscillator(), g = S.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(S.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq, type) {
    if (!S.ctx || S.muted) return;
    const t = S.ctx.currentTime;
    const len = Math.max(1, Math.floor(S.ctx.sampleRate * dur));
    const buf = S.ctx.createBuffer(1, len, S.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = S.ctx.createBufferSource();
    src.buffer = buf;
    const f = S.ctx.createBiquadFilter();
    f.type = type || 'lowpass'; f.frequency.value = filterFreq || 800;
    const g = S.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(S.master);
    src.start(t);
  }

  S.click = function () { tone(660, 0.06, 'square', 0.08); };
  S.gather = function () { tone(190, 0.09, 'triangle', 0.25, 120); noiseBurst(0.06, 0.15, 1200, 'bandpass'); };
  S.eat = function () { tone(320, 0.07, 'sine', 0.2, 240); setTimeout(() => tone(280, 0.08, 'sine', 0.18, 200), 90); };
  S.build = function () { noiseBurst(0.09, 0.3, 500); tone(140, 0.12, 'sine', 0.25, 90); };
  S.swing = function () { noiseBurst(0.14, 0.18, 2400, 'bandpass'); };
  S.hit = function () { tone(110, 0.12, 'square', 0.22, 70); noiseBurst(0.08, 0.2, 900); };
  S.bite = function () { tone(90, 0.18, 'sawtooth', 0.3, 55); noiseBurst(0.12, 0.25, 600); };
  S.growl = function () { tone(65, 0.7, 'sawtooth', 0.16, 48); tone(98, 0.7, 'sawtooth', 0.08, 70); };
  S.trap = function () { tone(520, 0.05, 'square', 0.2, 900); noiseBurst(0.1, 0.25, 2000, 'highpass'); };
  S.wolfDie = function () { tone(420, 0.35, 'sawtooth', 0.16, 120); };
  S.fireLit = function () { noiseBurst(0.25, 0.2, 3000, 'highpass'); tone(220, 0.2, 'sine', 0.12, 330); };
  S.win = function () { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.2), i * 160)); };
  S.lose = function () { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.2), i * 200)); };
  S.dawn = function () { tone(392, 0.3, 'sine', 0.12, 523); setTimeout(() => tone(523, 0.4, 'sine', 0.12), 180); };

  // Gentle looping rain: filtered noise, started/stopped by the game.
  S.setRain = function (on) {
    if (!S.ctx) return;
    if (on && !S.rainNode) {
      const len = S.ctx.sampleRate * 2;
      const buf = S.ctx.createBuffer(1, len, S.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = S.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const f = S.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.4;
      const g = S.ctx.createGain(); g.gain.value = S.muted ? 0 : 0.05;
      src.connect(f); f.connect(g); g.connect(S.master);
      src.start();
      S.rainNode = { src: src, gain: g };
    } else if (!on && S.rainNode) {
      try { S.rainNode.src.stop(); } catch (e) {}
      S.rainNode = null;
    }
  };

  // Occasional fire crackle pops while a fire is lit.
  S.crackle = function (dt) {
    if (!S.ctx || S.muted) return;
    S.crackleTimer -= dt;
    if (S.crackleTimer <= 0) {
      S.crackleTimer = 0.15 + Math.random() * 0.5;
      noiseBurst(0.03, 0.05 + Math.random() * 0.06, 3500, 'highpass');
    }
  };
})(window.EW = window.EW || {});
