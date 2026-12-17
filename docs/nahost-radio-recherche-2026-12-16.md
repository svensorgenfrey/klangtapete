# Radiosender vom Maghreb bis zum Iran

Stand: 16.12.2026, 21:47 Uhr (Europe/Berlin, MEZ).

CSV: [Naher-und-Mittlerer-Osten-Radiosender.csv](../data/Naher-und-Mittlerer-Osten-Radiosender.csv).

75 Sender aus 22 Ländern: 74 mit bestätigter HTTPS-Browserwiedergabe und ein ausdrücklich als derzeit nicht abspielbar gekennzeichneter iranischer Musikkanal.

## Umfang und Format

Der geografische Umfang umfasst den Maghreb einschließlich Mauretanien, das Niltal einschließlich Sudan, die Levante einschließlich Israel und Palästina, Irak, die Arabische Halbinsel mit den Golfstaaten, Türkei und Iran. Die CSV-Regionen sind geografische Sammelüberschriften; das Herkunftsfeld enthält das konkrete Land und, soweit belegt, die Stadt.

Gleiche acht Spalten wie zuvor; UTF-8 mit BOM, Semikolon als Trennzeichen, CRLF-Zeilenenden. Quellen stehen je Eintrag als genaue Sender-/Verzeichnislinks. Fehlende Stadtangaben wurden nicht erfunden.

Schwerpunkt sind regionale Musik, Volksmusik, Chaabi, Amazigh-Musik, Tarab, arabische Klassiker und Pop, Khaliji, kurdische und turkmenische Musik, Mizrahi und hebräische Musik sowie türkische Volks- und Kunstmusik. Programme mit Nachrichten, Talk und Moderation sind entsprechend beschrieben. Reine Nachrichtenkanäle, Rezitationen und westliche Künstler-Endlossender wurden nicht ausgewählt.

## Länderabdeckung

| Land | Sender | Davon Wiedergabe bestätigt |
| --- | ---: | ---: |
| Marokko | 7 | 7 |
| Algerien | 6 | 6 |
| Tunesien | 4 | 4 |
| Libyen | 2 | 2 |
| Mauretanien | 1 | 1 |
| Ägypten | 6 | 6 |
| Sudan | 2 | 2 |
| Libanon | 7 | 7 |
| Syrien | 2 | 2 |
| Jordanien | 3 | 3 |
| Palästina | 2 | 2 |
| Israel | 3 | 3 |
| Irak | 4 | 4 |
| Saudi-Arabien | 3 | 3 |
| Jemen | 3 | 3 |
| Oman | 2 | 2 |
| Vereinigte Arabische Emirate | 4 | 4 |
| Katar | 1 | 1 |
| Bahrain | 2 | 2 |
| Kuwait | 2 | 2 |
| Türkei | 8 | 8 |
| Iran | 1 | 0 |

## Prüfung und Grenzen

90 ausgewählte Kandidaten wurden mit begrenzten HTTP-Abrufen und anschließend stumm in Chromium aus einem HTTPS-Kontext geprüft. Audioerfolg erforderte eine fortschreitende decodierte Abspielzeit über 0,2 Sekunden; Zeitlimit 18 Sekunden. HLS spielte über die im Projekt vorhandene HLS-Unterstützung. HTTP-Abrufe waren auf bis zu 8192 Byte und 12 Sekunden je Socketoperation begrenzt; Zertifikatsprüfung blieb aktiv.

73 Kandidaten bestanden die HTTPS-Browserprüfung. TRT Nağme wurde nachträglich mit der im offiziellen TRT-Player belegten Radioadresse erfolgreich geprüft und ergänzt. Ein Verzeichniseintrag zeigte irrtümlich auf TRT Müzik TV; diese TV-Adresse wurde nicht übernommen.

**Iran:** Die zunächst gefundene alte Telewebion-Adresse war nicht mehr erreichbar. Die aktuell auf Melo für Radio Avaa angegebene Adresse `https://s1.cdn1.iranseda.ir/liveedge/radio-avaa/playlist.m3u8` wurde zusätzlich geprüft. Der Browser konnte sie nicht starten. Der direkte Abruf bestätigte einen TLS-Hostname-Fehler: Das Serverzertifikat gilt nicht für den angefragten Hostnamen. Die Zertifikatsprüfung wurde nicht umgangen. Dieser Eintrag bleibt allein zur transparenten Iran-Abdeckung in der CSV und ist ausdrücklich **nicht als funktionierend bestätigt**.

**Deutschland-Prüfung:** Der physische Prüfstandort wurde nicht als Deutschland verifiziert. Die CSV behauptet deshalb keine gesicherte Erreichbarkeit aus Deutschland. Browser-Erfolg ist eine Momentaufnahme und kein Nachweis dauerhafter Verfügbarkeit oder eines vollständigen Tagesprogramms.

Die HTTPS-Testseite und App-Dateien wurden im isolierten Testbrowser bereitgestellt. 74 Einträge der CSV bilden den Bereich „Marokko bis Türkei“. Pakistanische Sender stehen im Bereich Indien. Radio Ava wurde aus den App-Voreinstellungen und einmalig aus gespeicherten Listen entfernt. Die CSV enthält den ursprünglichen Rechercheeintrag mit seinem Prüfstatus.

## WebKit-Nachtest am 17.12.2026

Alle 74 sichtbaren Sender wurden aus der Player-Oberfläche mit WebKit und
iPad-Kennung gestartet. Ein RTA-Erfolg erforderte einen messbaren Ausschlag
während der dekodierten Wiedergabe. Die iPhone-Stichprobe umfasste acht
Sender. Die Prüfung lief mit Playwright-WebKit unter Linux.

| Ergebnis mit iPad-Kennung | Sender |
| --- | ---: |
| Wiedergabe mit messbarem RTA, einschließlich Huna Aden FM im Nachtest | 61 |
| Wiedergabe ohne RTA wegen fehlender Browserfreigabe | 11 |
| Wiedergabe bricht nach rund einer Sekunde ab | 1 |
| Wiedergabe scheitert an der TLS-Zertifikatsprüfung | 1 |

Die elf Sender ohne Browserfreigabe sind Chaîne 2, Jil FM, Radio El Bahdja,
Radio Oran, Zaman FM, Mosaique FM Gold, Mosaique FM Tarab, Mosaique FM Tounsi,
Radio 9090, Noshmim Mizrahit und AlifAlif FM.

KAN Gimel spielte kurz an und brach auch im Nachtest ab. Bei Marina FM
lehnte WebKit das TLS-Zertifikat ab. In Chromium starteten alle 74 Streams,
davon 68 mit RTA. Die iPhone-Stichprobe bestätigte fünf Sender mit RTA,
zwei abspielbare Sender ohne Browserfreigabe und den TLS-Fehler bei Marina FM.

## Nicht aufgenommene Kandidaten

| Sender | Land | Befund |
| --- | --- | --- |
| Medina FM Tarab | Marokko | 4:  |
| Jawhara FM | Tunesien | Keine decodierbare Wiedergabe innerhalb von 18 Sekunden |
| Radio Tunisie Culturelle | Tunesien | 4: MEDIA_ELEMENT_ERROR: Format error |
| Libyana Hits FM | Libyen | 4: MEDIA_ELEMENT_ERROR: Format error |
| 90s FM | Ägypten | 4:  |
| LBI Radio | Libanon | 4: MEDIA_ELEMENT_ERROR: Format error |
| Sham FM | Syrien | 4: MEDIA_ELEMENT_ERROR: Format error |
| Arta Radio | Syrien | 4: MEDIA_ELEMENT_ERROR: Format error |
| Rotana Radio Jordan | Jordanien | 4:  |
| Radio Fann FM 104.2 | Jordanien | 4:  |
| Dengi Kurdsat | Irak | 4: MEDIA_ELEMENT_ERROR: Format error |
| Rotana FM | Saudi-Arabien | 4: MEDIA_ELEMENT_ERROR: Format error |
| HOUB Radio | Saudi-Arabien | Keine decodierbare Wiedergabe innerhalb von 18 Sekunden |
| Sam FM | Jemen | 4: MEDIA_ELEMENT_ERROR: Format error |
| Al Wisal | Oman | 4: MEDIA_ELEMENT_ERROR: Format error |
| 90lar | Türkei | 4:  |

## Ergänzende Quellen

- [Radio Browser – Verzeichnis](https://www.radio-browser.info/); je CSV-Zeile ist der genaue Datensatz verlinkt.
- [Yabiladi – marokkanische Musikkanäle](https://www.yabiladi.com/mediatic/stations/)
- [TRT Türkü – Programmprofil](https://radyo.trt.net.tr/kanallar/trt-turku)
- [TRT Nağme – türkische Kunstmusik](https://radyo.trt.net.tr/kanallar/trt-nagme)
- [Offizielle TRT-Player-Konfiguration](https://radyo.trt.net.tr/player.js?v=3.2.1)
- [Radio Avaa – aktuelle Verzeichnisadresse](https://themelo.in/s/30474/radio-avaa)

Irreführende Länderzuordnungen wurden nicht unbesehen übernommen: Radio Faaz bezeichnet sich selbst als Sender aus Hamburg und wurde deshalb nicht als Sender aus Iran eingetragen. Allgemeine Angaben wie „classical“ wurden bei Rezitations- und Religionskanälen nicht als Nachweis eines Musikprogramms behandelt.
