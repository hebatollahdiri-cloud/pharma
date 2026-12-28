'use strict';
// All sound is synthesised: wind, rain, water, thunder, birds, crickets and a slow chord.
const Sound = (() => {
  let ac, master, wind, windF, rain, pad, lap, on = true, nextBird = 0;
  const noise = (type, freq, q, vol) => {
    const s = ac.createBufferSource(); s.buffer = noise.buf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(master); s.start();
    return [g, f];
  };
  const tone = (f0, f1, len, vol, pan, type = 'sine') => {
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .25); g.gain.linearRampToValueAtTime(0, t + len);
    p.pan.value = pan; o.connect(g).connect(p).connect(master); o.start(); o.stop(t + len + .05);
  };
  return {
    start() {
      if (ac) return;
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        ac.resume().catch(() => {});
        master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(ac.destination);
        noise.buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
        const d = noise.buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        [wind, windF] = noise('bandpass', 320, .6, .02);
        [rain] = noise('highpass', 1800, .3, 0);
        [lap] = noise('lowpass', 500, .4, 0);
        pad = ac.createGain(); pad.gain.value = .022; pad.connect(master);
        [110, 164.8, 220.6, 277.2, 415.3].forEach((f, i) => {
          const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
          o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.value = .5;
          l.frequency.value = .03 + i * .017; lg.gain.value = .45; l.connect(lg).connect(g.gain);
          o.connect(g).connect(pad); o.start(); l.start();
        });
      } catch (e) { ac = null; }
    },
    toggle() { on = !on; if (ac) { ac.resume().catch(() => {}); master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .15); } return on; },
    update(t, w, day, shore, alt) {
      if (!ac || !on) return;
      const n = ac.currentTime;
      wind.gain.setTargetAtTime(.012 + w.wind * .05 + Math.min(alt, 60) * .0009, n, .8);
      windF.frequency.setTargetAtTime(280 + w.wind * 260 + Math.sin(t * .4) * 90, n, .8);
      rain.gain.setTargetAtTime(w.rain * .075, n, .8);
      lap.gain.setTargetAtTime(shore * (.035 + .025 * Math.sin(t * .8)), n, .3);
      if (t > nextBird) {
        nextBird = t + 1 + Math.random() * 5;
        const pan = Math.random() * 1.6 - .8;
        if (w.rain > .2 || w.snow > .3) return;
        if (day > .4) { const f = 1900 + Math.random() * 1600; for (let i = 0; i < 2 + Math.random() * 3; i++) setTimeout(() => tone(f, f * (1.15 + Math.random() * .3), .11, .022, pan), i * 150); }
        else for (let i = 0; i < 4; i++) setTimeout(() => tone(4300, 4200, .05, .009, pan, 'triangle'), i * 75);
      }
    },
    thunder(delay) {
      if (!ac || !on) return;
      const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise.buf; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(60, t + 3.5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + .06); g.gain.exponentialRampToValueAtTime(.12, t + 1); g.gain.exponentialRampToValueAtTime(.001, t + 4.5);
      s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 4.6);
    }
  };
})();
