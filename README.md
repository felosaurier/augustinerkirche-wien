<div align="center">

<img src="docs/readme-banner.svg" alt="Augustinerkirche Wien – Pfarre und Kloster St. Augustin" width="100%"/>

<br>

[Lokal ansehen](#lokal-ansehen) &nbsp;&nbsp;·&nbsp;&nbsp; [Verwaltung](#verwaltung) &nbsp;&nbsp;·&nbsp;&nbsp; [Hochämter pflegen](#hochämter-pflegen) &nbsp;&nbsp;·&nbsp;&nbsp; [Neuigkeiten](#neuigkeiten-und-plakate-pflegen) &nbsp;&nbsp;·&nbsp;&nbsp; [Aufbau](#aufbau) &nbsp;&nbsp;·&nbsp;&nbsp; [Gestaltung](#gestaltung)

<br>

</div>

<br>

## Auf einen Blick

| | |
|---|---|
| **Technik** | Statisches HTML, CSS und JavaScript. Kein Build, kein Framework, kein Backend. |
| **Inhalte** | Tabellen und Dateien in `data/`, gepflegt in der Verwaltung (`admin/`) oder direkt in Excel. |
| **Ansehen** | `python -m http.server 8123`, dann `http://localhost:8123` |
| **Verwaltung** | `http://localhost:8123/admin/`, speichert in den Projektordner oder, auf einem Server, direkt dort. |
| **Veröffentlichen** | Per Git (`commit` und `push`) oder als Paket für nginx und Apache: `python tools/paket.py --verwaltung`. |
| **Gestaltung** | Marine und Gold auf Weiß, Calibri, für Handy, Tablet und Laptop. |

## Über das Projekt

Die Website der Pfarre und des Klosters St. Augustin in Wien: Gottesdienste, Sakramente, Geschichte der Augustinerkirche, die Kirchenmusik mit dem Hochamt-Programm sowie die Pfarre Aspersdorf. Sie ist bewusst schlicht gebaut — **statisches HTML, CSS und JavaScript ohne Build-Werkzeug** — und lässt sich auf jedem einfachen Webspace betreiben. Die Seite ist ausschließlich auf Deutsch.

## Seiten

| Seite | Inhalt |
|---|---|
| **Startseite** | Aktuelles, Identität von Pfarre und Kloster, Herzgruft, die nächsten Hochämter |
| **Augustinerkirche** | Titelseite des Menüpunkts Augustinerkirche (`pages/augustinerkirche.html`): Begrüßung, die drei Bereiche Kloster & Pfarre, Gottesdienste & Gemeindeleben und Die Augustinerkirche mit ihren Unterseiten, Herzgruft, Kontakt |
| **Kalender** | Alle Termine von St. Augustin: Hochämter (Kreuz, Gold) getrennt von den Gottesdiensten (Heilige Messen, Kreis, Bordeaux), Konzerte, die regelmäßigen Messen aus dem Wochenplan (ein Jahr voraus; ausgefallene bleiben durchgestrichen stehen), Termine der Runden, eigene Termine wie Ausflüge und Feste; Monatsblatt mit Punkten je Gruppe, Filter, im laufenden Monat ab heute. Umschaltbar auf den **Wochenüberblick** (`kalender.html#woche`, im Menü unter Kalender): eine Kalenderwoche mit allen sieben Tagen, Woche per Pfeil wählen (vier Wochen zurück, ein Jahr voraus, „Zur aktuellen Woche“), Filter nach Wochentag; gibt es für die Woche ein Bild (Verwaltung → Wochenkalender → Bild der Woche), steht es rechts daneben (am Handy darunter), ein Klick vergrößert es. Stück, Zelebrant und Ort eines Termins stehen in einer Zeile, mit „|“ getrennt |
| **Gottesdienste** | Liturgiezeiten, Runden in St. Augustin |
| **Sakramente** | Taufe, Eucharistie, Firmung, Trauung, Wiedereintritt und mehr |
| **Kirchenmusik** | Hochämter und Archiv, Chor, Kammerchor, Repertoire des Chores (mit Suche), Orchester, Solisten, Organisten, Orgeln |
| **Hochamt (Detail)** | Je Termin in dieser Reihenfolge: Datum und Uhrzeit (mit Ende, wenn im Hinweis „Ende ca. 12:45 Uhr“ steht), Werk, Anlass mit Zelebrant, Musik im Gottesdienst (Spalte Weitere Musik), Ausführende (Chor & Orchester, Solisten „Name \| Stimme“, Orgel, Dirigent), Ort mit Adresse, Bitte um Spende |
| **Chronik** | Geschichte, Zeitstrahl, Herzgruft, Führungen, Augustinerorden, Mitbrüder |
| **Aspersdorf** | Pfarre, Pfarrkirche St. Georg, drei Unterseiten Gottesdienste, Wochenkalender und Monatsblatt: regelmäßige Gottesdienste (der Wochentag nur einmal, dazu wann: „am 1. und 3. im Monat“, Sommerpause), im Wochenkalender ein **Kalender** wie in Wien, umschaltbar Woche (Sonntag bis Sonntag) und Monat (`js/seiten/aspersdorf-kalender.js`, Termine aus `js/gemeinsam/aspersdorf-daten.js`; ausgefallene Gottesdienste durchgestrichen), die Gottesdienstordnung als PDF im Monatsblatt (großer Knopf „Gottesdienste & Termine“ mit dem Monat daneben, frühere Monate nach Jahren), Sakramente, Pfarrfriedhof; „Aktuelles · Fotogalerie“. Alle festen Texte sind in der Verwaltung änderbar (Aspersdorf → Texte der Seiten) |
| **Runden** | Eigene Seiten für Bibelpur, Fensterblick, Fußwallfahrt, Ministranten und weitere Gruppen |
| **Impressum · Datenschutz** | Rechtliche Angaben |

**Menü oben:** Ein Klick auf Augustiner, Augustinerkirche oder Kirchenmusik führt auf deren Titelseite und öffnet dort das Menü. Steht man auf der Titelseite schon weiter unten (z. B. in einem Bereich der Leiste), führt der Klick zuerst ganz nach oben; erst oben klappt das Menü auf und zu. Am Handy steht in diesen drei Titeln zuerst „Übersicht: …“ (Titelseite, oben). „Augustinerkloster“ führt zu Augustiner → Augustiner in Wien.

### Englisch, Italienisch, Französisch und Spanisch

Die wichtigsten Seiten für Besucherinnen und Besucher gibt es auch auf Englisch, Italienisch, Französisch und Spanisch. Die Sprache wählt man ganz rechts in der Kopfzeile: sichtbar ist nur die Flagge der aktuellen Sprache, ein Klick öffnet die Auswahl (Österreich, Großbritannien, Italien, Frankreich, Spanien). Gibt es die Seite in der anderen Sprache, bleibt man auf derselben Seite und im selben Bereich, sonst geht es zur Startseite dieser Sprache.

**Sprache des Geräts:** Wer von außen (direkt, über eine Suchmaschine oder einen Link) auf die deutsche Startseite kommt, landet gleich in der Sprache seines Handys oder Computers: Spanisch → `es/`, Italienisch → `it/`, Französisch → `fr/`, Englisch → `en/`, jede andere Sprache → Englisch. Es zählt die erste Sprache aus der Liste des Geräts, die es hier gibt; steht Deutsch davor, bleibt die Seite deutsch. Nicht umgeleitet werden: wer schon einmal selbst eine Sprache über die Flagge gewählt hat (auch Deutsch; der Browser merkt sich die Wahl), wer innerhalb der Website zur Startseite zurückgeht, Suchmaschinen sowie alle Unterseiten (ein geteilter Link auf eine deutsche Seite bleibt deutsch). Umgesetzt im Kopf jeder Seite in `js/gemeinsam/thema.js`, bevor etwas gezeichnet wird; der Server bleibt unberührt.

| Seite | Englisch | Italienisch | Französisch und Spanisch |
|---|---|---|---|
| Startseite | `en/index.html` | `it/index.html` | `fr/index.html` · `es/index.html` |
| Augustinerkirche (Geschichte, Herzgruft, Rundgang, Führungen, Gottesdienstzeiten) | `en/pages/augustinerkirche.html` | `it/pages/augustinerkirche.html` | `fr/pages/augustinerkirche.html` · `es/pages/augustinerkirche.html` |
| Kirchenmusik (Hochämter, Chor, Orchester, Orgeln, Patenschaft) | `en/pages/musik.html` | `it/pages/musik.html` | `fr/pages/musik.html` · `es/pages/musik.html` |
| Hl. Augustinus | `en/pages/augustiner.html` | `it/pages/augustiner.html` | `fr/pages/augustiner.html` · `es/pages/augustiner.html` |
| Kontakt | `en/pages/kontakt.html` | `it/pages/kontakt.html` | `fr/pages/kontakt.html` · `es/pages/kontakt.html` |
| Kalender (Monat und Wochenüberblick) | `en/pages/kalender.html` | `it/pages/kalender.html` | `fr/pages/kalender.html` · `es/pages/kalender.html` |
| Hochamt (Detailseite eines Termins, `?id=…`) | `en/pages/hochamt.html` | `it/pages/hochamt.html` | `fr/pages/hochamt.html` · `es/pages/hochamt.html` |
| Rieger-Orgel, Reil-Orgel | `en/pages/orgel-rieger.html`, `en/pages/orgel-reil.html` | `it/pages/orgel-rieger.html`, `it/pages/orgel-reil.html` | `fr/pages/orgel-rieger.html`, `fr/pages/orgel-reil.html` · `es/pages/orgel-rieger.html`, `es/pages/orgel-reil.html` |

- **Texte der Seiten** stehen direkt in diesen Dateien und werden dort geändert. Alles Übrige (Kalender, Neuigkeiten, Pfarrleben, Orden) verlinken sie mit dem Hinweis „in German“ bzw. „in tedesco“ auf die deutschen Seiten.
- **Alte Adressen:** Bis 2026 lagen die Übersetzungen neben den deutschen Seiten (`index.en.html`, `pages/musik.it.html`). Die Server-Vorlagen `tools/server/nginx.conf` und `apache.conf` leiten diese Adressen dauerhaft (301) auf die neuen um (`en/index.html`, `it/pages/musik.html`), damit alte Links, QR-Codes und Suchergebnisse weiter funktionieren. Die Regeln wirken erst, wenn die neue Serverkonfiguration eingespielt ist.
- **Menü und Fußzeile** kommen aus `tools/vorlagen/nav.<sprache>.html` und `footer.<sprache>.html` (en, it, fr, es); danach `python tools/seitenkopf.py` laufen lassen. Neue übersetzte Seiten (gespiegelt in `en/`, `it/`, `fr/`, `es/`, z. B. `en/pages/musik.html`) erkennt das Skript selbst und setzt auch die Flaggen.
- **Startseiten:** `python tools/startseite-sprachen.py` erzeugt den Inhalt von `en/`, `it/`, `fr/`, `es/index.html` aus der deutschen `index.html` (Übersetzungen stehen im Skript), damit alle Sprachen gleich aufgebaut sind. Nach jeder Änderung der deutschen Startseite ausführen.
- **Inhalte aus der Verwaltung** (Gottesdienstzeiten, Heute in der Augustinerkirche, Hochämter, Kontakt, Bilder des Rundgangs) erscheinen automatisch, übersetzt über das Wörterbuch `js/gemeinsam/sprache.js`. Steht ein Text dort nicht (z. B. eine neue Gottesdienst-Bezeichnung), erscheint er deutsch; dann im Wörterbuch in allen Sprachen ergänzen. Titel von Personen (Dechant, KMD …) und Tagesnamen des Kirchenjahres (Adventsonntag, Karwoche …) werden übersetzt; die Namen der Heiligen im Kalender bleiben deutsch. Werktitel, Namen, Hinweise zu einem Hochamt und Neuigkeiten bleiben deutsch. Uhrzeiten stehen auf Englisch im 12-Stunden-Format (11:00 am, 6:30 pm).
- **Deutsche Texte ändern**: Was in der Verwaltung gepflegt wird, ändert sich in allen Sprachen sofort mit. Feste Texte einer Seite (z. B. Geschichte, Orgelbeschreibung) sind getrennte Dateien; eine Änderung an der deutschen Seite muss in allen Sprachfassungen von Hand nachgezogen werden.
- **Kopfzeile**: Ist sie zu schmal für alles, blendet `js/gemeinsam/main.js` zuerst Unterstützen/Kontakt und dann den Knopf Gottesdienste aus; die Sprachwahl bleibt immer sichtbar.
- **Suchmaschinen**: `python tools/seo.py` verknüpft die Sprachfassungen (`hreflang`) und nimmt sie in die Sitemap auf.

## Verwaltung

Inhalte pflegst du am einfachsten in der **Verwaltung** unter **`admin/`** (z. B. `http://localhost:8123/admin/`). Sie ist im Stil der Website gestaltet, nicht in der öffentlichen Navigation verlinkt und nur mit **Benutzername und Passwort** erreichbar.

**Aufbau der Verwaltung** (Seitenleiste links mit allen Bereichen; jede Person sieht nur, was sie bearbeiten darf):
Übersicht · Anleitung · **Aktuelles** (Neuigkeiten, Veranstaltungen, Hochämter, Plakate & QR-Codes) · **Pfarre & Kloster** (Gottesdienstzeiten, Wochenkalender, Runden, Pfarrkanzlei & Kontakt, Mitbrüder & Pfarrgemeinderat, Predigten & Ansprachen, Kirchenrundgang, Texte der Seiten) · **Kirchenmusik** (Leitung, Organisten & Solisten, Repertoire & Komponisten, Paten & Spenden, CDs & Galerie, Texte der Kirchenmusik) · **Pfarre Aspersdorf** (Gottesdienste & Termine, Monatsblatt, Pfarrer & Gremien, Friedhofsgebühren, Texte der Seiten) · **Website** (Fotos, Hinweis & Zitate, Geschichte, Aussehen & Menü, Wörterbuch, Impressum & Datenschutz) · **Verwaltung** (Benutzer & Passwörter, Protokoll & Mitteilungen). Verwandte Seiten sind zu einem Eintrag zusammengefasst (z. B. „Fotos“ = Titelfotos, Fotos der Seiten, Das könnte Sie interessieren); auf diesen Seiten steht unter der Überschrift ein **Untermenü mit Reitern** zum Wechseln. Darf jemand nur eine der Seiten bearbeiten, steht diese mit eigenem Namen in der Leiste und es gibt kein Untermenü. Festgelegt in `NAV` in `js/admin/admin.js`. Oben in der Leiste eine Suche (Strg+K, Enter öffnet den ersten Treffer), unten Mein Profil und darunter zwei Symbol-Knöpfe: Website ansehen (Weltkugel) und Abmelden; die Leiste behält beim Seitenwechsel ihre Stelle. Am Computer lässt sie sich über den runden Knopf an ihrer rechten Kante einklappen (nur Symbole, Namen als Tooltip); der Browser merkt sich das. Auf Handy und Tablet (bis 960 px) klappt sie über „Menü“ von links herein. Der Hinweis zum Projektordner steht als schmale Zeile auf der Seite, solange nicht verbunden ist; verbunden steht es unten in der Leiste.

| Bereich | Was du dort machst |
|---|---|
| **Übersicht** | Begrüßung mit Schnellzugriff (Neue Meldung, Neues Hochamt, Neuer Termin); „Noch offen“ (fehlende Angaben der nächsten sechs Wochen, Jahreswechsel, Runden ohne Termine, Wochenkalender nicht für die nächste Woche eingetragen) darunter **alle Bereiche** als kompakte Liste in den Gruppen der Seitenleiste, eine Zeile je Bereich mit Stand, Hinweis (z. B. „14 ohne Foto“, „Nur bis … eingetragen“, „3 Stellen noch offen“) und Schnellzugriff. Ganz unten „Zuletzt geändert“: nur die eigenen Änderungen, nach Tagen gruppiert (Heute, Gestern …), je Eintrag aufklappbar, was sich genau geändert hat; mit Projektordner oder Server von allen Geräten (aus `admin/protokoll.json`), sonst von diesem Gerät. Die frühere Seite `inhalte.html` leitet hierher weiter |
| **Anleitung** | `admin/anleitung.html`, in der Leiste gleich unter Übersicht, für alle sichtbar: die ganze Verwaltung Schritt für Schritt erklärt (Anmelden, Speichern, Bedienung, „Was gehört wohin?“, jeder Bereich mit Link, Wochenkalender im Detail, häufige Fragen). Bei Änderungen an der Verwaltung hier mitpflegen |
| **Hochämter** | Fotos je Termin (auch 20–30 auf einmal, nacheinander verarbeitet mit Fortschrittsanzeige; je Foto Großfassung und Vorschaubild; mit Beschreibung und Bildnachweis; bis 4 Fotos neben dem Programm, ab 5 als Fotogitter darunter; ein entferntes Foto bzw. ein gelöschtes Hochamt nimmt seine Dateien mit); Termine nach Monaten, Suche, kommende und vergangene; bearbeiten im Fenster mit Vorschlägen aus bisherigen Einträgen (ein neues Hochamt ist vorbelegt: Dirigent KMD Peter Tiefengraber, Chor & Orchester von St. Augustin, Zelebrant Dechant P. Mag. Matthias Schlögl OSA; Chor & Orchester und Zelebrant zum Anklicken, „Anders“ zum selbst Eintragen), kopieren (eine Woche später), löschen; Excel-Tabelle herunterladen oder einlesen; Jahreswechsel per Knopf |
| **Titelfotos** (Einstellungen) | Titelfotos im Vollbild-Start der Hauptseiten, oben das Thema wählen (Startseite, Augustinerkirche, Kirchenmusik, Augustiner, Aspersdorf; Fotos der anderen Themen lassen sich wieder verwenden): Fotos hinzufügen, ersetzen, entfernen, Reihenfolge per Pfeil, Ausschnitt ziehen, Bildnachweis. Bei mehreren Fotos wechseln sie nacheinander (Wechselzeit einstellbar; ein Klick aufs Foto zeigt Pfeile links und rechts zum Blättern und pausiert den Wechsel; bei „reduzierte Bewegung“ im System bleibt das erste Foto stehen) |
| **Neuigkeiten** | Meldungen mit Plakat oder Foto (Ziehen und Ablegen), Vorschau der Karte wie auf der Startseite, Hinweis ob Startseite oder Archiv; dazu eine Bildergalerie (Kategorie „Bericht“ beliebig viele Fotos, sonst bis 5) mit Beschreibung und Bildnachweis je Foto |
| **Termine** | Eigene Termine für den Kalender: Ausflüge, Feste, Vorträge, Wallfahrten und andere; mit Uhrzeit, Ende, mehreren Tagen, Ort, Beschreibung und Link; kopieren für ein neues Datum. Hochämter und Runden-Termine kommen von selbst in den Kalender; derselbe Termin an mehreren Tagen auf einmal (Weitere Tage) |
| **Regelmäßige Termine** | Alles, was jede Woche gleich ist: Messen, Tagzeitenliturgie, Kanzleistunden, die Führung nach dem Hochamt (je Termin Wochentag, Uhrzeit oder „anschließend“, Kategorie im Kalender: Gottesdienst, Veranstaltung oder keine; optional „Gilt von … bis …“ Monat; Gottesdienste auch unter Liturgie-Zeiten); „Ferien & Pausen“ (Zeitraum und die Wochentage, an denen in dieser Zeit nichts stattfindet); „Entfällt“ (fällt an einem Tag etwas aus, bleibt es im Kalender durchgestrichen mit Grund stehen) |
| **Wochenkalender** | Das **Plakat** dazu gibt es unter Aktuelles → Plakate & QR-Codes → Plakat Wochenkalender (`admin/wochenplakat.html`, Woche aus einer Liste wählen): der Wochenkalender als A4-Plakat im Stil des Aushangs (Sonntag bis Sonntag, Wochenende rot), als PDF, Word (editierbare Tabelle, `js/admin/wochenplakat-word.js`) oder PNG herunterladen oder mit einem Klick als „Bild der Woche“ übernehmen; Schrift wird bei vielen Terminen automatisch kleiner (`js/admin/wochenplakat.js`, `css/wochenplakat.css`, `js/admin/admin-wochenplakat.js`). Vorschau des gedruckten Wochenkalenders, Woche für Woche: zeigt alles aus dem Kalender (regelmäßige Termine, Hochämter, Runden, eigene Termine). Dazu trägst du die Einzelheiten der Woche ein: je Tag Tagesbezeichnung und Heilige, je Termin Zelebrant, Musik, Ort und Hinweis, und Termine, die es sonst nicht gibt. Ein Termin, der nicht stattfindet, „entfällt“: er steht nicht im Wochenkalender und ist in der Verwaltung durchgestrichen (kein Löschen und Kopieren). Gespeichert in `data/wochenkalender.json`; ein Eintrag ersetzt den Termin des Kalenders um dieselbe Uhrzeit und behält dessen Link. Dazu je Woche ein **Bild der Woche** (z. B. der gedruckte Wochenkalender als Bild): hochladen, ersetzen, entfernen; es steht im Wochenüberblick rechts neben der Woche (`assets/img/wochenkalender/`) |
| **Texte der Seiten** | Die festen Texte einer Seite, Abschnitt für Abschnitt: Augustinerkirche (Pfarre St. Augustin, Pfarrer, Pfarrkanzlei, Seelsorger, Sakramente mit Einleitung und je Sakrament, Wiedereintritt, Geschichtliches, Führungen; Recht „Texte der Seiten“) und Aspersdorf (Pfarrfriedhof: Verwaltung & Friedhofsordnung; Recht „Aspersdorf: Texte“). Ein Klick öffnet den Abschnitt in einem Editor, der aussieht wie die Website: direkt hineinschreiben, Leiste für fett, kursiv, Link, E-Mail, Telefon, Absatz, Zwischentitel, Liste sowie Doppeln, Verschieben und Entfernen von Listenpunkten, Zeilen, Karten und Fotos (an der Schreibmarke bzw. angeklickt), Rückgängig. Eingefügter Text kommt ohne fremde Formatierung. „Ursprünglicher Text“ stellt den Stand des HTML wieder her. Gespeichert wird nur, was abweicht, in `data/texte.json`; Website und Verwaltung lassen dabei nur die Bausteine der Seiten durch (keine Skripte, Bilder nur aus `assets/`). Im HTML trägt ein änderbarer Abschnitt `data-text="Schlüssel" data-text-titel="Name"`. Die Fassungen in anderen Sprachen ändern sich nicht mit |
| **Aspersdorf: Gottesdienste & Termine** | Regelmäßige Gottesdienste (Wochentag, Uhrzeit, Bezeichnung, Hinweis; darunter „Im Kalender“: jede Woche, 1.–4. oder letzter im Monat, 1. und 3. …, nicht automatisch; „Pause“: Juli und August …) und besondere Termine mit Datum; Art „Entfällt“ streicht einen regelmäßigen Gottesdienst an diesem Tag (mit Uhrzeit genau diesen, sonst den mit derselben Bezeichnung oder alle des Tages). Das **Monatsblatt** hat einen eigenen Menüpunkt (Aspersdorf → Monatsblatt, `admin/aspersdorf-monatsblatt.html`, gleiches Recht wie Gottesdienste & Termine; Blatt nach der Vorlage der Pfarre: A5, `js/admin/aspersdorf-monatsblatt.js`, `css/monatsblatt.css`): Monat wählen, je Woche „Das Ewige Licht … gespendet von“, je Gottesdienst Intention, LK, KH, Ministranten, L1, L2, Ev, fette Zusatzzeile und auf Wunsch eine eigene Angabe rechts (sonst Kirchenjahr bzw. Tagesheiliger an Tagen mit Messe; am 1. Advent das Band „Beginn des Kirchenjahres“); Drucken oder als PDF speichern und unter Monatsblätter hochladen, oder „Word herunterladen“ (A5, mit Tabstopps wie die Vorlage) zum Weiterbearbeiten. Gespeichert in `data/aspersdorf-gottesdienste.json` (`details`, `licht`) |
| **Aspersdorf: Monatsblätter** | Gottesdienste & Termine als PDF; das neueste steht groß mit einem Bild vorne (eigenes Bild je Blatt, sonst das des vorherigen Blatts), die älteren im Archiv nach Jahren. Die Blätter Mai 2021 bis Oktober 2026 sind von aspersdorf.augustiner.at übernommen |
| **Fotos der Seiten** | Alle Fotos auf den Unterseiten (z. B. Gruppenbild der Mitbrüder, Papst Leo XIV., Herzgruft), nach Seiten geordnet. Klick auf ein Foto: neues Bild hochladen, Bildtext und Beschreibung ändern, „Ursprüngliches Foto“ stellt den alten Stand her. Ein Foto mit demselben Schlüssel an mehreren Stellen wird überall getauscht. Neue austauschbare Fotos im HTML bekommen `data-foto="schluessel"` am `<figure>`. Fest mitgelieferte Seitenfotos liegen in `assets/seitenbilder/` (geht mit `paket.py --update` mit, anders als `assets/img/`). Recht: Titelfotos |
| **Heiligenkalender** | Heilige und Gedenktage für jeden Kalendertag, nach Monaten oder mit Suche. Sie stehen automatisch im Kalender, im Wochenkalender und auf der Startseite (unter „Heute in der Augustinerkirche“), außer im Wochenkalender sind für den Tag eigene Heilige eingetragen oder „keine Heiligen anzeigen“ gewählt. An Sonntagen nur Tage mit „auch an Sonntagen“ (Hochfeste, Herrenfeste). Vorgabe in `assets/heiligenkalender.json` (Römischer Generalkalender, Regionalkalender deutsches Sprachgebiet mit Österreich, Feste des Augustinerordens, ergänzt um weitere Tagesheilige des Römischen Martyrologiums nach vaticannews.va/de/tagesheiliger; höchstens 2 je Tag, an erster Stelle die Ordensheiligen aus pages/augustiner.html (Ordenskalender, z. B. Monika am 4. Mai),  an Hochfesten und Herrenfesten nur das Fest; ohne bewegliche Feste), Änderungen in `data/heiligenkalender.json`. Recht: Wochenkalender. Dazu berechnet `js/gemeinsam/kalender-daten.js` die **Tagesbezeichnung aus dem Kirchenjahr** (aus Ostern und dem 1. Adventsonntag: Sonntage im Advent mit Lesejahr, Weihnachts-, Fasten- und Osterzeit, „… Sonntag im Jahreskreis“, Christkönig, Aschermittwoch, Karwoche, Osteroktav, Himmelfahrt, Pfingsten, Dreifaltigkeit, Fronleichnam, Herz Jesu, Heilige Familie, Taufe des Herrn); sie steht, solange im Wochenkalender keine eigene Tagesbezeichnung eingetragen ist, und fällt an Sonntagen weg, an denen ein Hochfest oder Herrenfest den Sonntag im Jahreskreis ersetzt |
| **Pfarrkanzlei & Kontakt** | Öffnungszeiten der Pfarrkanzlei, Telefon, E-Mail und Adresse (Startseite, Impressum) |
| **Menü & Leiste** (Website) | Je Seite mit linker Leiste: welche Bereiche in der Leiste stehen und welche oben im Menü (neue Menüeinträge mit Wahl der Spalte). Ausgeblendete Bereiche bleiben erhalten und über Links erreichbar. Gespeichert wird nur, was vom HTML abweicht, in `data/navigation.json` |
| **Impressum & Datenschutz** (Einstellungen) | Impressum und Datenschutzerklärung Abschnitt für Abschnitt: Überschrift, Text mit Werkzeugleiste (fett, Link, Telefon, Liste, Tabelle, Zwischentitel, „fehlt noch“), Reihenfolge, Vorschau je Abschnitt und der ganzen Seite |
| **Änderungen** (nur Entwickler) | Alle Änderungen von allen Personen als Tabelle: Zeitpunkt, Person, Bereich, was genau (vorher → nachher), Suche und Filter, Export als CSV. Quelle ist `admin/protokoll.json`, das bei jedem Speichern mitgeschrieben wird (mit Projektordner oder auf dem Server) |
| **Runden** | Übersicht der Runden (Reihenfolge, ein- und ausblenden) und je Runde die Seite: Kopf, Texte, Terminreihen mit Datumsauswahl (dazu Name, Uhrzeit und Ort für den Kalender), „Auf einen Blick“, Kontakt, Plakat oder Foto; neue Runden bekommen automatisch eine Seite |
| **Pfarrgemeinderat** | Mitglieder sowie Ersatzmitglieder und weitere Verantwortliche für Pfarre → Pfarrgemeinderat: Name, Funktion, Beruf, Aufgaben, E-Mail, Telefon, Foto (mit Bildnachweis); Reihenfolge per Pfeil |
| **Personen** | Mitbrüder, Leitung der Kirchenmusik, Gastdirigenten und Organisten mit Foto, Aufgabe und Text |
| **Solisten** | Liste für Kirchenmusik → Solisten: Foto (wird quadratisch zugeschnitten, Ausschnitt verschiebbar), Stimmlage, verstorben |
| **Bildnachweise** | Kein eigener Bereich: bei jedem Bild (Personen, Solisten, Runden, Neuigkeiten, CDs, Pfarrgemeinderat) gibt es ein Feld „Bildnachweis“. Auf der Website steht er klein unter dem Bild, bei Titelfotos unten in der Ecke; gespeichert in `data/bildnachweise.json` |
| **Paten** | Paten und Ehrenpaten für Kirchenmusik → Patenschaft: hinzufügen (am Ende oder ganz oben), ändern, verschieben, entfernen; die Paten erscheinen nummeriert in dieser Reihenfolge |
| **Spenden & Möglichkeiten** | Für Kirchenmusik → Patenschaft: PayPal-Link und die Möglichkeiten der Unterstützung mit Bezeichnung, Betrag und Text; eigener Eintrag im Menü, gespeichert wie die Paten in `data/paten.json` |
| **CDs** | Derzeit auf der Website ausgeblendet (Leiste und Menü; der Bereich `musik.html#p-cds` bleibt erhalten). Aufnahmen für Kirchenmusik → CDs: Titel, Gruppe, Werke, Mitwirkende, Leitung, Cover (mit Bildnachweis) und Hörproben als MP3, beides zum Hineinziehen; verschieben, löschen |
| **Repertoire** | Repertoire des Chores nach Komponisten, mit Werken und Hinweisen (z. B. Uraufführungen in der Augustinerkirche) |
| **Zugänge** | Nur für Admins: Zugang anlegen, Rolle, Name oder Passwort ändern, entfernen |
| **Mein Profil** (unten in der Seitenleiste) | Für jede Person: den eigenen Namen ändern (so erscheint man in der Verwaltung und bei den eigenen Änderungen) und das eigene Passwort; der Benutzername zum Anmelden bleibt immer gleich |

**Rollen und Rechte:** *Admin* darf alles und zusätzlich Zugänge verwalten. Eine *Redaktion* pflegt nur, was ihr unter „Zugänge“ erlaubt wird: einzelne Bereiche (Neuigkeiten, Hochämter, Solisten …) und entweder alle Runden oder nur bestimmte. Menü, Übersicht und Seiten zeigen dann nur diese Bereiche; andere Seiten leiten zur Übersicht um. Zugänge aus der Zeit vor den Rechten dürfen weiterhin alles. Es gibt immer mindestens einen Admin; der erste Zugang aus der Ersteinrichtung ist Admin.

**Texte formatieren:** Über jedem mehrzeiligen Textfeld der Verwaltung steht eine Leiste mit **fett**, *kursiv*, unterstrichen, durchgestrichen, größer, kleiner, Link, E-Mail, Telefon und „Formatierung entfernen“ (dazu Strg+B, Strg+I, Strg+U; ein zweiter Klick nimmt das Format wieder weg). Sie schreibt `**fett**`, `*kursiv*`, `__unterstrichen__`, `~~durchgestrichen~~`, `[groß]…[/groß]`, `[klein]…[/klein]`, `[Text](Adresse)`, `[Text](mailto:Adresse)` und `[Text](tel:Nummer)` (E-Mail-Links stehen verschlüsselt im Quelltext wie alle Adressen); Zeilenumbrüche (Enter) erscheinen auf der Website genauso wie im Feld; die Website zeigt das überall formatiert an (Neuigkeiten, Runden, Personen, Pfarrgemeinderat, CDs, Termine, Hochamt-Programm und -Hinweis, Hinweisbanner, Wochenkalender, Impressum und Datenschutz). Ein Zeichen zählt nur ohne Leerzeichen direkt innen (`3 * 4` bleibt Text). E-Mail- und https-Adressen werden automatisch verlinkt.

**Erster Aufruf:** Gibt es noch keinen Zugang, führt die Anmeldeseite durch die Ersteinrichtung: Projektordner verbinden, Namen und Passwort festlegen. Weitere Zugänge legst du danach unter „Zugänge“ an.

**Speichern:** In Chrome oder Edge am Computer einmal den **Projektordner verbinden**; die Verbindung gilt für alle Bereiche, nach einem Neustart des Browsers genügt ein Klick auf „Erlauben“. Dann landet jede Änderung sofort in der richtigen Datei, Bilder im richtigen Ordner. In anderen Browsern erscheint unten eine Leiste mit den geänderten Dateien zum Herunterladen und dem Ordner, in den sie gehören. Zum Veröffentlichen die Änderungen hochladen (commit und push). **Schutz vor Überschreiben:** Wurde eine Datei seit dem Laden woanders geändert (Excel, ein anderer Tab, ein Git-Update), speichert die Verwaltung nicht darüber, sondern bittet, die Seite neu zu laden. Ließ sich eine Datei beim Laden nicht lesen oder ist sie kaputt, wird sie nicht überschrieben. Ist eine Datei noch in Excel geöffnet, nennt die Meldung die Datei. **Liegt die Verwaltung auf einem Webserver, der Änderungen annimmt (Server-Modus, siehe „Auf einen Webserver stellen“), gibt es keinen Projektordner:** oben steht „Mit dem Server verbunden“, und jede Änderung wird direkt dort gespeichert.

**Sicherheit:** Die Zugänge stehen in `admin/zugaenge.json`, Passwörter nur als Prüfsumme (PBKDF2-SHA256 mit Salz, 600 000 Runden), nie im Klartext. Ein Passwort braucht mindestens 12 Zeichen und darf den Benutzernamen nicht enthalten; der Vorschlag („Sicheres Passwort vorschlagen“) ist länger und erfüllt das immer. Nach fünf falschen Versuchen gibt es eine Wartezeit, eine Sitzung endet nach vier Stunden ohne Aktivität. Die Verwaltung lässt sich nicht in einem fremden Rahmen (iframe) öffnen. Excel-Dateien aus der Verwaltung sind gegen „CSV-Injection“ geschützt: Texte, die mit `=`, `+`, `-` oder `@` beginnen, bekommen ein Leerzeichen davor und werden so nie als Formel ausgeführt. Weil die Website statisch ist, prüft der Browser das Passwort, nicht ein Server: Die Anmeldung hält Unbefugte von der Verwaltung fern, ist aber kein Ersatz für einen Server-Schutz. Ändern lässt sich die öffentliche Website ohnehin nur über den Projektordner oder, im Server-Modus, über den Webserver (dort schützt die Anmeldung am Server, siehe unten). Das gilt auch für die Rollen: Sie steuern, was die Verwaltung anzeigt, ersetzen aber keine Rechte am Server. Wer zusätzlich absichern möchte, schützt den Ordner `admin/` am Webserver mit einem Passwort (z. B. `.htaccess` bei Apache) oder lädt ihn gar nicht erst hoch: Liegt `admin/zugaenge.json` öffentlich im Netz, kann jeder die Prüfsummen herunterladen und offline Passwörter durchprobieren (bei langen Passwörtern aussichtslos, bei kurzen nicht).

**Empfohlene Server-Einstellungen** (bei einer statischen Seite nur dort möglich, nicht im HTML): die Antwortköpfe `Content-Security-Policy: frame-ancestors 'none'` (verhindert das Einbetten der Seiten in fremde Rahmen), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` und `Strict-Transport-Security` (nur über https). Die übrige Richtlinie steht schon in jeder Seite.

**E-Mail-Adressen und Spam:** Auf den Seiten steht keine Adresse im Klartext im Quelltext (rückwärts in `data-mail`, als Text `name(at)domain(dot)at`); erst im Browser wird daraus eine normale, anklickbare Adresse. Auch in den Datendateien unter `data/`, die öffentlich auf dem Server liegen, stehen Adressen nur verschlüsselt als `[[mail:ta.renitsugua|ofni]]`. Die Verwaltung verschlüsselt beim Speichern und zeigt sie beim Bearbeiten ganz normal an; wer eine Datei direkt in Excel bearbeitet, kann Adressen auch normal eintragen (sie werden beim nächsten Speichern in der Verwaltung verschlüsselt).

**Inhalte aus Datendateien:** Gottesdienste, Runden, Personen, Kontakt, Repertoire, Paten, CDs, Pfarrgemeinderat und die Texte der Seiten stehen in `data/*.json` und werden von `js/gemeinsam/inhalte.js` auf die Seiten gezeichnet. Der Inhalt im HTML bleibt als Rückfall stehen, falls eine Datei einmal nicht geladen werden kann; maßgeblich sind die Datendateien.

## Hochämter pflegen

Alle Termine stehen in **[`data/hochaemter.csv`](data/hochaemter.csv)** — einer Tabelle, die sich direkt in Excel öffnen und bearbeiten lässt. Eine Zeile ist ein Termin, die Website liest die Datei live.

| Spalte | Inhalt | Beispiel |
|---|---|---|
| Datum | TT.MM.JJJJ | `20.09.2026` |
| Uhrzeit | HH:MM | `11:00` |
| Anlass | Art des Termins | `Hochamt`, `Christmette`, `Adventlichter` |
| Werk | Komponist: Werk | `W. A. Mozart: Piccolominimesse` |
| Ort | Standard: Augustinerkirche | |
| Zelebrant, Dirigent, Chor, Orchester | Freitext | |
| Solisten, Organist, Weitere Musik | mehrere Einträge mit <code>&#124;</code> trennen | `Anna Muster (Sopran) \| Max Muster (Tenor)` |
| Hinweis | Freitext | |

**Was daraus entsteht**

- **Startseite:** die nächsten drei Termine, mit Pfeil zur Hochamt-Seite.
- **Kirchenmusik → Hochämter:** kommende Termine nach Monaten. Jeder Termin führt zur Detailseite; leere Spalten werden dort ausgeblendet.
- **Archiv:** vergangene Termine erscheinen automatisch unter „Vergangene Hochämter“.

**Archiv nach Jahren:** Die Termine von 2015 bis 2025 (übernommen von hochamt.augustiner.at, inklusive Zelebrant, Besetzung und Programm) liegen je Jahr in einer eigenen Datei: `data/archiv/hochaemter-JJJJ.csv`, mit gleichen Spalten wie `data/hochaemter.csv`. Ein Jahr wird auf der Seite „Vergangene Hochämter“ erst geladen, wenn man es anklickt, das hält die Startseite schnell. Die Liste der Archivjahre steht in `data/archiv/jahre.json` (je Jahr `{"jahr": 2025, "anzahl": 86}`, die Anzahl erscheint hochgestellt am Jahres-Reiter). Zum Jahreswechsel: In der Verwaltung unter „Hochämter“ erscheint ab Jänner ein Hinweis, ein Klick auf „Ins Archiv verschieben“ erledigt alles. Von Hand: die Zeilen des Vorjahres aus `hochaemter.csv` in eine neue Datei `data/archiv/hochaemter-JJJJ.csv` verschieben und das Jahr samt Anzahl in `jahre.json` eintragen (neuestes zuerst).

**In Excel speichern:** *Speichern unter → CSV UTF-8 (durch Trennzeichen getrennt)* und `data/hochaemter.csv` ersetzen.

Am bequemsten bearbeitest du die Liste in der [Verwaltung](#verwaltung) unter „Hochämter“.

## Neuigkeiten und Plakate pflegen

Alle Meldungen stehen in **[`data/news.csv`](data/news.csv)** — ebenfalls eine Excel-Tabelle. Eine Zeile ist eine Meldung:

| Spalte | Inhalt |
|---|---|
| Datum | Veröffentlichungsdatum, TT.MM.JJJJ (bestimmt die Reihenfolge) |
| Bis | Letzter Tag als aktive Meldung, TT.MM.JJJJ; danach rückt sie auf der Startseite nach unten bzw. ins Archiv. Leer = zwei Wochen ab dem Datum der Meldung (die Verwaltung trägt das beim Speichern ein) |
| Kategorie | z. B. Kirchenmusik, Konzert, Pfarrleben, Hochamt |
| Titel, Kurztext | erscheinen auf der Karte |
| Infos | Angaben im Fenster als `Bezeichnung: Wert`, mehrere mit <code>&#124;</code> trennen (z. B. `Zeit: 19:30 Uhr`) |
| Details | Absätze im Fenster, mehrere mit <code>&#124;</code> trennen |
| Plakat | ein Bild pro Meldung: erscheint als Vorschau auf der Karte (oberer Ausschnitt) und groß im Fenster |
| Vorschaubild | nur nötig, wenn es kein Plakat gibt (z. B. ein Foto); ohne beides erscheint das goldene Logo |
| Link, Linktext | optionale Schaltfläche im Fenster. In der Verwaltung wählt man das Ziel aus Listen (Hochamt oder Konzert, Runde, Seite der Website, andere Website) statt eine Adresse einzutippen; liegt am Enddatum ein Termin, wird er zum Verknüpfen vorgeschlagen. Ist eine Meldung mit einem Hochamt verknüpft (`pages/hochamt.html?id=…`), erscheint ihr Plakat auch auf der Seite dieses Termins. Die Verknüpfung lässt sich in der Meldung oder im Fenster des Termins wieder aufheben; wird ein Termin verschoben, zieht die Meldung mit |
| Weiterer Link, Weiterer Linktext | optionale zweite Schaltfläche, z. B. „Karten beim Musikverein“ zum Kartenverkauf; ist die Meldung mit einem Termin verknüpft, steht sie auch unter dem Plakat auf dessen Seite |
| Bildausschnitt | optional, z. B. `50% 20%`: welcher Teil des Bildes auf der Karte zu sehen ist; wird in der Verwaltung durch Ziehen des Bildes in der Vorschau gesetzt |

**Am einfachsten in der [Verwaltung](#verwaltung) unter „Neuigkeiten“:** Formular für Titel, Kurztext, Infos, Beschreibung, Link und Bild mit Vorschau der Karte, dazu eine Liste aller Meldungen zum Bearbeiten und Löschen. Mit verbundenem Projektordner werden `news.csv` und das Bild (automatisch im richtigen Jahresordner, in voller Größe) direkt gespeichert, sonst gibt es Downloads mit Angabe, wohin die Dateien gehören.

- **Startseite:** zeigt immer **4 Meldungen** (am Laptop nebeneinander, auf kleineren Bildschirmen 2 × 2, am Handy untereinander): zuerst die neuesten, deren Enddatum („Bis“) noch nicht vorbei ist; gibt es weniger als 4 davon, wird unten mit den neuesten abgelaufenen aufgefüllt (in der Verwaltung als „Startseite · abgelaufen“ markiert). Darunter führt „Alle Meldungen“ ins Archiv. Ein Klick öffnet ein Fenster mit Plakat, Infos und Details. Das Datum einer Meldung steht nirgends auf der Website (weder Startseite noch Archiv noch Fenster); gespeichert bleibt es für die Reihenfolge und das Jahr im Archiv.
- **Archiv** (`pages/archiv.html`): ältere und abgelaufene Meldungen wandern **automatisch** dorthin und sind **nach Jahren** geordnet.
- Jede Meldung hat einen eigenen Link, z. B. `index.html?news=…`, der das Fenster direkt öffnet.
- **Bericht mit Fotos (wie auf Facebook):** Kategorie „Bericht“ wählen und **beliebig viele Fotos** hineinziehen (andere Meldungen bis zu 5). Im Fenster stehen sie als Galerie unter dem Text (bis zu 5 Kacheln, auf der letzten „+N“); ein Klick öffnet sie groß zum Durchblättern (Pfeile, Pfeiltasten, Wischen, unten eine Leiste mit allen Fotos zum Antippen) mit Beschreibung und Bildnachweis. Ohne Plakat ist das Fenster schmal und einspaltig wie ein Facebook-Beitrag, ohne eigenes Bild zeigt die Karte das erste Foto und „12 Fotos“. Die Fotos liegen in einem **eigenen Ordner je Meldung**: `assets/img/news/JAHR/<Kennung>/foto-1.webp` (dazu das Vorschaubild `foto-1-v.webp`), auch ein neues Plakat kommt dorthin; die Liste steht in `data/neuigkeiten/<Kennung>.json`, die Übersicht für Karten und Archiv in `data/neuigkeiten/index.json`. Beim Bildnachweis eines Fotos übernimmt ein Knopf ihn für alle Fotos. **Löschen heißt löschen:** ein entferntes Foto, Video oder Bild verschwindet beim Speichern samt Vorschau, Nachweis und leerem Ordner; wird die Meldung gelöscht, geht alles mit (außer einer Datei, die noch anderswo verwendet wird, z. B. das Plakat einer kopierten Meldung). In der Verwaltung zeigt der Knopf **„Vorschau“** das Fenster der Meldung so, wie es auf der Website erscheint, mit dem Stand des Formulars (auch ungespeichert).
- **Neues Plakat:** Bild als WebP in den **Jahresordner** legen, passend zum Datum der Meldung: Plakate von 2026 nach `assets/img/news/2026/`, Plakate von 2027 nach `assets/img/news/2027/` usw. Dann eine Zeile in `news.csv` ergänzen und dort den Pfad eintragen, z. B. `assets/img/news/2026/bibelpur-2026-27.webp`. Ein Bild reicht, die Vorschau wird automatisch zugeschnitten.

## Cookies und Besucherstatistik

Die Seiten setzen von sich aus **keine Cookies**. Für eine Besucherstatistik ist **Google Analytics 4** vorbereitet, aber ausgeschaltet, solange in [`js/gemeinsam/statistik.js`](js/gemeinsam/statistik.js) keine Mess-ID steht.

**Einschalten:** In Google Analytics (analytics.google.com) eine Property für die Website anlegen, unter *Verwaltung → Datenstreams* die Mess-ID (`G-…`) kopieren und in `js/gemeinsam/statistik.js` bei `const GA_ID = '';` zwischen die Anführungszeichen schreiben. Danach erscheint auf allen öffentlichen Seiten der Cookie-Hinweis. Die alte Universal-Analytics-Kennung (`UA-…`) funktioniert seit Juli 2024 nicht mehr.

**So arbeitet es:**

- Beim ersten Besuch fragt ein Hinweis am unteren Rand. „Ablehnen“ und „Zustimmen“ sind gleichwertig; die Website funktioniert in beiden Fällen gleich.
- **Vor der Zustimmung** gibt es weder Cookies noch eine Verbindung zu Google. Erst nach „Zustimmen“ lädt `statistik.js` das Skript von Google.
- Die Auswahl steht im Browser (`localStorage`, Eintrag `aug-cookies`) und gilt ein Jahr. „Cookie-Einstellungen“ in der Fußzeile und auf der Datenschutzseite öffnet den Hinweis erneut; „Ablehnen“ löscht die Analytics-Cookies wieder.
- Es wird nur Statistik gemessen: Werbefunktionen und Google Signals sind aus, IP-Adressen speichert Google Analytics 4 nicht, der Cookie hält sechs Monate (`COOKIE_TAGE`).
- **Nie gemessen** wird auf `localhost` (der Hinweis erscheint dort trotzdem, zum Ansehen) und in einem Browser, in dem gerade jemand in der Verwaltung angemeldet ist. Die Verwaltung selbst lädt `statistik.js` nie.

**Einstellungen in Google Analytics, damit die Datenschutzerklärung stimmt:** Datenaufbewahrung auf *2 Monate* (Verwaltung → Property → Datenerhebung und -änderung → Datenaufbewahrung), *Google Signals* aus, unter *Datenfreigabe-Einstellungen* alles ausschalten, die *Datenverarbeitungsbedingungen* akzeptieren. Danach den gelb markierten Hinweis am Ende des Abschnitts „Besucherstatistik“ löschen (Verwaltung → Einstellungen → Impressum & Datenschutz).

**Sicherheit:** Die Content-Security-Policy der öffentlichen Seiten erlaubt dafür genau `www.googletagmanager.com/gtag/` (das Skript; der Container-Lader `gtm.js`, über den sich fremder Code einschleusen ließe, bleibt gesperrt) sowie `google-analytics.com` und `analytics.google.com` (Messdaten); die Verwaltung bleibt bei `'self'`. Ein Skript von Google läuft mit allen Rechten der Seite. Deshalb gilt: den Ordner `admin/` nicht auf denselben öffentlichen Server legen wie die Website (oder dort mit einem Passwort schützen), solange Google Analytics eingeschaltet ist. Wer gar keine Einwilligung einholen möchte, nimmt eine Statistik ohne Cookies (z. B. Matomo oder Plausible); dann entfallen Hinweis und Google-Freigabe in der Richtlinie.

## Lokal ansehen

Damit der Hochamt-Kalender seine Tabelle laden kann, braucht die Seite einen lokalen Webserver (Browser blockieren `fetch()` bei direkt geöffneten Dateien):

```bash
python -m http.server 8123
```

Danach im Browser `http://localhost:8123` öffnen.

## Auf einen Webserver stellen (Homelab, nginx, Apache)

Die Website ist rein statisch: Es gibt nichts zu bauen oder zu installieren, der Webserver liefert die Dateien einfach aus. Damit nur das auf den Server kommt, was Besucher brauchen (**ohne** Verwaltung, Entwicklungsdateien und Sperrdateien von Excel), baut `tools/paket.py` ein Paket in den Ordner `dist/` (steht in `.gitignore`):

```bash
python tools/paket.py                         # Test-Paket fürs Homelab   -> dist/homelab-test/ + dist/augustinerkirche-homelab-test.tar.gz
python tools/paket.py --verwaltung            # dasselbe, mit der Verwaltung: sie speichert dann direkt auf dem Server (Server-Modus)
python tools/paket.py --live                  # Paket für den echten Betrieb -> dist/live/ + dist/augustinerkirche-live.tar.gz
python tools/paket.py --ohne-cookie-vorschau  # Test-Paket, aber ohne erzwungenen Cookie-Hinweis
python tools/paket.py --verwaltung --update   # nur Programmcode, zum Aktualisieren: Inhalte auf dem Server bleiben unberührt
```

Nur Python 3, sonst wird nichts gebraucht. Das Paket enthält `site/` (die Website), `server/nginx.conf` und `server/apache.conf` (Konfiguration) sowie eine `ANLEITUNG.md` mit den Befehlen für einen Debian- oder Ubuntu-Container (Proxmox-LXC): hochladen, entpacken, nach `/var/www/augustinerkirche` kopieren, Konfiguration aktivieren, prüfen. Die Vorlagen dafür liegen in `tools/server/`.

- **Test-Paket und Live-Paket** unterscheiden sich nur in drei Punkten: Das Test-Paket sperrt Suchmaschinen aus (`robots.txt`, Kopf `X-Robots-Tag`) und zeigt immer den Cookie-Hinweis (Test-Mess-ID in der **Kopie** von `js/gemeinsam/statistik.js`, die Seite gilt als „lokal“, es wird nie etwas an Google gesendet). Das Live-Paket enthält die Dateien genau wie im Projekt.
- **Beim Bauen geprüft:** Jede Datei, auf die eine Seite, ein Stil, ein Skript, das Manifest oder eine Tabelle (Bilder in `news.csv` usw.) verweist, muss im Paket liegen, **auch in der Groß- und Kleinschreibung**. Windows ist dabei nachsichtig, Linux nicht; ein falsch geschriebener Dateiname würde sonst erst auf dem Server auffallen. Gibt es Probleme, listet das Skript sie auf und endet mit Fehler.
- **Konfiguration:** Sie setzt die Antwortköpfe, die sich nur am Server einstellen lassen (`Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), komprimiert Text, lässt Seiten, Skripte, Stile und Daten bei jedem Aufruf per ETag prüfen (Änderungen sind sofort sichtbar) und Bilder einen Tag im Browser, und liefert versteckte Dateien und Sicherungskopien nie aus. `Strict-Transport-Security` steht auskommentiert darin und gehört erst mit https dazu. Die nginx-Konfiguration wurde mit einem echten nginx geprüft (`nginx -t`, Köpfe, Dateitypen, gzip, Sperren), die Apache-Konfiguration nur gelesen: dort vor dem ersten Einsatz `apache2ctl configtest` ausführen.
- **Die Verwaltung** ist im normalen Paket nicht enthalten: Sie schreibt sonst in den Projektordner auf dem PC, nicht auf den Server. Mit `--verwaltung` kommt sie als **Server-Modus** mit (siehe unten).

### Verwaltung auf dem Server (Server-Modus)

Mit `python tools/paket.py --verwaltung` speichert die Verwaltung **direkt auf dem Webserver**, ohne Projektordner auf dem PC und ohne Hochladen: Jede Änderung ist sofort auf der Website zu sehen, oben in der Verwaltung steht „Mit dem Server verbunden“.

- **So geht es:** Die Verwaltung erkennt den Server am Antwortkopf `X-Aug-Schreiben: ja` (eine `HEAD`-Anfrage an die eigene Seite). Dann liest sie Dateien per `GET`, schreibt per `PUT` und löscht Fotos per `DELETE`. Dafür gibt es in `js/admin/admin.js` ein Objekt (`ServerDir`) mit denselben Methoden wie ein Ordner der File System Access API; der Rest der Verwaltung merkt nichts davon. Schutz vor Überschreiben, WebP-Umrechnung der Fotos und alle Prüfungen bleiben wie im Ordner-Modus. Ohne den Kopf (z. B. lokal mit `python -m http.server`) gilt weiter der Projektordner.
- **Den Schutz übernimmt der Webserver**, nicht die Verwaltung: Sie läuft auf einem **eigenen Port** (8443, https; für den Browser also eine andere Herkunft als die öffentliche Seite) und nur nach einer **Anmeldung am Server** (Basic Auth). Schreiben erlaubt der Server nur für `data/*.csv`/`*.json`, `assets/…` (Bilder, MP3, PDF), `admin/zugaenge.json`, `admin/mitteilungen.json` und `admin/protokoll.json`; auf PUT und DELETE für `js/`, `css/` und die Seiten antwortet er mit 405 oder 404. Die öffentliche Seite (Port 80) kann nichts schreiben und liefert `admin/` nicht aus. Die **Rollen und Rechte je Person** gelten weiter nur in der Oberfläche: Wer die Anmeldung am Server kennt, kann dort in `data/` und `assets/` schreiben.
- **https ist Pflicht** für die Verwaltung: Die Anmeldung rechnet PBKDF2 im Browser, und der gibt das nur über https oder `localhost` frei. Zum Testen genügt ein selbstsigniertes Zertifikat (die Anleitung im Paket zeigt den Befehl), besser ist ein Reverse-Proxy mit gültigem Zertifikat.
- **Die Inhalte liegen dann auf dem Server.** Beim Aktualisieren des Programmcodes werden sie nicht überschrieben (`rsync` mit Ausnahmen, in der `ANLEITUNG.md` des Pakets). Wer die Website zusätzlich in Git pflegt, holt vorher die Inhalte per `scp` in den Projektordner. Die Sicherung der Inhalte ist jetzt Sache des Servers (z. B. Proxmox-Sicherung des Containers).
- **Geprüft** mit einem echten nginx (Podman): Ersteinrichtung, Anmeldung, Speichern, Foto-Upload, Schutz vor Überschreiben, gesperrte Pfade und Dateitypen, Größenbegrenzung, Anmeldung am Server. Die Apache-Fassung (`apache-verwaltung.conf`, WebDAV) ist vorbereitet, aber noch nicht mit einem echten Apache geprüft.

## Aufbau

```
index.html                    Startseite
404.html                      Seite „nicht gefunden“ (der Webserver zeigt sie für jede unbekannte Adresse; Pfade ab /)
offline.html                  Ersatzseite ohne Netz (zeigt sw.js für noch nie besuchte Seiten)
sw.js                         Service Worker: Offline-Fassung zuletzt besuchter Seiten, Daten und Bilder
pages/
  pfarre.html                 Pfarre, Pfarrer, Pfarrkanzlei, Pfarrgemeinderat, Seelsorger
  kalender.html               Kalender: alle Termine von St. Augustin, als Monat oder Wochenüberblick (#woche)
  gottesdienste.html          Liturgiezeiten, Runden
  sakramente.html             leitet zu gottesdienste.html#p-sakramente weiter
  musik.html                  Kirchenmusik: Hochämter, Ensembles, Orgeln
  hochamt.html                Detailseite eines Hochamts
  chronik.html                Geschichte der Kirche, Herzgruft, Führungen, Rundgang
  augustiner.html             Hl. Augustinus, Regel, Orden, Ordensheilige, Vikariat, Augustiner in Wien, Links
  aspersdorf.html             Pfarre Aspersdorf
  archiv.html                 Archiv der Neuigkeiten, nach Jahren
  impressum.html              Impressum
  datenschutz.html            Datenschutzerklärung
  hochaemter-verwaltung.html  Weiterleitung zur neuen Verwaltung
  news-verwaltung.html        Weiterleitung zur neuen Verwaltung
  runden/                     Detailseiten je Pfarrgruppe; runde.html?id=… für neu angelegte Runden
en/ it/ fr/ es/            Übersetzte Seiten, gespiegelt: en/index.html, en/pages/musik.html … (Menü und Fußzeile aus tools/vorlagen/nav.<sprache>.html)
tools/
  paket.py                    Baut das Paket für nginx/Apache (siehe „Auf einen Webserver stellen“)
  daten-teilen.py             Einmalig: Fotos/Videos der Neuigkeiten, Predigten und Bildnachweise in die geteilte Ablage
                              übernehmen (data/neuigkeiten/, data/predigten/, Nachweis beim Foto bzw. Spalte in news.csv)
  hochamt-fotos-teilen.py     Einmalig: alte data/hochamt-fotos.json in die geteilte Ablage data/hochamt-fotos/ übernehmen,
                              fehlende Vorschaubilder erzeugen; --reste zeigt (--reste --loeschen entfernt) nicht mehr
                              verwendete Bilddateien in assets/img/hochaemter/
  server/                     Vorlagen: nginx.conf, apache.conf, ANLEITUNG.md
admin/                        Verwaltung (nur mit Anmeldung)
  index.html                  Anmeldung und Ersteinrichtung
  uebersicht.html             Übersicht
  hochaemter.html             Hochämter pflegen
  neuigkeiten.html            Neuigkeiten und Plakate pflegen
  termine.html                Eigene Termine für den Kalender pflegen
  wochenkalender.html         Wochenkalender (gedruckter Wochenplan) pflegen, Bild der Woche
  texte.html                  Texte der Seiten (?bereich=kirche oder aspersdorf)
  aspersdorf-gottesdienste.html  Aspersdorf: regelmäßige Gottesdienste
  aspersdorf-termine.html        Aspersdorf: Termine (dieselbe Verwaltung wie die Veranstaltungen der Augustinerkirche, data/aspersdorf-termine.json)
  paten.html                  Paten der Kirchenmusik pflegen
  spenden.html                Spenden & Möglichkeiten (PayPal-Link, Beträge) pflegen
  cds.html                    CDs mit Cover und Hörproben pflegen
  galerie.html                Galerie der Kirchenmusik (Fotos, Videos, Aufnahmen) pflegen
  navigation.html             Menü & Leiste: Bereiche in Leiste und Menü oben
  pgr.html                    Pfarrgemeinderat pflegen
  solisten.html               Solisten pflegen
  gottesdienste.html          Wochenplan, Ferien und Pausen, Ausfälle pflegen
  kontakt.html                Pfarrkanzlei und Kontakt pflegen
  runden.html                 Runden pflegen
  rundgang.html               Kirchenrundgang pflegen
  startseite.html             Titelfotos der Startseite pflegen
  design.html                 Farben der Titelzeile und Logo je Hauptseite
  sprueche.html               Sprüche (Zitate unten auf den Seiten, wechseln nacheinander)
  geschichte.html             Geschichte (Zeittafel der Augustinerkirche, Übersetzungen im Wörterbuch)
  hinweise.html               Hinweisbanner oben auf der Website (mit Start- und Enddatum)
  rechtliches.html            Impressum und Datenschutz pflegen
  mitteilungen.html           Mitteilungen an alle in der Verwaltung (nur Entwickler)
  aenderungen.html            Alle Änderungen als Tabelle (nur Entwickler)
  personen.html               Mitbrüder, Leitung, Gastdirigenten, Organisten pflegen
  repertoire.html             Repertoire des Chores pflegen
  zugaenge.html               Zugänge und Rollen verwalten (nur Admin; Rollen: Redaktion, Admin, Entwickler)
  zugaenge.json               Zugänge (Passwörter nur als Prüfsumme)
  mitteilungen.json           Mitteilungen an alle in der Verwaltung
  protokoll.json              Änderungsprotokoll (entsteht beim Speichern; nicht in Git, nicht im Paket)
css/
  style.css                   Zentrales Stylesheet
  admin.css                   Zusätze für die Verwaltung
js/
  gemeinsam/                  Auf allen Seiten: Navigation, Thema, Sprache, Statistik, Suche, Datenhilfen
    main.js                     Navigation, Tabs, Hash-Routing, Einblend-Effekte
    thema.js                    Farbe der Titelzeile und Logo je Thema (im <head>, aus data/themen.json; <html data-thema="…">)
    sprache.js                  Wörterbuch Deutsch → Englisch, Italienisch, Französisch, Spanisch (nur auf übersetzten Seiten)
    suche.js                    Suche in der Kopfzeile
    statistik.js                Cookie-Hinweis und Google Analytics (nur mit Zustimmung; ohne Mess-ID aus)
    lightbox.js                 Plakate vergrößern (Hintergrund unscharf)
    hochaemter-data.js          Gemeinsames Modul: CSV-Tabelle, HTML-Escaping, sichere Links
    kalender-daten.js           Termine für Kalender und Wochenüberblick: Hochämter, Wochenplan (mit Ferien und Ausfällen), Runden, eigene Termine
    inhalte.js                  Zeichnet Gottesdienste, Runden, Personen, Kontakt, Repertoire, Impressum und Datenschutz aus data/
  seiten/                     Skripte einzelner Seiten
    hochaemter.js               Kalender und Archiv auf der Musik-Seite
    hochaemter-start.js         Nächste Hochämter auf der Startseite
    hochamt-detail.js           Detailseite eines Hochamts
    kalender.js                 Kalender: Monatsblatt und Termine des Monats
    woche.js                    Wochenüberblick im Kalender: Woche wählen, alle Tage mit ihren Terminen
    news.js                     Neuigkeiten: 3 Karten, Fenster mit Plakat, Jahresarchiv
    solisten.js                 Solistenliste
    start-v2.js                 Startseite: Heute in der Augustinerkirche, Hochämter, Bewegung beim Scrollen
    hoerproben.js               Hörproben im CD-Katalog (immer nur eine Probe gleichzeitig)
    instagram.js                Instagram-Bereich mit Fallback (derzeit nicht auf der Startseite eingebunden)
  admin/                      Verwaltung
    admin.js                    Verwaltung: Anmeldung, Kopfleiste, Projektordner, Speichern, Fenster
    admin-anmeldung.js          Anmeldung und Ersteinrichtung
    admin-uebersicht.js         Übersicht
    admin-hochaemter.js         Hochämter pflegen, Jahreswechsel
    admin-neuigkeiten.js        Neuigkeiten pflegen
    admin-termine.js            Termine für den Kalender pflegen
    admin-paten.js              Paten der Kirchenmusik pflegen
    admin-spenden.js            Spenden & Möglichkeiten pflegen
    admin-cds.js                CDs pflegen
    admin-galerie.js            Galerie der Kirchenmusik pflegen
    admin-navigation.js         Menü & Leiste pflegen
    admin-pgr.js                Pfarrgemeinderat pflegen
    admin-solisten.js           Solisten pflegen
    admin-gottesdienste.js      Wochenplan, Ferien und Pausen, Ausfälle
    admin-kontakt.js            Pfarrkanzlei und Kontakt
    admin-runden.js             Runden pflegen
    admin-rundgang.js           Kirchenrundgang pflegen
    admin-startseite.js         Titelfotos der Startseite pflegen
    admin-design.js             Farben & Logo je Hauptseite
    admin-sprueche.js           Sprüche pflegen
    admin-geschichte.js         Zeittafel der Geschichte pflegen
    admin-rechtliches.js        Impressum und Datenschutz pflegen
    admin-aenderungen.js        Alle Änderungen als Tabelle (Entwickler)
    admin-personen.js           Personen pflegen
    admin-repertoire.js         Repertoire pflegen
    admin-zugaenge.js           Zugänge und Rollen verwalten
data/
  hochaemter.csv              Hochamt-Termine ab dem laufenden Jahr inkl. Mitwirkende
  archiv/                     Hochamt-Archiv 2015–2025: hochaemter-JJJJ.csv je Jahr, jahre.json
  news.csv                    Neuigkeiten und Plakate (Spalte Seiten: wo sie unter Aktuelles stehen, leer = überall)
  termine.json                Eigene Termine für den Kalender (Ausflüge, Feste, Vorträge …)
  paten.json                  Paten und Ehrenpaten der Kirchenmusik
  cds.json                    CDs von St. Augustin mit Hörproben
  galerie.json                Galerie der Kirchenmusik (entsteht beim ersten Speichern)
  navigation.json             Bereiche in Leiste und Menü oben, nur Abweichungen vom HTML (entsteht beim ersten Speichern)
  pgr.json                    Pfarrgemeinderat
  bildnachweise.json          Bildnachweis je Bild, erscheint unter dem Bild
  solisten.json               Solistinnen und Solisten mit Stimmlage
  gottesdienste.json          Regelmäßige Termine der Woche, Ferien, Ausfälle
  wochenkalender.json         Wochenkalender Tag für Tag (Heilige, Zelebrant, Musik, Ort), dazu "wochen": Bild je Woche
  texte.json                  Texte der Seiten ([data-text]); nur geänderte Abschnitte (entsteht beim ersten Speichern)
  aspersdorf-gottesdienste.json  Aspersdorf: regelmäßige Gottesdienste und besondere Termine (entsteht beim ersten Speichern)
  runden.json                 Runden: Übersicht und Inhalt der Seiten
  rundgang.json               Bilder des Kirchenrundgangs (Chronik → Rundgang)
  startseite.json             Titelfotos der Startseite (Diashow, Wechselzeit)
  sprueche.json               Sprüche für die Zitat-Bänder (Text, Quelle, Wechselzeit)
  geschichte.json             Zeittafel der Augustinerkirche (Jahr, Text; in allen Sprachen über das Wörterbuch)
  themen.json                 Farbe der Titelzeile, Schrift und Logo je Hauptseite (Startseite, Augustinerkirche, Kirchenmusik, Augustiner, Aspersdorf)
  entdecken.json              „Das könnte Sie interessieren …“ auf der Startseite (Website → Das könnte Sie interessieren): Karten mit Titel, Ziel, Bild und Links darunter, Reihenfolge, Einleitungssatz; fehlt die Datei, gilt index.html
  fotos.json                  ausgetauschte Fotos der Seiten (Website → Fotos der Seiten): je <figure data-foto="…"> Bild, Bildtext, Beschreibung; Uploads in assets/img/seiten/; fehlt die Datei, gelten die Fotos aus dem HTML
  heiligenkalender.json       Heilige des Tages je Kalendertag (Pfarre & Kloster → Heiligenkalender); fehlt die Datei, gilt assets/heiligenkalender.json
  farben.json                 Farben der Website (Website → Aussehen & Menü → Farben), nur Abweichungen vom Standard in css/style.css; fehlt die Datei, gilt der Standard
  komponisten.json            Komponisten mit Lebensdaten und anderen Schreibweisen; daraus ergänzt die Verwaltung bei den Hochämtern die Lebensdaten
  startseite-augustinerkirche.json, startseite-kirchenmusik.json, startseite-augustiner.json, startseite-aspersdorf.json
                              Titelfotos der Hauptseiten Augustinerkirche, Kirchenmusik, Augustiner, Aspersdorf (gleicher Aufbau)
  personen.json               Mitbrüder, Leitung, Gastdirigenten, Organisten
  hochamt-fotos/              Fotos der Hochämter, geteilt: index.json (Übersicht: Kennung → Anzahl, Titelbild) und je Hochamt
                              <Kennung>.json (alle Fotos mit Vorschau, Beschreibung, Maßen); Bilder in assets/img/hochaemter/<Kennung>/
                              als foto-N.webp (Großfassung, max. 1920 px) und foto-N-v.webp (Vorschau, 640 px)
  neuigkeiten/                Fotos und Videos der Meldungen, geteilt: index.json (Kennung → Anzahl Fotos/Videos, Titelbild)
                              und je Meldung <Kennung>.json (Fotos mit Vorschau, Beschreibung, Bildnachweis; Videos);
                              Dateien im eigenen Ordner der Meldung assets/img/news/JAHR/<Kennung>/ (Videos: assets/video/news/…)
  predigten/                  Predigten und Ansprachen, geteilt: index.json (Reihenfolge, Datum, Titel, Auszug, Foto,
                              Ausschnitt des quadratischen Bilds in der Übersicht, Bildnachweis) und je Beitrag <id>.json mit dem Text (wird erst beim Aufklappen geladen)
  bildnachweise.json          Bildnachweise der übrigen Bilder (Titelfotos, Personen, Seiten …); Fotos von Meldungen,
                              Hochämtern und Predigten tragen ihren Nachweis selbst, Plakate in news.csv (Spalte Bildnachweis)
  kontakt.json                Adresse, Telefon, E-Mail, Öffnungszeiten der Pfarrkanzlei
  repertoire.json             Repertoire des Chores
  rechtliches.json            Impressum und Datenschutzerklärung (Abschnitte mit Text)
site.webmanifest              App-Manifest: Name, Farben, Symbole, Schnellzugriffe
assets/
  logo.png, logo-gold.png     Logo (grün und golden), Favicons, Zierlinie
  icons/verbote.svg           Verbotszeichen in der Fußzeile (Hunde, Handy, Eis, Essen, Rauchen, Schultern, kurze Kleidung, Musik, Hut, Luftballons)
  logo/                       Logo-Varianten für die Titelzeile: gold, gold-dunkel, hellgold, weiss, schwarz, marine, bordeaux, tannengruen, gruen (je 300 × 300, durchsichtig)
  app/                        App-Symbole (192 und 512 Pixel, maskierbar für Android, einfarbig für Androids „Themed Icons“)
  audio/cds/                  Hörproben zu den CDs (MP3, von hochamt.augustiner.at)
  programme/                  Kirchenmusik-Programmhefte 2008–2018 (PDF)
  img/
    kirche/                   Außen- und Innenansichten, Altäre, Loretokapelle, Titelbilder
    orgeln/                   Rieger- und Reil-Orgel
    musik/                    Chor und Orchester
    personen/
      patres/                 Mitbrüder der Augustiner
      dirigenten/             Kirchenmusikdirektor und Gastdirigenten
      organisten/             Organisten
      solisten/               Solistinnen und Solisten
      historisch/             Hl. Augustinus
    runden/                   Bilder der Pfarrgruppen
    aspersdorf/               Pfarrkirche St. Georg
    cds/                      CD-Cover (WebP, 400 Pixel)
    news/2026/, 2027/ …       Plakate der Neuigkeiten, je Jahr ein Ordner
```

Alle Pfade sind **relativ**, die Seite funktioniert daher in jedem Unterverzeichnis eines Webservers. Einzige Ausnahme ist `404.html`: Der Webserver zeigt sie unter jeder unbekannten Adresse, darum stehen dort Pfade ab der Wurzel (`/css/…`); in einem Unterverzeichnis erscheint sie ohne Gestaltung.

**Sicherheit:** Jede Seite trägt im `<head>` eine Content-Security-Policy (nur eigene Skripte, keine Inline-Skripte). Inhalte aus den Tabellen werden vor der Ausgabe escaped, Links und Bildpfade nur mit `http(s)`, `mailto` oder als relativer Pfad übernommen. E-Mail-Adressen stehen nie im Klartext im Quelltext der Seiten: `HochamtData.mailHTML` (in `js/gemeinsam/hochaemter-data.js`) legt sie rückwärts in `data-mail` ab, `js/gemeinsam/main.js` macht beim Anzeigen wieder normale Links daraus; ohne JavaScript erscheint „name(at)domain(dot)at“. Neue Adressen in HTML-Seiten bitte ebenfalls so einbauen, in den Datendateien genügt die normale Schreibweise. Die Richtlinie erlaubt nur eigene Skripte, Bilder, Schriften und Verbindungen (`'self'`), keine Rahmen und keine Plugins; Google Fonts und andere Fremdquellen sind ausdrücklich nicht freigegeben. Einzige Ausnahme sind die öffentlichen Seiten für die optionale Besucherstatistik (`googletagmanager.com`, `google-analytics.com`, `analytics.google.com`, siehe [Cookies und Besucherstatistik](#cookies-und-besucherstatistik)). Zahlen aus den Datendateien (Breite und Höhe von Bildern) und Bildausschnitte werden vor dem Einsetzen geprüft (`HochamtData.num`, `HochamtData.focusPos`), E-Mail-Links nur für einfache, wohlgeformte Adressen gebaut. Wird später ein Instagram-Endpunkt in `js/seiten/instagram.js` eingetragen, muss seine Adresse in der Richtlinie unter `connect-src` und die Adresse der Beitragsbilder unter `img-src` ergänzt werden.

## Gestaltung

Marine und Gold auf Weiß — klar, ruhig und festlich, passend zu einer Hofkirche.

| | |
|---|---|
| **Überschriften, Daten, Uhrzeiten** | Bodoni Moda, immer aufrecht (keine Kursiven in Überschriften), mit kleiner optischer Größe für kräftigere Haarlinien; Binde- und Gedankenstriche kommen aus einer Systemschrift, weil sie in der Bodoni nur Haarlinien sind |
| **Fließtext, Navigation, Knöpfe** | Hanken Grotesk, normale Schreibung (keine Versal-Labels) |
| **Farben** | Marineblau `#10192e` / `#1b2a4a` für Navigation, Kopfbereiche und Fußzeile · Gold `#8f6b25` auf Weiß, `#d8b96e` auf Marine · Weiß als Lesegrund |
| **Kopfbereich** | Im Querformat steht das Foto randlos rechts neben dem Titel, im Hochformat (Handy) randlos über die volle Breite oberhalb des Titels — keine Ornamente |
| **Stil** | Linien statt Kästen, keine Schatten außer bei Fenstern, nur eine Bewegung beim Laden (das Foto hebt sich) |
| **Zugänglichkeit** | Lesbare Kontraste, sichtbarer Tastaturfokus, Sprunglink zum Inhalt, Menüs per Tastatur (Escape schließt), reduzierte Bewegung wird respektiert |
| **Geräte** | Für Handy im Hochformat, Tablet und Desktop ausgelegt; Bilder werden nicht beschnitten |
| **Hell und dunkel** | Folgt allein der Einstellung des Geräts (`prefers-color-scheme`), bewusst ohne eigenen Umschalter. Die Titelzeile bleibt in beiden Modi in der Farbe des Bereichs, die Verwaltung immer hell |
| **Menü** | Gepflegt wird nur das Laptop-Menü (`nav-center` in jeder Seite); das Handy-Menü baut `js/gemeinsam/main.js` daraus: oben Gottesdienste, Kalender und Kontakt, darunter die Bereiche zum Aufklappen |
| **Reiter einer Unterseite** | Am Laptop als Liste links; auf Handy und Tablet als fixierte Leiste, die den geöffneten Bereich nennt und alle Bereiche aufklappt. Am Ende jedes Bereichs führen „Zurück“ und „Weiter“ durch die Seite |

## Als App (PWA)

Die Website lässt sich auf Handy, Tablet und Computer als App installieren (`site.webmanifest`, `sw.js`). Sie öffnet dann ohne Browserleiste, das Icon hält lange gedrückt Schnellzugriffe auf Gottesdienste, Kalender, Hochämter und Neuigkeiten bereit.

- **Offline:** Seiten, Daten und Bilder kommen immer zuerst aus dem Netz; ohne Netz erscheint die zuletzt gesehene Fassung, für nie besuchte Seiten `offline.html`. Videos, Audio und PDFs gibt es nur mit Netz.
- **Hinweis zum Installieren** (`js/gemeinsam/main.js`, `initApp`): eine Karte mit App-Symbol, die von unten hereingleitet (bei reduzierter Bewegung blendet sie nur ein). Von selbst nur auf der Startseite, beim Scrollen gleitet sie wieder hinaus und kommt in dieser Sitzung nicht wieder. Nur auf Handy und Tablet, erst ab dem zweiten Besuch, nie in der installierten App und nicht zugleich mit dem Cookie-Hinweis; weggeklickt (X, Escape) oder den Dialog des Browsers abgelehnt, bleibt sie dauerhaft weg. Chrome, Edge und Samsung Internet zeigen „Installieren“ mit dem Dialog des Browsers. Auf dem iPhone (Safari) zeigt ein wippender Pfeil auf den richtigen Knopf in Safaris Leiste: bis iOS 18 „Teilen“ unten in der Mitte, ab iOS 26 „Mehr“ (drei Punkte) unten rechts; auf dem iPad und in anderen Browsern auf iOS steht die Anleitung ohne Pfeil. Unabhängig davon steht „Als App installieren“ in der Fußzeile, sobald es auf dem Gerät geht, auch am Computer.
- **Icons und Hell/Dunkel:** Alle Icons sind goldenes Logo auf Marine, ein in sich geschlossenes Quadrat. Das wirkt auf hellem und dunklem Startbildschirm, in hellen und dunklen Browser-Tabs gleich gut, deshalb gibt es bewusst keine zweite Fassung je Modus. Was die Systeme selbst können:
  - *Android:* schneidet das maskierbare Icon in die Form des Geräts. Für die einfarbigen „Themed Icons“ liegt `icon-monochrome` im Manifest; Chrome übernimmt es nicht auf allen Geräten, dann bleibt das normale Icon.
  - *iOS/iPadOS 18:* erzeugt die dunkle und die getönte Fassung selbst aus dem `apple-touch-icon`; eine eigene Dunkel-Fassung lässt sich für Web-Apps nicht hinterlegen.
  - *Windows, macOS, ChromeOS:* nehmen das Icon aus dem Manifest, ohne Hell/Dunkel-Unterscheidung.
  - *Favicon:* ein SVG mit eigener Dunkel-Fassung bräuchte das Logo als Vektorgrafik; die PNG-Fassungen reichen dank Marine-Grund für beide Modi.
- **Schärfere Icons:** Das Logo liegt nur bis 300 Pixel vor, die 512-Pixel-Icons sind daraus vergrößert. Mit einer Vektorfassung (SVG/PDF) des Logos ließen sie sich gestochen scharf neu erzeugen.
- **Verwaltung:** eigene App „Verwaltung“ (`admin/manifest.webmanifest`), bewusst ohne Offline-Speicher, damit nie ein veralteter Stand bearbeitet wird.

## Vor dem Veröffentlichen

Im **Impressum** und in der **Datenschutzerklärung** (Verwaltung → Einstellungen → Impressum & Datenschutz; im Text als `[[offen: …]]`) sind gelb markierte Stellen in eckigen Klammern zu ergänzen, etwa Rechtsform, Registernummer, Hosting-Anbieter und Datenschutz-Kontakt. Dazu gehören auch die Angaben zu Cookies und Google Analytics (siehe [Cookies und Besucherstatistik](#cookies-und-besucherstatistik)). Beide Texte sollten von der Pfarre bzw. dem Vikariat geprüft werden.

## Quellen

Texte und Bilder wurden, wo möglich, von den offiziellen Seiten übernommen:

[augustinerkirche.at](https://augustinerkirche.at) &nbsp;·&nbsp; [hochamt.augustiner.at](https://hochamt.augustiner.at) &nbsp;·&nbsp; [aspersdorf.augustiner.at](https://aspersdorf.augustiner.at) &nbsp;·&nbsp; [augustiner.at](https://www.augustiner.at)

## Lizenz

Kein offenes Lizenzmodell. Inhalte und Bilder gehören der Pfarre St. Augustin bzw. dem Augustiner-Vikariat Wien und den jeweiligen Bildquellen.

<br>

<div align="center">

<img src="assets/divider-gold.svg" alt="" width="300"/>

<br>

<img src="assets/logo-gold.png" alt="" width="48"/>

<sub>Augustinerstraße 3 · 1010 Wien · © Augustiner-Vikariat Wien</sub>

</div>
