/* ============================================================
   Augustinerkirche Wien — admin-geschichte.js
   Zeittafel der Augustinerkirche pflegen (admin/geschichte.html), Quelle ist data/geschichte.json:
   {eintraege: [{jahr, text}]}. Die Website zeigt sie unter Augustinerkirche → Geschichtliches
   (js/gemeinsam/inhalte.js); die Texte werden mit dem Wörterbuch (js/gemeinsam/sprache.js) übersetzt.
   Benoetigt js/gemeinsam/hochaemter-data.js und js/admin/admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { $ } = A;
  const PATH = 'data/geschichte.json';
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  let list = null;
  let snap = '';

  const mark = () => {
    const el = $('gs-state');
    el.textContent = A.snapshot($('gs-form')) !== snap ? 'Noch nicht gespeichert' : '';
    el.classList.toggle('is-dirty', !!el.textContent);
  };

  async function load() {
    let d = null;
    try {
      d = await A.readJSON(PATH);
    } catch (e) {
      if (!(e && (e.status === 404 || e.name === 'NotFoundError'))) {
        A.toast(`Die Zeittafel konnte nicht geladen werden (${e.message}).`, 'err');
        return;
      }
    }
    const items = (d && Array.isArray(d.eintraege) ? d.eintraege : []).map((e) => ({ jahr: e.jahr || '', text: e.text || '' }));
    list.set(items.length ? items : [{}]);
    snap = A.snapshot($('gs-form'));
    $('gs-state').textContent = '';
    $('gs-state').classList.remove('is-dirty');
  }

  async function save(ev) {
    ev.preventDefault();
    const form = $('gs-form');
    A.clearErrors(form);
    const rows = list.values();
    const inputs = Array.from(form.querySelectorAll('#gs-list .adm-list-row'));
    const errors = [];
    rows.forEach((r, i) => {
      if (!clean(r.jahr) && !clean(r.text)) return;
      if (!clean(r.jahr)) errors.push([inputs[i].querySelector('[data-key="jahr"]'), 'Bitte die Jahreszahl eintragen.']);
      else if (!clean(r.text)) errors.push([inputs[i].querySelector('[data-key="text"]'), 'Bitte den Text eintragen oder die Zeile entfernen.']);
    });
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }
    const next = { eintraege: rows.filter((r) => clean(r.jahr) && clean(r.text)).map((r) => ({ jahr: clean(r.jahr), text: clean(r.text) })) };
    const btn = $('gs-save');
    btn.disabled = true;
    try {
      const direct = await A.saveJSON(PATH, next);
      list.set(next.eintraege.length ? next.eintraege : [{}]);
      snap = A.snapshot(form);
      $('gs-state').textContent = direct ? 'Gespeichert.' : 'Übernommen, bitte unten herunterladen.';
      $('gs-state').classList.remove('is-dirty');
      A.toast(direct ? `${next.eintraege.length} Einträge gespeichert.` : 'Übernommen. Bitte unten die Datei herunterladen.');
      A.log('Geschichte (Zeittafel) geändert');
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  A.start(async () => {
    list = A.listEditor($('gs-list'), {
      fields: [
        { key: 'jahr', label: 'Jahr', placeholder: 'z. B. 1327' },
        { key: 'text', label: 'Text', placeholder: 'z. B. Friedrich der Schöne stiftet das Augustinerkloster.' }
      ],
      addLabel: 'Weiterer Eintrag', rowLabel: 'Eintrag', labelFirst: true
    });
    $('gs-form').addEventListener('submit', save);
    $('gs-form').addEventListener('input', mark);
    $('gs-form').addEventListener('change', mark);
    A.guard(() => A.snapshot($('gs-form')) !== snap);
    A.folder.on((state) => { if (state === 'ok' && A.snapshot($('gs-form')) === snap) load(); });
    await load();
  });
})();
