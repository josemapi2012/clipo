'use strict';
/* ==========================================================
   Arranque y acciones generales
   ========================================================== */

const App = {
  refresh() {
    ensureTracks();
    layout();
    Player.ensureAspect();
    Player.cleanup();
    Timeline.render();
    Inspector.render();
    MediaLib.renderBin();
    Player.dirty = true;
    this.updateEmpty();
    this.updateTime(true);
    for (const b of $$('#aspectSwitch button')) b.classList.toggle('active', b.dataset.aspect === S.project.aspect);
  },

  select(type, id) {
    S.selected = type ? { type, id } : null;
    Timeline.markSelection();
    Inspector.render();
    Player.dirty = true;
  },

  updateEmpty() {
    const empty = !S.project.clips.length && !S.project.texts.length && !S.project.audio.length;
    $('#emptyState').hidden = !empty;
  },

  updateTime(force) {
    const cur = fmtTime(S.time), tot = fmtTime(totalDuration());
    if (force || cur !== this._cur) { $('#timeCur').textContent = cur; $('#fsTime').textContent = cur; this._cur = cur; }
    if (force || tot !== this._tot) { $('#timeTotal').textContent = tot; this._tot = tot; }
  },

  tab(name) {
    for (const t of $$('.tab')) t.classList.toggle('active', t.dataset.tab === name);
    for (const p of $$('.tab-panel')) p.classList.toggle('active', p.id === 'panel-' + name);
  },

  /* ---------- Edición ---------- */
  split() {
    const t = S.time;
    const inside = (type, it) => {
      const st = it.start, en = it.start + itemDur(type, it);
      return t > st + 0.05 && t < en - 0.05;
    };
    let type = S.selected && S.selected.type;
    let it = selItem();
    if (!it || !inside(type, it)) {
      layout();
      it = S.project.clips.find(c => inside('clip', c));
      type = 'clip';
      if (!it) { toast('Coloca la línea blanca encima de un clip para dividirlo ✂️'); return; }
    }
    const arr = listFor(type);
    const b = JSON.parse(JSON.stringify(it));
    b.id = uid();
    const local = t - it.start;
    if (type === 'clip') {
      b.transition = 'none';
      if (it.kind === 'video') { it.out = it.in + local * spd(it); b.in = it.out; }
      else { const dur = clipDur(it); it.in = 0; it.out = local; b.in = 0; b.out = dur - local; }
    } else if (type === 'text') {
      const end = it.start + it.dur;
      it.dur = local; b.start = t; b.dur = end - t;
    } else {
      it.out = it.in + local * spd(it); b.in = it.out; b.start = t;
      it.fadeOut = false; b.fadeIn = false;
    }
    arr.splice(arr.indexOf(it) + 1, 0, b);
    S.selected = { type, id: b.id };
    commit();
    toast('Clip dividido en dos ✂️', 'ok', 1800);
  },

  remove() {
    const it = selItem();
    if (!it) return;
    const arr = listFor(S.selected.type);
    arr.splice(arr.indexOf(it), 1);
    S.selected = null;
    commit();
  },

  duplicate() {
    const it = selItem();
    if (!it) return;
    const type = S.selected.type;
    const arr = listFor(type);
    const b = JSON.parse(JSON.stringify(it));
    b.id = uid();
    if (type !== 'clip') b.start = it.start + itemDur(type, it);
    if (type === 'audio') b.start = fitInTrack(b.track, b.start, aDur(b), b.id);
    arr.splice(arr.indexOf(it) + 1, 0, b);
    S.selected = { type, id: b.id };
    commit();
  },

  addText(preset) {
    const total = totalDuration();
    let start = S.time;
    if (total > 0 && start >= total - 0.1) start = Math.max(0, total - 3);
    const x = newText(preset, start, 3);
    S.project.texts.push(x);
    S.selected = { type: 'text', id: x.id };
    commit();
    if (!S.project.clips.length) Timeline.fit();
    Player.seek(Math.max(S.time, x.start));
    setTimeout(() => { const ta = $('#inspector textarea'); if (ta) { ta.focus(); ta.select(); } }, 30);
  },

  /* Reparte la duración de las fotos para que el vídeo dure lo que la música */
  fitPhotosToMusic() {
    const p = S.project;
    const imgs = p.clips.filter(c => c.kind === 'image');
    if (!imgs.length || !p.audio.length) return;
    const voice = new Set((p.audioTracks || []).filter(t => t.voice).map(t => t.id));
    const music = p.audio.filter(a => !voice.has(a.track));
    const end = Math.max(...(music.length ? music : p.audio).map(a => a.start + aDur(a)));
    const fixed = p.clips.filter(c => c.kind !== 'image').reduce((s, c) => s + clipDur(c), 0);
    const each = (end - fixed) / imgs.length;
    if (each < 0.5) { toast('La canción es demasiado corta para tantas fotos. Recorta algún vídeo o usa una canción más larga.', 'error', 5000); return; }
    for (const c of imgs) { c.in = 0; c.out = each; }
    commit();
    toast(`Listo: cada foto dura ${each.toFixed(1).replace('.', ',')} s y el vídeo acaba con la canción 🎵`, 'ok', 4000);
  },

  setAspect(a) {
    if (!ASPECTS[a] || S.project.aspect === a) return;
    S.project.aspect = a;
    Player.resizeCanvas(1);
    commit();
  },
};

/* ---------- Muestras de texto en el panel izquierdo ---------- */
function renderTextPresets() {
  $('#textPresets').innerHTML = TEXT_PRESETS.map((t, i) => {
    const cls = t.p.anim === 'type' ? 'st-type' : 'st-' + t.p.style;
    let style = '';
    if (t.p.style === 'caja') style = `background:${t.p.color}`;
    const txt = T(t.p.text);
    const sample = txt.length > 22 ? txt.slice(0, 20) + '…' : txt;
    return `<button class="text-preset" data-preset="${i}">
      <div class="tp-sample"><span class="st-sample ${cls}" style="${style}">${esc(sample)}</span></div>
      <div class="tp-meta"><span><strong>${t.name}</strong><br><small>${t.sub}</small></span><span class="tp-add">${icon('plus')}</span></div>
    </button>`;
  }).join('');
  $('#textPresets').onclick = e => {
    const b = e.target.closest('[data-preset]');
    if (b) App.addText(TEXT_PRESETS[+b.dataset.preset].p);
  };
}

/* ---------- Arrastrar archivos a la ventana ---------- */
function setupFileDrop() {
  const overlay = $('#dropOverlay');
  let depth = 0;
  const hasFiles = e => Array.from(e.dataTransfer && e.dataTransfer.types || []).includes('Files');
  window.addEventListener('dragenter', e => { if (!hasFiles(e)) return; depth++; overlay.classList.add('show'); });
  window.addEventListener('dragleave', e => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) overlay.classList.remove('show'); });
  window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', async e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0; overlay.classList.remove('show');
    const proj = Array.from(e.dataTransfer.files).find(f => ProjectIO.isProjectFile(f));
    if (proj) { ProjectIO.openFile(proj); return; }
    const toLibraryOnly = !!e.target.closest('.sidebar');
    const list = await MediaLib.importFiles(e.dataTransfer.files);
    if (!list.length) return;
    if (toLibraryOnly) toast(`${list.length} archivo${list.length > 1 ? 's' : ''} en tu biblioteca`, 'ok');
    else MediaLib.addMany(list);
  });
  // La línea de tiempo gestiona sus propios "drop": ocultamos la capa sobre ella
  $('#tlScroll').addEventListener('dragenter', () => overlay.classList.remove('show'));
  $('#tlScroll').addEventListener('dragover', () => overlay.classList.remove('show'));
}

/* ---------- Redimensionar la línea de tiempo ---------- */
function setupTimelineResize() {
  const tl = $('#timeline');
  const grip = document.createElement('div');
  grip.className = 'tl-resize';
  tl.appendChild(grip);
  let startY = 0, startH = 0;
  grip.addEventListener('pointerdown', e => {
    startY = e.clientY; startH = tl.getBoundingClientRect().height;
    grip.setPointerCapture(e.pointerId);
    const move = ev => {
      const h = clamp(startH - (ev.clientY - startY), 190, innerHeight * 0.6);
      document.documentElement.style.setProperty('--tl-h', h + 'px');
    };
    const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
  });
}

/* ---------- Volumen de la vista previa (barra vertical) ---------- */
function updateVolumeUI() {
  const v = Player.muted ? 0 : Player.volume;
  const pct = Math.round(v * 100);
  $('#volFill').style.height = pct + '%';
  $('#volThumb').style.bottom = pct + '%';
  $('#volVal').textContent = pct + '%';
  $('#volTrack').setAttribute('aria-valuenow', pct);
  const ic = v === 0 ? 'mute' : v < 0.5 ? 'vol1' : 'volume';
  const b = $('#btnVolume');
  b.innerHTML = icon(ic);
  b.classList.toggle('on', v === 0);
  const m = $('#volMute');
  m.innerHTML = icon(Player.muted ? 'mute' : 'volume');
  m.classList.toggle('on', Player.muted);
  m.title = Player.muted ? 'Activar sonido (M)' : 'Silenciar (M)';
  try { localStorage.setItem('clipo.vol', JSON.stringify({ v: Player.volume, m: Player.muted })); } catch (_) {}
}
function setupVolume() {
  try {
    const saved = JSON.parse(localStorage.getItem('clipo.vol') || 'null');
    if (saved) { Player.volume = clamp(+saved.v || 0, 0, 1); Player.muted = !!saved.m; }
  } catch (_) {}
  const pop = $('#volPop'), track = $('#volTrack');
  $('#btnVolume').onclick = () => { pop.hidden = !pop.hidden; };
  document.addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('#volWrap')) pop.hidden = true; });
  const setFrom = e => {
    const r = track.getBoundingClientRect();
    Player.setVolume(1 - (e.clientY - r.top) / r.height);
    if (Player.volume === 0) Player.muted = false;
    updateVolumeUI();
  };
  track.addEventListener('pointerdown', e => {
    Player.ensureAudio();
    track.setPointerCapture(e.pointerId);
    setFrom(e);
    const move = ev => setFrom(ev);
    const up = () => { track.removeEventListener('pointermove', move); track.removeEventListener('pointerup', up); };
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', up);
  });
  $('#volWrap').addEventListener('wheel', e => {
    e.preventDefault();
    Player.setVolume((Player.muted ? 0 : Player.volume) + (e.deltaY < 0 ? 0.05 : -0.05));
    updateVolumeUI();
  }, { passive: false });
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); e.stopPropagation();
      Player.setVolume((Player.muted ? 0 : Player.volume) + (e.key === 'ArrowUp' ? 0.05 : -0.05));
      updateVolumeUI();
    }
  });
  $('#volMute').onclick = () => {
    if (Player.muted || Player.volume === 0) { Player.muted = false; if (Player.volume === 0) Player.volume = 0.8; Player.applyMonitor(); }
    else Player.setMuted(true);
    updateVolumeUI();
  };
  Player.applyMonitor();
  updateVolumeUI();
}

/* ---------- Teclado ---------- */
function setupKeys() {
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea, select, [contenteditable]')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (!$('#tour').hidden) {
      if (e.key === 'Escape') Tour.end();
      else if (e.key === 'Enter' || e.key === 'ArrowRight') Tour.show(Tour.i + 1);
      e.preventDefault();
      return;
    }
    if (!$('#exportModal').hidden) { if (e.key === 'Escape' && !S.exporting) Exporter.close(); return; }
    if (Recorder.state === 'rec' || Recorder.state === 'count') {
      if (e.code === 'Space' || e.key === 'Escape') { e.preventDefault(); Recorder.stop(e.key === 'Escape' && Recorder.state === 'count'); }
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    if (e.code === 'Space') { e.preventDefault(); Player.toggle(); }
    else if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? History.redo() : History.undo(); }
    else if (mod && k === 'y') { e.preventDefault(); History.redo(); }
    else if (mod && k === 'd') { e.preventDefault(); App.duplicate(); }
    else if (mod && k === 's') { e.preventDefault(); ProjectIO.saveFile(); }
    else if (!mod && k === 'm') { Player.setMuted(!Player.muted); updateVolumeUI(); }
    else if (!mod && k === 's') { e.preventDefault(); App.split(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); App.remove(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); Player.seek(S.time - (e.shiftKey ? 1 : 1 / 30)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); Player.seek(S.time + (e.shiftKey ? 1 : 1 / 30)); }
    else if (e.key === 'Home') { e.preventDefault(); Player.seek(0); }
    else if (e.key === 'End') { e.preventDefault(); Player.seek(totalDuration()); }
    else if (e.key === 'Escape') { $('#popover').hidden = true; App.select(null); }
    else if (e.key === '+' || e.key === '=') Timeline.setZoom(S.pps * 1.3);
    else if (e.key === '-') Timeline.setZoom(S.pps / 1.3);
  });
  // Que los botones no se queden con el foco (si no, la barra espaciadora los "pulsaría")
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !e.target.closest('.modal')) b.blur();
  });
}

/* ---------- Inicio ---------- */
document.addEventListener('DOMContentLoaded', () => {
  $$('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
  I18N.init();

  Player.init();
  Timeline.init();
  Inspector.init();
  MediaLib.init();
  Exporter.init();
  renderTextPresets();
  setupFileDrop();
  setupTimelineResize();
  setupKeys();

  const fi = $('#fileInput');
  const pick = () => { Player.ensureAudio(); fi.click(); };
  $('#btnImport').onclick = pick;
  $('#btnImport2').onclick = pick;
  fi.addEventListener('change', async () => {
    const files = Array.from(fi.files);
    fi.value = '';
    const proj = files.find(f => ProjectIO.isProjectFile(f));
    if (proj) { ProjectIO.openFile(proj); return; }
    const list = await MediaLib.importFiles(files);
    // Si el proyecto está vacío, lo colocamos directamente en la línea de tiempo
    if (list.length && !S.project.clips.length && !S.project.audio.length) MediaLib.addMany(list);
    else if (list.length) toast('Archivos añadidos a la biblioteca. Pulsa «+» o arrástralos abajo.', 'ok');
  });
  $('#btnDemo').onclick = () => { Player.ensureAudio(); MediaLib.demo(); };

  $('#btnPlay').onclick = () => Player.toggle();
  $('#btnStart').onclick = () => Player.seek(0);
  $('#btnEnd').onclick = () => Player.seek(totalDuration());
  $('#btnUndo').onclick = () => History.undo();
  $('#btnRedo').onclick = () => History.redo();
  $('#btnSplit').onclick = () => App.split();
  $('#btnDuplicate').onclick = () => App.duplicate();
  $('#btnDelete').onclick = () => App.remove();
  setupVolume();
  Recorder.init();
  Library.init();
  Tour.init();
  for (const b of $$('[data-template]')) b.onclick = () => applyTemplate(b.dataset.template);
  const wrap = $('#previewWrap');
  $('#btnFull').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (wrap.requestFullscreen) wrap.requestFullscreen().catch(() => toast('Este navegador no deja poner pantalla completa.', 'error'));
  };
  $('#fsPlay').onclick = e => { e.stopPropagation(); Player.toggle(); };
  $('#fsExit').onclick = e => { e.stopPropagation(); document.exitFullscreen(); };
  document.addEventListener('fullscreenchange', () => { setTimeout(() => Player.fit(), 50); });
  for (const t of $$('.tab')) t.onclick = () => App.tab(t.dataset.tab);
  for (const b of $$('#aspectSwitch button')) b.onclick = () => App.setAspect(b.dataset.aspect);

  document.addEventListener('pointerdown', () => Player.ensureAudio(), { once: true });
  window.addEventListener('beforeunload', e => {
    const has = S.project.clips.length || S.project.texts.length || S.project.audio.length;
    if (Store.pending) Store.save();
    // Solo avisamos si el navegador no nos deja autoguardar
    if (has && (!Store.ok || S.exporting)) { e.preventDefault(); e.returnValue = ''; }
  });

  History.reset();
  App.refresh();
  Player.ui();
  ProjectIO.init();
  ProjectIO.restore();

  // App instalable y funcionamiento sin internet
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    App.installPrompt = e;
    $('#pmInstall').hidden = false;
  });
  window.addEventListener('appinstalled', () => { $('#pmInstall').hidden = true; App.installPrompt = null; });
  window.addEventListener('offline', () => toast('Sin conexión: Clipo sigue funcionando con lo que ya tienes.', 'info', 4000));
});
