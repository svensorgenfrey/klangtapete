# Klangtapete

Radioplayer für Klassik, House, Salsa und Jazz. Kein Build-Schritt erforderlich.
Für die RTA-Analyse von WALM 2 HD und die ICY-Titelanzeige wird PHP auf dem Webspace benötigt.

Zum lokalen Starten im Projektordner:

```sh
python3 -m http.server 8000
```

Anschließend `http://localhost:8000/index.html` öffnen.
Für PHP-Funktionen stattdessen einen PHP-Server verwenden. Unter Linux/macOS
erlaubt `PHP_CLI_SERVER_WORKERS=4 php -S localhost:8000` gleichzeitige Audio- und Titelabrufe.

Auf der Website `index.html`, `musik.css`, `favicon.svg`, `favicon.ico`, alle JavaScript-Dateien im Projektstamm
und `vendor/` sowie alle PHP-Dateien im Projektstamm zusammen in den Ordner `/klangtapete/` hochladen. Die separate
`musik.html` gehört ins Hauptverzeichnis der Website: Sie leitet sofort auf
`/klangtapete/index.html` weiter und enthält zusätzlich einen anklickbaren Link.
Der Ordner `tests/` wird für den Betrieb nicht benötigt.

## Dateien

| Datei | Aufgabe |
| --- | --- |
| `index.html` | Seitenstruktur und zugängliche Bedienelemente unter `/klangtapete/` |
| `musik.html` | Weiterleitung vom Hauptverzeichnis auf `/klangtapete/index.html` |
| `musik.css` | Layout, responsive Darstellung und Farbpaletten |
| `favicon.svg`, `favicon.ico` | Stilisierter dreibandiger RTA als Tab-Symbol |
| `groups.js` | Reihenfolge, Beschriftungen und Zählertexte der Musikrichtungen |
| `stations.js` | Die 131 Sender mit Beschreibungen, Tags und Stream-URLs |
| `station-store.js` | IndexedDB, Initiallisten, validierte und atomare Änderungen |
| `station-manager.js` | Senderformular, Importmenü, JSON-Export und Wiederherstellung |
| `theme.js` | Theme, gespeicherter Start-Tab und Theme-Schalter |
| `app.js` | Senderkarten, Suche, Tabs und animierte Farbwechsel |
| `player.js` | Wiedergabestatus, Pause/Stop, Lautstärke, RTA und Ersatzwege |
| `equalizer.js` | Siebenband-Equalizer, Drehregler, Audiofilter und gespeicherte Pegel |
| `stream-metadata.js` | ICY-Titelanzeige und abbrechbare Aktualisierung passend zum Playerstatus |
| `stream-metadata.php`, `metadata-reader.php` | Begrenzter serverseitiger ICY-Abruf und Parser |
| `radio-stream.js` | Direkte MP3-/AAC-Decodierung für WebKit |
| `walm-stream.php` | Fester WALM-2-Proxy für Audioanalyse über die eigene Website |
| `vendor/` | Lokal gespeicherter MP3-Decoder und Lizenzhinweise |

`groups.js` und `theme.js` laufen im Kopf des Dokuments, damit das gespeicherte
Theme vor dem ersten Paint gilt. Die übrigen Skripte laden mit `defer` in der
angegebenen Reihenfolge und initialisieren sich nach dem Aufbau des Dokuments.
Klassische Skripte halten die Anwendung ohne Bundler nutzbar.

## Eigene Senderlisten

Im Drei-Punkte-Menü neben dem Hell-/Dunkel-Umschalter liegen „Sender hinzufügen“,
„Sender exportieren“ und „Sender importieren“. „Sender hinzufügen“ legt einen Sender im gerade geöffneten Genre an. Über
„Bearbeiten“ an einer Senderkarte lassen sich Name, Genre, Stream-Adresse,
Audioformat, Land, Website, Stichwörter und Beschreibung ändern. Im selben
Dialog kann der Sender nach Bestätigung gelöscht werden. Ein geändertes Genre
verschiebt den Sender in den entsprechenden Tab.

Die Listen liegen in IndexedDB: Datenbank `klangtapete`, Version 3, Object Store
`stationLists`, je ein Datensatz pro Genre. Die 131 Einträge aus `stations.js`
initialisieren einen neuen Browser; später zählen die gespeicherten Listen.
Auch absichtlich leere Listen bleiben nach einem Neustart leer. Jede Änderung
wird erst nach Abschluss der Schreibtransaktion angezeigt. Bei gesperrtem
IndexedDB bleibt eine Sitzungsliste nutzbar und ein Hinweis auf die fehlende
dauerhafte Speicherung sichtbar. Änderungen in anderen Tabs werden synchronisiert.

WFMU steht als letzter voreingestellter Sender im House-Tab. Er wird einmalig
auch bestehenden House-Listen angehängt, einschließlich Version-2-Datenbanken,
bei denen der ursprüngliche Upload keine Ergänzung ausgelöst hatte.
Vorhandene WFMU-Einträge und eigene Änderungen bleiben erhalten. Die erfolgreiche
Ergänzung wird im zusätzlichen Object Store `defaultUpdates` atomar quittiert.
Solange eine alte `stations.js` ohne WFMU geladen wird, bleibt die Ergänzung offen
und wird beim nächsten Laden mit aktuellen Senderdaten nachgeholt. Datenbankversion
und Einspielen neuer Sender sind damit unabhängig. Wer WFMU nach dieser Reparatur
entfernt, bekommt ihn beim Neuladen nicht erneut hinzugefügt.
Der WFMU-Stream beschränkt die CORS-Freigabe; er spielt über den Ersatzweg ohne RTA/EQ.

„Sender exportieren“ sichert alle vier Genres in `klangtapete-sender.json`.
Das Menü „Sender importieren“ bietet „JSON-Datei auswählen“ und „Voreingestellte
Sender wiederherstellen“. Vor dem Ersetzen werden die importierten Anzahlen
bzw. die Wiederherstellung aller 131 ursprünglichen Sender bestätigt. Beide
Vorgänge ersetzen die Listen gemeinsam in einer Transaktion und behalten die
Equalizereinstellungen. Ungültige Dateien verändern keine gespeicherten Daten.

Das Exportformat lautet:

```json
{
  "format": "klangtapete-stations",
  "version": 1,
  "genres": { "klassik": [], "house": [], "salsa": [], "jazz": [] }
}
```

Sender enthalten eine stabile `id`, `name`, `url`, `type` (`mp3`/`aac`) und
optional `country`, `note`, `tags`, `site`, `strict` und `analysisUrl`.
Alle vier Genre-Arrays müssen vorhanden sein. Erlaubt sind bis zu 2000 Sender
und maximal 5 MB JSON. Stream-/Website-Adressen müssen HTTP(S) ohne eingebettete
Zugangsdaten verwenden. Fehlende IDs werden beim Import erzeugt; doppelte IDs
sind ungültig. Der WALM-Eintrag behält seine lokale Analyse-Adresse beim Export.

Das Bearbeiten anderer Sender unterbricht die Wiedergabe nicht. Beim Umbenennen
eines laufenden Senders aktualisiert sich der Player. Wird seine Stream-Adresse
oder sein Audioformat geändert oder wird er entfernt, stoppt die Wiedergabe.

Beim Wechsel der Musikrichtungen spielt der gewählte Sender weiter. Der
gemeinsame Player bleibt sichtbar; Pause und Stop funktionieren in jedem Tab.
Erst die Auswahl eines anderen Senders wechselt die Wiedergabe. Auch eine
bereits pausierte Wiedergabe bleibt beim Tabwechsel pausiert.

## Aktueller Titel

Die Zeile neben „Neutral“ zeigt den `StreamTitle` aus den ICY-Daten des laufenden
Senders. PHP fragt dafür mit `Icy-MetaData: 1` einen kurzen Streamausschnitt ab,
liest die Metadaten nach dem vom Sender gelieferten `icy-metaint` und schließt
die Verbindung. Audio und Titelabruf bleiben getrennt; die Audioverbindung und
die WebKit-Analyse werden dadurch nicht verändert. Metadaten werden alle
20 Sekunden abgefragt, bei fehlenden Angaben oder Fehlern alle 60 Sekunden.
Die tatsächliche Anzeige kann entsprechend gegenüber dem gepufferten Ton abweichen.

Beim Pausieren und Stoppen werden Titelabrufe abgebrochen, beim Fortsetzen neu
gestartet. Senderwechsel löschen den alten Titel sofort; verspätete Antworten
werden ignoriert. Ohne ICY-Angaben erscheint „Keine Titelinformationen verfügbar.“
Lange Titel werden optisch gekürzt und bleiben über den Tooltip vollständig lesbar.
Sendername und Neutral-Umschalter bleiben sichtbar. Die ursprüngliche EQ-Beschriftung
entfällt; der Regelbereich beträgt weiterhin −10 bis +10 dB.

Der Titelabruf benötigt PHP mit cURL oder `allow_url_fopen` und ausgehenden
Verbindungen zu den Streamhosts. Er unterstützt MP3- und AAC-Streams mit ICY,
UTF-8 sowie ältere Latin-1-Titel. Es werden nur öffentliche HTTP(S)-Ziele
zugelassen, auch nach Weiterleitungen. Die geprüfte IP wird für die Verbindung
festgehalten. Laufzeit, gelesene Daten und Weiterleitungen sind begrenzt;
der Endpunkt liefert ausschließlich JSON-Titelinformationen, kein Audio.
Ohne PHP bleibt die Audiowiedergabe nutzbar, die Titelanzeige aber ohne Angaben.

## Equalizer

Unter jedem RTA-Band sitzt ein Drehregler für −10 bis +10 dB in 0,1-dB-Schritten.
Nach oben/rechts ziehen hebt das Band an, nach unten/links senkt es ab.
Die Regler sind auch per Pfeiltasten bedienbar; Pos1/Ende wählen −10/+10 dB.
Ein Doppelklick setzt ein Band auf 0 dB. „Neutral“ schaltet zwischen der letzten
EQ-Einstellung und 0 dB auf allen sieben Bändern um. Der aktive neutrale Modus
wird hervorgehoben. Erneutes Klicken stellt die gemerkte Einstellung wieder her.
Wer im neutralen Modus einen Regler verändert, erstellt damit eine neue
EQ-Einstellung. Reines Antippen ohne Wertänderung verwirft die gemerkten Werte nicht.

Die Werte werden unter `music-equalizer-v1` im lokalen Browserspeicher abgelegt.
Beim Laden, vor jeder Wiedergabe und beim Fortsetzen werden sie übernommen;
Zeigerstellung und dB-Anzeige entsprechen immer den geladenen Werten.
Neutralzustand und letzte EQ-Einstellung werden ebenfalls gespeichert, sodass
der Umschalter auch nach einem Neustart oder Senderwechsel funktioniert.
Bereits gespeicherte Einstellungen aus dem früheren ±3-/±6-dB-Bereich behalten
ihre dB-Werte; die Zeiger nutzen die neue Skala von −135 bis +135 Grad.
Ein gesperrter Speicher verhindert die Bedienung nicht, erlaubt aber nur Werte
für die laufende Sitzung. Andere geöffnete Player-Tabs übernehmen Änderungen
über das `storage`-Ereignis.

Sieben hintereinandergeschaltete Peaking-Filter verwenden die geometrischen
Mitten und Breiten der angezeigten Frequenzbereiche. RTA und Regler benutzen
dieselbe Banddefinition. Native Audioelemente und der WebKit-PCM-Decoder führen
ihr Signal zuerst durch diese Filter und anschließend durch den RTA.
Bei der Ersatzwiedergabe ohne Web-Audio-Verarbeitung sind die Regler deaktiviert;
die gespeicherten Werte bleiben erhalten und gelten beim nächsten geeigneten Sender.

Überschreitet ein Band den darstellbaren RTA-Maximalpegel, erscheint sein Balken
rot. Jede weitere Überschreitung erneuert die Haltezeit von einer Sekunde.
Erst nach dieser Zeit und bei einem Pegel unter dem Maximum kehrt die normale
Farbe zurück. Stop oder ein Senderwechsel setzt die Überlaufanzeige zurück.

## Wartung

Voreingestellte Sender in `stations.js` bearbeiten. Bereits gespeicherte lokale
Listen ändern sich dadurch nicht automatisch; dafür das Importmenü verwenden.
`type` ist `mp3` oder `aac`; `site` ist ein
optionaler Link zur Senderwebsite. Bei Klassik kennzeichnet `strict: false`
einen Sender im aufklappbaren Bereich mit Moderation. Suche und Zähler entstehen
aus diesen Daten. Neue Musikrichtungen benötigen zusätzlich HTML-Panel und Tab,
einen Eintrag in `groups.js` und eine Farbpalette in `musik.css`.

WALM 2 HD hat zusätzlich `analysisUrl: "walm-stream.php"`. Diese Adresse dient
der Wiedergabe mit RTA; `url` bleibt die ursprüngliche Senderadresse für den
Ersatzweg ohne Analyse. Der Proxy stellt den MP3-Stream über dieselbe Website
bereit, weil der ursprüngliche Host im Player wegen fehlender CORS-Freigabe
von der direkten Analyse ausgenommen ist. Es wird nur der feste WALM-2-Stream
weitergereicht, ohne Audiodateien auf dem Server zu speichern.

PHP benötigt entweder cURL oder aktiviertes `allow_url_fopen` mit HTTPS-Support.
Ausgehende HTTPS-Verbindungen zu `icecast.walmradio.com:8443` müssen möglich sein.
Wenn der Proxy fehlt oder fehlschlägt, verwendet der Player automatisch wieder
die ursprüngliche Adresse. Dann bleibt der Ton verfügbar, der RTA aber ohne Pegel.
Der Proxy benötigt während der Wiedergabe eine laufende PHP-Verbindung pro Hörer.

`equalizer.js` lädt vor `player.js` und stellt dessen Filtereingang bereit.
`player.js` stellt der Oberfläche `RadioPlayer.toggle(card)`, `stop()`,
`reconcileStations(groups)` und `rebindCard(card)` bereit. Die beiden letzten
Methoden gleichen Listenänderungen mit dem laufenden Sender ab. AudioContext
und Wiedergabestatus bleiben intern.
Die WebKit-Ersatzwiedergabe und ihre Grenzen sind in [vendor/README.md](vendor/README.md)
beschrieben. Browsertests stehen unter [tests/README.md](tests/README.md).

## Bereinigung

- Ungenutzte Styles für `.site-nav`, `.crosslink` und zusätzliche Footer-Absätze
  entfernt; wirkungslose Verweise auf das undefinierte `--shadow` entfernt.
- Identische Steuerfarben zusammengefasst; ungenutztes `--player-ink-soft` und
  unnötige CSS-Weiterleitungen entfernt.
- Doppelte Theme-Initialisierung durch gemeinsame Funktionen ersetzt; die
  Gruppenreihenfolge stammt nun an beiden Stellen aus `groups.js`.
- Ungelesene Metadaten `title` und den nur geschriebenen Player-Gruppenstatus
  entfernt. Die zugehörigen Überschriften bleiben im HTML.
- Lautstärke, Freigabe der Audioressourcen, Ersatzwiedergabe und Fehlermeldungen
  vereinheitlicht. Ein einzelner Log-Aufruf ersetzt einen reinen Wrapper.
- Das vorhandene Stop-Symbol in Senderkarten tatsächlich eingebunden; zuvor
  wurde sein Code nie aufgerufen und beim Abspielen verschwand das Play-Symbol.

Sender und ursprüngliche Stream-URLs wurden bei der Aufteilung nicht verändert.
Die verschiedenen Audiowege und die wiederholten `resume()`-Versuche sind
weiterhin erforderlich: Sie behandeln CORS-Einschränkungen, WebKit und
unterbrochene Audiokontexte.
