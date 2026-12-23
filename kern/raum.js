/* =====================================================================
   RAUM – Die Sonde fliegt frei durch die Galaxie: Asteroiden abbauen, handeln, Piraten abwehren,
   sich selbst replizieren. Das Schiff ist der Kreis: Seine sechs Segmente sind die Kategorien,
   geschaffte Level im Kreis der Spiele verbessern die Schiffssysteme.
   makeRaum({ cats, skill(id) -> geschaffte Level der Kategorie, onKreis() })
   ===================================================================== */
function makeRaum(opt) {
  const G = makeGalaxie(), SYS = G.systems, TOTAL = SYS.length;
  const SAVE = 'tueren.sonde';
  // Sichtfeld: im Vollbild breiter oder höher als 640 × 400; L, R, U = Ränder, die die Touch-Steuerung verdeckt
  let W = 640, H = 400, L = 0, R = 0, U = 0, TL = 0, TT = 0;
  let S = null;
  try { S = JSON.parse(localStorage.getItem(SAVE)); } catch (e) {}
  if (!S || S.v !== 1) S = sondeNeu();
  S.auftraege = S.auftraege || []; S.angebote = S.angebote || {}; ernterInit(G, S);
  S.stat = Object.assign({ piraten: 0, kapitaene: 0, drohnen: 0, kometen: 0, kombo: 0, gerettet: 0, auftraege: 0, wuensche: 0, mutter: 0, tueren: 0 }, S.stat || {}); S.erfolge = S.erfolge || {};
  S.artefakte = S.artefakte || []; S.ruinen = S.ruinen || {}; S.gedenken = S.gedenken || []; S.transferBis = S.transferBis || 0;
  for (const n of S.nodes) { n.xp = n.xp || 0; n.stimmung = n.stimmung ?? 1; if (n.wunschT === undefined) n.wunschT = 150 + Math.random() * 240; }
  const RUINEN = sondeRuinen(G, S), ruineIn = i => RUINEN.find(r => r.sys === i);
  const finaleBereit = () => S.artefakte.length >= ERBAUER.length && !S.finale;
  const hat = art => (S.artefakte || []).includes(art);
  // Schiffswerte aus dem Kreis, verstärkt durch Artefakte der Erbauer
  function werteMit() {
    const v = sondeWerte(opt.skill);
    if (hat('resonanz')) v.dmg *= 1.3;
    if (hat('schild')) { v.schild = Math.round(v.schild * 1.5); v.regen *= 1.5; }
    if (hat('sprung')) v.sprungKosten *= 0.5;
    return v;
  }
  let w = werteMit();
  const catColor = Object.fromEntries(opt.cats.map(c => [c.id, c.color]));
  const CAT_IDS = opt.cats.map(c => c.id);
  // Flüchtiger Zustand im aktuellen System
  let sys, ast, pir, bul, pick, mines, wracks, parts, station, flare, build, cam = { x: 0, y: 0 }, starsBg;
  let mode = 'flug', dockT = null, dockRow = 0, karteSel = 0, sprung = null, totT = 0, banner = null, shield = w.schild, noDmg = 9, fireCd = 0, blitz = [];
  let ziel = null, zielA = 0, komet = null, kometT = 60, immun = 0, dashCd = 0, dashMax = 3, dashT = 0, floats = [], blitzBild = 0, kombo = 0, komboT = 0, erfolgT = 0;
  let ruine = null, letzte = null, geschichte = null, turm = null, mutter = null, dronT = 0, flamme = false, netzSel = 0, netzTop = 0, saveT = 0, spawnT = 0, astT = 0, hint = '', hintT = 0, fullT = 0, t = 0, shake = 0;
  const rep = makeRepeater(0.3, 0.09);

  const log = (text, col = '#e8e2ff') => { S.log.push({ t: S.time, text, col }); if (S.log.length > 40) S.log.shift(); };
  const say = (text, d = 2.5) => { hint = text; hintT = d; };
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };
  const nodeIn = i => {
    const n = S.nodes.find(n => n.sys === i);
    if (n && n.x === undefined) { const a = (n.nr * 2.39) % (Math.PI * 2), r = SYS[i].sr + 260; n.x = Math.cos(a) * r; n.y = Math.sin(a) * r; } // Pioniere landen irgendwo im Orbit
    return n;
  };
  const cargoUsed = () => Object.values(S.cargo).reduce((a, b) => a + b, 0);
  const planetPos = p => { const a = p.a0 + p.w * S.time; return { x: Math.cos(a) * p.r, y: Math.sin(a) * p.r }; };
  const netzSysteme = () => new Set(S.nodes.map(n => n.sys)).size;
  const uhr = sek => `${Math.floor(Math.max(0, sek) / 60)}:${String(Math.floor(Math.max(0, sek) % 60)).padStart(2, '0')}`;
  const bekannt = () => { if (hat('karte')) return new Set(SYS.map(s => s.i)); const k = sondeBekannt(G, S, w); for (const i of S.ernter.sys) k.add(i); return k; };
  const zufallsSpiel = () => { const L = opt.spiele ? opt.spiele() : []; return L.length ? L[Math.floor(Math.random() * L.length)] : null; };
  const waffenFrei = () => SONDE_WAFFEN.filter(x => w.stufe.reaktion >= x.ab);
  const waffe = () => waffenFrei().find(x => x.id === S.waffe) || SONDE_WAFFEN[0];

  function betreten(i, from) {
    S.sys = i; sys = SYS[i]; if (!S.visited.includes(i)) S.visited.push(i);
    const R = rng(sys.seed + S.time | 0);
    ast = []; pir = []; bul = []; pick = []; mines = []; wracks = []; parts = []; build = null; station = null;
    flare = sys.flare ? { t: 30 + R() * 20, r: -1 } : null;
    if (sys.belt) for (let k = 0; k < sys.belt.n; k++) ast.push(neuerAsteroid(R, sys.belt.r + (R() - 0.5) * 150, R() * Math.PI * 2, 16 + R() * 20));
    if (sys.special === 'minen') for (let k = 0; k < 28; k++) { const a = R() * Math.PI * 2, r = 450 + R() * 900; mines.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, ph: R() * 6 }); }
    if (!(S.wracks || {})[i]) for (let k = 0; k < sys.wracks; k++) { const a = R() * Math.PI * 2, r = 300 + R() * 1000; wracks.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, a: R() * 6, k, tuer: R() < 0.5 }); }
    if (sys.special === 'nest' && !S.nestDown) station = { x: 900, y: -420, hp: 300, max: 300, cd: 2, spin: 0 };
    turm = null; mutter = null; dronT = 4; komet = null; kometT = 45 + R() * 70; floats = []; Grafik.raeumen();
    const rr = ruineIn(i); ruine = rr ? { ...rr, x: Math.cos(sys.seed % 6) * 720, y: Math.sin(sys.seed % 6) * 720, offen: !!S.ruinen[i] } : null;
    letzte = i === 0 && finaleBereit() ? { x: 0, y: -(sys.sr + 300) } : null;
    for (const a of S.ernter.angriffe) { a.kampf = false; a.welle = false; }
    if (ernterHat(S, i)) {
      if (i === S.ernter.ursprung) mutter = { x: 0, y: -(sys.sr + 560), cd: 3, spawn: 5, spin: 0 };
      else { const a = R() * Math.PI * 2, hp = 140 + 30 * ernterStufe(S); turm = { x: Math.cos(a) * 600, y: Math.sin(a) * 600, hp, max: hp, cd: 2, spin: 0 }; }
    }
    if (from !== undefined) {
      const a = Math.atan2(SYS[from].y - sys.y, SYS[from].x - sys.x);
      Object.assign(S.ship, { x: Math.cos(a) * 1450, y: Math.sin(a) * 1450, vx: 0, vy: 0, a: a + Math.PI });
    }
    for (let k = 0; k < Math.ceil(piratenQuota() / 2); k++) neuerPirat(R);
    if (turm || mutter) for (let k = 0; k < 2; k++) neueDrohne(turm || mutter, R);
    starsBg = [0.15, 0.35, 0.6].map((par, k) => Array.from({ length: 160 }, () => ({ x: R() * 1800, y: R() * 1800, s: 0.6 + R() * (k + 1) * 0.6, par, c: R() })));
    starsBg.nebel = Array.from({ length: 8 }, () => ({ x: R() * 1800, y: R() * 1800, r: 220 + R() * 300, h: Math.floor(R() * 360) }));
    cam.x = S.ship.x; cam.y = S.ship.y; spawnT = 12;
    if (sys.special === 'loch') say('Schwarzes Loch! Halte Abstand vom Zentrum.', 4);
    else if (sys.special === 'minen') say('Minenfeld! Minen jagen dich, wenn du ihnen zu nahe kommst.', 4);
    else if (sys.special === 'nest' && !S.nestDown) say('Das Piratennest! Zerstöre die Station.', 4);
    else if (sys.special === 'nebel') say('Nebel: Das Radar reicht nur halb so weit.', 4);
    if (letzte) say('Die letzte Tür! Sie steht direkt bei Sol. Flieg hin und drück E.', 5);
    else if (ruine && !ruine.offen) say('Hier liegt eine Ruine der Erbauer. Flieg zum Tor und drück E.', 4);
    if (mutter) say('Das Mutterschiff der Ernter! Vernichte es, und ihr ganzes Netz bricht zusammen.', 5);
    else if (turm) say('Ernter-System! Zerstöre den Ernte-Turm, um es zu befreien.', 4);
    else if (ernterAngriff(S, i)) say(`Die Ernter greifen ${nodeIn(i) ? nodeIn(i).name : 'den Klon'} an! Vernichte alle Drohnen.`, 4);
  }
  function neuerAsteroid(R, r, a, size) {
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: -Math.sin(a) * 8 + (R() - 0.5) * 10, vy: Math.cos(a) * 8 + (R() - 0.5) * 10, r: size, hp: size / 5,
      kris: R() < 0.25, rot: R() * 6, vr: (R() - 0.5) * 0.8, form: Array.from({ length: 9 }, () => 0.72 + R() * 0.38) };
  }
  function piratenQuota() {
    if (ernterHat(S, S.sys) || S.nodes.some(n => n.sys === S.sys && n.rolle === 'wache')) return 0;
    if (sys.special === 'nest' && !S.nestDown) return 6;
    return [0, 2, 3, 5][sys.danger];
  }
  function neuerPirat(R = Math.random) {
    const lv = sys.danger + (sys.special === 'nest' && !S.nestDown ? 1 : 0), a = R() * Math.PI * 2, d = 900 + R() * 400;
    // Manchmal führt ein Kapitän die Piraten an: zäher, dreifacher Schuss, fette Beute
    const elite = lv >= 1 && !pir.some(p => p.elite) && R() < 0.16, hp = (5 + lv * 5) * (elite ? 3.5 : 1);
    pir.push({ x: S.ship.x + Math.cos(a) * d, y: S.ship.y + Math.sin(a) * d, vx: 0, vy: 0, a: a + Math.PI, hp, max: hp,
      sp: 150 + lv * 30 - (elite ? 15 : 0), dmg: 4 + lv * 3, rate: 1.5 - lv * 0.2, cd: 2 + R() * 2, lv, strafe: R() < 0.5 ? 1 : -1, elite });
    if (elite && mode === 'flug') say('Ein Piratenkapitän! Er trägt fette Beute.', 3);
  }
  // Drohnen der Ernter: wendiger als Piraten, violett-grün. angriff = gehört zu einer Welle gegen einen Klon
  function neueDrohne(nah, R = Math.random, angriff = false) {
    const lv = ernterStufe(S), a = R() * Math.PI * 2, d = 380 + R() * 260, o = nah || S.ship;
    pir.push({ x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d, vx: 0, vy: 0, a: a + Math.PI, hp: 10 + lv * 6, max: 10 + lv * 6, sp: 200 + lv * 20, dmg: 5 + lv * 2,
      rate: 1.25 - lv * 0.12, cd: 1.5 + R() * 2, lv, strafe: R() < 0.5 ? 1 : -1, ernter: true, angriff, zielKlon: angriff && R() < 0.6 });
  }
  function boom(x, y, col, n = 18, sp = 140) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 7, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.6, col, gr: 3 + Math.random() * 5 }); }
    if (n >= 12) { // Lichtblitz und Druckwelle
      parts.push({ x, y, vx: 0, vy: 0, life: 0.32, max: 0.32, col, blitz: sp * 0.5 });
      parts.push({ x, y, vx: 0, vy: 0, life: 0.45, max: 0.45, col: '#ffffff', ring: sp * 0.6 });
    }
    if (n >= 24) { // glühende Trümmer, Krach, Wackeln
      for (let k = 0; k < 8; k++) { const a = Math.random() * 7, v = sp * (0.2 + Math.random() * 0.5); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.9 + Math.random() * 0.6, col: '#fff0c0', gr: 2.5 }); }
      Klang.krach(Math.min(0.5, 0.12 + n / 300), 0.3 + n / 250); shake = Math.min(1, shake + n / 150);
    }
    if (n >= 90) blitzBild = 0.7;
    if (parts.length > 700) parts.splice(0, parts.length - 700);
  }
  // Schwebender Text; mit key werden gleiche Funde kurz hintereinander zusammengezählt
  function schwebe(x, y, text, col, size = 10, key, n = 0) {
    if (key) { const f = floats.find(f => f.key === key && f.life > 0.6); if (f) { f.n += n; f.text = text(f.n); f.life = 1.3; return; } floats.push({ x, y: y - 14, text: text(n), col, life: 1.3, size, key, n }); }
    else floats.push({ x, y: y - 14, text, col, life: 1.4, size });
    if (floats.length > 30) floats.shift();
  }
  function drop(x, y, ware, n) { if (n > 0) pick.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, ware, n, life: 45 }); }
  function treffer(d) {
    if (immun > 0) return; // im Impuls unverwundbar
    if (shield > 0 && shield - d <= 0) { parts.push({ x: S.ship.x, y: S.ship.y, vx: 0, vy: 0, life: 0.4, max: 0.4, col: '#7ab8ff', ring: 60 }); Klang.tone(220, 0.25); }
    noDmg = 0; shake = Math.min(1, shake + d / 25);
    const s = Math.min(shield, d); shield -= s; d -= s;
    if (d > 0) { S.ship.hull -= d; Klang.tone(110, 0.2); }
    if (S.ship.hull <= 0 && mode === 'flug') {
      mode = 'tot'; totT = 0; boom(S.ship.x, S.ship.y, '#ffd86b', 60, 260); blitzBild = 0.6; build = null; kombo = 0;
      log('Die Sonde wurde zerstört. Lade Bewusstsein aus dem Backup …', '#ff8f7a');
    }
  }
  function wiederbeleben() {
    // Zum nächsten Knoten (in Sprüngen) oder nach Hause
    const dist = SYS.map(() => Infinity); dist[S.sys] = 0; const q = [S.sys];
    while (q.length) { const i = q.shift(); for (const j of SYS[i].nb) if (dist[j] === Infinity) { dist[j] = dist[i] + 1; q.push(j); } }
    const ziele = S.nodes.map(n => n.sys).concat(0).filter(i => !ernterHat(S, i)).sort((a, b) => dist[a] - dist[b]).concat(0);
    const z = ziele[0];
    S.cargo = {}; S.ship.hull = 100; S.fuel = Math.max(S.fuel, 30); shield = w.schild;
    const node = nodeIn(z);
    Object.assign(S.ship, { x: node ? (node.x || 300) + 60 : 420, y: node ? (node.y || 0) + 60 : 160, vx: 0, vy: 0 });
    betreten(z); mode = 'flug';
    log(node ? `Bewusstsein in einem neuen Körper bei ${node.name} in ${SYS[z].name} geladen. Die Fracht ist verloren.` : 'Neuer Körper in Sol gedruckt. Die Fracht ist verloren.', '#7dffb0');
    save();
  }

  // ---------- Andocken ----------
  function dockZiel() {
    const sh = S.ship; let best = null, bd = 1e9;
    for (const p of sys.planets) { const q = planetPos(p), d = Math.hypot(q.x - sh.x, q.y - sh.y) - p.size; if (d < 70 && d < bd) { bd = d; best = { typ: 'planet', p }; } }
    const n = nodeIn(S.sys); if (n && Math.hypot(n.x - sh.x, n.y - sh.y) < 80 && Math.hypot(n.x - sh.x, n.y - sh.y) - 20 < bd) best = { typ: 'knoten', n };
    if (ruine && !ruine.offen && Math.hypot(ruine.x - sh.x, ruine.y - sh.y) < 110) return { typ: 'ruine' };
    if (letzte && Math.hypot(letzte.x - sh.x, letzte.y - sh.y) < 120) return { typ: 'finale' };
    for (const wr of wracks) if (wr.tuer && Math.hypot(wr.x - sh.x, wr.y - sh.y) < 70) { if (!wr.spiel) wr.spiel = zufallsSpiel(); if (wr.spiel) best = { typ: 'wrack', wr }; }
    return best;
  }
  function dockRows() {
    if (!dockT) return [];
    if (dockT.typ === 'knoten') return ['rolle', 'metall', 'kristall', 'credits'].concat(dockT.n.wunsch && dockT.n.wunsch.typ === 'ware' ? ['wunsch'] : []);
    if (dockT.p.market && !ernterHat(S, S.sys)) return SONDE_WAREN.map(x => x.id).concat('tanken', 'reparatur', 'auftrag', 'tuer');
    return [];
  }
  function dockLabel(z) {
    if (z.typ === 'knoten') return `Klon ${z.n.nr} · ${z.n.name}`;
    if (z.typ === 'ruine') { const g = ruinenSpiel(ruine.nr); return `Ruinentor der Erbauer · ${g ? g.name + ', Level ' + (g.open + 1) : ''}`; }
    if (z.typ === 'finale') return 'DIE LETZTE TÜR · drei Prüfungen aus dem Kreis';
    if (z.typ === 'wrack') return `Versiegelte Tür im Wrack · ${z.wr.spiel.name}, Level ${z.wr.spiel.open + 1}`;
    const p = z.p; return `${p.name} (${p.market ? p.market : p.kind === 'Gasriese' ? 'Gasriese: Treibstoff' : p.kind === 'Eiswelt' ? 'Eis: Kristall' : p.kind === 'Ozeanwelt' ? 'Ozean: Nahrung' : 'Erz: Metall'})`;
  }
  function updateDock(dt) {
    const rows = dockRows();
    if (pressed.use || pressed.menu || (pressed.action && !rows.length)) { mode = 'flug'; const z = dockT; dockT = null; abdocken(z); return; }
    if (rows.length) {
      const d = rep(dt);
      if (d && d[1]) dockRow = (dockRow + d[1] + rows.length) % rows.length;
      const row = rows[dockRow], dx = d ? d[0] : 0;
      if (dockT.typ === 'knoten') {
        const n = dockT.n;
        if (row === 'rolle' && dx) { const R = Object.keys(SONDE_ROLLEN); n.rolle = R[(R.indexOf(n.rolle) + dx + R.length) % R.length]; n.t = 0; }
        if ((row === 'metall' || row === 'kristall') && dx) {
          if (dx > 0 && S.lager[row] >= 1 && cargoUsed() < w.fracht) { S.lager[row] -= 1; S.cargo[row] = (S.cargo[row] || 0) + 1; }
          if (dx < 0 && (S.cargo[row] || 0) > 0) { S.cargo[row]--; S.lager[row] += 1; }
        }
        if ((row === 'metall' || row === 'kristall') && pressed.action) { const k = Math.min(Math.floor(S.lager[row]), w.fracht - cargoUsed()); if (k > 0) { S.lager[row] -= k; S.cargo[row] = (S.cargo[row] || 0) + k; } }
        if (row === 'credits' && (dx > 0 || pressed.action)) { const k = Math.floor(S.lager.credits); S.lager.credits -= k; S.credits += k; }
        if (row === 'wunsch' && pressed.action && n.wunsch) { const wu = n.wunsch; if ((S.cargo[wu.ware] || 0) >= wu.menge) { S.cargo[wu.ware] -= wu.menge; wunschErfuellt(n); dockRow = 0; } else say(`Du hast nicht genug ${SONDE_WAREN.find(x => x.id === wu.ware).name} an Bord.`); }
      } else {
        const p = dockT.p;
        if (row === 'auftrag') {
          const o = angebotFuer(p);
          if (pressed.action && o) {
            if (S.auftraege.length >= 3) say('Du hast schon 3 Aufträge. Erfülle erst einen.');
            else { S.auftraege.push({ ...o, n: 0, bis: S.time + o.frist }); S.angebote[planetKey(p)] = { o: null, bis: S.time + 300 }; log(`Auftrag angenommen: ${o.text} (${uhr(o.frist)} Minuten).`, '#ffd86b'); Klang.tone(660, 0.2); }
          }
        } else if (row === 'tuer') {
          const d = tuerFuer(p);
          if (pressed.action && d) tuerSpielen(d, () => { d.done = true; S.credits += d.lohn; log(`Die Archivtür von ${p.name} ist offen! Darin: ${d.lohn} Credits.`, '#ffd86b'); banner = { t: 3.5, title: 'TÜR GEÖFFNET', text: `${d.name} geschafft · +${d.lohn} Credits` }; Klang.chord(); });
        } else if (row === 'tanken') {
          const pr = 4, k = pressed.action ? Math.min(Math.floor(w.tank - S.fuel), Math.floor(S.credits / pr)) : dx > 0 && S.fuel < w.tank && S.credits >= pr ? 1 : 0;
          if (k > 0) { S.fuel += k; S.credits -= k * pr; }
        } else if (row === 'reparatur') {
          const pr = 2, k = pressed.action ? Math.min(Math.ceil(100 - S.ship.hull), Math.floor(S.credits / pr)) : dx > 0 && S.ship.hull < 100 && S.credits >= pr ? 1 : 0;
          if (k > 0) { S.ship.hull = Math.min(100, S.ship.hull + k); S.credits -= k * pr; }
        } else {
          const ware = SONDE_WAREN.find(x => x.id === row), pr = preis(p, ware);
          if (dx > 0 && S.credits >= pr.kauf && cargoUsed() < w.fracht) { S.credits -= pr.kauf; S.cargo[row] = (S.cargo[row] || 0) + 1; Klang.tone(660, 0.05); }
          if ((dx < 0 || pressed.action) && (S.cargo[row] || 0) > 0) { const k = pressed.action ? S.cargo[row] : 1; S.cargo[row] -= k; S.credits += pr.verkauf * k; Klang.tone(880, 0.05); }
        }
      }
    } else {
      // Unbewohnte Welten: langsam Rohstoffe gewinnen
      const p = dockT.p, room = w.fracht - cargoUsed();
      if (p.market) return; // abgeerntet
      dockT.acc = (dockT.acc || 0) + dt;
      if (p.kind === 'Gasriese') { S.fuel = Math.min(w.tank, S.fuel + 6 * dt); }
      else if (dockT.acc > ({ Eiswelt: 1.4, Ozeanwelt: 1.1 }[p.kind] || 0.8)) {
        dockT.acc = 0; const ware = p.kind === 'Eiswelt' ? 'kristall' : p.kind === 'Ozeanwelt' ? 'nahrung' : 'metall';
        if (room > 0) S.cargo[ware] = (S.cargo[ware] || 0) + 1;
      }
    }
  }
  function abdocken(z) {
    const sh = S.ship, q = z.typ === 'knoten' ? z.n : planetPos(z.p), r = z.typ === 'knoten' ? 50 : z.p.size + 40;
    const a = Math.atan2(sh.y - q.y, sh.x - q.x); sh.x = q.x + Math.cos(a) * r; sh.y = q.y + Math.sin(a) * r; sh.vx = sh.vy = 0; save();
  }

  // ---------- Aufträge und Türen ----------
  const planetKey = p => S.sys + '-' + sys.planets.indexOf(p);
  function angebotFuer(p) {
    const k = planetKey(p); let a = S.angebote[k];
    if (!a || S.time > a.bis) a = S.angebote[k] = { o: sondeAngebot(G, S, S.sys), bis: S.time + 600 };
    return a.o;
  }
  function tuerFuer(p) {
    const k = 'T' + planetKey(p); let a = S.angebote[k];
    if (!a || S.time > a.bis) { const g = zufallsSpiel(); if (!g) return null; a = S.angebote[k] = { gi: g.i, name: g.name, lvl: g.open, lohn: 120 + g.open * 60, bis: S.time + 900 }; }
    return a.done ? null : a;
  }
  function liefern() {
    for (const m of S.auftraege.slice()) if (m.typ === 'liefer' && m.sys === S.sys && (S.cargo[m.ware] || 0) >= m.menge) { S.cargo[m.ware] -= m.menge; auftragFertig(m); }
  }
  function auftragFertig(m) {
    S.auftraege = S.auftraege.filter(x => x !== m); S.credits += m.lohn; S.stat.auftraege++;
    log(`Auftrag erfüllt: ${m.text}. +${m.lohn} Credits.`, '#ffd86b'); banner = { t: 3.5, title: 'AUFTRAG ERFÜLLT', text: `${m.text} · +${m.lohn} Credits` }; Klang.chord(); save();
  }
  // Eine Tür öffnet sich nur, wenn man ein Spiel aus dem Kreis schafft
  function tuerSpielen(d, gewinn) {
    say(`Hinter der Tür wartet: ${d.name}, Level ${d.lvl + 1}`, 2);
    opt.spiel(d.gi, d.lvl, ok => {
      if (ok) gewinn(); else log('Die Tür bleibt verschlossen. Du kannst es jederzeit noch einmal versuchen.', '#ff8f7a');
      save();
    });
  }

  // ---------- Das Geheimnis der Türen ----------
  const ruinenSpiel = nr => { const L = opt.spiele ? opt.spiele() : []; if (!L.length) return null; const cat = opt.cats[nr % opt.cats.length].id, K = L.filter(g => g.cat === cat); return K.length ? K[(nr * 5 + 3) % K.length] : L[nr % L.length]; };
  function ruineOeffnen() {
    const r = ruine, g = ruinenSpiel(r.nr); if (!g) return;
    tuerSpielen({ gi: g.i, name: g.name, lvl: g.open }, () => {
      S.ruinen[r.sys] = true; const e = ERBAUER[r.nr]; if (!S.artefakte.includes(e.art)) S.artefakte.push(e.art);
      if (ruine && ruine.sys === r.sys) ruine.offen = true;
      w = werteMit(); shield = Math.min(shield, w.schild);
      log(`Fragment ${S.artefakte.length} von ${ERBAUER.length}: „${e.titel}“. Artefakt: ${e.artName}.`, '#ffd86b');
      geschichte = { nr: ERBAUER.indexOf(e), titel: `Fragment ${S.artefakte.length} / ${ERBAUER.length} · ${e.titel}`, text: e.text, extra: `Artefakt gefunden: ${e.artName} – ${e.artText}` };
      if (finaleBereit()) geschichte.extra2 = 'Alle Fragmente sind gefunden. Die letzte Tür wartet bei Sol.';
      mode = 'geschichte'; Klang.chord(); save();
    });
  }
  function finaleStarten() {
    // Drei Prüfungen aus drei verschiedenen Kategorien, nacheinander
    const L = opt.spiele ? opt.spiele() : [], cats = [...new Set(L.map(g => g.cat))].sort(() => Math.random() - 0.5).slice(0, 3);
    const folge = cats.map(c => { const K = L.filter(g => g.cat === c); return K[Math.floor(Math.random() * K.length)]; });
    const weiter = k => {
      if (k >= folge.length) { S.finale = true; letzte = null; finaleEnde(); return; }
      const g = folge[k]; say(`Prüfung ${k + 1} von 3: ${g.name}`, 2);
      opt.spiel(g.i, g.open, ok => { if (ok) weiter(k + 1); else { log('Die letzte Tür schließt sich wieder. Versuch es noch einmal.', '#ff8f7a'); save(); } });
    };
    weiter(0);
  }
  function finaleEnde() {
    const E = S.ernter, frei = E.sys.length;
    if (!E.besiegt) { E.besiegt = true; E.friedlich = true; E.sys = []; E.angriffe = []; }
    log('Die letzte Tür ist offen. Die Ernter beginnen wieder zu säen.', '#ffd86b');
    geschichte = { nr: ERBAUER.length, titel: ERBAUER_FINALE.titel, text: ERBAUER_FINALE.text, extra: frei ? `${frei} Systeme der Ernter sind frei. Die Galaxie gehört allen.` : 'Die Galaxie gehört allen.', ende: true };
    mode = 'geschichte'; Klang.chord(); save();
  }
  function updateGeschichte(dt) { geschichte.t = (geschichte.t || 0) + dt; if ((pressed.action || pressed.menu || pressed.use) && geschichte.t > 1) { mode = 'flug'; geschichte = null; } }
  function drawGeschichte(c) {
    const g = geschichte, img = Bilder.geschichte(g.nr);
    if (!img) c.fillStyle = 'rgba(4,2,14,0.94)', c.fillRect(0, 0, W, H);
    c.font = '600 12px "IBM Plex Mono", monospace'; let line = ''; const out = [], maxW = 540;
    for (const word of g.text.split(' ')) { if (c.measureText(line + word).width > maxW && line) { out.push(line.trim()); line = ''; } line += word + ' '; } out.push(line.trim());
    let y = 170, ty = 136;
    if (img) {
      // Bild oben, nach unten in Dunkelheit verlaufend; der Text steht unten auf dem dunklen Teil
      const blockH = out.length * 18 + (g.extra ? 14 : 0) + (g.extra2 ? 16 : 0);
      y = Math.max(176, H - 52 - blockH); ty = y - 30;
      const ih = W * img.height / img.width, a = clamp((g.t || 0) * 1.6, 0, 1);
      c.globalAlpha = a; c.drawImage(img, 0, 0, W, ih); c.globalAlpha = 1;
      const bg = 'rgba(3,2,12,', fade = (x0, y0, x1, y1, stops) => { const gr = c.createLinearGradient(x0, y0, x1, y1); for (const [o, al] of stops) gr.addColorStop(o, bg + al + ')'); return gr; };
      c.fillStyle = fade(0, ty - 80, 0, ty + 6, [[0, 0], [1, 0.9]]); c.fillRect(0, ty - 80, W, 86);
      c.fillStyle = bg + '0.9)'; c.fillRect(0, ty + 6, W, H - ty);
      c.fillStyle = fade(0, 0, 0, 34, [[0, 1], [1, 0]]); c.fillRect(0, 0, W, 34);
      c.fillStyle = fade(0, 0, 48, 0, [[0, 1], [1, 0]]); c.fillRect(0, 0, 48, H);
      c.fillStyle = fade(W - 48, 0, W, 0, [[0, 0], [1, 1]]); c.fillRect(W - 48, 0, 48, H);
    } else {
      c.save(); c.translate(W / 2, 92); c.rotate(t * 0.15); c.strokeStyle = 'rgba(255,216,107,0.6)'; c.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.ellipse(14, 0, 14, 5, 0, 0, 7); c.stroke(); } c.restore();
    }
    label(c, g.titel.toUpperCase(), W / 2, ty, '#ffd86b', 'center', 13);
    out.forEach(l => { label(c, l, W / 2, y, '#ffffff', 'center', 12); y += 18; });
    if (g.extra) label(c, g.extra, W / 2, y + 14 - (img ? 4 : 0), '#7dffb0', 'center', 10);
    if (g.extra2) label(c, g.extra2, W / 2, y + 30 - (img ? 4 : 0), '#c58bff', 'center', 10);
    if ((g.t || 0) > 1) label(c, g.ende ? 'Leertaste: weiterfliegen · Danke fürs Spielen!' : 'Leertaste: weiter', W / 2, H - 16, 'rgba(255,255,255,0.6)', 'center', 10);
  }
  // Bewusstsein in einen Klon übertragen (Schnellreise). Metall und Kristall wandern ins Netzlager.
  function uebertragen(n) {
    if (build) return say('Erst den Replikator fertig bauen lassen.');
    const rest = S.transferBis - S.time; if (rest > 0) return say(`Das Bewusstsein braucht noch ${Math.ceil(rest)} s Ruhe vor der nächsten Übertragung.`);
    for (const k of ['metall', 'kristall']) { S.lager[k] += S.cargo[k] || 0; delete S.cargo[k]; }
    const andere = Object.values(S.cargo).reduce((a, b) => a + b, 0); S.cargo = {};
    S.transferBis = S.time + (hat('funke') ? 0 : 90);
    sprung = { t: 0, from: S.sys, to: n.sys, transfer: n }; mode = 'sprung'; Klang.tone(440, 0.8);
    log(`Bewusstsein wird zu ${n.name} übertragen.` + (andere ? ` ${andere} Waren bleiben im alten Körper zurück.` : ''), '#9fd8ff');
  }
  // Wünsche der Klone: Besuch, Ware, andere Aufgabe oder ein Spiel aus dem Kreis
  function wuensche(dt) {
    for (const n of S.nodes) {
      if (!n.wunsch) {
        n.wunschT -= dt; if (n.wunschT > 0) continue;
        const R = Math.random(), L = opt.spiele ? opt.spiele() : [];
        if (R < 0.3) n.wunsch = { typ: 'besuch', text: `${n.name} möchte dich besuchen` };
        else if (R < 0.55) { const ware = SONDE_WAREN[2 + Math.floor(Math.random() * 4)], menge = 3 + Math.floor(Math.random() * 4); n.wunsch = { typ: 'ware', ware: ware.id, menge, text: `${n.name} wünscht sich ${menge} ${ware.name}` }; }
        else if (R < 0.75) { const ro = Object.keys(SONDE_ROLLEN).filter(r => r !== n.rolle), r = ro[Math.floor(Math.random() * ro.length)]; n.wunsch = { typ: 'rolle', rolle: r, text: `${n.name} möchte mal ${SONDE_ROLLEN[r].name} machen` }; }
        else if (L.length) { const g = L[Math.floor(Math.random() * L.length)]; n.wunsch = { typ: 'kreis', gi: g.i, done: g.done, text: `${n.name} wünscht sich, dass du „${g.name}“ trainierst` }; }
        else continue;
        n.wunsch.bis = S.time + 360; log(`Wunsch: ${n.wunsch.text}.`, '#ff9bd0'); continue;
      }
      const wu = n.wunsch;
      let erfuellt = wu.typ === 'besuch' && S.sys === n.sys && mode === 'flug' || wu.typ === 'rolle' && n.rolle === wu.rolle;
      if (wu.typ === 'kreis' && opt.spiele) { const g = opt.spiele()[wu.gi]; if (g && g.done > wu.done) erfuellt = true; }
      if (erfuellt) wunschErfuellt(n);
      else if (S.time > wu.bis) { n.wunsch = null; n.wunschT = 300 + Math.random() * 300; n.stimmung = Math.max(0, n.stimmung - 1); log(`${n.name} ist enttäuscht${n.stimmung === 0 ? ' und jetzt mürrisch' : ''}.`, '#ffb38a'); }
    }
  }
  function wunschErfuellt(n) {
    S.stat.wuensche++; n.wunsch = null; n.wunschT = 300 + Math.random() * 300; n.xp += 25; const vorher = n.stimmung; n.stimmung = Math.min(2, n.stimmung + 1);
    log(`${n.name} freut sich riesig!` + (n.stimmung > vorher ? ` Stimmung: ${SONDE_STIMMUNG[n.stimmung]}.` : '') + ' +25 Erfahrung.', '#ff9bd0');
    banner = { t: 3, title: 'WUNSCH ERFÜLLT', text: `${n.name} ist ${SONDE_STIMMUNG[n.stimmung]} · Stufe ${klonStufe(n)}` }; Klang.chord(); save();
  }

  // ---------- Marktereignisse und Erfolge ----------
  const MARKT_EREIGNISSE = [['Hungersnot', 'nahrung', 2.6], ['Seuche', 'medizin', 2.4], ['Bauboom', 'metall', 2.8], ['Sternenfest', 'luxus', 2], ['Technikmesse', 'technik', 2.2], ['Kristallfieber', 'kristall', 2.6]];
  const marktAktiv = i => S.markt && S.markt.sys === i && S.time < S.markt.bis ? S.markt : null;
  function marktEreignis() {
    if (S.time < 150 || (S.markt && S.time < S.markt.bis + 150)) return;
    const k = bekannt(), L = SYS.filter(s => s.i !== S.sys && k.has(s.i) && !ernterHat(S, s.i) && s.planets.some(p => p.market));
    if (!L.length) { S.markt = { sys: -1, bis: S.time }; return; }
    const s = L[Math.floor(Math.random() * L.length)], e = MARKT_EREIGNISSE[Math.floor(Math.random() * MARKT_EREIGNISSE.length)];
    S.markt = { sys: s.i, name: e[0], ware: e[1], f: e[2], bis: S.time + 360 };
    log(`${e[0]} in ${s.name}: ${SONDE_WAREN.find(x => x.id === e[1]).name} ist dort ${String(e[2]).replace('.', ',')}-mal so viel wert. Nur 6 Minuten!`, '#ffe9a8');
  }
  // Preise am Markt, bei einem Ereignis vervielfacht (Kauf und Verkauf, damit sich Hin-und-her-Handeln nicht lohnt)
  function preis(p, ware) {
    const pr = sondePreis(G, S.sys, p, ware, S.time), m = marktAktiv(S.sys);
    return m && m.ware === ware.id ? { kauf: Math.round(pr.kauf * m.f), verkauf: Math.round(pr.verkauf * m.f), hoch: true } : pr;
  }
  function erfolgePruefen() {
    for (const e of SONDE_ERFOLGE) if (!S.erfolge[e.id] && e.ok(S, w, netzSysteme())) {
      S.erfolge[e.id] = Math.round(S.time); S.credits += e.lohn;
      log(`Erfolg: ${e.name} – ${e.text}. +${e.lohn} Credits.`, '#ffd86b'); banner = { t: 4, title: 'ERFOLG · ' + e.name.toUpperCase(), text: `${e.text} · +${e.lohn} Credits` }; Klang.chord();
    }
  }

  // ---------- Replizieren ----------
  function replizieren() {
    const n = nodeIn(S.sys);
    if (ernterHat(S, S.sys)) return say('Hier ernten die Ernter. Zerstöre zuerst den Ernte-Turm.', 3);
    if (n) return say(`Hier arbeitet schon ${n.name}. Ein Klon pro System genügt.`);
    if (build) return say('Der Replikator läuft schon.');
    const k = sondeKosten(w);
    if ((S.cargo.metall || 0) < k.metall || (S.cargo.kristall || 0) < k.kristall || S.fuel < k.fuel)
      return say(`Zum Replizieren: ${k.metall} Metall, ${k.kristall} Kristall, ${k.fuel} Treibstoff.`, 3.5);
    S.cargo.metall -= k.metall; S.cargo.kristall -= k.kristall; S.fuel -= k.fuel;
    build = { t: 0, T: w.bauZeit }; say('Replikator gestartet. Bleib in der Nähe und halte durch!', 3); Klang.tone(330, 0.4);
  }
  function fertigGebaut() {
    const node = sondeKlon(G, S, S.sys, 'bergbau');
    node.x = S.ship.x + Math.cos(S.ship.a + 2) * 40; node.y = S.ship.y + Math.sin(S.ship.a + 2) * 40;
    build = null; boom(node.x, node.y, '#7dffb0', 40, 120); Klang.chord();
    log(`Klon ${node.nr} ist erwacht und nennt sich ${node.name}: ${node.name} ${node.macke}. Dock an, um eine Aufgabe zu vergeben.`, '#7dffb0');
    pruefeSieg(); save();
  }
  function pruefeSieg() { if (!S.sieg && netzSysteme() >= TOTAL) { S.sieg = true; mode = 'sieg'; log('Das Netz ist vollständig. Du bist überall.', '#ffd86b'); Klang.chord(); } }

  // ---------- Sternenkarte ----------
  const karteXY = i => ({ x: 30 + SYS[i].x * 0.58, y: 22 + SYS[i].y * 0.53 });
  function sprungInfo(z) {
    if (z === S.sys) return { ok: false, text: 'Hier bist du gerade.' };
    const d = G.dist(S.sys, z), lane = sys.nb.includes(z), fern = w.fernsprung && d <= w.fernsprung;
    if (!lane && !fern) return { ok: false, text: w.fernsprung ? 'Zu weit für einen Sprung.' : 'Keine Sprungbahn. Ab Antrieb Stufe 10 gibt es Fernsprünge.' };
    const kosten = Math.ceil(d / 10 * w.sprungKosten);
    return S.fuel >= kosten ? { ok: true, kosten, text: `Sprung: ${kosten} Treibstoff` } : { ok: false, kosten, text: `Zu wenig Treibstoff (${kosten} nötig).` };
  }
  function updateKarte(dt) {
    if (pressed.galaxy || pressed.menu) { mode = 'flug'; return; }
    const known = bekannt(), d = dirOf(pressed);
    if (d) {
      const c = karteXY(karteSel); let best = -1, bd = 1e9;
      SYS.forEach((s, i) => { if (i === karteSel || !known.has(i)) return; const p = karteXY(i), vx = p.x - c.x, vy = p.y - c.y, dot = vx * d[0] + vy * d[1]; if (dot <= 0) return; const sc = Math.hypot(vx, vy) - dot * 0.6; if (sc < bd) { bd = sc; best = i; } });
      if (best >= 0) karteSel = best;
    }
    if (pressed.action || pressed.use) {
      const info = sprungInfo(karteSel);
      if (info.ok) { S.fuel -= info.kosten; sprung = { t: 0, from: S.sys, to: karteSel }; mode = 'sprung'; build = null; Klang.tone(220, 0.8); }
      else say(info.text);
    }
  }

  // ---------- Netzübersicht: alle Sonden und ihre Aufgaben ----------
  const netzListe = () => S.nodes.slice().sort((a, b) => a.nr - b.nr);
  function updateNetz(dt) {
    if (pressed.netz || pressed.menu) { mode = 'flug'; return; }
    const L = netzListe(), d = rep(dt);
    if (d && d[1]) netzSel = clamp(netzSel + d[1], 0, L.length);
    const n = L[netzSel - 1];
    if (n && d && d[0]) { const R = Object.keys(SONDE_ROLLEN); n.rolle = R[(R.indexOf(n.rolle) + d[0] + R.length) % R.length]; n.t = 0; Klang.tone(560, 0.06); }
    if (pressed.use) { mode = 'karte'; karteSel = n ? n.sys : S.sys; }
    else if (pressed.action) { if (n) uebertragen(n); else say('Das bist du selbst. Wähle einen Klon, um dein Bewusstsein zu übertragen.'); }
  }
  function drawNetz(c) {
    c.fillStyle = 'rgba(3,2,12,0.94)'; c.fillRect(0, 0, W, H);
    const L = netzListe(), cnt = { bergbau: 0, handel: 0, wache: 0, pionier: 0 }, sum = { metall: 0, kristall: 0, credits: 0 };
    for (const n of L) { cnt[n.rolle]++; const l = sondeLeistung(G, S, n, w); for (const k in sum) sum[k] += l[k] || 0; }
    const ROLLE_FARBE = { bergbau: '#ffd23f', handel: '#2fd4a5', wache: '#ff6b9a', pionier: '#9b6bff' };
    label(c, `NETZ · ${L.length} Klone in ${netzSysteme()} von ${TOTAL} Systemen`, 14, 22, '#7dffb0', 'left', 13);
    let x = 14; for (const r in cnt) { const txt = `${SONDE_ROLLEN[r].name} ${cnt[r]}`; label(c, txt, x, 40, ROLLE_FARBE[r], 'left', 10); c.font = '600 10px "IBM Plex Mono", monospace'; x += c.measureText(txt).width + 16; }
    label(c, `Pro Minute: +${Math.round(sum.metall)} Metall · +${Math.round(sum.kristall)} Kristall · +${Math.round(sum.credits)} Credits`, W - 14, 40, 'rgba(255,255,255,0.75)', 'right', 10);
    label(c, `Netzlager: ${Math.floor(S.lager.metall)} Metall · ${Math.floor(S.lager.kristall)} Kristall · ${Math.floor(S.lager.credits)} Credits`, 14, 56, 'rgba(255,255,255,0.6)', 'left', 10);
    if (S.ernter.an) label(c, S.ernter.besiegt ? 'Die Ernter sind besiegt.' : `Ernter: ${S.ernter.sys.length} System${S.ernter.sys.length === 1 ? '' : 'e'} · Ursprung ${SYS[S.ernter.ursprung].name}`, W - 14, 56, '#c58bff', 'right', 10);
    // Tabelle
    const ROW = 22, Y0 = 84, VIS = 12;
    if (netzSel < netzTop) netzTop = netzSel; if (netzSel >= netzTop + VIS) netzTop = netzSel - VIS + 1;
    const head = [['Nr', 14], ['Name', 46], ['System', 118], ['Aufgabe', 236], ['Leistung', 322]];
    head.forEach(([h, hx]) => label(c, h, hx, Y0 - 8, 'rgba(255,255,255,0.45)', 'left', 9));
    const rows = [null].concat(L);
    rows.slice(netzTop, netzTop + VIS).forEach((n, k) => {
      const i = netzTop + k, y = Y0 + 8 + k * ROW, sel = i === netzSel;
      if (sel) { c.fillStyle = 'rgba(125,255,176,0.14)'; c.fillRect(8, y - 15, W - 16, ROW); }
      const col = sel ? '#ffffff' : 'rgba(255,255,255,0.78)';
      if (!n) {
        label(c, '1', 14, y, '#ffd86b', 'left', 10); label(c, 'Du', 46, y, '#ffd86b', 'left', 10); label(c, SYS[S.sys].name, 118, y, col, 'left', 10);
        label(c, 'Original', 236, y, '#ffd86b', 'left', 10); label(c, `Hülle ${Math.ceil(S.ship.hull)} · Fracht ${cargoUsed()}/${w.fracht} · ${waffe().name}`, 322, y, col, 'left', 9);
        return;
      }
      const s = SYS[n.sys], at = ernterAngriff(S, n.sys), l = at ? { text: `WIRD VON DEN ERNTERN ANGEGRIFFEN · ${uhr(at.t)}` } : sondeLeistung(G, S, n, w);
      label(c, String(n.nr), 14, y, col, 'left', 10); label(c, `${n.name} ${'★'.repeat(klonStufe(n))}`, 46, y, col, 'left', 9);
      label(c, n.wunsch ? '?' : ['☁', '', '♥'][n.stimmung], 112, y, n.wunsch ? '#ff9bd0' : n.stimmung === 0 ? '#ffb38a' : '#ff9bd0', 'right', 10);
      label(c, s.name + ' ' + '●'.repeat(s.danger), 118, y, s.danger >= 2 ? '#ff9a7a' : col, 'left', 10);
      label(c, (sel ? '◀ ' : '') + SONDE_ROLLEN[n.rolle].name + (sel ? ' ▶' : ''), 236, y, ROLLE_FARBE[n.rolle], 'left', 10);
      label(c, l.text.length > 50 ? l.text.slice(0, 49) + '…' : l.text, 322, y, at ? '#ff5a6a' : col, 'left', 9);
    });
    if (rows.length > VIS) label(c, `${netzTop + 1}–${Math.min(rows.length, netzTop + VIS)} von ${rows.length}`, W - 14, Y0 - 8, 'rgba(255,255,255,0.45)', 'right', 9);
    if (!L.length) label(c, 'Noch keine Klone. Sammle Metall, Kristall und Treibstoff und drück B, um dich zu replizieren.', W / 2, 200, 'rgba(255,255,255,0.7)', 'center', 11);
    const n = rows[netzSel];
    c.fillStyle = 'rgba(20,16,40,0.9)'; c.fillRect(0, H - 50, W, 50);
    const info = n ? `${n.name} ${n.macke}. Stufe ${klonStufe(n)}, ${SONDE_STIMMUNG[n.stimmung]}, ${Math.floor((S.time - n.born) / 60)} min wach.` + (n.wunsch ? ` Wunsch: ${n.wunsch.text.replace(n.name + ' ', '')} (${uhr(n.wunsch.bis - S.time)}).` : '')
      : 'Sonde 1: das Original. Du steuerst diese Sonde selbst.' + (S.gedenken.length ? ' In Erinnerung: ' + S.gedenken.slice(-4).map(g => `${g.name} (★${g.stufe})`).join(', ') + '.' : '');
    label(c, info.length > 108 ? info.slice(0, 107) + '…' : info, 14, H - 32, 'rgba(255,255,255,0.75)', 'left', 9);
    const tr = S.transferBis - S.time;
    label(c, `↑↓ wählen · ←→ Aufgabe ändern · Leertaste: Bewusstsein übertragen${tr > 0 ? ` (in ${Math.ceil(tr)} s)` : ''} · E: auf der Karte · N: schließen`, 14, H - 15, 'rgba(255,255,255,0.5)', 'left', 9);
  }

  // ---------- Flug ----------
  function updateFlug(dt) {
    const sh = S.ship;
    if (pressed.galaxy) { mode = 'karte'; karteSel = S.sys; return; }
    if (pressed.netz) { mode = 'netz'; netzSel = 0; return; }
    if (pressed.use) { const z = dockZiel(); if (z) { if (Math.hypot(sh.vx, sh.vy) > 140) say('Zu schnell zum Andocken. Bremsen mit ↓.'); else if (z.typ === 'ruine') { ruineOeffnen(); return; } else if (z.typ === 'finale') { finaleStarten(); return; } else if (z.typ === 'wrack') { const wr = z.wr, g = wr.spiel; tuerSpielen({ gi: g.i, name: g.name, lvl: g.open }, () => { wr.dead = true; S.wracks = S.wracks || {}; S.wracks[S.sys] = true; drop(wr.x, wr.y, 'credits', 250 + g.open * 40); drop(wr.x, wr.y, 'technik', 5); drop(wr.x, wr.y, 'kristall', 10); log('Die Wracktür ist offen! Darin lagen Credits, Technik und Kristalle.', '#ffd86b'); banner = { t: 3.5, title: 'TÜR GEÖFFNET', text: 'Das Wrack gibt seine Schätze frei' }; Klang.chord(); }); return; }
          else { mode = 'dock'; dockT = z; dockRow = 0; Klang.tone(520, 0.15); if (z.typ === 'planet' && z.p.market && !ernterHat(S, S.sys)) liefern(); return; } } else say('Hier ist nichts zum Andocken. Flieg nah an einen Planeten oder Klon.'); }
    if (pressed.build) replizieren();
    // Impuls: kurzer Sprung nach vorn (oder in Joystick-Richtung), dabei unverwundbar
    dashCd -= dt; immun -= dt; dashT -= dt;
    if (pressed.reset && dashCd <= 0) {
      const s0 = opt.stick && opt.stick(), da = s0 && s0.on && Math.hypot(s0.x, s0.y) > 0.3 ? Math.atan2(s0.y, s0.x) : sh.a;
      sh.vx += Math.cos(da) * 480; sh.vy += Math.sin(da) * 480; immun = 0.5; dashT = 0.4; dashMax = Math.max(1.4, 3.2 - w.stufe.tempo * 0.11); dashCd = dashMax;
      parts.push({ x: sh.x, y: sh.y, vx: 0, vy: 0, life: 0.35, max: 0.35, col: '#9fd8ff', ring: 70 }); Klang.tone(880, 0.1);
    }
    // Steuerung
    // Joystick (Touch): Die Sonde dreht sich in die Schubrichtung, Schub wächst mit dem Ausschlag
    const st = opt.stick && opt.stick(), analog = st && st.on && Math.hypot(st.x, st.y) > 0.2;
    let schub = keys.up ? 1 : 0;
    if (analog) {
      const m = Math.min(1, Math.hypot(st.x, st.y)), da = ((Math.atan2(st.y, st.x) - sh.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      sh.a += clamp(da, -w.dreh * 1.6 * dt, w.dreh * 1.6 * dt);
      schub = Math.abs(da) < 1.1 ? clamp((m - 0.3) / 0.6, 0, 1) * (1 - Math.abs(da) / 1.6) : 0;
    } else sh.a += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * w.dreh * dt;
    flamme = schub > 0.05;
    if (schub > 0) { sh.vx += Math.cos(sh.a) * w.schub * schub * dt; sh.vy += Math.sin(sh.a) * w.schub * schub * dt; if (Math.random() < 0.8 * schub) parts.push({ x: sh.x - Math.cos(sh.a) * 16, y: sh.y - Math.sin(sh.a) * 16, vx: -Math.cos(sh.a + (Math.random() - 0.5) * 0.5) * 120 + sh.vx, vy: -Math.sin(sh.a + (Math.random() - 0.5) * 0.5) * 120 + sh.vy, life: 0.4, col: Math.random() < 0.3 ? '#fff0c0' : '#ff9a4a', gr: 6 }); }
    if (keys.down && !analog) { sh.vx *= 1 - 2 * dt; sh.vy *= 1 - 2 * dt; }
    sh.vx *= 1 - 0.12 * dt; sh.vy *= 1 - 0.12 * dt;
    // Schwerkraft des Sterns
    const d = Math.hypot(sh.x, sh.y), loch = sys.special === 'loch', g = (loch ? 5e6 : 2e6) / Math.max(d * d, Math.pow(loch ? 120 : sys.sr * 2.5, 2));
    // Ohne Steuereingaben hält die Lageregelung die Sonde gegen die Schwerkraft und bremst sanft
    const idle = !analog && !keys.up && !keys.down && !keys.left && !keys.right;
    if (!idle) { sh.vx -= sh.x / d * g * dt; sh.vy -= sh.y / d * g * dt; } else { sh.vx *= 1 - 0.5 * dt; sh.vy *= 1 - 0.5 * dt; }
    const v = Math.hypot(sh.vx, sh.vy), vm = w.vmax * (sys.special === 'loch' && d < 400 ? 1.6 : 1); if (v > vm) { const nv = dashT > 0 ? Math.min(v, vm * 2.6) : Math.max(vm, v - 1400 * dt); sh.vx *= nv / v; sh.vy *= nv / v; }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt;
    if (d < sys.sr + 12) {
      // Vom Stern abprallen statt kleben zu bleiben
      const nx = sh.x / d, ny = sh.y / d, vn = sh.vx * nx + sh.vy * ny;
      if (noDmg > 0.3) treffer(sys.special === 'loch' ? 30 : 12); sh.x = nx * (sys.sr + 14); sh.y = ny * (sys.sr + 14);
      const kick = sys.special === 'loch' ? 220 : 90; if (vn < kick) { sh.vx += (kick - vn * 1.6) * nx; sh.vy += (kick - vn * 1.6) * ny; }
      if (hintT <= 0) say(sys.special === 'loch' ? 'Der Ereignishorizont reißt an der Hülle!' : 'Zu heiß! Weg vom Stern!');
    }
    if (d > 1750) { sh.vx -= sh.x / d * 300 * dt; sh.vy -= sh.y / d * 300 * dt; if (hintT <= 0) say('Rand des Systems. Für einen Sprung: Sternenkarte (G).'); }
    for (const p of sys.planets) { const q = planetPos(p), pd = Math.hypot(sh.x - q.x, sh.y - q.y); if (pd < p.size + 10) { const nx = (sh.x - q.x) / pd, ny = (sh.y - q.y) / pd; sh.x = q.x + nx * (p.size + 10); sh.y = q.y + ny * (p.size + 10); const vn = sh.vx * nx + sh.vy * ny; if (vn < 0) { if (vn < -160) treffer(-vn / 20); sh.vx -= vn * nx * 1.5; sh.vy -= vn * ny * 1.5; } } }
    // Schild
    noDmg += dt; if (noDmg > 2) shield = Math.min(w.schild, shield + w.regen * dt);
    // Schießen
    if (pressed.weapon) { const L = waffenFrei(), k = (L.indexOf(waffe()) + 1) % L.length; S.waffe = L[k].id; say(`Waffe: ${L[k].name} – ${L[k].text}`); }
    feuern(dt); if (!keys.action) zielen(560);
    // Replikator
    if (build) { build.t += dt; if (Math.random() < 0.5) parts.push({ x: sh.x + (Math.random() - 0.5) * 60, y: sh.y + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.6, col: '#7dffb0' }); if (build.t >= build.T) fertigGebaut(); }
    welt(dt);
  }

  // ---------- Waffen ----------
  function schuss(a, sp, extra = {}, off = 0) {
    const sh = S.ship, px = -Math.sin(sh.a) * off, py = Math.cos(sh.a) * off;
    bul.push({ x: sh.x + Math.cos(a) * 18 + px, y: sh.y + Math.sin(a) * 18 + py, vx: sh.vx + Math.cos(a) * sp, vy: sh.vy + Math.sin(a) * sp, life: 1.1, mine: true, dmg: w.dmg, r: 2.5, col: waffe().farbe, ...extra });
  }
  // Zielhilfe: Die Waffen richten sich selbst auf den nächsten Feind in Reichweite (mit Vorhalt).
  // Asteroiden werden nur anvisiert, wenn die Sonde grob in ihre Richtung schaut.
  function zielen(tempo) {
    const sh = S.ship; let best = null, bw = 1e9;
    for (const z of ziele()) {
      if (z.typ === 'mine') continue;
      const dx = z.o.x - sh.x, dy = z.o.y - sh.y, d = Math.hypot(dx, dy) - z.r, da = Math.abs(((Math.atan2(dy, dx) - sh.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const feind = z.typ !== 'ast';
      if (d > (feind ? 520 : 300) || (!feind && da > 0.6)) continue;
      const wert = d + da * 90 + (feind ? 0 : 400); // Feinde gehen vor, dann das Nächste und was vor der Nase liegt
      if (wert < bw) { bw = wert; best = z; }
    }
    ziel = best ? best.o : null; zielA = sh.a;
    if (best) { const o = best.o, d = Math.hypot(o.x - sh.x, o.y - sh.y), tf = d / tempo; zielA = Math.atan2(o.y + ((o.vy || 0) - sh.vy) * tf - sh.y, o.x + ((o.vx || 0) - sh.vx) * tf - sh.x); }
  }
  function feuern(dt) {
    const sh = S.ship, wf = waffe(), st = w.stufe.reaktion; fireCd -= dt; blitz = [];
    zielen(wf.id === 'blasen' ? 260 : wf.id === 'sucher' ? 360 : 560); const za = zielA;
    if (!keys.action) return;
    if (wf.id === 'kette') return kettenblitz(dt, st);
    if (fireCd > 0) return;
    if (wf.id === 'puls') { fireCd = w.feuer; schuss(za, 560); }
    else if (wf.id === 'zwilling') { fireCd = w.feuer * 1.1; schuss(za, 560, { dmg: w.dmg * 0.8 }, -6); schuss(za, 560, { dmg: w.dmg * 0.8 }, 6); }
    else if (wf.id === 'faecher') { fireCd = w.feuer * 1.35; const n = st >= 10 ? 5 : 3; for (let k = 0; k < n; k++) schuss(za + (k - (n - 1) / 2) * 0.16, 540, { dmg: w.dmg * 0.75 }); }
    else if (wf.id === 'blasen') { fireCd = 0.55; schuss(za, 260, { r: 12, life: 1.8, dmg: w.dmg * 2.4, splash: 62, blase: true }); Klang.tone(420 + Math.random() * 80, 0.12); return; }
    else if (wf.id === 'sucher') { fireCd = 0.45; for (const o of [-0.5, 0.5]) schuss(za + o, 360, { life: 2.4, dmg: w.dmg * 1.5, homing: true, r: 3 }); }
    else if (wf.id === 'nova') { fireCd = 1; for (let k = 0; k < 14; k++) schuss(za + k / 14 * Math.PI * 2, 420, { dmg: w.dmg * 0.9, life: 0.9 }); Klang.tone(300, 0.2); return; }
    Klang.tone(990 + Math.random() * 60, 0.03);
  }
  // Ziele für Flächenschaden, Blitz und Zielsuche
  function ziele() {
    const L = []; for (const p of pir) L.push({ o: p, typ: 'pirat', r: p.elite ? 24 : 14 }); if (komet) L.push({ o: komet, typ: 'komet', r: 20 }); for (const a of ast) L.push({ o: a, typ: 'ast', r: a.r });
    for (const m of mines) L.push({ o: m, typ: 'mine', r: 10 }); if (station) L.push({ o: station, typ: 'station', r: 46 });
    if (turm) L.push({ o: turm, typ: 'turm', r: 34 }); if (mutter) L.push({ o: mutter, typ: 'mutter', r: 78 });
    return L;
  }
  function schaden(z, d) {
    const o = z.o; if (o.dead) return;
    if (z.typ === 'pirat') { o.hp -= d; if (o.hp <= 0) piratWeg(o); }
    else if (z.typ === 'ast') { o.hp -= d; if (o.hp <= 0) zerbrechen(o); }
    else if (z.typ === 'mine') { o.dead = true; boom(o.x, o.y, '#ff9a4a', 24, 160); }
    else if (z.typ === 'komet') { o.hp -= d; if (o.hp <= 0) kometWeg(); }
    else if (z.typ === 'turm') { turm.hp -= d; if (turm.hp <= 0) turmWeg(); }
    else if (z.typ === 'mutter') { S.ernter.mutter -= d; if (S.ernter.mutter <= 0) mutterWeg(); }
    else if (station) { station.hp -= d; if (station.hp <= 0) nestWeg(); }
  }
  function kettenblitz(dt, st) {
    const sh = S.ship, L = ziele(), spruenge = 1 + Math.floor(st / 4), done = new Set();
    let best = null, bd = 320;
    for (const z of L) { const dx = z.o.x - sh.x, dy = z.o.y - sh.y, d = Math.hypot(dx, dy) - z.r, da = Math.abs(((Math.atan2(dy, dx) - sh.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if ((da < 0.75 || z.typ !== 'ast') && d < bd) { bd = d; best = z; } }
    let from = { x: sh.x + Math.cos(sh.a) * 16, y: sh.y + Math.sin(sh.a) * 16 };
    if (!best) { blitz.push([from, { x: sh.x + Math.cos(sh.a) * 110, y: sh.y + Math.sin(sh.a) * 110 }]); return; }
    for (let k = 0; best && k <= spruenge; k++) {
      blitz.push([from, best.o]); done.add(best.o); schaden(best, w.dmg * 5 * dt);
      from = best.o; let nxt = null, nd = 170;
      for (const z of L) if (!done.has(z.o) && !z.o.dead) { const d = Math.hypot(z.o.x - from.x, z.o.y - from.y); if (d < nd) { nd = d; nxt = z; } }
      best = nxt;
    }
    if (Math.random() < 0.3) Klang.tone(180 + Math.random() * 220, 0.03);
  }

  function welt(dt) {
    const sh = S.ship;
    // Asteroiden
    for (const a of ast) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      const dd = Math.hypot(a.x - sh.x, a.y - sh.y);
      if (dd < a.r + 12) { const nx = (sh.x - a.x) / dd, ny = (sh.y - a.y) / dd, rel = (sh.vx - a.vx) * nx + (sh.vy - a.vy) * ny; if (rel < 0) { if (rel < -60) treffer(-rel / 12); sh.vx -= rel * nx * 1.6; sh.vy -= rel * ny * 1.6; } sh.x = a.x + nx * (a.r + 12); sh.y = a.y + ny * (a.r + 12); }
    }
    if (sys.belt) { astT -= dt; if (astT <= 0 && ast.length < sys.belt.n * 0.5) { astT = 6; const a = Math.random() * 7; const na = neuerAsteroid(Math.random, sys.belt.r + (Math.random() - 0.5) * 150, a, 16 + Math.random() * 20); if (Math.hypot(na.x - sh.x, na.y - sh.y) > 500) ast.push(na); } }
    // Geschosse
    for (const b of bul) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.mine) {
        const L = ziele();
        if (b.homing) { // Sternschnuppen suchen sich das nächste Ziel, Piraten zuerst
          let best = null, bd = 1e9; for (const z of L) { const d = Math.hypot(z.o.x - b.x, z.o.y - b.y) + (z.typ === 'pirat' || z.typ === 'station' ? 0 : 250); if (d < bd && d < 700) { bd = d; best = z; } }
          if (best) { const sp = Math.hypot(b.vx, b.vy), cur = Math.atan2(b.vy, b.vx), want = Math.atan2(best.o.y - b.y, best.o.x - b.x), da = ((want - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI, na = cur + clamp(da, -5 * dt, 5 * dt); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; }
          if (Math.random() < 0.6) parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, col: b.col });
        }
        for (const z of L) if (!b.dead && !z.o.dead && Math.hypot(z.o.x - b.x, z.o.y - b.y) < z.r + b.r) {
          b.dead = true;
          if (b.splash) { boom(b.x, b.y, '#ff9bf0', 26, 140); for (const q of L) if (Math.hypot(q.o.x - b.x, q.o.y - b.y) < b.splash + q.r) schaden(q, b.dmg); parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.35, col: '#ffd0fa', ring: b.splash }); Klang.tone(620, 0.1); }
          else { boom(b.x, b.y, z.typ === 'ast' ? '#a8a4b8' : '#ff6b6b', 5, 80); schaden(z, b.dmg); }
        }
      } else if (Math.hypot(b.x - sh.x, b.y - sh.y) < 14) { b.dead = true; treffer(b.dmg); boom(b.x, b.y, '#7ab8ff', 6, 90); }
    }
    ast = ast.filter(a => !a.dead);
    // Piraten
    const node = nodeIn(S.sys);
    const ang = ernterAngriff(S, S.sys);
    if (ang && node && mode === 'flug' && !ang.welle) { ang.welle = true; ang.kampf = true; for (let k = 0; k < 2 + ernterStufe(S); k++) neueDrohne(node, Math.random, true); }
    for (const p of pir) {
      const ziel = p.zielKlon && node && ang ? node : sh;
      const dx = ziel.x - p.x, dy = ziel.y - p.y, dd = Math.hypot(dx, dy);
      if (ziel === node && dd < 140) { ang.hp -= 1.5 * dt; if (Math.random() < 0.3) parts.push({ x: node.x, y: node.y, vx: 0, vy: 0, life: 0.15, col: '#c58bff', beam: [p.x, p.y] }); }
      const want = dd > 220 ? Math.atan2(dy, dx) : Math.atan2(dy, dx) + p.strafe * 1.3;
      let da = ((want - p.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.a += clamp(da, -3 * dt, 3 * dt);
      if (dd < (hat('tarn') && ziel === sh ? 480 : 1400) && mode === 'flug') { p.vx += Math.cos(p.a) * 220 * dt; p.vy += Math.sin(p.a) * 220 * dt; }
      p.vx *= 1 - 0.6 * dt; p.vy *= 1 - 0.6 * dt; const v = Math.hypot(p.vx, p.vy); if (v > p.sp) { p.vx *= p.sp / v; p.vy *= p.sp / v; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const pd = Math.hypot(p.x, p.y); if (pd < sys.sr + 30) { p.x *= (sys.sr + 30) / pd; p.y *= (sys.sr + 30) / pd; }
      p.cd -= dt;
      const aim = ((Math.atan2(dy, dx) - p.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (p.cd <= 0 && dd < 460 && Math.abs(aim) < 0.35 && mode === 'flug' && ziel === sh) { p.cd = p.rate; for (const o of p.elite ? [-0.2, 0, 0.2] : [0]) bul.push({ x: p.x, y: p.y, vx: p.vx + Math.cos(p.a + o) * 380, vy: p.vy + Math.sin(p.a + o) * 380, life: 1.4, dmg: p.dmg, ernter: p.ernter }); }
      if (node && node.rolle === 'wache' && Math.hypot(p.x - node.x, p.y - node.y) < 420) { node.cd = (node.cd || 0) - dt; if (node.cd <= 0) { node.cd = 0.5; p.hp -= 2 * w.effizienz; parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.2, col: '#7dffb0', beam: [node.x, node.y] }); if (p.hp <= 0) piratWeg(p); } }
    }
    pir = pir.filter(p => !p.dead);
    spawnT -= dt; if (spawnT <= 0) { spawnT = 22; if (pir.filter(p => !p.ernter).length < piratenQuota()) neuerPirat(); }
    // Angriffswelle abgewehrt?
    if (ang && ang.welle && !pir.some(p => p.angriff)) {
      S.ernter.angriffe = S.ernter.angriffe.filter(x => x !== ang); const lohn = 120 + 50 * ernterStufe(S); S.credits += lohn; S.stat.gerettet++; if (node) { node.xp += 15; node.stimmung = Math.min(2, node.stimmung + 1); }
      log(`Angriff auf ${node ? node.name : 'den Klon'} in ${sys.name} abgewehrt! Dank von allen Klonen: ${lohn} Credits.`, '#7dffb0');
      banner = { t: 4, title: 'KLON GERETTET', text: `${node ? node.name : 'Der Klon'} lebt. +${lohn} Credits` }; Klang.chord(); save();
    }
    // Ernte-Turm und Mutterschiff
    if (turm || mutter) {
      const h = turm || mutter; h.spin += dt * (mutter ? 0.25 : 0.6); h.cd -= dt; dronT -= dt;
      const dd = Math.hypot(sh.x - h.x, sh.y - h.y), R0 = mutter ? 92 : 44;
      if (h.cd <= 0 && dd < (mutter ? 760 : 620) && mode === 'flug') {
        const a0 = Math.atan2(sh.y - h.y, sh.x - h.x);
        if (mutter) { h.cd = 2.3; for (let k = 0; k < 14; k++) { const b = a0 + k / 14 * Math.PI * 2 + h.spin; bul.push({ x: h.x, y: h.y, vx: Math.cos(b) * 240, vy: Math.sin(b) * 240, life: 3, dmg: 8, ernter: true }); } }
        else { h.cd = 1.7; for (const o of [-0.18, 0.18]) bul.push({ x: h.x, y: h.y, vx: Math.cos(a0 + o) * 300, vy: Math.sin(a0 + o) * 300, life: 2.2, dmg: 7 + ernterStufe(S), ernter: true }); }
      }
      const drohnen = pir.filter(p => p.ernter && !p.angriff).length;
      if (dronT <= 0) { dronT = mutter ? 6 : 11; if (drohnen < (mutter ? 6 : 2 + ernterStufe(S))) neueDrohne(h); }
      if (dd < R0) { const nx = (sh.x - h.x) / dd, ny = (sh.y - h.y) / dd; sh.x = h.x + nx * R0; sh.y = h.y + ny * R0; sh.vx = nx * 120; sh.vy = ny * 120; treffer(8); }
    }
    // Station des Piratennests
    if (station) {
      station.spin += dt * 0.4; station.cd -= dt;
      const dd = Math.hypot(sh.x - station.x, sh.y - station.y);
      if (station.cd <= 0 && dd < 620) { station.cd = 1.6; const a0 = Math.atan2(sh.y - station.y, sh.x - station.x); for (const o of [-0.25, 0, 0.25]) bul.push({ x: station.x, y: station.y, vx: Math.cos(a0 + o) * 330, vy: Math.sin(a0 + o) * 330, life: 2, dmg: 9 }); }
      if (dd < 58) { const nx = (sh.x - station.x) / dd, ny = (sh.y - station.y) / dd; sh.x = station.x + nx * 58; sh.y = station.y + ny * 58; sh.vx = nx * 100; sh.vy = ny * 100; treffer(8); }
    }
    // Komet: zieht ab und zu durchs System und steckt voller Kristalle
    kometT -= dt;
    if (!komet && kometT <= 0 && mode === 'flug' && !mutter && !station) {
      const a = Math.random() * Math.PI * 2, seit = (Math.random() < 0.5 ? 1 : -1) * (180 + Math.random() * 200), hp = 16 + w.dmg * 6;
      komet = { x: sh.x - Math.cos(a) * 1250 - Math.sin(a) * seit, y: sh.y - Math.sin(a) * 1250 + Math.cos(a) * seit, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, hp, max: hp };
      say('Ein Komet zieht durchs System! Schieß ihn auf, bevor er entkommt.', 4); Klang.tone(1320, 0.5);
    }
    if (komet) {
      komet.x += komet.vx * dt; komet.y += komet.vy * dt;
      if (Math.hypot(komet.x - sh.x, komet.y - sh.y) > 1900) { komet = null; kometT = 90 + Math.random() * 90; }
    }
    for (const f of floats) { f.y -= 24 * dt; f.life -= dt; } floats = floats.filter(f => f.life > 0);
    // Minen
    for (const m of mines) {
      m.ph += dt; const dd = Math.hypot(sh.x - m.x, sh.y - m.y);
      if (dd < 150) { m.vx += (sh.x - m.x) / dd * 160 * dt; m.vy += (sh.y - m.y) / dd * 160 * dt; }
      m.vx *= 1 - 0.8 * dt; m.vy *= 1 - 0.8 * dt; m.x += m.vx * dt; m.y += m.vy * dt;
      if (dd < 18) { m.dead = true; treffer(26); boom(m.x, m.y, '#ff9a4a', 30, 200); Klang.tone(80, 0.4); }
    }
    mines = mines.filter(m => !m.dead);
    // Wracks: im Vorbeiflug bergen
    for (const wr of wracks) if (!wr.dead && !wr.tuer && Math.hypot(sh.x - wr.x, sh.y - wr.y) < 46) {
      wr.dead = true; S.wracks = S.wracks || {}; S.wracks[S.sys] = true;
      const loot = [['technik', 2 + Math.floor(Math.random() * 3)], ['kristall', 3 + Math.floor(Math.random() * 4)], ['credits', 40 + Math.floor(Math.random() * 80)]][Math.floor(Math.random() * 3)];
      drop(wr.x, wr.y, loot[0], loot[1]); log(`Wrack geborgen: ${loot[1]} ${loot[0] === 'credits' ? 'Credits' : SONDE_WAREN.find(x => x.id === loot[0]).name}.`, '#ffd86b');
    }
    wracks = wracks.filter(x => !x.dead);
    // Fundstücke mit dem Traktorstrahl einsammeln
    for (const p of pick) {
      p.life -= dt; const dx = sh.x - p.x, dy = sh.y - p.y, dd = Math.hypot(dx, dy);
      if (dd < w.traktor) { p.vx += dx / dd * 400 * dt; p.vy += dy / dd * 400 * dt; }
      p.vx *= 1 - 1.5 * dt; p.vy *= 1 - 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (dd < 20) {
        if (p.ware === 'credits') { S.credits += p.n; p.dead = true; Klang.tone(1200, 0.05); schwebe(sh.x, sh.y, n => `+${n} Credits`, '#ffd86b', 10, 'credits', p.n); }
        else { const k = Math.min(p.n, w.fracht - cargoUsed()); if (k > 0) { S.cargo[p.ware] = (S.cargo[p.ware] || 0) + k; p.n -= k; Klang.tone(760, 0.04); const wn = SONDE_WAREN.find(x => x.id === p.ware).name; schwebe(sh.x, sh.y - 12, n => `+${n} ${wn}`, '#e8f6ff', 9, p.ware, k); } if (p.n <= 0) p.dead = true; else if (fullT <= 0) { say('Frachtraum voll! Verkaufen oder ins Netzlager bringen.'); fullT = 4; } }
      }
    }
    fullT -= dt; pick = pick.filter(p => !p.dead && p.life > 0);
    // Sonneneruption
    if (flare) {
      if (flare.r < 0) { flare.t -= dt; if (flare.t < 4 && flare.t + dt >= 4) say('Sonneneruption! Geh in Deckung hinter einen Planeten oder flieg weit weg.', 4); if (flare.t <= 0) { flare.r = sys.sr; flare.hit = false; } }
      else {
        flare.r += 420 * dt; const d = Math.hypot(sh.x, sh.y);
        if (!flare.hit && flare.r >= d && mode === 'flug') { flare.hit = true; const deckung = sys.planets.some(p => { const q = planetPos(p), pd = Math.hypot(q.x, q.y); return pd < d && Math.abs(((Math.atan2(q.y, q.x) - Math.atan2(sh.y, sh.x) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < p.size / pd * 1.4; }); if (!deckung) treffer(28); }
        if (flare.r > 1900) flare = { t: 40 + Math.random() * 25, r: -1 };
      }
    }
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    parts = parts.filter(p => p.life > 0); bul = bul.filter(b => !b.dead && b.life > 0);
  }
  function zerbrechen(a) {
    a.dead = true; boom(a.x, a.y, '#b0aac8', 12, 90); Klang.tone(180, 0.1);
    if (a.r > 15) for (let k = 0; k < 2; k++) { const n = neuerAsteroid(Math.random, 0, 0, a.r * 0.62); n.x = a.x + (Math.random() - 0.5) * a.r; n.y = a.y + (Math.random() - 0.5) * a.r; n.vx = a.vx + (Math.random() - 0.5) * 60; n.vy = a.vy + (Math.random() - 0.5) * 60; n.kris = a.kris; ast.push(n); }
    else { drop(a.x, a.y, 'metall', 2 + Math.floor(Math.random() * 2)); if (a.kris || Math.random() < 0.15) drop(a.x, a.y, 'kristall', a.kris ? 2 : 1); }
  }
  function piratWeg(p) {
    p.dead = true; boom(p.x, p.y, p.ernter ? '#b6ff5a' : '#ff6b6b', 30, 180); Klang.tone(140, 0.3);
    for (const m of S.auftraege) if (m.typ === 'kopf' && m.sys === S.sys && (m.feind === 'drohne') === !!p.ernter) { m.n++; if (m.n >= m.anzahl) auftragFertig(m); }
    // Kombo: Abschüsse kurz hintereinander vervielfachen das Kopfgeld (bis ×3)
    kombo++; komboT = 6; S.stat.kombo = Math.max(S.stat.kombo, kombo); const mal = Math.min(3, 1 + (kombo - 1) * 0.25);
    if (kombo >= 2) schwebe(p.x, p.y - 10, `KOMBO ×${kombo}`, '#ffd86b', 11);
    if (p.ernter) { S.stat.drohnen++; drop(p.x, p.y, 'credits', Math.round((20 + p.lv * 12) * mal)); if (Math.random() < 0.6) drop(p.x, p.y, 'kristall', 2); return; }
    S.stat.piraten++;
    if (p.elite) { S.stat.kapitaene++; boom(p.x, p.y, '#ffd86b', 50, 240); drop(p.x, p.y, 'credits', Math.round((180 + p.lv * 90) * mal)); drop(p.x, p.y, 'technik', 3 + p.lv); drop(p.x, p.y, 'luxus', 2); log('Der Piratenkapitän ist besiegt! Seine Beute gehört dir.', '#ffd86b'); return; }
    drop(p.x, p.y, 'credits', Math.round((15 + Math.floor(Math.random() * 25) * (1 + p.lv)) * mal)); if (Math.random() < 0.5) drop(p.x, p.y, 'metall', 3); if (Math.random() < 0.25 + p.lv * 0.1) drop(p.x, p.y, ['technik', 'luxus', 'medizin'][Math.floor(Math.random() * 3)], 1 + Math.floor(Math.random() * 2));
  }
  function kometWeg() {
    const k = komet; k.dead = true; komet = null; kometT = 100 + Math.random() * 100; S.stat.kometen++;
    boom(k.x, k.y, '#8fe8ff', 60, 260); for (let j = 0; j < 4; j++) drop(k.x + (Math.random() - 0.5) * 30, k.y + (Math.random() - 0.5) * 30, 'kristall', 3 + Math.floor(Math.random() * 3));
    drop(k.x, k.y, 'credits', 80 + Math.floor(Math.random() * 140)); log('Der Komet ist aufgebrochen: Kristalle und Sternenstaub!', '#8fe8ff');
  }
  function turmWeg() {
    boom(turm.x, turm.y, '#b6ff5a', 90, 260); drop(turm.x, turm.y, 'credits', 200 + 60 * ernterStufe(S)); drop(turm.x, turm.y, 'kristall', 8);
    for (const p of pir) if (p.ernter) { p.dead = true; boom(p.x, p.y, '#b6ff5a', 14, 120); }
    turm = null; ernterFrei(G, S, S.sys, log); banner = { t: 4, title: 'SYSTEM BEFREIT', text: `${sys.name} gehört wieder niemandem. Jetzt kannst du dich hier replizieren.` }; Klang.chord(); save();
  }
  function mutterWeg() {
    boom(mutter.x, mutter.y, '#b6ff5a', 200, 380); drop(mutter.x, mutter.y, 'credits', 2000); drop(mutter.x, mutter.y, 'technik', 12);
    for (const p of pir) if (p.ernter) { p.dead = true; boom(p.x, p.y, '#b6ff5a', 14, 120); }
    mutter = null; S.stat.mutter++; const E = S.ernter, n = E.sys.length; E.besiegt = true; E.sys = []; E.angriffe = [];
    log(`Das Mutterschiff ist vernichtet! Alle ${n} Ernter-Systeme sind frei.`, '#ffd86b');
    banner = { t: 6, title: 'DIE ERNTER SIND BESIEGT', text: `${n} Systeme befreit. Die Galaxie atmet auf.` }; Klang.chord(); save();
  }
  function nestWeg() {
    boom(station.x, station.y, '#ffd86b', 120, 320); drop(station.x, station.y, 'credits', 600); drop(station.x, station.y, 'technik', 8); station = null; S.nestDown = true;
    log('Das Piratennest ist zerstört! Die Piraten sind führerlos.', '#ffd86b'); Klang.chord(); save();
  }

  // ---------- Hauptschleife ----------
  function update(dt) {
    t += dt; S.time += dt; hintT -= dt; shake = Math.max(0, shake - dt * 2);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    sondeNetz(G, S, w, dt, (m, c) => { log(m, c); if (/repliziert/.test(m)) pruefeSieg(); });
    ernterTick(G, S, w, dt, (m, c, art) => {
      log(m, c);
      if (art === 'notruf') { const a = S.ernter.angriffe[S.ernter.angriffe.length - 1], n = S.nodes.find(x => x.sys === a.sys); banner = { t: 5, title: 'NOTRUF', text: `${n ? n.name : 'Ein Klon'} in ${SYS[a.sys].name} wird angegriffen · ${uhr(a.t)} Minuten` }; Klang.tone(330, 0.6); }
      else if (art === 'verloren') { banner = { t: 4, title: 'KLON VERLOREN', text: m }; Klang.tone(110, 0.8); }
      else if (art === 'ankunft') { banner = { t: 6, title: 'DIE ERNTER', text: `Fremde Signale aus ${SYS[S.ernter.ursprung].name}. Sie breiten sich aus.` }; Klang.tone(150, 1.2); }
    });
    // Wurde das System, in dem die Sonde gerade ist, eben übernommen? Dann wächst dort ein Turm.
    if (ernterHat(S, S.sys) && !turm && !mutter && S.sys !== S.ernter.ursprung) { const a = Math.atan2(S.ship.y, S.ship.x) + Math.PI, hp = 140 + 30 * ernterStufe(S); turm = { x: Math.cos(a) * 600, y: Math.sin(a) * 600, hp, max: hp, cd: 3, spin: 0 }; say('Die Ernter übernehmen dieses System! Ein Ernte-Turm wächst.', 4); }
    wuensche(dt); marktEreignis();
    blitzBild = Math.max(0, blitzBild - dt * 2.2); komboT -= dt; if (komboT <= 0) kombo = 0;
    erfolgT -= dt; if (erfolgT <= 0) { erfolgT = 1; erfolgePruefen(); }
    for (const m of S.auftraege.slice()) if (S.time > m.bis) { S.auftraege = S.auftraege.filter(x => x !== m); log(`Auftrag verfallen: ${m.text}.`, '#ff8f7a'); }
    if (pressed.kreis && mode !== 'sprung') { save(); opt.onKreis(); return; }
    if (mode !== 'flug') blitz = [];
    if (mode === 'flug') updateFlug(dt);
    else if (mode === 'dock') updateDock(dt);
    else if (mode === 'karte') updateKarte(dt);
    else if (mode === 'netz') updateNetz(dt);
    else if (mode === 'sprung') { sprung.t += dt; if (sprung.t > 1.3) { const tn = sprung.transfer && nodeIn(sprung.to); betreten(sprung.to, sprung.transfer ? undefined : sprung.from); if (tn) { Object.assign(S.ship, { x: tn.x + 50, y: tn.y + 50, vx: 0, vy: 0 }); cam.x = S.ship.x; cam.y = S.ship.y; log(`Du erwachst in einem frisch gedruckten Körper neben ${tn.name}.`, '#9fd8ff'); } mode = 'flug'; log(`Ankunft in ${sys.name}.` + (nodeIn(sprung.to) ? ` ${nodeIn(sprung.to).name} winkt.` : ''), '#9fd8ff'); save(); } }
    else if (mode === 'tot') { totT += dt; for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } if (totT > 1.5 && (pressed.action || pressed.use)) wiederbeleben(); }
    else if (mode === 'sieg') { if (pressed.action || pressed.menu) mode = 'flug'; }
    else if (mode === 'geschichte') updateGeschichte(dt);
    if (mode === 'flug' && pressed.menu) say('K: Kreis · G: Sternenkarte · N: Netz · E: andocken · B: replizieren');
    cam.x += (S.ship.x + S.ship.vx * 0.35 - cam.x) * Math.min(1, dt * 4); cam.y += (S.ship.y + S.ship.vy * 0.35 - cam.y) * Math.min(1, dt * 4);
    saveT += dt; if (saveT > 4) { saveT = 0; save(); }
  }

  // ---------- Zeichnen ----------
  // Leuchtpunkt aus dem Vorrat (additiv gemischt wirkt er wie Licht)
  const HEX = /^#[0-9a-f]{6}$/i;
  function glow(c, x, y, r, col, a = 1) { if (a <= 0.01 || !HEX.test(col)) return; c.globalAlpha = Math.min(1, a); c.drawImage(Grafik.glow(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
  const hslHex = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  function drawShip(c, x, y, a, sc = 1, alpha = 1) {
    c.save(); c.translate(x, y); c.scale(sc, sc); c.globalAlpha = alpha;
    const lw = w.stufe;
    c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 30, '#9fb8ff', 0.35 * alpha); c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(8,6,22,0.75)'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill();
    c.rotate(t * 0.5);
    CAT_IDS.forEach((id, k) => {
      const a0 = k * Math.PI / 3 + 0.06, lit = 0.3 + Math.min(1, lw[id] / 16) * 0.7;
      c.strokeStyle = catColor[id]; c.globalAlpha = alpha * lit; c.lineWidth = 4; c.lineCap = 'round'; c.shadowColor = catColor[id]; c.shadowBlur = 10 * lit;
      c.beginPath(); c.arc(0, 0, 14, a0 + 0.06, a0 + Math.PI / 3 - 0.18); c.stroke();
    });
    c.shadowBlur = 0; c.globalAlpha = alpha * 0.85; c.strokeStyle = '#ffffff'; c.lineWidth = 1;
    for (let k = 0; k < 6; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.ellipse(5, 0, 5, 2, 0, 0, 7); c.stroke(); c.restore(); }
    c.rotate(-t * 0.5 + a);
    c.globalAlpha = alpha; c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 9, '#ffd86b', alpha); c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#fff6e0'; c.beginPath(); c.moveTo(21, 0); c.lineTo(15, -3.5); c.lineTo(16.5, 0); c.lineTo(15, 3.5); c.closePath(); c.fill();
    c.restore();
  }
  function drawNode(c, x, y, n) {
    c.save(); c.translate(x, y);
    const col = { bergbau: '#ffd23f', handel: '#2fd4a5', wache: '#ff6b9a', pionier: '#9b6bff' }[n.rolle];
    c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 34 + Math.sin(t * 2 + n.nr) * 3, col, 0.45); c.globalCompositeOperation = 'source-over';
    c.rotate(t * 0.3); c.strokeStyle = col; c.lineWidth = 2;
    for (let k = 0; k < 6; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.ellipse(9, 0, 9, 4, 0, 0, 7); c.stroke(); }
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
    c.restore();
    label(c, `Klon ${n.nr} · ${n.name}`, x, y + 32, col, 'center', 10);
    label(c, SONDE_ROLLEN[n.rolle].name + ' · ' + '★'.repeat(klonStufe(n)), x, y + 44, 'rgba(255,255,255,0.6)', 'center', 9);
    if (n.wunsch) label(c, 'Wunsch: ' + n.wunsch.text.replace(n.name + ' ', ''), x, y - 26, '#ff9bd0', 'center', 9);
  }
  // Ein feindliches Schiff (Pirat, Kapitän oder Ernter-Drohne)
  function drawFeind(c, p, x, y) {
    const sc = p.elite ? 1.7 : 1, haupt = p.ernter ? '#b6ff5a' : p.elite ? '#ffd86b' : '#ff4d4d';
    c.globalCompositeOperation = 'lighter';
    glow(c, x - Math.cos(p.a) * 12 * sc, y - Math.sin(p.a) * 12 * sc, (9 + Math.random() * 4) * sc, p.ernter ? '#8a3fff' : '#ff8a3a', 0.9);
    glow(c, x, y, 22 * sc, haupt, 0.22);
    c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(x, y); c.rotate(p.a); c.scale(sc, sc); c.lineJoin = 'round';
    if (p.ernter) { // Drohne der Ernter: gebogene Klaue mit Auge
      c.fillStyle = '#14061f'; c.strokeStyle = '#b6ff5a'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(15, 0); c.quadraticCurveTo(0, -16, -12, -9); c.lineTo(-4, 0); c.lineTo(-12, 9); c.quadraticCurveTo(0, 16, 15, 0); c.fill(); c.stroke();
      c.fillStyle = '#c58bff'; c.beginPath(); c.arc(2, 0, 3 + Math.sin(t * 8 + p.x) * 0.6, 0, 7); c.fill();
    } else { // Piratenjäger: Rumpf, Flügel, Kanzel
      const g = c.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, '#4a1418'); g.addColorStop(0.5, '#8a2a2a'); g.addColorStop(1, '#2a0a0e');
      c.fillStyle = g; c.strokeStyle = haupt; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(16, 0); c.lineTo(2, -5); c.lineTo(-6, -13); c.lineTo(-11, -11); c.lineTo(-7, -3); c.lineTo(-11, 0); c.lineTo(-7, 3); c.lineTo(-11, 11); c.lineTo(-6, 13); c.lineTo(2, 5); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = p.elite ? '#fff3c0' : '#ffb0a0'; c.beginPath(); c.ellipse(5, 0, 4, 2, 0, 0, 7); c.fill();
      if (p.elite) { c.strokeStyle = '#ffd86b'; c.lineWidth = 1; c.beginPath(); c.moveTo(-6, -13); c.lineTo(-2, -16); c.moveTo(-6, 13); c.lineTo(-2, 16); c.stroke(); }
    }
    c.restore();
    if (p.hp < p.max || p.elite) { const bw = 26 * sc; c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - bw / 2, y - 20 * sc, bw, 3); c.fillStyle = haupt; c.fillRect(x - bw / 2, y - 20 * sc, bw * clamp(p.hp / p.max, 0, 1), 3); }
    if (p.elite) label(c, 'KAPITÄN', x, y - 24 * sc, '#ffd86b', 'center', 8);
  }
  function drawPlanet(c, p, k, x, y, lx, ly, besetzt) {
    const r = p.size, atm = { Ozeanwelt: '#5ab0ff', Eiswelt: '#a8e8ff', Lavawelt: '#ff7a3a', Gesteinswelt: '#c8a880' }[p.kind] || hslHex(p.hue, 0.6, 0.65);
    // Atmosphäre: Leuchten hinter dem Planeten, zur Sonne hin stärker
    c.globalCompositeOperation = 'lighter';
    glow(c, x + lx * r * 0.18, y + ly * r * 0.18, r * 1.55, atm, p.kind === 'Gesteinswelt' ? 0.3 : 0.6);
    c.globalCompositeOperation = 'source-over';
    const ring = (von, bis) => { if (!p.ring) return; c.save(); c.translate(x, y); c.rotate(-0.4); for (const [rr, al, lw] of [[1.55, 0.5, 3], [1.8, 0.75, 5], [2.05, 0.35, 3]]) { c.strokeStyle = `hsla(${p.hue + 20},45%,78%,${al})`; c.lineWidth = lw * r / 40; c.beginPath(); c.ellipse(0, 0, r * rr, r * rr * 0.3, 0, von, bis); c.stroke(); } c.restore(); };
    ring(Math.PI, Math.PI * 2);
    const tex = Grafik.planet(p, sys.seed + k * 977), ts = tex.width / tex.K;
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
    c.translate(x, y); c.rotate((p.hue % 60 - 30) / 100); c.drawImage(tex, -ts / 2, -ts / 2, ts, ts); c.rotate(-(p.hue % 60 - 30) / 100);
    if (besetzt && p.market) { c.fillStyle = 'rgba(70,20,110,0.55)'; c.fillRect(-r, -r, r * 2, r * 2); }
    // Nachtseite
    const sx = lx * r * 0.75, sy = ly * r * 0.75, sg = c.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 1.95);
    sg.addColorStop(0, 'rgba(0,0,10,0)'); sg.addColorStop(0.45, 'rgba(0,0,10,0.45)'); sg.addColorStop(0.75, 'rgba(0,0,10,0.9)'); sg.addColorStop(1, 'rgba(0,0,10,0.96)');
    c.fillStyle = sg; c.fillRect(-r, -r, r * 2, r * 2);
    // Lichter der Städte auf der Nachtseite bewohnter Welten
    if (p.market && !besetzt) {
      if (!p._lichter) { const Rr = rng(p.hue * 31 + 7); p._lichter = Array.from({ length: 26 }, () => { const a = Rr() * 7, d = Math.sqrt(Rr()) * 0.9; return [Math.cos(a) * d, Math.sin(a) * d]; }); }
      c.fillStyle = '#ffe2a0';
      for (const [dx, dy] of p._lichter) if (dx * lx + dy * ly < -0.15) c.fillRect(dx * r - 0.6, dy * r - 0.6, 1.2, 1.2);
    }
    c.restore();
    ring(0, Math.PI);
    // Glanzlicht am sonnenzugewandten Rand
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = atm; c.globalAlpha = 0.5; c.lineWidth = 1.2;
    const la = Math.atan2(ly, lx); c.beginPath(); c.arc(x, y, r, la - 1.1, la + 1.1); c.stroke(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (p.market && !besetzt) { c.globalCompositeOperation = 'lighter'; for (let j = 0; j < 3; j++) { const b = t * 0.8 + j * 2.1; glow(c, x + Math.cos(b) * (r + 9), y + Math.sin(b) * (r + 9) * 0.55, 4, '#ffe9a8', 0.95); } c.globalCompositeOperation = 'source-over'; }
  }
  function drawWelt(c) {
    const ox = W / 2 - cam.x + (Math.random() - 0.5) * shake * 6, oy = (H - U) / 2 - cam.y + (Math.random() - 0.5) * shake * 6;
    const nebel = sys.special === 'nebel', besetzt = ernterHat(S, S.sys), sh = S.ship;
    const sicht = (x, y, r) => x > -r && y > -r && x < W + r && y < H + r;
    // ---- Hintergrund: Nebel, Sterne, Staub ----
    c.fillStyle = '#03030a'; c.fillRect(0, 0, W, H);
    const h0 = sys.seed % 360, hues = besetzt ? [285, 110, 268] : [h0, (h0 + 70 + sys.seed % 80) % 360, (sys.seed * 7) % 360];
    // Gemalter Hintergrund (pro System per Seed gewählt); in Systemen der Ernter und solange er lädt der gezeichnete Nebel
    const bild = besetzt ? null : Bilder.raum(sys.seed), TS = 1024;
    const nx = -((((cam.x * 0.07) % TS) + TS) % TS), ny = -((((cam.y * 0.07) % TS) + TS) % TS);
    const kacheln = img => { for (let x = nx; x < W; x += TS) for (let y = ny; y < H; y += TS) c.drawImage(img, x, y, TS, TS); };
    if (bild) {
      kacheln(bild);
      if (nebel) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; kacheln(Grafik.nebel(sys.seed, hues, 2.4)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    } else kacheln(Grafik.nebel(sys.seed + (besetzt ? 1 : 0), hues, nebel ? 2.4 : besetzt ? 1.7 : 1));
    c.globalCompositeOperation = 'lighter';
    for (const layer of starsBg) for (const s of layer) {
      const x = ((s.x - cam.x * s.par) % 1800 + 1800) % 1800 - 400, y = ((s.y - cam.y * s.par) % 1800 + 1800) % 1800 - 400;
      if (x < -8 || y < -8 || x > W + 8 || y > H + 8) continue;
      const col = s.c < 0.15 ? '#ffd8a8' : s.c < 0.3 ? '#a8c8ff' : '#ffffff', tw = 0.55 + 0.45 * Math.sin(t * (1 + s.c * 2) + s.x);
      if (s.s > 1.9) { const r = s.s * 3.2 * (0.8 + tw * 0.4); c.globalAlpha = tw; c.drawImage(Grafik.funkel(col), x - r, y - r, r * 2, r * 2); }
      else { c.globalAlpha = tw; c.fillStyle = col; c.fillRect(x, y, s.s, s.s); }
    }
    c.globalAlpha = 1;
    // Staubkörner ganz vorn: Sie ziehen Streifen, je schneller die Sonde fliegt
    const sp = Math.hypot(sh.vx, sh.vy);
    if (sp > 40) {
      c.strokeStyle = `rgba(200,210,255,${clamp(sp / 900, 0.05, 0.4)})`; c.lineWidth = 1; c.beginPath();
      for (const s of starsBg[2]) { const x = ((s.x * 1.7 - cam.x * 1.5) % 1500 + 1500) % 1500 - 300, y = ((s.y * 1.7 - cam.y * 1.5) % 1500 + 1500) % 1500 - 300; if (x < 0 || y < 0 || x > W || y > H) continue; c.moveTo(x, y); c.lineTo(x - sh.vx * 0.035, y - sh.vy * 0.035); }
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    // ---- Gürtel und Umlaufbahnen ----
    if (sys.belt) { c.strokeStyle = 'rgba(190,180,220,0.035)'; for (const [d, wd] of [[0, 150], [-20, 60], [35, 40]]) { c.lineWidth = wd; c.beginPath(); c.arc(ox, oy, sys.belt.r + d, 0, 7); c.stroke(); } }
    c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1; c.setLineDash([3, 9]); for (const p of sys.planets) { c.beginPath(); c.arc(ox, oy, p.r, 0, 7); c.stroke(); } c.setLineDash([]);
    // ---- Stern oder schwarzes Loch ----
    if (sys.special === 'loch') {
      if (sicht(ox, oy, 260)) {
        c.save(); c.translate(ox, oy);
        c.globalCompositeOperation = 'lighter'; glow(c, 0, 0, 250, '#ff7a2a', 0.5); glow(c, 0, 0, 130, '#ffd0a0', 0.4);
        c.rotate(t * 0.2);
        for (let k = 0; k < 5; k++) { c.strokeStyle = `rgba(255,${150 + k * 22},${70 + k * 20},${0.55 - k * 0.09})`; c.lineWidth = 7 - k * 1.2; c.beginPath(); c.ellipse(0, 0, 84 + k * 20, 26 + k * 7, 0, 0, 7); c.stroke(); }
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, sys.sr, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,230,200,0.9)'; c.lineWidth = 1.5; c.stroke();
        c.rotate(-t * 0.2); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,200,150,0.5)'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 96, 30, t * 0.2, Math.PI * 0.05, Math.PI * 0.95); c.stroke(); c.globalCompositeOperation = 'source-over';
        c.restore();
      }
    } else if (sicht(ox, oy, sys.sr * 4.5)) {
      const kor = Grafik.korona(sys.farbe, sys.sr, sys.seed), ks = kor.width / kor.K, puls = 1 + Math.sin(t * 1.7) * 0.03;
      c.globalCompositeOperation = 'lighter';
      for (const [rot, al] of [[t * 0.02, 0.9], [-t * 0.014 + 1, 0.55]]) { c.save(); c.translate(ox, oy); c.rotate(rot); c.scale(puls, puls); c.globalAlpha = al; c.drawImage(kor, -ks / 2, -ks / 2, ks, ks); c.restore(); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      const sr = sys.sr * 0.86 * puls, kg = c.createRadialGradient(ox - sr * 0.25, oy - sr * 0.25, sr * 0.05, ox, oy, sr);
      kg.addColorStop(0, '#ffffff'); kg.addColorStop(0.55, '#fff6e6'); kg.addColorStop(0.9, sys.farbe); kg.addColorStop(1, sys.farbe + '00');
      c.fillStyle = kg; c.beginPath(); c.arc(ox, oy, sr, 0, 7); c.fill();
    }
    if (flare && flare.r > 0) { const fa = clamp(1 - flare.r / 1900, 0, 1); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(255,220,150,${fa * 0.35})`; c.lineWidth = 46; c.beginPath(); c.arc(ox, oy, flare.r - 14, 0, 7); c.stroke(); c.strokeStyle = `rgba(255,245,210,${fa * 0.9})`; c.lineWidth = 6; c.beginPath(); c.arc(ox, oy, flare.r, 0, 7); c.stroke(); c.globalCompositeOperation = 'source-over'; }
    else if (flare && flare.t < 4) { c.globalCompositeOperation = 'lighter'; glow(c, ox, oy, sys.sr * (2 + (4 - flare.t)), '#fff0c0', 0.25 + Math.sin(t * 14) * 0.15); c.globalCompositeOperation = 'source-over'; }
    // ---- Planeten ----
    sys.planets.forEach((p, k) => {
      const q = planetPos(p), x = q.x + ox, y = q.y + oy;
      if (!sicht(x, y, p.size * 2.4)) return;
      const d = Math.hypot(q.x, q.y) || 1;
      drawPlanet(c, p, k, x, y, -q.x / d, -q.y / d, besetzt);
      if (Math.hypot(q.x - sh.x, q.y - sh.y) < p.size + 260) label(c, p.name + (p.market ? ' · ' + (besetzt ? 'abgeerntet' : p.market) : ''), x, y - p.size - 12, p.market && !besetzt ? '#ffe9a8' : 'rgba(255,255,255,0.65)', 'center', 10);
    });
    // ---- Wracks ----
    for (const wr of wracks) {
      const x = wr.x + ox, y = wr.y + oy; if (!sicht(x, y, 60)) continue;
      c.save(); c.translate(x, y); c.rotate(wr.a + t * 0.1);
      const g = c.createLinearGradient(-16, -8, 16, 9); g.addColorStop(0, '#6a5f52'); g.addColorStop(1, '#2a241e'); c.fillStyle = g; c.strokeStyle = '#c8b890'; c.lineWidth = 1.5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-15, -6); c.lineTo(-2, -9); c.lineTo(11, -7); c.lineTo(17, 2); c.lineTo(6, 5); c.lineTo(-3, 10); c.lineTo(-13, 5); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.moveTo(-2, -9); c.lineTo(1, 2); c.lineTo(-3, 10); c.moveTo(1, 2); c.lineTo(11, -7); c.stroke();
      c.restore();
      c.globalCompositeOperation = 'lighter';
      if (wr.tuer) glow(c, x, y, 18 + Math.sin(t * 4) * 4, '#c58bff', 0.9); else if (Math.sin(t * 3 + wr.a) > 0.6) glow(c, x + 6, y - 4, 7, '#ff5a4a', 0.9);
      c.globalCompositeOperation = 'source-over';
      if (wr.tuer) { c.fillStyle = '#f0dcff'; c.fillRect(x - 3, y - 6, 6, 10); }
      label(c, wr.tuer ? 'Wrack mit Tür' : 'Wrack', x, y - 18, wr.tuer ? '#c58bff' : '#c8b890', 'center', 9);
    }
    // ---- Asteroiden: von der Sonne beleuchtet ----
    for (const a of ast) {
      const x = a.x + ox, y = a.y + oy; if (!sicht(x, y, 50)) continue;
      const la = Math.atan2(-a.y, -a.x) - a.rot, lx = Math.cos(la), ly = Math.sin(la);
      c.save(); c.translate(x, y); c.rotate(a.rot);
      const g = c.createLinearGradient(lx * a.r, ly * a.r, -lx * a.r, -ly * a.r);
      if (a.kris) { g.addColorStop(0, '#9fc4d8'); g.addColorStop(0.5, '#4a6480'); g.addColorStop(1, '#141c2c'); } else { g.addColorStop(0, '#b0a698'); g.addColorStop(0.5, '#62586a'); g.addColorStop(1, '#17141f'); }
      c.fillStyle = g; c.beginPath(); a.form.forEach((f, k) => { const b = k / a.form.length * Math.PI * 2; c[k ? 'lineTo' : 'moveTo'](Math.cos(b) * a.r * f, Math.sin(b) * a.r * f); }); c.closePath(); c.fill();
      c.strokeStyle = a.kris ? 'rgba(160,235,255,0.55)' : 'rgba(210,200,225,0.3)'; c.lineWidth = 1; c.stroke();
      // Krater (aus der Form abgeleitet, damit sie fest bleiben)
      for (let k = 0; k < 3; k++) { const b = a.form[k] * 19 + k * 2.1, d = a.r * (0.15 + a.form[k + 3] * 0.3), cr = a.r * (0.1 + (a.form[k + 5] - 0.7) * 0.35); c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.arc(Math.cos(b) * d, Math.sin(b) * d, cr, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.arc(Math.cos(b) * d - lx * cr * 0.25, Math.sin(b) * d - ly * cr * 0.25, cr, la + 2.2, la + 4.1); c.stroke(); }
      if (a.kris) { c.fillStyle = '#c8f6ff'; for (let k = 0; k < 3; k++) { const b = a.form[k + 2] * 23 + k * 2, d = a.r * 0.45; c.save(); c.translate(Math.cos(b) * d, Math.sin(b) * d); c.rotate(b); c.beginPath(); c.moveTo(0, -a.r * 0.26); c.lineTo(a.r * 0.1, 0); c.lineTo(0, a.r * 0.12); c.lineTo(-a.r * 0.1, 0); c.closePath(); c.fill(); c.restore(); } }
      c.restore();
      if (a.kris) { c.globalCompositeOperation = 'lighter'; glow(c, x, y, a.r * 1.3, '#6fdcff', 0.28 + Math.sin(t * 3 + a.x) * 0.08); c.globalCompositeOperation = 'source-over'; }
    }
    // ---- Komet ----
    if (komet) {
      const x = komet.x + ox, y = komet.y + oy, kv = Math.hypot(komet.vx, komet.vy) || 1, tx = -komet.vx / kv, ty = -komet.vy / kv;
      c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 14; k++) glow(c, x + tx * k * 16 + Math.sin(t * 9 + k) * k * 0.6, y + ty * k * 16 + Math.cos(t * 7 + k) * k * 0.6, 26 - k * 1.3, k < 4 ? '#c8f6ff' : '#5ab0ff', 0.55 - k * 0.035);
      glow(c, x, y, 34, '#ffffff', 0.9); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#e8fbff'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x - 20, y - 30, 40, 3); c.fillStyle = '#8fe8ff'; c.fillRect(x - 20, y - 30, 40 * clamp(komet.hp / komet.max, 0, 1), 3);
      label(c, 'Komet', x, y - 34, '#c8f6ff', 'center', 9);
    }
    // ---- Minen ----
    for (const m of mines) {
      const x = m.x + ox, y = m.y + oy; if (!sicht(x, y, 30)) continue; const an = Math.sin(m.ph * 6) > 0;
      c.globalCompositeOperation = 'lighter'; glow(c, x, y, an ? 16 : 9, '#ff4d4d', an ? 0.8 : 0.35); c.globalCompositeOperation = 'source-over';
      c.strokeStyle = '#a05a50'; c.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const b = k * Math.PI / 3 + m.ph * 0.5; c.beginPath(); c.moveTo(x + Math.cos(b) * 5, y + Math.sin(b) * 5); c.lineTo(x + Math.cos(b) * 10, y + Math.sin(b) * 10); c.stroke(); }
      c.fillStyle = '#3a1a1a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.fillStyle = an ? '#ff8a7a' : '#7a2020'; c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill();
    }
    // ---- Bauwerke: Ruinen, letzte Tür, Klon, Turm, Mutterschiff, Station ----
    // Ruinentor der Erbauer: Steinkreis mit leuchtender Tür
    if (ruine) {
      const x = ruine.x + ox, y = ruine.y + oy; c.save(); c.translate(x, y);
      for (let k = 0; k < 9; k++) { const b = k / 9 * Math.PI * 2 + 0.2; c.fillStyle = '#6b5f4e'; c.strokeStyle = '#a8977a'; c.lineWidth = 1; c.save(); c.translate(Math.cos(b) * 44, Math.sin(b) * 44); c.rotate(b); c.fillRect(-6, -9, 12, 18); c.strokeRect(-6, -9, 12, 18); c.restore(); }
      if (!ruine.offen) { c.shadowColor = '#ffd86b'; c.shadowBlur = 20 + Math.sin(t * 3) * 8; c.fillStyle = '#ffd86b'; } else { c.fillStyle = 'rgba(255,216,107,0.15)'; }
      c.fillRect(-11, -20, 22, 36); c.shadowBlur = 0; c.strokeStyle = '#3a2f20'; c.lineWidth = 2; c.strokeRect(-11, -20, 22, 36);
      c.restore(); label(c, ruine.offen ? 'Ruine der Erbauer (geöffnet)' : 'Ruinentor der Erbauer', x, y + 66, ruine.offen ? 'rgba(255,216,107,0.5)' : '#ffd86b', 'center', 10);
    }
    // Die letzte Tür bei Sol: groß, strahlend, mit allen sechs Farben
    if (letzte) {
      const x = letzte.x + ox, y = letzte.y + oy; c.save(); c.translate(x, y);
      const gl = c.createRadialGradient(0, 0, 10, 0, 0, 160); gl.addColorStop(0, 'rgba(255,240,200,0.5)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = gl; c.fillRect(-160, -160, 320, 320);
      CAT_IDS.forEach((id, k) => { c.strokeStyle = catColor[id]; c.lineWidth = 4; c.shadowColor = catColor[id]; c.shadowBlur = 12; c.beginPath(); c.arc(0, 0, 70, k * Math.PI / 3 + t * 0.3, k * Math.PI / 3 + t * 0.3 + Math.PI / 3 - 0.1); c.stroke(); });
      c.shadowBlur = 30; c.shadowColor = '#ffffff'; c.fillStyle = '#fff6e0'; c.fillRect(-22, -38, 44, 70); c.restore();
      label(c, 'DIE LETZTE TÜR', x, y + 96, '#ffffff', 'center', 12);
    }
    const node = nodeIn(S.sys); if (node) drawNode(c, node.x + ox, node.y + oy, node);
    const ang = ernterAngriff(S, S.sys);
    if (node && ang) { const x = node.x + ox, y = node.y + oy; c.strokeStyle = `rgba(255,90,106,${0.5 + Math.sin(t * 6) * 0.4})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 30, 0, 7); c.stroke(); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 24, y - 40, 48, 4); c.fillStyle = '#ff5a6a'; c.fillRect(x - 24, y - 40, 48 * clamp(ang.hp / 100, 0, 1), 4); }
    // Ernte-Turm: wachsende Spirale aus Licht
    if (turm) {
      const x = turm.x + ox, y = turm.y + oy; c.save(); c.translate(x, y);
      c.shadowColor = '#b6ff5a'; c.shadowBlur = 16;
      for (let k = 0; k < 3; k++) { c.strokeStyle = k % 2 ? '#8a3fff' : '#b6ff5a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 0, 34 - k * 8, 12 - k * 2, turm.spin * (k % 2 ? -1 : 1) + k, 0, 7); c.stroke(); }
      c.fillStyle = '#14061f'; c.strokeStyle = '#b6ff5a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -30); c.lineTo(9, 10); c.lineTo(-9, 10); c.closePath(); c.fill(); c.stroke();
      c.restore();
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 36, y - 48, 72, 5); c.fillStyle = '#b6ff5a'; c.fillRect(x - 36, y - 48, 72 * turm.hp / turm.max, 5);
      label(c, 'Ernte-Turm', x, y + 30, '#b6ff5a', 'center', 9);
    }
    // Mutterschiff: pulsierende Blüte
    if (mutter) {
      const x = mutter.x + ox, y = mutter.y + oy, pul = 1 + Math.sin(t * 2.4) * 0.05; c.save(); c.translate(x, y); c.scale(pul, pul);
      const gl = c.createRadialGradient(0, 0, 10, 0, 0, 140); gl.addColorStop(0, 'rgba(182,255,90,0.35)'); gl.addColorStop(1, 'rgba(138,63,255,0)'); c.fillStyle = gl; c.fillRect(-140, -140, 280, 280);
      c.rotate(mutter.spin);
      for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.fillStyle = k % 2 ? 'rgba(138,63,255,0.75)' : 'rgba(40,12,60,0.9)'; c.strokeStyle = '#b6ff5a'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(46, 0, 42, 16, 0, 0, 7); c.fill(); c.stroke(); }
      c.fillStyle = '#b6ff5a'; c.shadowColor = '#b6ff5a'; c.shadowBlur = 24; c.beginPath(); c.arc(0, 0, 18 + Math.sin(t * 5) * 3, 0, 7); c.fill();
      c.restore();
      const E = S.ernter; c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 70, y - 104, 140, 6); c.fillStyle = '#b6ff5a'; c.fillRect(x - 70, y - 104, 140 * clamp(E.mutter / E.mutterMax, 0, 1), 6);
      label(c, 'MUTTERSCHIFF DER ERNTER', x, y - 112, '#b6ff5a', 'center', 10);
    }
    // Station des Nests
    if (station) {
      const x = station.x + ox, y = station.y + oy; c.save(); c.translate(x, y); c.rotate(station.spin);
      c.strokeStyle = '#ff4d6d'; c.fillStyle = '#2a0a12'; c.lineWidth = 3; c.shadowColor = '#ff4d6d'; c.shadowBlur = 14;
      c.beginPath(); for (let k = 0; k < 8; k++) { const b = k * Math.PI / 4, r = k % 2 ? 26 : 44; c.lineTo(Math.cos(b) * r, Math.sin(b) * r); } c.closePath(); c.fill(); c.stroke(); c.restore();
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 40, y - 62, 80, 5); c.fillStyle = '#ff4d6d'; c.fillRect(x - 40, y - 62, 80 * station.hp / station.max, 5);
    }
    // ---- Fundstücke ----
    const WCOL = { metall: '#c8c8e0', kristall: '#8fe8ff', credits: '#ffd86b', nahrung: '#9dff8a', technik: '#ff9a4a', medizin: '#ff8fb0', luxus: '#d49bff' };
    for (const p of pick) {
      const x = p.x + ox, y = p.y + oy; if (!sicht(x, y, 20)) continue; const col = WCOL[p.ware];
      c.globalCompositeOperation = 'lighter'; glow(c, x, y, 11 + Math.sin(t * 5 + p.x) * 2, col, 0.75); c.globalCompositeOperation = 'source-over';
      c.save(); c.translate(x, y); c.rotate(t * 2 + p.x); c.fillStyle = col;
      if (p.ware === 'credits') { c.beginPath(); c.arc(0, 0, 3.2, 0, 7); c.fill(); c.fillStyle = '#7a5a10'; c.fillRect(-0.6, -1.8, 1.2, 3.6); }
      else { c.beginPath(); c.moveTo(0, -4.5); c.lineTo(3.5, 0); c.lineTo(0, 4.5); c.lineTo(-3.5, 0); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(-1, -2, 1.4, 1.4); }
      c.restore();
    }
    // ---- Feinde ----
    for (const p of pir) { const x = p.x + ox, y = p.y + oy; if (sicht(x, y, 50)) drawFeind(c, p, x, y); }
    // ---- Geschosse ----
    for (const b of bul) {
      const x = b.x + ox, y = b.y + oy; if (!sicht(x, y, 40)) continue;
      if (!b.mine) { const col = b.ernter ? '#c58bff' : '#ff6b4d'; c.globalCompositeOperation = 'lighter'; glow(c, x, y, b.ernter ? 11 : 9, col, 1); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff0e8'; c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); continue; }
      if (b.blase) { // schillernde Seifenblase
        const r = b.r + Math.sin(t * 12 + b.x) * 1.2, h = (t * 120 + b.x) % 360;
        const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.6, `hsla(${h},90%,70%,0.25)`); g.addColorStop(1, `hsla(${h + 120},90%,70%,0.7)`);
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.8; c.stroke(); continue;
      }
      const bv = Math.hypot(b.vx, b.vy) || 1, l = b.homing ? 5 : 11;
      c.globalCompositeOperation = 'lighter'; glow(c, x, y, b.homing ? 10 : 8, b.col, 0.9);
      c.strokeStyle = b.col; c.lineWidth = b.homing ? 3.5 : 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - b.vx / bv * l, y - b.vy / bv * l); c.lineTo(x, y); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - b.vx / bv * l * 0.5, y - b.vy / bv * l * 0.5); c.lineTo(x, y); c.stroke();
      c.globalCompositeOperation = 'source-over';
    }
    for (const [a, b] of blitz) { // Kettenblitz: gezackte Linien, doppelt gezogen
      c.globalCompositeOperation = 'lighter'; const pts = [[a.x + ox, a.y + oy]];
      for (let k = 1; k < 7; k++) { const f = k / 7; pts.push([a.x + (b.x - a.x) * f + ox + (Math.random() - 0.5) * 16, a.y + (b.y - a.y) * f + oy + (Math.random() - 0.5) * 16]); } pts.push([b.x + ox, b.y + oy]);
      for (const [lw, col] of [[6, 'rgba(150,120,255,0.35)'], [2, '#e8e0ff']]) { c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([px, py], k) => c[k ? 'lineTo' : 'moveTo'](px, py)); c.stroke(); }
      glow(c, b.x + ox, b.y + oy, 16, '#b8a4ff', 0.9); c.globalCompositeOperation = 'source-over';
    }
    // ---- Funken, Druckwellen, Blitze ----
    c.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const x = p.x + ox, y = p.y + oy;
      if (p.beam) { c.strokeStyle = p.col; c.globalAlpha = clamp(p.life * 4, 0, 1); c.lineWidth = 2; c.beginPath(); c.moveTo(p.beam[0] + ox, p.beam[1] + oy); c.lineTo(x, y); c.stroke(); c.globalAlpha = 1; continue; }
      if (p.ring) { const k = 1 - p.life / (p.max || 0.4); c.strokeStyle = p.col; c.globalAlpha = clamp(1 - k, 0, 1); c.lineWidth = 3 * (1 - k) + 0.5; c.beginPath(); c.arc(x, y, p.ring * (0.15 + k * 0.95), 0, 7); c.stroke(); c.globalAlpha = 1; continue; }
      if (p.blitz) { glow(c, x, y, p.blitz * (0.6 + (1 - p.life / p.max) * 0.6), p.col, clamp(p.life / p.max, 0, 1)); continue; }
      if (!sicht(x, y, 20)) continue;
      const r = (p.gr || 5) * (0.5 + Math.min(1, p.life * 1.6)); glow(c, x, y, r, p.col, clamp(p.life * 2.2, 0, 1));
    }
    c.globalCompositeOperation = 'source-over';
    // ---- Die Sonde ----
    if (mode !== 'tot') {
      const x = sh.x + ox, y = sh.y + oy;
      if (flamme && mode === 'flug') { c.globalCompositeOperation = 'lighter'; const fx = x - Math.cos(sh.a) * 19, fy = y - Math.sin(sh.a) * 19; glow(c, fx, fy, 15 + Math.random() * 5, '#ff9a4a', 0.95); glow(c, fx - Math.cos(sh.a) * 7, fy - Math.sin(sh.a) * 7, 9, '#fff0c0', 0.9); c.globalCompositeOperation = 'source-over'; }
      if (immun > 0) { for (let k = 1; k <= 3; k++) drawShip(c, x - sh.vx * 0.022 * k, y - sh.vy * 0.022 * k, sh.a, 1.25, 0.28 - k * 0.07); }
      drawShip(c, x, y, sh.a, 1.25);
      // Schild: leuchtet kurz auf, wenn er getroffen wird
      if (noDmg < 0.5 && shield > 0) { const al = 1 - noDmg * 2; c.globalCompositeOperation = 'lighter'; glow(c, x, y, 40, '#5ab0ff', al * 0.5); c.strokeStyle = `rgba(150,215,255,${al})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 24, 0, 7); c.stroke(); c.strokeStyle = `rgba(150,215,255,${al * 0.5})`; c.lineWidth = 1; for (let k = 0; k < 6; k++) { const b = k * Math.PI / 3 + t; c.beginPath(); c.arc(x, y, 24, b, b + 0.5); c.stroke(); } c.globalCompositeOperation = 'source-over'; }
      if (build) { c.strokeStyle = 'rgba(125,255,176,0.25)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 31, 0, 7); c.stroke(); c.strokeStyle = '#7dffb0'; c.beginPath(); c.arc(x, y, 31, -Math.PI / 2, -Math.PI / 2 + build.t / build.T * Math.PI * 2); c.stroke(); }
      if (dashCd > 0 && mode === 'flug') { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 27, -Math.PI / 2, -Math.PI / 2 + (1 - dashCd / dashMax) * Math.PI * 2); c.stroke(); }
    }
    // ---- Zielmarke der Zielhilfe ----
    if (ziel && !ziel.dead && mode === 'flug') {
      const zx = ziel.x + ox, zy = ziel.y + oy, zr = (ziel.r || (ziel.elite ? 24 : 16)) + 8 + Math.sin(t * 6) * 1.5;
      c.strokeStyle = keys.action ? 'rgba(255,120,120,0.95)' : 'rgba(255,255,255,0.55)'; c.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 + t * 1.2; c.beginPath(); c.arc(zx, zy, zr, b, b + 0.7); c.stroke(); }
    }
    // ---- Schwebende Texte ----
    for (const f of floats) { c.globalAlpha = clamp(f.life * 1.6, 0, 1); label(c, f.text, f.x + ox, f.y + oy, f.col, 'center', f.size || 10); } c.globalAlpha = 1;
    // ---- Stimmung: Nebel, Ernter, Bildrand, Warnung bei schwacher Hülle ----
    if (nebel) { c.fillStyle = 'rgba(90,50,130,0.10)'; c.fillRect(0, 0, W, H); }
    if (besetzt) { c.fillStyle = `rgba(110,30,150,${0.08 + Math.sin(t * 0.8) * 0.03})`; c.fillRect(0, 0, W, H); }
    c.drawImage(Grafik.vignette(W, H), 0, 0, W, H);
    if (blitzBild > 0) { c.fillStyle = `rgba(255,250,235,${Math.min(0.8, blitzBild)})`; c.fillRect(0, 0, W, H); }
    if (S.ship.hull < 30 && mode === 'flug') { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.55); g.addColorStop(0, 'rgba(255,40,60,0)'); g.addColorStop(1, `rgba(255,40,60,${0.22 + Math.sin(t * 6) * 0.12})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  }
  // Anzeige-Balken mit weichem Verlauf
  function bar(c, x, y, wd, v, max, col, name) {
    const k = clamp(v / max, 0, 1);
    c.fillStyle = 'rgba(255,255,255,0.10)'; c.beginPath(); c.roundRect(x, y, wd, 6, 3); c.fill();
    if (k > 0.01) { const g = c.createLinearGradient(x, 0, x + wd, 0); g.addColorStop(0, col + 'aa'); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, Math.max(6, wd * k), 6, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 2, y + 1, Math.max(2, wd * k - 4), 1.2); }
    label(c, name, x, y - 3, 'rgba(255,255,255,0.6)', 'left', 8); label(c, `${Math.ceil(v)}/${max}`, x + wd, y - 3, 'rgba(255,255,255,0.85)', 'right', 8);
  }
  function drawHud(c) {
    // Tafel oben links: Hülle, Schild, Treibstoff, Waffe, Impuls
    c.fillStyle = 'rgba(6,8,22,0.5)'; c.beginPath(); c.roundRect(TL + 6, TT + 4, 128, 98, 8); c.fill(); c.strokeStyle = 'rgba(160,180,255,0.18)'; c.lineWidth = 1; c.stroke();
    const knapp = S.ship.hull < 30 && Math.sin(t * 8) > 0;
    bar(c, TL + 14, TT + 20, 112, S.ship.hull, 100, knapp ? '#ff4d6d' : '#ff8fb0', 'Hülle'); bar(c, TL + 14, TT + 40, 112, shield, w.schild, '#7ab8ff', 'Schild'); bar(c, TL + 14, TT + 60, 112, S.fuel, w.tank, '#ffd23f', 'Treibstoff');
    label(c, dashCd > 0 ? `Impuls ${dashCd.toFixed(1).replace('.', ',')} s` : 'Impuls bereit', TL + 14, TT + 96, dashCd > 0 ? 'rgba(255,255,255,0.45)' : '#9fd8ff', 'left', 9);
    label(c, `${Math.floor(S.credits)} Credits`, W - 14, TT + 22, '#ffd86b', 'right', 12);
    label(c, `Fracht ${cargoUsed()} / ${w.fracht}`, W - 14, TT + 38, cargoUsed() >= w.fracht ? '#ff8f7a' : 'rgba(255,255,255,0.75)', 'right', 10);
    label(c, `Netz ${netzSysteme()} / ${TOTAL}`, W - 14, TT + 52, '#7dffb0', 'right', 10);
    let ly = TT + 68;
    if (S.ernter.an && !S.ernter.besiegt) { label(c, `Ernter: ${S.ernter.sys.length} System${S.ernter.sys.length === 1 ? '' : 'e'}`, W - 14, ly, '#c58bff', 'right', 9); ly += 13; }
    for (const a of S.ernter.angriffe) { const n = S.nodes.find(x => x.sys === a.sys); label(c, `NOTRUF ${n ? n.name : ''} · ${SYS[a.sys].name} ${uhr(a.t)}`, W - 14, ly, Math.sin(t * 8) > 0 ? '#ff5a6a' : '#ffb0b8', 'right', 10); ly += 14; }
    for (const m of S.auftraege) {
      const txt = m.typ === 'kopf' ? `${m.n}/${m.anzahl} ${m.feind === 'drohne' ? 'Drohnen' : 'Piraten'} · ${SYS[m.sys].name}` : `${m.menge} ${SONDE_WAREN.find(x => x.id === m.ware).name} → ${SYS[m.sys].name}`;
      label(c, `${txt} ${uhr(m.bis - S.time)}`, W - 14, ly, '#ffd86b', 'right', 9); ly += 13;
    }
    for (const n of S.nodes.filter(n => n.wunsch).slice(0, 2)) { const tx = n.wunsch.text.length > 46 ? n.wunsch.text.slice(0, 45) + '…' : n.wunsch.text; label(c, `${tx} ${uhr(n.wunsch.bis - S.time)}`, W - 14, ly, '#ff9bd0', 'right', 9); ly += 13; }
    if (S.markt && S.markt.sys >= 0 && S.time < S.markt.bis) { label(c, `▲ ${S.markt.name} · ${SYS[S.markt.sys].name} ${uhr(S.markt.bis - S.time)}`, W - 14, ly, '#ffe9a8', 'right', 9); ly += 13; }
    if (S.artefakte.length) { label(c, `Fragmente ${S.artefakte.length} / ${ERBAUER.length}`, W - 14, ly, '#ffd86b', 'right', 9); ly += 13; }
    label(c, waffe().name + (waffenFrei().length > 1 ? ' (Q)' : ''), TL + 14, TT + 83, waffe().farbe, 'left', 9);
    const gefahr = sys.special === 'nest' && !S.nestDown ? 'Piratennest' : ['sicher', 'Gefahr ●', 'Gefahr ●●', 'Gefahr ●●●'][sys.danger];
    label(c, sys.name.toUpperCase().split('').join(' '), W / 2, TT + 20, '#ffffff', 'center', 13);
    if (kombo >= 2) { // Kombo-Anzeige mit ablaufender Zeit
      const gr = 13 + Math.min(6, kombo) + Math.sin(t * 10) * 1; label(c, `KOMBO ×${kombo}`, W / 2, TT + 62, '#ffd86b', 'center', gr);
      label(c, `Kopfgeld ×${String(Math.min(3, 1 + (kombo - 1) * 0.25)).replace('.', ',')}`, W / 2, TT + 76, 'rgba(255,216,107,0.8)', 'center', 9);
      c.fillStyle = 'rgba(255,216,107,0.25)'; c.fillRect(W / 2 - 40, TT + 81, 80, 2); c.fillStyle = '#ffd86b'; c.fillRect(W / 2 - 40, TT + 81, 80 * clamp(komboT / 6, 0, 1), 2);
    }
    label(c, ernterHat(S, S.sys) ? (mutter ? 'Ursprung der Ernter' : 'von den Erntern besetzt') : gefahr + (piratenQuota() === 0 && sys.danger ? ' · bewacht' : ''), W / 2, TT + 34, ernterHat(S, S.sys) ? '#c58bff' : sys.danger ? '#ff8f7a' : '#7dffb0', 'center', 9);
    // Radar
    const rx = W - R - 62, ry = H - U - 62, rr = 48, range = w.radar * (sys.special === 'nebel' ? 0.5 : 1), k = rr / range, sh = S.ship;
    const rg = c.createRadialGradient(rx, ry, 4, rx, ry, rr); rg.addColorStop(0, 'rgba(20,40,70,0.75)'); rg.addColorStop(1, 'rgba(6,10,24,0.75)');
    c.fillStyle = rg; c.strokeStyle = 'rgba(120,200,255,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(rx, ry, rr, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(120,200,255,0.14)'; for (const q of [0.33, 0.66]) { c.beginPath(); c.arc(rx, ry, rr * q, 0, 7); c.stroke(); }
    c.save(); c.beginPath(); c.arc(rx, ry, rr, 0, 7); c.clip(); const sw = t * 1.6; // kreisender Suchstrahl
    for (let j = 0; j < 8; j++) { c.strokeStyle = `rgba(120,220,255,${0.22 - j * 0.026})`; c.lineWidth = 2; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + Math.cos(sw - j * 0.07) * rr, ry + Math.sin(sw - j * 0.07) * rr); c.stroke(); }
    c.restore();
    const dot = (x, y, col, s = 2) => { const dx = (x - sh.x) * k, dy = (y - sh.y) * k; if (dx * dx + dy * dy < rr * rr) { c.fillStyle = col; c.fillRect(rx + dx - s / 2, ry + dy - s / 2, s, s); } };
    dot(0, 0, sys.farbe, 5); for (const p of sys.planets) { const q = planetPos(p); dot(q.x, q.y, p.market ? '#ffe9a8' : '#8a8aa0', 3); }
    for (const a of ast) dot(a.x, a.y, '#6a6478', 1.5); for (const p of pir) dot(p.x, p.y, p.ernter ? '#b6ff5a' : p.elite ? '#ffd86b' : '#ff4d4d', p.elite ? 5 : 3); for (const m of mines) dot(m.x, m.y, '#ff9a4a', 2); if (komet) dot(komet.x, komet.y, '#8fe8ff', 4);
    for (const wr of wracks) dot(wr.x, wr.y, '#c8b890', 3); const node = nodeIn(S.sys); if (node) dot(node.x, node.y, '#7dffb0', 4); if (station) dot(station.x, station.y, '#ff4d6d', 5); if (turm) dot(turm.x, turm.y, '#b6ff5a', 5); if (ruine && !ruine.offen) dot(ruine.x, ruine.y, '#ffd86b', 5); if (letzte) dot(letzte.x, letzte.y, '#ffffff', 7); if (mutter) dot(mutter.x, mutter.y, '#b6ff5a', 7);
    c.fillStyle = '#ffffff'; c.fillRect(rx - 1.5, ry - 1.5, 3, 3);
    // Hinweise
    const z = mode === 'flug' ? dockZiel() : null;
    let tip = mode !== 'flug' ? '' : hintT > 0 ? hint : z ? `E: andocken · ${dockLabel(z)}` : build ? `Replikator ${Math.floor(build.t / build.T * 100)} %` : '';
    if (tip) { c.font = '600 11px "IBM Plex Mono", monospace'; const tw = c.measureText(tip).width; c.fillStyle = 'rgba(0,0,0,0.55)'; const tx = L + (W - L - R) / 2; c.fillRect(tx - tw / 2 - 10, H - U - 92, tw + 20, 20); label(c, tip, tx, H - U - 78, '#ffffff', 'center', 11); }
    // Logbuch
    const recent = mode === 'dock' ? [] : S.log.filter(e => S.time - e.t < 14).slice(-4);
    recent.forEach((e, i) => { c.globalAlpha = clamp((14 - (S.time - e.t)) / 2, 0, 1); const max = Math.floor((W - L - R - 100) / 5.6); label(c, e.text.length > max ? e.text.slice(0, max - 1) + '…' : e.text, L + 14, H - U - 14 - (recent.length - 1 - i) * 13, e.col, 'left', 9); });
    c.globalAlpha = 1;
    if (banner) {
      c.globalAlpha = clamp(banner.t, 0, 1); const bg = c.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(0.2, 'rgba(6,4,20,0.8)'); bg.addColorStop(0.8, 'rgba(6,4,20,0.8)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = bg; c.fillRect(0, 96, W, 54); const lg = c.createLinearGradient(0, 0, W, 0); lg.addColorStop(0.15, 'rgba(255,216,107,0)'); lg.addColorStop(0.5, 'rgba(255,216,107,0.9)'); lg.addColorStop(0.85, 'rgba(255,216,107,0)');
      c.fillStyle = lg; c.fillRect(0, 96, W, 1); c.fillRect(0, 149, W, 1);
      label(c, banner.title.split('').join(' '), W / 2, 119, '#ffd86b', 'center', 14); label(c, banner.text, W / 2, 138, '#ffffff', 'center', 11); c.globalAlpha = 1;
    }
  }
  function panel(c, x, y, wd, h, title) {
    c.fillStyle = 'rgba(8,6,20,0.88)'; c.strokeStyle = 'rgba(180,160,255,0.5)'; c.lineWidth = 1; c.beginPath(); c.roundRect(x, y, wd, h, 10); c.fill(); c.stroke();
    label(c, title, x + 16, y + 24, '#ffffff', 'left', 13);
  }
  function drawDock(c) {
    const z = dockT; panel(c, 80, 40, 480, 320, z.typ === 'knoten' ? `Klon ${z.n.nr} · ${z.n.name}` : z.p.name);
    const rows = dockRows();
    if (z.typ === 'knoten') {
      const n = z.n;
      label(c, `${n.name} ${n.macke}. Seit ${Math.floor((S.time - n.born) / 60)} min wach.`, 96, 84, 'rgba(255,255,255,0.7)', 'left', 10);
      const lines = [['Aufgabe', `◀ ${SONDE_ROLLEN[n.rolle].name} ▶`], ['Metall im Netzlager', `${Math.floor(S.lager.metall)}  (an Bord ${S.cargo.metall || 0})`], ['Kristall im Netzlager', `${Math.floor(S.lager.kristall)}  (an Bord ${S.cargo.kristall || 0})`], ['Credits im Netzlager', `${Math.floor(S.lager.credits)}`]];
      if (n.wunsch && n.wunsch.typ === 'ware') lines.push([`Wunsch: ${n.wunsch.menge} ${SONDE_WAREN.find(x => x.id === n.wunsch.ware).name} schenken`, `an Bord ${S.cargo[n.wunsch.ware] || 0} · Leertaste`]);
      label(c, `Stufe ${klonStufe(n)} · ${SONDE_STIMMUNG[n.stimmung]}` + (n.wunsch ? ` · Wunsch: ${n.wunsch.text.replace(n.name + ' ', '')}` : ''), 96, 100, '#ff9bd0', 'left', 9);
      lines.forEach(([a, b], i) => { const y = 124 + i * 30, sel = i === dockRow; if (sel) { c.fillStyle = 'rgba(155,107,255,0.25)'; c.fillRect(92, y - 16, 456, 26); } label(c, a, 104, y, sel ? '#ffffff' : 'rgba(255,255,255,0.7)', 'left', 12); label(c, b, 536, y, sel ? '#ffd86b' : 'rgba(255,255,255,0.7)', 'right', 12); });
      label(c, SONDE_ROLLEN[n.rolle].text + '.', 104, 268, '#b8a4ff', 'left', 10);
      label(c, '↑↓ wählen · ←→ Aufgabe ändern / entnehmen (→) / einlagern (←) · Leertaste: alles entnehmen', 104, 300, 'rgba(255,255,255,0.55)', 'left', 9);
      label(c, 'Das Netzlager teilen sich alle Klone. Pioniere bauen damit neue Klone.', 104, 316, 'rgba(255,255,255,0.55)', 'left', 9);
    } else if (rows.length) {
      const p = z.p;
      label(c, `${p.market} · Credits ${Math.floor(S.credits)} · Fracht ${cargoUsed()}/${w.fracht}`, 96, 82, 'rgba(255,255,255,0.7)', 'left', 10);
      label(c, 'Ware', 104, 104, 'rgba(255,255,255,0.5)', 'left', 9); label(c, 'Kaufen', 330, 104, 'rgba(255,255,255,0.5)', 'right', 9); label(c, 'Verkaufen', 430, 104, 'rgba(255,255,255,0.5)', 'right', 9); label(c, 'an Bord', 536, 104, 'rgba(255,255,255,0.5)', 'right', 9);
      rows.forEach((r, i) => {
        const y = 122 + i * 20.5, sel = i === dockRow; if (sel) { c.fillStyle = 'rgba(155,107,255,0.25)'; c.fillRect(92, y - 14, 456, 19); }
        const col = sel ? '#ffffff' : 'rgba(255,255,255,0.75)';
        if (r === 'auftrag') { const o = angebotFuer(p); label(c, o ? `Auftrag: ${o.text}` : 'Kein Auftrag im Moment', 104, y, o ? '#ffd86b' : col, 'left', 10); if (o) label(c, `+${o.lohn} · ${uhr(o.frist)}`, 536, y, '#ffd86b', 'right', 10); }
        else if (r === 'tuer') { const d = tuerFuer(p); label(c, d ? `Archivtür: ${d.name}, Level ${d.lvl + 1}` : 'Archivtür steht offen', 104, y, d ? '#c58bff' : col, 'left', 10); if (d) label(c, `+${d.lohn}`, 536, y, '#c58bff', 'right', 10); }
        else if (r === 'tanken') { label(c, 'Treibstoff (4 Credits)', 104, y, col, 'left', 11); label(c, `${Math.floor(S.fuel)} / ${w.tank}`, 536, y, col, 'right', 11); }
        else if (r === 'reparatur') { label(c, 'Hülle reparieren (2 Credits)', 104, y, col, 'left', 11); label(c, `${Math.ceil(S.ship.hull)} / 100`, 536, y, col, 'right', 11); }
        else { const ware = SONDE_WAREN.find(x => x.id === r), pr = preis(p, ware), m = SONDE_WIRTSCHAFT[p.market][r];
          label(c, ware.name + (pr.hoch ? ` ▲ ${S.markt.name}` : ''), 104, y, pr.hoch ? '#ffe9a8' : col, 'left', 11); label(c, String(pr.kauf), 330, y, m < 0.9 ? '#7dffb0' : col, 'right', 11); label(c, String(pr.verkauf), 430, y, pr.hoch || m > 1.15 ? '#ffd86b' : col, 'right', 11); label(c, String(S.cargo[r] || 0), 536, y, col, 'right', 11); }
      });
      label(c, '↑↓ wählen · → kaufen · ← verkaufen · Leertaste: alles verkaufen / annehmen / Tür öffnen', 96, 350, 'rgba(255,255,255,0.55)', 'left', 8);
      label(c, `Grün = hier billig, Gold = hier gefragt. Aufträge: ${S.auftraege.length} / 3`, 96, 338, 'rgba(255,255,255,0.55)', 'left', 9);
    } else {
      const p = z.p, txt = p.kind === 'Gasriese' ? `Treibstoff wird geschöpft: ${Math.floor(S.fuel)} / ${w.tank}` : `${p.kind === 'Eiswelt' ? 'Eiskristalle' : p.kind === 'Ozeanwelt' ? 'Algen und Fische' : 'Erz'} werden abgebaut. Fracht ${cargoUsed()} / ${w.fracht}`;
      if (p.market && ernterHat(S, S.sys)) { label(c, `${p.market}, von den Erntern abgeerntet.`, 104, 90, '#c58bff', 'left', 11); label(c, 'Hier gibt es nichts mehr zu handeln. Zerstöre den Ernte-Turm, um das System zu befreien.', 104, 130, 'rgba(255,255,255,0.7)', 'left', 10); return; }
      label(c, `${p.kind}, unbewohnt.`, 104, 90, 'rgba(255,255,255,0.7)', 'left', 11);
      label(c, txt, 104, 130, '#ffd86b', 'left', 12);
      label(c, 'Bleib angedockt, solange du möchtest. E oder Leertaste: ablegen.', 104, 170, 'rgba(255,255,255,0.6)', 'left', 10);
      label(c, nodeIn(S.sys) ? '' : 'In diesem System gibt es noch keinen Klon. Mit B kannst du dich hier replizieren.', 104, 200, '#7dffb0', 'left', 10);
    }
  }
  function drawKarte(c) {
    c.fillStyle = 'rgba(3,2,12,0.94)'; c.fillRect(0, 0, W, H);
    const known = bekannt(), nodes = new Set(S.nodes.map(n => n.sys)), ern = new Set(S.ernter.sys);
    for (const [a, b] of G.lanes) {
      if (!known.has(a) && !known.has(b)) continue;
      const p = karteXY(a), q = karteXY(b), net = nodes.has(a) && nodes.has(b), rot = ern.has(a) && ern.has(b);
      c.strokeStyle = net ? 'rgba(125,255,176,0.7)' : rot ? 'rgba(197,139,255,0.75)' : 'rgba(150,140,220,0.18)'; c.lineWidth = net || rot ? 2 : 1; if (net || rot) { c.shadowColor = net ? '#7dffb0' : '#8a3fff'; c.shadowBlur = 8; }
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); c.shadowBlur = 0;
    }
    SYS.forEach((s, i) => {
      const p = karteXY(i), kn = known.has(i);
      if (!kn) { c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(p.x - 1, p.y - 1, 2, 2); return; }
      if (nodes.has(i)) { c.fillStyle = 'rgba(125,255,176,0.18)'; c.beginPath(); c.arc(p.x, p.y, 11, 0, 7); c.fill(); }
      if (ern.has(i)) { c.fillStyle = 'rgba(138,63,255,0.35)'; c.beginPath(); c.arc(p.x, p.y, i === S.ernter.ursprung ? 15 : 11, 0, 7); c.fill(); c.strokeStyle = '#b6ff5a'; c.lineWidth = 1; c.stroke(); }
      if (ernterAngriff(S, i)) { c.strokeStyle = `rgba(255,90,106,${0.5 + Math.sin(t * 6) * 0.45})`; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 15, 0, 7); c.stroke(); }
      if (marktAktiv(i)) { c.fillStyle = '#ffe9a8'; c.font = '600 11px "IBM Plex Mono", monospace'; c.fillText('▲', p.x - 16, p.y + 4); }
      const ru = ruineIn(i);
      if (ru && (S.visited.includes(i) || hat('karte') || nodes.has(i))) { c.fillStyle = S.ruinen[i] ? 'rgba(255,216,107,0.35)' : '#ffd86b'; c.fillRect(p.x + 7, p.y - 4, 5, 8); }
      if (i === 0 && finaleBereit()) { c.strokeStyle = `rgba(255,255,255,${0.6 + Math.sin(t * 4) * 0.4})`; c.lineWidth = 2; c.strokeRect(p.x - 6, p.y - 22, 12, 14); }
      if (S.auftraege.some(m => m.sys === i)) { c.fillStyle = '#ffd86b'; c.beginPath(); c.moveTo(p.x, p.y - 20); c.lineTo(p.x + 4, p.y - 15); c.lineTo(p.x, p.y - 10); c.lineTo(p.x - 4, p.y - 15); c.closePath(); c.fill(); }
      c.fillStyle = s.special === 'loch' ? '#000' : s.farbe; c.beginPath(); c.arc(p.x, p.y, s.special === 'loch' ? 4 : 3.5, 0, 7); c.fill();
      if (s.special === 'loch') { c.strokeStyle = '#ff9a4a'; c.lineWidth = 1; c.stroke(); }
      if (s.danger && !(s.special === 'nest' && S.nestDown)) { c.strokeStyle = ['', 'rgba(255,200,120,0.5)', 'rgba(255,140,90,0.7)', 'rgba(255,70,70,0.9)'][s.danger]; c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, 6.5, 0, 7); c.stroke(); }
      if (S.visited.includes(i) || nodes.has(i) || ern.has(i) || i === karteSel) label(c, s.name, p.x, p.y - 9, nodes.has(i) ? '#7dffb0' : ern.has(i) ? '#c58bff' : 'rgba(255,255,255,0.6)', 'center', 8);
    });
    const me = karteXY(S.sys); c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.beginPath(); c.arc(me.x, me.y, 9 + Math.sin(t * 4), 0, 7); c.stroke();
    const sp = karteXY(karteSel); c.strokeStyle = '#ffd86b'; c.lineWidth = 2; c.beginPath(); c.arc(sp.x, sp.y, 13, 0, 7); c.stroke();
    // Infobox
    const s = SYS[karteSel], info = sprungInfo(karteSel), n = nodeIn(karteSel);
    c.fillStyle = 'rgba(20,16,40,0.9)'; c.fillRect(0, H - 54, W, 54);
    const extra = { heimat: 'Heimat', loch: 'Schwarzes Loch', nebel: 'Nebel', minen: 'Minenfeld', nest: S.nestDown ? 'zerstörtes Piratennest' : 'Piratennest' }[s.special] || '';
    const maerkte = s.planets.filter(p => p.market).map(p => p.market).join(', ');
    label(c, `${s.name}${extra ? ' · ' + extra : ''} · ${['sicher', 'Gefahr ●', 'Gefahr ●●', 'Gefahr ●●●'][s.danger]} · ${s.planets.length} Planeten${s.belt ? ' · Asteroiden' : ''}`, 14, H - 36, '#ffffff', 'left', 11);
    const at = ernterAngriff(S, karteSel), auf = S.auftraege.filter(m => m.sys === karteSel), ru = ruineIn(karteSel);
    const zeile2 = ern.has(karteSel) ? (karteSel === S.ernter.ursprung ? 'Ursprung der Ernter: hier ist ihr Mutterschiff.' : 'Von den Erntern besetzt: Ernte-Turm zerstören, um es zu befreien.')
      : at ? `NOTRUF: ${n ? n.name : 'Klon'} wird angegriffen – noch ${uhr(at.t)}` : (maerkte ? 'Märkte: ' + maerkte : 'keine Märkte') + (n ? ` · Klon ${n.name} (${SONDE_ROLLEN[n.rolle].name})` : '') + (auf.length ? ` · Auftrag: ${auf[0].text}` : '') + (ru && (S.visited.includes(karteSel) || hat('karte')) ? (S.ruinen[karteSel] ? ' · Ruine (geöffnet)' : ' · RUINE DER ERBAUER') : '') + (karteSel === 0 && finaleBereit() ? ' · DIE LETZTE TÜR' : '') + (marktAktiv(karteSel) ? ` · ${S.markt.name}: ${SONDE_WAREN.find(x => x.id === S.markt.ware).name} ×${String(S.markt.f).replace('.', ',')} (${uhr(S.markt.bis - S.time)})` : '');
    label(c, zeile2.length > 92 ? zeile2.slice(0, 91) + '…' : zeile2, 14, H - 20, ern.has(karteSel) ? '#c58bff' : at ? '#ff5a6a' : 'rgba(255,255,255,0.65)', 'left', 9);
    label(c, info.text, W - 14, H - 36, info.ok ? '#7dffb0' : '#ff8f7a', 'right', 11);
    label(c, 'Pfeile: Stern wählen · Leertaste: springen · G: schließen', W - 14, H - 20, 'rgba(255,255,255,0.55)', 'right', 9);
    label(c, `STERNENKARTE · Netz ${netzSysteme()} von ${TOTAL} Systemen · Treibstoff ${Math.floor(S.fuel)}`, 14, 18, '#ffd86b', 'left', 11);
    if (hintT > 0) label(c, hint, W / 2, H - 66, '#ff8f7a', 'center', 11);
  }
  // Fenster (Karte, Netz, Andocken) bleiben 640 × 400 groß und stehen mittig im Sichtfeld
  function fenster(c, fn, dunkel) {
    const vw = W, vh = H, vl = L, vr = R, vu = U, vtl = TL, vtt = TT;
    if (dunkel) { c.fillStyle = 'rgba(3,2,12,0.94)'; c.fillRect(0, 0, vw, vh); }
    c.save(); c.translate((vw - 640) / 2, Math.max(0, (vh - vu - 400) / 2)); W = 640; H = 400; L = R = U = TL = TT = 0;
    fn(c); c.restore(); W = vw; H = vh; L = vl; R = vr; U = vu; TL = vtl; TT = vtt;
  }
  function draw(c, v = {}) {
    W = v.w || 640; H = v.h || 400; L = v.l || 0; R = v.r || 0; U = v.b || 0; TL = v.tl || 0; TT = v.tt || 0;
    if (mode === 'karte') { drawWelt(c); fenster(c, drawKarte, true); return; }
    if (mode === 'netz') { drawWelt(c); fenster(c, drawNetz, true); return; }
    if (mode === 'geschichte') { drawWelt(c); fenster(c, drawGeschichte, true); return; }
    if (mode === 'sprung') {
      const k = sprung.t / 1.3; drawWelt(c);
      c.fillStyle = `rgba(4,2,16,${Math.min(1, k * 1.3)})`; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { const a = i * 2.4, r0 = (i * 37 % 300) * (0.2 + k), r1 = r0 + 20 + k * 260; c.strokeStyle = `hsla(${(i * 13 + t * 200) % 360},90%,75%,${0.6 * (1 - Math.abs(k - 0.5) * 1.2)})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0); c.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1); c.stroke(); }
      drawShip(c, W / 2, H / 2, -Math.PI / 2, 1.4); label(c, sprung.transfer ? `Bewusstsein wird zu ${sprung.transfer.name} übertragen …` : `Sprung nach ${SYS[sprung.to].name} …`, W / 2, H - 40, '#ffffff', 'center', 13); return;
    }
    drawWelt(c); drawHud(c);
    if (mode === 'dock') fenster(c, drawDock);
    if (mode === 'tot') { c.fillStyle = `rgba(0,0,0,${Math.min(0.7, totT / 2)})`; c.fillRect(0, 0, W, H); label(c, 'Sonde zerstört', W / 2, H / 2 - 10, '#ff8f7a', 'center', 20); if (totT > 1.5) label(c, 'Leertaste: Bewusstsein aus dem Backup laden', W / 2, H / 2 + 18, '#ffffff', 'center', 12); }
    if (mode === 'sieg') { c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(0, 0, W, H); label(c, 'DAS NETZ IST VOLLSTÄNDIG', W / 2, H / 2 - 16, '#ffd86b', 'center', 22); label(c, `${S.nodes.length} Klone in allen ${TOTAL} Systemen. Du bist überall.`, W / 2, H / 2 + 12, '#ffffff', 'center', 12); label(c, 'Leertaste: weiterfliegen', W / 2, H / 2 + 36, 'rgba(255,255,255,0.6)', 'center', 10); }
  }

  // Wird aufgerufen, wenn man aus dem Kreis zurück ins All kommt: Upgrades übernehmen
  function enter() {
    w = werteMit();
    const neu = [];
    if (S.tiers) for (const id of CAT_IDS) if (w.stufe[id] > (S.tiers[id] || 0)) neu.push(`${SONDE_SYSTEME[id]} Stufe ${w.stufe[id]}`);
    const vorher = S.tiers ? S.tiers.reaktion || 0 : w.stufe.reaktion, neueWaffen = SONDE_WAFFEN.filter(x => x.ab > vorher && x.ab <= w.stufe.reaktion);
    if (neueWaffen.length) { const nw = neueWaffen[neueWaffen.length - 1]; S.waffe = nw.id; neu.push('Neue Waffe: ' + nw.name + (neueWaffen.length > 1 ? ` (+${neueWaffen.length - 1} weitere)` : '')); log(`Neue Waffe: ${nw.name} – ${nw.text}. Mit Q wechselst du.`, nw.farbe); }
    if (neu.length) { banner = { t: 5, title: 'UPGRADE!', text: neu.length > 3 ? neu.slice(0, 2).join(' · ') + ` · und ${neu.length - 2} mehr` : neu.join(' · ') }; log('Upgrade eingebaut: ' + neu.join(', ') + '.', '#ffd86b'); Klang.chord(); }
    S.tiers = { ...w.stufe };
    shield = Math.min(shield, w.schild); if (mode === 'sprung' || mode === 'tot') mode = 'flug';
    if (!S.log.length) {
      log('Systemstart. Ich bin Sonde 1, eine selbstreplizierende Von-Neumann-Sonde.', '#ffd86b');
      log('Ziel: ein Netz aus Klonen über alle 40 Sterne. Schieß Asteroiden für Metall und Kristall.', '#ffffff');
      log('Mit B replizierst du dich. Im Kreis der Spiele (K) trainierst du deine Schiffssysteme.', '#ffffff');
    }
    save();
  }
  betreten(S.sys);
  return {
    update, draw, enter, save, G,
    werte: () => w,
    status: () => ({ sys: sys.name, danger: sys.danger, hull: S.ship.hull, shield, fuel: S.fuel, tank: w.tank, credits: S.credits, cargo: { ...S.cargo }, used: cargoUsed(), fracht: w.fracht,
      netz: netzSysteme(), total: TOTAL, nodes: netzListe().map(n => ({ ...n, stufe: klonStufe(n), sysName: SYS[n.sys].name, danger: SYS[n.sys].danger, leistung: ernterAngriff(S, n.sys) ? `WIRD ANGEGRIFFEN · ${uhr(ernterAngriff(S, n.sys).t)}` : sondeLeistung(G, S, n, w).text })), ernter: S.ernter, auftraege: S.auftraege.map(m => m.text), erfolge: SONDE_ERFOLGE.map(e => ({ name: e.name, text: e.text, lohn: e.lohn, ok: !!S.erfolge[e.id] })), chronik: S.artefakte.map(a => ERBAUER.find(e => e.art === a)), finale: !!S.finale, gedenken: S.gedenken, waffe: waffe(), waffen: waffenFrei(), klone: S.nodes.length, lager: S.lager, log: S.log.slice(-6), mode, kosten: sondeKosten(w) }),
    test: () => ({ S, sys, ast, pir, pick, mode, build, dockT, station, turm, mutter, wracks, komet, kombo, parts }), goto: i => betreten(i, SYS[i].nb[0]), // für Testprogramme
    kill: typ => { if (typ === 'turm' && turm) schaden({ o: turm, typ: 'turm' }, 1e9); if (typ === 'mutter' && mutter) schaden({ o: mutter, typ: 'mutter' }, 1e9); if (typ === 'drohnen') for (const p of pir.slice()) if (p.ernter) schaden({ o: p, typ: 'pirat' }, 1e9); if (typ === 'piraten') for (const p of pir.slice()) if (!p.ernter) schaden({ o: p, typ: 'pirat' }, 1e9); },
    geschichte: nr => { const e = nr < ERBAUER.length ? ERBAUER[nr] : ERBAUER_FINALE; geschichte = { nr, titel: e.titel, text: e.text, extra: e.artName ? `Artefakt gefunden: ${e.artName} – ${e.artText}` : 'Die Galaxie gehört allen.', ende: nr >= ERBAUER.length }; mode = 'geschichte'; }, // für Testprogramme
    reset: () => { S = sondeNeu(); betreten(0); enter(); }
  };
}
