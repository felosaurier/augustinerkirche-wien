/* ============================================================
   Augustinerkirche Wien — admin-aspersdorf-monatsblatt.js
   Monatsblatt der Pfarre Aspersdorf (admin/aspersdorf-monatsblatt.html): Monat waehlen (und
   bei Bedarf den Zeitraum: Tage vom Vor- oder Nachmonat dazu), je Gottesdienst die Angaben
   (Intention, LK, KH, Ministranten, L1, L2, weitere Lesungen bis L8, Ev, fette Zeile, eigene
   Angabe rechts) und je Woche das Ewige Licht ergaenzen, daneben die Vorschau;
   Drucken bzw. PDF und Word (js/admin/aspersdorf-monatsblatt.js).
   Termine wie im Wochenkalender: data/aspersdorf-gottesdienste.json zusammen mit
   data/aspersdorf-termine.json und data/aspersdorf-wochenkalender.json (nur gelesen);
   hier werden nur "details", "licht" und "zeitraum" in data/aspersdorf-gottesdienste.json geschrieben,
   alles andere bleibt, wie es beim Speichern in der Datei steht.
   Benoetigt js/gemeinsam/hochaemter-data.js, js/gemeinsam/kalender-daten.js,
   js/gemeinsam/aspersdorf-daten.js und js/admin/admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { HD, $, esc, icon } = A;
  const PATH = 'data/aspersdorf-gottesdienste.json';
  /* Stand von pages/aspersdorf.html, solange es die Datei noch nicht gibt (wie admin-aspersdorf-gottesdienste.js) */
  const VORGABE = [
    { tag: 'so', zeit: '08:30', name: 'Heilige Messe', hinweis: 'Pfarrkirche St. Georg, Aspersdorf' },
    { tag: 'mi', zeit: '17:30', name: 'Beichtgelegenheit', hinweis: 'vor den Werktags- und Vorabendmessen' },
    { tag: 'mi', zeit: '18:00', name: 'Heilige Messe', hinweis: 'monatlich, außer Juli/August — abwechselnd in Wieselsfeld' },
    { tag: 'sa', zeit: '18:00', name: 'Vorabendmesse', hinweis: 'in der Regel 1. und 3. Samstag im Monat, anstelle der Sonntagsmesse' }
  ];
  let daten = {};
  /* Termine und Wochenkalender: daraus (nicht aus den Gottesdienstzeiten allein) entsteht das Blatt */
  const TERMINE = 'data/aspersdorf-termine.json';
  const WOCHE = 'data/aspersdorf-wochenkalender.json';
  let eigene = null;
  let wk = null;
  let ready = false;
  let snap = '';
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  /* ---------- Monatsblatt ---------- */
  /* Angaben je Termin und je Woche (bleiben beim Speichern erhalten, auch die anderer Monate) */
  let details = {};
  let licht = {};
  /* Zeitraum je Blatt, nur wenn er vom ganzen Monat abweicht: {"JJJJ-MM": {von, bis}} */
  let zeitraum = {};
  let origZeitraum = {};
  let heiligen = null;
  let orig = '';
  let origDetails = {};   /* Stand beim Laden: gespeichert werden nur die Aenderungen von hier, nicht die Angaben, die inzwischen im Wochenkalender stehen */
  let origLicht = {};
  const FELDER = [['fuer', 'Intention (für …)', 'z. B. + Vorname Nachname', true], ['zelebrant', 'Zelebrant', 'z. B. Pfarrvikar'], ['ort', 'Ort', 'z. B. Pfarrheim'], ['hinweis', 'Hinweis (nur Website, nicht auf dem Blatt)', 'z. B. mit Adventkranz-Segnung', true], ['musik', 'Musik', 'z. B. Chor oder Orgel', true], ['lk', 'LK (Lektor/en)', 'z. B. Nachname, Nachname V.'],
    ['l1', 'L1 (1. Lesung)', 'z. B. Weish 6,12-16'], ['kh', 'KH (Kommunionhelfer/in)', ''], ['l2', 'L2 (2. Lesung)', ''],
    ['mini', 'Ministrant/inn/en', 'z. B. I + II'], ['ev', 'Ev (Evangelium)', 'z. B. Mt 25,1-13'], ['mehr'],
    ['zusatz', 'Fette Zeile darunter', 'z. B. Gräber-Gang & Gräber-Segnung', true],
    ['rechts', 'Rechts statt Kirchenjahr/Heiligem', 'z. B. Hl. Martin | Bischof von Tours (| = neue Zeile, - = nichts)', true]];
  /* Weitere Lesungen (z. B. Osternacht: sieben Lesungen und die Epistel), eingeklappt unter dem Evangelium */
  const MEHR = [3, 4, 5, 6, 7, 8].map((n) => [`l${n}`, `L${n} (${n}. Lesung)`, n === 8 ? 'z. B. Epistel Röm 6,3-11' : '']);
  const KEYS = [...FELDER.filter(([k]) => k !== 'mehr'), ...MEHR].map(([k]) => k);
  const formData = () => ({ regelmaessig: daten.regelmaessig || [], termine: daten.termine || [], details, licht, zeitraum, ...(eigene ? { eigene } : {}), ...(wk ? { wk } : {}) });
  const monatGewaehlt = () => $('ag-mb-monat').value.split('-').map(Number);
  /* Zeitraum des gewaehlten Blatts (sonst der ganze Monat) */
  const bereich = () => {
    const [jahr, monat] = monatGewaehlt();
    return window.Monatsblatt.zeitraum(formData(), jahr, monat - 1);
  };
  const datumLang = (iso) => {
    const d = HD.dateFromIso(iso);
    return `${d.getDate()}. ${HD.MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  };
  /* Felder "vom … bis …" zum gewaehlten Monat: Werte, Grenzen und der Hinweis darunter */
  function zeitFelder() {
    const MB = window.Monatsblatt;
    if (!MB) return;
    const [jahr, monat] = monatGewaehlt();
    const g = MB.grenzen(jahr, monat - 1);
    const z = bereich();
    const von = $('ag-mb-von');
    const bis = $('ag-mb-bis');
    /* Wert nur setzen, wenn er anders ist: sonst springt beim Tippen die Eingabe im Datumsfeld zurueck */
    for (const [el, min, max, v] of [[von, g.vonMin, g.bis, z.von], [bis, g.von, g.bisMax, z.bis]]) {
      Object.assign(el, { min, max });
      if (el.value !== v) el.value = v;
      el.removeAttribute('aria-invalid');
    }
    $('ag-mb-ganz').hidden = z.ganz;
    const info = $('ag-mb-zeit-info');
    info.classList.remove('is-err');
    info.textContent = z.ganz ? '' : `Dieses Blatt reicht vom ${datumLang(z.von)} bis ${datumLang(z.bis)}.`;
    info.hidden = z.ganz;
  }
  /* Fehler im Zeitraum (oder ''), fuer die Werte der Felder */
  function zeitFehler(g, von, bis) {
    if (von < g.vonMin || von > g.bis) return `Der Beginn muss zwischen ${datumLang(g.vonMin)} und ${datumLang(g.bis)} liegen.`;
    if (bis < g.von || bis > g.bisMax) return `Das Ende muss zwischen ${datumLang(g.von)} und ${datumLang(g.bisMax)} liegen.`;
    if (von > bis) return 'Der Beginn darf nicht nach dem Ende liegen.';
    return '';
  }
  /* Neuer Zeitraum aus den Feldern (ganz = zurueck auf den ganzen Monat). Ein Fehler steht unter den
     Feldern, solange man tippt; verlaesst man das Feld mit einem Fehler, gilt wieder der bisherige Zeitraum */
  function onZeit(ganz, beimVerlassen) {
    const MB = window.Monatsblatt;
    if (!MB || !ready) return;
    const [jahr, monat] = monatGewaehlt();
    const g = MB.grenzen(jahr, monat - 1);
    const key = MB.schluessel(jahr, monat - 1);
    const von = ganz ? g.von : $('ag-mb-von').value || g.von;
    const bis = ganz ? g.bis : $('ag-mb-bis').value || g.bis;
    const fehler = ganz ? '' : zeitFehler(g, von, bis);
    if (fehler) {
      if (beimVerlassen) {
        A.toast(`${fehler} Es gilt wieder der bisherige Zeitraum.`, 'err');
        zeitFelder();
        return;
      }
      const info = $('ag-mb-zeit-info');
      info.textContent = fehler;
      info.classList.add('is-err');
      info.hidden = false;
      $(von < g.vonMin || von > g.bis || von > bis ? 'ag-mb-von' : 'ag-mb-bis').setAttribute('aria-invalid', 'true');
      return;
    }
    const z = bereich();
    if (!ganz && beimVerlassen && z.von === von && z.bis === bis) return;
    if (von === g.von && bis === g.bis) delete zeitraum[key];
    else zeitraum[key] = { von, bis };
    zeitFelder();
    showState();
    editor();
    monatsblatt();
  }
  function monatsblatt() {
    const MB = window.Monatsblatt;
    const stage = $('ag-mb-stage');
    if (!MB || !stage || !ready) return;
    const [jahr, monat] = monatGewaehlt();
    stage.innerHTML = MB.html(formData(), jahr, monat - 1, heiligen);
  }
  /* Eingabefelder des gewaehlten Monats: je Woche das Ewige Licht, je Termin die Angaben */
  function editor() {
    const host = $('ag-mb-edit');
    const AD = window.AspersdorfDaten;
    if (!host || !AD || !ready) return;
    const { von, bis, ganz } = bereich();
    const its = AD.items(formData(), von, bis).filter((it) => !it.cancelled);
    if (!its.length) {
      host.innerHTML = `<p class="adm-muted">${ganz ? 'In diesem Monat' : 'In diesem Zeitraum'} gibt es noch keine Termine. Bitte im <a href="aspersdorf-wochenkalender.html">Wochenkalender</a> eintragen.</p>`;
      return;
    }
    const wochen = [];
    for (const it of its) {
      const so = AD.sonntagVon(it.date);
      if (!wochen.length || wochen[wochen.length - 1].so !== so) wochen.push({ so, its: [] });
      wochen[wochen.length - 1].its.push(it);
    }
    const kurzDatum = (iso) => {
      const d = HD.dateFromIso(iso);
      return `${HD.WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`;
    };
    const offen = new Set([...host.querySelectorAll('details.ag-mb-it[open]')].map((x) => x.dataset.key));
    const mehrOffen = new Set([...host.querySelectorAll('details.ag-les-mehr[open]')].map((x) => x.dataset.mehr));
    const feld = (key, d) => ([k, label, ph, full]) =>
      `<label class="${full ? 'full' : ''}">${esc(label)}<input class="adm-input" type="text" maxlength="200" data-detail="${esc(key)}" data-f="${k}" placeholder="${esc(ph || '')}" value="${esc(d[k] || '')}"/></label>`;
    host.innerHTML = wochen.map((wo) => {
      const so = HD.dateFromIso(wo.so);
      return '<div class="ag-mb-week">' +
        `<h3>Woche mit Sonntag, ${so.getDate()}. ${esc(HD.MONTHS[so.getMonth()])}</h3>` +
        `<label class="ag-mb-licht"><span>Ewiges Licht gespendet von</span><input class="adm-input" type="text" maxlength="120" data-licht="${wo.so}" placeholder="leer = „kann noch übernommen werden“" value="${esc(licht[wo.so] || '')}"/></label>` +
        wo.its.map((it) => {
          const d = details[it.key] || {};
          const voll = KEYS.some((k) => d[k]);
          const mehr = MEHR.some(([k]) => d[k]);
          return `<details class="ag-mb-it" data-key="${esc(it.key)}"${offen.has(it.key) ? ' open' : ''}><summary><b>${esc(kurzDatum(it.date))} ${esc(it.time || '')}</b><span>${esc(it.title)}</span><span class="ag-mb-ok">${voll ? 'Angaben ✓' : 'Angaben ergänzen'}</span></summary>` +
            '<div class="ag-mb-fields">' + FELDER.map((f) => (f[0] === 'mehr'
              ? `<details class="ag-les-mehr" data-mehr="${esc(it.key)}"${mehr || mehrOffen.has(it.key) ? ' open' : ''}><summary>Weitere Lesungen L3 bis L8 (z. B. Osternacht)</summary>` +
                `<div class="ag-mb-fields">${MEHR.map(feld(it.key, d)).join('')}</div></details>`
              : feld(it.key, d)(f))).join('') +
            '</div></details>';
        }).join('') + '</div>';
    }).join('');
  }
  function onDetail(el) {
    const v = clean(el.value);
    if (el.dataset.licht) {
      if (v) licht[el.dataset.licht] = v;
      else delete licht[el.dataset.licht];
      return;
    }
    const k = el.dataset.detail;
    const d = { ...(details[k] || {}) };
    if (v) d[el.dataset.f] = v;
    else delete d[el.dataset.f];
    if (Object.keys(d).length) details[k] = d;
    else delete details[k];
    const ok = el.closest('details.ag-mb-it').querySelector('.ag-mb-ok');
    if (ok) ok.textContent = details[k] ? 'Angaben ✓' : 'Angaben ergänzen';
  }
  function fillMonate() {
    const sel = $('ag-mb-monat');
    if (!sel) return;
    const d = new Date();
    const opts = [];
    for (let i = -1; i <= 12; i++) {
      const m = new Date(d.getFullYear(), d.getMonth() + i, 1);
      opts.push(`<option value="${m.getFullYear()}-${HD.pad(m.getMonth() + 1)}"${i === (d.getDate() > 15 ? 1 : 0) ? ' selected' : ''}>${HD.MONTHS[m.getMonth()]} ${m.getFullYear()}</option>`);
    }
    sel.innerHTML = opts.join('');
  }
  /* Word-Datei des Monats (Name wie bisher: Gottesdienst-Ordnung_+_Termine_Aspersdorf_JJJJ-MM.docx) */
  async function word() {
    const MB = window.Monatsblatt;
    if (!MB || !ready) return;
    const [jahr, monat] = monatGewaehlt();
    let blob = null;
    try {
      blob = await MB.toWord(formData(), jahr, monat - 1, heiligen);
    } catch (err) {
      A.toast(`Die Word-Datei konnte nicht erstellt werden: ${err.message}`, 'err');
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Gottesdienst-Ordnung_+_Termine_Aspersdorf_${$('ag-mb-monat').value}.docx`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /* Nur das Blatt drucken: Kopie direkt im body, alles andere ausgeblendet (css/monatsblatt.css) */
  function drucken() {
    monatsblatt();
    const blatt = $('ag-mb-stage').querySelector('.mb-blatt');
    if (!blatt) return;
    const host = document.createElement('div');
    host.className = 'mb-print-host';
    host.hidden = true;
    host.append(blatt.cloneNode(true));
    document.body.append(host);
    document.body.classList.add('mb-druck');
    const titel = document.title;
    document.title = `Gottesdienst-Ordnung + Termine Aspersdorf ${$('ag-mb-monat').value}`;
    const fertig = () => {
      document.body.classList.remove('mb-druck');
      host.remove();
      document.title = titel;
      window.removeEventListener('afterprint', fertig);
    };
    window.addEventListener('afterprint', fertig);
    window.print();
    setTimeout(() => {
      if (host.isConnected && !matchMedia('print').matches) fertig();
    }, 1500);
  }

  const state = () => JSON.stringify([details, licht, zeitraum]);
  function showState() {
    $('mb-state').textContent = ready && state() !== snap ? 'Noch nicht gespeichert' : '';
  }

  async function load() {
    ready = false;
    try {
      daten = (await A.readJSON(PATH)) || {};
    } catch (e) {
      if (!(e && (e.status === 404 || e.name === 'NotFoundError'))) {
        $('ag-mb-edit').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Die Datei <code>${PATH}</code> konnte nicht geladen werden (${esc(e.message)}).</div></div>`;
        return;
      }
      /* Datei gibt es noch nicht: die Gottesdienste, wie sie auf der Website stehen (wie unter Gottesdienste & Termine) */
      daten = { regelmaessig: VORGABE, termine: [] };
    }
    /* fehlen sie, steht auf dem Blatt eben nur der Rest */
    const optional = async (path) => { try { return await A.readJSON(path); } catch { return null; } };
    [eigene, wk] = await Promise.all([optional(TERMINE), optional(WOCHE)]);
    details = daten.details && typeof daten.details === 'object' ? { ...daten.details } : {};
    licht = daten.licht && typeof daten.licht === 'object' ? { ...daten.licht } : {};
    zeitraum = daten.zeitraum && typeof daten.zeitraum === 'object' ? { ...daten.zeitraum } : {};
    orig = JSON.stringify([details, licht, zeitraum]);
    origDetails = JSON.parse(JSON.stringify(details));
    origLicht = JSON.parse(JSON.stringify(licht));
    origZeitraum = JSON.parse(JSON.stringify(zeitraum));
    snap = state();
    ready = true;
    showState();
    zeitFelder();
    editor();
    monatsblatt();
  }

  async function save(ev) {
    ev.preventDefault();
    if (!ready) return;
    const btn = $('mb-save');
    btn.disabled = true;
    try {
      /* die Datei, wie sie jetzt ist (Gottesdienste & Termine koennen inzwischen geaendert sein) */
      let jetzt = {};
      try {
        jetzt = (await A.readJSON(PATH)) || {};
      } catch { /* gibt es noch nicht */ }
      const next = Object.keys(jetzt).length ? { ...jetzt } : { regelmaessig: VORGABE, termine: [] };
      const mixed = (now, was, mine) => {
        const out = { ...(now || {}) };
        for (const k of new Set([...Object.keys(mine), ...Object.keys(was)])) {
          if (JSON.stringify(mine[k]) === JSON.stringify(was[k])) continue;
          if (mine[k] === undefined) delete out[k];
          else out[k] = mine[k];
        }
        return out;
      };
      const dMix = mixed(jetzt.details, origDetails, details);
      const lMix = mixed(jetzt.licht, origLicht, licht);
      const zMix = mixed(jetzt.zeitraum, origZeitraum, zeitraum);
      const bereichVorher = JSON.stringify(bereich());
      delete next.details;
      delete next.licht;
      delete next.zeitraum;
      if (Object.keys(dMix).length) next.details = dMix;
      if (Object.keys(lMix).length) next.licht = lMix;
      if (Object.keys(zMix).length) next.zeitraum = zMix;
      details = dMix;
      licht = lMix;
      zeitraum = zMix;
      origDetails = JSON.parse(JSON.stringify(details));
      origLicht = JSON.parse(JSON.stringify(licht));
      origZeitraum = JSON.parse(JSON.stringify(zeitraum));
      const direct = await A.saveFile(PATH, JSON.stringify(next, null, 2) + '\n');
      daten = next;
      snap = state();
      showState();
      /* Zeitraum inzwischen anderswo geaendert: Felder, Liste und Blatt neu */
      if (JSON.stringify(bereich()) !== bereichVorher) {
        zeitFelder();
        editor();
      }
      monatsblatt();
      A.toast(direct ? 'Monatsblatt gespeichert.' : 'Übernommen. Bitte unten die Datei herunterladen.');
      A.log(`Aspersdorf: Monatsblatt ${$('ag-mb-monat').selectedOptions[0].textContent} geändert`);
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  A.start(async () => {
    fillMonate();
    $('ag-mb-monat').addEventListener('change', () => { zeitFelder(); editor(); monatsblatt(); });
    for (const id of ['ag-mb-von', 'ag-mb-bis']) {
      $(id).addEventListener('change', () => onZeit(false));
      $(id).addEventListener('blur', () => onZeit(false, true));
    }
    $('ag-mb-ganz').addEventListener('click', () => onZeit(true));
    $('ag-mb-druck').addEventListener('click', drucken);
    $('ag-mb-word').addEventListener('click', word);
    let timer = 0;
    $('mb-form').addEventListener('input', (ev) => {
      const fld = ev.target.closest('[data-detail], [data-licht]');
      if (!fld) return;
      onDetail(fld);
      showState();
      clearTimeout(timer);
      timer = setTimeout(monatsblatt, 300);
    });
    $('mb-form').addEventListener('submit', save);
    A.guard(() => ready && state() !== snap);
    A.folder.on((s) => { if (s === 'ok') load(); });
    const KD = window.KalenderDaten;
    if (KD && KD.ladeHeilige) KD.ladeHeilige('../').then((h) => { heiligen = h; monatsblatt(); }).catch(() => {});
    await load();
  });
})();
