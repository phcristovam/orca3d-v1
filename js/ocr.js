/*
 * Orça3D · leitura de print (OCR) com Tesseract.js.
 * O Tesseract só é baixado na primeira vez que alguém envia uma imagem,
 * e o mesmo "leitor" é reaproveitado nas próximas.
 */
(function () {
  'use strict';
  const P = window.Orca3D;
  const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

  class OcrUnavailableError extends Error {}

  let scriptPromise = null;
  let workerPromise = null;
  let onProgress = null;

  function loadScript() {
    if (window.Tesseract) return Promise.resolve();
    if (!scriptPromise) {
      scriptPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = TESSERACT_URL;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => {
          scriptPromise = null;
          s.remove();
          reject(new OcrUnavailableError('Não consegui baixar o leitor de imagens (precisa de internet na primeira vez).'));
        };
        document.head.appendChild(s);
      });
    }
    return scriptPromise;
  }

  async function getWorker() {
    await loadScript();
    if (!workerPromise) {
      workerPromise = window.Tesseract.createWorker('eng', 1, {
        logger: m => onProgress && onProgress(m),
      }).catch(err => {
        workerPromise = null;
        throw new OcrUnavailableError(`O leitor de imagens não iniciou: ${err && err.message ? err.message : err}`);
      });
    }
    return workerPromise;
  }

  /** Brilho (0-255) de cada pixel da imagem no tamanho original, para achar pontos decimais. */
  function nativeGray(bitmap) {
    const c = document.createElement('canvas');
    c.width = bitmap.width;
    c.height = bitmap.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const gray = new Uint8ClampedArray(c.width * c.height);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) gray[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return { gray, width: c.width, height: c.height };
  }

  /** Amplia, passa para cinza, estica o contraste e inverte quando o fundo é escuro. */
  async function prepareImage(file) {
    const bitmap = await createImageBitmap(file);
    const native = nativeGray(bitmap);
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = Math.max(1, Math.min(3, 3600 / longest));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (bitmap.close) bitmap.close();

    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    const gray = new Uint8ClampedArray(d.length / 4);
    let sumLight = 0;
    let lo = 255;
    let hi = 0;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      gray[j] = v;
      sumLight += v;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const invert = sumLight / gray.length < 128; // fundo escuro -> texto claro: inverte
    const range = Math.max(1, hi - lo);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      let v = ((gray[j] - lo) * 255) / range;
      if (invert) v = 255 - v;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    return { canvas, scale: canvas.width / native.width, native };
  }

  /**
   * Remonta o texto lido corrigindo números em que o OCR perdeu o ponto decimal
   * (ex.: "3.5 h" lido como "35h"), conferindo os pixels entre os dígitos.
   */
  function fixLostDecimals(data, scale, native) {
    const fixes = [];
    const lines = [];
    for (const block of data.blocks || []) {
      for (const para of block.paragraphs || []) {
        for (const line of para.lines || []) {
          const list = line.words || [];
          const words = list.map((word, i) => {
            const text = word.text;
            // só números com unidade de horas ou gramas: "35h", "U124nh", "362g" ou "35" + palavra "h"
            const next = list[i + 1] ? list[i + 1].text : '';
            const m = text.match(/^(\D{0,2}?)(\d{2,5})(n?h|[gq])?$/i);
            if (!m || !(m[3] || /^(n?h|[gq])$/i.test(next))) return text;
            const box = { x0: word.bbox.x0 / scale, y0: word.bbox.y0 / scale, x1: word.bbox.x1 / scale, y1: word.bbox.y1 / scale };
            const dot = P.findDecimalPoint(native.gray, native.width, native.height, box);
            if (!dot) return text;
            // quantos caracteres ficam antes do ponto, pela posição de cada letra lida pelo OCR
            const symbols = word.symbols || [];
            const at = symbols.length === text.length
              ? symbols.filter(s => (s.bbox.x0 + s.bbox.x1) / 2 / scale < dot.x).length
              : dot.count;
            // o ponto tem que cair entre dois dígitos
            if (!(at >= 1) || !/\d/.test(text[at - 1] || '') || !/\d/.test(text[at] || '')) return text;
            const fixed = `${text.slice(0, at)}.${text.slice(at)}`;
            fixes.push(`${text} -> ${fixed}`);
            return fixed;
          });
          lines.push(words.join(' '));
        }
      }
    }
    return { text: lines.length ? lines.join('\n') : data.text, fixes };
  }

  /**
   * Lê peso e tempo de um print do resumo do fatiador.
   * Tenta até 3 leituras diferentes e para assim que achar os dois valores.
   */
  async function readSlicerScreenshot(file, progress) {
    onProgress = null;
    progress && progress({ stage: 'load', pct: 0 });
    const worker = await getWorker();
    const prepared = await prepareImage(file);

    const attempts = [
      { image: prepared.canvas, scale: prepared.scale, psm: '6', label: 'leitura 1 de 3' },
      { image: prepared.canvas, scale: prepared.scale, psm: '11', label: 'leitura 2 de 3' },
      { image: file, scale: 1, psm: '6', label: 'leitura 3 de 3' },
    ];
    const texts = [];
    const fixes = [];
    let grams = null;
    let minutes = null;
    for (const attempt of attempts) {
      onProgress = m => {
        if (m.status === 'recognizing text' && progress) progress({ stage: 'read', label: attempt.label, pct: Math.round(m.progress * 100) });
      };
      await worker.setParameters({ tessedit_pageseg_mode: attempt.psm, preserve_interword_spaces: '1' });
      const { data } = await worker.recognize(attempt.image, {}, { text: true, blocks: true });
      const fixed = fixLostDecimals(data, attempt.scale, prepared.native);
      texts.push(fixed.text);
      fixes.push(...fixed.fixes);
      const r = P.parseSlicerSummary(fixed.text);
      grams = grams ?? r.grams;
      minutes = minutes ?? r.minutes;
      if (grams && minutes) break;
    }
    onProgress = null;
    return { grams, minutes, fixes: [...new Set(fixes)], text: texts.join('\n\n----- outra leitura -----\n\n') };
  }

  window.Orca3DOcr = { readSlicerScreenshot, OcrUnavailableError };
})();
