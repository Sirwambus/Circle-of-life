/* =====================================================================
   GRAFIK – vorgezeichnete Bilder für den Weltraum: Planetenoberflächen, Sternenkorona,
   Nebel, Leuchtpunkte. Alles wird einmal gezeichnet und danach nur noch kopiert,
   damit es auch auf dem Handy flüssig bleibt.
   ===================================================================== */
const Grafik = (() => {
  const cache = new Map();
  const leinwand = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h); return cv; };
  const merke = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

  // Weicher Leuchtpunkt in einer Farbe (für Funken, Schüsse, Triebwerke)
  function glow(col) {
    return merke('glow' + col, () => {
      const S = 64, cv = leinwand(S, S), c = cv.getContext('2d'), g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, col); g.addColorStop(0.45, col + '55'); g.addColorStop(1, col + '00');
      c.fillStyle = g; c.fillRect(0, 0, S, S); return cv;
    });
  }
  // Vierstrahliger Funkelstern
  function funkel(col) {
    return merke('funkel' + col, () => {
      const S = 64, cv = leinwand(S, S), c = cv.getContext('2d');
      c.drawImage(glow(col), S * 0.3, S * 0.3, S * 0.4, S * 0.4);
      c.globalCompositeOperation = 'lighter';
      for (const [w, h] of [[S, 2], [2, S]]) { const g = c.createLinearGradient(0, 0, w > h ? S : 0, w > h ? 0 : S); g.addColorStop(0, col + '00'); g.addColorStop(0.5, col); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect((S - w) / 2, (S - h) / 2, w, h); }
      return cv;
    });
  }

  // Planetenoberfläche (ohne Licht, das kommt beim Zeichnen dazu). Auflösung: 2,5 Pixel pro Einheit.
  function planet(p, seed) {
    return merke('pl' + seed, () => {
      const K = 2.5, r = p.size * K, S = r * 2 + 4, cv = leinwand(S, S), c = cv.getContext('2d'), R = rng(seed);
      c.translate(S / 2, S / 2); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
      const blob = (x, y, rr, col) => { const g = c.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); };
      const rnd = () => (R() * 2 - 1) * r;
      if (p.kind === 'Gasriese') {
        const h = p.hue;
        for (let y = -r; y < r; y += 2) {
          const band = Math.sin(y / r * 7 + seed % 7) * 0.5 + Math.sin(y / r * 17 + seed % 3) * 0.3;
          c.fillStyle = `hsl(${h + band * 18},${45 + band * 15}%,${48 + band * 16}%)`;
          c.fillRect(-r, y, r * 2, 2.5);
        }
        for (let k = 0; k < 40; k++) { const y = rnd(), x = rnd(); c.fillStyle = `hsla(${h + (R() - 0.5) * 40},55%,${60 + R() * 25}%,0.18)`; c.beginPath(); c.ellipse(x, y, r * (0.2 + R() * 0.5), r * 0.03 + R() * 2, 0, 0, 7); c.fill(); }
        const sx = rnd() * 0.5, sy = r * (0.2 + R() * 0.3); // großer Sturm
        c.fillStyle = `hsla(${h + 20},70%,62%,0.8)`; c.beginPath(); c.ellipse(sx, sy, r * 0.22, r * 0.11, 0, 0, 7); c.fill();
        c.strokeStyle = `hsla(${h + 30},60%,80%,0.6)`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(sx, sy, r * 0.16, r * 0.07, 0, 0, 7); c.stroke();
      } else if (p.kind === 'Ozeanwelt') {
        const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#1b5fa8'); g.addColorStop(1, '#0b2f66'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
        for (let k = 0; k < 6; k++) { const x = rnd() * 0.8, y = rnd() * 0.8; for (let j = 0; j < 14; j++) blob(x + (R() - 0.5) * r * 0.6, y + (R() - 0.5) * r * 0.5, r * (0.08 + R() * 0.16), R() < 0.6 ? 'rgba(70,140,70,0.9)' : 'rgba(150,130,80,0.9)'); }
        for (const yy of [-r, r]) blob(0, yy, r * 0.55, 'rgba(240,250,255,0.9)'); // Polkappen
        for (let k = 0; k < 26; k++) blob(rnd(), rnd(), r * (0.06 + R() * 0.18), 'rgba(255,255,255,0.55)'); // Wolken
      } else if (p.kind === 'Eiswelt') {
        const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#e9f6ff'); g.addColorStop(1, '#8fbfe0'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
        for (let k = 0; k < 30; k++) blob(rnd(), rnd(), r * (0.1 + R() * 0.25), R() < 0.5 ? 'rgba(255,255,255,0.6)' : 'rgba(120,170,215,0.35)');
        c.strokeStyle = 'rgba(80,150,200,0.55)'; c.lineWidth = 1;
        for (let k = 0; k < 9; k++) { let x = rnd(), y = rnd(); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (R() - 0.5) * r * 0.5; y += (R() - 0.5) * r * 0.5; c.lineTo(x, y); } c.stroke(); }
      } else if (p.kind === 'Lavawelt') {
        c.fillStyle = '#2b130e'; c.fillRect(-r, -r, r * 2, r * 2);
        for (let k = 0; k < 24; k++) blob(rnd(), rnd(), r * (0.08 + R() * 0.2), 'rgba(70,30,20,0.8)');
        c.shadowColor = '#ff7a2a'; c.shadowBlur = 6; c.lineCap = 'round';
        for (let k = 0; k < 14; k++) { let x = rnd(), y = rnd(); c.strokeStyle = `rgba(255,${110 + R() * 90},40,0.9)`; c.lineWidth = 1 + R() * 2; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (R() - 0.5) * r * 0.45; y += (R() - 0.5) * r * 0.45; c.lineTo(x, y); } c.stroke(); }
        c.shadowBlur = 0; for (let k = 0; k < 8; k++) blob(rnd(), rnd(), r * (0.05 + R() * 0.08), 'rgba(255,200,90,0.9)');
      } else { // Gesteinswelt
        const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#a8896a'); g.addColorStop(1, '#5e4836'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
        for (let k = 0; k < 30; k++) blob(rnd(), rnd(), r * (0.1 + R() * 0.3), R() < 0.5 ? 'rgba(60,44,32,0.45)' : 'rgba(200,170,130,0.35)');
        for (let k = 0; k < 16; k++) { const x = rnd(), y = rnd(), cr = r * (0.03 + R() * 0.09); c.fillStyle = 'rgba(40,30,22,0.55)'; c.beginPath(); c.arc(x, y, cr, 0, 7); c.fill(); c.strokeStyle = 'rgba(220,195,160,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(x - cr * 0.15, y - cr * 0.15, cr, 3.6, 5.6); c.stroke(); }
      }
      // Randabdunklung
      const l = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,0.35)'); c.fillStyle = l; c.fillRect(-r, -r, r * 2, r * 2);
      cv.K = K; return cv;
    });
  }

  // Korona eines Sterns mit Strahlen
  function korona(farbe, sr, seed) {
    return merke('ko' + seed, () => {
      const K = 1.5, Rr = sr * 4.2 * K, S = Rr * 2, cv = leinwand(S, S), c = cv.getContext('2d'), R = rng(seed);
      c.translate(S / 2, S / 2); c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(0, 0, sr * K * 0.5, 0, 0, Rr); g.addColorStop(0, farbe + 'cc'); g.addColorStop(0.18, farbe + '66'); g.addColorStop(0.45, farbe + '1c'); g.addColorStop(1, farbe + '00');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, Rr, 0, 7); c.fill();
      for (let k = 0; k < 36; k++) {
        const a = R() * Math.PI * 2, len = sr * K * (1.4 + R() * 2.6), wd = 0.02 + R() * 0.05;
        const rg = c.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len); rg.addColorStop(0, farbe + '66'); rg.addColorStop(1, farbe + '00');
        c.fillStyle = rg; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - wd) * len, Math.sin(a - wd) * len); c.lineTo(Math.cos(a + wd) * len, Math.sin(a + wd) * len); c.closePath(); c.fill();
      }
      cv.K = K; return cv;
    });
  }

  // Großer Nebel-Hintergrund für ein System (nahtlos kachelbar)
  function nebel(seed, hues, dicht) {
    return merke('ne' + seed + dicht, () => {
      const S = 1024, cv = leinwand(S, S), c = cv.getContext('2d'), R = rng(seed);
      const wolke = (x, y, rr, col) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const X = x + dx, Y = y + dy; if (X + rr < 0 || Y + rr < 0 || X - rr > S || Y - rr > S) continue; const g = c.createRadialGradient(X, Y, 0, X, Y, rr); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(X - rr, Y - rr, rr * 2, rr * 2); } };
      c.globalCompositeOperation = 'lighter';
      // Zwei bis drei Farbströme, jeweils aus vielen weichen Wolken entlang einer Kurve
      for (let s = 0; s < hues.length; s++) {
        let x = R() * S, y = R() * S, a = R() * 6;
        for (let k = 0; k < 34; k++) {
          a += (R() - 0.5) * 0.9; x += Math.cos(a) * 36; y += Math.sin(a) * 36;
          const h = hues[s] + (R() - 0.5) * 30;
          wolke((x + S) % S, (y + S) % S, 60 + R() * 130, `hsla(${h},80%,${45 + R() * 20}%,${(0.025 + R() * 0.05) * dicht})`);
        }
      }
      c.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 18; k++) wolke(R() * S, R() * S, 40 + R() * 90, `rgba(2,2,10,${0.18 * dicht})`); // Staubschleier
      for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(255,255,255,${0.15 + R() * 0.35})`; c.fillRect(R() * S, R() * S, 1, 1); } // ferne Sterne
      return cv;
    });
  }

  // Vignette (am Rand dunkler) für eine Bildgröße
  function vignette(w, h) {
    return merke('vi' + Math.round(w) + 'x' + Math.round(h), () => {
      const cv = leinwand(w, h), c = cv.getContext('2d'), g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,8,0.55)'); c.fillStyle = g; c.fillRect(0, 0, w, h); return cv;
    });
  }

  // Beim Systemwechsel: Bilder des alten Systems wegwerfen, damit der Speicher klein bleibt
  function raeumen() { for (const k of [...cache.keys()]) if (/^(pl|ko|ne)/.test(k)) cache.delete(k); }
  return { glow, funkel, planet, korona, nebel, vignette, raeumen };
})();
