/* ============================================================
   Augustinerkirche Wien — admin-aspersdorf-gottesdienste.js
   Feste Gottesdienstzeiten der Pfarre Aspersdorf pflegen (admin/aspersdorf-gottesdienste.html),
   im selben Aufbau wie die Gottesdienstzeiten der Augustinerkirche: Liste "Jede Woche",
   Bearbeiten im Fenster. Quelle ist data/aspersdorf-gottesdienste.json:
     {regelmaessig: [{tag, zeit, name, hinweis, rhythmus?, pause?}], termine: [...], details, licht, zeitraum}
   Je Gottesdienst: Wochentag, Uhrzeit und wann er stattfindet (jede Woche, 1./3. im Monat, Sommerpause). Ausfaelle und besondere Termine stehen nicht hier, sondern im
   Wochenkalender (admin/aspersdorf-wochenkalender.html) und unter Termine (aspersdorf-termine.html).
   Alte Eintraege mit rhythmus/pause (z. B. "1. im Monat") bleiben beim Bearbeiten erhalten.
   termine, details, licht und zeitraum (Monatsblatt) bleiben beim Speichern unveraendert.
   Fehlt die Datei, gilt die Tabelle aus pages/aspersdorf.html (VORGABE).
   Benoetigt hochaemter-data.js, aspersdorf-daten.js und admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const AD = window.AspersdorfDaten;
  const { $, esc, icon } = A;
  const PATH = 'data/aspersdorf-gottesdienste.json';
  const DAYS = { so: 'Sonntag', mo: 'Montag', di: 'Dienstag', mi: 'Mittwoch', do: 'Donnerstag', fr: 'Freitag', sa: 'Samstag' };
  const FROM_MONDAY = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
  const VORGABE = [
    { tag: 'so', zeit: '08:30', name: 'Heilige Messe', hinweis: 'Pfarrkirche St. Georg, Aspersdorf' },
    { tag: 'mi', zeit: '17:30', name: 'Beichtgelegenheit', hinweis: 'vor den Werktags- und Vorabendmessen' },
    { tag: 'mi', zeit: '18:00', name: 'Heilige Messe', hinweis: 'monatlich, außer Juli/August — abwechselnd in Wieselsfeld' },
    { tag: 'sa', zeit: '18:00', name: 'Vorabendmesse', hinweis: 'in der Regel 1. und 3. Samstag im Monat, anstelle der Sonntagsmesse' }
  ];

  /* Wann ein Gottesdienst im Kalender steht (js/gemeinsam/aspersdorf-daten.js) */
  const RHYTHMEN = [['', 'jede Woche'], ['1', 'nur am 1. im Monat'], ['2', 'nur am 2. im Monat'], ['3', 'nur am 3. im Monat'], ['4', 'nur am 4. im Monat'],
    ['L', 'nur am letzten im Monat'], ['1,3', 'am 1. und 3. im Monat'], ['2,4', 'am 2. und 4. im Monat']];
  const PAUSEN = [['', 'keine'], ['7,8', 'Juli und August'], ['8', 'August'], ['7', 'Juli']];
  const pauseKey = (t) => (Array.isArray(t.pause) ? t.pause.join(',') : String(t.pause || ''));
  const opts = (list, sel) => list.map(([v, n]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${n}</option>`).join('');

  let liste = [];
  let neu = false;        /* true = Datei gibt es noch nicht */
  let editIndex = -1;
  let snap = '';

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const byDay = (a, b) => FROM_MONDAY.indexOf(a.tag) - FROM_MONDAY.indexOf(b.tag) || String(a.zeit).localeCompare(String(b.zeit));
  const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

  function render() {
    if (!liste.length) {
      $('ag-list').innerHTML = '<div class="adm-empty"><p class="adm-empty-title">Noch keine Termine</p>' +
        `<p>Legen Sie den ersten Gottesdienst der Woche an.</p><button type="button" class="btn btn-gold" data-act="new">${icon('plus')}Neuer Termin</button></div>`;
      return;
    }
    $('ag-list').innerHTML = (neu ? '<p class="adm-hint">Noch nicht gespeichert: so steht es derzeit auf der Website. Mit dem ersten Speichern wird daraus die Liste.</p>' : '') +
      '<ul class="adm-rows">' + liste.map((t, i) => {
        const rh = AD ? AD.rhythmusText(t) : '';
        return `<li class="adm-row" data-key="${esc(`${t.tag}-${t.zeit}-${t.name}`)}">` +
          `<button type="button" class="adm-row-open" data-act="edit" data-i="${i}">` +
            `<span class="adm-date"><span class="adm-day">${esc(DAYS[t.tag].slice(0, 2))}</span><span class="adm-wd">${esc(DAYS[t.tag])}</span></span>` +
            '<span class="adm-row-body">' +
              `<span class="adm-row-title">${esc(t.name)}</span>` +
              (t.hinweis ? `<span class="adm-row-meta">${esc(t.hinweis)}</span>` : '') +
              (rh ? `<span class="adm-row-meta">${esc(rh)}</span>` : '') +
            '</span>' +
            `<span class="adm-row-time">${esc(t.zeit)}</span>` +
          '</button>' +
          '<div class="adm-row-actions">' +
            `<button type="button" class="adm-act danger" data-act="del" data-i="${i}" aria-label="Löschen: ${esc(`${DAYS[t.tag]} ${t.zeit} ${t.name}`)}">${icon('trash')}Löschen</button>` +
          '</div></li>';
      }).join('') + '</ul>';
  }

  function flash(key) {
    const row = document.querySelector(`.adm-row[data-key="${CSS.escape(key)}"]`);
    if (!row) return;
    row.classList.add('flash');
    row.scrollIntoView({ block: 'nearest' });
    row.querySelector('.adm-row-open').focus({ preventScroll: true });
  }

  async function load() {
    try {
      const d = await A.readJSON(PATH);
      if (!d || typeof d !== 'object') throw new Error('unerwarteter Inhalt');
      neu = false;
      liste = (Array.isArray(d.regelmaessig) ? d.regelmaessig : []).filter((t) => t && DAYS[t.tag]).sort(byDay);
    } catch (e) {
      if (e && (e.status === 404 || e.name === 'NotFoundError')) {
        neu = true;
        liste = VORGABE.slice();
      } else {
        $('ag-list').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Die Gottesdienstzeiten konnten nicht geladen werden (${esc(e.message)}).</div></div>`;
        return;
      }
    }
    render();
  }

  /* Speichern: termine, details und licht aus der Datei, wie sie jetzt ist, uebernehmen */
  async function store(next, note) {
    let jetzt = {};
    try { jetzt = (await A.readJSON(PATH)) || {}; } catch { /* Datei gibt es noch nicht */ }
    next.sort(byDay);
    const direct = await A.saveJSON(PATH, { ...jetzt, regelmaessig: next, termine: Array.isArray(jetzt.termine) ? jetzt.termine : [] });
    liste = next;
    neu = false;
    render();
    A.toast(direct ? note : `${note} Bitte unten die Datei herunterladen.`);
    A.log(`Aspersdorf Gottesdienstzeiten: ${note}`);
  }

  function openEditor(i) {
    const t = i >= 0 ? liste[i] : null;
    editIndex = i;
    const form = $('ag-form');
    form.reset();
    A.clearErrors(form);
    $('f-tag').value = t ? t.tag : 'so';
    $('f-zeit').value = t ? t.zeit : '';
    $('f-name').value = t ? t.name : '';
    $('f-hinweis').value = t ? t.hinweis || '' : '';
    $('f-art').value = t && t.art === 'veranstaltung' ? 'veranstaltung' : '';
    $('f-dvon').value = t && t.datumVon ? t.datumVon : '';
    $('f-dbis').value = t && t.datumBis ? t.datumBis : '';
    const rh = t ? String(t.rhythmus || '') : '';
    $('f-rhythmus').innerHTML = opts(RHYTHMEN, rh) + (RHYTHMEN.some(([v]) => v === rh) ? '' : `<option value="${esc(rh)}" selected>${esc(rh)}</option>`);
    $('f-pause').innerHTML = opts(PAUSEN, t ? pauseKey(t) : '');
    $('ag-dlg-tag').textContent = t ? 'Termin ändern' : 'Neuer Termin';
    $('ag-dlg-title').textContent = t ? t.name : 'Regelmäßiger Termin';
    $('ag-delete').hidden = !t;
    A.openDialog($('ag-dlg'), { isDirty: () => A.snapshot(form) !== snap });
    snap = A.snapshot(form);
  }

  async function save(ev) {
    ev.preventDefault();
    const form = $('ag-form');
    A.clearErrors(form);
    const name = clean($('f-name').value);
    const zeit = $('f-zeit').value;
    const errors = [];
    if (!name) errors.push([$('f-name'), 'Bitte eine Bezeichnung eintragen, z. B. Heilige Messe.']);
    if (!isTime(zeit)) errors.push([$('f-zeit'), 'Bitte die Uhrzeit angeben.']);
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }
    const dvon = A.HD.isoDate($('f-dvon').value);
    const dbis = A.HD.isoDate($('f-dbis').value);
    if (dvon && dbis && dbis < dvon) errors.push([$('f-dbis'), 'Das Ende liegt vor dem Anfang.']);
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }
    const rhythmus = $('f-rhythmus').value;
    const pause = $('f-pause').value;
    const t = {
      tag: $('f-tag').value, zeit, name, hinweis: clean($('f-hinweis').value),
      ...($('f-art').value ? { art: $('f-art').value } : {}),
      ...(dvon ? { datumVon: dvon } : {}),
      ...(dbis ? { datumBis: dbis } : {}),
      ...(rhythmus ? { rhythmus } : {}),
      ...(pause ? { pause: pause.split(',').map(Number) } : {})
    };
    const next = liste.slice();
    if (editIndex >= 0) next[editIndex] = t;
    else next.push(t);
    try {
      await store(next, `Gespeichert: ${DAYS[t.tag]} ${zeit} · ${name}.`);
      $('ag-dlg').close();
      flash(`${t.tag}-${t.zeit}-${t.name}`);
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    }
  }

  async function remove(i) {
    const t = liste[i];
    const ok = await A.confirmBox({
      title: 'Termin löschen?',
      html: `<strong>${esc(DAYS[t.tag])}, ${esc(t.zeit)} Uhr · ${esc(t.name)}</strong><br><br>Er steht danach nicht mehr im Kalender.`,
      ok: 'Löschen', danger: true
    });
    if (!ok) return;
    try {
      await store(liste.filter((_, k) => k !== i), `Gelöscht: ${DAYS[t.tag]} ${t.zeit} · ${t.name}.`);
      if ($('ag-dlg').open) $('ag-dlg').close();
    } catch (err) {
      A.toast(`Löschen nicht möglich: ${err.message}`, 'err');
    }
  }

  A.start(async () => {
    $('ag-new').addEventListener('click', () => openEditor(-1));
    $('ag-list').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'new') openEditor(-1);
      if (b.dataset.act === 'edit') openEditor(Number(b.dataset.i));
      if (b.dataset.act === 'del') remove(Number(b.dataset.i));
    });
    $('ag-delete').addEventListener('click', () => remove(editIndex));
    $('ag-form').addEventListener('submit', save);
    A.guard(() => $('ag-dlg').open && A.snapshot($('ag-form')) !== snap);
    A.folder.on((s) => { if (s === 'ok') load(); });
    await load();
  });
})();
