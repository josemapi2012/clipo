'use strict';
/* ==========================================================
   Panel derecho: propiedades de lo que esté seleccionado
   ========================================================== */

const Inspector = {
  init() {
    this.el = $('#inspector');
    this.el.addEventListener('input', e => this.onInput(e, false));
    this.el.addEventListener('change', e => this.onInput(e, true));
    this.el.addEventListener('click', e => this.onClick(e));
    this.render();
  },

  target(prop) {
    if (prop.startsWith('project.')) return [S.project, prop.slice(8)];
    return [selItem(), prop];
  },
  setPath(obj, path, v) {
    const ks = path.split('.');
    let o = obj;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = v;
  },
  getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); },

  onInput(e, final) {
    const el = e.target;
    const prop = el.dataset.prop;
    if (!prop) return;
    const [obj, path] = this.target(prop);
    if (!obj) return;
    let v = el.value;
    if (el.type === 'range' || el.type === 'number') {
      v = parseFloat(v);
      if (!isFinite(v)) return;
      if (el.min !== '') v = Math.max(parseFloat(el.min), v);
      if (el.max !== '') v = Math.min(parseFloat(el.max), v);
    }
    if (el.type === 'range') {
      el.style.setProperty('--p', ((v - el.min) / (el.max - el.min) * 100) + '%');
      const out = el.parentElement.querySelector('output');
      if (out) out.textContent = this.fmt(el.dataset.fmt, v);
      if (el.dataset.lazy && !final) return;   // se aplica al soltar (p. ej. el tono, que hay que procesar)
    }
    if (path === 'imgdur') { obj.in = 0; obj.out = v; }
    else this.setPath(obj, path, v);

    Player.dirty = true;
    if (path === 'text' || path === 'dur' || path === 'imgdur') Timeline.render();
    if (final) {
      commit();
      if (path === 'pitch' || path === 'zoom') Inspector.render();
    }
  },

  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.tagName === 'A') e.preventDefault();
    const act = b.dataset.act;
    const it = selItem();
    switch (act) {
      case 'set': {
        const [obj, path] = this.target(b.dataset.prop);
        if (!obj) return;
        const v = b.dataset.num != null ? parseFloat(b.dataset.val) : b.dataset.val;
        this.setPath(obj, path, v);
        if (path === 'transition' && it && S.selected.type === 'clip') {
          commit();
          if (v !== 'none') Player.preview(Math.max(0, it.start - 0.9), 1.8);
          return;
        }
        break;
      }
      case 'toggle': {
        const [obj, path] = this.target(b.dataset.prop);
        if (!obj) return;
        this.setPath(obj, path, !this.getPath(obj, path));
        break;
      }
      case 'track': {
        if (!it || S.selected.type !== 'audio') return;
        if (b.dataset.val === 'new') it.track = addTrack().id;
        else { it.track = b.dataset.val; it.start = fitInTrack(it.track, it.start, aDur(it), it.id); }
        break;
      }
      case 'speed': {
        if (!it) return;
        it.speed = parseFloat(b.dataset.val);
        if (S.selected.type === 'audio') it.start = fitInTrack(it.track, it.start, aDur(it), it.id);
        break;
      }
      case 'keepPitch': if (it) it.keepPitch = it.keepPitch === false; break;
      case 'pitch': if (it) it.pitch = parseInt(b.dataset.val, 10); break;
      case 'voice': {
        const tr = it && (S.project.audioTracks || []).find(x => x.id === it.track);
        if (tr) tr.voice = !tr.voice;
        break;
      }
      case 'rot': if (it) it.rot = (((it.rot || 0) + parseInt(b.dataset.val, 10)) % 360 + 360) % 360; break;
      case 'center': if (it) { it.px = 0; it.py = 0; } break;
      case 'fitMusic': App.fitPhotosToMusic(); return;
      case 'pos': if (it) { it.x = 0.5; it.y = parseFloat(b.dataset.y); } break;
      case 'resetAdj': if (it) it.adj = { b: 100, c: 100, s: 100 }; break;
      case 'mute': if (it) it.volume = it.volume > 0 ? 0 : 1; break;
      case 'split': App.split(); return;
      case 'dup': App.duplicate(); return;
      case 'del': App.remove(); return;
      case 'import': $('#fileInput').click(); return;
      case 'textTab': App.tab('text'); return;
      default: return;
    }
    commit();
  },

  fmt(kind, v) {
    switch (kind) {
      case 'pct': return Math.round(v * 100) + '%';
      case 'pct100': return Math.round(v) + '%';
      case 'px': return Math.round(v);
      case 'x': return (+v).toFixed(2).replace(/\.?0+$/, '') + '×';
      case 'semi': return v > 0 ? '+' + v : String(v);
      case 'deg': return Math.round(v) + 'º';
      default: return v;
    }
  },

  /* ---------- Piezas ---------- */
  sec(title, body, extra = '') { return `<section class="insp-sec"><h4><span>${title}</span>${extra}</h4>${body}</section>`; },
  range(prop, val, min, max, step, label, fmt, lazy) {
    const p = ((val - min) / (max - min) * 100).toFixed(1);
    return `<div class="range-row"><label>${label}</label>
      <input type="range" data-prop="${prop}" min="${min}" max="${max}" step="${step}" value="${val}" data-fmt="${fmt}" style="--p:${p}%"${lazy ? ' data-lazy="1"' : ''}>
      <output>${this.fmt(fmt, val)}</output></div>`;
  },
  chips(prop, list, cur) {
    return `<div class="chips">${list.map(x => `<button class="chip ${x.id === cur ? 'active' : ''}" data-act="set" data-prop="${prop}" data-val="${x.id}">${x.name}</button>`).join('')}</div>`;
  },
  toggle(prop, on, title, sub) {
    return `<div class="toggle-row"><div><strong>${title}</strong>${sub ? `<small>${sub}</small>` : ''}</div>
      <button class="switch ${on ? 'on' : ''}" data-act="toggle" data-prop="${prop}" role="switch" aria-checked="${on}" aria-label="${title}"></button></div>`;
  },
  speedChips(it) {
    const cur = it.speed || 1;
    return `<div class="chips">${SPEEDS.map(v => `<button class="chip ${Math.abs(cur - v) < 1e-3 ? 'active' : ''}" data-act="speed" data-val="${v}">${v === 1 ? 'Normal' : String(v).replace('.', ',') + '×'}</button>`).join('')}</div>`;
  },
  framing(c) {
    return this.sec('Girar y voltear', `<div class="seg">
        <button data-act="rot" data-val="-90">${icon('rotl')}Girar</button>
        <button data-act="rot" data-val="90">${icon('rotr')}Girar</button>
        <button class="${c.flip ? 'active' : ''}" data-act="toggle" data-prop="flip">${icon('flip')}Voltear</button>
      </div>`) +
      this.sec('Acercar', this.range('zoom', c.zoom || 1, 1, 3, 0.05, 'Zoom', 'x') +
        `<p class="muted" style="font-size:12px;margin-top:4px">${(c.zoom || 1) > 1 ? 'Arrastra la imagen en la vista previa para encuadrarla.' : 'Sube el zoom para acercarte a lo importante.'}</p>`,
        (c.zoom || 1) > 1 || c.px || c.py ? `<button class="link" data-act="center">Centrar</button>` : '');
  },
  actions(split = true) {
    return `<div class="insp-actions">
      ${split ? `<button class="act-btn" data-act="split">${icon('scissors')}Dividir</button>` : ''}
      <button class="act-btn" data-act="dup">${icon('copy')}Duplicar</button>
      <button class="act-btn danger" data-act="del">${icon('trash')}Eliminar</button>
    </div>`;
  },

  /* ---------- Render ---------- */
  render() {
    if (!this.el) return;
    const top = this.el.scrollTop;
    const it = selItem();
    const sameItem = this._last === (it ? it.id : null);
    if (!it) this.el.innerHTML = this.projectHTML();
    else if (S.selected.type === 'clip') this.el.innerHTML = this.clipHTML(it);
    else if (S.selected.type === 'text') this.el.innerHTML = this.textHTML(it);
    else this.el.innerHTML = this.audioHTML(it);
    this._last = it ? it.id : null;
    this.el.scrollTop = sameItem ? top : 0;
  },

  clipHTML(c) {
    const m = S.media.get(c.mediaId) || { name: '?', thumbs: [] };
    const th = m.thumbs[Math.floor(m.thumbs.length / 2)] || m.thumbs[0] || '';
    const isImg = c.kind === 'image';
    const idx = S.project.clips.indexOf(c);
    let h = `<div class="insp-head">
        <div class="insp-thumb" style="${th ? `background-image:url('${th}')` : ''}"></div>
        <div><h3 title="${esc(m.name)}">${esc(m.name)}</h3><p>${isImg ? 'Foto' : 'Vídeo'} · ${fmtTime(clipDur(c))} · clip ${idx + 1} de ${S.project.clips.length}</p></div>
      </div>`;

    h += this.sec('Filtros', `<div class="filter-grid">${FILTERS.map(f => `
        <button class="filter-chip ${c.filter === f.id ? 'active' : ''}" data-act="set" data-prop="filter" data-val="${f.id}" title="${f.name}">
          <span style="${th ? `background-image:url('${th}');` : ''}filter:${f.css || 'none'}"></span>${f.name}
        </button>`).join('')}</div>`);

    const a = c.adj || { b: 100, c: 100, s: 100 };
    const changed = a.b !== 100 || a.c !== 100 || a.s !== 100;
    h += this.sec('Ajustes',
      this.range('adj.b', a.b, 40, 160, 1, 'Brillo', 'pct100') +
      this.range('adj.c', a.c, 40, 160, 1, 'Contraste', 'pct100') +
      this.range('adj.s', a.s, 0, 200, 1, 'Color', 'pct100'),
      changed ? `<button class="link" data-act="resetAdj">Restablecer</button>` : '');

    const fits = [
      { id: 'blur', name: 'Difuminado', ico: 'fit-blur' },
      { id: 'cover', name: 'Llenar', ico: 'fit-cover' },
      { id: 'contain', name: 'Completo', ico: 'fit-contain' },
    ];
    h += this.sec('Encuadre', `<div class="seg">${fits.map(f => `
        <button class="${c.fit === f.id ? 'active' : ''}" data-act="set" data-prop="fit" data-val="${f.id}"><span class="fit-ico ${f.ico}"></span>${f.name}</button>`).join('')}</div>`);

    h += this.framing(c);
    if (!isImg) h += this.sec('Velocidad', this.speedChips(c) + `<p class="muted" style="font-size:12px;margin-top:8px">Más lento para cámara lenta, más rápido para acelerar.</p>`);
    h += this.sec(idx === 0 ? 'Entrada (al empezar)' : 'Transición de entrada',
      `<div class="chips">${TRANSITIONS.map(t => `<button class="chip ${c.transition === t.id ? 'active' : ''}" data-act="set" data-prop="transition" data-val="${t.id}" title="${t.desc}">${t.name}</button>`).join('')}</div>`);

    if (isImg) {
      h += this.sec('Duración', `<div class="num-row"><input class="num-input" type="number" min="0.5" max="600" step="0.5" value="${+clipDur(c).toFixed(1)}" data-prop="imgdur"><span>segundos</span></div>` +
        this.toggle('kenburns', !!c.kenburns, 'Zoom suave', 'La foto se acerca poco a poco'));
    } else {
      h += this.sec('Sonido', this.range('volume', c.volume, 0, 2, 0.01, 'Volumen', 'pct'),
        `<button class="link" data-act="mute">${c.volume > 0 ? 'Silenciar' : 'Activar sonido'}</button>`);
    }
    h += this.actions(true);
    return h;
  },

  textHTML(x) {
    if (x.style === 'sticker') return this.stickerHTML(x);
    let h = `<div class="insp-head">
        <div class="insp-thumb text">${icon('type')}</div>
        <div><h3>Texto</h3><p>Desde ${fmtTime(x.start)} · dura ${fmtTime(x.dur)}</p></div>
      </div>`;
    h += this.sec('Escribe tu texto', `<textarea class="textarea" data-prop="text" rows="3" placeholder="Escribe aquí…">${esc(x.text)}</textarea>`);
    h += this.sec('Estilo', `<div class="style-grid">${TEXT_STYLES.map(s => `
        <button class="style-card ${x.style === s.id ? 'active' : ''}" data-act="set" data-prop="style" data-val="${s.id}">
          <span class="st-sample st-${s.id}">Aa</span><small>${s.name}</small></button>`).join('')}</div>`);
    h += this.sec('Letra', this.chips('font', FONTS, x.font) + '<div style="height:10px"></div>' + this.range('size', x.size, 20, 200, 1, 'Tamaño', 'px'));
    h += this.sec(x.style === 'caja' ? 'Color de la etiqueta' : x.style === 'neon' ? 'Color del brillo' : 'Color',
      `<div class="swatches">${COLORS.map(col => `<button class="swatch ${x.color.toLowerCase() === col ? 'active' : ''}" style="background:${col}" data-act="set" data-prop="color" data-val="${col}" title="${col}"></button>`).join('')}
        <label class="swatch-custom" title="Otro color"><input type="color" value="${x.color}" data-prop="color"></label></div>`);
    const pos = [{ y: 0.15, n: 'Arriba' }, { y: 0.5, n: 'Centro' }, { y: 0.85, n: 'Abajo' }];
    h += this.sec('Posición', `<div class="seg">${pos.map(p => `<button class="${Math.abs(x.y - p.y) < 0.02 && Math.abs(x.x - 0.5) < 0.01 ? 'active' : ''}" data-act="pos" data-y="${p.y}">${p.n}</button>`).join('')}</div>
      <p class="muted" style="font-size:12px;margin-top:8px">También puedes arrastrarlo en la vista previa.</p>`);
    h += this.sec('Girar', this.range('rot', x.rot || 0, -180, 180, 1, 'Ángulo', 'deg'));
    h += this.sec('Animación', this.chips('anim', TEXT_ANIMS, x.anim));
    h += this.sec('Duración', `<div class="num-row"><input class="num-input" type="number" min="0.3" max="600" step="0.5" value="${+x.dur.toFixed(1)}" data-prop="dur"><span>segundos</span></div>`);
    h += this.actions(true);
    return h;
  },

  stickerHTML(x) {
    const colored = !/\p{Extended_Pictographic}/u.test(x.text);
    let h = `<div class="insp-head">
        <div class="insp-thumb text" style="font-size:24px">${esc(x.text)}</div>
        <div><h3>Sticker</h3><p>Desde ${fmtTime(x.start)} · dura ${fmtTime(x.dur)}</p></div>
      </div>`;
    h += this.sec('Tamaño y giro', this.range('size', x.size, 40, 400, 1, 'Tamaño', 'px') + this.range('rot', x.rot || 0, -180, 180, 1, 'Ángulo', 'deg'));
    if (colored) h += this.sec('Color', `<div class="swatches">${COLORS.map(col => `<button class="swatch ${x.color.toLowerCase() === col ? 'active' : ''}" style="background:${col}" data-act="set" data-prop="color" data-val="${col}" title="${col}"></button>`).join('')}
        <label class="swatch-custom" title="Otro color"><input type="color" value="${x.color}" data-prop="color"></label></div>`);
    h += this.sec('Animación', this.chips('anim', TEXT_ANIMS.filter(a => a.id !== 'type'), x.anim));
    h += this.sec('Duración', `<div class="num-row"><input class="num-input" type="number" min="0.3" max="600" step="0.5" value="${+x.dur.toFixed(1)}" data-prop="dur"><span>segundos</span></div>
      <p class="muted" style="font-size:12px;margin-top:8px">Arrástralo en la vista previa para colocarlo.</p>`);
    h += this.actions(true);
    return h;
  },

  audioHTML(a) {
    const m = S.media.get(a.mediaId) || { name: 'Audio' };
    let h = `<div class="insp-head">
        <div class="insp-thumb audio">${icon('music')}</div>
        <div><h3 title="${esc(m.name)}">${esc(m.name)}</h3><p>Audio · ${fmtTime(aDur(a))} · empieza en ${fmtTime(a.start)}</p></div>
      </div>`;
    const tracks = S.project.audioTracks || [];
    h += this.sec('Fila', `<div class="chips">${tracks.map(t => `<button class="chip ${a.track === t.id ? 'active' : ''}" data-act="track" data-val="${t.id}">${esc(t.name)}</button>`).join('')}
        <button class="chip" data-act="track" data-val="new">${icon('plus')}Fila nueva</button></div>
      <p class="muted" style="font-size:12px;margin-top:8px">También puedes arrastrar el audio arriba o abajo en la línea de tiempo.</p>`);
    h += this.sec('Volumen', this.range('volume', a.volume, 0, 2, 0.01, 'Volumen', 'pct'));
    const tr = (S.project.audioTracks || []).find(x => x.id === a.track);
    h += this.sec('Voz', `<div class="toggle-row"><div><strong>Es una voz</strong><small>La música baja sola mientras suena esta fila</small></div>
      <button class="switch ${tr && tr.voice ? 'on' : ''}" data-act="voice" role="switch" aria-checked="${!!(tr && tr.voice)}" aria-label="Es una voz"></button></div>`);
    h += this.sec('Velocidad', this.speedChips(a) +
      `<div class="toggle-row" style="margin-top:6px"><div><strong>Mantener el tono</strong><small>Si lo quitas, al acelerar suena más agudo y al frenar más grave</small></div>
      <button class="switch ${a.keepPitch !== false ? 'on' : ''}" data-act="keepPitch" role="switch" aria-checked="${a.keepPitch !== false}" aria-label="Mantener el tono"></button></div>`);
    const m2 = S.media.get(a.mediaId);
    const preparing = a.pitch && m2 && !Pitch.isReady(m2, a.pitch);
    h += this.sec('Tono', `<div class="chips">${PITCH_PRESETS.map(p => `<button class="chip ${a.pitch === p.v ? 'active' : ''}" data-act="pitch" data-val="${p.v}">${p.name}</button>`).join('')}</div>
      <div style="height:10px"></div>${this.range('pitch', a.pitch || 0, -12, 12, 1, 'Grave ↔ Agudo', 'semi', true)}
      ${preparing ? `<p class="muted" style="font-size:12px">Ajustando la voz… tarda unos segundos.</p>` : ''}`);
    h += this.sec('Suavizado',
      this.toggle('fadeIn', !!a.fadeIn, 'Entrada suave', 'Sube el volumen poco a poco') +
      this.toggle('fadeOut', !!a.fadeOut, 'Salida suave', 'Baja el volumen al final'));
    h += `<p class="muted" style="font-size:12px;padding:0 0 14px">Consejo: arrastra los bordes del audio para recortarlo. Si una fila molesta mientras trabajas, silénciala con el altavoz que tiene al lado del nombre.</p>`;
    h += this.actions(true);
    return h;
  },

  projectHTML() {
    const p = S.project;
    const total = totalDuration();
    let h = `<div class="proj-title">Tu proyecto</div>
      <p class="muted" style="font-size:13px">Selecciona un clip, texto o música para cambiarlo.</p>
      <div class="stats">
        <div class="stat"><strong>${fmtTime(total, false)}</strong><small>duración</small></div>
        <div class="stat"><strong>${p.clips.length}</strong><small>clips</small></div>
        <div class="stat"><strong>${p.texts.length}</strong><small>textos</small></div>
      </div>`;
    const imgs = p.clips.filter(c => c.kind === 'image').length;
    h += this.sec('Toques finales',
      this.toggle('project.fades', !!p.fades, 'Empezar y acabar suave', 'Fundido desde negro al principio y a negro al final') +
      `<div class="toggle-row"><div><strong>Fotos al ritmo de la música</strong><small>${imgs && p.audio.length ? 'Reparte la duración de las fotos para que el vídeo dure lo que la canción' : 'Necesitas fotos y una canción en el vídeo'}</small></div>
        <button class="chip" data-act="fitMusic" ${imgs && p.audio.length ? '' : 'disabled'}>Ajustar</button></div>`);
    h += this.sec('Color de fondo', `<div class="swatches">${BG_COLORS.map(col => `<button class="swatch ${p.bg.toLowerCase() === col ? 'active' : ''}" style="background:${col}" data-act="set" data-prop="project.bg" data-val="${col}"></button>`).join('')}
      <label class="swatch-custom" title="Otro color"><input type="color" value="${p.bg}" data-prop="project.bg"></label></div>`);
    h += this.sec('Cómo se usa', `<ol class="steps">
        <li><span><strong>Añade tus archivos</strong> con el botón o arrastrándolos a la ventana.</span></li>
        <li><span><strong>Recorta y ordena</strong>: arrastra los bordes de cada clip o muévelo de sitio.</span></li>
        <li><span><strong>Ponle texto y música</strong> desde la pestaña <a href="#" data-act="textTab" style="color:#c4b5fd">Texto</a> o soltando una canción abajo.</span></li>
        <li><span><strong>Pulsa Exportar</strong> y descárgalo listo para subir.</span></li>
      </ol>`);
    h += this.sec('Atajos de teclado', `<div class="keys">
        <kbd>Espacio</kbd><span>Reproducir / pausa</span>
        <kbd>S</kbd><span>Dividir en la línea</span>
        <kbd>Supr</kbd><span>Eliminar selección</span>
        <kbd>Ctrl + Z</kbd><span>Deshacer</span>
        <kbd>Ctrl + D</kbd><span>Duplicar</span>
        <kbd>← →</kbd><span>Mover un fotograma</span>
      </div>`);
    return h;
  },
};
