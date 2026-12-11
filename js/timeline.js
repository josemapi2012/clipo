'use strict';
/* ==========================================================
   Línea de tiempo: 3 pistas (texto, vídeo, música)
   - Vídeo: "magnética", los clips van seguidos y se reordenan
   - Texto y música: se colocan libremente (con imán a bordes)
   ========================================================== */

const LABEL_W = 128;

const Timeline = {
  PAD: 20,
  drag: null,
  dragKind: null,

  init() {
    this.scroll = $('#tlScroll');
    this.content = $('#tlContent');
    this.ruler = $('#tlRuler');
    this.tText = $('#trackText');
    this.tVideo = $('#trackVideo');
    this.audioRows = $('#audioRows');
    this.rowAdd = $('#rowAdd');
    this.playhead = $('#playhead');
    this.marker = $('#dropMarker');

    this.content.addEventListener('pointerdown', e => this.onDown(e));
    this.content.addEventListener('pointermove', e => this.onMove(e));
    this.content.addEventListener('pointerup', e => this.onUp(e));
    this.content.addEventListener('pointercancel', e => this.onUp(e));

    // Controles de las filas de audio (nombre, silenciar, borrar, añadir)
    this.content.addEventListener('click', e => {
      const mute = e.target.closest('[data-track-mute]');
      if (mute) {
        const t = S.project.audioTracks.find(x => x.id === mute.dataset.trackMute);
        if (t) { t.muted = !t.muted; commit(); }
        return;
      }
      const voice = e.target.closest('[data-track-voice]');
      if (voice) {
        const t = S.project.audioTracks.find(x => x.id === voice.dataset.trackVoice);
        if (t) { t.voice = !t.voice; commit(); toast(t.voice ? `«${t.name}» es ahora una fila de voz: la música bajará sola` : `«${t.name}» ya no baja la música`, 'ok', 2500); }
        return;
      }
      const del = e.target.closest('[data-track-del]');
      if (del) { this.deleteTrack(del.dataset.trackDel); return; }
      if (e.target.closest('#btnAddTrack')) {
        const t = addTrack();
        commit();
        const inp = this.audioRows.querySelector(`[data-track-name="${t.id}"]`);
        if (inp) { inp.focus(); inp.select(); }
      }
    });
    this.content.addEventListener('change', e => {
      const n = e.target.closest('[data-track-name]');
      if (!n) return;
      const t = S.project.audioTracks.find(x => x.id === n.dataset.trackName);
      if (t) { t.name = n.value.trim() || t.name; commit(); }
    });
    this.content.addEventListener('keydown', e => {
      if (e.target.matches('[data-track-name]') && e.key === 'Enter') e.target.blur();
    });

    this.scroll.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.setZoom(S.pps * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX);
      } else if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && this.scroll.scrollHeight <= this.scroll.clientHeight + 2) {
        e.preventDefault();
        this.scroll.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    // Soltar archivos de la biblioteca o del ordenador
    this.scroll.addEventListener('dragover', e => {
      const types = Array.from(e.dataTransfer.types || []);
      if (!types.includes('application/x-clipo') && !types.includes('Files')) return;
      e.preventDefault(); e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      this.scroll.classList.add('drop-hover');
      if (this.dragKind && this.dragKind !== 'audio') this.showInsertMarker(this.timeAt(e.clientX));
      else this.showMarkerAt(this.timeAt(e.clientX));
      this.rowAdd.classList.toggle('drop-target', (this.dragKind === 'audio' || !this.dragKind) && this.audioRowAt(e.clientY) === 'new');
    });
    this.scroll.addEventListener('dragleave', e => {
      if (e.target === this.scroll || !this.scroll.contains(e.relatedTarget)) { this.scroll.classList.remove('drop-hover'); this.hideMarker(); this.rowAdd.classList.remove('drop-target'); }
    });
    this.scroll.addEventListener('drop', async e => {
      e.preventDefault(); e.stopPropagation();
      this.scroll.classList.remove('drop-hover'); this.hideMarker();
      this.rowAdd.classList.remove('drop-target');
      $('#dropOverlay').classList.remove('show');
      const t = this.timeAt(e.clientX);
      const track = this.audioRowAt(e.clientY);
      const id = e.dataTransfer.getData('application/x-clipo');
      if (id) {
        const m = S.media.get(id);
        if (m && m.ready) MediaLib.addMany([m], { time: t, select: true, track });
      } else if (e.dataTransfer.files && Array.from(e.dataTransfer.files).some(f => ProjectIO.isProjectFile(f))) {
        ProjectIO.openFile(Array.from(e.dataTransfer.files).find(f => ProjectIO.isProjectFile(f)));
      } else if (e.dataTransfer.files && e.dataTransfer.files.length) {
        const list = await MediaLib.importFiles(e.dataTransfer.files);
        MediaLib.addMany(list, { time: t, track });
      }
      this.dragKind = null;
    });

    const slider = $('#zoomSlider');
    slider.addEventListener('input', () => this.setZoom(this.sliderToPps(+slider.value)));
    $('#btnZoomIn').onclick = () => this.setZoom(S.pps * 1.4);
    $('#btnZoomOut').onclick = () => this.setZoom(S.pps / 1.4);
    $('#btnFit').onclick = () => this.fit();

    document.addEventListener('pointerdown', e => {
      const pop = $('#popover');
      if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.junction')) pop.hidden = true;
    });

    new ResizeObserver(() => this.render()).observe(this.scroll);
    this.render();
  },

  /* ---------- Coordenadas ---------- */
  timeAt(clientX) {
    const r = this.tVideo.getBoundingClientRect();
    return Math.max(0, (clientX - r.left - this.PAD) / S.pps);
  },
  xOf(t) { return this.PAD + t * S.pps; },

  /* ---------- Zoom ---------- */
  sliderToPps(v) { return 6 * Math.pow(400 / 6, v / 100); },
  ppsToSlider(p) { return Math.log(p / 6) / Math.log(400 / 6) * 100; },
  setZoom(pps, anchorX) {
    pps = clamp(pps, 6, 400);
    const r = this.scroll.getBoundingClientRect();
    const ax = anchorX == null ? (this.playheadVisible() ? this.tVideo.getBoundingClientRect().left + this.xOf(S.time) : r.left + r.width / 2) : anchorX;
    const t = this.timeAt(ax);
    const offset = ax - r.left;
    S.pps = pps;
    this.render();
    this.scroll.scrollLeft = LABEL_W + this.xOf(t) - offset;
  },
  playheadVisible() {
    const x = LABEL_W + this.xOf(S.time) - this.scroll.scrollLeft;
    return x > LABEL_W && x < this.scroll.clientWidth;
  },
  fit() {
    const total = totalDuration();
    const w = this.scroll.clientWidth - LABEL_W - this.PAD * 2 - 30;
    S.pps = clamp(w / Math.max(total, 4), 6, 400);
    this.render();
    this.scroll.scrollLeft = 0;
  },

  /* ---------- Pintar ---------- */
  render() {
    if (!this.scroll) return;
    const total = totalDuration();
    const vw = this.scroll.clientWidth - LABEL_W;
    const laneW = Math.max(vw, this.PAD * 2 + (total + Math.max(8, total * 0.3)) * S.pps);
    this.content.style.width = (LABEL_W + laneW) + 'px';
    this.renderAudio(laneW);
    for (const l of $$('.tl-lane', this.content)) l.style.width = laneW + 'px';
    this.renderRuler(laneW);
    this.renderVideo();
    this.renderFree('text', this.tText, S.project.texts);
    this.updatePlayhead();
    const sl = $('#zoomSlider');
    sl.value = this.ppsToSlider(S.pps);
    sl.style.setProperty('--p', sl.value + '%');
    const has = !!selItem();
    $('#btnDuplicate').disabled = !has;
    $('#btnDelete').disabled = !has;
    $('#btnSplit').disabled = !S.project.clips.length && !S.project.texts.length && !S.project.audio.length;
  },

  renderRuler(laneW) {
    const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
    const step = steps.find(s => s * S.pps >= 70) || 600;
    let html = '';
    for (let t = 0; this.xOf(t) <= laneW; t += step) {
      html += `<span class="tick" style="left:${this.xOf(t)}px">${step < 1 ? fmtTime(t) : fmtTime(t, false)}</span>`;
    }
    this.ruler.innerHTML = html;
    const minor = step * S.pps / 5;
    this.ruler.style.backgroundImage = `repeating-linear-gradient(to right, #34344a 0 1px, transparent 1px ${minor}px)`;
    this.ruler.style.backgroundPositionX = this.PAD + 'px';
  },

  renderVideo() {
    const clips = S.project.clips;
    const sel = S.selected;
    let html = '';
    if (!clips.length) html = `<div class="lane-empty">${icon('film')}Arrastra aquí tus vídeos y fotos</div>`;
    clips.forEach((c, i) => {
      const m = S.media.get(c.mediaId);
      const x = this.xOf(c.start), w = Math.max(6, clipDur(c) * S.pps);
      const isSel = sel && sel.type === 'clip' && sel.id === c.id;
      html += `<div class="clip clip-video ${c.kind} ${isSel ? 'selected' : ''}" data-type="clip" data-id="${c.id}" style="left:${x}px;width:${w}px">
        <div class="thumbs">${this.tiles(c, m, w)}</div>
        ${c.filter && c.filter !== 'none' ? `<span class="clip-fx">✦ ${esc((FILTERS.find(f => f.id === c.filter) || {}).name || '')}</span>` : ''}
        <div class="clip-info"><span class="clip-name">${esc(m ? m.name : 'Archivo no disponible')}</span>${(c.speed || 1) !== 1 && c.kind === 'video' ? `<span class="clip-badge">${String(c.speed).replace('.', ',')}×</span>` : ''}<span class="clip-dur">${fmtTime(clipDur(c))}</span></div>
        <div class="handle l" title="Recortar inicio"></div><div class="handle r" title="Recortar final"></div>
      </div>`;
      if (i > 0) {
        const tr = TRANSITIONS.find(t => t.id === c.transition) || TRANSITIONS[0];
        html += `<button class="junction ${c.transition !== 'none' ? 'has' : ''}" data-junction="${c.id}" style="left:${x}px" title="Transición: ${tr.name}">${icon(c.transition !== 'none' ? 'diamond' : 'plus')}</button>`;
      }
    });
    this.tVideo.innerHTML = html;
  },

  tiles(c, m, w) {
    if (!m || !m.thumbs.length) return '';
    const h = 62;
    const ar = m.w && m.h ? m.w / m.h : 16 / 9;
    const tw = clamp(h * ar, 34, 120);
    const n = Math.min(160, Math.ceil(w / tw));
    let s = '';
    for (let i = 0; i < n; i++) {
      let k = 0;
      if (m.kind === 'video') {
        const t = c.in + (i * tw + tw / 2) / S.pps * spd(c);
        k = clamp(Math.floor(t / m.duration * m.thumbCount), 0, m.thumbs.length - 1);
      }
      s += `<div class="tile" style="width:${tw}px;background-image:url('${m.thumbs[k]}')"></div>`;
    }
    return s;
  },

  /* Pistas libres: los elementos que se solapan bajan a otra fila */
  lanesOf(type, arr) {
    const items = [...arr].sort((a, b) => a.start - b.start);
    const ends = [], lane = {};
    for (const it of items) {
      const st = it.start, en = it.start + itemDur(type, it);
      let l = ends.findIndex(e => e <= st + 1e-6);
      if (l < 0) { l = ends.length; ends.push(en); } else ends[l] = en;
      lane[it.id] = l;
    }
    return { lane, count: Math.max(1, ends.length) };
  },

  renderFree(type, el, arr) {
    const LH = type === 'text' ? 36 : 44;
    const { lane, count } = this.lanesOf(type, arr);
    el.style.height = (count * LH + 8) + 'px';
    const sel = S.selected;
    let html = '';
    if (!arr.length) {
      html = type === 'text'
        ? `<div class="lane-empty small">${icon('type')}Añade textos desde la pestaña «Texto»</div>`
        : `<div class="lane-empty small">${icon('music')}Arrastra aquí tu música</div>`;
    }
    for (const it of arr) {
      const x = this.xOf(it.start), w = Math.max(6, itemDur(type, it) * S.pps);
      const top = 4 + lane[it.id] * LH;
      const isSel = sel && sel.type === type && sel.id === it.id;
      if (type === 'text') {
        html += `<div class="clip clip-text ${isSel ? 'selected' : ''}" data-type="text" data-id="${it.id}" style="left:${x}px;width:${w}px;top:${top}px;height:${LH - 6}px">
          ${icon('type')}<span class="clip-name">${esc((it.text || '').replace(/\n/g, ' ') || 'Texto')}</span>
          <div class="handle l"></div><div class="handle r"></div></div>`;
      } else {
        const m = S.media.get(it.mediaId);
        html += `<div class="clip clip-audio ${isSel ? 'selected' : ''}" data-type="audio" data-id="${it.id}" style="left:${x}px;width:${w}px;top:${top}px;height:${LH - 6}px">
          <canvas data-wave="${it.id}"></canvas>
          ${it.fadeIn ? '<span class="fade-mark in"></span>' : ''}${it.fadeOut ? '<span class="fade-mark out"></span>' : ''}
          <div class="clip-info">${icon('music')}<span class="clip-name">${esc(m ? m.name : 'Audio')}</span>${(a.speed || 1) !== 1 ? `<span class="clip-badge">${String(a.speed).replace('.', ',')}×</span>` : ''}${a.pitch ? `<span class="clip-badge">tono ${a.pitch > 0 ? '+' : ''}${a.pitch}</span>` : ''}</div>
          <div class="handle l"></div><div class="handle r"></div></div>`;
      }
    }
    el.innerHTML = html;
    if (type === 'audio') {
      for (const cv of $$('canvas[data-wave]', el)) {
        const a = arr.find(o => o.id === cv.dataset.wave);
        if (a) this.drawWave(cv, a, Math.max(6, aDur(a) * S.pps), LH - 8);
      }
    }
  },

  renderAudio(laneW) {
    ensureTracks();
    const p = S.project, sel = S.selected, LH = 50;
    this.audioRows.innerHTML = p.audioTracks.map((tr, ti) => {
      let clips = p.audio.filter(a => a.track === tr.id).map(a => {
        const m = S.media.get(a.mediaId);
        const x = this.xOf(a.start), w = Math.max(6, aDur(a) * S.pps);
        const isSel = sel && sel.type === 'audio' && sel.id === a.id;
        return `<div class="clip clip-audio ${isSel ? 'selected' : ''}" data-type="audio" data-id="${a.id}" style="left:${x}px;width:${w}px;top:5px;height:${LH - 10}px">
          <canvas data-wave="${a.id}"></canvas>
          ${a.fadeIn ? '<span class="fade-mark in"></span>' : ''}${a.fadeOut ? '<span class="fade-mark out"></span>' : ''}
          <div class="clip-info">${icon('music')}<span class="clip-name">${esc(m ? m.name : 'Audio')}</span></div>
          <div class="handle l"></div><div class="handle r"></div></div>`;
      }).join('');
      if (!p.audio.length && ti === 0) clips = `<div class="lane-empty small">${icon('music')}Arrastra aquí tus audios: música o voces</div>`;
      return `<div class="tl-row row-audio ${tr.muted ? 'muted' : ''}" data-track="${tr.id}">
        <div class="tl-label" title="${esc(tr.name)} — haz clic en el nombre para cambiarlo">
          <button class="track-voice ${tr.voice ? 'on' : ''}" data-track-voice="${tr.id}" title="${tr.voice ? 'Fila de voz: la música baja sola mientras suena. Pulsa para quitarlo' : 'Pulsa si esta fila es de voz: la música bajará sola mientras suene'}">${icon(tr.voice ? 'mic' : 'music')}</button>
          <input class="track-name" value="${esc(tr.name)}" data-track-name="${tr.id}" spellcheck="false" aria-label="Nombre de la fila">
          <button class="track-btn ${tr.muted ? 'on' : ''}" data-track-mute="${tr.id}" title="${tr.muted ? 'Activar el sonido de esta fila' : 'Silenciar esta fila (también al exportar)'}">${icon(tr.muted ? 'mute' : 'volume')}</button>
          ${p.audioTracks.length > 1 ? `<button class="track-btn del" data-track-del="${tr.id}" title="Eliminar esta fila">${icon('x')}</button>` : ''}
        </div>
        <div class="tl-lane" style="width:${laneW}px">${clips}</div>
      </div>`;
    }).join('');
    for (const cv of $$('canvas[data-wave]', this.audioRows)) {
      const a = p.audio.find(o => o.id === cv.dataset.wave);
      if (a) this.drawWave(cv, a, Math.max(6, aDur(a) * S.pps), LH - 12);
    }
  },

  deleteTrack(id) {
    const p = S.project;
    const t = p.audioTracks.find(x => x.id === id);
    if (!t || p.audioTracks.length <= 1) return;
    const items = p.audio.filter(a => a.track === id);
    if (items.length && !confirm(T(`¿Eliminar la fila «${t.name}» y ${items.length === 1 ? 'su audio' : 'sus ' + items.length + ' audios'}?`))) return;
    p.audioTracks = p.audioTracks.filter(x => x.id !== id);
    p.audio = p.audio.filter(a => a.track !== id);
    if (S.selected && !selItem()) S.selected = null;
    commit();
  },

  /* ¿Sobre qué fila de audio está el ratón? (id, 'new' para la zona de "añadir fila", o null) */
  audioRowAt(clientY) {
    for (const r of $$('.row-audio', this.audioRows)) {
      const b = r.getBoundingClientRect();
      if (clientY >= b.top && clientY < b.bottom) return r.dataset.track;
    }
    const ra = this.rowAdd.getBoundingClientRect();
    if (clientY >= ra.top && clientY < ra.bottom + 60) return 'new';
    return null;
  },

  /* Bordes de los audios vecinos en la misma fila (para que al recortar no se pisen) */
  neighbours(it, o) {
    let prevEnd = 0, nextStart = Infinity;
    const st = o.start, en = o.start + aDur(o);
    for (const a of S.project.audio) {
      if (a.id === it.id || a.track !== it.track) continue;
      const as = a.start, ae = a.start + aDur(a);
      if (ae <= st + 1e-3) prevEnd = Math.max(prevEnd, ae);
      if (as >= en - 1e-3) nextStart = Math.min(nextStart, as);
    }
    return { prevEnd, nextStart };
  },

  drawWave(cv, a, w, h) {
    const m = S.media.get(a.mediaId);
    const cw = Math.min(Math.round(w), 6000);
    cv.width = cw; cv.height = h;
    cv.style.width = w + 'px';
    const x = cv.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.45)';
    if (!m || !m.peaks) {
      for (let i = 0; i < cw; i += 4) { const v = 0.25 + 0.2 * Math.abs(Math.sin(i * 0.13) * Math.cos(i * 0.031)); x.fillRect(i, h / 2 - v * h / 2, 2, v * h); }
      return;
    }
    const pk = m.peaks, dur = a.out - a.in;
    for (let i = 0; i < cw; i += 3) {
      const t0 = a.in + (i / cw) * dur, t1 = a.in + ((i + 3) / cw) * dur;
      let mx = 0;
      for (let j = Math.floor(t0 * PEAKS_PER_SEC); j <= Math.floor(t1 * PEAKS_PER_SEC) && j < pk.length; j++) if (pk[j] > mx) mx = pk[j];
      const v = Math.max(0.04, mx) * 0.9;
      x.fillRect(i, h / 2 - v * h / 2, 2, v * h);
    }
  },

  markSelection() {
    for (const el of $$('.clip', this.content)) {
      const s = S.selected;
      el.classList.toggle('selected', !!s && s.type === el.dataset.type && s.id === el.dataset.id);
    }
    const has = !!selItem();
    $('#btnDuplicate').disabled = !has;
    $('#btnDelete').disabled = !has;
  },

  updatePlayhead() {
    if (!this.playhead) return;
    const x = LABEL_W + this.xOf(S.time);
    this.playhead.style.transform = `translateX(${x}px)`;
    if (S.playing && !this.drag) {
      const sl = this.scroll.scrollLeft, vw = this.scroll.clientWidth;
      if (x > sl + vw - 60) this.scroll.scrollLeft = x - LABEL_W - 80;
      else if (x < sl + LABEL_W) this.scroll.scrollLeft = Math.max(0, x - LABEL_W - 80);
    }
  },

  /* ---------- Marcadores al soltar ---------- */
  showMarkerAt(t) {
    this.marker.style.left = (LABEL_W + this.xOf(t)) + 'px';
    this.marker.classList.add('show');
  },
  showInsertMarker(t) {
    layout();
    const clips = S.project.clips;
    const idx = clips.filter(c => c.start + clipDur(c) / 2 < t).length;
    const at = idx < clips.length ? clips[idx].start : (clips.length ? clips[clips.length - 1].start + clipDur(clips[clips.length - 1]) : 0);
    this.showMarkerAt(at);
  },
  hideMarker() { this.marker.classList.remove('show'); },

  /* ---------- Imán ---------- */
  snapPoints(selfId) {
    const pts = [0, S.time];
    for (const c of S.project.clips) { pts.push(c.start, c.start + clipDur(c)); }
    for (const x of S.project.texts) if (x.id !== selfId) pts.push(x.start, x.start + x.dur);
    for (const a of S.project.audio) if (a.id !== selfId) pts.push(a.start, a.start + aDur(a));
    return pts;
  },
  snap(t, selfId) {
    const th = 8 / S.pps;
    let best = t, bd = th;
    for (const p of this.snapPoints(selfId)) { const d = Math.abs(p - t); if (d < bd) { bd = d; best = p; } }
    return best;
  },
  snapRange(start, dur, selfId) {
    const th = 8 / S.pps;
    let delta = 0, bd = th;
    for (const p of this.snapPoints(selfId)) {
      const d1 = p - start, d2 = p - (start + dur);
      if (Math.abs(d1) < bd) { bd = Math.abs(d1); delta = d1; }
      if (Math.abs(d2) < bd) { bd = Math.abs(d2); delta = d2; }
    }
    return Math.max(0, start + delta);
  },

  /* ---------- Ratón ---------- */
  onDown(e) {
    if (e.button !== 0) return;
    if (e.target.closest('.tl-label')) return;
    Player.ensureAudio();
    const jn = e.target.closest('.junction');
    if (jn) { this.openTransitionMenu(jn); return; }
    const clipEl = e.target.closest('.clip');
    this.content.setPointerCapture(e.pointerId);
    if (!clipEl) {
      const onRuler = e.target.closest('.row-ruler') || e.target.closest('.playhead');
      if (!onRuler && S.selected) App.select(null);
      this.drag = { mode: 'scrub' };
      this.scrubTo(e);
      return;
    }
    const type = clipEl.dataset.type, id = clipEl.dataset.id;
    const it = findItem(type, id);
    if (!it) return;
    if (!S.selected || S.selected.id !== id) App.select(type, id);
    const h = e.target.closest('.handle');
    this.drag = {
      mode: h ? (h.classList.contains('l') ? 'trimL' : 'trimR') : 'move',
      type, id, x0: e.clientX, y0: e.clientY, orig: JSON.parse(JSON.stringify(it)), moved: false,
    };
  },

  onMove(e) {
    const d = this.drag;
    if (!d) return;
    if (d.mode === 'scrub') { this.scrubTo(e); return; }
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < 3 && Math.abs(e.clientY - d.y0) < 6) return;
    d.moved = true;
    const dt = dx / S.pps;
    const it = findItem(d.type, d.id);
    if (!it) return;
    const o = d.orig;

    if (d.type === 'clip') {
      if (d.mode === 'move') { this.dragReorder(e, d, dx); return; }
      const m = S.media.get(it.mediaId);
      const maxOut = it.kind === 'video' ? (m ? m.duration : o.out) : 3600;
      const sp = spd(it);
      if (d.mode === 'trimR') {
        let out = clamp(o.out + dt * sp, it.in + 0.1, maxOut);
        const end = it.start + (out - it.in) / sp;
        if (Math.abs(end - S.time) * S.pps < 8) out = clamp(it.in + (S.time - it.start) * sp, it.in + 0.1, maxOut);
        it.out = out;
      } else if (it.kind === 'video') {
        it.in = clamp(o.in + dt * sp, 0, it.out - 0.1);
      } else {
        it.out = clamp(o.out - dt, 0.1, 3600);
      }
      this.hint(`Duración: ${fmtTime(clipDur(it))}`);
    } else if (d.type === 'text') {
      if (d.mode === 'move') it.start = this.snapRange(Math.max(0, o.start + dt), o.dur, it.id);
      else if (d.mode === 'trimL') {
        const end = o.start + o.dur;
        const st = clamp(this.snap(o.start + dt, it.id), 0, end - 0.2);
        it.start = st; it.dur = end - st;
      } else {
        const end = Math.max(o.start + 0.2, this.snap(o.start + o.dur + dt, it.id));
        it.dur = end - o.start;
      }
      this.hint(`Empieza en ${fmtTime(it.start)} · dura ${fmtTime(it.dur)}`);
    } else {
      const m = S.media.get(it.mediaId);
      const dur0 = aDur(o), sp = spd(o);
      if (d.mode === 'move') {
        // Arriba/abajo: cambia de fila. Izquierda/derecha: cambia el momento. Nunca se pisan.
        const row = this.audioRowAt(e.clientY);
        d.newRow = row === 'new';
        this.rowAdd.classList.toggle('drop-target', d.newRow);
        if (row && row !== 'new') it.track = row;
        let st = this.snapRange(Math.max(0, o.start + dt), dur0, it.id);
        if (!d.newRow) st = fitInTrack(it.track, st, dur0, it.id);
        it.start = st;
      } else if (d.mode === 'trimL') {
        const { prevEnd } = this.neighbours(it, o);
        const lo = Math.max(-o.in / sp, prevEnd - o.start), hi = dur0 - 0.2;
        let delta = clamp(dt, lo, hi);
        delta = clamp(this.snap(o.start + delta, it.id) - o.start, lo, hi);
        it.in = o.in + delta * sp; it.start = o.start + delta;
      } else {
        const { nextStart } = this.neighbours(it, o);
        const endT = this.snap(o.start + dur0 + dt, it.id);
        const maxOut = Math.min(m ? m.duration : o.out, o.in + (nextStart - o.start) * sp);
        it.out = clamp(o.out + (endT - (o.start + dur0)) * sp, it.in + 0.2 * sp, maxOut);
      }
      this.hint(`Empieza en ${fmtTime(it.start)} · dura ${fmtTime(aDur(it))}`);
    }
    layout();
    this.render();
    Player.dirty = true;
  },

  dragReorder(e, d, dx) {
    const el = this.tVideo.querySelector(`.clip[data-id="${d.id}"]`);
    if (el) { el.classList.add('dragging'); el.style.transform = `translate(${dx}px, -4px)`; }
    const t = this.timeAt(e.clientX);
    const others = S.project.clips.filter(c => c.id !== d.id);
    const idx = others.filter(c => c.start + clipDur(c) / 2 < t).length;
    d.target = idx;
    if (!others.length) return;
    const at = idx < others.length ? others[idx].start : Math.max(...others.map(c => c.start + clipDur(c)));
    this.showMarkerAt(at);
    this.hint('Suelta para colocar el clip aquí');
  },

  onUp() {
    const d = this.drag;
    this.drag = null;
    this.hint(null);
    if (!d || d.mode === 'scrub') return;
    if (d.type === 'clip' && d.mode === 'move') {
      this.hideMarker();
      if (d.moved && d.target != null) {
        const arr = S.project.clips;
        const i = arr.findIndex(c => c.id === d.id);
        const [c] = arr.splice(i, 1);
        arr.splice(d.target, 0, c);
        if (i !== d.target) { commit(); return; }
      }
      this.render();
      return;
    }
    if (d.type === 'audio' && d.mode === 'move') {
      this.rowAdd.classList.remove('drop-target');
      const it = findItem('audio', d.id);
      if (it && d.newRow) { it.track = addTrack().id; toast('Fila nueva creada 🎵', 'ok', 1800); }
    }
    if (d.moved) commit();
  },

  scrubTo(e) { Player.seek(this.timeAt(e.clientX)); },

  hint(text) {
    const h = $('#tlHint');
    if (!this._hintDefault) this._hintDefault = h.textContent;
    h.textContent = text || this._hintDefault;
    h.style.color = text ? '#e9d5ff' : '';
  },

  /* ---------- Menú de transiciones ---------- */
  openTransitionMenu(btn) {
    const c = S.project.clips.find(x => x.id === btn.dataset.junction);
    if (!c) return;
    const pop = $('#popover');
    pop.innerHTML = `<div class="pop-title">Transición entre clips</div>` + TRANSITIONS.map(t => `
      <button class="pop-item ${c.transition === t.id ? 'active' : ''}" data-tr="${t.id}">
        <span class="tr-ico tr-${t.id}"></span><span><strong>${t.name}</strong><small>${t.desc}</small></span>
      </button>`).join('');
    pop.hidden = false;
    const r = btn.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    pop.style.left = clamp(r.left + r.width / 2 - pr.width / 2, 8, innerWidth - pr.width - 8) + 'px';
    pop.style.top = Math.max(8, r.top - pr.height - 10) + 'px';
    pop.onclick = ev => {
      const b = ev.target.closest('[data-tr]');
      if (!b) return;
      c.transition = b.dataset.tr;
      pop.hidden = true;
      commit();
      // Enseñamos la transición: saltamos un poco antes del corte
      if (c.transition !== 'none') Player.preview(Math.max(0, c.start - 0.9), 1.8);
    };
  },
};
