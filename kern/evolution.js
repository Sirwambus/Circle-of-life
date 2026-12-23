/* =====================================================================
   EVOLUTION – Die Sonde sammelt im All Erfahrung und darf bei jeder Stufe eines von drei Modulen wählen.
   Der Kreis der Spiele macht die Systeme stärker, die Module geben ihnen neue Eigenschaften.
   Jedes Modul gehört zu einer Kategorie (Farbe) und hat bis zu drei Stufen.
   ===================================================================== */
const MODULE = [
  { id: 'abpraller', cat: 'reaktion', name: 'Querschläger', max: 3, text: ['Schüsse springen nach einem Treffer zu einem weiteren Feind', 'Schüsse springen zu zwei weiteren Feinden', 'Schüsse springen zu drei weiteren Feinden'] },
  { id: 'volltreffer', cat: 'reaktion', name: 'Volltreffer', max: 3, text: ['12 % der Schüsse richten dreifachen Schaden an', '22 % der Schüsse richten dreifachen Schaden an', '32 % der Schüsse richten dreifachen Schaden an'] },
  { id: 'kettenreaktion', cat: 'reaktion', name: 'Kettenreaktion', max: 3, text: ['Besiegte Feinde explodieren und verletzen andere', 'Größere Explosionen mit mehr Schaden', 'Riesige Explosionen'] },
  { id: 'klinge', cat: 'tempo', name: 'Impulsklinge', max: 3, text: ['Der Impuls zerschneidet alles, was du durchfliegst', 'Der Impuls schneidet doppelt so tief', 'Der Impuls schneidet dreimal so tief'] },
  { id: 'doppel', cat: 'tempo', name: 'Doppelimpuls', max: 2, text: ['Zwei Impulse hintereinander', 'Drei Impulse hintereinander'] },
  { id: 'spur', cat: 'tempo', name: 'Feuerspur', max: 3, text: ['Dein Triebwerk hinterlässt brennendes Plasma', 'Heißeres Plasma', 'Noch heißeres, breiteres Plasma'] },
  { id: 'schatz', cat: 'gedaechtnis', name: 'Schatzkarte', max: 3, text: ['25 % mehr Credits aus jeder Beute', '50 % mehr Credits aus jeder Beute', '75 % mehr Credits aus jeder Beute'] },
  { id: 'ernte', cat: 'gedaechtnis', name: 'Goldgräber', max: 3, text: ['Asteroiden geben mehr Metall und öfter Kristall', 'Noch mehr Metall und Kristall', 'Asteroiden sind wahre Schatzkammern'] },
  { id: 'drohne', cat: 'logik', name: 'Begleiter', max: 3, text: ['Eine kleine Drohne fliegt mit und schießt selbst', 'Zwei Begleiter', 'Drei Begleiter'] },
  { id: 'nanobot', cat: 'logik', name: 'Nanobots', max: 3, text: ['Die Hülle heilt langsam, wenn du nicht getroffen wirst', 'Die Hülle heilt schneller', 'Die Hülle heilt sehr schnell'] },
  { id: 'monde', cat: 'koordination', name: 'Kristallmonde', max: 3, text: ['Zwei Kristalle umkreisen dich, treffen Feinde und fangen Schüsse ab', 'Drei Kristallmonde', 'Vier Kristallmonde'] },
  { id: 'reflex', cat: 'koordination', name: 'Zeitgefühl', max: 3, text: ['Perfektes Ausweichen verlangsamt die Zeit länger', 'Noch längere Zeitlupe', 'Die längste Zeitlupe'] },
  { id: 'entladung', cat: 'fokus', name: 'Entladung', max: 3, text: ['Bricht dein Schild, löscht eine Welle Schüsse aus und trifft Feinde', 'Größere, stärkere Welle', 'Gewaltige Welle'] },
  { id: 'phoenix', cat: 'fokus', name: 'Phönix', max: 3, text: ['Einmal pro System stehst du mit 30 Hülle wieder auf', 'Wiederkehr mit 60 Hülle', 'Wiederkehr mit voller Hülle'] }
];
const EVO_MAX = MODULE.reduce((a, m) => a + m.max, 0);
// Erfahrung bis zur nächsten Stufe: anfangs schnell, später langsamer
const evoBedarf = stufe => 12 + stufe * 7 + Math.floor(stufe * stufe * 0.5);
const evoNeu = () => ({ xp: 0, stufe: 0, offen: 0, module: {}, angebot: null });
// Drei verschiedene Module, möglichst aus verschiedenen Kategorien. Das Angebot wird gemerkt, bis gewählt ist.
function evoAngebot(E, zufall = Math.random) {
  if (E.angebot && E.angebot.length) return E.angebot;
  const frei = MODULE.filter(m => (E.module[m.id] || 0) < m.max).map(m => ({ m, z: zufall() })).sort((a, b) => a.z - b.z).map(x => x.m), L = [];
  for (const m of frei) if (L.length < 3 && !L.some(x => x.cat === m.cat)) L.push(m);
  for (const m of frei) if (L.length < 3 && !L.includes(m)) L.push(m);
  return (E.angebot = L.map(m => m.id));
}
// Erfahrung gutschreiben; liefert true, wenn eine Stufe dazugekommen ist
function evoPlus(E, n) {
  if (E.stufe >= EVO_MAX) return false;
  E.xp += n; let neu = false;
  while (E.stufe < EVO_MAX && E.xp >= evoBedarf(E.stufe)) { E.xp -= evoBedarf(E.stufe); E.stufe++; E.offen++; neu = true; }
  if (E.stufe >= EVO_MAX) E.xp = 0;
  return neu;
}
function evoWaehlen(E, id) {
  const m = MODULE.find(x => x.id === id); if (!m || E.offen <= 0 || !(E.angebot || []).includes(id) || (E.module[id] || 0) >= m.max) return null;
  E.module[id] = (E.module[id] || 0) + 1; E.offen--; E.angebot = null; return m;
}
// Sinnbild eines Moduls, gezeichnet in einem Feld von etwa 60 × 60 um den Nullpunkt
function evoBild(c, id, col, t) {
  const kreis = (x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); f ? c.fill() : c.stroke(); };
  const linie = (...p) => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
  const raute = (x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.7, y); c.closePath(); c.fill(); };
  const schiff = (x, y, s, a) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * 0.7, -s * 0.65); c.lineTo(-s * 0.35, 0); c.lineTo(-s * 0.7, s * 0.65); c.closePath(); c.fill(); c.restore(); };
  c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.5; c.lineCap = c.lineJoin = 'round';
  if (id === 'abpraller') { linie([-26, 16], [-8, -16], [8, 12], [26, -14]); for (const [x, y] of [[-8, -16], [8, 12]]) { c.fillStyle = '#fff'; kreis(x, y, 4, 1); } c.fillStyle = col; kreis(26, -14, 5, 1); }
  else if (id === 'volltreffer') { kreis(0, 0, 22); kreis(0, 0, 12); c.fillStyle = '#fff'; kreis(0, 0, 4 + Math.sin(t * 5), 1); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); linie([18, 0], [28, 0]); } }
  else if (id === 'kettenreaktion') { for (const [x, y, r] of [[-12, 6, 13], [12, -8, 10], [14, 16, 7]]) { c.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, q = k % 2 ? r * 0.5 : r + Math.sin(t * 6 + k) * 1.2; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.fillStyle = '#fff'; kreis(x, y, r * 0.28, 1); c.fillStyle = col; } }
  else if (id === 'klinge') { c.globalAlpha = 0.35; schiff(-20, 0, 11, 0); c.globalAlpha = 0.6; schiff(-6, 0, 12, 0); c.globalAlpha = 1; schiff(12, 0, 14, 0); c.strokeStyle = '#fff'; c.beginPath(); c.arc(4, 0, 26, -0.7, 0.7); c.stroke(); }
  else if (id === 'doppel') { for (const x of [-16, 2, 20]) linie([x - 8, -14], [x + 4, 0], [x - 8, 14]); }
  else if (id === 'spur') { schiff(18, -8, 11, -0.4); for (let k = 0; k < 6; k++) { c.globalAlpha = 1 - k * 0.14; kreis(6 - k * 6, -2 + k * 3 + Math.sin(t * 7 + k) * 1.5, 3 + k, 1); } }
  else if (id === 'schatz') { for (const [x, y] of [[-12, 12], [12, 12], [0, 12], [-6, 2], [6, 2], [0, -8]]) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 9, 5, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.2; c.stroke(); } c.fillStyle = '#fff'; raute(0, -22 + Math.sin(t * 3) * 2, 6); }
  else if (id === 'ernte') { c.beginPath(); for (let k = 0; k < 9; k++) { const a = k * 0.698, q = 19 + (k * 7 % 5); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.stroke(); c.fillStyle = '#fff'; raute(-5, -4, 8); c.fillStyle = col; raute(8, 5, 7); raute(-3, 12, 5); }
  else if (id === 'drohne') { schiff(0, 0, 14, -Math.PI / 2); for (let k = 0; k < 3; k++) { const a = t * 1.6 + k * 2.094; c.fillStyle = k ? col : '#fff'; schiff(Math.cos(a) * 25, Math.sin(a) * 25, 6, a + Math.PI / 2); } }
  else if (id === 'nanobot') { c.fillRect(-5, -18, 10, 36); c.fillRect(-18, -5, 36, 10); c.fillStyle = '#fff'; for (let k = 0; k < 6; k++) { const a = t + k * 1.047; kreis(Math.cos(a) * 25, Math.sin(a) * 25, 2.4, 1); } }
  else if (id === 'monde') { c.globalAlpha = 0.5; kreis(0, 0, 22); c.globalAlpha = 1; c.fillStyle = '#fff'; kreis(0, 0, 6, 1); c.fillStyle = col; for (let k = 0; k < 4; k++) { const a = t * 1.4 + k * Math.PI / 2; raute(Math.cos(a) * 22, Math.sin(a) * 22, 7); } }
  else if (id === 'reflex') { kreis(0, 0, 22); linie([0, 0], [Math.cos(t * 0.8) * 16, Math.sin(t * 0.8) * 16]); c.strokeStyle = '#fff'; linie([0, 0], [0, -11]); for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.fillRect(18, -0.7, 3, 1.4); } }
  else if (id === 'entladung') { for (let k = 0; k < 3; k++) { const f = (t * 0.6 + k / 3) % 1; c.globalAlpha = 1 - f; kreis(0, 0, 6 + f * 24); } c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, -15); c.lineTo(-8, 3); c.lineTo(-1, 3); c.lineTo(-4, 15); c.lineTo(8, -4); c.lineTo(1, -4); c.closePath(); c.fill(); }
  else if (id === 'phoenix') { const f = Math.sin(t * 4) * 2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(s * 10, 2, s * 26, 2 - f, s * 28, -18 - f); c.bezierCurveTo(s * 18, -10, s * 8, -10, 0, -4); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(7, -6, 0, 20); c.quadraticCurveTo(-7, -6, 0, -20); c.fill(); }
  c.restore();
}
if (typeof module !== 'undefined') module.exports = { MODULE, EVO_MAX, evoBedarf, evoNeu, evoAngebot, evoPlus, evoWaehlen };
