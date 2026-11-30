#!/usr/bin/env python3
"""Startseiten in en/, it/, fr/, es/ aus der deutschen index.html erzeugen.

Der Inhalt zwischen <main …> und </main> der deutschen Startseite ist die Vorlage; hier steht nur
die Übersetzung jedes Textes (TEXTE). Titelzeile, Fußzeile und <head> bleiben unberührt
(die macht tools/seitenkopf.py bzw. tools/seo.py).

Links: Gibt es die Zielseite (und den Abschnitt #p-…) in der Sprache, zeigt der Link dorthin;
sonst auf die deutsche Seite. Bilder und Skripte bekommen ../ vorangestellt.

Aufruf (im Projektordner):
  python tools/startseite-sprachen.py             schreibt die vier Startseiten neu
  python tools/startseite-sprachen.py --pruefen   zeigt nur, ob sich etwas ändern würde / was fehlt
Neuer oder geänderter deutscher Text auf der Startseite: hier die Übersetzung ergänzen
(Reihenfolge: en, it, fr, es). Fehlende Texte meldet das Skript.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPRACHEN = ['en', 'it', 'fr', 'es']
MAIN = re.compile(r'(<main id="main" class="v3">)(.*?)(</main>)', re.S)

# Zusammengesetzte Stellen (mit Link mitten im Satz): als Ganzes, vor den Einzeltexten
RAW = [
    ('<li class="v3-heute-empty">Die Gottesdienste finden Sie im <a href="pages/kalender.html#woche">Wochenkalender</a>.</li>', (
        '<li class="v3-heute-empty">You will find all services in the <a href="pages/kalender.html#woche">weekly calendar</a>.</li>',
        '<li class="v3-heute-empty">Tutte le celebrazioni sono indicate nel <a href="pages/kalender.html#woche">calendario settimanale</a>.</li>',
        '<li class="v3-heute-empty">Vous trouverez toutes les célébrations dans le <a href="pages/kalender.html#woche">calendrier de la semaine</a>.</li>',
        '<li class="v3-heute-empty">Encontrará todas las celebraciones en el <a href="pages/kalender.html#woche">calendario semanal</a>.</li>')),
    ('<p class="hs-fallback">Die kommenden Hochämter finden Sie unter <a href="pages/musik.html#p-hochaemter">Kirchenmusik, Hochämter</a>.</p>', (
        '<p class="hs-fallback">You will find the upcoming High Masses under <a href="pages/musik.html#p-hochaemter">Church Music, High Masses</a>.</p>',
        '<p class="hs-fallback">Le prossime Messe solenni sono indicate alla pagina <a href="pages/musik.html#p-hochaemter">Musica sacra, Messe solenni</a>.</p>',
        '<p class="hs-fallback">Vous trouverez les prochaines messes solennelles sous <a href="pages/musik.html#p-hochaemter">Musique sacrée, messes solennelles</a>.</p>',
        '<p class="hs-fallback">Encontrará las próximas misas solemnes en <a href="pages/musik.html#p-hochaemter">Música sacra, misas solemnes</a>.</p>')),
    ('<p class="s-text">Die aktuellen Neuigkeiten finden Sie im <a class="link-arr" href="pages/archiv.html">Archiv</a>.</p>', (
        '<p class="s-text">You will find the latest news in the <a class="link-arr" href="pages/archiv.html">archive</a>.</p>',
        '<p class="s-text">Le ultime notizie si trovano nell’<a class="link-arr" href="pages/archiv.html">archivio</a>.</p>',
        '<p class="s-text">Vous trouverez les dernières nouvelles dans les <a class="link-arr" href="pages/archiv.html">archives</a>.</p>',
        '<p class="s-text">Encontrará las últimas noticias en el <a class="link-arr" href="pages/archiv.html">archivo</a>.</p>')),
    ('<p class="v3-end-text">Die häufigsten Ziele auf einen Klick<span class="v3-nur-breit">, darunter alle Seiten der Website</span>.</p>', (
        '<p class="v3-end-text">The most popular pages at a glance<span class="v3-nur-breit">, including every page of the website</span>.</p>',
        '<p class="v3-end-text">Le pagine più consultate a portata di clic<span class="v3-nur-breit">, comprese tutte le pagine del sito</span>.</p>',
        '<p class="v3-end-text">Les pages les plus consultées en un clic<span class="v3-nur-breit">, y compris toutes les pages du site</span>.</p>',
        '<p class="v3-end-text">Los destinos más habituales a un clic<span class="v3-nur-breit">, incluidas todas las páginas del sitio</span>.</p>')),
    ('<h2 class="v3-heute-title" id="v3-heute-h"><span id="v3-heute-wann">Heute</span> in der Augustinerkirche</h2>', (
        '<h2 class="v3-heute-title" id="v3-heute-h"><span id="v3-heute-wann">Today</span> at the Augustinian Church</h2>',
        '<h2 class="v3-heute-title" id="v3-heute-h"><span id="v3-heute-wann">Oggi</span> nella Chiesa degli Agostiniani</h2>',
        '<h2 class="v3-heute-title" id="v3-heute-h"><span id="v3-heute-wann">Aujourd’hui</span> à l’église des Augustins</h2>',
        '<h2 class="v3-heute-title" id="v3-heute-h"><span id="v3-heute-wann">Hoy</span> en la Iglesia de los Agustinos</h2>')),
]

# Einzeltexte (Text zwischen Tags, aria-label): Deutsch -> (en, it, fr, es); &amp; wie im HTML
TEXTE = {
    'Augustinerkloster &amp; Pfarre St. Augustin': ('Parish &amp; Monastery of St. Augustine', 'Parrocchia e Convento di Sant’Agostino', 'Paroisse et couvent de Saint-Augustin', 'Parroquia y Convento de San Agustín'),
    'Augustinerkirche Wien': ('Augustinian Church Vienna', 'Chiesa degli Agostiniani Vienna', 'Église des Augustins de Vienne', 'Iglesia de los Agustinos de Viena'),
    'Einst Hofpfarrkirche im Herzen Wiens, heute ein Ort lebendigen Glaubens, festlicher Liturgie, großer Kirchenmusik und gelebter Gemeinschaft': (
        'Once the court parish church in the heart of Vienna, today a place of living faith, festive liturgy, great church music and shared community life',
        'Un tempo chiesa parrocchiale di corte nel cuore di Vienna, oggi luogo di fede viva, di liturgia solenne, di grande musica sacra e di comunità vissuta',
        'Autrefois église paroissiale de la cour au cœur de Vienne, aujourd’hui un lieu de foi vivante, de liturgie solennelle, de grande musique sacrée et de communauté vécue',
        'Antigua iglesia parroquial de la corte en el corazón de Viena, hoy un lugar de fe viva, liturgia solemne, gran música sacra y comunidad compartida'),
    'Augustiner': ('Augustinians', 'Agostiniani', 'Augustins', 'Agustinos'),
    'Augustinerkirche': ('Augustinian Church', 'Chiesa degli Agostiniani', 'Église des Augustins', 'Iglesia de los Agustinos'),
    'Kirchenmusik': ('Church Music', 'Musica sacra', 'Musique sacrée', 'Música sacra'),
    'Nächstes Hochamt': ('Next High Mass', 'Prossima Messa solenne', 'Prochaine messe solennelle', 'Próxima misa solemne'),
    'Sonn- und Feiertag, 11:00': ('Sundays and holy days, 11:00', 'Domeniche e feste, ore 11', 'Dimanches et jours de fête, 11 h 00', 'Domingos y días festivos, 11:00 h'),
    'mit Chor, Solisten &amp; Orchester': ('with choir, soloists &amp; orchestra', 'con coro, solisti e orchestra', 'avec chœur, solistes et orchestre', 'con coro, solistas y orquesta'),
    'Diese Woche': ('This week', 'Questa settimana', 'Cette semaine', 'Esta semana'),
    'Wochenkalender': ('Weekly calendar', 'Calendario settimanale', 'Calendrier de la semaine', 'Calendario semanal'),
    'Gottesdienste, Termine und Heilige des Tages': ('Services, events and saints of the day', 'Celebrazioni, appuntamenti e santi del giorno', 'Célébrations, rendez-vous et saints du jour', 'Celebraciones, citas y santos del día'),
    'Besuchen Sie uns!': ('Visit us!', 'Venite a trovarci!', 'Venez nous voir !', '¡Visítenos!'),
    'Eingang: 1010 Wien, Hofburg - Josefsplatz': ('Entrance: 1010 Vienna, Hofburg – Josefsplatz', 'Ingresso: 1010 Vienna, Hofburg – Josefsplatz', 'Entrée : 1010 Vienne, Hofburg – Josefsplatz', 'Entrada: 1010 Viena, Hofburg – Josefsplatz'),
    'Gottesdienste &amp; Termine': ('Services &amp; Events', 'Celebrazioni ed eventi', 'Célébrations et événements', 'Celebraciones y actos'),
    'Ganze Woche': ('Whole week', 'Tutta la settimana', 'Toute la semaine', 'Toda la semana'),
    'Das könnte Sie interessieren …': ('You might also be interested in …', 'Potrebbe interessarle anche …', 'Cela pourrait aussi vous intéresser …', 'También podría interesarle …'),
    'Alles rund um Kirche, Pfarre, Musik und Orden.': ('Everything about the church, parish, music and the Order.', 'Tutto su chiesa, parrocchia, musica e Ordine.', 'Tout sur l’église, la paroisse, la musique et l’Ordre.', 'Todo sobre la iglesia, la parroquia, la música y la Orden.'),
    'Gottesdienst &amp; Pfarre': ('Worship &amp; Parish', 'Liturgia e parrocchia', 'Culte et paroisse', 'Culto y parroquia'),
    'Gottesdienstzeiten': ('Mass Times', 'Orari delle Messe', 'Horaires des messes', 'Horario de misas'),
    'Predigten': ('Sermons', 'Omelie', 'Homélies', 'Homilías'),
    'Sakramente': ('Sacraments', 'Sacramenti', 'Sacrements', 'Sacramentos'),
    'Hochämter': ('High Masses', 'Messe solenni', 'Messes solennelles', 'Misas solemnes'),
    'Chor &amp; Orchester': ('Choir &amp; Orchestra', 'Coro e orchestra', 'Chœur et orchestre', 'Coro y orquesta'),
    'Orgeln': ('The Organs', 'Gli organi', 'Les orgues', 'Los órganos'),
    'Die Kirche': ('The Church', 'La chiesa', 'L’église', 'La iglesia'),
    'Geschichte': ('History', 'Storia', 'Histoire', 'Historia'),
    'Herzgruft': ('The Heart Crypt', 'La Cripta dei Cuori', 'La crypte des Cœurs', 'La Cripta de los Corazones'),
    'Führungen': ('Guided Tours', 'Visite guidate', 'Visites guidées', 'Visitas guiadas'),
    'Runden &amp; Gemeinschaft': ('Groups &amp; Community', 'Gruppi e comunità', 'Groupes et communauté', 'Grupos y comunidad'),
    'Alle Runden': ('All groups', 'Tutti i gruppi', 'Tous les groupes', 'Todos los grupos'),
    'Ministranten': ('Altar servers', 'Chierichetti', 'Servants d’autel', 'Monaguillos'),
    'Senioren': ('Seniors', 'Anziani', 'Seniors', 'Mayores'),
    'Die Augustiner': ('The Augustinians', 'Gli Agostiniani', 'Les Augustins', 'Los Agustinos'),
    'Hl. Augustinus': ('St. Augustine', 'Sant’Agostino', 'Saint Augustin', 'San Agustín'),
    'Der Orden': ('The Order', 'L’Ordine', 'L’Ordre', 'La Orden'),
    'Augustiner werden': ('Becoming an Augustinian', 'Diventare agostiniano', 'Devenir augustin', 'Ser agustino'),
    'Pfarre Aspersdorf': ('Aspersdorf Parish', 'Parrocchia di Aspersdorf', 'Paroisse d’Aspersdorf', 'Parroquia de Aspersdorf'),
    'Gottesdienste': ('Services', 'Celebrazioni', 'Célébrations', 'Celebraciones'),
    'Friedhof': ('Cemetery', 'Cimitero', 'Cimetière', 'Cementerio'),
    'Kirchenmusik erleben': ('Experience Sacred Music', 'Vivere la musica sacra', 'Vivre la musique sacrée', 'Viva la música sacra'),
    'Die nächsten Hochämter': ('Upcoming High Masses', 'Le prossime Messe solenni', 'Prochaines messes solennelles', 'Próximas misas solemnes'),
    'Jeden Sonn- und Feiertag um 11:00 Uhr mit Chor, Solisten und Orchester von St. Augustin, eine der großen Kirchenmusik-Traditionen Wiens.': (
        'Every Sunday and holy day at 11:00 with the choir, soloists and orchestra of St. Augustine, one of the great church music traditions of Vienna.',
        'Ogni domenica e giorno festivo alle ore 11 con il coro, i solisti e l’orchestra di Sant’Agostino, una delle grandi tradizioni di musica sacra di Vienna.',
        'Chaque dimanche et jour de fête à 11 h 00, avec le chœur, les solistes et l’orchestre de Saint-Augustin, l’une des grandes traditions de musique sacrée de Vienne.',
        'Cada domingo y día festivo a las 11:00 h, con el coro, los solistas y la orquesta de San Agustín, una de las grandes tradiciones de música sacra de Viena.'),
    'Alle Hochämter': ('All High Masses', 'Tutte le Messe solenni', 'Toutes les messes solennelles', 'Todas las misas solemnes'),
    'Zur Kirchenmusik': ('To the church music', 'Alla musica sacra', 'Vers la musique sacrée', 'A la música sacra'),
    'Aktuelles · Fotogalerie': ('News · Photo gallery', 'Novità · Galleria fotografica', 'Actualités · Galerie photo', 'Novedades · Galería de fotos'),
    'Alle Meldungen': ('All news', 'Tutte le notizie', 'Toutes les actualités', 'Todas las noticias'),
    'Unterstützen': ('Support', 'Sostenere', 'Soutenir', 'Apoyar'),
    'Helfen Sie mit': ('Help Us Keep the Music Alive', 'Ci aiuti a mantenere viva la musica', 'Aidez-nous à faire vivre la musique', 'Ayúdenos a mantener viva la música'),
    'Die Kirchenmusik von St. Augustin lebt von Menschen, die sie mittragen. Mit einer Patenschaft oder einer Spende ermöglichen Sie Hochämter mit Chor, Solisten und Orchester.': (
        'The church music of St. Augustine depends on people who support it. With a sponsorship or a donation you make possible High Masses with choir, soloists and orchestra.',
        'La musica sacra di Sant’Agostino vive grazie a chi la sostiene. Con una sponsorizzazione o una donazione rende possibili le Messe solenni con coro, solisti e orchestra.',
        'La musique sacrée de Saint-Augustin dépend de celles et ceux qui la soutiennent. Par un parrainage ou un don, vous rendez possibles les messes solennelles avec chœur, solistes et orchestre.',
        'La música sacra de San Agustín depende de las personas que la apoyan. Con un padrinazgo o un donativo hace posibles las misas solemnes con coro, solistas y orquesta.'),
    'Patenschaft': ('Sponsorship', 'Sponsorizzazione', 'Parrainage', 'Padrinazgo'),
    'Regelmäßig die Kirchenmusik fördern': ('Support the church music regularly', 'Sostenere regolarmente la musica sacra', 'Soutenir régulièrement la musique sacrée', 'Apoyar la música sacra con regularidad'),
    'Spenden': ('Donate', 'Donare', 'Faire un don', 'Donar'),
    'Per Überweisung oder online': ('Bank transfer or online', 'Con bonifico o online', 'Par virement ou en ligne', 'Por transferencia o en línea'),
    'Schnell gefunden': ('Quick Links', 'Accesso rapido', 'Accès rapide', 'Accesos rápidos'),
    'Wiedereintritt': ('Rejoining the Church', 'Rientro nella Chiesa', 'Retour dans l’Église', 'Reincorporación a la Iglesia'),
    'Kirchenrundgang': ('Tour of the Church', 'Giro della chiesa', 'Tour de l’église', 'Recorrido por la iglesia'),
    'Kontakt': ('Contact', 'Contatti', 'Contact', 'Contacto'),
    'Alle Seiten anzeigen': ('Show all pages', 'Mostra tutte le pagine', 'Afficher toutes les pages', 'Mostrar todas las páginas'),
    'Übersicht': ('Overview', 'Panoramica', 'Aperçu', 'Resumen'),
    'Kalender': ('Calendar', 'Calendario', 'Calendrier', 'Calendario'),
    'Predigten &amp; Ansprachen': ('Sermons &amp; Addresses', 'Omelie e discorsi', 'Homélies et allocutions', 'Homilías y alocuciones'),
    'Pfarre St. Augustin': ('Parish of St. Augustine', 'Parrocchia di Sant’Agostino', 'Paroisse Saint-Augustin', 'Parroquia de San Agustín'),
    'Pfarrer': ('Parish priest', 'Parroco', 'Curé', 'Párroco'),
    'Seelsorger': ('Pastoral staff', 'Sacerdoti e operatori pastorali', 'Équipe pastorale', 'Equipo pastoral'),
    'Pfarrgemeinderat': ('Parish council', 'Consiglio parrocchiale', 'Conseil paroissial', 'Consejo parroquial'),
    'Pfarrkanzlei': ('Parish office', 'Segreteria parrocchiale', 'Secrétariat paroissial', 'Oficina parroquial'),
    'Geschichtliches': ('History', 'Cenni storici', 'Histoire', 'Historia'),
    'Runden': ('Groups', 'Gruppi', 'Groupes', 'Grupos'),
    'BIBELpur': ('BIBELpur', 'BIBELpur', 'BIBELpur', 'BIBELpur'),
    'Fensterblick': ('Fensterblick', 'Fensterblick', 'Fensterblick', 'Fensterblick'),
    'Augustiner-Fußwallfahrt': ('Augustinian Pilgrimage on Foot', 'Pellegrinaggio a piedi degli Agostiniani', 'Pèlerinage à pied des Augustins', 'Peregrinación a pie de los Agustinos'),
    'Glaube konkret': ('Glaube konkret', 'Glaube konkret', 'Glaube konkret', 'Glaube konkret'),
    'Ökumenekreis Innere Stadt': ('Ecumenical circle Innere Stadt', 'Circolo ecumenico Innere Stadt', 'Cercle œcuménique Innere Stadt', 'Círculo ecuménico Innere Stadt'),
    'Senioren in St. Augustin': ('Seniors at St. Augustine', 'Anziani a Sant’Agostino', 'Seniors à Saint-Augustin', 'Mayores en San Agustín'),
    'Aktuelles': ('News', 'Novità', 'Actualités', 'Novedades'),
    'Neuigkeiten-Archiv': ('News archive', 'Archivio delle notizie', 'Archives des actualités', 'Archivo de noticias'),
    'Hochämter-Archiv': ('High Masses archive', 'Archivio delle Messe solenni', 'Archives des messes solennelles', 'Archivo de misas solemnes'),
    'Chor': ('Choir', 'Coro', 'Chœur', 'Coro'),
    'Kammerchor': ('Chamber choir', 'Coro da camera', 'Chœur de chambre', 'Coro de cámara'),
    'Orchester': ('Orchestra', 'Orchestra', 'Orchestre', 'Orquesta'),
    'Solisten': ('Soloists', 'Solisti', 'Solistes', 'Solistas'),
    'Repertoire': ('Repertoire', 'Repertorio', 'Répertoire', 'Repertorio'),
    'Kirchenmusikdirektor': ('Director of church music', 'Direttore della musica sacra', 'Directeur de la musique sacrée', 'Director de música sacra'),
    'Gastdirigenten': ('Guest conductors', 'Direttori ospiti', 'Chefs invités', 'Directores invitados'),
    'Organisten': ('Organists', 'Organisti', 'Organistes', 'Organistas'),
    'Rieger-Orgel': ('Rieger Organ', 'Organo Rieger', 'Orgue Rieger', 'Órgano Rieger'),
    'Reil-Orgel': ('Reil Organ', 'Organo Reil', 'Orgue Reil', 'Órgano Reil'),
    'Patenschaftsverein': ('Sponsors’ association', 'Associazione dei sostenitori', 'Association de parrainage', 'Asociación de padrinos'),
    'Galerie': ('Gallery', 'Galleria', 'Galerie', 'Galería'),
    'Augustinusregel': ('Rule of St. Augustine', 'Regola di Sant’Agostino', 'Règle de saint Augustin', 'Regla de San Agustín'),
    'Spiritualität': ('Spirituality', 'Spiritualità', 'Spiritualité', 'Espiritualidad'),
    'Forschung': ('Research', 'Ricerca', 'Recherche', 'Investigación'),
    'Geschichte des Ordens': ('History of the Order', 'Storia dell’Ordine', 'Histoire de l’Ordre', 'Historia de la Orden'),
    'Ordensheilige': ('Saints of the Order', 'Santi dell’Ordine', 'Saints de l’Ordre', 'Santos de la Orden'),
    'Bedeutende Augustiner': ('Notable Augustinians', 'Agostiniani illustri', 'Augustins célèbres', 'Agustinos notables'),
    'Papst Leo XIV.': ('Pope Leo XIV', 'Papa Leone XIV', 'Pape Léon XIV', 'Papa León XIV'),
    'Vikariat': ('Vicariate', 'Vicariato', 'Vicariat', 'Vicariato'),
    'Augustiner in Wien': ('Augustinians in Vienna', 'Agostiniani a Vienna', 'Les Augustins à Vienne', 'Agustinos en Viena'),
    'Links': ('Links', 'Link', 'Liens', 'Enlaces'),
    'Aspersdorf': ('Aspersdorf', 'Aspersdorf', 'Aspersdorf', 'Aspersdorf'),
    'Leitung': ('Leadership', 'Guida', 'Direction', 'Dirección'),
    'Dienste': ('Ministries', 'Servizi', 'Services', 'Servicios'),
    'Service': ('Service', 'Servizio', 'Service', 'Servicio'),
    'Impressum': ('Legal notice (Impressum)', 'Note legali (Impressum)', 'Mentions légales (Impressum)', 'Aviso legal (Impressum)'),
    'Datenschutz': ('Privacy (Datenschutz)', 'Privacy (Datenschutz)', 'Confidentialité (Datenschutz)', 'Privacidad (Datenschutz)'),
    'Bereiche': ('Sections', 'Sezioni', 'Rubriques', 'Secciones'),
    'Auf einen Blick': ('At a glance', 'In breve', 'En un coup d’œil', 'De un vistazo'),
}
# "Heute"-Wort, "Kirchenmusik, Hochämter" u. ä. stehen in RAW; hier nur Wörter, die allein stehen
TEXTE.update({
    '.': ('.', '.', '.', '.'),
})

TEXT_NODE = re.compile(r'(>)([^<>]*[^<>\s][^<>]*)(<)')
ATTR = re.compile(r'(aria-label|alt|title)="([^"]+)"')
HREF = re.compile(r'href="(pages/[^"#]+\.html)(#[^"]*)?"')
SRC = re.compile(r'(src|href)="((?:assets|js|css)/[^"]+)"')


def uebersetze(main, idx, fehlt):
    # Zusammengesetzte Stellen vorerst durch Marken ersetzen, damit der Einzeltext-Durchgang sie nicht anfasst
    for n, (de, tr) in enumerate(RAW):
        main = main.replace(de, f'§{n}§')

    def text(m):
        roh = m.group(2)
        key = roh.strip()
        if key in TEXTE:
            return m.group(1) + roh.replace(key, TEXTE[key][idx]) + m.group(3)
        if '§' not in key:
            fehlt.add(key)
        return m.group(0)

    def attr(m):
        key = m.group(2)
        if key in TEXTE:
            return f'{m.group(1)}="{TEXTE[key][idx]}"'
        return m.group(0)
    main = ATTR.sub(attr, TEXT_NODE.sub(text, main))
    for n, (de, tr) in enumerate(RAW):
        main = main.replace(f'§{n}§', tr[idx])
    return main


def links(main, sprache):
    uebersetzt = {p.name: p.read_text(encoding='utf-8') for p in (ROOT / sprache / 'pages').glob('*.html')}

    def seite(m):
        pfad, anker = m.group(1), m.group(2) or ''
        name = pfad.split('/')[-1]
        if pfad.count('/') == 1 and name in uebersetzt and (not anker or f'id="{anker[1:]}"' in uebersetzt[name]):
            return f'href="{pfad}{anker}"'
        return f'href="../{pfad}{anker}"'
    main = HREF.sub(seite, main)
    main = SRC.sub(lambda m: f'{m.group(1)}="../{m.group(2)}"', main)
    main = main.replace("url('assets/", "url('../assets/")
    main = main.replace('data-base=""', 'data-base="../"')
    return main


def skripte(html, sprache):
    """news.js (Aktuelles) wie auf der deutschen Startseite einbinden"""
    if 'js/seiten/news.js' not in html:
        html = html.replace('<script src="../js/seiten/start-v2.js"></script>', '<script src="../js/seiten/start-v2.js"></script>\n<script src="../js/seiten/news.js"></script>')
    return html


def main(argv):
    nur_pruefen = '--pruefen' in argv
    de = (ROOT / 'index.html').read_text(encoding='utf-8')
    vorlage = MAIN.search(de).group(2)
    ok = True
    for i, sprache in enumerate(SPRACHEN):
        datei = ROOT / sprache / 'index.html'
        alt = datei.read_text(encoding='utf-8')
        fehlt = set()
        neu_main = links(uebersetze(vorlage, i, fehlt), sprache)
        if fehlt:
            ok = False
            print(f'{sprache}: ohne Übersetzung: {sorted(fehlt)}')
        neu = skripte(MAIN.sub(lambda m: m.group(1) + neu_main + m.group(3), alt, count=1), sprache)
        if neu != alt:
            print(f'{sprache}/index.html: {"würde geändert" if nur_pruefen else "geschrieben"}')
            if not nur_pruefen:
                datei.write_text(neu, encoding='utf-8', newline='')
        else:
            print(f'{sprache}/index.html: unverändert')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
