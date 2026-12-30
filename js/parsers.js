/*
 * Orça3D · funções puras (sem DOM): leitura de números, tempos, G-code,
 * 3MF fatiado, texto do print (OCR) e cálculo do orçamento.
 * Funciona no navegador (window.Orca3D) e no Node (require) para os testes.
 */
(function (root) {
  'use strict';

  /* ---------- números ---------- */

  /** Aceita "36,71", "36.71", "1.234,56", "1,234.56", "R$ 100". Retorna NaN se inválido. */
  function parseNumber(raw) {
    if (typeof raw === 'number') return raw;
    if (raw == null) return NaN;
    let s = String(raw).trim().replace(/^r\$\s*/i, '').replace(/\s+/g, '');
    if (!s) return NaN;
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot >= 0 && lastComma >= 0) {
      // o separador que aparece por último é o decimal
      s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (lastComma >= 0) {
      s = s.replace(',', '.');
    }
    return /^-?\d*\.?\d+$/.test(s) ? parseFloat(s) : NaN;
  }

  /* ---------- tempo ---------- */

  const UNIT_MINUTES = { d: 1440, h: 60, m: 1, s: 1 / 60 };
  const DURATION_TOKEN = /(\d+(?:[.,]\d+)?)\s*(dias?|days?|d|horas?|hours?|hrs?|hr|h|minutos?|minutes?|mins?|m|segundos?|seconds?|secs?|seg|s)(?![a-zà-ú])/gi;

  function unitOf(word) {
    const w = word.toLowerCase();
    if (w[0] === 'd') return 'd';
    if (w[0] === 'h') return 'h';
    if (w[0] === 'm') return 'm';
    return 's';
  }

  /**
   * Converte texto de duração em minutos.
   * Aceita: "2h 35m", "1h52m", "45m", "45m26s", "1d 2h 3m 4s", "2 horas e 30 minutos",
   * "1:30" (h:mm), "1:30:15" (h:mm:ss), "2" ou "2,5" (número solto = horas).
   * Retorna null quando não entende.
   */
  function parseDuration(raw) {
    if (raw == null) return null;
    const s = String(raw).trim().toLowerCase();
    if (!s) return null;

    const clock = s.match(/^(\d+):([0-5]?\d)(?::([0-5]?\d))?$/);
    if (clock) return Number(clock[1]) * 60 + Number(clock[2]) + (clock[3] ? Number(clock[3]) / 60 : 0);

    if (/^\d+(?:[.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.')) * 60;

    let total = 0;
    let found = false;
    const rest = s.replace(DURATION_TOKEN, (_, num, unit) => {
      total += parseFloat(num.replace(',', '.')) * UNIT_MINUTES[unitOf(unit)];
      found = true;
      return ' ';
    });
    // sobrou algo que não é tempo? então não arriscamos
    if (!found || /[a-z0-9]/i.test(rest.replace(/\b(e|and)\b/g, '').replace(/[,;]/g, ''))) return null;
    return total;
  }

  /** 112.5 -> "1 h 53 min"; 45.4 -> "45 min"; 1563 -> "26 h 03 min" */
  function formatDuration(minutes) {
    if (!Number.isFinite(minutes) || minutes <= 0) return '';
    const total = Math.round(minutes);
    if (total < 1) return 'menos de 1 min';
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (!h) return `${m} min`;
    return `${h} h ${String(m).padStart(2, '0')} min`;
  }

  /* ---------- filamento ---------- */

  /** Metros de filamento -> gramas (padrão PLA 1,75 mm, 1,24 g/cm³). */
  function metersToGrams(meters, diameterMm = 1.75, density = 1.24) {
    const radiusCm = diameterMm / 20;
    return Math.PI * radiusCm * radiusCm * meters * 100 * density;
  }

  const sum = list => list.reduce((a, b) => a + b, 0);

  /* ---------- G-code ---------- */

  /**
   * Lê o resumo que os fatiadores gravam como comentário no G-code.
   * Suporta Bambu Studio, Orca Slicer, PrusaSlicer, SuperSlicer, Cura e Simplify3D.
   */
  function parseGcodeText(text) {
    const out = { grams: null, minutes: null, slicer: null, estimatedWeight: false };
    if (!text) return out;
    let m;

    if (/bambustudio/i.test(text)) out.slicer = 'Bambu Studio';
    else if (/orcaslicer/i.test(text)) out.slicer = 'Orca Slicer';
    else if (/prusaslicer/i.test(text)) out.slicer = 'PrusaSlicer';
    else if (/superslicer/i.test(text)) out.slicer = 'SuperSlicer';
    else if (/;\s*Generated with Cura|;FLAVOR:/i.test(text)) out.slicer = 'Cura';
    else if (/simplify3d/i.test(text)) out.slicer = 'Simplify3D';

    // peso (g)
    if ((m = text.match(/;\s*total filament weight \[g\]\s*[:=]\s*([\d.]+)/i))
      || (m = text.match(/;\s*total filament used \[g\]\s*[:=]\s*([\d.]+)/i))) {
      out.grams = parseFloat(m[1]);
    } else if ((m = text.match(/;\s*filament used \[g\]\s*[:=]\s*([\d.,\s]+)/i))) {
      out.grams = sum(m[1].split(',').map(v => parseFloat(v)).filter(Number.isFinite));
    } else if ((m = text.match(/;\s*plastic weight:\s*([\d.]+)\s*g/i))) {
      out.grams = parseFloat(m[1]);
    } else if ((m = text.match(/;\s*filament used:\s*([\d.,\s]+?)\s*m\b/i))) {
      // Cura: só informa metros (pode ter vários extrusores separados por vírgula)
      const meters = sum(m[1].split(',').map(v => parseFloat(v)).filter(Number.isFinite));
      out.grams = metersToGrams(meters);
      out.estimatedWeight = true;
    }

    // tempo
    if ((m = text.match(/total estimated time\s*[:=]\s*([^;\r\n]+)/i))
      || (m = text.match(/estimated printing time \(normal mode\)\s*[:=]\s*([^;\r\n]+)/i))
      || (m = text.match(/estimated printing time\s*[:=]\s*([^;\r\n]+)/i))
      || (m = text.match(/;\s*build time:\s*([^;\r\n]+)/i))) {
      out.minutes = parseDuration(m[1].trim());
    }
    if (out.minutes == null && (m = text.match(/^;\s*(?:PRINT\.)?TIME:\s*(\d+)/im))) {
      out.minutes = Number(m[1]) / 60;
    }

    if (!(out.grams > 0)) out.grams = null;
    if (!(out.minutes > 0)) out.minutes = null;
    return out;
  }

  /* ---------- 3MF fatiado (Bambu Studio / Orca Slicer) ---------- */

  function attr(tag, name) {
    const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'));
    return m ? m[1] : null;
  }

  /** Lê Metadata/slice_info.config. Retorna [{ index, grams, minutes, filaments: [...] }]. */
  function parseSliceInfo(xml) {
    const plates = [];
    const blocks = String(xml || '').match(/<plate\b[\s\S]*?<\/plate>/gi) || [];
    for (const block of blocks) {
      const meta = {};
      for (const tag of block.match(/<metadata\b[^>]*>/gi) || []) {
        const key = attr(tag, 'key');
        if (key) meta[key] = attr(tag, 'value');
      }
      const filaments = (block.match(/<filament\b[^>]*>/gi) || []).map(tag => ({
        type: attr(tag, 'type') || '',
        color: attr(tag, 'color') || '',
        grams: parseFloat(attr(tag, 'used_g')) || 0,
      }));
      let grams = parseFloat(meta.weight);
      if (!(grams > 0)) grams = sum(filaments.map(f => f.grams));
      const seconds = parseFloat(meta.prediction);
      plates.push({
        index: parseInt(meta.index, 10) || plates.length + 1,
        grams: grams > 0 ? grams : null,
        minutes: seconds > 0 ? seconds / 60 : null,
        filaments,
      });
    }
    return plates.filter(p => p.grams || p.minutes);
  }

  /* ---------- texto do print (OCR) ---------- */

  function maxOf(values) {
    const ok = values.filter(v => Number.isFinite(v) && v > 0);
    return ok.length ? Math.max(...ok) : null;
  }

  function gramsIn(chunk) {
    if (!chunk) return null;
    // "36.71 g" (o OCR às vezes troca o g por q ou 9)
    const decimals = maxOf([...chunk.matchAll(/(\d{1,5}\.\d{1,3})\s*[gq9](?![a-z0-9])/gi)].map(m => parseFloat(m[1])));
    if (decimals) return decimals;
    // "49 g" / "PLA | 49 g" (cartão do MakerWorld mostra gramas inteiras)
    const integers = maxOf([...chunk.matchAll(/(?<![\d.,])(\d{1,5})\s*[gq](?![a-z0-9])/gi)].map(m => parseFloat(m[1])));
    if (integers) return integers;
    // "12.34 m 36.71" (o g sumiu): número depois do comprimento em metros
    return maxOf([...chunk.matchAll(/\d+\.\d+\s*m\s+(\d{1,5}\.\d{1,3})/gi)].map(m => parseFloat(m[1])));
  }

  /**
   * Valor de uma célula da tabela "todas as placas" (sempre com 2 casas decimais).
   * O OCR costuma perder a vírgula e trocar o "g" por 9: "2363¢g", "23639" e "23,639" são 23,63 g.
   * Devolve as leituras possíveis, da mais para a menos provável.
   */
  function cellValues(token) {
    const m = String(token || '').match(/^(\d+)(?:[.,](\d+))?(\D*)$/);
    if (!m) return [];
    const digits = m[1] + (m[2] || '');
    const asValue = d => (d.length >= 3 ? Number(d) / 100 : NaN);
    const options = m[2]
      ? [m[2].length === 2 ? asValue(digits) : m[2].length === 3 && /9$/.test(digits) ? asValue(digits.slice(0, -1)) : NaN]
      : m[3] ? [asValue(digits)]
        : [/9$/.test(digits) ? asValue(digits.slice(0, -1)) : NaN, asValue(digits)];
    return options.filter(v => v > 0);
  }

  /**
   * Resumo com várias placas/filamentos: cada linha tem os metros em cima e os gramas embaixo,
   * e a última coluna é o total. Devolve undefined se o print não tem esse formato, ou null se tem,
   * mas o total não pôde ser confirmado (melhor pedir o peso do que mostrar um valor errado).
   */
  function tableTotalGrams(rows) {
    const cells = row => row.trim()
      .replace(/(\d)\s+([gqm])(?![a-z0-9])/gi, '$1$2')
      .replace(/([.,]\d\d)\s+9(?!\S)/g, '$1g')
      .split(/\s+/);
    const isGramsRow = row => {
      const list = cells(row);
      return list.every(c => /^\d[\d.,]*[^\da-z]*[gq]?$/i.test(c)) && list.some(c => /[gq9]$/i.test(c));
    };
    const pairs = [];
    for (let i = 1; i < rows.length; i++) {
      if (isGramsRow(rows[i]) && /\dT?m(?![a-z])/i.test(cells(rows[i - 1]).join(' '))) pairs.push([rows[i - 1], rows[i]]);
    }
    if (!pairs.length) return undefined;
    // sem linha Total na tabela só dá para confiar quando há um único filamento
    const hasTotalRow = rows.some(r => /^\W*total\s.*\d/i.test(r));
    const pair = [...pairs].reverse().find(p => /total/i.test(p[0])) || (pairs.length === 1 && !hasTotalRow ? pairs[0] : null);
    if (!pair) return null;

    const grams = cells(pair[1]);
    const options = cellValues(grams[grams.length - 1]);
    // confere com os metros da mesma coluna: filamento de 1,75 mm pesa de ~2 a ~4,5 g por metro
    const meters = cellValues(cells(pair[0]).pop())[0];
    if (meters) return options.find(g => g / meters >= 2 && g / meters <= 4.5) ?? null;
    // sem os metros: confere com a soma das outras colunas
    const others = grams.slice(0, -1).map(c => cellValues(c)[0] || 0);
    return options.find(g => others.length && Math.abs(sum(others) - g) <= 0.05) ?? null;
  }

  /** Gramatura total no resumo do fatiador. Ignora o custo calculado pelo fatiador. */
  function extractGrams(rawText) {
    const text = String(rawText || '').replace(/(\d),(\d)/g, '$1.$2');
    const stop = text.search(/\b(custo|cost|tempos?\s+de\s+troca|filament\s+change|estimativa|estimation|tempo|time)\b/i);
    const area = stop > 0 ? text.slice(0, stop) : text;
    const rows = area.split(/\r?\n/).filter(r => r.trim());
    const table = tableTotalGrams(rows);
    if (table !== undefined) return table;
    const totalRow = [...rows].reverse().find(r => /total/i.test(r) && /\d/.test(r));
    return gramsIn(totalRow) ?? gramsIn(area);
  }

  const TIME_VALUE = '((?:\\d+(?:[.,]\\d+)?\\s*(?:min|[dhms])\\s*){1,4})(?![a-z])';
  const TIME_LABELS = [
    'tempo\\s*total', 'total\\s*time', 'total\\s*estimated\\s*time', 'tempo\\s*estimado\\s*total',
    'tempo\\s*estimado', 'estimated\\s*time', 'tempo\\s*de\\s*impress[aã]o', 'print(?:ing)?\\s*time',
  ];

  /**
   * "Placa 1 31m59s / Placa 2 31m57s / Total 1h4m": tempo de todas as placas.
   * Usa a linha Total e a soma das placas, para uma cobrir a falha de leitura da outra.
   * Devolve undefined se não há lista de placas e null se nenhuma das duas ficou legível.
   */
  function platesTime(text) {
    const rows = text.replace(/(?<=\d)[TIl](?=[\dhms])/g, '1').split(/\r?\n/);
    const plates = rows.map(r => r.match(/^\W*(?:placa|plate)\s*\d+\s+(\S.*)$/i)).filter(Boolean);
    if (!plates.length) return undefined;
    const read = s => (/[hms]/i.test(s) ? parseDuration(s.replace(/\s+/g, '')) : null);
    const times = plates.map(m => read(m[1]));
    const last = rows.lastIndexOf(plates[plates.length - 1].input);
    const totalRow = rows.slice(last + 1).map(r => r.match(/^\W*total\s+(\S.*)$/i)).find(Boolean);
    const total = totalRow ? read(totalRow[1]) : null;
    const added = times.every(t => t > 0) ? sum(times) : null;
    // a linha Total vem arredondada em minutos; se divergirem, quem perdeu dígito ou placa é a menor
    if (total && added && Math.abs(total - added) <= 1.5) return total;
    return maxOf([total, added]);
  }

  /** Tempo total no resumo do fatiador (minutos) ou null. */
  function extractTime(rawText) {
    // OCR às vezes lê " h" como "nh" (ex.: "12.4 h" -> "12.4nh") e perde o ponto de "0.8 h" -> "08h"
    const text = String(rawText || '')
      .replace(/(\d)\s*n\s*h(?![a-z])/gi, '$1h')
      .replace(/(?<![\d.,])0(\d)\s*h(?![a-z])/gi, '0.$1h');
    for (const label of TIME_LABELS) {
      const m = text.match(new RegExp(`${label}[^\\d\\r\\n]{0,40}?${TIME_VALUE}`, 'i'));
      if (m) {
        const minutes = parseDuration(m[1].replace(/\s+/g, ''));
        if (minutes > 0) return minutes;
      }
    }
    const plates = platesTime(text);
    if (plates !== undefined) return plates;
    // sem rótulo (ex.: cartão do MakerWorld "3.5 h"): maior duração "com cara de tempo".
    // Número grudado em letra só vale para horas (o ícone vira letra no OCR: "U7h"),
    // senão "H2D" (nome de impressora) viraria 2 dias.
    const candidates = [...text.matchAll(/(?<![\d.,])((?:\d+\s*d\s*)?(?:\d+(?:[.,]\d+)?\s*h\s*)?(?:\d+\s*m(?![a-z])\s*)?(?:\d+\s*s)?)(?![a-z0-9])/gi)]
      .filter(m => !(/[a-z]/i.test(text[m.index - 1] || '') && /d/i.test(m[1])))
      .map(m => m[1].replace(/\s+/g, ''))
      .filter(v => /[hd]/i.test(v) || /\d+m\d+s/i.test(v))
      .map(parseDuration);
    return maxOf(candidates);
  }

  function parseSlicerSummary(text) {
    return { grams: extractGrams(text), minutes: extractTime(text) };
  }

  /**
   * Confere se peso e tempo combinam. Uma impressora FDM gasta de ~3 a ~80 g por hora.
   * Se o tempo parece 10x maior (OCR perdeu o ponto: "3.5 h" -> "35h"), devolve o tempo corrigido.
   */
  function suggestTimeFix(grams, minutes) {
    if (!(grams > 0) || !(minutes > 0)) return null;
    const rate = grams / (minutes / 60);
    if (rate >= 3 || minutes < 300) return null;
    const fixed = minutes / 10;
    const fixedRate = grams / (fixed / 60);
    return fixedRate >= 3 && fixedRate <= 80 ? fixed : null;
  }

  /**
   * Procura um ponto decimal "perdido" pelo OCR dentro de um número, olhando os pixels.
   * gray: brilho 0-255 por pixel (Uint8 ou array), width/height: tamanho da imagem,
   * box: {x0, y0, x1, y1} da palavra. Retorna { count, x }: quantos caracteres altos ficam
   * à esquerda do ponto (ex.: "35h" com ponto entre 3 e 5 -> 1) e a posição x do centro do
   * ponto na imagem. Retorna null se não houver ponto.
   */
  function findDecimalPoint(gray, width, height, box) {
    const x0 = Math.max(0, Math.floor(box.x0) - 1);
    const y0 = Math.max(0, Math.floor(box.y0) - 1);
    const x1 = Math.min(width - 1, Math.ceil(box.x1) + 1);
    const y1 = Math.min(height - 1, Math.ceil(box.y1) + 1);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (w < 4 || h < 5 || w * h > 400000) return null;

    const values = new Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) values[y * w + x] = gray[(y0 + y) * width + x0 + x];
    const sorted = [...values].sort((a, b) => a - b);
    const bg = sorted[Math.floor(sorted.length / 2)];
    const contrast = Math.max(Math.abs(sorted[0] - bg), Math.abs(sorted[sorted.length - 1] - bg));
    if (contrast < 40) return null;

    // Um ponto de verdade aparece em vários níveis de contraste; pedaço de letra partida
    // (ex.: o "8" que se quebra num contraste alto) aparece em um só. Exigimos 2 níveis.
    const hits = [];
    for (const level of [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7]) {
      const ink = values.map(v => Math.abs(v - bg) > contrast * level);
      const seen = new Uint8Array(w * h);
      const comps = [];
      for (let i = 0; i < ink.length; i++) {
        if (!ink[i] || seen[i]) continue;
        const c = { x0: w, y0: h, x1: -1, y1: -1, area: 0 };
        const stack = [i];
        seen[i] = 1;
        while (stack.length) {
          const j = stack.pop();
          const x = j % w;
          const y = (j - x) / w;
          c.area++;
          if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x;
          if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
          for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const k = ny * w + nx;
            if (ink[k] && !seen[k]) { seen[k] = 1; stack.push(k); }
          }
        }
        comps.push(c);
      }
      const maxH = Math.max(0, ...comps.map(c => c.y1 - c.y0 + 1));
      if (maxH < 5) continue;
      const tall = comps.filter(c => c.y1 - c.y0 + 1 >= maxH * 0.6).sort((a, b) => a.x0 - b.x0);
      if (tall.length < 2) continue;
      const digitH = [...tall.map(c => c.y1 - c.y0 + 1)].sort((a, b) => a - b)[Math.floor(tall.length / 2)];
      const baseline = [...tall.map(c => c.y1)].sort((a, b) => a - b)[Math.floor(tall.length / 2)];
      const dot = comps.find(c => {
        const cw = c.x1 - c.x0 + 1;
        const ch = c.y1 - c.y0 + 1;
        if (ch > digitH * 0.4 || cw > digitH * 0.5) return false;          // pequeno
        if (Math.abs(c.y1 - baseline) > Math.max(1, digitH * 0.2)) return false; // apoiado na linha de base
        if (tall.some(t => !(c.x1 < t.x0 || c.x0 > t.x1))) return false;   // num vão, sem encostar em letra
        // acima do ponto tem que estar vazio (pedaço de letra partida tem o resto da letra em cima).
        // Pula a linha colada no ponto: em imagem ampliada o próprio ponto tem uma borda borrada.
        const halo = Math.max(1, Math.round(ch * 0.5));
        for (let yy = Math.max(0, baseline - digitH); yy < c.y0 - halo; yy++) {
          for (let xx = c.x0; xx <= c.x1; xx++) {
            if (Math.abs(values[yy * w + xx] - bg) > contrast * 0.3) return false;
          }
        }
        return tall.some(t => t.x1 < c.x0) && tall.some(t => t.x0 > c.x1);  // tem caractere dos dois lados
      });
      if (dot) hits.push({ count: tall.filter(t => t.x1 < dot.x0).length, x: x0 + (dot.x0 + dot.x1) / 2 });
    }
    for (const hit of hits) {
      if (hits.filter(o => Math.abs(o.x - hit.x) <= 1.5).length >= 2) return hit;
    }
    return null;
  }

  /* ---------- orçamento ---------- */

  /**
   * custo de produção = filamento + energia + desgaste da máquina
   * custo total       = produção + reserva para falhas (% da produção) + extras fixos
   * preço sugerido    = custo total + margem (% do custo total)
   * total             = preço por peça arredondado em centavos × quantidade
   * grams/minutes     = valores de UMA peça × quantidade (gramsUnit/minutesUnit guardam o de uma peça)
   * total no Pix      = total − desconto do Pix (%), arredondado em centavos
   */
  function calcQuote(input) {
    const n = v => (Number.isFinite(v) && v > 0 ? v : 0);
    const quantity = Math.max(1, Math.round(n(input.quantity) || 1));
    // peso e tempo informados são de UMA peça; tudo abaixo escala com a quantidade
    const gramsUnit = n(input.grams);
    const minutesUnit = n(input.minutes);
    const grams = gramsUnit * quantity;
    const minutes = minutesUnit * quantity;
    const hours = minutes / 60;

    const material = grams / 1000 * n(input.filamentPrice);
    const energy = n(input.watts) / 1000 * hours * n(input.kwhPrice);
    const machine = hours * n(input.machinePerHour);
    const production = material + energy + machine;
    const failure = production * n(input.failurePct) / 100;
    const extras = n(input.extras); // "por pedido": não multiplica pela quantidade
    const cost = production + failure + extras;
    const profit = cost * n(input.marginPct) / 100;
    const price = cost + profit;
    const cents = v => Math.round((v + Number.EPSILON) * 100) / 100;
    const unitPrice = cents(price / quantity);
    const total = cents(unitPrice * quantity);
    const pixPct = Math.min(100, n(input.pixPct));
    const pixTotal = cents(total * (1 - pixPct / 100));
    return {
      grams, minutes, gramsUnit, minutesUnit, quantity, material, energy, machine, failure, extras, cost, profit, price,
      unitPrice, total, pixPct, pixTotal, pixSavings: cents(total - pixTotal),
    };
  }

  function money(value) {
    return (Number.isFinite(value) ? value : 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function formatNumber(value, digits = 2) {
    return Number.isFinite(value) ? value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: digits }) : '';
  }

  const api = {
    parseNumber, parseDuration, formatDuration, metersToGrams,
    parseGcodeText, parseSliceInfo, extractGrams, extractTime, parseSlicerSummary,
    suggestTimeFix, findDecimalPoint,
    calcQuote, money, formatNumber,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Orca3D = api;
})(typeof window !== 'undefined' ? window : globalThis);
