# DNS-Einträge für die Website der Augustinerkirche

Hallo Michi, bitte diese Einträge anlegen. `SERVER` ist die Adresse des Webservers (A-Eintrag, bei IPv6 zusätzlich AAAA). Die habe ich nicht, bitte ergänzen.

## 1. Hauptseite

| Name | Typ | Ziel |
|---|---|---|
| `augustinerkirche.at` | A (und AAAA) | SERVER |
| `www.augustinerkirche.at` | CNAME | `augustinerkirche.at` |

## 2. Kurzadressen (Subdomains, leiten weiter)

| Name | Typ | Ziel | Weiterleitung auf |
|---|---|---|---|
| `kirchenmusik.augustinerkirche.at` | CNAME | `augustinerkirche.at` | `/pages/musik.html` |
| `hochamt.augustinerkirche.at` | CNAME | `augustinerkirche.at` | `/pages/hochamt.html` |
| `kalender.augustinerkirche.at` | CNAME | `augustinerkirche.at` | `/pages/kalender.html` |
| `augustiner.augustinerkirche.at` | CNAME | `augustinerkirche.at` | `/pages/augustiner.html` |
| `aspersdorf.augustinerkirche.at` | CNAME | `augustinerkirche.at` | `/pages/aspersdorf.html` |

## 3. Weitere Domains (nur Weiterleitung)

Je ein Eintrag für den Namen selbst (A auf SERVER) und für `www` (CNAME auf den Namen).

| Domain | leitet weiter auf |
|---|---|
| `augustinerkirche.wien` | `augustinerkirche.at` |
| `hochamt.at` | `hochamt.augustinerkirche.at` |
| `hochamt.wien` | `hochamt.augustinerkirche.at` |
| `kirchenmusik.wien` | `kirchenmusik.augustinerkirche.at` |
| `augustiner.at` | `augustiner.augustinerkirche.at` |
| `augustiner.wien` | `augustiner.augustinerkirche.at` |
| `aspersdorf.at` (auch `www.aspersdorf.at`) | `aspersdorf.augustinerkirche.at` |

## 4. Achtung bei `augustiner.at` und `aspersdorf.at`

Diese Domains haben aktuell eine bestehende Seite bzw. Unteradressen (`www.augustiner.at`, `augustinerkirche.augustiner.at`, `hochamt.augustiner.at`, `aspersdorf.augustiner.at`, E-Mail). Bitte vor dem Umstellen prüfen:

- Welche Unteradressen und E-Mail-Einträge (MX) hängen an der Domain? Die müssen erhalten bleiben oder bewusst umgezogen werden.
- Nur die Einträge für den Namen selbst und `www` ändern, nicht die ganze Zone.
- Ist `aspersdorf.at` bisher bei einem anderen Anbieter (Pfarre)? Dann klären, wer den DNS ändern darf.

## Hinweise

- Mit Cloudflare: Einträge proxied (orange Wolke). Für reine Weiterleitungsdomains reicht ein Eintrag auf eine Platzhalter-IP (z. B. `192.0.2.1`) plus eine Redirect-Regel.
- Ohne Cloudflare: ein Zertifikat (Let's Encrypt) mit allen Namen aus 1 bis 3.
- Die Weiterleitungen selbst (Abschnitt 2 und 3) richte ich in der Serverkonfiguration ein, sobald die Namen stehen.
- Die alten Adressen `augustinerkirche.augustiner.at`, `hochamt.augustiner.at` und `aspersdorf.augustiner.at` sollten eine Weile auf die neuen Adressen weiterleiten, damit alte Links und Plakate funktionieren.
