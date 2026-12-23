/* =====================================================================
   SCHIFFE – vorgezeichnete Schiffskörper, Nase nach rechts, 4 Pixel pro Einheit.
   Schiffe.sonde(stufe, farben): Rumpf der Sonde. Er wächst sichtbar mit den sechs trainierten Systemen.
   Schiffe.feind(art, elite): Piraten und Ernter. Schiffe.brocken(a): Asteroid mit Oberfläche.
   ===================================================================== */
const Schiffe = (() => {
  const K = 4, cache = new Map();
  function bild(key, gr, fn) {
    if (!cache.has(key)) { const cv = document.createElement('canvas'); cv.width = cv.height = gr * K; const c = cv.getContext('2d'); c.scale(K, K); c.translate(gr / 2, gr / 2); c.lineJoin = 'round'; c.lineCap = 'round'; fn(c); cv.gr = gr; if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(key, cv); }
    return cache.get(key);
  }
  const form = (c, P, zu = true) => { c.beginPath(); P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); if (zu) c.closePath(); };
  const beide = (c, fn) => { fn(1); c.save(); c.scale(1, -1); fn(-1); c.restore(); }; // oben und unten gleich
  function metall(c, y0, y1, hell, mitte, dunkel) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, dunkel); g.addColorStop(0.32, mitte); g.addColorStop(0.5, hell); g.addColorStop(0.68, mitte); g.addColorStop(1, dunkel); return g; }
  const stufig = (s, ...ab) => ab.filter(a => s >= a).length;

  function sonde(st, f) {
    const z = { t: stufig(st.tempo, 1, 4, 8, 12), r: stufig(st.reaktion, 1, 4, 8, 12), g: stufig(st.gedaechtnis, 2, 6, 11), k: stufig(st.koordination, 2, 6, 11), l: stufig(st.logik, 2, 6, 11), o: stufig(st.fokus, 2, 6, 11) };
    return bild('sonde' + Object.values(z).join(''), 92, c => {
      const leucht = (col, b = 5) => { c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = b * K; }, aus = () => { c.shadowBlur = 0; };
      // Steuerung: geschwungene Flügel
      const sp = 17 + z.k * 5;
      beide(c, () => {
        c.fillStyle = metall(c, -sp, 0, '#aeb9d8', '#69749a', '#2b3150'); form(c, [[9, -9], [1, -sp], [-10 - z.k * 2, -sp - 2], [-7, -13], [-13, -8]]); c.fill(); c.strokeStyle = '#d5def5'; c.lineWidth = 0.6; c.stroke();
        leucht(f.koordination, 3); c.lineWidth = 1.2; c.globalAlpha = 0.4 + z.k * 0.2; form(c, [[4, -14], [-1, -sp + 1.2], [-8 - z.k * 2, -sp - 0.6]], false); c.stroke(); c.globalAlpha = 1; aus();
      });
      // Antrieb: Triebwerksgondeln
      const paare = z.t >= 3 ? 2 : 1;
      beide(c, () => { for (let p = 0; p < paare; p++) {
        const y = -7 - p * 9, l = 9 + z.t * 2.4 - p * 3; c.fillStyle = metall(c, y - 3, y + 3, '#e2e9fb', '#7d88aa', '#262b45'); c.beginPath(); c.roundRect(-13 - l, y - 2.8, l + 5, 5.6, 2.4); c.fill();
        c.fillStyle = '#11131f'; c.fillRect(-14.5 - l, y - 2, 2.4, 4); leucht(f.tempo); c.lineWidth = 1; form(c, [[-14 - l, y - 2], [-14 - l, y + 2]], false); c.stroke(); c.globalAlpha = 0.8; form(c, [[-11 - l * 0.5, y], [-10, y]], false); c.stroke(); c.globalAlpha = 1; aus();
      } });
      // Speicher: Frachtkapseln an der Seite
      beide(c, () => { for (let p = 0; p < z.g; p++) { const x = 3 - p * 6.5; c.fillStyle = metall(c, -20, -13, '#cfc4f2', '#6d5fa0', '#251d44'); c.beginPath(); c.roundRect(x - 2.8, -19.4, 5.4, 6, 1.6); c.fill(); leucht(f.gedaechtnis, 2); c.lineWidth = 0.7; form(c, [[x - 1.6, -16.4], [x + 1.4, -16.4]], false); c.stroke(); aus(); } });
      // Waffen: Läufe neben der Nase
      beide(c, () => { for (let p = 0; p < Math.min(3, z.r); p++) { const y = -4.6 - p * 4.4, x = 20 - p * 5 + z.r; c.fillStyle = metall(c, y - 1.4, y + 1.4, '#f2f4ff', '#8b90a8', '#33364d'); c.fillRect(x - 14, y - 1.2, 14, 2.4); leucht(f.reaktion, 3); c.fillStyle = f.reaktion; c.fillRect(x - 1.2, y - 1.2, 1.8, 2.4); aus(); } });
      // Rumpf mit Nase
      c.fillStyle = metall(c, -13, 13, '#f4f7ff', '#97a2c4', '#2c3252'); form(c, [[27 + z.r, 0], [18, -4.2], [10, -11], [-8, -12.5], [-16, -6], [-16, 6], [-8, 12.5], [10, 11], [18, 4.2]]); c.fill(); c.strokeStyle = 'rgba(235,240,255,0.7)'; c.lineWidth = 0.6; c.stroke();
      c.strokeStyle = 'rgba(20,24,50,0.55)'; c.lineWidth = 0.5; beide(c, () => { form(c, [[18, -2], [11, -6.5], [-9, -7.5]], false); c.stroke(); form(c, [[-9, -12], [-9, -7]], false); c.stroke(); });
      // Sensoren: Antennenbogen vor der Nase
      for (let p = 0; p < z.o; p++) { leucht(f.fokus, 4); c.lineWidth = 0.9; c.globalAlpha = 0.9 - p * 0.2; c.beginPath(); c.arc(16, 0, 15 + z.r + p * 3.4, -0.34 - p * 0.06, 0.34 + p * 0.06); c.stroke(); c.globalAlpha = 1; aus(); }
      // Replikator: grüne Knoten am Heck
      for (let p = 0; p < z.l; p++) { c.fillStyle = f.logik; c.shadowColor = f.logik; c.shadowBlur = 5 * K; c.beginPath(); c.arc(-14.5 - p * 3.4, 0, 1.5, 0, 7); c.fill(); aus(); }
      c.fillStyle = '#0a0c1c'; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill();
    });
  }

  const FARBE = { jaeger: '#ff4d4d', ramme: '#ff8a2a', schuetze: '#ff5ad0', schwarm: '#ffc04a', schild: '#5ad0ff', drohne: '#b6ff5a' };
  function feind(art, elite) {
    return bild('f' + art + (elite ? 'E' : ''), 60, c => {
      const col = elite ? '#ffd86b' : FARBE[art], leucht = (lw = 1.2, b = 4) => { c.strokeStyle = col; c.lineWidth = lw; c.shadowColor = col; c.shadowBlur = b * K; }, aus = () => { c.shadowBlur = 0; };
      const blech = (a = '#8d5a58', b = '#4a2226', d = '#170a10') => metall(c, -14, 14, a, b, d);
      if (art === 'ramme') {
        c.fillStyle = blech('#a8764e', '#5c3420', '#1c0e08'); beide(c, () => { form(c, [[2, -6], [-6, -15], [-14, -13], [-10, -4]]); c.fill(); });
        form(c, [[12, -9], [18, -5], [18, 5], [12, 9], [-10, 7], [-13, 0], [-10, -7]]); c.fill(); leucht(1); c.stroke(); aus();
        c.fillStyle = metall(c, -11, 11, '#fff0d8', '#c08a50', '#4a2a14'); form(c, [[25, 0], [16, -11], [12, -9], [16, 0], [12, 9], [16, 11]]); c.fill(); leucht(1.4, 5); form(c, [[16, -11], [25, 0], [16, 11]], false); c.stroke(); aus();
        c.fillStyle = '#ffd9a0'; c.fillRect(-4, -1.4, 8, 2.8);
      } else if (art === 'schuetze') {
        c.fillStyle = blech('#94638c', '#472244', '#150818'); beide(c, () => { form(c, [[-4, -3], [-14, -14], [-9, -3]]); c.fill(); leucht(0.8, 3); form(c, [[-5, -4], [-14, -14]], false); c.stroke(); aus(); });
        form(c, [[8, -3.4], [-10, -5], [-15, 0], [-10, 5], [8, 3.4]]); c.fill(); c.strokeStyle = 'rgba(255,200,245,0.6)'; c.lineWidth = 0.7; c.stroke();
        c.fillStyle = metall(c, -1.8, 1.8, '#f6e6ff', '#9b7aa8', '#38203e'); c.fillRect(4, -1.5, 23, 3); leucht(1, 6); for (const x of [12, 17, 22]) { form(c, [[x, -2.6], [x, 2.6]], false); c.stroke(); } aus();
        c.fillStyle = '#ffd0f4'; c.beginPath(); c.arc(-3, 0, 2.4, 0, 7); c.fill();
      } else if (art === 'schwarm') {
        c.fillStyle = blech('#b08a4a', '#5a401a', '#1c1206'); form(c, [[10, 0], [-3, -8], [-7, -6], [-3, 0], [-7, 6], [-3, 8]]); c.fill(); leucht(1); c.stroke(); aus(); c.fillStyle = '#fff2c0'; c.beginPath(); c.arc(1, 0, 1.8, 0, 7); c.fill();
      } else if (art === 'schild') {
        c.fillStyle = blech('#7fa0bc', '#2c4a64', '#081420'); form(c, [[13, -6], [16, 0], [13, 6], [4, 14], [-10, 14], [-16, 6], [-16, -6], [-10, -14], [4, -14]]); c.fill(); leucht(1.2); c.stroke(); aus();
        c.strokeStyle = 'rgba(200,235,255,0.35)'; c.lineWidth = 0.7; beide(c, () => { form(c, [[-12, -8], [3, -10], [11, -4]], false); c.stroke(); });
        c.fillStyle = '#06121c'; c.beginPath(); c.arc(-1, 0, 7, 0, 7); c.fill(); leucht(1.6, 6); c.stroke(); c.fillStyle = '#d8f6ff'; c.beginPath(); c.arc(-1, 0, 3, 0, 7); c.fill(); aus();
      } else if (art === 'drohne') {
        c.fillStyle = metall(c, -13, 13, '#5a3a78', '#2a1240', '#0c0414'); beide(c, () => { c.beginPath(); c.moveTo(17, -1); c.quadraticCurveTo(4, -19, -14, -11); c.quadraticCurveTo(-4, -8, -4, 0); c.lineTo(17, 0); c.closePath(); c.fill(); leucht(1.1, 5); c.beginPath(); c.moveTo(17, -1); c.quadraticCurveTo(4, -19, -14, -11); c.stroke(); aus(); c.strokeStyle = 'rgba(182,255,90,0.35)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(12, -2); c.quadraticCurveTo(2, -11, -9, -9); c.stroke(); });
        c.fillStyle = '#c58bff'; c.shadowColor = '#c58bff'; c.shadowBlur = 24; c.beginPath(); c.ellipse(3, 0, 4, 2.6, 0, 0, 7); c.fill(); aus(); c.fillStyle = '#fff'; c.beginPath(); c.arc(4, 0, 1.1, 0, 7); c.fill();
      } else {
        c.fillStyle = blech(); beide(c, () => { form(c, [[5, -4], [-5, -15], [-12, -14], [-8, -5]]); c.fill(); leucht(1.1); form(c, [[5, -4], [-5, -15], [-12, -14]], false); c.stroke(); aus(); c.fillStyle = '#2a1014'; c.fillRect(-14, -8.6, 6, 3.4); c.fillStyle = blech(); if (elite) { leucht(1, 5); form(c, [[-7, -15], [2, -19], [6, -17]], false); c.stroke(); aus(); c.fillRect(-2, -12, 12, 1.8); } });
        form(c, [[18, 0], [6, -4.6], [-9, -5], [-13, 0], [-9, 5], [6, 4.6]]); c.fill(); c.strokeStyle = 'rgba(255,190,180,0.7)'; c.lineWidth = 0.7; c.stroke();
        c.fillStyle = elite ? '#fff3c0' : '#ffb8a8'; c.shadowColor = col; c.shadowBlur = 12; c.beginPath(); c.ellipse(6, 0, 4.4, 1.9, 0, 0, 7); c.fill(); aus();
        c.strokeStyle = 'rgba(0,0,0,0.45)'; form(c, [[-3, -4.8], [-3, 4.8]], false); c.stroke();
      }
    });
  }
  // Umriss in Weiß für das Aufblitzen bei einem Treffer
  function weiss(b, key) { const k = 'w' + key; if (!cache.has(k)) { const cv = document.createElement('canvas'); cv.width = b.width; cv.height = b.height; cv.gr = b.gr; const c = cv.getContext('2d'); c.drawImage(b, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); cache.set(k, cv); } return cache.get(k); }

  // Asteroid: unregelmäßiger Umriss mit rauer Oberfläche, Kratern und Kristalladern (ohne Licht, das kommt beim Zeichnen dazu)
  function brocken(a) {
    if (a.bild) return a.bild;
    const R = rng(Math.floor(a.form.reduce((s, f) => s * 31 + f * 1000, 7)) >>> 0), N = 40, n = a.form.length, P = [];
    for (let i = 0; i < N; i++) { const q = i / N * n, k = Math.floor(q), f = q - k, u = f * f * (3 - 2 * f), r = a.form[k] * (1 - u) + a.form[(k + 1) % n] * u; P.push(a.r * (r + (R() - 0.5) * 0.07)); }
    const S = Math.ceil(a.r * 2.4), kk = 3, cv = document.createElement('canvas'); cv.width = cv.height = S * kk; const c = cv.getContext('2d'); c.scale(kk, kk); c.translate(S / 2, S / 2);
    const weg = new Path2D(); P.forEach((r, i) => { const b = i / N * Math.PI * 2; weg[i ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); }); weg.closePath();
    const ton = a.kris ? [120, 150, 175] : [[150, 138, 126], [128, 118, 132], [158, 126, 104]][Math.floor(R() * 3)];
    c.save(); c.clip(weg); c.fillStyle = `rgb(${ton})`; c.fillRect(-S, -S, S * 2, S * 2);
    for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * S, y = (R() - 0.5) * S, r = 0.6 + R() * a.r * 0.22, h = R() < 0.5; c.fillStyle = h ? `rgba(255,245,230,${0.03 + R() * 0.06})` : `rgba(10,5,20,${0.05 + R() * 0.09})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    for (let i = 0; i < 5; i++) { const b = R() * 7, d = Math.sqrt(R()) * a.r * 0.7, x = Math.cos(b) * d, y = Math.sin(b) * d, r = a.r * (0.08 + R() * 0.17), g = c.createRadialGradient(x, y, r * 0.2, x, y, r * 1.25); g.addColorStop(0, 'rgba(15,8,24,0.55)'); g.addColorStop(0.68, 'rgba(15,8,24,0.35)'); g.addColorStop(0.8, 'rgba(255,245,230,0.28)'); g.addColorStop(1, 'rgba(255,245,230,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.25, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(12,6,20,0.4)'; c.lineWidth = 0.6; for (let i = 0; i < 3; i++) { let x = (R() - 0.5) * S * 0.7, y = (R() - 0.5) * S * 0.7; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) c.lineTo(x += (R() - 0.5) * a.r * 0.6, y += (R() - 0.5) * a.r * 0.6); c.stroke(); }
    c.restore();
    if (a.kris) for (let i = 0; i < 6; i++) { // Kristallspitzen
      const b = R() * 7, d = R() * a.r * 0.6, h = a.r * (0.22 + R() * 0.25), g = c.createLinearGradient(0, -h, 0, h * 0.4); c.save(); c.translate(Math.cos(b) * d, Math.sin(b) * d); c.rotate(b + Math.PI / 2 + (R() - 0.5)); g.addColorStop(0, '#f4feff'); g.addColorStop(0.5, '#62d8ff'); g.addColorStop(1, '#1d5f9a'); c.fillStyle = g; c.shadowColor = '#6fdcff'; c.shadowBlur = 12;
      c.beginPath(); c.moveTo(0, -h); c.lineTo(h * 0.24, -h * 0.5); c.lineTo(h * 0.2, h * 0.35); c.lineTo(-h * 0.2, h * 0.35); c.lineTo(-h * 0.24, -h * 0.5); c.closePath(); c.fill(); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.moveTo(0, -h); c.lineTo(h * 0.05, h * 0.3); c.lineTo(-h * 0.2, h * 0.35); c.lineTo(-h * 0.24, -h * 0.5); c.closePath(); c.fill(); c.restore();
    }
    return (a.bild = { cv, S, weg });
  }
  const zeichne = (c, b, x, y, a, sc = 1) => { c.save(); c.translate(x, y); c.rotate(a); const g = b.gr * sc; c.drawImage(b, -g / 2, -g / 2, g, g); c.restore(); };
  return { sonde, feind, weiss, brocken, zeichne, FARBE };
})();
