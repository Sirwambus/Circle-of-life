// Aktualisiert sw.js: Dateiliste und Cache-Name aus dem Inhalt. Vor jedem Veröffentlichen ausführen: node sw-bauen.mjs
import fs from 'fs'; import crypto from 'crypto';
const L = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).flatMap(f => f.isDirectory() ? L(`${d}/${f.name}`) : [`${d}/${f.name}`]) : [];
const dateien = ['index.html', 'manifest.webmanifest', ...L('kern'), ...L('welten'), ...L('fonts'), ...L('icons'), ...L('bilder')];
const h = crypto.createHash('sha1'); for (const f of dateien) h.update(f).update(fs.readFileSync(f)); const v = h.digest('hex').slice(0, 10);
let s = fs.readFileSync('sw.js', 'utf8');
s = s.replace(/Version \w+/, 'Version ' + v).replace(/'tueren-\w+'/, `'tueren-${v}'`).replace(/const FILES = \[.*?\];/s, 'const FILES = ' + JSON.stringify(['./', ...dateien]).replace(/,/g, ', ') + ';');
fs.writeFileSync('sw.js', s); console.log(v, dateien.length, 'Dateien');
