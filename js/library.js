'use strict';
/* ==========================================================
   Paneles de Stickers y Sonidos (barra lateral)
   ========================================================== */

const STICKERS = [
  { cat: 'Caras', items: ['😀', '😂', '🤣', '😍', '😎', '🤔', '😱', '😭', '🥳', '🙄', '😴', '🤯'] },
  { cat: 'Gestos', items: ['👍', '👎', '👏', '🙌', '👀', '💪', '🙏', '✌️', '👉', '👈', '👆', '👇'] },
  { cat: 'Cosas', items: ['🔥', '⭐', '💯', '❤️', '🎉', '💡', '✅', '❌', '⚡', '🎵', '📚', '🏆'] },
  { cat: 'Flechas y formas', color: true, items: ['➜', '➤', '⬅', '⬆', '⬇', '↗', '↘', '●', '■', '★', '✔', '✖'] },
];

const Library = {
  soundMedia: new Map(),   // id del sonido -> id del archivo ya importado

  init() {
    this.renderStickers();
    this.renderSounds();
    $('#stickerGrid').addEventListener('click', e => {
      const b = e.target.closest('[data-sticker]');
      if (!b) return;
      this.addSticker(b.dataset.sticker, b.dataset.color === '1');
    });
    $('#soundList').addEventListener('click', async e => {
      const pv = e.target.closest('[data-preview]');
      if (pv) { Player.ensureAudio(); Sounds.preview(pv.dataset.preview, pv); return; }
      const add = e.target.closest('[data-sound]');
      if (add) this.addSound(add.dataset.sound, add);
    });
  },

  renderStickers() {
    $('#stickerGrid').innerHTML = STICKERS.map(g => `
      <h5 class="lib-cat">${g.cat}</h5>
      <div class="sticker-grid">${g.items.map(s => `<button class="sticker ${g.color ? 'colored' : ''}" data-sticker="${s}" data-color="${g.color ? 1 : 0}" title="Añadir">${s}</button>`).join('')}</div>`).join('');
  },

  addSticker(s, colored) {
    const total = totalDuration();
    let start = S.time;
    if (total > 0 && start >= total - 0.1) start = Math.max(0, total - 3);
    const x = newText({ text: s, style: 'sticker', font: 'sans', size: 150, color: colored ? '#facc15' : '#ffffff', anim: 'pop', x: 0.5, y: 0.5, rot: 0 }, start, 3);
    S.project.texts.push(x);
    S.selected = { type: 'text', id: x.id };
    commit();
    Player.seek(Math.max(S.time, x.start));
    toast('Sticker añadido. Arrástralo en la vista previa para colocarlo.', 'ok', 2500);
  },

  renderSounds() {
    const row = (s, isMusic) => `
      <div class="sound-row">
        <button class="sound-play" data-preview="${s.id}" title="Escuchar">${icon('play')}</button>
        <div class="sound-meta"><strong>${s.name}</strong>${isMusic ? `<small>${T(s.sub)} · ${fmtTime(s.secs, false)}</small>` : ''}</div>
        <button class="sound-add" data-sound="${s.id}" title="Añadir al vídeo">${icon('plus')}</button>
      </div>`;
    $('#soundList').innerHTML = `
      <h5 class="lib-cat">Música</h5>
      ${Sounds.MUSIC.map(s => row(s, true)).join('')}
      <h5 class="lib-cat">Efectos de sonido</h5>
      <div class="sfx-grid">${Sounds.SFX.map(s => row(s, false)).join('')}</div>
      <p class="panel-hint" style="margin-top:12px">Todos son libres de derechos: puedes usarlos donde quieras.</p>`;
  },

  async addSound(id, btn) {
    btn.disabled = true;
    try {
      let m = S.media.get(this.soundMedia.get(id));
      if (!m) {
        const file = await Sounds.file(id);
        const list = await MediaLib.importFiles([file]);
        m = list[0];
        if (!m) return;
        this.soundMedia.set(id, m.id);
      }
      const isMusic = id.startsWith('m-');
      MediaLib.addMany([m], { time: isMusic && !S.project.audio.length ? 0 : S.time, select: true });
      toast(isMusic ? 'Música añadida 🎵' : `«${Sounds.find(id).name}» añadido donde está la línea blanca`, 'ok', 2500);
    } finally { btn.disabled = false; }
  },
};
