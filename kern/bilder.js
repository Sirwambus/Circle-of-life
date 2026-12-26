/* =====================================================================
   BILDER – gemalte Illustrationen aus dem Ordner bilder/.
   Sie werden erst geladen, wenn sie gebraucht werden. Solange ein Bild lädt
   oder in den Listen unten fehlt, zeichnet das Spiel wie bisher ohne Bild.
   Neue Bilder: Datei in bilder/ ablegen, hier eintragen, dann node sw-bauen.mjs ausführen.
   ===================================================================== */
const Bilder = (() => {
  const GESCHICHTE = [0, 1, 2, 3, 4, 5, 6, 7]; // Nummer des Fragments (0–6), 7 = Die letzte Tür
  const RAUM = [0, 1, 2, 3, 4, 5, 6, 7];       // Weltraum-Hintergründe bilder/raum/<n>.webp
  const WAPPEN = ['reaktion', 'tempo', 'gedaechtnis', 'logik', 'koordination', 'fokus']; // Kategorie-IDs mit bilder/wappen/<id>.webp
  const cache = {};
  function lade(src) {
    let e = cache[src];
    if (!e) {
      e = cache[src] = { img: new Image(), ok: false };
      e.img.decoding = 'async';
      e.img.onload = () => { e.ok = true; };
      e.img.src = src;
    }
    return e.ok ? e.img : null;
  }
  const gSrc = (nr, klein) => GESCHICHTE.includes(nr) ? `bilder/geschichte/${nr}${klein ? '-klein' : ''}.webp` : null;
  return {
    geschichte: nr => { const s = gSrc(nr); return s ? lade(s) : null; },
    geschichteKlein: nr => gSrc(nr, true),
    raum: seed => RAUM.length ? lade(`bilder/raum/${RAUM[seed % RAUM.length]}.webp`) : null,
    wappen: id => WAPPEN.includes(id) ? lade(`bilder/wappen/${id}.webp`) : null,
    wappenSrc: id => WAPPEN.includes(id) ? `bilder/wappen/${id}.webp` : null,
    vorladen() { GESCHICHTE.forEach(n => lade(gSrc(n))); RAUM.forEach(n => lade(`bilder/raum/${n}.webp`)); WAPPEN.forEach(id => lade(`bilder/wappen/${id}.webp`)); }
  };
})();
