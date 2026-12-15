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

`ui-browser.cjs` prüft zusätzlich Tabs mit Tastatur, Suche und Suchzustand,
Theme-Wechsel samt Systemmodus, Speicherung, gesperrten localStorage und alle
vier Paletten in hell/dunkel bei 1280 und 390 Pixel Breite. Optional ermöglicht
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
Listen nach Reload, Wiederherstellung der 131 Voreinstellungen, parallele
Änderungen in zwei Tabs, Schreibfehler und den Fall gesperrter IndexedDB.
Die übrigen Tests warten auf `data-stations-ready="true"`, bevor sie Sender
verwenden, da die Listen nun asynchron aus IndexedDB geladen werden.
Der Upgrade-Test von Datenbankversion 1 und 2 auf 3 prüft WFMU am Ende der House-Liste,
erhaltene eigene Sender, leere Genres, vorhandene WFMU-Einträge ohne Duplikate
und dauerhaftes Entfernen nach der einmaligen Ergänzung. Ein zeitversetzter Upload
(neuer Store mit alter Senderdatei) prüft, dass WFMU beim nächsten Laden mit aktuellen
Senderdaten ergänzt wird, ohne zwischenzeitlich angelegte Sender zu verlieren.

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
