/* =====================================================================
   BLATT – Handy-Ansichten in lesbarer Größe (nur bei Fingerbedienung).
   Handel, Netz, Sternenkarte, Evolution, Geschichte, Spielregeln und die Auswahl im Kreis erscheinen als
   HTML-Seite mit großer Schrift und Knöpfen statt als verkleinertes Bild. Die Regeln bleiben im Spiel:
   Die Knöpfe wählen nur eine Zeile (raum.zeile) und drücken dann dieselben Tasten wie die Tastatur.
   ===================================================================== */
// Tastennamen vom Computer in das übersetzen, was auf dem Handy zu sehen ist
const tasten = (() => {
  const REGELN = [
    [/^K: Kreis · G: .*/, 'Karte, Netz und Kreis öffnest du mit den Knöpfen rechts.'], [/Bremsen mit ↓\./, 'Brems erst ab.'],
    [/Pfeile schieben Kacheln/, 'Joystick schiebt Kacheln'], [/Pfeiltasten kippen/, 'Joystick kippt'],
    [/Leertaste \/ A\b/g, 'A'], [/\[LEERTASTE\]/g, '[A]'], [/Leertaste/g, 'A'], [/(^|[.!:] ?)Taste( drücken|:)/g, '$1A$2'],
    [/Pfeiltasten|Pfeiltaste ← →/g, 'Joystick'], [/eine Pfeiltaste/g, 'eine Richtung'], [/die Pfeiltaste in Pfeilrichtung/g, 'den Joystick in Pfeilrichtung'], [/Jede Pfeiltaste/g, 'Jede Richtung'],
    [/^Pfeile:/, 'Joystick:'], [/Pfeile (wählen|zielen|schieben)/g, 'Joystick: $1'], [/Pfeile und A/g, 'Joystick und A'], [/\+ Pfeile/g, '+ Joystick'],
    [/([Dd])rück E\b/g, (m, d) => (d === 'D' ? 'T' : 't') + 'ipp auf „Dock“'], [/([Dd])rück B\b/g, (m, d) => (d === 'D' ? 'T' : 't') + 'ipp auf „Klon“'], [/\bE: andocken/g, '„Dock“: andocken'],
    [/([Mm])it B\b/g, '$1it „Klon“'], [/([Mm])it Q\b/g, '$1it „Waffe“'], [/ \((K|G|Q|N|B)\)/g, '']
  ];
  let merk = new Map();
  return text => {
    text = String(text); let r = merk.get(text); if (r !== undefined) return r;
    r = text; for (const [a, b] of REGELN) r = r.replace(a, b);
    if (merk.size > 600) merk = new Map(); merk.set(text, r); return r;
  };
})();

const Blatt = (() => {
  const el = document.getElementById('blatt'), e = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  let geruest = '', art = '', T = 0;
  // Knopf: zeile = Zeile im Fenster, taste = Taste, die er drückt; halten wiederholt
  const knopf = (text, taste, zeile = '', cls = '') => `<button type="button" class="${cls}" data-t="${taste}" data-z="${e(zeile)}">${text}</button>`;
  const V = {}; // Werte, die sich ändern, ohne dass die Seite neu aufgebaut wird
  const wert = (k, v) => { V[k] = String(v); return `<span data-v="${e(k)}"></span>`; };
  const kopf = (titel, unter, farbe) => `<header><div><h2 style="color:${farbe || '#fff'}">${titel}</h2>${unter ? `<p>${unter}</p>` : ''}</div>${knopf('✕', 'menu', '', 'zu')}</header>`;

  const SEITEN = {
    dock(a) {
      let h = kopf(e(a.titel), wert('unter', a.unter));
      if (a.text) h += `<p class="gross">${wert('text', a.text)}</p>`;
      for (const r of a.zeilen) {
        const k = r.knoepfe.map(([t, taste, cls]) => knopf(e(t), taste, r.id, cls)).join('');
        h += `<div class="zeile ${r.art || ''}"><div class="was"><b style="color:${r.farbe || '#fff'}">${e(r.name)}</b><small>${wert('n' + r.id, r.info)}</small></div><div class="tun">${k}</div></div>`;
      }
      return h;
    },
    netz(a) {
      let h = kopf('Netz', wert('unter', a.unter), '#7dffb0') + `<p>${wert('lager', a.lager)}</p>`;
      if (!a.klone.length) h += '<p class="gross">Noch keine Klone. Sammle Metall, Kristall und Treibstoff und tipp dann im Flug auf „Klon“.</p>';
      a.klone.forEach(n => {
        h += `<div class="zeile klon"><div class="was"><b>${e(n.name)}</b> <span class="ort">${e(n.ort)}</span><small>${wert('l' + n.nr, n.text)}</small></div>
          <div class="tun">${knopf(`<span style="color:${n.farbe}">${wert('r' + n.nr, n.rolle)}</span> ▸`, 'right', n.zeile, 'breit')}${knopf('Hinreisen', 'action', n.zeile)}${knopf('Karte', 'use', n.zeile)}</div></div>`;
      });
      return h;
    },
    karte(a) {
      return kopf(e(a.name), e(a.unter)) + `<p class="rest">${wert('text', a.text)}</p>` + knopf(wert('knopf', a.knopf), 'action', '', 'haupt' + (a.ok ? '' : ' aus'));
    },
    wahl(a) {
      return `<header><div><h2 style="color:#c8ff7a">Evolution</h2><p>Stufe ${a.stufe} · Such dir ein Modul aus</p></div></header><div class="karten">`
        + a.karten.map((m, k) => `<button type="button" class="modul" data-wahl="${k}" style="--c:${m.farbe}"><canvas width="144" height="144" data-id="${m.id}" data-c="${m.farbe}"></canvas><span><b>${e(m.name)}</b><i>${e(m.stufe)}</i><span>${e(m.text)}</span></span></button>`).join('') + '</div>';
    },
    geschichte(a) {
      return `<div class="erz">${a.bild ? `<img src="${a.bild}" alt="">` : ''}<h2 style="color:#ffd86b">${e(a.titel)}</h2><p class="gross">${e(a.text)}</p>${a.extra ? `<p class="gross" style="color:#7dffb0">${e(a.extra)}</p>` : ''}${a.extra2 ? `<p class="gross" style="color:#c58bff">${e(a.extra2)}</p>` : ''}</div>` + knopf('Weiter', 'action', '', 'haupt');
    },
    intro(a) {
      return `<div class="erz"><p style="color:${a.farbe}"><b>${e(a.kat)} · Level ${a.level}</b></p><h2>${e(a.name)}</h2><p class="gross">${e(tasten(a.regel))}</p>${a.notiz ? `<p class="gross" style="color:#ffd86b">${e(tasten(a.notiz))}</p>` : ''}`
        + `<dl>${a.tasten.map(([k, d]) => `<dt>${e(tasten(k))}</dt><dd>${e(tasten(d))}</dd>`).join('')}</dl></div>` + knopf('Los!', 'action', '', 'haupt');
    },
    kreis(a) {
      if (a.spiel) return `<header><div><p style="color:${a.farbe}"><b>${e(a.kat)}</b></p><h2>${e(a.spiel)}</h2></div>${knopf('↩', 'menu', '', 'zu')}</header><p class="rest">${e(tasten(a.regel))}</p>
        <div class="wechsel">${knopf('◀', 'left')}<span>Spiel</span>${knopf('▶', 'right')}${knopf('−', 'down')}<span>Level ${a.level}</span>${knopf('+', 'up')}</div>` + knopf(e(a.knopf), 'action', '', 'haupt' + (a.offen ? '' : ' aus'));
      return `<header><div><h2 style="color:${a.farbe}">${e(a.kat)}</h2><p>${e(a.unter)}</p></div></header><p class="rest">${e(a.text)}</p><div class="wechsel zwei">${knopf('◀', 'left')}<span>Bereich</span>${knopf('▶', 'right')}</div>` + knopf('Spiele ansehen', 'action', '', 'haupt');
    }
  };

  function zeige(a) {
    const neu = a ? a.art : '';
    if (neu !== art) { document.body.classList.toggle('blattOffen', !!a); el.className = 'blatt ' + neu; el.hidden = !a; art = neu; geruest = ''; loslassen(); }
    if (!a) return;
    const h = SEITEN[a.art](a) + `<p class="meldung" data-v="hint"></p>`; V.hint = tasten(a.hint || '');
    if (h !== geruest) {
      const oben = el.scrollTop; loslassen(); el.innerHTML = h; el.scrollTop = geruest ? oben : 0; geruest = h;
      el.querySelectorAll('canvas[data-id]').forEach(cv => { const c = cv.getContext('2d'); c.translate(72, 72); c.scale(1.9, 1.9); evoBild(c, cv.dataset.id, cv.dataset.c, 0.6); });
    }
    el.querySelectorAll('[data-v]').forEach(s => { const v = V[s.dataset.v] || ''; if (s.textContent !== v) s.textContent = v; });
  }

  // Tippen drückt die Taste einmal, Halten wiederholt (z. B. mehrere Waren kaufen). Wischen zum Scrollen löst nichts aus.
  let halt = null, uhr = 0, gehalten = false;
  function loslassen() { clearTimeout(uhr); if (halt) { release(halt); halt = null; } }
  const waehle = b => { if (b.dataset.z) raum.zeile(b.dataset.z); };
  el.addEventListener('pointerdown', ev => {
    const b = ev.target.closest('button[data-t]'); gehalten = false; loslassen(); if (!b || !/left|right|up|down/.test(b.dataset.t)) return;
    uhr = setTimeout(() => { gehalten = true; waehle(b); halt = b.dataset.t; press(halt); }, 320);
  });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, loslassen);
  el.addEventListener('click', ev => {
    const m = ev.target.closest('[data-wahl]'); if (m) return raum.nimm(+m.dataset.wahl);
    const b = ev.target.closest('button[data-t]'); if (!b) return; if (gehalten) { gehalten = false; return; }
    waehle(b); pressed[b.dataset.t] = true; T = 0;
  });
  return { zeige, tick(dt, holen) { T -= dt; const a = holen(); if (!a || a.art !== art || T <= 0) { T = 0.1; zeige(a); } }, offen: () => !!art };
})();
