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
Für die WALM-Analyse muss zusätzlich `walm-stream.php` in denselben Ordner wie
`index.html` hochgeladen werden.

AAC benutzt WebCodecs (`AudioDecoder`) mit vollständigen ADTS-Frames. Fehlt diese
Browser-API oder erlaubt ein Sender keinen CORS-Zugriff, bleibt die native
Wiedergabe verfügbar; deren RTA ist auf betroffenen WebKit-Versionen eingeschränkt.
