# Prüfung der lateinamerikanischen Stream-Adressen

Stand: 16.12.2026, 20:48 Uhr (Europe/Berlin, MEZ).

84 Originaladressen aus Mittel-und-Suedamerika-Radiosender.csv wurden mit HTTP-GET, aktiver TLS-Prüfung und bis zu 8192 Byte Inhalt geprüft. Netzwerkzeitlimit: 12 Sekunden je Socketoperation.

- 76 Adressen lieferten erkennbare Audiodaten.
- Vier Adressen lieferten eine M3U-/HLS-Playlist. Die App wurde um M3U-Auflösung und HLS-Wiedergabe ergänzt.
- Zwei Adressen antworteten nicht innerhalb des Zeitlimits.
- Zwei Adressen lieferten eine HTML-Seite statt eines Audiostreams.

Die CSV-Einträge wurden vollständig übernommen. Es wurden bei dieser Prüfung keine Adressen ersetzt oder Sender entfernt. Die CSV-Angabe „Nicht aus Deutschland verifiziert“ bleibt als Herkunftsangabe des Datensatzes erhalten; dieser Bericht dokumentiert die zusätzliche Erreichbarkeitsprüfung.

Die HTTP-Prüfung bestätigt bei 76 Adressen den Empfang von Audiodaten, nicht die tatsächliche Wiedergabe aller entfernten Sender im Browser. M3U und HLS wurden zusätzlich mit einem lokalen eigenen Testsignal auf decodierte Wiedergabe, Pause, Stop und Tabwechsel geprüft. Unverschlüsselte HTTP-Adressen können auf einer HTTPS-Seite zusätzlich eingeschränkt sein.

## Auffällige Adressen

| Sender | Befund |
| --- | --- |
| Criollisima GT | Zeitlimit überschritten |
| Gaiteros de Guatemala | Zeitlimit überschritten |
| Rádio Amigos do Samba | HTTP 200, HTML statt Audio |
| Rádio Pernambucanidade | HTTP 200, HTML statt Audio |

## Alle Einträge

| Sender | Region | Ergebnis |
| --- | --- | --- |
| [La Comadre 100.3](<https://stream.zeno.fm/bqner9z3gd0uv>) | Mexiko | HTTP 200, Audiodaten |
| [Tropicalísima 660](<https://s2.mexside.net/8030/stream>) | Mexiko | HTTP 200, Audiodaten |
| [Soy FM 101.7](<https://stream.zeno.fm/uemgdeyam5zuv>) | Mexiko | HTTP 200, Audiodaten |
| [Candela 95.3](<https://stream.zeno.fm/tbnc01hc4p8uv>) | Mexiko | HTTP 200, Audiodaten |
| [Candela 94.1](<https://stream.zeno.fm/q8mt825e0chvv>) | Mexiko | HTTP 200, Audiodaten |
| [Candela Zamora 94.1](<https://stream.zeno.fm/9t73skxn8k8uv>) | Mexiko | HTTP 200, Audiodaten |
| [Sabrosita 590](<https://playerservices.streamtheworld.com/api/livestream-redirect/XEPHAMAAC_SC.aac>) | Mexiko | HTTP 200, Audiodaten |
| [Cumbias Inmortales Radio](<https://panel.retrolandigital.com/listen/cumbias_inmortales_radio/listen>) | Mexiko | HTTP 200, Audiodaten |
| [La Fogonera](<https://fogonera.b-cdn.net/stream>) | Mexiko | HTTP 200, Audiodaten |
| [La Ke Buena 92.9](<https://streaming.servicioswebmx.com/8218/stream>) | Mexiko | HTTP 200, Audiodaten |
| [La Bestia Grupera 93.5](<https://cdn1.onstream.audio/proxy/xhppo/stream>) | Mexiko | HTTP 200, Audiodaten |
| [Lokura FM Grupera](<https://mdstrm.com/audio/6939cb632ce0a0291e827788/live.m3u8>) | Mexiko | HTTP 200, Playlist |
| [La Mexicana 94.9](<https://stream.zeno.fm/0foxzyrupdutv>) | Mexiko | HTTP 200, Audiodaten |
| [La Poderosa 100.1](<https://stream.zeno.fm/yg63h9ekvjhvv>) | Mexiko | HTTP 200, Audiodaten |
| [El Fonógrafo](<https://playerservices.streamtheworld.com/api/livestream-redirect/XEJP_AMAAC.aac>) | Mexiko | HTTP 200, Audiodaten |
| [Cumbia Total](<https://playerservices.streamtheworld.com/api/livestream-redirect/ACIR40_S01AAC.aac>) | Mexiko | HTTP 200, Audiodaten |
| [Criollisima GT](<https://radio.forensedigital.gt:8060/stream>) | Mittelamerika | Zeitlimit überschritten |
| [Gaiteros de Guatemala](<https://radio.forensedigital.gt:8030/stream>) | Mittelamerika | Zeitlimit überschritten |
| [Estéreo Alegre 101.5](<https://stream.zeno.fm/597dgr66e2zuv>) | Mittelamerika | HTTP 200, Audiodaten |
| [Azúcar 96.7](<https://radiostreamingaac.com:8568/azucarzacapa>) | Mittelamerika | HTTP 200, Audiodaten |
| [Caribean FM 105.1](<https://sh4.radioonlinehd.com:8547/stream>) | Mittelamerika | HTTP 200, Audiodaten |
| [105 Salsa](<https://stream.zeno.fm/mdn371ycuwzuv>) | Mittelamerika | HTTP 200, Audiodaten |
| [Cadena Radial del Centro 89.7](<https://sonic.portalfoxmix.cl/8442/stream>) | Mittelamerika | HTTP 200, Audiodaten |
| [Girasol Stereo 102.3](<https://stream.playerlive.info:8037/live.aac>) | Mittelamerika | HTTP 200, Audiodaten |
| [Fiesta Latina 89.1](<https://radios.solumedia.com/6596/stream>) | Mittelamerika | HTTP 200, Audiodaten |
| [Stereo Beso 94.5](<https://a9.asurahosting.com:7140/radio.mp3>) | Mittelamerika | HTTP 200, Audiodaten |
| [Colosal FM 88.3](<https://5eac7b031d945.streamlock.net/canal3/canal3/playlist.m3u8>) | Mittelamerika | HTTP 200, Playlist |
| [Estéreo Azul 100.9](<https://playerservices.streamtheworld.com/api/livestream-redirect/ESTEREOAZULAAC.aac>) | Mittelamerika | HTTP 200, Audiodaten |
| [Fabulosa Estéreo 100.5](<https://www.streaming507.net:8130/stream>) | Mittelamerika | HTTP 200, Audiodaten |
| [Salsa Latina](<https://play10.tikast.com/proxy/zsalsalatina?mp=/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Colombia Salsa Dura](<https://play10.tikast.com/proxy/colsalsadura?mp=/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Capital Salsa](<https://stream.integracionvirtual.com/proxy/capitalsalsa?mp=/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Cali radio Salsa](<https://stream.zeno.fm/kkertu70mm5tv>) | Südamerika | HTTP 200, Audiodaten |
| [Salsa y mas Cali](<https://stream.zeno.fm/42w3pfn7pzzuv>) | Südamerika | HTTP 200, Audiodaten |
| [Salsa Magistral](<https://cloud8.vsgtech.co/8004/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Salsa y Charanga 24/7](<https://stream.zeno.fm/3wxfyaqc1rhvv>) | Südamerika | HTTP 200, Audiodaten |
| [La Troja Radio](<https://streaming01.shockmedia.com.ar:8034/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Viejoteca y algo más](<https://stream.zeno.fm/mtfnuz2day8uv>) | Südamerika | HTTP 200, Audiodaten |
| [Música Tropical RDC Radio](<https://stream.zeno.fm/4fcavsowcdvvv>) | Südamerika | HTTP 200, Audiodaten |
| [La Pachanguera FM](<https://stream.zeno.fm/cc6vqgx4kv8uv>) | Südamerika | HTTP 200, Audiodaten |
| [Latina Stereo](<https://stream.latinastereo.com/proxy/latina/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Olímpica Stereo Cali](<https://playerservices.streamtheworld.com/api/livestream-redirect/OLP_CALI.mp3>) | Südamerika | HTTP 200, Audiodaten |
| [Tropicana Estéreo](<https://playerservices.streamtheworld.com/api/livestream-redirect/TROPICANA_SC>) | Südamerika | HTTP 200, Audiodaten |
| [Vibra Bogotá 104.9](<http://playerservices.streamtheworld.com/m3u/VIBRAAAC.m3u>) | Südamerika | HTTP 200, Playlist |
| [Radio Ultimito Mix](<https://usa4.fastcast4u.com/proxy/rwrw1?mp=/1>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Canela](<https://canelaradio.makrodigital.com/stream/canelaradiotungurahua>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Canela Azuay](<https://canelaradio.makrodigital.com/stream/canelaradiocuenca>) | Südamerika | HTTP 200, Audiodaten |
| [Pa ti Pati cumbia](<https://stream.zeno.fm/7cm28ptuhxhvv>) | Südamerika | HTTP 200, Audiodaten |
| [La Salsa Maestra](<https://stream.zeno.fm/c1skkw28pfeuv>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Cumbia Mix](<https://mdstrm.com/audio/6598b6ab95a235085823b24f/icecast.audio>) | Südamerika | HTTP 200, Audiodaten |
| [Estación Radio Cumbia](<https://stream.zeno.fm/q66qxthr0uhvv>) | Südamerika | HTTP 200, Audiodaten |
| [La Única Tropical](<https://stream.zeno.fm/see4wpyr9bhvv>) | Südamerika | HTTP 200, Audiodaten |
| [Quechua FM](<https://stream.zeno.fm/e78z1h3drd0uv>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Folklórica Uyuni](<https://emiteradio.com/proxy/uyuni?mp=/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Cumbia 90s](<https://emiteradio.com/proxy/cumbia90s?mp=/stream>) | Südamerika | HTTP 200, Audiodaten |
| [La 2x4](<https://media.radios.ar:9270/>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Nacional Folklórica 98.7](<https://sa.mp3.icecast.magma.edge-access.net/sc_rad38>) | Südamerika | HTTP 200, Audiodaten |
| [FM Cumbiambera](<https://streaming1.locucionar.com/proxy/fmcumbiambera?mp=/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Radio UTalca Folclore](<http://iradio.utalca.cl:8000/am>) | Südamerika | HTTP 200, Audiodaten |
| [Poesía y Cumbia Radio](<https://poesiaycumbia.duckdns.org/listen/poesia_y_cumbia_radio/radio.mp3>) | Südamerika | HTTP 200, Audiodaten |
| [Radio TropiConce](<https://sonic.mistreamingtv.uno/8044/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Tereré Mix Paraguay](<https://stream.zeno.fm/a0z8gjrlucluv>) | Südamerika | HTTP 200, Audiodaten |
| [Tropicalia 93.9](<https://rds3.desdeparaguay.net:8002/tropicalia>) | Südamerika | HTTP 200, Audiodaten |
| [Aire FM 100.3](<https://streaming3.hostingmontevideo.com/8064/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Caracas Salsa Brava](<https://stream.zeno.fm/fq0c9ohszctuv>) | Südamerika | HTTP 200, Audiodaten |
| [Caracas Salsa Romántica](<https://stream.zeno.fm/ftly191pojttv>) | Südamerika | HTTP 200, Audiodaten |
| [La Salsera FM](<https://stream.zeno.fm/4qbzbrvdmy8uv>) | Südamerika | HTTP 200, Audiodaten |
| [Maracaibera FM 98.3](<https://stream.zeno.fm/t8g2xp8gr68uv>) | Südamerika | HTTP 200, Audiodaten |
| [Rádio Batuta MPB](<http://radioims.out.airtime.pro:8000/radioims_a>) | Südamerika | HTTP 200, Audiodaten |
| [Geração Samba e Pagode](<https://stream.geracaoradios.com.br/listen/samba/radio>) | Südamerika | HTTP 200, Audiodaten |
| [Rádio Amigos do Samba](<https://stm8.voxhd.com.br:8342/>) | Südamerika | HTTP 200, HTML statt Audio |
| [Pagode pra Valer](<https://stm15.xcast.com.br:12534/;>) | Südamerika | HTTP 200, Audiodaten |
| [Rádio Referência do Samba](<https://s1.tgastream.com.br:7176/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Rádio FM O Dia](<https://wz7.servidoresbrasil.com:8274/stream>) | Südamerika | HTTP 200, Audiodaten |
| [Alpha MPB](<https://playerservices.streamtheworld.com/api/livestream-redirect/ALPHAMPBAAC.aac>) | Südamerika | HTTP 200, Audiodaten |
| [Metropolitana MPB](<https://ice.fabricahost.com.br/metropolitanampb>) | Südamerika | HTTP 200, Audiodaten |
| [Nova Brasil FM Fortaleza](<https://playerservices.streamtheworld.com/api/livestream-redirect/NOVABRASIL_FORAAC.aac>) | Südamerika | HTTP 200, Audiodaten |
| [Rádio Nacional Brasília FM](<https://radionacionalfm-stream.ebc.com.br/ebc/radionacionalfm/playlist.m3u8>) | Südamerika | HTTP 200, Playlist |
| [Rádio Pernambucanidade](<http://stm1.pousadavirtual.com.br:7064/>) | Südamerika | HTTP 200, HTML statt Audio |
| [Rádio Zé Ramalho](<https://stream.zeno.fm/qnx6k0pfmxhvv>) | Südamerika | HTTP 200, Audiodaten |
| [Rádio Joli MPB](<https://stream-163.zeno.fm/mrutsyhkc3quv>) | Südamerika | HTTP 200, Audiodaten |
| [Radio Campesina Cubana](<https://stream.laut.fm/radiocampesinacubana>) | Karibik (ergänzend) | HTTP 200, Audiodaten |
| [Top Salsa Radio](<https://radio.dominiserver.com/proxy/topsalsaradio?mp=/stream>) | Karibik (ergänzend) | HTTP 200, Audiodaten |
| [Tropical 100 Salsa](<https://stream-107.zeno.fm/cjgfujr8yhbvv>) | Karibik (ergänzend) | HTTP 200, Audiodaten |
