/* ============================================================
   Augustinerkirche Wien — admin-gottesdienste.js
   Gottesdienste pflegen (admin/gottesdienste.html):
   - Wochenplan aus data/gottesdienste.json: Termine anlegen,
     bearbeiten, loeschen; je Termin, ob er auch unter
     "Liturgie-Zeiten" erscheint und ob er hervorgehoben wird,
     und in welchen Monaten er gilt (von/bis, z. B. September bis Juni).
     Der Wochenplan erscheint auch im Kalender.
   - Ferien, Pausen und Ausfaelle gibt es hier nicht mehr: ein Gottesdienst bekommt seinen
     genauen Zeitraum (datumVon bis datumBis) direkt im Termin. Eintraege "ferien" und "entfaellt"
     in der Datei bleiben beim Speichern unveraendert erhalten.
   Benoetigt js/gemeinsam/hochaemter-data.js und js/admin/admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { $, esc, icon } = A;
  const PATH = 'data/gottesdienste.json';
  const DAYS = { so: 'Sonntag', mo: 'Montag', di: 'Dienstag', mi: 'Mittwoch', do: 'Donnerstag', fr: 'Freitag', sa: 'Samstag' };
  const ORDER = Object.keys(DAYS);
  const keyOf = (t) => t.zeit || `${t.nach || '99:99'}~`;
  const timeText = (t) => t.zeit || 'anschl.';
  /* Anzeige von Montag an (ORDER bleibt Sonntag zuerst, wie getDay()) */
  const FROM_MONDAY = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
  const byDay = (a, b) => FROM_MONDAY.indexOf(a.tag) - FROM_MONDAY.indexOf(b.tag) || keyOf(a).localeCompare(keyOf(b));
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const MONTHS = A.HD.MONTHS;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const season = (t) => [t.datumVon && t.datumBis ? `${A.fmtShort(t.datumVon)} bis ${A.fmtShort(t.datumBis)}` : t.datumVon ? `ab ${A.fmtShort(t.datumVon)}` : t.datumBis ? `bis ${A.fmtShort(t.datumBis)}` : '', t.von && t.bis ? `${MONTHS[t.von - 1]} bis ${MONTHS[t.bis - 1]}` : ''].filter(Boolean).join(', ');
  /* Alle Teile, die der Wochenplan und die uebrigen Eintraege der Datei gemeinsam speichern */
  const payload = (over = {}) => ({ termine, ...(ferien.length ? { ferien } : {}), ...(ausfaelle.length ? { entfaellt: ausfaelle } : {}), ...over });

  let termine = [];
  let ausfaelle = [];
  let ferien = [];
  let editIndex = -1;
  let snap = '';

  /* ---------- Wochenplan ---------- */
  function render() {
    if (!termine.length) {
      $('gd-list').innerHTML = '<div class="adm-empty"><p class="adm-empty-title">Noch keine Termine</p>' +
        `<p>Lege den ersten Gottesdienst der Woche an.</p><button type="button" class="btn btn-gold" data-act="new">${icon('plus')}Neuer Termin</button></div>`;
      return;
    }
    $('gd-list').innerHTML = '<ul class="adm-rows">' + termine.map((t, i) =>
      `<li class="adm-row" data-key="${esc(`${t.tag}-${keyOf(t)}-${t.name}`)}">` +
        `<button type="button" class="adm-row-open" data-act="edit" data-i="${i}">` +
          `<span class="adm-date"><span class="adm-day">${esc(DAYS[t.tag].slice(0, 2))}</span><span class="adm-wd">${esc(DAYS[t.tag])}</span></span>` +
          '<span class="adm-row-body">' +
            `<span class="adm-row-title">${t.hervorheben ? '<span class="gd-dot"></span>' : ''}${esc(t.name)}</span>` +
            (t.hinweis ? `<span class="adm-row-meta">${esc(t.hinweis)}</span>` : '') +
            (season(t) ? `<span class="adm-row-meta">Im Kalender nur ${esc(season(t))}</span>` : '') +
            `<span class="adm-chip${t.liturgie || t.art ? '' : ' past'}">${t.liturgie ? 'Liturgie-Zeiten und Kalender' : t.art === 'ohne' ? 'Im Kalender, ohne Kategorie' : t.art === 'tagzeit' ? 'Im Kalender als Tagzeitenliturgie' : t.art ? 'Im Kalender als Veranstaltung' : 'Nicht im Kalender'}</span>` +
          '</span>' +
          `<span class="adm-row-time">${esc(timeText(t))}</span>` +
        '</button>' +
        '<div class="adm-row-actions">' +
          `<button type="button" class="adm-act danger" data-act="del" data-i="${i}" aria-label="Löschen: ${esc(`${DAYS[t.tag]} ${timeText(t)} ${t.name}`)}">${icon('trash')}Löschen</button>` +
        '</div></li>'
    ).join('') + '</ul>';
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
      const d = (await A.readJSON(PATH));
      termine = (d.termine || []).sort(byDay);
      ausfaelle = (d.entfaellt || []).filter((a) => a && A.HD.isoDate(a.datum));
      ferien = (d.ferien || []).filter((f) => f && A.HD.isoDate(f.von) && A.HD.isoDate(f.bis));
    } catch (e) {
      $('gd-list').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Der Wochenplan konnte nicht geladen werden (${esc(e.message)}).</div></div>`;
      return;
    }
    render();
  }

  /* "Anschließend an": die Termine mit Uhrzeit am gewählten Wochentag */
  function fillNach(tag, selected) {
    const timed = termine.filter((x) => x.tag === tag && x.zeit);
    $('f-nach').innerHTML = timed.length
      ? timed.map((x) => `<option value="${esc(x.zeit)}">${esc(x.zeit)} Uhr · ${esc(x.name)}</option>`).join('')
      : '<option value="">(an diesem Tag gibt es noch keinen Termin mit Uhrzeit)</option>';
    const hochamt = timed.find((x) => /hochamt/i.test(x.name));
    $('f-nach').value = selected || (hochamt || timed[0] || {}).zeit || '';
  }
  function syncAnschl() {
    $('f-nach-field').hidden = !$('f-anschl').checked;
  }

  function openEditor(i) {
    const t = i >= 0 ? termine[i] : null;
    editIndex = i;
    const form = $('gd-form');
    form.reset();
    A.clearErrors(form);
    $('f-tag').value = t ? t.tag : 'so';
    $('f-zeit').value = t ? t.zeit : '18:30';
    $('f-anschl').checked = !!(t && t.anschliessend);
    fillNach(t ? t.tag : 'so', t && t.nach);
    syncAnschl();
    $('f-name').value = t ? t.name : 'Heilige Messe';
    $('f-hinweis').value = t ? t.hinweis : 'Augustinerkirche';
    $('f-seite').value = t && A.seiten.bekannt(t.seite) ? t.seite : '';
    $('f-dvon').value = t && t.datumVon ? t.datumVon : '';
    $('f-dbis').value = t && t.datumBis ? t.datumBis : '';
    $('f-von').value = t && t.von ? String(t.von) : '';
    $('f-bis').value = t && t.bis ? String(t.bis) : '';
    $('f-art').value = t && t.art === 'ohne' ? 'ohne' : '';
    $('f-liturgie').checked = t ? !!t.liturgie : true;
    $('f-hervorheben').checked = !!(t && t.hervorheben);
    $('gd-dlg-tag').textContent = t ? 'Termin bearbeiten' : 'Neuer Termin';
    $('gd-dlg-title').textContent = t ? `${DAYS[t.tag]}, ${t.zeit ? `${t.zeit} Uhr` : 'anschließend'}` : 'Neuer regelmäßiger Termin';
    $('gd-delete').hidden = !t;
    A.openDialog($('gd-dlg'), { isDirty: () => A.snapshot(form) !== snap });
    snap = A.snapshot(form);
  }

  async function store(next, note) {
    next.sort(byDay);
    const direct = await A.saveJSON(PATH, payload({ termine: next }));
    termine = next;
    render();
    A.toast(direct ? note : `${note} Bitte unten die Datei herunterladen.`);
    A.log(note);
  }

  async function save(ev) {
    ev.preventDefault();
    const form = $('gd-form');
    const anschl = $('f-anschl').checked;
    const t = {
      tag: $('f-tag').value, zeit: anschl ? '' : A.HD.isoTime($('f-zeit').value), name: clean($('f-name').value),
      hinweis: clean($('f-hinweis').value), liturgie: $('f-liturgie').checked, hervorheben: $('f-hervorheben').checked
    };
    if (anschl) Object.assign(t, { anschliessend: true, nach: $('f-nach').value });
    if ($('f-art').value) t.art = $('f-art').value;
    if ($('f-seite').value) t.seite = $('f-seite').value;
    const von = Number($('f-von').value);
    const bis = Number($('f-bis').value);
    if (von && bis) Object.assign(t, { von, bis });
    const dvon = A.HD.isoDate($('f-dvon').value);
    const dbis = A.HD.isoDate($('f-dbis').value);
    if (dvon) t.datumVon = dvon;
    if (dbis) t.datumBis = dbis;
    const errors = [];
    if (dvon && dbis && dbis < dvon) errors.push([$('f-dbis'), 'Das Ende liegt vor dem Anfang.']);
    if (!von !== !bis) errors.push([$(von ? 'f-bis' : 'f-von'), 'Bitte beide Monate wählen, oder beide leer lassen (das ganze Jahr).']);
    if (!anschl && !t.zeit) errors.push([$('f-zeit'), 'Bitte die Uhrzeit eintragen oder „anschließend“ wählen.']);
    if (anschl && !t.nach) errors.push([$('f-nach'), 'Lege zuerst den Termin mit Uhrzeit an, an den dieser anschließt.']);
    if (!t.name) errors.push([$('f-name'), 'Bitte eine Bezeichnung eintragen, z. B. Heilige Messe.']);
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }
    const next = termine.slice();
    if (editIndex >= 0) next[editIndex] = t;
    else next.push(t);
    try {
      await store(next, `Gespeichert: ${DAYS[t.tag]}, ${timeText(t)} · ${t.name}.`);
      $('gd-dlg').close();
      flash(`${t.tag}-${keyOf(t)}-${t.name}`);
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    }
  }

  async function remove(i) {
    const t = termine[i];
    const ok = await A.confirmBox({
      title: 'Termin löschen?',
      html: `<strong>${esc(DAYS[t.tag])}, ${esc(timeText(t))}</strong> · ${esc(t.name)}<br><br>Der Termin verschwindet aus dem Kalender und Wochenplan der Website.`,
      ok: 'Löschen', danger: true
    });
    if (!ok) return false;
    try {
      await store(termine.filter((x) => x !== t), `Gelöscht: ${DAYS[t.tag]}, ${timeText(t)} · ${t.name}.`);
      return true;
    } catch (err) {
      A.toast(`Löschen nicht möglich: ${err.message}`, 'err');
      return false;
    }
  }

  /* ---------- Start ---------- */
  A.start(async () => {
    const months = (first) => `<option value="">${first}</option>` + MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
    $('f-von').innerHTML = months('Das ganze Jahr');
    $('f-bis').innerHTML = months('Das ganze Jahr');
    $('f-anschl').addEventListener('change', syncAnschl);
    $('f-tag').addEventListener('change', () => fillNach($('f-tag').value));
    $('gd-new').addEventListener('click', () => openEditor(-1));
    $('f-seite').innerHTML = A.seiten.options();
    $('gd-form').addEventListener('submit', save);
    $('gd-delete').addEventListener('click', async () => {
      if (editIndex >= 0 && await remove(editIndex)) $('gd-dlg').close();
    });
    $('gd-list').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'edit') openEditor(Number(b.dataset.i));
      if (b.dataset.act === 'del') remove(Number(b.dataset.i));
      if (b.dataset.act === 'new') openEditor(-1);
    });
    A.guard(() => $('gd-dlg').open && A.snapshot($('gd-form')) !== snap);
    A.folder.on((state) => { if (state === 'ok') load(); });

    await load();
    if (new URLSearchParams(location.search).has('neu')) {
      openEditor(-1);
      history.replaceState(null, '', location.pathname);
    }
  });
})();
