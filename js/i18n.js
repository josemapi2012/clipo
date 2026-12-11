'use strict';
/* ==========================================================
   Idioma: español (original) e inglés.
   La interfaz se escribe en español y, si el idioma es inglés,
   cada texto que aparece en pantalla se traduce al vuelo.
   ========================================================== */

const EN = {
  // Barra superior y general
  'Clipo — Editor de vídeo fácil, en tu navegador': 'Clipo — Easy video editor in your browser',
  'Mi vídeo': 'My video', 'Nombre del proyecto': 'Project name', 'Formato del vídeo': 'Video format',
  'Horizontal': 'Landscape', 'Vertical': 'Portrait', 'Cuadrado': 'Square',
  'Horizontal · YouTube, clase': 'Landscape · YouTube, class', 'Vertical · TikTok, Reels': 'Portrait · TikTok, Reels', 'Cuadrado · Instagram': 'Square · Instagram',
  '100% local': '100% local', 'Tus archivos nunca salen de tu ordenador': 'Your files never leave your computer',
  'Proyecto': 'Project', 'Guardar, abrir o empezar un proyecto': 'Save, open or start a project',
  'Guardar proyecto': 'Save project', 'Descarga un archivo .clipo con todo, para seguir otro día o en otro ordenador': 'Downloads a .clipo file with everything, to continue another day or on another computer',
  'Abrir proyecto…': 'Open project…', 'Carga un archivo .clipo': 'Loads a .clipo file',
  'Nuevo proyecto': 'New project', 'Empieza de cero': 'Start from scratch',
  'Ver tutorial': 'Show tutorial', 'Un repaso rápido de cómo funciona': 'A quick tour of how it works',
  'Instalar como app': 'Install as an app', 'Para abrir Clipo como un programa, incluso sin internet': 'Open Clipo like a program, even offline',
  'Además, mientras trabajas todo se guarda solo en este navegador. Si cierras la pestaña, al volver seguirá ahí.': 'Also, everything is saved automatically in this browser while you work. If you close the tab, it will still be there when you come back.',
  'Deshacer (Ctrl+Z)': 'Undo (Ctrl+Z)', 'Rehacer (Ctrl+Shift+Z)': 'Redo (Ctrl+Shift+Z)', 'Exportar': 'Export',
  'Guardando…': 'Saving…', 'Guardado': 'Saved', 'Sin autoguardado': 'No autosave',
  'Tu proyecto se guarda solo en este navegador mientras trabajas': 'Your project is saved automatically in this browser while you work',
  'Este navegador no deja guardar el proyecto. Usa Proyecto → Guardar proyecto para no perderlo.': "This browser doesn't allow saving the project. Use Project → Save project so you don't lose it.",
  'Cambiar idioma': 'Change language',

  // Barra lateral
  'Archivos': 'Files', 'Texto': 'Text', 'Stickers': 'Stickers', 'Sonidos': 'Sounds',
  'Añadir archivos': 'Add files', 'Vídeos, fotos o música': 'Videos, photos or music',
  'Aquí aparecerán tus archivos.': 'Your files will appear here.', 'También puedes arrastrarlos desde tu carpeta.': 'You can also drag them from your folder.',
  'Pulsa un estilo para añadirlo donde está la línea de reproducción.': 'Click a style to add it where the playhead is.',
  'Pulsa uno para ponerlo donde está la línea blanca. Luego arrástralo en la vista previa.': 'Click one to place it at the white line. Then drag it in the preview.',
  'Escucha con ▶ y pulsa + para añadirlo a tu vídeo.': 'Listen with ▶ and press + to add it to your video.',
  'Ya está en tu vídeo': 'Already in your video', 'Añadir al vídeo': 'Add to video', 'Quitar de la biblioteca': 'Remove from library',
  'Añadir': 'Add', 'Escuchar': 'Listen', 'Caras': 'Faces', 'Gestos': 'Gestures', 'Cosas': 'Things', 'Flechas y formas': 'Arrows and shapes',
  'Música': 'Music', 'Efectos de sonido': 'Sound effects', 'Todos son libres de derechos: puedes usarlos donde quieras.': 'All are royalty-free: you can use them anywhere.',
  'Alegre': 'Happy', 'Pop animado': 'Upbeat pop', 'Tranquila': 'Calm', 'Suave, para recuerdos': 'Soft, for memories', 'Épica': 'Epic', 'Para momentos grandes': 'For big moments',
  'Divertida': 'Funny', 'Para memes y humor': 'For memes and humor', 'Misterio': 'Mystery', 'Intriga y suspense': 'Intrigue and suspense',
  'Pop': 'Pop', 'Whoosh': 'Whoosh', 'Ding': 'Ding', 'Éxito': 'Success', 'Error': 'Error', 'Boing': 'Boing', 'Aplausos': 'Applause', 'Redoble': 'Drum roll',
  'Ba-dum-tss': 'Ba-dum-tss', 'Foto': 'Photo', 'Aviso': 'Notification', 'Clic': 'Click',
  'Título': 'Title', 'Grande y con fuerza': 'Big and bold', 'Texto simple': 'Simple text', 'Limpio, con sombra': 'Clean, with a shadow',
  'Subtítulo': 'Subtitle', 'Abajo, para diálogos': 'At the bottom, for dialogue', 'Etiqueta': 'Label', 'Con fondo de color': 'With a colored background',
  'Meme': 'Meme', 'Letras con borde': 'Outlined letters', 'Neón': 'Neon', 'Brilla en la oscuridad': 'Glows in the dark',
  'Máquina de escribir': 'Typewriter', 'Aparece letra a letra': 'Appears letter by letter',
  'TU TÍTULO': 'YOUR TITLE', 'Escribe algo aquí': 'Write something here', 'Lo que se dice en el vídeo': "What's said in the video",
  'Dato curioso': 'Fun fact', 'CUANDO ENTREGAS A TIEMPO': 'WHEN YOU HAND IT IN ON TIME', 'Había una vez…': 'Once upon a time…', 'Escribe algo': 'Write something',

  // Vista previa y reproductor
  'Haz tu vídeo en un momento': 'Make your video in no time', 'Arrastra aquí tus vídeos, fotos y música': 'Drag your videos, photos and music here',
  'o elígelos desde tu ordenador.': 'or choose them from your computer.', 'Elegir archivos': 'Choose files', 'Probar con un ejemplo': 'Try an example',
  'o empieza con una plantilla': 'or start from a template', 'Trabajo de clase': 'School project', 'TikTok / Reels': 'TikTok / Reels', 'Presentación de fotos': 'Photo slideshow',
  'Nada se sube a internet. Todo pasa en tu navegador.': 'Nothing is uploaded. Everything happens in your browser.',
  'Ir al principio (Inicio)': 'Go to start (Home)', 'Reproducir (Espacio)': 'Play (Space)', 'Pausa (Espacio)': 'Pause (Space)', 'Ir al final (Fin)': 'Go to end (End)',
  'Pantalla completa': 'Full screen', 'Salir de pantalla completa (Esc)': 'Exit full screen (Esc)', 'Volumen de la vista previa': 'Preview volume',
  'Silenciar (M)': 'Mute (M)', 'Activar sonido (M)': 'Unmute (M)', 'Ajustando voz…': 'Adjusting voice…',
  'Suelta para añadir': 'Drop to add', 'Se colocarán al final de tu vídeo': 'They will be placed at the end of your video',

  // Línea de tiempo
  'Dividir': 'Split', 'Duplicar': 'Duplicate', 'Eliminar': 'Delete', 'Grabar voz': 'Record voice',
  'Dividir en la línea de reproducción (S)': 'Split at the playhead (S)', 'Duplicar (Ctrl+D)': 'Duplicate (Ctrl+D)', 'Eliminar (Supr)': 'Delete (Del)',
  'Grabar tu voz mientras se reproduce el vídeo': 'Record your voice while the video plays',
  'Arrastra los bordes de un clip para recortarlo · arrástralo para cambiar el orden': 'Drag the edges of a clip to trim it · drag it to reorder',
  'Alejar': 'Zoom out', 'Acercar': 'Zoom in', 'Ver todo': 'Fit all', 'Zoom de la línea de tiempo': 'Timeline zoom',
  'Textos': 'Texts', 'Vídeo y fotos': 'Video and photos', 'Vídeo': 'Video', 'Añadir fila': 'Add row', 'Añadir otra fila de audio (para voces, efectos…)': 'Add another audio row (for voices, effects…)',
  'Suelta aquí para crear una fila nueva': 'Drop here to create a new row', 'Arrastra aquí tus vídeos y fotos': 'Drag your videos and photos here',
  'Añade textos desde la pestaña «Texto»': 'Add texts from the "Text" tab', 'Arrastra aquí tus audios: música o voces': 'Drag your audio here: music or voices',
  'Recortar inicio': 'Trim start', 'Recortar final': 'Trim end', 'Nombre de la fila': 'Row name', 'Eliminar esta fila': 'Delete this row',
  'Silenciar esta fila (también al exportar)': 'Mute this row (also when exporting)', 'Activar el sonido de esta fila': 'Unmute this row',
  'Pulsa si esta fila es de voz: la música bajará sola mientras suene': 'Click if this row is a voice: music will lower automatically while it plays',
  'Fila de voz: la música baja sola mientras suena. Pulsa para quitarlo': 'Voice row: music lowers automatically while it plays. Click to turn off',
  'Transición entre clips': 'Transition between clips', 'Suelta para colocar el clip aquí': 'Drop to place the clip here',
  'Archivo no disponible': 'File not available',

  // Transiciones, filtros, estilos
  'Corte': 'Cut', 'Sin efecto': 'No effect', 'Disolver': 'Dissolve', 'Una imagen se funde en la otra': 'One image blends into the other',
  'A negro': 'Fade to black', 'Fundido pasando por negro': 'Fade through black', 'Destello': 'Flash', 'Flash blanco': 'White flash',
  'Zoom': 'Zoom', 'Acercamiento rápido': 'Quick zoom in', 'Deslizar': 'Slide', 'Empuja hacia un lado': 'Pushes to one side',
  'Original': 'Original', 'Vivo': 'Vivid', 'Cálido': 'Warm', 'Frío': 'Cool', 'B/N': 'B&W', 'Retro': 'Retro', 'Drama': 'Drama', 'Noir': 'Noir', 'Sueño': 'Dreamy',
  'Clásico': 'Classic', 'Gran título': 'Big title', 'Moderna': 'Modern', 'Elegante': 'Elegant', 'Impacto': 'Impact', 'Máquina': 'Typewriter', 'A mano': 'Handwritten',
  'Ninguna': 'None', 'Aparecer': 'Fade in', 'Subir': 'Rise', 'Escribir': 'Type',

  // Panel de propiedades
  'Tu proyecto': 'Your project', 'Selecciona un clip, texto o música para cambiarlo.': 'Select a clip, text or music to change it.',
  'duración': 'length', 'clips': 'clips', 'textos': 'texts', 'Toques finales': 'Finishing touches',
  'Empezar y acabar suave': 'Smooth start and end', 'Fundido desde negro al principio y a negro al final': 'Fade in from black at the start and to black at the end',
  'Fotos al ritmo de la música': 'Photos to the music', 'Reparte la duración de las fotos para que el vídeo dure lo que la canción': 'Spreads the photos so the video lasts as long as the song',
  'Necesitas fotos y una canción en el vídeo': 'You need photos and a song in the video', 'Ajustar': 'Fit',
  'Color de fondo': 'Background color', 'Otro color': 'Other color', 'Cómo se usa': 'How it works',
  'Añade tus archivos': 'Add your files', 'con el botón o arrastrándolos a la ventana.': 'with the button or by dragging them into the window.',
  'Recorta y ordena': 'Trim and arrange', ': arrastra los bordes de cada clip o muévelo de sitio.': ': drag the edges of each clip or move it around.',
  'Ponle texto y música': 'Add text and music', 'desde la pestaña': 'from the', 'o soltando una canción abajo.': 'tab or by dropping a song below.',
  'Pulsa Exportar': 'Press Export', 'y descárgalo listo para subir.': 'and download it ready to share.',
  'Atajos de teclado': 'Keyboard shortcuts', 'Espacio': 'Space', 'Reproducir / pausa': 'Play / pause', 'Dividir en la línea': 'Split at the line',
  'Supr': 'Del', 'Eliminar selección': 'Delete selection', 'Deshacer': 'Undo', 'Mover un fotograma': 'Move one frame',
  'Filtros': 'Filters', 'Ajustes': 'Adjustments', 'Brillo': 'Brightness', 'Contraste': 'Contrast', 'Color': 'Color', 'Restablecer': 'Reset',
  'Encuadre': 'Framing', 'Difuminado': 'Blurred', 'Llenar': 'Fill', 'Completo': 'Whole',
  'Girar y voltear': 'Rotate and flip', 'Girar': 'Rotate', 'Voltear': 'Flip', 'Centrar': 'Center',
  'Sube el zoom para acercarte a lo importante.': 'Increase the zoom to get closer to what matters.', 'Arrastra la imagen en la vista previa para encuadrarla.': 'Drag the image in the preview to frame it.',
  'Velocidad': 'Speed', 'Normal': 'Normal', 'Más lento para cámara lenta, más rápido para acelerar.': 'Slower for slow motion, faster to speed up.',
  'Entrada (al empezar)': 'Intro (at the start)', 'Transición de entrada': 'Transition in',
  'Duración': 'Duration', 'segundos': 'seconds', 'Zoom suave': 'Slow zoom', 'La foto se acerca poco a poco': 'The photo slowly zooms in',
  'Sonido': 'Sound', 'Volumen': 'Volume', 'Silenciar': 'Mute', 'Activar sonido': 'Unmute',
  'Escribe tu texto': 'Write your text', 'Escribe aquí…': 'Write here…', 'Estilo': 'Style', 'Letra': 'Font', 'Tamaño': 'Size',
  'Color de la etiqueta': 'Label color', 'Color del brillo': 'Glow color', 'Posición': 'Position', 'Arriba': 'Top', 'Centro': 'Center', 'Abajo': 'Bottom',
  'También puedes arrastrarlo en la vista previa.': 'You can also drag it in the preview.', 'Animación': 'Animation', 'Ángulo': 'Angle',
  'Sticker': 'Sticker', 'Tamaño y giro': 'Size and rotation', 'Arrástralo en la vista previa para colocarlo.': 'Drag it in the preview to place it.',
  'Voz': 'Voice', 'Es una voz': "It's a voice", 'La música baja sola mientras suena esta fila': 'Music lowers automatically while this row plays',
  'Mantener el tono': 'Keep the pitch', 'Si lo quitas, al acelerar suena más agudo y al frenar más grave': 'If off, speeding up sounds higher and slowing down sounds lower',
  'Tono': 'Pitch', 'Monstruo': 'Monster', 'Grave': 'Deep', 'Agudo': 'High', 'Ardilla': 'Chipmunk', 'Grave ↔ Agudo': 'Deep ↔ High',
  'Ajustando la voz… tarda unos segundos.': 'Adjusting the voice… it takes a few seconds.',
  'Suavizado': 'Fades', 'Entrada suave': 'Fade in', 'Sube el volumen poco a poco': 'Raises the volume gradually', 'Salida suave': 'Fade out', 'Baja el volumen al final': 'Lowers the volume at the end',
  'Fila': 'Row', 'Fila nueva': 'New row', 'También puedes arrastrar el audio arriba o abajo en la línea de tiempo.': 'You can also drag the audio up or down in the timeline.',
  'Consejo: arrastra los bordes del audio para recortarlo. Si una fila molesta mientras trabajas, silénciala con el altavoz que tiene al lado del nombre.': "Tip: drag the audio's edges to trim it. If a row gets in the way while you work, mute it with the speaker next to its name.",
  'Texto': 'Text',

  // Grabar voz
  'Se grabará desde la línea blanca': 'Recording starts at the white line', 'Guardar en la fila': 'Save in row', 'Fila nueva «Voz»': 'New "Voice" row', '(voz)': '(voice)',
  'Oír el vídeo mientras grabo': 'Hear the video while recording', 'Solo con auriculares, para que no se grabe el sonido de los altavoces': 'Only with headphones, so the speakers are not recorded',
  'Empezar a grabar': 'Start recording', 'Para parar: pulsa «Parar» o la barra espaciadora.': 'To stop: press "Stop" or the space bar.',
  'Grabando…': 'Recording…', 'Parar': 'Stop', 'Cerrar': 'Close',

  // Exportar
  'Exportar vídeo': 'Export video', 'Se crea en tu ordenador. No se sube a ningún sitio.': "It's created on your computer. It isn't uploaded anywhere.",
  'Nombre del archivo': 'File name', 'Qué quieres crear': 'What do you want to create', 'Solo audio': 'Audio only', 'GIF': 'GIF',
  'Para dónde es': "Where it's for", 'WhatsApp': 'WhatsApp', 'Ligero, se envía rápido': 'Light, sends fast', 'Compartir': 'Share', 'Buena calidad, para casi todo': 'Good quality, for almost everything',
  'YouTube': 'YouTube', 'Máxima calidad (1080p)': 'Best quality (1080p)', 'Cancelar': 'Cancel', 'Crear vídeo': 'Create video', 'Crear audio': 'Create audio', 'Crear GIF': 'Create GIF',
  'Creando tu vídeo…': 'Creating your video…', 'Creando tu audio…': 'Creating your audio…', 'Creando tu GIF…': 'Creating your GIF…',
  'Deja esta pestaña abierta y visible hasta que termine.': 'Keep this tab open and visible until it finishes.', 'Preparando…': 'Preparing…', 'Terminando…': 'Finishing…',
  '¡Tu vídeo está listo!': 'Your video is ready!', '¡Tu audio está listo!': 'Your audio is ready!', '¡Tu GIF está listo!': 'Your GIF is ready!',
  'Seguir editando': 'Keep editing', 'Descargar': 'Download', 'Vista previa del GIF': 'GIF preview',
  'Tu vídeo dura': 'Your video lasts', 'y tardará más o menos eso en crearse. Ocupará unos': 'and will take about that long to create. It will be about',
  'Es largo para WhatsApp: puede que lo comprima. Si puedes, recórtalo.': "It's long for WhatsApp: it may get compressed. Trim it if you can.",
  'Se guardará en': 'It will be saved as', '. Se guardará en': '. It will be saved as', ', que funciona en móviles, WhatsApp, Instagram, TikTok y YouTube.': ', which works on phones, WhatsApp, Instagram, TikTok and YouTube.',
  'Este navegador no sabe crear MP4': "This browser can't create MP4", 'y lo guardará en WebM. Para tenerlo en MP4, abre Clipo en': 'and will save it as WebM. To get MP4, open Clipo in',
  'Chrome, Edge o Safari': 'Chrome, Edge or Safari',
  'Se guardará solo el sonido (músicas, voces y el audio de los vídeos) en': 'Only the sound will be saved (music, voices and the videos’ audio) as', '. Tardará': '. It will take',
  'Un GIF es una animación sin sonido, ideal para memes y mensajes. Tardará': 'A GIF is a silent animation, great for memes and messages. It will take',
  'Tu vídeo es largo para un GIF y pesará mucho: mejor que dure menos de 15 segundos.': 'Your video is long for a GIF and will be heavy: better keep it under 15 seconds.',

  // Tutorial
  'Siguiente': 'Next', 'Saltar': 'Skip', '¡Empezar!': "Let's go!",
  'Empieza por aquí: vídeos, fotos o música. También puedes arrastrarlos a la ventana.': 'Start here: videos, photos or music. You can also drag them into the window.',
  'Este es tu vídeo': 'This is your video', 'Arrastra los bordes de un clip para recortarlo y muévelo para cambiar el orden. La línea blanca marca dónde estás.': 'Drag the edges of a clip to trim it and move it to reorder. The white line shows where you are.',
  'Dale vida': 'Bring it to life', 'Aquí tienes textos, stickers, músicas y efectos de sonido. Con un clic se añaden.': 'Here you have texts, stickers, music and sound effects. One click adds them.',
  'Y listo': "And you're done", 'Cuando acabes, pulsa Exportar y descarga tu vídeo listo para subir. Todo se guarda solo mientras trabajas.': 'When you finish, press Export and download your video ready to share. Everything saves automatically while you work.',

  // Plantillas y textos de ejemplo
  'Título del trabajo': 'Project title', 'Nombre · Asignatura · Curso': 'Name · Subject · Class', 'CUANDO…': 'WHEN…', 'Nuestros recuerdos': 'Our memories',
  'MI PRIMER VÍDEO': 'MY FIRST VIDEO', 'Hecho con Clipo en un minuto': 'Made with Clipo in a minute',
  'Plantilla lista: cambia los textos y añade tus vídeos y fotos.': 'Template ready: change the texts and add your videos and photos.',
  'Formato vertical listo: añade tus vídeos y cambia el texto de arriba.': 'Portrait format ready: add your videos and change the top text.',
  'Añade tus fotos y una música (en «Sonidos» hay varias). Luego usa «Fotos al ritmo de la música».': 'Add your photos and a song ("Sounds" has several). Then use "Photos to the music".',

  '¿Empezar un proyecto nuevo? El actual se borrará de este navegador.\n\nSi quieres conservarlo, antes usa «Guardar proyecto».': 'Start a new project? The current one will be deleted from this browser.\n\nIf you want to keep it, use "Save project" first.',
  // Avisos
  'Primero añade algún vídeo o foto 🙂': 'Add a video or photo first 🙂', 'Añade algo a tu vídeo antes de exportar 🙂': 'Add something to your video before exporting 🙂',
  'Tu navegador no permite exportar vídeo. Prueba con Chrome, Edge o Firefox.': "Your browser can't export video. Try Chrome, Edge or Firefox.",
  'Coloca la línea blanca encima de un clip para dividirlo ✂️': 'Put the white line over a clip to split it ✂️', 'Clip dividido en dos ✂️': 'Clip split in two ✂️',
  'Archivos añadidos a la biblioteca. Pulsa «+» o arrástralos abajo.': 'Files added to the library. Press "+" or drag them below.',
  '¡Listo! Pulsa reproducir o la barra espaciadora ▶': 'Done! Press play or the space bar ▶', 'Exportación cancelada': 'Export canceled',
  '¡Vídeo creado! 🎉': 'Video created! 🎉', '¡Audio creado! 🎉': 'Audio created! 🎉', '¡GIF creado! 🎉': 'GIF created! 🎉',
  'El archivo salió vacío. Inténtalo de nuevo.': 'The file came out empty. Please try again.', 'Hubo un problema al grabar el vídeo.': 'There was a problem recording the video.',
  'No se pudo empezar a grabar en este navegador.': "Couldn't start recording in this browser.",
  'Vuelve a esta pestaña: el vídeo se está creando y puede ir más lento.': 'Come back to this tab: the video is being created and may slow down.',
  'Fila nueva creada 🎵': 'New row created 🎵', 'Música añadida 🎵': 'Music added 🎵',
  'Sticker añadido. Arrástralo en la vista previa para colocarlo.': 'Sticker added. Drag it in the preview to place it.',
  'Proyecto nuevo ✨': 'New project ✨', 'Recuperando tu proyecto…': 'Restoring your project…', 'Abriendo proyecto…': 'Opening project…',
  'Todavía no hay nada que guardar 🙂': 'Nothing to save yet 🙂', 'Ese archivo no es un proyecto de Clipo (.clipo) o está dañado.': "That file isn't a Clipo project (.clipo) or it's damaged.",
  'No se puede guardar solo en este navegador (¿falta espacio?). Usa «Proyecto → Guardar proyecto».': 'Autosave is not possible in this browser (out of space?). Use "Project → Save project".',
  'Este navegador no permite grabar con el micrófono.': "This browser doesn't allow recording with the microphone.",
  'Para grabar, abre Clipo desde su dirección https.': 'To record, open Clipo from its https address.',
  'No se pudo usar el micrófono. Revisa que el navegador tenga permiso.': "Couldn't use the microphone. Check that the browser has permission.",
  '¡Voz grabada! Puedes moverla, recortarla o cambiarle el tono 🎙': 'Voice recorded! You can move it, trim it or change its pitch 🎙',
  'No se pudo cambiar el tono de este audio.': "Couldn't change the pitch of this audio.",
  'La canción es demasiado corta para tantas fotos. Recorta algún vídeo o usa una canción más larga.': 'The song is too short for so many photos. Trim a video or use a longer song.',
  'Este navegador no deja poner pantalla completa.': "This browser doesn't allow full screen.",
  'Sin conexión: Clipo sigue funcionando con lo que ya tienes.': 'Offline: Clipo keeps working with what you already have.',
};

const EN_PATTERNS = [
  [/^"(.+)" está en tu vídeo\. ¿Quitarlo también de la línea de tiempo\?$/, '"$1" is in your video. Remove it from the timeline too?'],
  [/^¿Eliminar la fila «(.+)» y su audio\?$/, 'Delete the row "$1" and its audio?'],
  [/^¿Eliminar la fila «(.+)» y sus (\d+) audios\?$/, 'Delete the row "$1" and its $2 audio clips?'],
  [/^¿Abrir «(.+)»\? Se cerrará el proyecto actual\.[\s\S]*$/, 'Open "$1"? The current project will be closed.\n\nIf you want to keep it, use "Save project" first.'],
  [/^(\d+) de (\d+)$/, '$1 of $2'],
  [/^Desde (.+) · dura (.+)$/, 'From $1 · lasts $2'],
  [/^Vídeo · (.+) · clip (\d+) de (\d+)$/, 'Video · $1 · clip $2 of $3'],
  [/^Foto · (.+) · clip (\d+) de (\d+)$/, 'Photo · $1 · clip $2 of $3'],
  [/^Audio · (.+) · empieza en (.+)$/, 'Audio · $1 · starts at $2'],
  [/^Duración: (.+)$/, 'Length: $1'],
  [/^Empieza en (.+) · dura (.+)$/, 'Starts at $1 · lasts $2'],
  [/^Quedan (.+)$/, '$1 left'],
  [/^Descargar (\w+) · (.+) MB$/, 'Download $1 · $2 MB'],
  [/^(.+) — doble clic para añadir$/, '$1 — double-click to add'],
  [/^Transición: (.+)$/, (m, a) => 'Transition: ' + I18N.t(a)],
  [/^Se grabará desde la línea blanca \((.+)\) mientras se reproduce el vídeo\.$/, 'Recording starts at the white line ($1) while the video plays.'],
  [/^Proyecto guardado \((.+) MB\)\. Ábrelo con «Proyecto → Abrir proyecto»\.$/, 'Project saved ($1 MB). Open it with "Project → Open project".'],
  [/^Proyecto «(.+)» recuperado\. Sigue donde lo dejaste 🙂$/, 'Project "$1" restored. Pick up where you left off 🙂'],
  [/^«(.+)» abierto ✨$/, '"$1" opened ✨'],
  [/^Listo: cada foto dura (.+) s y el vídeo acaba con la canción 🎵$/, 'Done: each photo lasts $1 s and the video ends with the song 🎵'],
  [/^«(.+)» es ahora una fila de voz: la música bajará sola$/, '"$1" is now a voice row: music will lower automatically'],
  [/^«(.+)» ya no baja la música$/, '"$1" no longer lowers the music'],
  [/^«(.+)» añadido donde está la línea blanca$/, (m, a) => `"${I18N.t(a)}" added at the white line`],
  [/^"(.+)" no es un vídeo, foto ni audio\.$/, '"$1" is not a video, photo or audio file.'],
  [/^No se pudo abrir "(.+)"\. Prueba con MP4, JPG, PNG o MP3\.$/, 'Couldn\'t open "$1". Try MP4, JPG, PNG or MP3.'],
  [/^(\d+) archivos? en tu biblioteca$/, (m, n) => `${n} file${n === '1' ? '' : 's'} in your library`],
  [/^(\d+) elementos? no se pudo recuperar \(falta el archivo\)\.$/, '$1 item(s) could not be restored (file missing).'],
  [/^(.+) — haz clic en el nombre para cambiarlo$/, '$1 — click the name to rename it'],
  [/^Clip (\d+) de (\d+)$/, 'Clip $1 of $2'],
  [/^Nombre del proyecto$/, 'Project name'],
  [/^Fila de voz.*$/, 'Voice row: music lowers automatically while it plays. Click to turn off'],
];

const I18N = {
  lang: 'es',
  missing: new Set(),

  init() {
    let saved = null;
    try { saved = localStorage.getItem('clipo.lang'); } catch (_) {}
    this.lang = saved || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
    document.documentElement.lang = this.lang;
    const b = $('#btnLang');
    if (b) {
      b.querySelector('span').textContent = this.lang === 'es' ? 'EN' : 'ES';
      b.title = this.lang === 'es' ? 'Change language to English' : 'Cambiar a español';
      b.onclick = () => this.set(this.lang === 'es' ? 'en' : 'es');
    }
    if (this.lang === 'es') return;
    document.title = this.t(document.title);
    const pn = $('#projectName');
    if (pn && pn.value === 'Mi vídeo') pn.value = 'My video';
    this.apply(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') this.node(m.target);
        else if (m.type === 'attributes') this.attrs(m.target);
        else for (const n of m.addedNodes) this.apply(n);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label', 'placeholder', 'alt'] });
  },

  async set(lang) {
    try { localStorage.setItem('clipo.lang', lang); } catch (_) {}
    if (Store.pending) await Store.save();
    location.reload();
  },

  t(s) {
    if (this.lang === 'es' || !s) return s;
    if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
    for (const [re, rep] of EN_PATTERNS) if (re.test(s)) return s.replace(re, rep);
    return s;
  },

  skip(el) { return !el || !el.closest || !!el.closest('[data-noi18n], .clip-name, .mc-name, textarea, script, style'); },

  node(n) {
    if (n.nodeType !== 3 || this.busy) return;
    const p = n.parentElement;
    if (this.skip(p)) return;
    const raw = n.nodeValue, txt = raw.trim();
    if (!txt || !/[a-záéíóúñ¿¡]/i.test(txt)) return;
    const tr = this.t(txt);
    if (tr !== txt) {
      this.busy = true;
      n.nodeValue = raw.replace(txt, tr);
      this.busy = false;
    } else if (/[áéíóúñ¿¡]/i.test(txt) || txt.length > 3) this.missing.add(txt);
  },

  attrs(el) {
    if (el.nodeType !== 1 || this.busy) return;
    for (const a of ['title', 'aria-label', 'placeholder', 'alt']) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const tr = this.t(v.trim());
      if (tr !== v.trim()) { this.busy = true; el.setAttribute(a, tr); this.busy = false; }
    }
  },

  apply(root) {
    if (!root) return;
    if (root.nodeType === 3) { this.node(root); return; }
    if (root.nodeType !== 1 || this.skip(root)) return;
    this.attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) this.node(n);
      else this.attrs(n);
    }
  },
};
const T = s => I18N.t(s);
