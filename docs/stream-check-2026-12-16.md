# Prüfung der Radiostreams

Geprüft am 16.12.2026, 20:07–20:11 Uhr (Europe/Berlin, MEZ).

## Ergebnis

- Alle 177 voreingestellten Sender geprüft, einschließlich aller 46 Einträge der Afrika-CSV.
- 175 von 177 Adressen lieferten HTTP 200 und erkennbare Audiodaten. Dieselben 175 Sender spielten in Chromium von einer lokalen HTTP-Testseite ab.
- Auf einer HTTPS-Seite sind zusätzlich Sierra Network Radio und DumaFM blockiert. Damit sind 173 Sender grundsätzlich abspielbar; darunter Trace FM mit einer vorübergehenden Decoderstörung.
- Afrika: 45 von 46 Streams lieferten Audio und spielten von der lokalen HTTP-Testseite; auf HTTPS sind 43 grundsätzlich abspielbar.

| Kategorie | Geprüft | Audiodaten + lokale Browserwiedergabe | Auf HTTPS grundsätzlich abspielbar |
| --- | ---: | ---: | ---: |
| Klassik | 66 | 66 | 66 |
| House | 16 | 15 | 15 |
| Salsa | 24 | 24 | 24 |
| Jazz | 25 | 25 | 25 |
| Afrika | 46 | 45 | 43 |

## Auffällige Sender

| Sender | Kategorie | Befund |
| --- | --- | --- |
| Radio Balafon | Afrika / Westafrika | Zunächst HTTP 503, bei erneutem Abruf HTTP 401. Die Browserwiedergabe schlug auch beim erneuten Test fehl. |
| Chillhouse Live | House | TLS-Zertifikat passt nicht zum Hostnamen `stream.chillhouse-live.com`. Der Browser spielt den Stream nicht ab. Die Zertifikatsprüfung wurde nicht umgangen. |
| Sierra Network Radio | Afrika / Westafrika | Audio ist über HTTP erreichbar. Eine HTTPS-Seite darf den unverschlüsselten Stream über die IP-Adresse `45.79.181.148:8004` nicht laden; Chromium bestätigt eine Mixed-Content-Sperre. |
| DumaFM | Afrika / Südliches Afrika | Audio ist über HTTP erreichbar. Von einer HTTPS-Seite wird die Adresse auf HTTPS angehoben; der Server schließt die TLS-Verbindung auf Port 10076. Browserdiagnose: `ERR_CONNECTION_CLOSED`, direkter HTTPS-Abruf: TLS-Verbindungsabbruch. |
| Trace FM Côte d’Ivoire | Afrika / Westafrika | HTTP-Audio und HTTPS-Wiedergabe bestätigt. Ein HTTPS-Durchlauf scheiterte mit `PIPELINE_ERROR_DECODE`; drei anschließende Einzeltests auf HTTPS spielten erfolgreich. Zeitweilige Decoderstörung beobachtet. |

Nach der Prüfung wurden Radio Balafon und Chillhouse Live auf Wunsch des Nutzers aus den Voreinstellungen entfernt. Die App enthält nun 175 Sender, davon 45 im Afrika-Tab. Beim nächsten Laden werden Einträge mit diesen beiden defekten Stream-Adressen einmalig auch aus vorhandenen lokalen Listen entfernt. Bereits reparierte Adressen bleiben erhalten. Die übrigen Afrika-Adressen entsprechen weiterhin der Original-CSV. Die Tabellen dokumentieren den geprüften Zustand vor der Entfernung.

## Prüfmethode

1. Begrenzter HTTP-GET mit Weiterleitungen, aktivierter TLS-Prüfung, einem Origin-Header für `https://sorgenfrey.de` und bis zu 8192 Byte Audioinhalt je Stream. Die Dateisignatur wurde geprüft; eine HTTP-200-Antwort allein galt nicht als Erfolg. Netzwerkzeitlimit: 12 Sekunden je Socketoperation.
2. Alle 177 Originaladressen einzeln in Chromium mit einem stummen HTML-Audioelement geladen und abgespielt. Erfolg erforderte decodierte Wiedergabe mit fortschreitender Abspielzeit über 0,2 Sekunden. Zeitlimit: 18 Sekunden je Versuch.
3. Die vier HTTP-Adressen der CSV zusätzlich in Chromium unter dem HTTPS-Origin `https://sorgenfrey.de` geprüft. Die Testseite wurde lokal im Browser bereitgestellt; die veröffentlichte Website wurde nicht verändert. Trace FM und Wadata Radio konnten nach der automatischen HTTPS-Anhebung abspielen; Sierra Network Radio und DumaFM nicht.
4. Auffällige Adressen gezielt erneut geprüft. Bei Trace FM wurden drei zusätzliche erfolgreiche Einzeltests auf HTTPS durchgeführt.

Die Prüfung ist eine Momentaufnahme. Sie bestätigt den Empfang decodierbarer Audiodaten, nicht den Inhalt des laufenden Programms oder dauerhafte Erreichbarkeit.

Neun erreichbare Streams lieferten beim direkten Abruf keinen CORS-Freigabeheader: CamerHits, Rádio New Band, DumaFM, WALM 2 HD, Ancient FM, 0n-klassik, Salsa Latina, Capital Salsa und Colombia Salsa Dura. Native Audiowiedergabe ist davon getrennt zu betrachten; der Player besitzt dafür eine Ersatzwiedergabe. WALM 2 HD verwendet für die Analyse zusätzlich den vorhandenen Proxy. Der Equalizer kann bei Ersatzwiedergabe deaktiviert sein.

## Alle Sender

„Browser“ bezieht sich auf den stummen Wiedergabetest von der lokalen HTTP-Testseite. Die HTTPS-Abweichungen stehen in der letzten Spalte.

| Sender | Kategorie / Region | HTTP-Audio | Browser | HTTPS-Hinweis |
| --- | --- | --- | --- | --- |
| [GanGan Radio](<https://stream.zeno.fm/9reuhyz8up8uv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Afrobeats Rising Radio](<https://radio.nitro-server.uk/listen/frobeatsisingadio/radio.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Softlife Afrofusion Radio](<https://a10.asurahosting.com:7540/radio.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Bantz Radio](<https://radio.bantz.tv/live.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [InterSpace Sound System](<https://radio.interspacemusic.com/stream.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Afrobeats Gospel Radio](<https://a6.asurahosting.com:8880/radio.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Afrofusion Gospel Radio](<https://a10.asurahosting.com:7120/radio.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Ahenfie FM](<https://radio.localstreamgh.com/listen/ahenfie_radio_/radio.mp3>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Agoo 96.9 FM](<https://agoofm-atunwadigital.streamguys1.com/agoofm>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Kyebi Radio](<https://stream.zenolive.com/ep91zyvc9zquv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Thiossane](<https://listen.senemultimedia.net:8112/stream>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [FM Sénégal](<https://stream-154.zeno.fm/t8gcyq6ts0quv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Afia FM](<https://stream.zeno.fm/skjrn6kzzxptv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Zig FM](<https://stream.zeno.fm/zfdk0c69d3quv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [GMS FM](<https://myfm.acan.group/radio/8140/radio.mp3?1690707378>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Jam](<https://listen.radioking.com/radio/61201/stream/98566>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Trace FM Côte d’Ivoire](<http://stream.trace.tv/trace_fm_ci-midfi.aac>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | Zeitweiliger Decoderfehler; drei erfolgreiche Wiederholungen |
| [Noura FM](<https://stream-151.zeno.fm/60x209af8e9uv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Woyowayanko](<https://stream.zeno.fm/1mr8wdywz68uv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Neneba FM](<https://stream.zeno.fm/e9xqg1ah22quv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Balafon](<https://stream.zeno.fm/v3ddfda0cf9uv>) | Afrika / Westafrika | 503, später 401 | Fehlgeschlagen | Serverfehler / Zugriff abgewiesen |
| [Radio Cotonou](<https://stream.zeno.fm/o9bspgm4y78vv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Wadata Radio](<http://stream.zeno.fm/1y2c3qbgbchvv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Anhebung erfolgreich |
| [Rádio Voz da Guiné](<https://stream.zeno.fm/iwioelqe6qwtv>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Sierra Network Radio](<http://45.79.181.148:8004/;>) | Afrika / Westafrika | 200, Audiodaten | Abspielbar | Mixed Content blockiert |
| [CamerHits](<https://camerhits.com/icecast/stream>) | Afrika / Zentralafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [237ONAIR](<https://radio.237onair.com/listen/237onair/radio.mp3>) | Afrika / Zentralafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [GO MUSIC MEDIA](<https://listen.radioking.com/radio/547376/stream/606551>) | Afrika / Zentralafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Pourim](<https://zoka.radioca.st/;>) | Afrika / Zentralafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Innovation FM](<https://radio.fdvi.org/live>) | Afrika / Zentralafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Tchad](<https://strhls.streamakaci.tv/str_tchad_radio/str_tchad_radio/icecast.audio>) | Afrika / Zentralafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Jano FM](<https://stream-54.zeno.fm/1cyn1as4v68uv>) | Afrika / Ostafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Voice of Ethiopia](<https://node-34.zeno.fm/hubm64kkr2zuv>) | Afrika / Ostafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [East Africa Radio FM](<https://eatv.radioca.st/stream>) | Afrika / Ostafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [KiZaZi Radio](<https://a4.asurahosting.com:8430/radio.mp3>) | Afrika / Ostafrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Amapiano FM](<https://stream.zeno.fm/xs6zeac1ts8uv>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Soweto Underground](<https://radio.d3kani.com/listen/soweto_underground/radio.mp3>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Southside Stereo](<https://radio.southsidestereo.co.za/listen/southsidestereo/radio.mp3>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [The Maestro Radio – Africa](<https://radio.themaestroradio.com/listen/maestro_africa/radio.mp3>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Rádio New Band](<https://rnb.radionewband.ao:8445/rnb-lq>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Kuia Bue](<https://a11.asurahosting.com:7400/radio.aac>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Power FM](<https://backupradiostreaming.zbc.co.zw:8000/radio.mp3>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Roan FM](<https://ec4.yesstreaming.net:1265/stream>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Culture Radio](<https://ec4.yesstreaming.net:1555/stream>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [DumaFM](<http://s3.voscast.com:10076/;>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Anhebung schlägt fehl |
| [MALANKIE MUSIC RADIO STATION](<https://stream.zeno.fm/xm5v24frd0hvv>) | Afrika / Südliches Afrika | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WALM 2 HD](<https://icecast.walmradio.com:8443/walm2>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [YourClassical – Relax](<https://relax.stream.publicradio.org/relax.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [YourClassical – Peaceful Piano](<https://peacefulpiano.stream.publicradio.org/peacefulpiano.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [YourClassical – Chamber Music](<https://chambermusic.stream.publicradio.org/chambermusic.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [YourClassical – Guitar](<https://guitar.stream.publicradio.org/guitar.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [MPR Classical 24/7](<https://cms.stream.publicradio.org/cms.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Swiss Classic](<https://stream.srg-ssr.ch/srgssr/rsc_de/aac/192>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Venice Classic Radio](<https://uk2.streamingpulse.com/ssl/vcr1>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Venice Classic Radio – Auditorium](<https://uk2.streamingpulse.com/ssl/vcr2>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Ancient FM](<https://mediaserv73.live-streams.nl:18058/stream>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Klara Continuo](<https://icecast.vrtcdn.be/klaracontinuo.aac>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Klara](<https://icecast.vrtcdn.be/klara-high.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Klassik Radio – Pure Mozart](<https://stream.klassikradio.de/mozart/mp3-192/>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Klassik Radio – Pure Bach](<https://stream.klassikradio.de/purebach/mp3-192/>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Klassik Radio – Live](<https://live.streams.klassikradio.de/klassikradio-deutschland/stream/mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0nlineradio Klassik](<https://stream.0nlineradio.com/klassik>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0nlineradio Bach](<https://stream.0nlineradio.com/bach>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0nlineradio Mozart](<https://stream.0nlineradio.com/mozart>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0nlineradio Beethoven](<https://stream.0nlineradio.com/beethoven>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0nlineradio Classical for Sleep](<https://0nlineradio.radioho.st/classical-classical-music-for-sleep>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [EPIC CLASSICAL – Piano](<https://stream.epic-classical.com/classical-piano>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [EPIC CLASSICAL – For Sleep](<https://stream.epic-classical.com/classical-music-for-sleep>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Classical](<https://air.radioart.com/fClassical.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Mozart](<https://air.radioart.com/fMozart.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Bach](<https://air.radioart.com/fBach.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Chopin](<https://air.radioart.com/fChopin.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Baroque](<https://air.radioart.com/fBaroque.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Chamber Works](<https://air.radioart.com/fChamber_works.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Opera](<https://air.radioart.com/fOpera.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Organ](<https://air.radioart.com/fOrgan.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Piano](<https://air.radioart.com/fPiano.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Ancient](<https://air.radioart.com/fAncient.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Guitar](<https://air.radioart.com/fGuitar.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Mozart](<https://drive.uber.radio/uber/crmozart/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – J.S. Bach](<https://drive.uber.radio/uber/crjsbach/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Beethoven](<https://drive.uber.radio/uber/crbeethoven/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Chopin](<https://drive.uber.radio/uber/crchopin/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Vivaldi](<https://drive.uber.radio/uber/crvivaldi/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – LSO](<https://drive.uber.radio/uber/crlso/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Chicago Symphony](<https://drive.uber.radio/uber/crchicagosymphonyorchestra/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Berlin Philharmonic](<https://drive.uber.radio/uber/crberlinphilharmonic/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical Radio – Calm](<https://drive.uber.radio/uber/crcalm/icecast.audio>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Clasic – Mozart](<https://live.radioclasic.com/listen/radio_clasic_mozart/live.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Clasic – Chopin](<https://live.radioclasic.com/listen/radio_clasic_chopin/live.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Clasic – Bach](<https://live.radioclasic.com/listen/radio_clasic_bach/live.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Clasic – Symphony](<https://live.radioclasic.com/listen/radio_clasic_symphony/live.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Clasic – Beethoven](<https://live.radioclasic.com/listen/radio_clasic_beethoven/live.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [BR-Klassik](<https://dispatcher.rndfnk.com/br/brklassik/live/mp3/high>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WDR 3](<https://wdr-wdr3-live.icecast.wdr.de/wdr/wdr3/live/mp3/128/stream.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [MDR Klassik](<https://mdr-284350-0.sslcast.mdr.de/mdr/284350/0/mp3/max/stream.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [NPO Klassiek](<https://icecast.omroep.nl/radio4-bb-mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [France Musique](<https://icecast.radiofrance.fr/francemusique-midfi.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [France Musique – La Baroque](<https://icecast.radiofrance.fr/francemusiquebaroque-hifi.aac>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Classique](<https://radioclassique.ice.infomaniak.ch/radioclassique-high.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [RMF Classic](<https://rs6-krk2.rmfstream.pl/RMFCLASSIC48>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radi.fm Klassik DACH](<https://live.radi.fm/stream/de.aac>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0n-klassik](<https://0n-klassik.radionetz.de/0n-klassik.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical KUSC](<https://playerservices.streamtheworld.com/api/livestream-redirect/KUSC.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WFMT](<https://wfmt.streamguys1.com/main-source>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WQXR](<https://stream.wqxr.org/wqxr>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WETA Classical](<https://weta.streamguys1.com/wetaclassical-icy>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [All Classical KQAC](<https://allclassical.streamguys1.com/ac96k>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [KBACH 89.5](<https://kbaq.streamguys1.com/kbaq_mp3_128>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [KMFA Classical](<https://kmfa-live-a.edge.audiocdn.com/11599_128k.mp3>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Classical King FM – Evergreen](<https://classicalking.streamguys1.com/evergreen-aac-128k>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [1st Greek Classical](<https://stream.newageradio.gr/listen/classical/radio.aac>) | Klassik | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [MoveDaHouse. DJ Booth - Aqua Lung House Show](<https://uk7.internet-radio.com/proxy/movedahouse?mp=//stream>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Sunshine Live – House](<https://stream.sunshine-live.de/house/mp3-192/>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [0NLINE Radio – House](<https://stream.0nlineradio.com/house>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [1.FM – Deep House](<https://strm112.1.fm/deephouse_mobile_mp3>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Technolovers – Deep House](<https://stream.technolovers.fm/deep-house>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Record – Deep House](<https://radiorecord.hostingradio.ru/deep96.aacp>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Record – House Classics](<https://radiorecord.hostingradio.ru/houseclss96.aacp>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [House Nation UK](<https://streaming.radio.co/s06bd9d805/listen>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Frisky](<https://stream.frisky.friskyradio.com/frisky_mp3_high>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Frisky Classics](<https://stream.classics.friskyradio.com/classics_mp3_high>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Beatline – House & Electronic Mixes](<https://r.bgp.rodeo/listen/mixes/radio.mp3>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [SLAM! Housuh](<https://stream.slam.nl/WEB16_AAC>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Chillhouse Live](<https://stream.chillhouse-live.com/live>) | House | TLS-Zertifikatsfehler | Fehlgeschlagen | Ungültiges TLS-Zertifikat |
| [Extreme Deep House Radio](<https://whsh4u-panel.com/proxy/yfryujzw/stream>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Music Radio Deep House](<https://radio.musicradio.ai/listen/music_radio_chillout_deep_house/radio.mp3>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WFMU](<https://stream0.wfmu.org/freeform-128k>) | House | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [181.FM – Salsa](<https://listen.181fm.com/181-salsa_128k.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Salsa Latina](<https://play10.tikast.com/proxy/zsalsalatina?mp=/stream>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [bigFM – Latin Beats](<https://stream.bigfm.de/latin/mp3-128/>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Allzic Radio – Brazil](<https://allzic19.ice.infomaniak.ch/allzic19.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Tropicana Cali 93.1](<https://playerservices.streamtheworld.com/api/livestream-redirect/TR_CALI.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Salsa](<https://live.radioart.com/fSalsa.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Latin Jazz](<https://live.radioart.com/fLatin_jazz.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Bossa Nova](<https://live.radioart.com/fBosa_nova.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [1.FM – Bossa Nova](<https://strm112.1.fm/bossanova_mobile_mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Ella Radio – Bossa](<https://stream.ella-radio.de/ella-bossa/mp3-192/>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Ella Radio – Latin Jazz](<https://stream.ella-radio.de/ella-latin-jazz/mp3-192/>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Jazz Radio – Latin Jazz](<https://jazz-wr09.ice.infomaniak.ch/jazz-wr09-128.mp3>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Monte Carlo – Bossa Nova](<https://mc-mcbossa.hostingradio.ru/mcbossa96.aacp>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [rautemusik – Salsa](<https://salsa-high.rautemusik.fm/>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Capital Salsa](<https://stream.integracionvirtual.com/proxy/capitalsalsa?mp=/stream>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Colombia Salsa Dura](<https://play10.tikast.com/proxy/colsalsadura?mp=/stream>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Top Salsa Radio](<https://radio.dominiserver.com/proxy/topsalsaradio?mp=/stream>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Salsa Pal Mundo](<https://usa18.fastcast4u.com/proxy/hrodri02?mp=/1>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [ZonaSalsa Radio](<https://cast6.asurahosting.com/proxy/salsafou/stream>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Panamericana Salsa Power](<https://mdstrm.com/audio/6598b751261d9e088a6deadd/icecast.audio>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Big R Radio – Latin Jazz](<https://bigrradio.cdnstream1.com/5224_128>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Olímpica Stereo Medellín](<https://playerservices.streamtheworld.com/api/livestream-redirect/OLP_MEDELLINAAC.aac>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Tropicana Medellín](<https://playerservices.streamtheworld.com/api/livestream-redirect/TR_MEDELLINAAC.aac>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Zeta 92.3 Miami](<https://liveaudio.lamusica.com/MIA_WCMQ_icy>) | Salsa | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [FIP Jazz](<https://icecast.radiofrance.fr/fipjazz-hifi.aac>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [TSF Jazz](<https://tsfjazz.ice.infomaniak.ch/tsfjazz-high.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [JAZZ.FM91](<https://jazzfm91.streamb.live/SB00009>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [NRK Jazz](<https://lyd.nrk.no/nrk_radio_jazz_mp3_h>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [DR P8 Jazz](<https://live-icy.dr.dk/A/A22H.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [MC Jazz](<https://mc-mcjazz.hostingradio.ru/mcjazz96.aacp>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Swiss Jazz](<https://stream.srg-ssr.ch/srgssr/rsj/mp3/128>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Jazz Radio – Classic Jazz](<https://jazz-wr01.ice.infomaniak.ch/jazz-wr01-128.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Jazz Radio – Jazz Manouche](<https://jazz-wr02.ice.infomaniak.ch/jazz-wr02-128.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Jazz Radio – Piano Jazz](<https://jzr-piano.ice.infomaniak.ch/jzr-piano.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Jazz Radio – Jazz Fusion](<https://jazz-radio-fusion.ice.infomaniak.ch/jazz-radio-fusion.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Cool Jazz](<https://live.radioart.com/fCool_jazz.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Swing](<https://live.radioart.com/fSwing.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Smooth Jazz](<https://live.radioart.com/fSmooth_jazz.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Vocal Jazz](<https://live.radioart.com/fVocal_jazz.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [Radio Art – Jazz Piano](<https://live.radioart.com/fJazz_piano.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [1.FM – Always Jazz](<https://strm112.1.fm/ajazz_mobile_mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [1.FM – Bops and Vibes](<https://strm112.1.fm/bopsandvibes_mobile_mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [1.FM – Smooth Jazz](<https://strm112.1.fm/smoothjazz_mobile_mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [SmoothJazz.com](<https://smoothjazz.cdnstream1.com/2585_128.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WWOZ New Orleans](<https://wwoz-sc.streamguys1.com/wwoz-hi.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [KSDS Jazz 88.3](<https://ksds-ice.streamguys1.com/ksds.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [KUVO Jazz 89.3](<https://kuvo-ice.streamguys1.com/kuvo-mp3-128>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WDCB 90.9](<https://wdcb-ice.streamguys1.com/wdcb128>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
| [WCLK Jazz 91.9](<https://playerservices.streamtheworld.com/api/livestream-redirect/WCLKFM.mp3>) | Jazz | 200, Audiodaten | Abspielbar | HTTPS-Adresse |
