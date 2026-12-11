'use strict';
/* ==========================================================
   Mini tutorial (la primera vez) y plantillas de inicio
   ========================================================== */

const Tour = {
  steps: [
    { sel: '#btnImport', title: 'Añade tus archivos', text: 'Empieza por aquí: vídeos, fotos o música. También puedes arrastrarlos a la ventana.' },
    { sel: '#timeline', title: 'Este es tu vídeo', text: 'Arrastra los bordes de un clip para recortarlo y muévelo para cambiar el orden. La línea blanca marca dónde estás.' },
    { sel: '.sidebar .tabs', title: 'Dale vida', text: 'Aquí tienes textos, stickers, músicas y efectos de sonido. Con un clic se añaden.' },
    { sel: '#btnExport', title: 'Y listo', text: 'Cuando acabes, pulsa Exportar y descarga tu vídeo listo para subir. Todo se guarda solo mientras trabajas.' },
  ],

  init() {
    this.el = $('#tour');
    this.el.addEventListener('click', e => {
      const b = e.target.closest('[data-tour]');
      if (!b) return;
      if (b.dataset.tour === 'next') this.show(this.i + 1);
      else this.end();
    });
    window.addEventListener('resize', () => { if (!this.el.hidden) this.show(this.i); });
  },

  maybeStart() {
    let seen = false;
    try { seen = localStorage.getItem('clipo.tour') === '1'; } catch (_) {}
    if (!seen && !ProjectIO.hasContent()) setTimeout(() => this.start(), 600);
  },

  start() { this.show(0); },

  show(i) {
    if (i >= this.steps.length) { this.end(); return; }
    this.i = i;
    const st = this.steps[i];
    const target = $(st.sel);
    if (!target) { this.show(i + 1); return; }
    const r = target.getBoundingClientRect();
    const pad = 6;
    this.el.hidden = false;
    this.el.innerHTML = `
      <div class="tour-hole" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>
      <div class="tour-bubble">
        <div class="tour-step">${i + 1} de ${this.steps.length}</div>
        <strong>${st.title}</strong>
        <p>${st.text}</p>
        <div class="tour-actions">
          <button class="btn-ghost" data-tour="skip">${i === this.steps.length - 1 ? 'Cerrar' : 'Saltar'}</button>
          <button class="btn-primary" data-tour="next">${i === this.steps.length - 1 ? '¡Empezar!' : 'Siguiente'}</button>
        </div>
      </div>`;
    const bub = $('.tour-bubble', this.el);
    const bw = bub.offsetWidth, bh = bub.offsetHeight;
    let top = r.bottom + 14;
    if (top + bh > innerHeight - 10) top = r.top - bh - 14;
    if (top < 10) top = Math.min(innerHeight - bh - 10, r.top + 20);
    const left = clamp(r.left + r.width / 2 - bw / 2, 10, innerWidth - bw - 10);
    bub.style.left = left + 'px';
    bub.style.top = top + 'px';
  },

  end() {
    this.el.hidden = true;
    try { localStorage.setItem('clipo.tour', '1'); } catch (_) {}
  },
};

const TEMPLATES = {
  clase: {
    name: 'Trabajo de clase', aspect: '16:9', fades: true, autoTransition: 'dissolve',
    texts: [
      [{ text: 'Título del trabajo', style: 'titulo', size: 90, y: 0.42, anim: 'pop' }, 0, 4],
      [{ text: 'Nombre · Asignatura · Curso', style: 'subtitulo', size: 40, y: 0.62, anim: 'fade' }, 0.4, 3.6],
    ],
    hint: 'Plantilla lista: cambia los textos y añade tus vídeos y fotos.',
  },
  tiktok: {
    name: 'TikTok / Reels', aspect: '9:16', fades: false, autoTransition: 'zoom',
    texts: [
      [{ text: 'CUANDO…', style: 'contorno', font: 'impact', size: 84, y: 0.14, anim: 'none' }, 0, 5],
    ],
    hint: 'Formato vertical listo: añade tus vídeos y cambia el texto de arriba.',
  },
  fotos: {
    name: 'Presentación de fotos', aspect: '16:9', fades: true, autoTransition: 'dissolve',
    texts: [
      [{ text: 'Nuestros recuerdos', style: 'titulo', size: 96, y: 0.45, anim: 'pop' }, 0, 3.5],
    ],
    hint: 'Añade tus fotos y una música (en «Sonidos» hay varias). Luego usa «Fotos al ritmo de la música».',
  },
};

function applyTemplate(id) {
  const t = TEMPLATES[id];
  if (!t) return;
  const p = S.project;
  p.aspect = t.aspect;
  p.fades = t.fades;
  p.autoTransition = t.autoTransition;
  p.texts = t.texts.map(([props, start, dur]) => newText(props, start, dur));
  Player.resizeCanvas(1);
  S.selected = null;
  commit();
  Timeline.fit();
  Player.seek(1.2);
  toast(t.hint, 'ok', 6000);
  const b = $('#btnImport');
  b.classList.add('pulse');
  setTimeout(() => b.classList.remove('pulse'), 4000);
}
