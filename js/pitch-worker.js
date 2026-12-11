'use strict';
/* Cambia el tono de un audio sin cambiar su duración.
   1) Estira el sonido en el tiempo conservando el tono (WSOLA).
   2) Lo vuelve a su duración original remuestreando: así sube o baja el tono.
   Todo ocurre en este ordenador. */

function stretch(x, factor, sr) {
  const N = Math.max(256, Math.round(sr * 0.04) & ~1);
  const Hs = N / 2;
  const Ha = Hs / factor;
  const tol = Math.round(sr * 0.012);
  const outLen = Math.ceil(x.length * factor);
  const y = new Float32Array(outLen + N);
  const w = new Float32Array(outLen + N);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  let prev = 0;
  for (let k = 0; ; k++) {
    const outPos = k * Hs;
    if (outPos >= outLen) break;
    const nominal = Math.round(k * Ha);
    if (nominal >= x.length) break;
    let best = nominal;
    if (k > 0) {
      // Buscamos el trozo que mejor continúa al anterior (así no suena "a trozos")
      const target = prev + Hs;
      const lo = Math.max(0, nominal - tol), hi = Math.min(x.length - N, nominal + tol);
      let bestC = -Infinity;
      if (target + Hs < x.length) {
        for (let p = lo; p <= hi; p += 2) {
          let c = 0;
          for (let j = 0; j < Hs; j += 4) c += x[target + j] * x[p + j];
          if (c > bestC) { bestC = c; best = p; }
        }
      }
    }
    for (let j = 0; j < N; j++) {
      const idx = best + j;
      const v = idx < x.length ? x[idx] : 0;
      y[outPos + j] += v * win[j];
      w[outPos + j] += win[j];
    }
    prev = best;
  }
  for (let i = 0; i < outLen; i++) if (w[i] > 1e-3) y[i] /= w[i];
  return y.subarray(0, outLen);
}

function shift(x, semis, sr) {
  const r = Math.pow(2, semis / 12);
  const y = stretch(x, r, sr);
  const out = new Float32Array(x.length);
  for (let i = 0; i < out.length; i++) {
    const p = i * r, i0 = Math.floor(p), f = p - i0;
    const a = y[i0] || 0, b = y[i0 + 1] || 0;
    out[i] = a + (b - a) * f;
  }
  return out;
}

self.onmessage = e => {
  const { id, channels, sampleRate, semis } = e.data;
  const out = channels.map((ch, i) => {
    const r = shift(ch, semis, sampleRate);
    self.postMessage({ id, progress: (i + 1) / channels.length });
    return r;
  });
  self.postMessage({ id, channels: out }, out.map(c => c.buffer));
};
