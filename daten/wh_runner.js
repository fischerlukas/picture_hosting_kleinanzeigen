// Gesamtumstellung 01.12.2026 – willhaben-Läufer (marktplatz.willhaben.at). Baut auf umst_lib.js (U) auf.
// Einmalig auf der Liste:  await W.vorbereiten()   → localStorage l4_umst_P (Nutzdaten je SKU), l4_umst_q (Warteschlange [adId, SKU]).
// Je Anzeige (Seite /anzeige-bearbeiten?adId=<id>, ~10 s warten):
//   W.prep()  → bei Umbau: W.bilder() (alle Bilder raus, neue rein, ~15 s warten, W.nimg() = Soll)  → W.text() → 2,5 s → W.commit() → 2,5 s → W.check() = 'OK' → W.save() → 10 s → W.done()
// Fehler/unklar: W.skip('Grund'). Protokoll l4_umst_log, übersprungen l4_umst_skip, Sicherung der Altwerte l4_umst_backup (nur Text-Länge + Preis + Titel, Volltext in IndexedDB l4_umst/backup).
window.W = {};
W.ORG = '735aac69-4ea8-48fd-b6ee-f3675f3e3871';
W.LIB = 'https://raw.githubusercontent.com/fischerlukas/picture_hosting_kleinanzeigen/main/daten/umst_lib.js';
W.IMG = 'https://raw.githubusercontent.com/fischerlukas/picture_hosting_umbau/main/wh/';
W.get = k => JSON.parse(localStorage.getItem(k) || 'null');
W.put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
W.fv = function () { const ed = document.querySelector('.ql-editor'); if (!ed) return null; const el = ed.parentElement;
  const k = Object.keys(el).find(k => k.startsWith('__reactFiber')); let f = el[k]; for (let i = 0; i < 15; i++) f = f.return;
  let v = f.memoizedProps.formSpecificFieldProps.formProps.values;
  if (!v.heading && f.alternate) { try { const x = f.alternate.memoizedProps.formSpecificFieldProps.formProps.values; if (x.heading) v = x; } catch (e) {} } return v; };
W.wrap = function () { const ed = document.querySelector('.ql-editor'); const el = ed.parentElement; const k = Object.keys(el).find(k => k.startsWith('__reactFiber')); let g = el[k]; for (let i = 0; i < 7; i++) g = g.return; return g.memoizedProps; };
W.setV = function (el, val) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, val); ['input', 'change', 'blur'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); };
W.num = s => String(s == null ? '' : s).replace(/\D/g, '');
W.nimg = () => document.querySelectorAll('button[aria-label^="Bild "][aria-label$="entfernen"]').length;
W.idb = () => new Promise((res, rej) => { const q = indexedDB.open('l4_umst', 1); q.onupgradeneeded = () => q.result.createObjectStore('backup'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
W.bk = async (k, v) => { const db = await W.idb(); return new Promise((res, rej) => { const t = db.transaction('backup', 'readwrite'); t.objectStore('backup').put(v, k); t.oncomplete = () => res(1); t.onerror = () => rej(t.error); }); };
W.api = async function (st) { let all = []; for (let pg = 1; pg < 6; pg++) { const j = await fetch('/webapi/myatz/partner/' + W.ORG + '/ads/shop?pageSize=100&page=' + pg + '&status=' + st + '&sort=CHANGED_DATE&sortOrder=DESC&heading=&adId=', { credentials: 'include' }).then(r => r.json()); const a = Object.values(j).find(Array.isArray) || []; all = all.concat(a); if (a.length < 100) break; } return all; };
W.vorbereiten = async function (ohne) {
  const ads = (await W.api('IN_STORE_ACTIVE_AD')).concat(await W.api('IN_STORE_ONLY'));
  const J = (await (await fetch('https://raw.githubusercontent.com/fischerlukas/picture_hosting_kleinanzeigen/main/daten/umstellung_jobs_2026-12-01.json?v=' + Date.now(), { cache: 'no-store' })).json()).jobs.wh;
  const S = {}; for (let pg = 1; pg <= 20; pg++) { const j = await (await fetch('https://www.lager4.com/collections/palettenregal/products.json?limit=250&page=' + pg)).json(); if (!j.products.length) break; for (const p of j.products) for (const v of p.variants) S[v.sku] = { h: p.handle, p: v.price, b: p.body_html, i: (p.images[0] || {}).src, t: p.title }; }
  const IM = {}; for (const u of ['bildkonzept_v1.json', 'palettenregal-300-2026-11.json']) { const j = await (await fetch('https://raw.githubusercontent.com/fischerlukas/picture_hosting_willhaben/main/daten/' + u + '?v=' + Date.now(), { cache: 'no-store' })).json(); for (const k in j) if (j[k].urls) IM[k] = j[k].urls; }
  const P = {}, q = [], prob = []; ohne = ohne || [];
  for (const a of ads) { const sku = a.advertiserReferenceNumber || ''; if (ohne.includes(String(a.adId))) continue;
    if (/^WSH/.test(sku)) { P[sku] = { ws: true, neu: sku }; q.push([String(a.adId), sku]); continue; }
    if (/^PR/.test(sku)) continue;                                  // schon umgestellt
    const job = J[sku]; if (!job) { prob.push(sku + ' kein Job'); continue; }
    try { let s;
      if (S[job.neu]) s = U.ausShop(job, sku, S[job.neu]); else { if (job.art !== 'nur_sku') throw 'Umbau ohne Shop'; s = { regel: true, job, neu: job.neu, art: job.art }; }
      if (job.art !== 'nur_sku') { const u = IM[sku]; if (!u) throw 'keine Bildliste'; s.urls = u.slice(); s.urls[0] = W.IMG + job.neu + '/01_titel.png'; s.urls[1] = W.IMG + job.neu + '/02_konfigurator.png'; }
      P[sku] = s; q.push([String(a.adId), sku]); } catch (e) { prob.push(sku + ' ' + e); } }
  W.put('l4_umst_P', P); W.put('l4_umst_q', q); if (!W.get('l4_umst_log')) W.put('l4_umst_log', []);
  return { ads: ads.length, queue: q.length, ws: q.filter(x => /^WSH/.test(x[1])).length, umbau: Object.values(P).filter(s => s.urls).length, regel: Object.values(P).filter(s => s.regel).length, prob };
};
W.head = () => (W.get('l4_umst_q') || [])[0] || null;
W.prep = function () {
  const h = W.head(); if (!h) return 'LEER';
  if (!location.search.includes('adId=' + h[0])) return 'FALSCHE SEITE';
  const v = W.fv(); if (!v || !v.heading || !v.advertiserRef) return 'NICHT GELADEN';
  if (v.advertiserRef === (W.get('l4_umst_P')[h[1]] || {}).neu && !/^WSH/.test(h[1])) return 'SCHON NEU';
  if (v.advertiserRef !== h[1]) return 'SKU PASST NICHT ' + v.advertiserRef;
  let s = W.get('l4_umst_P')[h[1]]; if (!s) return 'KEIN PAYLOAD';
  let r; try {
    if (s.regel) { const T = (v.description || '').replace(/<p><br><\/p>/g, '\n').replace(/<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'); s = Object.assign(U.ausRegel(s.job, h[1], T), { urls: s.urls }); }
    r = U.wh(v.description || '', v.heading, s);
  } catch (e) { return 'FEHLER ' + e; }
  if (s.ws && r.desc === v.description) return 'SCHON NEU';
  window.__u = { adId: h[0], s, alt: { heading: v.heading, ref: v.advertiserRef, price: W.num(v.price), desc: v.description, ib: v.instantBuyUrl || '' }, r, nimg: W.nimg() };
  W.bk('wh_' + h[0], Object.assign({ zeit: new Date().toISOString() }, window.__u.alt));
  if (s.urls) { if (s.urls.length !== W.nimg()) return 'BILDZAHL ' + W.nimg() + ' statt ' + s.urls.length;
    window.__imglog = 'pending'; window.__dt = null;
    (async () => { const dt = new DataTransfer(), fs = [], log = [];
      await Promise.all(s.urls.map(async (u, i) => { const x = await fetch(u + '?v=' + Date.now(), { cache: 'no-store' }); if (!x.ok) { log.push('ERR' + x.status + ' ' + i); return; }
        fs[i] = new File([await x.blob()], 'u_' + decodeURIComponent(u.split('/').pop()), { type: 'image/png' }); }));
      for (const f of fs) if (f) dt.items.add(f); window.__dt = dt; window.__imglog = log.length ? log.join(';') : 'ok ' + dt.files.length; })(); }
  return 'prep ' + h[1] + ' -> ' + s.neu + ' | ' + window.__u.alt.price + ' -> ' + r.price + ' | ' + (r.title !== v.heading ? 'Titel neu | ' : '') + r.log.join(';') + (s.urls ? ' | BILDER' : '');
};
W.bilder = async function () { const u = window.__u; if (!u || !u.s.urls) return 'keine Bilder';
  for (let i = 0; i < 30 && window.__imglog === 'pending'; i++) await new Promise(r => setTimeout(r, 500));
  if (window.__imglog !== 'ok ' + u.nimg) return 'NOTREADY ' + window.__imglog;
  for (let i = 0; i < 16 && W.nimg() > 0; i++) { const b = document.querySelector('button[aria-label="Bild 1 entfernen"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 1100)); }
  if (W.nimg() !== 0) return 'STILL ' + W.nimg();
  const inp = document.getElementById('imagePicker'); inp.files = window.__dt.files; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); return 'set ' + inp.files.length; };
W.text = function () { const u = window.__u; if (!u) return 'ERST prep';
  if (u.r.title !== u.alt.heading) W.setV(document.getElementById('heading'), u.r.title);
  if (String(u.r.price) !== u.alt.price) W.setV(document.getElementById('price'), String(u.r.price));
  if (u.s.neu !== u.alt.ref) W.setV(document.getElementById('advertiserRef'), u.s.neu);
  return W.commit(); };
W.commit = function () { const p = W.wrap(); if (!p.onIntermediateSave) return 'NO SAVE'; p.setText(window.__u.r.desc); p.onIntermediateSave(window.__u.r.desc); return 'text gesetzt'; };
W.check = function () { const u = window.__u, v = W.fv(); if (!u || !v) return 'ERST prep'; const f = [];
  if (v.heading !== u.r.title) f.push('Titel'); if (W.num(v.price) !== String(u.r.price)) f.push('Preis ' + v.price); if (v.advertiserRef !== u.s.neu) f.push('SKU ' + v.advertiserRef);
  if ((v.description || '') !== u.r.desc) f.push('Text ' + (v.description || '').length + '/' + u.r.desc.length); if ((v.instantBuyUrl || '') !== u.alt.ib) f.push('Link');
  if (W.nimg() !== u.nimg) f.push('Bilder ' + W.nimg()); if (u.s.urls && document.querySelectorAll('img[src^=blob]').length !== u.nimg) f.push('blob ' + document.querySelectorAll('img[src^=blob]').length);
  return f.length ? 'ABWEICHUNG ' + f.join(', ') : 'OK'; };
W.save = function () { const c = W.check(); if (c !== 'OK') return 'ABBRUCH ' + c; const b = [...document.querySelectorAll('button[type=submit]')].find(x => /Speichern/.test(x.innerText)); if (!b) return 'KEIN KNOPF'; b.click(); return 'gespeichert'; };
W.done = function (note) { const q = W.get('l4_umst_q') || []; const h = q.shift(); W.put('l4_umst_q', q);
  const l = W.get('l4_umst_log') || []; l.push([new Date().toISOString(), h[0], h[1], note || (location.pathname.includes('anzeige-bearbeiten') ? 'UNKLAR' : 'ok')]); W.put('l4_umst_log', l); return 'done ' + h[1] + ' rest ' + q.length; };
W.skip = function (g) { const q = W.get('l4_umst_q') || []; const h = q.shift(); W.put('l4_umst_q', q); const s = W.get('l4_umst_skip') || []; s.push([h[0], h[1], g]); W.put('l4_umst_skip', s); return 'skip ' + h[1] + ' rest ' + q.length; };
W.next = () => { const h = W.head(); return h ? h[0] : 'LEER'; };
