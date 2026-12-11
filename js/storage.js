'use strict';
/* ==========================================================
   Guardar el proyecto
   1) Autoguardado en el propio navegador (IndexedDB): al volver
      a abrir Clipo, el proyecto sigue ahí. Nada sale del ordenador.
   2) Archivo .clipo: un único archivo con el proyecto y todos sus
      vídeos/fotos/audios, para guardarlo o llevarlo a otro ordenador.
   ========================================================== */

const MAGIC = 'CLIPOPRJ';

const Store = {
  db: null,
  ok: true,
  timer: null,
  pending: false,

  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('sin IndexedDB'));
      const r = indexedDB.open('clipo', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async req(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode);
      const os = tx.objectStore(store);
      let out;
      const r = fn(os);
      if (r) r.onsuccess = () => { out = r.result; };
      tx.oncomplete = () => res(out);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('abortado'));
    });
  },

  async putMedia(m, file) {
    try {
      await this.req('media', 'readwrite', os => os.put({ id: m.id, name: m.name, type: file.type, file }, m.id));
    } catch (e) { this.fail(e); }
  },
  async deleteMedia(id) {
    try { await this.req('media', 'readwrite', os => os.delete(id)); } catch (_) {}
  },
  async clear() {
    try {
      await this.req('media', 'readwrite', os => os.clear());
      await this.req('meta', 'readwrite', os => os.clear());
    } catch (_) {}
  },

  /* Guardado con un pequeño retraso, para no escribir en cada clic */
  schedule() {
    if (S.restoring) return;
    this.pending = true;
    this.status('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), 700);
  },
  async save() {
    clearTimeout(this.timer);
    try {
      await this.req('meta', 'readwrite', os => os.put({
        name: $('#projectName').value,
        project: S.project,
        media: [...S.media.values()].filter(m => m.ready).map(m => m.id),
        savedAt: Date.now(),
      }, 'current'));
      this.pending = false;
      this.ok = true;
      this.status('saved');
    } catch (e) { this.fail(e); }
  },
  fail(e) {
    console.warn('Autoguardado', e);
    this.pending = false;
    if (this.ok) toast('No se puede guardar solo en este navegador (¿falta espacio?). Usa «Proyecto → Guardar proyecto».', 'error', 7000);
    this.ok = false;
    this.status('error');
  },
  status(st) {
    const el = $('#saveStatus');
    if (!el) return;
    el.className = 'save-status ' + st;
    el.innerHTML = st === 'saving' ? '<span class="dot"></span>Guardando…'
      : st === 'saved' ? `${icon('check')}Guardado`
      : st === 'error' ? 'Sin autoguardado' : '';
    el.title = st === 'error'
      ? 'Este navegador no deja guardar el proyecto. Usa Proyecto → Guardar proyecto para no perderlo.'
      : 'Tu proyecto se guarda solo en este navegador mientras trabajas';
  },

  async loadCurrent() {
    const meta = await this.req('meta', 'readonly', os => os.get('current'));
    if (!meta) return null;
    const recs = await this.req('media', 'readonly', os => os.getAll());
    return { meta, recs: recs || [] };
  },
};

const ProjectIO = {
  init() {
    const btn = $('#btnProject'), menu = $('#projectMenu');
    btn.onclick = () => { menu.hidden = !menu.hidden; };
    document.addEventListener('pointerdown', e => {
      if (!menu.hidden && !e.target.closest('.menu-wrap')) menu.hidden = true;
    });
    menu.addEventListener('click', e => {
      const b = e.target.closest('[data-pm]');
      if (!b) return;
      menu.hidden = true;
      if (b.dataset.pm === 'save') this.saveFile();
      else if (b.dataset.pm === 'open') $('#projectInput').click();
      else if (b.dataset.pm === 'new') this.newProject();
      else if (b.dataset.pm === 'tour') Tour.start();
      else if (b.dataset.pm === 'install' && App.installPrompt) { App.installPrompt.prompt(); App.installPrompt = null; $('#pmInstall').hidden = true; }
    });
    $('#projectInput').addEventListener('change', e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (f) this.openFile(f);
    });
    $('#projectName').addEventListener('input', () => Store.schedule());
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  },

  hasContent() {
    const p = S.project;
    return p.clips.length || p.texts.length || p.audio.length || S.media.size;
  },

  /* Deja el editor vacío (sin tocar el autoguardado salvo que se pida) */
  resetEditor() {
    Player.pause();
    for (const m of S.media.values()) {
      URL.revokeObjectURL(m.url);
      for (const t of m.thumbs) if (t.startsWith('blob:')) URL.revokeObjectURL(t);
    }
    S.media.clear();
    S.project = newProject();
    S.selected = null;
    S.time = 0;
    Player.cleanup();
  },

  async newProject() {
    if (this.hasContent() && !confirm(T('¿Empezar un proyecto nuevo? El actual se borrará de este navegador.\n\nSi quieres conservarlo, antes usa «Guardar proyecto».'))) return;
    this.resetEditor();
    $('#projectName').value = T('Mi vídeo');
    await Store.clear();
    History.reset();
    App.refresh();
    Store.save();
    toast('Proyecto nuevo ✨', 'ok', 2000);
  },

  /* Carga un proyecto a partir de sus archivos (desde el navegador o desde un .clipo) */
  async load(project, name, files, ids, store) {
    S.restoring = true;
    this.resetEditor();
    $('#projectName').value = name || 'Mi vídeo';
    App.refresh();
    const list = await MediaLib.importFiles(files, { ids, store });
    const have = new Set(list.map(m => m.id));
    const before = project.clips.length + project.audio.length;
    project.clips = project.clips.filter(c => have.has(c.mediaId));
    project.audio = project.audio.filter(a => have.has(a.mediaId));
    const lost = before - project.clips.length - project.audio.length;
    S.project = Object.assign(newProject(), project);
    S.restoring = false;
    History.reset();
    App.refresh();
    Timeline.fit();
    if (lost) toast(`${lost} elemento${lost > 1 ? 's' : ''} no se pudo recuperar (falta el archivo).`, 'error', 6000);
  },

  /* Al abrir Clipo: si hay un proyecto guardado en este navegador, lo recuperamos */
  async restore() {
    let data = null;
    try { data = await Store.loadCurrent(); } catch (e) { Store.fail(e); return; }
    if (!data) { Store.status('saved'); Tour.maybeStart(); return; }
    const { meta, recs } = data;
    const byId = new Map(recs.map(r => [r.id, r]));
    const ids = (meta.media || []).filter(id => byId.has(id));
    const files = ids.map(id => {
      const r = byId.get(id);
      return r.file instanceof File ? r.file : new File([r.file], r.name, { type: r.type });
    });
    const p = meta.project || newProject();
    if (!files.length && !p.texts.length) { Store.status('saved'); Tour.maybeStart(); return; }
    toast('Recuperando tu proyecto…', 'info', 2000);
    await this.load(p, meta.name, files, ids, false);
    Store.status('saved');
    toast(`Proyecto «${meta.name || 'Mi vídeo'}» recuperado. Sigue donde lo dejaste 🙂`, 'ok', 4000);
  },

  /* ---------- Archivo .clipo ---------- */
  saveFile() {
    if (!this.hasContent()) { toast('Todavía no hay nada que guardar 🙂'); return; }
    const media = [...S.media.values()].filter(m => m.ready && m.file);
    const header = {
      app: 'Clipo', version: 1,
      name: $('#projectName').value || 'Mi vídeo',
      project: S.project,
      media: media.map(m => ({ id: m.id, name: m.name, type: m.file.type, size: m.file.size })),
    };
    const hb = new TextEncoder().encode(JSON.stringify(header));
    const pre = new Uint8Array(12);
    pre.set(Array.from(MAGIC, c => c.charCodeAt(0)), 0);
    new DataView(pre.buffer).setUint32(8, hb.length);
    const blob = new Blob([pre, hb, ...media.map(m => m.file)], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(header.name || 'proyecto').replace(/[\\/:*?"<>|]+/g, '-')}.clipo`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(`Proyecto guardado (${(blob.size / 1048576).toFixed(1)} MB). Ábrelo con «Proyecto → Abrir proyecto».`, 'ok', 5000);
  },

  isProjectFile(f) { return /\.clipo$/i.test(f.name); },

  async openFile(file) {
    try {
      const pre = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      if (String.fromCharCode(...pre.slice(0, 8)) !== MAGIC) throw new Error('no es un proyecto');
      const len = new DataView(pre.buffer).getUint32(8);
      const header = JSON.parse(await file.slice(12, 12 + len).text());
      if (this.hasContent() && !confirm(T(`¿Abrir «${header.name}»? Se cerrará el proyecto actual.\n\nSi quieres conservarlo, antes usa «Guardar proyecto».`))) return;
      let off = 12 + len;
      const files = [], ids = [];
      for (const mm of header.media || []) {
        files.push(new File([file.slice(off, off + mm.size)], mm.name, { type: mm.type }));
        ids.push(mm.id);
        off += mm.size;
      }
      toast('Abriendo proyecto…', 'info', 2000);
      await Store.clear();
      await this.load(header.project, header.name, files, ids, true);
      Store.save();
      toast(`«${header.name}» abierto ✨`, 'ok');
    } catch (e) {
      console.warn(e);
      S.restoring = false;
      toast('Ese archivo no es un proyecto de Clipo (.clipo) o está dañado.', 'error', 5000);
    }
  },
};
