# Clipo — editor de vídeo fácil, en el navegador

Editor de vídeo pensado para gente que quiere hacer un vídeo corto sin complicarse:
una pista de vídeo, una de texto y una de música. Funciona como Photopea: es una web,
pero **los archivos nunca se suben**; se abren y se procesan en el propio navegador.

## Qué puede hacer
- Grabar la voz con el micrófono mientras se reproduce el vídeo (cuenta atrás 3-2-1)
- Filas de voz: la música baja sola mientras suena una voz
- Velocidad (0,5× a 2×) de clips y audios, manteniendo el tono o no, y cambio de tono (grave/agudo) procesado en local
- Girar, voltear, acercar y encuadrar arrastrando
- Fundido al empezar y al acabar, y «Fotos al ritmo de la música»
- Stickers (emojis, flechas y formas), 5 músicas y 12 efectos de sonido generados en el navegador (libres de derechos)
- Plantillas de inicio, pantalla completa, mini tutorial, versión en inglés y app instalable que funciona sin internet
- Exportar para WhatsApp, para compartir o para YouTube; también solo audio (M4A) o GIF
- Importar vídeos, fotos y música (botón o arrastrando a la ventana)
- Recortar arrastrando los bordes, dividir (S), duplicar, reordenar arrastrando
- Transiciones entre clips (disolver, a negro, destello, zoom, deslizar)
- Filtros y ajustes de brillo / contraste / color
- Textos con estilos listos (título, subtítulo, etiqueta, meme, neón, máquina de escribir) y animaciones
- Música con entrada / salida suave y control de volumen
- Varias filas de audio (música, voces, doblajes…): se añaden, se renombran, se silencian y se borran; cada audio se arrastra a la fila que quieras y nunca se pisa con otro de la misma fila
- Formatos 16:9, 9:16 (TikTok/Reels) y 1:1
- Deshacer / rehacer
- Guardado del proyecto: se guarda solo en el navegador mientras trabajas (IndexedDB, con los archivos incluidos)
  y al volver a abrir Clipo se recupera. Además, «Proyecto → Guardar proyecto» descarga un archivo `.clipo`
  con todo dentro para llevarlo a otro ordenador o guardarlo como copia (Ctrl+S)
- Exportar a MP4 (H.264 + AAC) en 720p o 1080p. El MP4 que graba el navegador se reordena al acabar
  (`js/mp4fix.js`) en un MP4 clásico con el índice al principio, sin recomprimir. Firefox no sabe crear MP4:
  ahí se guarda en WebM y el editor avisa de que uses Chrome, Edge o Safari

## Probarlo en tu ordenador
Hace falta servirlo por HTTP (no vale abrir el `index.html` con doble clic en todos los navegadores):

```bash
python3 -m http.server 5173
```

y abrir http://localhost:5173

## Publicarlo
Al publicar cambios, sube el número `?v=` de `index.html` (y el de `js/pitch.js`) para que nadie se quede con archivos viejos en caché.

Son archivos estáticos (HTML, CSS y JS, sin dependencias ni compilación). Sirve cualquier hosting estático:
GitHub Pages, Netlify (arrastrar la carpeta a app.netlify.com/drop), Vercel, Cloudflare Pages…

## Notas técnicas
- La exportación se graba en tiempo real (canvas + MediaRecorder): tarda lo que dura el vídeo
  y la pestaña debe quedarse abierta.
- Los filtros usan `ctx.filter` del canvas; en navegadores que no lo soportan se ignoran.
- Estructura: `js/state.js` (estado e historial), `media.js` (importar), `player.js` (reproducción y dibujo),
  `timeline.js`, `inspector.js` (panel de propiedades), `export.js`, `mp4fix.js`, `storage.js` (autoguardado y archivos .clipo), `pitch.js` + `pitch-worker.js` (tono), `recorder.js` (grabar voz), `sounds.js` + `library.js` (sonidos y stickers), `gif.js`, `tour.js` (tutorial y plantillas), `i18n.js` (inglés), `sw.js` (app sin conexión), `main.js` (arranque y atajos).
