'use strict';
/* ==========================================================
   Grabar voz: cuenta atrás 3-2-1, el vídeo se reproduce
   mientras hablas y la grabación queda en su sitio.
   ========================================================== */

const Recorder = {
  state: 'idle',   // idle | setup | count | rec

  init() {
    this.panel = $('#recPanel');
    $('#btnRecord').onclick = () => (this.state === 'idle' ? this.open() : null);
    this.panel.addEventListener('click', e => {
      const b = e.target.closest('[data-rec]');
      if (!b) return;
      const a = b.dataset.rec;
      if (a === 'start') this.start();
      else if (a === 'stop') this.stop();
      else if (a === 'close') this.close();
      else if (a === 'hear') { this.hear = !this.hear; this.render(); }
    });
    this.panel.addEventListener('change', e => { if (e.target.id === 'recTrack') this.track = e.target.value; });
  },

  supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); },

  open() {
    if (!this.supported()) { toast('Este navegador no permite grabar con el micrófono.', 'error'); return; }
    if (!window.isSecureContext) { toast('Para grabar, abre Clipo desde su dirección https.', 'error'); return; }
    Player.pause();
    const tracks = S.project.audioTracks || [];
    const voice = tracks.find(t => t.voice);
    this.track = this.track && tracks.some(t => t.id === this.track) ? this.track : (voice ? voice.id : 'new');
    this.state = 'setup';
    this.render();
    this.panel.hidden = false;
  },

  close() {
    if (this.state === 'rec' || this.state === 'count') this.stop(true);
    this.state = 'idle';
    this.panel.hidden = true;
    this.releaseMic();
  },

  render() {
    const tracks = S.project.audioTracks || [];
    if (this.state === 'setup') {
      this.panel.innerHTML = `
        <div class="rec-head"><span class="rec-ico">${icon('mic')}</span><div><strong>Grabar voz</strong><small>Se grabará desde la línea blanca (${fmtTime(S.time)}) mientras se reproduce el vídeo.</small></div>
          <button class="icon-btn sm" data-rec="close" title="Cerrar">${icon('x')}</button></div>
        <label class="rec-field"><span>Guardar en la fila</span>
          <select id="recTrack">
            ${tracks.map(t => `<option value="${t.id}" ${this.track === t.id ? 'selected' : ''}>${esc(t.name)}${t.voice ? ' (voz)' : ''}</option>`).join('')}
            <option value="new" ${this.track === 'new' ? 'selected' : ''}>Fila nueva «Voz»</option>
          </select></label>
        <div class="toggle-row"><div><strong>Oír el vídeo mientras grabo</strong><small>Solo con auriculares, para que no se grabe el sonido de los altavoces</small></div>
          <button class="switch ${this.hear ? 'on' : ''}" data-rec="hear" role="switch" aria-checked="${!!this.hear}" aria-label="Oír el vídeo mientras grabo"></button></div>
        <button class="btn-rec" data-rec="start"><span class="rec-dot"></span>Empezar a grabar</button>
        <p class="rec-tip">Para parar: pulsa «Parar» o la barra espaciadora.</p>`;
    } else if (this.state === 'rec') {
      this.panel.innerHTML = `
        <div class="rec-live"><span class="rec-dot live"></span><strong id="recTime">0:00.0</strong><span class="muted">Grabando…</span>
          <button class="btn-stop" data-rec="stop">${icon('pause')}Parar</button></div>`;
    }
  },

  async start() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      toast('No se pudo usar el micrófono. Revisa que el navegador tenga permiso.', 'error', 6000);
      return;
    }
    Player.ensureAudio();
    // Cuenta atrás sobre la vista previa
    this.state = 'count';
    this.panel.hidden = true;
    const ov = $('#countdown');
    ov.hidden = false;
    for (const n of [3, 2, 1]) {
      if (this.state !== 'count') { ov.hidden = true; return; }
      ov.textContent = n;
      ov.classList.remove('beat'); void ov.offsetWidth; ov.classList.add('beat');
      await new Promise(r => setTimeout(r, 800));
    }
    ov.hidden = true;
    if (this.state !== 'count') return;

    const types = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
    const mime = types.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (_) { return false; } }) || '';
    this.mime = mime;
    this.chunks = [];
    const rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.rec = rec;
    rec.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
    rec.onstop = () => this.finish();
    rec.onstart = () => {
      this.startAt = S.time;
      S.recording = true;
      Player.applyMonitor();
      Player.play();
      this.state = 'rec';
      this.render();
      this.panel.hidden = false;
      this.tick();
    };
    rec.start(500);
  },

  tick() {
    if (this.state !== 'rec') return;
    const el = $('#recTime');
    if (el) el.textContent = fmtTime(S.time - this.startAt);
    // Si el vídeo llega al final, paramos solos
    if (!S.playing && S.time >= totalDuration() - 0.05 && S.time - this.startAt > 0.3) { this.stop(); return; }
    requestAnimationFrame(() => this.tick());
  },

  stop(discard) {
    if (this.state === 'count') { this.state = 'idle'; this.releaseMic(); return; }
    if (!this.rec) return;
    this.discard = !!discard;
    this.endAt = S.time;
    Player.pause();
    S.recording = false;
    Player.applyMonitor();
    if (this.rec.state !== 'inactive') this.rec.stop();
    this.state = 'idle';
    this.panel.hidden = true;
  },

  releaseMic() {
    if (this.stream) { for (const t of this.stream.getTracks()) t.stop(); this.stream = null; }
  },

  async finish() {
    this.releaseMic();
    const rec = this.rec;
    this.rec = null;
    if (this.discard || !this.chunks.length) return;
    const type = (this.mime || (rec && rec.mimeType) || 'audio/webm').split(';')[0];
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    const n = [...S.media.values()].filter(m => /^Voz \d+\./.test(m.name)).length + 1;
    const file = new File(this.chunks, `Voz ${n}.${ext}`, { type });
    this.chunks = [];
    const list = await MediaLib.importFiles([file]);
    if (!list.length) return;
    let track = this.track;
    const dur = list[0].duration;
    // Si en esa fila ya hay algo justo ahí, la ponemos en una fila de voz nueva para no descuadrarla
    if (track !== 'new' && !audioFree(track, this.startAt, this.startAt + dur)) track = 'new';
    if (track === 'new' || !(S.project.audioTracks || []).some(t => t.id === track)) {
      const t = addTrack(T('Voz'));
      t.voice = true;
      track = t.id;
      this.track = track;
    }
    MediaLib.addMany(list, { time: this.startAt, track, select: true });
    Player.seek(this.startAt);
    toast('¡Voz grabada! Puedes moverla, recortarla o cambiarle el tono 🎙', 'ok', 4000);
  },
};
