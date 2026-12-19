/* ============================================================
   Augustinerkirche Wien — admin-aspersdorf-wochenkalender.js
   Wochenkalender der Pfarre Aspersdorf (admin/aspersdorf-wochenkalender.html), im selben Aufbau
   wie der Wochenkalender der Augustinerkirche (admin-wochenkalender.js): Woche von Sonntag bis
   Sonntag, je Tag die Termine, "Tag" fuer Tagesbezeichnung und Heilige, "Termin" fuer
   Angaben zu einem Termin.
   Gezeigt wird alles, was im Kalender steht (feste Gottesdienstzeiten aus
   data/aspersdorf-gottesdienste.json, Termine aus data/aspersdorf-termine.json, zusammengestellt von
   js/gemeinsam/aspersdorf-daten.js). Die Angaben der Woche stehen in data/aspersdorf-wochenkalender.json:
   {"tage": [{datum, tag, heilige: [], termine: [{zeit, anschliessend, nach, name, zusatz,
   zelebrant, musik, ort, hinweis, entfaellt}]}]}
   - ein Eintrag ersetzt den Termin des Kalenders um dieselbe Uhrzeit, ein Termin, den es dort
     nicht gibt, kommt neu dazu; "entfaellt" streicht ihn durch
   - die festen Gottesdienstzeiten selbst bleiben unveraendert
   Benoetigt hochaemter-data.js, kalender-daten.js, aspersdorf-daten.js und admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const AD = window.AspersdorfDaten;
  const KD = window.KalenderDaten;
  const { HD, $, esc, icon } = A;
  const PATH = 'data/aspersdorf-wochenkalender.json';
  const TERMINE = 'data/aspersdorf-termine.json';
  const GD = 'data/aspersdorf-gottesdienste.json';   /* hier stehen auch die Angaben (details) des Monatsblatts */
  const MEHR = ['l3', 'l4', 'l5', 'l6', 'l7', 'l8'];   /* weitere Lesungen (z. B. Osternacht), eingeklappt */
  const DETAILS = ['zelebrant', 'ort', 'hinweis', 'fuer', 'musik', 'lk', 'kh', 'mini', 'l1', 'l2', ...MEHR, 'ev', 'zusatz', 'rechts'];
  const BASE = '../';

  let tage = [];          /* data/aspersdorf-wochenkalender.json */
  let data = {};          /* Gottesdienstzeiten, Termine und Wochenkalender (aspersdorf-daten.js) */
  let items = [];         /* alle Termine der Woche samt Wochenkalender */
  let monday = null;
  let editDay = '';
  let editItem = null;    /* der Termin im Fenster, null = neu */
  let teSnap = '';
  let tdDay = '';
  let tdSnap = '';

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
  /* Woche von Sonntag bis Sonntag, gespeichert unter dem Montag dazwischen; am Sonntag beginnt die neue */
  const mondayOf = (dt) => addDays(dt, -((dt.getDay() + 6) % 7) + (dt.getDay() === 0 ? 7 : 0));
  const iso = A.isoOf;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const dayOf = (d) => tage.find((x) => x.datum === d) || null;
  const weekIsos = () => Array.from({ length: 8 }, (_, i) => iso(addDays(monday, i - 1)));
  const whenOf = (it) => it.label ? `${it.label}` : it.time || '';
  const label = (d) => A.fmtShort(d);
  const slotOfTermin = (t) => (HD.isoTime(t.zeit) ? HD.isoTime(t.zeit) : `${HD.isoTime(t.nach)}~`);
  const slotOfItem = (it) => it.sort || it.time || '';
  /* Eintrag im Wochenkalender, der zu diesem Termin gehört: bei mehreren Terminen zur gleichen Zeit
     über den ursprünglichen Namen ("orig"); ältere Einträge ohne "orig" über den angezeigten Namen */
  const origOf = (it) => it.orig || clean((it.d && it.d.name) || it.title);
  const ownEntry = (x, it) => (x.orig ? x.orig === origOf(it) : clean(x.name) === clean((it.d && it.d.name) || it.title));
  const FROM = { plan: 'Gottesdienstzeiten', termin: 'Termine' };

  /* ---------- Laden ---------- */
  async function loadItems() {
    data = (await AD.load(BASE)) || {};
    data.wk = { tage };
  }
  async function load() {
    try {
      let d = null;
      try { d = await A.readJSON(PATH); } catch (e) { if (!(e && (e.status === 404 || e.name === 'NotFoundError'))) throw e; }
      tage = ((d && Array.isArray(d.tage)) ? d.tage : []).filter((x) => x && HD.isoDate(x.datum)).map((x) => ({
        datum: x.datum, tag: x.tag || '', heilige: Array.isArray(x.heilige) ? x.heilige : [], termine: Array.isArray(x.termine) ? x.termine : []
      }));
      await loadItems();
    } catch (e) {
      $('wk-list').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Der Wochenkalender konnte nicht geladen werden (${esc(e.message)}).</div></div>`;
      return false;
    }
    render();
    return true;
  }

  /* ---------- Anzeige ---------- */
  function rowHTML(day, it, i) {
    const chips = [
      it.src === 'wk' ? `<span class="adm-chip">${it.from ? 'Angaben ergänzt' : 'Nur im Wochenkalender'}</span>` : `<span class="adm-chip past">${it.regel ? 'Gottesdienstzeiten' : 'Termine'}</span>`,
      it.from ? `<span class="adm-chip past">${esc(FROM[it.from] || 'Kalender')}</span>` : '',
      it.cancelled ? `<span class="adm-chip wk-chip-off">Entfällt${it.why ? `: ${esc(it.why)}` : ''}</span>` : ''
    ].join('');
    return `<li class="adm-row${it.cancelled ? ' wk-off' : ''}">` +
      `<button type="button" class="adm-row-open" data-act="edit" data-day="${day}" data-i="${i}">` +
        '<span class="adm-row-body">' +
          `<span class="adm-row-title">${esc(it.title)}</span>` +
          (it.sub ? `<span class="adm-row-meta">${esc(it.sub)}</span>` : '') +
          chips +
        '</span>' +
        `<span class="adm-row-time">${esc(whenOf(it))}</span>` +
      '</button></li>';
  }

  function render() {
    const days = weekIsos();
    const sun = addDays(monday, 6);
    const start = addDays(monday, -1);   /* Sonntag davor */
    const m = HD.MONTHS;
    $('wk-title').textContent = start.getMonth() === sun.getMonth()
      ? `${start.getDate()}.–${sun.getDate()}. ${m[sun.getMonth()]} ${sun.getFullYear()}`
      : `${start.getDate()}. ${m[start.getMonth()]} – ${sun.getDate()}. ${m[sun.getMonth()]} ${sun.getFullYear()}`;
    $('wk-date').value = iso(monday);
    items = AD.items(data, days[0], days[7]).filter((it) => !it.nurMonat);
    const off = items.filter((it) => it.cancelled).length;
    $('wk-count').textContent = `${plural(items.length - off, 'Termin', 'Termine')} im Wochenkalender` + (off ? `, ${off} entfallen (durchgestrichen)` : '');
    $('wk-today').hidden = $('wk-today2').hidden = iso(monday) === iso(mondayOf(new Date()));
    $('wk-list').innerHTML = days.map((d) => {
      const day = dayOf(d);
      const dt = HD.dateFromIso(d);
      const its = items.filter((it) => it.date === d);
      const autoTag = day && day.tag ? '' : autoTagAm(d);
      const info = [day ? day.tag : '', ...(day ? day.heilige : [])].filter(Boolean).join(' · ');
      const autoInfo = autoTag ? `<span class="wk-auto" title="Automatisch aus dem Kirchenjahr">${esc(autoTag)}</span>` : '';
      return '<section class="wk-adm-day">' +
        '<div class="adm-group-head">' +
          `<h3 class="adm-group-title" style="margin:0">${esc(HD.WEEKDAYS[dt.getDay()])}, ${dt.getDate()}. ${esc(m[dt.getMonth()])}</h3>` +
          '<span>' +
            `<button type="button" class="adm-act" data-act="day" data-day="${d}">${icon('edit')}Tag</button> ` +
            `<button type="button" class="adm-act" data-act="new" data-day="${d}">${icon('plus')}Termin</button>` +
          '</span></div>' +
        `<p class="adm-hint" style="margin:.2rem 0 .6rem">${info || autoInfo ? [info ? HD.formatText(info) : '', autoInfo].filter(Boolean).join(' · ') : 'Keine Tagesbezeichnung'}</p>` +
        (its.length
          ? `<ul class="adm-rows">${its.map((it) => rowHTML(d, it, items.indexOf(it))).join('')}</ul>`
          : '<p class="adm-muted">Keine Termine</p>') +
      '</section>';
    }).join('');
  }

  /* Speichern: Tage ohne Inhalt fallen weg */
  async function store(next, note) {
    const kept = next.filter((d) => d.tag || d.heilige.length || d.termine.length).sort((a, b) => a.datum.localeCompare(b.datum));
    const direct = await A.saveJSON(PATH, { tage: kept });
    tage = kept;
    await loadItems();
    render();
    A.toast(direct ? note : `${note} Bitte unten die Datei herunterladen.`);
    A.log(`Aspersdorf Wochenkalender: ${note}`);
  }
  const withDay = (d) => {
    const next = tage.map((x) => ({ ...x, heilige: x.heilige.slice(), termine: x.termine.slice() }));
    let day = next.find((x) => x.datum === d);
    if (!day) {
      day = { datum: d, tag: '', heilige: [], termine: [] };
      next.push(day);
    }
    return { next, day };
  };

  /* Tagesbezeichnung aus dem Kirchenjahr (kursiv markiert, wenn keine eigene eingetragen ist) */
  const autoTagAm = (d) => (KD && KD.tagAm ? KD.tagAm(d) : '');

  /* ---------- Tag ---------- */
  function openDay(d) {
    const day = dayOf(d);
    tdDay = d;
    const form = $('td-form');
    form.reset();
    $('td-tag').value = day ? day.tag : '';
    $('td-heilige').value = day ? day.heilige.join('\n') : '';
    const tagAuto = autoTagAm(d);
    $('td-tag').placeholder = tagAuto || 'z. B. Vom Tag';
    $('td-tag-auto').textContent = tagAuto
      ? `Ohne eigenen Eintrag steht automatisch da: ${tagAuto}. Eine eigene Bezeichnung ersetzt sie.`
      : 'Aus dem Kirchenjahr gibt es für diesen Tag keine Bezeichnung (Werktag).';
    $('td-dlg-title').textContent = A.fmtDate(d);
    A.openDialog($('td-dlg'), { isDirty: () => A.snapshot(form) !== tdSnap });
    tdSnap = A.snapshot(form);
  }
  async function saveDay(ev) {
    ev.preventDefault();
    const { next, day } = withDay(tdDay);
    day.tag = clean($('td-tag').value);
    day.heilige = $('td-heilige').value.split('\n').map(clean).filter(Boolean);
    try {
      await store(next, `Tag gespeichert: ${label(tdDay)}.`);
      $('td-dlg').close();
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    }
  }

  /* ---------- Termin ---------- */
  function fillNach(d, selected) {
    const timed = items.filter((it) => it.date === d && it.time);
    $('te-nach').innerHTML = timed.length
      ? timed.map((it) => `<option value="${esc(it.time)}">${esc(it.time)} Uhr · ${esc(it.title)}</option>`).join('')
      : '<option value="">(an diesem Tag gibt es noch keinen Termin mit Uhrzeit)</option>';
    $('te-nach').value = selected || (timed[0] || {}).time || '';
  }
  function syncAnschl() {
    const on = $('te-anschl').checked;
    $('te-nach-field').hidden = !on;
    $('te-zeit-field').hidden = on;
  }
  function openTermin(d, it) {
    editDay = d;
    editItem = it || null;
    const form = $('te-form');
    form.reset();
    A.clearErrors(form);
    const x = it ? { name: (it.d && it.d.name) || it.title } : { name: 'Heilige Messe' };
    $('te-new').style.display = it ? 'none' : 'contents';
    $('te-when-text').hidden = !it;
    $('te-when-text').textContent = it ? (it.label ? `Anschließend, nach ${it.sort.slice(0, -1)} Uhr` : `${it.time ? `${it.time} Uhr` : 'ohne Uhrzeit'}`) : '';
    $('te-zeit').value = '18:00';
    $('te-anschl').checked = false;
    fillNach(d);
    syncAnschl();
    $('te-art-field').hidden = !!it;
    /* Loeschen: nicht fuer feste Gottesdienstzeiten (die aendern Sie unter Gottesdienstzeiten; hier: Entfällt) */
    $('te-delete').hidden = !it || !!it.regel;
    $('te-art').value = it ? '' : 'Gottesdienst';
    $('te-name').value = x.name || '';
    /* Angaben des Termins: dieselben wie im Monatsblatt (details in data/aspersdorf-gottesdienste.json) */
    const dt = (it && it.dt) || {};
    for (const k of DETAILS) {
      const el = document.getElementById(k === 'fuer' ? 'te-fuer' : `te-${k}`);
      if (el) el.value = dt[k] || '';
    }
    $('te-les-mehr').open = MEHR.some((k) => dt[k]);
    $('te-off').checked = !!(it && it.cancelled);
    $('te-dlg-tag').textContent = it ? 'Termin bearbeiten' : 'Neuer Termin';
    $('te-dlg-title').textContent = A.fmtDate(d);
    A.openDialog($('te-dlg'), { isDirty: () => A.snapshot(form) !== teSnap });
    teSnap = A.snapshot(form);
  }

  /* Ein Ausfall, den es schon in den Terminen gibt (aspersdorf-termine.json), wird mit dem Haken wieder aufgehoben */
  async function clearAusfall(it) {
    let f;
    try { f = await A.readJSON(TERMINE); } catch { return; }
    const list = Array.isArray(f && f.termine) ? f.termine : [];
    const rest = list.filter((t) => !(t && t.entfaellt && t.datum === it.date && (HD.isoTime(t.zeit) || '') === (it.time || '') && clean(t.titel).toLowerCase() === clean((it.d && it.d.name) || it.title).toLowerCase()));
    if (rest.length !== list.length) await A.saveJSON(TERMINE, { ...f, termine: rest });
  }

  /* Neuen Termin in data/aspersdorf-termine.json eintragen (dieselbe Form wie in der Terminverwaltung) */
  async function addToTermine(t, art) {
    let f = {};
    try { f = (await A.readJSON(TERMINE)) || {}; } catch (e) { if (!(e && (e.status === 404 || e.name === 'NotFoundError'))) throw e; }
    const list = Array.isArray(f.termine) ? f.termine : [];
    list.push({
      datum: editDay, bis: '', zeit: t.zeit, ende: '', ...(t.anschliessend ? { anschliessend: true, nach: t.nach } : {}),
      art, titel: t.name, ort: t.ort || '', text: t.hinweis || '', link: ''
    });
    list.sort((a, b) => `${a.datum}${a.zeit || '99'}`.localeCompare(`${b.datum}${b.zeit || '99'}`));
    const direct = await A.saveJSON(TERMINE, { ...f, termine: list });
    if (!direct) A.toast('Bitte unten die Datei der Termine herunterladen.');
  }

  /* Termin loeschen: aus den Terminen (aspersdorf-termine.json) und die Angaben der Woche dazu.
     Ein sich wiederholender Termin laesst sich nur fuer einen Tag entfallen lassen. */
  async function removeTermin() {
    const it = editItem;
    if (!it || it.regel) return;
    const slotMatch = (x) => slotOfTermin(x) === (it.sort || it.time || '') && ownEntry(x, it);
    const eigen = it.src === 'termin' || it.from === 'termin';
    let f = null;
    let idx = -1;
    if (eigen) {
      try { f = await A.readJSON(TERMINE); } catch { f = null; }
      const list = Array.isArray(f && f.termine) ? f.termine : [];
      const cand = list.map((t, i) => ({ t, i })).filter(({ t }) => t && t.datum === editDay && (HD.isoTime(t.zeit) || '') === (it.time || ''));
      const hit = cand.find(({ t }) => clean(t.titel).toLowerCase() === clean((it.d && it.d.name) || it.title).toLowerCase()) || (cand.length === 1 ? cand[0] : null);
      if (!hit) {
        A.toast('Dieser Termin lässt sich hier nicht löschen (er hat ein anderes Datum oder wiederholt sich). Bitte unter Termine löschen.', 'err');
        return;
      }
      if (hit.t.wdh) {
        A.toast('Dieser Termin wiederholt sich. Wählen Sie „Entfällt“ für diesen Tag, oder löschen Sie ihn unter Termine für alle Tage.', 'err');
        return;
      }
      idx = hit.i;
    }
    const ok = await A.confirmBox({
      title: 'Termin löschen?',
      html: `<strong>${esc(it.title)}</strong><br>${esc(A.fmtDate(editDay))}${it.time ? `, ${esc(it.time)} Uhr` : ''}<br><br>Er steht danach weder im Wochenkalender noch unter Termine.`,
      ok: 'Löschen', danger: true
    });
    if (!ok) return;
    try {
      if (eigen) await A.saveJSON(TERMINE, { ...f, termine: f.termine.filter((_, i) => i !== idx) });
      await saveDetails(it.key, {});
      const { next, day } = withDay(editDay);
      day.termine = day.termine.filter((x) => !slotMatch(x));
      await store(next, `Gelöscht: ${label(editDay)} · ${it.title}.`);
      $('te-dlg').close();
    } catch (err) {
      A.toast(`Löschen nicht möglich: ${err.message}`, 'err');
    }
  }

  /* Angaben eines Termins in data/aspersdorf-gottesdienste.json (details), wo auch das Monatsblatt sie pflegt */
  async function saveDetails(key, dt) {
    let f = {};
    try { f = (await A.readJSON(GD)) || {}; } catch (e) { if (!(e && (e.status === 404 || e.name === 'NotFoundError'))) throw e; }
    const all = f.details && typeof f.details === 'object' ? { ...f.details } : {};
    if (JSON.stringify(all[key] || null) === JSON.stringify(Object.keys(dt).length ? dt : null)) return;
    if (Object.keys(dt).length) all[key] = dt;
    else delete all[key];
    const out = { ...f, regelmaessig: Array.isArray(f.regelmaessig) ? f.regelmaessig : [], termine: Array.isArray(f.termine) ? f.termine : [] };
    delete out.details;
    if (Object.keys(all).length) out.details = all;
    const direct = await A.saveJSON(GD, out);
    if (!direct) A.toast('Bitte unten die Datei der Gottesdienste herunterladen.');
  }

  async function saveTermin(ev) {
    ev.preventDefault();
    const form = $('te-form');
    const name = clean($('te-name').value);
    const errors = [];
    let zeit = '';
    let nach = '';
    if (editItem) {
      zeit = editItem.time || '';
      nach = editItem.label ? editItem.sort.slice(0, -1) : '';
    } else if ($('te-anschl').checked) {
      nach = $('te-nach').value;
      if (!nach) errors.push([$('te-nach'), 'Es gibt an diesem Tag noch keinen Termin mit Uhrzeit, an den dieser anschließen könnte.']);
    } else {
      zeit = HD.isoTime($('te-zeit').value);
      if (!zeit) errors.push([$('te-zeit'), 'Bitte die Uhrzeit eintragen oder „anschließend“ wählen.']);
    }
    if (!name) errors.push([$('te-name'), 'Bitte eine Bezeichnung eintragen, z. B. Heilige Messe.']);
    const t = { zeit };
    if (nach) Object.assign(t, { anschliessend: true, nach });
    /* Mehrere Termine zur gleichen Zeit sind erlaubt; nur derselbe Name zur selben Zeit ist doppelt */
    if (!editItem && !errors.length && items.some((it) => it.date === editDay && slotOfItem(it) === slotOfTermin(t)
      && clean((it.d && it.d.name) || it.title).toLowerCase() === name.toLowerCase())) {
      errors.push([$('te-name'), 'Diesen Termin gibt es zu dieser Zeit schon. Klicken Sie ihn in der Liste an, um ihn zu ergänzen.']);
    }
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }
    t.name = name;
    if ($('te-off').checked) t.entfaellt = true;
    /* Angaben (Hinweis, Intention, Musik, Lesungen …): dieselben wie im Monatsblatt */
    const dt = {};
    for (const k of DETAILS) {
      const v = clean(document.getElementById(k === 'fuer' ? 'te-fuer' : `te-${k}`).value);
      if (v) dt[k] = v;
    }
    try {
      if (!editItem) {
        /* Neuer Termin: gehoert auch in die Terminverwaltung (aspersdorf-termine.json) */
        const art = clean($('te-art').value) || 'Sonstiges';
        await addToTermine(t, art);
        await saveDetails(`${editDay} ${zeit || '--:--'} ${name}`, dt);
        await loadItems();
        render();
        A.toast(`Neuer Termin: ${label(editDay)}, ${zeit || 'anschließend'} · ${name} (auch unter Termine).`);
        A.log(`Aspersdorf Wochenkalender: neuer Termin ${label(editDay)} ${name}`);
        $('te-dlg').close();
        return;
      }
      await saveDetails(editItem.key, dt);
      /* Der Wochenkalender selbst bekommt nur einen Eintrag, wenn der Termin entfaellt oder eine andere Bezeichnung hat */
      const baseName = (editItem.d && editItem.d.name) || editItem.title;
      const { next, day } = withDay(editDay);
      const slot = slotOfTermin(t);
      const i = day.termine.findIndex((x) => slotOfTermin(x) === slot && ownEntry(x, editItem));
      const needs = t.entfaellt || name !== baseName;
      if (needs) {
        const e = { zeit: t.zeit, ...(t.anschliessend ? { anschliessend: true, nach: t.nach } : {}), name, orig: origOf(editItem), ...(t.entfaellt ? { entfaellt: true } : {}) };
        if (i >= 0) day.termine[i] = e;
        else day.termine.push(e);
      } else if (i >= 0) {
        day.termine.splice(i, 1);
      }
      if (editItem.cancelled && !t.entfaellt) await clearAusfall(editItem);
      const same = JSON.stringify(next.filter((d) => d.tag || d.heilige.length || d.termine.length)) === JSON.stringify(tage.filter((d) => d.tag || d.heilige.length || d.termine.length));
      if (same) {
        await loadItems();
        render();
        A.toast(`Gespeichert: ${label(editDay)}, ${zeit || 'anschließend'} · ${name}.`);
        A.log(`Aspersdorf Wochenkalender: ${label(editDay)} ${name} gespeichert`);
      } else {
        await store(next, `${t.entfaellt ? 'Entfällt' : 'Gespeichert'}: ${label(editDay)}, ${zeit || 'anschließend'} · ${name}.`);
      }
      $('te-dlg').close();
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    }
  }

  /* ---------- Start ---------- */
  A.start(async () => {
    monday = mondayOf(new Date());
    const go = (m, top) => {
      monday = m;
      render();
      if (top) window.scrollTo({ top: 0, behavior: 'auto' });
    };
    for (const [suffix, top] of [['', false], ['2', true]]) {
      $(`wk-prev${suffix}`).addEventListener('click', () => go(addDays(monday, -7), top));
      $(`wk-next${suffix}`).addEventListener('click', () => go(addDays(monday, 7), top));
      $(`wk-today${suffix}`).addEventListener('click', () => go(mondayOf(new Date()), top));
    }
    $('wk-date').addEventListener('change', () => {
      const v = HD.isoDate($('wk-date').value);
      if (v) go(mondayOf(HD.dateFromIso(v)));
    });
    $('te-anschl').addEventListener('change', syncAnschl);
    $('te-form').addEventListener('submit', saveTermin);
    $('te-delete').addEventListener('click', removeTermin);
    $('td-form').addEventListener('submit', saveDay);
    $('wk-list').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      const { act, day } = b.dataset;
      if (act === 'new') openTermin(day, null);
      if (act === 'day') openDay(day);
      if (act === 'edit') openTermin(day, items[Number(b.dataset.i)]);
    });
    A.guard(() => ($('te-dlg').open && A.snapshot($('te-form')) !== teSnap) || ($('td-dlg').open && A.snapshot($('td-form')) !== tdSnap));
    A.folder.on((state) => { if (state === 'ok') load(); });

    await load();
    const q = new URLSearchParams(location.search).get('woche');
    if (q && HD.isoDate(q)) go(mondayOf(HD.dateFromIso(HD.isoDate(q))));
  });
})();
