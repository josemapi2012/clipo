'use strict';
/* ==========================================================
   Exportar: se reproduce el proyecto en el canvas y se graba
   con MediaRecorder (imagen + sonido). Todo ocurre en local.
   ========================================================== */

const Exporter = {
  q: 720,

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
        this.q = +b.dataset.q;
        $$('.q-card', this.modal).forEach(x => x.classList.toggle('active', x === b));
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
    const mime = this.pickMime();
    const mp4 = mime.includes('mp4');
    $('#exportNote').innerHTML = `Tu vídeo dura <b>${fmtTime(total, false)}</b>, así que tardará más o menos eso: se graba en tiempo real.` +
      (mp4 ? ` Se guardará en <b>MP4</b>, que funciona en móviles, WhatsApp, Instagram, TikTok y YouTube.`
           : ` <b>Este navegador no sabe crear MP4</b> y lo guardará en WebM. Para tenerlo en MP4, abre Clipo en <b>Chrome, Edge o Safari</b>.`);
    $('.export-note', this.modal).classList.toggle('warn', !mp4);
    this.step('setup');
    this.modal.hidden = false;
    setTimeout(() => $('#exportName').focus(), 50);
  },

  close() {
    if (S.exporting) { this.abort(); return; }
    this.modal.hidden = true;
    const v = $('#exportVideo');
    v.pause();
  },

  async start() {
    Player.ensureAudio();
    if (Player.actx && Player.actx.state !== 'running') { try { await Player.actx.resume(); } catch (_) {} }
    const mime = this.pickMime();
    this.mime = mime;
    this.name = ($('#exportName').value || 'Mi vídeo').trim().replace(/[\\/:*?"<>|]+/g, '-');

    S.selectedBackup = S.selected;
    S.exporting = true;
    Player.pause();
    Player.resizeCanvas(this.q === 1080 ? 1.5 : 1);
    if (Player.monitor) Player.monitor.gain.value = 0;   // en silencio mientras graba
    this.step('progress');
    $('#exportBar').style.width = '0%';
    $('#exportPct').textContent = '0%';
    $('#exportLeft').textContent = 'Preparando…';
    const pv = $('#exportPreview');
    pv.width = Math.round(Player.canvas.width / 3); pv.height = Math.round(Player.canvas.height / 3);
    this.pctx = pv.getContext('2d');

    // Colocamos todo en el segundo 0 y esperamos a que el primer vídeo esté listo
    Player.seek(0);
    Player.sync(0, false);
    await this.waitReady();
    if (!S.exporting) return;
    Player.draw(0);

    const vstream = Player.canvas.captureStream(30);
    const tracks = [...vstream.getVideoTracks()];
    if (Player.dest) tracks.push(...Player.dest.stream.getAudioTracks());
    const stream = new MediaStream(tracks);
    let rec;
    try {
      rec = new MediaRecorder(stream, {
        mimeType: mime || undefined,
        videoBitsPerSecond: this.q === 1080 ? 10_000_000 : 6_000_000,
        audioBitsPerSecond: 192_000,
      });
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
  },

  finish() {
    // Llamado por el reproductor al llegar al final
    if (!this.rec) return;
    this.stopTicker();
    $('#exportLeft').textContent = 'Terminando…';
    const rec = this.rec;
    setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, 120);
  },

  async done() {
    const type = (this.mime || 'video/webm').split(';')[0];
    let blob = new Blob(this.chunks, { type });
    // MP4 clásico con el índice al principio: el que mejor aceptan móviles y redes sociales
    if (type.includes('mp4')) blob = await Mp4Fix.fix(blob);
    this.chunks = [];
    this.rec = null;
    this.cleanup();
    if (!blob.size) { toast('El vídeo salió vacío. Inténtalo de nuevo.', 'error'); this.step('setup'); return; }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(blob);
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const a = $('#exportDownload');
    a.href = this.url;
    a.download = `${this.name || 'video'}.${ext}`;
    a.querySelector('span').textContent = `Descargar ${ext.toUpperCase()} · ${(blob.size / 1048576).toFixed(1)} MB`;
    const v = $('#exportVideo');
    v.src = this.url;
    this.step('done');
    toast('¡Vídeo creado! 🎉', 'ok');
  },

  abort() {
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
