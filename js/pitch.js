'use strict';
/* ==========================================================
   Tono (más grave / más agudo) de los audios.
   Se procesa una vez en un Worker y se guarda en memoria;
   el resultado es un WAV que el reproductor usa en lugar
   del original. Nada sale del ordenador.
   ========================================================== */

const Pitch = {
  jobs: new Map(),    // clave -> Promise
  busy: 0,

  key(m, semis) { return m.id + '|' + semis; },

  /* URL del audio con ese tono, o null si se está preparando (empieza a prepararlo) */
  url(m, semis) {
    if (!semis) return m.url;
    m.pitched = m.pitched || {};
    if (m.pitched[semis]) return m.pitched[semis];
    this.prepare(m, semis);
    return null;
  },

  isReady(m, semis) { return !semis || !!(m.pitched && m.pitched[semis]); },

  prepare(m, semis) {
    const k = this.key(m, semis);
    if (this.jobs.has(k)) return this.jobs.get(k);
    const job = this.run(m, semis).then(url => {
      m.pitched = m.pitched || {};
      m.pitched[semis] = url;
      Player.dirty = true;
      if (S.selected && S.selected.type === 'audio') Inspector.render();
      return url;
    }).catch(err => {
      console.warn('tono', err);
      toast('No se pudo cambiar el tono de este audio.', 'error');
      this.jobs.delete(k);
      return null;
    }).finally(() => { this.busy--; this.ui(); });
    this.busy++;
    this.ui();
    this.jobs.set(k, job);
    return job;
  },

  /* Antes de exportar: que todos los tonos estén listos */
  prepareAll() {
    const list = [];
    for (const a of S.project.audio) {
      const m = S.media.get(a.mediaId);
      if (m && a.pitch && !this.isReady(m, a.pitch)) list.push(this.prepare(m, a.pitch));
    }
    return Promise.all(list);
  },

  async run(m, semis) {
    const buf = await m.file.arrayBuffer();
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ab = await new Ctx(1, 44100, 44100).decodeAudioData(buf);
    const channels = [];
    for (let i = 0; i < Math.min(2, ab.numberOfChannels); i++) channels.push(ab.getChannelData(i).slice());
    if (!this.worker) {
      this.worker = new Worker('js/pitch-worker.js?v=7');
      this.worker.onmessage = e => {
        const cb = this.pending && this.pending.get(e.data.id);
        if (cb && e.data.channels) { this.pending.delete(e.data.id); cb(e.data.channels); }
      };
      this.pending = new Map();
    }
    const id = uid();
    const out = await new Promise(res => {
      this.pending.set(id, res);
      this.worker.postMessage({ id, channels, sampleRate: ab.sampleRate, semis }, channels.map(c => c.buffer));
    });
    return URL.createObjectURL(this.wav(out, ab.sampleRate));
  },

  wav(channels, sr) {
    const nc = channels.length, len = channels[0].length;
    const buf = new ArrayBuffer(44 + len * nc * 2);
    const dv = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + len * nc * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, len * nc * 2, true);
    let o = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < nc; c++) {
        const v = Math.max(-1, Math.min(1, channels[c][i]));
        dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
        o += 2;
      }
    }
    return new Blob([buf], { type: 'audio/wav' });
  },

  ui() {
    const el = $('#pitchBusy');
    if (el) el.hidden = this.busy <= 0;
  },
};
