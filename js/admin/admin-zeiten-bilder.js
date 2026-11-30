/* ============================================================
   Augustinerkirche Wien — admin-zeiten-bilder.js
   Bilder unter den Gottesdienstzeiten der Augustinerkirche (admin/zeiten-bilder.html), z. B. die zwei Seiten
   "Heilige Messen im Innenstadtdekanat". Gespeichert in data/zeiten-bilder.json:
     {titel, text, bilder: [{bild, breite, hoehe, alt}]}
   Die Bilder liegen in assets/img/zeiten/. Reihenfolge mit Pfeilen. Jede Aenderung wird gleich gespeichert.
   Anzeige: js/gemeinsam/inhalte.js (zeitenBilder), Platz in pages/augustinerkirche.html (data-inhalt="zeiten-bilder").
   Benoetigt js/gemeinsam/hochaemter-data.js und js/admin/admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { $, esc, icon } = A;
  const PATH = 'data/zeiten-bilder.json';
  const DIR = 'assets/img/zeiten/';
  const OWN = /^assets\/img\/zeiten\/[a-z0-9-]+\.webp$/;

  let data = { titel: '', text: '', bilder: [] };
  let busy = false;

  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

  async function load() {
    try {
      const d = await A.readJSON(PATH);
      if (d && typeof d === 'object') {
        data = {
          titel: clean(d.titel), text: clean(d.text),
          bilder: (Array.isArray(d.bilder) ? d.bilder : []).filter((b) => b && OWN.test(String(b.bild || '')))
        };
      }
    } catch (e) {
      if (!(e && (e.status === 404 || e.name === 'NotFoundError'))) {
        $('zb-list').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Die Datei <code>${PATH}</code> konnte nicht geladen werden (${esc(e.message)}).</div></div>`;
        return;
      }
    }
    $('zb-titel').value = data.titel;
    $('zb-text').value = data.text;
    render();
  }

  function render() {
    const list = data.bilder;
    $('zb-list').innerHTML = list.length
      ? `<ul class="adm-rows">${list.map((b, i) =>
        '<li class="adm-row">' +
          '<div class="adm-row-open has-thumb zb-row">' +
            `<span class="adm-thumb"><img src="${esc(A.imageUrl(b.bild))}" alt="" loading="lazy"/></span>` +
            '<span class="adm-row-body">' +
              `<span class="adm-row-title">Bild ${i + 1}</span>` +
              `<input class="adm-input" type="text" data-alt="${i}" maxlength="200" value="${esc(b.alt || '')}" placeholder="Was ist zu sehen? z. B. Heilige Messen, Seite 1" aria-label="Beschreibung von Bild ${i + 1} (für Blinde und Suchmaschinen)"/>` +
            '</span>' +
          '</div>' +
          '<div class="adm-row-actions">' +
            `<button type="button" class="adm-act icon" data-act="up" data-i="${i}" aria-label="Nach oben: Bild ${i + 1}" title="Nach oben"${i === 0 ? ' disabled' : ''}>${icon('up')}</button>` +
            `<button type="button" class="adm-act icon" data-act="down" data-i="${i}" aria-label="Nach unten: Bild ${i + 1}" title="Nach unten"${i === list.length - 1 ? ' disabled' : ''}>${icon('down')}</button>` +
            `<button type="button" class="adm-act icon danger" data-act="del" data-i="${i}" aria-label="Löschen: Bild ${i + 1}" title="Löschen">${icon('trash')}</button>` +
          '</div></li>').join('')}</ul>`
      : '<div class="adm-empty"><p class="adm-empty-title">Noch keine Bilder</p><p>Laden Sie unten das erste Bild hoch.</p></div>';
  }

  async function persist(msg) {
    data.titel = clean($('zb-titel').value);
    data.text = clean($('zb-text').value);
    const out = { titel: data.titel, text: data.text, bilder: data.bilder };
    const direct = await A.saveFile(PATH, JSON.stringify(out, null, 2) + '\n');
    if (msg) A.toast(direct ? msg : `${msg} Bitte unten die Dateien herunterladen.`);
    return direct;
  }

  async function addFiles(files) {
    if (busy || !files.length) return;
    busy = true;
    $('zb-state').textContent = 'Bilder werden vorbereitet …';
    let added = 0;
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          A.toast(`„${file.name}“ ist keine Bilddatei (WebP, JPG oder PNG).`, 'err');
          continue;
        }
        let conv;
        try {
          conv = await A.toWebp(await A.stableFile(file), { maxSize: 2600, quality: 0.9 });
        } catch {
          continue;   /* Meldung kam schon von toWebp */
        }
        let breite = 0;
        let hoehe = 0;
        try {
          const bmp = await createImageBitmap(conv.blob);
          breite = bmp.width;
          hoehe = bmp.height;
          bmp.close();
        } catch { /* ohne Masse */ }
        const path = `${DIR}zeit-${Date.now().toString(36)}${added}.${conv.ext}`;
        await A.saveFile(path, conv.blob);
        data.bilder.push({ bild: path, breite, hoehe, alt: '' });
        added++;
      }
      if (added) {
        await persist(added === 1 ? 'Bild hinzugefügt.' : `${added} Bilder hinzugefügt.`);
        A.log(`Gottesdienstzeiten: ${added === 1 ? 'Bild' : `${added} Bilder`} hinzugefügt`);
        render();
      }
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    } finally {
      busy = false;
      $('zb-state').textContent = '';
      $('zb-file').value = '';
    }
  }

  async function act(kind, i) {
    const b = data.bilder[i];
    if (!b) return;
    try {
      if (kind === 'del') {
        const ok = await A.confirmBox({
          title: 'Bild löschen?', html: `Bild ${i + 1} verschwindet von der Seite Gottesdienstzeiten.`, ok: 'Löschen', danger: true
        });
        if (!ok) return;
        data.bilder.splice(i, 1);
        await persist('Bild gelöscht.');
        try { await A.media.remove([b.bild]); } catch { /* bleibt liegen */ }
        A.log('Gottesdienstzeiten: Bild gelöscht');
      } else {
        const j = kind === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= data.bilder.length) return;
        [data.bilder[i], data.bilder[j]] = [data.bilder[j], data.bilder[i]];
        await persist('');
        A.log('Gottesdienstzeiten: Reihenfolge der Bilder geändert');
      }
      render();
      const sel = kind === 'del' ? null : `[data-act="${kind}"][data-i="${kind === 'up' ? i - 1 : i + 1}"]`;
      const el = sel && $('zb-list').querySelector(sel);
      if (el && !el.disabled) el.focus();
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
      load();
    }
  }

  A.start(async () => {
    A.wireDrop($('zb-drop'));
    $('zb-file').addEventListener('change', (ev) => addFiles([...ev.target.files]));
    $('zb-list').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (b) act(b.dataset.act, Number(b.dataset.i));
    });
    $('zb-list').addEventListener('change', async (ev) => {
      const input = ev.target.closest('[data-alt]');
      if (!input) return;
      const b = data.bilder[Number(input.dataset.alt)];
      if (!b) return;
      b.alt = clean(input.value);
      try { await persist('Gespeichert.'); } catch (err) { A.toast(`Speichern nicht möglich: ${err.message}`, 'err'); }
    });
    for (const id of ['zb-titel', 'zb-text']) {
      $(id).addEventListener('change', async () => {
        try { await persist('Gespeichert.'); } catch (err) { A.toast(`Speichern nicht möglich: ${err.message}`, 'err'); }
      });
    }
    A.folder.on((s) => { if (s === 'ok') load(); });
    await load();
  });
})();
