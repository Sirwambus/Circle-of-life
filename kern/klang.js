/* =====================================================================
   KLANG – generative, sphärische Musik mit Web Audio (keine Audiodateien).
   Bordun in D (Sägezähne und Sinus durch einen langsam atmenden Tiefpass),
   Glocken aus der pentatonischen Tonleiter (D F G A C) mit langem Hall, ein schimmernder Oberton.
   Browser erlauben Ton erst nach einer Nutzeraktion: Klang.toggle() aus einem Klick heraus aufrufen.
   ===================================================================== */
const Klang = (() => {
  let ac = null, master = null, bus = null, on = false, nextBell = 0, level = 1, chordAt = 0;
  const SCALE = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
  function impulse(sec) { // Hallfahne aus abklingendem Rauschen
    const len = ac.sampleRate * sec, buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return buf;
  }
  function init() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    const verb = ac.createConvolver(); verb.buffer = impulse(5.5);
    const wet = ac.createGain(); wet.gain.value = 0.7; verb.connect(wet).connect(master);
    bus = ac.createGain(); bus.gain.value = 0.8; bus.connect(master); bus.connect(verb);
    // Bordun
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 6; lp.connect(bus);
    const lfo = ac.createOscillator(), lfoAmp = ac.createGain(); lfo.frequency.value = 0.045; lfoAmp.gain.value = 380; lfo.connect(lfoAmp).connect(lp.frequency); lfo.start();
    for (const [f, type, g] of [[73.42, 'sawtooth', 0.035], [73.7, 'sawtooth', 0.035], [110.0, 'triangle', 0.05], [146.83, 'sine', 0.05], [220.4, 'sine', 0.018]]) {
      const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.value = f; gg.gain.value = g; o.connect(gg).connect(lp); o.start();
    }
    // Schimmer: hoher Sinus mit langsamem Tremolo
    const sh = ac.createOscillator(), shg = ac.createGain(), trem = ac.createOscillator(), tremAmp = ac.createGain();
    sh.frequency.value = 1174.7; sh.type = 'sine'; shg.gain.value = 0.006; trem.frequency.value = 0.13; tremAmp.gain.value = 0.006;
    trem.connect(tremAmp).connect(shg.gain); sh.connect(shg).connect(verb); sh.start(); trem.start();
    nextBell = ac.currentTime + 1;
  }
  function bell(time, f, vol = 0.07, dur = 4) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.76; // unharmonischer Teilton wie bei einer Klangschale
    const g2 = ac.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(vol, time + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g); o2.connect(g2).connect(g);
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; g.connect(pan).connect(bus); } else g.connect(bus);
    o.start(time); o2.start(time); o.stop(time + dur + 0.1); o2.stop(time + dur + 0.1);
  }
  // Kampfmusik: Schlagwerk und Bass, die mit der Zahl der Gegner nahtlos ein- und ausblenden (120 Schläge pro Minute)
  let kStaerke = 0, kZiel = 0, kBus = null, kSchritt = 0, kNaechst = 0, rausch = null;
  const BASS = [73.42, 73.42, 87.31, 73.42, 73.42, 98.0, 87.31, 65.41];
  function schlag(time, von, nach, vol, dur, typ = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = typ; o.frequency.setValueAtTime(von, time); o.frequency.exponentialRampToValueAtTime(nach, time + dur * 0.6); g.gain.setValueAtTime(vol, time); g.gain.exponentialRampToValueAtTime(0.0001, time + dur); o.connect(g).connect(kBus); o.start(time); o.stop(time + dur + 0.02); }
  function zisch(time, vol) { const q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); q.buffer = rausch; f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(vol, time); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05); q.connect(f).connect(g).connect(kBus); q.start(time); q.stop(time + 0.07); }
  function kampfTick() {
    kStaerke += (kZiel - kStaerke) * (kZiel > kStaerke ? 0.02 : 0.006); if (kStaerke < 0.03) { kNaechst = 0; return; }
    if (!kBus) { kBus = ac.createGain(); kBus.connect(master); rausch = ac.createBuffer(1, ac.sampleRate * 0.1, ac.sampleRate); const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    kBus.gain.value = Math.min(1, kStaerke * 1.3); if (!kNaechst || kNaechst < ac.currentTime) kNaechst = ac.currentTime + 0.06;
    while (kNaechst < ac.currentTime + 0.25) {
      const k = kSchritt % 16, z = kNaechst; if (k % 4 === 0) schlag(z, 130, 42, 0.5, 0.24); if (kStaerke > 0.35 && k % 8 === 4) zisch(z, 0.16); if (kStaerke > 0.5 && k % 2) zisch(z, 0.05);
      if (k % 2 === 0) { const f = BASS[Math.floor(kSchritt / 4) % 8] * (k % 8 === 6 ? 2 : 1); schlag(z, f, f * 0.995, 0.13, 0.2, 'triangle'); } if (kStaerke > 0.65 && k % 4 === 2) schlag(z, SCALE[(kSchritt * 5 >> 2) % 7 + 3], SCALE[(kSchritt * 5 >> 2) % 7 + 3], 0.03, 0.22, 'sawtooth');
      kSchritt++; kNaechst += 0.125;
    }
  }
  return {
    kampf(x) { kZiel = x; },
    get on() { return on; },
    toggle() {
      try {
        if (!ac) init();
        on = !on;
        if (on) ac.resume();
        master.gain.cancelScheduledValues(ac.currentTime);
        master.gain.linearRampToValueAtTime(on ? 0.55 * level : 0, ac.currentTime + (on ? 3 : 0.8));
      } catch (e) { on = false; }
      return on;
    },
    // Lautstärke je nach Situation: 1 im Kreis, leiser in den Spielen, 0 bei Takt
    setLevel(x) { level = x; if (ac && on) { master.gain.cancelScheduledValues(ac.currentTime); master.gain.linearRampToValueAtTime(0.55 * x, ac.currentTime + 1.5); } },
    tick() {
      if (!ac || !on) return;
      kampfTick();
      while (nextBell < ac.currentTime + 0.4) {
        bell(nextBell, SCALE[Math.floor(Math.random() * SCALE.length)], 0.03 + Math.random() * 0.04, 3 + Math.random() * 3);
        nextBell += 0.7 + Math.random() * 2.6;
      }
    },
    // Akkord, wenn ein Level im Kreis aufleuchtet
    chord() { if (!ac || !on || ac.currentTime < chordAt) return; chordAt = ac.currentTime + 0.5; [0, 2, 4, 7].forEach((k, i) => bell(ac.currentTime + i * 0.12, SCALE[k + 2], 0.06, 5)); },
    // Dumpfer Krach für Explosionen: abklingendes Rauschen durch einen zufahrenden Tiefpass
    krach(vol = 0.25, dur = 0.5) {
      try {
        if (!ac) return;
        const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), t = ac.currentTime;
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
        const src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = buf; lp.type = 'lowpass'; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(70, t + dur); g.gain.value = vol;
        src.connect(lp).connect(g).connect(ac.destination); src.start(t);
      } catch (e) {}
    },
    // Einzelner Ton für Spiele (Farbfolge, Sternenpfad). Funktioniert auch bei ausgeschalteter Musik.
    tone(f, dur = 0.6) {
      try {
        if (!ac) { init(); ac.resume(); }
        const g = ac.createGain(), o = ac.createOscillator(), t = ac.currentTime;
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(ac.destination); if (on) g.connect(bus);
        o.start(t); o.stop(t + dur + 0.05);
      } catch (e) {}
    }
  };
})();
