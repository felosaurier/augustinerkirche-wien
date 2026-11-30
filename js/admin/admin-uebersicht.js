/* ============================================================
   Augustinerkirche Wien — admin-uebersicht.js
   Startseite der Verwaltung (admin/uebersicht.html): Begruessung mit
   Schnellzugriff (neue Meldung, neues Hochamt), "Noch offen" (fehlende
   Angaben bei den naechsten Hochaemtern, Jahreswechsel, Runden ohne
   Termine, Wochenkalender), alle Bereiche als kompakte Liste (eine Zeile
   je Bereich mit Stand, Hinweis und Schnellzugriff, in denselben Gruppen
   wie die Seitenleiste) und ganz unten "Zuletzt geaendert" (nur eigene).
   Gezeigt wird nur, was die angemeldete Person bearbeiten darf.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { HD, $, esc, icon } = A;
  const SOON_DAYS = 42;

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  async function loadAll() {
    const json = (path) => A.readJSON(path);
    const [ha, news, sol, acc, gd, rd, ps, rp, st, tm, pt, cd, rg, pg, hw, mt, re, sp, wk, ga, pa, wo, fh, pr, ag, tx] = await Promise.allSettled([
      A.readText('data/hochaemter.csv').then((t) => HD.rowsToRaw(HD.parseCSV(t)).map(HD.normalize).filter(Boolean).sort(HD.byDateTime)),
      A.readText('data/news.csv').then(A.parseNews),
      json('data/solisten.json'),
      A.readText(A.ACCOUNTS).then(A.parseAccounts),
      json('data/gottesdienste.json'),
      json('data/runden.json'),
      json('data/personen.json'),
      json('data/repertoire.json'),
      json('data/startseite.json'),
      json('data/termine.json'),
      json('data/paten.json'),
      json('data/cds.json'),
      json('data/rundgang.json'),
      json('data/pgr.json'),
      json('data/hinweise.json'),
      A.isDev() ? json('admin/mitteilungen.json') : Promise.resolve(null),
      json('data/rechtliches.json'),
      json('data/sprueche.json'),
      json('data/wochenkalender.json'),
      /* fehlt die Datei noch, gibt es eben keine Alben */
      json('data/galerie.json').catch(() => ({ alben: [] })),
      json('data/pgr-aspersdorf.json'),
      json('data/aspersdorf-wochen.json'),
      json('data/friedhof.json'),
      json('data/predigten/index.json').catch(() => json('data/predigten.json')),
      /* entstehen erst beim ersten Speichern */
      json('data/aspersdorf-gottesdienste.json').catch(() => null),
      json('data/texte.json').catch(() => null)
    ]);
    const val = (r) => (r.status === 'fulfilled' ? r.value : null);
    return {
      ha: val(ha), news: val(news), sol: val(sol), acc: val(acc), gd: val(gd),
      rd: val(rd) && val(rd).runden, ps: val(ps), rp: val(rp), st: val(st),
      tm: val(tm), pt: val(pt), cd: val(cd), rg: val(rg), pg: val(pg), hw: val(hw), mt: val(mt), re: val(re), sp: val(sp), wk: val(wk), ga: val(ga),
      pa: val(pa), wo: val(wo), fh: val(fh), pr: val(pr), ag: val(ag), tx: val(tx)
    };
  }

  /* Wochenkalender: Hinweis, wenn fuer die naechsten sieben Tage nicht alles eingetragen ist */
  function weekFlag(wk) {
    if (!wk) return '';
    const days = (wk.tage || []).map((t) => t.datum).filter((x) => x >= A.isoToday()).sort();
    if (!days.length) return 'Keine kommenden Tage eingetragen';
    const limit = HD.today();
    limit.setDate(limit.getDate() + 6);
    const last = days[days.length - 1];
    return last < A.isoOf(limit) ? `Nur bis ${A.fmtShort(last)} eingetragen` : '';
  }
  /* Runden (die die Person bearbeiten darf), deren Termine alle vorbei sind */
  function staleRunden(rd) {
    const today = A.isoToday();
    return (rd || []).filter((r) => {
      if (!A.canRunde(r.id)) return false;
      const all = (r.termine || []).flatMap((b) => b.daten || []);
      return all.length && !all.some((x) => x >= today);
    });
  }

  /* Eine Zeile je Bereich: Name, Stand, Hinweis (flag, z. B. "2 ohne Foto") und Schnellzugriff */
  function row({ href, ico, title, stat, flag = '' }) {
    /* Rechts steht nur die Zahl ("23 Meldungen" -> 23); ein Punkt zeigt, wo etwas zu tun ist */
    const n = (String(stat).match(/^(\d+)/) || [])[1] || '';
    return `<li class="adm-area${flag ? ' has-flag' : ''}">` +
      `<a class="adm-idx" href="${href}"${flag || n ? ` title="${esc([n && String(stat), flag].filter(Boolean).join(' · '))}"` : ''}>${icon(ico)}` +
        `<span class="adm-idx-name">${title}</span><span class="adm-idx-dots" aria-hidden="true"></span>` +
        (flag ? `<span class="adm-idx-flag" role="img" aria-label="${esc(flag)}"></span>` : '') +
        (n ? `<span class="adm-idx-n">${n}</span>` : '') +
      '</a></li>';
  }

  /* Alle Bereiche, gruppiert wie die Seitenleiste (js/admin/admin.js, NAV) */
  function renderAreas({ ha, news, sol, acc, gd, rd, ps, rp, tm, pt, cd, rg, pg, hw, re, wk, pa, wo, fh, pr, ag, tx }) {
    const { upcoming } = ha ? HD.splitByDate(ha) : { upcoming: [] };
    const none = '&nbsp;';
    const can = A.can;
    const count = (list) => (list || []).length;
    /* Texte der Seiten: geaenderte Abschnitte je Bereich (Schluessel beginnt mit kirche- bzw. asp-) */
    const geaendert = (pre) => Object.keys((tx && tx.texte) || {}).filter((k) => k.startsWith(pre)).length;
    const people = (groups) => (ps ? groups.reduce((n, g) => n + count(ps[g]), 0) : null);
    const mine = (rd || []).filter((r) => A.canRunde(r.id));
    const live = (list) => (list || []).filter((h) => A.noticeActive(h)).length;
    const stale = staleRunden(rd).length;
    /* Monatsblatt Aspersdorf: Hinweis, wenn das neueste schon laenger als eine Woche zurueckliegt */
    const newestWeek = wo ? (wo.wochen || []).map((w) => w.datum).sort().pop() : '';
    const weekOld = wo && (!newestWeek || newestWeek < A.isoOf(new Date(Date.now() - 8 * 86400000)))
      ? (newestWeek ? `Letztes Blatt vom ${A.fmtShort(newestWeek)}` : 'Noch kein Monatsblatt') : '';
    const noPhoto = (sol || []).filter((p) => !p.image).length;
    const noCover = cd ? (cd.gruppen || []).reduce((n, g) => n + (g.cds || []).filter((c) => !c.cover).length, 0) : 0;
    const openLegal = re ? ['impressum', 'datenschutz'].reduce((n, k) => n + ((re[k] && re[k].abschnitte) || [])
      .reduce((m, s) => m + (String(s.text || '').match(/\[\[offen:/g) || []).length, 0), 0) : 0;

    /* Eine Zeile je Eintrag der Seitenleiste (gleiche Namen, Gruppen und Reihenfolge wie NAV
       in js/admin/admin.js). Zusammengefasste Eintraege: Zeile, wenn mindestens eine Seite
       erlaubt ist; ist nur eine erlaubt, steht diese mit eigenem Namen da (wie in der Leiste).
       Teile: [darf, Adresse, eigener Name] */
    const combo = (title, ico, parts, extra = {}) => {
      const ok = parts.filter(([may]) => may);
      if (!ok.length) return false;
      if (ok.length === 1) return row({ ...extra, href: ok[0][1], ico, title: ok[0][2] });
      return row({ ...extra, href: ok[0][1], ico, title });
    };
    const persons = (n, one = 'Person', many = 'Personen') => (n === null ? none : plural(n, one, many));
    const groups = [
      ['Aktuelles', [
        can('neuigkeiten') && row({
          href: 'neuigkeiten.html', ico: 'news', title: 'Neuigkeiten',
          stat: news ? plural(news.length, 'Meldung', 'Meldungen') : none
        }),
        can('termine') && row({
          href: 'termine.html', ico: 'calendar', title: 'Veranstaltungen',
          stat: tm ? plural(count(tm.termine), 'eigener Termin', 'eigene Termine') : none
        }),
        can('hochaemter') && row({
          href: 'hochaemter.html', ico: 'music', title: 'Hochämter',
          stat: ha ? plural(upcoming.length, 'kommender Termin', 'kommende Termine') : none
        }),
        combo('Plakate &amp; QR-Codes', 'qr', [
          [can('plakat'), 'plakat.html', 'Plakat Hochamt'],
          [can('wochenplakat'), 'wochenplakat.html', 'Plakat Wochenkalender'],
          [can('qrcode'), 'qrcode.html', 'QR-Codes']
        ], { stat: '' })
      ]],
      ['Pfarre & Kloster', [
        can('gottesdienste') && row({
          href: 'gottesdienste.html', ico: 'clock', title: 'Gottesdienstzeiten',
          stat: gd ? plural(count(gd.termine), 'Termin pro Woche', 'Termine pro Woche') : none
        }),
        can('wochenkalender') && row({
          href: 'wochenkalender.html', ico: 'calendarWeek', title: 'Wochenkalender', flag: weekFlag(wk),
          stat: wk ? plural(count((wk.tage || []).filter((x) => x.datum >= A.isoToday())), 'kommender Tag', 'kommende Tage') : none
        }),
        A.canAnyRunde() && row({
          href: 'runden.html', ico: 'users', title: A.canAllRunden() ? 'Runden' : mine.length === 1 ? 'Meine Runde' : 'Meine Runden',
          flag: stale ? `${stale} ohne kommende Termine` : '',
          stat: rd ? plural(mine.length, 'Runde', 'Runden') : none
        }),
        can('kontakt') && row({
          href: 'kontakt.html', ico: 'phone', title: 'Pfarrkanzlei &amp; Kontakt', stat: ''
        }),
        combo('Mitbrüder &amp; Pfarrgemeinderat', 'users', [
          [can('mitbrueder'), 'personen.html?bereich=kloster', 'Mitbrüder'],
          [can('pgr'), 'pgr.html', 'Pfarrgemeinderat']
        ], { stat: persons(ps || pg ? (can('mitbrueder') && ps ? people(['mitbrueder']) : 0) + (can('pgr') && pg ? count(pg.mitglieder) + count(pg.weitere) : 0) : null) }),
        can('predigten') && row({
          href: 'predigten.html', ico: 'quote', title: 'Predigten &amp; Ansprachen',
          stat: pr ? plural(count(pr.predigten), 'Beitrag', 'Beiträge') : none
        }),
        can('rundgang') && row({
          href: 'rundgang.html', ico: 'image', title: 'Kirchenrundgang',
          stat: rg ? plural(count(rg.bilder), 'Bild', 'Bilder') : none
        }),
        can('texte') && row({
          href: 'texte.html?bereich=kirche', ico: 'book', title: 'Texte der Seiten',
          stat: geaendert('kirche-') ? plural(geaendert('kirche-'), 'Abschnitt geändert', 'Abschnitte geändert') : 'Wie ursprünglich'
        })
      ]],
      ['Kirchenmusik', [
        combo('Leitung, Organisten &amp; Solisten', 'mic', [
          [can('musik-personen'), 'personen.html?bereich=musik', 'Leitung &amp; Organisten'],
          [can('solisten'), 'solisten.html', 'Solisten']
        ], {
          flag: can('solisten') && noPhoto ? `${noPhoto} Solisten ohne Foto` : '',
          stat: persons(ps || sol ? (can('musik-personen') && ps ? people(['leitung', 'gastdirigenten', 'organisten']) : 0) + (can('solisten') && sol ? sol.length : 0) : null)
        }),
        can('repertoire') && row({
          href: 'repertoire.html', ico: 'book', title: 'Repertoire &amp; Komponisten',
          stat: rp ? plural((rp.komponisten || []).reduce((n, k) => n + count(k.werke), 0), 'Werk', 'Werke') : none
        }),
        can('paten') && row({
          href: 'paten.html', ico: 'heart', title: 'Paten &amp; Spenden',
          stat: pt ? plural(count(pt.paten) + count(pt.ehrenpaten), 'Pate', 'Paten') : none
        }),
        combo('CDs &amp; Galerie', 'disc', [
          [can('cds'), 'cds.html', 'CDs'],
          [can('galerie'), 'galerie.html', 'Galerie']
        ], {
          flag: can('cds') && noCover ? `${noCover} CDs ohne Cover` : '',
          stat: ''
        }),
        can('musik-texte') && row({
          href: 'texte.html?bereich=musik', ico: 'book', title: 'Texte der Kirchenmusik',
          stat: geaendert('musik-') ? plural(geaendert('musik-'), 'Abschnitt geändert', 'Abschnitte geändert') : 'Wie ursprünglich'
        })
      ]],
      ['Pfarre Aspersdorf', [
        can('asp-gottesdienste') && row({
          href: 'aspersdorf-gottesdienste.html', ico: 'clock', title: 'Gottesdienste &amp; Termine',
          stat: ag ? plural(count(ag.regelmaessig), 'Wiederholung', 'Wiederholungen') : none
        }),
        combo('Monatsblatt', 'calendarWeek', [
          [can('asp-gottesdienste'), 'aspersdorf-monatsblatt.html', 'Monatsblatt erstellen'],
          [can('asp-wochen'), 'aspersdorf-wochen.html', 'Monatsblätter (PDF)']
        ], {
          flag: can('asp-wochen') ? weekOld : '',
          stat: ''
        }),
        combo('Pfarrer &amp; Gremien', 'users', [
          [can('asp-personen'), 'personen.html?bereich=aspersdorf', 'Pfarrer &amp; Leitung'],
          [can('asp-gremien'), 'aspersdorf-gremien.html', 'Pfarrgemeinderat &amp; Vermögensverwaltungsrat']
        ], { stat: persons(ps || pa ? (can('asp-personen') && ps ? people(['asp-leitung']) : 0) + (can('asp-gremien') && pa ? count(pa.mitglieder) + count(pa.vwr) : 0) : null) }),
        can('asp-friedhof') && row({
          href: 'aspersdorf-friedhof.html', ico: 'book', title: 'Friedhofsgebühren',
          stat: fh ? plural(count(fh.tabellen), 'Tabelle', 'Tabellen') : none
        }),
        can('asp-texte') && row({
          href: 'texte.html?bereich=aspersdorf', ico: 'book', title: 'Texte der Seiten',
          stat: geaendert('asp-') ? plural(geaendert('asp-'), 'Abschnitt geändert', 'Abschnitte geändert') : 'Wie ursprünglich'
        })
      ]],
      ['Website', [
        can('startseite') && row({
          href: 'startseite.html', ico: 'image', title: 'Fotos', stat: ''
        }),
        combo('Hinweis &amp; Zitate', 'alert', [
          [can('hinweise'), 'hinweise.html', 'Wichtiger Hinweis'],
          [can('sprueche'), 'sprueche.html', 'Zitate']
        ], {
          /* Ein sichtbarer Hinweis ist etwas, das man im Blick haben sollte */
          flag: can('hinweise') && hw && live(hw.hinweise) ? `${plural(live(hw.hinweise), 'Hinweis', 'Hinweise')} gerade sichtbar` : '',
          stat: ''
        }),
        can('geschichte') && row({ href: 'geschichte.html', ico: 'book', title: 'Geschichte', stat: '' }),
        combo('Aussehen &amp; Menü', 'palette', [
          [can('design'), 'design.html', 'Kopfzeile'],
          [true, 'farben.html', 'Farben'],
          [can('navigation'), 'navigation.html', 'Menü der Website']
        ], { stat: '' }),
        can('woerterbuch') && row({ href: 'woerterbuch.html', ico: 'book', title: 'Wörterbuch', stat: '' }),
        can('rechtliches') && row({
          href: 'rechtliches.html', ico: 'shield', title: 'Impressum &amp; Datenschutz',
          flag: openLegal ? `${plural(openLegal, 'Stelle', 'Stellen')} noch offen` : '',
          stat: ''
        })
      ]],
      ['Verwaltung', [
        A.isAdmin() && row({
          href: 'zugaenge.html', ico: 'key', title: 'Benutzer &amp; Passwörter',
          stat: acc ? plural(acc.length, 'Zugang', 'Zugänge') : none
        }),
        combo('Protokoll &amp; Mitteilungen', 'history', [
          [A.isDev(), 'aenderungen.html', 'Protokoll'],
          [A.isDev(), 'mitteilungen.html', 'Nachricht an alle']
        ], { stat: '' })
      ]]
    ];
    $('ov-areas').innerHTML = groups
      .map(([title, rows]) => [title, rows.filter(Boolean)])
      .filter(([, rows]) => rows.length)
      .map(([title, rows]) =>
        `<section class="adm-areagroup" aria-label="${esc(title)}"><h3 class="adm-areagroup-h">${esc(title)}</h3>` +
        `<ul class="adm-areas">${rows.join('')}</ul></section>`)
      .join('');
  }

  /* Schnellzugriff im Seitenkopf: das, was am haeufigsten neu angelegt wird */
  function renderQuick() {
    const quick = [
      A.can('neuigkeiten') && ['neuigkeiten.html?neu=1', 'Neue Meldung'],
      A.can('hochaemter') && ['hochaemter.html?neu=1', 'Neues Hochamt'],
      A.can('termine') && ['termine.html?neu=1', 'Neuer Termin']
    ].filter(Boolean);
    $('ov-quick').innerHTML = quick.map(([href, label], i) =>
      `<a class="btn ${i ? 'btn-quiet' : 'btn-gold'}" href="${href}">${icon('plus')}${label}</a>`).join('');
    $('ov-quick').hidden = !quick.length;
  }

  /* Zuletzt geaendert: nur, was die angemeldete Person selbst geaendert hat. Mit Projektordner
     oder Server aus dem gemeinsamen Protokoll (alle Geraete), dazu das Protokoll dieses Geraets
     (dort stehen Aenderungen auch ohne Ordner); nach Tagen gruppiert, die letzten 10,
     je Eintrag aufklappbar, was sich genau geaendert hat */
  const LOG_MAX = 10;
  async function renderLog() {
    const me = A.session();
    const mine = (e) => e && (e.benutzer ? e.benutzer === me.benutzer : e.wer === me.name);
    const { list: shared } = await A.readProtocol();
    const seen = new Set();
    const list = [...(shared || []), ...A.recentLog()]
      .filter(mine)
      .filter((e) => {
        const key = `${e.zeit}|${e.text}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((x, y) => new Date(y.zeit) - new Date(x.zeit))
      .slice(0, LOG_MAX);
    const panel = $('ov-log-h').closest('section');
    panel.hidden = !list.length;
    if (!list.length) return;
    $('ov-log-sub').textContent = shared
      ? 'Was du zuletzt geändert hast, auf allen Geräten.'
      : 'Was du zuletzt auf diesem Gerät geändert hast.';
    /* '' bei ungueltigem Datum (toISOString wuerde werfen) */
    const isoOrEmpty = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : d.toISOString(); };
    const dayKey = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : A.isoOf(d); };
    const today = A.isoToday();
    const yesterday = (() => { const t = HD.today(); t.setDate(t.getDate() - 1); return A.isoOf(t); })();
    const dayLabel = (k) => (!k ? 'Ohne Datum' : k === today ? 'Heute' : k === yesterday ? 'Gestern' : A.fmtShort(k));
    const time = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); };
    const days = [];
    for (const e of list) {
      const k = dayKey(e.zeit);
      if (!days.length || days[days.length - 1][0] !== k) days.push([k, []]);
      days[days.length - 1][1].push(e);
    }
    $('ov-log').innerHTML = days.map(([k, entries]) => `<h3 class="adm-log-day">${esc(dayLabel(k))}</h3><ul class="adm-log">${entries.map((e) => {
      const det = Array.isArray(e.details) ? e.details : [];
      return `<li><time datetime="${esc(isoOrEmpty(e.zeit))}">${esc(time(e.zeit))}</time><span>${esc(e.text)}` +
        (det.length ? `<details class="adm-log-det"><summary>${plural(det.length, 'Änderung', 'Änderungen')}</summary><ul>${det.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : '') +
        '</span></li>';
    }).join('')}</ul>`).join('') +
      (A.isDev() ? '<p class="adm-log-all"><a href="aenderungen.html">Alle Änderungen von allen ansehen</a></p>' : '');
  }

  function renderTodo({ ha, sol, rd, wk, news }) {
    const items = [];
    /* Entwuerfe warten auf Freigabe oder Fertigstellung */
    const drafts = A.can('neuigkeiten') && news ? news.filter((e) => /^ja$/i.test(e.Entwurf || '')).length : 0;
    if (drafts) {
      items.push({
        href: 'neuigkeiten.html', ico: 'news',
        title: `${plural(drafts, 'Meldung ist', 'Meldungen sind')} noch ein Entwurf`,
        sub: A.isAdmin() ? 'Auf der Website nicht sichtbar. Prüfen und freigeben?' : 'Auf der Website nicht sichtbar, bis ein Admin sie freigibt.',
        go: 'Ansehen'
      });
    }
    /* Meldungen ohne Enddatum sind kein Fehler: sie gelten zwei Wochen (HD.newsUntil) */
    /* Runden mit Terminen, die alle vorbei sind */
    for (const r of A.canAnyRunde() ? staleRunden(rd) : []) {
      items.push({
        href: `runden.html?bearbeiten=${encodeURIComponent(r.id)}`, ico: 'calendar',
        title: r.titel, sub: 'Alle Termine sind vorbei. Neue Termine eintragen?', go: 'Ergänzen'
      });
    }
    const wkFlag = A.can('wochenkalender') ? weekFlag(wk) : '';
    if (wkFlag) {
      items.push({ href: 'wochenkalender.html', ico: 'calendarWeek', title: 'Wochenkalender', sub: `${wkFlag}. Die nächsten Tage eintragen?`, go: 'Eintragen' });
    }
    if (ha && A.can('hochaemter')) {
      const year = new Date().getFullYear();
      const old = ha.filter((e) => e.dateObj.getFullYear() < year);
      if (old.length) {
        items.push({
          href: 'hochaemter.html#archiv', ico: 'archive',
          title: `Jahreswechsel: ${plural(old.length, 'Termin', 'Termine')} ins Archiv`,
          sub: 'Die Hochämter der Vorjahre gehören ins Jahresarchiv. Ein Klick erledigt das.',
          go: 'Erledigen'
        });
      }
      const limit = HD.today();
      limit.setDate(limit.getDate() + SOON_DAYS);
      for (const e of HD.splitByDate(ha).upcoming) {
        if (e.dateObj > limit) break;
        const miss = A.missingInfo(e);
        if (!miss.length) continue;
        items.push({
          href: `hochaemter.html?bearbeiten=${encodeURIComponent(e.id)}`, ico: 'alert',
          title: `${A.fmtShort(e.date)}, ${e.time} · ${e.piece || e.type}`,
          sub: `Es fehlt: ${miss.join(', ')}`,
          go: 'Ergänzen'
        });
      }
    }
    for (const p of A.can('solisten') ? sol || [] : []) {
      if (!p.image) {
        items.push({ href: 'solisten.html', ico: 'image', title: p.name, sub: 'Solist ohne Foto', go: 'Ergänzen' });
      }
    }
    /* Ohne Recht fuer diese Bereiche gibt es nichts, was offen sein koennte */
    const panel = $('ov-todo-h').closest('section');
    panel.hidden = !(A.can('hochaemter') || A.can('solisten') || A.can('wochenkalender') || A.canAnyRunde() || drafts);
    $('ov-todo').innerHTML = items.length
      ? `<ul class="adm-todo">${items.map((it) =>
        `<li><a href="${it.href}">${icon(it.ico)}<span><span class="adm-todo-title">${esc(it.title)}</span>` +
        `<span class="adm-todo-sub">${esc(it.sub)}</span></span><span class="adm-todo-go">${it.go} &rarr;</span></a></li>`).join('')}</ul>`
      : `<p class="adm-allgood">${icon('checkCircle')}Alles vollständig für die nächsten ${SOON_DAYS / 7} Wochen.</p>`;
    if (!ha && A.can('hochaemter')) $('ov-todo').insertAdjacentHTML('afterbegin', '<p class="adm-muted">Die Hochämter konnten nicht geladen werden.</p>');
    $('ov-todo-n').textContent = items.length ? String(items.length) : '';
    return panel.hidden ? null : items.length;
  }

  /* Auf einen Blick: vier Kacheln mit den wichtigsten Zahlen (nur, was die Person bearbeiten darf) */
  function renderStats({ ha, news, sol, pt, rd }, open) {
    const tiles = [];
    const upcoming = ha ? HD.splitByDate(ha).upcoming : [];
    if (ha && A.can('hochaemter')) {
      const limit = HD.today();
      limit.setDate(limit.getDate() + SOON_DAYS);
      const soon = upcoming.filter((e) => e.dateObj <= limit).length;
      tiles.push({ href: 'hochaemter.html', ico: 'calendar', label: `Nächste ${SOON_DAYS / 7} Wochen`, value: String(soon), sub: soon === 1 ? 'Hochamt oder Konzert' : 'Hochämter und Konzerte' });
    }
    if (news && A.can('neuigkeiten')) {
      const hidden = news.filter((e) => A.newsHidden(e));
      const drafts = hidden.filter((e) => /^ja$/i.test(e.Entwurf || '')).length;
      const planned = hidden.length - drafts;
      const extra = [drafts ? plural(drafts, 'Entwurf', 'Entwürfe') : '', planned ? `${planned} geplant` : ''].filter(Boolean).join(' · ');
      tiles.unshift({ href: 'neuigkeiten.html', ico: 'news', label: 'Auf der Startseite', value: String(A.newsOnHome(news).size), sub: extra || `von ${plural(news.length, 'Meldung', 'Meldungen')}` });
    }
    if (sol && A.can('solisten')) {
      const noPhoto = sol.filter((p) => !p.image).length;
      tiles.push({ href: 'solisten.html', value: String(sol.length), label: 'Solisten', sub: noPhoto ? `${noPhoto} ohne Foto` : 'alle mit Foto' });
    }
    if (pt && A.can('paten')) {
      tiles.push({ href: 'paten.html', value: String((pt.paten || []).length), label: 'Paten', sub: plural((pt.ehrenpaten || []).length, 'Ehrenpate', 'Ehrenpaten') });
    }
    const myRunden = (rd || []).filter((r) => A.canRunde(r.id));
    if (rd && A.canAnyRunde()) {
      tiles.push({ href: 'runden.html', value: String(myRunden.length), label: A.canAllRunden() ? 'Runden' : 'Meine Runden', sub: 'in St. Augustin' });
    }
    const box = $('ov-stats');
    box.hidden = !tiles.length;
    box.innerHTML = tiles.map((t) =>
      `<a class="ov-stat" href="${t.href}"><span class="ov-stat-value">${esc(t.value)}</span>` +
        `<span class="ov-stat-text"><b>${esc(t.label)}</b><span>${esc(t.sub)}</span></span></a>`).join('');
  }

  /* Anschlagtafel: das naechste Hochamt gross, darunter die drei danach.
     Fehlende Angaben stehen gleich dabei. */
  function renderBoard({ ha }) {
    const box = $('ov-board');
    if (!A.can('hochaemter') || !ha) {
      box.hidden = true;
      return;
    }
    const { upcoming } = HD.splitByDate(ha);
    const next = upcoming[0];
    box.hidden = false;
    if (!next) {
      box.innerHTML = '<div class="ov-board-main"><p class="ov-board-kicker">Nächstes Hochamt</p>' +
        '<p class="ov-board-title">Noch kein Termin eingetragen</p>' +
        `<a class="ov-board-btn" href="hochaemter.html?neu=1">${icon('plus')}Neues Hochamt</a></div>`;
      return;
    }
    const days = Math.round((next.dateObj - HD.today()) / 86400000);
    const when = days <= 0 ? 'heute' : days === 1 ? 'morgen' : `in ${days} Tagen`;
    const wd = next.dateObj.toLocaleDateString('de-AT', { weekday: 'long' });
    const miss = A.missingInfo(next);
    const who = [['Zelebrant', next.celebrant], ['Dirigent', next.conductor], ['Organist', next.organist]].filter(([, v]) => v);
    const later = upcoming.slice(1, 4).map((e) =>
      `<li><a href="hochaemter.html?bearbeiten=${encodeURIComponent(e.id)}"><span class="ov-slot-day">${e.date.slice(8, 10)}</span>` +
      `<span class="ov-slot-txt"><b>${esc(e.piece || e.type)}</b><span>${esc(HD.MONTHS_SHORT[e.dateObj.getMonth()])}, ${esc(e.time)}</span></span></a></li>`).join('');
    box.innerHTML =
      '<div class="ov-board-main">' +
        `<p class="ov-board-kicker">Nächstes Hochamt, ${when}</p>` +
        '<div class="ov-board-date">' +
          `<span class="ov-board-day">${next.date.slice(8, 10)}</span>` +
          `<span class="ov-board-md"><b>${esc(HD.MONTHS[next.dateObj.getMonth()])}</b><span>${esc(wd)}, ${esc(next.time)} Uhr</span></span>` +
        '</div>' +
        (next.piece && next.piece !== next.type
          ? `<p class="ov-board-title">${esc(next.type)}</p><h2 class="ov-board-piece">${esc(next.piece)}</h2>`
          : `<h2 class="ov-board-piece">${esc(next.type)}</h2>`) +
        (who.length ? `<p class="ov-board-who">${who.map(([k, v]) => `<span>${esc(k)}: ${esc(v)}</span>`).join('')}</p>` : '') +
        (miss.length ? `<p class="ov-board-miss">${icon('alert')}Es fehlt: ${esc(miss.join(', '))}</p>` : '') +
        `<a class="ov-board-btn" href="hochaemter.html?bearbeiten=${encodeURIComponent(next.id)}">${icon('edit')}Bearbeiten</a>` +
      '</div>' +
      (later ? `<div class="ov-board-next"><p class="ov-board-kicker">Danach</p><ul>${later}</ul></div>` : '');
  }

  async function refresh() {
    const data = await loadAll();
    renderBoard(data);
    renderStats(data, renderTodo(data));
    renderAreas(data);
    await renderLog();
  }

  A.start(async () => {
    greet(A.session());
    renderQuick();
    const hinweis = new URLSearchParams(location.search).get('hinweis');
    if (hinweis === 'nur-admin' || hinweis === 'kein-recht') {
      A.toast(hinweis === 'nur-admin' ? 'Die Zugänge kann nur ein Admin verwalten.' : 'Dafür hast du keine Berechtigung.', 'err');
      history.replaceState(null, '', location.pathname);
    }
    await refresh();
    A.folder.on((state) => { if (state === 'ok') refresh(); });
  });

  function greet(s) {
    /* Titel (Pater, Dr. ...) bleiben stehen, dazu der Vorname: "Guten Abend, Pater Matthias" */
    const words = String(s.name || s.benutzer).trim().split(/\s+/);
    const isTitle = (w) => /^(pater|p\.|dr\.|mag\.|mmag\.|prof\.|dipl\.-ing\.|frau|herr|br\.|bruder|fr\.)$/i.test(w);
    let n = 0;
    while (n < words.length - 1 && isTitle(words[n])) n++;
    const first = words.slice(0, n + 1).join(' ');
    const hour = new Date().getHours();
    $('ov-greet').innerHTML = `${hour < 11 ? 'Guten Morgen' : hour >= 18 ? 'Guten Abend' : 'Grüß Gott'}, <em>${esc(first)}</em>`;
    $('ov-today').textContent = `${A.fmtDate(A.isoToday())}`;
  }
})();
