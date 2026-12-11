'use strict';
/* ==========================================================
   Efectos de sonido y músicas incluidos.
   Se fabrican aquí mismo con sintetizadores del navegador,
   así que son 100% libres de derechos.
   ========================================================== */

const Sounds = (() => {
  const SR = 44100;

  // Aleatorio con semilla: cada sonido sale siempre igual
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function noiseBuffer(ctx, secs, seed = 1) {
    const r = rng(seed);
    const b = ctx.createBuffer(1, Math.ceil(SR * secs), SR);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    return b;
  }
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  /* Nota con envolvente sencilla */
  function note(ctx, dest, { type = 'sine', freq, t, dur, vol = 0.3, attack = 0.005, release = 0.1, cutoff = 0, detune = 0 }) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, Math.max(t + attack, t + dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
    node.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function kick(ctx, dest, t, vol = 0.9) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.32);
  }
  function hat(ctx, dest, t, nb, vol = 0.12, len = 0.05) {
    const s = ctx.createBufferSource(); s.buffer = nb;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.01);
  }
  function snare(ctx, dest, t, nb, vol = 0.35) {
    const s = ctx.createBufferSource(); s.buffer = nb;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + 0.2);
    note(ctx, dest, { freq: 190, t, dur: 0.1, vol: vol * 0.5, type: 'triangle' });
  }
  function noiseHit(ctx, dest, nb, { t, dur, from, to, q = 1, vol = 0.5, type = 'bandpass' }) {
    vol = Math.max(vol, 0.0002);
    const s = ctx.createBufferSource(); s.buffer = nb;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.02);
  }

  /* ---------- Efectos ---------- */
  const SFX = [
    { id: 'pop', name: 'Pop', secs: 0.25, build(ctx, d) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(900, 0); o.frequency.exponentialRampToValueAtTime(180, 0.09);
      g.gain.setValueAtTime(0.6, 0); g.gain.exponentialRampToValueAtTime(0.001, 0.15);
      o.connect(g); g.connect(d); o.start(0); o.stop(0.2);
    } },
    { id: 'whoosh', name: 'Whoosh', secs: 0.8, build(ctx, d) {
      const nb = noiseBuffer(ctx, 1, 7);
      noiseHit(ctx, d, nb, { t: 0, dur: 0.75, from: 300, to: 4000, q: 1.2, vol: 0.7 });
    } },
    { id: 'ding', name: 'Ding', secs: 1.6, build(ctx, d) {
      note(ctx, d, { freq: 1318, t: 0, dur: 1.5, vol: 0.35, release: 1.4 });
      note(ctx, d, { freq: 2636, t: 0, dur: 0.9, vol: 0.12, release: 0.85 });
    } },
    { id: 'exito', name: 'Éxito', secs: 1.2, build(ctx, d) {
      [72, 76, 79, 84].forEach((n, i) => note(ctx, d, { type: 'triangle', freq: midi(n), t: i * 0.1, dur: i === 3 ? 0.8 : 0.25, vol: 0.3, release: i === 3 ? 0.7 : 0.15 }));
    } },
    { id: 'error', name: 'Error', secs: 0.7, build(ctx, d) {
      note(ctx, d, { type: 'square', freq: 160, t: 0, dur: 0.25, vol: 0.18, cutoff: 1200 });
      note(ctx, d, { type: 'square', freq: 120, t: 0.3, dur: 0.35, vol: 0.18, cutoff: 1200 });
    } },
    { id: 'boing', name: 'Boing', secs: 0.8, build(ctx, d) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.frequency.setValueAtTime(320, 0); o.frequency.exponentialRampToValueAtTime(140, 0.7);
      lfo.frequency.value = 14; lg.gain.setValueAtTime(60, 0); lg.gain.linearRampToValueAtTime(5, 0.7);
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.5, 0); g.gain.exponentialRampToValueAtTime(0.001, 0.75);
      o.connect(g); g.connect(d); o.start(0); lfo.start(0); o.stop(0.78); lfo.stop(0.78);
    } },
    { id: 'aplausos', name: 'Aplausos', secs: 3.5, build(ctx, d) {
      const nb = noiseBuffer(ctx, 1, 3), r = rng(11);
      for (let t = 0; t < 3.2; t += 0.012 + r() * 0.03) {
        const env = Math.min(1, t / 0.4) * Math.min(1, (3.3 - t) / 1.2);
        noiseHit(ctx, d, nb, { t, dur: 0.03, from: 900 + r() * 1500, to: 700 + r() * 800, q: 1.5, vol: 0.25 * env * (0.5 + r() * 0.5) });
      }
    } },
    { id: 'redoble', name: 'Redoble', secs: 2.6, build(ctx, d) {
      const nb = noiseBuffer(ctx, 1, 5);
      for (let t = 0, k = 0; t < 1.8; k++) { snare(ctx, d, t, nb, 0.12 + 0.18 * (t / 1.8)); t += Math.max(0.035, 0.12 - k * 0.006); }
      kick(ctx, d, 1.85, 1);
      noiseHit(ctx, d, nb, { t: 1.85, dur: 0.7, from: 6000, to: 3000, q: 0.5, vol: 0.45, type: 'highpass' });
    } },
    { id: 'badum', name: 'Ba-dum-tss', secs: 1.6, build(ctx, d) {
      const nb = noiseBuffer(ctx, 1, 9);
      snare(ctx, d, 0, nb, 0.3); kick(ctx, d, 0.2, 0.7);
      noiseHit(ctx, d, nb, { t: 0.42, dur: 1.1, from: 9000, to: 5000, q: 0.4, vol: 0.4, type: 'highpass' });
    } },
    { id: 'camara', name: 'Foto', secs: 0.4, build(ctx, d) {
      const nb = noiseBuffer(ctx, 0.5, 4);
      noiseHit(ctx, d, nb, { t: 0, dur: 0.05, from: 3000, to: 2000, q: 1, vol: 0.8 });
      noiseHit(ctx, d, nb, { t: 0.12, dur: 0.07, from: 2500, to: 1500, q: 1, vol: 0.6 });
    } },
    { id: 'notif', name: 'Aviso', secs: 0.7, build(ctx, d) {
      note(ctx, d, { freq: midi(81), t: 0, dur: 0.18, vol: 0.3 });
      note(ctx, d, { freq: midi(88), t: 0.14, dur: 0.45, vol: 0.3, release: 0.4 });
    } },
    { id: 'tic', name: 'Clic', secs: 0.1, build(ctx, d) {
      const nb = noiseBuffer(ctx, 0.1, 2);
      noiseHit(ctx, d, nb, { t: 0, dur: 0.012, from: 4000, to: 3000, q: 1, vol: 0.8 });
    } },
  ];

  /* ---------- Músicas ---------- */
  function song(ctx, d, { bpm, prog, bars, style }) {
    const beat = 60 / bpm, bar = beat * 4;
    const nb = noiseBuffer(ctx, 1, 21);
    const r = rng(bpm * 7 + bars);
    const master = ctx.createGain(); master.gain.value = 0.8; master.connect(d);
    const total = bars * bar;
    for (let b = 0; b < bars; b++) {
      const t0 = b * bar;
      const ch = prog[b % prog.length];     // [raíz, ...notas del acorde] en MIDI
      const fadeOut = Math.min(1, (total - t0) / (bar * 2));
      const fadeIn = Math.min(1, (b + 1) / 2);
      const vol = fadeOut * fadeIn;
      if (style === 'alegre' || style === 'divertida') {
        // Bajo, acordes cortos y arpegio
        for (let i = 0; i < 8; i++) note(ctx, master, { type: 'triangle', freq: midi(ch[0] - 12), t: t0 + i * beat / 2, dur: beat / 2 * (style === 'divertida' ? 0.5 : 0.9), vol: 0.22 * vol });
        for (let i = 0; i < 4; i++) for (const n of ch.slice(1)) note(ctx, master, { type: 'sawtooth', freq: midi(n), t: t0 + i * beat + beat / 2, dur: beat * 0.35, vol: 0.035 * vol, cutoff: 2200 });
        const arp = [...ch.slice(1), ch[1] + 12];
        for (let i = 0; i < 8; i++) note(ctx, master, { type: 'square', freq: midi(arp[i % arp.length] + 12), t: t0 + i * beat / 2, dur: beat * 0.3, vol: 0.03 * vol, cutoff: 3000 });
        for (let i = 0; i < 4; i++) { kick(ctx, master, t0 + i * beat, 0.6 * vol); hat(ctx, master, t0 + i * beat + beat / 2, nb, 0.08 * vol); }
        if (style === 'divertida') for (let i = 0; i < 4; i++) if (r() > 0.4) note(ctx, master, { type: 'square', freq: midi([72, 74, 76, 79, 81][Math.floor(r() * 5)]), t: t0 + i * beat, dur: beat * 0.4, vol: 0.05 * vol, cutoff: 2500 });
        snare(ctx, master, t0 + beat, nb, 0.12 * vol); snare(ctx, master, t0 + 3 * beat, nb, 0.12 * vol);
      } else if (style === 'tranquila') {
        for (const n of ch.slice(1)) note(ctx, master, { type: 'sine', freq: midi(n), t: t0, dur: bar + 0.2, vol: 0.06 * vol, attack: 0.6, release: 0.8 });
        note(ctx, master, { type: 'triangle', freq: midi(ch[0] - 12), t: t0, dur: bar, vol: 0.12 * vol, attack: 0.05, release: 0.6 });
        const arp = ch.slice(1);
        for (let i = 0; i < 4; i++) note(ctx, master, { type: 'triangle', freq: midi(arp[(i + b) % arp.length] + 12), t: t0 + i * beat, dur: beat * 1.5, vol: 0.05 * vol, release: beat });
        for (let i = 0; i < 4; i++) hat(ctx, master, t0 + i * beat + beat / 2, nb, 0.025 * vol, 0.08);
      } else {
        // Épica: cuerdas graves, tambores y crescendo
        const grow = 0.4 + 0.6 * (b / bars);
        for (const n of ch) note(ctx, master, { type: 'sawtooth', freq: midi(n - 12), t: t0, dur: bar, vol: 0.05 * vol * grow, attack: 0.3, release: 0.4, cutoff: 900 });
        note(ctx, master, { type: 'sawtooth', freq: midi(ch[0] - 24), t: t0, dur: bar, vol: 0.1 * vol, attack: 0.2, cutoff: 400 });
        [0, 1.5, 2, 3].forEach(x => kick(ctx, master, t0 + x * beat, 0.9 * vol * grow));
        snare(ctx, master, t0 + 2 * beat, nb, 0.25 * vol * grow);
        if (b % 4 === 3) for (let i = 0; i < 8; i++) snare(ctx, master, t0 + 3 * beat + i * beat / 8, nb, 0.06 * (i + 1) * vol * grow / 4);
      }
    }
    return total;
  }

  // Acordes en MIDI: [raíz, notas...]
  const C = [48, 60, 64, 67], G = [43, 59, 62, 67], Am = [45, 57, 60, 64], F = [41, 57, 60, 65];
  const Cmaj7 = [48, 60, 64, 67, 71], Am7 = [45, 57, 60, 64, 67], Fmaj7 = [41, 57, 60, 64, 65], G6 = [43, 59, 62, 64, 67];
  const Dm = [50, 62, 65, 69], E = [52, 59, 64, 68];
  const MUSIC = [
    { id: 'm-alegre', name: 'Alegre', sub: 'Pop animado', opts: { bpm: 118, prog: [C, G, Am, F], bars: 20, style: 'alegre' } },
    { id: 'm-tranquila', name: 'Tranquila', sub: 'Suave, para recuerdos', opts: { bpm: 76, prog: [Cmaj7, Am7, Fmaj7, G6], bars: 14, style: 'tranquila' } },
    { id: 'm-epica', name: 'Épica', sub: 'Para momentos grandes', opts: { bpm: 92, prog: [Am, F, C, G], bars: 16, style: 'epica' } },
    { id: 'm-divertida', name: 'Divertida', sub: 'Para memes y humor', opts: { bpm: 136, prog: [C, Am, Dm, G], bars: 24, style: 'divertida' } },
    { id: 'm-misterio', name: 'Misterio', sub: 'Intriga y suspense', opts: { bpm: 70, prog: [Am, E, Am, Dm], bars: 12, style: 'tranquila' } },
  ];
  for (const m of MUSIC) m.secs = m.opts.bars * 4 * 60 / m.opts.bpm + 0.5;

  const cache = new Map();

  async function render(item) {
    if (cache.has(item.id)) return cache.get(item.id);
    const job = (async () => {
      const ctx = new OfflineAudioContext(2, Math.ceil(SR * item.secs), SR);
      const out = ctx.createGain();
      // Un poco de compresión para que todo suene parejo
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3;
      out.connect(comp); comp.connect(ctx.destination);
      if (item.build) item.build(ctx, out); else song(ctx, out, item.opts);
      const ab = await ctx.startRendering();
      const chans = [ab.getChannelData(0), ab.getChannelData(1)];
      // Normalizamos para que todos suenen a un volumen parecido
      let peak = 0;
      for (const c of chans) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > peak) peak = v; }
      if (peak > 0) { const k = 0.89 / peak; for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= k; }
      return Pitch.wav(chans, SR);
    })();
    cache.set(item.id, job);
    return job;
  }

  return {
    SFX, MUSIC,
    find(id) { return SFX.find(s => s.id === id) || MUSIC.find(s => s.id === id); },
    async file(id) {
      const item = this.find(id);
      const blob = await render(item);
      return new File([blob], `${item.name}.wav`, { type: 'audio/wav' });
    },
    async preview(id, btn) {
      if (this.playing) { this.playing.pause(); this.playing = null; if (this.playingBtn) this.playingBtn.classList.remove('on'); if (this.playingBtn === btn) { this.playingBtn = null; return; } }
      const blob = await render(this.find(id));
      const a = new Audio(URL.createObjectURL(blob));
      a.volume = 0.8;
      a.onended = () => { btn.classList.remove('on'); this.playing = null; };
      this.playing = a; this.playingBtn = btn;
      btn.classList.add('on');
      a.play().catch(() => {});
    },
  };
})();
