# Radiosender aus Indien, Pakistan und Bangladesch

Stand: 16.12.2026, 21:22 Uhr (Europe/Berlin, MEZ).

CSV: [Indien-Pakistan-und-Bangladesch-Radiosender.csv](../data/Indien-Pakistan-und-Bangladesch-Radiosender.csv).

## Auswahl

58 Sender mit regionalem Musikbezug. Die Regionen entsprechen den drei Herkunftsländern. Musik-, Kultur- und Unterhaltungsprogramme mit Moderation oder Nachrichten sind entsprechend beschrieben. Reine Nachrichten- und Rezitationskanäle sowie eindeutig außerhalb der drei Länder beheimatete Diaspora-Sender wurden nicht ausgewählt.

| Region | Sender |
| --- | ---: |
| Indien | 36 |
| Pakistan | 9 |
| Bangladesch | 13 |

## Format und Quellen

- Gleiche acht Spalten wie die bisherige Lateinamerika-CSV: Region, Sender, Herkunft, Sprache, Musikprofil, Streaming-URL, Deutschland-Prüfung, Quelle.
- UTF-8 mit BOM, Semikolon als Trennzeichen und CRLF-Zeilenenden. Semikolons innerhalb von Zellen sind korrekt zitiert.
- Herkunft enthält Stadt und Land, soweit die Stadt belegt ist; sonst nur das Land. Nicht belegte Sprachen stehen als „Unklar“.
- Quellen je Zeile: Senderseite, soweit vorhanden, und der genaue Datensatz im öffentlichen Radio-Browser-Verzeichnis; bei besonderen Angaben zusätzliche Fundstelle.
- Verzeichnisdaten wurden mit Programm- und Senderseiten abgeglichen, unter anderem Prasar Bharati/WAVES, NammRadio, Mera FM, Radio Foorti, Mellow Bangla und Mohabbat Radio.
- Für Zeno-Sender wurden kurzlebige, tokenhaltige Weiterleitungsadressen durch ihre dauerhaften Zeno-Einstiegsadressen ersetzt und diese erneut geprüft. Bei AIR Raagam wurde eine im Verzeichnis belegte, abspielbare HLS-Medienplaylist gewählt.

## Was geprüft wurde

1. 72 ausgewählte Kandidaten aus aktuellen Verzeichnisdaten für Indien, Pakistan und Bangladesch recherchiert und auf doppelte Stream-Adressen geprüft.
2. Die Kandidaten mit begrenzten HTTP-GETs auf Statuscode, Inhalt und erkennbare Audiodaten bzw. Playlists geprüft. Zertifikatsprüfung aktiv; Netzwerkzeitlimit 12 Sekunden je Socketoperation.
3. Alle 72 Kandidaten stumm in Chromium abgespielt, HLS über die bereits im Projekt enthaltene Playlist-Unterstützung. Erfolg erforderte fortschreitende decodierte Abspielzeit über 0,2 Sekunden; Zeitlimit 18 Sekunden.
4. Die 61 dabei erfolgreichen Adressen erneut aus einer HTTPS-Testseite geprüft. Die Testseite und App-Dateien wurden nur lokal im Testbrowser bereitgestellt; die veröffentlichte Website wurde nicht verändert. 58 dieser Adressen spielten auch im HTTPS-Kontext.
5. Vier durch Verzeichnis oder HLS-Manifest belegte Alternativen erneut im HTTPS-Kontext geprüft. AIR Raagam spielte mit der alternativen Adresse und wurde aufgenommen.
6. Radio Risham Punjabi trotz funktionierender Wiedergabe wegen widersprüchlicher Herkunftsangaben ausgelassen. Daraus ergeben sich die 58 CSV-Einträge.

**Deutschland-Prüfung:** Ein erfolgreicher Streamabruf und eine HTTPS-Browserwiedergabe wurden nachgewiesen. Der physische Prüfstandort wurde nicht als Deutschland verifiziert. Eine Zusage zur Erreichbarkeit aus Deutschland wird deshalb weder in der CSV noch in diesem Bericht gemacht.

Die Prüfung ist eine Momentaufnahme. Sie bestätigt decodierbare Wiedergabe, nicht den Inhalt eines vollständigen Tagesprogramms, die Verfügbarkeit auf jedem Gerät oder dauerhafte Erreichbarkeit.

## Nicht aufgenommene Kandidaten

| Sender | Land | Befund |
| --- | --- | --- |
| Radio Risham Punjabi | Indien | Widersprüchliche Herkunft: Verzeichnisse nennen Indien, ein anderes Brampton in Kanada. Ohne eindeutige Zuordnung nicht aufgenommen. |
| Ilayaraja Radio | Indien | Keine bestätigte decodierte Wiedergabe innerhalb von 18 Sekunden. |
| Vividh Bharati Mumbai | Indien | Keine bestätigte decodierte Wiedergabe innerhalb von 18 Sekunden. |
| AIR FM Gold Mumbai | Indien | Keine bestätigte decodierte Wiedergabe innerhalb von 18 Sekunden. |
| AIR Kodai FM | Indien | Wiedergabe fehlgeschlagen: Error: HLS: manifestLoadError |
| Akashvani Asmita Vahini FM | Indien | Keine bestätigte decodierte Wiedergabe innerhalb von 18 Sekunden. |
| FM 100 Pakistan Islamabad | Pakistan | Über HTTP abspielbar, im HTTPS-Kontext durch die unverschlüsselte IP-Adresse blockiert. |
| FM 100 Pakistan Karachi | Pakistan | Über HTTP abspielbar, im HTTPS-Kontext durch die unverschlüsselte IP-Adresse blockiert. |
| Hot FM 105 Karachi | Pakistan | Wiedergabe fehlgeschlagen: 4:  |
| Radio One FM 91 | Pakistan | Wiedergabe fehlgeschlagen: 4:  |
| Jeay FM Larkana | Pakistan | Wiedergabe fehlgeschlagen: 4:  |
| AAN FM Radio 91.60 Khanewal | Pakistan | Wiedergabe fehlgeschlagen: 4: MEDIA_ELEMENT_ERROR: Format error |
| Bangladesh Betar – Commercial Service | Bangladesch | Wiedergabe fehlgeschlagen: 4: MEDIA_ELEMENT_ERROR: Format error |
| Jago FM 94.4 | Bangladesch | Über HTTP abspielbar, im HTTPS-Kontext durch die unverschlüsselte IP-Adresse blockiert. |

## Ergänzende Programm- und Herkunftsquellen

- [Prasar Bharati: WAVES und Akashvani-Musikangebote](https://prasarbharati.gov.in/en/waves/)
- [NammRadio: Programm und Streams](https://nammradio.com/)
- [NammRadio: indische Betreibergesellschaft und Sitz in Bengaluru](https://nammradio.com/privacypolicy.html)
- [Mera FM](https://www.merafm.com/)
- [Radio Foorti](https://radiofoorti.fm/)
- [Mellow Bangla: Programmprofil](https://www.mellowbangla.com/)
- [Mohabbat Radio: Punjabi-/Hindi-Programm](https://www.mohabbatradio.com/)
- [Goldy Garba: Herkunft und Garba-Profil](https://indiaradio.in/goldy-garba)
- [Widersprüchliche Zuordnung von Radio Risham Punjabi](https://www.theindianhub.ca/radio)

Die CSV ist inzwischen im Tab „Indien“ eingebunden, gegliedert nach Indien,
Pakistan und Bangladesch. Herkunft, Beschreibungen, Originaladressen, Quellen
und Prüfangaben wurden übernommen.

## Stream- und RTA-Nachtest am 17.12.2026

Die 58 ursprünglichen Voreinstellungen wurden erneut geprüft. Radio Mattoli
und Radio Foorti 88.0 blieben in wiederholten Abrufen ohne abspielbaren Stream
und wurden aus der Auswahl und aus unveränderten gespeicherten
Voreinstellungen entfernt. Der Tab enthält jetzt 56 Sender.

In Playwright-WebKit mit iPad-Kennung lieferten alle neun eingangs
aufgeführten AIR-Sender nach dem Wechsel auf direkt dekodiertes HLS-Audio
RTA-Pegel. Direkte Senderadressen stellten die Analyse bei Radio Daijiworld
Konkani und Sandesh Radio wieder her. Für Radio Bangla Net und Dhaka FM 90.4
wurde die Wiedergabe mit messbarem RTA über den lokalen PHP-Endpunkt geprüft.
FM 101 Sargodha lieferte decodierbares, beim Nachtest sehr leises Audio.
