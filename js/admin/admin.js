/* ============================================================
   Augustinerkirche Wien — admin.js
   Gemeinsame Grundlage der Verwaltung (Ordner admin/):
   - Anmeldung: Zugänge stehen in admin/zugaenge.json, Passwörter
     nur als Prüfsumme (PBKDF2-SHA256 mit Salz). Die Sitzung liegt
     im Browser und endet nach 4 Stunden ohne Aktivität oder beim
     Abmelden. Ohne gültige Sitzung geht es sofort zur Anmeldung.
   - Kopfleiste mit Navigation, Name und Abmelden
   - Projektordner (Chrome/Edge, File System Access API): einmal
     verbinden, dann gilt die Verbindung für alle Werkzeuge
     (der Ordner wird in IndexedDB gemerkt).
   - Speichern: direkt in den Projektordner, sonst als Download
     mit Angabe, wohin die Datei gehört.
   - Server-Modus: Liegt die Verwaltung auf einem Webserver, der
     Änderungen annimmt (Antwortkopf X-Aug-Schreiben: ja, siehe
     tools/server), gibt es keinen Projektordner. Dateien werden
     direkt auf dem Server gelesen (GET), geschrieben (PUT) und
     gelöscht (DELETE).
   - Meldungen (Toast), Rückfragen, Fenster, Formularfehler,
     Listen-Eingabe, Bilder in WebP, Änderungsprotokoll.

   Hinweis zur Sicherheit: Die Anmeldung hier hält Unbefugte nur in
   der Oberfläche fern; ändern lässt sich die öffentliche Website
   über den Projektordner (commit und push) oder, im Server-Modus,
   über den Webserver. Dort schützt die Anmeldung des Webservers
   (Basic Auth) und die Liste der beschreibbaren Pfade.

   Wird im <head> nach js/gemeinsam/hochaemter-data.js geladen (ohne defer).
   ============================================================ */
(function (w, d) {
  'use strict';

  const HD = w.HochamtData;
  const ROOT = d.documentElement;
  const PUBLIC = ROOT.dataset.adm === 'public';

  /* Die Verwaltung gehoert nicht in einen fremden Rahmen (Clickjacking): ein <iframe> auf
     einer anderen Seite bekommt nur eine leere Seite. Ein Server-Header (X-Frame-Options)
     waere besser, das geht bei einer statischen Seite aber nicht. */
  if (w.top !== w.self) {
    ROOT.style.display = 'none';
    try {
      w.top.location.href = w.self.location.href;
    } catch {
      /* ueber fremde Adresse geblockt: die Seite bleibt verborgen */
    }
  }
  const ACCOUNTS = 'admin/zugaenge.json';
  const KEY_SESSION = 'aug-admin-sitzung';
  const KEY_FAILS = 'aug-admin-fehlversuche';
  const KEY_LOG = 'aug-admin-protokoll';
  const IDLE_MS = 4 * 60 * 60 * 1000;
  const ITER = 600000;
  const MIN_PW = 12;

  const { esc, pad } = HD;
  const $ = (id) => d.getElementById(id);

  /* ---------- Speicher im Browser (kann in privaten Fenstern fehlen) ---------- */
  const store = (() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      try {
        const s = w[name];
        s.setItem('aug-probe', '1');
        s.removeItem('aug-probe');
        return s;
      } catch {
        /* naechsten Speicher versuchen */
      }
    }
    return null;
  })();
  function get(key) {
    try {
      return JSON.parse(store.getItem(key));
    } catch {
      return null;
    }
  }
  function put(key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
    } catch {
      /* Speicher voll oder gesperrt */
    }
  }
  function drop(key) {
    try {
      store.removeItem(key);
    } catch {
      /* nichts zu tun */
    }
  }

  /* ---------- Sitzung ---------- */
  function session() {
    const s = get(KEY_SESSION);
    return s && s.benutzer && s.bis > Date.now() ? s : null;
  }
  const pageName = () => location.pathname.split('/').pop() || 'index.html';

  /* Rollen: "admin" darf zusaetzlich Zugaenge verwalten, "redaktion" pflegt
     Inhalte. Zugaenge ohne Angabe (aus der ersten Fassung) gelten als Admin. */
  /* Ohne Angabe gilt "admin" (so entstanden die ersten Zugaenge). Steht aber etwas anderes als
     "admin" da (ein Tippfehler, eine Zahl), gilt die Redaktion, und ohne Zugang auch: im Zweifel
     weniger Rechte. */
  /* "entwickler" steht ueber "admin": darf alles wie ein Admin und dazu die
     Mitteilungen der Verwaltung schreiben; nur Entwickler vergeben diese Rolle. */
  const ROLES = ['redaktion', 'admin', 'entwickler'];
  const roleOf = (acc) => {
    if (!acc) return 'redaktion';
    const raw = acc.rolle;
    if (raw === undefined || raw === null || raw === '') return 'admin';
    const r = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    return r === 'admin' || r === 'entwickler' ? r : 'redaktion';
  };
  /* Admin oder hoeher */
  const adminRole = (acc) => roleOf(acc) !== 'redaktion';
  const isAdmin = () => adminRole(session());
  const isDev = () => roleOf(session()) === 'entwickler';

  /* Rechte der Redaktion: Bereiche (je eine Seite der Verwaltung) und einzelne
     Runden. Admins duerfen alles. Redaktionszugaenge ohne Angabe "rechte" (aus
     der Zeit davor) duerfen ebenfalls alles, damit niemand ausgesperrt wird.
     Gespeichert als rechte: { bereiche: [Schluessel], runden: [Runden-IDs] };
     der Schluessel "runden" bedeutet alle Runden samt Anlegen, Loeschen und
     Reihenfolge, sonst nur die einzeln genannten Runden bearbeiten. */
  /* Gruppen und Reihenfolge wie in der Seitenleiste (NAV); "entry" nennt den
     zusammengefassten Eintrag der Leiste, unter dem die Seite als Reiter steht.
     Die Schluessel (key) stehen so in admin/zugaenge.json: nie umbenennen. */
  const AREAS = [
    { key: 'neuigkeiten', label: 'Neuigkeiten', group: 'Aktuelles', page: 'neuigkeiten.html' },
    { key: 'termine', label: 'Veranstaltungen (Ausflüge, Feste …)', group: 'Aktuelles', page: 'termine.html' },
    { key: 'hochaemter', label: 'Hochämter', group: 'Aktuelles', page: 'hochaemter.html' },
    { key: 'plakat', label: 'Plakat Hochamt', entry: 'Plakate & QR-Codes', group: 'Aktuelles', page: 'plakat.html' },
    { key: 'wochenplakat', label: 'Plakat Wochenkalender', entry: 'Plakate & QR-Codes', group: 'Aktuelles', page: 'wochenplakat.html' },
    { key: 'qrcode', label: 'QR-Codes', entry: 'Plakate & QR-Codes', group: 'Aktuelles', page: 'qrcode.html' },
    { key: 'gottesdienste', label: 'Gottesdienstzeiten (mit Plänen & Aushängen)', group: 'Pfarre & Kloster', page: 'gottesdienste.html' },
    { key: 'wochenkalender', label: 'Wochenkalender (mit Heiligenkalender & Kirchenjahr)', group: 'Pfarre & Kloster', page: 'wochenkalender.html' },
    { key: 'kontakt', label: 'Pfarrkanzlei & Kontakt (mit Texten der Seite Kontakt)', group: 'Pfarre & Kloster', page: 'kontakt.html' },
    { key: 'mitbrueder', label: 'Mitbrüder', entry: 'Mitbrüder & Pfarrgemeinderat', group: 'Pfarre & Kloster', page: 'personen.html' },
    { key: 'pgr', label: 'Pfarrgemeinderat', entry: 'Mitbrüder & Pfarrgemeinderat', group: 'Pfarre & Kloster', page: 'pgr.html' },
    { key: 'predigten', label: 'Predigten & Ansprachen', group: 'Pfarre & Kloster', page: 'predigten.html' },
    { key: 'rundgang', label: 'Kirchenrundgang', group: 'Pfarre & Kloster', page: 'rundgang.html' },
    { key: 'texte', label: 'Texte der Seiten (Pfarrer, Sakramente, Führungen …)', group: 'Pfarre & Kloster', page: 'texte.html' },
    { key: 'musik-personen', label: 'Leitung & Organisten', entry: 'Leitung, Organisten & Solisten', group: 'Kirchenmusik', page: 'personen.html' },
    { key: 'solisten', label: 'Solisten', entry: 'Leitung, Organisten & Solisten', group: 'Kirchenmusik', page: 'solisten.html' },
    { key: 'repertoire', label: 'Repertoire & Komponisten', group: 'Kirchenmusik', page: 'repertoire.html' },
    { key: 'paten', label: 'Paten & Spenden (Paten, Ehrenpaten, Spendenmöglichkeiten)', group: 'Kirchenmusik', page: 'paten.html' },
    { key: 'cds', label: 'CDs', entry: 'CDs & Galerie', group: 'Kirchenmusik', page: 'cds.html' },
    { key: 'galerie', label: 'Galerie (Fotos, Videos, Aufnahmen)', entry: 'CDs & Galerie', group: 'Kirchenmusik', page: 'galerie.html' },
    { key: 'musik-texte', label: 'Texte der Kirchenmusik (Leitung, Chor, Orchester, Orgeln …)', group: 'Kirchenmusik', page: 'texte.html' },
    { key: 'asp-gottesdienste', label: 'Gottesdienste & Termine (mit Monatsblatt erstellen)', group: 'Pfarre Aspersdorf', page: 'aspersdorf-gottesdienste.html' },
    { key: 'asp-wochen', label: 'Monatsblätter (PDF) auf der Website', entry: 'Monatsblatt', group: 'Pfarre Aspersdorf', page: 'aspersdorf-wochen.html' },
    { key: 'asp-personen', label: 'Pfarrer & Leitung', entry: 'Pfarrer & Gremien', group: 'Pfarre Aspersdorf', page: 'personen.html' },
    { key: 'asp-gremien', label: 'Pfarrgemeinderat & Vermögensverwaltungsrat', entry: 'Pfarrer & Gremien', group: 'Pfarre Aspersdorf', page: 'aspersdorf-gremien.html' },
    { key: 'asp-friedhof', label: 'Friedhofsgebühren', group: 'Pfarre Aspersdorf', page: 'aspersdorf-friedhof.html' },
    { key: 'asp-texte', label: 'Texte der Seiten (Leitung, Kirche, Sakramente, Friedhof …)', group: 'Pfarre Aspersdorf', page: 'texte.html' },
    { key: 'startseite', label: 'Fotos (Titelfotos, Fotos der Seiten, Das könnte Sie interessieren)', group: 'Website', page: 'startseite.html' },
    { key: 'hinweise', label: 'Wichtiger Hinweis (oben auf der Website)', entry: 'Hinweis & Zitate', group: 'Website', page: 'hinweise.html' },
    { key: 'sprueche', label: 'Zitate (unten auf den Seiten)', entry: 'Hinweis & Zitate', group: 'Website', page: 'sprueche.html' },
    { key: 'geschichte', label: 'Geschichte (Zeittafel der Augustinerkirche)', group: 'Website', page: 'geschichte.html' },
    { key: 'design', label: 'Kopfzeile (Farbe, Logo, Name)', entry: 'Aussehen & Menü', group: 'Website', page: 'design.html' },
    { key: 'farben', label: 'Farben ändern (ansehen darf jeder)', entry: 'Aussehen & Menü', group: 'Website', page: 'farben.html' },
    { key: 'navigation', label: 'Menü der Website', entry: 'Aussehen & Menü', group: 'Website', page: 'navigation.html' },
    { key: 'woerterbuch', label: 'Wörterbuch (Übersetzungen der Website)', group: 'Website', page: 'woerterbuch.html' },
    { key: 'rechtliches', label: 'Impressum & Datenschutz', group: 'Website', page: 'rechtliches.html' },
  ];
  /* "Runden" gehoert zu Pfarre & Kloster, steht aber wegen der Einzelauswahl getrennt */
  const RUNDEN_KEY = 'runden';

  /* null = darf alles */
  function rightsOf(acc) {
    if (!acc) return { bereiche: [], runden: [] };
    if (adminRole(acc) || !acc.rechte) return null;
    const r = acc.rechte;
    return {
      bereiche: Array.isArray(r.bereiche) ? r.bereiche.map(String) : [],
      runden: Array.isArray(r.runden) ? r.runden.map(String) : [],
      freigabe: !!r.freigabe
    };
  }
  /* Redaktion mit Freigabe: Meldungen werden nur als Entwurf gespeichert, ein Admin gibt sie frei */
  const needsApproval = () => {
    const r = rightsOf(session());
    return !!r && r.freigabe;
  };
  const can = (key) => {
    const r = rightsOf(session());
    return !r || r.bereiche.includes(key);
  };
  const canRunde = (id) => {
    const r = rightsOf(session());
    return !r || r.bereiche.includes(RUNDEN_KEY) || r.runden.includes(String(id));
  };
  const canAllRunden = () => can(RUNDEN_KEY);
  const canAnyRunde = () => {
    const r = rightsOf(session());
    return !r || r.bereiche.includes(RUNDEN_KEY) || r.runden.length > 0;
  };
  /* Schluessel einer Seite der Verwaltung ('' = fuer alle offen) */
  function rightOfPage(page) {
    if (page === 'runden.html') return RUNDEN_KEY;
    /* Spenden & Moeglichkeiten liegen in derselben Datei wie die Paten */
    if (page === 'spenden.html') return 'paten';
    /* Die Entdecken-Bilder der Startseite gehoeren zu den Titelfotos */
    if (page === 'entdecken.html') return 'startseite';
    /* Fotos der Seiten gehoeren ebenfalls zu den Titelfotos (Recht fuer Fotos der Website) */
    if (page === 'fotos.html') return 'startseite';
    /* Das Monatsblatt gehoert zu den Gottesdiensten & Terminen von Aspersdorf (dieselbe Datei) */
    if (page === 'aspersdorf-monatsblatt.html' || page === 'aspersdorf-termine.html' || page === 'aspersdorf-wochenkalender.html') return 'asp-gottesdienste';
    /* Plaene und Aushaenge unter den Gottesdienstzeiten gehoeren zu den Gottesdienstzeiten der Augustinerkirche */
    if (page === 'zeiten-bilder.html') return 'gottesdienste';
    /* Der Heiligenkalender gehoert zum Wochenkalender */
    if (page === 'heiligenkalender.html') return 'wochenkalender';
    if (page === 'personen.html') return personenKey(personenBereich());
    /* Texte der Seiten: Augustinerkirche oder Aspersdorf, je mit eigenem Recht */
    if (page === 'texte.html') return texteKey(new URLSearchParams(location.search).get('bereich'));
    /* Farben ansehen und kopieren darf jeder, aendern nur mit dem Recht 'farben' */
    if (page === 'farben.html') return '';
    const a = AREAS.find((x) => x.page === page);
    return a ? a.key : '';
  }
  const allowed = (key) => !key || (key === RUNDEN_KEY ? canAnyRunde() : can(key));

  /* Ohne gueltige Sitzung sofort zur Anmeldung, bevor die Seite sichtbar wird;
     Seiten nur fuer Admins (<html data-adm-rolle="admin">), nur fuer Entwickler
     (data-adm-rolle="entwickler") und Seiten ohne
     Berechtigung leiten sonst zur Uebersicht */
  if (!PUBLIC && !session()) {
    ROOT.style.visibility = 'hidden';
    location.replace(`index.html?weiter=${encodeURIComponent(pageName() + location.search)}`);
  } else if (!PUBLIC && ROOT.dataset.admRolle === 'admin' && !isAdmin()) {
    ROOT.style.visibility = 'hidden';
    location.replace('uebersicht.html?hinweis=nur-admin');
  } else if (!PUBLIC && ROOT.dataset.admRolle === 'entwickler' && !isDev()) {
    ROOT.style.visibility = 'hidden';
    location.replace('uebersicht.html?hinweis=kein-recht');
  } else if (!PUBLIC && !allowed(rightOfPage(pageName()))) {
    ROOT.style.visibility = 'hidden';
    location.replace('uebersicht.html?hinweis=kein-recht');
  }

  /* ---------- Datum ---------- */
  const isoOf = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  const isoToday = () => isoOf(new Date());
  /* Ende nach Mitternacht (z. B. Christmette 23:00 bis 00:15): liegt das Ende vor dem Beginn, endet der Termin
     am naechsten Tag. Damit Tippfehler auffallen, hoechstens 12 Stunden; Ende gleich Beginn ist ein Fehler.
     endCheck liefert den Fehlertext oder ''; Zeiten als "HH:MM" */
  const hmMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  function endCheck(start, end) {
    if (!start || !end) return '';
    const d = hmMin(end) - hmMin(start);
    if (d > 0) return '';
    if (d === 0) return 'Das Ende muss nach dem Beginn liegen.';
    if (d + 1440 > 720) return 'Das Ende liegt vor dem Beginn. Endet der Termin erst nach Mitternacht, darf er höchstens 12 Stunden dauern.';
    return '';
  }
  const endsNextDay = (start, end) => !!(start && end && hmMin(end) < hmMin(start) && !endCheck(start, end));
  /* Hinweis "endet am nächsten Tag" neben dem Ende ein- und ausblenden; liefert die Funktion zum Auffrischen
     (nach dem Fuellen des Formulars aufrufen). aktiv(): darf der Hinweis gerade gelten (z. B. ohne Enddatum) */
  function wireNextDay(startEl, endEl, hintEl, aktiv = () => true) {
    const upd = () => {
      if (hintEl) hintEl.hidden = !(aktiv() && endsNextDay(HD.isoTime(startEl.value), HD.isoTime(endEl.value)));
    };
    for (const el of [startEl, endEl]) for (const ev of ['input', 'change']) el.addEventListener(ev, upd);
    return upd;
  }
  function fmtDate(iso) {
    const dt = HD.dateFromIso(iso);
    return `${HD.WEEKDAYS[dt.getDay()]}, ${dt.getDate()}. ${HD.MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
  }
  function fmtShort(iso) {
    const dt = HD.dateFromIso(iso);
    return `${HD.WEEKDAYS_SHORT[dt.getDay()]} ${pad(dt.getDate())}.${pad(dt.getMonth() + 1)}.${dt.getFullYear()}`;
  }

  /* ---------- Symbole (Linien, 24er-Raster) ---------- */
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 7.5l3 3"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3"/>',
    folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 10"/>',
    logout: '<path d="M9 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H9M16 16l4-4-4-4M20 12H10"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="1.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    news: '<path d="M4 5h13v14H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M17 9h3v8.5a1.5 1.5 0 0 1-3 0M7.5 9h6M7.5 12.5h6M7.5 16h4"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16.5 6.5l3 3M14 9l2 2"/>',
    alert: '<path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-9 9"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" stroke-width="2.6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c2.1.7 3.5 2.8 3.5 5.6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7h8M8 11h6"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
    disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    calendarWeek: '<rect x="3" y="5" width="18" height="16" rx="1.5"/><path d="M3 10h18M8 3v4M16 3v4M7 14.5h10"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    quote: '<path d="M10 7H6a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3v1.5A2.5 2.5 0 0 1 6.5 18M20 7h-4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3v1.5a2.5 2.5 0 0 1-2.5 2.5"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.9 1.5-1.9-.3-1 .4-2.1 1.5-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8.2-7.5 9.5-4.3-1.3-7.5-5-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v1M14 20h1M18 18h3v3h-3z"/>',
    history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4"/><path d="M12 8v4.5l3 2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>'
  };
  const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;

  /* ---------- Passwoerter ---------- */
  const enc = new TextEncoder();
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const cryptoReady = () => !!(w.crypto && w.crypto.subtle);

  async function derive(password, salt, iter) {
    const key = await crypto.subtle.importKey('raw', enc.encode(String(password).normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(salt), iterations: iter }, key, 256);
    return toB64(bits);
  }
  const normUser = (s) => String(s || '').trim().toLowerCase();
  const stampOf = (acc) => String(acc.hash || '').slice(0, 16);

  function parseAccounts(text) {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data && data.zugaenge;
    return Array.isArray(list) ? list.filter((a) => a && a.benutzer && a.salt && a.hash) : [];
  }
  function accountsJSON(list) {
    return JSON.stringify({
      hinweis: 'Zugänge zur Verwaltung (admin/). Passwörter stehen hier nur als Prüfsumme (PBKDF2-SHA256), nie im Klartext. Bearbeiten über admin/zugaenge.html.',
      zugaenge: list
    }, null, 2) + '\n';
  }
  /* Entwickler-Code: ohne ihn laesst sich die Rolle Entwickler nicht vergeben
     (admin/zugaenge.html). Hier steht nur seine Pruefsumme (PBKDF2-SHA256). */
  const DEV_CODE = { salt: 'RMBdt0feRjP16llsWXx/PA==', iter: 600000, hash: 'xxTZ72nVhfNyc38vPuOBSr2MdRYqicCAMXlgp8kRnYQ=' };
  async function checkDevCode(code) {
    return (await derive(String(code).trim(), DEV_CODE.salt, DEV_CODE.iter)) === DEV_CODE.hash;
  }
  /* rechte nur fuer die Redaktion; Admins und Entwickler brauchen keine */
  async function makeAccount({ benutzer, name, passwort, rolle, rechte }) {
    const salt = toB64(crypto.getRandomValues(new Uint8Array(16)));
    const acc = {
      benutzer: normUser(benutzer),
      name: String(name || '').trim() || normUser(benutzer),
      salt, iter: ITER,
      hash: await derive(passwort, salt, ITER),
      rolle: ROLES.includes(rolle) ? rolle : 'redaktion',
      angelegt: isoToday()
    };
    if (acc.rolle === 'redaktion' && rechte) acc.rechte = rechte;
    return acc;
  }
  async function checkPassword(acc, passwort) {
    return (await derive(passwort, acc.salt, acc.iter || ITER)) === acc.hash;
  }

  /* Passwort pruefen: liefert den Grund, warum es nicht geht, sonst ''. Das Passwort steht
     nur als Pruefsumme in zugaenge.json, deshalb sollte es nicht zu kurz sein. */
  function pwProblem(pw, user = '') {
    if (pw.length < MIN_PW) return `Das Passwort braucht mindestens ${MIN_PW} Zeichen.`;
    const low = pw.toLowerCase();
    const u = normUser(user);
    if (u && (low === u || (u.length >= 4 && low.includes(u)))) return 'Das Passwort darf den Benutzernamen nicht enthalten.';
    return '';
  }

  /* Staerke grob einschaetzen: 0 leer, 1 zu kurz/schwach … 4 sehr gut */
  function pwLevel(pw) {
    if (!pw) return 0;
    if (pw.length < MIN_PW) return 1;
    let score = 1;
    if (pw.length >= 14) score++;
    if (/[a-zäöüß]/.test(pw) && /[A-ZÄÖÜ]/.test(pw)) score++;
    if (/\d/.test(pw) || /[^\p{L}\s]/u.test(pw)) score++;
    return Math.min(score, 4);
  }
  const PW_WORDS = ['Orgel', 'Kerze', 'Psalm', 'Choral', 'Kantor', 'Glocke', 'Altar', 'Kanzel', 'Hymnus', 'Credo', 'Gloria', 'Sanctus',
    'Kyrie', 'Motette', 'Kantate', 'Fuge', 'Toccata', 'Sonate', 'Geige', 'Pauke', 'Posaune', 'Harfe', 'Laute', 'Tenor', 'Sopran',
    'Bariton', 'Kapelle', 'Kloster', 'Garten', 'Brunnen', 'Turm', 'Fenster', 'Pfeiler', 'Bogen', 'Portal', 'Krypta', 'Laterne',
    'Leuchter', 'Kelch', 'Rose', 'Lilie', 'Linde', 'Eiche', 'Ahorn', 'Flieder', 'Efeu', 'Taube', 'Adler', 'Lamm', 'Anker', 'Stern',
    'Sonne', 'Mond', 'Komet', 'Wolke', 'Regen', 'Nebel', 'Morgen', 'Abend', 'Advent', 'Ostern', 'Sommer', 'Winter', 'Herbst', 'Donau',
    'Hofburg', 'Augustin', 'Monika', 'Ambrosius', 'Mailand', 'Ostia', 'Karthago', 'Pergament', 'Feder', 'Tinte', 'Siegel', 'Schlüssel',
    'Buch', 'Brief', 'Lied', 'Klang', 'Takt', 'Akkord', 'Melodie', 'Stimme', 'Echo', 'Stille', 'Frieden', 'Freude', 'Hoffnung', 'Segen',
    'Licht', 'Gold', 'Silber', 'Marmor', 'Bronze', 'Kupfer', 'Purpur', 'Brokat', 'Mosaik', 'Fresko', 'Kuppel', 'Kreuzgang', 'Zither',
    'Flöte', 'Oboe', 'Fagott', 'Cello', 'Kontrabass', 'Trompete', 'Horn', 'Kantorei', 'Vesper', 'Matutin', 'Laudes', 'Pilger', 'Brücke'];
  function randomIndex(n) {
    const max = Math.floor(0x100000000 / n) * n;
    const buf = new Uint32Array(1);
    do crypto.getRandomValues(buf); while (buf[0] >= max);
    return buf[0] % n;
  }
  /* Merkbares, aber starkes Passwort: vier Woerter und eine Zahl */
  function suggestPassword() {
    const words = Array.from({ length: 4 }, () => PW_WORDS[randomIndex(PW_WORDS.length)]);
    return `${words.join('-')}-${10 + randomIndex(90)}`;
  }

  /* ---------- Fehlversuche: nach 5 falschen Eingaben kurze Wartezeit ---------- */
  function lockLeft() {
    const f = get(KEY_FAILS);
    return f && f.bis > Date.now() ? Math.ceil((f.bis - Date.now()) / 1000) : 0;
  }
  function registerFail() {
    const f = get(KEY_FAILS) || { n: 0 };
    f.n += 1;
    if (f.n >= 5) f.bis = Date.now() + Math.min(300, 30 * 2 ** (f.n - 5)) * 1000;
    put(KEY_FAILS, f);
  }

  async function fetchText(path) {
    const res = await fetch(`../${path}`, { cache: 'no-store' });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res.text();
  }

  /* Anmelden gegen die Zugaenge, die der Webserver ausliefert */
  async function login(benutzer, passwort) {
    if (!cryptoReady()) throw Object.assign(new Error('unsicher'), { code: 'insecure' });
    if (lockLeft()) throw Object.assign(new Error('gesperrt'), { code: 'locked' });
    const accounts = parseAccounts(await fetchText(ACCOUNTS));
    const acc = accounts.find((a) => a.benutzer === normUser(benutzer));
    /* Auch bei unbekanntem Namen rechnen, damit die Antwort gleich lange dauert */
    const ok = acc ? await checkPassword(acc, passwort) : (await derive(passwort, 'AAAAAAAAAAAAAAAAAAAAAA==', ITER), false);
    if (!ok) {
      registerFail();
      throw Object.assign(new Error('falsch'), { code: lockLeft() ? 'locked' : 'wrong' });
    }
    /* Sendet der Webserver den angemeldeten Benutzer und heisst er wie ein persoenlicher Zugang,
       muss die Anmeldung dazu passen (sonst koennte sich jemand mit fremder Rolle anmelden).
       Ein gemeinsamer Server-Zugang (z. B. "admin", den es hier nicht gibt) ist nur die Haustuer:
       dann entscheidet die Anmeldung hier. Ohne Header wie bisher. */
    await serverMode();
    if (serverBinds(accounts) && acc.benutzer !== serverUser) {
      throw Object.assign(new Error('Server-Benutzer'), { code: 'server', serverUser });
    }
    drop(KEY_FAILS);
    startSession(acc);
    return acc;
  }
  function startSession(acc) {
    put(KEY_SESSION, { benutzer: acc.benutzer, name: acc.name, rolle: roleOf(acc), rechte: acc.rechte || null, stamp: stampOf(acc), bis: Date.now() + IDLE_MS });
  }
  function logout(reason) {
    drop(KEY_SESSION);
    location.replace(`index.html${reason ? `?hinweis=${reason}` : ''}`);
  }

  /* Gibt es den Zugang noch und gilt das Passwort noch? Sonst abmelden.
     Geprueft wird gegen die Datei des Webservers und, falls verbunden,
     gegen die im Projektordner (dort kann sie neuer sein). Ist keine
     der beiden lesbar (z. B. offline), bleibt die Sitzung bestehen. */
  async function verifySession() {
    const s = session();
    if (!s) return;
    await serverMode();
    const sources = [() => fetchText(ACCOUNTS)];
    if (folder.state === 'ok') sources.push(() => folder.read(ACCOUNTS));
    let readable = false;
    for (const src of sources) {
      try {
        const list = parseAccounts(await src());
        readable = true;
        if (serverBinds(list) && s.benutzer !== serverUser) return logout('ungueltig');
        const acc = list.find((a) => a.benutzer === s.benutzer);
        if (acc && stampOf(acc) === s.stamp) {
          /* Name, Rolle oder Rechte koennen sich inzwischen geaendert haben */
          const rightsChanged = JSON.stringify(acc.rechte || null) !== JSON.stringify(s.rechte || null);
          if (acc.name !== s.name || roleOf(acc) !== roleOf(s) || rightsChanged) {
            put(KEY_SESSION, { ...s, name: acc.name, rolle: roleOf(acc), rechte: acc.rechte || null });
            if (roleOf(acc) !== roleOf(s) || rightsChanged) location.reload();
          }
          return;
        }
      } catch {
        /* naechste Quelle */
      }
    }
    if (readable) logout('ungueltig');
  }

  /* ---------- Projektordner (File System Access API) ---------- */
  function idb(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('aug-admin', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('kv');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('kv', mode);
        const req = fn(tx.objectStore('kv'));
        tx.oncomplete = () => { db.close(); resolve(req.result); };
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }
  const idbGet = (k) => idb('readonly', (s) => s.get(k));
  const idbSet = (k, v) => idb('readwrite', (s) => s.put(v, k));
  const idbDel = (k) => idb('readwrite', (s) => s.delete(k));

  async function handleFor(dir, path, create) {
    const parts = path.split('/');
    let cur = dir;
    for (const part of parts.slice(0, -1)) cur = await cur.getDirectoryHandle(part, { create: !!create });
    return cur.getFileHandle(parts[parts.length - 1], { create: !!create });
  }
  async function existsIn(dir, path) {
    try {
      await handleFor(dir, path, false);
      return true;
    } catch {
      return false;
    }
  }

  /* Kurze Pruefsumme eines Textes (FNV-1a), um zu erkennen, ob sich der Inhalt geaendert hat */
  function hashText(t) {
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `${(h >>> 0).toString(36)}:${t.length}`;
  }
  /* ---------- Server-Modus ----------
     Meldet der Webserver mit dem Kopf "X-Aug-Schreiben: ja", dass er Aenderungen der Verwaltung
     annimmt (nginx oder Apache, siehe tools/server), gibt es keinen Projektordner: Dateien werden
     dort gelesen (GET), geschrieben (PUT) und geloescht (DELETE), wo die Website liegt. Die beiden
     Klassen haben dieselben Methoden wie Ordner und Dateien der File System Access API, damit
     der Rest der Verwaltung nichts davon merkt. Vor unbefugtem Schreiben schuetzt der Webserver
     (Anmeldung, Liste der beschreibbaren Pfade), nicht diese Seite. */
  function serverUrl(path) {
    const parts = path.split('/');
    /* nie aus der Website hinaus: kein "..", kein "." und keine leeren Teile (ausser am Ende, bei Ordnern) */
    if (parts.some((p, i) => p === '..' || p === '.' || (p === '' && i < parts.length - 1))) {
      throw new DOMException(`Ungültiger Pfad: ${path}`, 'SyntaxError');
    }
    return `../${parts.map(encodeURIComponent).join('/')}`;
  }
  const notFoundError = (path) => new DOMException(`„${path}“ gibt es auf dem Server nicht.`, 'NotFoundError');
  function serverError(res, path, verb) {
    const verboten = 'Der Server erlaubt dort kein Schreiben (PUT und DELETE sind nur für data/ und assets/ eingerichtet).';
    const was = {
      401: 'Der Server verlangt eine Anmeldung. Bitte die Seite neu laden und beim Server anmelden.',
      403: 'Der Server erlaubt dort kein Schreiben (Dateirechte oder Zugriffsregeln).',
      405: verboten,
      /* ein PUT auf einen Pfad ausserhalb der freigegebenen Ordner endet bei nginx in 404 */
      404: verb === 'PUT' || verb === 'MKCOL' ? verboten : 'Die Datei gibt es auf dem Server nicht.',
      413: 'Die Datei ist dem Server zu groß (client_max_body_size).',
      429: 'Zu viele Anfragen in kurzer Zeit. Bitte einen Moment warten und noch einmal versuchen.',
      507: 'Auf dem Server ist kein Speicherplatz mehr frei.'
    }[res.status] || `Der Server antwortet mit HTTP ${res.status}.`;
    return Object.assign(new Error(`${was} (${verb} ${path})`), { status: res.status, name: res.status === 401 || res.status === 403 ? 'NotAllowedError' : 'Error' });
  }
  async function serverPut(path, body) {
    /* Bremst der Server (429, z. B. bei vielen Fotos auf einmal), kurz warten und noch einmal */
    const put = async () => {
      for (let i = 0; ; i++) {
        const r = await fetch(serverUrl(path), { method: 'PUT', body, headers: body.type ? { 'Content-Type': body.type } : {} });
        if (r.status !== 429 || i >= 4) return r;
        await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
      }
    };
    let res = await put();
    if (res.status === 409) {
      /* Der Ordner fehlt (Apache/WebDAV legt ihn nicht von selbst an): anlegen, dann noch einmal */
      let dir = '';
      for (const part of path.split('/').slice(0, -1)) {
        dir += `${part}/`;
        const made = await fetch(serverUrl(dir), { method: 'MKCOL' });
        if (!made.ok && made.status !== 405) throw serverError(made, dir, 'MKCOL');   /* 405: gibt es schon */
      }
      res = await put();
    }
    if (!res.ok) throw serverError(res, path, 'PUT');
  }
  class ServerFile {
    constructor(path) {
      this.kind = 'file';
      this.path = path;
      this.name = path.split('/').pop();
    }
    async getFile() {
      const res = await fetch(serverUrl(this.path), { cache: 'no-store' });
      if (res.status === 404) throw notFoundError(this.path);
      if (!res.ok) throw serverError(res, this.path, 'GET');
      const blob = await res.blob();
      const modified = Date.parse(res.headers.get('Last-Modified') || '');
      return new File([blob], this.name, { type: blob.type, lastModified: Number.isNaN(modified) ? 0 : modified });
    }
    async createWritable() {
      const parts = [];
      return {
        write: async (data) => { parts.push(data); },
        close: async () => serverPut(this.path, parts.length === 1 && parts[0] instanceof Blob ? parts[0] : new Blob(parts))
      };
    }
  }
  class ServerDir {
    constructor(prefix, name) {
      this.kind = 'directory';
      this.prefix = prefix;
      this.name = name;
    }
    async getDirectoryHandle(name) {
      return new ServerDir(`${this.prefix}${name}/`, name);
    }
    async getFileHandle(name, options) {
      const path = this.prefix + name;
      if (!(options && options.create)) {
        const res = await fetch(serverUrl(path), { method: 'HEAD', cache: 'no-store' });
        if (res.status === 404) throw notFoundError(path);
        if (!res.ok) throw serverError(res, path, 'HEAD');
      }
      return new ServerFile(path);
    }
    async removeEntry(name) {
      const path = this.prefix + name;
      const res = await fetch(serverUrl(path), { method: 'DELETE' });
      if (res.status === 404) throw notFoundError(path);
      if (!res.ok) throw serverError(res, path, 'DELETE');
    }
  }
  let serverFlag;
  /* Am Server angemeldeter Benutzer (Header X-Aug-Benutzer, nur wenn der Webserver ihn sendet), sonst '' */
  let serverUser = '';
  /* Ist der Server-Benutzer ein persoenlicher Zugang (gleicher Benutzername)? Dann ist die
     Anmeldung an ihn gebunden; sonst (gemeinsamer Server-Zugang) gilt er nur als Haustuer */
  const serverBinds = (list) => !!serverUser && list.some((a) => a.benutzer === serverUser);
  async function serverMode() {
    if (serverFlag === undefined) {
      try {
        const res = await fetch(w.location.href, { method: 'HEAD', cache: 'no-store' });
        serverFlag = res.headers.get('X-Aug-Schreiben') === 'ja';
        serverUser = normUser(res.headers.get('X-Aug-Benutzer'));
      } catch {
        serverFlag = false;
      }
    }
    return serverFlag;
  }

  const folder = {
    supported: typeof w.showDirectoryPicker === 'function',
    server: false,       /* true: die Verwaltung liegt auf dem Webserver und speichert dort direkt */
    state: 'none',       /* unsupported | none | prompt | ok */
    handle: null,
    subs: new Set(),
    /* Pfad -> Stand der Datei beim letzten Lesen oder Schreiben (fuer Aenderungen von aussen) */
    seen: new Map(),
    on(fn) { this.subs.add(fn); },
    async read(path) {
      const file = await (await handleFor(this.handle, path, false)).getFile();
      const text = await file.text();
      this.seen.set(path, { stamp: `${file.lastModified}:${file.size}`, hash: hashText(text) });
      return text;
    },
    /* Wurde die Datei seit dem Lesen von einem anderen Programm oder Tab veraendert, wird
       nicht ueberschrieben: sonst gingen diese Aenderungen verloren. Nur der Inhalt zaehlt,
       ein reines Neuschreiben mit gleichem Text (z. B. durch git) stoert nicht. */
    async checkFresh(path) {
      const before = this.seen.get(path);
      if (!before) return;
      let file;
      try {
        file = await (await handleFor(this.handle, path, false)).getFile();
      } catch {
        return;   /* Datei inzwischen weg: neu anlegen ist in Ordnung */
      }
      if (`${file.lastModified}:${file.size}` === before.stamp) return;
      if (hashText(await file.text()) === before.hash) return;
      throw Object.assign(new Error(`„${path}“ wurde inzwischen woanders geändert (Excel, ein anderer Tab, ein Git-Update …). Damit nichts überschrieben wird, wurde nicht gespeichert. Bitte die Seite neu laden und die Änderung noch einmal machen.`), { name: 'KonfliktError' });
    },
    /* Schreibt eine Datei. Wurde sie gerade von einem anderen Programm angefasst (Cloud-Sync,
       Virenscanner, Editor), meldet der Browser "state had changed since it was read from disk";
       dann klappt meist ein zweiter oder dritter Versuch. Die Meldung nennt die Datei. */
    async write(path, blob) {
      const RETRY = ['InvalidStateError', 'NotReadableError', 'NoModificationAllowedError'];
      await this.checkFresh(path);
      for (let attempt = 0; ; attempt++) {
        try {
          const fh = await handleFor(this.handle, path, true);
          const out = await fh.createWritable();
          await out.write(blob);
          await out.close();
          /* neuer Stand (nur Text-Dateien, die die Verwaltung auch liest) */
          if (GUARDED.test(path)) {
            const file = await fh.getFile();
            this.seen.set(path, { stamp: `${file.lastModified}:${file.size}`, hash: hashText(await file.text()) });
          }
          return;
        } catch (e) {
          /* Im Server-Modus auch bei einem kurzen Netzwerkfehler noch einmal versuchen (PUT ist wiederholbar) */
          if (attempt < 2 && (RETRY.includes(e && e.name) || (this.server && e instanceof TypeError))) {
            await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
            continue;
          }
          if (this.server && e instanceof TypeError) throw Object.assign(new Error(`„${path}“ ließ sich nicht speichern: keine Verbindung zum Server, oder die Anmeldung ist abgelaufen (z. B. bei Cloudflare Access). Bitte die Seite neu laden.`), { cause: e });
          if (this.server) throw Object.assign(new Error(`„${path}“ ließ sich nicht auf dem Server speichern: ${e && e.message || e}`), { cause: e });
          throw Object.assign(new Error(`„${path}“ lässt sich nicht schreiben (${e && e.message || e}). Ist die Datei noch in einem anderen Programm geöffnet (z. B. Excel)? Bitte dort schließen und noch einmal speichern. Liegt der Projektordner in OneDrive, kann auch der Sync stören.`), { cause: e });
        }
      }
    },
    exists(path) {
      return existsIn(this.handle, path);
    },
    async readBlob(path) {
      return (await handleFor(this.handle, path, false)).getFile();
    },
    async remove(path) {
      const parts = path.split('/');
      let cur = this.handle;
      for (const part of parts.slice(0, -1)) cur = await cur.getDirectoryHandle(part);
      await cur.removeEntry(parts[parts.length - 1]);
    },
    async restore() {
      if (await serverMode()) {
        this.server = true;
        this.supported = true;
        this.handle = new ServerDir('', w.location.host);
        return setFolderState('ok');
      }
      if (!this.supported) return setFolderState('unsupported');
      try {
        const h = await idbGet('ordner');
        if (!h) return setFolderState('none');
        this.handle = h;
        const p = await h.queryPermission({ mode: 'readwrite' });
        return setFolderState(p === 'granted' ? 'ok' : 'prompt');
      } catch {
        return setFolderState('none');
      }
    },
    async connect() {
      if (this.server) return true;
      let dir;
      try {
        dir = await w.showDirectoryPicker({ id: 'augustiner-website', mode: 'readwrite' });
      } catch (e) {
        if (e && e.name !== 'AbortError') toast(`Verbinden nicht möglich: ${e.message}`, 'err');
        return false;
      }
      if (!(await existsIn(dir, 'index.html')) || !(await existsIn(dir, 'data/news.csv'))) {
        toast('Das ist nicht der Projektordner. Bitte den Ordner wählen, in dem index.html liegt.', 'err');
        return false;
      }
      this.handle = dir;
      try {
        await idbSet('ordner', dir);
      } catch {
        /* dann gilt die Verbindung nur fuer diese Seite */
      }
      toast(`Projektordner „${dir.name}“ verbunden.`);
      await becomeOk();
      return true;
    },
    async allow() {
      if (this.server) return true;
      try {
        const p = await this.handle.requestPermission({ mode: 'readwrite' });
        if (p !== 'granted') {
          toast('Ohne Erlaubnis kann nicht direkt gespeichert werden.', 'err');
          return false;
        }
      } catch {
        return this.connect();
      }
      toast('Zugriff auf den Projektordner erlaubt.');
      await becomeOk();
      return true;
    },
    async disconnect() {
      if (this.server) return;
      try {
        await idbDel('ordner');
      } catch {
        /* nichts zu tun */
      }
      this.handle = null;
      setFolderState('none');
      toast('Projektordner getrennt. Änderungen gibt es jetzt als Download.');
    }
  };
  /* Erst offene Downloads in den Ordner schreiben, dann die Werkzeuge
     benachrichtigen (die ihre Daten dann aus dem Ordner neu laden) */
  async function becomeOk() {
    folder.state = 'ok';
    await flushPending();
    setFolderState('ok');
  }
  function setFolderState(state) {
    folder.state = state;
    renderFolderStrips();
    renderPending();
    for (const fn of folder.subs) fn(state);
  }

  function folderStripHTML() {
    switch (folder.state) {
      case 'ok':
        if (folder.server) {
          return `<span class="adm-folder-ico">${icon('checkCircle')}</span>` +
            `<div class="adm-folder-txt"><strong>Mit dem Server verbunden</strong><span class="adm-folder-sub">Änderungen sind sofort auf der Website zu sehen.</span></div>`;
        }
        return `<span class="adm-folder-ico">${icon('checkCircle')}</span>` +
          `<div class="adm-folder-txt"><strong>Projektordner verbunden</strong><span class="adm-folder-sub">Gespeichert wird in „${esc(folder.handle.name)}“.</span></div>` +
          '<button type="button" class="btn btn-quiet" data-folder="disconnect">Trennen</button>';
      case 'prompt':
        return `<span class="adm-folder-ico">${icon('folder')}</span>` +
          `<div class="adm-folder-txt"><strong>Zugriff auf „${esc(folder.handle.name)}“ erlauben</strong><span class="adm-folder-sub">Der Browser fragt nach jedem Neustart einmal nach.</span></div>` +
          `<button type="button" class="btn btn-dark" data-folder="allow">${icon('check')}Erlauben</button>`;
      case 'unsupported':
        return `<span class="adm-folder-ico">${icon('download')}</span>` +
          '<div class="adm-folder-txt"><strong>Speichern per Download</strong><span class="adm-folder-sub" title="Dieser Browser kann nicht direkt in einen Ordner speichern. Du bekommst geänderte Dateien zum Herunterladen, mit Angabe, wohin sie gehören.">Direkt speichern geht mit Chrome oder Edge am Computer.</span></div>';
      default:
        return `<span class="adm-folder-ico">${icon('folder')}</span>` +
          '<div class="adm-folder-txt"><strong>Projektordner nicht verbunden</strong><span class="adm-folder-sub">Bis dahin gibt es Änderungen als Download.</span></div>' +
          `<button type="button" class="btn btn-dark" data-folder="connect">${icon('folder')}Verbinden</button>`;
    }
  }
  /* Unten in der Seitenleiste nur, wenn alles verbunden ist; sonst sagt es der Streifen auf der Seite */
  function folderSideHTML() {
    if (folder.state !== 'ok') return '';
    return folder.server
      ? `${icon('checkCircle')}<span>Mit dem Server verbunden</span>`
      : `${icon('checkCircle')}<span title="Gespeichert wird in „${esc(folder.handle.name)}“">Ordner verbunden</span>` +
        '<button type="button" class="adm-side-folder-btn" data-folder="disconnect">Trennen</button>';
  }
  function renderFolderStrips() {
    d.querySelectorAll('[data-adm-folder]').forEach((el) => {
      el.className = `adm-folder is-${folder.state}`;
      el.hidden = folder.state === 'ok';
      el.innerHTML = folderStripHTML();
    });
    d.querySelectorAll('[data-adm-folder-side]').forEach((el) => {
      el.className = `adm-side-folder is-${folder.state}`;
      el.innerHTML = folderSideHTML();
    });
  }

  /* ---------- Lesen und Speichern ---------- */
  /* Text einer Projektdatei: aus dem verbundenen Ordner, sonst vom Webserver */
  /* Pfad -> 'ok' | 'fehlt' | 'fehler': Konnte eine Datei nicht gelesen werden (oder war sie
     kaputt), darf sie in dieser Sitzung nicht geschrieben werden, sonst waere der Rest weg. */
  const readState = new Map();
  /* Pfad -> Text beim letzten Lesen oder Speichern: daraus ergibt sich im Protokoll, was genau geaendert wurde */
  const lastText = new Map();
  const notFoundErr = (e) => !!e && (e.name === 'NotFoundError' || e.status === 404);
  /* Datendateien liegen oeffentlich auf dem Server: E-Mail-Adressen darin werden beim Speichern
     verschluesselt und beim Lesen wieder lesbar gemacht (HD.mailEncode/mailDecode). In der
     Verwaltung und im Protokoll erscheinen sie deshalb immer ganz normal. */
  const MAIL_FILE = /^data\/.+\.(json|csv)$/;
  const plainText = (path, text) => (MAIL_FILE.test(path) ? HD.mailDecode(text) : text);
  async function readText(path) {
    try {
      const text = plainText(path, folder.state === 'ok' ? await folder.read(path) : await fetchText(path));
      readState.set(path, 'ok');
      lastText.set(path, text);
      return text;
    } catch (e) {
      readState.set(path, notFoundErr(e) ? 'fehlt' : 'fehler');
      throw e;
    }
  }
  /* Datei als JSON lesen; eine Datei, die nicht zu lesen ist, sperrt das Schreiben */
  async function readJSON(path) {
    const text = await readText(path);
    try {
      return JSON.parse(text);
    } catch (e) {
      readState.set(path, 'fehler');
      throw e;
    }
  }
  const markUnreadable = (path) => readState.set(path, 'fehler');
  const GUARDED = /^(data\/.+\.(json|csv)|admin\/(zugaenge|mitteilungen)\.json)$/;
  const fileName = (path) => path.split('/').pop();
  const dirName = (path) => path.replace(/[^/]+$/, '') || './';
  function typeFor(path) {
    if (path.endsWith('.csv')) return 'text/csv;charset=utf-8';
    if (path.endsWith('.json')) return 'application/json;charset=utf-8';
    return '';
  }

  /* Noch herunterzuladende Dateien (ohne verbundenen Projektordner) */
  const pending = new Map();
  /* In dieser Sitzung gespeicherte Bilder: so erscheinen sie sofort, auch
     wenn sie (ohne Projektordner) erst noch heruntergeladen werden muessen */
  const localImages = new Map();
  function imageUrl(path) {
    return localImages.get(path) || HD.safeUrl(path, '../');
  }
  /* Warteschlange je Datei: Schreiben und Loeschen derselben Datei laufen streng nacheinander,
     auch wenn viele Fotos auf einmal hochgeladen werden oder zwei Ablaeufe gleichzeitig speichern.
     Ein Fehler haelt die Schlange nicht an (der Aufrufer bekommt ihn trotzdem).
     Atomar ist jeder einzelne Schreibvorgang schon: lokal schreibt der Browser (createWritable) in
     eine Zwischendatei und tauscht sie erst beim Schliessen aus; auf dem Server legen nginx und
     Apache (WebDAV-PUT) die Datei ebenfalls erst vollstaendig an und benennen sie dann um. */
  const queues = new Map();
  function serial(path, fn) {
    const run = (queues.get(path) || Promise.resolve()).then(fn);
    const tail = run.catch(() => { /* naechster Auftrag laeuft trotzdem */ });
    queues.set(path, tail);
    tail.then(() => { if (queues.get(path) === tail) queues.delete(path); });
    return run;
  }
  /* Speichert eine Datei im Projektordner; ohne Ordner wird sie zum
     Herunterladen vorgemerkt. Liefert true, wenn direkt gespeichert. */
  function saveFile(path, data) {
    return serial(path, () => saveFileNow(path, data));
  }
  async function saveFileNow(path, data) {
    if (GUARDED.test(path) && readState.get(path) === 'fehler') {
      throw new Error(`„${path}“ ließ sich vorher nicht lesen. Speichern würde den Rest der Datei überschreiben, deshalb wird nichts geändert. Bitte die Seite neu laden oder die Datei prüfen.`);
    }
    /* Nie eine kaputte oder leere JSON-Datei schreiben */
    if (typeof data === 'string' && path.endsWith('.json')) {
      try {
        if (JSON.parse(data) == null) throw new Error('leer');
      } catch (e) {
        throw Object.assign(new Error(`„${path}“ wurde nicht gespeichert: der Inhalt ist kein gültiges JSON.`), { cause: e });
      }
    }
    let blob = data instanceof Blob ? data : new Blob([data], { type: typeFor(path) });
    /* Eine Datei von der Festplatte (Auswahl, Ordner) zuerst in den Arbeitsspeicher holen: so wird
       eine seit dem Auswaehlen veraenderte Datei gleich bemerkt und nicht erst mitten im Schreiben */
    if (data instanceof Blob) {
      try {
        blob = new Blob([await data.arrayBuffer()], { type: data.type });
      } catch (e) {
        throw Object.assign(new Error(`Die Quelle für „${path}“ lässt sich nicht lesen (${e && e.message || e}). Bitte die Datei noch einmal wählen.`), { cause: e });
      }
    }
    if (blob.type.startsWith('image/')) {
      if (localImages.has(path)) URL.revokeObjectURL(localImages.get(path));
      localImages.set(path, URL.createObjectURL(blob));
    }
    const isText = /\.(json|csv)$/.test(path);
    const before = isText ? await previousText(path) : null;
    const after = isText ? await blob.text() : null;
    if (isText && MAIL_FILE.test(path)) {
      const encoded = HD.mailEncode(after);
      if (encoded !== after) blob = new Blob([encoded], { type: blob.type || typeFor(path) });
    }
    let direct = false;
    if (folder.state === 'ok') {
      await folder.write(path, blob);
      direct = true;
    } else {
      pending.set(path, { path, blob, done: false });
      renderPending();
    }
    if (isText) lastText.set(path, after);
    /* Neues Bild in assets/img: dazu eine kleine Fassung fuers Handy (<name>-m.webp, Liste data/bilder-klein.json) */
    /* Fotos der Hochaemter gibt es nur in einer (kleinen) Fassung */
    /* Fotos von Hochaemtern und Berichten (foto-N.webp) haben ihre eigene Vorschau (-v.webp) */
    if (/^assets\/img\/.+\.webp$/.test(path) && !/-[mv]\.webp$/.test(path) && !path.startsWith('assets/img/hochaemter/')
      && !/^assets\/img\/news\/\d{4}\/[^/]+\/foto-\d+\.webp$/.test(path) && blob.type === 'image/webp') await makeSmall(path, blob);
    noteChange(path, isText ? describeChange(path, before, after) : [`Datei gespeichert: ${fileName(path)}`]);
    return direct;
  }
  /* Stand vor dem Speichern: zuletzt gelesen, sonst frisch geholt (ohne den Schutz vor
     Ueberschreiben in folder.read zu beruehren); null, wenn es die Datei noch nicht gab */
  async function previousText(path) {
    if (lastText.has(path)) return lastText.get(path);
    try {
      return plainText(path, folder.state === 'ok' ? await (await folder.readBlob(path)).text() : await fetchText(path));
    } catch {
      return null;
    }
  }
  /* Kleine Fassung eines Bildes (900 px breit) fuers Handy; nur wenn das Bild deutlich groesser ist */
  const SMALL_LIST = 'data/bilder-klein.json';
  let smallChain = Promise.resolve();
  /* Gibt es zum neuen Bild keine kleine Fassung, darf auch keine alte mehr gelten: sonst zeigte die
     Website am Handy weiter das fruehere Bild, das unter demselben Namen lag (-m.webp und Eintrag
     in data/bilder-klein.json entfernen) */
  async function dropSmall(path) {
    const small = path.replace(/\.webp$/, '-m.webp');
    try {
      if (pending.has(small) || (folder.state === 'ok' && await folder.exists(small))) await discardFile(small);
    } catch { /* war schon weg */ }
    smallChain = smallChain.then(async () => {
      let data;
      try { data = await readJSON(SMALL_LIST); } catch { return; }
      const list = Array.isArray(data.bilder) ? data.bilder : [];
      if (list.includes(path)) await saveFile(SMALL_LIST, JSON.stringify({ ...data, bilder: list.filter((b) => b !== path) }, null, 2) + '\n');
    }).catch(() => { /* nur eine Liste */ });
    await smallChain;
  }
  async function makeSmall(path, blob) {
    let made = false;
    try {
      const bmp = await createImageBitmap(blob);
      const w = bmp.width;
      const h = bmp.height;
      if (w <= 1100) {
        if (bmp.close) bmp.close();
        return;
      }
      const W = 900;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = Math.round((h * W) / w);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      if (bmp.close) bmp.close();
      const small = await new Promise((r) => c.toBlob(r, 'image/webp', 0.78));
      if (!small || small.size >= blob.size * 0.85) return;
      await saveFile(path.replace(/\.webp$/, '-m.webp'), small);
      made = true;
      /* Liste ergaenzen (nacheinander, damit parallele Uploads sich nicht ueberschreiben) */
      smallChain = smallChain.then(async () => {
        let list = [];
        try { list = (await readJSON(SMALL_LIST)).bilder || []; } catch { /* Datei gibt es noch nicht */ }
        if (!list.includes(path)) await saveFile(SMALL_LIST, JSON.stringify({ breite: W, bilder: [...list, path].sort() }, null, 2) + '\n');
      }).catch(() => { /* die kleine Fassung ist nur eine Zugabe */ });
      await smallChain;
    } catch { /* ohne kleine Fassung gilt das Original */ } finally {
      if (!made) await dropSmall(path);
    }
  }
  const saveJSON = (path, data) => saveFile(path, JSON.stringify(data, null, 2) + '\n');
  /* Eine eben erst geschriebene Datei wieder verwerfen (z. B. Foto, das doch nicht
     uebernommen wird): aus dem Ordner loeschen bzw. aus der Download-Leiste nehmen */
  function discardFile(path) {
    return serial(path, () => discardFileNow(path));
  }
  async function discardFileNow(path) {
    /* Eben erst gespeichert und noch nicht protokolliert: dann taucht die Datei im Protokoll gar nicht auf */
    const queued = changeQueue.findIndex((c) => c.datei === path);
    if (queued >= 0) changeQueue.splice(queued, 1);
    else noteChange(path, [`Datei entfernt: ${fileName(path)}`]);
    if (pending.has(path)) {
      pending.delete(path);
      renderPending();
    }
    if (localImages.has(path)) {
      URL.revokeObjectURL(localImages.get(path));
      localImages.delete(path);
    }
    if (folder.state === 'ok') {
      try {
        await folder.remove(path);
      } catch {
        /* war schon weg */
      }
    }
  }

  /* Offene Downloads in den gerade verbundenen Ordner schreiben; was
     nicht geklappt hat, bleibt zum Herunterladen stehen */
  async function flushPending() {
    const open = [...pending.values()].filter((p) => !p.done);
    if (folder.state === 'ok') {
      try {
        for (const p of open) {
          await folder.write(p.path, p.blob);
          pending.delete(p.path);
        }
        if (open.length) toast(open.length === 1 ? `${fileName(open[0].path)} im Projektordner gespeichert.` : `${open.length} Dateien im Projektordner gespeichert.`);
        pending.clear();
      } catch (e) {
        toast(`Speichern nicht möglich: ${e.message}`, 'err');
      }
    }
    renderPending();
  }
  function renderPending() {
    let bar = $('adm-pending');
    const items = [...pending.values()];
    if (d.body) d.body.classList.toggle('has-pending', items.length > 0);
    if (!items.length) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = d.createElement('section');
      bar.id = 'adm-pending';
      bar.className = 'adm-pending';
      bar.setAttribute('aria-label', 'Noch zu speichern');
      d.body.appendChild(bar);
      bar.addEventListener('click', onPendingClick);
    }
    const allDone = items.every((p) => p.done);
    const list = items.map((p) =>
      `<code>${esc(fileName(p.path))}</code> in den Ordner <code>${esc(dirName(p.path))}</code>${p.done ? ' ✓' : ''}`
    ).join(' · ');
    const canConnect = folder.supported && folder.state !== 'ok' && !allDone;
    bar.innerHTML = '<div class="adm-pending-in"><div class="adm-pending-txt">' +
      (allDone
        ? `<strong>Heruntergeladen</strong>Jetzt die Dateien in den Projektordner legen (gleichnamige Datei ersetzen): ${list}`
        : `<strong>Noch nicht gespeichert</strong>Bitte herunterladen und in den Projektordner legen (gleichnamige Datei ersetzen): ${list}`) +
      '</div><div class="adm-pending-files">' +
      (allDone
        ? '<button type="button" class="btn btn-gold btn-sm" data-pending="ok">Erledigt</button>'
        : items.filter((p) => !p.done).map((p) =>
          `<button type="button" class="btn btn-gold btn-sm" data-dl="${esc(p.path)}">${icon('download')}${esc(fileName(p.path))}</button>`).join('') +
          (canConnect ? `<button type="button" class="btn btn-outline-w btn-sm" data-folder="${folder.state === 'prompt' ? 'allow' : 'connect'}">${icon('folder')}Lieber direkt speichern</button>` : '')) +
      '</div></div>';
    /* Meldungen erscheinen oberhalb der Leiste */
    ROOT.style.setProperty('--adm-pending-h', `${bar.offsetHeight}px`);
  }
  function onPendingClick(ev) {
    const dl = ev.target.closest('[data-dl]');
    if (dl) {
      const p = pending.get(dl.dataset.dl);
      if (p) {
        HD.download(p.blob, fileName(p.path));
        p.done = true;
        renderPending();
      }
    }
    if (ev.target.closest('[data-pending="ok"]')) {
      pending.clear();
      renderPending();
    }
  }
  const hasUnsaved = () => [...pending.values()].some((p) => !p.done);

  /* ---------- Aenderungsprotokoll ----------
     Jedes Speichern merkt sich, was sich in der Datei genau geaendert hat (vorher -> nachher,
     je Eintrag und Feld). log(text) fasst das mit einem Satz der Seite zu einem Eintrag
     zusammen; ruft eine Seite log() nicht auf, entsteht der Eintrag nach kurzer Zeit von selbst.
     Ein Eintrag landet
     - auf diesem Geraet (die letzten 30, Uebersicht "Zuletzt geaendert") und
     - mit Projektordner oder Server im gemeinsamen Protokoll admin/protokoll.json (alle
       Personen und Geraete; Entwickler sehen es als Tabelle unter "Aenderungen"). */
  const PROTOCOL = 'admin/protokoll.json';
  const PROTOCOL_MAX = 2000;
  const KEY_PROTOCOL_ERR = 'aug-protokoll-fehler';
  const AREA_FILES = [
    [/^data\/startseite\.json$/, 'Startseite'], [/^data\/hinweise\.json$/, 'Wichtiger Hinweis'],
    [/^data\/news\.csv$/, 'Neuigkeiten'], [/^data\/termine\.json$/, 'Veranstaltungen'],
    [/^data\/(archiv\/)?hochaemter.*\.csv$/, 'Hochämter'], [/^data\/hochamt-fotos(\.json|\/.+\.json)$/, 'Hochämter'],
    [/^data\/solisten\.json$/, 'Solisten'], [/^data\/paten\.json$/, 'Paten'], [/^data\/cds\.json$/, 'CDs'], [/^data\/galerie\.json$/, 'Galerie'],
    [/^data\/personen\.json$/, 'Personen'], [/^data\/repertoire\.json$/, 'Repertoire'],
    [/^data\/gottesdienste\.json$/, 'Gottesdienstzeiten'], [/^data\/wochenkalender\.json$/, 'Wochenkalender'], [/^data\/heiligenkalender\.json$/, 'Heiligenkalender'], [/^data\/woerterbuch\.json$/, 'Wörterbuch'], [/^data\/kontakt\.json$/, 'Pfarrkanzlei & Kontakt'],
    [/^data\/runden\.json$/, 'Runden'], [/^data\/rundgang\.json$/, 'Kirchenrundgang'], [/^data\/pgr\.json$/, 'Pfarrgemeinderat'], [/^data\/predigten\.json$/, 'Predigten & Ansprachen'],
    [/^data\/pgr-aspersdorf\.json$/, 'Aspersdorf: Gremien'], [/^data\/aspersdorf-wochen\.json$/, 'Aspersdorf: Monatsblätter'], [/^data\/aspersdorf-gottesdienste\.json$/, 'Aspersdorf: Gottesdienstzeiten'], [/^data\/aspersdorf-termine\.json$/, 'Aspersdorf: Termine'], [/^data\/aspersdorf-wochenkalender\.json$/, 'Aspersdorf: Wochenkalender'], [/^data\/zeiten-bilder\.json$/, 'Gottesdienstzeiten: Pläne & Aushänge'], [/^data\/texte\.json$/, 'Texte der Seiten'], [/^data\/friedhof\.json$/, 'Aspersdorf: Friedhofsgebühren'],
    [/^data\/bildnachweise\.json$/, 'Bildnachweise'], [/^data\/rechtliches\.json$/, 'Impressum & Datenschutz'],
    [/^data\/sprueche\.json$/, 'Zitate'], [/^data\/geschichte\.json$/, 'Geschichte'], [/^data\/themen\.json$/, 'Kopfzeile'], [/^data\/navigation\.json$/, 'Menü der Website'], [/^data\/startseite-[a-z]+\.json$/, 'Titelfotos'],
    [/^admin\/zugaenge\.json$/, 'Benutzer & Passwörter'], [/^admin\/mitteilungen\.json$/, 'Nachricht an alle'],
    [/^assets\/img\/startseite\//, 'Startseite'], [/^assets\/img\/news\//, 'Neuigkeiten'], [/^assets\/img\/predigten\//, 'Predigten und Ansprachen'], [/^assets\/pdf\/aspersdorf\//, 'Aspersdorf: Monatsblätter'], [/^assets\//, 'Dateien']
  ];
  const areaOf = (path) => (AREA_FILES.find(([re]) => re.test(path)) || [null, fileName(path)])[1];

  /* Werte fuer die Anzeige: kurz, Leerraum zusammengezogen; geheime Felder nie im Klartext */
  const SECRET = /^(hash|salt|code|codeHash|codeSalt|passwort|password)$/i;
  const SKIP = /^(salt|codeSalt|iter|__.*)$/;
  const LABELS = { sprueche: 'Zitate', themen: 'Themen', hash: 'Passwort', code: 'Entwickler-Code', codeHash: 'Entwickler-Code', bilder: 'Fotos', frueher: 'Frühere Fotos', sekunden: 'Wechselzeit (Sekunden)', ausschnitt: 'Bildausschnitt' };
  const MAX_DETAILS = 60;
  function fmtValue(v) {
    if (v === undefined || v === null || v === '') return '(leer)';
    if (typeof v === 'boolean') return v ? 'ja' : 'nein';
    if (typeof v === 'object') return Array.isArray(v) ? `${v.length} Einträge` : '(Angaben)';
    const s = String(v).replace(/\s+/g, ' ').trim();
    return s.length > 140 ? `${s.slice(0, 140)}…` : s;
  }
  /* Lange Texte: nur die Stelle zeigen, die sich unterscheidet (mit etwas Umgebung) */
  function textChange(a, b) {
    const x = String(a ?? '').replace(/\s+/g, ' ');
    const y = String(b ?? '').replace(/\s+/g, ' ');
    if (x.length <= 120 && y.length <= 120) return `„${fmtValue(a)}“ → „${fmtValue(b)}“`;
    let p = 0;
    while (p < x.length && p < y.length && x[p] === y[p]) p++;
    let s = 0;
    while (s < x.length - p && s < y.length - p && x[x.length - 1 - s] === y[y.length - 1 - s]) s++;
    const cut = (t) => {
      const from = Math.max(0, p - 30);
      const to = Math.min(t.length, t.length - s + 30);
      const mid = t.slice(from, to);
      return `${from > 0 ? '…' : ''}${mid.length > 160 ? `${mid.slice(0, 160)}…` : mid}${to < t.length ? '…' : ''}`;
    };
    return `„${cut(x) || '(leer)'}“ → „${cut(y) || '(leer)'}“`;
  }
  const keyLabel = (k) => LABELS[k] || (/^[a-z]/.test(k) ? k[0].toUpperCase() + k.slice(1) : k);
  function nameOf(o) {
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      for (const k of ['titel', 'Titel', 'name', 'Name', 'benutzer', 'label', 'bezeichnung', 'nummer', 'tage', 'Werk', 'werk', 'text', 'datum', 'Datum', 'id', 'bild', '__id']) {
        if (o[k]) return k === 'bild' ? fileName(String(o[k])) : fmtValue(o[k]);
      }
      return '(Eintrag)';
    }
    return fmtValue(o);
  }
  /* Schluessel, an dem sich die Eintraege einer Liste wiedererkennen lassen (auch nach dem Verschieben) */
  function keyOf(a, b) {
    const objs = (l) => l.length && l.every((o) => o && typeof o === 'object' && !Array.isArray(o));
    if (!objs(a.concat(b))) return null;
    return ['__id', 'id', 'benutzer', 'bild', 'anker', 'name', 'titel', 'Titel'].find((k) =>
      [a, b].every((l) => l.every((o) => o[k] !== undefined && o[k] !== '') && new Set(l.map((o) => String(o[k]))).size === l.length)) || null;
  }
  function diffValue(a, b, label, out) {
    if (out.length > MAX_DETAILS) return;
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    /* fehlt -> leer (neues, noch leeres Feld): keine Aenderung */
    if ((a === undefined || a === '') && (b === undefined || b === '')) return;
    const where = label || 'Inhalt';
    if (Array.isArray(a) && Array.isArray(b)) {
      const k = keyOf(a, b);
      if (k) {
        const ma = new Map(a.map((o) => [String(o[k]), o]));
        const mb = new Map(b.map((o) => [String(o[k]), o]));
        const added = [...mb].filter(([id]) => !ma.has(id)).map(([, o]) => o);
        const removed = [...ma].filter(([id]) => !mb.has(id)).map(([, o]) => o);
        /* Gleich viele weg wie neu und sonst weitgehend gleich: das ist eine Aenderung (z. B. umbenannt) */
        const similar = (x, y) => {
          const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((key) => key !== k && !SKIP.test(key));
          return keys.length > 0 && keys.filter((key) => JSON.stringify(x[key]) === JSON.stringify(y[key])).length >= keys.length / 2;
        };
        if (added.length && added.length === removed.length && added.every((o, i) => similar(removed[i], o))) {
          added.forEach((o, i) => diffValue(removed[i], o, `${where} › ${nameOf(removed[i])}`, out));
        } else {
          for (const o of added) out.push(`${where}: neu „${nameOf(o)}“`);
          for (const o of removed) out.push(`${where}: entfernt „${nameOf(o)}“`);
        }
        for (const [id, o] of mb) if (ma.has(id)) diffValue(ma.get(id), o, `${where} › ${nameOf(o)}`, out);
        const order = (l, m) => l.map((o) => String(o[k])).filter((id) => m.has(id));
        if (order(a, mb).join('\u0000') !== order(b, ma).join('\u0000')) out.push(`${where}: Reihenfolge geändert`);
        return;
      }
      if (a.concat(b).every((v) => v === null || typeof v !== 'object')) {
        const sa = a.map(String);
        const sb = b.map(String);
        for (const v of b) if (!sa.includes(String(v))) out.push(`${where}: neu „${fmtValue(v)}“`);
        for (const v of a) if (!sb.includes(String(v))) out.push(`${where}: entfernt „${fmtValue(v)}“`);
        if (sa.length === sb.length && sa.every((v) => sb.includes(v)) && sa.join('\u0000') !== sb.join('\u0000')) out.push(`${where}: Reihenfolge geändert`);
        return;
      }
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (i >= a.length) out.push(`${where}: neu „${nameOf(b[i])}“`);
        else if (i >= b.length) out.push(`${where}: entfernt „${nameOf(a[i])}“`);
        else diffValue(a[i], b[i], `${where} › ${nameOf(b[i])}`, out);
      }
      return;
    }
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (isObj(a) && isObj(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (SKIP.test(k) || JSON.stringify(a[k]) === JSON.stringify(b[k])) continue;
        const sub = label ? `${label} › ${keyLabel(k)}` : keyLabel(k);
        if (SECRET.test(k)) out.push(`${sub}: geändert`);
        else diffValue(a[k], b[k], sub, out);
      }
      return;
    }
    if (isObj(b) && (a === undefined || a === null)) out.push(`${where}: neu „${nameOf(b)}“`);
    else if (isObj(a) && (b === undefined || b === null)) out.push(`${where}: entfernt „${nameOf(a)}“`);
    else if (a === undefined) out.push(`${where}: „${fmtValue(b)}“ (neu)`);
    else if (b === undefined) out.push(`${where}: entfernt (war „${fmtValue(a)}“)`);
    else out.push(`${where}: ${textChange(a, b)}`);
  }
  /* CSV -> Liste von Zeilen-Objekten; die ersten beiden Spalten erkennen eine Zeile wieder */
  function csvRecords(text) {
    const rows = HD.parseCSV(String(text).replace(/^\ufeff/, ''));
    if (!rows.length) return [];
    const head = rows[0].map((h, i) => String(h).trim() || `Spalte ${i + 1}`);
    const seen = new Map();
    return rows.slice(1).filter((r) => r.some((c) => String(c).trim())).map((r) => {
      const o = {};
      head.forEach((h, i) => { o[h] = String(r[i] ?? '').trim(); });
      let id = `${o[head[0]]} ${o[head[1]] || ''}`.trim();
      const n = (seen.get(id) || 0) + 1;
      seen.set(id, n);
      if (n > 1) id += ` (${n})`;
      o.__id = id;
      return o;
    });
  }
  function describeChange(path, before, after) {
    if (before === null || before === undefined) return ['Datei neu angelegt'];
    if (before === after) return [];
    const out = [];
    try {
      if (path.endsWith('.json')) diffValue(JSON.parse(before), JSON.parse(after), '', out);
      else diffValue(csvRecords(before), csvRecords(after), 'Zeilen', out);
    } catch {
      return ['Inhalt geändert'];
    }
    if (!out.length) return ['Nur die Schreibweise der Datei geändert'];
    return out.length > MAX_DETAILS ? [...out.slice(0, MAX_DETAILS), `… und weitere Änderungen`] : out;
  }

  /* Gespeichert, aber noch nicht protokolliert */
  const changeQueue = [];
  let changeTimer = 0;
  function noteChange(path, details) {
    if (path === PROTOCOL) return;
    const same = changeQueue.find((c) => c.datei === path);
    if (same) same.details.push(...details);
    else changeQueue.push({ datei: path, bereich: areaOf(path), details: details.slice() });
    clearTimeout(changeTimer);
    /* Ohne log() der Seite: nach kurzer Zeit selbst eintragen */
    changeTimer = setTimeout(() => {
      if (changeQueue.length) log(`${[...new Set(changeQueue.map((c) => c.bereich))].join(', ')} geändert`);
    }, 2500);
  }
  function log(text) {
    clearTimeout(changeTimer);
    const s = session();
    const files = changeQueue.splice(0);
    const several = files.length > 1;
    const entry = {
      zeit: Date.now(),
      wer: s ? s.name : '',
      benutzer: s ? s.benutzer : '',
      text,
      bereiche: [...new Set(files.map((c) => c.bereich))],
      dateien: files.map((c) => c.datei),
      details: files.flatMap((c) => c.details.map((dt) => (several ? `${c.bereich}: ${dt}` : dt))),
      seite: pageName()
    };
    const list = get(KEY_LOG) || [];
    list.unshift(entry);
    put(KEY_LOG, list.slice(0, 30));
    appendProtocol(entry);
  }
  const recentLog = () => get(KEY_LOG) || [];

  /* Gemeinsames Protokoll: der Reihe nach (zwei Speichervorgaenge kurz hintereinander
     duerfen sich nicht gegenseitig ueberschreiben), immer frisch gelesen */
  let protocolChain = Promise.resolve();
  function appendProtocol(entry) {
    if (folder.state !== 'ok') return;
    protocolChain = protocolChain.then(async () => {
      let list = [];
      try {
        const data = JSON.parse(await (await folder.readBlob(PROTOCOL)).text());
        list = Array.isArray(data.eintraege) ? data.eintraege : [];
      } catch (e) {
        /* Fehlt die Datei, wird sie angelegt; ist sie kaputt, bleibt sie, wie sie ist */
        if (!notFoundErr(e)) throw e;
      }
      list.unshift(entry);
      const text = `{"eintraege":[\n${list.slice(0, PROTOCOL_MAX).map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`;
      await folder.write(PROTOCOL, new Blob([text], { type: 'application/json;charset=utf-8' }));
      try { sessionStorage.removeItem(KEY_PROTOCOL_ERR); } catch { /* egal */ }
    }).catch((e) => {
      try { sessionStorage.setItem(KEY_PROTOCOL_ERR, String((e && e.message) || e)); } catch { /* egal */ }
    });
  }
  /* Gemeinsames Protokoll lesen (Seite "Aenderungen"): {list, error} */
  async function readProtocol() {
    if (folder.state !== 'ok') return { list: null, error: 'kein-ordner' };
    try {
      const data = JSON.parse(await (await folder.readBlob(PROTOCOL)).text());
      return { list: Array.isArray(data.eintraege) ? data.eintraege : [], error: '' };
    } catch (e) {
      return { list: notFoundErr(e) ? [] : null, error: notFoundErr(e) ? '' : String((e && e.message) || e) };
    }
  }
  const protocolError = () => { try { return sessionStorage.getItem(KEY_PROTOCOL_ERR) || ''; } catch { return ''; } };

  /* ---------- Meldungen ---------- */
  function toast(msg, kind) {
    let wrap = $('adm-toasts');
    if (!wrap) {
      wrap = d.createElement('div');
      wrap.id = 'adm-toasts';
      wrap.className = 'adm-toasts';
      wrap.setAttribute('aria-live', 'polite');
      d.body.appendChild(wrap);
    }
    const t = d.createElement('div');
    t.className = `adm-toast${kind === 'err' ? ' err' : ''}`;
    if (kind === 'err') t.setAttribute('role', 'alert');
    t.innerHTML = `${icon(kind === 'err' ? 'alert' : 'checkCircle')}<span>${esc(msg)}</span>`;
    wrap.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 300);
    }, kind === 'err' ? 8000 : 4200);
  }

  /* ---------- Fenster ---------- */
  function unlockIfLast() {
    if (!d.querySelector('dialog[open]')) ROOT.classList.remove('adm-lock');
  }
  /* Einklappbare Abschnitte in Fenstern: <details class="adm-fold" data-fold="auto"> mit
     <summary>Titel <span class="adm-fold-meta"></span></summary><div class="adm-fold-body">.
     Beim Oeffnen des Fensters ist ein Abschnitt aufgeklappt, wenn etwas darin ausgefuellt
     ist; die Angabe daneben zeigt "n ausgefuellt" oder "leer" und folgt den Eingaben. */
  function foldCount(det) {
    let n = 0;
    det.querySelectorAll('input, select, textarea').forEach((el) => {
      const hid = el.closest('[hidden]');
      /* Vorbelegungen zaehlen nicht: data-fold-skip und die Bezeichnung in Zeilen mit Bezeichnung vorn */
      if (el.hasAttribute('data-fold-skip') || (el.dataset.key === 'label' && el.closest('.label-first'))) return;
      if ((hid && det.contains(hid)) || el.disabled || ['hidden', 'file', 'button', 'submit', 'range', 'color'].includes(el.type)) return;
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (el.checked && !el.defaultChecked) n++;
      } else if (el.tagName === 'SELECT') {
        if (el.selectedIndex > 0 && el.value !== '') n++;
      } else if (String(el.value).trim() !== '') {
        n++;
      }
    });
    /* Eintraege ohne Eingabefeld: Termine, Fotos, Bilder */
    det.querySelectorAll('.adm-date-chip, .adm-ph, .adm-image-prev img').forEach((el) => {
      const hid = el.closest('[hidden]');
      if (!(hid && det.contains(hid))) n++;
    });
    return n;
  }
  function foldMeta(det) {
    const meta = det.querySelector(':scope > summary .adm-fold-meta');
    const n = foldCount(det);
    if (meta) meta.textContent = n ? `${n} ausgefüllt` : 'leer';
    return n;
  }
  function foldSections(root) {
    const folds = root.querySelectorAll('details.adm-fold[data-fold="auto"]');
    folds.forEach((det) => { det.open = foldMeta(det) > 0; });
    if (root._foldWired) return;
    root._foldWired = true;
    const upd = (e) => {
      const det = e.target.closest && e.target.closest('details.adm-fold[data-fold="auto"]');
      if (det) setTimeout(() => foldMeta(det), 0);
    };
    root.addEventListener('input', upd);
    root.addEventListener('change', upd);
    root.addEventListener('click', upd);
  }

  /* Sichtbarer Stand "Ungespeicherte Aenderungen" im Fussbereich jedes Fensters: ein Text
     (aria-live) vor den Knoepfen und die Klasse is-dirty am Fenster. Der Stand folgt den
     Eingaben (input/change/click/drop, nach dem Ereignis per requestAnimationFrame) und
     zusaetzlich einer kurzen Abfrage, solange das Fenster offen ist (z. B. wenn ein Bild
     erst spaeter fertig geladen ist). dlg._isDirty ist eine Funktion ohne Argumente. */
  function syncDirtyState(dlg, reset, force) {
    let dirty = false;
    try {
      dirty = !reset && dlg.open && !!dlg._isDirty && !!dlg._isDirty();
    } catch {
      /* Zustand gerade nicht lesbar: als unveraendert zeigen */
    }
    if (!reset && dlg.open) saveDraft(dlg, dirty);
    if (dlg._dirtyShown === dirty && !reset && !force) return;
    dlg._dirtyShown = dirty;
    dlg.classList.toggle('is-dirty', dirty);
    if (dlg._stateEl) dlg._stateEl.textContent = dirty ? 'Ungespeicherte Änderungen' : '';
  }
  function wireDirtyState(dlg) {
    const host = dlg.querySelector('.adm-dlg-foot-r') || dlg.querySelector('.adm-dlg-foot');
    if (host) {
      const st = d.createElement('span');
      st.className = 'adm-dlg-state';
      st.setAttribute('role', 'status');
      st.setAttribute('aria-live', 'polite');
      host.prepend(st);
      dlg._stateEl = st;
    }
    const save = dlg.querySelector('.adm-dlg-foot button[type="submit"]');
    if (save && !save.title) save.title = `Speichern (${/Mac|iP(hone|ad)/.test(w.navigator.platform || '') ? 'Cmd' : 'Strg'} + S)`;
    let raf = 0;
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => syncDirtyState(dlg));
    };
    ['input', 'change', 'click', 'drop'].forEach((ev) => dlg.addEventListener(ev, sync));
    dlg.addEventListener('close', () => {
      clearInterval(dlg._dirtyTimer);
      cancelAnimationFrame(raf);
      dropDraft(dlg);
      syncDirtyState(dlg, true);
    });
  }

  /* ---------- Entwurf automatisch zwischenspeichern ----------
     Solange ein Fenster mit ungespeicherten Eingaben offen ist, liegt der Stand im Browser
     (localStorage, nur dieses Geraet). Schliesst man das Fenster (Speichern oder Verwerfen),
     verschwindet er; bleibt er liegen (Seite neu geladen, Browser am Handy beendet, Verbindung weg),
     bietet das Fenster beim naechsten Oeffnen an, ihn wiederherzustellen. Passwoerter, Dateien und
     Eintraege ohne feste Kennung (Listenzeilen) werden nicht gesichert. */
  const DRAFT_PREFIX = 'aug-adm-entwurf:';
  const DRAFT_DAYS = 7;
  const draftKey = (dlg) => {
    const s = session();
    const title = ((dlg.querySelector('.adm-dlg-title') || {}).textContent || '').trim();
    return `${DRAFT_PREFIX}${s ? s.benutzer : ''}:${pageName()}:${dlg.id}:${title}`;
  };
  const draftEls = (dlg) => Array.from(dlg.querySelectorAll('.adm-dlg-body input, .adm-dlg-body select, .adm-dlg-body textarea'))
    .filter((e) => !['file', 'password', 'hidden', 'button', 'submit', 'color'].includes(e.type) && (e.id || e.name));
  const draftId = (e) => e.id || `${e.name}:${e.value}`;
  const draftRead = (dlg) => {
    const o = {};
    for (const e of draftEls(dlg)) o[draftId(e)] = e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value;
    return o;
  };
  function purgeDrafts() {
    try {
      const old = Date.now() - DRAFT_DAYS * 86400000;
      for (const k of Object.keys(localStorage)) {
        if (!k.startsWith(DRAFT_PREFIX)) continue;
        let t = 0;
        try { t = JSON.parse(localStorage.getItem(k)).t; } catch { /* kaputt: weg */ }
        if (!(t > old)) localStorage.removeItem(k);
      }
    } catch { /* ohne Speicher kein Entwurf */ }
  }
  function saveDraft(dlg, dirty) {
    if (!dlg._draftKey || dlg._draftHold) return;
    try {
      if (dirty) localStorage.setItem(dlg._draftKey, JSON.stringify({ t: Date.now(), v: draftRead(dlg) }));
      else localStorage.removeItem(dlg._draftKey);
    } catch { /* Speicher voll oder gesperrt */ }
  }
  function dropDraft(dlg) {
    try { if (dlg._draftKey) localStorage.removeItem(dlg._draftKey); } catch { /* egal */ }
    dlg._draftHold = false;
    const bar = dlg.querySelector('.adm-draft');
    if (bar) bar.remove();
  }
  function offerDraft(dlg) {
    dlg._draftHold = false;
    dlg.querySelectorAll('.adm-draft').forEach((b) => b.remove());
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(dlg._draftKey)); } catch { /* keiner da */ }
    const body = dlg.querySelector('.adm-dlg-body');
    if (!draft || !draft.v || !body) return;
    const now = draftRead(dlg);
    if (Object.keys(draft.v).every((k) => !(k in now) || now[k] === draft.v[k])) {
      dropDraft(dlg);
      return;
    }
    dlg._draftHold = true;
    const dt = new Date(draft.t);
    const when = `${dt.toLocaleDateString('de-AT')} um ${dt.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })} Uhr`;
    const bar = d.createElement('div');
    bar.className = 'adm-draft';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<div><b>${icon('info')}Nicht gespeicherter Entwurf gefunden</b><span>Stand: ${esc(when)}. Fotos und Listenzeilen bitte nach dem Wiederherstellen prüfen.</span></div>` +
      '<div class="adm-draft-act"><button type="button" class="btn btn-dark btn-sm" data-draft="restore">Wiederherstellen</button>' +
      '<button type="button" class="btn btn-quiet btn-sm" data-draft="drop">Verwerfen</button></div>';
    bar.addEventListener('click', (ev) => {
      const act = ev.target.closest('[data-draft]');
      if (!act) return;
      if (act.dataset.draft === 'restore') {
        for (const e of draftEls(dlg)) {
          const k = draftId(e);
          if (!(k in draft.v)) continue;
          if (e.type === 'checkbox' || e.type === 'radio') e.checked = !!draft.v[k];
          else e.value = draft.v[k];
          e.dispatchEvent(new Event('input', { bubbles: true }));
          e.dispatchEvent(new Event('change', { bubbles: true }));
        }
        dlg._draftHold = false;
        bar.remove();
        syncDirtyState(dlg);
        toast('Entwurf wiederhergestellt.');
      } else {
        dropDraft(dlg);
      }
    });
    body.prepend(bar);
  }
  /* Handy: wird die Seite in den Hintergrund geschoben, kann der Browser sie beenden. Vorher sichern. */
  const flushDrafts = () => d.querySelectorAll('dialog[open]').forEach((dlg) => { if (dlg._draftKey) syncDirtyState(dlg, false, true); });
  d.addEventListener('visibilitychange', () => { if (d.visibilityState === 'hidden') flushDrafts(); });
  w.addEventListener('pagehide', flushDrafts);

  /* Oeffnet ein <dialog>. isDirty(): ungespeicherte Eingaben? Dann wird
     beim Schliessen (Escape, X, Abbrechen) erst nachgefragt. */
  function openDialog(dlg, opts = {}) {
    dlg._isDirty = opts.isDirty || null;
    if (!dlg._wired) {
      dlg._wired = true;
      dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        requestClose(dlg);
      });
      dlg.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) requestClose(dlg);
      });
      dlg.addEventListener('close', unlockIfLast);
      wireDirtyState(dlg);
    }
    foldSections(dlg);
    dlg.showModal();
    purgeDrafts();
    dlg._draftKey = opts.isDirty ? draftKey(dlg) : '';
    /* Liegt ein Entwurf da, wird er bis zur Antwort nicht ueberschrieben (setTimeout statt rAF: laeuft auch im Hintergrund) */
    dlg._draftHold = false;
    if (dlg._draftKey) {
      try { dlg._draftHold = !!localStorage.getItem(dlg._draftKey); } catch { /* kein Speicher */ }
      if (dlg._draftHold) setTimeout(() => offerDraft(dlg), 0);
    }
    ROOT.classList.add('adm-lock');
    /* erst im naechsten Takt: die Aufrufer setzen ihren Ausgangsstand (snap) erst nach openDialog */
    requestAnimationFrame(() => syncDirtyState(dlg));
    clearInterval(dlg._dirtyTimer);
    dlg._dirtyTimer = setInterval(() => syncDirtyState(dlg), 1500);
    const body = dlg.querySelector('.adm-dlg-body');
    if (body) body.scrollTop = 0;
    const first = dlg.querySelector('[data-autofocus]') ||
      dlg.querySelector('.adm-dlg-body input:not([type="file"]):not([type="hidden"]), .adm-dlg-body select, .adm-dlg-body textarea');
    if (first) first.focus();
  }
  async function requestClose(dlg) {
    if (dlg._isDirty && dlg._isDirty()) {
      const ok = await confirmBox({
        title: 'Änderungen verwerfen?',
        text: 'In diesem Fenster wurde etwas geändert und noch nicht gespeichert.',
        ok: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true
      });
      if (!ok) return;
    }
    dlg.close();
  }

  /* Strg/Cmd + S speichert: im obersten offenen Fenster (Speichern-Knopf im Fussbereich),
     sonst im Formular direkt auf der Seite (genau ein Speichern-Knopf in .adm-inline-foot).
     Ruecksicht auf Rueckfragen: ohne Speichern-Knopf im Fenster passiert nichts. */
  d.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 's' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.isComposing) return;
    const open = Array.from(d.querySelectorAll('dialog[open]')).pop();
    let btn = null;
    if (open) {
      btn = open.querySelector('.adm-dlg-foot button[type="submit"]');
    } else {
      const subs = d.querySelectorAll('.adm-inline-foot button[type="submit"]');
      if (subs.length === 1) btn = subs[0];
      else if (!subs.length) return;
    }
    e.preventDefault();
    if (btn && !btn.disabled) btn.click();
  });

  /* Sichtbare Hoehe beobachten. Auf iPad/iPhone verdeckt die
     Bildschirmtastatur den unteren Teil, ohne dass sich 100vh/100dvh oder
     Media Queries aendern; daher Klassen und Variablen aus visualViewport:
     adm-low (bis 760 px hoch), adm-short (bis 600 px), adm-kb (Tastatur
     offen), --adm-vh / --adm-vt = Hoehe und Lage des sichtbaren Teils. */
  function syncViewport() {
    const vv = w.visualViewport;
    const h = vv ? vv.height : w.innerHeight;
    ROOT.style.setProperty('--adm-vh', `${Math.round(h)}px`);
    ROOT.style.setProperty('--adm-vt', `${Math.round(vv ? vv.offsetTop : 0)}px`);
    ROOT.classList.toggle('adm-low', h <= 760);
    ROOT.classList.toggle('adm-short', h <= 600);
    ROOT.classList.toggle('adm-kb', !!vv && w.innerHeight - vv.height > 80);
  }
  (w.visualViewport || w).addEventListener('resize', syncViewport);
  if (w.visualViewport) w.visualViewport.addEventListener('scroll', syncViewport);
  syncViewport();

  let cfCount = 0;
  /* Rueckfrage als eigenes Fenster mit frei waehlbaren Knoepfen;
     liefert den value des gedrueckten Knopfes, bei Escape null */
  function choiceBox({ title, text, html, buttons, focus }) {
    return new Promise((resolve) => {
      const id = `adm-cf-${++cfCount}`;
      const dlg = d.createElement('dialog');
      dlg.className = 'adm-dialog small';
      dlg.setAttribute('aria-labelledby', `${id}-t`);
      dlg.setAttribute('aria-describedby', `${id}-x`);
      dlg.innerHTML =
        `<div class="adm-dlg-head"><div><div class="adm-dlg-tag">Rückfrage</div><h2 class="adm-dlg-title" id="${id}-t">${esc(title)}</h2></div></div>` +
        `<div class="adm-dlg-text" id="${id}-x">${html || esc(text)}</div>` +
        '<div class="adm-dlg-foot"><div class="adm-dlg-foot-r">' +
          buttons.map((b) => `<button type="button" class="btn ${b.cls || 'btn-quiet'}" value="${esc(b.value)}">${esc(b.label)}</button>`).join('') +
        '</div></div>';
      d.body.appendChild(dlg);
      let result = null;
      dlg.addEventListener('click', (e) => {
        const b = e.target.closest('button[value]');
        if (!b) return;
        result = b.value;
        dlg.close();
      });
      dlg.addEventListener('close', () => {
        dlg.remove();
        unlockIfLast();
        resolve(result);
      });
      dlg.showModal();
      ROOT.classList.add('adm-lock');
      (dlg.querySelector(`button[value="${focus}"]`) || dlg.querySelector('button[value]:last-child')).focus();
    });
  }

  /* Passwort oder Code abfragen. numeric: Ziffern-Tastatur (Code).
     verify(pw): liefert eine Fehlermeldung oder ''. Ergebnis: die Eingabe,
     bei Abbrechen null. */
  function passwordBox({ title, html, label = 'Passwort', ok = 'Bestätigen', numeric = false, verify }) {
    return new Promise((resolve) => {
      const id = `adm-pw-${++cfCount}`;
      const dlg = d.createElement('dialog');
      dlg.className = 'adm-dialog small';
      dlg.setAttribute('aria-labelledby', `${id}-t`);
      const field = (fid, lab) =>
        `<div class="adm-field full"><label class="adm-label" for="${fid}">${esc(lab)}</label>` +
        `<div class="adm-pw"><input class="adm-input${numeric ? ' adm-code' : ''}" type="password" id="${fid}" autocomplete="off"` +
          `${numeric ? ' inputmode="numeric" pattern="[0-9]*" maxlength="12"' : ''}/>` +
        `<button type="button" class="adm-pw-toggle" aria-label="Passwort anzeigen" aria-pressed="false">${icon('eye')}</button></div></div>`;
      dlg.innerHTML =
        `<div class="adm-dlg-head"><div><div class="adm-dlg-tag">${icon('lock')} Geschützt</div><h2 class="adm-dlg-title" id="${id}-t">${esc(title)}</h2></div></div>` +
        `<form class="adm-dlg-text" novalidate autocomplete="off"><div class="adm-pwbox-text">${html || ''}</div>` +
          '<div class="adm-grid" style="margin-top:1rem">' +
            field(`${id}-a`, label) +
          '</div><div class="adm-pwbox-err" aria-live="assertive"></div>' +
          `<button type="submit" hidden></button></form>` +
        '<div class="adm-dlg-foot"><div class="adm-dlg-foot-r">' +
          '<button type="button" class="btn btn-quiet" value="no">Abbrechen</button>' +
          `<button type="button" class="btn btn-dark" value="yes">${icon('check')}${esc(ok)}</button>` +
        '</div></div>';
      d.body.appendChild(dlg);
      const a = dlg.querySelector(`#${id}-a`);
      const err = dlg.querySelector('.adm-pwbox-err');
      const yes = dlg.querySelector('button[value="yes"]');
      let result = null;
      const fail = (msg, el) => {
        err.innerHTML = `<div class="adm-error">${icon('alert')}<span>${esc(msg)}</span></div>`;
        el.setAttribute('aria-invalid', 'true');
        el.focus();
        el.select();
      };
      async function submit() {
        a.removeAttribute('aria-invalid');
        const pw = a.value;
        if (!pw) return fail(`Bitte ${numeric ? 'den Code' : 'das Passwort'} eingeben.`, a);
        if (verify) {
          yes.disabled = true;
          const msg = await verify(pw);
          yes.disabled = false;
          if (msg) return fail(msg, a);
        }
        result = pw;
        dlg.close();
      }
      dlg.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        submit();
      });
      dlg.addEventListener('click', (e) => {
        const btn = e.target.closest('button[value]');
        if (!btn) return;
        if (btn.value === 'yes') submit();
        else dlg.close();
      });
      dlg.addEventListener('close', () => {
        dlg.remove();
        unlockIfLast();
        resolve(result);
      });
      dlg.showModal();
      ROOT.classList.add('adm-lock');
      a.focus();
    });
  }

  /* Ja/Nein-Rueckfrage; liefert true bei Bestaetigung */
  async function confirmBox({ title, text, html, ok = 'OK', cancel = 'Abbrechen', danger = false }) {
    const r = await choiceBox({
      title, text, html,
      buttons: [{ value: 'no', label: cancel }, { value: 'yes', label: ok, cls: danger ? 'btn-danger' : 'btn-dark' }],
      focus: danger ? 'no' : 'yes'
    });
    return r === 'yes';
  }

  /* Hinweise vor dem Speichern (keine Fehler): die Person entscheidet, ob trotzdem gespeichert wird */
  async function confirmWarnings(items, { title = 'Vor dem Speichern', ok = 'Trotzdem speichern', cancel = 'Zurück zum Bearbeiten' } = {}) {
    if (!items.length) return true;
    return confirmBox({
      title,
      html: `<p>Das ist aufgefallen:</p><ul class="adm-warnlist">${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`,
      ok, cancel
    });
  }

  /* ---------- Formularfehler: am Feld und als Liste oben ---------- */
  function describe(input, id, on) {
    const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    if (on) ids.add(id);
    else ids.delete(id);
    if (ids.size) input.setAttribute('aria-describedby', [...ids].join(' '));
    else input.removeAttribute('aria-describedby');
  }
  function setError(input, msg) {
    const id = `${input.id}-fehler`;
    let el = $(id);
    if (!msg) {
      if (el) el.remove();
      input.removeAttribute('aria-invalid');
      describe(input, id, false);
      return;
    }
    if (!el) {
      el = d.createElement('p');
      el.id = id;
      el.className = 'adm-error';
      (input.closest('.adm-field') || input.parentNode).appendChild(el);
    }
    el.innerHTML = `${icon('alert')}<span>${esc(msg)}</span>`;
    input.setAttribute('aria-invalid', 'true');
    describe(input, id, true);
    /* Liegt das Feld in einem eingeklappten Abschnitt, aufklappen, damit der Fehler zu sehen ist */
    for (let det = input.closest('details'); det; det = det.parentElement && det.parentElement.closest('details')) det.open = true;
  }
  function clearErrors(root) {
    root.querySelectorAll('[aria-invalid="true"]').forEach((i) => setError(i, ''));
    root.querySelectorAll('.adm-alert.form-errors').forEach((b) => b.remove());
  }
  /* errors: Liste von [Eingabefeld, Text]. Die Liste oben bekommt den Fokus. */
  function showErrors(root, errors) {
    clearErrors(root);
    for (const [input, msg] of errors) setError(input, msg);
    const box = d.createElement('div');
    box.className = 'adm-alert form-errors';
    box.setAttribute('role', 'alert');
    box.tabIndex = -1;
    box.innerHTML = `${icon('alert')}<div><b>Bitte noch prüfen:</b><ul>` +
      errors.map(([i, m]) => `<li><a href="#${esc(i.id)}">${esc(m)}</a></li>`).join('') + '</ul></div>';
    root.prepend(box);
    box.focus();
  }
  d.addEventListener('click', (e) => {
    const a = e.target.closest('.form-errors a');
    if (!a) return;
    e.preventDefault();
    const field = $(a.getAttribute('href').slice(1));
    if (field) field.focus();
  });
  /* Fehlermeldung verschwindet, sobald das Feld korrigiert wird */
  d.addEventListener('input', (e) => {
    const t = e.target;
    if (t.getAttribute && t.getAttribute('aria-invalid') === 'true') setError(t, '');
  });

  /* Momentaufnahme aller Eingaben (fuer "ungespeicherte Aenderungen?") */
  function snapshot(root) {
    return JSON.stringify(Array.from(root.querySelectorAll('input, select, textarea'), (el) => {
      if (el.type === 'file') return '';
      if (el.type === 'checkbox' || el.type === 'radio') return el.checked;
      return el.value;
    }));
  }

  /* ---------- Liste mit Zeilen (z. B. Solisten: Name und Stimme) ----------
     fields: [{key, label, placeholder, list}] — ein bis drei Felder je Zeile.
     Jede Zeile laesst sich mit den Pfeilen (oder Alt + Pfeil im Feld) nach
     oben und unten schieben. blanks: true = eine ganz leere Zeile darf als
     Abstand stehen bleiben (beim Speichern fragt checkBlankRows nach),
     name: wie die Liste in dieser Rueckfrage heisst. */
  const isBlankRow = (o) => Object.values(o).every((v) => !String(v || '').trim());

  function listEditor(host, { fields, addLabel, rowLabel, labelFirst, blanks = false, name = '' }) {
    host.innerHTML = `<div class="adm-list"></div><button type="button" class="adm-list-add">${icon('plus')}${esc(addLabel)}</button>`;
    const listEl = host.firstElementChild;
    const addBtn = host.lastElementChild;
    const rowValues = (row) => {
      const o = {};
      row.querySelectorAll('input').forEach((inp) => { o[inp.dataset.key] = inp.value.trim(); });
      return o;
    };
    function renumber() {
      const rows = Array.from(listEl.children);
      rows.forEach((row, i) => {
        row.querySelectorAll('input').forEach((inp, k) => inp.setAttribute('aria-label', `${fields[k].label} ${i + 1}`));
        row.querySelector('[data-move="-1"]').setAttribute('aria-label', `${rowLabel} ${i + 1} nach oben`);
        row.querySelector('[data-move="1"]').setAttribute('aria-label', `${rowLabel} ${i + 1} nach unten`);
        row.querySelector('.adm-list-del').setAttribute('aria-label', `${rowLabel} ${i + 1} entfernen`);
        row.querySelector('[data-move="-1"]').disabled = i === 0;
        row.querySelector('[data-move="1"]').disabled = i === rows.length - 1;
        row.classList.toggle('is-blank', blanks && rows.length > 1 && isBlankRow(rowValues(row)));
      });
    }
    function add(values = {}, focus = false) {
      const row = d.createElement('div');
      row.className = `adm-list-row${fields.length === 2 ? ' pair' : fields.length > 2 ? ' triple' : ''}${labelFirst ? ' label-first' : ''}`;
      row.innerHTML = fields.map((f) =>
        `<input type="${f.type || 'text'}" class="adm-input" data-key="${f.key}" autocomplete="off"${f.list ? ` list="${f.list}"` : ''}` +
        ` placeholder="${esc(f.placeholder || '')}" value="${esc(values[f.key] || '')}"/>`
      ).join('') +
        '<div class="adm-list-tools">' +
          `<button type="button" class="adm-list-btn" data-move="-1" title="Nach oben">${icon('up')}</button>` +
          `<button type="button" class="adm-list-btn" data-move="1" title="Nach unten">${icon('down')}</button>` +
          `<button type="button" class="adm-list-btn adm-list-del" title="Entfernen">${icon('close')}</button>` +
        '</div>';
      listEl.appendChild(row);
      renumber();
      if (focus) row.querySelector('input').focus();
      return row;
    }
    function move(row, dir) {
      const other = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (!other) return false;
      if (dir < 0) listEl.insertBefore(row, other);
      else listEl.insertBefore(other, row);
      renumber();
      row.classList.remove('moved');
      void row.offsetWidth;
      row.classList.add('moved');
      /* Aenderung melden, damit "noch nicht gespeichert" mitbekommt */
      row.querySelector('input').dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    listEl.addEventListener('click', (e) => {
      const mv = e.target.closest('[data-move]');
      if (mv) {
        const row = mv.closest('.adm-list-row');
        move(row, Number(mv.dataset.move));
        /* Fokus bleibt am Pfeil; am Rand auf den anderen Pfeil */
        (mv.disabled ? row.querySelector(`[data-move="${-Number(mv.dataset.move)}"]`) : mv).focus();
        return;
      }
      const del = e.target.closest('.adm-list-del');
      if (!del) return;
      const row = del.closest('.adm-list-row');
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      renumber();
      (next ? next.querySelector('input') : addBtn).focus();
      listEl.dispatchEvent(new Event('input', { bubbles: true }));
    });
    listEl.addEventListener('keydown', (e) => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.target.tagName !== 'INPUT') return;
      e.preventDefault();
      move(e.target.closest('.adm-list-row'), e.key === 'ArrowUp' ? -1 : 1);
      e.target.focus();
    });
    listEl.addEventListener('input', () => renumber());
    addBtn.addEventListener('click', () => add({}, true));
    return {
      el: listEl,
      add,
      blanks,
      name: name || addLabel,
      set(items) {
        listEl.innerHTML = '';
        items.forEach((it) => add(it));
      },
      values() {
        return Array.from(listEl.children, rowValues);
      },
      /* Zahl der ganz leeren Zeilen (nur wenn es auch andere gibt) */
      blankCount() {
        const rows = Array.from(listEl.children, rowValues);
        return rows.length > 1 ? rows.filter(isBlankRow).length : 0;
      },
      dropBlanks() {
        for (const row of Array.from(listEl.children)) if (isBlankRow(rowValues(row))) row.remove();
        renumber();
      }
    };
  }

  /* Vor dem Speichern: Gibt es in Listen mit blanks: true ganz leere Zeilen,
     wird gefragt, ob sie als Abstand bleiben oder geloescht werden.
     Liefert false, wenn weiter bearbeitet werden soll. */
  async function checkBlankRows(editors) {
    const hit = editors.filter((ed) => ed && ed.blanks && ed.blankCount());
    if (!hit.length) return true;
    const n = hit.reduce((sum, ed) => sum + ed.blankCount(), 0);
    const where = hit.map((ed) => `<strong>${esc(ed.name)}</strong>`).join(' und ');
    const r = await choiceBox({
      title: n === 1 ? 'Freie Zeile gefunden' : `${n} freie Zeilen gefunden`,
      html: `In ${where} ${n === 1 ? 'ist eine Zeile' : `sind ${n} Zeilen`} ganz leer.<br><br>` +
        `Soll${n === 1 ? '' : 'en'} sie als <strong>Abstand</strong> stehen bleiben (auf der Website entsteht dort eine Lücke) oder gelöscht werden?`,
      buttons: [
        { value: 'back', label: 'Zurück' },
        { value: 'del', label: 'Löschen' },
        { value: 'keep', label: 'Als Abstand behalten', cls: 'btn-dark' }
      ],
      focus: 'keep'
    });
    if (r === 'del') hit.forEach((ed) => ed.dropBlanks());
    return r === 'del' || r === 'keep';
  }

  /* ---------- Bilder ----------
     Ohne Angaben: WebP bleibt unveraendert, andere Formate werden in voller
     Groesse in WebP umgewandelt. square: quadratischer Ausschnitt (x/y von
     0 bis 1 = Lage des Ausschnitts) in size × size Pixeln. Klappt die
     Umwandlung nicht, bleibt das Original. */
  /* Jedes hochgeladene Bild wird als WebP gespeichert (kleiner als JPG und PNG, von allen
     aktuellen Browsern unterstuetzt). Dabei wird es auf hoechstens 2000 Pixel an der
     laengsten Seite verkleinert (maxSize aendert das) und die Kamera-Angaben (Ort,
     Geraet) fallen weg. Ein kleines WebP bleibt unveraendert. Kann der Browser das
     Format nicht lesen (z. B. HEIC vom iPhone), bricht es mit einer Meldung ab. */
  const MAX_SIDE = 2000;
  const KEEP_WEBP_BYTES = 900 * 1024;

  /* Eine gewaehlte Datei sofort in den Arbeitsspeicher lesen. Der Browser prueft die Datei
     sonst erst beim spaeteren Lesen oder Speichern und meldet dann "state had changed since
     it was read from disk", z. B. bei Dateien in OneDrive, auf dem Handy oder solchen, die
     gerade noch geschrieben werden. Ein zweiter Versuch faengt kurze Aenderungen ab. */
  async function stableFile(file) {
    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const buf = await file.arrayBuffer();
        return new File([buf], file.name, { type: file.type, lastModified: file.lastModified });
      } catch (e) {
        lastError = e;
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    toast(`„${file.name}“ lässt sich nicht lesen. Liegt die Datei in einem Cloud-Ordner (OneDrive …) oder auf dem Handy, oder wird sie noch bearbeitet? Bitte zuerst auf den Computer kopieren und dann noch einmal wählen.`, 'err');
    throw lastError;
  }

  /* Dateikopf pruefen (Magic Bytes), damit Endung und Inhalt zusammenpassen:
     kind = 'png' | 'jpg' | 'webp' | 'mp3' */
  async function magicOk(file, kind) {
    let b;
    try {
      b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    } catch {
      return false;
    }
    const at = (i, str) => [...str].every((c, k) => b[i + k] === c.charCodeAt(0));
    if (kind === 'png') return b.length >= 8 && b[0] === 0x89 && at(1, 'PNG') && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;
    if (kind === 'jpg') return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (kind === 'webp') return b.length >= 12 && at(0, 'RIFF') && at(8, 'WEBP');
    if (kind === 'pdf') return b.length >= 5 && at(0, '%PDF-');
    if (kind === 'mp3') return b.length >= 3 && (at(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0));
    if (kind === 'mp4') return b.length >= 8 && at(4, 'ftyp');
    if (kind === 'webm') return b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
    return false;
  }

  /* Videodatei zum Hochladen pruefen (MP4 oder WebM, Endung und Dateikopf muessen passen).
     Liefert {file, ext}; bei einem Fehler wird er gemeldet und null geliefert. */
  const MAX_VIDEO_MB = 200;
  async function checkVideo(picked) {
    const ext = (picked.name.match(/\.(mp4|webm)$/i) || [])[1];
    if (!ext) {
      toast(`${picked.name}: bitte ein Video als MP4- oder WebM-Datei wählen.`, 'err');
      return null;
    }
    if (picked.size > MAX_VIDEO_MB * 1024 * 1024) {
      toast(`${picked.name} ist größer als ${MAX_VIDEO_MB} MB. Bitte kürzen oder stärker komprimieren.`, 'err');
      return null;
    }
    let file;
    try {
      file = await stableFile(picked);
    } catch {
      return null;
    }
    if (!(await magicOk(file, ext.toLowerCase()))) {
      toast(`${file.name}: Das ist kein gültiges Video (Dateiinhalt und Endung passen nicht zusammen).`, 'err');
      return null;
    }
    return { file, ext: ext.toLowerCase() };
  }

  /* Groessere Bilddateien nimmt die Verwaltung nicht an: das Umrechnen wuerde den Browser lange
     blockieren (und so grosse Dateien sind fast immer ein Versehen, z. B. ein RAW-Foto) */
  const MAX_IMAGE_MB = 60;
  async function toWebp(file, opts = {}) {
    if (file && file.size > MAX_IMAGE_MB * 1024 * 1024) {
      if (!opts.silent) toast(`„${file.name}“ ist größer als ${MAX_IMAGE_MB} MB. Bitte das Bild vorher verkleinern.`, 'err');
      throw new Error(`größer als ${MAX_IMAGE_MB} MB`);
    }
    file = await stableFile(file);
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const isWebp = file.type === 'image/webp' || ext === 'webp';
    const maxSize = opts.maxSize || MAX_SIDE;
    try {
      const bmp = await createImageBitmap(file);
      if (!opts.square && isWebp && Math.max(bmp.width, bmp.height) <= maxSize && file.size <= KEEP_WEBP_BYTES) {
        if (bmp.close) bmp.close();
        return { blob: file, ext: 'webp' };
      }
      const canvas = d.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (opts.square) {
        const side = Math.min(bmp.width, bmp.height);
        const size = Math.min(opts.size || 400, side);
        canvas.width = size;
        canvas.height = size;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bmp, (bmp.width - side) * (opts.x ?? 0.5), (bmp.height - side) * (opts.y ?? 0.5), side, side, 0, 0, size, size);
      } else {
        /* maxSize: laengste Seite hoechstens so viele Pixel */
        const scale = Math.min(1, maxSize / Math.max(bmp.width, bmp.height));
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      }
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', opts.quality || 0.9));
      if (blob && blob.type === 'image/webp') return { blob, ext: 'webp', converted: true };
    } catch {
      /* Browser kann das Bild nicht umwandeln: unten entscheiden */
    }
    /* Ein Browser ohne WebP-Ausgabe: JPG, PNG und WebP bleiben, wie sie sind (das Web zeigt sie an) */
    if (isWebp || ['jpg', 'jpeg', 'png'].includes(ext)) {
      const kind = isWebp ? 'webp' : ext === 'png' ? 'png' : 'jpg';
      if (!(await magicOk(file, kind))) {
        if (!opts.silent) toast(`„${file.name}“ ist keine gültige ${kind === 'jpg' ? 'JPG' : kind.toUpperCase()}-Bilddatei (Dateiinhalt und Endung passen nicht zusammen). Bitte das Bild neu als JPG, PNG oder WebP speichern.`, 'err');
        throw new Error('Dateiinhalt passt nicht zur Endung');
      }
      return { blob: file, ext: kind };
    }
    if (!opts.silent) toast('Dieses Bildformat kann der Browser nicht umwandeln. Bitte als JPG, PNG oder WebP speichern und noch einmal wählen.', 'err');
    throw new Error('Bildformat nicht unterstützt');
  }
  /* Ablageflaeche: Ziehen und Ablegen hervorheben (das Dateifeld liegt darueber) */
  function wireDrop(label) {
    const on = () => label.classList.add('is-over');
    const off = () => label.classList.remove('is-over');
    label.addEventListener('dragenter', on);
    label.addEventListener('dragover', on);
    label.addEventListener('dragleave', off);
    label.addEventListener('drop', off);
  }

  /* Neuigkeiten (data/news.csv): Spalten ueber die Ueberschrift finden,
     damit die Reihenfolge der Spalten egal ist */
  const NEWS_HEAD = ['Datum', 'Bis', 'Kategorie', 'Titel', 'Kurztext', 'Infos', 'Details', 'Vorschaubild', 'Plakat', 'Link', 'Linktext', 'Weiterer Link', 'Weiterer Linktext', 'Bildausschnitt', 'Seiten', 'Bericht', 'Entwurf', 'Ab', 'Bildnachweis'];
  function parseNews(text) {
    const rows = HD.parseCSV(text);
    if (!rows.length) return [];
    const header = rows[0].map((c) => String(c).trim().toLowerCase());
    const idx = NEWS_HEAD.map((h) => header.lastIndexOf(h.toLowerCase()));
    return rows.slice(1).map((r) => {
      const o = {};
      NEWS_HEAD.forEach((h, k) => { o[h] = idx[k] >= 0 ? (r[idx[k]] || '').trim() : ''; });
      return o;
    }).filter((o) => o.Titel && HD.isoDate(o.Datum));
    /* Reihenfolge der Tabelle = Reihenfolge auf der Website (mit Pfeilen verschiebbar) */
  }

  /* Welche Meldungen stehen auf der Startseite? Zuerst die neuesten, deren
     "Bis"-Datum (einschliesslich) noch nicht vorbei ist (ohne Datum zwei
     Wochen ab dem Datum der Meldung); reicht das nicht fuer 3, wird mit den neuesten abgelaufenen
     aufgefuellt, die dann unten stehen. Gleiche Regel wie in js/seiten/news.js.
     Liefert ein Set. */
  const NEWS_HOME = 4;   /* gleiche Zahl wie LATEST in js/seiten/news.js */
  function newsExpired(e, today = isoToday()) {
    const until = HD.newsUntil(HD.isoDate(e.Datum), e.Bis);
    return Boolean(until) && until < today;
  }
  /* Nur Meldungen, die auch auf der Startseite stehen sollen (Spalte "Seiten") */
  /* Entwurf oder noch nicht "Sichtbar ab": steht nirgends auf der Website */
  function newsHidden(e, today = isoToday()) {
    return /^ja$/i.test(e.Entwurf || '') || (!!HD.isoDate(e.Ab || '') && HD.isoDate(e.Ab) > today);
  }
  function newsOnHome(list) {
    const today = isoToday();
    const mine = list.filter((e) => !newsHidden(e, today) && HD.newsOnPage(e.Seiten, 'startseite'));
    const live = mine.filter((e) => !newsExpired(e, today));
    const past = mine.filter((e) => newsExpired(e, today));
    return new Set([...live, ...past].slice(0, NEWS_HOME));
  }

  /* Was fehlt bei einem Hochamt noch? Gilt fuer Hochaemter, Requiem und
     Pontifikalamt; bei anderen Anlaessen (Konzert, Adventlichter …) nur das Werk. */
  const MISSING = [['piece', 'Werk'], ['celebrant', 'Zelebrant'], ['conductor', 'Dirigent'], ['organist', 'Organist']];
  function missingInfo(e) {
    const keys = /hochamt|requiem|pontifikal/i.test(e.type || '') ? MISSING : MISSING.slice(0, 1);
    return keys.filter(([k]) => !String(e[k] || '').trim()).map(([, label]) => label);
  }

  /* ---------- Seitenleiste ---------- */
  /* Alle Bereiche links in einer festen Leiste, nach Themen gruppiert. Verwandte
     Seiten sind zu einem Eintrag zusammengefasst; auf diesen Seiten steht unter der
     Ueberschrift ein eigenes Untermenue (Reiter) zum Wechseln. Gezeigt wird nur, was
     die angemeldete Person bearbeiten darf; leere Eintraege und Gruppen fallen weg.
     Am Handy klappt die Leiste ueber den Knopf "Menue" von links herein.
     Eintrag: [Adresse, Name, Symbol, weitere Suchwoerter]
     Zusammengefasster Eintrag: [null, Name, Symbol, '', [[Adresse, Name, Suchwoerter], …]] */
  const NAV = [
    { items: [
      ['uebersicht.html', 'Übersicht', 'home', 'Start Noch offen Zuletzt geändert'],
      ['anleitung.html', 'Anleitung', 'info', 'Hilfe Anleitung Erklärung Fragen Wie geht das Was gehört wohin']
    ] },
    { label: 'Aktuelles', items: [
      ['neuigkeiten.html', 'Neuigkeiten', 'news', 'Meldungen Plakat News'],
      ['termine.html', 'Veranstaltungen', 'calendar', 'Termine Ausflüge Feste'],
      ['hochaemter.html', 'Hochämter', 'music', 'Messen Werke Dirigent Organist Zelebrant'],
      [null, 'Plakate & QR-Codes', 'qr', '', [
        ['plakat.html', 'Plakat Hochamt', 'Plakat Hochamt Word docx Aushang Drucken Messe Programm'],
        ['wochenplakat.html', 'Plakat Wochenkalender', 'Wochenkalender Wochenplakat Aushang Plakat Woche Drucken PDF PNG Bild der Woche'],
        ['qrcode.html', 'QR-Codes', 'QR Code Plakat Flyer Link Barcode PNG SVG transparent Farbe Logo Download']
      ]]
    ] },
    { label: 'Pfarre & Kloster', items: [
      [null, 'Gottesdienstzeiten', 'clock', '', [
        ['gottesdienste.html', 'Gottesdienstzeiten', 'Regelmäßige Termine Gottesdienste Messen Kanzleistunden Wochenplan Ferien Pausen Vesper Laudes'],
        ['zeiten-bilder.html', 'Pläne & Aushänge', 'Gottesdienstzeiten Plan Aushang Bilder Fotos PDF Heilige Messen Innenstadtdekanat Seiten untereinander Reihenfolge']
      ]],
      [null, 'Wochenkalender', 'calendarWeek', '', [
        ['wochenkalender.html', 'Wochenkalender', 'Woche Zelebrant Heilige Druck'],
        ['heiligenkalender.html', 'Heiligenkalender & Kirchenjahr', 'Heilige des Tages Gedenktage Namenstage Feste Hochfeste Direktorium Kirchenjahr Sonntag Jahreskreis Advent Fastenzeit Ostern Pfingsten Lesejahr Tagesbezeichnung']
      ]],
      ['runden.html', 'Runden', 'users', 'Gruppen Angebote Kreise Bibelrunde'],
      [null, 'Pfarrkanzlei & Kontakt', 'phone', '', [
        ['kontakt.html', 'Öffnungszeiten & Kontaktdaten', 'Öffnungszeiten Telefon E-Mail Adresse Straße Kanzlei'],
        ['texte.html?bereich=kontakt', 'Texte der Seite Kontakt', 'Kontakt Seite Einleitung Anliegen Anfahrt Zugang Weitere Wege Texte ändern']
      ]],
      [null, 'Mitbrüder & Pfarrgemeinderat', 'users', '', [
        ['personen.html?bereich=kloster', 'Mitbrüder', 'Patres Brüder Kloster Konvent'],
        ['pgr.html', 'Pfarrgemeinderat', 'PGR Mitglieder']
      ]],
      ['predigten.html', 'Predigten & Ansprachen', 'quote', 'Predigt Ansprache Rede Text Foto Gottesdienst'],
      ['rundgang.html', 'Kirchenrundgang', 'image', 'Chronik Bilder Fotos Führung Geschichte'],
      ['texte.html?bereich=kirche', 'Texte der Seiten', 'book', 'Texte ändern Pfarrer Pfarrkanzlei Seelsorger Sakramente Taufe Trauung Wiedereintritt Geschichte Geschichtliches Führungen Preise Pfarre']
    ] },
    { label: 'Kirchenmusik', items: [
      [null, 'Leitung, Organisten & Solisten', 'mic', '', [
        ['personen.html?bereich=musik', 'Leitung & Organisten', 'Dirigent Chorleiter Organist Orgel Gastdirigenten'],
        ['solisten.html', 'Solisten', 'Sänger Sopran Alt Tenor Bass Foto']
      ]],
      ['repertoire.html', 'Repertoire & Komponisten', 'book', 'Komponisten Werke Messen Chor Lebensdaten Jahreszahlen Geburt Tod Schreibweisen Hochamt Programm Weitere Musik'],
      [null, 'Paten & Spenden', 'heart', '', [
        ['paten.html', 'Paten & Ehrenpaten', 'Patenschaft Ehrenpaten Förderer Spender'],
        ['spenden.html', 'Spendenmöglichkeiten', 'Patenschaft Spenden PayPal Beträge Preise Förderer Stifter']
      ]],
      [null, 'CDs & Galerie', 'disc', '', [
        ['cds.html', 'CDs', 'Aufnahmen Hörproben Cover'],
        ['galerie.html', 'Galerie', 'Fotos Videos YouTube Aufnahmen Alben MP3']
      ]],
      ['texte.html?bereich=musik', 'Texte der Kirchenmusik', 'book', 'Texte ändern Kirchenmusik Leitung Kirchenmusikdirektor Einleitung Chor Kammerchor Orchester Orgeln Solisten Patenschaft']
    ] },
    { label: 'Pfarre Aspersdorf', items: [
      [null, 'Gottesdienste & Termine', 'clock', '', [
        ['aspersdorf-gottesdienste.html', 'Gottesdienstzeiten', 'Aspersdorf Gottesdienstzeiten Gottesdienste Messen Wiederholungen regelmäßig Wochentag Uhrzeit Beichte'],
        ['aspersdorf-wochenkalender.html', 'Wochenkalender', 'Aspersdorf Wochenkalender Woche Gottesdienst entfällt Ausfall durchgestrichen'],
        ['aspersdorf-termine.html', 'Termine', 'Aspersdorf Termine Veranstaltungen Feste Ausflug Andacht Kalender Wiederholung entfällt']
      ]],
      [null, 'Monatsblatt', 'calendarWeek', '', [
        ['aspersdorf-monatsblatt.html', 'Monatsblatt erstellen', 'Aspersdorf Monatsblatt Gottesdienstordnung Intention Lektoren LK KH Kommunionhelfer Ministranten Lesungen Osternacht Epistel Ewiges Licht Zeitraum Vormonat Nachmonat Drucken PDF Word'],
        ['aspersdorf-wochen.html', 'Monatsblätter (PDF)', 'Aspersdorf Woche Gottesdienste Kalender PDF Pfarrblatt hochladen']
      ]],
      [null, 'Pfarrer & Gremien', 'users', '', [
        ['personen.html?bereich=aspersdorf', 'Pfarrer & Leitung', 'Aspersdorf Pfarrmoderator Pfarrvikar Pfarrer Leitung'],
        ['aspersdorf-gremien.html', 'Pfarrgemeinderat & Vermögensverwaltungsrat', 'Aspersdorf PGR Vermögensverwaltungsrat VWR Mitglieder Gremien']
      ]],
      ['aspersdorf-friedhof.html', 'Friedhofsgebühren', 'book', 'Aspersdorf Friedhof Gebühren Gräber Tabellen Preise'],
      ['texte.html?bereich=aspersdorf', 'Texte der Seiten', 'book', 'Aspersdorf Texte ändern Leitung Pfarrgemeinderat Kirche St. Georg Glocken Ort Sakramente Taufe Trauung Wiedereintritt Dienste Friedhofsordnung Friedhofsverwaltung Pfarrfriedhof ANSTOSS']
    ] },
    { label: 'Website', items: [
      [null, 'Fotos', 'image', '', [
        ['startseite.html', 'Titelfotos', 'Startseite Fotos Vollbild Einstellungen'],
        ['fotos.html', 'Fotos der Seiten', 'Fotos Bilder austauschen ersetzen Gruppenbild Mitbrüder Bildtext Seiten'],
        ['entdecken.html', 'Das könnte Sie interessieren', 'Startseite Entdecken interessieren Karten Links Bilder Fotos Reihenfolge']
      ]],
      [null, 'Hinweis & Zitate', 'alert', '', [
        ['hinweise.html', 'Wichtiger Hinweis', 'Hinweisbanner Banner Einstellungen'],
        ['sprueche.html', 'Zitate', 'Sprüche Einstellungen']
      ]],
      ['geschichte.html', 'Geschichte', 'book', 'Zeittafel Geschichtliches Jahreszahlen Augustinerkirche Chronik'],
      [null, 'Aussehen & Menü', 'palette', '', [
        ['design.html', 'Kopfzeile', 'Farben Logo Name Design Thema Titelzeile Einstellungen'],
        ['farben.html', 'Farben', 'Farbcodes HEX RGB CMYK Farbpalette Gold Blau Druck Plakat Flyer ändern Design'],
        ['navigation.html', 'Menü der Website', 'Navigation Seitenleiste Bereiche ausblenden einblenden Einstellungen']
      ]],
      ['woerterbuch.html', 'Wörterbuch', 'book', 'Übersetzungen Englisch Italienisch Französisch Spanisch Sprachen Texte fehlen CSV'],
      ['rechtliches.html', 'Impressum & Datenschutz', 'shield', 'Rechtliches Einstellungen']
    ] },
    { label: 'Verwaltung', items: [
      ['zugaenge.html', 'Benutzer & Passwörter', 'key', 'Zugänge Benutzer Passwort Rollen Rechte'],
      [null, 'Protokoll & Mitteilungen', 'history', '', [
        ['aenderungen.html', 'Protokoll', 'Änderungen Wer wann was'],
        ['mitteilungen.html', 'Nachricht an alle', 'Mitteilungen Wartung Hinweis']
      ]]
    ] }
  ];
  /* Darf die angemeldete Person die Seite bearbeiten? */
  function navOk(href) {
    const [page, query] = href.split('?');
    if (page === 'personen.html') return can(personenKey(new URLSearchParams(query).get('bereich')));
    if (page === 'texte.html') return can(texteKey(new URLSearchParams(query).get('bereich')));
    if (page === 'zugaenge.html') return isAdmin();
    if (page === 'aenderungen.html' || page === 'mitteilungen.html') return isDev();
    return allowed(rightOfPage(page));
  }
  /* Nur das zeigen, was die angemeldete Person bearbeiten darf. Ergebnis je Eintrag:
     { href, label, ico, keys, subs } (subs: erlaubte Unterseiten, mind. zwei, sonst leer).
     Bleibt von einem zusammengefassten Eintrag nur eine Seite, steht diese mit eigenem Namen da. */
  function allowedNav() {
    return NAV.map((g) => ({
      ...g,
      items: g.items.map(([href, label, ico, keys, subs]) => {
        if (!subs) return navOk(href) ? { href, label, ico, keys: keys || '', subs: [] } : null;
        const ok = subs.filter(([h]) => navOk(h)).map(([h, l, k]) => ({ href: h, label: l, keys: k || '' }));
        if (!ok.length) return null;
        if (ok.length === 1) return { href: ok[0].href, label: ok[0].label, ico, keys: ok[0].keys, subs: [] };
        return { href: ok[0].href, label, ico, keys: ok.map((x) => `${x.label} ${x.keys}`).join(' '), subs: ok };
      }).filter(Boolean)
    })).filter((g) => g.items.length);
  }
  /* Alle erlaubten Adressen (auch die Unterseiten) */
  const allowedHrefList = () => allowedNav().flatMap((g) => g.items.flatMap((x) => (x.subs.length ? x.subs.map((sb) => sb.href) : [x.href])));
  /* Gehoert die aktuelle Seite zu diesem Eintrag? */
  const itemHere = (x) => (x.subs.length ? x.subs.some((sb) => isHere(sb.href)) : isHere(x.href));
  /* Bereich der Personen-Seite: Mitbrueder (Kloster) oder Kirchenmusik */
  function personenBereich() {
    const q = new URLSearchParams(location.search);
    if (q.get('bereich') === 'kloster' || q.get('gruppe') === 'mitbrueder') return 'kloster';
    if (q.get('bereich') === 'aspersdorf' || q.get('gruppe') === 'asp-leitung') return 'aspersdorf';
    return 'musik';
  }
  /* Schluessel des Rechts fuer den Bereich der Personen-Seite */
  function personenKey(bereich) {
    return bereich === 'kloster' ? 'mitbrueder' : bereich === 'aspersdorf' ? 'asp-personen' : 'musik-personen';
  }
  /* Texte der Seiten: Recht je Bereich (Augustinerkirche oder Aspersdorf) */
  function texteKey(bereich) {
    return bereich === 'aspersdorf' ? 'asp-texte' : bereich === 'musik' ? 'musik-texte' : bereich === 'kontakt' ? 'kontakt' : 'texte';
  }
  /* Ist ein Eintrag (Adresse mit optionalem ?bereich=) die aktuelle Seite? */
  function isHere(href) {
    const [page, query] = href.split('?');
    if (page !== pageName()) return false;
    const bereich = query && new URLSearchParams(query).get('bereich');
    if (!bereich) return true;
    if (page === 'personen.html') return bereich === personenBereich();
    return bereich === (new URLSearchParams(location.search).get('bereich') || 'kirche');
  }
  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  /* Suche in der Leiste: ohne Akzente und Gross-/Kleinschreibung, "ss" findet auch "ß" */
  const normSearch = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
  /* Bis zu dieser Breite ist die Leiste eine Schublade (gleicher Wert wie in admin.css) */
  const DRAWER = w.matchMedia('(max-width: 960px)');
  const KEY_SIDE_SCROLL = 'aug-admin-leiste';
  /* Eingeklappte Leiste (nur Symbole) merkt sich der Browser dauerhaft */
  const KEY_SIDE_SLIM = 'aug-admin-leiste-schmal';
  function mountTop() {
    const el = $('adm-top');
    if (!el) return;
    const s = session();
    const here = pageName();
    const nav = allowedNav();
    const brand = '<a class="nav-logo-wrap adm-brand" href="uebersicht.html">' +
        '<img class="nav-logo-img" src="../assets/logo.png" alt="" width="38" height="38" decoding="async"/>' +
        '<div><div class="nav-logo-text">Augustiner<span>kirche</span> Wien</div><span class="nav-logo-sub">Verwaltung</span></div>' +
      '</a>';
    el.innerHTML =
      /* Handy und Tablet: schmale Leiste oben mit Menue-Knopf */
      '<div class="adm-mbar">' +
        `<button type="button" class="adm-menu-btn" id="adm-menu-btn" aria-expanded="false" aria-controls="adm-side" aria-label="Menü" title="Menü">${icon('menu')}</button>` +
        brand +
        `<a class="adm-mbar-me" href="profil.html" aria-label="Mein Profil"><span class="adm-avatar" aria-hidden="true">${esc(initials(s.name))}</span></a>` +
      '</div>' +
      '<div class="adm-side" id="adm-side">' +
        `<div class="adm-side-head">${brand}` +
          `<button type="button" class="adm-side-toggle" id="adm-side-toggle" aria-controls="adm-side">${icon('left')}</button>` +
          `<button type="button" class="adm-side-close" id="adm-side-close" aria-label="Menü schließen">${icon('close')}</button></div>` +
        '<div class="adm-side-search">' +
          `<button type="button" class="adm-side-qbtn" id="adm-side-qbtn" aria-label="Bereich suchen (Strg+K)" title="Bereich suchen (Strg+K)">${icon('search')}</button>` +
          `${icon('search')}<input type="search" id="adm-side-q" placeholder="Bereich suchen" aria-label="Bereich suchen (Strg+K)" autocomplete="off" spellcheck="false"/>` +
          '<kbd aria-hidden="true">Strg K</kbd>' +
        '</div>' +
        '<nav class="adm-side-nav" aria-label="Verwaltung">' +
          nav.map((g) => `<div class="adm-side-group">${g.label ? `<h2 class="adm-side-h">${esc(g.label)}</h2>` : ''}<ul>` +
            g.items.map((x) =>
              `<li><a href="${esc(x.href)}" data-keys="${esc(x.keys)}"${x.subs.length ? ` data-subs="${esc(JSON.stringify(x.subs.map((sb) => [sb.href, sb.label, sb.keys])))}"` : ''}` +
              `${itemHere(x) ? ' aria-current="page"' : ''}>${icon(x.ico)}<span>${esc(x.label)}</span></a></li>`).join('') +
            '</ul></div>').join('') +
          '<div class="adm-side-hits" id="adm-side-hits" hidden></div>' +
          '<p class="adm-side-none" id="adm-side-none" hidden>Nichts gefunden.</p>' +
        '</nav>' +
        '<div class="adm-side-foot">' +
          '<div class="adm-side-folder" data-adm-folder-side></div>' +
          '<div class="adm-user">' +
            `<a class="adm-me" href="profil.html" title="Mein Profil: Passwort ändern"${here === 'profil.html' ? ' aria-current="page"' : ''}>` +
              `<span class="adm-avatar" aria-hidden="true">${esc(initials(s.name))}</span>` +
              `<span class="adm-user-txt"><span class="adm-user-name">${esc(s.name)}</span><span class="adm-user-sub">Mein Profil</span></span></a>` +
          '</div>' +
          '<div class="adm-side-links">' +
            `<a class="adm-side-link" href="../index.html" target="_blank" rel="noopener" aria-label="Website ansehen (neues Fenster)" title="Website ansehen">${icon('globe')}</a>` +
            `<button type="button" class="adm-side-link" id="adm-logout" aria-label="Abmelden" title="Abmelden">${icon('logout')}</button>` +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="adm-side-scrim" id="adm-side-scrim" hidden></div>';
    d.body.classList.add('has-side');
    $('adm-logout').addEventListener('click', () => logout('abgemeldet'));
    /* Der Seitenkopf mit der Ueberschrift steht ausserhalb von <main>: als benannter Bereich kennzeichnen */
    const head = d.querySelector('.adm-head');
    const h1 = head && head.querySelector('h1');
    if (head && h1) {
      head.setAttribute('role', 'region');
      head.setAttribute('aria-label', h1.textContent.trim());
    }
    mountTabs(nav);
    wireSide();
  }

  /* Untermenue (Reiter) unter der Ueberschrift: bei zusammengefassten Eintraegen
     zu den anderen Seiten desselben Eintrags wechseln */
  function mountTabs(nav) {
    const head = d.querySelector('.adm-head');
    const item = nav.flatMap((g) => g.items).find((x) => x.subs.length && itemHere(x));
    if (!head || !item) return;
    const bar = d.createElement('nav');
    bar.className = 'adm-tabs';
    bar.setAttribute('aria-label', item.label);
    bar.innerHTML = `<div class="adm-tabs-in"><ul>` +
      item.subs.map((sb) => `<li><a href="${esc(sb.href)}"${isHere(sb.href) ? ' aria-current="page"' : ''}>${esc(sb.label)}</a></li>`).join('') +
      '</ul></div>';
    head.appendChild(bar);
  }

  function wireSide() {
    const side = $('adm-side');
    const btn = $('adm-menu-btn');
    const scrim = $('adm-side-scrim');
    const q = $('adm-side-q');
    const links = [...side.querySelectorAll('.adm-side-nav a')];
    const isOpen = () => d.body.classList.contains('side-open');

    /* Einklappen (am Computer): nur noch die Symbole, Namen als Tooltip; als Schublade gilt es nicht */
    const toggle = $('adm-side-toggle');
    const isSlim = () => d.body.classList.contains('side-slim');
    const setSlim = (slim, save) => {
      d.body.classList.toggle('side-slim', slim);
      const label = slim ? 'Menü ausklappen' : 'Menü einklappen';
      toggle.setAttribute('aria-expanded', String(!slim));
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
      toggle.innerHTML = icon(slim ? 'right' : 'left');
      links.forEach((a) => { if (slim) a.title = a.textContent.trim(); else a.removeAttribute('title'); });
      if (save) put(KEY_SIDE_SLIM, slim);
    };
    setSlim(get(KEY_SIDE_SLIM) === true, false);
    /* Erst nach dem ersten Zeichnen animieren, sonst klappt die Leiste beim Laden jeder Seite sichtbar zu */
    w.requestAnimationFrame(() => w.requestAnimationFrame(() => d.body.classList.add('side-anim')));
    toggle.addEventListener('click', () => setSlim(!isSlim(), true));
    const expandForSearch = () => {
      if (isSlim() && !DRAWER.matches) setSlim(false, true);
      q.focus();
      q.select();
    };
    $('adm-side-qbtn').addEventListener('click', expandForSearch);
    /* Die Leiste bleibt beim Seitenwechsel an derselben Stelle stehen (sonst springt sie
       nach jedem Klick nach oben); ohne gemerkte Stelle den aktuellen Eintrag sichtbar machen */
    const navEl = side.querySelector('.adm-side-nav');
    const cur = navEl.querySelector('[aria-current]');
    let kept = NaN;
    try { kept = parseFloat(sessionStorage.getItem(KEY_SIDE_SCROLL)); } catch { /* egal */ }
    if (!Number.isNaN(kept)) navEl.scrollTop = kept;
    if (cur) {
      const r = cur.getBoundingClientRect();
      const box = navEl.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) cur.scrollIntoView({ block: 'nearest' });
    }
    const keepScroll = () => { try { sessionStorage.setItem(KEY_SIDE_SCROLL, String(navEl.scrollTop)); } catch { /* egal */ } };
    navEl.addEventListener('click', keepScroll);
    w.addEventListener('pagehide', keepScroll);

    /* Als Schublade liegt die Leiste ausserhalb des Bildschirms: dann fuer Tastatur und Vorlesen verbergen */
    const sync = () => {
      if (!DRAWER.matches && isOpen()) d.body.classList.remove('side-open');
      side.inert = DRAWER.matches && !isOpen();
      scrim.hidden = !isOpen();
      btn.setAttribute('aria-expanded', String(isOpen()));
      if (DRAWER.matches && isOpen()) {
        side.setAttribute('role', 'dialog');
        side.setAttribute('aria-modal', 'true');
        side.setAttribute('aria-label', 'Menü');
      } else {
        ['role', 'aria-modal', 'aria-label'].forEach((a) => side.removeAttribute(a));
      }
    };
    const open = () => {
      d.body.classList.add('side-open');
      sync();
      (side.querySelector('.adm-side-nav [aria-current]') || q).focus();
    };
    const close = () => {
      d.body.classList.remove('side-open');
      sync();
      btn.focus();
    };
    btn.addEventListener('click', open);
    $('adm-side-close').addEventListener('click', close);
    scrim.addEventListener('click', close);
    side.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
      /* Fokus in der offenen Schublade halten */
      if (e.key === 'Tab') {
        const f = [...side.querySelectorAll('a[href],button,input')].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    DRAWER.addEventListener('change', sync);
    sync();

    /* Suche: blendet nicht passende Eintraege aus; Enter oeffnet den ersten Treffer */
    const visible = () => links.filter((a) => !a.closest('li').hidden);   /* Bereiche der Leiste */
    const filter = () => {
      const words = normSearch(q.value).split(/\s+/).filter(Boolean);
      let any = 0;
      side.querySelectorAll('.adm-side-nav > .adm-side-group').forEach((g) => {
        const h = g.querySelector('.adm-side-h');
        let n = 0;
        g.querySelectorAll('li').forEach((li) => {
          const a = li.querySelector('a');
          const name = a.querySelector('span').textContent;
          const hay = normSearch(`${name} ${a.dataset.keys} ${h ? h.textContent : ''}`);
          li.hidden = !words.every((x) => hay.includes(x));
          if (!li.hidden) n++;
          /* Zusammengefasster Eintrag: direkt zur passenden Unterseite und diese nennen */
          if (a.dataset.subs) {
            const subs = JSON.parse(a.dataset.subs);
            /* Zuerst eine Unterseite, die schon mit eigenem Namen und Suchwoertern passt */
            const fits = (extra) => subs.find(([, l, k]) => {
              const sh = normSearch(`${l} ${k} ${extra}`);
              return words.every((x) => sh.includes(x));
            });
            const hit = words.length && !li.hidden && (fits('') || fits(`${name} ${h ? h.textContent : ''}`));
            a.setAttribute('href', (hit || subs[0])[0]);
            let sm = a.querySelector('small');
            if (hit && hit[1] !== name) {
              if (!sm) { sm = d.createElement('small'); a.appendChild(sm); }
              sm.textContent = hit[1];
              a.classList.add('adm-sub-hit');
            } else if (sm) {
              sm.remove();
              a.classList.remove('adm-sub-hit');
            }
          }
        });
        g.hidden = !n;
        any += n;
      });
      navHits = any;
      $('adm-side-none').hidden = any > 0 || hitCount > 0;
      searchContent(words);
    };

    /* Inhalte durchsuchen: Meldungen, Hochaemter, Runden, Personen … (nur, was die Person bearbeiten darf).
       Der Bestand wird beim ersten Suchen geladen und danach wiederverwendet. */
    let navHits = 0;
    let hitCount = 0;
    let index = null;
    let seq = 0;
    const hitBox = $('adm-side-hits');
    const allowedHrefs = new Set(allowedHrefList());
    const csvObjects = (text) => {
      const rows = HD.parseCSV(text);
      const head = (rows[0] || []).map((c) => String(c).replace(/^﻿/, '').trim());
      return rows.slice(1).map((r) => Object.fromEntries(head.map((h, k) => [h, (r[k] || '').trim()])));
    };
    const SOURCES = [
      ['neuigkeiten.html', 'Neuigkeiten', async () => parseNews(await readText('data/news.csv')).map((e) => ({
        t: e.Titel, s: [e.Datum, e.Kategorie].filter(Boolean).join(' · '),
        h: [e.Titel, e.Kurztext, e.Kategorie, e.Infos, e.Details].join(' '),
        href: `neuigkeiten.html?bearbeiten=${encodeURIComponent(`${HD.isoDate(e.Datum)}-${HD.slug(e.Titel)}`)}`
      }))],
      ['hochaemter.html', 'Hochämter', async () => csvObjects(await readText('data/hochaemter.csv')).filter((e) => HD.isoDate(e.Datum)).map((e) => ({
        t: [e.Anlass, e.Werk].filter(Boolean).join(': '), s: [e.Datum, e.Uhrzeit].filter(Boolean).join(' '),
        h: Object.values(e).join(' '),
        href: `hochaemter.html?bearbeiten=${HD.isoDate(e.Datum)}-${(e.Uhrzeit || '').replace(':', '')}`
      }))],
      ['runden.html', 'Runden', async () => ((await readJSON('data/runden.json')).runden || []).map((r) => ({
        t: r.titel, s: r.kurztext || '', h: `${r.titel} ${r.kurztext || ''}`, href: `runden.html?bearbeiten=${encodeURIComponent(r.id)}`
      }))],
      ['solisten.html', 'Solisten', async () => (await readJSON('data/solisten.json')).map((x) => ({
        t: x.name, s: x.voice || '', h: `${x.name} ${x.voice || ''}`, href: 'solisten.html'
      }))],
      ['personen.html?bereich=kloster', 'Mitbrüder', async () => ((await readJSON('data/personen.json')).mitbrueder || []).map((x) => ({
        t: x.name, s: x.rolle || '', h: `${x.name} ${x.rolle || ''}`, href: 'personen.html?bereich=kloster'
      }))],
      ['personen.html?bereich=musik', 'Leitung & Organisten', async () => {
        const p = await readJSON('data/personen.json');
        return [...(p.leitung || []), ...(p.gastdirigenten || []), ...(p.organisten || [])]
          .map((x) => (typeof x === 'string' ? { name: x } : x))
          .map((x) => ({ t: x.name, s: x.rolle || '', h: `${x.name} ${x.rolle || ''}`, href: 'personen.html?bereich=musik' }));
      }],
      ['pgr.html', 'Pfarrgemeinderat', async () => ((await readJSON('data/pgr.json')).mitglieder || []).map((x) => ({
        t: x.name, s: x.rolle || '', h: `${x.name} ${x.rolle || ''} ${x.beruf || ''}`, href: 'pgr.html'
      }))],
      ['cds.html', 'CDs', async () => ((await readJSON('data/cds.json')).gruppen || []).flatMap((g) => (g.cds || []).map((c) => ({
        t: c.titel, s: g.titel || '', h: `${c.titel} ${c.werke || ''} ${c.mitwirkende || ''} ${c.leitung || ''}`, href: 'cds.html'
      })))]
    ].filter(([href]) => allowedHrefs.has(href));
    const loadIndex = () => {
      if (!index) {
        index = Promise.all(SOURCES.map(async ([, label, load]) => {
          try { return [label, (await load()).filter((x) => x.t).map((x) => ({ ...x, n: normSearch(x.h) }))]; } catch { return [label, []]; }
        }));
      }
      return index;
    };
    async function searchContent(words) {
      const mine = ++seq;
      const long = words.join('').length >= 2;
      if (!long || !SOURCES.length) {
        hitCount = 0;
        hitBox.hidden = true;
        hitBox.innerHTML = '';
        return;
      }
      const groups = await loadIndex();
      if (mine !== seq) return;
      let total = 0;
      const html = groups.map(([label, list]) => {
        const found = list.filter((x) => words.every((wd) => x.n.includes(wd)));
        total += found.length;
        return found.length ? `<div class="adm-side-group"><h2 class="adm-side-h">${esc(label)} (${found.length})</h2><ul>` +
          found.slice(0, 5).map((x) => `<li><a href="${esc(x.href)}" class="adm-hit"><span>${esc(x.t)}</span>${x.s ? `<small>${esc(x.s)}</small>` : ''}</a></li>`).join('') +
          '</ul></div>' : '';
      }).join('');
      hitCount = total;
      hitBox.innerHTML = html;
      hitBox.hidden = !total;
      $('adm-side-none').hidden = navHits > 0 || total > 0;
    }
    q.addEventListener('input', filter);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = visible()[0] || hitBox.querySelector('a');
        if (first) location.href = first.href;
      } else if (e.key === 'Escape' && q.value) {
        e.stopPropagation();
        q.value = '';
        filter();
      } else if (e.key === 'ArrowDown') {
        const first = visible()[0];
        if (first) { e.preventDefault(); first.focus(); }
      }
    });
    /* In der Liste mit den Pfeiltasten weiter */
    side.querySelector('.adm-side-nav').addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const list = visible();
      const i = list.indexOf(d.activeElement);
      if (i < 0) return;
      e.preventDefault();
      if (e.key === 'ArrowUp' && i === 0) q.focus();
      else (list[e.key === 'ArrowDown' ? Math.min(i + 1, list.length - 1) : i - 1]).focus();
    });
    /* Strg+K (Mac: Cmd+K) springt in die Suche; als Schublade oeffnet es dafuer die Leiste */
    d.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
      if (d.querySelector('dialog[open]')) return;
      e.preventDefault();
      if (DRAWER.matches && !isOpen()) open();
      expandForSearch();
    });
  }

  /* ---------- Mitteilungen an alle in der Verwaltung (admin/mitteilungen.json) ----------
     Schreibt ein Entwickler unter admin/mitteilungen.html (z. B. Neustart des
     Servers, kurzfristige Updates). Erscheinen auf jeder Seite der Verwaltung
     und auf der Anmeldung, solange sie gelten (von/bis, Datum oder Datum mit
     Uhrzeit). "Gelesen" blendet eine Mitteilung auf diesem Geraet aus; wird
     sie geaendert, erscheint sie wieder. */
  const NOTICES = 'admin/mitteilungen.json';
  const KEY_READ = 'aug-admin-gelesen';
  const NOTICE_ART = { info: 'Information', wartung: 'Wartung', wichtig: 'Wichtig' };
  function noticeTime(v, end) {
    const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/.exec(String(v || ''));
    if (!m) return NaN;
    return new Date(`${m[1]}T${m[2] || (end ? '23:59:59' : '00:00')}`).getTime();
  }
  function noticeActive(h, now = Date.now()) {
    if (!h || h.aktiv === false || !h.titel) return false;
    const from = h.von ? noticeTime(h.von, false) : -Infinity;
    const to = h.bis ? noticeTime(h.bis, true) : Infinity;
    return !Number.isNaN(from) && !Number.isNaN(to) && from <= now && now <= to;
  }
  function noticeSig(h) {
    const str = `${h.id}|${h.titel}|${h.text}|${h.bis}`;
    let x = 0;
    for (let i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) | 0;
    return `${h.id}:${(x >>> 0).toString(36)}`;
  }
  function noticeWhen(h) {
    const f = (v) => {
      const [dd, t] = String(v).split('T');
      return `${fmtShort(dd)}${t ? `, ${t} Uhr` : ''}`;
    };
    return h.bis ? `gilt bis ${f(h.bis)}` : '';
  }
  function noticeHTML(h, closable = true) {
    const a = NOTICE_ART[h.art] ? h.art : 'info';
    const meta = [NOTICE_ART[a], h.von_wem ? `von ${h.von_wem}` : '', noticeWhen(h)].filter(Boolean).join(' · ');
    return `<div class="adm-notice is-${a}" role="${a === 'info' ? 'status' : 'alert'}" data-sig="${esc(noticeSig(h))}">` +
      `<span class="adm-notice-ico" aria-hidden="true">${icon(a === 'wichtig' ? 'alert' : a === 'wartung' ? 'refresh' : 'info')}</span>` +
      '<div class="adm-notice-body">' +
        `<strong class="adm-notice-title">${esc(h.titel)}</strong>` +
        (h.text ? `<p class="adm-notice-text">${String(h.text).split('\n').map((l) => HD.richText(l, '../')).join('<br>')}</p>` : '') +
        `<span class="adm-notice-meta">${esc(meta)}</span>` +
      '</div>' +
      (closable ? `<button type="button" class="adm-act adm-notice-close" aria-label="Gelesen, ausblenden: ${esc(h.titel)}">${icon('check')}Gelesen</button>` : '') +
    '</div>';
  }
  async function showNotices() {
    let list;
    try {
      const text = folder.state === 'ok' ? await folder.read(NOTICES) : await fetchText(NOTICES);
      list = JSON.parse(text).mitteilungen || [];
    } catch {
      return;   /* keine Mitteilungen (Datei fehlt) */
    }
    const read = get(KEY_READ) || [];
    const show = list.filter((h) => noticeActive(h) && !read.includes(noticeSig(h)))
      .sort((x, y) => (y.art === 'wichtig') - (x.art === 'wichtig'));
    d.querySelectorAll('.adm-notices').forEach((el) => el.remove());
    if (!show.length) return;
    const box = d.createElement('div');
    box.className = 'adm-notices';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Mitteilungen');
    box.innerHTML = `<div class="adm-notices-in">${show.map((h) => noticeHTML(h)).join('')}</div>`;
    const top = $('adm-top');
    const login = d.querySelector('.login-panel-in') || d.querySelector('.login-panel');
    if (top) top.after(box);
    else if (login) login.prepend(box);
    else d.body.prepend(box);
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('.adm-notice-close');
      if (!btn) return;
      const n = btn.closest('.adm-notice');
      put(KEY_READ, [...(get(KEY_READ) || []), n.dataset.sig].slice(-50));
      n.remove();
      if (!box.querySelector('.adm-notice')) box.remove();
    });
  }

  /* Aktivitaet verlaengert die Sitzung; Abmelden in einem anderen Tab gilt ueberall */
  function watchSession() {
    let last = 0;
    const bump = () => {
      const now = Date.now();
      if (now - last < 60000) return;
      last = now;
      const s = session();
      if (!s) return logout('abgelaufen');
      put(KEY_SESSION, { ...s, bis: now + IDLE_MS });
    };
    d.addEventListener('pointerdown', bump, { passive: true });
    d.addEventListener('keydown', bump);
    setInterval(() => { if (!session()) logout('abgelaufen'); }, 60000);
    w.addEventListener('storage', (e) => {
      if (e.key === KEY_SESSION && !session()) logout('abgemeldet');
    });
    bump();
  }

  /* Als App installierbar (Handy: "Zum Startbildschirm"): Manifest und ein kleiner Service Worker.
     Der Browser meldet, wenn sich die Verwaltung installieren laesst (nicht iPhone: dort ueber "Teilen"). */
  const install = { event: null, done: false, listeners: [] };
  if (!d.querySelector('link[rel="manifest"]')) {
    const m = d.createElement('link');
    m.rel = 'manifest';
    m.href = 'manifest.webmanifest';
    d.head.appendChild(m);
  }
  if ('serviceWorker' in w.navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    w.navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* ohne Installation geht alles weiter */ });
  }
  w.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    install.event = e;
    install.listeners.forEach((fn) => fn());
  });
  w.addEventListener('appinstalled', () => {
    install.event = null;
    install.done = true;
    install.listeners.forEach((fn) => fn());
  });
  const installApp = async () => {
    const e = install.event;
    if (!e) return false;
    e.prompt();
    const r = await e.userChoice;
    install.event = null;
    install.listeners.forEach((fn) => fn());
    return r.outcome === 'accepted';
  };
  const standalone = () => w.matchMedia('(display-mode: standalone)').matches || w.navigator.standalone === true;

  /* Warnung beim Verlassen mit ungespeicherten Aenderungen */
  const guards = [hasUnsaved];
  w.addEventListener('beforeunload', (e) => {
    if (guards.some((g) => g())) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  /* Klicks auf Ordner-Knoepfe und Passwort-Anzeigen ueberall auf der Seite */
  d.addEventListener('click', (e) => {
    const f = e.target.closest('[data-folder]');
    if (f) {
      const act = f.dataset.folder;
      if (act === 'connect') folder.connect();
      if (act === 'allow') folder.allow();
      if (act === 'disconnect') folder.disconnect();
    }
    const t = e.target.closest('.adm-pw-toggle');
    if (t) {
      const input = t.parentNode.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      t.setAttribute('aria-pressed', String(show));
      t.setAttribute('aria-label', show ? 'Passwort verbergen' : 'Passwort anzeigen');
      t.innerHTML = icon(show ? 'eyeOff' : 'eye');
    }
  });

  /* ---------- Formatierungsleiste fuer Textfelder ----------
     Ueber jedem mehrzeiligen Textfeld der Verwaltung (textarea.adm-input) steht eine
     Leiste: fett, kursiv, unterstrichen, durchgestrichen, größer, kleiner, Link, E-Mail,
     Telefon und "Formatierung entfernen"; dazu Strg+B, Strg+I, Strg+U. Sie schreibt die
     Zeichen, die die Website anzeigt (HD.richText): **fett** *kursiv* __unterstrichen__
     ~~durchgestrichen~~ [groß]…[/groß] [klein]…[/klein] [Text](Adresse)
     [Text](mailto:Adresse) [Text](tel:Nummer). Ein zweiter Klick auf dasselbe Format nimmt
     es wieder weg. Zeilenumbrueche (Enter) zeigt die Website so, wie sie im Feld stehen.
     Ausnahmen: data-no-format am Feld, Impressum & Datenschutz (eigene Leiste, .rt-text). */
  /* [Art, Zeichen davor, Zeichen danach, Titel, Beschriftung, Platzhalter] */
  const FORMATS = [
    ['bold', '**', '**', 'Fett (Strg+B)', '<b>B</b>', 'fett'],
    ['italic', '*', '*', 'Kursiv (Strg+I)', '<i>I</i>', 'kursiv'],
    ['underline', '__', '__', 'Unterstrichen (Strg+U)', '<u>U</u>', 'unterstrichen'],
    ['strike', '~~', '~~', 'Durchgestrichen', '<s>S</s>', 'durchgestrichen'],
    ['big', '[groß]', '[/groß]', 'Größere Schrift', '<span class="fmt-a">A<sup>+</sup></span>', 'größer'],
    ['small', '[klein]', '[/klein]', 'Kleinere Schrift', '<span class="fmt-a sm">A<sup>−</sup></span>', 'kleiner']
  ];
  const FORMAT_KEYS = { b: 'bold', i: 'italic', u: 'underline' };
  /* Links: [Art, Vorsatz der Adresse, Platzhalter der Adresse, erkennt eine Auswahl, die schon die Adresse ist] */
  const LINKS = {
    link: ['', 'https://', /^https?:\/\/\S+$/i],
    mail: ['mailto:', 'name@beispiel.at', /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/],
    tel: ['tel:', '+43 1 533 70 99', /^\+?[\d(][\d\s()/.-]{4,}$/]
  };
  /* Steht die Auswahl schon in diesem Format? "*" darf dabei nicht Teil von "**" sein */
  function hasMark(value, a, b, mark, close = mark) {
    const before = value.slice(Math.max(0, a - mark.length - 1), a);
    const after = value.slice(b, b + close.length + 1);
    if (!before.endsWith(mark) || !after.startsWith(close)) return false;
    if (mark !== '*') return true;
    /* "**fett**": ein einzelnes * davor ist nur dann kursiv, wenn davor kein weiteres * steht (oder genau drei) */
    const left = value.slice(0, a).match(/\*+$/)[0].length;
    const right = value.slice(b).match(/^\*+/)[0].length;
    return left % 2 === 1 && right % 2 === 1;
  }
  function applyFormat(ta, kind) {
    const { selectionStart: a, selectionEnd: b, value } = ta;
    const sel = value.slice(a, b);
    ta.focus();
    if (kind === 'br') {
      ta.setRangeText('[br]', a, b, 'end');
    } else if (LINKS[kind]) {
      const [prefix, holder, isAddr] = LINKS[kind];
      const label = sel.trim();
      /* Ist die Auswahl selbst schon Adresse bzw. Nummer, wird sie gleich zum Link */
      const ready = label && isAddr.test(label);
      const addr = ready ? label : holder;
      const text = `[${label || 'Text'}](${prefix}${addr})`;
      ta.setRangeText(text, a, b, 'end');
      /* Sonst Adresse markieren (bzw. das Wort "Text"), damit man gleich weitertippt */
      if (ready) ta.setSelectionRange(a + text.length, a + text.length);
      else if (label) ta.setSelectionRange(a + text.length - 1 - addr.length, a + text.length - 1);
      else ta.setSelectionRange(a + 1, a + 5);
    } else if (kind === 'clear') {
      if (!sel) {
        toast('Bitte zuerst den Text markieren, dessen Formatierung entfernt werden soll.');
        return;
      }
      const plain = HD.plainText(sel);
      ta.setRangeText(plain, a, b, 'select');
    } else {
      const f = FORMATS.find((x) => x[0] === kind);
      if (!f) return;
      const [, mark, close] = f;
      if (sel.length > mark.length + close.length && sel.startsWith(mark) && sel.endsWith(close) && (mark !== '*' || !sel.startsWith('**') || sel.startsWith('***'))) {
        /* Auswahl samt Zeichen markiert: Zeichen entfernen */
        ta.setRangeText(sel.slice(mark.length, -close.length), a, b, 'select');
      } else if (sel && hasMark(value, a, b, mark, close)) {
        /* Zeichen stehen um die Auswahl: entfernen */
        ta.setRangeText(sel, a - mark.length, b + close.length, 'select');
      } else {
        /* Leerzeichen am Rand der Auswahl bleiben draussen ("**Wort** " statt "**Wort **") */
        const lead = sel.match(/^\s*/)[0];
        const trail = sel.slice(lead.length).match(/\s*$/)[0];
        const core = sel.slice(lead.length, sel.length - trail.length) || f[5];
        ta.setRangeText(`${lead}${mark}${core}${close}${trail}`, a, b, 'end');
        const start = a + lead.length + mark.length;
        ta.setSelectionRange(start, start + core.length);
      }
    }
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function addFormatBar(ta) {
    if (ta.dataset.fmt || ta.hasAttribute('data-no-format') || ta.classList.contains('rt-text')) return;
    ta.dataset.fmt = '1';
    if (!ta.id) ta.id = `fmt-${Math.random().toString(36).slice(2, 9)}`;
    const bar = d.createElement('div');
    bar.className = 'fmt-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Text formatieren');
    bar.setAttribute('aria-controls', ta.id);
    bar.innerHTML = FORMATS.map(([k, , , title, label]) =>
      `<button type="button" class="fmt-btn" data-fmt="${k}" title="${title}" aria-label="${title}">${label}</button>`).join('') +
      `<button type="button" class="fmt-btn fmt-wide" data-fmt="link" title="Link einfügen: markierten Text mit einer Adresse verknüpfen">${icon('link')}Link</button>` +
      `<button type="button" class="fmt-btn fmt-wide" data-fmt="mail" title="E-Mail-Link: markierten Text (oder die markierte Adresse) zum Anschreiben verknüpfen">${icon('mail')}E-Mail</button>` +
      `<button type="button" class="fmt-btn fmt-wide" data-fmt="tel" title="Telefon-Link: markierten Text (oder die markierte Nummer) zum Anrufen verknüpfen">${icon('phone')}Telefon</button>` +
      '<button type="button" class="fmt-btn fmt-wide" data-fmt="br" title="Neue Zeile im selben Absatz, ohne Abstand (Umschalt+Enter). Im Feld steht dafür [br]">Neue Zeile</button>' +
      '<button type="button" class="fmt-btn fmt-wide" data-fmt="clear" title="Formatierung des markierten Texts entfernen">Formatierung entfernen</button>';
    ta.before(bar);
  }
  function addFormatBars(root) {
    if (root.matches && root.matches('textarea.adm-input')) addFormatBar(root);
    if (root.querySelectorAll) root.querySelectorAll('textarea.adm-input').forEach(addFormatBar);
  }
  d.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.fmt-btn');
    const bar = btn && btn.closest('.fmt-bar');
    const ta = bar && d.getElementById(bar.getAttribute('aria-controls'));
    if (ta) applyFormat(ta, btn.dataset.fmt);
  });
  /* Die Leiste nimmt den Fokus nicht weg: die Auswahl im Feld bleibt beim Klick erhalten */
  d.addEventListener('mousedown', (ev) => { if (ev.target.closest('.fmt-btn')) ev.preventDefault(); });
  d.addEventListener('keydown', (ev) => {
    const ta = ev.target;
    if (ev.key === 'Enter' && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey && ta.matches && ta.matches('textarea[data-fmt]')) {
      ev.preventDefault();
      applyFormat(ta, 'br');
      return;
    }
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey || !ta.matches || !ta.matches('textarea[data-fmt]')) return;
    const kind = FORMAT_KEYS[ev.key.toLowerCase()];
    if (!kind) return;
    ev.preventDefault();
    applyFormat(ta, kind);
  });

  /* ---------- Start ---------- */
  const starters = [];
  let readyResolve;
  const ready = new Promise((r) => { readyResolve = r; });
  d.addEventListener('DOMContentLoaded', async () => {
    if (!PUBLIC && !session()) return;
    d.querySelectorAll('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
    /* Formatierungsleiste: fuer die Textfelder der Seite und fuer spaeter eingefuegte */
    addFormatBars(d);
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) addFormatBars(n);
    }).observe(d.body, { childList: true, subtree: true });
    if (!PUBLIC) mountTop();
    await folder.restore();
    showNotices();
    if (!PUBLIC) {
      watchSession();
      verifySession();
    }
    readyResolve();
    for (const fn of starters) {
      try {
        await fn();
      } catch (e) {
        console.error(e);
        toast(`Beim Laden ist ein Fehler aufgetreten: ${e.message}`, 'err');
      }
    }
  });

  /* ---------- Bildnachweise (data/bildnachweise.json) ----------
     Ein Nachweis je Bild (Pfad ab der Website-Wurzel); die Website zeigt ihn
     klein unter dem Bild (js/gemeinsam/main.js). Gepflegt direkt beim Bild in den
     Werkzeugen mit Bildern. */
  const CREDITS = 'data/bildnachweise.json';
  let creditMap = null;
  const sortedMap = (map) => Object.fromEntries(Object.keys(map).sort().map((k) => [k, map[k]]));
  async function loadCredits(force) {
    if (creditMap && !force) return creditMap;
    try {
      creditMap = (await readJSON(CREDITS)).bilder || {};
    } catch {
      creditMap = creditMap || {};
    }
    return creditMap;
  }
  /* Mehrere Nachweise auf einmal: {pfad: text}; leerer Text entfernt den Eintrag.
     Liefert null, wenn sich nichts geaendert hat, sonst wie saveFile. */
  async function saveCredits(changes) {
    const map = { ...(await loadCredits(true)) };
    let changed = false;
    for (const [path, text] of Object.entries(changes)) {
      if (!path) continue;
      const t = String(text || '').replace(/\s+/g, ' ').trim();
      if ((map[path] || '') === t) continue;
      if (t) map[path] = t;
      else delete map[path];
      changed = true;
    }
    if (!changed) return null;
    const next = sortedMap(map);
    const direct = await saveFile(CREDITS, JSON.stringify({ bilder: next }, null, 2) + '\n');
    creditMap = next;
    return direct;
  }
  const credits = {
    load: loadCredits,
    get: (path) => (creditMap && path && creditMap[path]) || '',
    set: (path, text) => saveCredits({ [path]: text }),
    save: saveCredits,
    PATH: CREDITS
  };

  /* ---------- Medien wirklich loeschen ----------
     "Loeschen heisst loeschen": media.remove(pfade) loescht hochgeladene Dateien samt allem, was
     dazugehoert: kleine Fassungen (-m.webp fuers Handy, -v.webp als Vorschau), Bildnachweis,
     Eintrag in data/bilder-klein.json und danach leer gewordene Ordner. Geloescht wird nur, was
     nirgends mehr vorkommt (in keiner Datendatei, Seite, CSS oder Skript): so bleibt z. B. das
     Plakat, das eine kopierte Meldung noch verwendet, oder ein Titelfoto, das ein anderes Thema
     wiederverwendet. Aufrufer speichern zuerst ihre Daten (ohne die Datei), dann media.remove.
     ownDirs: Ordner, die allein diesem Eintrag gehoeren (z. B. assets/img/hochaemter/<Kennung>/);
     sie verschwinden ganz, sobald nichts darin mehr verwendet wird (auch auf dem Server). */
  const MEDIA_ROOT = /^assets\/(img|audio|video|pdf|programme)\/.+[^/]$/;
  const OWN_DIR = [
    /^assets\/img\/hochaemter\/\d{4}-\d{2}-\d{2}-\d{4}\/$/,
    /^assets\/(img|video)\/news\/\d{4}\/\d{4}-\d{2}-\d{2}-[a-z0-9-]+\/$/,
    /^assets\/(img|audio|video)\/galerie\/[a-z0-9-]+\/$/
  ];
  const variantsOf = (p) => (/\.(webp|jpe?g|png)$/i.test(p)
    ? [p, p.replace(/\.(webp|jpe?g|png)$/i, '-m.webp'), p.replace(/\.(webp|jpe?g|png)$/i, '-v.webp')] : [p]);
  /* Dateien, in denen Bildpfade stehen koennen. Lokal wird der Ordner durchsucht; auf dem Server
     (keine Ordnerliste) gilt diese Liste plus die Detail-Dateien aus den Uebersichten. */
  const SCAN_FIXED = [
    'index.html', 'offline.html', 'css/style.css', 'site.webmanifest',
    ...['archiv', 'aspersdorf', 'augustiner', 'augustinerkirche', 'chronik', 'datenschutz', 'gottesdienste', 'hochamt', 'impressum',
      'kalender', 'kontakt', 'musik', 'orgel-reil', 'orgel-rieger', 'pfarre', 'predigten', 'sakramente'].map((n) => `pages/${n}.html`),
    ...['bibelpur', 'fensterblick', 'fusswallfahrt', 'glaube-konkret', 'ministranten', 'oekumenekreis', 'runde', 'senioren'].map((n) => `pages/runden/${n}.html`),
    ...['aspersdorf-wochen.json', 'aspersdorf-gottesdienste.json', 'aspersdorf-termine.json', 'aspersdorf-wochenkalender.json', 'zeiten-bilder.json', 'texte.json', 'cds.json', 'friedhof.json', 'galerie.json', 'gottesdienste.json', 'hinweise.json', 'hochaemter.csv', 'kontakt.json',
      'navigation.json', 'news.csv', 'paten.json', 'personen.json', 'pgr-aspersdorf.json', 'pgr.json', 'rechtliches.json', 'repertoire.json', 'runden.json',
      'rundgang.json', 'solisten.json', 'sprueche.json', 'geschichte.json', 'startseite-aspersdorf.json', 'startseite-augustiner.json', 'startseite-augustinerkirche.json',
      'startseite-kirchenmusik.json', 'startseite.json', 'entdecken.json', 'fotos.json', 'termine.json', 'themen.json', 'wochenkalender.json', 'heiligenkalender.json',
      'hochamt-fotos.json', 'news-fotos.json', 'news-videos.json', 'predigten.json', 'seite-augustiner.json', 'seite-aspersdorf.json'].map((n) => `data/${n}`)
  ];
  const SCAN_SKIP = /^data\/(bildnachweise|bilder-klein)\.json$|\.(webp|png|jpe?g|gif|svg|ico|mp3|mp4|webm|pdf|woff2?)$/i;
  async function scanTexts() {
    const files = new Set(SCAN_FIXED);
    if (!folder.server && folder.handle) {
      /* lokal: alles in data/, pages/, css/, js/ und die Seiten in der Wurzel */
      const walk = async (dir, prefix, deep) => {
        for await (const [name, h] of dir.entries()) {
          if (h.kind === 'directory') { if (deep) await walk(h, `${prefix}${name}/`, deep); } else files.add(prefix + name);
        }
      };
      for (const [sub, deep] of [['data', true], ['pages', true], ['css', false], ['js', false]]) {
        try { await walk(await folder.handle.getDirectoryHandle(sub), `${sub}/`, deep); } catch { /* fehlt */ }
      }
      try { for await (const [name, h] of folder.handle.entries()) if (h.kind === 'file' && /\.(html|webmanifest)$/.test(name)) files.add(name); } catch { /* egal */ }
    } else {
      /* Server: Detail-Dateien ueber die Uebersichten finden */
      const idx = [['data/hochamt-fotos/index.json', 'hochaemter', 'data/hochamt-fotos/'], ['data/neuigkeiten/index.json', 'meldungen', 'data/neuigkeiten/']];
      for (const [path, key, dir] of idx) {
        files.add(path);
        try { for (const k of Object.keys((JSON.parse(await folder.read(path)) || {})[key] || {})) files.add(`${dir}${k}.json`); } catch { /* fehlt */ }
      }
      files.add('data/predigten/index.json');
      try { for (const p of (JSON.parse(await folder.read('data/predigten/index.json')).predigten || [])) if (p && p.id) files.add(`data/predigten/${p.id}.json`); } catch { /* fehlt */ }
    }
    const texts = [];
    for (const path of files) {
      if (SCAN_SKIP.test(path)) continue;
      try { texts.push(await (await folder.readBlob(path)).text()); } catch { /* gibt es nicht */ }
    }
    /* Pfade koennen in Texten auch URL-kodiert oder mit ../ davor stehen: der Pfad selbst genuegt */
    return texts.join('\n');
  }
  /* Leeren Ordner (und darueber leer gewordene) entfernen, nie hoeher als assets/<art>/<bereich>/ */
  async function pruneDirs(dirs) {
    if (folder.server || !folder.handle) return;
    const todo = [...new Set(dirs)].sort((a, b) => b.length - a.length);
    for (let dir of todo) {
      while (dir.split('/').filter(Boolean).length > 3) {
        const parts = dir.split('/').filter(Boolean);
        let parent = folder.handle;
        try {
          for (const p of parts.slice(0, -1)) parent = await parent.getDirectoryHandle(p);
          const me = await parent.getDirectoryHandle(parts[parts.length - 1]);
          let empty = true;
          for await (const _ of me.keys()) { empty = false; break; }   // eslint-disable-line no-unused-vars
          if (!empty) break;
          await parent.removeEntry(parts[parts.length - 1]);
          noteChange(dir, [`Leerer Ordner entfernt: ${dir}`]);
        } catch {
          break;
        }
        dir = `${parts.slice(0, -1).join('/')}/`;
      }
    }
  }
  /* Server: ein eigener Ordner eines Eintrags wird per DELETE entfernt (nginx/Apache loeschen ihn samt Inhalt) */
  async function removeServerDir(dir) {
    if (!folder.server || !OWN_DIR.some((re) => re.test(dir))) return;
    try {
      const res = await fetch(serverUrl(dir), { method: 'DELETE' });
      if (res.ok) noteChange(dir, [`Ordner entfernt: ${dir}`]);
    } catch { /* bleibt stehen, schadet nicht */ }
  }
  /* paths: Dateien (Bilder, Videos, Audio, PDF); opts.ownDirs: Ordner, die diesem Eintrag allein gehoeren.
     Liefert {removed, kept}: kept sind Dateien, die noch anderswo verwendet werden. */
  async function removeMedia(paths, opts = {}) {
    const list = [...new Set((paths || []).filter((p) => typeof p === 'string' && MEDIA_ROOT.test(p)))];
    const ownDirs = (opts.ownDirs || []).filter((d) => OWN_DIR.some((re) => re.test(d)));
    if (!list.length && !ownDirs.length) return { removed: [], kept: [] };
    /* Ohne Projektordner: nur aus der Download-Leiste nehmen */
    if (folder.state !== 'ok') {
      for (const p of list) for (const v of variantsOf(p)) if (pending.has(v)) await discardFile(v);
      return { removed: list, kept: [] };
    }
    let text = '';
    try {
      text = await scanTexts();
    } catch {
      return { removed: [], kept: list };   /* im Zweifel nichts loeschen */
    }
    const kept = list.filter((p) => text.includes(p));
    const removed = list.filter((p) => !kept.includes(p));
    for (const p of removed) {
      for (const v of variantsOf(p)) {
        if (v === p || await folder.exists(v)) await discardFile(v);
      }
    }
    if (removed.length) {
      await saveCredits(Object.fromEntries(removed.map((p) => [p, ''])));
      /* Liste der kleinen Fassungen bereinigen */
      smallChain = smallChain.then(async () => {
        let data;
        try { data = await readJSON(SMALL_LIST); } catch { return; }
        const rest = (data.bilder || []).filter((b) => !removed.includes(b));
        if (rest.length !== (data.bilder || []).length) await saveFile(SMALL_LIST, JSON.stringify({ ...data, bilder: rest }, null, 2) + '\n');
      }).catch(() => { /* nur eine Liste */ });
      await smallChain;
    }
    /* Ordner: lokal jeden leer gewordenen entfernen, auf dem Server die eigenen Ordner,
       wenn nichts darin weiter verwendet wird */
    await pruneDirs([...removed.map(dirName), ...ownDirs]);
    for (const dir of ownDirs) if (!kept.some((p) => p.startsWith(dir)) && !text.includes(dir)) await removeServerDir(dir);
    return { removed, kept };
  }
  const media = { remove: removeMedia, variantsOf, OWN_DIR };

  /* Seiten dieser Website, auf die ein Termin im Kalender verlinken kann (Pfad ab der Startseite) */
  const SEITEN = [
    ['Gottesdienste & Kirchenmusik', [
      ['pages/gottesdienste.html', 'Gottesdienste'],
      ['pages/musik.html', 'Kirchenmusik'],
      ['pages/musik.html#p-chor', 'Chor von St. Augustin'],
      ['pages/musik.html#p-kammerchor', 'Kammerchor von St. Augustin'],
      ['pages/orgel-rieger.html', 'Die Rieger-Orgel'],
      ['pages/orgel-reil.html', 'Die Reil-Orgel'],
      ['pages/sakramente.html', 'Sakramente'],
      ['pages/predigten.html', 'Predigten']
    ]],
    ['Runden', [
      ['pages/runden/runde.html', 'Runden in St. Augustin (Übersicht)'],
      ['pages/runden/bibelpur.html', 'Bibelpur'],
      ['pages/runden/fensterblick.html', 'Fensterblick'],
      ['pages/runden/fusswallfahrt.html', 'Augustiner-Fußwallfahrt'],
      ['pages/runden/glaube-konkret.html', 'Glaube konkret'],
      ['pages/runden/ministranten.html', 'Ministranten'],
      ['pages/runden/oekumenekreis.html', 'Ökumenekreis Innere Stadt'],
      ['pages/runden/senioren.html', 'Senioren in St. Augustin']
    ]],
    ['Kirche & Pfarre', [
      ['pages/augustinerkirche.html', 'Augustinerkirche'],
      ['pages/augustiner.html', 'Die Augustiner'],
      ['pages/pfarre.html', 'Pfarre'],
      ['pages/chronik.html', 'Chronik'],
      ['pages/kalender.html', 'Kalender'],
      ['pages/kontakt.html', 'Kontakt'],
      ['pages/aspersdorf.html', 'Pfarre Aspersdorf']
    ]]
  ];
  const seiteBekannt = (v) => SEITEN.some(([, list]) => list.some(([p]) => p === v));
  /* Optionen für ein Auswahlfeld "Seite verlinken"; extra: weitere Optionen am Ende, z. B. "andere Adresse" */
  const seitenOptions = (leer = '– keine –', extra = '') => `<option value="">${esc(leer)}</option>` +
    SEITEN.map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(([p, n]) => `<option value="${esc(p)}">${esc(n)}</option>`).join('')}</optgroup>`).join('') + extra;
  const seiten = { list: SEITEN, options: seitenOptions, bekannt: seiteBekannt };

  w.Admin = {
    HD, $, esc, icon, ready,
    start: (fn) => starters.push(fn),
    guard: (fn) => guards.push(fn),
    /* Anmeldung und Zugaenge */
    session, login, logout, startSession, lockLeft, cryptoReady, isAdmin, isDev, adminRole, roleOf, ROLES, personenBereich, personenKey, needsApproval, confirmWarnings, appInstall: { can: () => !!install.event, run: installApp, standalone, onChange: (fn) => install.listeners.push(fn) },
    AREAS, RUNDEN_KEY, rightsOf, can, canRunde, canAllRunden, canAnyRunde,
    parseAccounts, accountsJSON, makeAccount, checkDevCode, checkPassword, normUser, stampOf,
    pwLevel, pwProblem, suggestPassword, MIN_PW, ACCOUNTS,
    /* Dateien */
    folder, readText, readJSON, markUnreadable, fetchText, saveFile, saveJSON, discardFile, media, hasUnsaved, imageUrl, fileName, dirName, stableFile, stableImage: stableFile, focusPos: HD.focusPos,
    credits, seiten,
    /* Oberflaeche */
    toast, confirmBox, choiceBox, passwordBox, openDialog, requestClose, setError, showErrors, clearErrors, snapshot,
    noticeHTML, noticeActive, showNotices,
    listEditor, checkBlankRows, isBlankRow, toWebp, magicOk, checkVideo, wireDrop, log, recentLog, readProtocol, protocolError, PROTOCOL, missingInfo, NEWS_HEAD, NEWS_HOME, parseNews, newsOnHome, newsExpired, newsHidden,
    /* Datum */
    isoToday, isoOf, fmtDate, fmtShort, initials, endCheck, endsNextDay, wireNextDay
  };
})(window, document);

/* Grossansicht: ein Klick auf das Vorschaubild einer Fotoliste (Hochaemter, Berichte, Galerie, Startseite)
   zeigt das Foto gross; Schliessen mit Klick, Esc oder dem Knopf */
(function (document) {
  'use strict';
  let dlg = null;
  function open(src) {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'adm-zoom';
      dlg.setAttribute('aria-label', 'Foto in groß');
      dlg.innerHTML = '<img alt=""/><button type="button" class="adm-zoom-x" aria-label="Schließen">×</button>';
      dlg.addEventListener('click', () => dlg.close());
      document.body.append(dlg);
    }
    /* Vorschaubild (-v/-m) gegen das Originalfoto tauschen; fehlt es, bleibt das Vorschaubild */
    const big = /^blob:|^data:/.test(src) ? src : src.replace(/-[vm]\.webp(?=$|[?#])/, '.webp');
    const img = dlg.querySelector('img');
    img.onerror = big === src ? null : () => { img.onerror = null; img.src = src; };
    img.src = big;
    dlg.showModal();
  }
  document.addEventListener('click', (ev) => {
    const img = ev.target.closest && ev.target.closest('.adm-ph .adm-thumb img');
    if (!img || !img.currentSrc && !img.src) return;
    ev.preventDefault();
    open(img.currentSrc || img.src);
  });
})(document);
