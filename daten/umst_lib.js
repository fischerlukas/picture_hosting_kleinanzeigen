// Gesamtumstellung 01.12.2026 (Lukas: „alles in einem Durchgang", Test 5 abgenommen „ja passt stell sie um"):
// neue SKU, Preis aus dem Shop, Versand 139 €, Ständerzeile, Traversen-/Auflagezeilen und Belastungsschild wie im Shop,
// Lastklassen 6.000 kg (P45), Länge im Titel bei Umbauten. Arbeitet auf Zeilen (Kleinanzeigen: Text mit \n, willhaben: <p>…</p>).
// Shop-Daten kommen im Browser aus https://www.lager4.com/collections/palettenregal/products.json (CORS offen, max. 20 Seiten à 250),
// Zuordnung alt → neu aus picture_hosting_kleinanzeigen/daten/umstellung_jobs_2026-12-01.json.
// Nutzdaten je Anzeige s: {alt, neu, lt, h, st, fl, block:[Traversen-/Auflagezeilen] | null (= behalten), schild, liste}
window.U = {};
U.TIERS = [[8000, 0.15], [4000, 0.10], [2000, 0.05]]; U.SHIP = 139; U.FREI = 1000;
U.FL = { '70': '6.000', '81': '9.000', '101': '15.000' }; U.TL = { '500': '500', '1000': '1.000', '1500': '1.500' };
U.BLOCK = /^- \d+x (?:Traverse|Einlagegitter|Holzauflage|Sicherungsprofil)/;
U.dm = function (x, d) { let [i, f] = x.toFixed(d).split('.'); i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return f ? i + ',' + f : i; };
U.liste = function (txt) { const m = txt.match(/Listenpreis netto ([\d.]+,\d\d) €/) || txt.match(/Preis netto ([\d.]+,\d\d) €/); return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) : null; };
// Shop-Produkt → Nutzdaten (Stückliste aus body_html)
U.ausShop = function (job, alt, shop) {
  const rows = [...shop.b.matchAll(/<tr>\s*<th>\s*(\d+)x\s*<\/th>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)].map(m => [+m[1], m[2].replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()]);
  const sp = rows.filter(r => /^Ständerprofil/.test(r[1])); if (sp.length !== 1) throw 'Shop Ständerprofil ' + sp.length;
  const m = sp[0][1].match(/^Ständerprofil (?:P\d+ )?([\d.]+)m hoch, Feldlast: ([\d.]+)kg$/); if (!m) throw 'Shop Ständerzeile ' + sp[0][1];
  if (sp[0][0] % 2) throw 'Shop Ständerprofile ungerade';
  const sch = rows.filter(r => /^Belastungsschild gemäß Norm für Ständer mit/.test(r[1])); if (sch.length !== 1) throw 'Shop Schild ' + sch.length;
  const block = rows.filter(r => /^(Traverse|Einlagegitter|Holzauflage|Sicherungsprofil)/.test(r[1])).map(([n, t]) => {
    if (/^Traverse/.test(t)) { t = t.replace(/^Traverse (?:P\d+(?:\/P\d+)* )/, 'Traverse '); if (!/inkl\. Aushängesicherung$/.test(t)) t += ' - inkl. Aushängesicherung'; }
    return n + 'x ' + t; })
    .map((t, i) => [/x Traverse/.test(t) ? 0 : /x Sicherungsprofil/.test(t) ? 2 : 1, i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]);   // Reihenfolge wie bisher im Text
  const lt = (shop.t.match(/^([\d.]+m) /) || [])[1]; if (!lt) throw 'Shop Titel';
  return { alt, neu: job.neu, art: job.art, lt, h: m[1], st: sp[0][0] / 2, fl: m[2], block, schild: sch[0][1], liste: parseFloat(shop.p), quelle: 'shop' };
};
// Ohne Shop-Produkt (Entwurf > 30 m, nur neue SKU): Regeln + bisheriger Text
U.ausRegel = function (job, alt, txt) {
  if (job.art !== 'nur_sku') throw 'Umbau ohne Shop-Produkt';
  const m = txt.match(/^- (\d+)x Ständer (?:P\d+ )?([\d.]+)m hoch, Feldlast: [\d.]+kg$/m); if (!m) throw 'Ständerzeile';
  const fl = U.FL[job.st];
  return { alt, neu: job.neu, art: job.art, lt: null, h: m[2], st: +m[1], fl, block: null,
    schild: 'Belastungsschild gemäß Norm für Ständer mit ' + fl + 'kg Feldlast und ' + U.TL[job.tl] + 'kg Traglast pro Palette', liste: U.liste(txt), quelle: 'regel' };
};
U.preis = function (L, s, leer) {                  // ersetzt den Preisblock; leer = Darstellung einer Leerzeile
  const i0 = L.findIndex(x => /^(?:Listenpreis netto|Preis netto) [\d.]+,\d\d €/.test(x));
  if (i0 < 0) throw 'kein Preisblock';
  let i1 = L.findIndex((x, i) => i > i0 && /^Mengenrabatt \(auch bei mehreren Regalen zusammen\):$/.test(x));
  if (i1 < 0 || i1 - i0 > 7) throw 'Staffelkopf fehlt';
  let e = i1; while (/^- ab [\d.]+ € Bestellwert: \d+ %/.test(L[e + 1] || '')) e++;
  if (e - i1 !== 3) throw 'Staffel ' + (e - i1) + ' Zeilen';
  const alt = L.slice(i0, e + 1).join('\n');
  const usd = alt.includes('20 % USt.'); const vat = usd ? 1.20 : 1.19, vl = usd ? '20 % USt.' : '19 % USt.';
  const sc = (alt.match(/Versand ([^:\n]+?)(?: inklusive\.|:)/) || [])[1]; if (!sc) throw 'Versandgebiet';
  const l = s.liste, r = (U.TIERS.find(([th]) => l >= th) || [0, 0])[1];
  if (!(l > 0)) throw 'Listenpreis';
  const netto = Math.round(l * (1 - r) * 100) / 100, brutto = Math.round(netto * vat);
  const z = [];
  if (r) z.push('Listenpreis netto ' + U.dm(l, 2) + ' €', '- ' + Math.round(r * 100) + ' % Mengenrabatt: - ' + U.dm(Math.round((l - netto) * 100) / 100, 2) + ' €', '= Preis netto ' + U.dm(netto, 2) + ' € (' + U.dm(brutto, 0) + ' € inkl. ' + vl + ')');
  else z.push('Preis netto ' + U.dm(netto, 2) + ' € (' + U.dm(brutto, 0) + ' € inkl. ' + vl + ')');
  if (l >= U.FREI) z.push('Versand ' + sc + ' inklusive.'); else z.push('Versand ' + sc + ': ' + U.SHIP + ' € netto.', 'Ab ' + U.dm(U.FREI, 0) + ' € Bestellwert versandkostenfrei.');
  z.push(leer, 'Mengenrabatt (auch bei mehreren Regalen zusammen):');
  for (const [th, x] of [...U.TIERS].sort((a, b) => a[0] - b[0])) z.push('- ab ' + U.dm(th, 0) + ' € Bestellwert: ' + Math.round(x * 100) + ' %' + (x === r && r ? ' (im Anzeigenpreis bereits abgezogen)' : ''));
  L.splice(i0, e - i0 + 1, ...z);
  return brutto;
};
U.teile = function (L, s) {
  const log = [];
  const si = L.map((x, i) => [x, i]).filter(([x]) => /^- \d+x Ständer /.test(x));
  if (si.length !== 1) throw 'Ständerzeilen ' + si.length;
  const m = si[0][0].match(/^- (\d+)x Ständer (?:P\d+ )?([\d.]+)m hoch, Feldlast: [\d.]+kg$/); if (!m) throw 'Ständerzeile unbekannt: ' + si[0][0];
  if (+m[1] !== s.st) throw 'Ständer ' + m[1] + ' statt ' + s.st;
  if (m[2] !== s.h) throw 'Höhe ' + m[2] + ' statt ' + s.h;
  L[si[0][1]] = '- ' + s.st + 'x Ständer ' + s.h + 'm hoch, Feldlast: ' + s.fl + 'kg';
  const ti = L.map((x, i) => [x, i]).filter(([x]) => U.BLOCK.test(x)).map(a => a[1]);
  if (!ti.length || ti[ti.length - 1] - ti[0] !== ti.length - 1) throw 'Traversen-/Auflagezeilen';
  if (s.block) {
    const tn = s.block.map(t => '- ' + t);
    if (L.slice(ti[0], ti[0] + ti.length).join('|') !== tn.join('|')) log.push('Teile neu');
    L.splice(ti[0], ti.length, ...tn);
  }
  const bi = L.map((x, i) => [x, i]).filter(([x]) => /^- 1x Belastungsschild/.test(x)).map(a => a[1]);
  if (bi.length !== 1) throw 'Schildzeilen ' + bi.length;
  L[bi[0]] = '- 1x ' + s.schild;
  const li = L.findIndex(x => /^Lastklassen: /.test(x));
  if (li >= 0) L[li] = L[li].replace('4.500kg pro Feld', '6.000kg pro Feld');
  return log;
};
U.titel = function (t, s) {
  if (!s.lt) return t;
  let n = t.replace(/^L: [\d.]+m /, 'L: ' + s.lt + ' ').replace(/^[\d.]+m Palettenregal/, s.lt + ' Palettenregal');
  if (n === t && !t.startsWith('L: ' + s.lt + ' ') && !t.startsWith(s.lt + ' ')) throw 'Titel unbekannt: ' + t;
  return n;
};
U.pruef = function (txt, ws) { const f = [];
  if (/99 € netto/.test(txt)) f.push('99 €');
  if (!ws) { if (/Ständer P\d+/.test(txt)) f.push('Ständer P'); if (/4\.500kg pro Feld/.test(txt)) f.push('Lastklasse 4.500'); if (/Belastungsschilder gemäß Norm/.test(txt)) f.push('altes Schild'); }
  return f; };
// Weitspann: nur Versand (Liste aus dem Text)
U.wsL = function (L) { const s = { liste: U.liste(L.join('\n')) }; return U.preis(L, s, ''); };
// Kleinanzeigen: Text mit \n
U.ka = function (desc, title, s) {
  const L = desc.split('\n'); let brutto, log = [];
  if (s.ws) brutto = U.wsL(L); else { brutto = U.preis(L, s, ''); log = U.teile(L, s); }
  const d = L.join('\n'); const f = U.pruef(d, s.ws); if (f.length) throw 'Rest: ' + f.join(',');
  return { desc: d, title: s.ws ? title : U.titel(title, s), price: brutto, log };
};
// willhaben: <p>…</p>, Leerzeile <p><br></p>; unveränderte Absätze bleiben byte-gleich
U.wh = function (html, title, s) {
  const P = html.match(/<p>[\s\S]*?<\/p>/g) || [];
  if (P.join('') !== html) throw 'HTML nicht nur p';
  const L = P.map(p => p.slice(3, -4));
  const dec = x => x.replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<');
  const T = L.map(x => x === '<br>' ? '' : dec(x));
  const orig = new Map(); L.forEach((x, i) => orig.set(T[i], x));     // Zuordnung VOR dem Ändern bauen
  let brutto, log = [];
  if (s.ws) brutto = U.wsL(T); else { brutto = U.preis(T, s, ''); log = U.teile(T, s); }
  const enc = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const out = T.map(x => x === '' ? '<p><br></p>' : '<p>' + (orig.has(x) ? orig.get(x) : enc(x)) + '</p>').join('');
  const f = U.pruef(T.join('\n'), s.ws); if (f.length) throw 'Rest: ' + f.join(',');
  return { desc: out, title: s.ws ? title : U.titel(title, s), price: brutto, log };
};
// Nutzdaten je Anzeige: Shop (S = sku → {h,p,b,i,t}) oder Regel
U.nutz = function (job, alt, txt, S) { const sh = S[job.neu]; return sh ? U.ausShop(job, alt, sh) : U.ausRegel(job, alt, txt); };
