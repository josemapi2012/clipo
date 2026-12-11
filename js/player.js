'use strict';
/* ==========================================================
   Reproductor: sincroniza vídeos/audios y pinta cada fotograma
   en un <canvas> (lo mismo que se graba al exportar).
   ========================================================== */

const Player = {
  els: new Map(),   // id de clip/audio -> { el, mediaId, src, gain }
  dirty: true,
  hit: [],
  disp: {},          // tamaño con el que se dibujó cada clip (para encuadrarlo arrastrando)          // cajas de los textos dibujados (para arrastrarlos)
  guide: null,
  t0: 0, w0: 0, waitSince: 0,
  muted: false,
  volume: 1,

  init() {
    this.canvas = $('#preview');
    this.ctx = this.canvas.getContext('2d');
    this.pool = $('#mediaPool');
    this.filterOK = typeof this.ctx.filter === 'string';
    this.blurC = document.createElement('canvas');
    this.blurX = this.blurC.getContext('2d');
    this.resizeCanvas(1);
    new ResizeObserver(() => this.fit()).observe($('#previewWrap'));

    this.canvas.addEventListener('pointerdown', e => this.onDown(e));
    this.canvas.addEventListener('pointermove', e => this.onMove(e));
    this.canvas.addEventListener('pointerup', e => this.onUp(e));
    this.canvas.addEventListener('pointercancel', e => this.onUp(e));
    this.canvas.addEventListener('dblclick', () => {
      if (S.selected && S.selected.type === 'text') { const ta = $('#inspector textarea'); if (ta) { ta.focus(); ta.select(); } }
    });
    if (document.fonts) document.fonts.ready.then(() => { this.dirty = true; });

    const loop = now => { if (!S.exporting) this.tick(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  },

  /* ---------- Tamaño ---------- */
  resizeCanvas(scale = 1) {
    const a = ASPECTS[S.project.aspect];
    this.canvas.width = Math.round(a.w * scale / 2) * 2;
    this.canvas.height = Math.round(a.h * scale / 2) * 2;
    this.aspect = S.project.aspect;
    const bw = this.filterOK ? 160 : 24;
    this.blurC.width = bw;
    this.blurC.height = Math.max(2, Math.round(bw * this.canvas.height / this.canvas.width));
    this.fit();
    this.dirty = true;
  },
  ensureAspect() { if (this.aspect !== S.project.aspect && !S.exporting) this.resizeCanvas(1); },
  fit() {
    const r = $('#previewWrap').getBoundingClientRect();
    const pad = 22, aw = Math.max(50, r.width - pad * 2), ah = Math.max(50, r.height - pad * 2);
    const ar = this.canvas.width / this.canvas.height;
    let w = aw, h = w / ar;
    if (h > ah) { h = ah; w = h * ar; }
    this.canvas.style.width = Math.floor(w) + 'px';
    this.canvas.style.height = Math.floor(h) + 'px';
  },

  /* ---------- Audio ---------- */
  ensureAudio() {
    if (!this.actx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.actx = new Ctx();
      this.master = this.actx.createGain();
      this.monitor = this.actx.createGain();
      this.dest = this.actx.createMediaStreamDestination ? this.actx.createMediaStreamDestination() : null;
      this.master.connect(this.monitor);
      this.monitor.connect(this.actx.destination);
      if (this.dest) this.master.connect(this.dest);
      this.applyMonitor();
    }
    if (this.actx.state === 'suspended') this.actx.resume();
  },
  /* Volumen de la vista previa (no afecta al vídeo exportado) */
  setMuted(m) { this.muted = m; this.applyMonitor(); },
  setVolume(v) { this.volume = clamp(v, 0, 1); if (this.volume > 0) this.muted = false; this.applyMonitor(); },
  applyMonitor() {
    if (!this.monitor) return;
    const silent = S.exporting || this.muted || (S.recording && !Recorder.hear);
    this.monitor.gain.value = silent ? 0 : this.volume * this.volume;
  },

  elFor(item, tag) {
    const m = S.media.get(item.mediaId);
    if (!m) return null;
    // Audio con el tono cambiado: se usa la versión procesada (si aún no está, se prepara)
    const src = tag === 'audio' && item.pitch ? Pitch.url(m, item.pitch) : m.url;
    let e = this.els.get(item.id);
    if (e && (e.mediaId !== item.mediaId || e.srcUrl !== src)) { this.dropEl(item.id); e = null; }
    if (!src) return null;
    if (!e) {
      const el = document.createElement(tag);
      el.preload = 'auto';
      el.playsInline = true;
      el.src = src;
      el.addEventListener('seeked', () => { this.dirty = true; });
      el.addEventListener('loadeddata', () => { this.dirty = true; });
      this.pool.appendChild(el);
      e = { el, mediaId: item.mediaId, srcUrl: src, src: null, gain: null };
      this.els.set(item.id, e);
    }
    if (!e.gain && this.actx) {
      try {
        e.src = this.actx.createMediaElementSource(e.el);
        e.gain = this.actx.createGain();
        e.src.connect(e.gain);
        e.gain.connect(this.master);
      } catch (err) { console.warn(err); }
    }
    return e;
  },
  dropEl(id) {
    const e = this.els.get(id);
    if (!e) return;
    try { e.el.pause(); } catch (_) {}
    if (e.gain) e.gain.disconnect();
    e.el.removeAttribute('src');
    e.el.load();
    e.el.remove();
    this.els.delete(id);
  },
  cleanup() {
    const ids = new Set([...S.project.clips.map(c => c.id), ...S.project.audio.map(a => a.id)]);
    for (const id of [...this.els.keys()]) if (!ids.has(id)) this.dropEl(id);
  },
  setGain(e, g) {
    if (e.gain) e.gain.gain.value = g;
    else e.el.volume = clamp(g, 0, 1);
  },

  /* ---------- Control ---------- */
  /* Reproduce un trocito (para enseñar una transición) y se para solo */
  preview(from, dur) {
    this.pause();
    this.seek(from);
    this.play();
    this.stopAt = from + dur;
  },
  play() {
    this.stopAt = null;
    if (S.playing) return;
    this.ensureAudio();
    const total = totalDuration();
    if (total <= 0) { toast('Primero añade algún vídeo o foto 🙂'); return; }
    if (S.time >= total - 0.05) S.time = 0;
    S.playing = true;
    this.t0 = S.time; this.w0 = performance.now(); this.waitSince = 0;
    this.ui();
  },
  pause() {
    S.playing = false;
    for (const e of this.els.values()) if (!e.el.paused) e.el.pause();
    this.dirty = true;
    this.ui();
  },
  toggle() { S.playing ? this.pause() : this.play(); },
  seek(t) {
    S.time = clamp(t, 0, Math.max(0, totalDuration()));
    if (S.playing) { this.t0 = S.time; this.w0 = performance.now(); }
    this.dirty = true;
  },
  ui() {
    const b = $('#btnPlay');
    b.innerHTML = icon(S.playing ? 'pause' : 'play');
    const f = $('#fsPlay');
    if (f) f.innerHTML = icon(S.playing ? 'pause' : 'play');
    b.title = S.playing ? 'Pausa (Espacio)' : 'Reproducir (Espacio)';
  },

  /* ---------- Bucle principal ---------- */
  tick(now) {
    layout();
    const total = totalDuration();
    if (S.playing) {
      let t = this.t0 + (now - this.w0) / 1000;
      if (this.waiting(now)) { this.w0 = now - (S.time - this.t0) * 1000; t = S.time; }
      if (t >= total) {
        S.time = total;
        this.sync(total, false);
        this.draw(total);
        this.pause();
        if (S.exporting) Exporter.finish();
        this.after();
        return;
      }
      S.time = t;
      this.dirty = true;
      if (this.stopAt != null && t >= this.stopAt) { this.stopAt = null; this.pause(); }
    } else if (S.time > total) { S.time = total; this.dirty = true; }
    this.sync(S.time, S.playing);
    if (this.dirty) { this.dirty = false; this.draw(S.time); }
    this.after();
  },
  after() {
    Timeline.updatePlayhead();
    App.updateTime();
    if (S.exporting) Exporter.progress();
  },

  /* ¿Hay algún vídeo visible que todavía no puede reproducirse? (para no adelantar el reloj) */
  waiting(now) {
    const sc = this.scene(S.time);
    let w = false;
    for (const c of [sc.a, sc.b]) {
      if (!c || c.kind !== 'video') continue;
      const local = S.time - c.start;
      if (local < 0 || local > clipDur(c)) continue;
      const m = S.media.get(c.mediaId);
      if (!m || c.in + local * spd(c) >= m.duration - 0.1) continue;
      const e = this.els.get(c.id);
      if (!e || e.el.seeking || e.el.readyState < 3) w = true;
    }
    if (!w) { this.waitSince = 0; return false; }
    if (!this.waitSince) this.waitSince = now;
    return now - this.waitSince < 2500;
  },

  /* Qué clips se ven en el instante t (uno, o dos durante una transición) */
  half(a, b) { return Math.min(0.4, a ? clipDur(a) / 3 : 0.4, clipDur(b) / 3); },
  scene(t) {
    const cl = S.project.clips, n = cl.length;
    if (!n) return {};
    const end = cl[n - 1].start + clipDur(cl[n - 1]);
    if (t > end + 1e-6) return {};
    let i = cl.findIndex(c => t < c.start + clipDur(c));
    if (i < 0) i = n - 1;
    const c = cl[i], nx = cl[i + 1], pv = cl[i - 1];
    if (nx && nx.transition !== 'none') {
      const h = this.half(c, nx);
      if (t >= nx.start - h) return { a: c, b: nx, p: clamp((t - nx.start + h) / (2 * h), 0, 1), type: nx.transition };
    }
    if (c.transition !== 'none') {
      const h = this.half(pv, c);
      if (t < c.start + h) return { a: pv || null, b: c, p: clamp((t - c.start + h) / (2 * h), 0, 1), type: c.transition };
    }
    return { a: c };
  },

  sync(t, playing) {
    const p = S.project;
    const sc = this.scene(t);
    const vis = new Set([sc.a, sc.b].filter(Boolean).map(c => c.id));
    const tracks = p.audioTracks || [];
    const mutedTracks = new Set(tracks.filter(x => x.muted).map(x => x.id));
    const voiceTracks = new Set(tracks.filter(x => x.voice).map(x => x.id));
    const duck = 1 - 0.75 * this.duckAt(t, voiceTracks, mutedTracks);

    for (const c of p.clips) {
      if (c.kind !== 'video') continue;
      const isVis = vis.has(c.id);
      const soon = !isVis && c.start - t > 0 && c.start - t < 2.5;
      if (!isVis && !soon) {
        const e = this.els.get(c.id);
        if (e && !e.el.paused) e.el.pause();
        continue;
      }
      const e = this.elFor(c, 'video');
      if (!e) continue;
      const m = S.media.get(c.mediaId);
      const local = t - c.start, sp = spd(c);
      const maxT = Math.max(0, m.duration - 0.04);
      const raw = c.in + local * sp;
      const shouldPlay = playing && isVis && local >= 0 && raw < maxT;
      this.drive(e.el, clamp(raw, c.in, maxT), shouldPlay, sp, true);
      let g = c.volume * duck;
      if (local < 0 || !isVis) g = 0;
      else if (local > clipDur(c)) g *= clamp(1 - (local - clipDur(c)) / 0.35, 0, 1);
      this.setGain(e, g);
    }

    for (const a of p.audio) {
      const d = aDur(a), sp = spd(a);
      const local = t - a.start;
      const isVis = local >= 0 && local < d;
      const soon = local < 0 && local > -2.5;
      if (!isVis && !soon) {
        const e = this.els.get(a.id);
        if (e && !e.el.paused) e.el.pause();
        continue;
      }
      const e = this.elFor(a, 'audio');
      if (!e) continue;
      const m = S.media.get(a.mediaId);
      const maxT = Math.max(0, m.duration - 0.04);
      const raw = a.in + local * sp;
      this.drive(e.el, clamp(raw, a.in, maxT), playing && isVis && raw < maxT, sp, a.keepPitch !== false);
      let g = a.volume;
      if (a.fadeIn) g *= clamp(local / Math.min(1.5, d / 3), 0, 1);
      if (a.fadeOut) g *= clamp((d - local) / Math.min(2.5, d / 3), 0, 1);
      if (!voiceTracks.has(a.track)) g *= duck;
      this.setGain(e, isVis && !mutedTracks.has(a.track) ? g : 0);
    }

    // Fundido de todo el sonido al empezar y al acabar
    if (this.master) this.master.gain.value = this.fadeAt(t);
  },

  /* 0 = no suena ninguna voz, 1 = hay una voz sonando (con subida y bajada suaves) */
  duckAt(t, voiceTracks, mutedTracks) {
    if (!voiceTracks.size) return 0;
    let d = 0;
    for (const a of S.project.audio) {
      if (!voiceTracks.has(a.track) || mutedTracks.has(a.track)) continue;
      const s = a.start, e = s + aDur(a);
      if (t >= s && t <= e) return 1;
      if (t < s && t > s - 0.3) d = Math.max(d, 1 - (s - t) / 0.3);
      if (t > e && t < e + 0.6) d = Math.max(d, 1 - (t - e) / 0.6);
    }
    return d;
  },

  /* Fundido al principio y al final del vídeo (1 = normal, 0 = negro / silencio) */
  fadeAt(t) {
    if (!S.project.fades) return 1;
    const total = totalDuration();
    const F = Math.min(1, total / 4);
    if (!F) return 1;
    return clamp(Math.min(t / F, (total - t) / F), 0, 1);
  },

  drive(el, desired, shouldPlay, rate = 1, keepPitch = true) {
    if (el.playbackRate !== rate) el.playbackRate = rate;
    if ('preservesPitch' in el) { if (el.preservesPitch !== keepPitch) el.preservesPitch = keepPitch; }
    else { el.webkitPreservesPitch = keepPitch; el.mozPreservesPitch = keepPitch; }
    if (shouldPlay) {
      if (el.paused) {
        if (Math.abs(el.currentTime - desired) > 0.05) el.currentTime = desired;
        const pr = el.play();
        if (pr && pr.catch) pr.catch(() => {});
      } else if (!el.seeking && Math.abs(el.currentTime - desired) > 0.3 * Math.max(1, rate)) {
        el.currentTime = desired;
      }
    } else {
      if (!el.paused) el.pause();
      if (!el.seeking && Math.abs(el.currentTime - desired) > 0.03) el.currentTime = desired;
    }
  },

  /* ---------- Dibujo ---------- */
  draw(t) {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    ctx.save();
    ctx.globalAlpha = 1; ctx.filter = 'none';
    ctx.fillStyle = S.project.bg || '#000';
    ctx.fillRect(0, 0, W, H);
    const sc = this.scene(t);
    if (sc.b) this.drawTransition(sc, t);
    else if (sc.a) this.drawClip(sc.a, t);
    this.drawTexts(t);
    const fade = this.fadeAt(t);
    if (fade < 1) { ctx.globalAlpha = 1 - fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (!S.exporting) this.drawOverlay();
    ctx.restore();
  },

  drawTransition({ a, b, p, type }, t) {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    const e = easeInOut(p);
    switch (type) {
      case 'dissolve':
        if (a) this.drawClip(a, t);
        this.drawClip(b, t, { alpha: e });
        break;
      case 'black':
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        if (p < 0.5) { if (a) this.drawClip(a, t, { alpha: 1 - p * 2 }); }
        else this.drawClip(b, t, { alpha: (p - 0.5) * 2 });
        break;
      case 'white':
        if (p < 0.5) { if (a) this.drawClip(a, t); } else this.drawClip(b, t);
        ctx.globalAlpha = 1 - Math.abs(p - 0.5) * 2;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
        break;
      case 'zoom':
        if (a) this.drawClip(a, t, { scale: 1 + e * 0.5, alpha: 1 - e });
        this.drawClip(b, t, { scale: 1.3 - 0.3 * e, alpha: e });
        break;
      case 'slide':
        if (a) this.drawClip(a, t, { dx: -e });
        this.drawClip(b, t, { dx: 1 - e });
        break;
      default:
        this.drawClip(p < 0.5 && a ? a : b, t);
    }
  },

  drawClip(c, t, o = {}) {
    const m = S.media.get(c.mediaId);
    if (!m) return;
    let src, sw, sh;
    if (c.kind === 'video') {
      const e = this.els.get(c.id);
      if (!e || e.el.readyState < 2 || !e.el.videoWidth) return;
      src = e.el; sw = src.videoWidth; sh = src.videoHeight;
    } else {
      if (!m.img) return;
      src = m.img; sw = m.w; sh = m.h;
    }
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    const local = t - c.start;
    const rot = (((c.rot || 0) % 360) + 360) % 360;
    const rad = rot * Math.PI / 180;
    const side = rot === 90 || rot === 270;
    const ew = side ? sh : sw, eh = side ? sw : sh;   // tamaño ya girado
    let scale = o.scale || 1;
    if (c.kind === 'image' && c.kenburns) scale *= 1 + 0.1 * clamp(local / clipDur(c), 0, 1);

    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : clamp(o.alpha, 0, 1);
    ctx.translate(W / 2 + (o.dx || 0) * W, H / 2);
    ctx.scale(scale, scale);
    const f = this.filterOK ? filterCSS(c) : 'none';

    if (c.fit === 'blur') {
      const bw = this.blurC.width, bh = this.blurC.height, bx = this.blurX;
      const s2 = Math.max(bw / ew, bh / eh);
      bx.clearRect(0, 0, bw, bh);
      bx.save();
      if (this.filterOK) bx.filter = `blur(${(bw / 36).toFixed(1)}px)`;
      bx.translate(bw / 2, bh / 2);
      bx.rotate(rad);
      bx.drawImage(src, -sw * s2 / 2, -sh * s2 / 2, sw * s2, sh * s2);
      bx.restore();
      if (this.filterOK) ctx.filter = (f === 'none' ? '' : f + ' ') + 'brightness(0.72)';
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.blurC, -W * 0.56, -H * 0.56, W * 1.12, H * 1.12);
      if (!this.filterOK) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-W / 2, -H / 2, W, H); }
    }
    let s = c.fit === 'cover' ? Math.max(W / ew, H / eh) : Math.min(W / ew, H / eh);
    s *= c.zoom || 1;
    const dw = ew * s, dh = eh * s;
    this.disp[c.id] = { dw, dh };
    // Encuadre: con zoom se puede mover la imagen sin dejar huecos
    ctx.translate((c.px || 0) * Math.max(0, (dw - W) / 2), (c.py || 0) * Math.max(0, (dh - H) / 2));
    ctx.rotate(rad);
    if (c.flip) ctx.scale(-1, 1);
    ctx.filter = f;
    ctx.drawImage(src, -sw * s / 2, -sh * s / 2, sw * s, sh * s);
    ctx.restore();
  },

  drawTexts(t) {
    this.hit = [];
    for (const x of S.project.texts) {
      if (t < x.start || t >= x.start + x.dur) continue;
      this.drawText(x, t - x.start);
    }
  },

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  },

  drawText(x, local) {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    const u = Math.min(W, H) / 720;
    const font = x.style === 'sticker'
      ? { css: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif', weight: 400 }
      : FONTS.find(f => f.id === x.font) || FONTS[0];
    const size = x.size * u;
    let txt = (x.text || '').trim() ? x.text : ' ';
    if (x.style === 'titulo' || x.style === 'contorno') txt = txt.toUpperCase();
    ctx.save();
    ctx.font = `${font.weight} ${size}px ${font.css}`;
    // Ajuste de línea automático para que el texto no se salga (importante en vertical)
    const maxLine = W * 0.9 - size * 0.84;
    const lines = [];
    for (const para of txt.split('\n')) {
      let cur = '';
      for (const w of para.split(' ')) {
        const test = cur ? cur + ' ' + w : w;
        if (cur && ctx.measureText(test).width > maxLine) { lines.push(cur); cur = w; }
        else cur = test;
      }
      lines.push(cur);
    }
    const widths = lines.map(l => ctx.measureText(l).width);
    const maxW = Math.max(...widths, size * 0.5);
    const fit = maxW > maxLine ? maxLine / maxW : 1;   // una palabra muy larga: encogemos
    const lh = size * 1.18;
    const totalH = lines.length * lh;

    // Animación
    let alpha = 1, sc = 1, dy = 0, chars = Infinity;
    // En pausa enseñamos el texto completo, para poder editarlo cómodamente
    const anim = (S.playing || S.exporting) ? x.anim : 'none';
    switch (anim) {
      case 'fade': alpha = clamp(local / 0.5, 0, 1); break;
      case 'pop': sc = Math.max(0.01, easeOutBack(clamp(local / 0.45, 0, 1))); alpha = clamp(local / 0.15, 0, 1); break;
      case 'up': { const k = easeOut(clamp(local / 0.55, 0, 1)); dy = (1 - k) * 50 * u; alpha = k; break; }
      case 'type': { const total = lines.join('').length; chars = Math.floor(total * clamp(local / Math.max(0.6, Math.min(2.5, total * 0.06)), 0, 1)); break; }
    }
    if (anim !== 'none') alpha *= clamp((x.dur - local) / 0.3, 0, 1);

    const cx = x.x * W, cy = x.y * H + dy;
    const padX = size * 0.42, padY = size * 0.2;
    const bw = maxW + padX * 2, bh = totalH + padY * 2;
    ctx.globalAlpha = alpha;
    sc *= fit;
    ctx.translate(cx, cy);
    if (x.rot) ctx.rotate(x.rot * Math.PI / 180);
    ctx.scale(sc, sc);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';

    const color = x.color || '#ffffff';
    if (x.style === 'caja') {
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = size * 0.3; ctx.shadowOffsetY = size * 0.08;
      this.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, size * 0.22); ctx.fill();
      ctx.shadowColor = 'transparent';
    } else if (x.style === 'subtitulo') {
      ctx.fillStyle = 'rgba(0,0,0,.66)';
      this.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, size * 0.18); ctx.fill();
    }

    let left = chars;
    lines.forEach((line, i) => {
      let part = line;
      if (left !== Infinity) { part = line.slice(0, Math.max(0, left)); left -= line.length; }
      if (!part) return;
      const lx = -widths[i] / 2, ly = -totalH / 2 + lh * (i + 0.5);
      switch (x.style) {
        case 'caja':
          ctx.fillStyle = luminance(color) > 0.6 ? '#111111' : '#ffffff';
          ctx.fillText(part, lx, ly);
          break;
        case 'subtitulo':
          ctx.fillStyle = color; ctx.fillText(part, lx, ly);
          break;
        case 'contorno':
          ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#000';
          ctx.strokeText(part, lx, ly);
          ctx.fillStyle = color; ctx.fillText(part, lx, ly);
          break;
        case 'neon':
          ctx.shadowColor = color; ctx.shadowBlur = size * 0.55;
          ctx.lineWidth = size * 0.05; ctx.strokeStyle = color;
          ctx.strokeText(part, lx, ly);
          ctx.fillStyle = '#ffffff'; ctx.fillText(part, lx, ly);
          ctx.shadowBlur = size * 0.25; ctx.fillText(part, lx, ly);
          ctx.shadowColor = 'transparent';
          break;
        case 'sticker':
          ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = size * 0.12; ctx.shadowOffsetY = size * 0.05;
          ctx.fillStyle = color; ctx.fillText(part, lx, ly);
          ctx.shadowColor = 'transparent';
          break;
        case 'titulo':
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillText(part, lx + size * 0.05, ly + size * 0.06);
          ctx.fillStyle = color; ctx.fillText(part, lx, ly);
          break;
        default:
          ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = size * 0.25; ctx.shadowOffsetY = size * 0.04;
          ctx.fillStyle = color; ctx.fillText(part, lx, ly);
          ctx.shadowColor = 'transparent';
      }
    });
    ctx.restore();
    this.hit.push({ id: x.id, x: cx - bw / 2 * sc, y: cy - bh / 2 * sc, w: bw * sc, h: bh * sc });
  },

  drawOverlay() {
    const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    const u = Math.min(W, H) / 720;
    if (this.guide) {
      ctx.save(); ctx.strokeStyle = '#d946ef'; ctx.lineWidth = 2 * u; ctx.setLineDash([8 * u, 6 * u]);
      if (this.guide.v) { ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); }
      if (this.guide.h) { ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); }
      ctx.restore();
    }
    if (S.selected && S.selected.type === 'text') {
      const h = this.hit.find(b => b.id === S.selected.id);
      if (h) {
        ctx.save();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * u; ctx.setLineDash([7 * u, 5 * u]);
        ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4 * u;
        ctx.strokeRect(h.x - 4 * u, h.y - 4 * u, h.w + 8 * u, h.h + 8 * u);
        ctx.restore();
      }
    }
  },

  /* ---------- Arrastrar textos sobre la vista previa ---------- */
  toCanvas(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * this.canvas.width / r.width, y: (e.clientY - r.top) * this.canvas.height / r.height };
  },
  hitTest(p) {
    for (let i = this.hit.length - 1; i >= 0; i--) {
      const h = this.hit[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) return h;
    }
    return null;
  },
  onDown(e) {
    this.ensureAudio();
    if (document.fullscreenElement) { this.toggle(); return; }
    const p = this.toCanvas(e);
    const h = this.hitTest(p);
    if (h) {
      const x = S.project.texts.find(o => o.id === h.id);
      if (!x) return;
      if (!S.selected || S.selected.id !== h.id) App.select('text', h.id);
      this.drag = { id: h.id, sx: p.x, sy: p.y, ox: x.x, oy: x.y, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
      return;
    }
    const c = this.clipUnder();
    if (!S.selected || !c || S.selected.id !== c.id) App.select(c ? 'clip' : null, c ? c.id : null);
    if (c && (c.zoom || 1) > 1) {
      this.pan = { id: c.id, sx: p.x, sy: p.y, ox: c.px || 0, oy: c.py || 0, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    }
  },
  clipUnder() {
    const sc = this.scene(S.time);
    return sc.b && (sc.p >= 0.5 || !sc.a) ? sc.b : sc.a || null;
  },
  onMove(e) {
    const p = this.toCanvas(e);
    if (this.pan) {
      const c = S.project.clips.find(x => x.id === this.pan.id), d = c && this.disp[c.id];
      if (!c || !d) return;
      const W = this.canvas.width, H = this.canvas.height;
      const rx = Math.max(1, (d.dw - W) / 2), ry = Math.max(1, (d.dh - H) / 2);
      c.px = clamp(this.pan.ox + (p.x - this.pan.sx) / rx, -1, 1);
      c.py = clamp(this.pan.oy + (p.y - this.pan.sy) / ry, -1, 1);
      this.pan.moved = true;
      this.dirty = true;
      return;
    }
    if (!this.drag) {
      const c = this.clipUnder();
      this.canvas.style.cursor = this.hitTest(p) ? 'move' : (c && (c.zoom || 1) > 1 ? 'grab' : 'default');
      return;
    }
    const d = this.drag, x = S.project.texts.find(o => o.id === d.id);
    if (!x) return;
    const W = this.canvas.width, H = this.canvas.height;
    let nx = d.ox + (p.x - d.sx) / W, ny = d.oy + (p.y - d.sy) / H;
    if (Math.abs(p.x - d.sx) + Math.abs(p.y - d.sy) > 2) d.moved = true;
    const g = {};
    if (Math.abs(nx - 0.5) < 0.02) { nx = 0.5; g.v = true; }
    if (Math.abs(ny - 0.5) < 0.02) { ny = 0.5; g.h = true; }
    this.guide = (g.v || g.h) ? g : null;
    x.x = clamp(nx, 0.02, 0.98); x.y = clamp(ny, 0.03, 0.97);
    this.dirty = true;
  },
  onUp() {
    if (this.pan) {
      const moved = this.pan.moved;
      this.pan = null;
      if (moved) { commit(); Inspector.render(); }
      return;
    }
    if (!this.drag) return;
    const moved = this.drag.moved;
    this.drag = null; this.guide = null; this.dirty = true;
    if (moved) commit();
  },
};
