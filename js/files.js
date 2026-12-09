/*
 * Orça3D · leitura de arquivos do fatiador no navegador.
 *  - .gcode / .gco / .g : lê só o começo e o fim do arquivo (onde fica o resumo)
 *  - .gcode.3mf / .3mf  : abre o ZIP sem bibliotecas (DecompressionStream) e lê
 *                         Metadata/slice_info.config e Metadata/plate_N.gcode
 */
(function () {
  'use strict';
  const P = window.Orca3D;
  const SIG_EOCD = 0x06054b50;
  const SIG_EOCD64_LOCATOR = 0x07064b50;
  const SIG_CENTRAL = 0x02014b50;
  const SIG_LOCAL = 0x04034b50;

  class SliceFileError extends Error {}

  async function view(file, start, end) {
    return new DataView(await file.slice(start, end).arrayBuffer());
  }

  async function listZip(file) {
    const tailStart = Math.max(0, file.size - (65536 + 22));
    const tail = await view(file, tailStart, file.size);
    let eocd = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) {
      if (tail.getUint32(i, true) === SIG_EOCD) { eocd = i; break; }
    }
    if (eocd < 0) throw new SliceFileError('Esse arquivo .3mf parece corrompido (não é um ZIP válido).');

    let count = tail.getUint16(eocd + 10, true);
    let cdSize = tail.getUint32(eocd + 12, true);
    let cdOffset = tail.getUint32(eocd + 16, true);
    if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      const loc = eocd - 20;
      if (loc >= 0 && tail.getUint32(loc, true) === SIG_EOCD64_LOCATOR) {
        const at = Number(tail.getBigUint64(loc + 8, true));
        const z = await view(file, at, at + 56);
        count = Number(z.getBigUint64(32, true));
        cdSize = Number(z.getBigUint64(40, true));
        cdOffset = Number(z.getBigUint64(48, true));
      }
    }

    const cd = await view(file, cdOffset, cdOffset + cdSize);
    const decoder = new TextDecoder();
    const entries = [];
    let p = 0;
    for (let i = 0; i < count && p + 46 <= cd.byteLength; i++) {
      if (cd.getUint32(p, true) !== SIG_CENTRAL) break;
      const method = cd.getUint16(p + 10, true);
      let compSize = cd.getUint32(p + 20, true);
      let size = cd.getUint32(p + 24, true);
      const nameLen = cd.getUint16(p + 28, true);
      const extraLen = cd.getUint16(p + 30, true);
      const commentLen = cd.getUint16(p + 32, true);
      let offset = cd.getUint32(p + 42, true);
      const name = decoder.decode(new Uint8Array(cd.buffer, p + 46, nameLen));
      let x = p + 46 + nameLen;
      const extraEnd = x + extraLen;
      while (x + 4 <= extraEnd) { // campo extra ZIP64
        const id = cd.getUint16(x, true);
        const len = cd.getUint16(x + 2, true);
        if (id === 0x0001) {
          let q = x + 4;
          if (size === 0xffffffff) { size = Number(cd.getBigUint64(q, true)); q += 8; }
          if (compSize === 0xffffffff) { compSize = Number(cd.getBigUint64(q, true)); q += 8; }
          if (offset === 0xffffffff) { offset = Number(cd.getBigUint64(q, true)); }
        }
        x += 4 + len;
      }
      entries.push({ name, method, compSize, size, offset });
      p = extraEnd + commentLen;
    }
    return entries;
  }

  /** Lê uma entrada do ZIP como texto. maxBytes limita quanto descompactar. */
  async function readZipText(file, entry, maxBytes = Infinity) {
    const header = await view(file, entry.offset, entry.offset + 30);
    if (header.getUint32(0, true) !== SIG_LOCAL) throw new SliceFileError('Não consegui abrir o conteúdo do .3mf.');
    const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    let stream = file.slice(start, start + entry.compSize).stream();
    if (entry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new SliceFileError('Seu navegador é antigo demais para abrir .3mf. Use o Chrome, Edge ou Firefox atualizado.');
      }
      stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
    } else if (entry.method !== 0) {
      throw new SliceFileError('Esse .3mf usa uma compressão que a calculadora não conhece.');
    }
    const reader = stream.getReader();
    const chunks = [];
    let total = 0;
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    reader.cancel().catch(() => {});
    const bytes = new Uint8Array(Math.min(total, maxBytes));
    let at = 0;
    for (const chunk of chunks) {
      const part = chunk.subarray(0, Math.min(chunk.length, bytes.length - at));
      bytes.set(part, at);
      at += part.length;
      if (at >= bytes.length) break;
    }
    return new TextDecoder().decode(bytes);
  }

  async function read3mf(file) {
    const entries = await listZip(file);
    const info = entries.find(e => /^metadata\/slice_info\.config$/i.test(e.name));
    const plates = info ? P.parseSliceInfo(await readZipText(file, info)) : [];

    // completa (ou substitui) com o cabeçalho do G-code de cada placa
    const gcodes = entries.filter(e => /^metadata\/plate_\d+\.gcode$/i.test(e.name));
    for (const entry of gcodes) {
      const index = Number(entry.name.match(/plate_(\d+)/i)[1]);
      let plate = plates.find(p => p.index === index);
      if (plate && plate.grams && plate.minutes) continue;
      const fromGcode = P.parseGcodeText(await readZipText(file, entry, 256 * 1024));
      if (!fromGcode.grams && !fromGcode.minutes) continue;
      if (!plate) { plate = { index, grams: null, minutes: null, filaments: [] }; plates.push(plate); }
      plate.grams = plate.grams || fromGcode.grams;
      plate.minutes = plate.minutes || fromGcode.minutes;
    }

    if (!plates.length) {
      throw new SliceFileError('Esse .3mf é um projeto que ainda não foi fatiado. No fatiador, clique em "Fatiar" e use "Exportar arquivo fatiado" (.gcode.3mf), ou envie um print do resumo.');
    }
    plates.sort((a, b) => a.index - b.index);
    return { kind: '3MF', slicer: 'Bambu Studio / Orca Slicer', plates };
  }

  async function readGcode(file) {
    const CHUNK = 512 * 1024;
    const head = await file.slice(0, CHUNK).text();
    const tail = file.size > CHUNK ? await file.slice(Math.max(CHUNK, file.size - CHUNK)).text() : '';
    const r = P.parseGcodeText(`${head}\n${tail}`);
    if (!r.grams && !r.minutes) {
      throw new SliceFileError('Não encontrei peso nem tempo nesse G-code. Ele foi gerado por um fatiador (Bambu, Orca, Prusa, Cura)?');
    }
    return { kind: 'G-code', slicer: r.slicer, estimatedWeight: r.estimatedWeight, plates: [{ index: 1, grams: r.grams, minutes: r.minutes, filaments: [] }] };
  }

  function kindOf(file) {
    const name = (file.name || '').toLowerCase();
    if (file.type && file.type.startsWith('image/')) return 'image';
    if (/\.(png|jpe?g|webp|bmp|gif)$/.test(name)) return 'image';
    if (name.endsWith('.3mf')) return '3mf';
    if (/\.(gcode|gco|g)$/.test(name)) return 'gcode';
    if (name.endsWith('.bgcode')) return 'bgcode';
    if (name.endsWith('.stl') || name.endsWith('.obj') || name.endsWith('.step')) return 'model';
    return 'unknown';
  }

  async function readSliceFile(file) {
    const kind = kindOf(file);
    if (kind === '3mf') return read3mf(file);
    if (kind === 'gcode') return readGcode(file);
    if (kind === 'bgcode') throw new SliceFileError('Arquivo .bgcode (G-code binário da Prusa) não é suportado. No PrusaSlicer, desative "G-code binário" e exporte de novo, ou envie um print.');
    if (kind === 'model') throw new SliceFileError('Esse é o modelo 3D, ainda sem fatiar: ele não tem peso nem tempo. Fatie no seu programa e envie o .gcode, o .gcode.3mf ou um print do resumo.');
    throw new SliceFileError('Formato não reconhecido. Envie um print (imagem), um .gcode ou um .gcode.3mf.');
  }

  window.Orca3DFiles = { readSliceFile, kindOf, SliceFileError };
})();
