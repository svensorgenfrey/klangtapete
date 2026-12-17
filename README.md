# Klangtapete

Klangtapete bringt Internetradio direkt in den Browser: Sender für Klassik,
House, Salsa, Jazz, Afrika, Lateinamerika, Indien und Marokko bis Pakistan, eine durchsuchbare Auswahl und ein gemeinsamer Player
mit Frequenzanzeige und Equalizer. Die App funktioniert auf Desktop, Tablet
und Smartphone, ohne Anmeldung und ohne Build-Schritt.

[**Klangtapete öffnen**](https://sorgenfrey.de/klangtapete/)

![Klangtapete im Material Design mit dem Bereich Marokko bis Pakistan und regionalen Überschriften](docs/klangtapete.png)

## Sender finden und verwalten

- Über das Pull-down-Menü zwischen den acht Kategorien wechseln und nach Sender, Herkunft oder Stichwort suchen.
- Im Afrika-Tab 45 Sender aus der CSV entdecken, gegliedert nach Westafrika,
  Zentralafrika, Ostafrika und Südlichem Afrika. Herkunft und Musikprofil stehen
  auf den Karten; Regionen und Sprachen lassen sich ebenfalls durchsuchen.
- Im Lateinamerika-Tab 84 Sender aus der CSV entdecken, gegliedert nach Mexiko,
  Mittelamerika, Südamerika und Karibik. Die Karten zeigen ebenfalls Herkunft
  und Kurzbeschreibung; Stadtangaben erscheinen, soweit die CSV sie enthält.
- Im Indien-Tab 58 Sender aus der CSV entdecken, gegliedert nach Indien
  (36 Sender), Pakistan (9) und Bangladesch (13). Die Karten zeigen Herkunft
  und Kurzbeschreibung; auch nach Sprachen lässt sich suchen.
- Im Bereich „Marokko bis Pakistan“ 74 abspielbare Sender aus der CSV entdecken, gegliedert
  nach Maghreb, Niltal, Levante, Irak, Arabischer Halbinsel und Golf sowie Türkei.
  Herkunft und Kurzbeschreibung erscheinen auf jeder Karte.
- Sender hinzufügen, bearbeiten, einem anderen Genre zuordnen oder löschen.
- Eigene Senderlisten im Browser speichern: Die App verwendet dafür IndexedDB.
- Alle Listen über das Drei-Punkte-Menü als JSON exportieren und wieder importieren.
- Im Importmenü die voreingestellten Sender wiederherstellen.
- Zwischen hellem und dunklem Design wechseln; die Auswahl wird gespeichert.

Alle Tabs verwenden dieselben Material-Design-Oberflächen. Sendernamen,
Menüeinträge und Kategorieüberschriften haben je Kategorie dieselbe dezente Farbe. Der gemeinsame Player behält
beim Tabwechsel sein Design.
Afrika verwendet Rot, Lateinamerika ein auf hellen Flächen dunkleres Gelb
und im dunklen Modus einen hellen Gelbton.
Indien verwendet Safran, Marokko bis Pakistan Türkis, Klassik Graphit,
House Violett, Salsa Grün und Jazz Blau.

Die afrikanischen Voreinstellungen stammen aus
[Afrikanische-Radiosender.csv](data/Afrikanische-Radiosender.csv). Stadtangaben
erscheinen, soweit sie in der CSV enthalten sind. Beim Update wird der neue
Afrika-Tab ergänzt, während vorhandene Senderlisten und eigene Änderungen
erhalten bleiben. Ältere JSON-Sicherungen mit vier Tabs lassen die aktuelle
Afrika-Liste bestehen. Die bei der Streamprüfung nicht erreichbaren Sender
Radio Balafon und Chillhouse Live wurden aus den Voreinstellungen entfernt
und werden beim nächsten Laden einmalig auch aus gespeicherten Listen entfernt.
Bereits vom Nutzer reparierte Stream-Adressen bleiben dabei erhalten.

Die lateinamerikanischen Voreinstellungen stammen aus
[Mittel-und-Suedamerika-Radiosender.csv](data/Mittel-und-Suedamerika-Radiosender.csv).
Der neue Tab wird beim Update zusätzlich angelegt. Sicherungen aus Versionen
mit vier oder fünf Tabs behalten die aktuellen regionalen Listen, die sie noch
nicht enthalten. Quellen- und Prüfstatusangaben aus der CSV bleiben im JSON-Export
erhalten.

Der [Prüfbericht der 84 neuen Adressen](docs/stream-check-lateinamerika-2026-12-16.md)
dokumentiert auch die vier aktuell auffälligen Einträge. Alle CSV-Einträge
bleiben in der Auswahl erhalten.

Die Voreinstellungen des Indien-Tabs stammen aus
[Indien-Pakistan-und-Bangladesch-Radiosender.csv](data/Indien-Pakistan-und-Bangladesch-Radiosender.csv).
Auch dieser Tab wird zu vorhandenen Listen ergänzt. Sicherungen aus Versionen
mit vier, fünf oder sechs Tabs behalten regionale Listen, die sie noch nicht
enthalten. Mehrere Quellen pro Sender und die ursprünglichen Prüfangaben
bleiben beim Bearbeiten und Export erhalten.

Die 74 Voreinstellungen von „Marokko bis Pakistan“ stammen aus
[Naher-und-Mittlerer-Osten-Radiosender.csv](data/Naher-und-Mittlerer-Osten-Radiosender.csv).
Der Bereich wird zu bestehenden Listen ergänzt; ältere Sicherungen behalten
diese Liste. Die CSV enthält keine pakistanischen Sender; diese stehen bereits
im Bereich Indien. Der laut CSV nicht abspielbare Sender Radio Ava wurde aus den Voreinstellungen
und einmalig aus gespeicherten Listen entfernt. Reparierte Stream-Adressen bleiben erhalten.
Details stehen im [Recherchebericht](docs/nahost-radio-recherche-2026-12-16.md).

Die Ergebnisse der Prüfung aller 177 Stream-Adressen vom 16. Dezember 2026
stehen im [Stream-Prüfbericht](docs/stream-check-2026-12-16.md), einschließlich
der Einschränkungen einzelner HTTP-Streams auf HTTPS-Seiten.

Die Senderlisten gehören zum jeweiligen Browser und zur Website-Adresse.
Ein anderer Browser oder ein anderes Gerät hat eine eigene Liste. Ein
JSON-Export dient als Sicherung und zum Übertragen auf andere Geräte.
Beim Wiederherstellen der Voreinstellungen werden eigene Listen ersetzt;
der Player fragt vorher nach einer Bestätigung.

## Der Player

![Player mit aktuellem Titel, Lautstärke, Pause, Stop, sieben RTA-Bändern und EQ-Drehreglern](docs/player.png)

Der gemeinsame Player bleibt sichtbar, während du zwischen den Genre-Tabs
wechselst. Der gewählte Sender spielt dabei weiter, bis du ihn pausierst,
stoppst oder einen anderen Sender auswählst.

- **Wiedergabe:** Play, Pause, Fortsetzen, Stop und ein Lautstärkeregler.
- **Playlist-Sender:** M3U-Adressen werden aufgelöst. HLS-Sender spielen in Safari
  nativ und in anderen unterstützten Browsern über das lokal mitgelieferte HLS.js.
  Die Bibliothek wird erst beim Start eines HLS-Senders geladen.
- **Aktueller Titel:** Anzeige der ICY-Metadaten des Senders mit automatischer
  Aktualisierung. Ohne Angaben erscheint ein entsprechender Hinweis.
- **RTA:** Sieben Balken zeigen die Pegel der Frequenzbereiche von 20 Hz bis
  16 kHz. Bei Überschreitung des Anzeigebereichs bleibt der betroffene Balken
  mindestens eine Sekunde rot.
- **Equalizer:** Jedes Band lässt sich mit einem Drehregler um bis zu 10 dB
  anheben oder absenken. Ziehen nach oben oder rechts hebt an, nach unten
  oder links senkt ab. Pfeiltasten funktionieren ebenfalls; ein Doppelklick
  setzt das einzelne Band auf 0 dB.
- **Neutral-Umschalter:** Ein Klick setzt alle Bänder auf 0 dB, der nächste
  stellt die letzte EQ-Kurve wieder her. Reglerwerte und Neutralmodus werden
  im Browser gespeichert und beim nächsten Abspielen wieder geladen.

RTA und Equalizer benötigen einen analysierbaren Stream. Verhindert ein
Sender dies durch seine CORS-Einstellungen, verwendet Klangtapete die
Ersatzwiedergabe und deaktiviert die Klangregler. Das betrifft derzeit zum
Beispiel WFMU. Für WALM 2 HD ist ein eigener PHP-Stream-Proxy enthalten.
Browser und Betriebssystem können die Wiedergabe im Hintergrund oder bei
gesperrtem Gerät unterbrechen.

## Voraussetzungen

Du brauchst eine Internetverbindung und einen aktuellen Browser mit
HTML5-Audio und Web Audio. Für dauerhaft gespeicherte Senderlisten und
EQ-Werte müssen IndexedDB und lokaler Browserspeicher verfügbar sein.

Für den vollständigen Funktionsumfang wird **PHP mit cURL oder aktiviertem
`allow_url_fopen` und HTTPS-Unterstützung** benötigt. PHP übernimmt die
ICY-Titelabfrage und den WALM-Proxy. Der Server muss DNS auflösen und die
Streamserver über HTTP/HTTPS erreichen können; WALM verwendet Port 8443.

Node.js, npm, Composer und eine serverseitige Datenbank sind für den Betrieb
nicht erforderlich. Die JavaScript-Dateien und der Decoder im Ordner
`vendor/` werden direkt ausgeliefert.

### Lokal starten

Das Repository herunterladen oder klonen und PHP installieren. Anschließend
im Projektordner unter Linux oder macOS starten:

```sh
git clone https://github.com/svensorgenfrey/klangtapete.git
cd klangtapete
PHP_CLI_SERVER_WORKERS=4 php -S localhost:8000
```

Dann [http://localhost:8000/index.html](http://localhost:8000/index.html) öffnen
und bei einem Sender auf **Play** klicken. Die mehreren PHP-Worker erlauben
Audio-Proxy und Titelabfragen gleichzeitig. Unter Windows einen lokalen
Webserver mit PHP und mehreren gleichzeitigen Anfragen verwenden; die
Worker-Option des eingebauten PHP-Servers wird dort nicht unterstützt.

Zum Ausprobieren der Oberfläche und der direkten Audiowiedergabe reicht
auch ein statischer HTTP-Server, zum Beispiel:

```sh
python3 -m http.server 8000
```

Dabei fehlen die PHP-Titelabfrage und der WALM-Proxy. Die App über
`http://localhost` aufrufen; das direkte Öffnen von `index.html` als Datei
ist kein geeigneter Startweg für alle Funktionen.

### Auf dem Webserver installieren

1. Einen Webspace mit **HTTPS und PHP** bereitstellen. Gleichzeitige
   PHP-Anfragen und ausgehende Verbindungen zu den Streamservern müssen
   erlaubt sein. Der WALM-Proxy hält während der Wiedergabe eine
   PHP-Verbindung pro Hörer offen.
2. Einen Ordner wie `/klangtapete/` anlegen und diese Dateien gemeinsam
   hochladen: `index.html`, `musik.css`, `favicon.svg`, `favicon.ico`, alle
   `.js`- und `.php`-Dateien aus dem Projektstamm sowie den gesamten Ordner
   `vendor/` einschließlich seiner Lizenzdateien.
3. `https://deine-domain.de/klangtapete/` öffnen und die Wiedergabe starten.
   Für die Installation in einem anderen Ordner funktionieren die relativen
   Verweise innerhalb der App ebenfalls.
4. Optional `musik.html` ins Hauptverzeichnis der Website legen. Sie leitet
   auf `/klangtapete/index.html` weiter. Bei einem anderen Zielordner die
   Weiterleitung in dieser Datei entsprechend anpassen.

Bei Updates zusammengehörige HTML-, JavaScript- und PHP-Dateien gemeinsam
ersetzen und die Seite anschließend neu laden. Sender- und EQ-Einstellungen
bleiben im Browser gespeichert. Für eine Sicherung der eigenen Senderlisten
vorher den JSON-Export verwenden.

## Verwendung auf eigene Gefahr

**Die Verwendung von Klangtapete erfolgt auf eigene Gefahr.** Die Software
wird ohne Gewähr bereitgestellt. Es gibt keine Zusage für die Verfügbarkeit
einzelner Sender, korrekte Titelangaben oder fehlerfreien Betrieb.
Der Gewährleistungs- und Haftungsausschluss steht in der [MIT-Lizenz](LICENSE).

## Lizenz und Projektpflege

Der eigene Quellcode von Klangtapete steht unter der **[MIT-Lizenz](LICENSE)**.
Mitgelieferte Fremdkomponenten haben eigene Lizenzbedingungen, insbesondere
der MP3-Decoder und die enthaltene libmpg123. Die zugehörigen Hinweise und
Lizenztexte stehen in [vendor/README.md](vendor/README.md).
Die App-Lizenz umfasst keine Rechte an den Inhalten der Radiosender.

Das öffentliche Repository wird von [Sven Sorgenfrey](https://github.com/svensorgenfrey)
gepflegt. Schreibzugriff, Pull Requests und Merges in dieses Repository sind
auf den Eigentümer beschränkt. Die MIT-Lizenz erlaubt weiterhin, eigene
Kopien und Forks zu verwenden und zu verändern.

Hinweise zu Entwicklung und Browsertests stehen in [tests/README.md](tests/README.md).
