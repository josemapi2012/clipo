'use strict';
/* ==========================================================
   Codificador de GIF animado (sin librerías).
   Paleta fija de 252 colores con tramado ordenado: rápido y
   suficiente para GIFs cortos.
   ========================================================== */

const GifEncoder = (() => {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);

  function palette() {
    const p = new Uint8Array(256 * 3);
    let i = 0;
    for (let r = 0; r < 6; r++) for (let g = 0; g < 7; g++) for (let b = 0; b < 6; b++) {
      p[i++] = Math.round(r * 255 / 5); p[i++] = Math.round(g * 255 / 6); p[i++] = Math.round(b * 255 / 5);
    }
    return p;   // 252 colores; el resto queda en negro
  }

  function quantize(rgba, w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 0, k = 0; y < h; y++) {
      for (let x = 0; x < w; x++, k++) {
        const t = BAYER[(y & 3) * 4 + (x & 3)];
        const o = k * 4;
        const r = Math.min(5, Math.max(0, Math.round(rgba[o] * 5 / 255 + t)));
        const g = Math.min(6, Math.max(0, Math.round(rgba[o + 1] * 6 / 255 + t)));
        const b = Math.min(5, Math.max(0, Math.round(rgba[o + 2] * 5 / 255 + t)));
        out[k] = r * 42 + g * 6 + b;
      }
    }
    return out;
  }

  function lzw(px, minCode) {
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, next = eoi + 1, dict = new Map(), clearFlag = false;
    const out = [];
    let cur = 0, nbits = 0;
    const emit = code => {
      cur |= code << nbits; nbits += size;
      while (nbits >= 8) { out.push(cur & 255); cur >>>= 8; nbits -= 8; }
      if (clearFlag) { size = minCode + 1; clearFlag = false; }
      else if (next > (1 << size) - 1 && size < 12) size++;
    };
    emit(clear);
    let prefix = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], key = prefix * 256 + k;
      const v = dict.get(key);
      if (v !== undefined) { prefix = v; continue; }
      emit(prefix);
      if (next < 4096) dict.set(key, next++);
      else { dict = new Map(); next = eoi + 1; clearFlag = true; emit(clear); }
      prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (nbits > 0) out.push(cur & 255);
    return out;
  }

  class Encoder {
    constructor(w, h) {
      this.w = w; this.h = h; this.parts = [];
      const head = [];
      for (const c of 'GIF89a') head.push(c.charCodeAt(0));
      head.push(w & 255, w >> 8, h & 255, h >> 8, 0xF7, 0, 0);
      this.parts.push(new Uint8Array(head), palette());
      // Repetir en bucle
      this.parts.push(new Uint8Array([0x21, 0xFF, 11, ...Array.from('NETSCAPE2.0', c => c.charCodeAt(0)), 3, 1, 0, 0, 0]));
    }
    addFrame(rgba, delayCs) {
      const px = quantize(rgba, this.w, this.h);
      const data = lzw(px, 8);
      const w = this.w, h = this.h;
      const blocks = [0x21, 0xF9, 4, 0, delayCs & 255, delayCs >> 8, 0, 0,
        0x2C, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 8];
      const body = new Uint8Array(blocks.length + data.length + Math.ceil(data.length / 255) + 1);
      body.set(blocks, 0);
      let o = blocks.length;
      for (let i = 0; i < data.length; i += 255) {
        const n = Math.min(255, data.length - i);
        body[o++] = n;
        for (let j = 0; j < n; j++) body[o++] = data[i + j];
      }
      body[o++] = 0;
      this.parts.push(body.subarray(0, o));
    }
    finish() {
      this.parts.push(new Uint8Array([0x3B]));
      return new Blob(this.parts, { type: 'image/gif' });
    }
  }
  return Encoder;
})();
