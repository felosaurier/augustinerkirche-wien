/* ============================================================
   Augustinerkirche Wien — aspersdorf-daten.js
   Termine der Pfarre Aspersdorf fuer Wochenkalender, Monat und Monatsblatt.
   Quelle: data/aspersdorf-gottesdienste.json (Verwaltung → Aspersdorf: Gottesdienste & Termine)
     {regelmaessig: [{tag, zeit, name, hinweis, rhythmus, pause}],
      termine: [{datum, zeit, name, hinweis, art}]}
   - tag: so, mo, di, mi, do, fr, sa
   - rhythmus: ''  = jede Woche; '1'..'5' = der wievielte Wochentag im Monat, mehrere mit Komma
               ('1,3' = 1. und 3.); 'L' = der letzte im Monat; 'aus' = nicht automatisch im Kalender
               (steht nur in der Liste; einzelne Tage als besondere Termine eintragen)
   - pause: Monate ohne diesen Gottesdienst, z. B. [7, 8] fuer Juli und August
   - details: {"JJJJ-MM-TT HH:MM Bezeichnung": {fuer, lk, kh, mini, l1, l2, l3 … l8, ev, zusatz, rechts}}:
     Angaben eines Termins fuers Monatsblatt (Intention, Lektoren, Kommunionhelfer, Ministranten,
     Lesungen, l3 bis l8 z. B. in der Osternacht, fette Zeile darunter, eigene Bezeichnung rechts
     statt Kirchenjahr/Heiliger)
   - licht: {"JJJJ-MM-TT" (Sonntag der Woche): "Frau …"}: wer das Ewige Licht der Woche spendet
   - zeitraum: {"JJJJ-MM": {von, bis}}: Monatsblatt, das frueher beginnt oder laenger geht als der Monat
   - art: '' = besonderer Termin; 'entfaellt' = ein regelmaessiger Gottesdienst faellt aus (bleibt
     durchgestrichen stehen, der Hinweis ist der Grund). Mit Uhrzeit: der Gottesdienst um diese Zeit;
     ohne Uhrzeit: der mit derselben Bezeichnung, sonst alle dieses Tages.
   Liefert Termine im Format von js/gemeinsam/kalender-daten.js (date, time, title, sub, group …),
   damit Darstellung und Gestaltung dieselben sind wie im Kalender der Augustinerkirche.
   Benoetigt js/gemeinsam/hochaemter-data.js.
   ============================================================ */
(function (w) {
  'use strict';

  const HD = w.HochamtData;
  if (!HD) return;
  const TAGE = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'];
  const pad = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

  /* Monate einer Pause: [7, 8] oder "7,8" */
  const pauseOf = (t) => (Array.isArray(t.pause) ? t.pause : String(t.pause || '').split(','))
    .map(Number).filter((m) => m >= 1 && m <= 12);

  /* Findet der regelmaessige Gottesdienst t am Tag d statt? */
  function passt(t, d) {
    const r = clean(t.rhythmus);
    if (r === 'aus') return false;
    /* genauer Zeitraum (datumVon bis datumBis, einschliesslich) */
    const iso = isoOf(d);
    if ((t.datumVon && iso < t.datumVon) || (t.datumBis && iso > t.datumBis)) return false;
    if (pauseOf(t).includes(d.getMonth() + 1)) return false;
    if (!r) return true;
    const n = Math.floor((d.getDate() - 1) / 7) + 1;
    const letzter = d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return r.split(',').some((x) => (x.trim() === 'L' ? letzter : Number(x) === n));
  }

  /* Rhythmus in Worten fuer die Liste: "1. und 3. im Monat", "nicht im Juli und August" */
  function rhythmusText(t) {
    const teile = [];
    const r = clean(t.rhythmus);
    if (r && r !== 'aus') {
      const n = r.split(',').map((x) => (x.trim() === 'L' ? 'letzten' : `${x.trim()}.`));
      teile.push(`am ${n.length > 1 ? `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}` : n[0]} im Monat`);
    }
    const p = pauseOf(t);
    if (p.length) {
      const m = p.map((x) => HD.MONTHS[x - 1]);
      teile.push(`nicht im ${m.length > 1 ? `${m.slice(0, -1).join(', ')} und ${m[m.length - 1]}` : m[0]}`);
    }
    if (t.datumVon || t.datumBis) {
      const f = (x) => HD.dateFromIso(x).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric', year: 'numeric' });
      teile.push(t.datumVon && t.datumBis ? `vom ${f(t.datumVon)} bis ${f(t.datumBis)}` : t.datumVon ? `ab ${f(t.datumVon)}` : `bis ${f(t.datumBis)}`);
    }
    return teile.join(', ');
  }

  const regelOf = (data) => (Array.isArray(data && data.regelmaessig) ? data.regelmaessig : [])
    .filter((t) => t && clean(t.name) && TAGE.includes(t.tag));
  const termineOf = (data) => (Array.isArray(data && data.termine) ? data.termine : [])
    .filter((t) => t && clean(t.name) && HD.isoDate(t.datum));

  /* Alle Termine von "von" bis "bis" (JJJJ-MM-TT, beide eingeschlossen), nach Tag und Uhrzeit */
  function items(data, von, bis) {
    const out = [];
    const regel = regelOf(data);
    const start = HD.dateFromIso(von);
    for (let d = start; isoOf(d) <= bis; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const iso = isoOf(d);
      for (const t of regel) {
        if (TAGE[d.getDay()] !== t.tag || !passt(t, d)) continue;
        out.push({ date: iso, time: HD.isoTime(t.zeit) || '', title: clean(t.name), sub: '', group: t.art === 'veranstaltung' ? 'veranstaltung' : 'gottesdienst', art: t.art === 'veranstaltung' ? 'Veranstaltung' : 'Gottesdienst', regel: true });
      }
    }
    const termine = termineOf(data).filter((t) => t.datum >= von && t.datum <= bis);
    /* Eigene Termine (data/aspersdorf-termine.json, Verwaltung wie bei der Augustinerkirche: Art, Ort, Wiederholung, mehrere Tage …) */
    const KDx = window.KalenderDaten;
    const eigene = data && data.eigene && KDx && KDx.fromTermine ? data.eigene : null;
    const eigeneAus = eigene ? (eigene.termine || []).filter((t) => t && t.entfaellt && HD.isoDate(t.datum) && t.datum >= von && t.datum <= bis)
      .map((t) => ({ datum: t.datum, zeit: t.zeit, name: t.titel, hinweis: t.text, art: 'entfaellt' })) : [];
    /* zuerst die Ausfaelle, damit sie nur regelmaessige Gottesdienste treffen */
    for (const t of [...termine, ...eigeneAus].filter((x) => x.art === 'entfaellt')) {
      const zeit = HD.isoTime(t.zeit) || '';
      const amTag = out.filter((it) => it.regel && it.date === t.datum);
      const gleich = amTag.filter((it) => it.title.toLowerCase() === clean(t.name).toLowerCase());
      const treffer = zeit ? amTag.filter((it) => it.time === zeit) : gleich.length ? gleich : amTag;
      for (const it of treffer) {
        it.cancelled = true;
        it.why = clean(t.hinweis);
      }
    }
    if (eigene) {
      const echte = { ...eigene, termine: (eigene.termine || []).filter((t) => t && !t.entfaellt) };
      for (const it of KDx.fromTermine(echte, '')) {
        if (it.date >= von && it.date <= bis) out.push({ ...it, art: it.art || 'Besonderer Termin' });
      }
    }
    for (const t of termine.filter((x) => x.art !== 'entfaellt')) {
      /* Art (kategorie) wie bei den Veranstaltungen der Augustinerkirche: Hochamt, Gottesdienst und Konzert haben ihre Gruppe, alles andere ist eine Veranstaltung */
      const kat = clean(t.kategorie);
      const group = { hochamt: 'hochamt', gottesdienst: 'gottesdienst', konzert: 'konzert' }[kat.toLowerCase()] || 'veranstaltung';
      out.push({ date: t.datum, time: HD.isoTime(t.zeit) || '', title: clean(t.name), sub: [clean(t.ort), clean(t.hinweis)].filter(Boolean).join(' · '), group, art: kat || 'Besonderer Termin' });
    }
    /* Wochenkalender (data/aspersdorf-wochenkalender.json): Angaben je Termin und Tag, wie bei der Augustinerkirche.
       Ein Eintrag ersetzt den Termin um dieselbe Uhrzeit (behaelt dessen Ausfall), sonst kommt er neu dazu;
       "entfaellt" streicht den Termin durch. */
    for (const day of (data && data.wk && data.wk.tage) || []) {
      if (!day || day.datum < von || day.datum > bis) continue;
      for (const t of day.termine || []) {
        if (!t || !clean(t.name)) continue;
        const time = HD.isoTime(t.zeit) || '';
        const nach = !time && t.anschliessend ? HD.isoTime(t.nach) : '';
        /* mehrere Termine zur gleichen Zeit: "orig" nennt den Termin, zu dem der Eintrag gehört */
        const atSlot = (it) => it.src !== 'wk' && it.date === day.datum && (nach ? it.sort === `${nach}~` : it.time === time);
        const orig = clean(t.orig);
        const i = orig ? out.findIndex((it) => atSlot(it) && it.title === orig) : out.findIndex(atSlot);
        const sub = [t.musik ? `♫ ${clean(t.musik)}` : '', t.zelebrant ? `Z: ${clean(t.zelebrant)}` : '', clean(t.ort), clean(t.hinweis)].filter(Boolean).join(' · ');
        const old = i >= 0 ? out[i] : null;
        const it = {
          date: day.datum, time, title: t.zusatz ? `${clean(t.name)} (${clean(t.zusatz)})` : clean(t.name), sub,
          group: old ? old.group : 'gottesdienst', art: old ? old.art : 'Gottesdienst', regel: !!(old && old.regel), src: 'wk', from: old ? (old.regel ? 'plan' : 'termin') : '',
          ...(old && old.text ? { text: old.text } : {}), ...(old && old.link ? { link: old.link } : {}),
          ...(nach ? { label: 'anschl.', sort: `${nach}~` } : {}),
          /* der Schluessel der Angaben (details) bleibt der des Termins, auch wenn die Bezeichnung hier geaendert wird */
          /* ohne Termin (z. B. unter Termine geloescht) bleibt "orig" des Eintrags, damit er sich hier noch loeschen laesst */
          ...(old ? { key: keyOf(old), orig: old.title } : orig ? { orig } : {}),
          d: { name: clean(t.name), zusatz: clean(t.zusatz), zelebrant: clean(t.zelebrant), musik: clean(t.musik), ort: clean(t.ort), hinweis: clean(t.hinweis) }
        };
        if (old && old.cancelled) Object.assign(it, { cancelled: true, why: old.why });
        if (t.entfaellt) Object.assign(it, { cancelled: true, why: clean(t.hinweis) });
        if (i >= 0) out.splice(i, 1, it);
        else if (!t.entfaellt) out.push(it);
      }
    }
    const sortOf = (it) => it.date + (it.sort || it.time || '99');
    out.sort((a, b) => sortOf(a).localeCompare(sortOf(b)));
    /* Angaben je Termin (details, dieselben wie im Monatsblatt): Hinweis, Intention, Musik erscheinen
       beim Termin; Lesungen, Dienste und die fette Zeile stehen nur im Monatsblatt und in der Verwaltung */
    const details = (data && data.details && typeof data.details === 'object') ? data.details : {};
    for (const it of out) {
      it.key = it.key || keyOf(it);
      const d = details[it.key];
      it.subBase = it.sub;
      if (!d) continue;
      it.dt = d;
      it.sub = [clean(d.hinweis) || it.sub, clean(d.ort), clean(d.zelebrant) ? `Z: ${clean(d.zelebrant)}` : '', clean(d.fuer) ? `für ${clean(d.fuer).replace(/^für\s+/i, '')}` : '', clean(d.musik) ? `♫ ${clean(d.musik)}` : ''].filter(Boolean).join(' · ');
    }
    return out;
  }

  /* Tagesbezeichnung und Heilige eines Tages aus dem Wochenkalender */
  function infoOf(data, iso) {
    const d = ((data && data.wk && data.wk.tage) || []).find((x) => x && x.datum === iso);
    return d ? { tag: clean(d.tag), heilige: (d.heilige || []).map(clean).filter(Boolean) } : { tag: '', heilige: [] };
  }

  /* Schluessel eines Termins fuer seine Angaben im Monatsblatt ("details"): Tag, Uhrzeit, Bezeichnung */
  const keyOf = (it) => `${it.date} ${it.time || '--:--'} ${it.title}`;
  /* Woche des Monatsblatts (fuer "Das Ewige Licht"): von Samstag (Vorabend) bis Freitag, benannt
     nach ihrem Sonntag. Sonntag -> derselbe Tag, Samstag -> der Sonntag danach, sonst der Sonntag davor */
  function sonntagVon(iso) {
    const d = HD.dateFromIso(iso);
    const n = d.getDay() === 6 ? 1 : -d.getDay();
    return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  }
  /* Vorabendmesse: Samstag ab 16 Uhr, eine Messe */
  const isVA = (it) => HD.dateFromIso(it.date).getDay() === 6 && (it.time || '') >= '16:00' && /messe/i.test(it.title);

  async function load(base = '') {
    try {
      const r = await fetch(`${base}data/aspersdorf-gottesdienste.json`, { cache: 'no-cache' });
      const out = r.ok ? await r.json() : {};
      /* eigene Termine: dieselbe Form wie data/termine.json der Augustinerkirche */
      try {
        const e = await fetch(`${base}data/aspersdorf-termine.json`, { cache: 'no-cache' });
        if (e.ok) out.eigene = await e.json();
      } catch { /* ohne Datei: nur die Termine oben */ }
      /* Angaben des Wochenkalenders (Zelebrant, Musik, Entfaellt, Tagesbezeichnung …) */
      try {
        const k = await fetch(`${base}data/aspersdorf-wochenkalender.json`, { cache: 'no-cache' });
        if (k.ok) out.wk = await k.json();
      } catch { /* ohne Datei: nur die Zeiten und Termine */ }
      return r.ok || out.eigene || out.wk ? out : null;
    } catch {
      return null;
    }
  }

  w.AspersdorfDaten = { infoOf, TAGE, isoOf, passt, rhythmusText, items, load, regelOf, termineOf, keyOf, sonntagVon, isVA };
})(window);
