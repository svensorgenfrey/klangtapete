# RTA-Regressionstest

Voraussetzung: Node.js und Playwright mit installiertem Chromium bzw. WebKit.

```sh
npm install --no-save playwright
npx playwright install chromium webkit
node tests/rta-browser.cjs
BROWSER=webkit node tests/rta-browser.cjs
node tests/ui-browser.cjs
BROWSER=webkit node tests/ui-browser.cjs
node tests/equalizer-browser.cjs
BROWSER=webkit node tests/equalizer-browser.cjs
node tests/metadata-browser.cjs
BROWSER=webkit node tests/metadata-browser.cjs
node tests/metadata-php.cjs
node tests/rta-overload-browser.cjs
BROWSER=webkit node tests/rta-overload-browser.cjs
node tests/stations-browser.cjs
BROWSER=webkit node tests/stations-browser.cjs
node tests/africa-browser.cjs
BROWSER=webkit node tests/africa-browser.cjs
node tests/latin-america-browser.cjs
BROWSER=webkit node tests/latin-america-browser.cjs
node tests/india-browser.cjs
BROWSER=webkit node tests/india-browser.cjs
node tests/nahost-browser.cjs
BROWSER=webkit node tests/nahost-browser.cjs
```

`PLAYWRIGHT_MODULE` und `CHROMIUM_EXECUTABLE` können auf vorhandene Installationen
zeigen. Optional aktiviert `AAC_FIXTURE=/absoluter/pfad/stream.aac` zusätzlich
einen AAC-Test mit einem eigenen ADTS-Ausschnitt.

Der Test startet einen lokalen HTTP-Stream, der Codec-Frames absichtlich an
beliebigen Bytepositionen zerteilt. Er prüft echte RTA-Ausschläge, Lautstärke,
Pause/Fortsetzen, Abbruch während des Verbindungsaufbaus, schnelle Senderwechsel,
Stop, unterbrechungsfreie Tabwechsel (Klick, Tastatur und URL-Hash), Pause über
Tabwechsel hinweg und die Ersatzwiedergabe bei fehlenden CORS-Headern. Ein absichtlich nie
aufgelöstes erstes `resume()` prüft, dass ein neuer Aufruf im Tap trotzdem erfolgt.
Der Chromium-Lauf prüft sowohl den PCM-Weg mit Safari-User-Agent als auch den
bisherigen nativen Weg. Der WebKit-Lauf benutzt die tatsächliche WebKit-Engine.
Ein Test auf einem physischen iPad bleibt zusätzlich sinnvoll.

`ui-browser.cjs` prüft zusätzlich Tabs mit Tastatur, globale Suchtreffer aus
mehreren Kategorien, laufende Wiedergabe beim Wechsel zwischen Liste und
Suchergebnis, Bearbeiten aus der Suche,
Theme-Wechsel samt Systemmodus, Speicherung, gesperrten localStorage und alle
acht Kategorien in hell/dunkel bei 1280, 390 und 320 Pixel Breite. Es prüft dabei
identische Oberflächen und übereinstimmende Farben für Sendernamen, Tab-Titel
und Tab-Beschriftungen. Optional ermöglicht
`BASELINE_HTML=/absoluter/pfad/vorher.html` einen Bildvergleich mit einer
älteren, in sich vollständigen HTML-Datei (deren externe Dateien erreichbar sind).
Dabei sind maximal zwei RGB-Stufen Rundungsabweichung bei der Kantenglättung erlaubt.
Beide Tests verwenden denselben lokalen Server aus `test-server.cjs`.
Das Drei-Punkte-Menü wird auch bei 320 Pixel Breite auf Position, Beschriftungen,
Tastatur-/Escape-Bedienung, Schließen bei Außenklick und Fokus-Rückgabe geprüft.

`equalizer-browser.cjs` misst die tatsächliche Verstärkung/Absenkung aller
sieben Bänder mit `OfflineAudioContext` und prüft ±10 dB an den Bandmitten.
Zusätzlich werden Speicherung, Wiederherstellung und Zeigerwinkel, Maus und
Tastatur, Sender-/Tabwechsel, Pause/Fortsetzen, mobile Reglergeometrie,
Umschalten zwischen Neutralstellung und letzter EQ-Einstellung, gemerktes Profil
nach Reload/Senderwechsel, neue Profile nach Regleränderungen, unveränderte
neutrale Regler, fehlerhafte gespeicherte Werte, gesperrter Speicher und der
deaktivierte Equalizer bei Ersatzwiedergabe geprüft.
`EQ_SCREENSHOT=/absoluter/pfad/player.png` speichert eine mobile Vorschau.

`rta-overload-browser.cjs` speist bei laufendem Player gezielte Analyser-Werte
ein und prüft Überschreitung statt bloßer Vollaussteuerung, rote Balken in
allen sieben Bändern, Rückkehr zur normalen Farbe, die einsekündige Haltezeit
samt Erneuerung sowie getrennten Bandstatus, Pause und Stop.

`stations-browser.cjs` prüft die tatsächlichen IndexedDB-Datensätze, Anlegen,
Bearbeiten, Genrewechsel und Löschen einschließlich Abbrechen. Es testet die
Wiedergabe beim Bearbeiten, JSON-Download/-Import, ungültige Dateien, leere
Listen nach Reload, Wiederherstellung der 381 Voreinstellungen, parallele
Änderungen in zwei Tabs, Schreibfehler und den Fall gesperrter IndexedDB.
Die übrigen Tests warten auf `data-stations-ready="true"`, bevor sie Sender
verwenden, da die Listen nun asynchron aus IndexedDB geladen werden.
Der Upgrade-Test von Datenbankversion 1 und 2 auf 3 prüft WFMU am Ende der House-Liste,
erhaltene eigene Sender, leere Genres, vorhandene WFMU-Einträge ohne Duplikate
und dauerhaftes Entfernen nach der einmaligen Ergänzung. Ein zeitversetzter Upload
(neuer Store mit alter Senderdatei) prüft, dass WFMU beim nächsten Laden mit aktuellen
Senderdaten ergänzt wird, ohne zwischenzeitlich angelegte Sender zu verlieren.
Afrika, Lateinamerika, Indien und Marokko bis Türkei werden beim Upgrade ergänzt; gelöschte afrikanische Sender
bleiben nach erneutem Laden gelöscht. Die einmalige Bereinigung von Radio
Balafon und Chillhouse Live wird auch mit bestehenden Datenbanken der Versionen
1, 2 und 3 sowie mit verschobenen Sendereinträgen geprüft.
Der Firefox-Fall eines vorhandenen, aber mit `SecurityError` gesperrten
`BroadcastChannel` wird mit und ohne zusätzlichen Zugriff auf IndexedDB und
localStorage geprüft. Senderkarten und das Speichern für die laufende Sitzung
müssen dabei weiterhin funktionieren.

`africa-browser.cjs` vergleicht alle 40 aktiven afrikanischen Voreinstellungen und
Karten mit der Original-CSV (ohne den entfernten Sender Radio Balafon), einschließlich zitierter Semikolons in Beschreibungen
und Stream-Adressen. Zusätzlich prüft es regionale Überschriften und Zähler,
Suche nach Region, Stadt, Sprache und Musikprofil, das Ausblenden leerer Regionen,
Bearbeitung, Speicherung, JSON-Rundlauf, den Import älterer Sicherungen mit vier
Tabs und die unterbrechungsfreie Wiedergabe beim Wechsel aus dem Afrika-Tab.
Der Test prüft auch die Aktualisierung von alten Senderlisten und JSON-Sicherungen
für die entfernten Afrika-Voreinstellungen und die RTA-Analyse-Adressen von
Bantz Radio und CamerHits.

`latin-america-browser.cjs` vergleicht alle 82 Einträge mit der CSV einschließlich
Herkunft, Sprache, Musikprofil, Originaladresse, Quelle und Prüfstatus. Es prüft
Regionen und Zähler, Suche, mobile Sichtbarkeit des aktiven Tabs, Bearbeitung,
Speicherung und ältere JSON-Sicherungen mit vier bzw. fünf Tabs. Ein lokales
M3U- und ein HLS-Manifest mit dem eigenen CC0-MP3-Testsignal prüfen echte
decodierte Wiedergabe samt RTA, Pause, Stop und Tabwechseln.
Außerdem prüft der Test korrigierte Audioformate und Analyse-Adressen,
entfernte Standardstreams sowie den Erhalt eigener Adressen und Favoriten
nach einem Update oder JSON-Import.

`india-browser.cjs` vergleicht alle 55 Sender und ihre Herkunft, Sprache,
Beschreibung, Originaladresse, Quellen und Prüfangaben mit der CSV. Es prüft
Länderüberschriften und Zähler, Suche, mobile Sichtbarkeit des aktiven Tabs,
Regionsauswahl, Bearbeitung, mehrere Quellen und deren Einzelvalidierung,
Speicherung, ältere Sicherungen mit vier, fünf oder sechs Tabs, das dauerhafte
Entfernen eines Senders und die Wiedergabe über Tabwechsel hinweg. Der Test
prüft außerdem, dass alte Indien-Voreinstellungen aktualisiert und eigene
Stream-Adressen erhalten werden. Ein iPad-Browserprofil muss AAC-Segmente
sowie MPEG-TS mit AAC und MP3 als PCM an den RTA liefern. Die AAC- und
MPEG-TS-Dateien in `fixtures/` enthalten ausschließlich erzeugte Testtöne.

`nahost-browser.cjs` vergleicht alle 74 aktiven Sender und Karten mit der CSV, prüft
regionale Überschriften, Suche, das Entfernen von Radio Ava,
Bearbeitung, Speicherung, ältere Sicherungen und Wiedergabe beim Bereichswechsel.

## ICY-Metadaten

`metadata-browser.cjs` prüft Titelwechsel während hörbarer Wiedergabe,
sichere Textdarstellung, lange Titel bei 320 Pixel Breite, Pause/Fortsetzen,
Tab-/Senderwechsel, Stop und verspätete Antworten alter Sender. Die JSON-Antworten
werden gezielt simuliert; der Audioweg läuft mit dem lokalen Teststream.

`metadata-php.cjs` benötigt PHP (`PHP_BINARY` optional). Es prüft den echten
PHP-Endpunkt mit einem lokalen ICY-Testsender, UTF-8/Latin-1, fragmentierten
Blöcken, leeren Titeln, fehlenden ICY-Headern, HTTP-Fehlern und Weiterleitungen.
Die Produktionsprüfung öffentlicher Zieladressen wird separat geprüft; nur
die temporäre Testkopie erlaubt den lokalen Upstream. `PHP_CURL_MODULE=/pfad/curl.so`
aktiviert zusätzlich zum `fopen`-Weg einen separaten cURL-Durchlauf.

## WALM-Proxy

```sh
node tests/walm-proxy.cjs
BROWSER=webkit node tests/walm-proxy.cjs
```

Hierfür wird zusätzlich PHP benötigt (`PHP_BINARY` kann eine vorhandene
CLI-Laufzeit auswählen). Der Test startet einen echten PHP-Server und prüft
den Proxy mit einem lokalen MP3-Upstream ohne CORS-Freigabe. Nur eine temporäre
Testkopie des PHP-Endpunkts bekommt diese Upstream-Adresse. Der ausgelieferte
Endpunkt bleibt auf WALM 2 HD festgelegt.

Geprüft werden RTA-Pegel mit unverändertem WALM-Sendereintrag, Stop/Pause,
HTTP-Fehler, erlaubte Request-Methode und hörbare Ersatzwiedergabe über die
Originaladresse bei Proxy-Ausfall. `PHP_CURL_MODULE=/pfad/curl.so` aktiviert
zusätzlich zum `fopen`-Weg einen separaten Durchlauf mit PHP-cURL.

`fixtures/tones.mp3` enthält einen selbst erzeugten, einsekündigen Testton aus
110, 1000 und 5000 Hz (mono, 44,1 kHz, 64 kbit/s), mit lamejs 1.2.1 kodiert.
Dieser Testton steht unter CC0; er enthält keine Aufnahme fremder Musik.
