# MP3-Streaming-Decoder

`mpg123-decoder-1.0.3.min.js` ist das unveränderte Browser-Bundle von
[`mpg123-decoder` 1.0.3](https://www.npmjs.com/package/mpg123-decoder/v/1.0.3).
Es enthält den WASM-Decoder und benötigt keine nachgeladenen WASM-Dateien.
`radio-stream.js` lädt es erst bei MP3-Wiedergabe über den WebKit-Ersatzweg.

- Download: https://cdn.jsdelivr.net/npm/mpg123-decoder@1.0.3/dist/mpg123-decoder.min.js
- JavaScript-Quellen und Bauanleitung: https://github.com/eshaz/wasm-audio-decoders
- Paketquellen: https://registry.npmjs.org/mpg123-decoder/-/mpg123-decoder-1.0.3.tgz
- JavaScript-Lizenz: MIT, Copyright 2021–2025 Ethan Halsall (siehe `MIT-LICENSE`).
- Enthaltene Decoder-Bibliothek: [libmpg123](https://www.mpg123.de/), LGPL 2.1;
  Lizenztext siehe `mpg123-COPYING`. Quellcode: https://www.mpg123.de/download.shtml

Das separate Bundle kann durch eine kompatible eigene Version ersetzt werden.

Beim Kopieren/Veröffentlichen des Players müssen `index.html`, `musik.css`, alle
JavaScript-Dateien im Projektstamm und der Ordner `vendor` zusammen erhalten
bleiben. Die Dateiaufteilung ist in `../README.md` beschrieben.
Für die Analyse von WALM 2 HD, Dhaka FM 90.4 und Radio Bangla Net müssen
`walm-stream.php` und `regional-stream.php` neben `index.html` liegen.

AAC benutzt WebCodecs (`AudioDecoder`) mit vollständigen ADTS-Frames. Fehlt diese
Browser-API oder erlaubt ein Sender keinen CORS-Zugriff, bleibt die native
Wiedergabe verfügbar; deren RTA ist auf betroffenen WebKit-Versionen eingeschränkt.

## HLS-Wiedergabe

`hls-1.7.3.light.min.js` ist das unveränderte Light-Browser-Bundle von
[HLS.js 1.7.3](https://github.com/video-dev/hls.js/releases/tag/v1.7.3),
veröffentlicht unter Apache-2.0 (siehe `hls-LICENSE`).
Quelle: https://cdn.jsdelivr.net/npm/hls.js@1.7.3/dist/hls.light.min.js
Lizenz: https://cdn.jsdelivr.net/npm/hls.js@1.7.3/LICENSE

`playlist-stream.js` lädt es bei Bedarf lokal. Es werden keine Bibliotheken
von einem externen CDN nachgeladen. Das Light-Bundle enthält die für die
Audiosender erforderliche HLS-Wiedergabe.

Für den direkten WebKit-Audioweg lädt `playlist-stream.js` bei MPEG-TS-Segmenten
`mux-7.1.0.min.js`, das unveränderte Browser-Bundle von
[mux.js 7.1.0](https://github.com/videojs/mux.js). Es trennt das Audiomaterial
vom Transportstrom. Die Dekodierung übernimmt Web Audio.
Die Bibliothek steht unter Apache-2.0 (siehe `mux-LICENSE`).
