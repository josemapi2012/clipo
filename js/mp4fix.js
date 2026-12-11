'use strict';
/* ==========================================================
   Mp4Fix: convierte el MP4 "fragmentado" que genera el
   navegador al grabar (MediaRecorder) en un MP4 clásico,
   con el índice al principio ("faststart"). Es el formato
   que mejor aceptan móviles, WhatsApp, Instagram, editores…
   No recomprime nada: solo reordena los datos, así que es
   instantáneo y no pierde calidad.
   Si algo no cuadra, devuelve el archivo original.
   ========================================================== */

const Mp4Fix = (() => {
  const enc = s => Array.from(s, c => c.charCodeAt(0));

  function readBoxes(dv, start, end) {
    const out = [];
    let p = start;
    while (p + 8 <= end) {
      let size = dv.getUint32(p), hdr = 8;
      const type = String.fromCharCode(dv.getUint8(p + 4), dv.getUint8(p + 5), dv.getUint8(p + 6), dv.getUint8(p + 7));
      if (size === 1) { size = Number(dv.getBigUint64(p + 8)); hdr = 16; }
      else if (size === 0) size = end - p;
      if (size < hdr || p + size > end) break;
      out.push({ type, start: p, end: p + size, hdr, body: p + hdr });
      p += size;
    }
    return out;
  }

  /* ---------- Escritura ---------- */
  function bytes(len) { const u = new Uint8Array(len); return { u, dv: new DataView(u.buffer) }; }
  function box(type, ...parts) {
    const len = 8 + parts.reduce((s, p) => s + p.length, 0);
    const { u, dv } = bytes(len);
    dv.setUint32(0, len);
    u.set(enc(type), 4);
    let o = 8;
    for (const p of parts) { u.set(p, o); o += p.length; }
    return u;
  }
  function full(version, flags, payloadLen, fill) {
    const { u, dv } = bytes(4 + payloadLen);
    dv.setUint32(0, ((version & 255) << 24) | (flags & 0xffffff));
    fill(dv, 4);
    return u;
  }
  function stts(samples) {
    const runs = [];
    for (const s of samples) {
      const last = runs[runs.length - 1];
      if (last && last[1] === s.dur) last[0]++; else runs.push([1, s.dur]);
    }
    return box('stts', full(0, 0, 4 + runs.length * 8, (dv, o) => {
      dv.setUint32(o, runs.length); o += 4;
      for (const [n, d] of runs) { dv.setUint32(o, n); dv.setUint32(o + 4, d); o += 8; }
    }));
  }
  function ctts(samples) {
    const runs = [];
    for (const s of samples) {
      const last = runs[runs.length - 1];
      if (last && last[1] === s.cto) last[0]++; else runs.push([1, s.cto]);
    }
    const neg = runs.some(r => r[1] < 0);
    return box('ctts', full(neg ? 1 : 0, 0, 4 + runs.length * 8, (dv, o) => {
      dv.setUint32(o, runs.length); o += 4;
      for (const [n, c] of runs) { dv.setUint32(o, n); if (neg) dv.setInt32(o + 4, c); else dv.setUint32(o + 4, c); o += 8; }
    }));
  }
  function stss(samples) {
    const ids = [];
    samples.forEach((s, i) => { if (s.sync) ids.push(i + 1); });
    return box('stss', full(0, 0, 4 + ids.length * 4, (dv, o) => {
      dv.setUint32(o, ids.length); o += 4;
      for (const id of ids) { dv.setUint32(o, id); o += 4; }
    }));
  }
  function stsz(samples) {
    return box('stsz', full(0, 0, 8 + samples.length * 4, (dv, o) => {
      dv.setUint32(o, 0); dv.setUint32(o + 4, samples.length); o += 8;
      for (const s of samples) { dv.setUint32(o, s.size); o += 4; }
    }));
  }
  function stsc(chunks) {
    const runs = [];
    chunks.forEach((c, i) => {
      const last = runs[runs.length - 1];
      if (!last || last[1] !== c.samples) runs.push([i + 1, c.samples]);
    });
    return box('stsc', full(0, 0, 4 + runs.length * 12, (dv, o) => {
      dv.setUint32(o, runs.length); o += 4;
      for (const [first, n] of runs) { dv.setUint32(o, first); dv.setUint32(o + 4, n); dv.setUint32(o + 8, 1); o += 12; }
    }));
  }
  function stco(chunks, big) {
    if (big) {
      return box('co64', full(0, 0, 4 + chunks.length * 8, (dv, o) => {
        dv.setUint32(o, chunks.length); o += 4;
        for (const c of chunks) { dv.setBigUint64(o, BigInt(c.out)); o += 8; }
      }));
    }
    return box('stco', full(0, 0, 4 + chunks.length * 4, (dv, o) => {
      dv.setUint32(o, chunks.length); o += 4;
      for (const c of chunks) { dv.setUint32(o, c.out); o += 4; }
    }));
  }
  function elst(edits) {
    return box('edts', box('elst', full(0, 0, 4 + edits.length * 12, (dv, o) => {
      dv.setUint32(o, edits.length); o += 4;
      for (const [dur, mt] of edits) { dv.setUint32(o, dur); dv.setInt32(o + 4, mt); dv.setUint32(o + 8, 0x00010000); o += 12; }
    })));
  }

  /* Copia una caja cambiando su campo de duración (versión 0 = 32 bits, versión 1 = 64 bits) */
  function withDuration(u8, b, off0, off1, value) {
    const c = u8.slice(b.start, b.end);
    const dv = new DataView(c.buffer);
    if (c[b.hdr] === 1) dv.setBigUint64(b.hdr + off1, BigInt(Math.round(value)));
    else dv.setUint32(b.hdr + off0, Math.min(0xffffffff, Math.round(value)));
    return c;
  }

  async function fix(blob) {
    const u8 = new Uint8Array(await blob.arrayBuffer());
    const dv = new DataView(u8.buffer);
    const top = readBoxes(dv, 0, u8.length);
    const moov = top.find(b => b.type === 'moov');
    const moofs = top.filter(b => b.type === 'moof');
    if (!moov || !moofs.length) return blob;   // ya es un MP4 normal
    const kids = b => readBoxes(dv, b.body, b.end);
    const kid = (b, t) => kids(b).find(x => x.type === t);
    const ver = b => u8[b.body];

    const mvhd = kid(moov, 'mvhd');
    const mvTs = ver(mvhd) === 1 ? dv.getUint32(mvhd.body + 20) : dv.getUint32(mvhd.body + 12);

    // Valores por defecto de cada pista (trex)
    const trex = new Map();
    const mvex = kid(moov, 'mvex');
    if (mvex) for (const t of kids(mvex).filter(x => x.type === 'trex')) {
      const p = t.body;
      trex.set(dv.getUint32(p + 4), { dur: dv.getUint32(p + 12), size: dv.getUint32(p + 16), flags: dv.getUint32(p + 20) });
    }

    const tracks = new Map();
    for (const trak of kids(moov).filter(x => x.type === 'trak')) {
      const tkhd = kid(trak, 'tkhd');
      const id = ver(tkhd) === 1 ? dv.getUint32(tkhd.body + 20) : dv.getUint32(tkhd.body + 12);
      const mdia = kid(trak, 'mdia');
      const mdhd = kid(mdia, 'mdhd');
      const ts = ver(mdhd) === 1 ? dv.getUint32(mdhd.body + 20) : dv.getUint32(mdhd.body + 12);
      const hdlr = kid(mdia, 'hdlr');
      const handler = String.fromCharCode(...u8.subarray(hdlr.body + 8, hdlr.body + 12));
      tracks.set(id, { id, trak, tkhd, mdia, mdhd, ts, handler, samples: [], chunks: [], firstDecode: null, def: trex.get(id) || { dur: 0, size: 0, flags: 0 } });
    }

    // Recorremos los fragmentos y apuntamos dónde está cada muestra
    const order = [];
    for (const moof of moofs) {
      for (const traf of kids(moof).filter(x => x.type === 'traf')) {
        const tfhd = kid(traf, 'tfhd');
        let p = tfhd.body;
        const fl = dv.getUint32(p) & 0xffffff;
        const T = tracks.get(dv.getUint32(p + 4));
        p += 8;
        if (!T) continue;
        let base = moof.start;
        if (fl & 0x1) { base = Number(dv.getBigUint64(p)); p += 8; }
        if (fl & 0x2) p += 4;
        let dDur = T.def.dur, dSize = T.def.size, dFlags = T.def.flags;
        if (fl & 0x8) { dDur = dv.getUint32(p); p += 4; }
        if (fl & 0x10) { dSize = dv.getUint32(p); p += 4; }
        if (fl & 0x20) { dFlags = dv.getUint32(p); p += 4; }
        const tfdt = kid(traf, 'tfdt');
        if (tfdt && T.firstDecode == null) T.firstDecode = ver(tfdt) === 1 ? Number(dv.getBigUint64(tfdt.body + 4)) : dv.getUint32(tfdt.body + 4);
        let pos = base;
        for (const trun of kids(traf).filter(x => x.type === 'trun')) {
          let q = trun.body;
          const tv = u8[q], tf = dv.getUint32(q) & 0xffffff, n = dv.getUint32(q + 4);
          q += 8;
          if (tf & 0x1) { pos = base + dv.getInt32(q); q += 4; }
          let firstFlags = null;
          if (tf & 0x4) { firstFlags = dv.getUint32(q); q += 4; }
          const chunk = { track: T, offset: pos, samples: 0, bytes: 0, out: 0 };
          for (let i = 0; i < n; i++) {
            let dur = dDur, size = dSize, flags = (i === 0 && firstFlags != null) ? firstFlags : dFlags, cto = 0;
            if (tf & 0x100) { dur = dv.getUint32(q); q += 4; }
            if (tf & 0x200) { size = dv.getUint32(q); q += 4; }
            if (tf & 0x400) { flags = dv.getUint32(q); q += 4; }
            if (tf & 0x800) { cto = tv === 1 ? dv.getInt32(q) : dv.getUint32(q); q += 4; }
            T.samples.push({ dur, size, cto, sync: !(flags & 0x10000) });
            chunk.samples++; chunk.bytes += size;
          }
          if (chunk.offset + chunk.bytes > u8.length) throw new Error('muestras fuera del archivo');
          pos += chunk.bytes;
          if (chunk.samples) { T.chunks.push(chunk); order.push(chunk); }
        }
      }
    }
    const used = [...tracks.values()].filter(t => t.samples.length);
    if (!used.length) return blob;

    // Duraciones
    for (const T of used) {
      T.mediaDur = T.samples.reduce((s, x) => s + x.dur, 0);
      T.hasCto = T.samples.some(x => x.cto !== 0);
      T.minCto = T.hasCto ? Math.min(...T.samples.map(x => x.cto)) : 0;
      const first = T.firstDecode || 0;
      T.emptyMv = Math.round(first * mvTs / T.ts);
      T.durMv = Math.round((T.mediaDur - T.minCto) * mvTs / T.ts);
    }
    const movieDur = Math.max(...used.map(T => T.emptyMv + T.durMv));
    const total = order.reduce((s, c) => s + c.bytes, 0);
    const big = total > 0xfffffff0 - 1e6;

    const ftyp = box('ftyp', new Uint8Array([...enc('isom'), 0, 0, 2, 0, ...enc('isom'), ...enc('iso2'), ...enc('avc1'), ...enc('mp41')]));

    const buildMoov = () => {
      const traks = used.map(T => {
        const copyKids = (b, skip) => kids(b).filter(x => !skip.includes(x.type)).map(x => u8.slice(x.start, x.end));
        const minf = kid(T.mdia, 'minf');
        const stblOld = kid(minf, 'stbl');
        const stsd = kid(stblOld, 'stsd');
        const isVideo = T.handler === 'vide';
        const stbl = box('stbl',
          u8.slice(stsd.start, stsd.end),
          stts(T.samples),
          ...(T.hasCto ? [ctts(T.samples)] : []),
          ...(isVideo && T.samples.some(s => !s.sync) ? [stss(T.samples)] : []),
          stsc(T.chunks), stsz(T.samples), stco(T.chunks, big));
        const minfNew = box('minf', ...copyKids(minf, ['stbl']), stbl);
        const mdiaNew = box('mdia',
          withDuration(u8, T.mdhd, 16, 24, T.mediaDur),
          ...copyKids(T.mdia, ['mdhd', 'minf']), minfNew);
        const edits = [];
        if (T.emptyMv > 0) edits.push([T.emptyMv, -1]);
        if (T.emptyMv > 0 || T.minCto !== 0) edits.push([T.durMv, T.minCto]);
        return box('trak',
          withDuration(u8, T.tkhd, 20, 28, T.emptyMv + T.durMv),
          ...(edits.length ? [elst(edits)] : []),
          mdiaNew);
      });
      return box('moov', withDuration(u8, mvhd, 16, 24, movieDur), ...traks);
    };

    // Dos pasadas: la primera para saber cuánto ocupa el índice, la segunda con las posiciones reales
    let moovBytes = buildMoov();
    const mdatHdrLen = big ? 16 : 8;
    let off = ftyp.length + moovBytes.length + mdatHdrLen;
    for (const c of order) { c.out = off; off += c.bytes; }
    moovBytes = buildMoov();

    const { u: mdatHdr, dv: mdv } = bytes(mdatHdrLen);
    if (big) { mdv.setUint32(0, 1); mdatHdr.set(enc('mdat'), 4); mdv.setBigUint64(8, BigInt(total + 16)); }
    else { mdv.setUint32(0, total + 8); mdatHdr.set(enc('mdat'), 4); }

    const parts = [ftyp, moovBytes, mdatHdr];
    for (const c of order) parts.push(u8.subarray(c.offset, c.offset + c.bytes));
    return new Blob(parts, { type: 'video/mp4' });
  }

  return {
    async fix(blob) {
      try { return await fix(blob); }
      catch (e) { console.warn('Mp4Fix: se deja el archivo tal cual', e); return blob; }
    },
  };
})();
