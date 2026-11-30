/* ============================================================
   Augustinerkirche Wien — admin-termine.js
   Eigene Termine pflegen (admin/termine.html), Quelle ist
   data/termine.json (Kalender pages/kalender.html).
   - Liste der kommenden oder vergangenen Termine, Suche
   - Anlegen, Bearbeiten, Kopieren, Löschen
   Hochämter und Runden-Termine werden hier nicht gepflegt, sie
   kommen aus ihren eigenen Werkzeugen in den Kalender.
   Benoetigt js/gemeinsam/hochaemter-data.js und js/admin/admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { HD, $, esc, icon } = A;
  /* Dieselbe Verwaltung fuer die Augustinerkirche (data/termine.json) und fuer Aspersdorf
     (admin/aspersdorf-termine.html mit data-termine="data/aspersdorf-termine.json" und data-asp am <body>):
     dort kommt der Haken "Gottesdienst entfaellt" dazu, und Termine der alten Liste in
     data/aspersdorf-gottesdienste.json lassen sich uebernehmen. */
  const PATH = document.body.dataset.termine || 'data/termine.json';
  const ASP = document.body.hasAttribute('data-asp');
  const OLD_PATH = 'data/aspersdorf-gottesdienste.json';

  let termine = [];
  let when = 'kommend';
  let query = '';
  let editIndex = -1;     /* -1 = neuer Termin */
  let snap = '';

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  /* Beschreibung: Zeilenumbrueche und Absaetze behalten, sonst Leerraum zusammenziehen */
  const cleanText = A.HD.cleanLines;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const sortKey = (t) => `${t.datum}${t.zeit || '99'}`;
  const byDate = (a, b) => sortKey(a).localeCompare(sortKey(b));
  /* Ein Termin ist vorbei, wenn sein letzter Tag vor heute liegt */
  const isPast = (t) => (t.wdh ? (t.wdhBis || '9999-12-31') : (t.bis || t.datum)) < A.isoToday();
  const NAMES = { 1: '1.', 2: '2.', 3: '3.', 4: '4.', 5: '5.', L: 'letzten' };
  /* Wiederholung in Worten: "jeden Sonntag", "jeden 1. und 3. Sonntag im Monat" */
  function wdhText(t) {
    const r = String(t.wdh || '');
    if (!r) return '';
    const tag = HD.WEEKDAYS[HD.dateFromIso(t.datum).getDay()];
    if (r === 'woche') return `jeden ${tag}`;
    const n = r.split(',').map((x) => NAMES[x]).filter(Boolean);
    return `jeden ${n.length > 1 ? `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}` : n[0]} ${tag} im Monat`;
  }
  const keyOf = (t) => `${t.datum}-${HD.slug(t.titel, 40)}`;

  /* Adresse pruefen: Seite dieser Website (pages/…) oder https-Adresse */
  function webAddress(value) {
    let v = clean(value);
    if (!v) return '';
    if (/^(pages\/|index\.html)/.test(v)) return HD.safeUrl(v, '../') ? v : null;
    if (!/^[a-z][a-z\d+.-]*:/i.test(v)) v = `https://${v.replace(/^\/+/, '')}`;
    return HD.safeUrl(v) && /^https?:\/\/[^/\s]+\.[^/\s]+/i.test(v) ? v : null;
  }

  /* Link: eine Seite dieser Website aus der Liste, oder "Andere Website …" mit eigener Adresse */
  const ANDERE = '__andere';
  function syncLink() {
    const on = $('f-seite').value === ANDERE;
    $('f-link').hidden = !on;
    if (on && !$('f-link').value) $('f-link').focus();
  }
  function setLink(v) {
    const known = A.seiten.bekannt(v);
    $('f-seite').value = known ? v : v ? ANDERE : '';
    $('f-link').value = known ? '' : v;
    $('f-link').hidden = $('f-seite').value !== ANDERE;
  }

  /* ---------- Laden und Liste ---------- */
  async function load() {
    try {
      const data = (await A.readJSON(PATH));
      if (!data || !Array.isArray(data.termine)) throw new Error('unerwarteter Inhalt');
      termine = data.termine.filter((t) => HD.isoDate(t.datum)).sort(byDate);
    } catch (e) {
      /* Aspersdorf: die neue Datei entsteht beim ersten Speichern */
      if (ASP && e && (e.status === 404 || e.name === 'NotFoundError')) {
        termine = [];
      } else {
        $('tm-list').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Die Datei <code>${PATH}</code> konnte nicht geladen werden (${esc(e.message)}).</div></div>`;
        return;
      }
    }
    render();
    checkOld();
  }

  function rowHTML(t, i) {
    const dt = HD.dateFromIso(t.datum);
    const time = t.zeit ? `${t.zeit}${t.ende ? ` – ${t.ende}` : ''}` : t.anschliessend ? `anschl. ${t.nach || ''}`.trim() : '';
    const meta = [t.entfaellt ? 'entfällt' : '', t.art, wdhText(t), t.woche === false ? 'nicht im Wochenkalender' : '', t.bis && t.bis > t.datum ? `bis ${A.fmtDate(t.bis)}` : '', t.ort].filter(Boolean).join(' · ');
    return `<li class="adm-row" data-key="${esc(keyOf(t))}">` +
      `<button type="button" class="adm-row-open" data-i="${i}">` +
        (t.wdh
          /* Regelmäßig: Wochentag statt Datum */
          ? `<span class="adm-date"><span class="adm-day">${esc(HD.WEEKDAYS[dt.getDay()].slice(0, 2))}</span><span class="adm-wd">${t.wdh === 'woche' ? 'jede Woche' : 'monatlich'}</span></span>`
          : `<span class="adm-date"><span class="adm-day">${dt.getDate()}</span><span class="adm-wd">${esc(HD.MONTHS_SHORT[dt.getMonth()])} ${dt.getFullYear()}</span></span>`) +
        '<span class="adm-row-body">' +
          `<span class="adm-row-title">${t.entfaellt ? `<s>${esc(t.titel)}</s>` : esc(t.titel)}</span>` +
          `<span class="adm-row-meta">${esc(HD.WEEKDAYS[dt.getDay()])}${meta ? ` · ${esc(meta)}` : ''}</span>` +
          (t.text ? `<span class="adm-row-people">${esc(t.text)}</span>` : '') +
        '</span>' +
        `<span class="adm-row-time">${esc(time)}</span>` +
      '</button>' +
      '<div class="adm-row-actions">' +
        `<button type="button" class="adm-act icon" data-act="edit" data-i="${i}" aria-label="Bearbeiten: ${esc(t.titel)}" title="Bearbeiten">${icon('edit')}</button>` +
        `<button type="button" class="adm-act icon" data-act="dup" data-i="${i}" aria-label="Duplizieren: ${esc(t.titel)}" title="Duplizieren">${icon('copy')}</button>` +
        `<button type="button" class="adm-act icon danger" data-act="del" data-i="${i}" aria-label="Löschen: ${esc(t.titel)}" title="Löschen">${icon('trash')}</button>` +
      '</div></li>';
  }

  function render() {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = termine.map((t, i) => ({ t, i }))
      .filter(({ t }) => (when === 'vergangen') === isPast(t))
      .filter(({ t }) => words.every((w) => `${t.titel} ${t.art} ${t.ort} ${t.text} ${A.fmtDate(t.datum)}`.toLowerCase().includes(w)));
    /* Vergangene: neueste zuerst */
    if (when === 'vergangen') list = list.reverse();
    $('tm-count').textContent = `${plural(list.length, when === 'vergangen' ? 'vergangener Termin' : 'kommender Termin', when === 'vergangen' ? 'vergangene Termine' : 'kommende Termine')}` +
      `${words.length ? ` · Suche „${query.trim()}“` : ''}`;
    if (list.length) {
      /* Zwei Gruppen: Regelmäßige (mit Wiederholung) und Einmalige */
      const gruppe = (titel, items) => (items.length
        ? `<h3 class="adm-group-title">${titel} <small>${plural(items.length, 'Termin', 'Termine')}</small></h3>` +
          `<ul class="adm-rows">${items.map(({ t, i }) => rowHTML(t, i)).join('')}</ul>`
        : '');
      /* Regelmäßige nach Art einsortiert (Hochamt, Gottesdienst, … je eigene Gruppe), Wochentag-Reihenfolge Mo–So */
      const wdOrder = (t) => (HD.dateFromIso(t.datum).getDay() + 6) % 7;
      const regel = list.filter(({ t }) => t.wdh).sort((a, b) => wdOrder(a.t) - wdOrder(b.t) || String(a.t.zeit || '').localeCompare(String(b.t.zeit || '')));
      const arten = [...new Set(regel.map(({ t }) => t.art || 'Sonstiges'))]
        .sort((a, b) => (['Hochamt', 'Gottesdienst'].indexOf(b) + 1) - (['Hochamt', 'Gottesdienst'].indexOf(a) + 1) || a.localeCompare(b));
      const regelHtml = arten.length > 1
        ? arten.map((art) => gruppe(`Regelmäßig · ${esc(art)}`, regel.filter(({ t }) => (t.art || 'Sonstiges') === art))).join('')
        : gruppe('Regelmäßig', regel);
      $('tm-list').innerHTML = regelHtml + gruppe('Einmalig', list.filter(({ t }) => !t.wdh));
      return;
    }
    $('tm-list').innerHTML = words.length
      ? '<div class="adm-empty"><p class="adm-empty-title">Nichts gefunden</p><p>Bitte die Suche ändern.</p>' +
        '<button type="button" class="btn btn-quiet" data-clear>Suche löschen</button></div>'
      : when === 'vergangen'
        ? '<div class="adm-empty"><p class="adm-empty-title">Keine vergangenen Termine</p><p>Hier erscheinen Termine, sobald sie vorbei sind.</p></div>'
        : '<div class="adm-empty"><p class="adm-empty-title">Noch keine kommenden Termine</p>' +
          '<p>Ausflüge, Feste und Vorträge, die hier eingetragen werden, erscheinen im Kalender. Hochämter und Runden stehen dort schon von selbst.</p>' +
          `<button type="button" class="btn btn-gold" data-new>${icon('plus')}Ersten Termin eintragen</button></div>`;
  }

  function flash(t) {
    const row = document.querySelector(`.adm-row[data-key="${CSS.escape(keyOf(t))}"]`);
    if (!row) return;
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
    row.scrollIntoView({ block: 'nearest' });
    const btn = row.querySelector('button');
    if (btn) btn.focus({ preventScroll: true });
  }

  /* ---------- Fenster ---------- */
  function fill(t) {
    $('f-date').value = t ? t.datum : '';
    $('f-bis').value = t ? t.bis || '' : '';
    $('f-time').value = t ? t.zeit || '' : '';
    if ($('f-anschl')) {
      $('f-anschl').checked = !!(t && t.anschliessend && !t.zeit);
      fillNach(t && t.anschliessend ? t.nach || '' : '', t);
    }
    $('f-end').value = t ? t.ende || '' : '';
    if (nextDayHint) nextDayHint();
    $('f-art').value = t ? t.art || 'Sonstiges' : 'Ausflug';
    $('f-ort').value = t ? t.ort || '' : '';
    $('f-title').value = t ? t.titel : '';
    $('f-text').value = t ? t.text || '' : '';
    setLink(t ? t.link || '' : '');
    $('f-woche').checked = !t || t.woche !== false;
    if (ASP && $('f-off')) $('f-off').checked = !!t && !!t.entfaellt;
    const r = t ? String(t.wdh || '') : '';
    $('f-wdh').value = !r ? '' : r === 'woche' ? 'woche' : 'monat';
    $('f-wdh-bis').value = t ? t.wdhBis || '' : '';
    document.querySelectorAll('#f-wdh-n-wrap [data-n]').forEach((c) => { c.checked = r !== 'woche' && r.split(',').includes(c.dataset.n); });
    syncWdh();
    syncAnschl();
  }
  /* Termine des gewählten Tages mit Uhrzeit (Hochamt, Gottesdienste, Veranstaltungen …) zur Auswahl */
  let kalender = [];
  function fillNach(selected, self) {
    const sel = $('f-nach');
    const d = HD.isoDate($('f-date').value);
    const seen = new Set();
    const opts = kalender.filter((it) => d && it.date === d && it.time && !(self && it.src === 'termin' && it.title === self.titel && it.time === self.zeit))
      .filter((it) => { const k = `${it.time} ${it.title}`; return !seen.has(k) && seen.add(k); })
      .sort((a, b) => a.time.localeCompare(b.time));
    const html = opts.map((it) => `<option value="${esc(it.time)}">${esc(it.time)} Uhr · ${esc(it.title)}</option>`);
    if (selected && !opts.some((it) => it.time === selected)) html.unshift(`<option value="${esc(selected)}">${esc(selected)} Uhr</option>`);
    sel.innerHTML = html.length ? html.join('') : `<option value="">${d ? '(an diesem Tag gibt es keinen Termin mit Uhrzeit)' : '(bitte zuerst das Datum wählen)'}</option>`;
    const hochamt = opts.find((it) => it.group === 'hochamt');
    sel.value = selected || (hochamt || opts[0] || {}).time || '';
  }
  async function loadKalender() {
    if (ASP || !window.KalenderDaten) return;
    try {
      window.KalenderDaten.refresh('../');
      kalender = await window.KalenderDaten.load('../', { all: true });
    } catch { kalender = []; }
  }
  function syncAnschl() {
    if (!$('f-anschl')) return;
    const on = $('f-anschl').checked;
    $('f-nach-field').hidden = !on;
    $('f-time-field').hidden = on;
    $('f-end-field').hidden = on;
  }
  function syncWdh() {
    const v = $('f-wdh').value;
    $('f-wdh-bis-wrap').hidden = !v;
    $('f-wdh-n-wrap').hidden = v !== 'monat';
  }

  /* Weitere Tage: derselbe Termin an mehreren Tagen auf einmal (je Tag ein Eintrag) */
  function addMore(value = '') {
    const row = document.createElement('div');
    row.className = 'tm-more-row';
    row.innerHTML = '<input class="adm-input" type="date" data-more aria-label="Weiterer Tag"/>' +
      `<button type="button" class="adm-act danger" data-more-del aria-label="Diesen Tag entfernen">${icon('close')}</button>`;
    row.querySelector('input').value = value;
    $('f-more').append(row);
    return row.querySelector('input');
  }

  let nextDayHint = null;
  function openEditor(i, copyOf) {
    const t = i >= 0 ? termine[i] : null;
    editIndex = i;
    const form = $('tm-form');
    form.reset();
    A.clearErrors(form);
    fill(t || copyOf || null);
    $('f-more').innerHTML = '';
    if (copyOf) {
      /* Kopie: neues Datum waehlen lassen */
      $('f-date').value = '';
      $('f-bis').value = '';
      if (nextDayHint) nextDayHint();
      if ($('f-anschl')) fillNach('', null);
    }
    $('tm-dlg-tag').textContent = t ? 'Bearbeiten' : copyOf ? 'Kopie' : 'Neuer Termin';
    $('tm-dlg-title').textContent = t ? t.titel : copyOf ? `${copyOf.titel} (neues Datum)` : 'Neuer Termin';
    $('tm-delete').hidden = !t;
    $('tm-copy').hidden = !t;
    if (!$('tm-dlg').open) A.openDialog($('tm-dlg'), { isDirty: () => A.snapshot(form) !== snap });
    snap = copyOf ? '' : A.snapshot(form);
    (copyOf ? $('f-date') : $('f-title')).focus();
  }

  async function persist(next) {
    next.sort(byDate);
    const direct = await A.saveFile(PATH, JSON.stringify({ termine: next }, null, 2) + '\n');
    termine = next;
    return direct;
  }

  /* Aspersdorf: Die Angaben des Monatsblatts (Intention, Lektoren …) haengen am Schluessel
     "Datum Uhrzeit Titel" (details in data/aspersdorf-gottesdienste.json, siehe aspersdorf-daten.js).
     Aendert sich einer davon bei einem einzelnen Termin, wandern die Angaben mit, statt verloren zu gehen. */
  async function moveDetails(old, termin) {
    if (old.wdh || termin.wdh) return;
    const keyOf = (t) => `${t.datum} ${HD.isoTime(t.zeit) || '--:--'} ${clean(t.titel)}`;
    const from = keyOf(old);
    const to = keyOf(termin);
    if (from === to) return;
    try {
      const f = await A.readJSON(OLD_PATH);
      const all = f && f.details && typeof f.details === 'object' ? f.details : null;
      if (!all || !all[from] || all[to]) return;
      const details = { ...all, [to]: all[from] };
      delete details[from];
      await A.saveJSON(OLD_PATH, { ...f, details });
    } catch (err) {
      A.toast(`Termin gespeichert, aber Intention und Angaben des Monatsblatts nicht übertragen: ${err.message}`, 'err');
    }
  }

  async function save(ev) {
    ev.preventDefault();
    const form = $('tm-form');
    const datum = HD.isoDate($('f-date').value);
    const bis = HD.isoDate($('f-bis').value);
    const anschl = !!$('f-anschl') && $('f-anschl').checked;
    const nach = anschl ? HD.isoTime($('f-nach').value) : '';
    const zeit = anschl ? '' : HD.isoTime($('f-time').value);
    const ende = anschl ? '' : HD.isoTime($('f-end').value);
    const titel = clean($('f-title').value);
    const andere = $('f-seite').value === ANDERE;
    const link = andere ? webAddress($('f-link').value) : $('f-seite').value;
    const errors = [];
    if (!datum) errors.push([$('f-date'), 'Bitte das Datum wählen.']);
    if (datum && bis && bis < datum) errors.push([$('f-bis'), 'Das Enddatum liegt vor dem Datum.']);
    if (anschl && !nach) errors.push([$('f-nach'), 'Bitte die Uhrzeit des Termins eintragen, an den dieser anschließt.']);
    if (ende && !zeit) errors.push([$('f-time'), 'Bitte auch den Beginn eintragen.']);
    else if (ende && !bis && A.endCheck(zeit, ende)) errors.push([$('f-end'), A.endCheck(zeit, ende)]);
    if (!clean($('f-art').value)) errors.push([$('f-art'), 'Bitte eine Art wählen oder eintragen.']);
    if (!titel) errors.push([$('f-title'), 'Bitte einen Titel eintragen.']);
    if (andere && !link && link !== null) errors.push([$('f-link'), 'Bitte die Adresse der Website eintragen, oder oben „– keiner –“ wählen.']);
    if (link === null) errors.push([$('f-link'), 'Diese Adresse sieht nicht richtig aus, z. B. www.beispiel.at oder pages/kalender.html.']);
    const wv = $('f-wdh').value;
    const ns = [...document.querySelectorAll('#f-wdh-n-wrap [data-n]')].filter((c) => c.checked).map((c) => c.dataset.n);
    const wdhBis = HD.isoDate($('f-wdh-bis').value);
    if (wv === 'monat' && !ns.length) errors.push([$('f-wdh'), 'Bitte ankreuzen, an welchem Wochentag im Monat (z. B. 1.).']);
    if (wv && wdhBis && datum && wdhBis < datum) errors.push([$('f-wdh-bis'), 'Das Ende der Wiederholung liegt vor dem Datum.']);
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }

    const termin = {
      datum, bis: !wv && bis && bis > datum ? bis : '', zeit, ende,
      ...(anschl ? { anschliessend: true, nach } : {}),
      art: clean($('f-art').value), titel, ort: clean($('f-ort').value),
      text: cleanText($('f-text').value), link: link || '',
      ...(wv ? { wdh: wv === 'woche' ? 'woche' : ['1', '2', '3', '4', '5', 'L'].filter((n) => ns.includes(n)).join(','), ...(wdhBis ? { wdhBis } : {}) } : {}),
      ...($('f-woche').checked ? {} : { woche: false }),
      ...(ASP && $('f-off') && $('f-off').checked ? { entfaellt: true } : {})
    };
    const old = editIndex >= 0 ? termine[editIndex] : null;
    const btn = $('tm-save');
    /* Weitere Tage: je Tag eine Kopie, ein Enddatum wandert mit */
    const more = [...new Set([...document.querySelectorAll('#f-more [data-more]')].map((i) => HD.isoDate(i.value)).filter((d) => d && d !== datum))];
    const span = termin.bis ? Math.round((HD.dateFromIso(termin.bis) - HD.dateFromIso(datum)) / 864e5) : 0;
    const extra = more.map((d) => {
      const bisD = span ? HD.dateFromIso(d) : null;
      if (bisD) bisD.setDate(bisD.getDate() + span);
      return { ...termin, datum: d, bis: bisD ? A.isoOf(bisD) : '' };
    }).filter((t) => !termine.some((x, i) => i !== editIndex && x.datum === t.datum && (x.zeit || '') === (t.zeit || '') && x.titel === t.titel));
    btn.disabled = true;
    try {
      const next = termine.slice();
      if (old) next[editIndex] = termin;
      else next.push(termin);
      next.push(...extra);
      const direct = await persist(next);
      if (ASP && old) await moveDetails(old, termin);
      loadKalender();
      $('tm-dlg').close();
      /* Liste zeigt den Zeitraum, in dem der Termin jetzt liegt */
      when = isPast(termin) ? 'vergangen' : 'kommend';
      syncWhen();
      render();
      flash(termin);
      const n = extra.length ? ` (und ${extra.length} weitere${extra.length === 1 ? 'r Tag' : ' Tage'})` : '';
      A.toast(direct ? `Gespeichert: ${titel}${n}.` : `${titel}${n} übernommen. Bitte unten die Datei herunterladen.`);
      A.log(`Termin ${old ? 'geändert' : 'eingetragen'}: ${titel} (${A.fmtDate(datum)})`);
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  async function remove(t = termine[editIndex]) {
    if (!t) return;
    const ok = await A.confirmBox({
      title: 'Termin löschen?',
      html: `<strong>${esc(t.titel)}</strong><br>${esc(A.fmtDate(t.datum))}${t.zeit ? `, ${esc(t.zeit)} Uhr` : ''}<br><br>Der Termin verschwindet aus dem Kalender.`,
      ok: 'Löschen', danger: true
    });
    if (!ok) return;
    try {
      const direct = await persist(termine.filter((x) => x !== t));
      if ($('tm-dlg').open) $('tm-dlg').close();
      render();
      A.toast(direct ? `Gelöscht: ${t.titel}.` : 'Gelöscht. Bitte unten die Datei herunterladen.');
      A.log(`Termin gelöscht: ${t.titel} (${A.fmtDate(t.datum)})`);
    } catch (err) {
      A.toast(`Löschen nicht möglich: ${err.message}`, 'err');
    }
  }

  function syncWhen() {
    for (const b of document.querySelectorAll('#tm-when [data-when]')) {
      const on = b.dataset.when === when;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }


  /* ---------- Aspersdorf: Termine der alten Liste uebernehmen ----------
     Bis jetzt standen die besonderen Termine in data/aspersdorf-gottesdienste.json (name, hinweis,
     kategorie, ort; art "entfaellt" = Gottesdienst entfaellt). Ein Klick schreibt sie in die neue Form
     (wie bei der Augustinerkirche) und leert die alte Liste; alles andere in der alten Datei bleibt. */
  let oldTermine = [];
  async function checkOld() {
    const bar = $('tm-import');
    if (!ASP || !bar) return;
    try {
      const d = await A.readJSON(OLD_PATH);
      oldTermine = Array.isArray(d && d.termine) ? d.termine.filter((t) => t && HD.isoDate(t.datum) && String(t.name || '').trim()) : [];
    } catch {
      oldTermine = [];
    }
    bar.hidden = !oldTermine.length;
    $('tm-import-n').textContent = plural(oldTermine.length, 'Termin', 'Termine');
  }
  async function importOld() {
    const ok = await A.confirmBox({
      title: 'Bisherige Termine übernehmen?',
      html: `${esc(plural(oldTermine.length, 'Termin', 'Termine'))} aus der bisherigen Liste kommen in diese Verwaltung. Ausfallende Gottesdienste bleiben als „entfällt“ erhalten. Die alte Liste ist danach leer.`,
      ok: 'Übernehmen'
    });
    if (!ok) return;
    const conv = oldTermine.map((t) => ({
      datum: t.datum, bis: '', zeit: t.zeit || '', ende: '',
      art: t.art === 'entfaellt' ? 'Gottesdienst' : clean(t.kategorie) || 'Sonstiges',
      titel: clean(t.name), ort: clean(t.ort), text: clean(t.hinweis), link: '',
      ...(t.art === 'entfaellt' ? { entfaellt: true } : {})
    }));
    try {
      const direct = await persist(termine.concat(conv));
      const d = await A.readJSON(OLD_PATH);
      await A.saveFile(OLD_PATH, JSON.stringify({ ...d, termine: [] }, null, 2) + '\n');
      oldTermine = [];
      $('tm-import').hidden = true;
      render();
      A.toast(direct ? 'Bisherige Termine übernommen.' : 'Übernommen. Bitte unten die Dateien herunterladen.');
      A.log('Aspersdorf: bisherige Termine in die neue Terminverwaltung übernommen');
    } catch (err) {
      A.toast(`Übernehmen nicht möglich: ${err.message}`, 'err');
    }
  }

  /* ---------- Start ---------- */
  A.start(async () => {
    $('tm-new').addEventListener('click', () => openEditor(-1));
    if (ASP && $('tm-import-go')) $('tm-import-go').addEventListener('click', importOld);
    $('f-seite').innerHTML = A.seiten.options('– keiner –', `<option value="${ANDERE}">Andere Website …</option>`);
    $('f-seite').addEventListener('change', syncLink);
    $('tm-form').addEventListener('submit', save);
    nextDayHint = A.wireNextDay($('f-time'), $('f-end'), $('f-end-next'), () => !HD.isoDate($('f-bis').value));
    $('f-bis').addEventListener('change', nextDayHint);
    $('f-wdh').addEventListener('change', syncWdh);
    if ($('f-anschl')) {
      $('f-anschl').addEventListener('change', syncAnschl);
      $('f-date').addEventListener('change', () => fillNach('', editIndex >= 0 ? termine[editIndex] : null));
      loadKalender();
    }
    $('f-more-add').addEventListener('click', () => addMore().focus());
    $('f-more').addEventListener('click', (ev) => {
      const del = ev.target.closest('[data-more-del]');
      if (del) del.closest('.tm-more-row').remove();
    });
    $('tm-delete').addEventListener('click', () => remove());
    $('tm-copy').addEventListener('click', () => {
      const t = termine[editIndex];
      if (t) openEditor(-1, t);
    });
    $('tm-list').addEventListener('click', (ev) => {
      const row = ev.target.closest('.adm-row-open');
      if (row) openEditor(Number(row.dataset.i));
      const act = ev.target.closest('[data-act]');
      if (act) {
        const i = Number(act.dataset.i);
        if (act.dataset.act === 'edit') openEditor(i);
        else if (act.dataset.act === 'dup') openEditor(-1, termine[i]);
        else if (act.dataset.act === 'del') remove(termine[i]);
      }
      if (ev.target.closest('[data-new]')) openEditor(-1);
      if (ev.target.closest('[data-clear]')) {
        query = '';
        $('tm-search').value = '';
        render();
      }
    });
    $('tm-when').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-when]');
      if (!b) return;
      when = b.dataset.when;
      syncWhen();
      render();
    });
    let timer = 0;
    $('tm-search').addEventListener('input', (ev) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        query = ev.target.value;
        render();
      }, 120);
    });
    A.guard(() => $('tm-dlg').open && A.snapshot($('tm-form')) !== snap);
    A.folder.on((state) => { if (state === 'ok') load(); });

    await load();
    if (new URLSearchParams(location.search).has('neu')) {
      openEditor(-1);
      history.replaceState(null, '', location.pathname);
    }
  });
})();
