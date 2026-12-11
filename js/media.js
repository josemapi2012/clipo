'use strict';
/* ==========================================================
   Biblioteca de archivos: importar, miniaturas, ondas de audio
   Todo se lee en local con URL.createObjectURL: nada se sube.
   ========================================================== */

const PEAKS_PER_SEC = 50;

const EXT = {
  video: ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'ogv', 'avi', '3gp'],
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'svg', 'heic'],
  audio: ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'opus', 'weba'],
};

const MediaLib = {
  init() {
    const grid = $('#mediaGrid');
    grid.addEventListener('click', e => {
      const add = e.target.closest('[data-add]');
      if (add) { const m = S.media.get(add.dataset.add); if (m && m.ready) this.addMany([m], { select: true }); return; }
      const del = e.target.closest('[data-del]');
      if (del) { this.remove(del.dataset.del); return; }
    });
    grid.addEventListener('dblclick', e => {
      const card = e.target.closest('.media-card');
      if (!card || e.target.closest('button')) return;
      const m = S.media.get(card.dataset.id);
      if (m && m.ready) this.addMany([m], { select: true });
    });
    grid.addEventListener('dragstart', e => {
      const card = e.target.closest('.media-card');
      if (!card) return;
      e.dataTransfer.setData('application/x-clipo', card.dataset.id);
      e.dataTransfer.effectAllowed = 'copy';
      const m = S.media.get(card.dataset.id);
      Timeline.dragKind = m ? m.kind : null;
    });
    grid.addEventListener('dragend', () => { Timeline.dragKind = null; Timeline.hideMarker(); });
    this.renderBin();
  },

  detectKind(f) {
    const t = f.type || '';
    if (t.startsWith('video/')) return 'video';
    if (t.startsWith('image/')) return 'image';
    if (t.startsWith('audio/')) return 'audio';
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    for (const k in EXT) if (EXT[k].includes(ext)) return k;
    return null;
  },

  /* opts.ids   -> conservar estos identificadores (al recuperar un proyecto)
     opts.store -> guardar el archivo en el navegador (por defecto, sí) */
  async importFiles(fileList, opts = {}) {
    const files = Array.from(fileList || []);
    if (!files.length) return [];
    // Primero creamos todas las tarjetas (con efecto de carga), luego cargamos en paralelo
    const jobs = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const kind = this.detectKind(f);
      if (!kind) { toast(`"${f.name}" no es un vídeo, foto ni audio.`, 'error'); continue; }
      const id = (opts.ids && opts.ids[i]) || uid();
      const m = { id, name: f.name, kind, file: f, url: URL.createObjectURL(f), duration: 0, w: 0, h: 0, thumbs: [], thumbCount: 0, peaks: null, ready: false };
      S.media.set(m.id, m);
      jobs.push({ m, f });
    }
    this.renderBin();
    const results = await Promise.all(jobs.map(async ({ m, f }) => {
      try {
        if (m.kind === 'video') await this.loadVideo(m, f);
        else if (m.kind === 'image') await this.loadImage(m);
        else await this.loadAudio(m, f);
        m.ready = true;
        if (opts.store !== false) Store.putMedia(m, f);
        return m;
      } catch (err) {
        console.warn(err);
        S.media.delete(m.id);
        URL.revokeObjectURL(m.url);
        toast(`No se pudo abrir "${m.name}". Prueba con MP4, JPG, PNG o MP3.`, 'error', 5000);
        return null;
      }
    }));
    this.renderBin();
    return results.filter(Boolean);
  },

  waitMeta(el) {
    return new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('timeout')), 20000);
      el.addEventListener('loadedmetadata', () => { clearTimeout(to); res(); }, { once: true });
      el.addEventListener('error', () => { clearTimeout(to); rej(new Error('decode')); }, { once: true });
    });
  },

  async fixDuration(el) {
    // Algunos WebM no traen duración: forzamos al navegador a calcularla
    if (isFinite(el.duration) && el.duration > 0) return el.duration;
    return new Promise(res => {
      const done = () => { el.removeEventListener('durationchange', check); res(isFinite(el.duration) ? el.duration : 0); };
      const check = () => { if (isFinite(el.duration)) { el.currentTime = 0; done(); } };
      el.addEventListener('durationchange', check);
      el.currentTime = 1e9;
      setTimeout(done, 4000);
    });
  },

  async loadVideo(m, f) {
    const v = document.createElement('video');
    v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = m.url;
    await this.waitMeta(v);
    m.duration = await this.fixDuration(v);
    if (!v.videoWidth) {
      // Vídeo sin imagen (p. ej. un .webm de solo audio): lo tratamos como audio
      m.kind = 'audio';
      v.removeAttribute('src'); v.load();
      return this.loadAudio(m, f);
    }
    if (!m.duration) throw new Error('sin duración');
    m.w = v.videoWidth; m.h = v.videoHeight;
    v.removeAttribute('src'); v.load();
    this.makeThumbs(m).catch(e => console.warn('miniaturas', e));
  },

  async makeThumbs(m) {
    const v = document.createElement('video');
    v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = m.url;
    await new Promise((res, rej) => {
      v.addEventListener('loadeddata', res, { once: true });
      v.addEventListener('error', rej, { once: true });
    });
    const n = clamp(Math.ceil(m.duration / 2), 3, 60);
    m.thumbCount = n;
    const th = 80, tw = Math.round(th * (m.w / m.h || 16 / 9));
    const c = document.createElement('canvas'); c.width = tw; c.height = th;
    const x = c.getContext('2d');
    for (let i = 0; i < n; i++) {
      if (!S.media.has(m.id)) break;
      const t = Math.min(m.duration - 0.05, (i + 0.5) * m.duration / n);
      await new Promise(res => {
        const done = () => { v.removeEventListener('seeked', done); clearTimeout(to); res(); };
        const to = setTimeout(done, 2000);
        v.addEventListener('seeked', done);
        v.currentTime = t;
      });
      x.drawImage(v, 0, 0, tw, th);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.72));
      if (blob) m.thumbs.push(URL.createObjectURL(blob));
      if (i === 0 || i % 5 === 4 || i === n - 1) {
        if (i === 0) this.renderBin();
        Timeline.render();
        if (S.selected && S.selected.type === 'clip' && i === 0) Inspector.render();
      }
    }
    v.removeAttribute('src'); v.load();
  },

  async loadImage(m) {
    const img = new Image();
    img.src = m.url;
    await img.decode();
    m.img = img; m.w = img.naturalWidth || 1280; m.h = img.naturalHeight || 720;
    const th = 120, tw = Math.round(th * m.w / m.h);
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.min(tw, 400)); c.height = th;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
    m.thumbs = [blob ? URL.createObjectURL(blob) : m.url];
    m.thumbCount = 1;
  },

  async loadAudio(m, f) {
    const a = document.createElement('audio');
    a.preload = 'metadata'; a.src = m.url;
    await this.waitMeta(a);
    m.duration = await this.fixDuration(a);
    a.removeAttribute('src'); a.load();
    if (!m.duration) throw new Error('sin duración');
    try {
      const buf = await f.arrayBuffer();
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ac = new Ctx(1, 44100, 44100);
      const ab = await ac.decodeAudioData(buf);
      m.peaks = this.computePeaks(ab);
    } catch (e) { m.peaks = null; }
  },

  computePeaks(ab) {
    const per = Math.max(1, Math.floor(ab.sampleRate / PEAKS_PER_SEC));
    const n = Math.ceil(ab.length / per);
    const out = new Float32Array(n);
    const chans = Math.min(2, ab.numberOfChannels);
    for (let ch = 0; ch < chans; ch++) {
      const d = ab.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        let mx = 0; const end = Math.min(d.length, (i + 1) * per);
        for (let j = i * per; j < end; j += 4) { const v = Math.abs(d[j]); if (v > mx) mx = v; }
        if (mx > out[i]) out[i] = mx;
      }
    }
    let gmax = 0; for (let i = 0; i < n; i++) if (out[i] > gmax) gmax = out[i];
    if (gmax > 0) for (let i = 0; i < n; i++) out[i] /= gmax;
    return out;
  },

  isUsed(id) {
    const p = S.project;
    return p.clips.some(c => c.mediaId === id) || p.audio.some(a => a.mediaId === id);
  },

  remove(id) {
    const m = S.media.get(id);
    if (!m) return;
    if (this.isUsed(id)) {
      if (!confirm(T(`"${m.name}" está en tu vídeo. ¿Quitarlo también de la línea de tiempo?`))) return;
      S.project.clips = S.project.clips.filter(c => c.mediaId !== id);
      S.project.audio = S.project.audio.filter(a => a.mediaId !== id);
      if (S.selected && !selItem()) S.selected = null;
      commit();
      // El historial guarda referencias a este archivo: lo vaciamos para no romper el deshacer
      History.reset();
    }
    S.media.delete(id);
    Store.deleteMedia(id);
    Store.schedule();
    this.renderBin();
  },

  /* Añade recursos a la línea de tiempo.
     opts.time  -> posición donde se soltaron (si no, al final)
     opts.select -> seleccionar el último añadido */
  addMany(list, opts = {}) {
    if (!list.length) return;
    const wasEmpty = totalDuration() === 0;
    const p = S.project;
    let vIndex = null;
    if (opts.time != null) {
      layout();
      vIndex = p.clips.filter(c => c.start + clipDur(c) / 2 < opts.time).length;
    }
    // Los audios empiezan donde se sueltan o, si no, en la línea de reproducción
    let audioAt = opts.time;
    if (audioAt == null) {
      audioAt = S.time;
      const mainEnd = layout();
      if (mainEnd > 0 && audioAt >= mainEnd - 0.05) audioAt = 0;
    }
    let newRow = null;
    let last = null;
    for (const m of list) {
      if (m.kind === 'audio') {
        const a = { id: uid(), mediaId: m.id, start: Math.max(0, audioAt), in: 0, out: m.duration, volume: 1, fadeIn: false, fadeOut: false, track: null };
        p.audio.push(a);
        if (opts.track === 'new' && !newRow) newRow = addTrack().id;
        placeAudio(a, newRow || (opts.track === 'new' ? null : opts.track) || null);
        audioAt = a.start + m.duration;
        last = { type: 'audio', id: a.id };
      } else {
        const c = {
          id: uid(), mediaId: m.id, kind: m.kind,
          in: 0, out: m.kind === 'video' ? m.duration : 4,
          volume: 1, filter: 'none', adj: { b: 100, c: 100, s: 100 },
          fit: 'blur', transition: 'none', kenburns: m.kind === 'image',
        };
        if (p.autoTransition && p.clips.length) c.transition = p.autoTransition;
        if (vIndex == null) p.clips.push(c); else p.clips.splice(vIndex++, 0, c);
        last = { type: 'clip', id: c.id };
      }
    }
    if (opts.select && last) S.selected = last;
    commit();
    this.renderBin();
    if (wasEmpty) Timeline.fit();
  },

  renderBin() {
    const grid = $('#mediaGrid');
    const items = [...S.media.values()];
    $('#mediaEmpty').hidden = items.length > 0;
    grid.innerHTML = items.map(m => {
      const thumb = m.kind !== 'audio' && m.thumbs[0] ? `style="background-image:url('${m.thumbs[0]}')"` : '';
      const kindIc = m.kind === 'video' ? 'film' : m.kind === 'image' ? 'image' : 'music';
      return `<div class="media-card ${m.kind} ${m.ready ? '' : 'loading'}" draggable="${m.ready}" data-id="${m.id}" title="${esc(m.name)}${m.ready ? ' — doble clic para añadir' : ''}">
        <div class="mc-thumb" ${thumb}>
          ${m.kind === 'audio' ? icon('music') : ''}
          <span class="mc-kind">${icon(kindIc)}</span>
          ${m.duration && m.kind !== 'image' ? `<span class="mc-dur">${fmtTime(m.duration, false)}</span>` : ''}
          ${this.isUsed(m.id) ? `<span class="mc-used" title="Ya está en tu vídeo">${icon('check')}</span>` : ''}
          ${m.ready ? `<button class="mc-add" data-add="${m.id}" title="Añadir al vídeo">${icon('plus')}</button>` : ''}
        </div>
        <div class="mc-name">${esc(m.name)}</div>
        <button class="mc-del" data-del="${m.id}" title="Quitar de la biblioteca">×</button>
      </div>`;
    }).join('');
  },

  /* Proyecto de ejemplo: tres "fotos" generadas al vuelo + un título */
  async demo() {
    const specs = [
      { a: '#7c3aed', b: '#ec4899', label: 'Escena 1' },
      { a: '#0ea5e9', b: '#22c55e', label: 'Escena 2' },
      { a: '#f59e0b', b: '#ef4444', label: 'Escena 3' },
    ];
    const files = [];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const c = document.createElement('canvas'); c.width = 1600; c.height = 1000;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 1600, 1000); g.addColorStop(0, s.a); g.addColorStop(1, s.b);
      x.fillStyle = g; x.fillRect(0, 0, 1600, 1000);
      for (let k = 0; k < 14; k++) {
        x.globalAlpha = 0.08 + Math.random() * 0.14;
        x.fillStyle = '#fff';
        x.beginPath(); x.arc(Math.random() * 1600, Math.random() * 1000, 40 + Math.random() * 220, 0, Math.PI * 2); x.fill();
      }
      x.globalAlpha = 0.9; x.fillStyle = '#fff'; x.font = '800 120px "Plus Jakarta Sans", system-ui, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s.label, 800, 500);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      files.push(new File([blob], `ejemplo-${i + 1}.png`, { type: 'image/png' }));
    }
    const list = await this.importFiles(files);
    S.project.clips = []; S.project.texts = []; S.project.audio = [];
    this.addMany(list);
    const cl = S.project.clips;
    if (cl[1]) cl[1].transition = 'dissolve';
    if (cl[2]) cl[2].transition = 'slide';
    S.project.texts.push(newText({ text: 'MI PRIMER VÍDEO', style: 'titulo', size: 96, y: 0.45, anim: 'pop' }, 0.3, 3));
    S.project.texts.push(newText({ text: 'Hecho con Clipo en un minuto', style: 'subtitulo', size: 40, y: 0.86, anim: 'fade' }, 4.6, 3.2));
    commit();
    Timeline.fit();
    toast('¡Listo! Pulsa reproducir o la barra espaciadora ▶', 'ok');
  },
};

function newText(p = {}, start = S.time, dur = 3) {
  if (p.text) p = Object.assign({}, p, { text: T(p.text) });
  return Object.assign({
    id: uid(), text: T('Escribe algo'), start: Math.max(0, start), dur,
    style: 'clasico', font: 'sans', size: 64, color: '#ffffff', x: 0.5, y: 0.5, anim: 'fade',
  }, p, { id: uid(), start: Math.max(0, start), dur });
}
