'use strict';
/* ==========================================================
   Exportar: se reproduce el proyecto en el canvas y se graba
   con MediaRecorder (imagen + sonido). Todo ocurre en local.
   ========================================================== */

const EXPORT_PRESETS = {
  whatsapp: { scale: 1, vbr: 2500000, abr: 128000 },
  normal: { scale: 1, vbr: 6000000, abr: 192000 },
  youtube: { scale: 1.5, vbr: 10000000, abr: 192000 },
};

const Exporter = {
  preset: 'normal',
  kind: 'video',

  init() {
    this.modal = $('#exportModal');
    this.box = $('.modal', this.modal);
    $('#btnExport').onclick = () => this.open();
    $('#exportClose').onclick = () => this.close();
    $('#exportCancel').onclick = () => this.close();
    $('#exportBack').onclick = () => this.close();
    $('#exportAbort').onclick = () => this.abort();
    $('#exportStart').onclick = () => this.start();
    for (const b of $$('.q-card', this.modal)) {
      b.onclick = () => {
        this.preset = b.dataset.preset;
        $$('.q-card', this.modal).forEach(x => x.classList.toggle('active', x === b));
        this.note();
      };
    }
    for (const b of $$('#exportKind button')) {
      b.onclick = () => {
        this.kind = b.dataset.kind;
        $$('#exportKind button').forEach(x => x.classList.toggle('active', x === b));
        $('#exportDest').hidden = this.kind !== 'video';
        $('#exportStart').lastChild.textContent = this.kind === 'video' ? 'Crear vídeo' : this.kind === 'audio' ? 'Crear audio' : 'Crear GIF';
        this.note();
      };
    }
    this.modal.addEventListener('pointerdown', e => {
      if (e.target === this.modal && this.box.dataset.step !== 'progress') this.close();
    });
    document.addEventListener('visibilitychange', () => {
      if (S.exporting && document.hidden) toast('Vuelve a esta pestaña: el vídeo se está creando y puede ir más lento.', 'error', 6000);
    });
  },

  supported() {
    return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  },

  pickAudioMime() {
    const list = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    return list.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (_) { return false; } }) || '';
  },

  /* Texto de ayuda según lo elegido (duración, formato y tamaño aproximado) */
  note() {
    const total = totalDuration();
    const el = $('#exportNote'), box = $('.export-note', this.modal);
    let html = '', warn = false;
    if (this.kind === 'video') {
      const mp4 = this.pickMime().includes('mp4');
      const pr = EXPORT_PRESETS[this.preset];
      const mb = (pr.vbr + pr.abr) * total / 8 / 1048576;
      html = `Tu vídeo dura <b>${fmtTime(total, false)}</b> y tardará más o menos eso en crearse. Ocupará unos <b>${Math.max(0.1, mb).toFixed(mb < 10 ? 1 : 0)} MB</b>.`;
      if (this.preset === 'whatsapp' && mb > 16) { html += ` Es largo para WhatsApp: puede que lo comprima. Si puedes, recórtalo.`; warn = true; }
      if (mp4) html += ` Se guardará en <b>MP4</b>, que funciona en móviles, WhatsApp, Instagram, TikTok y YouTube.`;
      else { html += ` <b>Este navegador no sabe crear MP4</b> y lo guardará en WebM. Para tenerlo en MP4, abre Clipo en <b>Chrome, Edge o Safari</b>.`; warn = true; }
    } else if (this.kind === 'audio') {
      const m4a = this.pickAudioMime().includes('mp4');
      html = `Se guardará solo el sonido (músicas, voces y el audio de los vídeos) en <b>${m4a ? 'M4A' : 'WebM'}</b>. Tardará <b>${fmtTime(total, false)}</b>.`;
    } else {
      html = `Un GIF es una animación sin sonido, ideal para memes y mensajes. Tardará <b>${fmtTime(total, false)}</b>.`;
      if (total > 15) { html += ` Tu vídeo es largo para un GIF y pesará mucho: mejor que dure menos de 15 segundos.`; warn = true; }
    }
    el.innerHTML = html;
    box.classList.toggle('warn', warn);
  },

  pickMime() {
    const list = [
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1.4d0028,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    return list.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (_) { return false; } }) || '';
  },

  step(s) { this.box.dataset.step = s; },

  open() {
    const total = totalDuration();
    if (!S.project.clips.length && !S.project.texts.length) { toast('Añade algo a tu vídeo antes de exportar 🙂'); return; }
    if (!this.supported()) { toast('Tu navegador no permite exportar vídeo. Prueba con Chrome, Edge o Firefox.', 'error', 6000); return; }
    Player.pause();
    $('#exportName').value = ($('#projectName').value || 'Mi vídeo').trim();
    this.note();
    this.step('setup');
    this.modal.hidden = false;
    setTimeout(() => $('#exportName').focus(), 50);
  },

  close() {
    if (S.exporting) { this.abort(); return; }
    this.modal.hidden = true;
    $('#exportVideo').pause();
    $('#exportAudio').pause();
  },

  async start() {
    Player.ensureAudio();
    if (Player.actx && Player.actx.state !== 'running') { try { await Player.actx.resume(); } catch (_) {} }
    const kind = this.kind, pr = EXPORT_PRESETS[this.preset];
    this.runKind = kind;
    const mime = kind === 'audio' ? this.pickAudioMime() : this.pickMime();
    this.mime = mime;
    await Pitch.prepareAll();
    this.name = ($('#exportName').value || 'Mi vídeo').trim().replace(/[\\/:*?"<>|]+/g, '-');

    S.selectedBackup = S.selected;
    S.exporting = true;
    Player.pause();
    Player.resizeCanvas(kind === 'video' ? pr.scale : 1);
    if (Player.monitor) Player.monitor.gain.value = 0;   // en silencio mientras graba
    this.step('progress');
    $('#exportBar').style.width = '0%';
    $('#exportPct').textContent = '0%';
    $('#exportLeft').textContent = 'Preparando…';
    $('#exportTitle').textContent = kind === 'video' ? 'Creando tu vídeo…' : kind === 'audio' ? 'Creando tu audio…' : 'Creando tu GIF…';
    const pv = $('#exportPreview');
    pv.width = Math.round(Player.canvas.width / 3); pv.height = Math.round(Player.canvas.height / 3);
    this.pctx = pv.getContext('2d');

    // Colocamos todo en el segundo 0 y esperamos a que el primer vídeo esté listo
    Player.seek(0);
    Player.sync(0, false);
    await this.waitReady();
    if (!S.exporting) return;
    Player.draw(0);

    if (kind === 'gif') {
      // GIF: tomamos fotogramas del canvas mientras se reproduce
      const W = Player.canvas.width, H = Player.canvas.height, k = 480 / Math.max(W, H);
      const gc = document.createElement('canvas');
      gc.width = Math.round(W * k / 2) * 2; gc.height = Math.round(H * k / 2) * 2;
      this.gif = { enc: new GifEncoder(gc.width, gc.height), ctx: gc.getContext('2d', { willReadFrequently: true }), w: gc.width, h: gc.height, next: 0, fps: 10 };
      this.startedAt = performance.now();
      this.startTicker();
      Player.play();
      return;
    }
    const vstream = Player.canvas.captureStream(30);
    const tracks = kind === 'audio' ? [] : [...vstream.getVideoTracks()];
    if (Player.dest) tracks.push(...Player.dest.stream.getAudioTracks());
    const stream = new MediaStream(tracks);
    let rec;
    try {
      rec = new MediaRecorder(stream, kind === 'audio'
        ? { mimeType: mime || undefined, audioBitsPerSecond: 192000 }
        : { mimeType: mime || undefined, videoBitsPerSecond: pr.vbr, audioBitsPerSecond: pr.abr });
    } catch (err) {
      console.error(err);
      toast('No se pudo empezar a grabar en este navegador.', 'error');
      this.cleanup(); this.step('setup');
      return;
    }
    this.rec = rec;
    this.chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
    rec.onstop = () => this.done();
    rec.onerror = e => { console.error(e); toast('Hubo un problema al grabar el vídeo.', 'error'); this.abort(); };
    rec.start(1000);
    this.startedAt = performance.now();
    this.startTicker();
    Player.play();
  },

  waitReady() {
    return new Promise(res => {
      const t0 = performance.now();
      const check = () => {
        if (!S.exporting) return res();
        const sc = Player.scene(0);
        const ok = [sc.a, sc.b].filter(Boolean).every(c => {
          if (c.kind !== 'video') return true;
          const e = Player.els.get(c.id);
          return e && e.el.readyState >= 3 && !e.el.seeking;
        });
        if (ok || performance.now() - t0 > 4000) res();
        else setTimeout(check, 50);
      };
      check();
    });
  },

  /* Un "metrónomo" en un Worker: sigue funcionando aunque el navegador frene requestAnimationFrame */
  startTicker() {
    const tick = () => Player.tick(performance.now());
    try {
      const code = `setInterval(() => postMessage(0), ${Math.round(1000 / 30)});`;
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      this.worker = new Worker(url);
      this.worker.onmessage = tick;
    } catch (_) {
      this.interval = setInterval(tick, Math.round(1000 / 30));
    }
  },
  stopTicker() {
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    if (this.interval) { clearInterval(this.interval); this.interval = null; }
  },

  progress() {
    const total = totalDuration();
    const p = total ? clamp(S.time / total, 0, 1) : 0;
    $('#exportBar').style.width = (p * 100).toFixed(1) + '%';
    $('#exportPct').textContent = Math.floor(p * 100) + '%';
    $('#exportLeft').textContent = `Quedan ${fmtTime(Math.max(0, total - S.time), false)}`;
    if (this.pctx) {
      const c = this.pctx.canvas;
      this.pctx.drawImage(Player.canvas, 0, 0, c.width, c.height);
    }
    const g = this.gif;
    if (g && S.playing) while (S.time >= g.next) { this.gifFrame(); g.next += 1 / g.fps; }
  },

  gifFrame() {
    const g = this.gif;
    g.ctx.drawImage(Player.canvas, 0, 0, g.w, g.h);
    g.enc.addFrame(g.ctx.getImageData(0, 0, g.w, g.h).data, Math.round(100 / g.fps));
  },

  finish() {
    // Llamado por el reproductor al llegar al final
    if (this.gif) {
      this.stopTicker();
      this.gifFrame();
      const blob = this.gif.enc.finish();
      this.gif = null;
      this.cleanup();
      this.showResult(blob, 'gif');
      return;
    }
    if (!this.rec) return;
    this.stopTicker();
    $('#exportLeft').textContent = 'Terminando…';
    const rec = this.rec;
    setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, 120);
  },

  async done() {
    const type = (this.mime || (this.runKind === 'audio' ? 'audio/webm' : 'video/webm')).split(';')[0];
    let blob = new Blob(this.chunks, { type });
    // MP4 clásico con el índice al principio: el que mejor aceptan móviles y redes sociales
    if (type.includes('mp4')) blob = await Mp4Fix.fix(blob);
    this.chunks = [];
    this.rec = null;
    this.cleanup();
    const ext = this.runKind === 'audio' ? (type.includes('mp4') ? 'm4a' : 'webm') : (type.includes('mp4') ? 'mp4' : 'webm');
    this.showResult(blob, ext);
  },

  showResult(blob, ext) {
    if (!blob.size) { toast('El archivo salió vacío. Inténtalo de nuevo.', 'error'); this.step('setup'); return; }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(blob);
    const kind = this.runKind;
    const a = $('#exportDownload');
    a.href = this.url;
    a.download = `${this.name || 'video'}.${ext}`;
    a.querySelector('span').textContent = `Descargar ${ext.toUpperCase()} · ${(blob.size / 1048576).toFixed(1)} MB`;
    const v = $('#exportVideo'), img = $('#exportGif'), au = $('#exportAudio');
    v.hidden = kind !== 'video'; img.hidden = kind !== 'gif'; au.hidden = kind !== 'audio';
    v.removeAttribute('src'); img.removeAttribute('src'); au.removeAttribute('src');
    if (kind === 'video') v.src = this.url;
    else if (kind === 'gif') img.src = this.url;
    else au.src = this.url;
    $('#exportDoneTitle').textContent = kind === 'video' ? '¡Tu vídeo está listo!' : kind === 'audio' ? '¡Tu audio está listo!' : '¡Tu GIF está listo!';
    this.step('done');
    toast(kind === 'gif' ? '¡GIF creado! 🎉' : kind === 'audio' ? '¡Audio creado! 🎉' : '¡Vídeo creado! 🎉', 'ok');
  },

  abort() {
    this.gif = null;
    if (this.rec) {
      this.rec.onstop = null;
      try { if (this.rec.state !== 'inactive') this.rec.stop(); } catch (_) {}
      this.rec = null;
    }
    this.chunks = [];
    this.cleanup();
    this.modal.hidden = true;
    toast('Exportación cancelada');
  },

  cleanup() {
    this.stopTicker();
    S.exporting = false;
    Player.pause();
    Player.applyMonitor();
    Player.resizeCanvas(1);
    S.selected = S.selectedBackup || S.selected;
    Player.dirty = true;
  },
};
