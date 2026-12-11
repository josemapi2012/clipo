'use strict';
/* ==========================================================
   Clipo — estado global, utilidades y constantes
   ========================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtTime(t, dec = true) {
  t = Math.max(0, t || 0);
  t = dec ? Math.floor(t * 10 + 1e-6) / 10 : Math.floor(t);
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (dec ? s.toFixed(1).padStart(4, '0') : String(Math.floor(s)).padStart(2, '0'));
}

function luminance(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* ---------- Iconos (trazo, estilo lineal) ---------- */
const ICONS = {
  play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  film: '<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 9h5M2 15h5M17 9h5M17 15h5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  back: '<path d="M19 20 9 12l10-8z"/><path d="M5 19V5"/>',
  fwd: '<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>',
  zoomin: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6M11 8v6"/>',
  zoomout: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  diamond: '<path d="M12 3 21 12 12 21 3 12z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
  wand: '<path d="m15 4 5 5L9 20H4v-5z"/><path d="m13 6 5 5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  filenew: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M12 12v6M9 15h6"/>',
  vol1: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  rotl: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  rotr: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  flip: '<path d="M12 3v18"/><path d="M8 7 3 12l5 5V7zM16 7l5 5-5 5V7z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  wave: '<path d="M2 12h2l2-6 3 12 3-9 3 6 2-3h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
};
const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

/* ---------- Constantes del editor ---------- */
const ASPECTS = {
  '16:9': { w: 1280, h: 720, label: 'Horizontal', hint: 'YouTube, clase' },
  '9:16': { w: 720, h: 1280, label: 'Vertical', hint: 'TikTok, Reels' },
  '1:1': { w: 720, h: 720, label: 'Cuadrado', hint: 'Instagram' },
};

const FILTERS = [
  { id: 'none', name: 'Original', css: '' },
  { id: 'vivo', name: 'Vivo', css: 'saturate(1.55) contrast(1.08)' },
  { id: 'calido', name: 'Cálido', css: 'sepia(0.28) saturate(1.35) brightness(1.03)' },
  { id: 'frio', name: 'Frío', css: 'saturate(0.85) hue-rotate(12deg) brightness(1.05) contrast(1.05)' },
  { id: 'bn', name: 'B/N', css: 'grayscale(1) contrast(1.1)' },
  { id: 'retro', name: 'Retro', css: 'sepia(0.55) contrast(1.1) brightness(0.95) saturate(1.25)' },
  { id: 'drama', name: 'Drama', css: 'contrast(1.4) saturate(0.8) brightness(0.92)' },
  { id: 'pop', name: 'Pop', css: 'saturate(2) contrast(1.15)' },
  { id: 'noir', name: 'Noir', css: 'grayscale(1) contrast(1.6) brightness(0.85)' },
  { id: 'sueno', name: 'Sueño', css: 'brightness(1.12) saturate(1.25) contrast(0.88)' },
];

const TRANSITIONS = [
  { id: 'none', name: 'Corte', desc: 'Sin efecto' },
  { id: 'dissolve', name: 'Disolver', desc: 'Una imagen se funde en la otra' },
  { id: 'black', name: 'A negro', desc: 'Fundido pasando por negro' },
  { id: 'white', name: 'Destello', desc: 'Flash blanco' },
  { id: 'zoom', name: 'Zoom', desc: 'Acercamiento rápido' },
  { id: 'slide', name: 'Deslizar', desc: 'Empuja hacia un lado' },
];

const TEXT_STYLES = [
  { id: 'clasico', name: 'Clásico' },
  { id: 'titulo', name: 'Gran título' },
  { id: 'caja', name: 'Etiqueta' },
  { id: 'subtitulo', name: 'Subtítulo' },
  { id: 'contorno', name: 'Meme' },
  { id: 'neon', name: 'Neón' },
];

const FONTS = [
  { id: 'sans', name: 'Moderna', css: '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif', weight: 800 },
  { id: 'serif', name: 'Elegante', css: 'Georgia, "Times New Roman", serif', weight: 700 },
  { id: 'impact', name: 'Impacto', css: 'Impact, "Arial Black", "Helvetica Neue", sans-serif', weight: 900 },
  { id: 'mono', name: 'Máquina', css: '"Courier New", Courier, monospace', weight: 700 },
  { id: 'hand', name: 'A mano', css: '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive', weight: 700 },
];

const TEXT_ANIMS = [
  { id: 'none', name: 'Ninguna' },
  { id: 'fade', name: 'Aparecer' },
  { id: 'pop', name: 'Pop' },
  { id: 'up', name: 'Subir' },
  { id: 'type', name: 'Escribir' },
];

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const PITCH_PRESETS = [
  { v: -7, name: 'Monstruo' }, { v: -4, name: 'Grave' }, { v: 0, name: 'Normal' }, { v: 4, name: 'Agudo' }, { v: 8, name: 'Ardilla' },
];

const COLORS = ['#ffffff', '#111111', '#facc15', '#fb923c', '#f472b6', '#a78bfa', '#22d3ee', '#4ade80', '#f87171'];
const BG_COLORS = ['#000000', '#ffffff', '#1e1b4b', '#0f172a', '#7c3aed', '#db2777', '#f59e0b', '#059669'];

const TEXT_PRESETS = [
  { name: 'Título', sub: 'Grande y con fuerza', p: { text: 'TU TÍTULO', style: 'titulo', font: 'sans', size: 96, color: '#ffffff', y: 0.45, anim: 'pop' } },
  { name: 'Texto simple', sub: 'Limpio, con sombra', p: { text: 'Escribe algo aquí', style: 'clasico', font: 'sans', size: 60, color: '#ffffff', y: 0.5, anim: 'fade' } },
  { name: 'Subtítulo', sub: 'Abajo, para diálogos', p: { text: 'Lo que se dice en el vídeo', style: 'subtitulo', font: 'sans', size: 40, color: '#ffffff', y: 0.86, anim: 'fade' } },
  { name: 'Etiqueta', sub: 'Con fondo de color', p: { text: 'Dato curioso', style: 'caja', font: 'sans', size: 50, color: '#facc15', y: 0.2, anim: 'up' } },
  { name: 'Meme', sub: 'Letras con borde', p: { text: 'CUANDO ENTREGAS A TIEMPO', style: 'contorno', font: 'impact', size: 80, color: '#ffffff', y: 0.13, anim: 'none' } },
  { name: 'Neón', sub: 'Brilla en la oscuridad', p: { text: 'Neón', style: 'neon', font: 'hand', size: 90, color: '#22d3ee', y: 0.5, anim: 'fade' } },
  { name: 'Máquina de escribir', sub: 'Aparece letra a letra', p: { text: 'Había una vez…', style: 'clasico', font: 'mono', size: 56, color: '#ffffff', y: 0.5, anim: 'type' } },
];

/* ---------- Estado ---------- */
function newProject() {
  return { aspect: '16:9', bg: '#000000', clips: [], audio: [], texts: [], audioTracks: [{ id: uid(), name: 'Audio 1', muted: false }] };
}

const S = {
  media: new Map(),       // id -> recurso importado (no se guarda en el historial)
  project: newProject(),  // lo que se deshace / rehace
  time: 0,
  playing: false,
  selected: null,         // { type: 'clip' | 'text' | 'audio', id }
  pps: 60,                // píxeles por segundo en la línea de tiempo
  exporting: false,
};

/* Velocidad: las fotos no tienen; vídeos y audios sí (1 = normal) */
const spd = it => (it && it.kind !== 'image' && it.speed > 0 ? it.speed : 1);
const clipDur = c => (c.out - c.in) / spd(c);
const aDur = a => (a.out - a.in) / spd(a);
const itemDur = (type, it) => (type === 'text' ? it.dur : type === 'clip' ? clipDur(it) : aDur(it));
const itemStart = (type, it) => it.start;

function layout() {
  let t = 0;
  for (const c of S.project.clips) { c.start = t; t += clipDur(c); }
  return t;
}

function totalDuration() {
  let d = layout();
  for (const a of S.project.audio) d = Math.max(d, a.start + aDur(a));
  for (const x of S.project.texts) d = Math.max(d, x.start + x.dur);
  return d;
}

function listFor(type) {
  return type === 'clip' ? S.project.clips : type === 'text' ? S.project.texts : S.project.audio;
}
function findItem(type, id) { return listFor(type).find(x => x.id === id) || null; }
function selItem() { return S.selected ? findItem(S.selected.type, S.selected.id) : null; }

/* ---------- Filas de audio (las elige el usuario) ---------- */
/* Rellena con valores por defecto lo que no exista (proyectos guardados con versiones anteriores) */
function normalizeProject(p = S.project) {
  p.clips = p.clips || []; p.audio = p.audio || []; p.texts = p.texts || [];
  for (const c of p.clips) {
    if (!(c.speed > 0)) c.speed = 1;
    if (c.rot == null) c.rot = 0;
    if (c.flip == null) c.flip = false;
    if (!(c.zoom >= 1)) c.zoom = 1;
    if (c.px == null) c.px = 0;
    if (c.py == null) c.py = 0;
    if (c.volume == null) c.volume = 1;
    if (!c.adj) c.adj = { b: 100, c: 100, s: 100 };
    if (!c.fit) c.fit = 'blur';
    if (!c.transition) c.transition = 'none';
  }
  for (const a of p.audio) {
    if (!(a.speed > 0)) a.speed = 1;
    if (a.pitch == null) a.pitch = 0;
    if (a.volume == null) a.volume = 1;
  }
  for (const x of p.texts) if (x.rot == null) x.rot = 0;
  if (p.fades == null) p.fades = false;
  return p;
}

function ensureTracks() {
  const p = S.project;
  normalizeProject(p);
  if (!Array.isArray(p.audioTracks) || !p.audioTracks.length) p.audioTracks = [{ id: uid(), name: 'Audio 1', muted: false }];
  const ids = new Set(p.audioTracks.map(t => t.id));
  for (const a of p.audio) if (!ids.has(a.track)) a.track = p.audioTracks[0].id;
}
function addTrack(name) {
  const p = S.project;
  ensureTracks();
  let n = p.audioTracks.length + 1;
  while (p.audioTracks.some(t => t.name === `Audio ${n}`)) n++;
  const t = { id: uid(), name: name || `Audio ${n}`, muted: false };
  p.audioTracks.push(t);
  return t;
}
function trackIntervals(trackId, selfId) {
  return S.project.audio
    .filter(a => a.track === trackId && a.id !== selfId)
    .map(a => [a.start, a.start + aDur(a)])
    .sort((x, y) => x[0] - y[0]);
}
function audioFree(trackId, start, end, selfId) {
  return !trackIntervals(trackId, selfId).some(([s, e]) => s < end - 1e-3 && e > start + 1e-3);
}
/* Posición libre más cercana a "start" dentro de una fila (los audios nunca se pisan) */
function fitInTrack(trackId, start, dur, selfId) {
  const gaps = [];
  let cur = 0;
  for (const [s, e] of trackIntervals(trackId, selfId)) {
    if (s - cur >= dur - 1e-6) gaps.push([cur, s]);
    cur = Math.max(cur, e);
  }
  gaps.push([cur, Infinity]);
  let best = cur, bd = Infinity;
  for (const [g0, g1] of gaps) {
    const pos = clamp(start, g0, g1 - dur);
    const d = Math.abs(pos - start);
    if (d < bd) { bd = d; best = pos; }
  }
  return Math.max(0, best);
}
/* Coloca un audio: en la fila pedida (hueco más cercano), o en la primera libre, o en una nueva */
function placeAudio(a, pref) {
  ensureTracks();
  const dur = aDur(a);
  if (pref === 'new') { a.track = addTrack().id; return; }
  if (pref) { a.track = pref; a.start = fitInTrack(pref, a.start, dur, a.id); return; }
  for (const t of S.project.audioTracks) {
    if (audioFree(t.id, a.start, a.start + dur, a.id)) { a.track = t.id; return; }
  }
  a.track = addTrack().id;
}

function filterCSS(c) {
  const f = FILTERS.find(x => x.id === c.filter);
  const parts = [];
  if (f && f.css) parts.push(f.css);
  const a = c.adj || {};
  if (a.b != null && a.b !== 100) parts.push(`brightness(${a.b / 100})`);
  if (a.c != null && a.c !== 100) parts.push(`contrast(${a.c / 100})`);
  if (a.s != null && a.s !== 100) parts.push(`saturate(${a.s / 100})`);
  return parts.join(' ') || 'none';
}

/* ---------- Historial (deshacer / rehacer) ---------- */
const History = {
  stack: [], idx: -1,
  snap() { return JSON.stringify(S.project); },
  reset() { this.stack = [this.snap()]; this.idx = 0; this.ui(); },
  push() {
    const s = this.snap();
    if (this.stack[this.idx] === s) return;
    this.stack.length = this.idx + 1;
    this.stack.push(s);
    if (this.stack.length > 120) this.stack.shift();
    this.idx = this.stack.length - 1;
    this.ui();
    Store.schedule();
  },
  undo() { if (this.idx > 0) { this.idx--; this.restore(); } },
  redo() { if (this.idx < this.stack.length - 1) { this.idx++; this.restore(); } },
  restore() {
    S.project = JSON.parse(this.stack[this.idx]);
    if (S.selected && !selItem()) S.selected = null;
    App.refresh();
    this.ui();
    Store.schedule();
  },
  ui() {
    const u = $('#btnUndo'), r = $('#btnRedo');
    if (u) u.disabled = this.idx <= 0;
    if (r) r.disabled = this.idx >= this.stack.length - 1;
  },
};

function commit() { App.refresh(); History.push(); }

/* ---------- Avisos ---------- */
function toast(msg, type = 'info', ms = 3600) {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = `<span class="toast-dot"></span><span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, ms);
}
